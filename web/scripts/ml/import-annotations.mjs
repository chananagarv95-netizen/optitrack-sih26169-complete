/**
 * Convert annotation_v1 exports from scripts/ml/annotate/index.html into the
 * per-frame truth sidecar the dataset exporter consumes.
 *
 * Ground truth here is independent of the tracker and of the detector being
 * evaluated: the annotator marks the target in the raw video, and nothing in
 * this file reads a detector output.
 *
 * Interpolation rules (refusing rather than guessing):
 *   - interpolate only between two consecutive VISIBLE annotations
 *   - never interpolate across a visibility change; the gap must be bracketed by
 *     explicit boundary marks or the import fails
 *   - never interpolate across a gap longer than --max-gap frames
 *   - frames outside the annotated span are excluded, not assumed
 *   - ambiguous/occluded marks exclude their frame from training entirely
 *
 * Usage:
 *   node scripts/ml/import-annotations.mjs <annotations.json> [more.json ...] \
 *        --media <path.mp4> --out datasets/media/real_0002.truth.json [--max-gap 20] [--source human_annotation|ai_assisted_annotation]
 */
import { readFile, writeFile } from 'node:fs/promises';
import { probeVideo } from '../../.backend/lib/fsoc-scout/video-decoder.js';
import { sha256 } from './dataset.mjs';

const argv = process.argv.slice(2);
const flag = name => { const i = argv.indexOf('--' + name); return i >= 0 ? argv[i + 1] : undefined; };
const files = argv.filter(a => !a.startsWith('--') && argv[argv.indexOf(a) - 1]?.startsWith('--') !== true);
const mediaPath = flag('media'), outPath = flag('out');
const maxGap = Number(flag('max-gap') ?? 20);
if (!files.length || !mediaPath || !outPath) throw new Error('Usage: import-annotations.mjs <annotations.json...> --media <mp4> --out <truth.json> [--max-gap N]');

const info = await probeVideo(mediaPath, undefined);
if (info.rotationDeg % 360 !== 0) throw new Error(`Source declares rotation ${info.rotationDeg} deg. The annotation canvas shows rotated pixels while the analysis pipeline uses encoded orientation, so coordinates would not match. Re-encode upright, or extend the tool, before annotating.`);
const mediaHash = await sha256(mediaPath);

/** Map an annotation timestamp to the exact source frame, or refuse. */
const tolerance = Math.min(...info.intervals) / 2;
function frameFor(t) {
  let best = -1, bestDistance = Infinity;
  info.timestamps.forEach((ts, i) => { const d = Math.abs(ts - t); if (d < bestDistance) { bestDistance = d; best = i; } });
  if (bestDistance > tolerance) throw new Error(`Annotation at ${t.toFixed(6)}s matches no source frame within ${tolerance.toFixed(6)}s (nearest frame ${best} at ${info.timestamps[best].toFixed(6)}s). The annotated file is probably not the analysed file.`);
  return best;
}

const sets = [];
for (const file of files) {
  const parsed = JSON.parse(await readFile(file, 'utf8'));
  if (parsed.schema !== 'annotation_v1') throw new Error(`${file}: unexpected schema ${parsed.schema}`);
  if (parsed.media_sha256 && parsed.media_sha256 !== mediaHash) throw new Error(`${file}: annotated media sha256 does not match --media`);
  const marks = new Map();
  for (const a of parsed.annotations) marks.set(frameFor(a.t), { ...a, frame_id: frameFor(a.t) });
  sets.push({ file, annotator: parsed.annotator_id, marks });
}

// --- independent double-check ------------------------------------------------
const qc = { double_checked_frames: 0, coverage_pct: 0, disagreements: [], max_disagreement_px: null, mean_disagreement_px: null };
if (sets.length > 1) {
  const [a, b] = sets;
  const shared = [...a.marks.keys()].filter(k => b.marks.has(k));
  qc.double_checked_frames = shared.length;
  qc.coverage_pct = 100 * shared.length / Math.max(1, a.marks.size);
  const distances = [];
  for (const frame of shared) {
    const x = a.marks.get(frame), y = b.marks.get(frame);
    if (x.visible !== y.visible) { qc.disagreements.push({ frame_id: frame, kind: 'visibility', a: x.visible, b: y.visible }); continue; }
    if (x.visible && y.visible) {
      const d = Math.hypot(x.x - y.x, x.y - y.y);
      distances.push(d);
      if (d > 40) qc.disagreements.push({ frame_id: frame, kind: 'centre', distance_px: d });
    }
  }
  if (distances.length) {
    distances.sort((p, q) => p - q);
    qc.max_disagreement_px = distances.at(-1);
    qc.mean_disagreement_px = distances.reduce((s, d) => s + d, 0) / distances.length;
    qc.p95_disagreement_px = distances[Math.floor(0.95 * (distances.length - 1))];
  }
}

// --- build the per-frame truth ----------------------------------------------
const primary = sets[0].marks;
const ordered = [...primary.values()].sort((a, b) => a.frame_id - b.frame_id);
if (!ordered.length) throw new Error('No annotations found');

const frames = [];
const boundaryEvents = [];
for (let i = 0; i < ordered.length; i++) {
  const mark = ordered[i];
  const excluded = !!(mark.ambiguous || mark.occluded);
  frames.push({
    frame_id: mark.frame_id, t: info.timestamps[mark.frame_id],
    visible: !!mark.visible && !excluded, x: mark.visible ? mark.x : null, y: mark.visible ? mark.y : null,
    exclude: excluded, interpolated: false, boundary: !!mark.boundary,
    source: 'annotated',
  });
  if (mark.boundary) boundaryEvents.push({ frame_id: mark.frame_id, t: info.timestamps[mark.frame_id], visible: !!mark.visible });

  const next = ordered[i + 1];
  if (!next) continue;
  const gap = next.frame_id - mark.frame_id;
  if (gap <= 1) continue;
  const bothVisible = mark.visible && next.visible && !excluded && !(next.ambiguous || next.occluded);
  if (!bothVisible) {
    // A visibility change inside the gap must be pinned by explicit boundary marks.
    if (mark.visible !== !!next.visible && !(mark.boundary && next.boundary))
      throw new Error(`Visibility changes between frames ${mark.frame_id} and ${next.frame_id} without boundary marks on both. Annotate the last visible frame and the first frame after the gap, and press B on each.`);
    // Absence propagates across a gap when both ends are plainly absent, neither
    // is ambiguous/occluded, and neither sits on a transition. Target-absent
    // frames are the only data that calibrates the false-alarm floor, so they
    // are worth keeping rather than discarding. A flicker inside such a gap
    // would be a protocol violation: boundary marks exist to pin transitions.
    const plainlyAbsent = !mark.visible && !next.visible && !excluded &&
      !(next.ambiguous || next.occluded) && !mark.boundary && !next.boundary && gap <= maxGap;
    for (let f = mark.frame_id + 1; f < next.frame_id; f++)
      frames.push({ frame_id: f, t: info.timestamps[f], visible: false, x: null, y: null,
        exclude: !plainlyAbsent, interpolated: false, boundary: false,
        source: plainlyAbsent ? 'absence_propagated' : 'unannotated_gap' });
    continue;
  }
  if (gap > maxGap) {
    for (let f = mark.frame_id + 1; f < next.frame_id; f++)
      frames.push({ frame_id: f, t: info.timestamps[f], visible: false, x: null, y: null, exclude: true, interpolated: false, boundary: false, source: 'gap_too_large' });
    continue;
  }
  for (let f = mark.frame_id + 1; f < next.frame_id; f++) {
    const w = (f - mark.frame_id) / gap;
    frames.push({
      frame_id: f, t: info.timestamps[f], visible: true,
      x: mark.x + (next.x - mark.x) * w, y: mark.y + (next.y - mark.y) * w,
      exclude: false, interpolated: true, boundary: false, source: 'interpolated',
    });
  }
}

const annotatedCount = frames.filter(f => f.source === 'annotated').length;
const output = {
  recording_id: JSON.parse(await readFile(files[0], 'utf8')).recording_id,
  annotation_version: 'annotation_v1',
  annotator_id: sets.map(s => s.annotator).join('+'),
  source: flag('source') ?? 'human_annotation',
  media_sha256: mediaHash, media_path: mediaPath,
  source_frames: info.timestamps.length,
  interpolation: { max_gap_frames: maxGap, rule: 'visible->visible only; never across a visibility change; gaps beyond max_gap excluded' },
  qc,
  counts: {
    annotated: annotatedCount, interpolated: frames.filter(f => f.interpolated).length,
    visible: frames.filter(f => f.visible).length, absent: frames.filter(f => !f.visible && !f.exclude).length,
    excluded: frames.filter(f => f.exclude).length, covered: frames.length,
    coverage_pct: 100 * frames.length / info.timestamps.length,
  },
  boundary_events: boundaryEvents,
  frames: frames.sort((a, b) => a.frame_id - b.frame_id),
};
await writeFile(outPath, JSON.stringify(output, null, 1));

if (sets.length > 1 && qc.coverage_pct < 10)
  console.warn(`WARNING: independent double-check covers only ${qc.coverage_pct.toFixed(1)}% of annotations; the protocol asks for at least 10%.`);
console.log(JSON.stringify({ out: outPath, ...output.counts, boundary_events: boundaryEvents.length, qc }, null, 2));

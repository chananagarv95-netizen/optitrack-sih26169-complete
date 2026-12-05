/** Phase 2B: annotation_v1 truth sidecar -> canonical truth -> existing API ReferenceBundle.
 * Pure re-expression: no label is created, moved (other than the declared origin shift),
 * interpolated or dropped; every original field is preserved.
 *   node scripts/phase2/truth-canonical.mjs <truth.json> <out.canonical.json>
 *   node scripts/phase2/truth-canonical.mjs --check     (converts all DEVELOPMENT sidecars and asserts invariants) */
import assert from 'node:assert/strict';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { join, relative } from 'node:path';
import { BUILD, ROOT, sha256 } from './common.mjs';

export const CANONICAL_SCHEMA = 'optitrack_truth_canonical_v1';
// annotation_v1 x/y come from scripts/ml/annotate canvas clicks: canvas pixel k spans [k, k+1),
// so its centre is k+0.5. The scoring convention puts integer values at pixel centres.
export const ORIGIN_SHIFT = { edge: -0.5, centre: 0 };

export function toCanonical(sidecar, { sourceFile, sourceSha256, origin = 'edge' }) {
  if (sidecar.annotation_version !== 'annotation_v1') throw new Error(`Unsupported truth version ${sidecar.annotation_version}`);
  const shift = ORIGIN_SHIFT[origin]; if (shift === undefined) throw new Error(`origin must be edge|centre`);
  const seen = new Set();
  const frames = sidecar.frames.map(f => {
    if (!Number.isInteger(f.frame_id) || seen.has(f.frame_id)) throw new Error(`Invalid or duplicate frame_id ${f.frame_id}`);
    seen.add(f.frame_id);
    if (f.visible && !(Number.isFinite(f.x) && Number.isFinite(f.y))) throw new Error(`Visible frame ${f.frame_id} lacks coordinates`);
    const { frame_id, t, visible, x, y, ...rest } = f;
    return { frame: frame_id, timestamp: t, u: visible ? x + shift : null, v: visible ? y + shift : null, visible: !!visible, ...rest };
  }).sort((a, b) => a.frame - b.frame);
  const { frames: _drop, ...header } = sidecar;
  return {
    schema: CANONICAL_SCHEMA, ...header,
    truth_source: { file: sourceFile, sha256: sourceSha256 },
    coordinate_convention: { space: 'native_unrotated_pixels', integer_is_pixel_centre: true, annotation_origin: origin, shift_applied_px: shift,
      note: 'annotation_v1 does not record its origin; edge origin follows the annotate tool canvas semantics. If labels were produced in pixel-centre coordinates, every u/v here carries a uniform -0.5 px/axis bias (<=0.71 px).' },
    frames,
  };
}

/** Existing strict API shape (src/backend/reference-contract.ts). Excluded frames stay unlabelled, never guessed. */
export function toReferenceBundle(canonical, { filename, sourceWidth, sourceHeight, startTimeSec = 0 }) {
  return {
    schema_version: 1, filename, input_sha256: canonical.media_sha256, coordinate_space: 'native_unrotated_pixels',
    source_width: sourceWidth, source_height: sourceHeight,
    frames: canonical.frames.filter(f => !f.exclude).map(f => ({ frame_index: f.frame, source_timestamp_s: startTimeSec + f.timestamp, visible: f.visible, u: f.u, v: f.v })),
  };
}

export async function convertFile(path, out, origin = 'edge') {
  const text = await readFile(path, 'utf8');
  const canonical = toCanonical(JSON.parse(text), { sourceFile: relative(ROOT, path), sourceSha256: sha256(text), origin });
  if (out) { await writeFile(out, JSON.stringify(canonical, null, 1)); }
  return canonical;
}

if (process.argv[1] === import.meta.filename) {
  const args = process.argv.slice(2);
  if (args[0] !== '--check') {
    if (args.length < 2) throw new Error('Usage: truth-canonical.mjs <truth.json> <out.canonical.json> [edge|centre] | --check');
    const c = await convertFile(args[0], args[1], args[2]);
    console.log(JSON.stringify({ out: args[1], frames: c.frames.length, visible: c.frames.filter(f => f.visible).length }));
  } else {
    const { ReferenceBundleSchema } = await import(join(BUILD, 'backend/reference-contract.js'));
    const out = join(ROOT, 'docs/implementation/phase2-20260926/2b'); await mkdir(out, { recursive: true });
    const sessions = JSON.parse(await readFile(join(ROOT, 'datasets/sessions.json'), 'utf8'));
    const rows = [];
    for (const r of sessions.recordings.filter(r => r.annotated && ['train', 'validation'].includes(r.split))) {
      const path = join(ROOT, r.truth_path), original = JSON.parse(await readFile(path, 'utf8'));
      const c = await convertFile(path, join(out, `${r.recording_id}.truth.canonical.json`));
      // Invariants: nothing invented, nothing lost, only the declared shift.
      assert.equal(c.frames.length, original.frames.length);
      assert.equal(c.media_sha256, r.media_sha256, `${r.recording_id} truth is bound to the manifest media hash`);
      const byId = new Map(original.frames.map(f => [f.frame_id, f]));
      for (const f of c.frames) {
        const o = byId.get(f.frame); assert.ok(o);
        assert.equal(f.visible, !!o.visible); assert.equal(f.timestamp, o.t);
        if (f.visible) { assert.equal(f.u, o.x - 0.5); assert.equal(f.v, o.y - 0.5); } else { assert.equal(f.u, null); assert.equal(f.v, null); }
        for (const k of Object.keys(o)) if (!['frame_id', 't', 'visible', 'x', 'y'].includes(k)) assert.deepEqual(f[k], o[k], `field ${k} preserved`);
      }
      for (const k of Object.keys(original)) if (k !== 'frames') assert.deepEqual(c[k], original[k], `header ${k} preserved`);
      const bundle = ReferenceBundleSchema.parse(toReferenceBundle(c, { filename: `${r.recording_id}.truth.json`, sourceWidth: 1920, sourceHeight: 1080 }));
      assert.equal(bundle.frames.length, c.frames.filter(f => !f.exclude).length);
      rows.push({ recording_id: r.recording_id, split: r.split, truth_sha256: c.truth_source.sha256, frames: c.frames.length, source_frames: c.source_frames,
        visible: c.frames.filter(f => f.visible).length, invisible_labelled: c.frames.filter(f => !f.visible && !f.exclude).length,
        excluded: c.frames.filter(f => f.exclude).length, annotated_keyframes: c.frames.filter(f => f.source === 'annotated').length,
        interpolated: c.frames.filter(f => f.interpolated).length, bundle_frames: bundle.frames.length, double_checked_frames: c.qc?.double_checked_frames ?? null });
    }
    const result = { phase: '2B', status: 'PASS', checks: ['frame count preserved', 'media hash bound to manifest', 'visibility/timestamp preserved', 'u=x-0.5, v=y-0.5 exactly', 'invisible -> null u/v', 'all other fields preserved', 'API ReferenceBundleSchema accepts output', 'excluded frames omitted from bundle (unlabelled), not guessed'], recordings: rows, created_utc: new Date().toISOString() };
    await writeFile(join(out, 'result.json'), JSON.stringify(result, null, 2));
    console.table(rows);
  }
}

/**
 * Candidate dataset exporter — verifier-spec-1.0 sections 1, 2, 4, 5, 16, 17.
 *
 * Reads the split manifest, decodes each authorized recording with the
 * production decoder, runs the production GreenLaserProfile, and writes one
 * NDJSON row per candidate with feature_schema_v1 values and a label.
 *
 * The detector is driven with gate = null, so candidate enumeration never
 * depends on tracker state. That keeps the dataset Tier-A/B only, keeps it
 * reproducible, and avoids the closed-loop train/serve shift documented in
 * verifier-spec-1.0 section 11.4.
 *
 * Nothing in the production tracking path is imported by production from here.
 *
 * Usage:
 *   node scripts/ml/export-dataset.mjs --split train [--out datasets/candidates] [--max-frames N]
 */
import { readFile, writeFile, mkdir, open } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { join } from 'node:path';
import { GreenLaserProfile, GREEN_DEFAULTS } from '../../.backend/sim/green-laser.js';
import { probeVideo, decodeColorVideo } from '../../.backend/lib/fsoc-scout/video-decoder.js';
import { extractFrameFeatures, FEATURE_ORDER, FEATURE_VERSION, NULLABLE, NORMALIZATION } from './features.mjs';
import { loadSplit, assertAuthorized, labelFrame, classifyNegative, hardNegativeFlags, sha256, ANNOTATION_VERSION } from './dataset.mjs';

const SEED = 42;
const args = Object.fromEntries(process.argv.slice(2).reduce((all, token, i, list) => token.startsWith('--') ? [...all, [token.slice(2), list[i + 1]?.startsWith('--') ? 'true' : list[i + 1]]] : all, []));
const split = args.split;
const outputDir = args.out || 'datasets/candidates';
const maxFrames = args['max-frames'] ? Number(args['max-frames']) : Infinity;
if (!split) throw new Error('--split is required (train | validation | sealed_test)');

await mkdir(outputDir, { recursive: true });
const manifestPath = 'datasets/sessions.json';
const { manifest, recordings } = await loadSplit(manifestPath, split);
const manifestHash = createHash('sha256').update(await readFile(manifestPath)).digest('hex');
const engineVersion = (await sha256('.backend/sim/green-laser.js')).slice(0, 16);

const outputPath = join(outputDir, `${split}.ndjson`);
const handle = await open(outputPath, 'w');
const counts = { rows: 0, positive: 0, negative: 0, ambiguous: 0, unlabeled: 0, frames: 0 };
const negativeClassCounts = {};
const hardCounts = {};
const perRecording = [];

for (const entry of recordings) {
  const recording = assertAuthorized(manifest, entry.recording_id, split);
  const info = await probeVideo(recording.media_path, undefined);

  let truthFrames = null, annotated = false;
  if (recording.truth_path) {
    try {
      const parsed = JSON.parse(await readFile(recording.truth_path, 'utf8'));
      truthFrames = new Map(parsed.frames.map(f => [f.frame_id, f]));
      annotated = parsed.frames.length > 0;
    } catch { truthFrames = null; annotated = false; }
  }

  const profile = new GreenLaserProfile(info.width, info.height, GREEN_DEFAULTS);
  const associationRadius = Math.max(12, Math.hypot(info.width, info.height) * GREEN_DEFAULTS.association_radius_fraction);
  const local = { rows: 0, positive: 0, negative: 0, ambiguous: 0, unlabeled: 0, frames: 0 };
  let previousTruth = null;
  const lines = [];

  await decodeColorVideo(recording.media_path, info, new AbortController().signal, async (rgb, index) => {
    if (index >= maxFrames) return;
    const t = info.timestamps[index];
    profile.detect(rgb, null, t);
    const candidates = profile.candidates;
    const cvSelectedId = profile.selectedId;
    // Reuse the detector's own segmentation: faster, and it avoids the
    // component mis-attribution the standalone rebuild path can make when
    // candidate bounding boxes overlap (see test-feature-parity.mjs).
    const features = extractFrameFeatures(rgb, info.width, info.height, candidates, GREEN_DEFAULTS, { pixels: profile.componentPixels });
    const truth = truthFrames?.get(index) ?? null;
    const labels = annotated ? labelFrame(candidates, truth) : candidates.map(() => ({ label: null, reason: 'unannotated' }));

    const positiveIndex = labels.findIndex(l => l.label === 1);
    const positivePeak = positiveIndex >= 0 ? (features[positiveIndex].features.peak_intensity ?? null) : null;

    candidates.forEach((candidate, i) => {
      const label = labels[i].label;
      let negativeClass = null, negativeSource = null, hard = null;
      if (label === 0) {
        const context = { positivePeak, previousTruth, associationRadius, scenarioTags: recording.scenario_tags ?? [] };
        negativeClass = classifyNegative(features[i], candidate, context);
        negativeSource = recording.scenario_tags?.includes(negativeClass) ? 'scenario' : 'rule';
        hard = hardNegativeFlags(features[i], candidate, context);
        negativeClassCounts[negativeClass] = (negativeClassCounts[negativeClass] ?? 0) + 1;
        for (const [flag, on] of Object.entries(hard)) if (on) hardCounts[flag] = (hardCounts[flag] ?? 0) + 1;
      }
      lines.push(JSON.stringify({
        dataset_version: manifest.dataset_version, feature_version: FEATURE_VERSION,
        annotation_version: ANNOTATION_VERSION, engine_version: engineVersion,
        recording_id: recording.recording_id, scenario_id: recording.scenario_id,
        camera_id: recording.camera_id, split, is_synthetic: !!recording.is_synthetic,
        frame_id: index, timestamp: t, candidate_id: candidate.id,
        label, label_reason: labels[i].reason, negative_class: negativeClass, negative_class_source: negativeSource, hard_negative: hard,
        features: features[i].features, valid: features[i].valid,
        // The deterministic detector's own view, recorded for the A0 baseline in
        // the ablation harness. NEVER a model input — it is outside `features`.
        cv: {
          quality: candidate.quality ?? null,
          association_score: candidate.association_score ?? null,
          eligible: !candidate.rejection,
          selected: candidate.id === cvSelectedId,
        },
        qc: { area_agreement: features[i].area_agreement, recomputed_component_px: features[i].recomputed_component_px, rejection: candidate.rejection ?? null },
      }));
      local.rows++;
      if (label === 1) local.positive++; else if (label === 0) local.negative++; else if (label === -1) local.ambiguous++; else local.unlabeled++;
    });
    local.frames++;
    if (truth) previousTruth = truth;
  });

  await handle.write(lines.join('\n') + (lines.length ? '\n' : ''));
  for (const key of Object.keys(local)) counts[key] += local[key];
  perRecording.push({ recording_id: recording.recording_id, scenario_id: recording.scenario_id, annotated, ...local });
  console.log(`  ${recording.recording_id}  ${String(recording.scenario_id).padEnd(30)} frames=${local.frames} candidates=${local.rows} pos=${local.positive} neg=${local.negative} amb=${local.ambiguous} unlabeled=${local.unlabeled}`);
}
await handle.close();

const record = {
  dataset_version: manifest.dataset_version, feature_version: FEATURE_VERSION,
  annotation_version: ANNOTATION_VERSION, engine_version: engineVersion,
  split, seed: SEED, manifest_sha256: manifestHash,
  feature_order: FEATURE_ORDER, nullable_features: [...NULLABLE], normalization: NORMALIZATION,
  detector_options: GREEN_DEFAULTS, gate: null,
  gate_note: 'Detector run without a tracker gate: candidate enumeration is tracker-independent, so the dataset carries no Tier-C closed-loop coupling.',
  recordings: perRecording, counts, negative_class_counts: negativeClassCounts, hard_negative_counts: hardCounts,
  output: outputPath, output_sha256: await sha256(outputPath),
  environment: { node: process.version, platform: process.platform, arch: process.arch },
  created_utc: new Date().toISOString(),
};
await writeFile(join(outputDir, `${split}.dataset_record.json`), JSON.stringify(record, null, 2));
console.log(JSON.stringify({ split, ...counts, output: outputPath, output_sha256: record.output_sha256, engine_version: engineVersion }, null, 2));

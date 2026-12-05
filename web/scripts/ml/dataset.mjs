/**
 * Split manifest, labelling rules and hard-negative taxonomy for
 * verifier-spec-1.0. Pure functions plus a manifest loader that refuses
 * unauthorized recordings; no tracker state is consulted anywhere.
 */
import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { createReadStream } from 'node:fs';

export const ANNOTATION_VERSION = 'annotation_v1';
export const SPLITS = ['train', 'validation', 'sealed_test'];

export const NEGATIVE_CLASSES = [
  'reflection_specular', 'reflection_diffuse', 'wall_texture', 'bright_white_region',
  'green_object', 'glare', 'sensor_noise', 'saturated_region', 'motion_streak',
  'distractor_light', 'near_prediction', 'brighter_than_target', 'unclassified',
];

export async function sha256(path) {
  const hash = createHash('sha256');
  for await (const chunk of createReadStream(path)) hash.update(chunk);
  return hash.digest('hex');
}

/**
 * Load the split manifest and return ONLY the recordings authorized for `split`.
 * Every rule in verifier-spec-1.0 section 5 is enforced here rather than by convention.
 */
export async function loadSplit(manifestPath, split) {
  if (!SPLITS.includes(split)) throw new Error(`Unknown split "${split}"; expected one of ${SPLITS.join(', ')}`);
  const manifest = JSON.parse(await readFile(manifestPath, 'utf8'));
  const seen = new Map();
  for (const recording of manifest.recordings) {
    if (!SPLITS.includes(recording.split)) throw new Error(`Recording ${recording.recording_id} has invalid split "${recording.split}"`);
    if (seen.has(recording.recording_id)) throw new Error(`Recording ${recording.recording_id} appears twice; a recording belongs to exactly one split`);
    seen.set(recording.recording_id, recording.split);
    if (recording.split !== 'train' && recording.is_synthetic) throw new Error(`Synthetic recording ${recording.recording_id} may not sit in ${recording.split}; synthetic data never enters validation or sealed test`);
  }
  return { manifest, recordings: manifest.recordings.filter(r => r.split === split) };
}

/** Hard gate used by the exporter: refuse any recording the manifest has not authorized for this split. */
export function assertAuthorized(manifest, recordingId, split) {
  const recording = manifest.recordings.find(r => r.recording_id === recordingId);
  if (!recording) throw new Error(`Recording ${recordingId} is absent from the split manifest; refusing to load`);
  if (recording.split !== split) throw new Error(`Recording ${recordingId} belongs to split "${recording.split}", not "${split}"; refusing to load`);
  return recording;
}

/**
 * Label radii scale with target size, because the same constant cannot serve a
 * 13x13px public-dataset spot and a 266x386px real bloom.
 */
export function labelRadii(componentArea) {
  const scale = Math.sqrt(Math.max(1, componentArea));
  return { positive: Math.max(8, 0.35 * scale), ambiguous: Math.max(20, 1.0 * scale) };
}

/**
 * Assign 1 / 0 / -1 to every candidate in a frame from annotated truth.
 * `truth` is {visible, x, y} and comes from the simulator or from human
 * annotation. Tracker output is never consulted.
 */
export function labelFrame(candidates, truth) {
  // Frames the annotator marked ambiguous/occluded, or that fall in an
  // unresolved annotation gap, are excluded wholesale rather than guessed.
  if (truth && truth.exclude) return candidates.map(() => ({ label: -1, reason: 'excluded_frame' }));
  if (!truth || !truth.visible) return candidates.map(() => ({ label: 0, reason: 'target_absent' }));
  const scored = candidates.map(candidate => {
    const componentArea = candidate.component_area ?? candidate.area ?? 0;
    const { positive, ambiguous } = labelRadii(componentArea);
    const [bx, by, bw, bh] = candidate.box;
    const contains = truth.x >= bx && truth.x < bx + bw && truth.y >= by && truth.y < by + bh;
    const distance = Math.hypot(candidate.x - truth.x, candidate.y - truth.y);
    if (contains || distance <= positive) return { label: 1, distance, contains, reason: contains ? 'contains_truth' : 'within_positive_radius' };
    if (distance <= ambiguous) return { label: -1, distance, contains, reason: 'within_ambiguous_band' };
    return { label: 0, distance, contains, reason: 'outside_ambiguous_band' };
  });
  // Exactly one positive per frame: prefer the candidate whose component contains
  // the annotated centre, then the nearest. Halo fragments of the true target are
  // demoted to ambiguous, never to negative.
  const positives = scored.map((s, i) => ({ ...s, i })).filter(s => s.label === 1);
  if (positives.length > 1) {
    positives.sort((a, b) => (Number(b.contains) - Number(a.contains)) || (a.distance - b.distance));
    for (const extra of positives.slice(1)) { scored[extra.i].label = -1; scored[extra.i].reason = 'duplicate_target_fragment'; }
  }
  return scored;
}

/**
 * Tag negatives for stratified sampling and per-class error reporting.
 * Tags are NEVER model inputs, so truth-derived tags (near_prediction) are safe here.
 */
export function classifyNegative(feature, candidate, context) {
  const f = feature.features;
  if (context.scenarioTags?.length) {
    // A scenario that declares a staged distractor wins over generic rules.
    if (context.scenarioTags.includes('reflection_specular') && f.saturation_fraction > 0.2 && f.total_area_log < Math.log1p(2000)) return 'reflection_specular';
    if (context.scenarioTags.includes('distractor_light') && f.peak_intensity >= 245) return 'distractor_light';
    if (context.scenarioTags.includes('reflection_diffuse') && f.green_dominance > 10 && f.saturation_fraction < 0.05) return 'reflection_diffuse';
  }
  if (f.total_area_log < Math.log1p(10)) return 'sensor_noise';
  if (f.aspect_ratio > 4 && feature.valid.aspect_ratio_valid) return 'motion_streak';
  if (f.saturation_fraction > 0.5) return 'saturated_region';
  if (f.saturation_fraction > 0.2 && f.green_dominance < 25) return 'bright_white_region';
  if (f.peak_intensity >= 250 && f.green_dominance < 25) return 'glare';
  if (f.background_std > 18 && f.local_contrast < 40) return 'wall_texture';
  if (f.green_dominance >= 25 && (f.radial_falloff > -0.2 || !feature.valid.radial_falloff_valid)) return 'green_object';
  return 'unclassified';
}

/**
 * The two MINED hard-negative markers. They are orthogonal to appearance class —
 * a candidate can be a specular reflection AND sit near the prediction — so they
 * are flags rather than classes. Both are truth-derived, which is safe because
 * tags never enter the feature vector.
 */
export function hardNegativeFlags(feature, candidate, context) {
  return {
    brighter_than_target: context.positivePeak !== null && feature.features.peak_intensity > context.positivePeak,
    near_prediction: !!(context.previousTruth && context.previousTruth.visible &&
      Math.hypot(candidate.x - context.previousTruth.x, candidate.y - context.previousTruth.y) <= context.associationRadius),
  };
}

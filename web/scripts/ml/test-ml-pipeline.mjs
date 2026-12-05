/**
 * Assertion suite for the candidate data pipeline — verifier-spec-1.0 section 9.
 * No framework, matching the repository's existing scripts/*.mjs convention.
 *
 * Usage: node scripts/ml/test-ml-pipeline.mjs
 */
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { GreenLaserProfile, GREEN_DEFAULTS } from '../../.backend/sim/green-laser.js';
import { probeVideo, decodeColorVideo } from '../../.backend/lib/fsoc-scout/video-decoder.js';
import { extractFrameFeatures, FEATURE_ORDER, NULLABLE } from './features.mjs';
import { loadSplit, assertAuthorized, labelFrame, labelRadii, SPLITS } from './dataset.mjs';

const results = [];
const check = async (name, fn) => {
  try { await fn(); results.push(['PASS', name]); console.log(`  PASS  ${name}`); }
  catch (error) { results.push(['FAIL', name, error.message]); console.log(`  FAIL  ${name}\n        ${error.message}`); }
};

const manifestPath = 'datasets/sessions.json';
const manifest = JSON.parse(await readFile(manifestPath, 'utf8'));

// --- schema -----------------------------------------------------------------
await check('feature schema has 26 unique ordered features', () => {
  assert.equal(FEATURE_ORDER.length, 26);
  assert.equal(new Set(FEATURE_ORDER).size, 26);
});

await check('no ground-truth-derived feature is present', () => {
  const banned = ['truth', 'label', 'visible', 'gt_', 'target_x', 'target_y', 'distance_to_truth'];
  for (const name of FEATURE_ORDER) for (const token of banned)
    assert.ok(!name.toLowerCase().includes(token), `feature "${name}" looks truth-derived`);
});

await check('heuristic evidence score is excluded as a model input', () => {
  for (const name of ['quality', 'association_score', 'evidence']) assert.ok(!FEATURE_ORDER.includes(name), `${name} must not be a feature`);
});

await check('no Tier-C tracker-coupled feature leaked into the schema', () => {
  for (const name of ['gate_distance_norm', 'innovation_norm', 'nis_max_log', 'track_age_frames_log', 'predicted_distance_px', 'previous_distance_px'])
    assert.ok(!FEATURE_ORDER.includes(name), `Tier-C feature ${name} must not be in the Tier-A/B schema`);
});

// --- splits -----------------------------------------------------------------
await check('every recording belongs to exactly one split', () => {
  const seen = new Set();
  for (const r of manifest.recordings) {
    assert.ok(!seen.has(r.recording_id), `${r.recording_id} appears more than once`);
    assert.ok(SPLITS.includes(r.split), `${r.recording_id} has invalid split`);
    seen.add(r.recording_id);
  }
});

await check('loader refuses a recording requested under the wrong split', () => {
  const trainRecording = manifest.recordings.find(r => r.split === 'train');
  assert.throws(() => assertAuthorized(manifest, trainRecording.recording_id, 'validation'), /belongs to split/);
});

await check('loader refuses an unknown recording id', () => {
  assert.throws(() => assertAuthorized(manifest, 'rec_does_not_exist', 'train'), /absent from the split manifest/);
});

await check('synthetic data cannot enter validation or sealed_test', async () => {
  const synthetic = manifest.recordings.find(r => r.is_synthetic);
  if (!synthetic) return 'skipped — no synthetic recording is declared in this manifest';
  const poisoned = { ...manifest, recordings: manifest.recordings.map(r => r.recording_id === synthetic.recording_id ? { ...r, split: 'validation' } : r) };
  const { writeFile, unlink } = await import('node:fs/promises');
  await writeFile('/tmp/poisoned-sessions.json', JSON.stringify(poisoned));
  await assert.rejects(loadSplit('/tmp/poisoned-sessions.json', 'validation'), /may not sit in validation/);
  await unlink('/tmp/poisoned-sessions.json');
});

await check('exported splits do not share any recording', async () => {
  const bySplit = {};
  for (const split of ['train', 'validation']) {
    const text = await readFile(`datasets/candidates/${split}.ndjson`, 'utf8').catch(() => '');
    bySplit[split] = new Set(text.split('\n').filter(Boolean).map(l => JSON.parse(l).recording_id));
  }
  const overlap = [...bySplit.train].filter(id => bySplit.validation.has(id));
  assert.deepEqual(overlap, [], `recordings present in two splits: ${overlap}`);
});

// --- labelling --------------------------------------------------------------
await check('label radii scale with target size', () => {
  assert.deepEqual(labelRadii(1), { positive: 8, ambiguous: 20 });
  const big = labelRadii(59250);
  assert.ok(big.positive > 80 && big.ambiguous > 240, `radii did not scale: ${JSON.stringify(big)}`);
});

await check('target-absent frames produce only negatives', () => {
  const candidates = [{ id: 0, box: [0, 0, 10, 10], x: 5, y: 5, component_area: 50 }];
  assert.deepEqual(labelFrame(candidates, { visible: false }).map(s => s.label), [0]);
  assert.deepEqual(labelFrame(candidates, null).map(s => s.label), [0]);
});

await check('frames the annotator excluded are labelled -1, never 0 or 1', () => {
  const candidates = [{ id: 0, box: [0, 0, 10, 10], x: 5, y: 5, component_area: 50 }];
  assert.deepEqual(labelFrame(candidates, { visible: true, x: 5, y: 5, exclude: true }).map(s => s.label), [-1]);
  assert.deepEqual(labelFrame(candidates, { visible: false, exclude: true }).map(s => s.label), [-1]);
});

await check('at most one positive per frame; extra fragments become ambiguous not negative', () => {
  const candidates = [
    { id: 0, box: [0, 0, 20, 20], x: 10, y: 10, component_area: 400 },
    { id: 1, box: [8, 8, 6, 6], x: 11, y: 11, component_area: 36 },
  ];
  const labels = labelFrame(candidates, { visible: true, x: 10, y: 10 }).map(s => s.label);
  assert.equal(labels.filter(l => l === 1).length, 1);
  assert.ok(!labels.includes(0), 'a fragment of the true target was labelled negative');
});

await check('exported dataset never contains more than one positive per frame', async () => {
  const { createReadStream } = await import('node:fs');
  const { createInterface } = await import('node:readline');
  const rows = [];
  for await (const line of createInterface({ input: createReadStream('datasets/candidates/train.ndjson'), crlfDelay: Infinity })) {
    if (line) rows.push(JSON.parse(line));
  }
  const perFrame = new Map();
  for (const r of rows) if (r.label === 1) {
    const key = `${r.recording_id}#${r.frame_id}`;
    perFrame.set(key, (perFrame.get(key) ?? 0) + 1);
  }
  const offenders = [...perFrame.entries()].filter(([, n]) => n > 1);
  assert.deepEqual(offenders, [], `frames with multiple positives: ${offenders.slice(0, 3)}`);
});

// --- determinism and truth independence -------------------------------------
const recording = manifest.recordings.find(r => r.split === 'train');
const info = await probeVideo(recording.media_path, undefined);
const frames = [];
await decodeColorVideo(recording.media_path, info, new AbortController().signal, async (rgb, index) => {
  if (index < 12) frames.push(Uint8ClampedArray.from(rgb));
});

const runPass = () => {
  const profile = new GreenLaserProfile(info.width, info.height, GREEN_DEFAULTS);
  const hash = createHash('sha256');
  frames.forEach((rgb, index) => {
    profile.detect(rgb, null, info.timestamps[index]);
    hash.update(JSON.stringify(extractFrameFeatures(rgb, info.width, info.height, profile.candidates, GREEN_DEFAULTS)));
  });
  return hash.digest('hex');
};

await check('feature extraction is deterministic across repeated runs', () => {
  const a = runPass(), b = runPass();
  assert.equal(a, b, 'two identical passes produced different feature vectors');
  console.log(`        feature digest ${a.slice(0, 32)}…`);
});

await check('features are independent of ground truth (no label leakage)', () => {
  const profile = new GreenLaserProfile(info.width, info.height, GREEN_DEFAULTS);
  profile.detect(frames[0], null, info.timestamps[0]);
  const candidates = profile.candidates;
  const before = JSON.stringify(extractFrameFeatures(frames[0], info.width, info.height, candidates, GREEN_DEFAULTS));
  // Labels change completely; features must not move by a single bit.
  assert.ok(candidates.length > 0, 'test needs at least one candidate');
  const labelsA = labelFrame(candidates, { visible: true, x: candidates[0].x, y: candidates[0].y }).map(s => s.label);
  const labelsB = labelFrame(candidates, { visible: true, x: -1000, y: -1000 }).map(s => s.label);
  const after = JSON.stringify(extractFrameFeatures(frames[0], info.width, info.height, candidates, GREEN_DEFAULTS));
  assert.equal(before, after, 'feature vectors changed when truth changed');
  assert.notDeepEqual(labelsA, labelsB, 'test is vacuous: labels did not change');
});

await check('nullable features always carry a validity flag', async () => {
  const { createReadStream: crs } = await import('node:fs');
  const { createInterface: ci } = await import('node:readline');
  const rows = [];
  for await (const line of ci({ input: crs('datasets/candidates/train.ndjson'), crlfDelay: Infinity })) {
    if (line) rows.push(JSON.parse(line));
    if (rows.length >= 200) break;
  }
  for (const row of rows) {
    assert.deepEqual(Object.keys(row.features), FEATURE_ORDER, 'feature order drifted from the schema');
    for (const name of NULLABLE) assert.ok(name + '_valid' in row.valid, `missing validity flag for ${name}`);
    for (const value of Object.values(row.features)) assert.ok(Number.isFinite(value), 'non-finite feature reached the dataset');
  }
});

await check('dataset record pins every version and hash needed to regenerate', async () => {
  const record = JSON.parse(await readFile('datasets/candidates/train.dataset_record.json', 'utf8'));
  for (const key of ['dataset_version', 'feature_version', 'annotation_version', 'engine_version', 'seed', 'manifest_sha256', 'output_sha256', 'feature_order', 'normalization', 'environment'])
    assert.ok(record[key] !== undefined, `dataset record is missing ${key}`);
  assert.deepEqual(record.feature_order, FEATURE_ORDER);
});

const failed = results.filter(r => r[0] === 'FAIL');
console.log(`\n${results.length - failed.length}/${results.length} checks passed`);
if (failed.length) { console.log(JSON.stringify(failed, null, 2)); process.exitCode = 1; }

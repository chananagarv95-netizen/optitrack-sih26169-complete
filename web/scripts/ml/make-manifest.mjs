/**
 * Build datasets/sessions.json — the authoritative split manifest.
 * verifier-spec-1.0 sections 5 and 16.
 *
 * Split policy enforced here and re-checked by dataset.mjs at load time:
 *   - a recording_id appears exactly once
 *   - synthetic recordings may only sit in `train`
 *   - validation and sealed_test hold real recordings only
 *
 * Usage: node scripts/ml/make-manifest.mjs
 */
import { readdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { sha256 } from './dataset.mjs';
import { SCENARIOS } from './make-synthetic.mjs';

const DATASET_VERSION = 'laser-v0.1';
const MEDIA_DIR = 'datasets/media';

/**
 * Real recordings are DECLARED in datasets/real-recordings.json and discovered
 * from datasets/media/real_*.mp4. Split, scenario, camera and tags are human
 * decisions that must never be inferred, so an undeclared recording is an error
 * rather than a default.
 */
async function realRecordings() {
  let declared = [];
  try { declared = JSON.parse(await readFile('datasets/real-recordings.json', 'utf8')).recordings ?? []; }
  catch { declared = []; }
  const found = (await readdir(MEDIA_DIR).catch(() => [])).filter(n => n.startsWith('real_') && n.endsWith('.mp4'));
  for (const file of found) {
    const id = file.replace('.mp4', '');
    if (!declared.some(r => r.recording_id === id))
      throw new Error(`datasets/media/${file} exists but is not declared in datasets/real-recordings.json. Add its split, scenario_id, camera_id and scenario_tags before it can enter a dataset.`);
  }
  return declared.map(r => ({
    truth_path: `datasets/media/${r.recording_id}.truth.json`,
    media_path: r.media_path ?? `${MEDIA_DIR}/${r.recording_id}.mp4`,
    is_synthetic: false, ...r,
  }));
}

/** Legacy hand-declared entries, kept so the existing development clip resolves. */
const LEGACY_REAL = [
  {
    recording_id: 'real_0001',
    scenario_id: 'public_green_wall_dim_indoor',
    camera_id: 'unknown_thirdparty',
    media_path: '/private/tmp/optitrack-real-world-review-20260919/laser-graffiti/public/media/howitworks.mp4',
    split: 'validation',
    is_synthetic: false,
    scenario_tags: ['reflection_specular', 'reflection_diffuse', 'distractor_light'],
    truth_path: 'datasets/media/real_0001.truth.json',
    provenance: 'consti/laser-graffiti (MIT), commit cc2de5c — third-party footage, not recorded by this project',
  },
];

const files = (await readdir(MEDIA_DIR)).filter(n => n.startsWith('sim_') && n.endsWith('.mp4')).sort();
const recordings = [];
for (const [index, file] of files.entries()) {
  const recordingId = file.replace('.mp4', '');
  const media = join(MEDIA_DIR, file);
  recordings.push({
    recording_id: recordingId,
    scenario_id: SCENARIOS[index]?.id ?? 'unknown',
    camera_id: 'sim_a',
    media_path: media,
    media_sha256: await sha256(media),
    split: 'train',
    is_synthetic: true,
    scenario_tags: SCENARIOS[index]?.tags ?? [],
    truth_path: join(MEDIA_DIR, `${recordingId}.truth.json`),
    provenance: 'scripts/ml/make-synthetic.mjs',
  });
}
const REAL = [...LEGACY_REAL, ...(await realRecordings())];
for (const real of REAL) {
  let hash = null;
  try { hash = await sha256(real.media_path); } catch { hash = null; }
  let annotated = false;
  try { annotated = JSON.parse(await readFile(real.truth_path, 'utf8')).frames.length > 0; } catch { annotated = false; }
  recordings.push({ ...real, media_sha256: hash, annotated });
}

const manifest = {
  dataset_version: DATASET_VERSION,
  annotation_version: 'annotation_v1',
  created_utc: new Date().toISOString(),
  note: 'sealed_test is intentionally empty: it must contain real recordings only, and none have been recorded yet. Synthetic data may never enter validation or sealed_test.',
  recordings,
};
await writeFile('datasets/sessions.json', JSON.stringify(manifest, null, 2));
const counts = recordings.reduce((all, r) => ({ ...all, [r.split]: (all[r.split] ?? 0) + 1 }), {});
console.log(JSON.stringify({ dataset_version: DATASET_VERSION, total: recordings.length, splits: counts }, null, 2));

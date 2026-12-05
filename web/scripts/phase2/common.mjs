/** Phase 2 shared helpers: dataset identity, baseline config and provenance.
 * Reuses the compiled backend (schema, RunManager fingerprint, worker); adds no tracking logic. */
import { createHash } from 'node:crypto';
import { createReadStream } from 'node:fs';
import { readFile, mkdtemp, rm } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import os, { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { Worker } from 'node:worker_threads';

export const ROOT = resolve(import.meta.dirname, '../..');
export const BUILD = join(ROOT, '.backend');
export const SEALED = ['real_0009', 'real_0010', 'real_0011'];

export const sha256File = path => new Promise((ok, fail) => {
  const h = createHash('sha256');
  createReadStream(path).on('data', d => h.update(d)).on('end', () => ok(h.digest('hex'))).on('error', fail);
});
export const sha256 = data => createHash('sha256').update(data).digest('hex');

/** Recording -> media path, split and expected hash from the tracked manifest. */
export async function recording(id) {
  const sessions = JSON.parse(await readFile(join(ROOT, 'datasets/sessions.json'), 'utf8'));
  const r = sessions.recordings.find(x => x.recording_id === id);
  if (!r) throw new Error(`Unknown recording ${id}`);
  const sealed = SEALED.includes(id);
  return {
    recording_id: id, split: r.split, sealed, expected_sha256: r.media_sha256,
    media_path: join(ROOT, sealed ? `datasets/sealed-heldout/${id}.mp4` : r.media_path),
    truth_path: join(ROOT, sealed ? `datasets/sealed-heldout/${id}.truth.json` : r.truth_path),
  };
}

/** The frozen baseline video configuration (configs/final-demo.json), resolved by the backend schema. */
export async function baselineConfig() {
  const { VideoSchema } = await import(join(BUILD, 'backend/schema.js'));
  const raw = JSON.parse(await readFile(join(ROOT, 'configs/final-demo.json'), 'utf8')).video.configuration;
  const configuration = VideoSchema.parse(raw);
  // Same hash rule as RunManager.create: sha256(JSON.stringify(validated configuration)).
  return { source: 'configs/final-demo.json#video.configuration', raw, configuration, config_hash: sha256(JSON.stringify(configuration)) };
}

/** Engine fingerprint computed by the existing RunManager code path. */
export async function engineIdentity() {
  const { RunManager } = await import(join(BUILD, 'backend/manager.js'));
  const dir = await mkdtemp(join(tmpdir(), 'fsoc-p2-'));
  const cwd = process.cwd(); process.chdir(ROOT);
  try {
    const m = new RunManager(dir, { info() {}, warn() {}, error() {} });
    await m.initialize();
    return { engine_version: m.engineVersion, build_identity: m.buildIdentity };
  } finally { process.chdir(cwd); await rm(dir, { recursive: true, force: true }); }
}

/** Git HEAD plus an exact content id of the (uncommitted) working tree, without touching refs or the real index. */
export function gitIdentity() {
  const git = (args, env = {}) => execFileSync('git', args, { cwd: ROOT, env: { ...process.env, ...env } }).toString().trim();
  const index = join(tmpdir(), `fsoc-p2-index-${process.pid}`);
  try {
    git(['read-tree', 'HEAD'], { GIT_INDEX_FILE: index });
    git(['add', '-A'], { GIT_INDEX_FILE: index });
    return { head: git(['rev-parse', 'HEAD']), branch: git(['branch', '--show-current']),
      working_tree_id: git(['write-tree'], { GIT_INDEX_FILE: index }),
      working_tree_id_kind: 'git tree hash of HEAD + all tracked/untracked non-ignored files (uncommitted)',
      dirty: git(['status', '--porcelain']).length > 0 };
  } finally { execFileSync('rm', ['-f', index]); }
}

export function toolVersions() {
  const first = cmd => execFileSync(cmd, ['-version']).toString().split('\n')[0];
  let power = null; try { power = execFileSync('pmset', ['-g', 'batt']).toString().trim().split('\n').slice(-1)[0].trim(); } catch {}
  return { node: process.version, ffmpeg: first(process.env.FSOC_FFMPEG || 'ffmpeg'), ffprobe: first(process.env.FSOC_FFPROBE || 'ffprobe'), platform: `${process.platform}-${process.arch}`,
    cpu: `${os.cpus()[0]?.model} x${os.cpus().length}`, loadavg_1_5_15: os.loadavg(), power,
    timing_caveat: 'Shared developer laptop with unrelated background load; FPS figures are environment-dependent measurements, not a qualified performance envelope.' };
}

/** Run the unchanged production worker on one video; returns rows as emitted to durable NDJSON. */
export async function runWorker({ runId, configuration, config_hash, engine_version, videoPath, directory }) {
  const run = { run_id: runId, mode: 'video', configuration, config_hash, engine_version, source: {} };
  let source = null, done = null; const started = performance.now();
  await new Promise((ok, fail) => {
    const w = new Worker(join(BUILD, 'backend/worker.js'), { workerData: { run, directory, videoPath } });
    w.on('message', m => { if (m.type === 'source') source = { ...source, ...m.source }; if (m.type === 'done') done = m; });
    w.on('error', fail);
    w.on('exit', code => code === 0 ? ok() : fail(new Error(`worker exit ${code}`)));
  });
  const wall_ms = performance.now() - started;
  if (done?.status !== 'COMPLETED') throw new Error(`Worker did not complete: ${JSON.stringify(done?.error ?? done)}`);
  const rows = (await readFile(join(directory, `${runId}.ndjson`), 'utf8')).split('\n').filter(Boolean).map(l => JSON.parse(l));
  return { rows, source, metrics: done.metrics, wall_ms, ndjson: join(directory, `${runId}.ndjson`) };
}

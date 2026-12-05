// Reuse the existing supervisor and run APIs. No tracking implementation lives here.
import { readFile, stat, mkdir } from 'node:fs/promises';
import { openSync, closeSync } from 'node:fs';
import { basename, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';

const root = fileURLToPath(new URL('..', import.meta.url));
const manifest = JSON.parse(await readFile(new URL('../configs/final-demo.json', import.meta.url), 'utf8'));
const action = process.argv[2] || 'help';
const base = process.env.FSOC_TEST_URL || `http://127.0.0.1:${manifest.environment.FSOC_PORT}`;
async function json(path, init) {
  const response = await fetch(base + path, init);
  const body = await response.json();
  if (!response.ok) throw new Error(`${path}: ${response.status} ${JSON.stringify(body)}`);
  return body;
}
if (action === 'check') {
  const require = createRequire(import.meta.url);
  const { RunSchema } = require(resolve(root, '.backend/backend/schema.js'));
  RunSchema.parse(manifest.simulation);
  RunSchema.parse(manifest.video.configuration);
  console.log(JSON.stringify({ result: 'PASS', checked: 'Both demo configurations validate against the compiled backend schema', manifest }, null, 2));
} else if (action === 'start' && process.argv.includes('--background')) {
  const logDirectory = resolve(root, 'runs/final-demo');
  await mkdir(logDirectory, { recursive: true });
  const logPath = resolve(logDirectory, 'startup.log');
  const log = openSync(logPath, 'a');
  const child = spawn(process.execPath, [fileURLToPath(import.meta.url), 'start'], {
    cwd: root, env: process.env, detached: true, stdio: ['ignore', log, log],
  });
  child.on('error', error => { console.error(error); process.exitCode = 1; });
  child.unref(); closeSync(log);
  console.log(JSON.stringify({ supervisor_pid: child.pid, log: logPath, dashboard: 'http://127.0.0.1:3017/dashboard', note: 'Build/startup continues in the background; inspect startup.log for readiness.' }, null, 2));
} else if (action === 'start') {
  const child = spawn(process.execPath, [resolve(root, 'scripts/fsoc-demo.mjs')], {
    cwd: root,
    env: { ...process.env, ...manifest.environment, FSOC_RUNS_DIR: process.env.FSOC_RUNS_DIR || resolve(root, 'runs/final-demo') },
    stdio: 'inherit',
  });
  process.on('SIGINT', () => child.kill('SIGINT'));
  process.on('SIGTERM', () => child.kill('SIGTERM'));
  child.on('exit', code => { process.exitCode = code ?? 1; });
} else if (action === 'simulation') {
  const run = await json('/api/runs', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(manifest.simulation) });
  await json(`/api/runs/${run.run_id}/start`, { method: 'POST' });
  console.log(JSON.stringify({ run_id: run.run_id, state: `${base}/api/runs/${run.run_id}`, configuration: manifest.simulation }, null, 2));
} else if (action === 'video') {
  const path = process.argv[3];
  if (!path || basename(path) !== manifest.video.original_filename)
    throw new Error(`Pass the original TRAIN recording named ${manifest.video.original_filename}. Sealed recordings are not accepted by this demo command.`);
  if (!(await stat(path)).isFile()) throw new Error('Video input must be a regular file');
  const form = new FormData();
  form.append('config', JSON.stringify(manifest.video.configuration));
  form.append('file', new Blob([await readFile(path)], { type: 'video/mp4' }), basename(path));
  const run = await json('/api/video/analyze', { method: 'POST', body: form });
  console.log(JSON.stringify({ run_id: run.run_id, recording_id: manifest.video.recording_id, split: manifest.video.split, state: `${base}/api/runs/${run.run_id}` }, null, 2));
} else {
  console.log('Usage: node scripts/fsoc-final-demo.mjs check|start [--background]|simulation|video /path/to/20260920_064259.mp4\nstart uses the existing supervisor, recompiles, and replaces same-checkout listeners on the configured demo ports.');
}

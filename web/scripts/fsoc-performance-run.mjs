/** Isolated worker timing/equality harness. Never uploads media or starts a server. */
import { createReadStream } from 'node:fs';
import { createInterface } from 'node:readline';
import { Worker } from 'node:worker_threads';
import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { resolve, join } from 'node:path';
import assert from 'node:assert/strict';
const [build, videoPath, recordPath, output, reference] = process.argv.slice(2);
if (!output) throw new Error('Usage: node scripts/fsoc-performance-run.mjs BUILD VIDEO RUN_JSON OUTPUT [REFERENCE_OUTPUT]');
if (/real_00(?:09|10|11)/.test(videoPath)) throw new Error('Sealed recordings are prohibited');
await mkdir(output, { recursive: true });
const prior = JSON.parse(await readFile(recordPath, 'utf8'));
const run = { ...prior, run_id: 'performance', configuration: { ...prior.configuration, realtime: false, ml_mode: 'off' } };
const normalize = value => Array.isArray(value) ? value.map(normalize) : value && typeof value === 'object' ? Object.fromEntries(Object.entries(value).filter(([key]) => !['processingMs', 'processing_fps', 'preview_ms', 'fps'].includes(key)).map(([key, val]) => [key, normalize(val)])) : value;
const previews = [], telemetryHash = createHash('sha256'); let frameCount = 0; let source, done;
const start = performance.now();
await new Promise((resolveDone, reject) => {
  const worker = new Worker(resolve(build, 'backend/worker.js'), { workerData: {run, directory: resolve(output), videoPath: resolve(videoPath)}, env: {...process.env, FSOC_WORKER_PROFILE: resolve(output, 'profile.json')} });
  worker.on('message', message => {
    if (message.type === 'source') source = message.source;
    if (message.type === 'batch') {
      for (const row of message.rows) { telemetryHash.update(JSON.stringify(normalize(row)) + '\n'); frameCount++; }
      assert.equal(message.preview.frame, message.rows.at(-1).seq, 'preview matches newest emitted frame');
      previews.push({frame: message.preview.frame, hash: createHash('sha256').update(message.preview.grayBase64).update(message.preview.rgbBase64 || '').digest('hex')});
    }
    if (message.type === 'done') done = message;
  });
  worker.on('error', reject);
  worker.on('exit', code => code === 0 ? resolveDone() : reject(new Error('worker exit ' + code)));
});
if (done?.status !== 'COMPLETED') {
 await writeFile(join(output, 'failure.json'), JSON.stringify(done, null, 2));
 throw new Error('Worker did not complete; see ' + join(output, 'failure.json'));
}
const wallMs = performance.now() - start;
const hash = telemetryHash.digest('hex');
const durableHash = createHash('sha256'); let durableCount = 0;
for await (const line of createInterface({input: createReadStream(join(output, 'performance.ndjson')), crlfDelay: Infinity})) {
 if (!line) continue;
 durableHash.update(JSON.stringify(normalize(JSON.parse(line))) + '\n'); durableCount++;
}
assert.equal(durableCount, frameCount);
assert.equal(durableHash.digest('hex'), hash, 'durable observations equal worker telemetry');
const result = { source_video: videoPath, configuration: run.configuration, source, metrics: done.metrics, independent_wall_ms: wallMs, independent_wall_fps: frameCount * 1000 / wallMs, normalized_tracking_sha256: hash, frames: frameCount, previews, status: done.status, equality: reference ? 'pending' : 'baseline' };
if (reference) {
 const before = JSON.parse(await readFile(join(reference, 'result.json'), 'utf8'));
 assert.equal(hash, before.normalized_tracking_sha256, 'all non-timing tracking fields must be identical');
 if (before.previews) assert.deepEqual(previews, before.previews, 'every published preview frame and image must be identical');
 result.equality = before.previews ? 'PASS: every non-timing row and published preview matches baseline' : 'PASS: every non-timing row matches baseline; baseline previews not retained';
}
await writeFile(join(output, 'result.json'), JSON.stringify(result, null, 2));
console.log(JSON.stringify({output, ...result, previews: previews.length}, null, 2));

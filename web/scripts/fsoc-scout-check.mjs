import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { createRequire } from 'node:module';

const root = resolve(import.meta.dirname, '..');
const output = mkdtempSync(join(tmpdir(), 'fsoc-scout-check-'));
const compile = spawnSync(process.execPath, [join(root, 'node_modules/typescript/lib/tsc.js'), 'src/lib/fsoc-scout/runner.ts', '--outDir', output, '--module', 'commonjs', '--moduleResolution', 'node', '--target', 'es2022', '--esModuleInterop', '--skipLibCheck', '--strict'], { cwd: root, encoding: 'utf8' });
assert.equal(compile.status, 0, compile.stdout + compile.stderr);
const require = createRequire(import.meta.url);
const { PerformanceLog, csvCell, samplesCsv } = require(join(output, 'lib/fsoc-scout/metrics.js'));
const { VideoTracker } = require(join(output, 'lib/fsoc-scout/video-tracker.js'));
const { probeVideo, decodeVideo } = require(join(output, 'lib/fsoc-scout/video-decoder.js'));
const { parseSimulation, startSimulation, snapshot, report, startVideo, scoreVideoReferences } = require(join(output, 'lib/fsoc-scout/runner.js'));
const base = { seq: 1, t: 0, dt: 1, state: 'SCANNING', detected: true, accepted: true, u: 5, v: 5, centroidErrorPx: 0, boresightOffsetPx: 0, truthPointingErrorPx: 0, processingMs: 2, snrDb: 30, azCmdDegS: 0, elCmdDegS: 0 };
const metrics = new PerformanceLog();
metrics.add(base);
metrics.add({ ...base, seq: 2, t: 1, state: 'TRACKING', centroidErrorPx: 5 });
metrics.add({ ...base, seq: 3, t: 2, state: 'DEGRADED', detected: false, accepted: false, centroidErrorPx: null, boresightOffsetPx: null });
metrics.add({ ...base, seq: 4, t: 3, state: 'TRACKING', centroidErrorPx: 0 });
const m = metrics.summary(2);
assert.equal(m.centroidErrorPx.samples, 3);
assert.equal(m.centroidErrorPx.rmse, Math.sqrt(25 / 3));
assert.equal(m.acquisitionTimeSec, 1);
assert.deepEqual(m.reacquisitionTimesSec, [1]);
assert.equal(m.lockRetentionPercent, 50);
assert.equal(m.postAcquisitionLossPercent, 100 / 3);
assert.equal(m.processingFps, 500);
assert.equal(m.wallThroughputFps, 2);
assert.equal(new PerformanceLog().summary(0).centroidErrorPx.rmse, null);
assert.throws(() => metrics.add({ ...base, t: 3 }), /increase/);
assert.match(csvCell(' =SUM(1,2)'), /'/);
assert.equal(csvCell(-3), '"-3"');
assert.equal(samplesCsv(metrics.rows).trim().split('\r\n').length, 5);
assert.throws(() => parseSimulation({ durationSec: -1 }));
assert.throws(() => parseSimulation({ disturbance: { vibration: 100 } }));
assert.throws(() => parseSimulation({ realtime: 'false' }));

function pixels(w, h, x, y, visible = true) {
  const gray = new Uint8ClampedArray(w * h).fill(12);
  if (visible) for (let yy = Math.max(0, Math.floor(y - 8)); yy <= Math.min(h - 1, Math.ceil(y + 8)); yy++) {
    for (let xx = Math.max(0, Math.floor(x - 8)); xx <= Math.min(w - 1, Math.ceil(x + 8)); xx++) {
      gray[yy * w + xx] = 12 + 220 * Math.exp(-((xx - x) ** 2 + (yy - y) ** 2) / 8);
    }
  }
  return gray;
}

const tracker = new VideoTracker(640, 480);
let tracked;
for (let i = 0; i < 30; i++) tracked = tracker.process(pixels(640, 480, 120 + i * 0.2, 140), i + 1, i / 30, 1 / 30, { u: 120 + i * 0.2, v: 140 });
assert.equal(tracked.state, 'TRACKING', 'Off-centre beacon must acquire in MP4 mode');
assert.ok(tracked.centroidErrorPx < 0.1);
assert.ok(tracked.boresightOffsetPx > 100);
assert.ok(tracked.azCmdDegS < 0 && tracked.elCmdDegS > 0, 'PID command signs');
for (let i = 30; i < 120; i++) tracked = tracker.process(pixels(640, 480, 0, 0, false), i + 1, i / 30, 1 / 30);
assert.equal(tracked.state, 'SCANNING');
assert.equal(tracked.u, null);
assert.equal(tracked.centroidErrorPx, null);
for (let i = 120; i < 135; i++) tracked = tracker.process(pixels(640, 480, 500, 300), i + 1, i / 30, 1 / 30);
assert.equal(tracked.state, 'TRACKING', 'Must reacquire after >maxCoast dropout and relocation');
assert.throws(() => tracker.process(new Uint8ClampedArray(3), 140, 5, 1 / 30));

const sim = startSimulation(parseSimulation({ durationSec: 15, realtime: false }));
await sim.task;
assert.equal(sim.status, 'completed', sim.error ?? '');
assert.equal(sim.log.rows.length, 900);
assert.ok(snapshot(sim).summary.centroidErrorPx.samples > 100);
assert.ok(snapshot(sim).summary.acquisitionTimeSec !== null);
assert.equal(sim.reportsSaved, true);
assert.equal(JSON.parse(readFileSync(join(sim.reportDirectory, 'report.json'), 'utf8')).samples.length, 900);
const repeat = startSimulation(parseSimulation({ durationSec: 15, realtime: false }));
await repeat.task;
assert.deepEqual(sim.log.rows.map(r => [r.state, r.u, r.v, r.centroidErrorPx]), repeat.log.rows.map(r => [r.state, r.u, r.v, r.centroidErrorPx]), 'Fresh engines must replay deterministically');

function fixture(w, h, frames, name) {
  const path = join(output, name);
  const raw = Buffer.concat(Array.from({ length: frames }, (_, i) => Buffer.from(pixels(w, h, w * 0.35 + i * 0.4, h * 0.4, !(i >= 40 && i < 49)))));
  const result = spawnSync(process.env.FSOC_FFMPEG || 'ffmpeg', ['-nostdin', '-v', 'error', '-f', 'rawvideo', '-pixel_format', 'gray', '-video_size', `${w}x${h}`, '-framerate', '30', '-i', 'pipe:0', '-an', '-c:v', 'libx264', '-threads', '1', '-crf', '10', '-pix_fmt', 'yuv420p', path], { input: raw, maxBuffer: 2 * 1024 * 1024 });
  assert.equal(result.status, 0, result.stderr.toString());
  return path;
}

const mp4 = fixture(640, 480, 90, 'beacon-640x480-30fps.mp4');
const info = await probeVideo(mp4);
assert.equal(info.fps, 30);
assert.equal(info.timestamps.length, 90);
let decoded = 0;
await decodeVideo(mp4, info, new AbortController().signal, async gray => {
  assert.equal(gray.length, 640 * 480); decoded++;
});
assert.equal(decoded, 90);
const large = fixture(2000, 2000, 3, 'beacon-2000x2000-30fps.mp4');
const largeInfo = await probeVideo(large);
assert.equal(largeInfo.sourceWidth, 2000);
assert.equal(largeInfo.sourceHeight, 2000);
const largeTracker = new VideoTracker(largeInfo.width, largeInfo.height);
await decodeVideo(large, largeInfo, new AbortController().signal, async (gray, i) => {
  const result = largeTracker.process(gray, i + 1, i / 30, 1 / 30);
  assert.ok(result.detected);
  const sourceU = (result.u + 0.5) / largeInfo.scaleX - 0.5;
  assert.ok(Math.abs(sourceU - (700 + i * 0.4)) < 0.3, 'Source coordinate preserved through analysis scaling');
});
// startVideo owns/removes uploaded input, so give it a copy.
const copy = join(output, 'video-run.mp4'); writeFileSync(copy, readFileSync(mp4));
const video = startVideo(copy, 'test.mp4');
await video.task;
assert.equal(video.status, 'completed', video.error ?? '');
assert.equal(video.log.rows.length, 90);
const videoSummary = snapshot(video).summary;
assert.equal(videoSummary.centroidErrorPx.rmse, null, 'No fake ground truth');
assert.ok(videoSummary.acquisitionTimeSec < 1);
assert.ok(videoSummary.reacquisitionTimesSec.length >= 1);
assert.ok(videoSummary.detectionRatePercent < 100);
assert.ok(videoSummary.boresightOffsetPx.mean > 50);
assert.equal(report(video).metadata.ptzBypassed, true);
const refs = Array.from({ length: 90 }, (_, i) => ({ frameIndex: i, u: 224 + i * 0.4, v: 192 })).filter(r => !(r.frameIndex >= 40 && r.frameIndex < 49));
writeFileSync(join(output, 'references.json'), JSON.stringify(refs));
const commands = video.log.rows.map(r => [r.u, r.v, r.azCmdDegS, r.elCmdDegS]);
await scoreVideoReferences(video.id, refs);
assert.ok(snapshot(video).summary.centroidErrorPx.rmse < 0.3);
assert.equal(snapshot(video).summary.centroidErrorPx.samples, 81);
assert.deepEqual(video.log.rows.map(r => [r.u, r.v, r.azCmdDegS, r.elCmdDegS]), commands, 'Post-hoc truth cannot change tracking');
await assert.rejects(scoreVideoReferences(video.id, [refs[0], refs[0]]), /unique/);
const results = { output, fixtures: [mp4, large], simulation: snapshot(sim).summary, video: videoSummary };
writeFileSync(join(output, 'validation.json'), JSON.stringify(results, null, 2));
console.log(JSON.stringify(results, null, 2));

if (process.argv.includes('--http')) {
  const baseUrl = process.env.FSOC_TEST_URL || 'http://127.0.0.1:3017/api/fsoc/scout';
  async function post(body) {
    return fetch(baseUrl, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  }
  assert.equal((await fetch(baseUrl)).status, 200);
  assert.equal((await post({ action: 'simulation', durationSec: -1 })).status, 400);
  const started = await (await post({ action: 'simulation', durationSec: 3, realtime: false })).json();
  async function finish(id) {
    for (let attempt = 0; attempt < 240; attempt++) {
      const status = await (await fetch(`${baseUrl}?id=${id}`)).json();
      if (status.status !== 'running' && status.reportsSaved) { assert.equal(status.status, 'completed', status.error ?? ''); return status; }
      await new Promise(resolve => setTimeout(resolve, 100));
    }
    throw new Error('HTTP run timeout');
  }
  const done = await finish(started.id);
  assert.equal(done.summary.frames, 180);
  const csv = await fetch(`${baseUrl}?id=${started.id}&format=csv`);
  assert.match(csv.headers.get('content-disposition'), /attachment/);
  assert.equal((await csv.text()).trim().split('\r\n').length, 181);
  const uploaded = await fetch(`${baseUrl}?action=video&name=test.mp4`, { method: 'POST', headers: { 'Content-Type': 'video/mp4' }, body: readFileSync(mp4) });
  assert.equal(uploaded.status, 202);
  const uploadStatus = await uploaded.json();
  const videoDone = await finish(uploadStatus.id);
  assert.equal(videoDone.summary.frames, 90);
  assert.equal(videoDone.summary.centroidErrorPx.rmse, null);
  const scored = await (await post({ action: 'references', id: uploadStatus.id, references: refs })).json();
  assert.ok(scored.summary.centroidErrorPx.rmse < 0.3);
  const invalidUpload = await fetch(`${baseUrl}?action=video`, { method: 'POST', body: '' });
  assert.equal(invalidUpload.status, 400);
  const benchmark = await (await post({ action: 'benchmark', durationSec: 15 })).json();
  assert.equal(benchmark.results.length, 5);
  for (const result of benchmark.results) { assert.equal(result.status, 'completed'); assert.equal(result.summary.frames, 900); }
  assert.ok(benchmark.results.find(r => r.scenario === 'reacquisition').summary.reacquisitionTimesSec.length > 0);
  const live = await (await post({ action: 'simulation', durationSec: 20, realtime: true })).json();
  await new Promise(resolve => setTimeout(resolve, 250));
  await post({ action: 'stop', id: live.id });
  await new Promise(resolve => setTimeout(resolve, 250));
  const stopped = await (await fetch(`${baseUrl}?id=${live.id}`)).json();
  assert.equal(stopped.status, 'stopped');
  assert.ok(stopped.summary.frames < 1200);
  console.log(JSON.stringify({ http: 'PASS', simulationId: started.id, videoId: uploadStatus.id, stoppedId: live.id }));
}

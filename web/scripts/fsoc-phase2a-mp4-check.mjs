/** Phase 2A: deterministic MP4 ingestion verification on a DEVELOPMENT recording.
 * Proves MP4 file -> decoder -> actual frame -> detector -> centroid/tracker, using
 * the unchanged compiled backend. Refuses sealed recordings.
 * Usage: node scripts/fsoc-phase2a-mp4-check.mjs [real_0006] [OUTPUT_DIR] */
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { BUILD, ROOT, SEALED, recording, sha256, sha256File, baselineConfig, engineIdentity, gitIdentity, toolVersions, runWorker } from './phase2/common.mjs';

const id = process.argv[2] ?? 'real_0006';
if (SEALED.includes(id)) throw new Error('Phase 2A uses development recordings only; sealed recordings are refused');
const out = process.argv[3] ?? join(ROOT, 'docs/implementation/phase2-20260926/2a', id);
await mkdir(out, { recursive: true });

const { Mp4FrameSource } = await import(join(BUILD, 'lib/fsoc-scout/frame-source.js'));
const { VideoTracker } = await import(join(BUILD, 'lib/fsoc-scout/video-tracker.js'));
const { FramePerception } = await import(join(BUILD, 'sim/perception.js'));

const checks = [];
const check = (name, fn) => { try { fn(); checks.push({ name, status: 'PASS' }); } catch (e) { checks.push({ name, status: 'FAIL', error: e.message }); } };

// 1. Identity of the input file.
const rec = await recording(id);
assert.ok(!rec.sealed && rec.split !== 'sealed_test');
const mediaSha = await sha256File(rec.media_path);
check('media sha256 matches datasets/sessions.json', () => assert.equal(mediaSha, rec.expected_sha256));

// 2. Independent container facts (separate ffprobe pass with full frame count).
const probe = JSON.parse(execFileSync(process.env.FSOC_FFPROBE || 'ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-count_frames',
  '-show_entries', 'stream=codec_name,pix_fmt,width,height,avg_frame_rate,r_frame_rate,nb_read_frames:frame=pts_time', '-of', 'json', rec.media_path], { maxBuffer: 64 << 20 }));
const stream = probe.streams[0];
const pts = probe.frames.map(f => Number(f.pts_time));
const [num, den] = stream.avg_frame_rate.split('/').map(Number);

const { configuration, config_hash, source: configSource } = await baselineConfig();
const c = configuration;
const source = await Mp4FrameSource.open(rec.media_path, c.target_profile === 'green_laser' ? 'rgb24' : 'gray');
const info = source.info;
check('frame count: pipeline probe == independent ffprobe nb_read_frames == pts list', () => {
  assert.equal(info.timestamps.length, Number(stream.nb_read_frames)); assert.equal(pts.length, Number(stream.nb_read_frames));
});
check('fps: pipeline == ffprobe avg_frame_rate, 30 FPS class', () => { assert.equal(info.fps, num / den); assert.ok(Math.abs(info.fps - 30) < 0.5); });
check('resolution: source == ffprobe; analysis == source (no scaling at 1080p cap)', () => {
  assert.deepEqual([info.sourceWidth, info.sourceHeight], [stream.width, stream.height]);
  assert.deepEqual([info.width, info.height, info.scaleX, info.scaleY], [stream.width, stream.height, 1, 1]);
});
check('timestamps: pipeline relative PTS == independent pts_time - first (1e-6 s)', () => {
  pts.forEach((p, i) => assert.ok(Math.abs(info.timestamps[i] - (p - pts[0])) <= 1e-6, `frame ${i}`));
});

// 3. Independent single-frame decodes for byte comparison.
const last = info.timestamps.length - 1;
const probeFrames = [0, 1, Math.floor(last / 2), last];
const independent = new Map(probeFrames.map(k => [k, sha256(execFileSync(process.env.FSOC_FFMPEG || 'ffmpeg', ['-v', 'error', '-noautorotate', '-i', rec.media_path,
  '-map', '0:v:0', '-vf', `select=eq(n\\,${k})`, '-frames:v', '1', '-fps_mode', 'passthrough', '-pix_fmt', 'rgb24', '-f', 'rawvideo', 'pipe:1'], { maxBuffer: 64 << 20 }))]));

// 4. Tracker constructed exactly as src/backend/worker.ts runVideo does.
const tracker = new VideoTracker(info.width, info.height, { fovX: c.fov_deg.x, fovY: c.fov_deg.y, maxRate: c.gimbal_rate_deg_s, maxAzRate: c.pan_rate_deg_s ?? c.gimbal_rate_deg_s, maxElRate: c.tilt_rate_deg_s ?? c.gimbal_rate_deg_s, maxAzAccel: c.pan_acceleration_deg_s2, maxElAccel: c.tilt_acceleration_deg_s2, ...(c.beacon_geometry ? { beaconGeometry: { shape: c.beacon_geometry.shape, sizePx: c.beacon_geometry.size_px } } : {}) }, c.target_profile === 'green_laser' ? c.green : undefined);
assert.equal(c.preprocess, 'none', 'baseline has no preprocessing; this check replicates that path only');
check('MP4 frames enter the shared FramePerception boundary', () => assert.ok(tracker.perception instanceof FramePerception));

// Spies record what the detector actually receives; they do not alter arguments or results.
let current = null;
const perceptionDetect = tracker.perception.detect.bind(tracker.perception);
tracker.perception.detect = (frame, gate, gray) => { current.perception = { sameBuffer: frame.pixels === current.buffer, sha: sha256(frame.pixels), kind: frame.source.kind }; return perceptionDetect(frame, gate, gray); };
const detector = tracker.greenProfile ?? tracker.detector;
const detectorDetect = detector.detect.bind(detector);
detector.detect = (pixels, ...rest) => { current.detector = { sameBuffer: pixels === current.buffer, sha: sha256(pixels) }; return detectorDetect(pixels, ...rest); };

const frames = [], samples = [];
let expected = 0, trackerMs = 0; const t0 = performance.now();
await source.consume(new AbortController().signal, async frame => {
  const decodedSha = sha256(frame.pixels);
  current = { buffer: frame.pixels };
  assert.equal(frame.index, expected++, 'frame index continuity');
  const gray = new Uint8ClampedArray(frame.width * frame.height), p = frame.pixels;
  for (let i = 0; i < gray.length; i++) gray[i] = Math.round(.299 * p[3 * i] + .587 * p[3 * i + 1] + .114 * p[3 * i + 2]);
  const s = performance.now();
  const sample = tracker.processFrame(frame, undefined, gray);
  trackerMs += performance.now() - s;
  frames.push({ index: frame.index, seq: frame.seq, t: frame.timestampSec, pts: frame.sourceTimestampSec, dt: frame.durationSec, w: frame.width, h: frame.height, bytes: frame.pixels.length, sha: decodedSha, perception: current.perception, detector: current.detector });
  samples.push({ seq: sample.seq, t: sample.t, state: sample.state, detected: sample.detected, accepted: sample.accepted, u: sample.u, v: sample.v, snrDb: sample.snrDb });
});
const directWallMs = performance.now() - t0;

check('decoded count == probed count; indices 0..N-1 exactly once, in order', () => {
  assert.equal(frames.length, info.timestamps.length);
  frames.forEach((f, i) => { assert.equal(f.index, i); assert.equal(f.seq, i + 1); });
});
check('frame clock strictly increasing and equal to probed timestamps; positive durations', () => frames.forEach((f, i) => {
  assert.equal(f.t, info.timestamps[i]); assert.ok(f.dt > 0); if (i) assert.ok(f.t > frames[i - 1].t);
}));
check('decoded frame dimensions and buffer size match source (rgb24)', () => frames.forEach(f => { assert.deepEqual([f.w, f.h, f.bytes], [info.width, info.height, info.width * info.height * 3]); }));
check('decoded bytes == independent ffmpeg single-frame decode (first, second, middle, last)', () => probeFrames.forEach(k => assert.equal(frames[k].sha, independent.get(k), `frame ${k}`)));
check('detector receives the actual decoded buffer (same object and same SHA-256) for every frame', () => frames.forEach(f => {
  assert.ok(f.perception?.sameBuffer && f.detector?.sameBuffer, `frame ${f.index}`);
  assert.equal(f.perception.sha, f.sha); assert.equal(f.detector.sha, f.sha); assert.equal(f.perception.kind, 'mp4');
}));
const contentRepeats = frames.filter((f, i) => i && f.sha === frames[i - 1].sha).length;

// 5. The unchanged production worker on the same file must produce identical tracking output.
const engine = await engineIdentity();
const worker = await runWorker({ runId: `phase2a-${id}`, configuration: c, config_hash, engine_version: engine.engine_version, videoPath: rec.media_path, directory: out });
const pick = r => ({ seq: r.seq, t: r.t, state: r.state, detected: r.detected, accepted: r.accepted, u: r.u, v: r.v, snrDb: r.snrDb });
check('production worker: same frame count, frame_index/PTS per row, and identical non-timing tracking output', () => {
  assert.equal(worker.rows.length, frames.length);
  worker.rows.forEach((r, i) => {
    assert.equal(r.frame_input.frame_index, i); assert.ok(Math.abs(r.frame_input.source_timestamp_s - frames[i].pts) <= 1e-9);
    assert.deepEqual(pick(r), samples[i], `row ${i}`);
  });
});
check('tracker output is non-trivial on this recording (detections and centroids present)', () => assert.ok(samples.filter(s => s.detected && Number.isFinite(s.u)).length > 0));

const detected = samples.filter(s => s.detected).length;
const result = {
  phase: '2A', scope: 'MP4 ingestion verification on a DEVELOPMENT recording; not a performance or PS compliance result',
  recording: { recording_id: id, split: rec.split, media_path: rec.media_path, media_sha256: mediaSha },
  container: { codec: stream.codec_name, pix_fmt: stream.pix_fmt, width: stream.width, height: stream.height, avg_frame_rate: stream.avg_frame_rate, r_frame_rate: stream.r_frame_rate, nb_read_frames: Number(stream.nb_read_frames) },
  pipeline: { frames: frames.length, fps: info.fps, duration_s: info.durationSec, first_pts_s: info.startTimeSec, analysis: [info.width, info.height], scale: [info.scaleX, info.scaleY], rotation_deg: info.rotationDeg,
    interval_s: { min: Math.min(...info.intervals), max: Math.max(...info.intervals) }, independent_frames_compared: probeFrames,
    content_identical_consecutive_frames: contentRepeats, content_repeat_note: 'Byte-identical consecutive decoded frames present in the file itself; the pipeline delivered every index exactly once.' },
  tracking_summary: { detected_frames: detected, tracked_frames: samples.filter(s => s.state === 'TRACKING').length, note: 'Detections are not scored against truth in 2A.' },
  runtime: { tracker_only_fps: frames.length * 1000 / trackerMs, direct_wall_fps_including_decode: frames.length * 1000 / directWallMs,
    worker_processing_fps: worker.metrics.processingFps, worker_wall_throughput_fps: worker.metrics.wallThroughputFps, worker_independent_wall_fps: frames.length * 1000 / worker.wall_ms,
    definitions: 'tracker_only: frames / sum(processFrame ms). direct_wall: frames / wall time incl. decode+gray conversion. worker_*: existing PerformanceLog definitions plus independent wall clock.' },
  configuration: { source: configSource, config_hash, configuration: c },
  provenance: { git: gitIdentity(), engine, tools: toolVersions(), created_utc: new Date().toISOString(), worker_ndjson: worker.ndjson, worker_source_message: worker.source },
  checks, status: checks.every(x => x.status === 'PASS') ? 'PASS' : 'FAIL',
};
await writeFile(join(out, 'result.json'), JSON.stringify(result, null, 2));
await writeFile(join(out, 'frames.ndjson'), frames.map((f, i) => JSON.stringify({ ...f, sample: samples[i] })).join('\n') + '\n');
console.log(JSON.stringify({ status: result.status, checks, pipeline: result.pipeline, runtime: result.runtime, tracking_summary: result.tracking_summary }, null, 2));
if (result.status !== 'PASS') process.exit(1);

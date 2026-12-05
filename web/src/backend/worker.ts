import { parentPort, workerData } from 'node:worker_threads';
import { open, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { setTimeout as delay, setImmediate as yieldTurn } from 'node:timers/promises';
import { TrackingEngine } from '../sim/engine';
import { VirtualCamera, makeProjection } from '../sim/camera';
import { makeRng } from '../sim/mathx';
import { PerformanceLog, simulationSample, csvCell } from '../lib/fsoc-scout/metrics';
import { ReferenceScorer } from '../lib/fsoc-scout/reference-scoring';
import { VideoTracker } from '../lib/fsoc-scout/video-tracker';
import { LiveCameraSource } from '../lib/fsoc-scout/live-camera-source';
import { Mp4FrameSource } from '../lib/fsoc-scout/frame-source';
import { DISTURBANCE_SEMANTICS } from './disturbance-contract';
import { createSimulationRun, cgtOverrides } from './sim-run';
import { PixelPipeline, median3 } from './pixels';
import { prepareShadow, ShadowScorer } from './ml-shadow';
import { analysisRaster, MAX_ANALYSIS_PIXELS, PS_FOCAL_PX, trackerOptions } from '../lib/benchmark/ps-benchmark';
import type { WorkerInput, WorkerMessage, Telemetry, Preview } from './types';
import type { Sample } from '../lib/fsoc-scout/metrics';
import type { TrajectoryId } from '../sim/types';

const { run, directory, videoPath } = workerData as WorkerInput;
const port = parentPort!;
const abort = new AbortController();
port.on('message', message => { if (message.type === 'stop') abort.abort(); });
// Opt-in diagnostics; disabled during ordinary runs and never used by tracking.
const profilePath = process.env.FSOC_WORKER_PROFILE;
const profile = { probe_ms: 0, decode_wall_ms: 0, video_callback_ms: 0, frames: 0, batches: 0, preview_count: 0, preview_ms: 0, csv_serialize_ms: 0, csv_write_ms: 0, ndjson_serialize_ms: 0, ndjson_write_ms: 0, post_ms: 0, emit_ms: 0, candidate_count: 0, candidate_max: 0, candidate_json_bytes: 0, csv_bytes: 0, ndjson_bytes: 0, preview_bytes: 0 };
const post = (message: WorkerMessage) => {
  const begin = profilePath ? performance.now() : 0;
  port.postMessage(message); // Structured clone is performed by worker_threads.
  if (profilePath) profile.post_ms += performance.now() - begin;
};
const log = new PerformanceLog(0);
const referenceScorer = new ReferenceScorer();
const started = performance.now();
let rows: Telemetry[] = [];
let lastPreview: Preview;
// Only the newest preview in each batch is observable. Defer its construction
// until flush for immutable decoded video frames, including final partial batches.
let pendingPreview: (() => Preview) | undefined;
let lastProgress = 0;
let csv: Awaited<ReturnType<typeof open>>;
let ndjson: Awaited<ReturnType<typeof open>>;
let columns: string[] = [];
const elapsed = () => (performance.now() - started) / 1000;
function picture(gray: Uint8ClampedArray, width: number, height: number, frame: number): Preview {
  const stride = Math.max(1, Math.ceil(Math.max(width, height) / 480));
  const w = Math.ceil(width / stride), h = Math.ceil(height / stride), data = Buffer.alloc(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) data[y * w + x] = gray[y * stride * width + x * stride];
  return { width: w, height: h, source_width: width, source_height: height, grayBase64: data.toString('base64'), frame };
}
async function flush() {
  if (!rows.length) return;
  if (pendingPreview) { lastPreview = pendingPreview(); pendingPreview = undefined; }
  if (!columns.length) { columns = Object.keys(rows[0]); await csv.write(columns.join(',') + '\n'); }
  let begin = profilePath ? performance.now() : 0;
  const csvText = rows.map(row => columns.map(key => csvCell((row as unknown as Record<string, unknown>)[key])).join(',')).join('\n') + '\n';
  if (profilePath) { profile.csv_serialize_ms += performance.now() - begin; profile.csv_bytes += Buffer.byteLength(csvText); begin = performance.now(); }
  await csv.write(csvText);
  if (profilePath) { profile.csv_write_ms += performance.now() - begin; begin = performance.now(); }
  const jsonText = rows.map(row => JSON.stringify(row)).join('\n') + '\n';
  if (profilePath) { profile.ndjson_serialize_ms += performance.now() - begin; profile.ndjson_bytes += Buffer.byteLength(jsonText); begin = performance.now(); }
  await ndjson.write(jsonText);
  if (profilePath) { profile.ndjson_write_ms += performance.now() - begin; profile.batches++; }
  post({ type: 'batch', rows, metrics: log.summary(elapsed()), preview: lastPreview, progress: lastProgress });
  rows = [];
}
let mlRecord: Telemetry['ml'];
async function emit(sample: Sample, extras: Pick<Telemetry, 'estimated_x' | 'estimated_y' | 'azimuth_error_deg' | 'elevation_error_deg' | 'pan_deg' | 'tilt_deg' | 'pan_rate_deg_s' | 'tilt_rate_deg_s'> & Pick<Telemetry, 'scene' | 'actuation' | 'disturbance_input' | 'reference' | 'frame_input'>, gray: Uint8ClampedArray, width: number, height: number, progress: number, video?: Telemetry['video'], rgb?: Uint8ClampedArray) {
  const emitStarted = profilePath ? performance.now() : 0;
  if (profilePath) {
    profile.frames++;
    const candidates = video?.candidates ?? [];
    profile.candidate_count += candidates.length;
    profile.candidate_max = Math.max(profile.candidate_max, candidates.length);
    profile.candidate_json_bytes += Buffer.byteLength(JSON.stringify(candidates));
  }
  log.add(sample);
  referenceScorer.add(sample, extras.reference);
  const summary = log.summary(elapsed());
  rows.push({ ...sample, ...extras, ...(video ? { video } : {}), ...(mlRecord ? { ml: mlRecord } : {}), frame: sample.seq, timestamp: sample.t, target_detected: sample.detected, centroid_x: sample.u, centroid_y: sample.v, pixel_error: sample.boresightOffsetPx, tracking_state: sample.state, lock_state: sample.state === 'TRACKING', acquisition_time_s: summary.acquisitionTimeSec, fps: summary.processingFps });
  lastProgress = progress;
  if (video) video.preview_ms = 0; // No preview work on an intermediate batch frame.
  const makePreview = () => {
    const previewStarted=performance.now();
    const p = picture(gray, width, height, sample.seq);
    if (rgb) {
      const stride = Math.max(1, Math.ceil(Math.max(width, height) / 480));
      const data = Buffer.alloc(p.width * p.height * 3);
      for (let y=0;y<p.height;y++) for(let x=0;x<p.width;x++) for(let c=0;c<3;c++) data[(y*p.width+x)*3+c]=rgb[(y*stride*width+x*stride)*3+c];
      p.rgbBase64 = data.toString('base64');
    }
    const previewMs = performance.now() - previewStarted;
    if (video) video.preview_ms = previewMs;
    if (profilePath) { profile.preview_count++; profile.preview_ms += previewMs; profile.preview_bytes += p.grayBase64.length + (p.rgbBase64?.length ?? 0); }
    return p;
  };
  // Simulation reuses its image buffer: preserve eager construction there,
  // including the last valid image if a subsequent simulation step fails.
  if (video) pendingPreview = makePreview;
  else { lastPreview = makePreview(); pendingPreview = undefined; }
  if (rows.length >= 3) await flush();
  if (profilePath) profile.emit_ms += performance.now() - emitStarted;
}

async function runSimulation() {
  const c = run.configuration;
  if (c.mode !== 'simulation') return;
  const ps = 'profile' in c ? c : null;
  const simRun = createSimulationRun(c);
  const engine = simRun.engine;
  const steps = simRun.steps, dt = simRun.dt;
  post({ type: 'source', source: { ...(ps ? { profile: ps.profile, profile_version: ps.profile_version, implementation_phase: '1B', performance_status: 'NOT VERIFIED', scene: ps.scene, camera_type: ps.camera_type, camera_initial_scene_px: { x_px: engine.scene!.cx, y_px: engine.scene!.cy }, target_initial_scene_px: engine.sceneInitialTarget, target_count: 1, scene_contract: 'reference-plane-v1; integer pixel centres; pinhole projection; reflecting target boundaries; boresight clamped to scene; footprint may straddle edge', target_size_space: 'sensor pixels before exposure smear', trajectory: ps.motion, fov_deg: ps.fov_deg, focal_px: { x: engine.camera.focal, y: engine.camera.focalY } } : {}), width: c.resolution.width, height: c.resolution.height, fps: c.fps, expected_frames: steps, disturbance_semantics: DISTURBANCE_SEMANTICS, actuator: {kind:engine.actuator.kind, limits:engine.actuator.limits}, truth_available: true, target_shape: c.target.shape, target_size_px: c.target.size_px, platform_motion: c.platform_motion, pan_rate_deg_s: c.pan_rate_deg_s ?? c.gimbal_rate_deg_s, tilt_rate_deg_s: c.tilt_rate_deg_s ?? c.gimbal_rate_deg_s, seed_scope: 'target, image, atmosphere/noise and disturbance independent deterministic streams', lock_definition: 'Existing engine pointing lock', noise_note: 'Selected image noise is additional to intrinsic camera read noise (3.2 DN baseline)' } });
  const pacingStart = performance.now();
  for (let i = 0; i < steps && !abort.signal.aborted; i++) {
    const { sample, extras } = simRun.step();
    if (extras.reference.visible) log.noteTruthVisible(sample.t);
    await emit(sample, extras, engine.synth.gray, c.resolution.width, c.resolution.height, (i + 1) / steps);
    if (c.realtime) {
      const wait = pacingStart + (i + 1) * dt * 1000 - performance.now();
      if (wait > 0) try { await delay(wait, undefined, { signal: abort.signal }); } catch (e) { if (!abort.signal.aborted) throw e; }
    }
    if (i % 3 === 0) await yieldTurn();
  }
}
async function runVideo() {
  const c = run.configuration;
  if (c.mode === 'simulation' || (c.mode === 'video' && !videoPath)) throw new Error('Missing video source');
  const probeStarted = profilePath ? performance.now() : 0;
  // PS Benchmark-2 path ("PS square beacon": grayscale profile + declared beacon geometry):
  // the shared definition in src/lib/benchmark/ps-benchmark.ts — native raster, beacon size
  // in VIDEO pixels, detector ROI median for impulse noise, PS angular scale.
  const psBenchmark = c.mode === 'video' && c.target_profile === 'legacy' && c.beacon_geometry ? c.beacon_geometry : null;
  const policy = c.tracker_policy ?? 'baseline';
  const frameSource = c.mode === 'live_camera'
    ? new LiveCameraSource(c.device_index, c.resolution.width, c.resolution.height, c.fps, c.duration_s)
    : await Mp4FrameSource.open(videoPath!, c.target_profile === 'green_laser' ? 'rgb24' : 'gray', abort.signal, psBenchmark ? { maxPixels: MAX_ANALYSIS_PIXELS, integerFactor: true } : undefined);
  const metadata = frameSource.metadata;
  const info = { ...metadata, timestamps: frameSource instanceof Mp4FrameSource ? frameSource.info.timestamps : [] };
  if (profilePath) profile.probe_ms = performance.now() - probeStarted;
  const psRaster = psBenchmark ? analysisRaster(info.sourceWidth, info.sourceHeight, 'native') : null;
  if (psRaster && (psRaster.width !== info.width || psRaster.height !== info.height)) throw new Error('PS benchmark raster does not match the decoder raster');
  const tracker = psRaster ? new VideoTracker(info.width, info.height, { ...trackerOptions(psRaster, { shape: psBenchmark!.shape, sizePx: psBenchmark!.size_px }, policy), ...(policy === 'cgt' ? { cgt: cgtOverrides(c as never) } : {}) })
    : new VideoTracker(info.width, info.height, { fovX: c.fov_deg.x, fovY: c.fov_deg.y, maxRate: c.gimbal_rate_deg_s, maxAzRate: c.pan_rate_deg_s ?? c.gimbal_rate_deg_s, maxElRate: c.tilt_rate_deg_s ?? c.gimbal_rate_deg_s, maxAzAccel: c.pan_acceleration_deg_s2, maxElAccel: c.tilt_acceleration_deg_s2, ...(c.beacon_geometry ? {beaconGeometry:{shape:c.beacon_geometry.shape,sizePx:c.beacon_geometry.size_px}} : {}), ...(c.tracker_policy === 'cgt' ? { policy: 'cgt' as const, cgt: cgtOverrides(c as never) } : {}) }, c.target_profile === 'green_laser' ? c.green : undefined);
  const scratch = new Uint8ClampedArray(info.width * info.height), projection = makeProjection();
  post({ type: 'source', source: { width: info.width, height: info.height, source_width: info.sourceWidth, source_height: info.sourceHeight, analysis_width: info.width, analysis_height: info.height, scale_x: info.scaleX, scale_y: info.scaleY, coordinate_mapping: "source=(analysis+0.5)/scale-0.5", green_policy: c.target_profile === "green_laser" ? c.green : null, fps: info.fps, duration_s: info.durationSec, start_time_s: info.startTimeSec, rotation_deg: info.rotationDeg, display_matrix: info.displayMatrix, target_profile: c.target_profile, pixel_format: metadata.pixelFormat, expected_frames: metadata.expectedFrames, source_kind: metadata.kind, actuator: {kind:tracker.actuator.kind,limits:tracker.actuator.limits}, truth_available: false, ptz_bypassed: true, angular_calibration: 'User-supplied FOV assumption; advisory commands only', lock_definition: 'Persistent Kalman-accepted image measurements, independent of boresight', randomness: 'None injected into video processing', tracker_policy: policy, ...(psRaster ? { ps_benchmark: { raster: psRaster.note, factor: psRaster.factorX, beacon_video_px: psBenchmark, impulse_filter: 'detector ROI median when impulse noise is present', focal_px: PS_FOCAL_PX, fov_deg_ignored: 'angular scale is the PS camera (640 px / 4 deg), not fov_deg' } } : {}) } });
  // Shadow scoring runs only where the verifier's feature schema is defined:
  // the green RGB candidate stream. A malformed or absent artifact throws here
  // and fails the run loudly rather than silently degrading to OFF.
  const shadowSetup = prepareShadow(c.ml_mode, run.engine_version);
  const shadow = shadowSetup ? new ShadowScorer(shadowSetup.artifact, c.ml_mode === 'active' ? 'active' : 'shadow') : null;
  if (shadow && c.target_profile !== 'green_laser')
    throw new Error(`ml_mode "${c.ml_mode}" requires target_profile "green_laser": the verifier feature schema is defined on the green candidate stream.`);
  let lastRgb: Uint8ClampedArray | undefined;
  // ACTIVE additionally gates candidate ELIGIBILITY inside the detector. It
  // never touches the centroid, Kalman, state machine or controller.
  if (shadow && c.ml_mode === 'active' && tracker.greenProfile) {
    const profile = tracker.greenProfile;
    profile.verifyCandidates = candidates =>
      lastRgb ? shadow.approve(candidates, profile.options, lastRgb, info.width, info.height, profile.componentPixels)
              : new Set(candidates.map(x => x.id));
  }
  const pacingStart = performance.now();
  /**
   * The green profile detects on RGB, so filtering only the grayscale copy left
   * `preprocess: median3` with no effect on green detection at all. Filtering
   * the three colour planes makes the control real for this profile. Buffers are
   * allocated once; the pass runs only when the operator asks for it.
   */
  const colourMedian = c.target_profile === 'green_laser' && c.preprocess === 'median3'
    ? { r: new Uint8ClampedArray(info.width * info.height), g: new Uint8ClampedArray(info.width * info.height), b: new Uint8ClampedArray(info.width * info.height) }
    : null;
  const decodeStarted = profilePath ? performance.now() : 0;
  await frameSource.consume(abort.signal, async frame => {
    const { pixels, index } = frame;
    const callbackStarted = profilePath ? performance.now() : 0;
    const rgb = frame.pixelFormat === 'rgb24' ? pixels : undefined;
    lastRgb = rgb;
    const gray = rgb ? new Uint8ClampedArray(info.width * info.height) : pixels;
    if (c.mode === 'video' && c.realtime) { const wait = pacingStart + frame.timestampSec * 1000 - performance.now(); if (wait > 0) try { await delay(wait, undefined, { signal: abort.signal }); } catch (e) { if (!abort.signal.aborted) throw e; } }
    if (abort.signal.aborted) return;
    const start = performance.now();
    if (rgb && colourMedian) {
      const n = gray.length;
      for (let i = 0; i < n; i++) { colourMedian.r[i] = rgb[3*i]; colourMedian.g[i] = rgb[3*i+1]; colourMedian.b[i] = rgb[3*i+2]; }
      median3(colourMedian.r, info.width, info.height, scratch);
      median3(colourMedian.g, info.width, info.height, scratch);
      median3(colourMedian.b, info.width, info.height, scratch);
      for (let i = 0; i < n; i++) { rgb[3*i] = colourMedian.r[i]; rgb[3*i+1] = colourMedian.g[i]; rgb[3*i+2] = colourMedian.b[i]; }
    }
    if (rgb) for(let i=0;i<gray.length;i++) gray[i]=Math.round(.299*rgb[3*i]+.587*rgb[3*i+1]+.114*rgb[3*i+2]);
    // Grayscale filtering is skipped for the green profile because the colour
    // planes it actually detects on have already been filtered above.
    if (c.preprocess === 'median3' && !colourMedian) median3(gray, info.width, info.height, scratch);
    const sample = tracker.processFrame(frame, undefined, gray);
    sample.dt = frame.durationSec; sample.processingMs = performance.now() - start;
    // Observation only: the sample, the estimator and the controller above are
    // already final by this point and are not revisited.
    mlRecord = shadow && rgb && tracker.greenProfile
      ? shadow.score(rgb, info.width, info.height, tracker.greenProfile.candidates, tracker.greenProfile.selectedId, tracker.greenProfile.options, tracker.greenProfile.componentPixels)
      : undefined;
    tracker.fixedCamera.project(tracker.estimator.az.angle, tracker.estimator.el.angle, projection, true);
    if (frameSource instanceof LiveCameraSource) post({ type: 'source', source: {
      start_time_s: frameSource.metadata.startTimeSec, captured_frames: frameSource.capturedFrames, dropped_frames: frameSource.droppedFrames,
      queue_age_ms: frameSource.queueAgeMs, capture_timestamp_s: frame.sourceTimestampSec,
      timestamp_basis: 'AVFoundation capture PTS', drop_policy: 'one processing frame plus latest pending frame',
      live_duration_limit_s: c.mode === 'live_camera' ? c.duration_s : null,
    } });
    await emit(sample, {
      frame_input: {frame_index:frame.index,source_timestamp_s:frame.sourceTimestampSec,duration_s:frame.durationSec,width:frame.width,height:frame.height},
      actuation: tracker.lastActuation,
      estimated_x: tracker.estimator.initialized ? (projection.u + 0.5) * info.width / tracker.fixedCamera.width - 0.5 : null,
      estimated_y: tracker.estimator.initialized ? (projection.v + 0.5) * info.height / tracker.fixedCamera.height - 0.5 : null,
      azimuth_error_deg: tracker.estimator.initialized ? tracker.estimator.az.angle : null,
      elevation_error_deg: tracker.estimator.initialized ? tracker.estimator.el.angle : null,
      pan_deg: tracker.actuator.read().pan_deg, tilt_deg: tracker.actuator.read().tilt_deg,
      pan_rate_deg_s: tracker.actuator.read().pan_rate_deg_s, tilt_rate_deg_s: tracker.actuator.read().tilt_rate_deg_s,
    }, gray, info.width, info.height, c.mode === 'live_camera' ? Math.min(1, frame.timestampSec / c.duration_s) : (index + 1) / info.timestamps.length, tracker.observation ? { ...tracker.observation, source_timestamp_s: frame.sourceTimestampSec, processing_fps: sample.processingMs > 0 ? 1000 / sample.processingMs : 0 } : undefined, rgb);
    await yieldTurn();
    if (profilePath) profile.video_callback_ms += performance.now() - callbackStarted;
  });
  if (profilePath) profile.decode_wall_ms = performance.now() - decodeStarted;
}
async function main() {
  let error: string | undefined;
  try {
    csv = await open(join(directory, `${run.run_id}.csv`), 'w');
    ndjson = await open(join(directory, `${run.run_id}.ndjson`), 'w');
    post({ type: 'ready' });
    if (run.mode === 'simulation') await runSimulation(); else await runVideo();
  } catch (e) { if (!abort.signal.aborted) error = e instanceof Error ? e.message : String(e); }
  finally {
    try { if (csv && ndjson) await flush(); } catch (e) { error = `Report flush: ${String(e)}`; }
    try { if (csv) await csv.close(); if (ndjson) await ndjson.close(); } catch (e) { error = `Report close: ${String(e)}`; }
    post({ type: 'done', status: error ? 'FAILED' : abort.signal.aborted ? 'STOPPED' : 'COMPLETED', metrics: log.summary(elapsed()), reference_scoring: {...referenceScorer.summary(),provenance:{kind:run.mode==='simulation'?'simulation truth at exposure':'no reference supplied',run_id:run.run_id,config_hash:run.config_hash,engine_version:run.engine_version}}, error });
    if (profilePath) {
      try { await writeFile(profilePath, JSON.stringify({ ...profile, worker_wall_ms: performance.now() - started }, null, 2)); }
      catch (e) { console.error('Optional worker profile could not be written:', e); }
    }
    port.close();
  }
}
void main();

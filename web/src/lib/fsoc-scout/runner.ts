import { randomUUID } from 'node:crypto';
import { mkdir, writeFile, unlink } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { setTimeout as delay, setImmediate as yieldTurn } from 'node:timers/promises';
import { TrackingEngine } from '../../sim/engine';
import { SENSOR, GIMBAL, SIM } from '../../sim/config';
import type { DisturbanceSettings, FSOCFrame, TrajectoryId } from '../../sim/types';
import { METRIC_DEFINITIONS, PerformanceLog, samplesCsv, simulationSample, summaryCsv } from './metrics';
import { VideoTracker } from './video-tracker';
import { probeVideo, decodeVideo } from './video-decoder';

export interface SimulationOptions {
  trajectory: TrajectoryId;
  durationSec: number;
  seed: number;
  realtime: boolean;
  disturbance: Partial<DisturbanceSettings>;
  occlusionWindow?: [number, number];
}

export const SCENARIOS: { id: string; label: string; options: Partial<SimulationOptions> }[] = [
  { id: 'baseline', label: 'Linear baseline', options: {} },
  { id: 'serpentine', label: 'Serpentine motion', options: { trajectory: 'serpentine' } },
  { id: 'vibration', label: 'Vibration 0.5', options: { disturbance: { vibration: 0.5 } } },
  { id: 'turbulence', label: 'Turbulence 0.5 / sensor noise 0.3', options: { disturbance: { turbulence: 0.5, sensorNoise: 0.3 } } },
  { id: 'reacquisition', label: 'Occlusion 12–13.5 seconds', options: { occlusionWindow: [12, 13.5] } },
];

export class InputError extends Error {}
const record = (v: unknown): Record<string, unknown> => {
  if (!v || typeof v !== 'object' || Array.isArray(v)) throw new InputError('Expected an object');
  return v as Record<string, unknown>;
};
function numeric(v: unknown, fallback: number, min: number, max: number, name: string) {
  if (v === undefined) return fallback;
  if (typeof v !== 'number' || !Number.isFinite(v) || v < min || v > max) throw new InputError(`${name} must be ${min}–${max}`);
  return v;
}
export function parseSimulation(input: unknown): SimulationOptions {
  const p = record(input);
  const trajectory = p.trajectory ?? 'linear-pass';
  if (!['linear-pass', 'orbital-arc', 'serpentine', 'evasive'].includes(String(trajectory))) throw new InputError('Unknown existing trajectory');
  const disturbance: Partial<DisturbanceSettings> = {};
  if (p.disturbance !== undefined) {
    const d = record(p.disturbance);
    for (const key of ['vibration', 'turbulence', 'gust', 'sensorNoise'] as const) {
      if (d[key] !== undefined) disturbance[key] = numeric(d[key], 0, 0, 1, key);
    }
    for (const key of ['occlusion', 'glint'] as const) {
      if (d[key] !== undefined) {
        if (typeof d[key] !== 'boolean') throw new InputError(`${key} must be boolean`);
        disturbance[key] = d[key];
      }
    }
  }
  if (p.realtime !== undefined && typeof p.realtime !== 'boolean') throw new InputError('realtime must be boolean');
  const seed = numeric(p.seed, 20260902, 0, 0xffffffff, 'seed');
  if (!Number.isInteger(seed)) throw new InputError('seed must be integer');
  return { trajectory: trajectory as TrajectoryId, durationSec: numeric(p.durationSec, 20, 1, 120, 'durationSec'), seed, realtime: p.realtime !== false, disturbance };
}

export interface Session {
  id: string;
  mode: 'simulation' | 'video';
  status: 'running' | 'completed' | 'stopped' | 'error';
  createdAt: string;
  started: number;
  ended: number | null;
  log: PerformanceLog;
  metadata: Record<string, unknown>;
  frame: FSOCFrame | null;
  preview: { width: number; height: number; grayBase64: string } | null;
  videoTelemetry: Record<string, unknown> | null;
  abort: AbortController;
  error: string | null;
  reportDirectory: string;
  reportsSaved: boolean;
  task?: Promise<void>;
}

const globalStore = globalThis as typeof globalThis & { optitrackScoutingSessions?: Map<string, Session> };
const sessions = globalStore.optitrackScoutingSessions ??= new Map<string, Session>();

export function getSession(id: string) {
  const session = sessions.get(id);
  if (!session) throw new InputError('Unknown/expired run ID');
  return session;
}

function createSession(mode: Session['mode'], metadata: Session['metadata']): Session {
  if ([...sessions.values()].filter(s => s.status === 'running').length >= 2) throw new InputError('At most two concurrent runs; stop an existing run first');
  while (sessions.size >= 8) {
    const old = [...sessions.values()].find(s => s.status !== 'running');
    if (!old) break;
    sessions.delete(old.id);
  }
  const id = randomUUID();
  const session: Session = {
    id, mode, status: 'running', createdAt: new Date().toISOString(), started: performance.now(), ended: null,
    log: new PerformanceLog(), metadata, frame: null, preview: null, videoTelemetry: null,
    abort: new AbortController(), error: null,
    reportDirectory: join(tmpdir(), 'optitrack-fsoc-scout', id), reportsSaved: false,
  };
  sessions.set(id, session);
  return session;
}

export function snapshot(session: Session, includePreview = false) {
  return {
    id: session.id, mode: session.mode, status: session.status, createdAt: session.createdAt,
    metadata: session.metadata, error: session.error, reportsSaved: session.reportsSaved,
    reportDirectory: session.reportDirectory,
    summary: session.log.summary(((session.ended ?? performance.now()) - session.started) / 1000),
    latest: session.log.rows.at(-1) ?? null,
    frame: session.frame,
    videoTelemetry: session.videoTelemetry,
    ...(includePreview ? { preview: session.preview } : {}),
  };
}

export function report(session: Session) {
  const { frame: _frame, ...status } = snapshot(session);
  void _frame;
  return { schemaVersion: 1, ...status, definitions: METRIC_DEFINITIONS, samples: session.log.rows };
}

function preview(session: Session, gray: Uint8ClampedArray, width: number, height: number) {
  // Preview only is subsampled. Detector always consumes the full source resolution.
  const stride = Math.max(1, Math.ceil(Math.max(width, height) / 480));
  const w = Math.ceil(width / stride), h = Math.ceil(height / stride);
  const bytes = Buffer.alloc(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) bytes[y * w + x] = gray[y * stride * width + x * stride];
  session.preview = { width: w, height: h, grayBase64: bytes.toString('base64') };
}

async function finalize(session: Session, error?: unknown) {
  session.ended = performance.now();
  session.status = error ? 'error' : session.abort.signal.aborted ? 'stopped' : 'completed';
  if (error) session.error = error instanceof Error ? error.message : String(error);
  await saveReports(session);
}

async function saveReports(session: Session) {
  try {
    await mkdir(session.reportDirectory, { recursive: true });
    session.reportsSaved = false;
    await Promise.all([
      writeFile(join(session.reportDirectory, 'report.json'), JSON.stringify({ ...report(session), reportsSaved: true }, null, 2)),
      writeFile(join(session.reportDirectory, 'frames.csv'), samplesCsv(session.log.rows)),
      writeFile(join(session.reportDirectory, 'summary.csv'), summaryCsv(snapshot(session).summary)),
    ]);
    session.reportsSaved = true;
  } catch (writeError) {
    session.reportsSaved = false;
    session.error = `${session.error ?? ''} Report save failed: ${String(writeError)}`.trim();
  }
}

export function startSimulation(options: SimulationOptions): Session {
  const session = createSession('simulation', {
    ...options, sourceFps: 1 / SIM.fixedDt, width: SENSOR.width, height: SENSOR.height,
    fovXDeg: SENSOR.fovX, fovYDeg: SENSOR.fovY, gimbalMaxRateDegS: GIMBAL.maxRate,
    lockDefinition: 'Unmodified engine TRACKING state (pointing lock).',
    seedScope: 'Target seed; image synthesis and disturbance streams retain their existing fixed seeds. Each run uses a fresh engine.',
  });
  session.task = (async () => {
    try {
      const engine = new TrackingEngine();
      engine.reset(options.trajectory, options.seed);
      engine.setDisturbance({ vibration: 0, turbulence: 0, gust: 0, sensorNoise: 0, glint: false, occlusion: false, ...options.disturbance });
      engine.start();
      const steps = Math.round(options.durationSec / SIM.fixedDt);
      const clockStart = performance.now();
      for (let i = 0; i < steps && !session.abort.signal.aborted; i++) {
        if (options.occlusionWindow) engine.setDisturbance({ occlusion: engine.t >= options.occlusionWindow[0] && engine.t < options.occlusionWindow[1] });
        const start = performance.now();
        const frame = engine.step(SIM.fixedDt);
        const processingMs = performance.now() - start;
        session.log.add(simulationSample(frame, processingMs));
        session.frame = frame;
        if (i % 6 === 0 || i === steps - 1) preview(session, engine.synth.gray, SENSOR.width, SENSOR.height);
        if (options.realtime) {
          const wait = clockStart + (i + 1) * 1000 * SIM.fixedDt - performance.now();
          if (wait > 0) await delay(wait, undefined, { signal: session.abort.signal }).catch(() => {});
          else await yieldTurn();
        } else if (i % 6 === 0) await yieldTurn();
      }
      engine.pause();
      await finalize(session);
    } catch (error) { await finalize(session, error); }
  })();
  return session;
}

export function startVideo(path: string, sourceName: string): Session {
  const session = createSession('video', {
    sourceName,
    lockDefinition: 'Persistent Kalman-accepted pixel detections; independent of image centre. Core acquisition/track SNR and dwell constants reused.',
    angularCalibration: 'Uncalibrated assumption: existing 6 x 4.5 degree sensor model scaled to source pixel coordinates. Commands are advisory only.',
    ptzBypassed: true, centroidTruthAvailable: false,
  });
  session.task = (async () => {
    try {
      const info = await probeVideo(path, session.abort.signal);
      const tracker = new VideoTracker(info.width, info.height);
      Object.assign(session.metadata, { width: info.width, height: info.height, sourceFps: info.fps, sourceDurationSec: info.durationSec, expectedFrames: info.timestamps.length, timestampSource: 'ffprobe best_effort_timestamp x stream time_base (exact rational; text fallback), normalized to first frame' });
      await decodeVideo(path, info, session.abort.signal, async (gray, index) => {
        // Kalman advances from the previous observation; metrics duration covers this frame's interval.
        const filterDt = index > 0 ? info.timestamps[index] - info.timestamps[index - 1] : info.intervals[0];
        const sample = tracker.process(gray, index + 1, info.timestamps[index], filterDt);
        sample.dt = info.intervals[index];
        session.log.add(sample);
        session.videoTelemetry = {
          estimateAzDeg: tracker.estimator.initialized ? tracker.estimator.az.angle : null,
          estimateElDeg: tracker.estimator.initialized ? tracker.estimator.el.angle : null,
          estimateAzRateDegS: tracker.estimator.initialized ? tracker.estimator.az.rate : null,
          estimateElRateDegS: tracker.estimator.initialized ? tracker.estimator.el.rate : null,
          coasting: tracker.estimator.coasting,
          advisoryGimbalAzDeg: tracker.advisoryGimbal.az,
          advisoryGimbalElDeg: tracker.advisoryGimbal.el,
        };
        if (index % 3 === 0 || index === info.timestamps.length - 1) preview(session, gray, info.width, info.height);
        if (index % 3 === 0) await yieldTurn();
      });
      await finalize(session);
    } catch (error) { await finalize(session, session.abort.signal.aborted ? undefined : error); }
    finally { await unlink(path).catch(() => {}); }
  })();
  return session;
}

export function stopSession(id: string) {
  const session = getSession(id);
  session.abort.abort();
  return session;
}

/** Score supplied truth AFTER tracking. References never reach detection/filter/control. */
export async function scoreVideoReferences(id: string, input: unknown) {
  const session = getSession(id);
  if (session.mode !== 'video' || session.status === 'running') throw new InputError('References require a finished video run');
  if (!Array.isArray(input) || input.length === 0 || input.length > 36_000) throw new InputError('references must contain 1–36000 entries');
  const refs = new Map<number, { u: number; v: number }>();
  const width = Number(session.metadata.width), height = Number(session.metadata.height);
  for (const value of input) {
    const r = record(value);
    const index = numeric(r.frameIndex, -1, 0, session.log.rows.length - 1, 'frameIndex');
    if (!Number.isInteger(index) || index < 0 || refs.has(index)) throw new InputError('frameIndex must be a unique zero-based processed frame index');
    const u = numeric(r.u, NaN, 0, width - 1, 'u');
    const v = numeric(r.v, NaN, 0, height - 1, 'v');
    if (!Number.isFinite(u) || !Number.isFinite(v)) throw new InputError('Reference u/v required');
    refs.set(index, { u, v });
  }
  const scored = new PerformanceLog();
  for (const sample of session.log.rows) {
    const ref = refs.get(sample.seq - 1);
    const centroidErrorPx = ref && sample.u !== null && sample.v !== null ? Math.hypot(sample.u - ref.u, sample.v - ref.v) : null;
    scored.add({ ...sample, centroidErrorPx });
  }
  session.log = scored;
  Object.assign(session.metadata, { centroidTruthAvailable: true, referenceFrames: refs.size, referenceConvention: 'Zero-based frameIndex; native source pixels with integer pixel centres; exact frame matches only; post-hoc scoring.' });
  await saveReports(session);
  return session;
}

/**
 * One simulation run, frame by frame, with no I/O. The backend worker, the
 * paired Dark-Horse campaign and the browser A/B view all use this, so every
 * arm executes exactly the loop the product executes.
 *
 * Exogenous streams: target motion, image noise, jitter and platform motion
 * each draw from their own seeded generator, a fixed number of times per
 * frame, independent of what the tracker does. Two arms with the same config
 * (apart from the tracker policy) therefore see identical disturbances.
 */
import { TrackingEngine, type EngineOptions } from '../sim/engine';
import { VirtualCamera, makeProjection } from '../sim/camera';
import { makeRng } from '../sim/mathx';
import { CGT, type CgtParams } from '../sim/config';
import { simulationSample, type Sample } from '../lib/fsoc-scout/metrics';
import { platformOffset } from './disturbance-contract';
import { PixelPipeline } from './pixels';
import type { SimulationConfig } from './schema';
import type { FSOCFrame, TrajectoryId } from '../sim/types';

export interface SimExtras {
  frame_input: { frame_index: number; source_timestamp_s: number; duration_s: number; width: number; height: number };
  reference: { visible: boolean; u: number | null; v: number | null };
  scene?: FSOCFrame['scene'];
  actuation: FSOCFrame['control']['actuation'];
  disturbance_input: { jitter_px: { u: number; v: number }; platform_px: { u: number; v: number } } & FSOCFrame['disturbance'];
  estimated_x: number | null; estimated_y: number | null;
  azimuth_error_deg: number | null; elevation_error_deg: number | null;
  pan_deg: number; tilt_deg: number; pan_rate_deg_s: number; tilt_rate_deg_s: number;
}
export interface SimStep { index: number; frame: FSOCFrame; sample: Sample; extras: SimExtras }

type Loose = { tracker_policy?: 'baseline' | 'cgt'; jitter_semantics?: string; cgt?: Record<string, unknown>; exposure_fraction?: number; smear_model?: 'clamp24' | 'physical' };

/** Schema overrides (snake_case) -> engine CGT parameter names (camelCase, 1:1).
 * Only known CGT keys are mapped; the schema is strict, so nothing else arrives. */
export function cgtOverrides(c: SimulationConfig): Partial<CgtParams> {
  const o = (c as Loose).cgt ?? {};
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(o)) {
    const key = k.replace(/_([a-z0-9])/g, (_, ch: string) => ch.toUpperCase());
    if (key in CGT && v !== undefined) out[key] = v;
  }
  return out as Partial<CgtParams>;
}
export const effectiveCgt = (c: SimulationConfig): CgtParams | null =>
  (c as Loose).tracker_policy === 'cgt' ? { ...(CGT as unknown as CgtParams), ...cgtOverrides(c) } : null;

export function createSimulationRun(c: SimulationConfig, now: () => number = () => performance.now()) {
  const ps = 'profile' in c ? c : null;
  const pipeline = new PixelPipeline(c);
  const jitter = makeRng(c.seed ^ 0xaade);
  const platformRng = makeRng(c.seed ^ 0x9e3d);
  const walk = { u: 0, v: 0 };
  const held = { u: 0, v: 0 };
  let platformFrame = 0;
  let injected = { jitter_px: { u: 0, v: 0 }, platform_px: { u: 0, v: 0 } };
  const policy = (c as Loose).tracker_policy;
  const semantics = (c as Loose).jitter_semantics ?? 'excursion';
  const heightPx = (c.target as { height_px?: number | null }).height_px ?? null;
  const options: EngineOptions = {
    width: c.resolution.width, height: c.resolution.height, fovX: c.fov_deg.x, fovY: c.fov_deg.y,
    maxRate: c.gimbal_rate_deg_s,
    maxAzRate: c.pan_rate_deg_s ?? c.gimbal_rate_deg_s,
    maxElRate: c.tilt_rate_deg_s ?? c.gimbal_rate_deg_s,
    maxAzAccel: c.pan_acceleration_deg_s2, maxElAccel: c.tilt_acceleration_deg_s2,
    seed: c.seed,
    targetShape: c.target.shape, targetSizePx: c.target.size_px,
    ...(heightPx ? { targetHeightPx: heightPx } : {}),
    ...(ps ? { scene: ps.scene, sceneMotion: ps.motion, sceneInitialLocation: ps.target.initial_location } : {}),
    ...(policy === 'cgt' ? { policy, cgt: cgtOverrides(c) } : {}),
    ...(c.preprocess === 'median3_roi' ? { impulseFilter: 'roi_median' as const } : {}),
    ...(c.detector_smear_tolerance_px ? { smearTolerancePx: c.detector_smear_tolerance_px } : {}),
    ...((c as Loose).exposure_fraction !== undefined ? { exposureFraction: (c as Loose).exposure_fraction } : {}),
    ...((c as Loose).smear_model ? { smearModel: (c as Loose).smear_model } : {}),
    // Phase 4C O1 / 4D MB: absent keys add nothing, so single-target runs build the identical engine.
    ...(ps?.extra_beacons ? { extraBeacons: ps.extra_beacons.map(b => ({ offsetDeg: b.offset_deg, amplitude: b.amplitude })) } : {}),
    // The tracker gets the operator's cue points only; `intended_beacon` is a scoring label and is not passed.
    ...(ps?.designation ? { designation: { maxSpeedPxS: ps.designation.max_speed_px_s, cueDirected: ps.designation.acquisition === 'cue_directed',
      cues: [{ tS: 0, xPx: ps.designation.x_px, yPx: ps.designation.y_px, radiusPx: ps.designation.radius_px },
        ...(ps.designation_events ?? []).map(e => ({ tS: e.t_s, xPx: e.cue_px.x_px, yPx: e.cue_px.y_px, radiusPx: e.radius_px ?? ps.designation!.radius_px }))] } } : {}),
    processPixels: (gray, w, h) => pipeline.process(gray, w, h),
    // Jitter is independent +/-J excursion; a consecutive displacement can reach 2J.
    // Platform motion is a separate deterministic body movement added to the same image-formation seam.
    cameraJitter: () => {
      const platform = platformOffset(c.platform_motion.pattern, c.platform_motion.amplitude_px_per_frame, c.fps, platformFrame++, platformRng, walk);
      let jitterU = (jitter() - 0.5) * 2 * c.jitter_px_per_frame, jitterV = (jitter() - 0.5) * 2 * c.jitter_px_per_frame;
      if (semantics === 'bounded_step') {
        // Row 23 read as a per-frame displacement bound: each frame moves at most J
        // from the last and never beyond +/-J. Same two draws per frame.
        held.u = Math.max(-c.jitter_px_per_frame, Math.min(c.jitter_px_per_frame, held.u + jitterU));
        held.v = Math.max(-c.jitter_px_per_frame, Math.min(c.jitter_px_per_frame, held.v + jitterV));
        jitterU = held.u; jitterV = held.v;
      }
      injected = { jitter_px: { u: jitterU, v: jitterV }, platform_px: platform };
      return {
        // SIH26169 row 23 states a MAXIMUM jitter of +/-20 px/frame, so the
        // configured number is the peak excursion in each direction. The
        // previous half-range scaling made a setting of 20 produce only +/-10.
        az: Math.atan((jitterU + platform.u) / engine.camera.focal) * 180 / Math.PI,
        el: Math.atan((jitterV + platform.v) / engine.camera.focalY) * 180 / Math.PI,
      };
    },
  };
  const engine: TrackingEngine = new TrackingEngine(options);
  const trajectories: Record<string, TrajectoryId> = { linear: 'linear-pass', random: 'evasive', circular: 'circular', figure8: 'figure8', serpentine: 'serpentine', 'orbital-arc': 'orbital-arc' };
  /**
   * The evasive trajectory's own start offset (-3.9 deg azimuth) was tuned for
   * the wide-field browser scenarios. At the spec's default 4x3 deg FOV that is
   * nearly twice the half-width, so the beacon begins far outside the frame and
   * its unbiased random walk may never carry it back in — measured over five
   * seeds, three produced zero detections for the whole run. Anchoring the
   * random scenario just inside the configured field makes acquisition
   * reachable at any FOV and any seed; the piecewise-random manoeuvres then
   * still drive the losses and reacquisitions this scenario exists to exercise.
   * Every other motion keeps its published start offset untouched.
   */
  const randomStart = { az: -0.3 * c.fov_deg.x / 2, el: -0.2 * c.fov_deg.y / 2 };
  // SIH26169 row 11: an explicit initial target location overrides every default.
  const startOffset = c.target.initial_deg ?? (c.motion === 'random' ? randomStart : undefined);
  engine.reset(trajectories[c.motion], c.seed, startOffset);
  engine.setDisturbance({ vibration: c.vibration, turbulence: c.turbulence, gust: c.gust, glint: c.glint });
  engine.start();
  const exposureCamera = new VirtualCamera(0, 0, { width: c.resolution.width, height: c.resolution.height, fovX: c.fov_deg.x, fovY: c.fov_deg.y });
  const projection = makeProjection(), steps = Math.round(c.duration_s * c.fps), dt = 1 / c.fps;
  let index = 0;

  function step(): SimStep {
    const i = index++;
    engine.setDisturbance({ occlusion: !!c.occlusion && engine.t >= c.occlusion.start_s && engine.t < c.occlusion.start_s + c.occlusion.duration_s });
    exposureCamera.az = engine.camera.encoderAz; exposureCamera.el = engine.camera.encoderEl;
    const start = now();
    const frame = engine.step(dt);
    const sample = simulationSample(frame, now() - start);
    // Project the filtered estimate in the encoder frame at exposure, before the next actuator step.
    exposureCamera.project(engine.estimator.az.angle, engine.estimator.el.angle, projection, true);
    const extras: SimExtras = {
      frame_input: { frame_index: i, source_timestamp_s: frame.t, duration_s: dt, width: c.resolution.width, height: c.resolution.height },
      reference: { visible: frame.truth.visible, u: Number.isFinite(frame.truth.u) ? frame.truth.u : null, v: Number.isFinite(frame.truth.v) ? frame.truth.v : null },
      ...(frame.scene ? { scene: frame.scene } : {}),
      actuation: frame.control.actuation,
      disturbance_input: { ...injected, ...frame.disturbance },
      estimated_x: engine.estimator.initialized && projection.inFront ? projection.u : null,
      estimated_y: engine.estimator.initialized && projection.inFront ? projection.v : null,
      azimuth_error_deg: frame.estimate.valid ? frame.estimate.azErr_mdeg / 1000 : null,
      elevation_error_deg: frame.estimate.valid ? frame.estimate.elErr_mdeg / 1000 : null,
      pan_deg: engine.camera.az, tilt_deg: engine.camera.el,
      pan_rate_deg_s: engine.camera.azRate, tilt_rate_deg_s: engine.camera.elRate,
    };
    return { index: i, frame, sample, extras };
  }
  return { engine, steps, dt, step, get done() { return index >= steps; } };
}

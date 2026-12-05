/**
 * Closed-loop tracking engine.
 *
 * One call to step(dt) performs the complete cycle:
 *
 *   truth advance -> base/atmospheric disturbance -> pinhole projection
 *     -> synthetic pixels -> [TRUTH BOUNDARY] -> pixel detection -> centroid
 *     -> inverse projection -> Kalman update -> tracking error -> PID
 *     -> gimbal integration -> (next frame's pixels)
 *
 * Everything below the truth boundary sees only the rendered frame and the
 * gimbal encoder. The detector is constructed here but is never handed the
 * target object.
 */

import {
  DisturbanceSettings,
  FSOCFrame,
  Gate,
  TrackState,
  TrajectoryId,
  type CgtTelemetry,
  type TrackerPolicy,
} from './types';
import { CGT, GIMBAL, SCAN, SIM, TRACK, type CgtParams } from './config';
import { clamp, wrap180 } from './mathx';
import { Target } from './target';
import { VirtualCamera, makeProjection, CameraOptions } from './camera';
import { ImageSynth } from './imageSynth';
import { BeaconDetector, rowNoiseSigmaDn } from './detector';
import { BeaconEstimator } from './estimator';
import { GimbalController } from './controller';
import { TrackStateMachine } from './stateMachine';
import { MetricsCollector } from './metrics';
import { DisturbanceModel } from './disturbances';
import { VirtualGimbal, type Actuator } from './actuator';
import { SyntheticSource } from './camera-source';
import { FramePerception } from './perception';
import { VirtualScene, SceneTarget, SceneOptions, SceneMotion, SceneLocation } from './scene';
import type { Box } from './searchPlanner';
import { SearchSupervisor, noiseCapDegS, type SearchHost } from './searchSupervisor';

export interface TelemetrySample {
  t: number;
  azErr: number; // mdeg
  elErr: number; // mdeg
  totalErr: number; // mdeg
  snrDb: number;
  quality: number;
  state: TrackState;
  coasting: boolean;
  detected: boolean;
}

interface ScriptEvent {
  t: number;
  label: string;
  run: (e: TrackingEngine) => void;
}

const K = 1000; // deg -> mdeg
/** Phase 4C P1: numerical guard on the rendered smear length, px (not a physical model limit). */
const SMEAR_GUARD_PX = 128;
/** Phase 4D noise_cap: running-median window of the per-frame pixel noise estimate, frames (0.5 s at 30 Hz). */
const NOISE_WINDOW = 15;

export interface EngineOptions extends CameraOptions {
  seed?: number;
  /** Pixels-only hook: no target or disturbance truth enters downstream processing. */
  processPixels?: (gray: Uint8ClampedArray, width: number, height: number) => void;
  /** Sensor/platform jitter supplied to image formation only (degrees). */
  cameraJitter?: () => { az: number; el: number };
  /** SIH26169 rows 9-10. Omitted means the existing Gaussian PSF. */
  targetShape?: 'gaussian' | 'square' | 'circle';
  targetSizePx?: number;
  /** Opt-in PS coordinate contract; omitted by legacy callers. */
  scene?: SceneOptions;
  sceneMotion?: SceneMotion;
  sceneInitialLocation?: SceneLocation;
  /** Dark-Horse Tier 1. Omitted or 'baseline' = the pre-Dark-Horse loop, unchanged. */
  policy?: TrackerPolicy;
  /** Overrides of the PROPOSED CGT parameters (campaign ablations). */
  cgt?: Partial<CgtParams>;
  /** SIH26169 row 10: independent target height (px) for a rectangular square-shape target. */
  targetHeightPx?: number;
  /** Step 1 hardening: median-filter only the detector ROI when impulse noise is present. */
  impulseFilter?: 'roi_median';
  /** Step 1 hardening: accept a geometric target smeared by up to this many px (0 = strict). */
  smearTolerancePx?: number;
  /** Phase 4C (EXP-C1): fraction of the frame period the shutter is open; omitted = 0.6 (unchanged). */
  exposureFraction?: number;
  /** Phase 4C P1: 'physical' = no 24 px clamp on the rendered smear (128 px numerical guard only).
   *  Omitted / 'clamp24' = the legacy renderer, unchanged. */
  smearModel?: 'clamp24' | 'physical';
  /** Phase 4C O1 (PS row 8): distractor beacons at a fixed bearing offset (deg) from the designated
   * (primary) beacon; same shape, size and PSF; amplitude = factor x its flux. Absent = single target. */
  extraBeacons?: { offsetDeg: { az: number; el: number }; amplitude: number }[];
  /** Phase 4C O1 / 4D MB operator designation, all OPERATOR INPUT (never truth): cues = screen points the
   * operator gave at time tS (the first is the initial designation, later ones re-designate), each with its
   * declared uncertainty radius; maxSpeedPxS = declared bound on target screen speed. cueDirected: the
   * search is centred on the cue (4D MB); false = O1 (the cue only gates the first lock). */
  designation?: { cues: { tS: number; xPx: number; yPx: number; radiusPx: number }[]; maxSpeedPxS: number; cueDirected: boolean };
}

export type { TrackerPolicy } from './types';


export class TrackingEngine implements SearchHost {
  readonly camera: VirtualCamera;
  readonly synth: ImageSynth;
  readonly detector: BeaconDetector;
  readonly source: SyntheticSource;
  readonly perception: FramePerception;
  readonly estimator: BeaconEstimator;
  readonly controller: GimbalController;
  readonly actuator: Actuator;
  readonly sm: TrackStateMachine;
  readonly policy: TrackerPolicy;
  readonly cgtParams: CgtParams | null;
  /** IFOV of one central pixel, deg. */
  readonly ifovDeg: number;
  /** Search supervision (spiral / warm coverage / planner), shared with the hardware runtime. */
  readonly searchSup: SearchSupervisor;
  get coverage() { return this.searchSup.coverage; }
  get planner() { return this.searchSup.planner; }
  get search() { return this.searchSup.search; }
  private lastRequested = { az: 0, el: 0 };
  private cgtOut: CgtTelemetry | null = null;
  /** Phase 4D noise_cap: recent per-frame pixel noise estimates (DN) and their running median. */
  private noiseHist: number[] = [];
  noiseSigmaTotDn: number | null = null;
  readonly metrics = new MetricsCollector();
  readonly scene?: VirtualScene;
  private sceneTarget?: SceneTarget;
  get sceneInitialTarget() { return this.sceneTarget ? { ...this.sceneTarget.initial } : null; }
  /** Phase 4C O1 / 4D MB: operator cues as bearings (scene calibration, no truth), in time order; [] = no designation. */
  private readonly cues: { tS: number; az: number; el: number; r0: number }[] = [];
  /** Index of the active cue (-1 = none yet). */
  private cueIdx = -1;
  /** True once the currently designated target has been locked: the track, not the cue, then carries the identity. */
  private designationHeld = false;
  /** Phase 4D MB (cue-directed): radius (px) around the cue inside which every beacon has been seen, grown at the
   * declared max target speed since it was last seen in full; the first lock must lie inside it (nearest-to-cue). */
  private cueSeenPx = -Infinity;

  /** Truth source. Deliberately private — nothing downstream may read it. */
  private target = new Target(0, 0);
  private disturbance = new DisturbanceModel();

  running = false;
  /** Ablation switch: when false the gimbal receives no rate command. */
  controlEnabled = true;
  t = 0;
  seq = 0;
  trajectory: TrajectoryId = 'linear-pass';

  readonly telemetry: TelemetrySample[] = [];
  private decim = 0;

  /** Last computed frame, for consumers that poll. */
  frame: FSOCFrame | null = null;

  private proj = makeProjection();
  private projEst = makeProjection();
  private prevBeaconU = NaN;
  private prevBeaconV = NaN;
  private renderFps = 0;

  private script: ScriptEvent[] = [];
  private scriptIdx = 0;
  scriptRunning = false;
  scriptLabel = '';

  constructor(private readonly options: EngineOptions = {}) {
    this.camera = new VirtualCamera(0, 0, options);
    this.policy = options.policy ?? 'baseline';
    this.cgtParams = this.policy === 'cgt' ? { ...(CGT as unknown as CgtParams), ...options.cgt } : null;
    this.ifovDeg = Math.atan(1 / this.camera.focal) * 180 / Math.PI;
    this.estimator = new BeaconEstimator(this.cgtParams ? { params: this.cgtParams, ifovDeg: this.ifovDeg } : null);
    this.sm = new TrackStateMachine(this.cgtParams);
    this.searchSup = new SearchSupervisor(this);
    if (options.scene) {
      this.scene = new VirtualScene(options.scene, this.camera.focal, this.camera.focalY);
      this.sceneTarget = new SceneTarget(this.scene, options.sceneMotion ?? 'linear', options.targetSizePx ?? 10, options.sceneInitialLocation ?? { mode: 'random' });
    }
    if (options.designation) {
      if (!this.scene) throw new Error('Operator designation needs the PS scene (a screen position)');
      const d = options.designation, scene = this.scene;
      this.cues = d.cues.map(c => ({ tS: c.tS, ...scene.toBearing({ x_px: c.xPx, y_px: c.yPx }), r0: c.radiusPx }));
      if (d.cueDirected && !this.searchSup.planner) throw new Error('Cue-directed acquisition needs the CGT search planner (cgt.cold_search lawnmower | centred | greedy)');
    }
    this.synth = new ImageSynth(options.seed ?? 4242, this.camera.width, this.camera.height);
    this.detector = new BeaconDetector(this.camera.width, this.camera.height,
      options.targetShape === 'square' || options.targetShape === 'circle'
        ? { shape: options.targetShape, sizePx: options.targetSizePx ?? 10,
            ...(options.targetHeightPx !== undefined ? { heightPx: options.targetHeightPx } : {}),
            ...(options.smearTolerancePx ? { smearTolerancePx: options.smearTolerancePx } : {}) } : undefined,
      options.impulseFilter);
    this.source = new SyntheticSource(this.camera.width, this.camera.height);
    this.perception = new FramePerception(this.camera, this.estimator, this.camera.width, this.camera.height, (gray, gate) => this.detector.detect(gray, gate));
    this.actuator = new VirtualGimbal(this.camera);
    this.controller = new GimbalController(this.camera.maxRate, this.camera.maxAzRate, this.camera.maxElRate);
    this.disturbance = new DisturbanceModel(options.seed === undefined ? 9182736 : options.seed ^ 0x12345678);
    this.reset('linear-pass');
  }

  // ---------------------------------------------------------------- controls

  get settings(): DisturbanceSettings {
    return this.disturbance.settings;
  }

  setDisturbance(patch: Partial<DisturbanceSettings>) {
    Object.assign(this.disturbance.settings, patch);
  }

  setFeedForward(on: boolean) {
    this.controller.feedForward = on;
  }

  triggerGust() {
    this.disturbance.triggerGust(1.4);
  }

  start() {
    this.running = true;
  }
  pause() {
    this.running = false;
  }
  toggle() {
    this.running = !this.running;
  }

  reset(
    trajectory: TrajectoryId = this.trajectory,
    seed = 20260902,
    startOffset?: { az: number; el: number },
  ) {
    this.trajectory = trajectory;
    this.t = 0;
    this.seq = 0;
    this.camera.reset(0, 0);
    this.target.reset(trajectory, 0, 0, seed, startOffset);
    this.sceneTarget?.reset(seed);
    this.estimator.reset();
    this.controller.reset();
    this.sm.reset();
    this.metrics.reset();
    this.disturbance.reset();
    this.searchSup.reset();
    this.lastRequested = { az: 0, el: 0 };
    this.cgtOut = null;
    this.cueIdx = -1;
    this.designationHeld = false;
    this.noiseHist.length = 0;
    this.noiseSigmaTotDn = null;
    this.telemetry.length = 0;
    this.decim = 0;
    this.prevBeaconU = NaN;
    this.prevBeaconV = NaN;
    this.frame = null;
    this.scriptRunning = false;
    this.scriptIdx = 0;
    this.scriptLabel = '';
    this.disturbance.settings.occlusion = false;
    this.disturbance.settings.glint = false;
  }

  setTrajectory(tr: TrajectoryId) {
    const keep = { ...this.disturbance.settings };
    this.reset(tr);
    Object.assign(this.disturbance.settings, keep);
  }

  reportFps(fps: number) {
    this.renderFps = fps;
  }

  // ------------------------------------------------------------ demo script

  /**
   * Scripted acquisition -> disturbance -> dropout -> recovery sequence.
   * Gives a repeatable demonstration that does not depend on an operator
   * hitting buttons at the right moment.
   */
  startScriptedDemo() {
    this.reset(this.trajectory);
    this.script = [
      { t: 0.0, label: 'Search: beacon outside field of view', run: (e) => e.setDisturbance({ vibration: 0, turbulence: 0.08, gust: 0, sensorNoise: 0 }) },
      { t: 9.0, label: 'Nominal closed-loop tracking', run: () => {} },
      { t: 15.0, label: 'Platform vibration injected', run: (e) => e.setDisturbance({ vibration: 0.55 }) },
      { t: 21.0, label: 'Atmospheric turbulence increased', run: (e) => e.setDisturbance({ turbulence: 0.65, sensorNoise: 0.35 }) },
      { t: 26.0, label: 'Wind gust', run: (e) => { e.setDisturbance({ gust: 0.7 }); e.triggerGust(); } },
      { t: 31.0, label: 'Beacon occluded — Kalman coast', run: (e) => e.setDisturbance({ occlusion: true }) },
      { t: 33.4, label: 'Beacon restored — reacquisition', run: (e) => e.setDisturbance({ occlusion: false }) },
      { t: 39.0, label: 'Solar glint distractor in field', run: (e) => e.setDisturbance({ glint: true }) },
      { t: 45.0, label: 'Disturbances cleared — steady state', run: (e) => e.setDisturbance({ glint: false, vibration: 0.15, turbulence: 0.2, gust: 0, sensorNoise: 0.1 }) },
      { t: 54.0, label: 'Sequence complete', run: (e) => { e.scriptRunning = false; } },
    ];
    this.scriptIdx = 0;
    this.scriptRunning = true;
    this.scriptLabel = this.script[0].label;
    this.running = true;
  }

  stopScript() {
    this.scriptRunning = false;
    this.scriptLabel = '';
  }

  private pumpScript() {
    if (!this.scriptRunning) return;
    while (this.scriptIdx < this.script.length && this.t >= this.script[this.scriptIdx].t) {
      const ev = this.script[this.scriptIdx++];
      ev.run(this);
      this.scriptLabel = ev.label;
    }
  }

  // ------------------------------------------------------------------- step

  step(dt: number): FSOCFrame {
    if (this.running) {
      this.t += dt;
      this.pumpScript();
    }
    this.seq++;

    // --- 1. disturbances (base motion enters the gimbal, AoA the beacon) ---
    const d = this.running
      ? this.disturbance.step(dt)
      : this.disturbance.out;
    const jitter = this.running ? this.options.cameraJitter?.() : undefined;
    this.camera.distAz = d.baseAz + (jitter?.az ?? 0);
    this.camera.distEl = d.baseEl + (jitter?.el ?? 0);

    // --- 2. truth advance --------------------------------------------------
    const truthSource = this.sceneTarget ?? this.target;
    const truth = this.running ? truthSource.step(dt) : truthSource.state();
    const cameraSceneAtExposure = this.scene?.fromBearing({ az: this.camera.pointAz, el: this.camera.pointEl });
    const appAz = wrap180(truth.az + d.aoaAz);
    const appEl = truth.el + d.aoaEl;

    // --- 3. projection + motion smear -------------------------------------
    this.camera.project(appAz, appEl, this.proj);
    let smearU = 0,
      smearV = 0;
    if (Number.isFinite(this.prevBeaconU) && Number.isFinite(this.proj.u)) {
      // Smear = exposure fraction x the beacon's per-frame image displacement (camera slew,
      // target motion, jitter and platform motion all included). Phase 4C P1: smearModel
      // 'physical' removes the legacy 24 px clamp, which hid the physical smear above ~7 deg/s
      // (COR-C1); its bound is a numerical guard only. Default 'clamp24' = the legacy renderer,
      // bit-identical, so every stored campaign still reproduces (switching the default is a
      // recorded decision, not done in Phase 4C).
      const eta = this.options.exposureFraction ?? 0.6;
      const cap = this.options.smearModel === 'physical' ? SMEAR_GUARD_PX : 24;
      smearU = (this.proj.u - this.prevBeaconU) * eta;
      smearV = (this.proj.v - this.prevBeaconV) * eta;
      const m = Math.hypot(smearU, smearV);
      if (m > cap) {
        smearU *= cap / m;
        smearV *= cap / m;
      }
    }
    this.prevBeaconU = this.proj.u;
    this.prevBeaconV = this.proj.v;

    // --- 4. synthetic image -----------------------------------------------
    const s = this.disturbance.settings;
    const gray = this.synth.render(this.camera, {
      az: appAz,
      el: appEl,
      rangeKm: truth.rangeKm,
      turbulence: s.turbulence,
      scintillation: d.scintillation,
      occluded: s.occlusion,
      glint: s.glint,
      smearU,
      smearV,
      sensorNoise: s.sensorNoise,
      shape: this.options.targetShape,
      sizePx: this.options.targetSizePx,
      heightPx: this.options.targetHeightPx,
      // Phase 4C O1. ponytail: extras reuse the designated beacon's smear vector — exact for a rigid
      // bearing offset (same slew, same target motion); a beacon with its own trajectory needs its own.
      extras: this.options.extraBeacons?.map(b => ({ az: wrap180(appAz + b.offsetDeg.az), el: appEl + b.offsetDeg.el, amplitude: b.amplitude, smearU, smearV })),
    });
    this.scene?.clipToScene(gray, this.camera);
    this.options.processPixels?.(gray, this.camera.width, this.camera.height);

    // --- 5. Kalman predict, then build the search gate ---------------------
    if (this.running) this.estimator.predict(dt);

    // Phase 4D MB: operator (re-)designation. A cue becomes active at its time; it releases any current
    // track and, cue-directed, restarts the search centred on the cue (O1 gate-only: a re-designation
    // restarts the search cold; the initial cue leaves the cold search unchanged).
    const desig = this.options.designation;
    while (desig && this.running && this.cueIdx + 1 < this.cues.length && this.t >= this.cues[this.cueIdx + 1].tS - 1e-9) {
      const c = this.cues[++this.cueIdx];
      this.designationHeld = false; this.cueSeenPx = -Infinity;
      if (desig.cueDirected) this.searchSup.designate({ az: c.az, el: c.el, sigma: c.r0 * this.ifovDeg });
      else if (this.cueIdx > 0) this.searchSup.designate(null);
    }

    let gate: Gate | null = null;
    let physGatePx: number | null = null;
    if (this.estimator.initialized && this.sm.state !== 'SCANNING') {
      this.camera.project(this.estimator.az.angle, this.estimator.el.angle, this.projEst, true);
      if (this.projEst.inFront) {
        const sigmaPx =
          Math.max(this.estimator.az.sigma, this.estimator.el.sigma) / (Math.atan(1 / this.camera.focal) * 180 / Math.PI);
        if (this.cgtParams) {
          // CGT: size the search window from the innovation sigma (P + R-hat), capped by
          // the physical identity gate, so jitter the filter expects stays inside the ROI.
          const p = this.cgtParams;
          physGatePx = (p.maxTargetRateDegS * (this.estimator.coastTime + dt)) / this.ifovDeg + p.jitterBoundPx + p.gateMarginPx;
          const innovPx = this.estimator.innovationSigma() / this.ifovDeg;
          gate = { u: this.projEst.u, v: this.projEst.v, r: clamp(innovPx * TRACK.gateSigmaK + 10, TRACK.gateMin, Math.max(TRACK.gateMax, physGatePx)) };
        } else
        gate = {
          u: this.projEst.u,
          v: this.projEst.v,
          r: clamp(sigmaPx * TRACK.gateSigmaK + 10, TRACK.gateMin, TRACK.gateMax),
        };
      }
    }

    // Phase 4C O1 / 4D MB: until the designated target is locked, the scanning detector accepts only blobs
    // inside the operator's designation region: the cue (encoder-frame projection of a calibrated screen
    // bearing), grown at the declared maximum target speed since the cue was given.
    // Phase 4D MB (cue-directed): the region is further capped to the cue-centred disc the camera has seen in
    // full, so a beacon that enters the image first during the slew to the cue cannot start the track while a
    // beacon nearer the cue may still be outside the image (dev diagnosis: the main cause of wrong first locks).
    const cue = this.cueIdx >= 0 ? this.cues[this.cueIdx] : null;
    if (cue && !this.designationHeld) {
      const vMax = this.options.designation!.maxSpeedPxS;
      if (this.options.designation!.cueDirected) this.cueSeenPx = Math.max(this.cueSeenRadiusPx(cue), this.cueSeenPx + vMax * dt);
      if (this.sm.state === 'SCANNING') {
        this.camera.project(cue.az, cue.el, this.projEst, true);
        const r = cue.r0 + vMax * (this.t - cue.tS);
        if (this.projEst.inFront) gate = { u: this.projEst.u, v: this.projEst.v, r: this.options.designation!.cueDirected ? Math.max(0, Math.min(r, this.cueSeenPx)) : r, hard: true };
      }
    }

    // ================= TRUTH BOUNDARY ====================================
    // Below this line nothing has access to `truth`, `appAz/appEl`, or the
    // projection of the beacon. The detector receives pixels and a gate that
    // was itself produced from the filter's own past measurements.
    // =====================================================================
    const inputFrame = this.source.capture(gray, this.seq, this.t, dt);
    const detection = this.perception.detect(inputFrame, gate);

    let measured: { azErr_mdeg: number; elErr_mdeg: number } | null = null;
    let accepted = false;

    if (detection) {
      const off = this.camera.angularOffsetFromPixel(detection.u, detection.v);
      measured = { azErr_mdeg: off.az * K, elErr_mdeg: off.el * K };
    }
    accepted = this.perception.update(detection, dt, this.running);

    // --- 6. current tracking error ----------------------------------------
    // Measured when a detection exists; otherwise the projected Kalman
    // prediction, so the error signal is continuous across a dropout.
    let errAz = 0,
      errEl = 0,
      totalErr = 999;
    if (detection && measured) {
      errAz = measured.azErr_mdeg / K;
      errEl = measured.elErr_mdeg / K;
      totalErr = Math.hypot(errAz, errEl);
    } else if (this.estimator.initialized) {
      this.camera.project(this.estimator.az.angle, this.estimator.el.angle, this.projEst, true);
      if (this.projEst.inFront) {
        const off = this.camera.angularOffsetFromPixel(this.projEst.u, this.projEst.v);
        errAz = off.az;
        errEl = off.el;
        totalErr = Math.hypot(errAz, errEl);
      }
    }

    // CGT (T1-B): lock is judged on the filtered estimate, not on one raw centroid —
    // but only while the filter is not over-confident. A lagging estimate (innovations
    // larger than P+R explains) could look centred while the beacon is not, so then
    // the raw measured error is also required (max of the two).
    let lockErr = totalErr, lockSigma = 0;
    if (this.cgtParams && this.estimator.initialized) {
      this.camera.project(this.estimator.az.angle, this.estimator.el.angle, this.projEst, true);
      if (this.projEst.inFront) {
        const off = this.camera.angularOffsetFromPixel(this.projEst.u, this.projEst.v);
        const estErr = Math.hypot(off.az, off.el);
        lockErr = this.estimator.consistency === 'OVERCONFIDENT' && detection ? Math.max(estErr, totalErr) : estErr;
        lockSigma = Math.max(this.estimator.az.sigma, this.estimator.el.sigma);
      }
    }

    // --- 7. state machine --------------------------------------------------
    let state = this.sm.update(
      this.t,
      this.running,
      !!detection,
      detection?.snrDb ?? -99,
      accepted,
      lockErr,
      this.estimator.coastTime,
      this.estimator.initialized,
      lockSigma,
    );
    state = this.searchSup.supervise(state, this.running);
    if (cue && state === 'TRACKING') this.designationHeld = true;
    // Phase 4D (EXPERIMENTAL, defaults off): noise-capped cold-search speed and candidate hold.
    const p4 = this.cgtParams;
    if (p4 && this.running) {
      if (p4.searchSpeedRule === 'noise_cap') this.searchSup.setSpeedCap(this.noiseCap(gray, dt));
      if (p4.candidateHoldFrames > 0) this.searchSup.observeCandidate(state, !!detection && accepted);
    }

    // --- 8. controller -----------------------------------------------------
    let cmdAz = 0, cmdEl = 0, requestedAz = 0, requestedEl = 0;
    const feedback = this.actuator.read();
    if (this.running) {
      if (this.sm.closedLoop && this.estimator.initialized) {
        const eAz = wrap180(this.estimator.az.angle - feedback.encoder_pan_deg);
        const eEl = this.estimator.el.angle - feedback.encoder_tilt_deg;
        const integrate = state === 'TRACKING' && !this.estimator.coasting;
        const out = this.controller.compute(
          dt,
          eAz,
          eEl,
          this.estimator.az.rate,
          this.estimator.el.rate,
          feedback.pan_rate_deg_s,
          feedback.tilt_rate_deg_s,
          integrate,
        );
        cmdAz = out.azCmd;
        cmdEl = out.elCmd; requestedAz = out.requestedAz; requestedEl = out.requestedEl;
        // Phase 4C D2 (EXPERIMENTAL, default 'pid' = unchanged): proximate-time-optimal pull-in between the first
        // confident detection and lock. Per axis, outside a linear zone of ptosLinearDeg, command the target-rate
        // feed-forward plus the time-optimal closing speed sqrt(2*alpha*a*|e|) (alpha = 0.5 acceleration margin),
        // within the rate limit; inside it the PID above is kept. The lock definition is unchanged.
        const pc = this.cgtParams;
        if (pc && pc.pullIn !== 'pid' && state === 'ACQUIRING' && !this.estimator.coasting) {
          const lim = this.actuator.limits, lag = GIMBAL.tau + dt;
          const eta = this.options.exposureFraction ?? 0.6, pxPerDeg = this.camera.focal * Math.PI / 180;
          // ptos_smear: cap the relative rate so the move's own smear stays within the detector tolerance (diagonal-safe).
          const vSmear = pc.pullIn === 'ptos_smear' && this.options.smearTolerancePx ? this.options.smearTolerancePx / dt / (eta * pxPerDeg) / Math.SQRT2 : Infinity;
          const ptos = (e: number, rate: number, vmax: number, amax: number) => {
            const ea = pc.pullIn === 'ptos_lead' ? e + rate * lag : e, a = Math.abs(ea);
            if (a <= pc.ptosLinearDeg) return null;
            const close = Math.min(Math.sqrt(2 * 0.5 * amax * (a - pc.ptosLinearDeg / 2)), vmax, Math.abs(rate) + vSmear);
            return clamp(rate + Math.sign(ea) * close, -vmax, vmax);
          };
          const az = ptos(eAz, this.estimator.az.rate, lim.pan_rate_deg_s, lim.pan_acceleration_deg_s2);
          const el = ptos(eEl, this.estimator.el.rate, lim.tilt_rate_deg_s, lim.tilt_acceleration_deg_s2);
          if (az !== null) { cmdAz = az; requestedAz = az; }
          if (el !== null) { cmdEl = el; requestedEl = el; }
        }
      } else if (state === 'SCANNING') {
        // Planner path follower, CGT warm coverage / cold spiral, or the baseline open-loop spiral.
        const c = this.searchSup.scanCommand(dt, feedback);
        cmdAz = c.az; cmdEl = c.el; requestedAz = cmdAz; requestedEl = cmdEl;
        this.controller.relax(dt);
      } else {
        this.controller.relax(dt);
      }
      if (!this.controlEnabled) {
        cmdAz = 0;
        cmdEl = 0; requestedAz = 0; requestedEl = 0;
      }
      this.lastRequested = { az: requestedAz, el: requestedEl };
      cmdAz = clamp(cmdAz, -this.actuator.limits.pan_rate_deg_s, this.actuator.limits.pan_rate_deg_s);
      cmdEl = clamp(cmdEl, -this.actuator.limits.tilt_rate_deg_s, this.actuator.limits.tilt_rate_deg_s);
      this.actuator.apply(dt, {pan_deg_s:requestedAz,tilt_deg_s:requestedEl});
      this.scene?.constrainCamera(this.camera);
    }

    // --- 9. quality --------------------------------------------------------
    let quality = 0;
    if (this.sm.closedLoop) {
      const errScore = clamp(1 - totalErr / TRACK.lockExit, 0, 1);
      const snrScore = detection ? clamp((detection.snrDb - 8) / 24, 0, 1) : 0;
      const contScore = this.estimator.coasting
        ? clamp(1 - this.estimator.coastTime / TRACK.maxCoast, 0, 1)
        : 1;
      quality = 100 * (0.55 * errScore + 0.25 * snrScore + 0.2 * contScore);
    }

    // --- 10. metrics -------------------------------------------------------
    const sat = this.camera.azSaturated || this.camera.elSaturated;
    const m = this.running
      ? this.metrics.sample({
          dt,
          state,
          closedLoop: this.sm.closedLoop,
          errDeg: totalErr === 999 ? 0 : totalErr,
          detected: !!detection,
          snrDb: detection?.snrDb ?? 0,
          latencyMs: detection?.latencyMs ?? 0,
          cmdMag: Math.hypot(cmdAz, cmdEl),
          saturated: sat,
          renderFps: this.renderFps,
        })
      : this.metrics.snapshot();

    // --- 11. alert ---------------------------------------------------------
    let alert: FSOCFrame['alert'] = null;
    if (state === 'DEGRADED') {
      alert = {
        severity: 'HIGH',
        message: `Beacon detection lost — coasting on Kalman prediction (${this.estimator.coastTime.toFixed(2)} s).`,
        action: `Track abandoned at ${TRACK.maxCoast.toFixed(1)} s coast. Holding predicted bearing.`,
      };
    } else if (state === 'SCANNING' && this.metrics.timeToFirstLock !== null) {
      alert = {
        severity: 'CRITICAL',
        message: 'Track lost. Coast limit exceeded — reverting to open-loop spiral search.',
        action: 'Widen search sector or reduce disturbance amplitude.',
      };
    } else if (state === 'TRACKING' && m.rms1s_mdeg > TRACK.lockEnter * K) {
      alert = {
        severity: 'MODERATE',
        message: `Elevated pointing error: 1 s RMS ${m.rms1s_mdeg.toFixed(0)} mdeg exceeds the ${(TRACK.lockEnter * K).toFixed(0)} mdeg lock threshold.`,
        action: 'Disturbance level is stressing the loop bandwidth.',
      };
    }

    // --- 12. frame ---------------------------------------------------------
    const frame: FSOCFrame = {
      ...(this.scene && this.sceneTarget ? { scene: {
        ...this.scene.bounds, target: { ...this.sceneTarget.position },
        camera_at_exposure: cameraSceneAtExposure!, camera_after_control: this.scene.fromBearing(this.camera),
      } } : {}),
      t: this.t,
      seq: this.seq,
      dt,
      truth: {
        az_mdeg: truth.az * K,
        el_mdeg: truth.el * K,
        azRate_mdeg: truth.azRate * K,
        elRate_mdeg: truth.elRate * K,
        rangeKm: truth.rangeKm,
        u: this.synth.lastBeaconU,
        v: this.synth.lastBeaconV,
        visible: this.synth.lastBeaconVisible,
        ...(this.options.extraBeacons ? { extras: this.extraTruth(truth) } : {}),
      },
      camera: {
        az_mdeg: this.camera.az * K,
        el_mdeg: this.camera.el * K,
        azRate_mdeg: this.camera.azRate * K,
        elRate_mdeg: this.camera.elRate * K,
        fovX_mdeg: this.camera.fovX * K,
        fovY_mdeg: this.camera.fovY * K,
        width: this.camera.width,
        height: this.camera.height,
        focalPx: this.camera.focal,
      },
      detection,
      measured,
      estimate: {
        azErr_mdeg: errAz * K,
        elErr_mdeg: errEl * K,
        azRate_mdeg: this.estimator.az.rate * K,
        elRate_mdeg: this.estimator.el.rate * K,
        innovation_mdeg:
          Math.hypot(this.estimator.az.innovation, this.estimator.el.innovation) * K,
        nis: Math.max(this.estimator.az.nis, this.estimator.el.nis),
        sigma_mdeg: Math.max(this.estimator.az.sigma, this.estimator.el.sigma) * K,
        coasting: this.estimator.coasting,
        coastFrames: this.estimator.coastFrames,
        valid: this.estimator.initialized,
      },
      control: {
        actuation: this.camera.lastActuation,
        azCmdRate_mdeg: cmdAz * K,
        elCmdRate_mdeg: cmdEl * K,
        azSat: this.camera.azSaturated,
        elSat: this.camera.elSaturated,
        integratorAz: this.controller.out.iAz,
        integratorEl: this.controller.out.iEl,
      },
      track: {
        state,
        quality,
        inFov: this.proj.inFov,
        totalErr_mdeg: totalErr === 999 ? NaN : totalErr * K,
      },
      metrics: m,
      cgt: this.buildCgtTelemetry(state, gate, physGatePx),
      disturbance: {
        applied_base_deg: { az: this.camera.distAz, el: this.camera.distEl },
        aoa_deg: { az: d.aoaAz, el: d.aoaEl },
        vibration: s.vibration,
        turbulence: s.turbulence,
        gustAz_mdeg: d.gustAz * K,
        gustEl_mdeg: d.gustEl * K,
        occluded: s.occlusion,
        glint: s.glint,
        scintillation: d.scintillation,
        psfSigmaPx: this.synth.lastPsfSigma,
      },
      alert,
    };

    // --- 13. telemetry ring ------------------------------------------------
    if (this.running && ++this.decim >= SIM.telemetryDecimation) {
      this.decim = 0;
      this.telemetry.push({
        t: this.t,
        azErr: errAz * K,
        elErr: errEl * K,
        totalErr: totalErr === 999 ? NaN : totalErr * K,
        snrDb: detection?.snrDb ?? NaN,
        quality,
        state,
        coasting: this.estimator.coasting,
        detected: !!detection,
      });
      if (this.telemetry.length > SIM.telemetryLength) this.telemetry.shift();
    }

    this.frame = frame;
    return frame;
  }

  /** Phase 4D MB live re-designation (OPERATOR INPUT, e.g. the dashboard's "Switch target"): a screen-point cue at the
   * current time, applied from the next frame exactly like a configured designation event; it supersedes any cue
   * still pending. Needs an initial designation. ponytail: reset() keeps live cues; rebuild the engine to drop them. */
  redesignate(xPx: number, yPx: number, radiusPx: number) {
    if (!this.options.designation || !this.scene) throw new Error('Re-designation needs an initial designation');
    this.cues.length = this.cueIdx + 1;
    this.cues.push({ tS: this.t, ...this.scene.toBearing({ x_px: xPx, y_px: yPx }), r0: radiusPx });
  }

  /** Phase 4C O1 scoring truth: each extra beacon's pixel position; visible = in the image and on the screen. */
  private extraTruth(truth: { az: number; el: number }) {
    return this.synth.lastExtras.map((x, i) => {
      const off = this.options.extraBeacons![i].offsetDeg;
      const p = this.scene?.fromBearing({ az: wrap180(truth.az + off.az), el: truth.el + off.el });
      const onScreen = !p || (p.x_px >= -0.5 && p.x_px < this.scene!.bounds.width_px - 0.5 && p.y_px >= -0.5 && p.y_px < this.scene!.bounds.height_px - 0.5);
      return { u: x.u, v: x.v, visible: x.inFov && onScreen };
    });
  }

  /** Phase 4D noise_cap: v_c (deg/s) from the running median of this tracker's own pixel noise
   *  estimate (rowNoiseSigmaDn; never the configured noise). sigmaHat = noise beyond the 3.2 DN read
   *  noise, so the A3 formula's sqrt(3.2^2 + sigmaHat^2) is the measured total. */
  private noiseCap(gray: Uint8ClampedArray, dt: number) {
    const h = this.noiseHist, s = rowNoiseSigmaDn(gray, this.camera.width, this.camera.height);
    if (Number.isFinite(s)) { h.push(s); if (h.length > NOISE_WINDOW) h.shift(); }
    if (!h.length) return Infinity;
    const tot = [...h].sort((a, b) => a - b)[h.length >> 1];
    this.noiseSigmaTotDn = tot;
    const sigmaHat = Math.sqrt(Math.max(0, tot * tot - 3.2 * 3.2));
    return noiseCapDegS(sigmaHat, 1 / dt, this.options.exposureFraction ?? 0.6, (this.camera.focal * Math.PI) / 180);
  }

  // ------------------------------------------------------------ search host (T1-C)

  /** Screen half-diagonal (deg) when a PS scene exists, else the legacy spiral radius. */
  coldRadius() {
    if (!this.scene) return SCAN.maxRadius;
    const { width_px, height_px } = this.scene.bounds;
    return Math.atan(Math.hypot(width_px, height_px) / 2 / this.camera.focal) * 180 / Math.PI;
  }
  /** Screen extents (deg) seen from the scene centre; without a PS scene, the legacy spiral's square. */
  screenBox(): Box {
    if (!this.scene) return { az0: -SCAN.maxRadius, az1: SCAN.maxRadius, el0: -SCAN.maxRadius, el1: SCAN.maxRadius };
    const s = this.scene, { width_px: w, height_px: h } = s.bounds;
    return { az0: s.toBearing({ x_px: -0.5, y_px: s.cy }).az, az1: s.toBearing({ x_px: w - 0.5, y_px: s.cy }).az,
      el0: s.toBearing({ x_px: s.cx, y_px: h - 0.5 }).el, el1: s.toBearing({ x_px: s.cx, y_px: -0.5 }).el };
  }
  /** Phase 4D MB: radius (px) of the largest cue-centred disc the current image shows in full (encoder pose,
   * small-angle), counting ground beyond the screen edge as seen (nothing can be detected there); negative when
   * the cue is outside the image. */
  private cueSeenRadiusPx(cue: { az: number; el: number }) {
    const s = this.screenBox(), fb = this.actuator.read(), m = this.footprintMarginDeg();
    const hx = this.camera.fovX / 2 - m, hy = this.camera.fovY / 2 - m, az = fb.encoder_pan_deg, el = fb.encoder_tilt_deg;
    const open: number[] = [];
    if (az + hx < s.az1) open.push(az + hx - cue.az);
    if (az - hx > s.az0) open.push(cue.az - (az - hx));
    if (el + hy < s.el1) open.push(el + hy - cue.el);
    if (el - hy > s.el0) open.push(cue.el - (el - hy));
    return Math.min(...open) / this.ifovDeg;
  }
  /** Declared target extent + 1 px per side (deg): a target is detectable only fully inside the image. */
  footprintMarginDeg() {
    const o = this.options;
    const targetPx = o.targetShape === 'square' || o.targetShape === 'circle' ? Math.max(o.targetSizePx ?? 10, o.targetHeightPx ?? 0) : 0;
    return (targetPx / 2 + 1) * this.ifovDeg;
  }
  /** P(target inside the FOV) if the boresight sits on the prediction, Gaussian posterior, independent axes. */
  pInFov() { return this.searchSup.pInFov(); }
  private buildCgtTelemetry(state: TrackState, gate: Gate | null, physGatePx: number | null): CgtTelemetry {
    const est = this.estimator, ifov = this.ifovDeg, num = (v: number) => (Number.isFinite(v) ? v : null);
    const decided = ['ACCEPT_STATISTICAL', 'ACCEPT_NOISE_ADAPT', 'ACCEPT_MANEUVER', 'REJECT_STATISTICAL', 'REJECT_IMPLAUSIBLE'].includes(est.lastDecision);
    const nis = !decided ? null : this.cgtParams ? (est.nisValid ? num(est.nisJoint) : null) : num(est.az.nis + est.el.nis);
    const ell = est.initialized ? est.ellipse(CGT.warmChi2) : null;
    const search = this.searchSup.searchTelemetry(state);
    return {
      policy: this.policy, decision: est.lastDecision, reason: this.sm.reason,
      nis_pregate: nis, nis_window_mean: num(est.nisWindowMean), consistency: est.consistency, consistent_percent: num(est.consistentPercent),
      r_hat_sigma_px: { az: Math.sqrt(est.rHatAz) / ifov, el: Math.sqrt(est.rHatEl) / ifov }, q_scale: est.qScale, whiteness: num(est.whiteness),
      phys_gate_px: physGatePx, gate_px: gate?.r ?? null,
      sigma_px: est.initialized ? Math.max(est.az.sigma, est.el.sigma) / ifov : null,
      ellipse99_px: ell ? { az: ell.az / ifov, el: ell.el / ifov } : null,
      p_in_fov: est.initialized ? this.pInFov() : null,
      lock_basis: this.cgtParams ? 'estimate' : 'raw', search,
      planner_mode: this.searchSup.plannerMode(state), cmd_requested_deg_s: { ...this.lastRequested },
    };
  }
  /**
   * Truth-vs-detection residual, in pixels. Used ONLY for validation and for
   * the "detector accuracy" readout — it is computed after the fact and never
   * feeds the loop.
   */
  detectionResidualPx(): number | null {
    const f = this.frame;
    if (!f || !f.detection || !f.truth.visible) return null;
    return Math.hypot(f.detection.u - f.truth.u, f.detection.v - f.truth.v);
  }
}

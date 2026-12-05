/**
 * Darkhorse runtime for an EXTERNAL real-time loop: the physical phone-camera / ESP32
 * tracker (Python, SOFTWARE package) sends one measurement per camera frame and gets back
 * the Darkhorse decision, uncertainty, state, reason codes and search setpoint.
 *
 * The Tier-1 / T1-C+ objects are used unchanged:
 *   BeaconEstimator (CGT: physical gate, joint NIS gate, adaptive R-hat, bounded Q, NIS
 *   consistency monitor), TrackStateMachine (CGT: time-based estimate lock, reason codes,
 *   posterior retention), SearchSupervisor (hold/coast -> warm/cold, spiral, planner,
 *   hybrid local phase, exhaustion) and evaluateEnvelope.
 *
 * Units. Every Tier-1 constant was derived in pixels of the SIH26169 camera (IFOV
 * 0.006253 deg): lock 0.11 deg = 17.6 px, jitter bound 20 px, R-hat cap 16 px, spiral pitch
 * 2.6 deg = 416 px, CV process noise 2.4 deg^2/s^3 = 6.1e4 px^2/s^3. The runtime therefore
 * works internally in "virtual" degrees v = physical * k with k = px_per_deg * IFOV_SIH per
 * axis, so each threshold keeps its pixel meaning on the phone camera. Physical limits that
 * are not pixel quantities (target-rate bound, search slew) are given explicitly and
 * converted with the same k. Time is unchanged. Inputs and outputs are PHYSICAL degrees.
 */
import { BeaconEstimator } from '../sim/estimator';
import { TrackStateMachine } from '../sim/stateMachine';
import { SearchSupervisor, type SearchHost } from '../sim/searchSupervisor';
import { CGT, KALMAN, TRACK, GIMBAL, type CgtParams } from '../sim/config';
import { evaluateEnvelope, type EnvelopeInput } from '../sim/envelope';
import { lanes, boresightBox, type Box } from '../sim/searchPlanner';
import type { TrackState } from '../sim/types';

export const IFOV_SIH_DEG = Math.atan(1 / (320 / Math.tan(2 * Math.PI / 180))) * 180 / Math.PI;
export const LOCAL_SEARCH_S = 6.95; // one spiral cycle: (7.5 - 0.6) / (2.6 * 2.4 / 2pi), the evaluated hybrid
export type SearchMode = 'hold' | 'spiral' | 'hybrid' | 'lawnmower' | 'auto';
export const SEARCH_MODES: SearchMode[] = ['hold', 'spiral', 'hybrid', 'lawnmower', 'auto'];

export interface RuntimeConfig {
  /** Processed image size (px) and the calibration at that size. */
  image: { width: number; height: number };
  px_per_deg: { pan: number; tilt: number };
  /** Commanded boresight limits (deg, logical gimbal frame). */
  limits_deg: { pan: [number, number]; tilt: [number, number] };
  /** Search slew (deg/s) the servo path should follow; the planner flies at 0.9 of it. */
  search_rate_deg_s: number;
  /** Physical plausibility bound on the target's own angular rate (deg/s). */
  target_rate_deg_s: number;
  fps: number;
  search_mode: SearchMode;
  /** Laser spot size (px) for the detectable-footprint margin. */
  spot_px?: number;
  /** Servo lag (s) for the envelope. */
  servo_lag_s?: number;
  /** CGT overrides (camelCase CgtParams keys), e.g. searchMaxPasses. */
  cgt?: Partial<CgtParams>;
  /** The camera does not move with the commands (mock ESP32, recording): lock is persistent measurement
   *  association, independent of the image centre - the Tier-1 VideoTracker rule for fixed recordings. */
  fixed_camera?: boolean;
}
export interface StepInput {
  /** Exposure time of the frame (s, monotonic). */
  t: number;
  /** Boresight pose now (deg): the aim point direction the servos currently point at. */
  pose: [number, number];
  /** Measured target direction (deg, world = pose at exposure + image offset), or null. */
  meas: [number, number] | null;
  /** 1-sigma measurement noise (deg) for this detection. */
  sigma_deg?: number;
}

const PY_STATE = (s: TrackState, hadLock: boolean) =>
  s === 'SCANNING' || s === 'IDLE' ? (hadLock ? 'LOST' : 'SEARCH') : s === 'ACQUIRING' ? (hadLock ? 'REACQUIRE' : 'ACQUIRE') : s === 'TRACKING' ? 'TRACK' : 'DEGRADED';

export class DarkhorseRuntime implements SearchHost {
  readonly cgtParams: CgtParams;
  readonly estimator: BeaconEstimator;
  readonly sm: TrackStateMachine;
  readonly supervisor: SearchSupervisor;
  readonly k: { pan: number; tilt: number };
  readonly searchMode: SearchMode;
  readonly resolvedMode: Exclude<SearchMode, 'auto'>;
  readonly autoRule: string | null;
  t = 0;
  private tPrev: number | null = null;
  private tStart: number | null = null;
  private firstLockT: number | null = null;
  camera = { az: 0, el: 0, fovX: 0, fovY: 0 };
  private pose = { az: 0, el: 0 };
  private readonly slewV: number;
  readonly actuator: SearchHost['actuator'];
  private readonly region: Box;
  private pathVersion = 0;
  private lastPath: unknown = null;

  constructor(readonly cfg: RuntimeConfig) {
    const k = this.k = { pan: cfg.px_per_deg.pan * IFOV_SIH_DEG, tilt: cfg.px_per_deg.tilt * IFOV_SIH_DEG };
    if (!(k.pan > 0 && k.tilt > 0)) throw new Error('px_per_deg must be positive');
    if (!SEARCH_MODES.includes(cfg.search_mode)) throw new Error(`search_mode must be one of ${SEARCH_MODES.join(', ')}`);
    const fovPhys = { x: 2 * Math.atan((cfg.image.width / 2) / (cfg.px_per_deg.pan * 180 / Math.PI)) * 180 / Math.PI,
      y: 2 * Math.atan((cfg.image.height / 2) / (cfg.px_per_deg.tilt * 180 / Math.PI)) * 180 / Math.PI };
    this.camera.fovX = fovPhys.x * k.pan; this.camera.fovY = fovPhys.y * k.tilt;
    const L = cfg.limits_deg;
    // The camera sees the servo range widened by half a FOV on each side.
    this.region = { az0: L.pan[0] * k.pan - this.camera.fovX / 2, az1: L.pan[1] * k.pan + this.camera.fovX / 2,
      el0: L.tilt[0] * k.tilt - this.camera.fovY / 2, el1: L.tilt[1] * k.tilt + this.camera.fovY / 2 };
    this.slewV = cfg.search_rate_deg_s * Math.min(k.pan, k.tilt);
    this.actuator = { read: () => ({ encoder_pan_deg: this.pose.az, encoder_tilt_deg: this.pose.el }), limits: { pan_rate_deg_s: this.slewV, tilt_rate_deg_s: this.slewV } };
    // auto: the planner earns its keep only where there is ground to cover. Rule (documented,
    // deterministic): hybrid if the boresight range exceeds one lane pitch on some axis (the
    // region cannot be seen from the two range edges alone), else the existing spiral.
    this.searchMode = cfg.search_mode;
    let resolved: Exclude<SearchMode, 'auto'> = cfg.search_mode === 'auto' ? 'spiral' : cfg.search_mode;
    this.autoRule = null;
    const base = { ...(CGT as unknown as CgtParams), ...cfg.cgt };
    const tmp = { ...base, coldSearch: 'spiral' as const, localSearchS: 0 };
    if (cfg.search_mode === 'auto') {
      const probe = new SearchSupervisor({ ...this.hostWith(tmp) });
      const b = boresightBox(probe.searchGeometry()), g = probe.searchGeometry();
      const spanAz = (b.az1 - b.az0) / k.pan, spanEl = (b.el1 - b.el0) / k.tilt, pAz = g.pitch.az / k.pan, pEl = g.pitch.el / k.tilt;
      resolved = spanAz > pAz || spanEl > pEl ? 'hybrid' : 'spiral';
      this.autoRule = `auto -> ${resolved}: boresight range ${spanAz.toFixed(1)} x ${spanEl.toFixed(1)} deg vs lane pitch ${pAz.toFixed(1)} x ${pEl.toFixed(1)} deg (hybrid when the range exceeds one pitch on an axis; lanes ${lanes(b.az0, b.az1, g.pitch.az).length} x ${lanes(b.el0, b.el1, g.pitch.el).length})`;
    }
    this.resolvedMode = resolved;
    this.cgtParams = {
      ...base,
      // physical plausibility gate in virtual units
      maxTargetRateDegS: cfg.target_rate_deg_s * Math.max(k.pan, k.tilt),
      coldSearch: resolved === 'hybrid' || resolved === 'lawnmower' ? 'lawnmower' : 'spiral',
      localSearchS: resolved === 'hybrid' ? LOCAL_SEARCH_S : 0,
    };
    this.estimator = new BeaconEstimator({ params: this.cgtParams, ifovDeg: IFOV_SIH_DEG });
    this.sm = new TrackStateMachine(this.cgtParams);
    this.supervisor = new SearchSupervisor(this);
    this.supervisor.reset();
  }
  private hostWith(p: CgtParams): SearchHost {
    return { t: 0, estimator: new BeaconEstimator(null), sm: new TrackStateMachine(null), cgtParams: p, camera: this.camera,
      actuator: { read: () => ({ encoder_pan_deg: 0, encoder_tilt_deg: 0 }), limits: { pan_rate_deg_s: this.slewV, tilt_rate_deg_s: this.slewV } },
      screenBox: () => this.region, coldRadius: () => this.coldRadius(), footprintMarginDeg: () => this.footprintMarginDeg() };
  }
  // ---------------------------------------------------------------- SearchHost
  screenBox() { return this.region; }
  coldRadius() { return Math.hypot(this.region.az1 - this.region.az0, this.region.el1 - this.region.el0) / 2; }
  footprintMarginDeg() { return ((this.cfg.spot_px ?? 4) / 2 + 1) * IFOV_SIH_DEG; }

  private toV(p: [number, number]) { return { az: p[0] * this.k.pan, el: p[1] * this.k.tilt }; }
  private toP(az: number, el: number): [number, number] { return [az / this.k.pan, el / this.k.tilt]; }

  reset(t: number) {
    this.estimator.reset(); this.sm.reset(); this.supervisor.reset();
    this.tPrev = null; this.tStart = null; this.firstLockT = null; this.t = t;
  }

  step(inp: StepInput) {
    const k = this.k, est = this.estimator, sm = this.sm;
    // Run clock starts at 0 on the first frame (the engine's convention; the planner and state
    // machine timestamps are relative).
    if (this.tStart === null) this.tStart = inp.t;
    const t = inp.t - this.tStart;
    const dt = this.tPrev === null ? 1 / this.cfg.fps : Math.max(1e-4, t - this.tPrev);
    this.tPrev = t; this.t = t;
    this.pose = this.toV(inp.pose); this.camera.az = this.pose.az; this.camera.el = this.pose.el;
    // --- estimator (the engine's order: predict, then associate)
    est.predict(dt);
    const z = inp.meas ? this.toV(inp.meas) : null;
    let accepted = false;
    if (z) {
      // Measurement noise into the estimator's own SNR rule (inverted): R_v = (sigma * k)^2.
      const sv = (inp.sigma_deg ?? 0.1) * Math.max(k.pan, k.tilt), r = sv * sv;
      const snr = KALMAN.rSnrRef - 10 * Math.log10(Math.max(1e-30, r / KALMAN.rBase));
      if (!est.initialized) { est.init(z.az, z.el); accepted = true; }
      else accepted = est.update(z.az, z.el, snr, dt);
    } else {
      est.noUpdate(dt);
      est.lastDecision = 'NO_DETECTION';
    }
    // --- lock on the estimate relative to the current pointing (raw error too when over-confident)
    const estErr = est.initialized ? Math.hypot(est.az.angle - this.pose.az, est.el.angle - this.pose.el) : 999;
    const rawErr = z ? Math.hypot(z.az - this.pose.az, z.el - this.pose.el) : 999;
    const lockErr = this.cfg.fixed_camera ? 0 : est.consistency === 'OVERCONFIDENT' && z ? Math.max(estErr, rawErr) : estErr;
    const lockSigma = est.initialized ? Math.max(est.az.sigma, est.el.sigma) : 0;
    // The Python detector's confidence test already decided "detection"; it stands in for the SNR test.
    let state = sm.update(t, true, !!z, z ? 99 : -99, accepted, lockErr, est.coastTime, est.initialized, lockSigma);
    state = this.supervisor.supervise(state, true);
    if (state === 'TRACKING' && this.firstLockT === null) this.firstLockT = t;
    // --- search setpoint (rate-limited to the search slew)
    let setpoint: [number, number] | null = null, rate: [number, number] | null = null;
    if (state === 'SCANNING' && this.resolvedMode !== 'hold') {
      const c = this.supervisor.scanCommand(dt, { encoder_pan_deg: this.pose.az, encoder_tilt_deg: this.pose.el });
      const ra = Math.max(-this.slewV, Math.min(this.slewV, c.az)), re = Math.max(-this.slewV, Math.min(this.slewV, c.el));
      rate = [ra / k.pan, re / k.tilt];
      setpoint = this.toP(this.pose.az + ra * dt, this.pose.el + re * dt);
    }
    return this.output(state, accepted, !!z, setpoint, rate);
  }

  private output(state: TrackState, accepted: boolean, detected: boolean, setpoint: [number, number] | null, rate: [number, number] | null) {
    const est = this.estimator, sm = this.sm, k = this.k, num = (v: number) => (Number.isFinite(v) ? v : null);
    const decided = ['ACCEPT_STATISTICAL', 'ACCEPT_NOISE_ADAPT', 'ACCEPT_MANEUVER', 'REJECT_IMPLAUSIBLE'].includes(est.lastDecision);
    const ell = est.initialized ? est.ellipse(this.cgtParams.warmChi2) : null;
    const st = this.supervisor.searchTelemetry(state);
    let search: Record<string, unknown> | null = null;
    if (st) {
      const pl = st.planner, path = pl?.path ?? [];
      if (path !== this.lastPath) { this.lastPath = path; this.pathVersion++; }
      const r = this.region;
      search = {
        mode: this.searchMode, resolved_mode: this.resolvedMode, active: this.resolvedMode !== 'hold', kind: st.mode,
        planner_mode: this.supervisor.plannerMode(state), reason: pl?.reason ?? sm.reason,
        region_deg: [r.az0 / k.pan, r.az1 / k.pan, r.el0 / k.tilt, r.el1 / k.tilt],
        limits_deg: [...this.cfg.limits_deg.pan, ...this.cfg.limits_deg.tilt],
        path_version: this.pathVersion, path_deg: path.map(p => this.toP(p.az, p.el)),
        spiral_centre_deg: pl ? null : this.toP(st.centre_az_deg, st.centre_el_deg),
        setpoint_deg: setpoint, pattern_point_deg: this.supervisor.point ? this.toP(this.supervisor.point.az, this.supervisor.point.el) : null,
        elapsed_s: num(st.elapsed_s), time_to_cover_s: num(st.time_to_cover_s), progress: num(st.progress),
        coverage_percent: pl ? num(pl.coverage_percent) : null, pass: pl?.pass ?? null, max_passes: pl?.max_passes ?? null,
        expected_first_hit_s: pl ? num(pl.expected_first_hit_s) : null,
      };
    }
    const sig = est.initialized ? [est.az.sigma / k.pan, est.el.sigma / k.tilt] : null;
    return {
      state: PY_STATE(state, sm.hadLock), cgt_state: state, reason: sm.reason, decision: est.lastDecision, detected, accepted,
      has_track: state === 'ACQUIRING' || state === 'TRACKING' || state === 'DEGRADED', locked: state === 'TRACKING',
      nis: decided && est.nisValid ? num(est.nisJoint) : null, nis_window: num(est.nisWindowMean), consistency: est.consistency,
      consistent_percent: num(est.consistentPercent),
      r_hat_sigma_deg: [Math.sqrt(est.rHatAz) / k.pan, Math.sqrt(est.rHatEl) / k.tilt], q_scale: est.qScale, whiteness: num(est.whiteness),
      phys_gate_deg: est.physGateDeg > 0 ? est.physGateDeg / Math.max(k.pan, k.tilt) : null,
      estimate_deg: est.initialized ? this.toP(est.az.angle, est.el.angle) : null,
      rate_deg_s: est.initialized ? [est.az.rate / k.pan, est.el.rate / k.tilt] : null,
      sigma_deg: sig, covariance_deg2: est.initialized ? [est.az.p00 / (k.pan * k.pan), est.el.p00 / (k.tilt * k.tilt)] : null,
      ellipse99_deg: ell ? [ell.az / k.pan, ell.el / k.tilt] : null,
      p_in_fov: est.initialized ? num(this.supervisor.pInFov()) : null,
      coast_s: est.coastTime, lock_basis: 'estimate',
      search, planner_mode: this.supervisor.plannerMode(state), search_rate_deg_s: rate,
      since_start_s: this.t, first_lock_s: this.firstLockT,
    };
  }

  /** Physical-config envelope (same evaluateEnvelope as the campaigns), unbounded start. */
  envelope(extra: { jitter_px?: number; acquisition_s?: number } = {}) {
    const c = this.cfg, k = this.k, kk = Math.max(k.pan, k.tilt);
    const fov = { x: this.camera.fovX / k.pan, y: this.camera.fovY / k.tilt };
    const r = this.region, cgt = this.cgtParams;
    const input: EnvelopeInput = {
      resolution: c.image, fovDeg: fov,
      screenPx: { width: Math.round((r.az1 - r.az0) / k.pan * c.px_per_deg.pan), height: Math.round((r.el1 - r.el0) / k.tilt * c.px_per_deg.tilt) },
      slewDegS: { pan: c.search_rate_deg_s, tilt: c.search_rate_deg_s }, targetRateDegS: c.target_rate_deg_s,
      jitterPx: extra.jitter_px ?? 0, jitterSemantics: 'excursion', platformPxPerFrame: 0, fps: c.fps,
      dwellS: { acquire: cgt.acquireDwellS, lock: cgt.lockDwellS, reacquire: cgt.reacquireDwellS }, missToleranceS: cgt.missToleranceS,
      lockEnterDeg: TRACK.lockEnter / kk, lagS: c.servo_lag_s ?? GIMBAL.tau, qDeg2S3: KALMAN.q / (kk * kk),
      searchPitchFovFraction: cgt.pitchFovFraction, searchSpeedFraction: 0.9, initialOffsetDeg: null, occlusion: null,
      durationS: 60, thresholds: { acquisitionS: extra.acquisition_s ?? 2, errorPx: 10, lossPercent: 5, reacquisitionS: 1, fps: 20 }, errorStatistic: 'max',
    };
    const res = evaluateEnvelope(input);
    return { input, rows: res.rows.map(x => ({ row: x.row, label: x.label, reason: x.reason })), geometry: res.geometry };
  }

  describe() {
    const k = this.k, g = this.supervisor.searchGeometry();
    return {
      search_mode: this.searchMode, resolved_mode: this.resolvedMode, auto_rule: this.autoRule,
      promoted: false, evidence: 'T1-C+ search study: hybrid lawnmower cut restricted-mean acquisition by 3.33 s [-3.66, -2.99] on fresh seeds, NOT promoted (1 feasibility contradiction under the registered rule); the existing spiral is the default.',
      k, fov_deg: [this.camera.fovX / k.pan, this.camera.fovY / k.tilt],
      region_deg: [this.region.az0 / k.pan, this.region.az1 / k.pan, this.region.el0 / k.tilt, this.region.el1 / k.tilt],
      lane_pitch_deg: [g.pitch.az / k.pan, g.pitch.el / k.tilt], lock_enter_deg: TRACK.lockEnter / Math.max(k.pan, k.tilt),
      lock_exit_deg: TRACK.lockExit / Math.max(k.pan, k.tilt), coast_limit_s: TRACK.maxCoast,
      process_noise_deg2_s3: KALMAN.q / (Math.max(k.pan, k.tilt) ** 2), phys_gate_rate_deg_s: this.cfg.target_rate_deg_s,
      lock_basis: this.cfg.fixed_camera ? 'association (fixed camera: commands advisory)' : 'estimate relative to the pointing',
    };
  }
}

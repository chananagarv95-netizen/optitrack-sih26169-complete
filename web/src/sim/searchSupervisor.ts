/**
 * Search supervision (T1-C / T1-C+), shared by the SIH26169 simulation engine and the
 * hardware Darkhorse runtime (src/backend/darkhorse-runtime.ts), so there is ONE
 * implementation of: hold/coast -> warm/cold selection -> spiral / planner / hybrid local
 * phase -> expansion / exhaustion, and of the search telemetry.
 *
 * Moved unchanged from TrackingEngine (same statements, same evaluation order); the host
 * provides the estimator, state machine, pose, limits and search region. The baseline
 * policy (cgtParams null) only uses the spiral and the stale-estimate reset.
 */
import { SCAN, TRACK, type CgtParams } from './config';
import { clamp, erf, wrap180 } from './mathx';
import { SpiralSearch, CoverageSearch } from './controller';
import { SearchPlanner, geometry, type Box, type Prior, type SearchGeometry } from './searchPlanner';
import type { BeaconEstimator } from './estimator';
import type { TrackStateMachine } from './stateMachine';
import type { CgtTelemetry, TrackState } from './types';
import type { PlannerMode } from './reasons';

/** Phase 4D candidate hold: early release after this many frames without an accepted detection, and no
 *  re-trigger for this many frames after a release (PROPOSED, fixed by the task specification). */
export const CANDIDATE_HOLD_MISS = 2;
export const CANDIDATE_HOLD_REFRACTORY = 15;

/** Phase 4D noise_cap: confirmation-edge speed, deg/s. Constants frozen from Phase 4C A3
 *  (b*A0 = 10 px x 210 DN, beta = 2.8): s_c = 2100 / ((10 - 2.8) * sqrt(3.2^2 + sigmaHat^2)) px,
 *  v_c = s_c * fps / (eta * k). sigmaHat = noise beyond the 3.2 DN read noise, so
 *  sqrt(3.2^2 + sigmaHat^2) is the total background sigma. */
export function noiseCapDegS(sigmaHatDn: number, fps: number, eta: number, pxPerDeg: number) {
  const sc = 2100 / ((10 - 2.8) * Math.hypot(3.2, sigmaHatDn));
  return (sc * fps) / (eta * pxPerDeg);
}

export interface SearchHost {
  readonly t: number;
  readonly estimator: BeaconEstimator;
  readonly sm: TrackStateMachine;
  readonly cgtParams: CgtParams | null;
  /** Mechanical boresight the spiral is centred on and slews from (deg), and the FOV (deg). */
  readonly camera: { az: number; el: number; fovX: number; fovY: number };
  /** Encoder pose (the planner closes its path follower on it) and the slew limits. */
  readonly actuator: { read(): { encoder_pan_deg: number; encoder_tilt_deg: number }; limits: { pan_rate_deg_s: number; tilt_rate_deg_s: number } };
  /** Search region (deg): the screen, or +/- SCAN.maxRadius without one. */
  screenBox(): Box;
  /** A posterior whose 99 % ellipse exceeds this (deg) is not worth a warm search. */
  coldRadius(): number;
  /** Detectable-footprint margin per side (deg): declared target extent + 1 px. */
  footprintMarginDeg(): number;
}

export class SearchSupervisor {
  readonly coverage = new CoverageSearch();
  readonly search = new SpiralSearch();
  /** T1-C+ planner; null = the existing spiral (baseline policy and CGT default). */
  readonly planner: SearchPlanner | null;
  prevState: TrackState = 'IDLE';
  /** Last search setpoint (deg): the pattern point the rate command slews toward. */
  point: { az: number; el: number } | null = null;
  private warmPasses = 0;
  private localUntil = -Infinity;
  localActive = false;
  /** Phase 4D candidate hold (cgt.candidate_hold_frames > 0): frames held so far (0 = not holding),
   *  consecutive frames without an accepted detection, refractory frames left. */
  holdFrames = 0;
  private holdMisses = 0;
  private holdRefractory = 0;
  /** Phase 4D noise_cap: upper bound on the planner's cold-search speed, deg/s (Infinity = none). */
  speedCapDegS = Infinity;

  constructor(private readonly h: SearchHost) {
    const p = h.cgtParams;
    this.planner = p && p.coldSearch !== 'spiral' && p.coldSearch !== 'spiral_cs' ? new SearchPlanner(p.coldSearch, p.searchMaxPasses) : null;
  }

  /** Start of a run: every pattern centred on the initial boresight (0, 0). */
  reset() {
    this.speedCapDegS = Infinity; // before the first plan below
    this.search.reset(0, 0);
    this.coverage.start('COLD', 0, 0, 0);
    if (this.planner) { const g = this.searchGeometry(); this.planner.lockAchieved(); this.planner.start('COLD', 0, g, g, { az: 0, el: 0 }, null); }
    this.prevState = 'IDLE';
    this.warmPasses = 0; this.localUntil = -Infinity; this.localActive = false; this.point = null;
    this.holdFrames = 0; this.holdMisses = 0; this.holdRefractory = 0;
  }

  /** Phase 4D candidate hold, once per running frame after supervise(), before scanCommand().
   *  `candidate` = a detection the estimator accepted this frame. Only a cold SCANNING search holds;
   *  the state machine, detector thresholds and lock definition are untouched. */
  observeCandidate(state: TrackState, candidate: boolean) {
    const n = this.h.cgtParams?.candidateHoldFrames ?? 0;
    if (n <= 0) return;
    if (state !== 'SCANNING' || this.h.sm.searchMode !== 'COLD' || this.planner?.exhausted) {
      this.holdFrames = 0; this.holdMisses = 0; this.holdRefractory = 0;
      return;
    }
    if (this.holdFrames > 0) {
      this.holdMisses = candidate ? 0 : this.holdMisses + 1;
      if (this.holdFrames >= n || this.holdMisses >= CANDIDATE_HOLD_MISS) { this.holdFrames = 0; this.holdRefractory = CANDIDATE_HOLD_REFRACTORY; }
      else this.holdFrames++;
    } else if (this.holdRefractory > 0) this.holdRefractory--;
    else if (candidate) { this.holdFrames = 1; this.holdMisses = 0; }
  }

  /** Phase 4D noise_cap: set the cold-search speed cap; an active cold planner pass slows in place. */
  setSpeedCap(v: number) {
    if (v === this.speedCapDegS) return;
    this.speedCapDegS = v;
    if (this.planner) this.planner.setColdSpeed(this.searchGeometry().speed);
  }

  /** Phase 4D MB: an operator (re-)designation releases any current track and restarts the search:
   * cue-directed = a warm 'centred' pass whose rings start at the cue (then cold, as any warm pass);
   * cue null (O1 gate-only re-designation) = a cold pass from the current pose. */
  designate(cue: { az: number; el: number; sigma: number } | null) {
    const h = this.h, fb = h.actuator.read(), pose = { az: fb.encoder_pan_deg, el: fb.encoder_tilt_deg };
    h.estimator.reset();
    h.sm.enterSearch(h.t, cue ? 'SEARCH_WARM' : 'SEARCH_COLD');
    this.localUntil = -Infinity; this.localActive = false; this.prevState = 'SCANNING';
    this.holdFrames = 0; this.holdMisses = 0; this.holdRefractory = 0; // Phase 4D candidate hold: a new search episode
    if (!this.planner) { this.search.reset(h.camera.az, h.camera.el); this.coverage.start('COLD', h.camera.az, h.camera.el, h.t); return; }
    const cold = this.searchGeometry();
    this.planner.start(cue ? 'WARM' : 'COLD', h.t, cold, cold, pose, cue && { az: cue.az, el: cue.el, sAz: cue.sigma, sEl: cue.sigma }, cue ? 'centred' : undefined);
  }

  /** Per frame, after the state machine: baseline stale-estimate reset or CGT supervision. */
  supervise(state: TrackState, running: boolean): TrackState {
    const h = this.h;
    if (!h.cgtParams) {
      if (state === 'SCANNING' && h.estimator.initialized && h.estimator.coastTime > TRACK.maxCoast) {
        h.estimator.reset();
        this.search.reset(h.camera.az, h.camera.el);
      }
    } else if (running) state = this.superviseSearch(state);
    this.prevState = state;
    return state;
  }

  /** Rate command (deg/s) while SCANNING, in the same order the engine used. */
  scanCommand(dt: number, feedback: { encoder_pan_deg: number; encoder_tilt_deg: number }) {
    const h = this.h;
    // Phase 4D candidate hold: zero search rate, pattern frozen (not stepped) until release.
    if (this.holdFrames > 0) return { az: 0, el: 0 };
    if (this.planner && !this.localActive) {
      const c = this.planner.step(dt, h.t, { az: feedback.encoder_pan_deg, el: feedback.encoder_tilt_deg });
      this.point = { ...this.planner.carrot };
      return c;
    }
    // CGT: warm coverage / cold spiral; baseline: open-loop spiral. Proportional slew toward the pattern point.
    const p = h.cgtParams ? this.coveragePoint(dt) : this.search.step(dt, SCAN.omega, SCAN.growth, SCAN.maxRadius);
    this.point = { az: p.az, el: p.el };
    return {
      az: clamp(wrap180(p.az - h.camera.az) * 3.2, -SCAN.rateDegPerS, SCAN.rateDegPerS),
      el: clamp((p.el - h.camera.el) * 3.2, -SCAN.rateDegPerS, SCAN.rateDegPerS),
    };
  }

  // ------------------------------------------------------------ CGT (T1-C)

  /** A posterior is worth searching while its 99 % ellipse is smaller than the cold search region. */
  private posteriorValid() {
    const h = this.h;
    if (!h.estimator.initialized) return false;
    const e = h.estimator.ellipse(h.cgtParams!.warmChi2), r = h.coldRadius();
    return Number.isFinite(e.az) && Number.isFinite(e.el) && e.az < r && e.el < r;
  }
  private startSearch(reason: 'SEARCH_WARM' | 'SEARCH_COLD' | 'WARM_EXPIRED') {
    const h = this.h;
    if (reason === 'SEARCH_WARM') {
      h.sm.enterSearch(h.t, 'SEARCH_WARM');
      this.coverage.start('WARM', h.estimator.az.angle, h.estimator.el.angle, h.t);
      this.warmPasses = 0;
    } else {
      // Posterior no longer useful: discard it and sweep cold from where the gimbal is.
      h.estimator.reset();
      h.sm.enterSearch(h.t, reason);
      this.coverage.start('COLD', h.camera.az, h.camera.el, h.t);
      this.search.reset(h.camera.az, h.camera.el);
    }
  }
  /** Hybrid (cgt.local_search_s > 0): after a loss, the existing spiral first searches around
   * the loss point (exactly the Tier-1 behaviour) for local_search_s; then the planner. */
  private inLocalSearch(state: TrackState) {
    const h = this.h, s = h.cgtParams!.localSearchS;
    if (s <= 0 || state === 'TRACKING') { this.localUntil = -Infinity; this.localActive = false; return false; }
    if (state === 'SCANNING' && this.prevState !== 'SCANNING' && this.prevState !== 'IDLE') this.localUntil = h.t + s;
    const was = this.localActive;
    this.localActive = h.t < this.localUntil;
    if (was && !this.localActive && state === 'SCANNING') {
      // Local phase over without a lock: the planner covers the screen from here (uniform prior).
      const g = this.searchGeometry(), fb = h.actuator.read();
      h.estimator.reset();
      h.sm.enterSearch(h.t, 'SEARCH_COLD');
      this.planner!.start('COLD', h.t, g, g, { az: fb.encoder_pan_deg, el: fb.encoder_tilt_deg }, null);
    }
    return this.localActive;
  }
  private superviseSearch(state: TrackState): TrackState {
    if (this.planner && !this.inLocalSearch(state)) return this.supervisePlanner(state);
    const h = this.h, p = h.cgtParams!, est = h.estimator;
    if (state === 'DEGRADED' && est.initialized) {
      // Hold the prediction while the target is probably still in view; search the
      // posterior once it probably is not, rather than waiting for the coast limit.
      if (this.pInFov() < p.warmTriggerPInFov) this.startSearch('SEARCH_WARM');
    } else if (state === 'SCANNING' && this.prevState !== 'SCANNING' && this.prevState !== 'IDLE') {
      this.startSearch(this.posteriorValid() ? 'SEARCH_WARM' : 'SEARCH_COLD');
    }
    // Cold search behaves exactly as the baseline: a stale estimate (e.g. from one
    // stray detection while scanning) is dropped at the coast limit and the spiral
    // restarts from the current boresight.
    if (h.sm.state === 'SCANNING' && this.coverage.mode === 'COLD' && est.initialized && est.coastTime > TRACK.maxCoast) {
      est.reset();
      this.search.reset(h.camera.az, h.camera.el);
      if (p.coldSearch === 'spiral_cs') this.coverage.start('COLD', h.camera.az, h.camera.el, h.t);
    }
    if (h.sm.state === 'SCANNING' && this.coverage.mode === 'WARM') {
      if (this.coverage.covered && ++this.warmPasses < 2 && this.posteriorValid()) {
        this.coverage.start('WARM', est.az.angle, est.el.angle, this.coverage.startedAt); // one more pass over the grown ellipse
      } else if (this.coverage.covered || h.t - this.coverage.startedAt > p.warmTimeoutS || !this.posteriorValid()) {
        this.startSearch('WARM_EXPIRED');
      }
    }
    return h.sm.state;
  }
  /** T1-C+ loss sequence: HOLD (DEGRADED, coasting) to the coast limit -> confidence: with a
   * retained posterior, a WARM pass over it ordered by it, else COLD -> REASSESS on a
   * candidate -> lock. The planner bounds the passes (SEARCH_EXHAUSTED). */
  private supervisePlanner(state: TrackState): TrackState {
    const h = this.h, est = h.estimator, pl = this.planner!, fb = h.actuator.read(), pose = { az: fb.encoder_pan_deg, el: fb.encoder_tilt_deg };
    if (state === 'TRACKING') pl.lockAchieved();
    if (state === 'SCANNING' && this.prevState !== 'SCANNING' && this.prevState !== 'IDLE') {
      const cold = this.searchGeometry();
      if (est.initialized) {
        const e = est.ellipse(h.cgtParams!.warmChi2);
        const prior: Prior = { az: est.az.angle, el: est.el.angle, sAz: est.az.sigma, sEl: est.el.sigma };
        h.sm.enterSearch(h.t, 'SEARCH_WARM');
        pl.start('WARM', h.t, this.searchGeometry({ az: prior.az, el: prior.el, a: e.az, b: e.el }), cold, pose, prior);
      } else {
        h.sm.enterSearch(h.t, 'SEARCH_COLD');
        pl.start('COLD', h.t, cold, cold, pose, null);
      }
    }
    if (h.sm.state === 'SCANNING') {
      if (pl.kind === 'COLD' && h.sm.searchMode === 'WARM') { est.reset(); h.sm.enterSearch(h.t, 'WARM_EXPIRED'); }
      // A stale estimate (e.g. one stray detection) is dropped at the coast limit; the pass carries on.
      else if (pl.kind === 'COLD' && est.initialized && est.coastTime > TRACK.maxCoast) est.reset();
    }
    return h.sm.state;
  }
  /** FOV-aware geometry: footprint = FOV minus the declared target extent (+1 px) on each side;
   * `ell` (posterior mean + 99 % semi-axes) restricts the region to its box on the screen. */
  searchGeometry(ell?: { az: number; el: number; a: number; b: number }): SearchGeometry {
    const h = this.h, screen = h.screenBox(), m = h.footprintMarginDeg();
    const region = ell ? { az0: Math.max(screen.az0, ell.az - ell.a), az1: Math.min(screen.az1, ell.az + ell.a), el0: Math.max(screen.el0, ell.el - ell.b), el1: Math.min(screen.el1, ell.el + ell.b) } : screen;
    if (!(region.az1 > region.az0 && region.el1 > region.el0)) return this.searchGeometry(); // posterior off the screen
    const g = geometry(region, { az: h.camera.fovX - 2 * m, el: h.camera.fovY - 2 * m },
      { az: h.actuator.limits.pan_rate_deg_s, el: h.actuator.limits.tilt_rate_deg_s }, h.cgtParams!.pitchFovFraction);
    // Phase 4C A1 (EXPERIMENTAL; 0 = unchanged): commanded search speed per axis, within the slew limit.
    const v = h.cgtParams!.searchSpeedDegS;
    const s = v > 0 ? { ...g, speed: { az: Math.min(v, g.slew.az), el: Math.min(v, g.slew.el) } } : g;
    // Phase 4D noise_cap (Infinity = unchanged): the cold geometry's speed only ever goes down.
    const cap = this.speedCapDegS;
    return ell || !(cap < Infinity) ? s : { ...s, speed: { az: Math.min(cap, s.speed.az), el: Math.min(cap, s.speed.el) } };
  }
  /** P(target inside the FOV) if the boresight sits on the prediction, Gaussian posterior, independent axes. */
  pInFov() {
    const h = this.h, e = h.estimator, sx = Math.max(1e-9, e.az.sigma), sy = Math.max(1e-9, e.el.sigma);
    return erf(h.camera.fovX / 2 / (sx * Math.SQRT2)) * erf(h.camera.fovY / 2 / (sy * Math.SQRT2));
  }
  private searchSpeed() { const l = this.h.actuator.limits; return 0.9 * Math.min(l.pan_rate_deg_s, l.tilt_rate_deg_s); }
  private searchPitch() { return this.h.cgtParams!.pitchFovFraction * Math.min(this.h.camera.fovX, this.h.camera.fovY); }
  private warmAxes() {
    const p = this.h.cgtParams!, half = this.searchPitch() / 2;
    if (p.warmSearch === 'predicted_centre') return { a: SCAN.maxRadius, b: SCAN.maxRadius };
    const e = this.h.estimator.ellipse(p.warmChi2);
    return { a: Math.max(e.az, half), b: Math.max(e.el, half) };
  }
  private coveragePoint(dt: number) {
    const cov = this.coverage, speed = this.searchSpeed(), pitch = this.searchPitch();
    if (cov.mode === 'WARM') {
      const { a, b } = this.warmAxes();
      return cov.step(dt, speed, pitch, a, b, this.h.estimator.az.angle, this.h.estimator.el.angle);
    }
    // COLD: the project's existing expanding spiral, identical to the baseline arm,
    // so a paired comparison isolates the CGT estimator/supervisor/warm search.
    if (this.h.cgtParams!.coldSearch !== 'spiral_cs') return this.search.step(dt, SCAN.omega, SCAN.growth, SCAN.maxRadius);
    // 'spiral_cs' (EXPERIMENTAL): the same constant-linear-speed spiral as the warm search, at
    // 0.9 x slew and pitch 0.8 x min(FOV), out to the farthest screen corner; restarts when covered.
    const s = this.h.screenBox(), R = Math.max(...[s.az0, s.az1].flatMap(az => [s.el0, s.el1].map(el => Math.hypot(az - cov.centreAz, el - cov.centreEl))));
    if (cov.covered) cov.start('COLD', this.h.camera.az, this.h.camera.el, this.h.t);
    return cov.step(dt, speed, pitch, R, R);
  }

  // ------------------------------------------------------------ telemetry

  searchTelemetry(state: TrackState): CgtTelemetry['search'] {
    const h = this.h;
    if (state !== 'SCANNING') return null;
    let search: CgtTelemetry['search'];
    if (this.planner && !this.localActive) {
      const pl = this.planner, r = pl.g?.region ?? h.screenBox();
      search = { mode: pl.kind, centre_az_deg: (r.az0 + r.az1) / 2, centre_el_deg: (r.el0 + r.el1) / 2, a_deg: (r.az1 - r.az0) / 2, b_deg: (r.el1 - r.el0) / 2,
        progress: pl.exhausted ? NaN : pl.progressAt(h.t), elapsed_s: h.t - pl.startedAt, time_to_cover_s: pl.exhausted ? NaN : pl.timeToCoverS,
        planner: { pattern: pl.pattern, reason: pl.reason, pass: pl.coldPasses, max_passes: pl.maxPasses, region: r, path: pl.path, carrot: pl.carrot, coverage_percent: 100 * (pl.grid?.area ?? 0), expected_first_hit_s: pl.expectedFirstHitS } };
    } else if (h.cgtParams && this.coverage.mode === 'WARM') {
      const cov = this.coverage, pitch = this.searchPitch(), speed = this.searchSpeed();
      const { a, b } = this.warmAxes();
      search = { mode: cov.mode, centre_az_deg: cov.centreAz, centre_el_deg: cov.centreEl, a_deg: a, b_deg: b, progress: cov.rho, elapsed_s: h.t - cov.startedAt, time_to_cover_s: CoverageSearch.timeToCover(a, b, pitch, speed) };
    } else {
      search = { mode: 'COLD', centre_az_deg: this.search.centerAz, centre_el_deg: this.search.centerEl, a_deg: SCAN.maxRadius, b_deg: SCAN.maxRadius * 0.62, progress: NaN, elapsed_s: h.t - h.sm.enteredAt, time_to_cover_s: NaN };
      if (this.planner) { const pl = this.planner, r = h.screenBox(); // hybrid local phase: the existing spiral
        search.planner = { pattern: 'spiral', reason: 'SEARCH_LOCAL', pass: pl.coldPasses, max_passes: pl.maxPasses, region: r, path: [], carrot: { az: this.search.centerAz, el: this.search.centerEl }, coverage_percent: NaN, expected_first_hit_s: NaN }; }
    }
    return search;
  }
  plannerMode(state: TrackState): PlannerMode | null {
    const h = this.h;
    if (state === 'SCANNING') {
      if (this.holdFrames > 0) return 'CANDIDATE_HOLD';
      if (this.planner?.exhausted) return 'SEARCH_EXHAUSTED';
      return (this.planner ? this.planner.kind : h.cgtParams ? this.coverage.mode : 'COLD') === 'WARM' ? 'WARM_SEARCH' : 'COLD_SEARCH';
    }
    if (state === 'ACQUIRING') return 'REASSESS';
    if (state === 'DEGRADED') return 'HOLD';
    if (state === 'TRACKING') return h.sm.reason === 'ACQUIRED' ? 'ACQUIRED' : 'REACQUIRED';
    return null;
  }
}

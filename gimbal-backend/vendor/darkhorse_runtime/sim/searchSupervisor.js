"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.SearchSupervisor = void 0;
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
const config_1 = require("./config");
const mathx_1 = require("./mathx");
const controller_1 = require("./controller");
const searchPlanner_1 = require("./searchPlanner");
class SearchSupervisor {
    h;
    coverage = new controller_1.CoverageSearch();
    search = new controller_1.SpiralSearch();
    /** T1-C+ planner; null = the existing spiral (baseline policy and CGT default). */
    planner;
    prevState = 'IDLE';
    /** Last search setpoint (deg): the pattern point the rate command slews toward. */
    point = null;
    warmPasses = 0;
    localUntil = -Infinity;
    localActive = false;
    constructor(h) {
        this.h = h;
        const p = h.cgtParams;
        this.planner = p && p.coldSearch !== 'spiral' ? new searchPlanner_1.SearchPlanner(p.coldSearch, p.searchMaxPasses) : null;
    }
    /** Start of a run: every pattern centred on the initial boresight (0, 0). */
    reset() {
        this.search.reset(0, 0);
        this.coverage.start('COLD', 0, 0, 0);
        if (this.planner) {
            const g = this.searchGeometry();
            this.planner.lockAchieved();
            this.planner.start('COLD', 0, g, g, { az: 0, el: 0 }, null);
        }
        this.prevState = 'IDLE';
        this.warmPasses = 0;
        this.localUntil = -Infinity;
        this.localActive = false;
        this.point = null;
    }
    /** Per frame, after the state machine: baseline stale-estimate reset or CGT supervision. */
    supervise(state, running) {
        const h = this.h;
        if (!h.cgtParams) {
            if (state === 'SCANNING' && h.estimator.initialized && h.estimator.coastTime > config_1.TRACK.maxCoast) {
                h.estimator.reset();
                this.search.reset(h.camera.az, h.camera.el);
            }
        }
        else if (running)
            state = this.superviseSearch(state);
        this.prevState = state;
        return state;
    }
    /** Rate command (deg/s) while SCANNING, in the same order the engine used. */
    scanCommand(dt, feedback) {
        const h = this.h;
        if (this.planner && !this.localActive) {
            const c = this.planner.step(dt, h.t, { az: feedback.encoder_pan_deg, el: feedback.encoder_tilt_deg });
            this.point = { ...this.planner.carrot };
            return c;
        }
        // CGT: warm coverage / cold spiral; baseline: open-loop spiral. Proportional slew toward the pattern point.
        const p = h.cgtParams ? this.coveragePoint(dt) : this.search.step(dt, config_1.SCAN.omega, config_1.SCAN.growth, config_1.SCAN.maxRadius);
        this.point = { az: p.az, el: p.el };
        return {
            az: (0, mathx_1.clamp)((0, mathx_1.wrap180)(p.az - h.camera.az) * 3.2, -config_1.SCAN.rateDegPerS, config_1.SCAN.rateDegPerS),
            el: (0, mathx_1.clamp)((p.el - h.camera.el) * 3.2, -config_1.SCAN.rateDegPerS, config_1.SCAN.rateDegPerS),
        };
    }
    // ------------------------------------------------------------ CGT (T1-C)
    /** A posterior is worth searching while its 99 % ellipse is smaller than the cold search region. */
    posteriorValid() {
        const h = this.h;
        if (!h.estimator.initialized)
            return false;
        const e = h.estimator.ellipse(h.cgtParams.warmChi2), r = h.coldRadius();
        return Number.isFinite(e.az) && Number.isFinite(e.el) && e.az < r && e.el < r;
    }
    startSearch(reason) {
        const h = this.h;
        if (reason === 'SEARCH_WARM') {
            h.sm.enterSearch(h.t, 'SEARCH_WARM');
            this.coverage.start('WARM', h.estimator.az.angle, h.estimator.el.angle, h.t);
            this.warmPasses = 0;
        }
        else {
            // Posterior no longer useful: discard it and sweep cold from where the gimbal is.
            h.estimator.reset();
            h.sm.enterSearch(h.t, reason);
            this.coverage.start('COLD', h.camera.az, h.camera.el, h.t);
            this.search.reset(h.camera.az, h.camera.el);
        }
    }
    /** Hybrid (cgt.local_search_s > 0): after a loss, the existing spiral first searches around
     * the loss point (exactly the Tier-1 behaviour) for local_search_s; then the planner. */
    inLocalSearch(state) {
        const h = this.h, s = h.cgtParams.localSearchS;
        if (s <= 0 || state === 'TRACKING') {
            this.localUntil = -Infinity;
            this.localActive = false;
            return false;
        }
        if (state === 'SCANNING' && this.prevState !== 'SCANNING' && this.prevState !== 'IDLE')
            this.localUntil = h.t + s;
        const was = this.localActive;
        this.localActive = h.t < this.localUntil;
        if (was && !this.localActive && state === 'SCANNING') {
            // Local phase over without a lock: the planner covers the screen from here (uniform prior).
            const g = this.searchGeometry(), fb = h.actuator.read();
            h.estimator.reset();
            h.sm.enterSearch(h.t, 'SEARCH_COLD');
            this.planner.start('COLD', h.t, g, g, { az: fb.encoder_pan_deg, el: fb.encoder_tilt_deg }, null);
        }
        return this.localActive;
    }
    superviseSearch(state) {
        if (this.planner && !this.inLocalSearch(state))
            return this.supervisePlanner(state);
        const h = this.h, p = h.cgtParams, est = h.estimator;
        if (state === 'DEGRADED' && est.initialized) {
            // Hold the prediction while the target is probably still in view; search the
            // posterior once it probably is not, rather than waiting for the coast limit.
            if (this.pInFov() < p.warmTriggerPInFov)
                this.startSearch('SEARCH_WARM');
        }
        else if (state === 'SCANNING' && this.prevState !== 'SCANNING' && this.prevState !== 'IDLE') {
            this.startSearch(this.posteriorValid() ? 'SEARCH_WARM' : 'SEARCH_COLD');
        }
        // Cold search behaves exactly as the baseline: a stale estimate (e.g. from one
        // stray detection while scanning) is dropped at the coast limit and the spiral
        // restarts from the current boresight.
        if (h.sm.state === 'SCANNING' && this.coverage.mode === 'COLD' && est.initialized && est.coastTime > config_1.TRACK.maxCoast) {
            est.reset();
            this.search.reset(h.camera.az, h.camera.el);
        }
        if (h.sm.state === 'SCANNING' && this.coverage.mode === 'WARM') {
            if (this.coverage.covered && ++this.warmPasses < 2 && this.posteriorValid()) {
                this.coverage.start('WARM', est.az.angle, est.el.angle, this.coverage.startedAt); // one more pass over the grown ellipse
            }
            else if (this.coverage.covered || h.t - this.coverage.startedAt > p.warmTimeoutS || !this.posteriorValid()) {
                this.startSearch('WARM_EXPIRED');
            }
        }
        return h.sm.state;
    }
    /** T1-C+ loss sequence: HOLD (DEGRADED, coasting) to the coast limit -> confidence: with a
     * retained posterior, a WARM pass over it ordered by it, else COLD -> REASSESS on a
     * candidate -> lock. The planner bounds the passes (SEARCH_EXHAUSTED). */
    supervisePlanner(state) {
        const h = this.h, est = h.estimator, pl = this.planner, fb = h.actuator.read(), pose = { az: fb.encoder_pan_deg, el: fb.encoder_tilt_deg };
        if (state === 'TRACKING')
            pl.lockAchieved();
        if (state === 'SCANNING' && this.prevState !== 'SCANNING' && this.prevState !== 'IDLE') {
            const cold = this.searchGeometry();
            if (est.initialized) {
                const e = est.ellipse(h.cgtParams.warmChi2);
                const prior = { az: est.az.angle, el: est.el.angle, sAz: est.az.sigma, sEl: est.el.sigma };
                h.sm.enterSearch(h.t, 'SEARCH_WARM');
                pl.start('WARM', h.t, this.searchGeometry({ az: prior.az, el: prior.el, a: e.az, b: e.el }), cold, pose, prior);
            }
            else {
                h.sm.enterSearch(h.t, 'SEARCH_COLD');
                pl.start('COLD', h.t, cold, cold, pose, null);
            }
        }
        if (h.sm.state === 'SCANNING') {
            if (pl.kind === 'COLD' && h.sm.searchMode === 'WARM') {
                est.reset();
                h.sm.enterSearch(h.t, 'WARM_EXPIRED');
            }
            // A stale estimate (e.g. one stray detection) is dropped at the coast limit; the pass carries on.
            else if (pl.kind === 'COLD' && est.initialized && est.coastTime > config_1.TRACK.maxCoast)
                est.reset();
        }
        return h.sm.state;
    }
    /** FOV-aware geometry: footprint = FOV minus the declared target extent (+1 px) on each side;
     * `ell` (posterior mean + 99 % semi-axes) restricts the region to its box on the screen. */
    searchGeometry(ell) {
        const h = this.h, screen = h.screenBox(), m = h.footprintMarginDeg();
        const region = ell ? { az0: Math.max(screen.az0, ell.az - ell.a), az1: Math.min(screen.az1, ell.az + ell.a), el0: Math.max(screen.el0, ell.el - ell.b), el1: Math.min(screen.el1, ell.el + ell.b) } : screen;
        if (!(region.az1 > region.az0 && region.el1 > region.el0))
            return this.searchGeometry(); // posterior off the screen
        return (0, searchPlanner_1.geometry)(region, { az: h.camera.fovX - 2 * m, el: h.camera.fovY - 2 * m }, { az: h.actuator.limits.pan_rate_deg_s, el: h.actuator.limits.tilt_rate_deg_s }, h.cgtParams.pitchFovFraction);
    }
    /** P(target inside the FOV) if the boresight sits on the prediction, Gaussian posterior, independent axes. */
    pInFov() {
        const h = this.h, e = h.estimator, sx = Math.max(1e-9, e.az.sigma), sy = Math.max(1e-9, e.el.sigma);
        return (0, mathx_1.erf)(h.camera.fovX / 2 / (sx * Math.SQRT2)) * (0, mathx_1.erf)(h.camera.fovY / 2 / (sy * Math.SQRT2));
    }
    searchSpeed() { const l = this.h.actuator.limits; return 0.9 * Math.min(l.pan_rate_deg_s, l.tilt_rate_deg_s); }
    searchPitch() { return this.h.cgtParams.pitchFovFraction * Math.min(this.h.camera.fovX, this.h.camera.fovY); }
    warmAxes() {
        const p = this.h.cgtParams, half = this.searchPitch() / 2;
        if (p.warmSearch === 'predicted_centre')
            return { a: config_1.SCAN.maxRadius, b: config_1.SCAN.maxRadius };
        const e = this.h.estimator.ellipse(p.warmChi2);
        return { a: Math.max(e.az, half), b: Math.max(e.el, half) };
    }
    coveragePoint(dt) {
        const cov = this.coverage, speed = this.searchSpeed(), pitch = this.searchPitch();
        if (cov.mode === 'WARM') {
            const { a, b } = this.warmAxes();
            return cov.step(dt, speed, pitch, a, b, this.h.estimator.az.angle, this.h.estimator.el.angle);
        }
        // COLD: the project's existing expanding spiral, identical to the baseline arm,
        // so a paired comparison isolates the CGT estimator/supervisor/warm search.
        return this.search.step(dt, config_1.SCAN.omega, config_1.SCAN.growth, config_1.SCAN.maxRadius);
    }
    // ------------------------------------------------------------ telemetry
    searchTelemetry(state) {
        const h = this.h;
        if (state !== 'SCANNING')
            return null;
        let search;
        if (this.planner && !this.localActive) {
            const pl = this.planner, r = pl.g?.region ?? h.screenBox();
            search = { mode: pl.kind, centre_az_deg: (r.az0 + r.az1) / 2, centre_el_deg: (r.el0 + r.el1) / 2, a_deg: (r.az1 - r.az0) / 2, b_deg: (r.el1 - r.el0) / 2,
                progress: pl.exhausted ? NaN : pl.progressAt(h.t), elapsed_s: h.t - pl.startedAt, time_to_cover_s: pl.exhausted ? NaN : pl.timeToCoverS,
                planner: { pattern: pl.pattern, reason: pl.reason, pass: pl.coldPasses, max_passes: pl.maxPasses, region: r, path: pl.path, carrot: pl.carrot, coverage_percent: 100 * (pl.grid?.area ?? 0), expected_first_hit_s: pl.expectedFirstHitS } };
        }
        else if (h.cgtParams && this.coverage.mode === 'WARM') {
            const cov = this.coverage, pitch = this.searchPitch(), speed = this.searchSpeed();
            const { a, b } = this.warmAxes();
            search = { mode: cov.mode, centre_az_deg: cov.centreAz, centre_el_deg: cov.centreEl, a_deg: a, b_deg: b, progress: cov.rho, elapsed_s: h.t - cov.startedAt, time_to_cover_s: controller_1.CoverageSearch.timeToCover(a, b, pitch, speed) };
        }
        else {
            search = { mode: 'COLD', centre_az_deg: this.search.centerAz, centre_el_deg: this.search.centerEl, a_deg: config_1.SCAN.maxRadius, b_deg: config_1.SCAN.maxRadius * 0.62, progress: NaN, elapsed_s: h.t - h.sm.enteredAt, time_to_cover_s: NaN };
            if (this.planner) {
                const pl = this.planner, r = h.screenBox(); // hybrid local phase: the existing spiral
                search.planner = { pattern: 'spiral', reason: 'SEARCH_LOCAL', pass: pl.coldPasses, max_passes: pl.maxPasses, region: r, path: [], carrot: { az: this.search.centerAz, el: this.search.centerEl }, coverage_percent: NaN, expected_first_hit_s: NaN };
            }
        }
        return search;
    }
    plannerMode(state) {
        const h = this.h;
        if (state === 'SCANNING') {
            if (this.planner?.exhausted)
                return 'SEARCH_EXHAUSTED';
            return (this.planner ? this.planner.kind : h.cgtParams ? this.coverage.mode : 'COLD') === 'WARM' ? 'WARM_SEARCH' : 'COLD_SEARCH';
        }
        if (state === 'ACQUIRING')
            return 'REASSESS';
        if (state === 'DEGRADED')
            return 'HOLD';
        if (state === 'TRACKING')
            return h.sm.reason === 'ACQUIRED' ? 'ACQUIRED' : 'REACQUIRED';
        return null;
    }
}
exports.SearchSupervisor = SearchSupervisor;

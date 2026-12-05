"use strict";
/**
 * Constant-velocity Kalman filter over the beacon's ABSOLUTE bearing.
 *
 * Why absolute bearing rather than tracking error: the boresight is being
 * actively slewed by the controller, so the error signal is not a
 * constant-velocity process. The target's own angular motion very nearly is.
 * Because the gimbal encoder angle is known, an absolute measurement is
 * reconstructed from (encoder angle + detected offset), the filter propagates
 * the target, and the error is recovered by differencing against the current
 * boresight. This is also what makes coasting meaningful: during a dropout the
 * filter keeps advancing the *target*, so the controller keeps receiving a
 * sensible error even though the boresight is still moving.
 *
 * Per axis: x = [angle, rate], F = [[1,dt],[0,1]], H = [1,0].
 * Q is the standard continuous white-noise-acceleration discretisation.
 * R is derived from the measured detection SNR, so a faint, noisy blob is
 * trusted less than a bright one.
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.BeaconEstimator = void 0;
const config_1 = require("./config");
const mathx_1 = require("./mathx");
class Axis {
    wrap;
    angle = 0;
    rate = 0;
    p00 = config_1.KALMAN.p0Angle;
    p01 = 0;
    p10 = 0;
    p11 = config_1.KALMAN.p0Rate;
    innovation = 0;
    nis = 0;
    lastRejected = false;
    constructor(wrap) {
        this.wrap = wrap;
    }
    init(angle, rate = 0) {
        this.angle = angle;
        this.rate = rate;
        this.p00 = config_1.KALMAN.p0Angle;
        this.p01 = 0;
        this.p10 = 0;
        this.p11 = config_1.KALMAN.p0Rate;
        this.innovation = 0;
        this.nis = 0;
        this.lastRejected = false;
    }
    predict(dt, q) {
        this.angle += this.rate * dt;
        if (this.wrap)
            this.angle = (0, mathx_1.wrap180)(this.angle);
        const { p00, p01, p10, p11 } = this;
        const dt2 = dt * dt;
        const dt3 = dt2 * dt;
        this.p00 = p00 + dt * (p01 + p10) + dt2 * p11 + (q * dt3) / 3;
        this.p01 = p01 + dt * p11 + (q * dt2) / 2;
        this.p10 = p10 + dt * p11 + (q * dt2) / 2;
        this.p11 = p11 + q * dt;
    }
    /** @returns true if the measurement was accepted. */
    update(z, r) {
        const s = this.p00 + r;
        let innov = z - this.angle;
        if (this.wrap)
            innov = (0, mathx_1.wrap180)(innov);
        this.innovation = innov;
        this.nis = (innov * innov) / s;
        // Innovation gate: an outlier (a distractor briefly winning the scoring)
        // must not be allowed to yank the track.
        if (this.nis > config_1.KALMAN.nisReject) {
            this.lastRejected = true;
            return false;
        }
        this.lastRejected = false;
        this.correct(innov, r);
        return true;
    }
    /** Kalman correction for an already-decided innovation (no gating here). */
    correct(innov, r) {
        const s = this.p00 + r;
        const k0 = this.p00 / s;
        const k1 = this.p10 / s;
        const p00 = this.p00, p01 = this.p01, p10 = this.p10, p11 = this.p11;
        this.angle += k0 * innov;
        if (this.wrap)
            this.angle = (0, mathx_1.wrap180)(this.angle);
        this.rate += k1 * innov;
        this.p00 = (1 - k0) * p00;
        this.p01 = (1 - k0) * p01;
        this.p10 = p10 - k1 * p00;
        this.p11 = p11 - k1 * p01;
    }
    get sigma() {
        return Math.sqrt(Math.max(0, this.p00));
    }
    snapshot() {
        return {
            angle: this.angle,
            rate: this.rate,
            sigma: this.sigma,
            innovation: this.innovation,
            nis: this.nis,
        };
    }
}
/** Fixed-length ring buffer of numbers with a running sum. */
class Window {
    size;
    buf;
    i = 0;
    n = 0;
    sum = 0;
    constructor(size) {
        this.size = size;
        this.buf = new Float64Array(size);
    }
    push(v) {
        if (this.n === this.size)
            this.sum -= this.buf[this.i];
        else
            this.n++;
        this.buf[this.i] = v;
        this.sum += v;
        this.i = (this.i + 1) % this.size;
    }
    get mean() { return this.n ? this.sum / this.n : 0; }
    clear() { this.i = 0; this.n = 0; this.sum = 0; }
}
class BeaconEstimator {
    cgt;
    az = new Axis(true);
    el = new Axis(false);
    initialized = false;
    coasting = false;
    coastFrames = 0;
    coastTime = 0;
    /** Consecutive accepted updates — used by the state machine's dwell logic. */
    hits = 0;
    misses = 0;
    /** Measurement decision of the latest frame (shared reason vocabulary). */
    lastDecision = 'NOT_TRACKING';
    // ---- Consistency-Governed Tracking (policy 'cgt' only) --------------------
    // All own fields stay finite: the cloud tracker serialises estimator state and
    // rejects non-finite numbers. "Not available" lives in booleans / getters.
    /** Joint 2-dof NIS of the latest candidate, computed BEFORE any accept/reject decision. */
    nisJoint = 0;
    /** False until a NIS exists (none on the initialising measurement). */
    nisValid = false;
    /** Adaptive measurement-noise estimates, deg^2 (0 = inactive). */
    rHatAz = 0;
    rHatEl = 0;
    /** Process-noise scale, 1 = nominal; raised on manoeuvres, bounded, decays. */
    qScale = 1;
    /** Physical identity gate used for the latest candidate, deg per axis (0 = not yet evaluated). */
    physGateDeg = 0;
    consistency = 'INSUFFICIENT';
    /** Frames with a full NIS window, and how many of those were inside the band. */
    monitoredFrames = 0;
    consistentFrames = 0;
    nuAz;
    nuEl;
    pAz;
    pEl;
    nisWin;
    // Lag-1 innovation products for the whiteness test.
    prodAz;
    prodEl;
    prevNuAz = 0;
    prevNuEl = 0;
    hasPrevNu = false;
    rho = 0;
    rhoReady = false;
    /** Lag-1 autocorrelation of the windowed innovations, max over axes (NaN until available). */
    get whiteness() { return this.rhoReady ? this.rho : NaN; }
    /** @param cgt null = baseline policy (bit-identical to the pre-Dark-Horse filter). */
    constructor(cgt = null) {
        this.cgt = cgt;
        const n = cgt?.params.window ?? 1;
        this.nuAz = new Window(n);
        this.nuEl = new Window(n);
        this.pAz = new Window(n);
        this.pEl = new Window(n);
        this.nisWin = new Window(n);
        this.prodAz = new Window(n);
        this.prodEl = new Window(n);
    }
    get nisWindowMean() { return this.nisWin.n ? this.nisWin.mean : NaN; }
    get consistentPercent() { return this.monitoredFrames ? 100 * this.consistentFrames / this.monitoredFrames : NaN; }
    /** Semi-axes (deg) of the confidence ellipse for chi-square value c (axes are independent). */
    ellipse(c) { return { az: Math.sqrt(c * Math.max(0, this.az.p00)), el: Math.sqrt(c * Math.max(0, this.el.p00)) }; }
    /** Innovation standard deviation actually used for decisions, deg (max over axes). */
    innovationSigma(rSnr = config_1.KALMAN.rBase) {
        const r = (h) => Math.max(rSnr, h);
        return Math.sqrt(Math.max(this.az.p00 + r(this.rHatAz), this.el.p00 + r(this.rHatEl)));
    }
    reset() {
        this.initialized = false;
        this.coasting = false;
        this.coastFrames = 0;
        this.coastTime = 0;
        this.hits = 0;
        this.misses = 0;
        this.lastDecision = 'NOT_TRACKING';
        this.nisJoint = 0;
        this.nisValid = false;
        this.rHatAz = 0;
        this.rHatEl = 0;
        this.qScale = 1;
        this.physGateDeg = 0;
        this.consistency = 'INSUFFICIENT';
        for (const w of [this.nuAz, this.nuEl, this.pAz, this.pEl, this.nisWin, this.prodAz, this.prodEl])
            w.clear();
        this.prevNuAz = 0;
        this.prevNuEl = 0;
        this.hasPrevNu = false;
        this.rho = 0;
        this.rhoReady = false;
    }
    init(az, el, azRate = 0, elRate = 0) {
        this.az.init(az, azRate);
        this.el.init(el, elRate);
        this.initialized = true;
        this.coasting = false;
        this.coastFrames = 0;
        this.coastTime = 0;
        this.hits = 1;
        this.misses = 0;
        this.lastDecision = 'ACCEPT_STATISTICAL';
        this.nisValid = false;
    }
    predict(dt) {
        if (!this.initialized)
            return;
        // qScale is exactly 1 under the baseline policy, so q is unchanged.
        this.az.predict(dt, config_1.KALMAN.q * this.qScale);
        this.el.predict(dt, config_1.KALMAN.q * this.qScale);
    }
    /** Measurement noise variance from detection SNR (deg^2). */
    static rFromSnr(snrDb) {
        const scale = Math.pow(10, (config_1.KALMAN.rSnrRef - snrDb) / 10);
        return Math.min(config_1.KALMAN.rBase * 1000, Math.max(config_1.KALMAN.rBase, config_1.KALMAN.rBase * scale));
    }
    update(zAz, zEl, snrDb, dt) {
        if (!this.initialized) {
            this.init(zAz, zEl);
            return true;
        }
        if (this.cgt)
            return this.updateCgt(zAz, zEl, snrDb, dt);
        const r = BeaconEstimator.rFromSnr(snrDb);
        const okA = this.az.update(zAz, r);
        const okE = this.el.update(zEl, r);
        const ok = okA && okE;
        if (ok) {
            this.hits++;
            this.misses = 0;
            this.coasting = false;
            this.coastFrames = 0;
            this.coastTime = 0;
            this.lastDecision = 'ACCEPT_STATISTICAL';
        }
        else {
            this.noUpdate(dt);
            this.lastDecision = 'REJECT_STATISTICAL';
        }
        return ok;
    }
    /**
     * T1-A. Two questions, answered separately:
     *  1. identity: can this candidate physically be the beacon? (motion + jitter bound)
     *  2. adequacy: is the model still right? (joint NIS vs chi-square, logged pre-decision)
     * A plausible but surprising measurement adapts R (noise) or Q/P (manoeuvre),
     * both bounded, instead of being discarded.
     */
    updateCgt(zAz, zEl, snrDb, dt) {
        const { params: p, ifovDeg } = this.cgt;
        const rSnr = BeaconEstimator.rFromSnr(snrDb);
        const nuA = (0, mathx_1.wrap180)(zAz - this.az.angle), nuE = zEl - this.el.angle;
        const rA = Math.max(rSnr, this.rHatAz), rE = Math.max(rSnr, this.rHatEl);
        const d2 = nuA * nuA / (this.az.p00 + rA) + nuE * nuE / (this.el.p00 + rE);
        this.nisJoint = d2;
        this.nisValid = true;
        this.az.innovation = nuA;
        this.el.innovation = nuE;
        this.az.nis = nuA * nuA / (this.az.p00 + rA);
        this.el.nis = nuE * nuE / (this.el.p00 + rE);
        // Gate 1 — physical identity.
        const elapsed = this.coastTime + dt;
        const phys = p.maxTargetRateDegS * elapsed + (p.jitterBoundPx + p.gateMarginPx) * ifovDeg;
        this.physGateDeg = phys;
        if (Math.abs(nuA) > phys || Math.abs(nuE) > phys) {
            this.noUpdate(dt);
            this.lastDecision = 'REJECT_IMPLAUSIBLE';
            return false;
        }
        // Consistency monitor and R-hat use every physically plausible innovation,
        // accepted or not — a post-gate-only sample would hide overconfidence.
        this.nisWin.push(d2);
        if (this.nisWin.n === p.window) {
            const m = this.nisWin.mean;
            this.consistency = m > p.nisBandHigh ? 'OVERCONFIDENT' : m < p.nisBandLow ? 'UNDERCONFIDENT' : 'CONSISTENT';
            this.monitoredFrames++;
            if (this.consistency === 'CONSISTENT')
                this.consistentFrames++;
        }
        this.nuAz.push(nuA * nuA);
        this.nuEl.push(nuE * nuE);
        this.pAz.push(this.az.p00);
        this.pEl.push(this.el.p00);
        if (this.hasPrevNu) {
            this.prodAz.push(nuA * this.prevNuAz);
            this.prodEl.push(nuE * this.prevNuEl);
        }
        this.prevNuAz = nuA;
        this.prevNuEl = nuE;
        this.hasPrevNu = true;
        // Whiteness: lag-1 autocorrelation of the windowed innovations (per axis, max).
        this.rhoReady = this.prodAz.n >= 10;
        this.rho = this.rhoReady ? Math.max(this.prodAz.mean / Math.max(1e-18, this.nuAz.mean), this.prodEl.mean / Math.max(1e-18, this.nuEl.mean)) : 0;
        const white = !(this.rhoReady && this.rho > p.whitenessMax);
        // Covariance matching: E[nu^2] = P- + R  =>  R-hat = mean(nu^2) - mean(P-), bounded.
        // Only white innovations may raise it; correlated ones are lag, answered with Q.
        const rMax = (p.rMaxSigmaPx * ifovDeg) ** 2;
        if (this.nuAz.n >= 5) {
            const ra = Math.min(rMax, Math.max(0, this.nuAz.mean - this.pAz.mean));
            const re = Math.min(rMax, Math.max(0, this.nuEl.mean - this.pEl.mean));
            this.rHatAz = white ? ra : Math.min(this.rHatAz, ra);
            this.rHatEl = white ? re : Math.min(this.rHatEl, re);
        }
        if (!white)
            this.qScale = Math.min(p.qScaleMax, Math.max(1, this.qScale) / p.qScaleDecay);
        // Gate 2 — statistical adequacy, decided with the noise in force for this frame.
        if (d2 <= p.nisAccept) {
            const d2snr = nuA * nuA / (this.az.p00 + rSnr) + nuE * nuE / (this.el.p00 + rSnr);
            this.lastDecision = d2snr > p.nisAccept ? 'ACCEPT_NOISE_ADAPT' : 'ACCEPT_STATISTICAL';
            // Q changes only on a detected manoeuvre (below) and then decays back to nominal.
            // Over-confidence is NOT answered with Q: that is R-hat's job, and raising Q for
            // it inflates P-, biases R-hat low and pins Q at its cap (MEASURED in the
            // consistency unit test). Optional shrink while UNDERCONFIDENT only if
            // qScaleMin < 1 (default 1: rejected on the dev sweep).
            const noiseInflated = Math.max(this.rHatAz, this.rHatEl) > rSnr;
            if (white && this.qScale > 1)
                this.qScale = Math.max(1, this.qScale * p.qScaleDecay);
            else if (white && this.consistency === 'UNDERCONFIDENT' && !noiseInflated)
                this.qScale = Math.max(p.qScaleMin, this.qScale * p.qScaleDecay);
        }
        else {
            // Plausible but surprising: fading-memory covariance scaling — P- <- lambda*P-
            // with lambda = d2 / nisAccept (bounded by qScaleMax), which makes the measurement
            // statistically acceptable while keeping the position/rate correlation — and
            // raise Q within its bound for the following predictions. (The hardware tracker's
            // additive P += diag(nu^2, (nu/T)^2) was measured too violent here: it flagged
            // ~5 % of frames as manoeuvres at 3 px noise, versus ~0.1 % expected.)
            this.lastDecision = 'ACCEPT_MANEUVER';
            this.qScale = Math.min(p.qScaleMax, Math.max(1, this.qScale) * p.qScaleStep);
            const lambda = Math.min(p.qScaleMax, d2 / p.nisAccept);
            for (const a of [this.az, this.el]) {
                a.p00 *= lambda;
                a.p01 *= lambda;
                a.p10 *= lambda;
                a.p11 *= lambda;
            }
        }
        this.az.correct(nuA, rA);
        this.el.correct(nuE, rE);
        this.hits++;
        this.misses = 0;
        this.coasting = false;
        this.coastFrames = 0;
        this.coastTime = 0;
        return true;
    }
    /** Called when there is no usable measurement this frame. */
    noUpdate(dt) {
        if (!this.initialized)
            return;
        this.coasting = true;
        this.coastFrames++;
        this.coastTime += dt;
        this.misses++;
        this.hits = 0;
    }
}
exports.BeaconEstimator = BeaconEstimator;

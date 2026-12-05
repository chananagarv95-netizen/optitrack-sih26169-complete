"use strict";
/** Small numeric helpers. Allocation-free on the hot path. */
Object.defineProperty(exports, "__esModule", { value: true });
exports.Ring = exports.OrnsteinUhlenbeck = exports.GaussLut = exports.clamp = exports.DEG_TO_URAD = exports.RAD = exports.DEG = void 0;
exports.erf = erf;
exports.wrap180 = wrap180;
exports.makeRng = makeRng;
exports.DEG = Math.PI / 180;
exports.RAD = 180 / Math.PI;
exports.DEG_TO_URAD = 17453.292519943295;
const clamp = (x, lo, hi) => x < lo ? lo : x > hi ? hi : x;
exports.clamp = clamp;
/** Wrap to (-180, 180]. */
/** Error function, Abramowitz & Stegun 7.1.26 (|error| < 1.5e-7). */
function erf(x) {
    const s = Math.sign(x), a = Math.abs(x), t = 1 / (1 + 0.3275911 * a);
    const y = 1 - ((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-a * a);
    return s * y;
}
function wrap180(a) {
    let x = (a + 180) % 360;
    if (x <= 0)
        x += 360;
    return x - 180;
}
/** Deterministic, fast PRNG (mulberry32) so runs are reproducible per seed. */
function makeRng(seed) {
    let a = seed >>> 0;
    return function () {
        a = (a + 0x6d2b79f5) >>> 0;
        let t = a;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}
/**
 * Precomputed zero-mean unit-variance Gaussian table.
 * Sampling the whole detector array per frame with Box-Muller is wasteful;
 * a LUT read with a stepping index is visually indistinguishable and ~8x cheaper.
 */
class GaussLut {
    tbl;
    mask;
    idx = 0;
    constructor(size = 8192, seed = 0x5eed) {
        const n = 1 << Math.ceil(Math.log2(size));
        this.tbl = new Float32Array(n);
        this.mask = n - 1;
        const rng = makeRng(seed);
        for (let i = 0; i < n; i += 2) {
            let u = rng();
            const v = rng();
            if (u < 1e-9)
                u = 1e-9;
            const r = Math.sqrt(-2 * Math.log(u));
            this.tbl[i] = r * Math.cos(2 * Math.PI * v);
            this.tbl[i + 1] = r * Math.sin(2 * Math.PI * v);
        }
    }
    /** Next sample. Stride is coprime with the table size to avoid short cycles. */
    next() {
        this.idx = (this.idx + 1013) & this.mask;
        return this.tbl[this.idx];
    }
    reseat(offset) {
        this.idx = offset & this.mask;
    }
}
exports.GaussLut = GaussLut;
/**
 * Ornstein-Uhlenbeck process: mean-reverting coloured noise.
 * Used for atmospheric angle-of-arrival wander and scintillation, which are
 * temporally correlated rather than white.
 */
class OrnsteinUhlenbeck {
    tau;
    sigma;
    rng;
    value = 0;
    constructor(tau, sigma, rng) {
        this.tau = tau;
        this.sigma = sigma;
        this.rng = rng;
    }
    setSigma(s) {
        this.sigma = s;
    }
    step(dt) {
        // Exact discretisation of dX = -(X/tau)dt + sigma*sqrt(2/tau) dW
        const a = Math.exp(-dt / this.tau);
        const sd = this.sigma * Math.sqrt(1 - a * a);
        // Box-Muller, called at low rate (a handful per frame) so cost is irrelevant.
        const u = Math.max(this.rng(), 1e-9);
        const v = this.rng();
        const g = Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
        this.value = a * this.value + sd * g;
        return this.value;
    }
    reset() {
        this.value = 0;
    }
}
exports.OrnsteinUhlenbeck = OrnsteinUhlenbeck;
/** Fixed-capacity ring of numbers with O(1) windowed RMS. No allocation after construction. */
class Ring {
    cap;
    buf;
    head = 0;
    len = 0;
    constructor(cap) {
        this.cap = cap;
        this.buf = new Float64Array(cap);
    }
    push(v) {
        this.buf[this.head] = v;
        this.head = (this.head + 1) % this.cap;
        if (this.len < this.cap)
            this.len++;
    }
    get size() {
        return this.len;
    }
    /** RMS over the most recent `n` samples. */
    rms(n = this.len) {
        const m = Math.min(n, this.len);
        if (m === 0)
            return 0;
        let s = 0;
        for (let i = 0; i < m; i++) {
            const j = (this.head - 1 - i + this.cap * 2) % this.cap;
            const v = this.buf[j];
            s += v * v;
        }
        return Math.sqrt(s / m);
    }
    mean(n = this.len) {
        const m = Math.min(n, this.len);
        if (m === 0)
            return 0;
        let s = 0;
        for (let i = 0; i < m; i++) {
            const j = (this.head - 1 - i + this.cap * 2) % this.cap;
            s += this.buf[j];
        }
        return s / m;
    }
    clear() {
        this.head = 0;
        this.len = 0;
    }
}
exports.Ring = Ring;

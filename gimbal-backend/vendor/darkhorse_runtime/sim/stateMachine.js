"use strict";
/**
 * Tracking state machine.
 *
 *   IDLE ──run──▶ SCANNING ──N good detections──▶ ACQUIRING
 *                    ▲                                │ error < lockEnter for lockDwell
 *                    │                                ▼
 *                    │                            TRACKING
 *                    │                             │    ▲
 *                    │            detection lost   │    │ detection back
 *                    │                             ▼    │
 *                    └──── coast > maxCoast ──── DEGRADED
 *
 * Every transition is gated by a dwell counter, and the lock thresholds have
 * hysteresis (lockEnter < lockExit), so the badge does not chatter when the
 * error sits near a boundary. Transitions are timestamped so the metrics
 * module can measure time-to-first-lock and reacquisition time.
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.STATE_META = exports.TrackStateMachine = void 0;
const config_1 = require("./config");
class TrackStateMachine {
    cgt;
    state = 'IDLE';
    dwell = 0;
    lastTransition = null;
    history = [];
    /** Wall-clock sim time at which the current state was entered. */
    enteredAt = 0;
    /** Reason for the latest transition (shared vocabulary). */
    reason = 'STOPPED';
    /** Set by the engine when a search starts: decides REACQUIRED_WARM vs _COLD. */
    searchMode = null;
    /** True once any lock has been achieved in this run. */
    hadLock = false;
    // CGT (T1-B): dwell measured in seconds from timestamps, not frame counts.
    timer = 0;
    missTimer = 0;
    lastT = NaN;
    /** @param cgt null = baseline frame-count policy, unchanged. */
    constructor(cgt = null) {
        this.cgt = cgt;
    }
    reset() {
        this.state = 'IDLE';
        this.dwell = 0;
        this.enteredAt = 0;
        this.lastTransition = null;
        this.history.length = 0;
        this.reason = 'STOPPED';
        this.searchMode = null;
        this.hadLock = false;
        this.timer = 0;
        this.missTimer = 0;
        this.lastT = NaN;
    }
    /** Engine-initiated search (warm search on uncertainty overflow, or cold fallback). */
    enterSearch(t, reason) {
        this.searchMode = reason === 'SEARCH_WARM' ? 'WARM' : 'COLD';
        if (this.state === 'SCANNING') {
            this.reason = reason;
            if (this.lastTransition)
                this.lastTransition.reason = reason;
            return;
        }
        this.go('SCANNING', t, reason);
    }
    lockReason() {
        if (!this.hadLock)
            return 'ACQUIRED';
        return this.searchMode === 'WARM' ? 'REACQUIRED_WARM' : this.searchMode === 'COLD' ? 'REACQUIRED_COLD' : 'RELOCKED';
    }
    go(to, t, reason = 'STARTED') {
        if (to === this.state)
            return;
        if (to === 'TRACKING') {
            reason = this.lockReason();
            this.hadLock = true;
            this.searchMode = null;
        }
        this.reason = reason;
        const tr = { from: this.state, to, t, reason };
        this.lastTransition = tr;
        this.history.push(tr);
        if (this.history.length > 64)
            this.history.shift();
        this.state = to;
        this.dwell = 0;
        this.timer = 0;
        this.missTimer = 0;
        this.enteredAt = t;
    }
    /**
     * @param t             sim time, s
     * @param running       engine is running
     * @param detected      a candidate passed the detector this frame
     * @param snrDb         its SNR (only meaningful when detected)
     * @param accepted      the estimator accepted the measurement (passed the NIS gate)
     * @param totalErr      current cross-boresight error magnitude, deg
     * @param coastTime     seconds since the last accepted measurement
     * @param estimatorReady the filter has been initialised
     */
    update(t, running, detected, snrDb, accepted, totalErr, coastTime, estimatorReady, 
    /** CGT only: posterior pointing sigma, deg (lock test |e| + k*sigma). */
    sigmaDeg = 0) {
        if (!running) {
            this.go('IDLE', t, 'STOPPED');
            return this.state;
        }
        if (this.state === 'IDLE') {
            this.go('SCANNING', t, 'STARTED');
            this.searchMode = 'COLD';
            this.lastT = t;
            return this.state;
        }
        if (this.cgt)
            return this.updateCgt(t, detected, snrDb, accepted, totalErr, coastTime, estimatorReady, sigmaDeg);
        // Acquisition demands a strong, unambiguous detection because no gate is
        // available while scanning. Once a track exists, the gate and the
        // innovation test do the discriminating, so a much weaker detection is
        // acceptable — this is what lets the loop ride out turbulence fades.
        const needSnr = this.state === 'SCANNING' ? config_1.TRACK.minAcquireSnrDb : config_1.TRACK.minTrackSnrDb;
        const good = detected && accepted && snrDb >= needSnr;
        switch (this.state) {
            case 'SCANNING': {
                this.dwell = good ? this.dwell + 1 : 0;
                if (this.dwell >= config_1.TRACK.acquireDwell && estimatorReady) {
                    this.go('ACQUIRING', t, 'CANDIDATE');
                }
                break;
            }
            case 'ACQUIRING': {
                if (!good) {
                    this.dwell = 0;
                    if (coastTime > config_1.TRACK.maxCoast) {
                        this.searchMode = 'COLD';
                        this.go('SCANNING', t, 'CANDIDATE_LOST');
                    }
                    else if (detected === false && estimatorReady && coastTime > 0.12)
                        this.go('DEGRADED', t, 'DROPOUT');
                    break;
                }
                this.dwell = totalErr < config_1.TRACK.lockEnter ? this.dwell + 1 : 0;
                if (this.dwell >= config_1.TRACK.lockDwell)
                    this.go('TRACKING', t, 'ACQUIRED');
                break;
            }
            case 'TRACKING': {
                if (!good) {
                    this.go('DEGRADED', t, 'DROPOUT');
                    break;
                }
                // Hysteresis: leaving lock requires exceeding the larger threshold and
                // staying there.
                this.dwell = totalErr > config_1.TRACK.lockExit ? this.dwell + 1 : 0;
                if (this.dwell >= config_1.TRACK.unlockDwell)
                    this.go('ACQUIRING', t, 'POINTING_EXCEEDED');
                break;
            }
            case 'DEGRADED': {
                if (good) {
                    this.dwell++;
                    if (this.dwell >= config_1.TRACK.reacquireDwell) {
                        this.go(totalErr < config_1.TRACK.lockExit ? 'TRACKING' : 'ACQUIRING', t, 'CANDIDATE');
                    }
                }
                else {
                    this.dwell = 0;
                    if (coastTime > config_1.TRACK.maxCoast) {
                        this.searchMode = 'COLD';
                        this.go('SCANNING', t, 'SEARCH_COLD');
                    }
                }
                break;
            }
        }
        return this.state;
    }
    /** T1-B: same states and thresholds as the baseline; dwell in seconds, lock on the estimate. */
    updateCgt(t, detected, snrDb, accepted, totalErr, coastTime, estimatorReady, sigmaDeg) {
        const p = this.cgt, eps = 1e-9;
        const dt = Number.isFinite(this.lastT) ? Math.max(0, t - this.lastT) : 0;
        this.lastT = t;
        const needSnr = this.state === 'SCANNING' ? config_1.TRACK.minAcquireSnrDb : config_1.TRACK.minTrackSnrDb;
        const good = detected && accepted && snrDb >= needSnr;
        switch (this.state) {
            case 'SCANNING':
                this.timer = good ? this.timer + dt : 0;
                if (this.timer >= p.acquireDwellS - eps && estimatorReady)
                    this.go('ACQUIRING', t, 'CANDIDATE');
                break;
            case 'ACQUIRING':
                if (!good) {
                    this.timer = 0;
                    if (coastTime > config_1.TRACK.maxCoast)
                        this.go('SCANNING', t, 'CANDIDATE_LOST');
                    else if (!detected && estimatorReady && coastTime > p.missToleranceS)
                        this.go('DEGRADED', t, 'DROPOUT');
                    break;
                }
                this.timer = totalErr + p.lockSigmaK * sigmaDeg < config_1.TRACK.lockEnter ? this.timer + dt : 0;
                if (this.timer >= p.lockDwellS - eps)
                    this.go('TRACKING', t, 'ACQUIRED');
                break;
            case 'TRACKING':
                if (!good) {
                    this.missTimer += dt;
                    if (this.missTimer > p.missToleranceS + eps)
                        this.go('DEGRADED', t, 'DROPOUT');
                    break;
                }
                this.missTimer = 0;
                this.timer = totalErr > config_1.TRACK.lockExit ? this.timer + dt : 0;
                if (this.timer >= p.unlockDwellS - eps)
                    this.go('ACQUIRING', t, 'POINTING_EXCEEDED');
                break;
            case 'DEGRADED':
                if (good) {
                    this.timer += dt;
                    if (this.timer >= p.reacquireDwellS - eps)
                        this.go(totalErr < config_1.TRACK.lockExit ? 'TRACKING' : 'ACQUIRING', t, 'CANDIDATE');
                }
                else {
                    this.timer = 0;
                    if (coastTime > config_1.TRACK.maxCoast)
                        this.go('SCANNING', t, 'SEARCH_WARM');
                }
                break;
        }
        return this.state;
    }
    /** True when the controller should be driven from the estimate. */
    get closedLoop() {
        return (this.state === 'ACQUIRING' ||
            this.state === 'TRACKING' ||
            this.state === 'DEGRADED');
    }
    get locked() {
        return this.state === 'TRACKING';
    }
}
exports.TrackStateMachine = TrackStateMachine;
exports.STATE_META = {
    IDLE: {
        color: '#8b93a7',
        label: 'IDLE',
        blurb: 'Loop stopped. Gimbal holding.',
    },
    SCANNING: {
        color: '#00d4ff',
        label: 'SCANNING',
        blurb: 'Open-loop spiral search. No gate applied to the detector.',
    },
    ACQUIRING: {
        color: '#ffd700',
        label: 'ACQUIRING',
        blurb: 'Track initialised. Closing on the beacon; not yet within lock threshold.',
    },
    TRACKING: {
        color: '#00ff88',
        label: 'TRACKING',
        blurb: 'Closed-loop lock. Error inside the lock threshold.',
    },
    DEGRADED: {
        color: '#ff6b35',
        label: 'DEGRADED',
        blurb: 'No valid detection. Coasting on the Kalman prediction.',
    },
};

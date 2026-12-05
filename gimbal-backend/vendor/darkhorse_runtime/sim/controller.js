"use strict";
/**
 * Gimbal rate controller: PID on the axis pointing error, with velocity
 * feed-forward from the Kalman rate estimate.
 *
 *   cmd = kp*e + ki*∫e + kd*ė + kff*targetRate
 *
 *  - ė is taken as (estimated target rate - current gimbal rate) rather than a
 *    numerical derivative of e, which would amplify centroid noise.
 *  - Anti-windup is conditional integration: the integrator is frozen whenever
 *    the command is saturated and the error would push it further into
 *    saturation, and it is bled off while coasting.
 *  - Feed-forward is what keeps steady-state lag small on a constant-rate
 *    target; without it the PID must build an integral term to track a ramp,
 *    which is slower and looks worse.
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.CoverageSearch = exports.SpiralSearch = exports.GimbalController = void 0;
const config_1 = require("./config");
const mathx_1 = require("./mathx");
class GimbalController {
    maxRate;
    maxAzRate;
    maxElRate;
    constructor(maxRate = config_1.GIMBAL.maxRate, maxAzRate = maxRate, maxElRate = maxRate) {
        this.maxRate = maxRate;
        this.maxAzRate = maxAzRate;
        this.maxElRate = maxElRate;
    }
    iAz = 0;
    iEl = 0;
    feedForward = true;
    out = {
        requestedAz: 0, requestedEl: 0,
        azCmd: 0,
        elCmd: 0,
        azSat: false,
        elSat: false,
        iAz: 0,
        iEl: 0,
    };
    reset() {
        this.iAz = 0;
        this.iEl = 0;
        this.out.requestedAz = 0;
        this.out.requestedEl = 0;
        this.out.azCmd = 0;
        this.out.elCmd = 0;
        this.out.azSat = false;
        this.out.elSat = false;
        this.out.iAz = 0;
        this.out.iEl = 0;
    }
    /** Decay the integrator when the loop is open (no track). */
    relax(dt) {
        const k = Math.exp(-dt / 0.35);
        this.iAz *= k;
        this.iEl *= k;
    }
    /**
     * @param eAz,eEl        axis pointing error (target - boresight), deg
     * @param tRateAz,tRateEl estimated target angular rate, deg/s
     * @param gRateAz,gRateEl current gimbal rate, deg/s
     * @param integrate      false while coasting/acquiring, to avoid winding up
     *                       on an estimate that has no fresh measurement
     */
    compute(dt, eAz, eEl, tRateAz, tRateEl, gRateAz, gRateEl, integrate) {
        const ff = this.feedForward ? config_1.CONTROL.kff : 0;
        const dAz = tRateAz - gRateAz;
        const dEl = tRateEl - gRateEl;
        const rawAz = config_1.CONTROL.kp * eAz + config_1.CONTROL.ki * this.iAz + config_1.CONTROL.kd * dAz + ff * tRateAz;
        const rawEl = config_1.CONTROL.kp * eEl + config_1.CONTROL.ki * this.iEl + config_1.CONTROL.kd * dEl + ff * tRateEl;
        const azSat = Math.abs(rawAz) > this.maxAzRate;
        const elSat = Math.abs(rawEl) > this.maxElRate;
        // Conditional integration: only accumulate when it will not deepen an
        // existing saturation.
        if (integrate) {
            if (!azSat || Math.sign(eAz) !== Math.sign(rawAz)) {
                this.iAz = (0, mathx_1.clamp)(this.iAz + eAz * dt, -config_1.CONTROL.integratorClamp, config_1.CONTROL.integratorClamp);
            }
            if (!elSat || Math.sign(eEl) !== Math.sign(rawEl)) {
                this.iEl = (0, mathx_1.clamp)(this.iEl + eEl * dt, -config_1.CONTROL.integratorClamp, config_1.CONTROL.integratorClamp);
            }
        }
        else {
            this.relax(dt);
        }
        this.out.requestedAz = rawAz;
        this.out.requestedEl = rawEl;
        this.out.azCmd = (0, mathx_1.clamp)(rawAz, -this.maxAzRate, this.maxAzRate);
        this.out.elCmd = (0, mathx_1.clamp)(rawEl, -this.maxElRate, this.maxElRate);
        this.out.azSat = azSat;
        this.out.elSat = elSat;
        this.out.iAz = this.iAz;
        this.out.iEl = this.iEl;
        return this.out;
    }
}
exports.GimbalController = GimbalController;
/**
 * Open-loop search pattern used while SCANNING: an expanding spiral about the
 * last known bearing. The radius grows with revolution count until it exceeds
 * the configured maximum, then restarts — so the search sweeps the uncertainty
 * region indefinitely rather than giving up.
 */
class SpiralSearch {
    theta = 0;
    radius = 0;
    centerAz = 0;
    centerEl = 0;
    reset(centerAz, centerEl) {
        this.theta = 0;
        this.radius = 0.6;
        this.centerAz = centerAz;
        this.centerEl = centerEl;
    }
    /** @returns desired boresight offset from the search centre, deg. */
    step(dt, omega, growth, maxRadius) {
        this.theta += omega * dt;
        this.radius += (growth * omega * dt) / (2 * Math.PI);
        if (this.radius > maxRadius)
            this.radius = 0.6;
        return {
            az: this.centerAz + this.radius * Math.cos(this.theta),
            el: this.centerEl + this.radius * Math.sin(this.theta) * 0.62,
        };
    }
}
exports.SpiralSearch = SpiralSearch;
/**
 * T1-C coverage search (policy 'cgt'). An elliptical Archimedean spiral in
 * normalised radius rho in [0,1] around a centre that may move (the propagated
 * prediction during a warm search). Pitch and speed are set from the camera,
 * not a beam footprint: pitch = fraction of the smaller FOV extent, speed just
 * below the slew limit so the gimbal can follow the pattern point.
 *   point = centre + (rho*a*cos(theta), rho*b*sin(theta))
 *   dtheta = speed*dt / max(rho*max(a,b), pitch/2)      (constant linear speed)
 *   drho   = (pitch/max(a,b)) * dtheta / (2*pi)         (one pitch per turn)
 * Coverage is complete when rho reaches 1. Time to cover ~ pi*a*b/(pitch*speed)
 * (area / swept-swath rate; optimistic: ignores turn-around and settle).
 */
class CoverageSearch {
    mode = 'COLD';
    rho = 0;
    theta = 0;
    startedAt = 0;
    centreAz = 0;
    centreEl = 0;
    a = 0;
    b = 0;
    covered = false;
    start(mode, centreAz, centreEl, t) {
        this.mode = mode;
        this.rho = 0;
        this.theta = 0;
        this.startedAt = t;
        this.centreAz = centreAz;
        this.centreEl = centreEl;
        this.covered = false;
    }
    static timeToCover(a, b, pitch, speed) {
        return (Math.PI * a * b) / (pitch * speed);
    }
    /** @returns desired boresight, deg. a/b: current semi-axes (deg). */
    step(dt, speed, pitch, a, b, centreAz = this.centreAz, centreEl = this.centreEl) {
        this.a = a;
        this.b = b;
        this.centreAz = centreAz;
        this.centreEl = centreEl;
        const major = Math.max(a, b, 1e-6);
        const dTheta = (speed * dt) / Math.max(this.rho * major, pitch / 2);
        this.theta += dTheta;
        this.rho += ((pitch / major) * dTheta) / (2 * Math.PI);
        if (this.rho >= 1) {
            this.rho = 1;
            this.covered = true;
        }
        return {
            az: centreAz + this.rho * a * Math.cos(this.theta),
            el: centreEl + this.rho * b * Math.sin(this.theta),
        };
    }
}
exports.CoverageSearch = CoverageSearch;

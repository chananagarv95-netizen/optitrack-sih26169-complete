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

import { CONTROL, GIMBAL } from './config';
import { clamp } from './mathx';

export interface ControlOutput {
  requestedAz: number; requestedEl: number;
  azCmd: number;
  elCmd: number;
  azSat: boolean;
  elSat: boolean;
  iAz: number;
  iEl: number;
}

export class GimbalController {
  constructor(readonly maxRate: number = GIMBAL.maxRate, readonly maxAzRate = maxRate, readonly maxElRate = maxRate) {}
  private iAz = 0;
  private iEl = 0;
  feedForward = true;

  readonly out: ControlOutput = {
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
    this.out.requestedAz = 0; this.out.requestedEl = 0;
    this.out.azCmd = 0;
    this.out.elCmd = 0;
    this.out.azSat = false;
    this.out.elSat = false;
    this.out.iAz = 0;
    this.out.iEl = 0;
  }

  /** Decay the integrator when the loop is open (no track). */
  relax(dt: number) {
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
  compute(
    dt: number,
    eAz: number,
    eEl: number,
    tRateAz: number,
    tRateEl: number,
    gRateAz: number,
    gRateEl: number,
    integrate: boolean,
  ): ControlOutput {
    const ff = this.feedForward ? CONTROL.kff : 0;

    const dAz = tRateAz - gRateAz;
    const dEl = tRateEl - gRateEl;

    const rawAz =
      CONTROL.kp * eAz + CONTROL.ki * this.iAz + CONTROL.kd * dAz + ff * tRateAz;
    const rawEl =
      CONTROL.kp * eEl + CONTROL.ki * this.iEl + CONTROL.kd * dEl + ff * tRateEl;

    const azSat = Math.abs(rawAz) > this.maxAzRate;
    const elSat = Math.abs(rawEl) > this.maxElRate;

    // Conditional integration: only accumulate when it will not deepen an
    // existing saturation.
    if (integrate) {
      if (!azSat || Math.sign(eAz) !== Math.sign(rawAz)) {
        this.iAz = clamp(
          this.iAz + eAz * dt,
          -CONTROL.integratorClamp,
          CONTROL.integratorClamp,
        );
      }
      if (!elSat || Math.sign(eEl) !== Math.sign(rawEl)) {
        this.iEl = clamp(
          this.iEl + eEl * dt,
          -CONTROL.integratorClamp,
          CONTROL.integratorClamp,
        );
      }
    } else {
      this.relax(dt);
    }

    this.out.requestedAz = rawAz; this.out.requestedEl = rawEl;
    this.out.azCmd = clamp(rawAz, -this.maxAzRate, this.maxAzRate);
    this.out.elCmd = clamp(rawEl, -this.maxElRate, this.maxElRate);
    this.out.azSat = azSat;
    this.out.elSat = elSat;
    this.out.iAz = this.iAz;
    this.out.iEl = this.iEl;
    return this.out;
  }
}

/**
 * Open-loop search pattern used while SCANNING: an expanding spiral about the
 * last known bearing. The radius grows with revolution count until it exceeds
 * the configured maximum, then restarts — so the search sweeps the uncertainty
 * region indefinitely rather than giving up.
 */
export class SpiralSearch {
  private theta = 0;
  private radius = 0;
  centerAz = 0;
  centerEl = 0;

  reset(centerAz: number, centerEl: number) {
    this.theta = 0;
    this.radius = 0.6;
    this.centerAz = centerAz;
    this.centerEl = centerEl;
  }

  /** @returns desired boresight offset from the search centre, deg. */
  step(dt: number, omega: number, growth: number, maxRadius: number) {
    this.theta += omega * dt;
    this.radius += (growth * omega * dt) / (2 * Math.PI);
    if (this.radius > maxRadius) this.radius = 0.6;
    return {
      az: this.centerAz + this.radius * Math.cos(this.theta),
      el: this.centerEl + this.radius * Math.sin(this.theta) * 0.62,
    };
  }
}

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
export class CoverageSearch {
  mode: 'WARM' | 'COLD' = 'COLD';
  rho = 0;
  theta = 0;
  startedAt = 0;
  centreAz = 0;
  centreEl = 0;
  a = 0;
  b = 0;
  covered = false;

  start(mode: 'WARM' | 'COLD', centreAz: number, centreEl: number, t: number) {
    this.mode = mode; this.rho = 0; this.theta = 0; this.startedAt = t;
    this.centreAz = centreAz; this.centreEl = centreEl; this.covered = false;
  }

  static timeToCover(a: number, b: number, pitch: number, speed: number) {
    return (Math.PI * a * b) / (pitch * speed);
  }

  /** @returns desired boresight, deg. a/b: current semi-axes (deg). */
  step(dt: number, speed: number, pitch: number, a: number, b: number, centreAz = this.centreAz, centreEl = this.centreEl) {
    this.a = a; this.b = b; this.centreAz = centreAz; this.centreEl = centreEl;
    const major = Math.max(a, b, 1e-6);
    const dTheta = (speed * dt) / Math.max(this.rho * major, pitch / 2);
    this.theta += dTheta;
    this.rho += ((pitch / major) * dTheta) / (2 * Math.PI);
    if (this.rho >= 1) { this.rho = 1; this.covered = true; }
    return {
      az: centreAz + this.rho * a * Math.cos(this.theta),
      el: centreEl + this.rho * b * Math.sin(this.theta),
    };
  }
}

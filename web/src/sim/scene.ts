import { DEG, RAD, clamp, makeRng } from './mathx';
import type { Bearing, VirtualCamera } from './camera';
import type { TruthState } from './types';

export interface SceneOptions { width_px: number; height_px: number }
export type SceneMotion = 'linear' | 'circular' | 'figure8' | 'random';
export type SceneLocation = { mode: 'random' } | { mode: 'position'; x_px: number; y_px: number };
export interface ScenePoint { x_px: number; y_px: number }

/** Finite reference plane independent of the sensor. Integer coordinates are
 * pixel centres; centre=(extent-1)/2. At zero pointing one scene pixel maps to
 * one sensor pixel. The existing pinhole camera pans/tilts over this plane;
 * off-axis footprints are quadrilaterals, not fixed rectangular crops.
 * Target positions are for image formation/scoring only. */
export class VirtualScene {
  readonly cx: number;
  readonly cy: number;
  constructor(readonly bounds: SceneOptions, readonly focalX: number, readonly focalY: number) {
    if (!Number.isInteger(bounds.width_px) || !Number.isInteger(bounds.height_px) || bounds.width_px < 2000 || bounds.height_px < 2000)
      throw new Error('PS scene dimensions must be integers >= 2000');
    this.cx = (bounds.width_px - 1) / 2; this.cy = (bounds.height_px - 1) / 2;
  }
  toBearing(p: ScenePoint): Bearing {
    const x = (p.x_px - this.cx) / this.focalX, y = (this.cy - p.y_px) / this.focalY;
    return { az: Math.atan2(x, 1) * RAD, el: Math.atan2(y, Math.hypot(1, x)) * RAD };
  }
  fromBearing(b: Bearing): ScenePoint {
    return { x_px: this.cx + this.focalX * Math.tan(b.az * DEG), y_px: this.cy - this.focalY * Math.tan(b.el * DEG) / Math.cos(b.az * DEG) };
  }
  /** Rendered pixels beyond the finite scene are blank, even at a scene edge.
   * Ray/plane intersection uses actual pointing for image formation only. */
  clipToScene(gray: Uint8ClampedArray, camera: VirtualCamera) {
    const a = camera.pointAz * DEG, e = camera.pointEl * DEG;
    const ca = Math.cos(a), sa = Math.sin(a), ce = Math.cos(e), se = Math.sin(e);
    for (let v = 0; v < camera.height; v++) {
      const y = -(v - camera.cy) / camera.focalY;
      for (let u = 0; u < camera.width; u++) {
        const x = (u - camera.cx) / camera.focal;
        const forward = ce * ca - x * sa - y * se * ca;
        const sx = this.cx + this.focalX * (ce * sa + x * ca - y * se * sa) / forward;
        const sy = this.cy - this.focalY * (se + y * ce) / forward;
        if (forward <= 0 || sx < -.5 || sx >= this.bounds.width_px - .5 || sy < -.5 || sy >= this.bounds.height_px - .5)
          gray[v * camera.width + u] = 0;
      }
    }
  }
  /** Bound commanded boresight, without suppressing injected disturbances. */
  constrainCamera(camera: VirtualCamera) {
    const p = this.fromBearing(camera);
    const x = clamp(p.x_px, 0, this.bounds.width_px - 1), y = clamp(p.y_px, 0, this.bounds.height_px - 1);
    if (x !== p.x_px || y !== p.y_px) {
      const b = this.toBearing({ x_px: x, y_px: y });
      camera.az = b.az; camera.el = b.el;
      if (x !== p.x_px) camera.azRate = 0;
      if (y !== p.y_px) camera.elRate = 0;
    }
  }
}

/** Reflection retains overshoot, including steps crossing several walls. */
function reflect(value: number, lo: number, hi: number) {
  const span = hi - lo, phase = ((value - lo) % (2 * span) + 2 * span) % (2 * span);
  return lo + (phase <= span ? phase : 2 * span - phase);
}

/** PS truth adapter. The legacy angular Target remains unchanged. */
export class SceneTarget {
  position: ScenePoint = { x_px: 0, y_px: 0 };
  initial: ScenePoint = { x_px: 0, y_px: 0 };
  private t = 0;
  private rng = makeRng(0);
  private vx = 0;
  private vy = 0;
  private ax = 0;
  private ay = 0;
  private nextChange = 0;
  private unbounded = { x_px: 0, y_px: 0 };
  private truth: TruthState = { az: 0, el: 0, azRate: 0, elRate: 0, rangeKm: 12 };
  constructor(readonly scene: VirtualScene, readonly motion: SceneMotion, readonly size: number, readonly location: SceneLocation) {}
  reset(seed: number) {
    const startRng = makeRng(seed ^ 0x26169001), half = (this.size - 1) / 2;
    this.initial = this.location.mode === 'position' ? { x_px: this.location.x_px, y_px: this.location.y_px } : {
      x_px: half + startRng() * (this.scene.bounds.width_px - 1 - 2 * half),
      y_px: half + startRng() * (this.scene.bounds.height_px - 1 - 2 * half),
    };
    this.position = { ...this.initial }; this.unbounded = { ...this.initial };
    this.t = 0; this.vx = 0; this.vy = 0; this.ax = 0; this.ay = 0; this.nextChange = 0;
    this.rng = makeRng(seed ^ 0x26169002);
    this.truth = { ...this.scene.toBearing(this.position), azRate: 0, elRate: 0, rangeKm: 12 };
  }
  step(dt: number): TruthState {
    this.t += dt;
    const t = this.t, start = this.initial;
    // Engineering defaults: line 80/24 px/s; circle r=120 px, w=.35 rad/s;
    // figure8 amplitudes 140/80 px, w=.4 rad/s. No performance claim implied.
    switch (this.motion) {
      case 'linear': this.unbounded = { x_px: start.x_px + 80 * t, y_px: start.y_px + 24 * t }; break;
      case 'circular': this.unbounded = { x_px: start.x_px + 120 * (Math.cos(.35 * t) - 1), y_px: start.y_px + 120 * Math.sin(.35 * t) }; break;
      case 'figure8': this.unbounded = { x_px: start.x_px + 140 * Math.sin(.4 * t), y_px: start.y_px + 80 * Math.sin(.8 * t) }; break;
      case 'random':
        if (t >= this.nextChange) {
          this.nextChange = t + .7 + this.rng() * 1.6;
          this.ax = (this.rng() - .5) * 160; this.ay = (this.rng() - .5) * 160;
        }
        this.vx = clamp(this.vx + this.ax * dt, -120, 120); this.vy = clamp(this.vy + this.ay * dt, -120, 120);
        this.unbounded.x_px += this.vx * dt; this.unbounded.y_px += this.vy * dt;
    }
    const half = (this.size - 1) / 2;
    this.position = { x_px: reflect(this.unbounded.x_px, half, this.scene.bounds.width_px - 1 - half), y_px: reflect(this.unbounded.y_px, half, this.scene.bounds.height_px - 1 - half) };
    const bearing = this.scene.toBearing(this.position), previous = this.truth;
    this.truth = { ...bearing, azRate: (bearing.az - previous.az) / dt, elRate: (bearing.el - previous.el) / dt, rangeKm: 12 };
    return this.state();
  }
  state(): TruthState { return { ...this.truth }; }
}

/**
 * Phase 4D acquisition feasibility engine — geometry layer (exact, from the engine's own code).
 * Measured in Phase 4D (scripts in docs/phase4d/model/): until the tracker leaves SCANNING the camera path is
 * open-loop — identical across seeds, noise levels, target motions and accepted-but-unconfirmed detections — so
 * one fully occluded run per search configuration gives the camera pointing at exposure for every frame, and the
 * target's bearing depends only on (seed, motion). Image coordinates are then the engine's own projection.
 */
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
const require = createRequire(import.meta.url);
const ROOT = resolve(import.meta.dirname, '../..');
const { createSimulationRun } = require(ROOT + '/.backend/backend/sim-run.js');
const { SimulationSchema } = require(ROOT + '/.backend/backend/schema.js');

/** Step a config with the beacon occluded for the whole run; return per-frame camera pointing at exposure,
 *  target bearing, the engine's own projection (for validation) and its exposure fraction / frame interval. */
export function recordRun(rawConfig, { occlude = true } = {}) {
  const cfg = occlude ? { ...rawConfig, occlusion: { start_s: 0, duration_s: rawConfig.duration_s ?? 15 } } : rawConfig;
  const r = createSimulationRun(SimulationSchema.parse(cfg)), e = r.engine, frames = [];
  for (let i = 0; i < r.steps; i++) {
    const { frame, sample } = r.step();
    const p = e.scene.toBearing(frame.scene.camera_at_exposure), t = e.sceneTarget.state();
    frames.push({ t: sample.t, camAz: p.az, camEl: p.el, tgtAz: t.az, tgtEl: t.el, u: e.proj.u, v: e.proj.v, state: sample.state, accepted: sample.accepted });
  }
  return { frames, dt: r.dt, camera: e.camera, width: e.camera.width, height: e.camera.height, eta: e.options.exposureFraction ?? 0.6 };
}

/** Image position of a target bearing seen from a camera pointing, using the engine camera's projection. */
export function projector(camera) {
  const out = { u: NaN, v: NaN, inFront: false, inFov: false };
  return (camAz, camEl, az, el) => {
    camera.az = camAz; camera.el = camEl; camera.distAz = 0; camera.distEl = 0;
    camera.project(az, el, out);
    return { u: out.u, v: out.v };
  };
}

/** Combine a camera path and a target path into per-frame image positions, visibility and smear. */
export function relativeTrack(camPath, tgtPath, camera, eta, sizePx = 10) {
  const proj = projector(camera), W = camera.width, H = camera.height, n = Math.min(camPath.length, tgtPath.length), out = [];
  let pu = NaN, pv = NaN;
  for (let i = 0; i < n; i++) {
    const { u, v } = proj(camPath[i].camAz, camPath[i].camEl, tgtPath[i].tgtAz, tgtPath[i].tgtEl);
    const half = sizePx / 2, visible = u >= half && u <= W - half && v >= half && v <= H - half;
    const smear = Number.isFinite(pu) ? eta * Math.hypot(u - pu, v - pv) : 0;
    out.push({ t: camPath[i].t, u, v, visible, smear, camSpeedPx: i ? Math.hypot(camPath[i].camAz - camPath[i - 1].camAz, camPath[i].camEl - camPath[i - 1].camEl) : 0 });
    pu = u; pv = v;
  }
  return out;
}

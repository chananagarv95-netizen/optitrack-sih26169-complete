/**
 * Phase 4C P1 check: the smear-correct renderer (24 px clamp removed, SMEAR_GUARD_PX = 128).
 *  1. Per config, runs the PRE engine (a backend built before P1) and the POST engine (this tree)
 *     and compares the golden non-timing projection frame by frame.
 *  2. Records the rendered smear length of every frame by wrapping engine.synth.render, so the
 *     check reports where the old 24 px clamp would have bitten (pre max == 24.0) and confirms
 *     identity wherever it never did.
 * Pass rule (registered in docs/PHASE4C_RESEARCH_EXPERIMENT_PLAN.md P1): every config whose PRE
 * smear never reached 24 px is bit-identical, and every config that differs reached the clamp. A
 * config may reach the clamp and still be identical when the clamp bit only on frames with the
 * beacon outside the field of view; the in-view maximum is reported to show it.
 * Also: rendered smear = 0.6 x per-frame image motion of the beacon at 5 / 10 / 15 deg/s camera
 * slew (5 / 7.5 / 10: the PS bounds pan/tilt to 5..10 deg/s), within 1 px.
 *   node scripts/phase4c/p1-smear-identity.mjs <preBackendDir> [postBackendDir=.backend]
 * Since correction 4C-1 P1 is opt-in: P1_POST_SMEAR_MODEL=physical applies `smear_model: 'physical'` to the POST
 * engine only (the P1 check proper); without it the POST default (legacy clamp) must equal PRE everywhere.
 */
import { createRequire } from 'node:module';
import { createHash } from 'node:crypto';
import { resolve } from 'node:path';
import { GOLDEN_CONFIGS, project } from '../fsoc-darkhorse-golden.mjs';
const ROOT = resolve(import.meta.dirname, '../..');
const load = dir => { const L = p => createRequire(import.meta.url)(resolve(dir, p)); return { ...L('backend/sim-run.js'), ...L('backend/schema.js') }; };
const PRE = load(resolve(process.argv[2])), POST = load(resolve(process.argv[3] ?? join(ROOT, '.backend')));
function join(a, b) { return resolve(a, b); }

const PS = { profile: 'PS26169_COMPLIANCE', realtime: false, duration_s: 8 };
const POSTX = process.env.P1_POST_SMEAR_MODEL ? { smear_model: process.env.P1_POST_SMEAR_MODEL } : {};
const acq = (slew, seed, extra = {}) => ({ ...PS, seed, motion: 'linear', gimbal_rate_deg_s: slew, tracker_policy: 'cgt', detector_smear_tolerance_px: Math.min(40, Math.ceil(0.6 * (slew + 1.1) * 160 / 30) + 2), cgt: { cold_search: 'lawnmower' }, ...extra });
const configs = [
  ...GOLDEN_CONFIGS.map((c, i) => ({ name: `golden-${i}`, c })),
  { name: 'acq5-linear', c: acq(5, 80001) }, { name: 'acq5-figure8', c: acq(5, 80002, { motion: 'figure8' }) },
  { name: 'acq5-psnoise', c: acq(5, 80003, { noise: [{ type: 'gaussian', sigma: 10 }, { type: 'salt_pepper', probability: 0.1 }], preprocess: 'median3_roi' }) },
  { name: 'acq10-linear', c: acq(10, 80004) }, { name: 'acq10-random', c: acq(10, 80005, { motion: 'random' }) },
  { name: 'dist-jitter20', c: { ...PS, seed: 85001, motion: 'linear', tracker_policy: 'cgt', detector_smear_tolerance_px: 24, jitter_px_per_frame: 20, target: { initial_location: { mode: 'position', x_px: 1000, y_px: 1000 } } } },
  { name: 'dist-platform20', c: { ...PS, seed: 85002, motion: 'linear', tracker_policy: 'cgt', detector_smear_tolerance_px: 24, platform_motion: { pattern: 'linear', amplitude_px_per_frame: 20 }, target: { initial_location: { mode: 'position', x_px: 1000, y_px: 1000 } } } },
  { name: 'dist-vibration1', c: { ...PS, seed: 85003, motion: 'linear', tracker_policy: 'cgt', detector_smear_tolerance_px: 24, vibration: 1, target: { initial_location: { mode: 'position', x_px: 1000, y_px: 1000 } } } },
  { name: 'dist-noise20', c: { ...PS, seed: 85004, motion: 'linear', noise: [{ type: 'gaussian', sigma: 20 }], target: { initial_location: { mode: 'position', x_px: 1000, y_px: 1000 } } } },
  { name: 'ps-default-baseline', c: { ...PS, seed: 7 } },
];

function run(api, cfg) {
  const r = api.createSimulationRun(api.SimulationSchema.parse(cfg));
  const synth = r.engine.synth, render = synth.render.bind(synth); let maxSmear = 0, inView = 0;
  synth.render = (cam, p) => { const out = render(cam, p); const m = Math.hypot(p.smearU, p.smearV); maxSmear = Math.max(maxSmear, m); if (synth.lastBeaconVisible) inView = Math.max(inView, m); return out; };
  const h = createHash('sha256');
  for (let i = 0; i < r.steps; i++) h.update(JSON.stringify(project(r.step().frame)));
  return { sha: h.digest('hex'), maxSmear, inView };
}

let ok = true; const rows = [];
for (const { name, c } of configs) {
  const a = run(PRE, c), b = run(POST, { ...c, ...POSTX }), same = a.sha === b.sha, clamped = a.maxSmear >= 24 - 1e-9;
  const consistent = same || clamped;   // never clamped => identical; a difference requires the clamp
  if (!consistent) ok = false;
  rows.push({ name, identical: same, pre_max_smear_px: +a.maxSmear.toFixed(2), post_max_smear_px: +b.maxSmear.toFixed(2), post_in_view_max_px: +b.inView.toFixed(2), pre_clamped: clamped, consistent });
}
console.table(rows);

// Streak length vs slew: static target in the screen centre, camera slewing at constant rate through it.
// Measured directly from the renderer input of the post engine; expected 0.6 * slew * px/deg / fps.
const streak = [];
for (const slew of [5, 7.5, 10]) {
  const api = POST, cfg = { ...PS, seed: 11, duration_s: 3, motion: 'linear', gimbal_rate_deg_s: slew, tracker_policy: 'cgt', cgt: { cold_search: 'lawnmower' }, ...POSTX };
  const r = api.createSimulationRun(api.SimulationSchema.parse(cfg)); const synth = r.engine.synth, render = synth.render.bind(synth);
  const rec = []; let prevU = NaN, prevV = NaN;
  synth.render = (cam, p) => { const out = render(cam, p); rec.push({ smear: Math.hypot(p.smearU, p.smearV), du: synth.lastBeaconU - prevU, dv: synth.lastBeaconV - prevV }); prevU = synth.lastBeaconU; prevV = synth.lastBeaconV; return out; };
  for (let i = 0; i < r.steps; i++) r.step();
  const errs = rec.filter(x => Number.isFinite(x.du) && Number.isFinite(x.dv) && x.smear > 0).map(x => Math.abs(x.smear - 0.6 * Math.hypot(x.du, x.dv)));
  const maxSmear = Math.max(...rec.map(x => x.smear));
  const maxErr = errs.length ? Math.max(...errs) : NaN;
  streak.push({ slew, frames: errs.length, max_rendered_smear_px: +maxSmear.toFixed(2), expected_peak_px: +(0.6 * slew * 160 / 30).toFixed(2), max_abs_err_vs_0p6_motion_px: +maxErr.toFixed(4) });
  if (!(maxErr <= 1)) ok = false;
}
console.table(streak);
console.log(JSON.stringify({ check: 'p1-smear-identity', pass: ok, configs: rows, streak }));
process.exitCode = ok ? 0 : 1;

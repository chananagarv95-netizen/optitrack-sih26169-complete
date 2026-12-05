/**
 * Phase 4D MB — writes the multi-beacon / designated-target grid for scripts/fsoc-darkhorse-campaign.mjs.
 *   node scripts/phase4d/mb-grid.mjs [--out configs/phase4d-mb.json] [--o1-arm]
 * --o1-arm adds the descriptive O1 'gate_only' arm (development comparison only; the confirmatory grid has the
 * judged 'cue' arm alone).
 *
 * The SIMULATED OPERATOR lives here, outside the tracker: it reads the scene (truth) to place each cue on the
 * beacon it means, adds declared noise (0.2 deg sigma per axis), and writes plain screen pixels into the config.
 * The tracker receives only those pixels; `intended_beacon` is a scoring label that sim-run never passes on.
 * Requires a compiled backend (npm run backend:build).
 */
import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const root = resolve(import.meta.dirname, '../..'), require = createRequire(import.meta.url), B = p => require(root + '/.backend/' + p + '.js');
const { VirtualScene, SceneTarget } = B('sim/scene'), { VirtualCamera } = B('sim/camera'), { makeRng } = B('sim/mathx');
const arg = (n, f) => { const i = process.argv.indexOf('--' + n); return i > 0 ? process.argv[i + 1] : f; };

// ------------------------------------------------------------------ pre-registered design (PREREGISTRATION.md)
const SEED_SETS = { dev: 107000, confirm: 108000 }, N = 32;
const SEPARATIONS_DEG = [1, 2, 4], SWITCH_SEPARATIONS_DEG = [2, 4], MOTIONS = ['linear', 'circular', 'figure8', 'random'];
const NOISE = { clean: null, gauss10: { type: 'gaussian', sigma: 10 } };
const CUE_SIGMA_DEG = 0.2, RADIUS_PX = 96, MAX_SPEED_PX_S = 170, SWITCH_T_S = 8, DUR_S = 60, FPS = 30;
const W = 2000, HALF = 4.5; // PS default scene; half extent of the 10 px target
const BASE = { profile: 'PS26169_COMPLIANCE', realtime: false, smear_model: 'physical', tracker_policy: 'cgt', cgt: { cold_search: 'lawnmower' }, detector_smear_tolerance_px: 22 };

const cam = new VirtualCamera(0, 0, { width: 640, height: 480, fovX: 4, fovY: 3 }), scene = new VirtualScene({ width_px: W, height_px: W }, cam.focal, cam.focalY);
const onScreen = p => p.x_px >= HALF && p.x_px <= W - 1 - HALF && p.y_px >= HALF && p.y_px <= W - 1 - HALF;
const clampScreen = p => ({ x_px: Math.min(W - 1, Math.max(0, p.x_px)), y_px: Math.min(W - 1, Math.max(0, p.y_px)) });
const r3 = v => Math.round(v * 1000) / 1000;
/** Designated-target screen track, frame by frame, exactly as the engine steps it (seeded, tracker-independent). */
function track(motion, start, seed, frames) {
  const st = new SceneTarget(scene, motion, 10, { mode: 'position', ...start }); st.reset(seed);
  const out = [{ ...st.position }]; for (let k = 0; k < frames; k++) { st.step(1 / FPS); out.push({ ...st.position }); }
  return out;
}
const shift = (p, o) => { const b = scene.toBearing(p); return scene.fromBearing({ az: b.az + o.az, el: b.el + o.el }); };
/** Simulated operator: cue = the meant beacon's screen point + N(0, 0.2 deg) per axis in bearing. */
function cue(p, rng) {
  const g = () => Math.sqrt(-2 * Math.log(1 - rng())) * Math.cos(2 * Math.PI * rng());
  const c = clampScreen(shift(p, { az: CUE_SIGMA_DEG * g(), el: CUE_SIGMA_DEG * g() }));
  return { x_px: r3(c.x_px), y_px: r3(c.y_px) };
}
/** Engine frame index at which an event at tS applies (first t >= tS - 1e-9, t accumulated as the engine does). */
function frameAt(tS) { let t = 0, k = 0; while (t < tS - 1e-9) { t += 1 / FPS; k++; } return k; }

function patch(seed, motion, sep, sw) {
  const rng = makeRng(seed ^ 0x01b0c0de), theta = 2 * Math.PI * rng();
  const start = { x_px: HALF + rng() * (W - 1 - 2 * HALF), y_px: HALF + rng() * (W - 1 - 2 * HALF) };
  const path = track(motion, start, seed, sw ? frameAt(SWITCH_T_S) : 0);
  // Distractor direction: first of theta + k*90 deg that keeps it on the screen at the start (O1) and, in
  // switching cells, for every frame until the switch (the first designated beacon must stay visible).
  let off = null;
  for (const k of [0, 2, 1, 3]) {
    const a = theta + (k * Math.PI) / 2, o = { az: sep * Math.cos(a), el: sep * Math.sin(a) };
    if ((sw ? path : path.slice(0, 1)).every(p => onScreen(shift(p, o)))) { off = { az: r3(o.az), el: r3(o.el) }; break; }
  }
  if (!off) return null;
  const crng = makeRng(seed ^ 0x0c0e0001), beacon = i => (p => (i === 0 ? p : shift(p, off)));
  // Switching cells: designate the extra beacon (1) at t = 0, re-designate the target (0) at t = 8 s. The target
  // reflects at the screen edges and stays on the screen for the whole run; an extra beacon (rigid offset) can leave it.
  const first = sw ? 1 : 0, c0 = cue(beacon(first)(path[0]), crng);
  return {
    target: { initial_location: { mode: 'position', x_px: r3(start.x_px), y_px: r3(start.y_px) } },
    extra_beacons: [{ offset_deg: off, amplitude: 1 }],
    designation: { mode: 'operator_cue', ...c0, radius_px: RADIUS_PX, max_speed_px_s: MAX_SPEED_PX_S, intended_beacon: first },
    ...(sw ? { designation_events: [{ t_s: SWITCH_T_S, cue_px: cue(path[path.length - 1], crng), intended_beacon: 0 }] } : {}),
  };
}

const cases = [...SEPARATIONS_DEG.flatMap(sep => Object.entries(NOISE).map(([nz, n]) => ({ id: `sep${sep}-${nz}`, patch: n ? { noise: n } : {}, sep, sw: false }))),
  ...SWITCH_SEPARATIONS_DEG.map(sep => ({ id: `sep${sep}-switch`, patch: {}, sep, sw: true }))];
const strata = [{ name: 'mb', motions: MOTIONS, cases: cases.filter(c => !c.sw) }, { name: 'mbswitch', motions: MOTIONS, cases: cases.filter(c => c.sw) }];
const seed_patches = {};
for (const st of strata) for (const motion of st.motions) for (const cs of st.cases) {
  const id = `${st.name}/${motion}/${cs.id}`; seed_patches[id] = {};
  for (const s0 of Object.values(SEED_SETS)) for (let seed = s0; seed < s0 + N; seed++) {
    const p = patch(seed, motion, cs.sep, cs.sw);
    if (!p) throw new Error(`no layout for ${id} seed ${seed}`);
    seed_patches[id][seed] = p;
  }
}
const grid = {
  version: 'phase4d-mb', campaign_prefix: 'phase4d-mb',
  description: 'Phase 4D MB: two identical beacons (twins), operator-designated target, cue-directed acquisition, runtime re-designation (EXPERIMENTAL, off by default).',
  base: { ...BASE, duration_s: DUR_S },
  pre_registration: { protocol: 'docs/phase4d/multibeacon/PREREGISTRATION.md', written: '2026-10-03, before the confirmatory run' },
  seed_sets: Object.fromEntries(Object.entries(SEED_SETS).map(([k, start]) => [k, { start, count: { default: N } }])),
  arms: { default: [['cue', {}], ...(process.argv.includes('--o1-arm') ? [['gate_only', { designation: { acquisition: 'gate_only' } }]] : [])] },
  strata: strata.map(st => ({ name: st.name, motions: st.motions, cases: st.cases.map(c => ({ id: c.id, patch: c.patch })) })),
  operator: { cue_sigma_deg_per_axis: CUE_SIGMA_DEG, declared_radius_px: RADIUS_PX, declared_max_speed_px_s: MAX_SPEED_PX_S, switch_t_s: SWITCH_T_S, generator: 'scripts/phase4d/mb-grid.mjs' },
  seed_patches,
};
const out = resolve(root, arg('out', 'configs/phase4d-mb.json'));
writeFileSync(out, JSON.stringify(grid) + '\n');
console.log(JSON.stringify({ out, cells: Object.keys(seed_patches).length, seeds_per_set: N, arms: grid.arms.default.map(a => a[0]) }));

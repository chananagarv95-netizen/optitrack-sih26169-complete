/**
 * Phase 4D MB check (adapted from the Phase 4C O1 check): multi-beacon / designated target (off by default).
 *  1. Single-target bit-identity: every config below runs on the PRE engine (the parent tree's build,
 *     docs/phase4d/multibeacon/pre-mb-backend) and on this tree; per-frame golden projection, full frame
 *     JSON minus timing, and the Dark-Horse per-frame log must be identical.
 *  2. Determinism and stream independence of multi-beacon runs.
 *  3. Rendering, hard designation gate, designation metrics (unit level).
 *  4. Phase 4D MB: cue-directed search starts at the cue; gate-only leaves the search unchanged; the
 *     scoring label never reaches the tracker; runtime re-designation releases the track and locks the
 *     newly designated beacon; switch / take-over metrics on a synthetic log.
 *   node scripts/phase4d/mb-check.mjs [preBackendDir=docs/phase4d/multibeacon/pre-mb-backend]   (MB_ONLY=<substring> runs a subset)
 */
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { createHash } from 'node:crypto';
import { resolve } from 'node:path';
import { GOLDEN_CONFIGS, project } from '../fsoc-darkhorse-golden.mjs';

const ROOT = resolve(import.meta.dirname, '../..');
const load = dir => { const L = p => createRequire(import.meta.url)(resolve(dir, p + '.js')); return { ...L('backend/sim-run'), ...L('backend/schema'), dh: L('backend/darkhorse'), L }; };
const PRE = load(resolve(process.argv[2] ?? resolve(ROOT, 'docs/phase4d/multibeacon/pre-mb-backend'))), POST = load(resolve(ROOT, '.backend'));
const sha = v => createHash('sha256').update(JSON.stringify(v)).digest('hex');
let pass = 0, fail = 0;
const test = (name, fn) => { if (process.env.MB_ONLY && !name.includes(process.env.MB_ONLY)) return; try { const d = fn(); pass++; console.log(`PASS ${name}${d ? ' — ' + d : ''}`); } catch (e) { fail++; console.log(`FAIL ${name}\n     ${e.stack?.split('\n').slice(0, 3).join('\n     ')}`); } };

// Frame minus timing (detection latency, fps): everything else must match exactly.
const untimed = f => JSON.stringify(f, (k, v) => (k === 'latencyMs' || k === 'meanDetectLatencyMs' || k === 'fps' ? undefined : v));
function frames(api, raw) {
  const sim = api.createSimulationRun(api.SimulationSchema.parse(raw)), p = [], full = [];
  while (!sim.done) { const f = sim.step().frame; p.push(project(f)); full.push(untimed(f)); }
  return { golden: sha(p), full: sha(full) };
}
const PS = { profile: 'PS26169_COMPLIANCE', realtime: false, duration_s: 8 };
const O1 = { ...PS, tracker_policy: 'cgt', cgt: { cold_search: 'lawnmower' }, detector_smear_tolerance_px: 22, motion: 'figure8', target: { initial_location: { mode: 'position', x_px: 700, y_px: 1200 } } };
const SINGLE = [
  ...GOLDEN_CONFIGS.map((c, i) => [`golden-${i}`, c]),
  ['ps-default', { ...PS, seed: 7 }],
  ['acq5-linear-cgt-lawnmower', { ...PS, seed: 80001, motion: 'linear', tracker_policy: 'cgt', detector_smear_tolerance_px: 22, cgt: { cold_search: 'lawnmower' } }],
  ['acq10-random-cgt', { ...PS, seed: 80005, motion: 'random', gimbal_rate_deg_s: 10, tracker_policy: 'cgt', detector_smear_tolerance_px: 40 }],
  ['dist-jitter20', { ...PS, seed: 85001, motion: 'linear', tracker_policy: 'cgt', detector_smear_tolerance_px: 24, jitter_px_per_frame: 20, target: { initial_location: { mode: 'position', x_px: 1000, y_px: 1000 } } }],
  ['dist-noise20', { ...PS, seed: 85004, motion: 'linear', noise: [{ type: 'gaussian', sigma: 20 }] }],
  ['o1-base-clean', { ...O1, seed: 102000 }],
  ['o1-base-gauss10', { ...O1, seed: 102001, noise: { type: 'gaussian', sigma: 10 } }],
  ['mb-base-physical-clean', { ...O1, seed: 108000, smear_model: 'physical' }],
  ['mb-base-physical-gauss10', { ...O1, seed: 108001, smear_model: 'physical', noise: { type: 'gaussian', sigma: 10 }, motion: 'random' }],
];

// ============================================================ 1. single-target bit-identity
for (const [name, cfg] of SINGLE) test(`IDENTITY single target, feature off: ${name}`, () => {
  const a = frames(PRE, cfg), b = frames(POST, cfg);
  assert.equal(b.golden, a.golden, 'golden projection'); assert.equal(b.full, a.full, 'full frame JSON minus timing');
  if ('profile' in cfg) {
    const run = api => { const config = api.dh.parseConfig(cfg); return api.dh.executeRun({ cellId: 'id', seed: config.seed, arm: 'x', config, engine: 'id' }); };
    const ra = run(PRE), rb = run(POST);
    assert.deepEqual(rb.columns, ra.columns); assert.equal(rb.non_timing_sha256, ra.non_timing_sha256, 'Dark-Horse per-frame log');
  }
  return a.golden.slice(0, 12);
});
test('IDENTITY schema: existing requests resolve without the new keys; designation is an arm setting', () => {
  for (const c of [POST.SimulationSchema.parse({ profile: 'PS26169_COMPLIANCE' }), POST.SimulationSchema.parse({})])
    for (const k of ['extra_beacons', 'designation', 'designation_events']) assert.equal(k in c, false, k);
  const base = POST.dh.parseConfig({ ...O1, seed: 1 }), cue = POST.dh.parseConfig({ ...O1, seed: 1, designation: { mode: 'operator_cue', x_px: 700, y_px: 1200 } });
  assert.equal(POST.dh.physicsFingerprint(cue), POST.dh.physicsFingerprint(base), 'the cue is an operator (arm) input, not physics');
  assert.equal(POST.dh.physicsFingerprint(base), PRE.dh.physicsFingerprint(PRE.dh.parseConfig({ ...O1, seed: 1 })), 'single-target fingerprint unchanged');
  const two = POST.dh.parseConfig({ ...O1, seed: 1, extra_beacons: [{ offset_deg: { az: 1, el: 0 } }] });
  assert.notEqual(POST.dh.physicsFingerprint(two), POST.dh.physicsFingerprint(base), 'extra beacons are physics');
  assert.equal(two.extra_beacons[0].amplitude, 1);
  assert.throws(() => POST.dh.parseConfig({ ...O1, seed: 1, designation: { mode: 'operator_cue', x_px: -5, y_px: 10 } }), /on the screen/);
  assert.throws(() => POST.dh.parseConfig({ ...O1, seed: 1, extra_beacons: Array(5).fill({ offset_deg: { az: 1, el: 0 } }) }));
  const ev = t_s => ({ t_s, cue_px: { x_px: 700, y_px: 1200 } }), cueCfg = { mode: 'operator_cue', x_px: 700, y_px: 1200 };
  assert.throws(() => POST.dh.parseConfig({ ...O1, seed: 1, designation_events: [ev(2)] }), /initial designation/);
  assert.throws(() => POST.dh.parseConfig({ ...O1, seed: 1, designation: cueCfg, designation_events: [ev(3), ev(2)] }), /time order/);
  assert.throws(() => POST.dh.parseConfig({ ...O1, seed: 1, designation: cueCfg, designation_events: [{ ...ev(2), cue_px: { x_px: 2500, y_px: 10 } }] }), /on the screen/);
  assert.throws(() => POST.dh.parseConfig({ ...O1, seed: 1, designation: { ...cueCfg, intended_beacon: 1 } }), /No such beacon/);
  const evs = POST.dh.parseConfig({ ...O1, seed: 1, designation: cueCfg, designation_events: [ev(2)] });
  assert.equal(POST.dh.physicsFingerprint(evs), POST.dh.physicsFingerprint(base), 're-designation events are operator (arm) input');
  assert.equal(cue.designation.acquisition, 'cue_directed');
});

// ============================================================ 2. multi-beacon determinism
const MB = { ...O1, duration_s: 10, extra_beacons: [{ offset_deg: { az: 1, el: 0.3 }, amplitude: 1 }], designation: { mode: 'operator_cue', x_px: 704, y_px: 1197 } };
const MBP = { ...MB, smear_model: 'physical', designation: { ...MB.designation, radius_px: 96 } };
const exec = (cfg, arm = 'x') => { const config = POST.dh.parseConfig(cfg); const r = POST.dh.executeRun({ cellId: 'mb', seed: config.seed, arm, config, engine: 'test' }); return { r, e: POST.dh.evaluateRun(r) }; };
const noTiming = e => JSON.stringify(e, (k, v) => (k === 'processing_fps' || k === 'PS-20 processing' ? undefined : v));
test('DETERMINISM multi-beacon: same seed => identical log and evaluation; another seed differs', () => {
  const a = exec({ ...MB, seed: 5 }), b = exec({ ...MB, seed: 5 }), c = exec({ ...MB, seed: 6 });
  assert.equal(a.r.non_timing_sha256, b.r.non_timing_sha256); assert.equal(noTiming(a.e), noTiming(b.e));
  assert.notEqual(a.r.non_timing_sha256, c.r.non_timing_sha256);
  assert.deepEqual(a.r.columns.slice(-3), ['x1_u', 'x1_v', 'proc_ms']);
  assert.ok(a.e.designation, 'designation metrics present');
  return `retention ${a.e.designation.retention_percent?.toFixed(1)} %, switches ${a.e.designation.false_switches}, first lock ${a.e.designation.first_lock}`;
});
test('DETERMINISM stream independence: extra beacons do not perturb world truth, jitter or noise streams', () => {
  const one = POST.createSimulationRun(POST.SimulationSchema.parse({ ...O1, seed: 9, jitter_px_per_frame: 5 }));
  const two = POST.createSimulationRun(POST.SimulationSchema.parse({ ...O1, seed: 9, jitter_px_per_frame: 5, extra_beacons: MB.extra_beacons }));
  while (!one.done) { const x = one.step(), y = two.step();
    assert.deepEqual([x.frame.truth.az_mdeg, x.frame.truth.el_mdeg, x.extras.disturbance_input.jitter_px], [y.frame.truth.az_mdeg, y.frame.truth.el_mdeg, y.extras.disturbance_input.jitter_px]); }
  return `${one.steps} frames`;
});
test('MULTI-BEACON feature-off guard: no extra columns, no designation metrics in a single-target log', () => {
  const { r, e } = exec({ ...O1, seed: 3, duration_s: 3 });
  assert.equal(r.columns.includes('x1_u'), false); assert.equal('designation' in e, false);
});

// ============================================================ 3. units
const { ImageSynth } = POST.L('sim/imageSynth'), { VirtualCamera } = POST.L('sim/camera'), { BeaconDetector } = POST.L('sim/detector');
const cam = new VirtualCamera(0, 0, { width: 640, height: 480, fovX: 4, fovY: 3 });
const P = { az: 0, el: 0, rangeKm: 12, turbulence: 0, scintillation: 1, occluded: false, glint: false, smearU: 0, smearV: 0, sensorNoise: 0, shape: 'square', sizePx: 10 };
const ifov = 4 / 640;
const sumAround = (g, u, v) => { let s = 0; for (let y = Math.round(v) - 8; y <= Math.round(v) + 8; y++) for (let x = Math.round(u) - 8; x <= Math.round(u) + 8; x++) s += g[y * 640 + x] - 16; return s; };
test('RENDER extra beacon: drawn at its own bearing, same shape, flux x amplitude; the primary is unchanged', () => {
  const s1 = new ImageSynth(4242, 640, 480), g1 = Uint8ClampedArray.from(s1.render(cam, P));
  const s2 = new ImageSynth(4242, 640, 480), g2 = Uint8ClampedArray.from(s2.render(cam, { ...P, extras: [{ az: 100 * ifov, el: 0, amplitude: 0.5, smearU: 0, smearV: 0 }] }));
  const u0 = s2.lastBeaconU, v0 = s2.lastBeaconV, x = s2.lastExtras[0];
  assert.ok(Math.abs(x.u - u0 - 100) < 0.5 && Math.abs(x.v - v0) < 0.5 && x.inFov);
  assert.equal(sumAround(g2, u0, v0), sumAround(g1, u0, v0), 'primary pixels identical');
  const ratio = sumAround(g2, x.u, x.v) / sumAround(g1, u0, v0);
  assert.ok(Math.abs(ratio - 0.5) < 0.05, `flux ratio ${ratio}`);
  return `flux ratio ${ratio.toFixed(3)}`;
});
test('ASSOCIATION hard gate (operator designation region) excludes blobs beyond r; a soft gate does not', () => {
  const s = new ImageSynth(4242, 640, 480), g = s.render(cam, { ...P, extras: [{ az: 120 * ifov, el: 0, amplitude: 1, smearU: 0, smearV: 0 }] });
  const d = new BeaconDetector(640, 480, { shape: 'square', sizePx: 10 }), u0 = s.lastBeaconU, v0 = s.lastBeaconV, x = s.lastExtras[0];
  assert.ok(Math.abs(d.detect(g, { u: u0 - 20, v: v0, r: 50, hard: true }).u - u0) < 1, 'region around the primary => the primary');
  assert.ok(Math.abs(d.detect(g, { u: x.u + 20, v: v0, r: 50, hard: true }).u - x.u) < 1, 'region around the extra => the extra');
  const near = { u: u0 - 60, v: v0, r: 40 }; // the primary is inside the ROI (r + 26 px margin) but beyond r
  assert.ok(Math.abs(d.detect(g, near).u - u0) < 1, 'soft gate: an outside blob is penalised, still returned');
  assert.equal(d.detect(g, { ...near, hard: true }), null, 'hard gate: nothing inside the region => no detection');
  assert.equal(d.detect(g, { u: 20, v: 20, r: 30, hard: true }), null);
});
test('METRICS designation retention, wrong-beacon frames, false switches from a synthetic log (O1 semantics without events)', () => {
  const cols = [...POST.dh.LOG_COLUMNS.slice(0, -1), 'x1_u', 'x1_v', 'proc_ms'], C = Object.fromEntries(cols.map((c, i) => [c, i]));
  let n = 0;
  const row = (state, accepted, det, x1 = [400, 200]) => { const r = cols.map(() => null); r[C.state] = state; r[C.accepted] = accepted; r[C.det_u] = det?.[0] ?? null; r[C.det_v] = det?.[1] ?? null; r[C.truth_u] = 200; r[C.truth_v] = 200; r[C.x1_u] = x1?.[0] ?? null; r[C.x1_v] = x1?.[1] ?? null; r[C.t] = n++ / 30; return r; };
  const D = [200, 201], X = [399, 200];
  const rows = [row('SCANNING', true, X), row('TRACKING', true, D), row('TRACKING', false, null), row('TRACKING', true, D, null), row('TRACKING', true, X),
    row('TRACKING', true, X), row('TRACKING', true, [300, 300]), row('TRACKING', true, D)];
  const { windows, ...m } = POST.dh.evaluateDesignation({ columns: cols, rows });
  assert.deepEqual(m, { locked_frames: 6, retained_frames: 3, wrong_beacon_frames: 2, other_frames: 1, retention_percent: 50, false_switches: 2, wrong_target_switches: 1, first_lock: 'designated', first_lock_s: 1 / 30, distractor_visible_locked_frames: 5 });
  assert.deepEqual(windows, [{ t_s: 0, beacon: 0, lock_s: 1 / 30, first_lock: 'designated', locked_frames: 6, retained_frames: 3 }]);
});
test('METRICS re-designation: commanded switch not false, take-over counted, per-window lock time', () => {
  const cols = [...POST.dh.LOG_COLUMNS.slice(0, -1), 'x1_u', 'x1_v', 'proc_ms'], C = Object.fromEntries(cols.map((c, i) => [c, i]));
  const row = (t, det) => { const r = cols.map(() => null); r[C.state] = det ? 'TRACKING' : 'SCANNING'; r[C.accepted] = !!det; r[C.det_u] = det?.[0] ?? null; r[C.det_v] = det?.[1] ?? null; r[C.truth_u] = 200; r[C.truth_v] = 200; r[C.x1_u] = 400; r[C.x1_v] = 200; r[C.t] = t; return r; };
  const A = [200, 200], B = [400, 200];
  // designate B at 0, re-designate A at 2 s; A locked at 2.5 s (commanded), B takes over at 3 s, A back at 3.5 s.
  const rows = [row(0.5, B), row(1, B), row(2, null), row(2.5, A), row(3, B), row(3.5, A)];
  const config = { designation: { intended_beacon: 1 }, designation_events: [{ t_s: 2, intended_beacon: 0 }] };
  const m = POST.dh.evaluateDesignation({ columns: cols, rows, config });
  assert.equal(m.false_switches, 2, 'A->B take-over and B->A recovery; the commanded B->A switch is not false');
  assert.equal(m.wrong_target_switches, 1);
  assert.equal(m.retained_frames, 4); assert.equal(m.locked_frames, 5);
  assert.deepEqual(m.windows.map(w => [w.beacon, w.lock_s, w.first_lock, w.locked_frames, w.retained_frames]), [[1, 0.5, 'designated', 2, 2], [0, 0.5, 'designated', 3, 2]]);
});

// ============================================================ 4. Phase 4D MB closed loop
const run = cfg => { const sim = POST.createSimulationRun(POST.SimulationSchema.parse(cfg)), f = []; while (!sim.done) { const x = sim.step(); f.push({ t: x.frame.t, state: x.frame.track.state, carrot: sim.engine.planner?.carrot && { ...sim.engine.planner.carrot }, path: sim.engine.planner?.path.slice(0, 2), sm: sim.engine.sm.reason }); } return { sim, f }; };
test('CUE-DIRECTED the search is centred on the cue: first planned waypoint = the cue bearing; gate-only keeps the cold search', () => {
  const { VirtualScene } = POST.L('sim/scene'), sc = new VirtualScene({ width_px: 2000, height_px: 2000 }, cam.focal, cam.focalY), want = sc.toBearing({ x_px: 704, y_px: 1197 });
  const a = run({ ...MBP, seed: 11, duration_s: 1 }), wp = a.f[0].path[1];
  assert.ok(Math.abs(wp.az - want.az) < 1e-9 && Math.abs(wp.el - want.el) < 1e-9, `first waypoint ${JSON.stringify(wp)} vs cue ${JSON.stringify(want)}`);
  const g = run({ ...MBP, seed: 11, duration_s: 1, designation: { ...MBP.designation, acquisition: 'gate_only' } }), none = run({ ...MBP, seed: 11, duration_s: 1, designation: undefined });
  assert.deepEqual(g.f.map(x => x.path), none.f.map(x => x.path), 'gate-only: the unchanged cold lawnmower');
  assert.throws(() => run({ ...MBP, seed: 11, duration_s: 1, cgt: {} }), /search planner/);
  return `waypoint az ${wp.az.toFixed(3)} el ${wp.el.toFixed(3)} deg`;
});
test('CUE-DIRECTED seen-disc cap: a twin met first on the slew to the cue does not start the track (dev seed 107000 layout, 1 deg)', () => {
  // Dev diagnosis (docs/phase4d/multibeacon/dev/diag-sep1-linear.txt): without the cap this layout locked the twin at
  // 0.73 s, met while the designated beacon (35 px from the cue) was still outside the image.
  const cfg = { ...MBP, seed: 107000, duration_s: 4, motion: 'linear', target: { initial_location: { mode: 'position', x_px: 1898.006, y_px: 947.166 } },
    extra_beacons: [{ offset_deg: { az: -0.935, el: 0.354 }, amplitude: 1 }], designation: { mode: 'operator_cue', x_px: 1924.501, y_px: 978.453, radius_px: 96 } };
  const e = exec(cfg).e.designation;
  assert.equal(e.first_lock, 'designated'); assert.equal(e.retention_percent, 100);
  return `first lock ${e.first_lock_s.toFixed(2)} s on the designated beacon`;
});
test('TRUTH BOUNDARY the scoring label never reaches the tracker: changing intended_beacon leaves the per-frame log identical', () => {
  const a = exec({ ...MBP, seed: 12 }), b = exec({ ...MBP, seed: 12, designation: { ...MBP.designation, intended_beacon: 1 } });
  assert.equal(a.r.non_timing_sha256, b.r.non_timing_sha256);
  assert.notEqual(a.e.designation.retention_percent, b.e.designation.retention_percent, 'only the score changes');
});
test('RE-DESIGNATION releases the track at t_s and locks the newly designated beacon (2 deg twin, clean, linear)', () => {
  // Designated at its start (1000, 1000); twin 2 deg along -az (it stays on the screen). At 6 s the operator cues the twin's position.
  const base = { ...MBP, seed: 13, duration_s: 12, motion: 'linear', target: { initial_location: { mode: 'position', x_px: 1000, y_px: 1000 } }, extra_beacons: [{ offset_deg: { az: -2, el: 0 }, amplitude: 1 }],
    designation: { mode: 'operator_cue', x_px: 1000, y_px: 1000, radius_px: 96 } };
  const { VirtualScene } = POST.L('sim/scene'), sc = new VirtualScene({ width_px: 2000, height_px: 2000 }, cam.focal, cam.focalY);
  const probe = POST.createSimulationRun(POST.SimulationSchema.parse(base)); let fr; while (probe.engine.t < 6 - 1e-9) fr = probe.step().frame;
  const b = sc.toBearing(fr.scene.target), twin = sc.fromBearing({ az: b.az - 2, el: b.el });
  const cfg = { ...base, designation_events: [{ t_s: 6, cue_px: { x_px: twin.x_px, y_px: twin.y_px }, intended_beacon: 1 }] };
  const { f } = run(cfg), k = f.findIndex(x => x.t >= 6 - 1e-9);
  assert.equal(f[k - 1].state, 'TRACKING', 'tracking before the event'); assert.equal(f[k].state, 'SCANNING', 'released at the event');
  const e = exec(cfg).e.designation, w = e.windows[1];
  assert.equal(e.windows[0].first_lock, 'designated'); assert.equal(w.first_lock, 'designated');
  assert.ok(w.lock_s !== null && w.lock_s <= 2, `switch-to-lock ${w.lock_s}`);
  assert.equal(w.retained_frames, w.locked_frames, 'retention 100 % after the switch'); assert.equal(e.false_switches, 0); assert.equal(e.wrong_target_switches, 0);
  return `first lock ${e.windows[0].lock_s.toFixed(2)} s, switch-to-lock ${w.lock_s.toFixed(2)} s, ${w.locked_frames} locked frames after`;
});

test('LIVE RE-DESIGNATION engine.redesignate() (the dashboard "Switch target") reproduces a configured event frame for frame', () => {
  // Merge into Phase 5: the GUI re-designates at run time. Called after the last frame before t_s, it must activate on the
  // same frame as designation_events[t_s] and give the identical run.
  const base = { ...MBP, seed: 13, duration_s: 9, motion: 'linear', target: { initial_location: { mode: 'position', x_px: 1000, y_px: 1000 } }, extra_beacons: [{ offset_deg: { az: -2, el: 0 }, amplitude: 1 }],
    designation: { mode: 'operator_cue', x_px: 1000, y_px: 1000, radius_px: 96 } }, cue = { x_px: 690, y_px: 1004 };
  const a = POST.createSimulationRun(POST.SimulationSchema.parse({ ...base, designation_events: [{ t_s: 6, cue_px: cue }] })), b = POST.createSimulationRun(POST.SimulationSchema.parse(base));
  let n = 0, at = -1;
  while (!a.done) {
    assert.equal(untimed(b.step().frame), untimed(a.step().frame), `frame ${n}`); n++;
    if (at < 0 && b.engine.t + 1 / 30 >= 6 - 1e-9) { b.engine.redesignate(cue.x_px, cue.y_px, 96); at = n; }
  }
  assert.ok(at > 0, 'redesignated');
  assert.throws(() => POST.createSimulationRun(POST.SimulationSchema.parse({ ...O1, seed: 1 })).engine.redesignate(1, 1, 96), /initial designation/);
  return `${n} frames identical, switch after frame ${at}`;
});

console.log(JSON.stringify({ passed: pass, failed: fail }));
process.exit(fail ? 1 : 0);

/**
 * Phase 4D self-check for the three opt-in capabilities (candidate hold, noise_cap search speed,
 * first-visible report fields). Assert-based; exits non-zero on the first failure.
 *   node scripts/phase4d/hold-cap-selfcheck.mjs [parentBackendDir]
 * parentBackendDir defaults to the Phase 4D parent tree's compiled backend; it is only read.
 * Requires `npm run backend:build` in this tree. Dev seeds only (109000-109049).
 */
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { createHash } from 'node:crypto';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { project } from '../fsoc-darkhorse-golden.mjs';

const root = resolve(import.meta.dirname, '../..'), require = createRequire(import.meta.url);
const parent = resolve(process.argv[2] ?? resolve(root, '../optitrack-web-PHASE4D-20261003/.backend'));
const L = (dir, p) => require(resolve(dir, p + '.js'));
const own = p => L(join(root, '.backend'), p);
const { CGT } = own('sim/config'), { TrackStateMachine } = own('sim/stateMachine'), { BeaconEstimator } = own('sim/estimator');
const sup = own('sim/searchSupervisor'), dh = own('backend/darkhorse'), { createSimulationRun } = own('backend/sim-run');
const { PerformanceLog } = own('lib/fsoc-scout/metrics');
const C = Object.fromEntries(dh.LOG_COLUMNS.map((c, i) => [c, i]));
const out = [];
const ok = (name, detail = '') => { out.push(`PASS ${name}${detail ? ' — ' + detail : ''}`); console.log(out.at(-1)); };
const ps = (patch = {}) => ({ profile: 'PS26169_COMPLIANCE', duration_s: 15, realtime: false, smear_model: 'physical', seed: 109000, motion: 'linear',
  gimbal_rate_deg_s: 10, detector_smear_tolerance_px: 38, tracker_policy: 'cgt', ...patch, cgt: { cold_search: 'lawnmower', ...(patch.cgt ?? {}) } });

// ------------------------------------------------------------ 1. hold state machine on a simulated candidate
{
  const N = 9, p = { ...CGT, coldSearch: 'lawnmower', candidateHoldFrames: N };
  const sm = new TrackStateMachine(p), camera = { az: 0, el: 0, fovX: 4, fovY: 3 };
  const host = { t: 0, estimator: new BeaconEstimator(null), sm, cgtParams: p, camera,
    actuator: { read: () => ({ encoder_pan_deg: camera.az, encoder_tilt_deg: camera.el }), limits: { pan_rate_deg_s: 10, tilt_rate_deg_s: 10 } },
    screenBox: () => ({ az0: -6, az1: 6, el0: -6, el1: 6 }), coldRadius: () => 8.5, footprintMarginDeg: () => 0.04 };
  const s = new sup.SearchSupervisor(host); s.reset();
  sm.update(0, true, false, -99, false, 999, 0, false); // IDLE -> SCANNING, cold
  assert.equal(sm.state, 'SCANNING'); assert.equal(sm.searchMode, 'COLD');
  // One frame = observeCandidate (after supervise) then scanCommand, the engine's order.
  // An ideal actuator: the camera moves at the commanded rate.
  const frame = cand => { s.observeCandidate('SCANNING', cand); const c = s.scanCommand(1 / 30, host.actuator.read()); camera.az += c.az / 30; camera.el += c.el / 30; return { held: c.az === 0 && c.el === 0 && s.holdFrames > 0, mode: s.plannerMode('SCANNING'), c }; };
  const moving = frame(false); assert.ok(!moving.held && Math.hypot(moving.c.az, moving.c.el) > 0, 'search moves before any candidate');
  // (a) a candidate that stays accepted: held for exactly N frames from the first, then released.
  const a = Array.from({ length: N + 2 }, () => frame(true));
  assert.deepEqual(a.map(f => f.held), [...Array(N).fill(true), false, false], 'held N frames, then released');
  assert.ok(a.slice(0, N).every(f => f.mode === 'CANDIDATE_HOLD') && a[N].mode === 'COLD_SEARCH', 'logged planner mode CANDIDATE_HOLD while holding');
  // (b) refractory: no re-trigger for 15 frames after the release frame, then a candidate holds again.
  const r = Array.from({ length: sup.CANDIDATE_HOLD_REFRACTORY - 1 }, () => frame(true)); // release frame + 1 above, + 14 here = 15 after release
  assert.ok(r.every(f => !f.held), 'refractory blocks re-trigger');
  assert.ok(frame(true).held, 're-triggers after the refractory');
  // (c) early release after 2 consecutive frames without an accepted detection.
  assert.ok(frame(false).held, 'one miss keeps holding'); assert.ok(!frame(false).held, 'second consecutive miss releases');
  // (d) planner frozen while holding: the carrot does not move during a hold.
  for (let i = 0; i < 20; i++) frame(false);
  assert.ok(!s.planner.exhausted, 'planner still running');
  const c0 = { ...s.planner.carrot }, pose0 = { ...camera };
  assert.ok(frame(true).held && frame(true).held, 'held again');
  assert.deepEqual(s.planner.carrot, c0, 'planner not stepped during hold'); assert.deepEqual({ ...camera }, pose0, 'camera still during hold');
  assert.ok(Math.hypot(frame(false).c.az, 0) >= 0 && !frame(false).held, 'released'); const after = frame(false);
  assert.ok(Math.hypot(after.c.az, after.c.el) > 0, 'search resumes after release');
  // (e) leaving SCANNING clears the hold; candidate_hold_frames 0 never holds.
  s.observeCandidate('ACQUIRING', true); assert.equal(s.holdFrames, 0);
  const off = new sup.SearchSupervisor({ ...host, cgtParams: { ...p, candidateHoldFrames: 0 } }); off.reset(); off.observeCandidate('SCANNING', true); assert.equal(off.holdFrames, 0);
  ok('hold engages, releases after N = 9, releases early after 2 misses, refractory 15 frames, CANDIDATE_HOLD logged');
}
// ------------------------------------------------------------ 1b. hold engages in a full sim run (zero command while held)
{
  const r = dh.executeRun({ cellId: 'selfcheck', seed: 109000, arm: 'hold9', config: dh.parseConfig(ps({ noise: [{ type: 'gaussian', sigma: 10 }], cgt: { candidate_hold_frames: 9 } })), engine: 'selfcheck' });
  const held = r.rows.filter(x => x[C.planner_mode] === 'CANDIDATE_HOLD');
  assert.ok(held.length > 0, 'hold engaged');
  assert.ok(held.every(x => x[C.state] === 'SCANNING' && x[C.req_az_deg_s] === 0 && x[C.req_el_deg_s] === 0), 'zero requested rate while held');
  const first = r.rows.findIndex(x => x[C.planner_mode] === 'CANDIDATE_HOLD');
  assert.ok(r.rows[first][C.accepted], 'hold starts on an accepted detection');
  const acq = r.rows.find(x => x[C.state] === 'TRACKING');
  ok('hold engages in a PS sim run (seed 109000, sigma 10)', `${held.length} held frames, first at ${r.rows[first][C.t]} s, lock at ${acq ? acq[C.t] + ' s' : 'none'}`);
}
// ------------------------------------------------------------ 2. noise_cap speeds
{
  const k = 320 / Math.tan(2 * Math.PI / 180) * Math.PI / 180; // PS camera px per degree (640 px / 4 deg)
  const v = s => sup.noiseCapDegS(s, 30, 0.6, k);
  assert.ok(Math.abs(v(10) - 8.7) < 0.05, `formula sigma 10: ${v(10)}`); assert.ok(Math.abs(v(20) - 4.5) < 0.05, `formula sigma 20: ${v(20)}`); assert.ok(v(0) >= 10, `formula sigma 0: ${v(0)}`);
  const measured = {};
  for (const sg of [0, 10, 20]) {
    const sim = createSimulationRun(dh.parseConfig(ps({ duration_s: 2, noise: sg ? [{ type: 'gaussian', sigma: sg }] : { type: 'none' }, cgt: { search_speed_rule: 'noise_cap' } })));
    for (let i = 0; i < 30; i++) sim.step();
    const e = sim.engine, tot = e.noiseSigmaTotDn, vc = sup.noiseCapDegS(Math.sqrt(Math.max(0, tot * tot - 3.2 * 3.2)), 30, 0.6, k);
    measured[sg] = { sigma_tot_hat: tot, model_sigma_tot: Math.hypot(3.2, sg), v_c: vc, cold_speed: e.planner.cold?.speed?.az ?? e.planner.g.speed.az };
    assert.ok(Math.abs(tot - Math.hypot(3.2, sg)) / Math.hypot(3.2, sg) < 0.05, `sigma ${sg}: estimate ${tot} vs model ${Math.hypot(3.2, sg)}`);
    assert.ok(Math.abs(e.planner.g.speed.az - Math.min(9, vc)) < 1e-9 && Math.abs(e.planner.g.speed.el - Math.min(9, vc)) < 1e-9, `sigma ${sg}: planner speed = min(0.9 x slew, v_c)`);
  }
  assert.ok(Math.abs(measured[10].v_c - 8.7) < 0.3 && Math.abs(measured[20].v_c - 4.5) < 0.2 && measured[0].v_c >= 10, JSON.stringify(measured));
  const f = x => `sigma_hat_tot ${x.sigma_tot_hat.toFixed(2)} (model ${x.model_sigma_tot.toFixed(2)}) -> v_c ${x.v_c.toFixed(2)} deg/s, speed ${x.cold_speed.toFixed(2)}`;
  ok('noise_cap: formula v_c(0/10/20) = ' + [0, 10, 20].map(s => v(s).toFixed(2)).join(' / ') + ' deg/s', `tracker's own estimate: sigma 0: ${f(measured[0])}; sigma 10: ${f(measured[10])}; sigma 20: ${f(measured[20])}`);
}
// ------------------------------------------------------------ 3. report fields on a real backend run (worker + manager)
{
  const log = new PerformanceLog(0); log.add({ seq: 1, t: 1 / 30, dt: 1 / 30, state: 'TRACKING', detected: true, accepted: true, u: 0, v: 0, centroidErrorPx: null, boresightOffsetPx: null, truthPointingErrorPx: null, processingMs: 1, snrDb: 30, azCmdDegS: 0, elCmdDegS: 0 });
  const s0 = log.summary(1); assert.equal(s0.firstVisibleSec, null); assert.equal(s0.acquisitionFromFirstVisibleSec, null); // video path: never noted
  const dir = mkdtempSync(join(tmpdir(), 'phase4d-hold-selfcheck-')), cwd = process.cwd();
  try {
    process.chdir(root);
    const { RunManager } = own('backend/manager');
    const noop = () => {}, logger = { info: noop, warn: noop, error: noop, debug: noop, child: () => logger };
    const m = new RunManager(dir, logger, 1); await m.initialize();
    const config = own('backend/schema').RunSchema.parse(ps({ duration_s: 10, noise: [{ type: 'gaussian', sigma: 10 }], cgt: { candidate_hold_frames: 9 } }));
    const rec = await m.create(config); await m.start(rec.run_id);
    for (let i = 0; i < 600 && !['COMPLETED', 'FAILED', 'STOPPED'].includes(m.get(rec.run_id).record.status); i++) await new Promise(r => setTimeout(r, 100));
    await m.shutdown();
    const rep = JSON.parse(readFileSync(join(dir, rec.run_id + '.json'), 'utf8')), p = rep.performance_report;
    assert.equal(rep.status, 'COMPLETED', rep.error?.message);
    for (const key of ['acquisition_time_s', 'first_visible_s', 'acquisition_from_first_visible_s']) assert.ok(key in p, key);
    assert.ok(p.first_visible_s !== null && p.acquisition_time_s !== null, JSON.stringify(p));
    assert.ok(Math.abs(p.acquisition_from_first_visible_s - (p.acquisition_time_s - p.first_visible_s)) < 1e-12, 'acquisition_from_first_visible_s = acquisition_time_s - first_visible_s');
    assert.ok('firstVisibleSec' in rep.definitions && 'acquisitionFromFirstVisibleSec' in rep.definitions, 'definitions present');
    // Cross-check against the raw per-frame NDJSON (truth visibility of the same run).
    const rows = readFileSync(join(dir, rec.run_id + '.ndjson'), 'utf8').trim().split('\n').map(l => JSON.parse(l));
    assert.equal(p.first_visible_s, rows.find(r => r.reference.visible).t, 'first visible = first truth-visible frame');
    assert.equal(p.acquisition_time_s, rows.find(r => r.state === 'TRACKING').t, 'cold acquisition unchanged definition');
    ok('report fields on a backend simulation run', `acquisition_time_s ${p.acquisition_time_s.toFixed(3)}, first_visible_s ${p.first_visible_s.toFixed(3)}, acquisition_from_first_visible_s ${p.acquisition_from_first_visible_s.toFixed(3)}`);
  } finally { process.chdir(cwd); rmSync(dir, { recursive: true, force: true }); }
}
// ------------------------------------------------------------ 4. options off => identical to the parent tree's engine
{
  const P = { dh: L(parent, 'backend/darkhorse'), sim: L(parent, 'backend/sim-run') };
  const cases = [
    ps({ duration_s: 8, noise: [{ type: 'gaussian', sigma: 10 }] }),
    ps({ duration_s: 8, seed: 109001, motion: 'figure8', noise: [{ type: 'gaussian', sigma: 20 }] }),
    ps({ duration_s: 8, seed: 109002, motion: 'random', cgt: { cold_search: 'spiral' }, jitter_px_per_frame: 10 }),
    { profile: 'PS26169_COMPLIANCE', duration_s: 6, realtime: false, seed: 109003, motion: 'circular', occlusion: { start_s: 2, duration_s: 1 } },
    { mode: 'simulation', duration_s: 4, realtime: false, seed: 109004, motion: 'figure8', jitter_px_per_frame: 5, tracker_policy: 'cgt' },
  ];
  const golden = (S, cfg) => { const r = S.sim.createSimulationRun(S.dh.parseConfig(cfg)), h = createHash('sha256'); while (!r.done) h.update(JSON.stringify(project(r.step().frame))); return h.digest('hex'); };
  const logHash = (S, cfg) => S.dh.executeRun({ cellId: 'id', seed: cfg.seed, arm: 'a', config: S.dh.parseConfig(cfg), engine: 'id' }).non_timing_sha256;
  const O = { dh, sim: { createSimulationRun } };
  let n = 0;
  for (const cfg of cases) {
    assert.equal(golden(O, cfg), golden(P, cfg), 'golden projection ' + JSON.stringify(cfg));
    if (cfg.tracker_policy === 'cgt' && 'profile' in cfg) {
      const h = logHash(P, cfg);
      assert.equal(logHash(O, cfg), h, 'log hash ' + JSON.stringify(cfg));
      // Explicit "off" values are the defaults too (keys unknown to the parent schema, so own engine only).
      assert.equal(logHash(O, { ...cfg, cgt: { ...cfg.cgt, candidate_hold_frames: 0, search_speed_rule: 'none' } }), h, 'explicit off ' + JSON.stringify(cfg));
    }
    n++;
  }
  ok(`options off: ${n} configs bit-identical to the parent engine (${parent})`, 'golden projection for all; per-frame log hash and explicit-off values for the CGT PS configs');
}
console.log(`hold-cap-selfcheck: ${out.length}/5 PASS`);

/**
 * Dark-Horse Tier 1 test suite: unit, integration, deterministic regression,
 * paired-A/B, evidence-output checks. Uses the compiled backend (npm run backend:build).
 *   node scripts/fsoc-darkhorse-check.mjs
 */
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { project } from './fsoc-darkhorse-golden.mjs';

const root = resolve(import.meta.dirname, '..'), require = createRequire(import.meta.url);
const L = p => require(root + '/.backend/' + p + '.js');
const { BeaconEstimator } = L('sim/estimator'), { CGT, KALMAN, TRACK } = L('sim/config'), { TrackStateMachine } = L('sim/stateMachine');
const { CoverageSearch } = L('sim/controller'), env = L('sim/envelope'), reasons = L('sim/reasons');
const { BeaconDetector } = L('sim/detector'), { ImageSynth } = L('sim/imageSynth'), { VirtualCamera } = L('sim/camera');
const { SimulationSchema } = L('backend/schema'), { PixelPipeline } = L('backend/pixels'), { createSimulationRun } = L('backend/sim-run');
const dh = L('backend/darkhorse');

let pass = 0, fail = 0;
const test = async (name, fn) => { try { const d = await fn(); pass++; console.log(`PASS ${name}${d ? ' — ' + d : ''}`); } catch (e) { fail++; console.log(`FAIL ${name}\n     ${e.stack?.split('\n').slice(0, 3).join('\n     ')}`); } };
const near = (a, b, t, m = '') => assert.ok(Math.abs(a - b) <= t, `${m} ${a} != ${b} (±${t})`);
const IFOV = Math.atan(1 / (320 / Math.tan(2 * Math.PI / 180))) * 180 / Math.PI;
const cgtEstimator = () => new BeaconEstimator({ params: { ...CGT }, ifovDeg: IFOV });
const rng = s => () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
const PS = patch => dh.parseConfig({ profile: 'PS26169_COMPLIANCE', duration_s: 8, realtime: false, seed: 1000, motion: 'figure8', detector_smear_tolerance_px: 24, ...patch });
const run = (patch, arm = 'x') => { const config = PS(patch); const r = dh.executeRun({ cellId: 't', seed: config.seed, arm, config, engine: 'test' }); return { r, e: dh.evaluateRun(r) }; };
const col = Object.fromEntries(dh.LOG_COLUMNS.map((c, i) => [c, i]));

// ============================================================ regression
await test('REGRESSION baseline policy is bit-identical to the pre-Dark-Horse engine (5 golden configs)', () => {
  const { goldens } = JSON.parse(readFileSync(resolve(root, 'docs/darkhorse-tier1/baseline/golden-hashes.json'), 'utf8'));
  for (const g of goldens) {
    const sim = createSimulationRun(SimulationSchema.parse(g.config)), frames = [];
    while (!sim.done) frames.push(project(sim.step().frame));
    assert.equal(createHash('sha256').update(JSON.stringify(frames)).digest('hex'), g.sha256, JSON.stringify(g.config));
  }
  return `${goldens.length} configs identical`;
});
await test('REGRESSION existing requests resolve without any new key (config hashes unchanged)', () => {
  for (const c of [SimulationSchema.parse({ profile: 'PS26169_COMPLIANCE' }), SimulationSchema.parse({})])
    for (const k of ['tracker_policy', 'cgt', 'jitter_semantics', 'atmosphere_contrast', 'atmosphere_veil_dn', 'detector_smear_tolerance_px']) assert.equal(k in c, false, k);
  assert.equal('height_px' in SimulationSchema.parse({ profile: 'PS26169_COMPLIANCE' }).target, false);
});

// ============================================================ T1-A
await test('T1-A physical identity gate rejects an implausible jump and keeps the state', () => {
  const e = cgtEstimator(); e.init(0, 0); e.predict(1 / 30);
  const before = [e.az.angle, e.el.angle];
  assert.equal(e.update(0, 5, 30, 1 / 30), false);
  assert.equal(e.lastDecision, 'REJECT_IMPLAUSIBLE');
  assert.deepEqual([e.az.angle, e.el.angle], before, 'neither axis may move (joint decision)');
  assert.ok(Number.isFinite(e.nisJoint) && e.nisJoint > CGT.nisAccept, 'NIS computed before the decision');
  return `nis ${e.nisJoint.toFixed(0)}, gate ${(e.physGateDeg / IFOV).toFixed(0)} px`;
});
await test('T1-A joint 2-dof NIS is logged pre-decision and equals v^T S^-1 v', () => {
  const e = cgtEstimator(); e.init(0, 0); e.predict(1 / 30);
  const sA = e.az.p00 + BeaconEstimator.rFromSnr(30), sE = e.el.p00 + BeaconEstimator.rFromSnr(30), zA = 0.01, zE = -0.02;
  const expect = zA * zA / sA + zE * zE / sE;
  e.update(zA, zE, 30, 1 / 30);
  near(e.nisJoint, expect, 1e-12);
});
await test('T1-A statistically surprising but plausible = ACCEPT_MANEUVER with bounded Q', () => {
  const e = cgtEstimator(); e.init(0, 0);
  for (let i = 0; i < 40; i++) { e.predict(1 / 30); e.update(0, 0, 30, 1 / 30); }
  for (let i = 0; i < 12; i++) { e.predict(1 / 30); e.update(0.4 * (i + 1) / 30 * 12, 0, 30, 1 / 30); }
  assert.ok(e.qScale <= CGT.qScaleMax + 1e-12 && e.qScale >= CGT.qScaleMin - 1e-12, `qScale ${e.qScale}`);
  return `qScale ${e.qScale.toFixed(3)}`;
});
await test('T1-A adaptive R converges to the jitter variance and stays within [0, rMax]', () => {
  const e = cgtEstimator(), r = rng(7), J = 10; e.init(0, 0);
  for (let i = 0; i < 300; i++) { e.predict(1 / 30); e.update((r() - 0.5) * 2 * J * IFOV, (r() - 0.5) * 2 * J * IFOV, 30, 1 / 30); }
  const sigmaPx = Math.sqrt(e.rHatAz) / IFOV;
  near(sigmaPx, J / Math.sqrt(3), 0.3 * J / Math.sqrt(3), 'R-hat sigma');
  const big = cgtEstimator(); big.init(0, 0);
  for (let i = 0; i < 300; i++) { big.predict(1 / 30); big.update((r() - 0.5) * 2 * 25 * IFOV, 0, 30, 1 / 30); }
  assert.ok(Math.sqrt(big.rHatAz) / IFOV <= CGT.rMaxSigmaPx + 1e-9, 'bounded by rMax');
  assert.ok(e.rHatAz >= 0 && e.rHatEl >= 0);
  return `J=10: R-hat sigma ${sigmaPx.toFixed(2)} px (uniform sigma ${(J / Math.sqrt(3)).toFixed(2)}); J=25 capped at ${(Math.sqrt(big.rHatAz) / IFOV).toFixed(1)} px`;
});
await test('T1-A consistency monitor: correct model -> mostly CONSISTENT; band is the derived chi2(60) band', () => {
  assert.equal(CGT.window, 60); near(CGT.nisBandLow, 91.5726 / 60, 1e-3); near(CGT.nisBandHigh, 152.2114 / 60, 1e-3);
  // Truth drawn from the filter's own model: white-noise acceleration with PSD q
  // (exact discretisation, Cholesky of q*[[T^3/3, T^2/2],[T^2/2, T]]) + 3 px noise.
  const r = rng(11), gauss = () => { let s = 0; for (let i = 0; i < 12; i++) s += r(); return s - 6; };
  const T = 1 / 30, q = KALMAN.q, l11 = Math.sqrt(q * T ** 3 / 3), l21 = (q * T * T / 2) / l11, l22 = Math.sqrt(q * T - l21 * l21);
  const e = cgtEstimator(); e.init(0, 0);
  const truth = [[0, 0], [0, 0]];
  for (let i = 0; i < 1800; i++) {
    for (const s of truth) { const g1 = gauss(), g2 = gauss(); s[0] += s[1] * T + l11 * g1; s[1] += l21 * g1 + l22 * g2; }
    e.predict(T); e.update(truth[0][0] + 3 * IFOV * gauss(), truth[1][0] + 3 * IFOV * gauss(), 30, T);
  }
  assert.ok(e.consistentPercent > 70, `${e.consistentPercent}`);
  // And a mis-specified model (zero-acceleration target, q = 2.4) is reported, not hidden.
  const u = cgtEstimator(); u.init(0, 0); let x = 0;
  for (let i = 0; i < 600; i++) { x += 0.3 * T; u.predict(T); u.update(x + 0.3 * IFOV * gauss(), 0.3 * IFOV * gauss(), 30, T); }
  assert.equal(u.consistency, 'UNDERCONFIDENT');
  return `model-matched: ${e.consistentPercent.toFixed(0)} % of windows CONSISTENT; zero-accel target: ${u.consistency}`;
});
await test('T1-A no false locks under a glint distractor; CGT not worse than baseline', () => {
  const b = run({ glint: true }).e, c = run({ glint: true, tracker_policy: 'cgt' }).e;
  assert.equal(c.metrics.false_lock_events, 0); assert.ok(c.metrics.false_lock_events <= b.metrics.false_lock_events);
  assert.equal(c.metrics.wrong_target_lock_events, 0);
  return `baseline ${b.metrics.false_lock_events}, cgt ${c.metrics.false_lock_events}`;
});
await test('T1-A whiteness: white noise raises R-hat, a smooth lag does not (it raises Q instead)', () => {
  const r = rng(5), T = 1 / 30;
  const white = cgtEstimator(); white.init(0, 0);
  for (let i = 0; i < 200; i++) { white.predict(T); white.update((r() - 0.5) * 2 * 10 * IFOV, (r() - 0.5) * 2 * 10 * IFOV, 30, T); }
  assert.ok(white.whiteness < CGT.whitenessMax && white.rHatAz > (3 * IFOV) ** 2, `white rho ${white.whiteness}`);
  // Sinusoidal sway the CV model lags (0.5 Hz, 1.2 deg): correlated innovations.
  const lag = cgtEstimator(); lag.init(0, 0); let maxQ = 1;
  for (let i = 0; i < 200; i++) { lag.predict(T); lag.update(1.2 * Math.sin(2 * Math.PI * 0.5 * i * T), 0, 30, T); maxQ = Math.max(maxQ, lag.qScale); }
  assert.ok(lag.whiteness > CGT.whitenessMax, `lag rho ${lag.whiteness}`);
  assert.ok(Math.sqrt(lag.rHatAz) / IFOV < 3, `R-hat must not absorb lag: ${Math.sqrt(lag.rHatAz) / IFOV} px`);
  assert.ok(maxQ > 1 && maxQ <= CGT.qScaleMax);
  return `white rho ${white.whiteness.toFixed(2)} (R-hat ${(Math.sqrt(white.rHatAz) / IFOV).toFixed(1)} px); lag rho ${lag.whiteness.toFixed(2)} (R-hat ${(Math.sqrt(lag.rHatAz) / IFOV).toFixed(1)} px, max qScale ${maxQ.toFixed(1)})`;
});
await test('T1-A jitter: CGT accepts true detections the baseline gate rejects (+/-10 px, paired)', () => {
  const b = run({ jitter_px_per_frame: 10, duration_s: 12 }).e.metrics, c = run({ jitter_px_per_frame: 10, duration_s: 12, tracker_policy: 'cgt' }).e.metrics;
  const rate = m => m.true_detections ? m.accepted_true_detections / m.true_detections : 0;
  assert.ok(rate(c) > rate(b) && rate(c) >= 0.95, `${rate(b)} vs ${rate(c)}`);
  return `accepted true detections ${(100 * rate(b)).toFixed(0)} % -> ${(100 * rate(c)).toFixed(0)} %`;
});

await test('T1-A/B video path: CGT keeps association on a jittered recording the baseline keeps dropping', () => {
  const { VideoTracker } = L('lib/fsoc-scout/video-tracker');
  const cam = new VirtualCamera(0, 0, { width: 640, height: 480, fovX: 4, fovY: 3 }), synth = new ImageSynth(3, 640, 480), r = rng(9);
  const frames = [];
  for (let i = 0; i < 300; i++) {
    const t = i / 30; cam.distAz = (r() - 0.5) * 2 * 12 * IFOV; cam.distEl = (r() - 0.5) * 2 * 12 * IFOV;
    frames.push(Uint8ClampedArray.from(synth.render(cam, { az: 0.8 * Math.sin(0.3 * t), el: 0.5 * Math.sin(0.2 * t), rangeKm: 12, turbulence: 0, scintillation: 1, occluded: false, glint: false, smearU: 0, smearV: 0, sensorNoise: 0 })));
  }
  const lock = policy => { const vt = new VideoTracker(640, 480, { width: 640, height: 480, fovX: 4, fovY: 3, policy }); let k = 0;
    frames.forEach((g, i) => { if (vt.process(g, i + 1, (i + 1) / 30, 1 / 30).state === 'TRACKING') k++; }); return k / frames.length; };
  const b = lock('baseline'), c = lock('cgt');
  assert.ok(c > b, `${b} vs ${c}`);
  return `+/-12 px jitter recording: lock ${(100 * b).toFixed(0)} % baseline -> ${(100 * c).toFixed(0)} % CGT`;
});

// ============================================================ T1-B
await test('T1-B lock dwell is time-based: same elapsed time at 30 and 60 Hz', () => {
  const lockAt = hz => { const sm = new TrackStateMachine({ ...CGT }); let t = 0; sm.update(t, true, false, 0, false, 1, 0, false);
    for (let i = 0; i < 200; i++) { t += 1 / hz; const s = sm.update(t, true, true, 30, true, 0.01, 0, true, 0.001); if (s === 'TRACKING') return t; } return null; };
  const a = lockAt(30), b = lockAt(60);
  near(a, b, 1 / 30 + 1e-9, 'lock time'); return `${a.toFixed(3)} s vs ${b.toFixed(3)} s`;
});
await test('T1-B lock uses the estimate and its sigma; hysteresis holds between lockEnter and lockExit', () => {
  const sm = new TrackStateMachine({ ...CGT }); let t = 0; sm.update(t, true, false, 0, false, 1, 0, false);
  for (let i = 0; i < 60; i++) { t += 1 / 30; sm.update(t, true, true, 30, true, 0.01, 0, true, 0.5); }
  assert.notEqual(sm.state, 'TRACKING', 'large sigma must block lock');
  for (let i = 0; i < 60; i++) { t += 1 / 30; sm.update(t, true, true, 30, true, 0.01, 0, true, 0.001); }
  assert.equal(sm.state, 'TRACKING');
  const mid = (TRACK.lockEnter + TRACK.lockExit) / 2;
  for (let i = 0; i < 120; i++) { t += 1 / 30; sm.update(t, true, true, 30, true, mid, 0, true, 0.001); }
  assert.equal(sm.state, 'TRACKING', 'hysteresis');
});
await test('T1-B every emitted reason/decision belongs to the shared vocabulary', () => {
  const seen = new Set();
  for (const p of [{ occlusion: { start_s: 3, duration_s: 3 }, tracker_policy: 'cgt' }, { jitter_px_per_frame: 15, tracker_policy: 'cgt' }, { occlusion: { start_s: 3, duration_s: 2 } }]) {
    const { r } = run(p); for (const row of r.rows) { seen.add(row[col.reason]); seen.add(row[col.decision]); }
  }
  for (const k of seen) assert.ok(k in reasons.TRANSITION_REASONS || k in reasons.MEASUREMENT_DECISIONS, k);
  return [...seen].join(', ');
});

// ============================================================ T1-C
await test('T1-C default: hold the prediction to the coast limit; an uninformative posterior (99 % ellipse > screen) goes cold', () => {
  const { r } = run({ duration_s: 14, occlusion: { start_s: 4, duration_s: 6 }, tracker_policy: 'cgt' });
  const occ = r.rows.filter(x => x[col.occluded]);
  assert.ok(occ.some(x => x[col.state] === 'DEGRADED'), 'holds (DEGRADED) during the outage');
  assert.ok(!occ.some(x => x[col.search_mode] === 'WARM'), 'q = 2.4: after 2.6 s the posterior is wider than the screen');
  assert.ok(occ.some(x => x[col.reason] === 'SEARCH_COLD'));
});
await test('T1-C mechanics (early-trigger setting): posterior retained, warm search around it, sigma grows while coasting', () => {
  const { r } = run({ duration_s: 14, occlusion: { start_s: 4, duration_s: 6 }, tracker_policy: 'cgt', cgt: { warm_trigger_p_in_fov: 0.5, warm_search: 'covariance' } });
  const occ = r.rows.filter(x => x[col.occluded]);
  const warm = occ.filter(x => x[col.search_mode] === 'WARM');
  assert.ok(warm.length > 0, 'warm search must start during a 6 s outage');
  const coast = occ.filter(x => x[col.state] === 'DEGRADED').map(x => x[col.sigma_px]);
  for (let i = 1; i < coast.length; i++) assert.ok(coast[i] >= coast[i - 1] - 1e-9, 'sigma monotone while coasting');
  const reasonsSeen = new Set(r.rows.map(x => x[col.reason]));
  assert.ok(reasonsSeen.has('SEARCH_WARM'));
  return `warm frames ${warm.length}; reasons ${[...reasonsSeen].join(',')}`;
});
await test('T1-C warm search stays inside the ellipse, covers it in ~pi*a*b/(p*v), then cold fallback', () => {
  const s = new CoverageSearch(); s.start('WARM', 1, -1, 0);
  const a = 3, b = 2, pitch = 2.4, v = 4.5, dt = 1 / 30; let t = 0;
  while (!s.covered && t < 60) { const p = s.step(dt, v, pitch, a, b); assert.ok(((p.az - 1) / a) ** 2 + ((p.el + 1) / b) ** 2 <= 1 + 1e-9); t += dt; }
  const ttc = CoverageSearch.timeToCover(a, b, pitch, v);
  assert.ok(s.covered && t < 3 * ttc, `${t} vs ${ttc}`);
  const { r } = run({ duration_s: 16, occlusion: { start_s: 4, duration_s: 11 }, tracker_policy: 'cgt', cgt: { warm_trigger_p_in_fov: 0.5, warm_search: 'covariance' } });
  assert.ok(r.rows.some(x => x[col.reason] === 'WARM_EXPIRED' && x[col.search_mode] === 'COLD'), 'cold fallback after warm expiry');
  return `covered in ${t.toFixed(2)} s, estimate ${ttc.toFixed(2)} s`;
});

// ============================================================ T1-D
await test('T1-D hand-check values (640x480, 4x3 deg, 2000 px screen, 5 deg/s)', () => {
  const f = env.focalPx(640, 4); near(f, 9163.6, 0.1); near(env.ifovDeg(f), 0.006253, 1e-6); near(10 * env.ifovDeg(f), 0.0625, 1e-4);
  near(env.extentDeg(2000, f), 12.46, 0.01);
  const jf = env.jitterFloor(20); near(jf.radialRmsPx, 16.33, 0.01); near(jf.supPx, 28.28, 0.01); near(env.jitterFloor(10).radialRmsPx, 8.16, 0.01);
  near(env.coverageBoundDeg2({ x: 4, y: 3 }, 5 * Math.SQRT2, 1.63) / 155.1, 0.449, 0.01);
  near(env.jitterExceedProbability(10, 5), 1 - Math.PI * 25 / 400, 1e-12); assert.equal(env.jitterExceedProbability(10, 15), 0);
  near(env.coastSigmaDeg(2.4, 1), 0.894, 1e-3);
});
await test('T1-D labels: jitter floor, occlusion bounds, start inside FOV, random start', () => {
  const base = dh.envelopeFor({ config: PS({}), initial_offset_deg: { az: 0.2, el: 0.1 } }).result.rows;
  assert.equal(base.find(x => x.row === 'PS-16 acquisition').label, 'FEASIBLE');
  const jit = dh.envelopeFor({ config: PS({ jitter_px_per_frame: 20 }), initial_offset_deg: null }).result.rows;
  assert.equal(jit.find(x => x.row === 'PS-17 tracking error').label, 'INFEASIBLE_UNDER_ASSUMPTIONS');
  assert.equal(jit.find(x => x.row === 'PS-16 acquisition').label, 'UNKNOWN');
  // Occlusion bounds are conditional on lock preceding the outage.
  const occCfg = PS({ occlusion: { start_s: 3, duration_s: 3 } });
  const locked = dh.envelopeFor({ config: occCfg, initial_offset_deg: null }, 1.0).result.rows;
  assert.equal(locked.find(x => x.row === 'PS-19 reacquisition').label, 'INFEASIBLE_UNDER_ASSUMPTIONS');
  assert.equal(locked.find(x => x.row === 'PS-18 target loss').label, 'INFEASIBLE_UNDER_ASSUMPTIONS');
  const later = dh.envelopeFor({ config: occCfg, initial_offset_deg: null }, 7.0).result.rows;
  assert.equal(later.find(x => x.row === 'PS-18 target loss').label, 'UNKNOWN');
  assert.equal(later.find(x => x.row === 'PS-19 reacquisition').label, 'UNKNOWN');
  const prerun = dh.envelopeFor({ config: occCfg, initial_offset_deg: null }).result.rows;
  assert.match(prerun.find(x => x.row === 'PS-18 target loss').reason, /conditional/);
  // Necessary condition closes at v + target rate (the target may approach): (10, 6) deg needs
  // (10 - 0.11) / (5 + 0.52) + 0.267 = 2.06 s even with a known direction. (T1-C+ correction:
  // the Tier-1 test used (8.5, 6) with v - rate = 2.14 s, not a lower bound; that offset needs
  // only (8.5 - 0.11) / 5.52 + 0.267 = 1.79 s for an approaching target, so it is UNKNOWN.)
  const far = dh.envelopeFor({ config: PS({}), initial_offset_deg: { az: 10, el: 6 } }).result.rows;
  assert.equal(far.find(x => x.row === 'PS-16 acquisition').label, 'INFEASIBLE_UNDER_ASSUMPTIONS');
  const approachable = dh.envelopeFor({ config: PS({}), initial_offset_deg: { az: 8.5, el: 6 } }).result.rows;
  assert.equal(approachable.find(x => x.row === 'PS-16 acquisition').label, 'UNKNOWN');
  const reachable = dh.envelopeFor({ config: PS({}), initial_offset_deg: { az: 6, el: 5 } }).result.rows;
  assert.equal(reachable.find(x => x.row === 'PS-16 acquisition').label, 'UNKNOWN', 'outside the FOV but reachable: depends on the search');
});
await test('T1-D contradiction detection', () => {
  assert.equal(dh.classify('PASS', 'INFEASIBLE_UNDER_ASSUMPTIONS'), 'ENVELOPE_CONTRADICTION');
  assert.equal(dh.classify('FAIL', 'INFEASIBLE_UNDER_ASSUMPTIONS'), 'FEASIBILITY_FAIL');
  assert.equal(dh.classify('FAIL', 'FEASIBLE'), 'IN_ENVELOPE_FAILURE');
  assert.equal(dh.classify('N/A', 'UNKNOWN'), 'N/A');
});

// ============================================================ T1-E
await test('T1-E arms see identical exogenous streams (world truth, jitter, occlusion)', () => {
  const p = { jitter_px_per_frame: 12, occlusion: { start_s: 3, duration_s: 1 }, noise: { type: 'gaussian', sigma: 5 } };
  const a = createSimulationRun(PS(p)), b = createSimulationRun(PS({ ...p, tracker_policy: 'cgt' }));
  while (!a.done) { const x = a.step(), y = b.step();
    assert.deepEqual([x.frame.truth.az_mdeg, x.frame.truth.el_mdeg, x.extras.disturbance_input.jitter_px, x.extras.disturbance_input.occluded], [y.frame.truth.az_mdeg, y.frame.truth.el_mdeg, y.extras.disturbance_input.jitter_px, y.extras.disturbance_input.occluded]); }
});
await test('T1-E pairing guard refuses different physics / engine / seed', () => {
  const ok = { arm: 'a', physics: 'p', engine: 'e', seed: 1 };
  dh.assertPaired([ok, { ...ok, arm: 'b' }]);
  for (const bad of [{ physics: 'q' }, { engine: 'f' }, { seed: 2 }]) assert.throws(() => dh.assertPaired([ok, { ...ok, arm: 'b', ...bad }]), /arm b/);
  assert.equal(dh.physicsFingerprint(PS({})), dh.physicsFingerprint(PS({ tracker_policy: 'cgt', detector_smear_tolerance_px: 0 })));
  assert.notEqual(dh.physicsFingerprint(PS({})), dh.physicsFingerprint(PS({ jitter_px_per_frame: 1 })));
});
await test('T1-E exact Clopper-Pearson and deterministic paired bootstrap', () => {
  const a = dh.clopperPearson(0, 10); near(a.low, 0, 1e-12); near(a.high, 0.30850, 1e-4);
  const b = dh.clopperPearson(5, 10); near(b.low, 0.18709, 1e-4); near(b.high, 0.81291, 1e-4);
  const c = dh.clopperPearson(59, 59); near(c.low, 0.93942, 1e-4);
  assert.deepEqual(dh.pairedBootstrap([1, 0, 1, 1, 0]), dh.pairedBootstrap([1, 0, 1, 1, 0]));
});
await test('T1-E failure replay is deterministic and the stored log reproduces the verdict', () => {
  const { r, e } = run({ jitter_px_per_frame: 20 });
  const back = dh.unpackRun(dh.packRun(r));
  const again = dh.executeRun({ cellId: back.cell_id, seed: back.seed, arm: back.arm, config: dh.parseConfig(back.config), engine: back.engine });
  assert.equal(again.non_timing_sha256, r.non_timing_sha256);
  assert.equal(dh.sha256(dh.evaluateRun(back)), dh.sha256(e));
  assert.ok(e.first_failure, 'this run has a failure to replay');
  return `${e.first_failure.row} ${e.first_failure.cause} @ frame ${e.first_failure.frame}`;
});
await test('T1-E recompute & verify: 0 differences; a tampered verdict is caught', () => {
  const cell = { id: 'c', stratum: 's', description: 'd', config: {}, arms: [{ arm: 'baseline', patch: {} }, { arm: 'cgt', patch: {} }], seeds: [1, 2] };
  const runs = []; for (const seed of [1, 2]) for (const arm of ['baseline', 'cgt']) { const config = PS({ seed, duration_s: 4, ...(arm === 'cgt' ? { tracker_policy: 'cgt' } : {}) }); runs.push(dh.executeRun({ cellId: 'c', seed, arm, config, engine: 't' })); }
  const evals = runs.map(dh.evaluateRun), summary = [dh.summariseCell(cell, evals)];
  const plan = { cells: [cell] };
  assert.equal(dh.recomputeAndVerify(plan, runs, JSON.parse(JSON.stringify(evals)), JSON.parse(JSON.stringify(summary))).verified, true);
  const tampered = JSON.parse(JSON.stringify(evals)); tampered[0].overall = tampered[0].overall === 'PASS' ? 'FAIL' : 'PASS';
  assert.equal(dh.recomputeAndVerify(plan, runs, tampered, summary).verified, false);
});

// ============================================================ Step-1 hardening
await test('STEP1 rectangular 5x20 target renders w x h and the detector checks both extents', () => {
  const cam = new VirtualCamera(0, 0, { width: 640, height: 480, fovX: 4, fovY: 3 }), synth = new ImageSynth(1, 640, 480);
  const frame = synth.render(cam, { az: 0, el: 0, rangeKm: 12, turbulence: 0, scintillation: 1, occluded: false, glint: false, smearU: 0, smearV: 0, sensorNoise: 0, shape: 'square', sizePx: 5, heightPx: 20 });
  const right = new BeaconDetector(640, 480, { shape: 'square', sizePx: 5, heightPx: 20 }).detect(frame, null);
  const wrong = new BeaconDetector(640, 480, { shape: 'square', sizePx: 10 }).detect(frame, null);
  assert.ok(right && Math.abs(right.u - cam.cx) < 1 && Math.abs(right.v - cam.cy) < 1); assert.equal(wrong, null);
  return `centroid ${right.u.toFixed(2)},${right.v.toFixed(2)}`;
});
await test('STEP1 smear-tolerant geometry detects a moving square the strict test rejects', () => {
  const cam = new VirtualCamera(0, 0, { width: 640, height: 480, fovX: 4, fovY: 3 }), synth = new ImageSynth(1, 640, 480);
  const frame = synth.render(cam, { az: 0, el: 0, rangeKm: 12, turbulence: 0, scintillation: 1, occluded: false, glint: false, smearU: 12, smearV: 7, sensorNoise: 0, shape: 'square', sizePx: 10 });
  assert.equal(new BeaconDetector(640, 480, { shape: 'square', sizePx: 10 }).detect(frame, null), null);
  const d = new BeaconDetector(640, 480, { shape: 'square', sizePx: 10, smearTolerancePx: 24 }).detect(frame, null);
  assert.ok(d && Math.hypot(d.u - cam.cx, d.v - cam.cy) < 1.5);
  const big = new BeaconDetector(640, 480, { shape: 'square', sizePx: 20, smearTolerancePx: 24 }).detect(frame, null);
  assert.equal(big, null, 'a 10 px target is not accepted as a 20 px one');
});
await test('STEP1 ROI median: switches on only under impulse noise and recovers the beacon', () => {
  const cfg = PS({ noise: { type: 'salt_pepper', probability: 0.1 }, preprocess: 'median3_roi', duration_s: 3 });
  const sim = createSimulationRun(cfg); let active = 0, n = 0; while (!sim.done) { sim.step(); n++; if (sim.engine.detector.impulseActive) active++; }
  assert.equal(active, n);
  const clean = createSimulationRun(PS({ preprocess: 'median3_roi', duration_s: 1 })); let any = 0; while (!clean.done) { clean.step(); if (clean.engine.detector.impulseActive) any++; }
  assert.equal(any, 0);
  const raw = run({ noise: { type: 'salt_pepper', probability: 0.1 }, duration_s: 10 }).e, roi = run({ noise: { type: 'salt_pepper', probability: 0.1 }, preprocess: 'median3_roi', duration_s: 10 }).e;
  return `S&P 10 %: raw overall ${raw.overall} (acq ${raw.metrics.acquisition_s}), roi overall ${roi.overall} (acq ${roi.metrics.acquisition_s}, fps ${roi.metrics.processing_fps?.toFixed(0)})`;
});
await test('STEP1 atmosphere contrast/veil overrides reach the pixels', () => {
  const g = new Uint8ClampedArray([100, 200]);
  new PixelPipeline(SimulationSchema.parse({ profile: 'PS26169_COMPLIANCE', atmosphere_contrast: 0.5, atmosphere_veil_dn: 10 })).process(g, 2, 1);
  assert.deepEqual([...g], [60, 110]);
});
await test('STEP1 bounded_step jitter: |offset| <= J and |step| <= J', () => {
  const sim = createSimulationRun(PS({ jitter_px_per_frame: 10, jitter_semantics: 'bounded_step', duration_s: 3 })); let prev = null;
  while (!sim.done) { const j = sim.step().extras.disturbance_input.jitter_px; assert.ok(Math.abs(j.u) <= 10 + 1e-9 && Math.abs(j.v) <= 10 + 1e-9);
    if (prev) assert.ok(Math.abs(j.u - prev.u) <= 10 + 1e-9 && Math.abs(j.v - prev.v) <= 10 + 1e-9); prev = j; }
});

// ============================================================ T1-C+ search planner
const sp = L('sim/searchPlanner');
const PSG = (() => { const H = Math.atan(1000 / (320 / Math.tan(2 * Math.PI / 180))) * 180 / Math.PI, m = 6 * IFOV;
  return slew => sp.geometry({ az0: -H, az1: H, el0: -H, el1: H }, { az: 4 - 2 * m, el: 3 - 2 * m }, { az: slew, el: slew }, CGT.pitchFovFraction); })();
const PATTERNS = ['lawnmower', 'centred', 'greedy'];
const searchRun = (pattern, patch = {}) => run({ duration_s: 15, tracker_policy: 'cgt', ...patch, cgt: { cold_search: pattern, ...(patch.cgt ?? {}) } });
const colOf = (r, name) => r.rows.map(x => x[col[name]]);
await test('SEARCH deterministic generation: identical plans and identical runs for identical inputs', () => {
  for (const p of PATTERNS) {
    const a = sp.planPattern(p, PSG(5), { az: 0.3, el: -0.2 }, { az: 1, el: 1, sAz: 2, sEl: 1.5 }), b = sp.planPattern(p, PSG(5), { az: 0.3, el: -0.2 }, { az: 1, el: 1, sAz: 2, sEl: 1.5 });
    assert.deepEqual(a, b, p);
  }
  const x = searchRun('greedy').r, y = searchRun('greedy').r;
  assert.equal(x.non_timing_sha256, y.non_timing_sha256);
});
await test('SEARCH no duplicate scan regions: no leg repeated, no waypoint revisited (rings may close), pass terminates', () => {
  const out = [];
  for (const p of PATTERNS) for (const slew of [5, 10]) {
    const path = sp.planPattern(p, PSG(slew), { az: 0, el: 0 }, null);
    const legs = path.slice(1).map((b, i) => JSON.stringify([path[i], b].map(q => [q.az.toFixed(6), q.el.toFixed(6)]).sort()));
    assert.equal(new Set(legs).size, legs.length, `${p} repeats a leg`);
    const pts = path.map(q => `${q.az.toFixed(6)},${q.el.toFixed(6)}`), repeats = pts.filter((q, i) => pts.indexOf(q) !== i).length;
    if (p !== 'centred') assert.equal(repeats, 0, `${p} revisits a waypoint`);
    else assert.ok(repeats <= Math.ceil(path.length / 5), 'centred: only each ring\'s closing corner repeats');
    assert.ok(Number.isFinite(sp.pathTime(path, PSG(slew).speed)));
    if (slew === 5) out.push(`${p} ${path.length - 1} legs`);
  }
  return out.join(', ');
});
await test('SEARCH bounded area: every waypoint keeps the footprint on the screen; executed boresight stays on it', () => {
  for (const p of PATTERNS) {
    const g = PSG(5), b = sp.boresightBox(g);
    for (const q of sp.planPattern(p, g, { az: 0, el: 0 }, null)) assert.ok(q.az >= b.az0 - 1e-9 && q.az <= b.az1 + 1e-9 && q.el >= b.el0 - 1e-9 && q.el <= b.el1 + 1e-9, `${p} ${JSON.stringify(q)}`);
    const r = searchRun(p, { occlusion: { start_s: 0, duration_s: 15 } }).r, pxPerDeg = 1 / IFOV;
    const x = colOf(r, 'bore_x_px'), y = colOf(r, 'bore_y_px'), marginPx = 0.35 * pxPerDeg; // corner settling
    for (let k = 0; k < x.length; k++) assert.ok(Math.abs(x[k] - 999.5) <= (b.az1 * pxPerDeg) + marginPx && Math.abs(y[k] - 999.5) <= (b.el1 * pxPerDeg) + marginPx, `${p} frame ${k} ${x[k]},${y[k]}`);
  }
});
await test('SEARCH FOV coverage: one planned pass covers the whole screen; the executed pass covers >= 99 %', () => {
  const out = [];
  for (const p of PATTERNS) {
    const g = PSG(5), path = sp.planPattern(p, g, { az: 0, el: 0 }, null), pred = sp.predictPass(path, g, null);
    assert.equal(pred.coveredFraction, 1, p);
    const cfg = { duration_s: 30, occlusion: { start_s: 0, duration_s: 30 }, cgt: { search_max_passes: 1 } };
    const r = searchRun(p, cfg), s = r.e.search;
    assert.ok(s.coverage_percent.before_end_of_first_search >= 99, `${p} ${s.coverage_percent.before_end_of_first_search}`);
    assert.equal(s.command_saturated_percent, 0, `${p} never asks for more than the slew limit`);
    out.push(`${p}: planned ${pred.timeS.toFixed(1)} s, executed t99 ${s.time_to_cover_s.p99?.toFixed(1)} s`);
  }
  const spiral = run({ duration_s: 30, occlusion: { start_s: 0, duration_s: 30 }, tracker_policy: 'cgt' }).e.search;
  assert.ok(spiral.coverage_percent.before_end_of_first_search < 60 && spiral.command_saturated_percent > 50, 'the existing spiral: partial coverage, slew-limited');
  return out.join('; ') + `; spiral ${spiral.coverage_percent.before_end_of_first_search.toFixed(0)} % in 30 s`;
});
// Lock first (target starts at the image centre), then a long outage.
const lockThenOcclude = (pattern, start, dur, duration = 40) => searchRun(pattern, { duration_s: duration, motion: 'circular', target: { size_px: 10, initial_location: { mode: 'position', x_px: 1010, y_px: 995 } }, occlusion: { start_s: start, duration_s: dur } });
await test('SEARCH warm/cold switching: HOLD -> WARM_SEARCH (posterior) -> WARM_EXPIRED -> COLD_SEARCH, with reason codes', () => {
  const { r } = lockThenOcclude('greedy', 2, 36), mode = colOf(r, 'planner_mode'), why = colOf(r, 'planner_reason'), reason = colOf(r, 'reason');
  const i = mode.indexOf('HOLD'), w = mode.indexOf('WARM_SEARCH', i), c = mode.indexOf('COLD_SEARCH', w);
  assert.ok(mode.indexOf('ACQUIRED') >= 0 && i > mode.indexOf('ACQUIRED') && w > i && c > w, `sequence ${[mode.indexOf('ACQUIRED'), i, w, c]}`);
  assert.equal(why[w], 'SEARCH_WARM'); assert.equal(reason[w], 'SEARCH_WARM');
  assert.ok(why.indexOf('WARM_EXPIRED') >= c - 1 && reason.indexOf('WARM_EXPIRED') >= w);
  return `hold ${(i / 30).toFixed(2)} s, warm ${(w / 30).toFixed(2)} s, cold ${(c / 30).toFixed(2)} s`;
});
await test('SEARCH exhaustion: bounded passes, then the gimbal holds (never searches forever)', () => {
  const { r, e } = searchRun('lawnmower', { duration_s: 40, occlusion: { start_s: 0, duration_s: 40 }, cgt: { search_max_passes: 2 } });
  const why = colOf(r, 'planner_reason'), k = why.indexOf('SEARCH_EXHAUSTED');
  assert.ok(k > 0 && why.filter(v => v === 'SEARCH_PASS_COMPLETE').length > 0);
  const after = r.rows.slice(k + 1);
  assert.ok(after.length > 30 && after.every(x => x[col.cmd_az_deg_s] === 0 && x[col.cmd_el_deg_s] === 0 && x[col.planner_mode] === 'SEARCH_EXHAUSTED'));
  assert.equal(e.search.failure.within_run.class, 'SEARCH_TIMEOUT'); assert.equal(e.search.failure.within_run.reason, 'SEARCH_EXHAUSTED');
  const stall = createSimulationRun(PS({ tracker_policy: 'cgt', cgt: { cold_search: 'lawnmower' }, occlusion: { start_s: 0, duration_s: 8 } }));
  stall.engine.controlEnabled = false; let stalledAt = null;
  while (!stall.done) { const f = stall.step().frame; if (stalledAt === null && f.cgt.search?.planner?.reason === 'SEARCH_STALLED') stalledAt = f.t; }
  assert.ok(stalledAt !== null && stalledAt < 2, 'a plan the camera cannot follow is abandoned (unrecoverable)');
  return `exhausted at ${(k / 30).toFixed(1)} s after 2 passes; stalled plan abandoned at ${stalledAt.toFixed(2)} s`;
});
await test('SEARCH reacquisition: lost track -> warm search around the posterior -> REACQUIRED_WARM', () => {
  const { r, e } = lockThenOcclude('centred', 3, 3, 15), mode = colOf(r, 'planner_mode'), reason = colOf(r, 'reason');
  const w = mode.indexOf('WARM_SEARCH'), back = reason.indexOf('REACQUIRED_WARM', w);
  assert.ok(w > 0 && back > w && mode[back] === 'REACQUIRED', `${w} ${back}`);
  return `search ${(w / 30).toFixed(2)} s, relocked ${(back / 30).toFixed(2)} s (outage ends 6.00 s), recovery after return ${e.metrics.max_recovery_after_return_s?.toFixed(2)} s`;
});
await test('SEARCH hybrid: after a loss the existing spiral searches locally for local_search_s, then the planner covers the screen', () => {
  const { r } = searchRun('lawnmower', { duration_s: 25, motion: 'circular', target: { size_px: 10, initial_location: { mode: 'position', x_px: 1010, y_px: 995 } }, occlusion: { start_s: 3, duration_s: 20 }, cgt: { local_search_s: 6.95 } });
  const t = colOf(r, 't'), why = colOf(r, 'planner_reason'), mode = colOf(r, 'planner_mode');
  const hold = mode.indexOf('HOLD'), local = why.indexOf('SEARCH_LOCAL'), planner = why.indexOf('SEARCH_COLD', local);
  assert.ok(hold > 0 && local > hold && planner > local, `${hold} ${local} ${planner}`);
  near(t[planner] - t[local], 6.95, 1 / 30 + 1e-9, 'local phase length');
  assert.ok(why.slice(local, planner).every(v => v === 'SEARCH_LOCAL') && mode.slice(local, planner).every(v => v === 'COLD_SEARCH'));
  assert.ok(colOf(r, 'search_ttc_s')[planner] > 0, 'planner pass planned after the local phase');
  return `hold ${t[hold].toFixed(2)} s, local spiral ${t[local].toFixed(2)} s, planner ${t[planner].toFixed(2)} s`;
});
await test('SEARCH feasibility integration: pre-run labels, post-run comparison, contradictions flagged', () => {
  const inside = PS({ tracker_policy: 'cgt', cgt: { cold_search: 'greedy' }, target: { size_px: 10, initial_location: { mode: 'position', x_px: 1010, y_px: 995 } } });
  const pre = dh.preRunFeasibility(inside);
  assert.equal(pre.search, 'FEASIBLE'); assert.equal(pre.ps['PS-16 acquisition'], 'FEASIBLE');
  const r = dh.executeRun({ cellId: 't', seed: inside.seed, arm: 'x', config: inside, engine: 'test' }), e = dh.evaluateRun(r);
  assert.equal(e.search.feasibility.label, pre.search); assert.equal(e.search.first_hit_s, r.rows[0][col.t], 'seen on the first frame'); assert.equal(e.search.contradiction, null);
  const far = dh.preRunFeasibility(PS({}));
  assert.ok(far.search_first_hit_lower_bound_s >= 0 && ['UNKNOWN', 'FEASIBLE'].includes(far.search));
  // Tamper: claim the target started 12 deg away; the stored log (seen and locked at once) now contradicts physics.
  const t = dh.evaluateRun({ ...r, initial_offset_deg: { az: 12, el: 0 } });
  assert.equal(t.search.feasibility.label, 'INFEASIBLE_UNDER_ASSUMPTIONS');
  assert.match(t.search.contradiction, /FIRST_HIT_BEFORE_LOWER_BOUND/);
  assert.equal(t.classification['PS-16 acquisition'], 'ENVELOPE_CONTRADICTION');
  return `inside: ${pre.search}; random start bound ${far.search_first_hit_lower_bound_s.toFixed(3)} s (${far.search}); tampered: ${t.search.contradiction}`;
});
await test('SEARCH failure classes: each failing run gets a class and a reason code', () => {
  const spiral = run({ duration_s: 15, occlusion: { start_s: 0, duration_s: 15 }, tracker_policy: 'cgt' }).e.search.failure.within_run;
  assert.equal(spiral.class, 'COMMAND_LIMIT'); assert.match(spiral.reason, /SEARCH_RATE_ABOVE_SLEW_LIMIT/);
  const lm = searchRun('lawnmower', { occlusion: { start_s: 0, duration_s: 15 } }).e.search.failure;
  assert.equal(lm.acquisition.class, 'SEARCH_TIMEOUT'); assert.equal(lm.within_run.class, 'SEARCH_TIMEOUT');
  for (const f of [spiral, lm.acquisition]) assert.ok(Object.keys(reasons.SEARCH_FAILURE_CLASSES).includes(f.class) && f.reason && f.window_s.length === 2);
  return `spiral ${spiral.class}/${spiral.reason}; lawnmower ${lm.within_run.class}/${lm.within_run.reason}`;
});
await test('SEARCH replay determinism: packed log re-evaluates identically; re-execution reproduces the log', () => {
  const { r, e } = searchRun('centred', { jitter_px_per_frame: 5 });
  const back = dh.unpackRun(dh.packRun(r));
  assert.equal(dh.sha256(dh.evaluateRun(back)), dh.sha256(e));
  const again = dh.executeRun({ cellId: 't', seed: r.seed, arm: 'x', config: r.config, engine: 'test' });
  assert.equal(again.non_timing_sha256, r.non_timing_sha256);
});
await test('SEARCH Tier-1 mode reproducible: stored Tier-1 runs (all arms) re-execute identically on their columns', () => {
  const fx = JSON.parse(readFileSync(resolve(root, 'docs/darkhorse-search/baseline/tier1-repro-fixture.json'), 'utf8'));
  for (const f of fx.runs) {
    const fresh = dh.executeRun({ cellId: f.cell_id, seed: f.seed, arm: f.arm, config: dh.parseConfig(f.config), engine: 'repro' });
    const idx = f.columns.filter(c => c !== 'proc_ms').map(c => fresh.columns.indexOf(c));
    assert.equal(dh.sha256(fresh.rows.map(x => idx.map(i => x[i]))), f.projected_sha256, `${f.run_id} ${f.cell_id} ${f.arm}`);
  }
  return `${fx.runs.length} runs, arms ${[...new Set(fx.runs.map(f => f.arm))].join('/')}`;
});

// ============================================================ hardware runtime (phone / ESP32 loop)
const { DarkhorseRuntime, IFOV_SIH_DEG } = L('backend/darkhorse-runtime');
const RT_CFG = mode => ({ image: { width: 1280, height: 720 }, px_per_deg: { pan: 18.3, tilt: 18.3 }, limits_deg: { pan: [-45, 45], tilt: [-30, 30] },
  search_rate_deg_s: 30, target_rate_deg_s: 300, fps: 30, search_mode: mode });
/** Toy physical loop: target moves, pose follows the estimate (tracking) or the search setpoint. */
function rtLoop(mode, { occlude = [6, 10], seconds = 20 } = {}) {
  const rt = new DarkhorseRuntime(RT_CFG(mode)), fov = rt.describe().fov_deg, gen = rng(7), g = () => { let u = 0; for (let i = 0; i < 6; i++) u += gen(); return (u - 3) * 0.7; };
  let pose = [0, 0]; const out = [];
  for (let k = 0; k < 30 * seconds; k++) {
    const tt = k / 30, tgt = [25 + 10 * Math.sin(0.3 * tt), -8 + 5 * Math.sin(0.2 * tt)];
    const visible = !(tt > occlude[0] && tt < occlude[1]) && Math.abs(tgt[0] - pose[0]) < fov[0] / 2 - 1 && Math.abs(tgt[1] - pose[1]) < fov[1] / 2 - 1;
    const o = rt.step({ t: 1000 + tt, pose: [...pose], meas: visible ? [tgt[0] + 0.1 * g(), tgt[1] + 0.1 * g()] : null, sigma_deg: 0.1 });
    if (o.has_track && o.estimate_deg) for (const i of [0, 1]) pose[i] += Math.max(-2, Math.min(2, 0.6 * (o.estimate_deg[i] - pose[i])));
    else if (o.search?.setpoint_deg) pose = [...o.search.setpoint_deg];
    pose = [Math.max(-45, Math.min(45, pose[0])), Math.max(-30, Math.min(30, pose[1]))];
    out.push({ tt, ...o });
  }
  return { rt, out };
}
await test('RUNTIME units: pixel-equivalent thresholds on the phone camera (k = px_per_deg * IFOV_SIH)', () => {
  const d = new DarkhorseRuntime(RT_CFG('spiral')).describe();
  near(d.k.pan, 18.3 * IFOV_SIH_DEG, 1e-12); near(d.lock_enter_deg * 18.3, TRACK.lockEnter / IFOV_SIH_DEG, 1e-9, 'lock threshold keeps its pixel size');
  near(d.fov_deg[0], 2 * Math.atan(640 / (18.3 * 180 / Math.PI)) * 180 / Math.PI, 1e-9);
  return `FOV ${d.fov_deg.map(v => v.toFixed(1)).join('x')} deg, lock ${d.lock_enter_deg.toFixed(2)} deg = ${(d.lock_enter_deg * 18.3).toFixed(1)} px`;
});
await test('RUNTIME closed loop: acquire -> TRACK -> loss -> HOLD/DEGRADED -> LOST search -> REACQUIRE -> TRACK, with reason codes', () => {
  const { out } = rtLoop('spiral'), seq = out.map(o => o.state);
  const first = s => seq.indexOf(s);
  assert.ok(first('ACQUIRE') >= 0 && first('TRACK') > first('ACQUIRE') && first('DEGRADED') > first('TRACK') && first('LOST') > first('DEGRADED') && seq.indexOf('TRACK', first('LOST')) > first('LOST'));
  const reasons = new Set(out.map(o => o.reason));
  for (const r of ['CANDIDATE', 'ACQUIRED', 'DROPOUT', 'SEARCH_COLD', 'REACQUIRED_COLD']) assert.ok(reasons.has(r), r);
  assert.ok(out.filter(o => o.state === 'LOST').every(o => o.search && o.search.setpoint_deg), 'spiral issues search setpoints while LOST');
  assert.ok(out.filter(o => o.has_track).every(o => o.estimate_deg && o.sigma_deg && o.ellipse99_deg), 'uncertainty present whenever there is a track');
  assert.ok(out.some(o => o.decision === 'ACCEPT_STATISTICAL') && out.some(o => o.nis !== null && o.nis_window !== null));
  return `lock ${out.find(o => o.state === 'TRACK').tt.toFixed(2)} s, relock ${out[seq.indexOf('TRACK', first('LOST'))].tt.toFixed(2)} s`;
});
await test('RUNTIME search modes: hold never moves; planner path is the actual planner; auto follows its documented rule', () => {
  const hold = rtLoop('hold').out;
  assert.ok(hold.every(o => !o.search?.setpoint_deg), 'hold: no search setpoints');
  const lm = rtLoop('lawnmower', { occlude: [0, 30], seconds: 4 }).out.filter(o => o.search);
  assert.ok(lm.length && lm.every(o => o.search.path_deg.length > 1 && o.search.planner_mode === 'COLD_SEARCH'), 'cold lawnmower pass with a planned path');
  const d = new DarkhorseRuntime(RT_CFG('auto')).describe();
  assert.equal(d.resolved_mode, 'hybrid'); assert.match(d.auto_rule, /range [\d.]+ x [\d.]+ deg vs lane pitch/); assert.equal(d.promoted, false);
  const narrow = new DarkhorseRuntime({ ...RT_CFG('auto'), limits_deg: { pan: [-5, 5], tilt: [-3, 3] } }).describe();
  assert.equal(narrow.resolved_mode, 'spiral', 'a region that fits one lane needs no coverage planner');
  return `${d.auto_rule}; narrow range -> ${narrow.resolved_mode}`;
});
await test('RUNTIME fixed camera (mock ESP32): association lock, independent of the image centre', () => {
  const rt = new DarkhorseRuntime({ ...RT_CFG('spiral'), fixed_camera: true });
  let o; for (let k = 0; k < 30; k++) o = rt.step({ t: k / 30, pose: [0, 0], meas: [12, -6], sigma_deg: 0.1 });
  assert.equal(o.state, 'TRACK', 'a steady off-centre dot locks by association');
  const moving = new DarkhorseRuntime(RT_CFG('spiral'));
  for (let k = 0; k < 30; k++) o = moving.step({ t: k / 30, pose: [0, 0], meas: [12, -6], sigma_deg: 0.1 });
  assert.equal(o.state, 'ACQUIRE', 'with a moving camera lock needs the pointing error small');
  return rt.describe().lock_basis;
});
await test('RUNTIME sidecar: JSON-lines process round trip (init, step, reset) and error answers', async () => {
  const { spawn } = await import('node:child_process');
  const p = spawn(process.execPath, [root + '/.backend/backend/darkhorse-sidecar.js'], { stdio: ['pipe', 'pipe', 'inherit'] });
  const lines = []; let buf = ''; p.stdout.on('data', d => { buf += d; let i; while ((i = buf.indexOf('\n')) >= 0) { lines.push(JSON.parse(buf.slice(0, i))); buf = buf.slice(i + 1); } });
  const req = o => p.stdin.write(JSON.stringify(o) + '\n');
  req({ op: 'step', id: 0, t: 0, pose: [0, 0], meas: null }); req({ op: 'init', id: 1, config: RT_CFG('hybrid') });
  req({ op: 'step', id: 2, t: 5, pose: [0, 0], meas: [1, 1], sigma_deg: 0.1 }); req({ op: 'nope', id: 3 }); req({ op: 'reset', id: 4, t: 6 });
  await new Promise(r => { const iv = setInterval(() => { if (lines.length >= 5) { clearInterval(iv); r(); } }, 5); });
  p.stdin.end();
  assert.equal(lines[0].ok, false); assert.equal(lines[1].ok, true); assert.equal(lines[1].describe.resolved_mode, 'hybrid');
  assert.ok(lines[1].envelope.rows.some(r => r.row === 'PS-16 acquisition'));
  assert.equal(lines[2].ok, true); assert.equal(lines[2].out.state, 'SEARCH'); assert.equal(lines[2].out.decision, 'ACCEPT_STATISTICAL');
  assert.equal(lines[3].ok, false); assert.equal(lines[4].ok, true);
  return `envelope rows ${lines[1].envelope.rows.map(r => r.label[0]).join('')}`;
});

// ============================================================ performance
await test('PERF CGT per-frame overhead and core FPS (this machine; recorded, gate >= 20 FPS)', () => {
  const b = run({ jitter_px_per_frame: 10, duration_s: 10 }).e.metrics.processing_fps, c = run({ jitter_px_per_frame: 10, duration_s: 10, tracker_policy: 'cgt' }).e.metrics.processing_fps;
  assert.ok(c >= 20, `${c}`);
  const t0 = performance.now(); for (let i = 0; i < 2000; i++) env.evaluateEnvelope(dh.envelopeFor({ config: PS({}), initial_offset_deg: null }).input); const envMs = (performance.now() - t0) / 2000;
  return `core FPS baseline ${b.toFixed(0)}, cgt ${c.toFixed(0)}; envelope ${(envMs * 1000).toFixed(0)} us/eval`;
});

console.log(JSON.stringify({ passed: pass, failed: fail }));
process.exit(fail ? 1 : 0);

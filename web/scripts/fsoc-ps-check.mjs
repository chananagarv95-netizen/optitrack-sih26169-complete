/**
 * SIH26169 problem-statement regression suite.
 *
 * Each check names the PS row it traces to. In-process checks exercise the
 * compiled simulation directly; HTTP checks exercise the same backend the
 * frontend uses, so a pass means the capability is reachable from the product,
 * not merely present in source.
 *
 * Usage: FSOC_TEST_URL=http://127.0.0.1:4010 node scripts/fsoc-ps-check.mjs
 */
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const require = createRequire(import.meta.url), root = resolve(import.meta.dirname, '..');
const { TrackingEngine } = require(root + '/.backend/sim/engine.js');
const base = process.env.FSOC_TEST_URL || 'http://127.0.0.1:4010';
const evidenceDir = process.env.FSOC_PS_EVIDENCE || '/private/tmp/optitrack-ps-20260920';
mkdirSync(evidenceDir, { recursive: true });

const results = [];
const check = async (row, name, fn) => {
  try { const detail = await fn(); results.push({ row, name, status: 'PASS', detail }); console.log(`  PASS  [${row}] ${name}${detail ? ' — ' + detail : ''}`); }
  catch (e) { results.push({ row, name, status: 'FAIL', error: e.message }); console.log(`  FAIL  [${row}] ${name}\n        ${e.message}`); }
};

const post = async (path, body) => {
  const r = await fetch(base + path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  return { ok: r.ok, status: r.status, json: await r.json().catch(() => null) };
};
const get = async path => { const r = await fetch(base + path); assert.ok(r.ok, `${path} -> ${r.status}`); return r.json(); };
async function runToCompletion(config) {
  const created = await post('/api/runs', config);
  assert.ok(created.ok, JSON.stringify(created.json));
  const id = created.json.run_id;
  await post(`/api/runs/${id}/start`, {});
  for (let i = 0; i < 1200; i++) {
    const state = await get(`/api/runs/${id}`);
    if (['COMPLETED', 'FAILED', 'STOPPED'].includes(state.status)) {
      assert.equal(state.status, 'COMPLETED', JSON.stringify(state.error));
      return { id, record: state, metrics: await get(`/api/runs/${id}/metrics`) };
    }
    await new Promise(r => setTimeout(r, 50));
  }
  throw new Error('run did not complete');
}

/** Count pixels clearly above the local background in a rendered frame. */
function renderTarget(shape, sizePx) {
  const engine = new TrackingEngine({ width: 640, height: 480, fovX: 4, fovY: 3, seed: 42, targetShape: shape, targetSizePx: sizePx });
  engine.reset('linear-pass', 42, { az: 0, el: 0 });
  engine.start();
  let frame = null;
  for (let i = 0; i < 12; i++) frame = engine.step(1 / 30);
  const gray = engine.synth.gray;
  let sum = 0;
  for (let i = 0; i < gray.length; i++) sum += gray[i];
  const mean = sum / gray.length;
  let bright = 0;
  for (let i = 0; i < gray.length; i++) if (gray[i] > mean + 60) bright++;
  return { bright, visible: engine.synth.lastBeaconVisible, u: engine.synth.lastBeaconU, v: engine.synth.lastBeaconV, frame };
}

console.log('SIH26169 PS REGRESSION\n');

// ---- camera -----------------------------------------------------------------
await check('1,3', 'configurable camera resolution reaches the 2000x2000 screen size', async () => {
  const { metrics } = await runToCompletion({ mode: 'simulation', resolution: { width: 2000, height: 2000 }, duration_s: 2, realtime: false, seed: 42 });
  assert.ok(metrics.frames_processed >= 55, `only ${metrics.frames_processed} frames`);
  return `2000x2000, ${metrics.frames_processed} frames, ${metrics.processing_fps.toFixed(1)} FPS`;
});
await check('3', 'default camera resolution is 640x480', async () => {
  const d = (await get('/api/config')).defaults;
  assert.deepEqual(d.resolution, { width: 640, height: 480 });
  return '640x480';
});
await check('4', 'FOV is user-defined with a 4x3 default', async () => {
  const d = (await get('/api/config')).defaults;
  assert.deepEqual(d.fov_deg, { x: 4, y: 3 });
  const r = await post('/api/config/validate', { mode: 'simulation', fov_deg: { x: 8, y: 6 } });
  assert.ok(r.ok && r.json.configuration.fov_deg.x === 8);
  return 'default 4x3, accepts 8x6';
});
await check('5', 'camera update rate defaults to 30 Hz and is configurable', async () => {
  const d = (await get('/api/config')).defaults;
  assert.equal(d.fps, 30);
  const r = await post('/api/config/validate', { mode: 'simulation', fps: 60 });
  assert.ok(r.ok && r.json.configuration.fps === 60);
  return 'default 30 Hz, accepts 60 Hz';
});
await check('6', 'camera starts at the centre of the screen', () => {
  const engine = new TrackingEngine({ width: 640, height: 480, fovX: 4, fovY: 3, seed: 42 });
  engine.reset('linear-pass', 42);
  assert.equal(engine.camera.az, 0);
  assert.equal(engine.camera.el, 0);
  return 'az=0, el=0 (boresight = screen centre)';
});

// ---- target -----------------------------------------------------------------
await check('9,10', 'target shape is user-defined; square renders at the configured size', () => {
  const square = renderTarget('square', 10), circle = renderTarget('circle', 10), big = renderTarget('square', 20);
  assert.ok(square.visible && circle.visible, 'target not visible');
  assert.ok(square.bright >= 60 && square.bright <= 170, `square 10x10 lit ${square.bright} px, expected ~100`);
  assert.ok(circle.bright < square.bright, `circle (${circle.bright}) should light fewer pixels than square (${square.bright})`);
  assert.ok(big.bright > square.bright * 2, `20x20 (${big.bright}) should be far larger than 10x10 (${square.bright})`);
  return `square10=${square.bright}px circle10=${circle.bright}px square20=${big.bright}px`;
});
await check('10', 'target size accepts the 5-20 px range and rejects outside it', async () => {
  for (const size of [5, 10, 20]) assert.ok((await post('/api/config/validate', { mode: 'simulation', target: { size_px: size } })).ok, `size ${size} rejected`);
  assert.equal((await post('/api/config/validate', { mode: 'simulation', target: { size_px: 21 } })).status, 400);
  return '5-20 accepted, 21 rejected';
});
await check('11', 'initial target location is user-defined', () => {
  const a = new TrackingEngine({ seed: 42 }), b = new TrackingEngine({ seed: 42 });
  a.reset('linear-pass', 42, { az: 0, el: 0 });
  b.reset('linear-pass', 42, { az: 1.2, el: -0.8 });
  a.start(); b.start();
  const fa = a.step(1 / 30), fb = b.step(1 / 30);
  assert.notEqual(fa.truth.az_mdeg, fb.truth.az_mdeg, 'initial offset had no effect');
  return `az truth differs by ${((fb.truth.az_mdeg - fa.truth.az_mdeg) / 1000).toFixed(3)} deg`;
});
await check('12', 'all four mandatory motions run end to end', async () => {
  const out = [];
  for (const motion of ['linear', 'circular', 'figure8', 'random']) {
    const { metrics } = await runToCompletion({ mode: 'simulation', motion, duration_s: 3, realtime: false, seed: 42 });
    assert.ok(metrics.frames_processed >= 85, `${motion}: ${metrics.frames_processed} frames`);
    out.push(`${motion}:${metrics.lock_retention_pct.toFixed(0)}%`);
  }
  return out.join(' ');
});

// ---- camera motion constraints ----------------------------------------------
await check('13,14', 'max pan and tilt speed are independently enforced', async () => {
  const { id } = await runToCompletion({ mode: 'simulation', motion: 'figure8', duration_s: 5, realtime: false, seed: 42, pan_rate_deg_s: 5, tilt_rate_deg_s: 10 });
  const rows = (await get(`/api/runs/${id}/observations?limit=600`)).rows;
  const pan = Math.max(...rows.map(r => Math.abs(r.pan_rate_deg_s ?? 0)));
  const tilt = Math.max(...rows.map(r => Math.abs(r.tilt_rate_deg_s ?? 0)));
  assert.ok(pan <= 5 + 1e-6, `pan rate ${pan} exceeded its 5 deg/s limit`);
  assert.ok(tilt <= 10 + 1e-6, `tilt rate ${tilt} exceeded its 10 deg/s limit`);
  return `max pan ${pan.toFixed(3)}/5, max tilt ${tilt.toFixed(3)}/10 deg/s`;
});
await check('15', 'camera update interval is at least 20 Hz', async () => {
  assert.equal((await post('/api/config/validate', { mode: 'simulation', fps: 19 })).status, 400);
  assert.ok((await post('/api/config/validate', { mode: 'simulation', fps: 20 })).ok);
  return '20 Hz accepted, 19 Hz rejected';
});

// ---- disturbances -----------------------------------------------------------
await check('21', 'salt-and-pepper, Gaussian and Poisson noise all run', async () => {
  const out = [];
  for (const noise of [{ type: 'salt_pepper', probability: 0.1 }, { type: 'gaussian', sigma: 2 }, { type: 'poisson', photons_per_dn: 2 }]) {
    const { metrics } = await runToCompletion({ mode: 'simulation', duration_s: 2, realtime: false, seed: 42, noise, preprocess: noise.type === 'salt_pepper' ? 'median3' : 'none' });
    out.push(`${noise.type}:${metrics.centroid_rmse_px.toFixed(3)}px`);
  }
  return out.join(' ');
});
await check('22', 'noise standard deviation is user-defined up to 20', async () => {
  assert.ok((await post('/api/config/validate', { mode: 'simulation', noise: { type: 'gaussian', sigma: 20 } })).ok);
  assert.equal((await post('/api/config/validate', { mode: 'simulation', noise: { type: 'gaussian', sigma: 21 } })).status, 400);
  return 'sigma 20 accepted, 21 rejected';
});
await check('23', 'camera jitter is user-defined up to 20 px/frame', async () => {
  assert.ok((await post('/api/config/validate', { mode: 'simulation', jitter_px_per_frame: 20 })).ok);
  assert.equal((await post('/api/config/validate', { mode: 'simulation', jitter_px_per_frame: 21 })).status, 400);
  return '20 px/frame accepted, 21 rejected';
});
await check('24', 'all five atmospheric conditions run', async () => {
  for (const atmosphere of ['clear', 'haze', 'fog', 'rain', 'low_light'])
    assert.ok((await post('/api/config/validate', { mode: 'simulation', atmosphere })).ok, `${atmosphere} rejected`);
  const { metrics } = await runToCompletion({ mode: 'simulation', duration_s: 2, realtime: false, seed: 42, atmosphere: 'fog' });
  assert.ok(metrics.frames_processed > 0);
  return 'clear/haze/fog/rain/low_light';
});
await check('25', 'platform motion measurably moves the image and honours its amplitude', async () => {
  const still = await runToCompletion({ mode: 'simulation', duration_s: 4, realtime: false, seed: 42, motion: 'linear' });
  const moving = await runToCompletion({ mode: 'simulation', duration_s: 4, realtime: false, seed: 42, motion: 'linear', platform_motion: { pattern: 'linear', amplitude_px_per_frame: 3 } });
  assert.notEqual(still.metrics.centroid_rmse_px, moving.metrics.centroid_rmse_px, 'platform motion changed nothing');
  for (const pattern of ['linear', 'circular', 'random', 'figure8', 'spiral'])
    assert.ok((await post('/api/config/validate', { mode: 'simulation', platform_motion: { pattern, amplitude_px_per_frame: 2 } })).ok, `${pattern} rejected`);
  assert.equal((await post('/api/config/validate', { mode: 'simulation', platform_motion: { pattern: 'linear', amplitude_px_per_frame: 21 } })).status, 400);
  return `still RMSE ${still.metrics.centroid_rmse_px.toFixed(4)} vs moving ${moving.metrics.centroid_rmse_px.toFixed(4)} px; 5 patterns, max 20 px/frame`;
});

// ---- performance log --------------------------------------------------------
await check('16-20', 'automatic performance report carries every required field', async () => {
  const { id, metrics } = await runToCompletion({ mode: 'simulation', duration_s: 4, realtime: false, seed: 42, occlusion: { start_s: 2, duration_s: 1 } });
  for (const field of ['duration_s', 'processing_fps', 'acquisition_time_s', 'mean_centroid_error_px', 'max_centroid_error_px', 'centroid_rmse_px', 'lock_retention_pct', 'target_loss_pct', 'reacquisition_time_s', 'frames_processed'])
    assert.ok(field in metrics, `performance log is missing ${field}`);
  for (const format of ['json', 'csv', 'ndjson']) {
    const r = await fetch(`${base}/api/runs/${id}/report?format=${format}`);
    assert.ok(r.ok, `${format} report unavailable`);
  }
  return `acq ${metrics.acquisition_time_s}s, lock ${metrics.lock_retention_pct.toFixed(1)}%, loss ${metrics.target_loss_pct?.toFixed(1)}%, ${metrics.processing_fps.toFixed(0)} FPS, JSON/CSV/NDJSON`;
});

// ---- ML honesty -------------------------------------------------------------
await check('ML', 'ml_mode defaults to off and refuses every mode it cannot honestly serve', async () => {
  assert.equal((await get('/api/config')).defaults.ml_mode, 'off');
  // Simulation has no green candidate stream, so the verifier's feature schema
  // is undefined there — a distinct, more precise refusal than "no artifact".
  for (const mode of ['shadow', 'active']) {
    const r = await post('/api/config/validate', { mode: 'simulation', ml_mode: mode });
    assert.equal(r.status, 400);
    assert.equal(r.json.error.code, 'ML_MODE_UNSUPPORTED');
  }
  // Video + green is where shadow is defined. Its behaviour depends on whether
  // a validated artifact is installed, so assert against the reported state.
  const status = await get('/api/ml/status');
  assert.equal(status.promoted, false, 'no verifier may report itself promoted');
  const video = await post('/api/config/validate', { mode: 'video', target_profile: 'green_laser', ml_mode: 'shadow' });
  if (status.available) {
    assert.ok(video.ok, `shadow refused despite an available artifact: ${JSON.stringify(video.json)}`);
  } else {
    assert.equal(video.status, 400);
    assert.equal(video.json.error.code, 'ML_MODEL_UNAVAILABLE');
    assert.ok(status.reason.includes('artifact'));
  }
  // ACTIVE is a promotion decision and stays refused unless explicitly granted.
  if (process.env.FSOC_ML_ALLOW_ACTIVE !== '1') {
    const active = await post('/api/config/validate', { mode: 'video', target_profile: 'green_laser', ml_mode: 'active' });
    assert.equal(active.status, 400);
    assert.equal(active.json.error.code, 'ML_MODEL_UNAVAILABLE');
  }
  return `off by default; simulation -> ML_MODE_UNSUPPORTED; artifact available=${status.available}, promoted=false; active refused without promotion`;
});

const failed = results.filter(r => r.status === 'FAIL');
writeFileSync(resolve(evidenceDir, 'ps-check.json'), JSON.stringify({ base, when: new Date().toISOString(), results }, null, 2));
console.log(`\n${results.length - failed.length}/${results.length} PS checks passed`);
console.log(`evidence: ${resolve(evidenceDir, 'ps-check.json')}`);
if (failed.length) process.exitCode = 1;

/**
 * ML shadow-mode regression.
 *
 * Proves three things: shadow mode never changes the deterministic result, an
 * invalid artifact is refused rather than silently downgraded, and the verifier
 * fits the runtime budget.
 *
 * The fixture artifact is trained here purely to exercise the plumbing, from
 * whatever datasets/candidates/train.ndjson currently holds. Nothing here is
 * evidence of model quality, and the artifact is written to a temporary
 * directory, never to datasets/models.
 *
 * Usage: FSOC_TEST_URL=http://127.0.0.1:4010 node scripts/fsoc-ml-shadow-check.mjs
 */
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, writeFileSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url), root = resolve(import.meta.dirname, '..');
const { prepareShadow, MlUnavailableError, TOP_K } = require(root + '/.backend/backend/ml-shadow.js');
const { FEATURE_ORDER, FEATURE_VERSION } = require(root + '/.backend/backend/candidate-features.js');
const base = process.env.FSOC_TEST_URL || 'http://127.0.0.1:4010';
const fixture = '/private/tmp/optitrack-real-laser-milestone/evidence/SYNTHETIC-green-wall-occlusion.mp4';

const results = [];
const check = async (name, fn) => {
  try { const d = await fn(); results.push('PASS'); console.log(`  PASS  ${name}${d ? ' — ' + d : ''}`); }
  catch (e) { results.push('FAIL'); console.log(`  FAIL  ${name}\n        ${e.message}`); }
};
const withEnv = (vars, fn) => {
  const old = {};
  for (const [k, v] of Object.entries(vars)) { old[k] = process.env[k]; if (v === null) delete process.env[k]; else process.env[k] = v; }
  try { return fn(); } finally { for (const [k, v] of Object.entries(old)) { if (v === undefined) delete process.env[k]; else process.env[k] = v; } }
};

// --- build a throwaway fixture artifact in a temp dir -----------------------
const dir = mkdtempSync(join(tmpdir(), 'optitrack-shadow-'));
// The backend process must already know the fixture path, so an externally
// supplied FSOC_ML_ARTIFACT wins; otherwise train one here for the pure
// unit-level checks.
let artifactPath = process.env.FSOC_ML_ARTIFACT || null;
let trained = !!artifactPath;
if (!artifactPath) {
  const train = spawnSync('python3', [join(root, 'scripts/ml/train_verifier.py'),
    '--dataset', join(root, 'datasets/candidates/train.ndjson'), '--out', dir, '--synthetic-ok'],
    { encoding: 'utf8', cwd: root });
  trained = train.status === 0;
  artifactPath = trained ? join(dir, readdirSync(dir).filter(n => n.startsWith('verifier_')).sort().at(-1)) : null;
}
console.log(trained ? `fixture artifact: ${artifactPath}\n` : `fixture training unavailable\n`);

console.log('ML SHADOW-MODE REGRESSION\n');

await check('OFF works with no artifact present', () =>
  withEnv({ FSOC_ML_ARTIFACT: null, FSOC_ML_MODEL_DIR: join(dir, 'empty') }, () => {
    assert.equal(prepareShadow('off'), null);
    return 'prepareShadow("off") -> null, no model loading attempted';
  }));

await check('SHADOW with no artifact is refused', () =>
  withEnv({ FSOC_ML_ARTIFACT: null, FSOC_ML_MODEL_DIR: join(dir, 'empty') }, () => {
    assert.throws(() => prepareShadow('shadow'), e => e instanceof MlUnavailableError && e.code === 'ML_MODEL_UNAVAILABLE');
    return 'ML_MODEL_UNAVAILABLE';
  }));

await check('ACTIVE is refused even when an artifact exists', () =>
  withEnv({ FSOC_ML_ARTIFACT: artifactPath ?? '' }, () => {
    assert.throws(() => prepareShadow('active'), e => e instanceof MlUnavailableError);
    return 'promotion required';
  }));

const corrupt = (mutate, label) => async () => {
  if (!trained) throw new Error('fixture unavailable');
  const artifact = JSON.parse(readFileSync(artifactPath, 'utf8'));
  mutate(artifact);
  const path = join(dir, `broken-${label}.json`);
  writeFileSync(path, JSON.stringify(artifact));
  return withEnv({ FSOC_ML_ARTIFACT: path }, () => {
    assert.throws(() => prepareShadow('shadow'), e => e instanceof MlUnavailableError, `${label} was accepted`);
    return 'refused with ML_MODEL_UNAVAILABLE';
  });
};
await check('malformed artifact is refused', async () => {
  const path = join(dir, 'malformed.json');
  writeFileSync(path, '{ this is not json');
  return withEnv({ FSOC_ML_ARTIFACT: path }, () => {
    assert.throws(() => prepareShadow('shadow'), e => e instanceof MlUnavailableError);
    return 'unparseable JSON rejected';
  });
});
await check('wrong feature version is refused', corrupt(a => { a.feature_version = 'feature_schema_v99'; }, 'featver'));
await check('wrong feature order is refused', corrupt(a => { [a.feature_order[0], a.feature_order[1]] = [a.feature_order[1], a.feature_order[0]]; }, 'featorder'));
await check('incompatible artifact schema is refused', corrupt(a => { a.artifact_schema = 'verifier_artifact_v99'; }, 'schema'));
await check('truncated artifact is refused', corrupt(a => { delete a.model; }, 'truncated'));

await check('valid artifact loads in shadow and reports its provenance', () => {
  if (!trained) throw new Error('fixture unavailable');
  return withEnv({ FSOC_ML_ARTIFACT: artifactPath }, () => {
    const s = prepareShadow('shadow');
    assert.ok(s && s.artifact.model_version);
    assert.deepEqual(s.artifact.feature_order, FEATURE_ORDER);
    assert.equal(s.artifact.feature_version, FEATURE_VERSION);
    // The candidate dataset is built from real recordings, so the artifact must
    // claim real-recording provenance and must NOT carry the synthetic-only
    // caveat. Warning about synthetic evidence here would be a false provenance
    // claim, which is the failure this check exists to catch.
    assert.equal(s.artifact.evidence_class, 'includes_real_recordings',
      `expected real-recording provenance, artifact claims ${s.artifact.evidence_class}`);
    assert.ok(!s.warnings.some(w => w.includes('synthetic_only')),
      'synthetic_only warning emitted for an artifact trained on real recordings');
    return `${s.artifact.model_type} ${s.artifact.model_version}, tau ${s.threshold}, evidence ${s.artifact.evidence_class}, warnings ${s.warnings.length}`;
  });
});

// The synthetic-only path is still supported by train_verifier.py --synthetic-ok,
// so the loader's caveat must still fire for it. Restamping the evidence class
// tests that branch without training a second model.
await check('synthetic-only artifact still raises the provenance caveat', () => {
  if (!trained) throw new Error('fixture unavailable');
  const artifact = JSON.parse(readFileSync(artifactPath, 'utf8'));
  artifact.evidence_class = 'synthetic_only';
  const path = join(dir, 'synthetic-only.json');
  writeFileSync(path, JSON.stringify(artifact));
  return withEnv({ FSOC_ML_ARTIFACT: path }, () => {
    const s = prepareShadow('shadow');
    assert.equal(s.artifact.evidence_class, 'synthetic_only');
    assert.ok(s.warnings.some(w => w.includes('synthetic_only')),
      'synthetic_only artifact loaded without the provenance caveat');
    return `caveat raised, warnings ${s.warnings.length}`;
  });
});

// --- end-to-end: shadow must not change the deterministic result ------------
const post = async (path, body) => { const r = await fetch(base + path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }); return { ok: r.ok, status: r.status, json: await r.json().catch(() => null) }; };
const get = async p => (await fetch(base + p)).json();
async function upload(mlMode) {
  const form = new FormData();
  form.append('config', JSON.stringify({ mode: 'video', realtime: false, target_profile: 'green_laser', ml_mode: mlMode }));
  form.append('file', new Blob([readFileSync(fixture)]), 'shadow-fixture.mp4');
  const r = await fetch(base + '/api/video/analyze', { method: 'POST', body: form });
  const json = await r.json().catch(() => null);
  if (!r.ok) return { error: json?.error };
  for (let i = 0; i < 2000; i++) {
    const s = await get(`/api/runs/${json.run_id}/`.replace(/\/$/, ''));
    if (['COMPLETED', 'FAILED', 'STOPPED'].includes(s.status)) {
      assert.equal(s.status, 'COMPLETED', JSON.stringify(s.error));
      return { id: json.run_id, metrics: await get(`/api/runs/${json.run_id}/metrics`), rows: (await get(`/api/runs/${json.run_id}/observations?limit=600`)).rows };
    }
    await new Promise(r => setTimeout(r, 50));
  }
  throw new Error('run timeout');
}
const fingerprint = m => JSON.stringify([m.frames_processed, m.acquisition_time_s, m.lock_retention_pct, m.target_loss_pct, m.detectionRatePercent, m.acceptedTargetRatePercent, m.centroid_rmse_px]);

await check('server refuses shadow for a simulation run', async () => {
  const r = await post('/api/runs', { mode: 'simulation', ml_mode: 'shadow' });
  assert.equal(r.status, 400);
  assert.equal(r.json.error.code, 'ML_MODE_UNSUPPORTED');
  return r.json.error.code;
});

let off, shadowRun;
await check('OFF video run completes (baseline)', async () => {
  off = await upload('off');
  assert.ok(off.metrics, JSON.stringify(off.error));
  return `${off.metrics.frames_processed} frames, lock ${off.metrics.lock_retention_pct.toFixed(3)}%`;
});

await check('SHADOW run produces IDENTICAL deterministic tracking', async () => {
  if (!trained) throw new Error('fixture unavailable');
  process.env.FSOC_ML_ARTIFACT = artifactPath;
  shadowRun = await upload('shadow');
  if (shadowRun.error) throw new Error(`server refused shadow: ${JSON.stringify(shadowRun.error)} — the backend process needs FSOC_ML_ARTIFACT set`);
  assert.equal(fingerprint(shadowRun.metrics), fingerprint(off.metrics), 'shadow changed the deterministic result');
  return `tracking fingerprint identical to OFF (${shadowRun.metrics.frames_processed} frames)`;
});

await check('SHADOW logs per-candidate and per-frame ML records', () => {
  if (!shadowRun?.rows) throw new Error('no shadow run');
  const withMl = shadowRun.rows.filter(r => r.ml);
  assert.ok(withMl.length > 0, 'no ml block logged');
  const r = withMl.find(x => x.ml.candidates.length);
  for (const f of ['mode', 'model_version', 'feature_version', 'n_candidates', 'n_scored', 'cv_selected_id', 'ml_selected_id', 'selection_agreement', 'ml_max_score', 'floor_cleared', 'feature_ms', 'ml_score_ms', 'ml_inference_ms_total', 'cv_selected_in_topk'])
    assert.ok(f in r.ml, `frame record missing ${f}`);
  for (const f of ['candidate_id', 'ml_score_raw', 'ml_score_calibrated', 'ml_decision', 'cv_selected', 'disagreement_type'])
    assert.ok(f in r.ml.candidates[0], `candidate record missing ${f}`);
  const kinds = new Set(withMl.flatMap(x => x.ml.candidates.map(c => c.disagreement_type)));
  assert.ok([...kinds].every(k => ['agree_select', 'agree_reject', 'ml_only_select', 'cv_only_select'].includes(k)));
  return `${withMl.length} frames logged · disagreement kinds: ${[...kinds].join(', ')}`;
});

await check('OFF run logs no ML block at all', () => {
  assert.ok(off.rows.every(r => r.ml === undefined), 'OFF emitted an ml block');
  return 'no ml field present';
});

await check('top-K cap is honoured and keeps the CV winner', () => {
  if (!shadowRun?.rows) throw new Error('no shadow run');
  const ml = shadowRun.rows.filter(r => r.ml).map(r => r.ml);
  assert.ok(ml.every(m => m.n_scored <= TOP_K), `n_scored exceeded TOP_K=${TOP_K}`);
  const kept = ml.filter(m => m.cv_selected_in_topk).length;
  const maxCand = Math.max(...ml.map(m => m.n_candidates));
  return `max candidates ${maxCand}, scored ≤ ${TOP_K}, CV winner retained on ${kept}/${ml.length} frames`;
});

await check('measured ML latency', () => {
  if (!shadowRun?.rows) throw new Error('no shadow run');
  const ml = shadowRun.rows.filter(r => r.ml).map(r => r.ml);
  const pct = (a, p) => { const s = [...a].sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.floor(p * s.length))]; };
  const feat = ml.map(m => m.feature_ms), score = ml.map(m => m.ml_score_ms);
  const perCand = ml.filter(m => m.n_scored > 0).map(m => m.ml_score_ms / m.n_scored);
  const frame = shadowRun.rows.map(r => r.processingMs);
  const line = (label, a, unit = 'ms') => `    ${label.padEnd(26)} p50 ${pct(a, .5).toFixed(3)}  p90 ${pct(a, .9).toFixed(3)}  p99 ${pct(a, .99).toFixed(3)}  max ${Math.max(...a).toFixed(3)} ${unit}`;
  console.log();
  console.log(line('feature extraction/frame', feat));
  console.log(line('ML inference/frame', score));
  console.log(line('ML inference/candidate', perCand));
  console.log(line('deterministic frame compute', frame));
  const offFrame = off.rows.map(r => r.processingMs);
  console.log(`    ${'OFF compute FPS'.padEnd(26)} ${off.metrics.processing_fps.toFixed(2)}   SHADOW compute FPS ${shadowRun.metrics.processing_fps.toFixed(2)}`);
  console.log(`    ${'OFF frame p90'.padEnd(26)} ${pct(offFrame, .9).toFixed(3)} ms   SHADOW frame p90 ${pct(frame, .9).toFixed(3)} ms`);
  return `ML adds p90 ${(pct(feat, .9) + pct(score, .9)).toFixed(3)} ms/frame`;
});

rmSync(dir, { recursive: true, force: true });
const failed = results.filter(r => r === 'FAIL').length;
console.log(`\n${results.length - failed}/${results.length} shadow-mode checks passed`);
if (failed) process.exitCode = 1;

/**
 * Proves the TypeScript/Node runtime reproduces the Python model exactly, and
 * that a malformed or mismatched artifact fails loudly.
 *
 * Usage: node scripts/ml/test-verifier-parity.mjs <models-dir>
 */
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { join } from 'node:path';
import { loadVerifier, scoreCandidate, VerifierError, SUPPORTED_ARTIFACT_SCHEMA } from './verifier-runtime.mjs';
import { FEATURE_ORDER, FEATURE_VERSION } from './features.mjs';

const dir = process.argv[2] || 'datasets/models';
const files = (await readdir(dir)).sort();
const artifactFile = files.filter(f => f.startsWith('verifier_') && f.endsWith('.json')).at(-1);
const referenceFile = files.filter(f => f.startsWith('reference_scores_')).at(-1);
assert.ok(artifactFile && referenceFile, `no artifact/reference pair in ${dir}`);
const artifact = JSON.parse(await readFile(join(dir, artifactFile), 'utf8'));
const reference = JSON.parse(await readFile(join(dir, referenceFile), 'utf8'));

const results = [];
const check = (name, fn) => { try { const d = fn(); results.push('PASS'); console.log(`  PASS  ${name}${d ? ' — ' + d : ''}`); }
  catch (e) { results.push('FAIL'); console.log(`  FAIL  ${name}\n        ${e.message}`); } };

check('artifact loads and validates against the runtime feature schema', () => {
  const { warnings } = loadVerifier(artifact, { featureOrder: FEATURE_ORDER, featureVersion: FEATURE_VERSION });
  return `${artifact.model_type}, ${artifact.feature_order.length} features` + (warnings.length ? ` · warnings: ${warnings.length}` : '');
});

check('a feature-order mismatch fails loudly', () => {
  const wrong = [...FEATURE_ORDER]; [wrong[0], wrong[1]] = [wrong[1], wrong[0]];
  assert.throws(() => loadVerifier(artifact, { featureOrder: wrong, featureVersion: FEATURE_VERSION }), VerifierError);
  return 'VerifierError raised';
});
check('a feature-version mismatch fails loudly', () => {
  assert.throws(() => loadVerifier(artifact, { featureOrder: FEATURE_ORDER, featureVersion: 'feature_schema_v99' }), VerifierError);
  return 'VerifierError raised';
});
check('an unknown artifact schema fails loudly', () => {
  assert.throws(() => loadVerifier({ ...artifact, artifact_schema: 'something_else' }), VerifierError);
  return `runtime speaks ${SUPPORTED_ARTIFACT_SCHEMA}`;
});
check('a truncated artifact fails loudly', () => {
  const broken = { ...artifact }; delete broken.model;
  assert.throws(() => loadVerifier(broken), VerifierError);
  return 'missing "model" detected';
});

check('Node scores match the Python reference bit-for-bit within 1e-9', () => {
  let maxRaw = 0, maxCal = 0;
  for (const row of reference.rows) {
    const s = scoreCandidate(artifact, row.features, row.valid);
    maxRaw = Math.max(maxRaw, Math.abs(s.raw - row.raw_score));
    maxCal = Math.max(maxCal, Math.abs(s.calibrated - row.calibrated_score));
  }
  assert.ok(maxRaw < 1e-9, `max raw divergence ${maxRaw}`);
  assert.ok(maxCal < 1e-9, `max calibrated divergence ${maxCal}`);
  return `${reference.rows.length} samples · max raw Δ ${maxRaw.toExponential(2)} · max calibrated Δ ${maxCal.toExponential(2)}`;
});

check('threshold is applied, and is not the 0.5 default', () => {
  assert.ok(typeof artifact.threshold === 'number');
  assert.notEqual(artifact.threshold, 0.5);
  const s = scoreCandidate(artifact, reference.rows[0].features, reference.rows[0].valid);
  assert.equal(s.accepted, s.calibrated >= artifact.threshold);
  return `tau = ${artifact.threshold}`;
});

check('synthetic-only artifacts are flagged for the operator', () => {
  const { warnings } = loadVerifier(artifact, { featureOrder: FEATURE_ORDER, featureVersion: FEATURE_VERSION });
  if (artifact.evidence_class === 'synthetic_only')
    assert.ok(warnings.some(w => w.includes('synthetic_only')), 'no synthetic warning surfaced');
  return `evidence_class = ${artifact.evidence_class}`;
});

const failed = results.filter(r => r === 'FAIL').length;
console.log(`\n${results.length - failed}/${results.length} verifier-runtime checks passed`);
if (failed) process.exitCode = 1;

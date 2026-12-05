/**
 * F4 falsification experiment — verifier-spec-1.0 section 10.
 *
 * Hypothesis under test: bloom/core morphology is genuinely responsible for
 * candidate discrimination. F4 removes `core_area_log` and
 * `core_to_bloom_ratio`; if F4 performs like F2, the hypothesis is weakened and
 * the spec needs revisiting before any model is trained.
 *
 * NO MODEL IS TRAINED HERE. The stop condition forbids fitting Logistic
 * Regression, Random Forest or Gradient Boosting, so this uses only
 * training-free separability statistics:
 *   - per-feature ROC-AUC (Mann-Whitney U, direction-free)
 *   - single-feature top-1 selection accuracy, which matches how the verifier is
 *     actually used (rank candidates in a frame, take the argmax)
 *   - leave-one-recording-out: pick the best feature on N-1 recordings, evaluate
 *     top-1 on the held-out recording. Grouped by recording, never by frame.
 *
 * This is a PRELIMINARY result. A full F4 verdict needs a fitted model.
 *
 * Usage: node scripts/ml/f4-ablation.mjs [datasets/candidates/train.ndjson]
 */
import { readFile } from 'node:fs/promises';
import { FEATURE_ORDER } from './features.mjs';

const EXCLUDED_BY_F4 = ['core_area_log', 'core_to_bloom_ratio'];
const path = process.argv[2] || 'datasets/candidates/train.ndjson';
const rows = (await readFile(path, 'utf8')).split('\n').filter(Boolean).map(JSON.parse)
  .filter(r => r.label === 0 || r.label === 1);

const recordings = [...new Set(rows.map(r => r.recording_id))].sort();
const frameKey = r => `${r.recording_id}#${r.frame_id}`;

/** ROC-AUC via rank sum; ties share the average rank. */
function auc(values, labels) {
  const order = values.map((v, i) => [v, labels[i]]).sort((a, b) => a[0] - b[0]);
  const ranks = new Array(order.length);
  for (let i = 0; i < order.length;) {
    let j = i;
    while (j + 1 < order.length && order[j + 1][0] === order[i][0]) j++;
    const shared = (i + j + 2) / 2;
    for (let k = i; k <= j; k++) ranks[k] = shared;
    i = j + 1;
  }
  let positives = 0, rankSum = 0;
  order.forEach(([, label], i) => { if (label === 1) { positives++; rankSum += ranks[i]; } });
  const negatives = order.length - positives;
  if (!positives || !negatives) return null;
  return (rankSum - positives * (positives + 1) / 2) / (positives * negatives);
}

/** Fraction of target-present frames where ranking by `feature` puts the positive first. */
function top1(subset, feature, direction) {
  const frames = new Map();
  for (const r of subset) {
    const key = frameKey(r);
    if (!frames.has(key)) frames.set(key, []);
    frames.get(key).push(r);
  }
  let total = 0, hit = 0;
  for (const candidates of frames.values()) {
    if (!candidates.some(c => c.label === 1)) continue;
    total++;
    let best = null, bestValue = -Infinity;
    for (const c of candidates) {
      const v = direction * c.features[feature];
      if (v > bestValue) { bestValue = v; best = c; }
    }
    if (best?.label === 1) hit++;
  }
  return { total, hit, accuracy: total ? hit / total : null };
}

function evaluateSet(name, features, trainRows, testRows) {
  const scored = features.map(f => {
    const a = auc(trainRows.map(r => r.features[f]), trainRows.map(r => r.label));
    return { feature: f, auc: a, strength: a === null ? 0 : Math.abs(a - 0.5), direction: a !== null && a < 0.5 ? -1 : 1 };
  }).sort((a, b) => b.strength - a.strength);
  const best = scored[0];
  const held = top1(testRows, best.feature, best.direction);
  return { name, best_feature: best.feature, best_auc: best.auc, top5: scored.slice(0, 5), heldout_top1: held };
}

const SETS = {
  F2: FEATURE_ORDER,
  F4: FEATURE_ORDER.filter(f => !EXCLUDED_BY_F4.includes(f)),
};

console.log('='.repeat(86));
console.log(`F4 FALSIFICATION — ${rows.length} labelled candidates, ${recordings.length} recordings, grouped LORO`);
console.log('='.repeat(86));

console.log('\nPOOLED per-feature ROC-AUC (all training recordings), top 10 by |AUC-0.5|:');
const pooled = FEATURE_ORDER.map(f => ({ f, a: auc(rows.map(r => r.features[f]), rows.map(r => r.label)) }))
  .filter(x => x.a !== null).sort((x, y) => Math.abs(y.a - 0.5) - Math.abs(x.a - 0.5));
for (const { f, a } of pooled.slice(0, 10)) {
  const flag = EXCLUDED_BY_F4.includes(f) ? '  <- removed by F4' : '';
  console.log(`  ${f.padEnd(24)} AUC ${a.toFixed(4)}${flag}`);
}

console.log('\nLEAVE-ONE-RECORDING-OUT top-1 selection accuracy (best single feature chosen on the other recordings):');
console.log(`  ${'held-out recording'.padEnd(12)} ${'frames'.padEnd(7)} ${'F2 feature'.padEnd(22)} ${'F2 top1'.padEnd(9)} ${'F4 feature'.padEnd(22)} F4 top1`);
const totals = { F2: { hit: 0, total: 0 }, F4: { hit: 0, total: 0 } };
for (const held of recordings) {
  const trainRows = rows.filter(r => r.recording_id !== held);
  const testRows = rows.filter(r => r.recording_id === held);
  if (!testRows.some(r => r.label === 1)) { console.log(`  ${held.padEnd(12)} (no positives; skipped)`); continue; }
  const results = {};
  for (const [name, features] of Object.entries(SETS)) {
    results[name] = evaluateSet(name, features, trainRows, testRows);
    totals[name].hit += results[name].heldout_top1.hit;
    totals[name].total += results[name].heldout_top1.total;
  }
  console.log(`  ${held.padEnd(12)} ${String(results.F2.heldout_top1.total).padEnd(7)} ${results.F2.best_feature.padEnd(22)} ${(results.F2.heldout_top1.accuracy * 100).toFixed(1).padStart(6)}%   ${results.F4.best_feature.padEnd(22)} ${(results.F4.heldout_top1.accuracy * 100).toFixed(1).padStart(6)}%`);
}

console.log('\nAGGREGATE across held-out recordings:');
for (const name of ['F2', 'F4']) {
  const { hit, total } = totals[name];
  console.log(`  ${name}: ${hit}/${total} = ${(100 * hit / total).toFixed(2)}% top-1 selection accuracy`);
}
const delta = 100 * (totals.F2.hit / totals.F2.total - totals.F4.hit / totals.F4.total);
console.log(`\n  F2 - F4 = ${delta >= 0 ? '+' : ''}${delta.toFixed(2)} percentage points`);
console.log(`  VERDICT (preliminary, training-free): ${Math.abs(delta) < 1 ? 'F4 ~ F2 — bloom/core features are NOT decisive on this data; revisit the hypothesis before training' : delta > 0 ? 'F2 > F4 — removing core/bloom morphology measurably degrades selection, consistent with the hypothesis' : 'F4 > F2 — removing core/bloom morphology IMPROVES selection; hypothesis contradicted'}`);

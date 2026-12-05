/**
 * GT-0 step 2: agreement of a HUMAN blind review with the frozen sealed labels (docs/PHASE2_GROUND_TRUTH_PROTOCOL.md §8).
 * Run only after the human has saved human-review.json from datasets/sealed-heldout/human-review/review.html.
 *   node scripts/phase4a/gt0-agreement.mjs <human-review.json>
 * Writes datasets/sealed-heldout/human-review/ACCEPTANCE.json (PASS / FAIL with the numbers). Reads the key
 * (frame identity of each review image) and the frozen labels; never changes either. Failing sets are re-annotated,
 * not adjusted (§8.3).
 */
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join, resolve } from 'node:path';
const ROOT = resolve(import.meta.dirname, '../..'), DIR = join(ROOT, 'datasets/sealed-heldout');
const review = JSON.parse(readFileSync(process.argv[2], 'utf8'));
if (review.schema !== 'human_review_v1' || review.reviewer_kind !== 'human' || !review.reviewer) throw Error('not a human_review_v1 file with a named human reviewer');
if (/claude|gpt|model|ai\b/i.test(review.reviewer)) throw Error('reviewer name looks like a model: AI review is re-annotation consistency, never human agreement (§8.4)');
const key = new Map(JSON.parse(readFileSync(join(DIR, 'human-review/KEY-do-not-open-before-review.json'), 'utf8')).map(k => [k.key, k]));
const labels = {}; for (const id of ['real_0009', 'real_0010', 'real_0011']) labels[id] = new Map(JSON.parse(readFileSync(join(DIR, `${id}.truth.json`), 'utf8')).frames.map(f => [f.frame_id, f]));
let visAgree = 0, visN = 0; const dist = [], dx = [], dy = [], missing = [];
for (const it of review.items) {
  const k = key.get(it.key); if (!k) { missing.push(it.key); continue; }
  const L = labels[k.recording_id].get(k.frame); if (!L || L.exclude || it.class === 'ambiguous') continue;
  visN++; const hv = it.class === 'visible'; visAgree += +(hv === !!L.visible);
  if (hv && L.visible) { dx.push(it.u - L.x); dy.push(it.v - L.y); dist.push(Math.hypot(it.u - L.x, it.v - L.y)); }
}
const q = (xs, p) => { const s = [...xs].sort((a, b) => a - b); return s.length ? s[Math.min(s.length - 1, Math.ceil(p * s.length) - 1)] : null; };
let s = 26169; const rnd = () => (s = (Math.imul(s, 1103515245) + 12345) >>> 0) / 2 ** 32;
const ci = xs => { if (!xs.length) return null; const m = [], n = xs.length; for (let b = 0; b < 2000; b++) { let t = 0; for (let i = 0; i < n; i++) t += xs[Math.floor(rnd() * n)]; m.push(t / n); } m.sort((a, b) => a - b); return [m[49], m[1949]]; };
const mean = xs => xs.reduce((a, b) => a + b, 0) / xs.length;
const res = { protocol: 'PHASE2_GROUND_TRUTH_PROTOCOL §8', reviewer: review.reviewer, reviewed_items: review.items.length, unknown_keys: missing.length,
  visibility_agreement_percent: visN ? 100 * visAgree / visN : null, centre_distance_px: { n: dist.length, median: q(dist, .5), p95: q(dist, .95), max: dist.length ? Math.max(...dist) : null },
  bias_px: { x: dx.length ? { mean: mean(dx), ci95: ci(dx) } : null, y: dy.length ? { mean: mean(dy), ci95: ci(dy) } : null } };
const biasOk = b => b && b.ci95[0] >= -1.5 && b.ci95[1] <= 1.5;
res.acceptance = { 'no_bias_CI_outside_1.5px': biasOk(res.bias_px.x) && biasOk(res.bias_px.y), 'p95_le_5px': res.centre_distance_px.p95 !== null && res.centre_distance_px.p95 <= 5, 'visibility_ge_95pct': res.visibility_agreement_percent >= 95, 'at_least_40_items': review.items.length >= 40 };
res.verdict = Object.values(res.acceptance).every(Boolean) ? 'PASS' : 'FAIL (re-annotate; never adjust)';
const out = join(DIR, 'human-review/ACCEPTANCE.json');
if (existsSync(out)) throw Error(`${out} exists: one acceptance per review set`);
writeFileSync(out, JSON.stringify(res, null, 1)); console.log(JSON.stringify(res, null, 1));

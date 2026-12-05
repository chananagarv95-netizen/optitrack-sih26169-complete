/**
 * Phase 6: descriptive paired comparison of two arms on a campaign (NOT a pre-registered decision; entry 6-1 tests the model).
 * Same statistics as scripts/phase5/analyse-promotion.mjs: paired by (cell, seed), seed-clustered bootstrap, 10,000 resamples,
 * Math.imul LCG seed 26169. Groups: all non-jitter strata pooled; each condition (motions pooled); jitter strata pooled.
 *   node scripts/phase6/compare-arms.mjs <campaignDir> <arm> <controlArm>
 */
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
const [dir, A, C] = process.argv.slice(2), T = 15;
const ev = new Map(readdirSync(join(dir, 'evals')).map(f => { const e = JSON.parse(readFileSync(join(dir, 'evals', f), 'utf8')); return [e.run_id, e.metrics]; }));
const b4d = new Map(JSON.parse(readFileSync(join(dir, 'phase4d-extract.json'), 'utf8')).map(r => [`${r.cell}|${r.seed}|${r.arm}`, r]));
const X = JSON.parse(readFileSync(join(dir, 'phase4c-extract.json'), 'utf8')).map(r => ({ ...r, ...b4d.get(`${r.cell}|${r.seed}|${r.arm}`),
  cond: r.cell.split('/')[2], ret: ev.get(r.run_id).truth_verified_lock_retention_percent, terr: ev.get(r.run_id).mean_error_tracking_px }));
const le2 = r => (r.acq !== null && r.acq <= 2 ? 1 : 0), rmst = r => Math.min(T, r.acq ?? T), le15 = r => (r.acq !== null ? 1 : 0), fw = r => (r.falseLocks ?? 0) + (r.wrongLocks ?? 0);
let s0 = 26169; const rnd = () => (s0 = (Math.imul(s0, 1103515245) + 12345) >>> 0) / 2 ** 32;
function paired(pred, g, both = () => true, B = 10000) {
  const a = new Map(), b = new Map(), key = r => `${r.cell}|${r.seed}`;
  for (const r of X) if (pred(r)) { if (r.arm === A) a.set(key(r), r); if (r.arm === C) b.set(key(r), r); }
  const by = new Map(); let t = 0, n = 0;
  for (const [k, r] of a) { const q = b.get(k); if (!q || !both(r, q)) continue; const d = g(r) - g(q); t += d; n++; const v = by.get(r.seed) ?? [0, 0]; v[0] += d; v[1]++; by.set(r.seed, v); }
  const G = [...by.values()]; if (!G.length) return { mean: NaN, lo: NaN, hi: NaN, n: 0 };
  const bs = new Float64Array(B); s0 = 26169;
  for (let i = 0; i < B; i++) { let x = 0, c = 0; for (let j = 0; j < G.length; j++) { const q = G[Math.floor(rnd() * G.length)]; x += q[0]; c += q[1]; } bs[i] = x / c; }
  bs.sort(); return { mean: t / n, lo: bs[Math.floor(0.025 * B)], hi: bs[Math.floor(0.975 * B) - 1], n };
}
const f = (x, d = 3) => (Number.isFinite(x) ? x.toFixed(d) : '—'), ci = (c, d = 3) => `${f(c.mean, d)} [${f(c.lo, d)}, ${f(c.hi, d)}]`;
const bothAcq = (r, q) => r.v2l != null && q.v2l != null, bothLock = (r, q) => r.terr != null && q.terr != null;
const jit = r => /_j\d+$/.test(r.cond), conds = [...new Set(X.map(r => r.cond))].sort();
const groups = [['all non-jitter strata', r => !jit(r)], ...conds.map(c => [c + ' (4 motions)', r => r.cond === c])];
const rate = (p, arm, g) => { const R = X.filter(r => p(r) && r.arm === arm); return R.length ? R.reduce((s, r) => s + g(r), 0) / R.length : NaN; };
console.log(`# ${A} − ${C}, campaign \`${dir}\` (descriptive; SIMULATED; seed-clustered 95 % CI)\n`);
console.log('| group | runs / arm | P(≤ 2 s) control → arm | Δ P(acq ≤ 2 s) | Δ RMST s | Δ P(acq ≤ 15 s) | Δ vis→lock s (both acquired) | Δ (false + wrong) / run | Δ retention pp | Δ tracking err px (both locked) |');
console.log('|---|---|---|---|---|---|---|---|---|---|');
for (const [name, p] of groups) {
  const n = X.filter(r => p(r) && r.arm === A).length;
  console.log(`| ${name} | ${n} | ${f(100 * rate(p, C, le2), 1)} % → ${f(100 * rate(p, A, le2), 1)} % | ${ci(paired(p, le2))} | ${ci(paired(p, rmst))} | ${ci(paired(p, le15))} | ${ci(paired(p, r => r.v2l, bothAcq))} | ${ci(paired(p, fw))} | ${ci(paired(p, r => r.ret), 2)} | ${ci(paired(p, r => r.terr, bothLock))} |`);
}

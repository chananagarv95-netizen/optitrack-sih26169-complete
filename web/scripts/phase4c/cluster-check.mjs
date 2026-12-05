/**
 * Phase 4C POST-HOC sensitivity check (written 2026-10-03 after the decisions; it changes no pre-registered verdict).
 * Each seed fixes the target start for every motion (and slew) of a campaign, so (cell, seed) units sharing a seed are
 * not independent. For each headline paired comparison this prints the pre-registered CI (resampling (cell, seed)
 * units, as decide.mjs does) next to a seed-clustered CI (resampling seeds, each carrying all its matched units).
 *   node scripts/phase4c/cluster-check.mjs <runDir> <cloudDir>   (campaign roots holding phase4c-extract.json)
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
const [runDir, cloudDir] = process.argv.slice(2), T = 15;
const load = (d, n) => JSON.parse(readFileSync(join(d, n, 'phase4c-extract.json'), 'utf8'));
const rmst = r => Math.min(T, r.acq ?? T), le2 = r => (r.acq !== null && r.acq <= 2 ? 1 : 0);
let s = 26169; const rnd = () => (s = (Math.imul(s, 1103515245) + 12345) >>> 0) / 2 ** 32;
function ciOf(groups, B = 10000) { // groups: array of [sum, count]; statistic = total sum / total count
  const n = groups.length, bs = new Float64Array(B); s = 26169;
  for (let b = 0; b < B; b++) { let t = 0, c = 0; for (let i = 0; i < n; i++) { const g = groups[Math.floor(rnd() * n)]; t += g[0]; c += g[1]; } bs[b] = t / c; }
  bs.sort(); return [bs[Math.floor(0.025 * B)], bs[Math.floor(0.975 * B) - 1]];
}
function check(X, a, b, pred, g) {
  const key = r => `${r.cell}|${r.seed}`, A = new Map(), Bm = new Map();
  for (const r of X) if (pred(r)) { if (r.arm === a) A.set(key(r), r); if (r.arm === b) Bm.set(key(r), r); }
  const units = [...A.keys()].filter(k => Bm.has(k)).map(k => ({ seed: A.get(k).seed, d: g(A.get(k)) - g(Bm.get(k)) }));
  const bySeed = new Map(); for (const u of units) { const v = bySeed.get(u.seed) ?? [0, 0]; v[0] += u.d; v[1]++; bySeed.set(u.seed, v); }
  const mean = units.reduce((x, u) => x + u.d, 0) / units.length;
  return { mean, units: units.length, seeds: bySeed.size, pre: ciOf(units.map(u => [u.d, 1])), clu: ciOf([...bySeed.values()]) };
}
const f = x => x.toFixed(3), excl = ([lo, hi]) => lo > 0 || hi < 0;
const rows = [];
const add = (label, X, a, b, pred, g, rule) => { const c = check(X, a, b, pred, g); rows.push(`| ${label} | ${c.units} / ${c.seeds} | ${f(c.mean)} | [${f(c.pre[0])}, ${f(c.pre[1])}] | [${f(c.clu[0])}, ${f(c.clu[1])}] | ${rule(c.pre) === rule(c.clu) ? 'same' : '**changes**'} |`); };
const B1 = load(runDir, 'phase4c-b1-smear'), D1 = load(runDir, 'phase4c-d1-pattern'), A1 = load(cloudDir, 'phase4c-a1-speed'), D2 = load(cloudDir, 'phase4c-d2-pullin'), P7 = load(cloudDir, 'phase4c-p7-search');
add('B1 (i) 10 °/s: RMST L24 − L38', B1, 'cgt_s24_lawn', 'cgt_s38_lawn', r => r.cell.startsWith('b1_10_'), rmst, excl);
add('B1 (ii) 7.5 °/s: RMST L38 − L30', B1, 'cgt_s38_lawn', 'cgt_s30_lawn', r => r.cell.startsWith('b1_7_5_'), rmst, c => c[1] < 0);
add('B1 (ii) 7.5 °/s: RMST L46 − L30', B1, 'cgt_s46_lawn', 'cgt_s30_lawn', r => r.cell.startsWith('b1_7_5_'), rmst, c => c[1] < 0);
add('D1 10 °/s: RMST lawn − spiral', D1, 'cgt_sD_lawn', 'cgt_sD_spiral', r => r.cell.startsWith('d1_10_'), rmst, c => c[1] < 0);
add('D1 10 °/s σ10: RMST lawn − spiral_cs', D1, 'cgt_sD_lawn', 'cgt_sD_spiralcs', r => r.cell.startsWith('d1_10_sigma10/'), rmst, excl);
add('A1: RMST v10 − v4', A1, 'cgt_v10', 'cgt_v4', () => true, rmst, c => c[0] > 0);
add('D2 pooled: P(lock ≤ 2 s) ptos − pid', D2, 'cgt_ptos', 'cgt_pid', () => true, le2, c => c[0] > 0);
add('D2 5 °/s: P(lock ≤ 2 s) ptos − pid', D2, 'cgt_ptos', 'cgt_pid', r => r.cell.startsWith('d2_5/'), le2, c => c[0] > 0);
add('D2 10 °/s: P(lock ≤ 2 s) ptos − pid', D2, 'cgt_ptos', 'cgt_pid', r => r.cell.startsWith('d2_10/'), le2, c => c[0] > 0);
add('P7 acq strata: RMST greedy − lawn', P7, 'cgt_sD_greedy', 'cgt_sD_lawn', r => r.cell.includes('_acq/'), rmst, c => c[1] < 0);
add('P7 acq strata: RMST spiral_cs − lawn', P7, 'cgt_sD_spiralcs', 'cgt_sD_lawn', r => r.cell.includes('_acq/'), rmst, excl);
console.log(['# Phase 4C seed-clustered sensitivity check (POST-HOC; SIMULATED)', '',
  'Pre-registered CIs resample (cell, seed) units. Each seed fixes the target start for every motion and slew in its campaign, so units that share a seed are correlated. The clustered CI resamples seeds. "Verdict" asks whether the CI-based part of the pre-registered rule would come out differently under the clustered CI. Point estimates are identical.', '',
  '| comparison | units / seeds | mean Δ | pre-registered 95 % CI (units) | seed-clustered 95 % CI | CI-based verdict |', '|---|---|---|---|---|---|', ...rows].join('\n'));

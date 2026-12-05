/**
 * Compare engine predictions with a measured campaign (phase4c-extract.json from scripts/phase4c/extract.mjs).
 * First visibility is measured from the log's truth_u/v (beacon centre inside the image), the engine's definition.
 *   node research/acquisition-feasibility/compare.mjs <pred-*.json,...> <campaignDir> [--by stratum|cell]
 */
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { gunzipSync } from 'node:zlib';
const [predFiles, dir] = process.argv.slice(2), by = process.argv.includes('--by') ? process.argv[process.argv.indexOf('--by') + 1] : 'stratum';
const P = predFiles.split(',').flatMap(f => JSON.parse(readFileSync(f, 'utf8'))).map(p => ({ ...p, tVis: p.tVis ?? Infinity }));   // JSON writes Infinity as null
const X = JSON.parse(readFileSync(join(dir, 'phase4c-extract.json'), 'utf8'));
const vis = new Map();
for (const f of readdirSync(join(dir, 'runs'))) {
  const d = JSON.parse(gunzipSync(readFileSync(join(dir, 'runs', f)))), C = Object.fromEntries(d.columns.map((c, i) => [c, i]));
  const W = d.config.resolution?.width ?? 640, H = d.config.resolution?.height ?? 480;
  const r = d.rows.find(x => x[C.truth_u] !== null && x[C.truth_u] >= 0 && x[C.truth_u] <= W - 1 && x[C.truth_v] >= 0 && x[C.truth_v] <= H - 1 && !x[C.occluded]);
  vis.set(`${d.cell_id}|${d.seed}|${d.arm}`, r ? r[C.t] : Infinity);
}
const key = r => `${r.cell}|${r.seed}|${r.arm}`, M = new Map(X.map(r => [key(r), r])), G = {};
let visOk = 0, visN = 0;
for (const p of P) {
  const m = M.get(key(p)); if (!m) continue;
  const g = by === 'cell' ? p.cell + ' ' + p.arm : p.cell.split('/')[0] + ' ' + p.arm; (G[g] ??= []).push([p, m]);
  const tv = vis.get(key(p)); visN++; if ((tv === Infinity && p.tVis === Infinity) || Math.abs(tv - p.tVis) < 0.02) visOk++;
}
const rows = [];
for (const [g, a] of Object.entries(G)) {
  const n = a.length, mean = f => a.reduce((s, x) => s + f(x), 0) / n;
  rows.push({ g, n, pP: mean(([p]) => p.pLockT), mP: mean(([, m]) => (m.acq !== null && m.acq <= 2 ? 1 : 0)), pR: mean(([p]) => p.rmst), mR: mean(([, m]) => Math.min(15, m.acq ?? 15)),
    p15: mean(([p]) => p.pLock15), m15: mean(([, m]) => (m.acq !== null ? 1 : 0)) });
}
console.log('| group | runs | pred P(≤2 s) | meas | pred RMST s | meas | residual | pred P(≤15 s) | meas |\n|---|---|---|---|---|---|---|---|---|');
for (const r of rows.sort((a, b) => (a.g < b.g ? -1 : 1))) console.log(`| ${r.g} | ${r.n} | ${(100 * r.pP).toFixed(1)} % | ${(100 * r.mP).toFixed(1)} % | ${r.pR.toFixed(2)} | ${r.mR.toFixed(2)} | ${(r.mR - r.pR).toFixed(2)} | ${(100 * r.p15).toFixed(0)} % | ${(100 * r.m15).toFixed(0)} % |`);
const rk = x => { const o = x.map((v, i) => [v, i]).sort((a, b) => a[0] - b[0]), r = []; o.forEach(([, i], k) => (r[i] = k)); return r; };
const sp = (a, b) => { const ra = rk(a), rb = rk(b), n = a.length, m = (n - 1) / 2; let p = 0, x = 0, y = 0; for (let i = 0; i < n; i++) { p += (ra[i] - m) * (rb[i] - m); x += (ra[i] - m) ** 2; y += (rb[i] - m) ** 2; } return p / Math.sqrt(x * y); };
const abs = rows.map(r => Math.abs(r.mR - r.pR));
console.log(`\nRMST: Spearman ρ = ${sp(rows.map(r => r.pR), rows.map(r => r.mR)).toFixed(3)}; |residual| ≤ 1 s in ${abs.filter(x => x <= 1).length}/${rows.length}; mean |residual| ${(abs.reduce((a, b) => a + b, 0) / abs.length).toFixed(2)} s. P(≤2 s) mean |error| ${(100 * rows.reduce((a, r) => a + Math.abs(r.mP - r.pP), 0) / rows.length).toFixed(1)} pp. First visibility exact (< 1 frame): ${visOk}/${visN}.`);

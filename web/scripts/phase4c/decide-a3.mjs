/**
 * Phase 4C A3 — pre-registered decision for the confirmation-edge revision of the acquisition model
 * (docs/phase4c/PREREGISTRATION_LOG.md entry 3; written 2026-10-03 before any A3 run). SIMULATED evidence.
 *   node scripts/phase4c/decide-a3.mjs <campaignDir>  > docs/phase4c/results/A3_CONFIRM.md
 * Model constants are frozen here: b·A0 = 10 px × 210 DN, σ_tot = √(3.2² + σ²), detection edge s_d = b·A0/(5σ_tot),
 * confirmation edge s_c = b·A0/((10 − β)σ_tot) with β = 2.8 (fixed from the A1 / A2 brackets, post-hoc), camera
 * sweep smear s = 0.6 · v · 160 / 30 px. Regime R1: s ≤ s_c; R2: s_c < s ≤ s_d; R3: s > s_d.
 * U = true-accepted (centroid error < 20 px) SCANNING frames before the first ACQUIRING, per run.
 */
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { gunzipSync } from 'node:zlib';
const dir = process.argv[2], T = 15, BETA = 2.8, BA = 10 * 210;
const sTot = sg => Math.hypot(3.2, sg), sD = sg => BA / (5 * sTot(sg)), sC = sg => BA / ((10 - BETA) * sTot(sg)), sw = v => 0.6 * v * 160 / 30;
const regime = (v, sg) => (sw(v) <= sC(sg) ? 'R1' : sw(v) <= sD(sg) ? 'R2' : 'R3');
const runs = [];
for (const f of readdirSync(join(dir, 'runs'))) {
  const d = JSON.parse(gunzipSync(readFileSync(join(dir, 'runs', f)))); const C = Object.fromEntries(d.columns.map((c, i) => [c, i]));
  let acq = null, U = 0, entered = false;
  for (const r of d.rows) {
    const st = r[C.state];
    if (st === 'ACQUIRING') entered = true;
    if (!entered && st === 'SCANNING' && r[C.accepted] && r[C.centroid_err_px] !== null && r[C.centroid_err_px] < 20) U++;
    if (acq === null && st === 'TRACKING') acq = r[C.t];
  }
  runs.push({ cell: d.cell_id, seed: d.seed, sg: +d.cell_id.split('/')[0].replace('a3_s', ''), v: +d.arm.replace('cgt_v', ''), acq, U });
}
const rm = r => Math.min(T, r.acq ?? T);
let s = 26169; const rnd = () => (s = (Math.imul(s, 1103515245) + 12345) >>> 0) / 2 ** 32;
function boot(x, B = 10000) { const n = x.length, m = x.reduce((a, b) => a + b, 0) / n, bs = new Float64Array(B); s = 26169;
  for (let b = 0; b < B; b++) { let t = 0; for (let i = 0; i < n; i++) t += x[Math.floor(rnd() * n)]; bs[b] = t / n; } bs.sort(); return { mean: m, lo: bs[Math.floor(0.025 * B)], hi: bs[Math.floor(0.975 * B) - 1], n }; }
const rank = xs => { const o = xs.map((x, i) => [x, i]).sort((a, b) => a[0] - b[0]); const r = []; o.forEach(([, i], k) => (r[i] = k)); return r; };
const spearman = (a, b) => { const ra = rank(a), rb = rank(b), n = a.length, m = (n - 1) / 2; let p = 0, x = 0, y = 0; for (let i = 0; i < n; i++) { p += (ra[i] - m) * (rb[i] - m); x += (ra[i] - m) ** 2; y += (rb[i] - m) ** 2; } return p / Math.sqrt(x * y); };
const cells = [];
for (const sg of [10, 20]) for (const v of [3, 4, 5, 6, 7, 8, 9, 10]) {
  const X = runs.filter(r => r.sg === sg && r.v === v), n = X.length;
  cells.push({ sg, v, n, reg: regime(v, sg), s: sw(v), U: X.reduce((a, r) => a + r.U, 0) / n, rmst: X.reduce((a, r) => a + rm(r), 0) / n,
    le2: X.filter(r => r.acq !== null && r.acq <= 2).length / n, acq: X.filter(r => r.acq !== null).length / n });
}
const out = ['# Phase 4C A3 — fresh test of the confirmation-edge revision (pre-registered entry 3; SIMULATED)', '',
  `Frozen edges: σ10 s_c = ${sC(10).toFixed(1)} px, s_d = ${sD(10).toFixed(1)} px; σ20 s_c = ${sC(20).toFixed(1)} px, s_d = ${sD(20).toFixed(1)} px. Gate edge L + 2 = 40 px (not binding: s ≤ 32 px).`, '',
  '| σ DN | commanded °/s | sweep smear px | predicted regime | runs | U per run | predicted U ≥ 5 | measured U ≥ 5 | RMST(15 s) | P(lock ≤ 2 s) | acquired ≤ 15 s |', '|---|---|---|---|---|---|---|---|---|---|---|'];
for (const c of cells) out.push(`| ${c.sg} | ${c.v} | ${c.s.toFixed(1)} | ${c.reg} | ${c.n} | ${c.U.toFixed(1)} | ${c.reg === 'R2' ? 'yes' : 'no'} | ${c.U >= 5 ? 'yes' : 'no'} | ${c.rmst.toFixed(2)} | ${(100 * c.le2).toFixed(1)} % | ${(100 * c.acq).toFixed(1)} % |`);
const ok1 = cells.filter(c => (c.reg === 'R2') === (c.U >= 5)).length, P1 = ok1 >= 14;
const s20 = cells.filter(c => c.sg === 20), best = s20.reduce((a, b) => (b.rmst < a.rmst ? b : a)), worst = s20.reduce((a, b) => (b.rmst > a.rmst ? b : a)), P2 = best.reg === 'R1' && worst.reg === 'R2';
const r3 = s20.filter(c => c.reg === 'R3'), rho = spearman(r3.map(c => c.v), r3.map(c => c.rmst)), P3 = r3.length >= 3 && rho <= -0.8;
const key = r => `${r.cell}|${r.seed}`, A = new Map(runs.filter(r => r.sg === 10 && r.v === 10).map(r => [key(r), r])), Bm = new Map(runs.filter(r => r.sg === 10 && r.v === 8).map(r => [key(r), r]));
const d4 = boot([...A.keys()].filter(k => Bm.has(k)).map(k => rm(A.get(k)) - rm(Bm.get(k)))), P4 = d4.lo > 0;
out.push('', '| prediction | rule | measured | result |', '|---|---|---|---|',
  `| P1 pile-up marks R2 | U ≥ 5 exactly in R2 cells, ≥ 14 of 16 cells | ${ok1}/16 | ${P1 ? 'PASS' : 'FAIL'} |`,
  `| P2 σ20 optimum / worst | RMST minimum in R1, maximum in R2 | min ${best.v} °/s (${best.reg}), max ${worst.v} °/s (${worst.reg}) | ${P2 ? 'PASS' : 'FAIL'} |`,
  `| P3 σ20 lane-end regime | Spearman ρ(v, RMST) ≤ −0.8 over R3 speeds | ρ = ${rho.toFixed(3)} over ${r3.map(c => c.v).join(', ')} °/s | ${P3 ? 'PASS' : 'FAIL'} |`,
  `| P4 σ10 actuator limit is not optimal | paired RMST(10 °/s) − RMST(8 °/s), 95 % CI > 0 | ${d4.mean.toFixed(3)} [${d4.lo.toFixed(3)}, ${d4.hi.toFixed(3)}] s, n = ${d4.n} | ${P4 ? 'PASS' : 'FAIL'} |`,
  '', `**Decision (pre-registered: all four must pass):** the confirmation-edge revision is **${P1 && P2 && P3 && P4 ? 'NOT REJECTED' : 'REJECTED'}** on fresh seeds 104000–104024.`);
console.log(out.join('\n'));

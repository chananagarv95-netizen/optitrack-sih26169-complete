/**
 * Phase 4C R1 validation: model predictions vs SIMULATED campaign measurements (extracts from
 * scripts/phase4c/extract.mjs). Acceptance criteria are those pre-registered (plan A1, A2, B1, EXP-C1).
 *   node research/acquisition-model/validate.mjs <backendDir> --b1 <dir> --c1 <dir> --a2 <dir> --a2dev <dir> --a1 <dir>  > report.md
 * Outputs: (1) predicted feasibility, (2) predicted observability boundary, (3) measured outcome,
 * (4) residual (measured - predicted) and rank correlation.
 */
import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { observability, predict, smearPx } from './model.mjs';
const backend = process.argv[2];
const opt = k => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : null; };
const load = d => (d && existsSync(join(d, 'phase4c-extract.json')) ? JSON.parse(readFileSync(join(d, 'phase4c-extract.json'), 'utf8')) : null);
const f = (x, d = 2) => (x === null || x === undefined || Number.isNaN(x) ? '—' : x.toFixed(d));
const median = xs => { const v = xs.filter(x => x !== null && x !== undefined).sort((a, b) => a - b); return v.length ? v[Math.floor((v.length - 1) / 2)] : null; };
const rank = xs => { const o = xs.map((x, i) => [x, i]).sort((a, b) => a[0] - b[0]); const r = new Array(xs.length); o.forEach(([, i], k) => (r[i] = k)); return r; };
const spearman = (a, b) => { const ra = rank(a), rb = rank(b), n = a.length, ma = (n - 1) / 2; let num = 0, da = 0, db = 0; for (let i = 0; i < n; i++) { num += (ra[i] - ma) * (rb[i] - ma); da += (ra[i] - ma) ** 2; db += (rb[i] - ma) ** 2; } return num / Math.sqrt(da * db); };
const out = ['# Phase 4C acquisition-model validation (model: research/acquisition-model/model.mjs; data SIMULATED)', ''];
const curve = (X, pred) => { const B = {}; for (const r of X.filter(pred)) for (const [b, [n, a]] of Object.entries(r.smearBins)) { (B[b] ??= [0, 0]); B[b][0] += n; B[b][1] += a; } return Object.entries(B).map(([b, [n, a]]) => ({ bin: +b, n, acc: a / n })).sort((p, q) => p.bin - q.bin); };
/** Gate-edge test: predicted acceptance per 2 px bin (centre) vs measured. */
function edgeTest(X, title, cells) {
  out.push(`## Observability boundary (gate edge) — ${title}`, '', 'Prediction: a visible frame is accepted iff Γ_g = s/(L+2) ≤ 1 (and the photometric term ≈ 1 at σ ≤ 10 DN). Measured: visible-frame acceptance per 2 px smear bin (bins with ≥ 50 frames).', '',
    '| cell | arm | L px | predicted edge s* = L+2 | measured edge (first bin < 50 % acceptance) | bins agreeing with prediction | worst disagreeing bin |', '|---|---|---|---|---|---|---|');
  let agreeAll = 0, nAll = 0;
  for (const { cell, arm, L, sigma } of cells) {
    const c = curve(X, r => r.cell.startsWith(cell) && r.arm === arm).filter(x => x.n >= 50);
    const pred = c.map(x => observability(x.bin + 1, L, sigma).pd >= 0.5);
    const meas = c.map(x => x.acc >= 0.5); const agree = pred.filter((p, i) => p === meas[i]).length; agreeAll += agree; nAll += c.length;
    const edge = c.find(x => x.acc < 0.5), bad = c.filter((x, i) => pred[i] !== meas[i]).sort((a, b) => Math.abs(b.acc - 0.5) - Math.abs(a.acc - 0.5))[0];
    out.push(`| ${cell} | ${arm} | ${L} | ${L + 2} | ${edge ? edge.bin + '–' + (edge.bin + 2) : 'none (all ≥ 50 %)'} | ${agree}/${c.length} | ${bad ? `${bad.bin}–${bad.bin + 2} px: ${(100 * bad.acc).toFixed(0)} %` : '—'} |`);
  }
  out.push('', `Pooled bin agreement: ${agreeAll}/${nAll} (${f(100 * agreeAll / Math.max(1, nAll), 1)} %).`, '');
  return agreeAll / Math.max(1, nAll);
}
const B1 = load(opt('b1'));
if (B1) {
  const cells = [];
  for (const [sl, nz] of [['5', 'clean'], ['5', 'sigma10'], ['7_5', 'clean'], ['7_5', 'sigma10'], ['10', 'clean'], ['10', 'sigma10']]) for (const L of [0, 22, 24, 30, 38, 46]) cells.push({ cell: `b1_${sl}_${nz}/`, arm: `cgt_s${L}_lawn`, L, sigma: nz === 'clean' ? 0 : 10 });
  edgeTest(B1, 'B1 (tolerance × slew)', cells);
}
const C1 = load(opt('c1'));
if (C1) {
  const cells = []; const der = (v, e, fp) => Math.ceil(e * (v + 1.1) * 160 / fp) + 2;
  for (const e of [0.3, 0.6, 0.9]) for (const fp of [30, 60]) for (const v of [5, 10]) cells.push({ cell: `c1_e${Math.round(e * 10)}_f${fp}_v${v}/`, arm: 'cgt_sDg_lawn', L: der(v, e, fp), sigma: 0 });
  edgeTest(C1, 'EXP-C1 (exposure × fps × slew)', cells);
}
const A2 = load(opt('a2')), DEV = load(opt('a2dev'));
if (A2 && DEV) {
  out.push('## Acquisition prediction vs measurement — A2 held-out cells (handover h fitted on A2-dev seeds only)', '',
    '| cell | slew °/s | σ DN | h (dev) s | predicted P(lock ≤ 2 s) | measured | residual | predicted RMST s | measured | residual | measured within model bound? |', '|---|---|---|---|---|---|---|---|---|---|---|');
  const pP = [], mP = [], pR = [], mR = []; let bound = 0, n = 0;
  for (const sl of ['5', '7_5', '10']) for (const nz of ['s0', 's10', 's20']) {
    const slew = +sl.replace('_', '.'), sigma = +nz.slice(1), L = Math.ceil(0.6 * (slew + 1.1) * 160 / 30) + 2;
    const dev = DEV.filter(r => r.cell.startsWith(`a2dev_${sl}_${nz}/`));
    const h = median(dev.map(r => r.handover)) ?? 1.0;
    const pr = predict(backend, { slew, sigmaN: sigma, L, h });
    const X = A2.filter(r => r.cell.startsWith(`a2_${sl}_${nz}/`) && r.arm === 'cgt_sD_lawn');
    const mp = X.filter(r => r.acq !== null && r.acq <= 2).length / X.length, mr = X.reduce((a, r) => a + Math.min(15, r.acq ?? 15), 0) / X.length;
    const se = Math.sqrt(mp * (1 - mp) / X.length), inBound = mp <= pr.pLockT + 1.96 * se;
    bound += inBound ? 1 : 0; n++;
    pP.push(pr.pLockT); mP.push(mp); pR.push(pr.rmst); mR.push(mr);
    out.push(`| ${sl.replace('_', '.')}/${nz} | ${slew} | ${sigma} | ${f(h)} | ${f(100 * pr.pLockT, 1)} % | ${f(100 * mp, 1)} % | ${f(100 * (mp - pr.pLockT), 1)} pp | ${f(pr.rmst)} | ${f(mr)} | ${f(mr - pr.rmst)} | ${inBound ? 'yes' : '**no**'} |`);
  }
  const rhoP = spearman(pP, mP), rhoR = spearman(pR, mR);
  const pass = rhoP >= 0.8 && bound === n;
  out.push('', `Spearman ρ (predicted vs measured): P(lock ≤ 2 s) ${f(rhoP, 3)}; RMST ${f(rhoR, 3)}. Cells measured above the model's upper bound (beyond the 95 % binomial margin): ${n - bound}/${n}.`,
    `**A2 (pre-registered: ρ ≥ 0.8 on P(lock ≤ 2 s) AND no cell above the bound): ${pass ? 'PASS' : 'FAIL'}.**`, '');
}
const A1 = load(opt('a1'));
if (A1 && DEV) {
  const h = median(DEV.filter(r => r.cell.startsWith('a2dev_10_s20/')).map(r => r.handover)) ?? 1.0;
  out.push('## A1 — predicted vs measured search speed at σ 20 DN (10 °/s actuator, L = 38 px)', '', `Handover h (dev cell 10 °/s, σ 20) = ${f(h)} s.`, '', '| commanded speed °/s | smear px | Γ_g | Γ_p | predicted per-frame Pd | predicted RMST | measured RMST | residual | predicted P(lock ≤ 2 s) | measured |', '|---|---|---|---|---|---|---|---|---|---|');
  const rows = [];
  for (const v of [4, 5.5, 7, 8.5, 10]) {
    const pr = predict(backend, { slew: 10, searchSpeed: v, sigmaN: 20, L: 38, h }), ob = observability(smearPx(v), 38, 20);
    const X = A1.filter(r => r.arm === `cgt_v${String(v).replace('.', '_')}`);
    const mr = X.reduce((a, r) => a + Math.min(15, r.acq ?? 15), 0) / X.length, mp = X.filter(r => r.acq !== null && r.acq <= 2).length / X.length;
    rows.push({ v, pr: pr.rmst, mr });
    out.push(`| ${v} | ${f(smearPx(v), 1)} | ${f(ob.gammaG, 3)} | ${f(ob.gammaP, 3)} | ${f(ob.pd, 3)} | ${f(pr.rmst)} | ${f(mr)} | ${f(mr - pr.rmst)} | ${f(100 * pr.pLockT, 1)} % | ${f(100 * mp, 1)} % |`);
  }
  const bp = rows.reduce((a, b) => (b.pr < a.pr ? b : a)), bm = rows.reduce((a, b) => (b.mr < a.mr ? b : a));
  out.push('', `Model optimum (this implementation): ${bp.v} °/s. Measured optimum: ${bm.v} °/s. Rank correlation predicted vs measured RMST across speeds: ρ = ${f(spearman(rows.map(r => r.pr), rows.map(r => r.mr)), 3)}.`, '');
}
console.log(out.join('\n'));

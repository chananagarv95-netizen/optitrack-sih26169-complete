/**
 * Phase 4C pre-registered decisions over campaign extracts (scripts/phase4c/extract.mjs).
 * Every rule is copied from docs/PHASE4C_RESEARCH_EXPERIMENT_PLAN.md / docs/phase4c/PREREGISTRATION_LOG.md;
 * nothing here was chosen after seeing results. SIMULATED evidence.
 *   node scripts/phase4c/decide.mjs <b1|c1|a1|d1|d2|p7|dist> <campaignDir> [<campaignDir2>]  > report.md
 * Bootstrap: paired over (cell, seed) units, 10,000 resamples, Math.imul LCG (the Phase 4A fix), seed 26169.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
const [exp, dir, dir2] = process.argv.slice(2);
const load = d => JSON.parse(readFileSync(join(d, 'phase4c-extract.json'), 'utf8'));
const X = load(dir);
const T = 15;
const rmst = r => Math.min(T, r.acq ?? T), le2 = r => (r.acq !== null && r.acq <= 2 ? 1 : 0);
let s = 26169; const rnd = () => (s = (Math.imul(s, 1103515245) + 12345) >>> 0) / 2 ** 32;
function boot(d, B = 10000) {
  const n = d.length; if (!n) return { mean: NaN, lo: NaN, hi: NaN, n: 0 };
  const m = d.reduce((a, b) => a + b, 0) / n, bs = new Float64Array(B); s = 26169;
  for (let b = 0; b < B; b++) { let t = 0; for (let i = 0; i < n; i++) t += d[Math.floor(rnd() * n)]; bs[b] = t / n; }
  bs.sort(); return { mean: m, lo: bs[Math.floor(0.025 * B)], hi: bs[Math.floor(0.975 * B) - 1], n };
}
const f = (x, d = 2) => (x === null || x === undefined || Number.isNaN(x) ? '—' : x.toFixed(d));
const ci = c => `${f(c.mean, 3)} [${f(c.lo, 3)}, ${f(c.hi, 3)}]`;
const pct = (a, b) => (b ? (100 * a / b).toFixed(1) + ' %' : '—');
const sel = (pred) => X.filter(pred);
const median = xs => { const v = xs.filter(x => x !== null && x !== undefined).sort((a, b) => a - b); return v.length ? v[Math.floor((v.length - 1) / 2)] : null; };
function paired(armA, armB, pred = () => true, g = rmst) {
  const key = r => `${r.cell}|${r.seed}`, A = new Map(), B = new Map();
  for (const r of X) if (pred(r)) { if (r.arm === armA) A.set(key(r), r); if (r.arm === armB) B.set(key(r), r); }
  const ks = [...A.keys()].filter(k => B.has(k));
  return boot(ks.map(k => g(A.get(k)) - g(B.get(k))));
}
function armRow(arm, pred = () => true) {
  const r = sel(x => x.arm === arm && pred(x)), n = r.length;
  const vis = r.reduce((a, x) => a + x.visFrames, 0), acc = r.reduce((a, x) => a + x.visAccepted, 0);
  return { arm, n, le2: r.reduce((a, x) => a + le2(x), 0), rmst: r.reduce((a, x) => a + rmst(x), 0) / Math.max(1, n), acquired: r.filter(x => x.acq !== null).length,
    hand: median(r.map(x => x.handover)), visAcc: vis ? acc / vis : NaN, falseLocks: r.reduce((a, x) => a + (x.falseLocks ?? 0), 0), wrong: r.reduce((a, x) => a + (x.wrongLocks ?? 0), 0),
    chatter: r.reduce((a, x) => a + x.chatter, 0), early: median(r.map(x => x.earlyErrMax)), contra: r.reduce((a, x) => a + x.contradiction, 0), ps17: r.reduce((a, x) => a + x.ps17, 0), ps18: r.reduce((a, x) => a + x.ps18, 0) };
}
const head = '| arm | runs | P(lock ≤ 2 s) | RMST(15 s) | acquired ≤ 15 s | median handover s | visible-frame acceptance | false-lock events | wrong-target | lock-exit chatter | median early-lock max err px | contradictions |\n|---|---|---|---|---|---|---|---|---|---|---|---|';
const line = a => `| ${a.arm} | ${a.n} | ${pct(a.le2, a.n)} | ${f(a.rmst)} | ${pct(a.acquired, a.n)} | ${f(a.hand)} | ${f(100 * a.visAcc, 2)} % | ${a.falseLocks} | ${a.wrong} | ${a.chatter} | ${f(a.early, 1)} | ${a.contra} |`;
const arms = [...new Set(X.map(r => r.arm))];
const strata = [...new Set(X.map(r => r.cell.split('/')[0]))];
const out = [];
const table = (pred, title) => { out.push(`### ${title}`, '', head, ...arms.map(a => line(armRow(a, pred))), ''); };
/** Smear-bin acceptance (visible frames) for one arm; returns [{bin, n, acc}] */
function smearCurve(arm, pred = () => true) {
  const B = {}; for (const r of sel(x => x.arm === arm && pred(x))) for (const [b, [n, a]] of Object.entries(r.smearBins)) { (B[b] ??= [0, 0]); B[b][0] += n; B[b][1] += a; }
  return Object.entries(B).map(([b, [n, a]]) => ({ bin: +b, n, acc: a / n })).sort((p, q) => p.bin - q.bin);
}

if (exp === 'b1') {
  out.push('# Phase 4C B1 — smear tolerance × slew (P1 physical smear)', '', 'Hypotheses (pre-registered): (i) the gate edge v_gate(L) predicts acceptance; at 10 °/s L = 24 px FAILS while derived 38 px succeeds. (ii) derived is the smallest tolerance with no acquisition penalty.', '');
  for (const st of strata) table(r => r.cell.startsWith(st + '/'), st);
  const der = { '5': 22, '7_5': 30, '10': 38 };
  out.push('## Decision', '');
  for (const [sl, L] of Object.entries(der)) {
    const pred = r => r.cell.startsWith(`b1_${sl}_`);
    for (const Lx of [0, 22, 24, 30, 38, 46].filter(x => x !== L)) {
      const d = paired(`cgt_s${Lx}_lawn`, `cgt_s${L}_lawn`, pred);
      out.push(`- slew ${sl.replace('_', '.')} °/s: Δ RMST (L=${Lx} − derived ${L}) = ${ci(d)} s`);
    }
  }
  const p10 = r => r.cell.startsWith('b1_10_');
  const d24 = paired('cgt_s24_lawn', 'cgt_s38_lawn', p10), a24 = armRow('cgt_s24_lawn', p10), a38 = armRow('cgt_s38_lawn', p10);
  const iRej = d24.lo <= 0 && d24.hi >= 0 && Math.abs(a24.visAcc - a38.visAcc) <= 0.05;
  out.push('', `**(i) at 10 °/s:** Δ RMST (24 − 38) = ${ci(d24)} s; visible-frame acceptance 24 px ${f(100 * a24.visAcc, 2)} % vs 38 px ${f(100 * a38.visAcc, 2)} %. Rejection rule: CI contains 0 AND acceptance within 5 pp → ${iRej ? '**(i) REJECTED**' : '**(i) NOT REJECTED**'}.`);
  let iiRej = false; const lines = [];
  for (const [sl, L] of Object.entries(der)) for (const Lx of [0, 22, 24, 30, 38, 46].filter(x => x > L)) { const d = paired(`cgt_s${Lx}_lawn`, `cgt_s${L}_lawn`, r => r.cell.startsWith(`b1_${sl}_`)); if (d.hi < 0) { iiRej = true; lines.push(`L=${Lx} beats derived ${L} at ${sl.replace('_', '.')} °/s: ${ci(d)}`); } }
  out.push(`**(ii) derived smallest without penalty:** rejection rule: any L > derived beats derived (CI excluding 0) → ${iiRej ? '**(ii) REJECTED** — ' + lines.join('; ') : '**(ii) NOT REJECTED**'}.`, '');
  out.push('## Gate-edge test: visible-frame acceptance by per-frame smear (2 px bins), clean + σ10 pooled', '');
  for (const sl of Object.keys(der)) for (const L of [0, 22, 24, 30, 38, 46]) {
    const c = smearCurve(`cgt_s${L}_lawn`, r => r.cell.startsWith(`b1_${sl}_`)).filter(x => x.n >= 50);
    out.push(`- ${sl.replace('_', '.')} °/s, L=${L} (predicted edge s ≤ ${L + 2} px): ` + c.map(x => `${x.bin}:${(100 * x.acc).toFixed(0)}%`).join(' '));
  }
}
if (exp === 'c1') {
  out.push('# Phase 4C EXP-C1 — exposure fraction × fps × slew, generalised derived tolerance', '', 'Hypothesis (pre-registered): visible-frame acceptance ≥ 99 % in every cell. Rejection: any cell below 99 %.', '');
  const rows = strata.map(st => ({ st, ...armRow('cgt_sDg_lawn', r => r.cell.startsWith(st + '/')) }));
  out.push('| cell | runs | visible-frame acceptance | P(lock ≤ 2 s) | RMST | median handover |', '|---|---|---|---|---|---|', ...rows.map(r => `| ${r.st} | ${r.n} | ${f(100 * r.visAcc, 2)} % | ${pct(r.le2, r.n)} | ${f(r.rmst)} | ${f(r.hand)} |`), '');
  const fail = rows.filter(r => r.visAcc < 0.99);
  out.push(`**Decision:** ${fail.length ? `**REJECTED** — ${fail.length} of ${rows.length} cells below 99 %: ${fail.map(r => `${r.st} (${f(100 * r.visAcc, 2)} %)`).join(', ')}` : '**NOT REJECTED** — every cell ≥ 99 %'}.`, '');
  out.push('## Acceptance by per-frame smear (2 px bins)', '', ...strata.map(st => `- ${st}: ` + smearCurve('cgt_sDg_lawn', r => r.cell.startsWith(st + '/')).filter(x => x.n >= 50).map(x => `${x.bin}:${(100 * x.acc).toFixed(0)}%`).join(' ')));
}
if (exp === 'a1') {
  out.push('# Phase 4C A1 — commanded search speed at σ 20 DN, 10 °/s actuator', '', 'Prediction (pre-registered, Phase 4B §d.3): RMST-optimal speed 5.5 ± 1.5 °/s; 10 °/s worse than 5.5. Rejected if the optimum is 10 °/s, ties 10 °/s, or lies outside [4, 7] °/s.', '');
  table(() => true, 'all cells (4 motions × 25 seeds per arm)');
  const v = ['4', '5_5', '7', '8_5', '10'], rows = v.map(x => ({ x: +x.replace('_', '.'), ...armRow(`cgt_v${x}`) }));
  const best = rows.reduce((a, b) => (b.rmst < a.rmst ? b : a));
  const d10 = paired('cgt_v10', `cgt_v${String(best.x).replace('.', '_')}`);
  const tie10 = best.x === 10 || (d10.lo <= 0);
  const verdict = best.x === 10 || tie10 || best.x < 4 || best.x > 7 ? 'REJECTED' : 'NOT REJECTED';
  out.push(`**RMST-optimal commanded speed:** ${best.x} °/s (RMST ${f(best.rmst)} s). Δ RMST (10 °/s − best) = ${ci(d10)} s.`, `**Decision: prediction ${verdict}.**`, '');
  out.push('Acceptance by smear: ', ...v.map(x => `- v=${x.replace('_', '.')}: ` + smearCurve(`cgt_v${x}`).filter(b => b.n >= 50).map(b => `${b.bin}:${(100 * b.acc).toFixed(0)}%`).join(' ')));
}
if (exp === 'd1') {
  out.push('# Phase 4C D1 — search pattern on the P1 renderer', '', 'Hypothesis: lawnmower still beats spiral at 10 °/s once smear is physical. Rejection: lawnmower not better than spiral at 10 °/s (CI).', '');
  for (const st of strata) table(r => r.cell.startsWith(st + '/'), st);
  for (const st of strata) { const d = paired('cgt_sD_lawn', 'cgt_sD_spiral', r => r.cell.startsWith(st + '/')); const d2 = paired('cgt_sD_lawn', 'cgt_sD_spiralcs', r => r.cell.startsWith(st + '/')); out.push(`- ${st}: Δ RMST (lawn − spiral) ${ci(d)} s; (lawn − spiral_cs) ${ci(d2)} s`); }
  const d10 = paired('cgt_sD_lawn', 'cgt_sD_spiral', r => r.cell.startsWith('d1_10_'));
  out.push('', `**Decision (10 °/s pooled):** Δ RMST (lawn − spiral) = ${ci(d10)} s → ${d10.hi < 0 ? '**NOT REJECTED** (lawnmower still better)' : '**REJECTED** (lawnmower not better at 10 °/s)'}.`);
}
if (exp === 'd2') {
  out.push('# Phase 4C D2 — fast pull-in after the first confident detection', '', 'Rule (pre-registered): primary P(lock ≤ 2 s) paired (CI excluding 0) AND median acceptance→lock < 0.7 s; guards: lock-exit chatter, false-lock events, PS-17 early-lock error (median max error first 2 s) not worse.', '');
  for (const st of strata) table(r => r.cell.startsWith(st + '/'), st);
  out.push('## Decision per arm (pooled 5 + 10 °/s, and per slew)', '');
  for (const a of ['cgt_ptos', 'cgt_ptos_smear', 'cgt_ptos_lead']) {
    for (const [name, pred] of [['pooled', () => true], ['5 °/s', r => r.cell.startsWith('d2_5/')], ['10 °/s', r => r.cell.startsWith('d2_10/')]]) {
      const d = paired(a, 'cgt_pid', pred, le2), A = armRow(a, pred), P = armRow('cgt_pid', pred);
      const guards = A.chatter <= P.chatter && A.falseLocks <= P.falseLocks && (A.early ?? 0) <= (P.early ?? 0) * 1.0 + 1e-9;
      const pass = d.lo > 0 && A.hand !== null && A.hand < 0.7 && guards;
      out.push(`- **${a}** ${name}: Δ P(lock ≤ 2 s) = ${ci(d)}; median handover ${f(A.hand)} s (pid ${f(P.hand)}); chatter ${A.chatter} (pid ${P.chatter}); false locks ${A.falseLocks} (pid ${P.falseLocks}); early-lock err ${f(A.early, 1)} px (pid ${f(P.early, 1)}) → ${pass ? '**PASS**' : '**FAIL**'}`);
    }
  }
}
if (exp === 'p7') {
  out.push('# Phase 4C Phase 7 — search strategy (lawnmower / constant-speed spiral / uncertainty-aware greedy)', '', 'Rule (pre-registered, entry 2): an arm replaces lawnmower only if RMST(15 s) AND P(lock ≤ 2 s) both improve (paired CI excluding 0) on the acquisition strata, with no increase in false-lock / wrong-target locks, no loss of ≤ 1 s reacquisitions on the occlusion strata, and no new feasibility contradiction.', '');
  for (const st of strata) table(r => r.cell.startsWith(st + '/'), st);
  const acqP = r => r.cell.includes('_acq/'), occP = r => r.cell.includes('_occl/');
  const reacq1 = (arm) => { const ev = sel(x => x.arm === arm && occP(x)).flatMap(x => x.reacq); return { n: ev.length, ok: ev.filter(v => v !== null && v <= 1).length }; };
  for (const a of ['cgt_sD_spiralcs', 'cgt_sD_greedy']) {
    const dR = paired(a, 'cgt_sD_lawn', acqP), dP = paired(a, 'cgt_sD_lawn', acqP, le2), dF = paired(a, 'cgt_sD_lawn', () => true, r => (r.falseLocks ?? 0) + (r.wrongLocks ?? 0));
    const ra = reacq1(a), rl = reacq1('cgt_sD_lawn'), ca = armRow(a).contra, cl = armRow('cgt_sD_lawn').contra;
    const pass = dR.hi < 0 && dP.lo > 0 && dF.hi <= 0 && ra.ok >= rl.ok && ca <= cl;
    out.push(`- **${a}** vs lawnmower: Δ RMST ${ci(dR)} s; Δ P(lock ≤ 2 s) ${ci(dP)}; Δ (false + wrong locks) ${ci(dF)}; ≤ 1 s reacquisitions ${ra.ok}/${ra.n} (lawn ${rl.ok}/${rl.n}); contradictions ${ca} (lawn ${cl}) → ${pass ? '**PROMOTE**' : '**lawnmower stays**'}`);
  }
}
if (exp === 'dist') {
  out.push('# Phase 4C DIST-4C — disturbance campaign on the P1 renderer (pre/post vs Phase 4A) + atmosphere family', '');
  const Y = dir2 ? load(dir2) : [];
  const cases = [...new Set(X.map(r => r.cell))].sort();
  out.push('| cell | arm | 4C lock retention proxy: PS-18 pass | 4A PS-18 pass | 4C PS-17 pass | 4A PS-17 pass | 4C false locks | 4A false locks | 4C wrong-target | 4C visible-frame acceptance |', '|---|---|---|---|---|---|---|---|---|---|');
  for (const c of cases) for (const a of ['baseline', 'cgt']) {
    const r = X.filter(x => x.cell === c && x.arm === a), q = Y.filter(x => x.cell === c && x.arm === a);
    const vis = r.reduce((s_, x) => s_ + x.visFrames, 0), acc = r.reduce((s_, x) => s_ + x.visAccepted, 0);
    out.push(`| ${c} | ${a} | ${r.reduce((s_, x) => s_ + x.ps18, 0)}/${r.length} | ${q.length ? q.reduce((s_, x) => s_ + x.ps18, 0) + '/' + q.length : '—'} | ${r.reduce((s_, x) => s_ + x.ps17, 0)}/${r.length} | ${q.length ? q.reduce((s_, x) => s_ + x.ps17, 0) + '/' + q.length : '—'} | ${r.reduce((s_, x) => s_ + (x.falseLocks ?? 0), 0)} | ${q.length ? q.reduce((s_, x) => s_ + (x.falseLocks ?? 0), 0) : '—'} | ${r.reduce((s_, x) => s_ + (x.wrongLocks ?? 0), 0)} | ${f(100 * acc / Math.max(1, vis), 1)} % |`);
  }
}
console.log(out.join('\n'));

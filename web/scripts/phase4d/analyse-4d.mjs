/**
 * Phase 4D pre-registered analyses (docs/phase4d/PREREGISTRATION_4D.md entries 4D-1 .. 4D-3). SIMULATED.
 * Inputs: campaign dirs holding phase4c-extract.json (scripts/phase4c/extract.mjs) and phase4d-extract.json
 * (scripts/phase4d/extract-4d.mjs); prediction files (research/acquisition-feasibility/predict.mjs).
 * Every CI is seed-clustered (correction 4C-4): 10,000 resamples of seeds, Math.imul LCG, seed 26169.
 *   node scripts/phase4d/analyse-4d.mjs p5 <campaignDir>
 *   node scripts/phase4d/analyse-4d.mjs p4 <campaignDir> [controlArm=lawn]
 *   node scripts/phase4d/analyse-4d.mjs validate <pred.json,...> <campaignDir,...> [--p5 <p5CampaignDir> <p5pred.json>]
 */
import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
const T = 15;
const load = d => {
  const a = JSON.parse(readFileSync(join(d, 'phase4c-extract.json'), 'utf8')), b = existsSync(join(d, 'phase4d-extract.json')) ? JSON.parse(readFileSync(join(d, 'phase4d-extract.json'), 'utf8')) : [];
  const B = new Map(b.map(r => [`${r.cell}|${r.seed}|${r.arm}`, r]));
  return a.map(r => ({ ...r, ...(B.get(`${r.cell}|${r.seed}|${r.arm}`) ?? {}), stratum: r.cell.split('/')[0] }));
};
const rmst = r => Math.min(T, r.acq ?? T), le2 = r => (r.acq !== null && r.acq <= 2 ? 1 : 0), le15 = r => (r.acq !== null ? 1 : 0);
let s0 = 26169; const rnd = () => (s0 = (Math.imul(s0, 1103515245) + 12345) >>> 0) / 2 ** 32;
const f = (x, d = 2) => (x === null || x === undefined || Number.isNaN(x) ? '—' : x.toFixed(d));
const med = a => { const v = a.filter(x => x !== null && x !== undefined && Number.isFinite(x)).sort((x, y) => x - y); return v.length ? v[Math.floor((v.length - 1) / 2)] : null; };
/** Seed-clustered paired difference g(A) - g(B) over runs matched by (cell, seed). */
function paired(X, a, b, pred, g, B = 10000) {
  const A = new Map(), Bm = new Map(), key = r => `${r.cell}|${r.seed}`;
  for (const r of X) if (pred(r)) { if (r.arm === a) A.set(key(r), r); if (r.arm === b) Bm.set(key(r), r); }
  const by = new Map(); let t = 0, n = 0;
  for (const [k, r] of A) { if (!Bm.has(k)) continue; const d = g(r) - g(Bm.get(k)); t += d; n++; const v = by.get(r.seed) ?? [0, 0]; v[0] += d; v[1]++; by.set(r.seed, v); }
  const G = [...by.values()], bs = new Float64Array(B); s0 = 26169;
  for (let i = 0; i < B; i++) { let x = 0, c = 0; for (let j = 0; j < G.length; j++) { const q = G[Math.floor(rnd() * G.length)]; x += q[0]; c += q[1]; } bs[i] = x / c; }
  bs.sort(); return { mean: n ? t / n : NaN, lo: bs[Math.floor(0.025 * B)], hi: bs[Math.floor(0.975 * B) - 1], n, seeds: G.length };
}
/** Seed-clustered SE of a cell mean. */
function clusterSE(R, g, B = 2000) {
  const by = new Map(); for (const r of R) { const v = by.get(r.seed) ?? [0, 0]; v[0] += g(r); v[1]++; by.set(r.seed, v); }
  const G = [...by.values()], m = []; s0 = 26169;
  for (let i = 0; i < B; i++) { let x = 0, c = 0; for (let j = 0; j < G.length; j++) { const q = G[Math.floor(rnd() * G.length)]; x += q[0]; c += q[1]; } m.push(x / c); }
  const mu = m.reduce((a, b) => a + b, 0) / B; return Math.sqrt(m.reduce((a, b) => a + (b - mu) ** 2, 0) / (B - 1));
}
const ci = c => `${f(c.mean, 3)} [${f(c.lo, 3)}, ${f(c.hi, 3)}]`;
function armRow(R) {
  const n = R.length, sum = g => R.reduce((a, r) => a + g(r), 0);
  return { n, p2: sum(le2) / n, rmst: sum(rmst) / n, p15: sum(le15) / n, medAcq: med(R.map(r => r.acq)), medVis: med(R.map(r => r.tVisCentre)), medV2l: med(R.map(r => r.v2l)),
    det: sum(r => r.scanAcc ?? 0) / Math.max(1, sum(r => r.scanVis ?? 0)), load: sum(r => r.scanAccAll ?? 0) / n, pile: sum(r => r.pileUp ?? 0) / n,
    smearMed: med(R.map(r => r.smearMed)), smearP95: med(R.map(r => r.smearP95)), falseL: sum(r => r.falseLocks ?? 0), wrongL: sum(r => r.wrongLocks ?? 0),
    ps17: sum(r => r.ps17) / n, ps18: sum(r => r.ps18) / n, early: med(R.map(r => r.earlyErrMax)), trackRms: med(R.map(r => r.trackRmsPx)), hold: sum(r => r.holdFrames ?? 0) / n,
    reacq1: (() => { const e = R.flatMap(r => r.reacq ?? []); return e.length ? `${e.filter(x => x !== null && x <= 1).length}/${e.length}` : '—'; })() };
}
const out = []; const [mode, ...args] = process.argv.slice(2);
const HEAD = '| arm | runs | P(acq ≤ 2 s) | RMST(15 s) | P(acq ≤ 15 s) | median first-visible s | median vis→lock s | per-frame detection (SCANNING, visible) | detector load (accepted SCANNING frames / run) | pile-up / run | smear median / p95 px | false-lock ev. | wrong-target ev. | PS-17 pass | PS-18 pass | ≤ 1 s reacq. | median early-lock max err px | median track RMS px | hold frames / run |\n|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|';
const line = (a, x) => `| ${a} | ${x.n} | ${f(100 * x.p2, 1)} % | ${f(x.rmst)} | ${f(100 * x.p15, 0)} % | ${f(x.medVis)} | ${f(x.medV2l)} | ${f(100 * x.det, 1)} % | ${f(x.load, 1)} | ${f(x.pile, 1)} | ${f(x.smearMed, 1)} / ${f(x.smearP95, 1)} | ${x.falseL} | ${x.wrongL} | ${f(100 * x.ps17, 0)} % | ${f(100 * x.ps18, 0)} % | ${x.reacq1} | ${f(x.early, 1)} | ${f(x.trackRms, 2)} | ${f(x.hold, 1)} |`;

if (mode === 'p5') {
  const X = load(args[0]), strata = [...new Set(X.map(r => r.stratum))].sort();
  out.push('# Phase 4D Phase 5 — operating-point study of the commanded search speed (entry 4D-1; SIMULATED)', '');
  const groupsOut = {};
  for (const st of strata) {
    const S = X.filter(r => r.stratum === st), arms = [...new Set(S.map(r => r.arm))].sort((a, b) => +a.split('_v')[1] - +b.split('_v')[1]);
    const rows = arms.map(a => ({ a, v: +a.split('_v')[1], ...armRow(S.filter(r => r.arm === a)) }));
    const best = rows.reduce((p, q) => (q.rmst < p.rmst ? q : p)), bestP = rows.reduce((p, q) => (q.p2 > p.p2 ? q : p));
    const d = rows.map(r => ({ ...r, dR: r.a === best.a ? null : paired(S, r.a, best.a, x => true, rmst), dP: r.a === bestP.a ? null : paired(S, bestP.a, r.a, x => true, le2) }));
    const region = d.filter(r => r.dR === null || (r.dR.lo <= 0 && r.dR.hi >= 0)).map(r => r.v), regionP = d.filter(r => r.dP === null || (r.dP.lo <= 0 && r.dP.hi >= 0)).map(r => r.v);
    const vs = rows.map(r => r.v), lo = Math.min(...vs), hi = Math.max(...vs);
    const ext = v => d.find(r => r.v === v), interior = best.v !== lo && best.v !== hi && ext(lo).dR && ext(lo).dR.lo > 0 && ext(hi).dR && ext(hi).dR.lo > 0;
    groupsOut[st] = { best: best.v, region, regionP, interior };
    out.push(`## ${st}`, '', HEAD, ...rows.map(r => line(r.a, r)), '',
      '| speed °/s | Δ RMST vs best (s) [seed-clustered 95 % CI] | Δ P(≤ 2 s) best − this [CI] |', '|---|---|---|',
      ...d.map(r => `| ${r.v} | ${r.dR ? ci(r.dR) : '**best**'} | ${r.dP ? ci(r.dP) : '**best**'} |`), '',
      `**RMST-optimal speed:** ${best.v} °/s. **Optimum region (RMST, CI contains 0):** {${region.join(', ')}} °/s. **Interior optimum:** ${interior ? 'YES' : 'NO'} (tested ${lo}–${hi} °/s). **P(≤ 2 s) best:** ${bestP.v} °/s, region {${regionP.join(', ')}}.`, '');
  }
  const h = groupsOut['p5_a10_s20'];
  if (h) out.push(`## Hypothesis "optimum 5.5 ± 1.5 °/s" (σ 20 DN, 10 °/s actuator)`, '', `Measured optimum region {${h.region.join(', ')}} °/s → ${h.region.every(v => v >= 4 && v <= 7) && h.region.some(v => v >= 4 && v <= 7) ? '**SUPPORTED**' : '**NOT SUPPORTED**'} (pre-registered: the region lies within [4, 7] and contains a speed in it).`, '');
  out.push('```json', JSON.stringify(groupsOut), '```');
}
if (mode === 'p4') {
  const X = args[0].split(',').flatMap(load), ctrl = args[1] ?? 'lawn', strata = [...new Set(X.map(r => r.stratum))].sort(), arms = [...new Set(X.map(r => r.arm))].filter(a => a !== ctrl);
  const core = strata.filter(s => /_s(0|10|20)$/.test(s));
  out.push(`# Phase 4D — search / acquisition strategies vs \`${ctrl}\` (pre-registered; SIMULATED)`, '');
  for (const st of strata) out.push(`## ${st}`, '', HEAD, ...[ctrl, ...arms].map(a => line(a, armRow(X.filter(r => r.stratum === st && r.arm === a)))), '');
  out.push('## Decisions (seed-clustered 95 % CIs; rule of entry 4D-1)', '', '| arm | scope | Δ P(≤ 2 s) | Δ RMST s | Δ P(≤ 15 s) | Δ (false + wrong) / run | Δ median early-lock err px | verdict |', '|---|---|---|---|---|---|---|---|');
  const verdicts = {};
  for (const a of arms) for (const [scope, pred] of [['pooled (6 core strata)', r => core.includes(r.stratum)], ...strata.map(st => [st, r => r.stratum === st])]) {
    const dP = paired(X, a, ctrl, pred, le2), dR = paired(X, a, ctrl, pred, rmst), d15 = paired(X, a, ctrl, pred, le15), dF = paired(X, a, ctrl, pred, r => (r.falseLocks ?? 0) + (r.wrongLocks ?? 0));
    const ea = med(X.filter(r => pred(r) && r.arm === a).map(r => r.earlyErrMax)), ec = med(X.filter(r => pred(r) && r.arm === ctrl).map(r => r.earlyErrMax));
    const imp = dP.lo > 0 || dR.hi < 0 || d15.lo > 0, wor = dP.hi < 0 || dR.lo > 0 || d15.hi < 0, guards = dF.hi <= 0.02 && (ea ?? 0) <= (ec ?? 0) + 1;
    const v = imp && !wor && guards ? 'BETTER' : wor && !imp ? 'WORSE' : imp && !guards ? 'NO DIFFERENCE SHOWN (guard failed)' : 'NO DIFFERENCE SHOWN';
    if (scope.startsWith('pooled')) verdicts[a] = v;
    out.push(`| ${a} | ${scope} | ${ci(dP)} | ${ci(dR)} | ${ci(d15)} | ${ci(dF)} | ${f((ea ?? NaN) - (ec ?? NaN), 1)} | **${v}** |`);
  }
  out.push('', '```json', JSON.stringify(verdicts), '```');
}
if (mode === 'validate') {
  const [predList, dirList] = args, P = predList.split(',').flatMap(p => JSON.parse(readFileSync(p, 'utf8'))).map(p => ({ ...p, tVis: p.tVis ?? Infinity }));
  const X = dirList.split(',').flatMap(load), M = new Map(X.map(r => [`${r.cell}|${r.seed}|${r.arm}`, r]));
  const cells = {}; let visOk = 0, visN = 0, contra = []; const labels = {};
  for (const p of P) {
    const m = M.get(`${p.cell}|${p.seed}|${p.arm}`); if (!m) continue;
    const st = p.cell.split('/')[0], k = `${st} ${p.arm}`; (cells[k] ??= { st, arm: p.arm, pairs: [] }).pairs.push([p, m]);
    if (!/_(j|p)\d+$/.test(st)) { visN++; const tv = m.tVisCentre ?? Infinity; if ((tv === Infinity && p.tVis === Infinity) || Math.abs(tv - p.tVis) < 0.02) visOk++; }
    (labels[p.label] ??= { n: 0, le2: 0 }).n++; if (le2(m)) labels[p.label].le2++;
    if (p.label === 'COVERAGE_LIMITED' && le2(m)) contra.push(`${p.cell} ${p.arm} seed ${p.seed}: predicted first visibility ${f(p.tVis)} s, measured lock ${f(m.acq)} s`);
  }
  const rows = Object.values(cells).map(c => {
    const R = c.pairs.map(x => x[1]), n = R.length, mp = R.reduce((a, r) => a + le2(r), 0) / n, mr = R.reduce((a, r) => a + rmst(r), 0) / n;
    const pp = c.pairs.reduce((a, [p]) => a + p.pLockT, 0) / n, pr = c.pairs.reduce((a, [p]) => a + p.rmst, 0) / n, sm = c.pairs.reduce((a, [p]) => a + p.sweepSmearMax, 0) / n;
    return { ...c, n, mp, mr, pp, pr, sm, se: clusterSE(R, le2) };
  }).sort((a, b) => (a.st + a.arm < b.st + b.arm ? -1 : 1));
  const rk = x => { const o = x.map((v, i) => [v, i]).sort((a, b) => a[0] - b[0]), r = []; o.forEach(([, i], k) => (r[i] = k)); return r; };
  const sp = (a, b) => { const ra = rk(a), rb = rk(b), n = a.length, m = (n - 1) / 2; let p = 0, x = 0, y = 0; for (let i = 0; i < n; i++) { p += (ra[i] - m) * (rb[i] - m); x += (ra[i] - m) ** 2; y += (rb[i] - m) ** 2; } return p / Math.sqrt(x * y); };
  out.push('# Phase 4D — engine (model v1.1) vs measured, fresh seeds (pre-registered F1–F9; SIMULATED)', '',
    '| stratum | arm | runs | pred P(≤ 2 s) | meas | clustered SE | pred RMST | meas | residual | F3 ok | F4 ok |', '|---|---|---|---|---|---|---|---|---|---|---|');
  for (const r of rows) { r.f3 = Math.abs(r.mr - r.pr) <= 1; r.f4 = Math.abs(r.mp - r.pp) <= Math.max(0.05, 2 * r.se);
    out.push(`| ${r.st} | ${r.arm} | ${r.n} | ${f(100 * r.pp, 1)} % | ${f(100 * r.mp, 1)} % | ${f(100 * r.se, 1)} | ${f(r.pr)} | ${f(r.mr)} | ${f(r.mr - r.pr)} | ${r.f3 ? 'yes' : '**no**'} | ${r.f4 ? 'yes' : '**no**'} |`); }
  const core = rows.filter(r => !/_(j|p)\d+$/.test(r.st)), dist = rows.filter(r => /_(j|p)\d+$/.test(r.st)), hold = rows.filter(r => /hold/.test(r.arm));
  const rho = sp(core.map(r => r.pr), core.map(r => r.mr)), f3 = core.filter(r => r.f3).length / core.length, f4 = core.filter(r => r.f4).length / core.length;
  out.push('', `- **F1 geometry:** first visibility exact in ${visOk}/${visN} non-jitter/platform runs (${f(100 * visOk / Math.max(1, visN), 2)} %) → ${visOk / Math.max(1, visN) >= 0.99 ? 'PASS' : '**FAIL**'}`,
    `- **F2 ranking:** Spearman ρ(pred, meas RMST) over ${core.length} cells = ${f(rho, 3)} → ${rho >= 0.9 ? 'PASS' : '**FAIL**'}`,
    `- **F3 RMST accuracy:** |residual| ≤ 1 s in ${core.filter(r => r.f3).length}/${core.length} cells (${f(100 * f3, 0)} %) → ${f3 >= 0.8 ? 'PASS' : '**FAIL**'}`,
    `- **F4 P(≤ 2 s) accuracy:** within max(5 pp, 2 SE) in ${core.filter(r => r.f4).length}/${core.length} cells (${f(100 * f4, 0)} %) → ${f4 >= 0.9 ? 'PASS' : '**FAIL**'}`);
  if (dist.length) out.push(`- **F7 jitter / platform:** ${dist.filter(r => r.f3 && r.f4).length}/${dist.length} cells within both tolerances → ${dist.every(r => r.f3 && r.f4) ? 'PASS' : '**FAIL** (' + dist.filter(r => !(r.f3 && r.f4)).map(r => `${r.st} ${r.arm}`).join(', ') + ')'}`);
  if (hold.length) out.push(`- **F9 hold model:** |RMST residual| ≤ 1 s in ${hold.filter(r => r.f3).length}/${hold.length} hold-arm cells → ${hold.filter(r => r.f3).length / hold.length >= 0.8 ? 'PASS' : '**FAIL**'}`);
  // F6: residual vs predicted smear, slope with a seed-clustered bootstrap (resample seeds, recompute cell means).
  const ix = process.argv.indexOf('--p5');
  if (ix > 0) {
    const p5dir = process.argv[ix + 1], g = JSON.parse(readFileSync(join(p5dir, 'P5_GROUPS.json'), 'utf8'));
    const p5rows = rows.filter(r => r.st.startsWith('p5_')), seeds = [...new Set(p5rows.flatMap(r => r.pairs.map(([p]) => p.seed)))];
    const slopeOf = w => { const pts = p5rows.map(r => { let mr = 0, pr = 0, n = 0; for (const [p, m] of r.pairs) { const k = w.get(p.seed) ?? 0; mr += k * rmst(m); pr += k * p.rmst; n += k; } return [r.sm, n ? (mr - pr) / n : 0]; });
      const mx = pts.reduce((a, p) => a + p[0], 0) / pts.length, my = pts.reduce((a, p) => a + p[1], 0) / pts.length;
      return pts.reduce((a, p) => a + (p[0] - mx) * (p[1] - my), 0) / pts.reduce((a, p) => a + (p[0] - mx) ** 2, 0); };
    const base = slopeOf(new Map(seeds.map(s => [s, 1]))), bs = []; s0 = 26169;
    for (let i = 0; i < 2000; i++) { const w = new Map(); for (let j = 0; j < seeds.length; j++) { const s = seeds[Math.floor(rnd() * seeds.length)]; w.set(s, (w.get(s) ?? 0) + 1); } bs.push(slopeOf(w)); }
    bs.sort((a, b) => a - b); const lo = bs[50], hi = bs[1949];
    out.push(`- **F6 blur bias:** slope of (meas − pred RMST) on predicted max visible smear = ${f(base, 4)} s/px [${f(lo, 4)}, ${f(hi, 4)}] → ${(lo <= 0 && hi >= 0) || Math.abs(base) <= 0.03 ? 'PASS' : '**FAIL**'}`);
    let ok = 0, tot = 0; const det = [];
    for (const [st, G] of Object.entries(g)) {
      const pr = p5rows.filter(r => r.st === st); if (!pr.length) continue;
      const predBest = pr.reduce((a, b) => (b.pr < a.pr ? b : a)), v = +predBest.arm.split('_v')[1]; tot++; const inR = G.region.includes(v); if (inR) ok++;
      det.push(`${st}: predicted optimum ${v} °/s, measured region {${G.region.join(', ')}} ${inR ? '✓' : '✗'}`);
    }
    out.push(`- **F5 optimum slew region:** ${ok}/${tot} groups → ${ok >= tot - 1 ? 'PASS' : '**FAIL**'} (${det.join('; ')})`);
  }
  out.push('', '**Feasibility labels vs measured lock ≤ 2 s:** ' + Object.entries(labels).map(([k, v]) => `${k} ${v.n} runs, ${v.le2} locked ≤ 2 s`).join('; ') + '.',
    `**Label contradictions** (COVERAGE_LIMITED but measured ≤ 2 s): ${contra.length}${contra.length ? '\n' + contra.map(x => '  - ' + x).join('\n') : ''}`);
}
console.log(out.join('\n'));

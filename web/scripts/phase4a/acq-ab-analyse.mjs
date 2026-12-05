/**
 * Analysis of the Phase 4A acquisition A/B, exactly as pre-registered in
 * docs/phase4a/ACQUISITION_AB_PROTOCOL.md (written before any result was read).
 *   node scripts/phase4a/acq-ab-analyse.mjs <campaign out dir> > <dir>/AB_RESULTS.md
 * Uses only the runner's per-run evaluations (evals/*.json). SIMULATED evidence.
 */
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
const dir = process.argv[2];
const ev = readdirSync(join(dir, 'evals')).map(f => JSON.parse(readFileSync(join(dir, 'evals', f), 'utf8')));
const T = 15, CEILING = { acq5: 0.45, acq10: 0.822 };
const key = e => `${e.cell_id}|${e.seed}`;
const byArm = {}; for (const e of ev) (byArm[e.arm] ??= new Map()).set(key(e), e);
const rmst = e => Math.min(T, e.metrics.acquisition_s ?? T);
const pass = (e, row) => e.rows[row] === 'PASS' ? 1 : 0;
const contra = e => Object.values(e.classification).includes('ENVELOPE_CONTRADICTION') ? 1 : 0;
let s = 26169; const rnd = () => (s = (Math.imul(s, 1103515245) + 12345) >>> 0) / 2 ** 32;
function boot(d) { const n = d.length, m = d.reduce((a, b) => a + b, 0) / n, bs = []; s = 26169;
  for (let b = 0; b < 2000; b++) { let t = 0; for (let i = 0; i < n; i++) t += d[Math.floor(rnd() * n)]; bs.push(t / n); }
  bs.sort((a, b) => a - b); return { mean: m, lo: bs[49], hi: bs[1949], n }; }
const f = (x, d = 2) => x === null || x === undefined ? '—' : x.toFixed(d);
const fc = c => `${f(c.mean, 3)} [${f(c.lo, 3)}, ${f(c.hi, 3)}]`;
function compare(arm, ctrl, stratum) {
  const A = byArm[arm], C = byArm[ctrl]; if (!A || !C) return null;
  const units = [...C.keys()].filter(k => A.has(k) && (!stratum || k.startsWith(stratum)));
  const d = g => units.map(k => g(A.get(k)) - g(C.get(k)));
  const r = { arm, ctrl, stratum: stratum ?? 'pooled', units: units.length,
    dRmst: boot(d(rmst)), dFalse: boot(d(e => e.metrics.false_lock_events)), dWrong: boot(d(e => e.metrics.wrong_target_lock_events)),
    dPs17: boot(d(e => pass(e, 'PS-17 tracking error'))), dPs18: boot(d(e => pass(e, 'PS-18 target loss'))),
    newContra: units.filter(k => contra(A.get(k)) && !contra(C.get(k))).length };
  r.pass = r.dRmst.hi < 0 && r.dFalse.lo <= 0 && r.dWrong.lo <= 0 && r.dPs17.hi >= 0 && r.dPs18.hi >= 0 && r.newContra === 0;
  return r;
}
function armStats(arm, stratum) {
  const xs = [...(byArm[arm]?.values() ?? [])].filter(e => !stratum || e.cell_id.startsWith(stratum));
  const acq = xs.map(e => e.metrics.acquisition_s).filter(a => a !== null).sort((a, b) => a - b);
  return { n: xs.length, rmst: xs.reduce((a, e) => a + rmst(e), 0) / xs.length, le2: xs.filter(e => e.metrics.acquisition_s !== null && e.metrics.acquisition_s <= 2).length, acquired: acq.length,
    median: acq.length ? acq[Math.floor((acq.length - 1) / 2)] : null, falseLocks: xs.reduce((a, e) => a + e.metrics.false_lock_events, 0), wrong: xs.reduce((a, e) => a + e.metrics.wrong_target_lock_events, 0),
    ps17: xs.reduce((a, e) => a + pass(e, 'PS-17 tracking error'), 0), ps18: xs.reduce((a, e) => a + pass(e, 'PS-18 target loss'), 0), contra: xs.reduce((a, e) => a + contra(e), 0), fps: xs.map(e => e.metrics.processing_fps).sort((a, b) => a - b) };
}
const arms = Object.keys(byArm).sort();
const out = ['# Phase 4A acquisition A/B — results', '', `Runs: ${ev.length}. SIMULATED (PS profile, random start, 15 s). Pre-registration: docs/phase4a/ACQUISITION_AB_PROTOCOL.md. RMST = restricted-mean acquisition time over 15 s (never = 15 s).`, ''];
for (const st of ['acq5', 'acq10']) {
  out.push(`## Arms — ${st} (${st === 'acq5' ? '5' : '10'} °/s; blind-search ceiling for P(≤ 2 s): ${(100 * CEILING[st]).toFixed(0)} %, DERIVED)`, '', '| arm | runs | RMST s | acquired in 15 s | acquired ≤ 2 s | median acq s | false-lock ev. | wrong-target ev. | PS-17 pass | PS-18 pass | contradictions | processing FPS min / median |', '|---|---|---|---|---|---|---|---|---|---|---|---|');
  for (const a of arms) { const x = armStats(a, st); if (!x.n) continue;
    out.push(`| ${a} | ${x.n} | ${f(x.rmst)} | ${x.acquired} (${f(100 * x.acquired / x.n, 0)} %) | ${x.le2} (${f(100 * x.le2 / x.n, 1)} %) | ${f(x.median)} | ${x.falseLocks} | ${x.wrong} | ${x.ps17} | ${x.ps18} | ${x.contra} | ${f(x.fps[0], 0)} / ${f(x.fps[Math.floor(x.fps.length / 2)], 0)} |`); }
  out.push('');
}
const row = r => `| ${r.arm} vs ${r.ctrl} | ${r.stratum} | ${r.units} | ${fc(r.dRmst)} | ${fc(r.dFalse)} | ${fc(r.dWrong)} | ${fc(r.dPs17)} | ${fc(r.dPs18)} | ${r.newContra} | **${r.pass ? 'PASS' : 'FAIL'}** |`;
const head = ['| comparison | stratum | units | Δ RMST s [95 % CI] | Δ false-lock ev. | Δ wrong-target ev. | Δ PS-17 pass | Δ PS-18 pass | new contradictions | rule |', '|---|---|---|---|---|---|---|---|---|---|'];
const S1 = ['cgt_sD_spiral', 'cgt_s24_spiral'].map(a => compare(a, 'cgt_s0_spiral'));
const S2 = compare('cgt_sD_spiral', 'cgt_s24_spiral');
out.push('## S1 — smear tolerance at the current spiral (cgt, pooled)', '', ...head, ...S1.map(row), '', '## S2 — derived vs 24 px (cgt, current spiral, pooled)', '', ...head, row(S2), '');
const sDok = S1[0].pass, s24ok = S1[1].pass;
const X = sDok && s24ok ? (S2.dRmst.lo > 0 ? 's24' : 'sD') : sDok ? 'sD' : s24ok ? 's24' : 's0';
out.push(`**Smear decision (pre-registered rule): ${X === 's0' ? 'keep the default (no arm passed S1)' : `promote ${X === 'sD' ? 'the DERIVED tolerance (22 px at 5 °/s, 38 px at 10 °/s)' : '24 px'}`}.**`, '');
const F = [];
for (const a of ['spiralcs', 'lawn']) for (const st of ['acq5', 'acq10']) F.push(compare(`cgt_${X}_${a}`, `cgt_${X}_spiral`, st));
out.push(`## F — search pattern at the chosen smear (${X}), per stratum`, '', ...head, ...F.map(row), '');
const ok = a => F.filter(r => r.arm === `cgt_${X}_${a}`).every(r => r.pass);
const cand = ['spiralcs', 'lawn'].filter(ok);
const pick = cand.length > 1 ? cand.sort((a, b) => compare(`cgt_${X}_${a}`, `cgt_${X}_spiral`).dRmst.mean - compare(`cgt_${X}_${b}`, `cgt_${X}_spiral`).dRmst.mean)[0] : cand[0];
out.push(`**Search decision (pre-registered rule): ${pick ? `promote ${pick === 'spiralcs' ? 'the constant-speed spiral (spiral_cs)' : 'the lawnmower planner'}` : 'keep the current spiral (no alternative passed F in both strata)'}.**`, '');
console.log(out.join('\n'));

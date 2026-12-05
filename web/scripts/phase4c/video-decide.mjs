/**
 * Phase 4C video experiments on GT-1 (H1, H2, E1, E2, B2, G1), exactly as pre-registered in
 * docs/phase4c/PREREGISTRATION_LOG.md entry 2 (no rule chosen after seeing results). MEASURED on
 * synthetic truth (GT-1 renderer). Reads the harness outputs (results/<label>/<video>/*.json) and the
 * truth files (<videoDir>/<video>.truth.json); recomputes per-frame validity with the scorer's own
 * definition (benchmarks/gt-ps-v1/score.mjs: locked AND reported position within LOCK_RADIUS_PX).
 *   node scripts/phase4c/video-decide.mjs <resultsDir[,resultsDir2]> <videoDir[,videoDir2]> > report.md
 */
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { LOCK_RADIUS_PX } from '../../benchmarks/gt-ps-v1/score.mjs';
const resDirs = process.argv[2].split(','), vidDirs = process.argv[3].split(',');
const P = 'ps-benchmark-local';
const ARMS = { def: P, h1: `${P}-h1`, h2: `${P}-h2`, h12: `${P}-h1-h2`, e1: `${P}-e1`, e2: `${P}-fullsearch-h1-h2`, s24: `${P}-smear24`, b2: `${P}-smear24-b2` };
const V = {};
resDirs.forEach((rd, i) => { for (const v of readdirSync(rd)) { if (!existsSync(join(rd, v, `${v}.${P}.cgt.json`))) continue;   // any video with the default-arm record (a partial run keeps its finished arms)
  const truth = JSON.parse(readFileSync(join(vidDirs[i], `${v}.truth.json`), 'utf8')).frames;
  const arms = {}; for (const [k, p] of Object.entries(ARMS)) { const f = join(rd, v, `${v}.${p}.cgt.json`); if (existsSync(f)) arms[k] = JSON.parse(readFileSync(f, 'utf8')); }
  V[v] = { truth, arms }; } });
const videos = Object.keys(V).sort();
const isBlur = v => v.startsWith('blur_'), isPsmax = v => v.endsWith('_psmax') && !isBlur(v), isMain = v => !isBlur(v) && !v.startsWith('ext_');
/** Per-frame validity and loss window, scorer semantics. */
function frames(v, arm) {
  const T = V[v].truth, R = V[v].arms[arm]?.records; if (!R) return null;
  const valid = R.map((r, k) => { const f = T[k]; if (!f.visible || !r.locked) return false; if (r.tx === null || r.ty === null) return false; return Math.hypot(r.tx - f.u, r.ty - f.v) <= LOCK_RADIUS_PX; });
  const fl = R.map((r, k) => { const f = T[k]; if (!f.visible || !r.locked) return 0; if (r.tx === null || r.ty === null) return 1; return Math.hypot(r.tx - f.u, r.ty - f.v) > LOCK_RADIUS_PX ? 1 : 0; });
  const first = valid.indexOf(true);
  const loss = T.map((f, k) => (first >= 0 && k >= first && f.visible ? (valid[k] ? 0 : 1) : null));
  return { valid, fl, loss, score: V[v].arms[arm].score };
}
let s = 26169; const rnd = () => (s = (Math.imul(s, 1103515245) + 12345) >>> 0) / 2 ** 32;
/** Paired 1 s block bootstrap over (video, block) units of a pooled ratio difference. */
function blockBoot(vs, armA, armB, num, den, B = 10000) {
  const units = [];
  for (const v of vs) { const a = frames(v, armA), b = frames(v, armB); if (!a || !b) continue;
    for (let k0 = 0; k0 < a.loss.length; k0 += 30) { const sl = x => x.slice(k0, k0 + 30); units.push([num(sl, a), den(sl, a), num(sl, b), den(sl, b)]); } }
  const stat = U => { let na = 0, da = 0, nb = 0, db = 0; for (const u of U) { na += u[0]; da += u[1]; nb += u[2]; db += u[3]; } return (da ? na / da : 0) - (db ? nb / db : 0); };
  const m = stat(units), bs = new Float64Array(B); s = 26169;
  for (let b = 0; b < B; b++) { const U = []; for (let i = 0; i < units.length; i++) U.push(units[Math.floor(rnd() * units.length)]); bs[b] = stat(U); }
  bs.sort(); return { mean: m, lo: bs[Math.floor(0.025 * B)], hi: bs[Math.floor(0.975 * B) - 1], units: units.length };
}
const lossNum = (sl, x) => sl(x.loss).filter(z => z === 1).length, lossDen = (sl, x) => sl(x.loss).filter(z => z !== null).length;
const flNum = (sl, x) => sl(x.fl).reduce((a, b) => a + b, 0), one = () => 1;
const f = (x, d = 2) => (x === null || x === undefined || Number.isNaN(x) ? '—' : x.toFixed(d));
const ci = c => `${f(c.mean, 4)} [${f(c.lo, 4)}, ${f(c.hi, 4)}]`;
const sc = (v, a) => V[v].arms[a]?.score;
const out = ['# Phase 4C video experiments on GT-1 (pre-registered; MEASURED on synthetic truth)', '', `Videos: ${videos.length} (${videos.join(', ')}). LOCK_RADIUS_PX = ${LOCK_RADIUS_PX}.`, ''];
out.push('| video | arm | detection % | centroid RMSE / max px | acq s | loss % | false-lock frames | reacq max s (failed) |', '|---|---|---|---|---|---|---|---|');
for (const v of videos) for (const [k, a] of Object.entries(ARMS)) { const x = sc(v, k); if (!x) continue;
  out.push(`| ${v} | ${k} | ${f(x.detection_rate_visible_percent, 1)} | ${f(x.centroid_error_px?.rmse, 3)} / ${f(x.centroid_error_px?.max, 3)} | ${f(x.acquisition_time_s, 3)} | ${f(x.target_loss_percent, 2)} | ${x.false_lock_frames} | ${f(x.reacquisition_max_s, 3)} (${x.reacquisition_failed ?? 0}) |`); }
out.push('');
const PS = videos.filter(isPsmax), MAIN = videos.filter(isMain), CN = MAIN.filter(v => !v.endsWith('_psmax')), BLUR = videos.filter(isBlur);
// ---- H1
if (PS.length && V[PS[0]].arms.h1) {
  const d = blockBoot(PS, 'h1', 'def', lossNum, lossDen);
  const maxErr = Math.max(...PS.map(v => sc(v, 'h1')?.centroid_error_px?.max ?? 0));
  const detDrop = CN.map(v => [v, (sc(v, 'h1')?.detection_rate_visible_percent ?? 0) - (sc(v, 'def')?.detection_rate_visible_percent ?? 0)]).filter(([, x]) => x < -1);
  const pass = d.hi < 0 && maxErr <= 1.5 && !detDrop.length;
  out.push('## H1 — innovation-covariance ROI', '', `PS-max videos: ${PS.length}. Pooled visible-frame loss Δ (h1 − default) = ${ci(d)} (fraction; ${d.units} one-second blocks).`, `Guards: max accepted-measurement error on PS-max = ${f(maxErr, 3)} px (≤ 1.5); clean/noise detection drops > 1 pp: ${detDrop.length ? detDrop.map(([v, x]) => `${v} ${f(x, 2)} pp`).join(', ') : 'none'}.`, `**H1: ${pass ? 'PASS' : 'FAIL'}** (rule: CI entirely below 0, and guards).`, '');
  globalThis.H1PASS = pass;
}
// ---- H2
if (PS.length && V[PS[0]].arms.h2) {
  const [a, b] = globalThis.H1PASS ? ['h12', 'h1'] : ['h2', 'def'];
  const d = blockBoot(PS, a, b, flNum, one);
  const lossUp = CN.map(v => [v, (sc(v, a)?.target_loss_percent ?? 100) - (sc(v, b)?.target_loss_percent ?? 100)]).filter(([, x]) => x > 1);
  const rmseUp = CN.map(v => [v, (sc(v, a)?.centroid_error_px?.rmse ?? 0) - (sc(v, b)?.centroid_error_px?.rmse ?? 0)]).filter(([, x]) => x > 0.05);
  const manUp = MAIN.filter(v => /^(figure8|random)_/.test(v)).map(v => [v, (sc(v, a)?.target_loss_percent ?? 100) - (sc(v, b)?.target_loss_percent ?? 100)]).filter(([, x]) => x > 1);
  const pass = d.hi < 0 && !lossUp.length && !rmseUp.length && !manUp.length;
  out.push('## H2 — bounded jitter as measurement noise', '', `Comparison: ${a} vs ${b} (H1 ${globalThis.H1PASS ? 'passed: H1 in force' : 'did not pass: vs default'}). False-lock frames per 1 s block Δ = ${ci(d)} (mean per block; ${d.units} blocks).`, `Guards: clean/noise loss up > 1 pp: ${lossUp.map(([v, x]) => `${v} ${f(x)}`).join(', ') || 'none'}; RMSE up > 0.05 px: ${rmseUp.map(([v, x]) => `${v} ${f(x, 3)}`).join(', ') || 'none'}; figure-8/random loss up > 1 pp: ${manUp.map(([v, x]) => `${v} ${f(x)}`).join(', ') || 'none'}.`, `**H2: ${pass ? 'PASS' : 'FAIL'}**.`, '');
}
// ---- E1
if (MAIN.length && V[MAIN[0]].arms.e1) {
  const ev = arm => MAIN.flatMap(v => (sc(v, arm)?.reacquisitions ?? []).map(r => r.time_s));
  const ok = arm => ev(arm).filter(t => t !== null && t <= 1).length;
  const flUp = MAIN.filter(v => (sc(v, 'e1')?.false_lock_frames ?? 0) > (sc(v, 'def')?.false_lock_frames ?? 0));
  const lossUp = MAIN.filter(v => (sc(v, 'e1')?.target_loss_percent ?? 100) > (sc(v, 'def')?.target_loss_percent ?? 100) + 1);
  const pass = ok('e1') > ok('def') && flUp.length <= 2 && !lossUp.length;
  out.push('## E1 — coverage-triggered gate widening', '', `≤ 1 s reacquisitions: e1 ${ok('e1')}/${ev('e1').length} vs default ${ok('def')}/${ev('def').length}.`, `Guards: false-lock frames up in ${flUp.length} of ${MAIN.length} (${flUp.join(', ') || '—'}; limit 2); loss worse > 1 pp: ${lossUp.join(', ') || 'none'}.`, `**E1: ${pass ? 'PASS' : 'FAIL'}**.`, '');
}
// ---- E2 (rule 2 unchanged)
if (MAIN.length && V[MAIN[0]].arms.e2 && V[MAIN[0]].arms.h12) {
  const L = (v, a) => sc(v, a)?.target_loss_percent ?? 100, med = xs => { const t = [...xs].sort((a, b) => a - b); return t[Math.floor((t.length - 1) / 2)]; };
  const worse = MAIN.filter(v => L(v, 'e2') > L(v, 'h12') + 1);
  const ok1 = x => x && x.reacquisition_max_s !== null && x.reacquisition_max_s <= 1 && !x.reacquisition_failed;
  const lost = MAIN.filter(v => ok1(sc(v, 'h12')) && !ok1(sc(v, 'e2')));
  const flUp = MAIN.filter(v => (sc(v, 'e2')?.false_lock_frames ?? 0) > (sc(v, 'h12')?.false_lock_frames ?? 0));
  const pass = MAIN.length >= 12 && med(MAIN.map(v => L(v, 'e2'))) < med(MAIN.map(v => L(v, 'h12'))) && !worse.length && !lost.length && flUp.length <= 2;
  out.push('## E2 — gated full-frame re-entry, Phase 3 rule 2 unchanged (full-frame + H1 + H2 vs gate + H1 + H2)', '', `Median loss ${f(med(MAIN.map(v => L(v, 'h12'))))} % → ${f(med(MAIN.map(v => L(v, 'e2'))))} %. Worse by > 1 pp: ${worse.join(', ') || 'none'}. ≤ 1 s reacquisition lost: ${lost.join(', ') || 'none'}. False-lock frames up: ${flUp.join(', ') || 'none'} (${flUp.length}, limit 2).`, `**E2 (rule 2): ${pass ? 'MET' : 'NOT MET'}**${pass || process.env.CONFIRM_SET !== 'eval-03' ? '' : ' — third failure (eval-01, eval-02, eval-03): full-frame coast search KILLED for the PS path (pre-registered)'}.`, '');
}
// ---- B2 (rule 3 criteria vs default; blur gain >= half of the unconditional gain)
if (MAIN.length && V[MAIN[0]].arms.b2) {
  const g = (v, a, k) => { const x = sc(v, a); return k === 'det' ? x?.detection_rate_visible_percent ?? 0 : k === 'loss' ? x?.target_loss_percent ?? 100 : k === 'rmse' ? x?.centroid_error_px?.rmse ?? 0 : x?.false_lock_frames ?? 0; };
  const detDown = MAIN.filter(v => g(v, 'b2', 'det') < g(v, 'def', 'det') - 1), lossUp = MAIN.filter(v => g(v, 'b2', 'loss') > g(v, 'def', 'loss') + 1);
  const rmseUp = MAIN.filter(v => g(v, 'b2', 'rmse') > g(v, 'def', 'rmse') + 0.05), flUp = MAIN.filter(v => g(v, 'b2', 'fl') > g(v, 'def', 'fl'));
  const blur = BLUR.map(v => ({ v, def: g(v, 'def', 'det'), s24: g(v, 's24', 'det'), b2: g(v, 'b2', 'det') })).map(b => ({ ...b, ok: b.b2 - b.def >= 0.5 * (b.s24 - b.def) }));
  const pass = !detDown.length && !lossUp.length && !rmseUp.length && flUp.length <= 2 && blur.every(b => b.ok);
  out.push('## B2 — photometry-conditioned smear acceptance (rule-3 criteria vs default)', '', `Main: detection down > 1 pp: ${detDown.join(', ') || 'none'}; loss up > 1 pp: ${lossUp.join(', ') || 'none'}; RMSE up > 0.05 px: ${rmseUp.join(', ') || 'none'}; false-lock frames up: ${flUp.length} (${flUp.join(', ') || '—'}; limit 2).`,
    'Blur / stress (detection %, default → unconditional 24 px → B2; B2 must keep ≥ half the gain):', ...blur.map(b => `- ${b.v}: ${f(b.def, 1)} → ${f(b.s24, 1)} → ${f(b.b2, 1)} ${b.ok ? '(ok)' : '(**below half**)'}`), `**B2: ${pass ? 'PASS' : 'FAIL'}**.`, '');
}
// ---- G1 miss split on the default CGT path (PS-max)
{
  const ROI_MAX = 70 + 26 + 5, ROI_MIN = 14 + 26;
  const cls = { gate: 0, inRoiNoCand: 0, rejected: 0, ambiguous: 0, uninit: 0 }; let misses = 0;
  for (const v of PS) { const T = V[v].truth, R = V[v].arms.def?.records; if (!R) continue;
    R.forEach((r, k) => { const t = T[k]; if (!t.visible || r.locked && r.tx !== null && Math.hypot(r.tx - t.u, r.ty - t.v) <= LOCK_RADIUS_PX) return;
      const usedMeas = r.decision && r.decision.startsWith('ACCEPT'); if (usedMeas) return; misses++;
      if (r.tx === null) { cls.uninit++; return; }
      const d = Math.hypot(r.tx - t.u, r.ty - t.v);
      if (r.detected) cls.rejected++; else if (d > ROI_MAX) cls.gate++; else if (d <= ROI_MIN) cls.inRoiNoCand++; else cls.ambiguous++; }); }
  if (misses) out.push('## G1 — PS-max miss split (default CGT path)', '', `Visible frames without an accepted measurement: ${misses}. (a) truth outside the maximum ROI (> ${ROI_MAX} px from the prediction, gate-limited): ${cls.gate} (${f(100 * cls.gate / misses, 1)} %); (b) truth inside the minimum ROI (≤ ${ROI_MIN} px) and no candidate (SNR-limited): ${cls.inRoiNoCand} (${f(100 * cls.inRoiNoCand / misses, 1)} %); (c) a candidate existed but was rejected by a gate: ${cls.rejected} (${f(100 * cls.rejected / misses, 1)} %); ambiguous ROI band: ${cls.ambiguous} (${f(100 * cls.ambiguous / misses, 1)} %); estimator not initialised: ${cls.uninit}.`, `Pre-registered: hypothesis (a) > 50 %; TBD / rescue / matched filter closed if (b) < 20 %. Upper bound on (b) including the ambiguous band: ${f(100 * (cls.inRoiNoCand + cls.ambiguous) / misses, 1)} %.`, '');
}
console.log(out.join('\n'));

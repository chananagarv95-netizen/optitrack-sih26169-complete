/**
 * Phase 4D DEVELOPMENT summary (not evidence) of a configs/phase4d-dev-hold.json campaign directory.
 *   node scripts/phase4d/hold-dev-summary.mjs <campaignDir>   > docs/phase4d/hold/checks/dev-summary.md
 * Per stratum x arm: RMST(15 s) = mean min(15, cold acquisition), P(lock <= 2 s), acquired <= 15 s, false locks
 * (runner metric: >= 3 TRACKING frames with truth not visible or beyond lock-exit), U = true-accepted
 * (centroid error < 20 px) SCANNING frames before the first ACQUIRING (the A3 pile-up measure), candidate holds
 * per run, median from-first-visible acquisition; paired RMST difference vs 'default' over (motion, seed) with a
 * 95 % percentile bootstrap (same generator as scripts/phase4c/decide-a3.mjs).
 */
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { gunzipSync } from 'node:zlib';
const dir = process.argv[2], T = 15;
const evals = new Map(readdirSync(join(dir, 'evals')).map(f => { const e = JSON.parse(readFileSync(join(dir, 'evals', f), 'utf8')); return [e.run_id, e]; }));
const runs = [];
for (const f of readdirSync(join(dir, 'runs'))) {
  const d = JSON.parse(gunzipSync(readFileSync(join(dir, 'runs', f))));
  const C = Object.fromEntries(d.columns.map((c, i) => [c, i])), e = evals.get(d.run_id);
  let acq = null, fv = null, U = 0, entered = false, holds = 0, holdFrames = 0, prev = null;
  for (const r of d.rows) {
    const st = r[C.state], pm = r[C.planner_mode];
    if (st === 'ACQUIRING') entered = true;
    if (!entered && st === 'SCANNING' && r[C.accepted] && r[C.centroid_err_px] !== null && r[C.centroid_err_px] < 20) U++;
    if (acq === null && st === 'TRACKING') acq = r[C.t];
    if (fv === null && r[C.truth_visible]) fv = r[C.t];
    if (pm === 'CANDIDATE_HOLD') { holdFrames++; if (prev !== 'CANDIDATE_HOLD') holds++; }
    prev = pm;
  }
  runs.push({ st: d.cell_id.split('/')[0], motion: d.cell_id.split('/')[1], seed: d.seed, arm: d.arm, acq, fv, U, holds, holdFrames,
    fl: e.metrics.false_lock_events, wl: e.metrics.wrong_target_lock_events });
}
const rm = r => Math.min(T, r.acq ?? T), mean = x => x.reduce((a, b) => a + b, 0) / x.length;
const med = x => { const s = [...x].sort((a, b) => a - b); return s.length ? s[Math.floor((s.length - 1) / 2)] : null; };
let s = 26169; const rnd = () => (s = (Math.imul(s, 1103515245) + 12345) >>> 0) / 2 ** 32;
function boot(x, B = 10000) { const n = x.length, bs = new Float64Array(B); s = 26169;
  for (let b = 0; b < B; b++) { let t = 0; for (let i = 0; i < n; i++) t += x[Math.floor(rnd() * n)]; bs[b] = t / n; } bs.sort(); return { mean: mean(x), lo: bs[Math.floor(0.025 * B)], hi: bs[Math.floor(0.975 * B) - 1], n }; }
const arms = [...new Set(runs.map(r => r.arm))].sort((a, b) => (a === 'default' ? -1 : b === 'default' ? 1 : a.localeCompare(b)));
const out = ['# Phase 4D candidate hold / noise_cap — DEVELOPMENT sanity (DEV; not evidence; SIMULATED)', '',
  `Campaign \`${dir}\`; ${runs.length} runs; dev seeds ${Math.min(...runs.map(r => r.seed))}–${Math.max(...runs.map(r => r.seed))}. RMST over 15 s; paired Δ = arm − default over (motion, seed), 95 % percentile bootstrap.`, '',
  '| stratum | arm | runs | RMST(15 s) | Δ RMST vs default [95 %] | P(lock ≤ 2 s) | acquired ≤ 15 s | false locks (wrong-target) | U per run | holds per run | median acq from first visible s |', '|---|---|---|---|---|---|---|---|---|---|---|'];
for (const st of [...new Set(runs.map(r => r.st))].sort()) for (const arm of arms) {
  const X = runs.filter(r => r.st === st && r.arm === arm), n = X.length; if (!n) continue;
  const base = new Map(runs.filter(r => r.st === st && r.arm === 'default').map(r => [`${r.motion}|${r.seed}`, r]));
  const d = arm === 'default' ? null : boot(X.filter(r => base.has(`${r.motion}|${r.seed}`)).map(r => rm(r) - rm(base.get(`${r.motion}|${r.seed}`))));
  const ffv = med(X.map(r => (r.acq !== null && r.fv !== null ? r.acq - r.fv : Infinity)));
  out.push(`| ${st} | ${arm} | ${n} | ${mean(X.map(rm)).toFixed(2)} | ${d ? `${d.mean >= 0 ? '+' : ''}${d.mean.toFixed(2)} [${d.lo.toFixed(2)}, ${d.hi.toFixed(2)}]` : '—'} | ${(100 * X.filter(r => r.acq !== null && r.acq <= 2).length / n).toFixed(1)} % | ${(100 * X.filter(r => r.acq !== null).length / n).toFixed(1)} % | ${X.reduce((a, r) => a + r.fl, 0)} (${X.reduce((a, r) => a + r.wl, 0)}) | ${mean(X.map(r => r.U)).toFixed(1)} | ${mean(X.map(r => r.holds)).toFixed(2)} | ${ffv === Infinity ? '> 15' : ffv.toFixed(2)} |`);
}
out.push('', 'Per motion (RMST(15 s) / acquired ≤ 15 s):', '', `| stratum | motion | ${arms.join(' | ')} |`, `|---|---|${arms.map(() => '---').join('|')}|`);
for (const st of [...new Set(runs.map(r => r.st))].sort()) for (const m of [...new Set(runs.map(r => r.motion))].sort())
  out.push(`| ${st} | ${m} | ${arms.map(a => { const X = runs.filter(r => r.st === st && r.motion === m && r.arm === a); return X.length ? `${mean(X.map(rm)).toFixed(2)} / ${X.filter(r => r.acq !== null).length}/${X.length}` : '—'; }).join(' | ')} |`);
console.log(out.join('\n'));

/**
 * Markdown tables for the implementation report, generated from a campaign
 * folder (no hand transcription). SIMULATED results.
 *
 *   node scripts/fsoc-darkhorse-report.mjs <campaign-dir> > tables.md
 */
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { resolve, join } from 'node:path';

const root = resolve(import.meta.dirname, '..'), require = createRequire(import.meta.url);
const dh = require(root + '/.backend/backend/darkhorse.js');
const dir = resolve(process.argv[2]);
const plan = JSON.parse(readFileSync(join(dir, 'plan.json'), 'utf8'));
const summary = JSON.parse(readFileSync(join(dir, 'summary.json'), 'utf8'));
const results = JSON.parse(readFileSync(join(dir, 'results.json'), 'utf8'));
let verify = null; try { verify = JSON.parse(readFileSync(join(dir, 'verify.json'), 'utf8')); } catch {}
const ROWS = ['PS-16 acquisition', 'PS-17 tracking error', 'PS-18 target loss', 'PS-19 reacquisition', 'PS-20 processing'];
const pc = v => (v === null || v === undefined || Number.isNaN(v) ? '—' : `${(100 * v).toFixed(0)} %`);
const cp = (k, n) => { if (!n) return 'N/A'; const c = dh.clopperPearson(k, n); return `${pc(k / n)} [${(100 * c.low).toFixed(0)}–${(100 * c.high).toFixed(0)}] (n=${n})`; };
const med = v => { if (!v.length) return null; const s = [...v].sort((a, b) => a - b), h = s.length >> 1; return s.length % 2 ? s[h] : (s[h - 1] + s[h]) / 2; };
const out = [];
out.push(`# Tables — ${plan.campaign}`, '', `Engine \`${plan.engine}\` · ${plan.cells.length} cells · ${results.length} runs (planned ${plan.runs}) · plan written ${plan.created_utc} · recompute & verify: ${verify ? (verify.verified ? `VERIFIED, ${verify.runs_checked} raw logs, 0 differences (${verify.verified_utc})` : `${verify.differences.length} DIFFERENCES`) : 'not run'} · SIMULATED`, '');

// ---- stratum x arm, pooled over cells, exact CI on pooled counts
const agg = {};
for (const e of results) {
  const k = `${e.cell_id.split('/')[0]}|${e.arm}`, g = (agg[k] ??= { n: 0, pass: 0, rows: Object.fromEntries(ROWS.map(r => [r, [0, 0]])), wrong: 0, pointing: 0, contr: 0, tv: [], atd: [0, 0], fps: [], acq: [], rec: [] });
  g.n++; if (e.overall === 'PASS') g.pass++;
  for (const r of ROWS) if (e.rows[r] !== 'N/A') { g.rows[r][1]++; if (e.rows[r] === 'PASS') g.rows[r][0]++; }
  g.wrong += e.metrics.wrong_target_lock_events; g.pointing += e.metrics.pointing_lock_events;
  g.contr += ROWS.filter(r => e.classification[r] === 'ENVELOPE_CONTRADICTION').length;
  g.tv.push(e.metrics.truth_verified_lock_retention_percent); g.atd[0] += e.metrics.accepted_true_detections; g.atd[1] += e.metrics.true_detections;
  if (e.metrics.processing_fps !== null) g.fps.push(e.metrics.processing_fps);
  if (e.metrics.acquisition_s !== null) g.acq.push(e.metrics.acquisition_s);
  if (e.metrics.max_recovery_after_return_s !== null) g.rec.push(e.metrics.max_recovery_after_return_s);
}
out.push('## A. Pooled by stratum and arm (95 % Clopper–Pearson on pooled runs)', '', '| Stratum | Arm | Runs | Overall PASS | Acq ≤ 2 s | Err ≤ 10 px | Loss < 5 % | Reacq ≤ 1 s | Core FPS ≥ 20 | TV lock % (median) | Accepted true detections | Wrong-target / pointing locks | Contradictions |', '|---|---|---|---|---|---|---|---|---|---|---|---|---|');
for (const [k, g] of Object.entries(agg)) {
  const [s, a] = k.split('|');
  out.push(`| ${s} | ${a} | ${g.n} | ${cp(g.pass, g.n)} | ${ROWS.map(r => cp(...g.rows[r])).join(' | ')} | ${med(g.tv)?.toFixed(1) ?? '—'} | ${g.atd[1] ? pc(g.atd[0] / g.atd[1]) : '—'} | ${g.wrong} / ${g.pointing} | ${g.contr} |`);
}

// ---- paired deltas pooled per stratum: mean over (cell, seed) pairs with bootstrap
out.push('', '## B. Paired deltas (arm − baseline), pooled over the cells of each stratum; mean over (cell, seed) pairs, 95 % percentile bootstrap', '', '| Stratum | Comparison | Pairs | Overall pass Δ (pts) | Loss < 5 % pass Δ (pts) | Reacq ≤ 1 s pass Δ (pts) | TV lock Δ (pts) | Recovery after return Δ (s) | Wrong-target locks Δ |', '|---|---|---|---|---|---|---|---|---|');
const byKey = new Map(results.map(e => [`${e.cell_id}|${e.seed}|${e.arm}`, e]));
const strata = [...new Set(plan.cells.map(c => c.stratum))];
for (const st of strata) {
  const cells = plan.cells.filter(c => c.stratum === st), base = cells[0].arms[0].arm;
  for (const { arm } of cells[0].arms.slice(1)) {
    const d = { overall: [], loss: [], reacq: [], tv: [], rec: [], wrong: [] };
    for (const c of cells) for (const seed of c.seeds) {
      const a = byKey.get(`${c.id}|${seed}|${base}`), b = byKey.get(`${c.id}|${seed}|${arm}`); if (!a || !b) continue;
      d.overall.push(Number(b.overall === 'PASS') - Number(a.overall === 'PASS'));
      if (a.rows['PS-18 target loss'] !== 'N/A' && b.rows['PS-18 target loss'] !== 'N/A') d.loss.push(Number(b.rows['PS-18 target loss'] === 'PASS') - Number(a.rows['PS-18 target loss'] === 'PASS'));
      if (a.rows['PS-19 reacquisition'] !== 'N/A' && b.rows['PS-19 reacquisition'] !== 'N/A') d.reacq.push(Number(b.rows['PS-19 reacquisition'] === 'PASS') - Number(a.rows['PS-19 reacquisition'] === 'PASS'));
      d.tv.push(b.metrics.truth_verified_lock_retention_percent - a.metrics.truth_verified_lock_retention_percent);
      if (a.metrics.max_recovery_after_return_s !== null && b.metrics.max_recovery_after_return_s !== null) d.rec.push(b.metrics.max_recovery_after_return_s - a.metrics.max_recovery_after_return_s);
      d.wrong.push(b.metrics.wrong_target_lock_events - a.metrics.wrong_target_lock_events);
    }
    const f = (v, s = 100, dig = 0) => { const b = dh.pairedBootstrap(v); return b.mean === null ? '—' : `${(s * b.mean).toFixed(dig)} [${(s * b.low).toFixed(dig)}, ${(s * b.high).toFixed(dig)}] (n=${b.n})`; };
    out.push(`| ${st} | ${arm} − ${base} | ${d.tv.length} | ${f(d.overall)} | ${f(d.loss)} | ${f(d.reacq)} | ${f(d.tv, 1, 1)} | ${f(d.rec, 1, 2)} | ${f(d.wrong, 1, 2)} |`);
  }
}

// ---- failure classification
out.push('', '## C. Failure classification by PS row (all runs, all arms)', '', '| Row | PASS | FEASIBILITY_FAIL (envelope: unreachable) | IN_ENVELOPE_FAILURE (tracker) | ENVELOPE_CONTRADICTION | N/A |', '|---|---|---|---|---|---|');
for (const r of ROWS) {
  const c = {}; for (const e of results) c[e.classification[r]] = (c[e.classification[r]] ?? 0) + 1;
  out.push(`| ${r} | ${c.PASS ?? 0} | ${c.FEASIBILITY_FAIL ?? 0} | ${c.IN_ENVELOPE_FAILURE ?? 0} | ${c.ENVELOPE_CONTRADICTION ?? 0} | ${c['N/A'] ?? 0} |`);
}
out.push('', '| First-failure cause | Runs |', '|---|---|');
const causes = {}; for (const e of results) if (e.first_failure) { const k = `${e.first_failure.row} · ${e.first_failure.cause}`; causes[k] = (causes[k] ?? 0) + 1; }
for (const [k, v] of Object.entries(causes).sort((a, b) => b[1] - a[1])) out.push(`| ${k} | ${v} |`);

// ---- envelope labels
out.push('', '## D. Envelope labels per PS row (DERIVED, per run)', '', '| Row | FEASIBLE | UNKNOWN | INFEASIBLE_UNDER_ASSUMPTIONS |', '|---|---|---|---|');
for (const r of ROWS) { const c = {}; for (const e of results) c[e.feasibility[r]] = (c[e.feasibility[r]] ?? 0) + 1; out.push(`| ${r} | ${c.FEASIBLE ?? 0} | ${c.UNKNOWN ?? 0} | ${c.INFEASIBLE_UNDER_ASSUMPTIONS ?? 0} |`); }
out.push('', '| Row | FEASIBLE and measured PASS | FEASIBLE and measured FAIL |', '|---|---|---|');
for (const r of ROWS) { const f = results.filter(e => e.feasibility[r] === 'FEASIBLE'); out.push(`| ${r} | ${f.filter(e => e.rows[r] === 'PASS').length} | ${f.filter(e => e.rows[r] === 'FAIL').length} |`); }

// ---- runtime
const fpsAll = results.map(e => e.metrics.processing_fps).filter(v => v !== null).sort((a, b) => a - b);
const q = p => fpsAll[Math.min(fpsAll.length - 1, Math.floor(p * fpsAll.length))];
out.push('', '## E. Core processing FPS per run (this machine, 6 parallel campaign workers; timing-dependent)', '', `min ${fpsAll[0]?.toFixed(0)} · p5 ${q(0.05)?.toFixed(0)} · median ${q(0.5)?.toFixed(0)} · p95 ${q(0.95)?.toFixed(0)} · runs below 20 FPS: ${fpsAll.filter(v => v < 20).length}/${fpsAll.length}`);
const fpsBy = {}; for (const e of results) { const k = `${e.cell_id.split('/')[0]}|${e.cell_id.split('/')[2]}`; (fpsBy[k] ??= []).push(e.metrics.processing_fps); }
out.push('', '| Stratum / case | Median core FPS |', '|---|---|');
for (const [k, v] of Object.entries(fpsBy)) out.push(`| ${k.replace('|', ' / ')} | ${med(v.filter(x => x !== null))?.toFixed(0)} |`);
console.log(out.join('\n'));

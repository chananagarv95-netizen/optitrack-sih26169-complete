/**
 * Phase 4C P2 (reporting only): two labelled acquisition metrics per campaign / stratum / arm, from phase4c-extract.json.
 *   acquisition_cold_s                 first TRACKING time from t = 0 (PS-16, primary; unchanged)
 *   acquisition_from_first_visible_s   first TRACKING time minus the first truth-visible frame (secondary)
 * Runs never acquired within 15 s (or never visible) count as > 15 s in both medians and as > 2 s in both shares.
 *   node scripts/phase4c/p2-metrics.mjs <label=campaignDir> ...   > docs/phase4c/results/P2_TWO_METRICS.md
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
const med = x => { const s = x.filter(v => v !== null).sort((a, b) => a - b); return s.length ? s[Math.floor((s.length - 1) / 2)] : null; };
const f = x => (x === null ? '—' : x === Infinity ? '> 15' : x.toFixed(2));
const out = ['# Phase 4C P2 — two labelled acquisition metrics (SIMULATED; reporting only)', '',
  '`acquisition_cold_s` is the PS-16 number and stays primary. `acquisition_from_first_visible_s` starts the clock at the first frame where the target is truth-visible. It separates search coverage from detection plus handover.', '',
  '| campaign | stratum | arm | runs | P(cold ≤ 2 s) | median cold s | P(from-first-visible ≤ 2 s) | median from-first-visible s | median first-visible s |', '|---|---|---|---|---|---|---|---|---|'];
for (const a of process.argv.slice(2)) {
  const [label, dir] = a.split('='); const X = JSON.parse(readFileSync(join(dir, 'phase4c-extract.json'), 'utf8'));
  const keys = [...new Set(X.map(r => `${r.cell.split('/')[0]}|${r.arm}`))].sort();
  for (const k of keys) {
    const [st, arm] = k.split('|'), R = X.filter(r => r.cell.split('/')[0] === st && r.arm === arm), n = R.length;
    const cold = R.map(r => r.acq ?? Infinity), ffv = R.map(r => (r.acq !== null && r.firstVisible !== null ? r.acq - r.firstVisible : Infinity));
    out.push(`| ${label} | ${st} | ${arm} | ${n} | ${(100 * R.filter(r => r.acq !== null && r.acq <= 2).length / n).toFixed(1)} % | ${f(med(cold))} | ${(100 * ffv.filter(v => v <= 2).length / n).toFixed(1)} % | ${f(med(ffv))} | ${f(med(R.map(r => r.firstVisible)))} |`);
  }
}
console.log(out.join('\n'));

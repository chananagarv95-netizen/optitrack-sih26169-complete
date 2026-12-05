/**
 * Phase 4D MB — per-cell designation table and the pre-registered verdict (docs/phase4d/multibeacon/PREREGISTRATION.md).
 *   node scripts/phase4d/mb-report.mjs <campaign-dir> [--arm cue]
 * Reads summary.json written by scripts/fsoc-darkhorse-campaign.mjs (recomputed and checked by
 * scripts/fsoc-darkhorse-verify.mjs); writes mb-summary.md and mb-verdict.json into the campaign dir.
 * Rule (i)/(ii) are judged here; rule (iii) (single-target identity checks) is judged from docs/phase4d/multibeacon/checks/.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const dir = resolve(process.argv[2] ?? ''), ai = process.argv.indexOf('--arm'), arm = ai > 0 ? process.argv[ai + 1] : 'cue';
const RULE = { retention_percent_min: 95, max_false_switches_per_run: 1, switch_lock_within_s: 2, switch_lock_rate_min: 0.9, switch_retention_percent_min: 95 };
const summary = JSON.parse(readFileSync(join(dir, 'summary.json'), 'utf8')), plan = JSON.parse(readFileSync(join(dir, 'plan.json'), 'utf8'));
const f1 = v => (v === null || v === undefined ? '—' : v.toFixed(1)), f2 = v => (v === null || v === undefined ? '—' : v.toFixed(2));
const rows = [], verdicts = [];
for (const s of summary) {
  const a = s.arms[arm], d = a?.designation, clean = !s.cell_id.includes('gauss'), sw = s.cell_id.startsWith('mbswitch/');
  if (!d) { verdicts.push({ cell: s.cell_id, judged: clean, incomplete: true, pass: false }); rows.push(`| ${s.cell_id} | not run |`); continue; }
  const w0 = d.windows?.[0], w1 = d.windows?.[1];
  const ruleI = d.pooled_retention_percent !== null && d.pooled_retention_percent >= RULE.retention_percent_min && d.max_false_switches_per_run <= RULE.max_false_switches_per_run;
  const lk = w1?.lock_within_2s, ruleII = !sw || (!!w1 && lk.n > 0 && lk.k / lk.n >= RULE.switch_lock_rate_min && w1.pooled_retention_percent !== null && w1.pooled_retention_percent >= RULE.switch_retention_percent_min);
  const incomplete = d.runs < plan.cells.find(c => c.id === s.cell_id).seeds.length;
  verdicts.push({ cell: s.cell_id, judged: clean, pass: ruleI && ruleII && !incomplete, rule_i: ruleI, ...(sw ? { rule_ii: ruleII } : {}), retention: d.pooled_retention_percent, max_fs: d.max_false_switches_per_run, ...(sw ? { switch_lock_within_2s: lk, switch_retention: w1.pooled_retention_percent } : {}), ...(incomplete ? { incomplete } : {}) });
  rows.push(`| ${s.cell_id} | ${d.runs} | ${f1(d.pooled_retention_percent)} [${f1(d.pooled_retention_ci95.low)}–${f1(d.pooled_retention_ci95.high)}] | ${d.runs_below_95_percent} | ${d.wrong_beacon_frames} | ${d.false_switches} / ${d.max_false_switches_per_run} / ${d.runs_over_1_false_switch} | ${d.wrong_target_switches} (${d.runs_with_wrong_target_switch} runs) | ${w0.first_lock_designated}/${w0.runs} | ${f2(w0.lock_s.median)} / ${f2(w0.lock_s.p90)} / ${f2(w0.lock_s.max)} (${w0.locked_runs}) | ${sw ? `${lk.k}/${lk.n} | ${f2(w1.lock_s.median)} / ${f2(w1.lock_s.p90)} / ${f2(w1.lock_s.max)} (${w1.locked_runs}) | ${f1(w1.pooled_retention_percent)} | ${w1.first_lock_not_designated}` : '— | — | — | —'} | ${f1(d.retention_given_designated_first_lock_percent)} | ${d.distractor_visible_locked_frames} | ${clean ? (ruleI && ruleII && !incomplete ? '**PASS**' : '**FAIL**') : (ruleI ? '(pass)' : '(fail)')} |`);
}
const judged = verdicts.filter(v => v.judged), verdict = judged.some(v => v.incomplete) ? 'INCOMPLETE' : judged.every(v => v.pass) ? 'PASS (rules i-ii; rule iii judged from the checks)' : 'FAIL';
const md = [`# Phase 4D MB designation — ${plan.campaign}`, '', `Engine \`${plan.engine}\`; grid sha256 \`${plan.grid_sha256}\`; arm \`${arm}\`. SIMULATED. Retention = locked (TRACKING + accepted) frames on the beacon designated at that time / locked frames, pooled over runs [95 % seed bootstrap]. FS = false switches (identity changes except the commanded switch after a re-designation). Take-overs = changes onto a non-designated beacon. W0 = initial designation (time from t = 0 to the first lock on the designated beacon: CUE-DIRECTED, NOT PS-16). W1 = re-designation at 8 s (time from the event to the first lock on the newly designated beacon). Lock times: median / p90 / max (runs that locked).`, '',
  '| Cell | Runs | Retention % [95 % CI] | Runs < 95 % | Wrong-beacon frames | FS total / max per run / runs > 1 | Take-overs | W0 first lock on designated | W0 lock s | W1 lock ≤ 2 s | W1 lock s | W1 retention % | W1 first lock not designated | Retention given designated first lock % | Twin-visible locked frames | Rule |', '|' + '---|'.repeat(16), ...rows, '',
  `**Verdict (pre-registered rules i–ii, clean cells incl. switching): ${verdict}** — ${judged.filter(v => v.pass).length}/${judged.length} clean cells pass.`].join('\n') + '\n';
writeFileSync(join(dir, 'mb-summary.md'), md);
writeFileSync(join(dir, 'mb-verdict.json'), JSON.stringify({ verdict, rule: RULE, arm, cells: verdicts }, null, 1) + '\n');
console.log(JSON.stringify({ verdict, pass: judged.filter(v => v.pass).length, judged: judged.length }));

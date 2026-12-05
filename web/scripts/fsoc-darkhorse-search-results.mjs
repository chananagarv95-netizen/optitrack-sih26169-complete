/**
 * Assembles DARKHORSE_SEARCH_PLANNER_RESULTS.json from the campaign analyses
 * (search-report.json, verify.json) and the regression record. No new numbers are
 * computed here except the final status block, read from the deciding campaign.
 *
 *   node scripts/fsoc-darkhorse-search-results.mjs [--history DIR ...] --dev DIR [--confirm DIR] --regression regression.json --out RESULTS.json
 *
 * --history: earlier dev iterations (kept and reported; their contradictions count).
 */
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { execSync } from 'node:child_process';

const arg = n => { const i = process.argv.indexOf('--' + n); return i > 0 ? resolve(process.argv[i + 1]) : null; };
const read = p => JSON.parse(readFileSync(p, 'utf8'));
const dev = arg('dev'), confirm = arg('confirm'), out = arg('out');
const campaign = dir => dir && {
  dir, plan_engine: read(join(dir, 'plan.json')).engine, runs: read(join(dir, 'plan.json')).runs,
  verify: existsSync(join(dir, 'verify.json')) ? read(join(dir, 'verify.json')) : null, analysis: read(join(dir, 'search-report.json')),
};
const d = campaign(dev), c = campaign(confirm), reg = read(arg('regression'));
const history = process.argv.flatMap((a, i) => (a === '--history' ? [campaign(resolve(process.argv[i + 1]))] : []));
const deciding = c ?? d, A = deciding.analysis.arms[deciding.analysis.baseline_arm];
const candidate = deciding.analysis.decision.selected, N = candidate ? deciding.analysis.arms[candidate] : null;
const all = [...history, d, c].filter(Boolean);
const contradictions = all.reduce((s, x) => s + x.analysis.feasibility.total, 0);
const verified = all.every(x => x.verify?.verified === true && x.verify.differences.length === 0);
const regressionPass = reg.pass === true && verified;
const promoted = !!(c && c.analysis.decision.promote_if_tier1_passes && regressionPass);
const line = (x) => x ? { acquisition_median_s: x.cold.acquisition_median_s, acquisition_p95_s: x.cold.acquisition_p95_s,
  reacquisition_recovery_after_return_median_s: x.reacq_occ3_occ5.recovery_after_return_median_s, reacquisition_recovery_after_return_p95_s: x.reacq_occ3_occ5.recovery_after_return_p95_s,
  false_locks_wrong_target: x.all.wrong_target_lock_events, false_locks_all: x.all.false_lock_events } : null;
const status = { baseline_search: line(A), new_search: { arm: candidate, ...line(N) }, feasibility_contradictions: contradictions, regression_tests: regressionPass ? 'PASS' : 'FAIL', promoted: promoted ? 'YES' : 'NO' };
const fmt = x => `ACQUISITION MEDIAN ${x.acquisition_median_s} s / P95 ${x.acquisition_p95_s} s / REACQUISITION ${x.reacquisition_recovery_after_return_median_s} s (median recovery after return; P95 ${x.reacquisition_recovery_after_return_p95_s} s) / FALSE LOCKS ${x.false_locks_wrong_target} wrong-target, ${x.false_locks_all} all`;
const block = [`BASELINE SEARCH: ${fmt(status.baseline_search)}`, `NEW SEARCH (${candidate ?? 'none selected'}): ${N ? fmt(status.new_search) : 'n/a'}`, `FEASIBILITY CONTRADICTIONS: ${contradictions}`, `REGRESSION TESTS: ${status.regression_tests}`, `PROMOTED: ${status.promoted}`].join('\n');
let commit = null; try { commit = execSync('git rev-parse HEAD', { encoding: 'utf8' }).trim(); } catch { /* not a checkout */ }
writeFileSync(out, JSON.stringify({
  generated_utc: new Date().toISOString(), source_commit: commit, simulated: true,
  note: 'All results are SIMULATED (virtual camera, virtual gimbal). No hardware was connected, flashed or calibrated.',
  deciding_campaign: deciding.dir, status, status_block: block,
  contradictions_by_campaign: Object.fromEntries(all.map(x => [x.analysis.campaign, x.analysis.feasibility.total])),
  history, dev: d, confirm: c ?? { run: false, reason: d.analysis.decision.next }, regression: reg,
}, null, 1) + '\n');
console.log(block);

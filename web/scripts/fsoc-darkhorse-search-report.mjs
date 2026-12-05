/**
 * T1-C+ search planner analysis: applies the pre-registered rules (plan.json
 * pre_registration) to a campaign's per-run evaluations. Pure function of
 * plan.json + results.json (which `fsoc-darkhorse-verify.mjs` rebuilds from raw logs).
 *
 *   node scripts/fsoc-darkhorse-search-report.mjs CAMPAIGN_DIR [--candidate B_lawnmower]
 *
 * Writes CAMPAIGN_DIR/search-report.json and search-tables.md. Without --candidate
 * (dev) it applies the selection rule; with it (confirmation) it evaluates only that
 * candidate against A for the promotion rule.
 */
import { createRequire } from 'node:module';
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve, join } from 'node:path';

const root = resolve(import.meta.dirname, '..'), require = createRequire(import.meta.url);
const dh = require(root + '/.backend/backend/darkhorse.js');
const dir = resolve(process.argv[2]);
const argv = (n) => { const i = process.argv.indexOf('--' + n); return i > 0 ? process.argv[i + 1] : null; };
const fixedCandidate = argv('candidate');
const plan = JSON.parse(readFileSync(join(dir, 'plan.json'), 'utf8'));
const evals = JSON.parse(readFileSync(join(dir, 'results.json'), 'utf8'));
const cells = new Map(plan.cells.map(c => [c.id, c]));
const arms = plan.cells[0].arms.map(a => a.arm), BASE = arms[0], CANDIDATES = arms.slice(1);
const byKey = new Map(); for (const e of evals) byKey.set(`${e.cell_id}|${e.seed}|${e.arm}`, e);
const stratumOf = id => cells.get(id).stratum;
const cold = e => stratumOf(e.cell_id).startsWith('cold_');
const durationOf = id => cells.get(id).config.duration_s;
const occlusionOf = id => cells.get(id).config.occlusion ?? null;

// ---------------------------------------------------------------- helpers
const INF = Infinity;
const nearestRank = (v, p) => { if (!v.length) return null; const s = [...v].sort((a, b) => a - b); return s[Math.max(0, Math.ceil(p * s.length) - 1)]; };
const median = v => { if (!v.length) return null; const s = [...v].sort((a, b) => a - b), h = s.length >> 1; return s.length % 2 ? s[h] : (s[h - 1] + s[h]) / 2; };
const fin = x => (x === null || x === undefined ? null : Number.isFinite(x) ? +x.toFixed(4) : null);
const cens = (x, d) => (x === null ? null : Number.isFinite(x) ? fin(x) : `>${d}`);
const mean = v => (v.length ? v.reduce((a, b) => a + b, 0) / v.length : null);
const sum = v => v.reduce((a, b) => a + b, 0);
const boot = d => { const b = dh.pairedBootstrap(d); return { mean: fin(b.mean), low: fin(b.low), high: fin(b.high), n: b.n }; };
const pairs = (arm, pred = () => true) => {
  const out = [];
  for (const e of evals) if (e.arm === BASE && pred(e)) { const o = byKey.get(`${e.cell_id}|${e.seed}|${arm}`); if (o) out.push([e, o]); }
  return out;
};
const acqOrInf = e => e.metrics.acquisition_s ?? INF;
const capped = e => Math.min(e.metrics.acquisition_s ?? INF, durationOf(e.cell_id));
const lockedBeforeOutage = e => { const o = occlusionOf(e.cell_id); return o && e.metrics.acquisition_s !== null && e.metrics.acquisition_s < o.start_s; };
const trackingMinutes = e => (e.metrics.lock_retention_percent ?? 0) / 100 * durationOf(e.cell_id) / 60; // lock retention = TRACKING share of the run
const classCount = list => list.reduce((o, f) => { if (f) o[f.class] = (o[f.class] ?? 0) + 1; return o; }, {});

// ---------------------------------------------------------------- per-arm summaries
function armSummary(arm, filter) {
  const e = evals.filter(x => x.arm === arm && filter(x)), d = e.length ? durationOf(e[0].cell_id) : 15;
  const acq = e.map(acqOrInf), s = e.map(x => x.search).filter(Boolean);
  const tm = sum(e.map(trackingMinutes));
  return {
    runs: e.length,
    acquisition_median_s: cens(median(acq), d), acquisition_p95_s: cens(nearestRank(acq, 0.95), d),
    acquired_within_run_percent: fin(100 * e.filter(x => x.metrics.acquisition_s !== null).length / (e.length || 1)),
    ps16_pass_percent: fin(100 * e.filter(x => x.rows['PS-16 acquisition'] === 'PASS').length / (e.length || 1)),
    ps16_ci95: (k => { const c = dh.clopperPearson(k, e.length); return [fin(c.low), fin(c.high)]; })(e.filter(x => x.rows['PS-16 acquisition'] === 'PASS').length),
    restricted_mean_acquisition_s: fin(mean(e.map(capped))),
    first_hit_median_s: cens(median(s.map(x => x.first_hit_s ?? INF)), d),
    miss_count_total: sum(s.map(x => x.miss_count)), miss_count_per_run: fin(mean(s.map(x => x.miss_count))),
    commands_issued_mean: fin(mean(s.map(x => x.commands_issued))), commanded_slew_deg_mean: fin(mean(s.map(x => x.commanded_slew_deg))),
    command_saturated_percent_mean: fin(mean(s.map(x => x.command_saturated_percent ?? 0))),
    coverage_before_end_of_first_search_percent_mean: fin(mean(s.map(x => x.coverage_percent.before_end_of_first_search))),
    wrong_target_lock_events: sum(e.map(x => x.metrics.wrong_target_lock_events)), pointing_lock_events: sum(e.map(x => x.metrics.pointing_lock_events)),
    false_lock_events: sum(e.map(x => x.metrics.false_lock_events)), tracking_minutes: fin(tm),
    false_locks_per_tracking_minute: fin(tm ? sum(e.map(x => x.metrics.false_lock_events)) / tm : 0),
    lock_retention_tv_percent_mean: fin(mean(e.map(x => x.metrics.truth_verified_lock_retention_percent))),
    exhausted_runs: s.filter(x => x.exhausted_at_s !== null).length, stalled_runs: s.filter(x => x.stalled).length,
  };
}
function reacqSummary(arm, cases) {
  const e = evals.filter(x => x.arm === arm && stratumOf(x.cell_id) === 'reacq' && cases.some(c => x.cell_id.endsWith('/' + c)));
  const locked = e.filter(lockedBeforeOutage), rec = locked.map(x => x.metrics.max_recovery_after_return_s ?? (x.metrics.pending_loss ? INF : null)).filter(v => v !== null);
  const reacq = locked.map(x => x.metrics.max_reacquisition_s ?? (x.metrics.pending_loss ? INF : null)).filter(v => v !== null);
  return { runs: e.length, locked_before_outage: locked.length, unresolved_loss: locked.filter(x => x.metrics.pending_loss).length,
    recovery_after_return_median_s: cens(median(rec), 'end'), recovery_after_return_p95_s: cens(nearestRank(rec, 0.95), 'end'),
    reacquisition_median_s: cens(median(reacq), 'end'), reacquisition_p95_s: cens(nearestRank(reacq, 0.95), 'end'),
    ps19_pass_percent: fin(100 * locked.filter(x => x.rows['PS-19 reacquisition'] === 'PASS').length / (locked.length || 1)) };
}
function coverageSummary(arm) {
  const out = {};
  for (const c of plan.cells.filter(c => c.stratum === 'coverage')) {
    const s = evals.filter(x => x.arm === arm && x.cell_id === c.id).map(x => x.search);
    out[c.id] = { runs: s.length, ...Object.fromEntries(['at_1s', 'at_2s', 'at_5s', 'at_10s'].map(k => [`coverage_${k}_percent`, fin(mean(s.map(x => x.coverage_percent[k] ?? 0)))])),
      coverage_at_15s_percent: fin(mean(s.map(x => x.coverage_percent.before_end_of_first_search))),
      time_to_cover_95_s_median: cens(median(s.map(x => x.time_to_cover_s.p95 ?? INF)), 15), time_to_cover_99_s_median: cens(median(s.map(x => x.time_to_cover_s.p99 ?? INF)), 15),
      predicted_time_to_cover_s: fin(s[0]?.predicted_time_to_cover_s ?? null), command_saturated_percent: fin(mean(s.map(x => x.command_saturated_percent ?? 0))),
      commanded_slew_deg: fin(mean(s.map(x => x.commanded_slew_deg))), commands_issued: fin(mean(s.map(x => x.commands_issued))) };
  }
  return out;
}

// ---------------------------------------------------------------- paired comparisons
function paired(arm) {
  const cp = pairs(arm, cold), both = cp.filter(([a, b]) => a.metrics.acquisition_s !== null && b.metrics.acquisition_s !== null);
  const groups = {};
  for (const st of [...new Set(plan.cells.map(c => c.stratum).filter(s => s.startsWith('cold_')))]) {
    const g = pairs(arm, e => stratumOf(e.cell_id) === st), gb = g.filter(([a, b]) => a.metrics.acquisition_s !== null && b.metrics.acquisition_s !== null);
    groups[st] = {
      pairs: g.length,
      restricted_mean_acquisition_s: boot(g.map(([a, b]) => capped(b) - capped(a))),
      acquired_within_run: boot(g.map(([a, b]) => Number(b.metrics.acquisition_s !== null) - Number(a.metrics.acquisition_s !== null))),
      ps16_pass: boot(g.map(([a, b]) => Number(b.rows['PS-16 acquisition'] === 'PASS') - Number(a.rows['PS-16 acquisition'] === 'PASS'))),
      lock_retention_tv_percent: boot(g.map(([a, b]) => b.metrics.truth_verified_lock_retention_percent - a.metrics.truth_verified_lock_retention_percent)),
      mean_tracking_error_px_both_acquired: boot(gb.map(([a, b]) => b.metrics.mean_error_tracking_px - a.metrics.mean_error_tracking_px).filter(Number.isFinite)),
      post_acquisition_loss_percent_both_acquired: boot(gb.map(([a, b]) => b.metrics.post_acquisition_loss_percent - a.metrics.post_acquisition_loss_percent).filter(Number.isFinite)),
    };
  }
  const rp = pairs(arm, e => stratumOf(e.cell_id) === 'reacq' && /occ[35]$/.test(e.cell_id)).filter(([a, b]) => lockedBeforeOutage(a) && lockedBeforeOutage(b));
  const recov = e => e.metrics.max_recovery_after_return_s ?? (e.metrics.pending_loss ? durationOf(e.cell_id) - occlusionOf(e.cell_id).start_s - occlusionOf(e.cell_id).duration_s : null);
  return {
    primary_restricted_mean_acquisition_s: boot(cp.map(([a, b]) => capped(b) - capped(a))),
    acquired_within_run: boot(cp.map(([a, b]) => Number(b.metrics.acquisition_s !== null) - Number(a.metrics.acquisition_s !== null))),
    ps16_pass: boot(cp.map(([a, b]) => Number(b.rows['PS-16 acquisition'] === 'PASS') - Number(a.rows['PS-16 acquisition'] === 'PASS'))),
    first_lock_s_both_acquired: boot(both.map(([a, b]) => b.metrics.acquisition_s - a.metrics.acquisition_s)),
    reacquisition_recovery_after_return_s: boot(rp.map(([a, b]) => [recov(a), recov(b)]).filter(([x, y]) => x !== null && y !== null).map(([x, y]) => y - x)),
    reacquisition_pairs: rp.length,
    cold_groups: groups,
  };
}

// ---------------------------------------------------------------- feasibility integration
function feasibility() {
  const psContr = [], searchContr = [], changed = {}, mismatch = [];
  for (const e of evals) {
    for (const [row, c] of Object.entries(e.classification)) if (c === 'ENVELOPE_CONTRADICTION') psContr.push({ run_id: e.run_id, arm: e.arm, row });
    if (e.search?.contradiction) searchContr.push({ run_id: e.run_id, arm: e.arm, contradiction: e.search.contradiction });
    const pre = plan.pre_run_feasibility?.[`${e.cell_id}|${e.seed}`];
    if (!pre) continue;
    for (const [row, label] of Object.entries(pre.ps)) if (e.feasibility[row] !== label) changed[row] = (changed[row] ?? 0) + 1;
    if (pre.ps['PS-16 acquisition'] !== e.feasibility['PS-16 acquisition'] || pre.search !== e.search?.feasibility.label) mismatch.push({ run_id: e.run_id, pre: [pre.ps['PS-16 acquisition'], pre.search], post: [e.feasibility['PS-16 acquisition'], e.search?.feasibility.label] });
  }
  // Cell-level necessary bound for random starts: P(lock <= 2 s) <= blind coverage fraction
  // (A_fov + |F| (|v| + r_t) T) / A_screen, T = 2 s - acquire - lock dwell.
  const cellBound = [];
  for (const cell of plan.cells.filter(c => c.stratum.startsWith('cold_'))) {
    const cfg = dh.parseConfig({ ...cell.config, seed: cell.seeds[0] }), g = dh.envelopeFor({ config: cfg, initial_offset_deg: null });
    const geo = g.result.geometry, pan = cfg.pan_rate_deg_s ?? cfg.gimbal_rate_deg_s, tilt = cfg.tilt_rate_deg_s ?? cfg.gimbal_rate_deg_s;
    const T = 2 - g.input.dwellS.acquire - g.input.dwellS.lock, vt = g.input.targetRateDegS + geo.platform_rate_deg_s;
    const bound = Math.min(1, (geo.fov_area_deg2 + geo.fov_diagonal_deg * (Math.hypot(pan, tilt) + vt) * T) / geo.screen_area_deg2);
    for (const arm of arms) {
      const e = evals.filter(x => x.cell_id === cell.id && x.arm === arm), k = e.filter(x => x.rows['PS-16 acquisition'] === 'PASS').length, ci = dh.clopperPearson(k, e.length);
      cellBound.push({ cell: cell.id, arm, ps16_pass: k, n: e.length, bound: fin(bound), contradiction: ci.low !== null && ci.low > bound });
    }
  }
  const cellContr = cellBound.filter(x => x.contradiction);
  return { ps_row_contradictions: psContr, search_contradictions: searchContr, cell_bound_contradictions: cellContr,
    total: psContr.length + searchContr.length + cellContr.length,
    pre_vs_post_label_changes: changed, pre_vs_post_label_changes_note: 'PS-18/PS-19 occlusion bounds are conditional on first lock before the outage (known only after the run); PS-16 and the search row must not change.',
    pre_vs_post_ps16_or_search_mismatch: mismatch, cell_bound_max_ps16_fraction: cellBound };
}

// ---------------------------------------------------------------- failure breakdown
function failures(arm, hidden = false) {
  // The coverage stratum hides the target all run by design; its runs are reported separately.
  const e = evals.filter(x => x.arm === arm && x.search && (stratumOf(x.cell_id) === 'coverage') === hidden), ids = (k, cls) => e.filter(x => x.search.failure[k]?.class === cls).map(x => ({ run_id: x.run_id, cell_id: x.cell_id, seed: x.seed, reason: x.search.failure[k].reason }));
  const out = {};
  for (const k of ['acquisition', 'within_run', 'reacquisition']) {
    const counts = classCount(e.map(x => x.search.failure[k]));
    out[k] = { counts, runs: Object.fromEntries(Object.keys(counts).map(c => [c, ids(k, c)])) };
  }
  return out;
}

// ---------------------------------------------------------------- guards, selection, decision
const REVISED_FALSE_LOCK_GUARD = /exposure-matched/.test(plan.pre_registration?.guards?.false_locks ?? '');
function guards(arm, pr, fz) {
  const a = armSummary(BASE, () => true), b = armSummary(arm, () => true);
  const resolvedWorse = (x, worseIsPositive) => x.n > 0 && (worseIsPositive ? x.low > 0 : x.high < 0);
  const nominalBad = Object.entries(pr.cold_groups).filter(([, g]) => resolvedWorse(g.lock_retention_tv_percent, false) || resolvedWorse(g.mean_tracking_error_px_both_acquired, true) || resolvedWorse(g.post_acquisition_loss_percent_both_acquired, true)).map(([k]) => k);
  const contr = fz.ps_row_contradictions.filter(x => x.arm === arm || x.arm === BASE).length + fz.search_contradictions.filter(x => x.arm === arm || x.arm === BASE).length + fz.cell_bound_contradictions.filter(x => x.arm === arm || x.arm === BASE).length;
  const pooledPass = b.wrong_target_lock_events <= a.wrong_target_lock_events && b.false_locks_per_tracking_minute <= a.false_locks_per_tracking_minute + 1e-12;
  const pooled = `pooled (dev-v1 guard): wrong-target ${b.wrong_target_lock_events} vs ${a.wrong_target_lock_events}; all per TRACKING minute ${b.false_locks_per_tracking_minute} vs ${a.false_locks_per_tracking_minute} -> ${pooledPass ? 'PASS' : 'FAIL'}`;
  // Exposure-matched: pairs where both arms reached TRACKING.
  const both = pairs(arm).filter(([x, y]) => x.metrics.acquisition_s !== null && y.metrics.acquisition_s !== null);
  const flA = sum(both.map(([x]) => x.metrics.false_lock_events)), flB = sum(both.map(([, y]) => y.metrics.false_lock_events));
  const matchedPass = b.wrong_target_lock_events <= a.wrong_target_lock_events && flB <= flA;
  const matched = `exposure-matched: wrong-target ${b.wrong_target_lock_events} vs ${a.wrong_target_lock_events}; false locks in ${both.length} both-tracked pairs ${flB} vs ${flA} -> ${matchedPass ? 'PASS' : 'FAIL'}`;
  return {
    false_locks: REVISED_FALSE_LOCK_GUARD ? { pass: matchedPass, decisive: 'exposure-matched (registered in v2)', detail: `${matched}; ${pooled}`, pooled_pass: pooledPass }
      : { pass: pooledPass, decisive: 'pooled (registered in dev-v1)', detail: `${pooled}; ${matched}`, exposure_matched_pass: matchedPass },
    nominal: { pass: nominalBad.length === 0, detail: nominalBad.length ? `resolved degradation in ${nominalBad.join(', ')}` : 'no resolved degradation in any cold_* group' },
    contradictions: { pass: contr === 0, detail: `${contr} contradictions (candidate + A)` },
    tier1: { pass: null, detail: 'decided by the regression run (suite, legacy suites, Tier-1 verify), recorded in the report' },
  };
}
const armReport = {}, pairedReport = {}, guardReport = {}, fz = feasibility();
for (const arm of arms) armReport[arm] = { cold: armSummary(arm, cold), all: armSummary(arm, () => true), per_stratum: Object.fromEntries([...new Set(plan.cells.map(c => c.stratum))].map(st => [st, armSummary(arm, e => stratumOf(e.cell_id) === st)])),
  reacq_occ1: reacqSummary(arm, ['occ1']), reacq_occ3_occ5: reacqSummary(arm, ['occ3', 'occ5']), coverage: coverageSummary(arm), failures: failures(arm), failures_coverage_stratum: failures(arm, true) };
for (const arm of CANDIDATES) { pairedReport[arm] = paired(arm); guardReport[arm] = guards(arm, pairedReport[arm], fz); }
const guardsOk = arm => Object.values(guardReport[arm]).every(g => g.pass !== false);
const simpler = ['B_lawnmower', 'HB_lawnmower', 'C_centred', 'D_greedy', 'HD_greedy'];
let selected, decision;
if (!fixedCandidate) {
  const eligible = CANDIDATES.filter(guardsOk).sort((x, y) => (pairedReport[x].primary_restricted_mean_acquisition_s.mean - pairedReport[y].primary_restricted_mean_acquisition_s.mean) || simpler.indexOf(x) - simpler.indexOf(y));
  selected = eligible[0] ?? null;
  const p = selected ? pairedReport[selected].primary_restricted_mean_acquisition_s : null;
  decision = { stage: 'dev', selected, clearly_beneficial: !!(p && p.high < 0), rule: plan.pre_registration?.clearly_beneficial_on_dev,
    next: p && p.high < 0 ? 'run the confirmation seed set' : 'no confirmation; keep the spiral' };
} else {
  selected = fixedCandidate;
  const p = pairedReport[selected].primary_restricted_mean_acquisition_s, r = pairedReport[selected].reacquisition_recovery_after_return_s;
  const acqBetter = p.high < 0, reBetter = r.n > 0 && r.high < 0, acqWorse = p.low > 0, reWorse = r.n > 0 && r.low > 0;
  const improvement = (acqBetter && !reWorse) || (reBetter && !acqWorse);
  decision = { stage: 'confirmation', selected, measurable_improvement: improvement, guards_pass_excluding_tier1: guardsOk(selected), rule: plan.pre_registration?.promotion,
    promote_if_tier1_passes: improvement && guardsOk(selected) };
}
const report = { campaign: plan.campaign, engine: plan.engine, runs: evals.length, baseline_arm: BASE, arms: armReport, paired_vs_A: pairedReport, guards: guardReport, feasibility: fz, decision };
writeFileSync(join(dir, 'search-report.json'), JSON.stringify(report, null, 1) + '\n');

// ---------------------------------------------------------------- tables
const ci = b => (b.n ? `${b.mean >= 0 ? '+' : ''}${b.mean.toFixed(3)} [${b.low.toFixed(3)}, ${b.high.toFixed(3)}] (n=${b.n})` : '—');
const L = [`# Search planner — ${plan.campaign}`, '', `Engine \`${plan.engine}\`; ${evals.length} runs; paired intervals: 95 % percentile bootstrap over (cell, seed) pairs. SIMULATED.`, '',
  '## Cold acquisition (cold_* strata pooled)', '', '| Arm | Runs | Acq median | Acq P95 | Acquired in run | PS-16 ≤2 s | Restricted mean | First hit median | Misses/run | Commands | Slew ° | Saturated % | Covered before hit % | Wrong-target / pointing locks | Locks per TRACKING min |', '|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|'];
for (const a of arms) { const s = armReport[a].cold; L.push(`| ${a} | ${s.runs} | ${s.acquisition_median_s} | ${s.acquisition_p95_s} | ${s.acquired_within_run_percent}% | ${s.ps16_pass_percent}% [${s.ps16_ci95.map(v => (100 * v).toFixed(0)).join('–')}] | ${s.restricted_mean_acquisition_s} | ${s.first_hit_median_s} | ${s.miss_count_per_run} | ${s.commands_issued_mean} | ${s.commanded_slew_deg_mean} | ${s.command_saturated_percent_mean} | ${s.coverage_before_end_of_first_search_percent_mean} | ${s.wrong_target_lock_events} / ${s.pointing_lock_events} | ${s.false_locks_per_tracking_minute} |`); }
L.push('', '## Paired vs A (arm − A)', '', '| Arm | Restricted mean acq s (primary) | Acquired in run | PS-16 pass | First lock s (both acquired) | Recovery after return s (occ3/occ5, both locked) |', '|---|---|---|---|---|---|');
for (const a of CANDIDATES) { const p = pairedReport[a]; L.push(`| ${a} | ${ci(p.primary_restricted_mean_acquisition_s)} | ${ci(p.acquired_within_run)} | ${ci(p.ps16_pass)} | ${ci(p.first_lock_s_both_acquired)} | ${ci(p.reacquisition_recovery_after_return_s)} |`); }
L.push('', '## Per cold stratum: restricted mean acquisition, arm − A', '', `| Stratum | ${CANDIDATES.join(' | ')} |`, `|---|${CANDIDATES.map(() => '---').join('|')}|`);
for (const st of Object.keys(pairedReport[CANDIDATES[0]].cold_groups)) L.push(`| ${st} | ${CANDIDATES.map(a => ci(pairedReport[a].cold_groups[st].restricted_mean_acquisition_s)).join(' | ')} |`);
L.push('', '## Reacquisition (reacq stratum, lock before the outage)', '', '| Arm | Case | Locked before outage | Unresolved | Recovery after return median / P95 | Loss→relock median / P95 | PS-19 pass |', '|---|---|---|---|---|---|---|');
for (const a of arms) for (const k of ['reacq_occ1', 'reacq_occ3_occ5']) { const r = armReport[a][k]; L.push(`| ${a} | ${k.replace('reacq_', '')} | ${r.locked_before_outage}/${r.runs} | ${r.unresolved_loss} | ${r.recovery_after_return_median_s} / ${r.recovery_after_return_p95_s} | ${r.reacquisition_median_s} / ${r.reacquisition_p95_s} | ${r.ps19_pass_percent}% |`); }
L.push('', '## Coverage (target hidden all run; true boresight footprint)', '', '| Arm | Cell | 1 s | 2 s | 5 s | 10 s | 15 s | t95 median | t99 median | Predicted TTC | Saturated % | Slew ° |', '|---|---|---|---|---|---|---|---|---|---|---|---|');
for (const a of arms) for (const [id, c] of Object.entries(armReport[a].coverage)) L.push(`| ${a} | ${id.split('/').pop()} | ${c.coverage_at_1s_percent} | ${c.coverage_at_2s_percent} | ${c.coverage_at_5s_percent} | ${c.coverage_at_10s_percent} | ${c.coverage_at_15s_percent} | ${c.time_to_cover_95_s_median} | ${c.time_to_cover_99_s_median} | ${c.predicted_time_to_cover_s ?? '—'} | ${c.command_saturated_percent} | ${c.commanded_slew_deg} |`);
L.push('', '## Failure classes (runs; acquisition = PS-16 window, within run = never acquired, reacquisition = PS-19 window; coverage stratum, where the target is hidden by design, listed separately)', '', '| Arm | Window | Classes | Coverage stratum |', '|---|---|---|---|');
for (const a of arms) for (const k of ['acquisition', 'within_run', 'reacquisition']) L.push(`| ${a} | ${k} | ${Object.entries(armReport[a].failures[k].counts).map(([c, n]) => `${c} ${n}`).join(', ') || '—'} | ${Object.entries(armReport[a].failures_coverage_stratum[k].counts).map(([c, n]) => `${c} ${n}`).join(', ') || '—'} |`);
L.push('', `## Feasibility integration`, '', `Contradictions: PS rows ${fz.ps_row_contradictions.length}, search row ${fz.search_contradictions.length}, cell-level random-start bound ${fz.cell_bound_contradictions.length}. Pre-run vs post-run label changes: ${JSON.stringify(fz.pre_vs_post_label_changes)} (${fz.pre_vs_post_label_changes_note}); PS-16/search mismatches: ${fz.pre_vs_post_ps16_or_search_mismatch.length}.`,
  '', '## Guards', '', '| Arm | False locks | Nominal | Contradictions | Tier-1 |', '|---|---|---|---|---|');
for (const a of CANDIDATES) { const g = guardReport[a]; L.push(`| ${a} | ${g.false_locks.pass ? 'PASS' : 'FAIL'} — ${g.false_locks.detail} | ${g.nominal.pass ? 'PASS' : 'FAIL'} — ${g.nominal.detail} | ${g.contradictions.pass ? 'PASS' : 'FAIL'} — ${g.contradictions.detail} | ${g.tier1.detail} |`); }
L.push('', `## Decision (${decision.stage})`, '', '```', JSON.stringify(decision, null, 1), '```');
writeFileSync(join(dir, 'search-tables.md'), L.join('\n') + '\n');
console.log(JSON.stringify({ out: join(dir, 'search-report.json'), decision, contradictions: fz.total }));

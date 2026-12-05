/**
 * Dark-Horse failure replay.
 *
 *   node scripts/fsoc-darkhorse-replay.mjs <campaign-dir> <run_id> [--window 15] [--json out.json]
 *
 * Re-executes the stored run (same config, seed, arm) with the current engine,
 * checks the per-frame non-timing hash against the stored raw log (deterministic
 * replay), then prints the frames around the first failure: target, detection,
 * prediction, covariance, NIS, state, reason, decision, controller output,
 * failure cause and feasibility.
 */
import { createRequire } from 'node:module';
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve, join } from 'node:path';

const root = resolve(import.meta.dirname, '..'), require = createRequire(import.meta.url);
const dh = require(root + '/.backend/backend/darkhorse.js');
const [dir, id] = process.argv.slice(2);
if (!dir || !id) { console.error('usage: fsoc-darkhorse-replay.mjs <campaign-dir> <run_id> [--window N] [--json out]'); process.exit(2); }
const arg = (n, d) => { const i = process.argv.indexOf('--' + n); return i > 0 ? process.argv[i + 1] : d; };
const stored = dh.unpackRun(readFileSync(join(resolve(dir), 'runs', id + '.json.gz')));
const config = dh.parseConfig(stored.config);
const replayed = dh.executeRun({ cellId: stored.cell_id, seed: stored.seed, arm: stored.arm, config, engine: stored.engine });
// Compare on the stored log's own columns (minus timing): a log written before the T1-C+
// search columns existed replays against exactly the columns it recorded.
const keep = stored.columns.filter(c => c !== 'proc_ms').map(c => replayed.columns.indexOf(c));
const replayedSha = keep.includes(-1) ? null : dh.sha256(replayed.rows.map(r => keep.map(i => r[i])));
const identical = replayedSha === stored.non_timing_sha256;
const evaluation = dh.evaluateRun(stored);
const f = evaluation.first_failure;
const w = Number(arg('window', 15));
const centre = f ? stored.rows.findIndex(r => r[0] === f.frame) : 0;
const C = Object.fromEntries(stored.columns.map((c, i) => [c, i]));
const frames = stored.rows.slice(Math.max(0, centre - w), centre + w + 1).map(r => ({
  frame: r[C.seq], t: r[C.t], state: r[C.state], reason: r[C.reason], decision: r[C.decision],
  target: { u: r[C.truth_u], v: r[C.truth_v], visible: r[C.truth_visible], error_px: r[C.truth_err_px] },
  detection: r[C.detected] ? { u: r[C.det_u], v: r[C.det_v], snr_db: r[C.snr_db], accepted: r[C.accepted] } : null,
  prediction: { u: r[C.est_u], v: r[C.est_v], sigma_px: r[C.sigma_px], ellipse99_px: r[C.ellipse99_px], gate_px: r[C.gate_px] },
  nis: r[C.nis], nis_window: r[C.nis_window], consistency: r[C.consistency], r_hat_px: r[C.r_hat_px], q_scale: r[C.q_scale],
  search: r[C.search_mode] ? { mode: r[C.search_mode], progress: r[C.search_progress], time_to_cover_s: r[C.search_ttc_s] } : null,
  command_deg_s: { pan: r[C.cmd_az_deg_s], tilt: r[C.cmd_el_deg_s] }, jitter_px: { u: r[C.jitter_u], v: r[C.jitter_v] }, occluded: r[C.occluded],
  ...(C.planner_mode !== undefined ? { planner: { mode: r[C.planner_mode], reason: r[C.planner_reason], pass: r[C.search_pass], cover_percent: r[C.search_cover_pct], boresight_px: { x: r[C.bore_x_px], y: r[C.bore_y_px] }, requested_deg_s: { pan: r[C.req_az_deg_s], tilt: r[C.req_el_deg_s] } } } : {}),
}));
const report = { run_id: id, cell_id: stored.cell_id, seed: stored.seed, arm: stored.arm, deterministic_replay: identical ? 'IDENTICAL' : 'DIFFERENT',
  stored_sha256: stored.non_timing_sha256, replayed_sha256: replayedSha, engine_stored: stored.engine,
  rows: evaluation.rows, ...(evaluation.search ? { search: evaluation.search } : {}), first_failure: f ? { ...f, snapshot: undefined } : null, feasibility: evaluation.feasibility, classification: evaluation.classification, envelope_reasons: evaluation.envelope_reasons, frames };
if (arg('json')) writeFileSync(arg('json'), JSON.stringify(report, null, 1) + '\n');
console.log(`${id}  ${stored.cell_id}  seed ${stored.seed}  arm ${stored.arm}  replay ${report.deterministic_replay}`);
console.log(`rows ${JSON.stringify(evaluation.rows)}`);
if (f) {
  console.log(`first failure: ${f.row} — ${f.cause} at frame ${f.frame} (t=${f.t}s); feasibility ${f.feasibility}; ${evaluation.classification[f.row]}`);
  console.log(`envelope: ${evaluation.envelope_reasons[f.row]}`);
} else console.log('no failure in this run');
if (evaluation.search) { const s = evaluation.search; console.log(`search ${s.pattern}: first hit ${s.first_hit_s} s, candidate ${s.first_candidate_s} s, lock ${s.acquisition_s} s, misses ${s.miss_count}, feasibility ${s.feasibility.label}; failure ${JSON.stringify(s.failure)}`); }
console.log('frame   t      state       reason            decision            target(u,v,err)        det(u,v)        pred(u,v) sigma  nis    cmd(pan,tilt)');
for (const x of frames) console.log([String(x.frame).padEnd(6), String(x.t).padEnd(6), String(x.state).padEnd(11), String(x.reason).padEnd(17), String(x.decision).padEnd(19),
  `${x.target.u},${x.target.v},${x.target.error_px}`.padEnd(22), (x.detection ? `${x.detection.u},${x.detection.v}` : '—').padEnd(15),
  `${x.prediction.u},${x.prediction.v} ${x.prediction.sigma_px}`.padEnd(20), String(x.nis).padEnd(6), `${x.command_deg_s.pan},${x.command_deg_s.tilt}`].join(' '));
process.exit(identical ? 0 : 1);

/**
 * T1-E — paired PS acceptance campaign: evidence core (no process management).
 *
 *  - One run = one (cell, seed, arm). Arms of the same (cell, seed) must share a
 *    physics fingerprint (config minus tracker policy) and engine version, or the
 *    comparison is refused.
 *  - Every run keeps its raw per-frame log. All PS verdicts are computed from that
 *    log by one function, so "recompute & verify" can rebuild every stored number.
 *  - Nothing here feeds the tracker: truth columns are for scoring only.
 */
import { createHash } from 'node:crypto';
import { gzipSync, gunzipSync } from 'node:zlib';
import { SimulationSchema, type SimulationConfig } from './schema';
import { createSimulationRun, effectiveCgt } from './sim-run';
import { PerformanceLog, type Sample } from '../lib/fsoc-scout/metrics';
import { evaluateEnvelope, sceneMotionRateBound, type EnvelopeInput, type Feasibility } from '../sim/envelope';
import type { SearchFailureClass } from '../sim/reasons';
import { searchFeasibility } from './search-feasibility';
export { searchFeasibility };
import { CGT, GIMBAL, KALMAN, TRACK } from '../sim/config';
import type { TrackState } from '../sim/types';

// ------------------------------------------------------------------ identity

const canonical = (v: unknown): unknown => Array.isArray(v) ? v.map(canonical) : v && typeof v === 'object'
  ? Object.fromEntries(Object.keys(v as object).sort().map(k => [k, canonical((v as Record<string, unknown>)[k])])) : v;
export const sha256 = (v: unknown) => createHash('sha256').update(typeof v === 'string' ? v : JSON.stringify(canonical(v))).digest('hex');

/** Everything that defines the world the tracker faces: the config without the
 * tracker/perception settings an arm may legitimately change (policy, CGT
 * overrides, detector smear tolerance, the operator's designation cues — Phase 4C O1 / 4D MB).
 * Image formation, noise, disturbances, seeds, geometry (extra beacons included) and
 * actuator limits all stay in the fingerprint. */
export const ARM_SETTINGS = ['tracker_policy', 'cgt', 'detector_smear_tolerance_px', 'designation', 'designation_events'] as const;
export function physicsFingerprint(config: SimulationConfig) {
  const physics = { ...config } as Record<string, unknown>;
  for (const k of ARM_SETTINGS) delete physics[k];
  return sha256(physics);
}
export const runId = (cellId: string, seed: number, arm: string, physics: string, engine: string) => sha256(`${cellId}|${seed}|${arm}|${physics}|${engine}`).slice(0, 20);

export class InvalidComparisonError extends Error { readonly code = 'INVALID_COMPARISON'; }
/** Refuse a paired comparison whose arms do not face the identical world and engine. */
export function assertPaired(runs: { arm: string; physics: string; engine: string; seed: number }[]) {
  const [first] = runs;
  for (const r of runs) {
    if (r.physics !== first.physics) throw new InvalidComparisonError(`arm ${r.arm} physics ${r.physics.slice(0, 12)} != ${first.arm} ${first.physics.slice(0, 12)}`);
    if (r.engine !== first.engine) throw new InvalidComparisonError(`arm ${r.arm} engine ${r.engine} != ${first.engine}`);
    if (r.seed !== first.seed) throw new InvalidComparisonError(`arm ${r.arm} seed ${r.seed} != ${first.seed}`);
  }
}

// ------------------------------------------------------------------ per-frame log

export const LOG_COLUMNS = ['seq', 't', 'state', 'reason', 'decision', 'detected', 'accepted', 'det_u', 'det_v', 'snr_db',
  'truth_u', 'truth_v', 'truth_visible', 'truth_err_px', 'centroid_err_px', 'boresight_px',
  'nis', 'nis_window', 'consistency', 'r_hat_px', 'q_scale', 'whiteness', 'sigma_px', 'ellipse99_px', 'gate_px', 'phys_gate_px',
  'search_mode', 'search_progress', 'search_ttc_s', 'cmd_az_deg_s', 'cmd_el_deg_s', 'est_u', 'est_v',
  'jitter_u', 'jitter_v', 'occluded',
  // T1-C+ search planner: true boresight on the scene (scorer only), rate requested of the
  // actuator before its limit, planner mode / event / cold passes / online coverage.
  'bore_x_px', 'bore_y_px', 'req_az_deg_s', 'req_el_deg_s', 'planner_mode', 'planner_reason', 'search_pass', 'search_cover_pct',
  'proc_ms'] as const;
type Col = (typeof LOG_COLUMNS)[number];
export type LogRow = (string | number | boolean | null)[];
/** Column index of a stored log. Logs written before a column existed (Tier-1 campaigns)
 * keep their own column list, so they are read by name; proc_ms is always last. */
const columnIndex = (cols: readonly string[]) => Object.fromEntries(cols.map((c, i) => [c, i])) as Record<Col, number>;
const r4 = (v: number | null | undefined) => (v === null || v === undefined || !Number.isFinite(v) ? null : Math.round(v * 1e4) / 1e4);

// ------------------------------------------------------------------ runs

export interface RunSpec { cellId: string; seed: number; arm: string; config: SimulationConfig; engine: string }
export interface RunFile { run_id: string; cell_id: string; seed: number; arm: string; config: SimulationConfig; config_sha256: string; physics_sha256: string; engine: string; fps: number; initial_offset_deg: { az: number; el: number } | null; columns: readonly string[]; rows: LogRow[]; non_timing_sha256: string }

export function parseConfig(raw: Record<string, unknown>): SimulationConfig {
  return SimulationSchema.parse(raw);
}

/** Executes one run and returns its raw log (no verdicts). */
export function executeRun(spec: RunSpec, now: () => number = () => performance.now()): RunFile {
  const sim = createSimulationRun(spec.config, now);
  const rows: LogRow[] = [];
  let columns: readonly string[] = LOG_COLUMNS;
  while (!sim.done) {
    const { frame, sample, extras } = sim.step();
    const g = frame.cgt!;
    const row: LogRow = [sample.seq, r4(sample.t), sample.state, g.reason, g.decision, sample.detected, sample.accepted, r4(sample.u), r4(sample.v), r4(sample.snrDb),
      r4(extras.reference.u), r4(extras.reference.v), extras.reference.visible, r4(sample.truthPointingErrorPx), r4(sample.centroidErrorPx), r4(sample.boresightOffsetPx),
      r4(g.nis_pregate), r4(g.nis_window_mean), g.consistency, r4(Math.max(g.r_hat_sigma_px.az, g.r_hat_sigma_px.el)), r4(g.q_scale), r4(g.whiteness), r4(g.sigma_px),
      g.ellipse99_px ? r4(Math.max(g.ellipse99_px.az, g.ellipse99_px.el)) : null, r4(g.gate_px), r4(g.phys_gate_px),
      g.search?.mode ?? null, r4(g.search?.progress), r4(g.search?.time_to_cover_s), r4(sample.azCmdDegS), r4(sample.elCmdDegS), r4(extras.estimated_x), r4(extras.estimated_y),
      r4(extras.disturbance_input.jitter_px.u), r4(extras.disturbance_input.jitter_px.v), extras.disturbance_input.occluded,
      r4(frame.scene?.camera_at_exposure.x_px), r4(frame.scene?.camera_at_exposure.y_px), r4(g.cmd_requested_deg_s.az), r4(g.cmd_requested_deg_s.el),
      g.planner_mode, g.search?.planner?.reason ?? null, g.search?.planner?.pass ?? null, r4(g.search?.planner?.coverage_percent),
      r4(sample.processingMs)];
    const xb = frame.truth.extras;
    if (xb) {
      // Phase 4C O1 (multi-beacon runs only): each extra beacon's truth pixel, null when not visible, before proc_ms.
      if (columns === LOG_COLUMNS) columns = [...LOG_COLUMNS.slice(0, -1), ...xb.flatMap((_, i) => [`x${i + 1}_u`, `x${i + 1}_v`]), 'proc_ms'];
      row.splice(row.length - 1, 0, ...xb.flatMap(b => (b.visible ? [r4(b.u), r4(b.v)] : [null, null])));
    }
    rows.push(row);
  }
  const scene = sim.engine.scene, init = sim.engine.sceneInitialTarget;
  const initial = scene && init ? scene.toBearing(init) : null;
  const physics = physicsFingerprint(spec.config);
  return {
    run_id: runId(spec.cellId, spec.seed, spec.arm, physics, spec.engine), cell_id: spec.cellId, seed: spec.seed, arm: spec.arm,
    config: spec.config, config_sha256: sha256(spec.config), physics_sha256: physics, engine: spec.engine, fps: spec.config.fps,
    initial_offset_deg: initial ? { az: initial.az, el: initial.el } : null, columns, rows, non_timing_sha256: nonTimingHash(rows),
  };
}
export const nonTimingHash = (rows: LogRow[]) => sha256(rows.map(r => r.slice(0, -1))); // proc_ms (timing) is the last column
export const packRun = (run: RunFile) => gzipSync(JSON.stringify(run));
export const unpackRun = (buf: Buffer) => JSON.parse(gunzipSync(buf).toString('utf8')) as RunFile;

// ------------------------------------------------------------------ verdicts

export type RowStatus = 'PASS' | 'FAIL' | 'N/A';
export const PS_RULES = {
  'PS-16 acquisition': 'first TRACKING sample at <= 2 s from run start (state-based, existing metric definition); never acquired = FAIL',
  'PS-17 tracking error': 'maximum truth pointing error (truth beacon to image centre, px) over TRACKING samples <= 10 px; never acquired = FAIL',
  'PS-18 target loss': 'post-acquisition non-TRACKING duration < 5 % (existing metric definition); never acquired = FAIL',
  'PS-19 reacquisition': 'every loss-to-relock <= 1 s and no unresolved loss at the end; no loss = N/A',
  'PS-20 processing': 'core processing FPS >= 20 (1000 * frames / sum of per-frame core ms, this machine; timing-dependent)',
} as const;
export type PsRowName = keyof typeof PS_RULES;
const ROWS = Object.keys(PS_RULES) as PsRowName[];

export interface RunEvaluation {
  run_id: string; cell_id: string; seed: number; arm: string; policy: string;
  rows: Record<PsRowName, RowStatus>; overall: 'PASS' | 'FAIL';
  metrics: {
    acquisition_s: number | null; truth_verified_acquisition_s: number | null; max_error_tracking_px: number | null; mean_error_tracking_px: number | null;
    post_acquisition_loss_percent: number | null; max_reacquisition_s: number | null; reacquisition_events: number; pending_loss: boolean;
    /** Existing metric definition: first selected detection of the final return -> restored TRACKING. */
    max_recovery_after_return_s: number | null;
    lock_retention_percent: number | null; truth_verified_lock_retention_percent: number;
    false_lock_events: number; wrong_target_lock_events: number; pointing_lock_events: number;
    accepted_true_detections: number; true_detections: number; missed_visible_frames: number; visible_frames: number;
    processing_fps: number | null; consistent_window_percent: number | null;
    decisions: Record<string, number>; reasons: Record<string, number>;
  };
  feasibility: Record<PsRowName, Feasibility>;
  classification: Record<PsRowName, 'PASS' | 'N/A' | 'FEASIBILITY_FAIL' | 'IN_ENVELOPE_FAILURE' | 'ENVELOPE_CONTRADICTION'>;
  envelope_reasons: Record<PsRowName, string>;
  first_failure: null | { row: PsRowName; frame: number; t: number; cause: string; feasibility: Feasibility; snapshot: Record<string, unknown> };
  non_timing_sha256: string;
  /** T1-C+ search metrics; present only for logs with the planner columns. */
  search?: SearchEvaluation;
  /** Phase 4C O1 designation metrics; present only for multi-beacon logs. */
  designation?: DesignationEvaluation;
}

/** acquiredAtS: measured first-lock time (evaluation) — evaluates the conditional
 * occlusion bounds; omit pre-run. */
export function envelopeFor(run: Pick<RunFile, 'config' | 'initial_offset_deg'>, acquiredAtS: number | null | undefined = undefined) {
  const c = run.config, ps = 'profile' in c ? c : null, cgt = effectiveCgt(c);
  const f = c.resolution.width / 2 / Math.tan((c.fov_deg.x / 2) * Math.PI / 180), ifov = Math.atan(1 / f) * 180 / Math.PI;
  const input: EnvelopeInput = {
    resolution: c.resolution, fovDeg: c.fov_deg, screenPx: ps ? { width: ps.scene.width_px, height: ps.scene.height_px } : null,
    slewDegS: { pan: c.pan_rate_deg_s ?? c.gimbal_rate_deg_s, tilt: c.tilt_rate_deg_s ?? c.gimbal_rate_deg_s },
    targetRateDegS: sceneMotionRateBound(c.motion, ifov),
    jitterPx: c.jitter_px_per_frame, jitterSemantics: ((c as { jitter_semantics?: 'excursion' | 'bounded_step' }).jitter_semantics ?? 'excursion'),
    platformPxPerFrame: c.platform_motion.pattern === 'none' ? 0 : c.platform_motion.amplitude_px_per_frame, fps: c.fps,
    dwellS: cgt ? { acquire: cgt.acquireDwellS, lock: cgt.lockDwellS, reacquire: cgt.reacquireDwellS } : { acquire: TRACK.acquireDwell / c.fps, lock: TRACK.lockDwell / c.fps, reacquire: TRACK.reacquireDwell / c.fps },
    missToleranceS: cgt ? cgt.missToleranceS : 0, lockEnterDeg: TRACK.lockEnter, lagS: GIMBAL.tau, qDeg2S3: KALMAN.q,
    searchPitchFovFraction: CGT.pitchFovFraction, searchSpeedFraction: 0.9,
    initialOffsetDeg: run.initial_offset_deg, occlusion: c.occlusion ? { startS: c.occlusion.start_s, durationS: c.occlusion.duration_s } : null, acquiredAtS,
    durationS: c.duration_s, thresholds: { acquisitionS: 2, errorPx: 10, lossPercent: 5, reacquisitionS: 1, fps: 20 }, errorStatistic: 'max',
  };
  return { input, result: evaluateEnvelope(input), ifov };
}

/** Measured row status x analytic label. A PASS the envelope calls infeasible is a
 * contradiction to be reviewed, never silently accepted. */
export function classify(s: RowStatus, label: Feasibility): RunEvaluation['classification'][PsRowName] {
  if (s === 'N/A') return 'N/A';
  if (s === 'PASS') return label === 'INFEASIBLE_UNDER_ASSUMPTIONS' ? 'ENVELOPE_CONTRADICTION' : 'PASS';
  return label === 'INFEASIBLE_UNDER_ASSUMPTIONS' ? 'FEASIBILITY_FAIL' : 'IN_ENVELOPE_FAILURE';
}

/** Pure function of the stored log: the only place PS verdicts are made. */
export function evaluateRun(run: RunFile): RunEvaluation {
  const rows = run.rows, dt = 1 / run.fps, C = columnIndex(run.columns);
  const log = new PerformanceLog(0);
  for (const r of rows) log.add({ seq: r[C.seq] as number, t: r[C.t] as number, dt, state: r[C.state] as TrackState, detected: r[C.detected] as boolean, accepted: r[C.accepted] as boolean,
    u: r[C.det_u] as number | null, v: r[C.det_v] as number | null, centroidErrorPx: r[C.centroid_err_px] as number | null, boresightOffsetPx: r[C.boresight_px] as number | null,
    truthPointingErrorPx: r[C.truth_err_px] as number | null, processingMs: r[C.proc_ms] as number, snrDb: r[C.snr_db] as number | null, azCmdDegS: r[C.cmd_az_deg_s] as number, elCmdDegS: r[C.cmd_el_deg_s] as number } as Sample);
  const m = log.summary(0);
  const { result: env, ifov } = envelopeFor(run, m.acquisitionTimeSec);
  const lockExitPx = TRACK.lockExit / ifov;
  const tracking = rows.filter(r => r[C.state] === 'TRACKING');
  const trackErr = tracking.map(r => r[C.truth_err_px] as number | null).filter((v): v is number => v !== null);
  const maxErr = trackErr.length ? Math.max(...trackErr) : null;
  const goodLock = (r: LogRow) => r[C.state] === 'TRACKING' && r[C.truth_visible] === true && (r[C.truth_err_px] as number) <= lockExitPx;
  // False lock: >= 3 consecutive TRACKING frames with the truth beacon not visible or beyond lock-exit.
  // Split by cause: WRONG_TARGET (beacon not visible, or the selected detection is not
  // the beacon: > 20 px from truth) — the stop-rule quantity — versus POINTING
  // (right beacon, pointing error beyond lock-exit: jitter floor / platform sway).
  const wrong = (r: LogRow) => r[C.truth_visible] !== true || (r[C.detected] === true && (r[C.centroid_err_px] as number) > 20);
  let falseLocks = 0, wrongLocks = 0, run3 = 0, runWrong = 0;
  const wrongLockAt: number[] = [];
  for (const r of rows) {
    const bad = r[C.state] === 'TRACKING' && !goodLock(r);
    if (bad) { if (++run3 === 3) falseLocks++; } else run3 = 0;
    if (bad && wrong(r)) { if (++runWrong === 3) { wrongLocks++; wrongLockAt.push((r[C.t] as number) - 2 * dt); } } else runWrong = 0;
  }
  const trueDet = rows.filter(r => r[C.detected] === true && r[C.centroid_err_px] !== null && (r[C.centroid_err_px] as number) <= 20);
  const visible = rows.filter(r => r[C.truth_visible] === true && !r[C.occluded]);
  const count = (col: number) => rows.reduce((o, r) => { const k = String(r[col]); o[k] = (o[k] ?? 0) + 1; return o; }, {} as Record<string, number>);
  const monitored = rows.filter(r => r[C.consistency] !== 'INSUFFICIENT' && r[C.nis_window] !== null);
  const tvAcq = rows.find(goodLock);
  const metrics: RunEvaluation['metrics'] = {
    acquisition_s: m.acquisitionTimeSec, truth_verified_acquisition_s: tvAcq ? (tvAcq[C.t] as number) : null,
    max_error_tracking_px: maxErr, mean_error_tracking_px: trackErr.length ? trackErr.reduce((a, b) => a + b, 0) / trackErr.length : null,
    post_acquisition_loss_percent: m.postAcquisitionLossPercent, max_reacquisition_s: m.maxReacquisitionSec, reacquisition_events: m.reacquisitionTimesSec.length, pending_loss: m.pendingLoss,
    max_recovery_after_return_s: (() => { const v = m.recoveryEvents.map(e => e.recovery_after_detection_s).filter((x): x is number => x !== null); return v.length ? Math.max(...v) : null; })(),
    lock_retention_percent: m.lockRetentionPercent, truth_verified_lock_retention_percent: rows.length ? (100 * rows.filter(goodLock).length) / rows.length : 0,
    false_lock_events: falseLocks, wrong_target_lock_events: wrongLocks, pointing_lock_events: falseLocks - wrongLocks,
    accepted_true_detections: trueDet.filter(r => r[C.accepted] === true).length, true_detections: trueDet.length,
    missed_visible_frames: visible.filter(r => r[C.detected] !== true).length, visible_frames: visible.length,
    processing_fps: m.processingFps, consistent_window_percent: monitored.length ? (100 * monitored.filter(r => r[C.consistency] === 'CONSISTENT').length) / monitored.length : null,
    decisions: count(C.decision), reasons: count(C.reason),
  };
  const acquired = m.acquisitionTimeSec !== null;
  const status: Record<PsRowName, RowStatus> = {
    'PS-16 acquisition': acquired && m.acquisitionTimeSec! <= 2 ? 'PASS' : 'FAIL',
    'PS-17 tracking error': acquired && maxErr !== null && maxErr <= 10 ? 'PASS' : 'FAIL',
    'PS-18 target loss': acquired && m.postAcquisitionLossPercent !== null && m.postAcquisitionLossPercent < 5 ? 'PASS' : 'FAIL',
    'PS-19 reacquisition': m.pendingLoss ? 'FAIL' : m.reacquisitionTimesSec.length === 0 ? 'N/A' : m.maxReacquisitionSec! <= 1 ? 'PASS' : 'FAIL',
    'PS-20 processing': m.processingFps !== null && m.processingFps >= 20 ? 'PASS' : 'FAIL',
  };
  const feasibility = {} as RunEvaluation['feasibility'], classification = {} as RunEvaluation['classification'], reasons = {} as RunEvaluation['envelope_reasons'];
  for (const row of ROWS) {
    const e = env.rows.find(x => x.row === row)!;
    feasibility[row] = e.label; reasons[row] = e.reason;
    classification[row] = classify(status[row], e.label);
  }
  // First failure: the earliest frame at which any failed row is decided.
  const fails: { row: PsRowName; idx: number; cause: string }[] = [];
  const idxAt = (t: number) => Math.max(0, rows.findIndex(r => (r[C.t] as number) >= t - 1e-9));
  if (status['PS-16 acquisition'] === 'FAIL') fails.push({ row: 'PS-16 acquisition', idx: acquired ? idxAt(m.acquisitionTimeSec!) : Math.min(rows.length - 1, idxAt(2)), cause: acquired ? 'ACQUISITION_LATE' : 'NEVER_ACQUIRED' });
  if (status['PS-17 tracking error'] === 'FAIL' && maxErr !== null) fails.push({ row: 'PS-17 tracking error', idx: rows.findIndex(r => r[C.state] === 'TRACKING' && (r[C.truth_err_px] as number) > 10), cause: 'ERROR_ABOVE_10PX_WHILE_TRACKING' });
  if (status['PS-18 target loss'] === 'FAIL' && acquired) { const a = idxAt(m.acquisitionTimeSec!); const k = rows.findIndex((r, j) => j > a && r[C.state] !== 'TRACKING'); fails.push({ row: 'PS-18 target loss', idx: k < 0 ? a : k, cause: 'LOSS_OVER_5_PERCENT' }); }
  if (status['PS-19 reacquisition'] === 'FAIL') {
    const ev = m.recoveryEvents.find(e => e.total_reacquisition_s > 1);
    fails.push({ row: 'PS-19 reacquisition', idx: ev ? idxAt(ev.loss_at_s) : rows.length - 1, cause: ev ? 'REACQUISITION_OVER_1S' : 'UNRESOLVED_LOSS' });
  }
  fails.sort((a, b) => a.idx - b.idx);
  let first: RunEvaluation['first_failure'] = null;
  if (fails.length) {
    const f = fails[0], r = rows[Math.max(0, f.idx)];
    first = { row: f.row, frame: r[C.seq] as number, t: r[C.t] as number, cause: f.cause, feasibility: feasibility[f.row], snapshot: Object.fromEntries(run.columns.map((c, i) => [c, r[i]])) };
  }
  // T1-C+ search metrics, only for logs that carry the planner columns (Tier-1 logs
  // evaluate exactly as before, so their stored evaluations still verify).
  const search = C.bore_x_px === undefined ? null : evaluateSearch(run, C, { acquisitionS: m.acquisitionTimeSec, status, feasibility, wrongLockAt, recoveryEvents: m.recoveryEvents, pendingLoss: m.pendingLoss, ifov });
  const designation = run.columns.includes('x1_u') ? evaluateDesignation(run) : null; // run.config carries the scoring labels
  return {
    run_id: run.run_id, cell_id: run.cell_id, seed: run.seed, arm: run.arm, policy: (run.config as { tracker_policy?: string }).tracker_policy ?? 'baseline',
    rows: status, overall: ROWS.every(k => status[k] !== 'FAIL') ? 'PASS' : 'FAIL', metrics, feasibility, classification, envelope_reasons: reasons, first_failure: first,
    non_timing_sha256: run.non_timing_sha256, ...(search ? { search } : {}), ...(designation ? { designation } : {}),
  };
}

// ------------------------------------------------------------------ Phase 4C O1 / 4D MB designation (scorer truth only)

/** One designation window: from a (re-)designation to the next one (or the end of the run). */
export interface DesignationWindow {
  t_s: number; beacon: number;
  /** Time from the designation to the first locked frame on its beacon (s); null = never in the window.
   * Window 0 = cue-directed acquisition time from t = 0: NOT a PS-16 (blind random-start) measurement. */
  lock_s: number | null;
  /** Identity of the first locked frame in the window. */
  first_lock: 'designated' | 'extra' | 'other' | null;
  locked_frames: number; retained_frames: number;
}
export interface DesignationEvaluation {
  /** Locked frames = TRACKING with an accepted measurement; split by the beacon the measurement is nearest
   * (the beacon designated at that time / another beacon / none within 20 px, e.g. noise). */
  locked_frames: number; retained_frames: number; wrong_beacon_frames: number; other_frames: number;
  retention_percent: number | null;
  /** Changes of the locked identity over consecutive locked frames (frames nearest no beacon skipped), except
   * a commanded switch: the first change after a re-designation, onto the newly designated beacon. */
  false_switches: number;
  /** Changes of the locked identity onto a beacon that is not the designated one (take-overs). */
  wrong_target_switches: number;
  /** 'extra' = a beacon other than the one designated at that time. */
  first_lock: 'designated' | 'extra' | 'other' | null; first_lock_s: number | null;
  /** Locked frames with an extra beacon visible in the image: the frames that actually tested association. */
  distractor_visible_locked_frames: number;
  /** Phase 4D MB: window 0 = the initial designation, then one per re-designation. */
  windows: DesignationWindow[];
}
const IDENTITY_PX = 20; // the wrong-target distance used by evaluateRun
type DesignationConfig = { designation?: { intended_beacon?: number }; designation_events?: { t_s: number; intended_beacon?: number }[] };

/** Scorer only: the designation schedule comes from the scoring labels in the config (unlabelled = `target`). */
export function evaluateDesignation(run: Pick<RunFile, 'columns' | 'rows'> & { config?: unknown }): DesignationEvaluation {
  const C = columnIndex(run.columns) as Record<string, number>;
  const xs = run.columns.filter(c => /^x\d+_u$/.test(c)).map(c => [C[c], C[c.replace('_u', '_v')]]);
  const cfg = (run.config ?? {}) as DesignationConfig;
  const windows: DesignationWindow[] = [{ t_s: 0, beacon: cfg.designation?.intended_beacon ?? 0 }, ...(cfg.designation_events ?? []).map(e => ({ t_s: e.t_s, beacon: e.intended_beacon ?? 0 }))]
    .map(w => ({ ...w, lock_s: null, first_lock: null, locked_frames: 0, retained_frames: 0 }));
  let locked = 0, kept = 0, wrong = 0, other = 0, switches = 0, takeovers = 0, prev = -1, seen = 0, wi = 0, commanded = false;
  let first: DesignationEvaluation['first_lock'] = null, firstS: number | null = null;
  for (const r of run.rows) {
    const t = r[C.t] as number;
    while (wi + 1 < windows.length && t >= windows[wi + 1].t_s - 1e-6) { wi++; commanded = true; }
    if (r[C.state] !== 'TRACKING' || r[C.accepted] !== true || r[C.det_u] === null) continue;
    const u = r[C.det_u] as number, v = r[C.det_v] as number, w = windows[wi], des = w.beacon;
    let id = -1, best = IDENTITY_PX;
    [[C.truth_u, C.truth_v], ...xs].forEach(([a, b], k) => {
      if (r[a] === null || r[b] === null) return;
      const d = Math.hypot(u - (r[a] as number), v - (r[b] as number));
      if (d <= best) { best = d; id = k; }
    });
    const label = id === des ? 'designated' : id >= 0 ? 'extra' : 'other';
    locked++; w.locked_frames++;
    if (xs.some(([a]) => r[a] !== null)) seen++;
    if (id === des) { kept++; w.retained_frames++; if (w.lock_s === null) w.lock_s = t - w.t_s; } else if (id >= 0) wrong++; else other++;
    if (first === null) { first = label; firstS = t; }
    if (w.first_lock === null) w.first_lock = label;
    if (id >= 0) {
      if (prev >= 0 && id !== prev) {
        if (commanded && id === des) commanded = false; else switches++;
        if (id !== des) takeovers++;
      }
      prev = id;
    }
  }
  return { locked_frames: locked, retained_frames: kept, wrong_beacon_frames: wrong, other_frames: other, retention_percent: locked ? (100 * kept) / locked : null,
    false_switches: switches, wrong_target_switches: takeovers, first_lock: first, first_lock_s: firstS, distractor_visible_locked_frames: seen, windows };
}

const quantile = (v: number[], q: number) => { if (!v.length) return null; const s = [...v].sort((a, b) => a - b); return s[Math.min(s.length - 1, Math.ceil(q * s.length) - 1)]; };
/** Pooled kept/locked over runs with a 95 % seed-bootstrap interval (resamples runs). */
function pooledRetention(parts: { kept: number; locked: number }[]) {
  const locked = parts.reduce((a, x) => a + x.locked, 0), kept = parts.reduce((a, x) => a + x.kept, 0), rng = mulberry32(26169), boot: number[] = [];
  for (let b = 0; b < 2000 && parts.length; b++) { let k = 0, l = 0; for (let i = 0; i < parts.length; i++) { const x = parts[Math.floor(rng() * parts.length)]; k += x.kept; l += x.locked; } if (l) boot.push((100 * k) / l); }
  boot.sort((a, b) => a - b);
  return { percent: locked ? (100 * kept) / locked : null, ci95: boot.length ? { low: boot[Math.floor(0.025 * boot.length)], high: boot[Math.ceil(0.975 * boot.length) - 1] } : { low: null, high: null } };
}
/** Lock-time distribution of one designation window index over the runs. */
function windowSummary(d: DesignationEvaluation[], i: number, withinS: number) {
  const w = d.map(x => x.windows?.[i]).filter((x): x is DesignationWindow => !!x), t = w.map(x => x.lock_s).filter((v): v is number => v !== null);
  const k = t.filter(v => v <= withinS + 1e-9).length, r = pooledRetention(w.map(x => ({ kept: x.retained_frames, locked: x.locked_frames })));
  return { runs: w.length, locked_runs: t.length, [`lock_within_${withinS}s`]: { k, n: w.length, ci95: clopperPearson(k, w.length) },
    lock_s: { median: median(t), p90: quantile(t, 0.9), max: t.length ? Math.max(...t) : null, all: t.map(v => Math.round(v * 1000) / 1000) },
    first_lock_designated: w.filter(x => x.first_lock === 'designated').length, first_lock_not_designated: w.filter(x => x.first_lock !== null && x.first_lock !== 'designated').length,
    pooled_retention_percent: r.percent, pooled_retention_ci95: r.ci95 };
}

/** Cell aggregate of the designation metrics; the 95 % interval of the pooled retention resamples seeds. */
function summariseDesignation(e: RunEvaluation[]) {
  const d = e.map(x => x.designation!).filter(Boolean), sum = (f: (x: DesignationEvaluation) => number) => d.reduce((a, x) => a + f(x), 0);
  const per = d.map(x => x.retention_percent).filter((v): v is number => v !== null);
  const pooled = pooledRetention(d.map(x => ({ kept: x.retained_frames, locked: x.locked_frames })));
  const firstLocks = d.filter(x => x.first_lock !== null), firstOk = firstLocks.filter(x => x.first_lock === 'designated').length;
  const okRuns = d.filter(x => x.first_lock === 'designated'), okLocked = okRuns.reduce((a, x) => a + x.locked_frames, 0);
  const firstS = (k: string) => median(d.filter(x => x.first_lock === k).map(x => x.first_lock_s!));
  const nWin = Math.max(0, ...d.map(x => x.windows?.length ?? 0));
  return {
    runs: d.length, runs_locked: per.length, locked_frames: sum(x => x.locked_frames),
    pooled_retention_percent: pooled.percent, pooled_retention_ci95: pooled.ci95,
    mean_run_retention_percent: per.length ? per.reduce((a, b) => a + b, 0) / per.length : null, min_run_retention_percent: per.length ? Math.min(...per) : null,
    runs_below_95_percent: per.filter(v => v < 95).length,
    wrong_beacon_frames: sum(x => x.wrong_beacon_frames), other_frames: sum(x => x.other_frames),
    false_switches: sum(x => x.false_switches), max_false_switches_per_run: d.length ? Math.max(...d.map(x => x.false_switches)) : null,
    runs_with_false_switch: d.filter(x => x.false_switches > 0).length, runs_over_1_false_switch: d.filter(x => x.false_switches > 1).length,
    wrong_target_switches: sum(x => x.wrong_target_switches ?? 0), runs_with_wrong_target_switch: d.filter(x => (x.wrong_target_switches ?? 0) > 0).length,
    first_lock_designated: { k: firstOk, n: firstLocks.length, ci95: clopperPearson(firstOk, firstLocks.length) },
    median_first_lock_s: { designated: firstS('designated'), extra: firstS('extra') },
    /** Gate retention: pooled retention over the runs whose first lock was the designated beacon. */
    retention_given_designated_first_lock_percent: okLocked ? (100 * okRuns.reduce((a, x) => a + x.retained_frames, 0)) / okLocked : null,
    distractor_visible_locked_frames: sum(x => x.distractor_visible_locked_frames),
    /** Phase 4D MB: window 0 = time to the first designated lock (cue-directed, NOT PS-16); 1.. = re-designations. */
    ...(nWin ? { windows: Array.from({ length: nWin }, (_, i) => windowSummary(d, i, 2)) } : {}),
  };
}

// ------------------------------------------------------------------ T1-C+ search evaluation

export interface SearchFailure { class: SearchFailureClass; reason: string; window_s: [number, number] }
export interface SearchEvaluation {
  pattern: string;
  /** Target first inside the image (scorer truth, not occluded); first candidate (ACQUIRING); first lock. */
  first_hit_s: number | null; first_candidate_s: number | null; acquisition_s: number | null;
  /** In-view passes (>= acquire dwell) during SCANNING that ended with the target leaving the view unconfirmed. */
  miss_count: number;
  /** SCANNING frames with a non-zero rate command; commanded slew integral; frames whose requested rate exceeded the actuator limit. */
  commands_issued: number; commanded_slew_deg: number; command_saturated_percent: number | null;
  search_time_s: number;
  /** Screen covered by the true FOV footprint during the first search (until the first candidate or run end). */
  coverage_percent: { at_1s: number | null; at_2s: number | null; at_5s: number | null; at_10s: number | null; before_end_of_first_search: number };
  first_search_end_s: number;
  time_to_cover_s: { p95: number | null; p99: number | null };
  predicted_time_to_cover_s: number | null;
  exhausted_at_s: number | null; stalled: boolean;
  planner_events: Record<string, number>;
  feasibility: { label: Feasibility; first_hit_lower_bound_s: number | null; reason: string };
  contradiction: string | null;
  failure: { acquisition: SearchFailure | null; within_run: SearchFailure | null; reacquisition: SearchFailure | null };
}
type SearchCtx = { acquisitionS: number | null; status: Record<PsRowName, RowStatus>; feasibility: Record<PsRowName, Feasibility>; wrongLockAt: number[];
  recoveryEvents: { loss_at_s: number; total_reacquisition_s: number }[]; pendingLoss: boolean; ifov: number };

/** Everything the envelope says about a run before it runs (pre-registration). */
export function preRunFeasibility(c: SimulationConfig) {
  const e = createSimulationRun(c).engine, init = e.sceneInitialTarget, offset = e.scene && init ? e.scene.toBearing(init) : null;
  const rows = envelopeFor({ config: c, initial_offset_deg: offset }).result.rows;
  const s = searchFeasibility(c, offset);
  return { initial_offset_deg: offset, ps: Object.fromEntries(rows.map(r => [r.row, r.label])), search: s.label, search_first_hit_lower_bound_s: s.first_hit_lower_bound_s };
}

const COVER_CELL_PX = 10;
/** Pure function of the stored log + config (the planner never sees any of the truth used here). */
export function evaluateSearch(run: RunFile, C: Record<Col, number>, x: SearchCtx): SearchEvaluation {
  const c = run.config, rows = run.rows, dt = 1 / run.fps, ps = 'profile' in c ? c : null, cgt = effectiveCgt(c);
  const pan = c.pan_rate_deg_s ?? c.gimbal_rate_deg_s, tilt = c.tilt_rate_deg_s ?? c.gimbal_rate_deg_s;
  const dwell = cgt ? { acquire: cgt.acquireDwellS, lock: cgt.lockDwellS } : { acquire: TRACK.acquireDwell / c.fps, lock: TRACK.lockDwell / c.fps };
  const vt = sceneMotionRateBound(c.motion, x.ifov), T = (r: LogRow) => r[C.t] as number;
  const inView = (r: LogRow) => r[C.truth_visible] === true && !r[C.occluded];
  const scanning = rows.filter(r => r[C.state] === 'SCANNING');
  const firstIdx = (f: (r: LogRow) => boolean, from = 0) => { for (let k = from; k < rows.length; k++) if (f(rows[k])) return k; return -1; };
  const hitK = firstIdx(inView), candK = firstIdx(r => r[C.state] === 'ACQUIRING' || r[C.state] === 'TRACKING');
  // Coverage of the screen (scene px) by the image footprint around the true boresight.
  const W = ps ? ps.scene.width_px : 0, H = ps ? ps.scene.height_px : 0, nx = Math.ceil(W / COVER_CELL_PX), ny = Math.ceil(H / COVER_CELL_PX);
  const seen = new Uint8Array(nx * ny), hw = c.resolution.width / 2, hh = c.resolution.height / 2, endK = candK < 0 ? rows.length : candK;
  let covered = 0, t95: number | null = null, t99: number | null = null;
  const at: Record<number, number | null> = { 1: null, 2: null, 5: null, 10: null };
  for (let k = 0; k < endK && nx > 0; k++) {
    const bx = rows[k][C.bore_x_px] as number | null, by = rows[k][C.bore_y_px] as number | null;
    if (bx !== null && by !== null) {
      const i0 = Math.max(0, Math.ceil((bx - hw) / COVER_CELL_PX - 0.5)), i1 = Math.min(nx - 1, Math.floor((bx + hw) / COVER_CELL_PX - 0.5));
      const j0 = Math.max(0, Math.ceil((by - hh) / COVER_CELL_PX - 0.5)), j1 = Math.min(ny - 1, Math.floor((by + hh) / COVER_CELL_PX - 0.5));
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) if (!seen[j * nx + i]) { seen[j * nx + i] = 1; covered++; }
    }
    const f = covered / (nx * ny), t = T(rows[k]) + dt; // coverage after this frame's exposure
    if (t95 === null && f >= 0.95) t95 = t;
    if (t99 === null && f >= 0.99) t99 = t;
    for (const s of [1, 2, 5, 10]) if (Math.abs(t - s) < dt / 2) at[s] = 100 * f;
  }
  // Missed passes, commands.
  let misses = 0, pass = 0, cmds = 0, slew = 0, sat = 0;
  for (let k = 0; k < rows.length; k++) {
    const r = rows[k];
    if (r[C.state] === 'SCANNING') {
      const az = r[C.cmd_az_deg_s] as number, el = r[C.cmd_el_deg_s] as number;
      if (az !== 0 || el !== 0) cmds++;
      slew += Math.hypot(az, el) * dt;
      if (Math.abs(r[C.req_az_deg_s] as number) > pan + 1e-6 || Math.abs(r[C.req_el_deg_s] as number) > tilt + 1e-6) sat++;
      if (inView(r)) pass++;
      else { if (pass * dt >= dwell.acquire - 1e-9) misses++; pass = 0; }
    } else pass = 0;
  }
  const events: Record<string, number> = {};
  let prev: unknown = null, exhaustedAt: number | null = null, stalled = false;
  for (const r of rows) {
    const e = r[C.planner_reason];
    if (e !== null && e !== prev) { events[e as string] = (events[e as string] ?? 0) + 1; if ((e === 'SEARCH_EXHAUSTED' || e === 'SEARCH_STALLED') && exhaustedAt === null) exhaustedAt = T(r); if (e === 'SEARCH_STALLED') stalled = true; }
    prev = e;
  }
  const { label, first_hit_lower_bound_s: bound, reason: why, disturbed } = searchFeasibility(c, run.initial_offset_deg);
  const firstHit = hitK < 0 ? null : T(rows[hitK]);
  let contradiction: string | null = null;
  if (bound !== null && !disturbed && firstHit !== null && firstHit < bound - dt - 1e-9) contradiction = `FIRST_HIT_BEFORE_LOWER_BOUND (${firstHit.toFixed(3)} < ${bound.toFixed(3)} s)`;
  else if (label === 'FEASIBLE' && hitK !== 0) contradiction = 'FEASIBLE_START_NOT_IN_VIEW';
  else if (label === 'INFEASIBLE_UNDER_ASSUMPTIONS' && x.status['PS-16 acquisition'] === 'PASS') contradiction = 'PS16_PASS_WHERE_SEARCH_INFEASIBLE';
  // Failure chain for a window [from, until]: why was lock not achieved by `until`?
  const le = TRACK.lockEnter, rate = Math.min(pan, tilt) + vt;
  const lockAfter = (k: number, dwells: number) => T(rows[k]) + dwells + Math.max(0, ((rows[k][C.truth_err_px] as number ?? 0) * x.ifov) - le) / rate;
  const chain = (from: number, until: number, infeasible: boolean, what: string): SearchFailure => {
    const w: [number, number] = [from, until], k0 = Math.max(0, firstIdx(r => T(r) >= from - 1e-9));
    if (x.wrongLockAt.some(t => t >= from - 1e-9 && t <= until)) return { class: 'FALSE_LOCK', reason: 'WRONG_TARGET_LOCK', window_s: w };
    if (infeasible) return { class: 'INFEASIBLE_PHYSICS', reason: `ENVELOPE_INFEASIBLE_${what}`, window_s: w };
    const h = firstIdx(inView, k0);
    if (h < 0 || T(rows[h]) > until || lockAfter(h, dwell.acquire + dwell.lock) > until) {
      const end = h < 0 ? until : Math.min(until, T(rows[h]));
      const win = rows.filter(r => r[C.state] === 'SCANNING' && T(r) >= from - 1e-9 && T(r) <= end);
      const satW = win.filter(r => Math.abs(r[C.req_az_deg_s] as number) > pan + 1e-6 || Math.abs(r[C.req_el_deg_s] as number) > tilt + 1e-6).length;
      const late = h >= 0 && T(rows[h]) <= until;
      if (win.length && satW / win.length > 0.5) return { class: 'COMMAND_LIMIT', reason: `SEARCH_RATE_ABOVE_SLEW_LIMIT_${Math.round((100 * satW) / win.length)}PCT${late ? '_IN_VIEW_TOO_LATE' : '_NOT_IN_VIEW'}`, window_s: w };
      return { class: 'SEARCH_TIMEOUT', reason: exhaustedAt !== null && exhaustedAt <= until ? 'SEARCH_EXHAUSTED' : late ? 'IN_VIEW_TOO_LATE' : 'NOT_IN_VIEW', window_s: w };
    }
    const q = firstIdx(r => r[C.state] === 'ACQUIRING' || r[C.state] === 'TRACKING', h);
    if (q < 0 || T(rows[q]) > until || lockAfter(q, dwell.lock) > until) return { class: 'DETECTOR_FAILURE', reason: 'IN_VIEW_NOT_CONFIRMED_IN_TIME', window_s: w };
    if (T(rows[q]) <= until) return { class: 'FILTER_FAILURE', reason: 'CONFIRMED_NOT_LOCKED_IN_TIME', window_s: w };
    return { class: 'UNKNOWN', reason: 'NO_RULE', window_s: w };
  };
  const end = T(rows[rows.length - 1]) + dt;
  const acqFailure = x.status['PS-16 acquisition'] === 'FAIL' ? chain(0, 2, x.feasibility['PS-16 acquisition'] === 'INFEASIBLE_UNDER_ASSUMPTIONS' || label === 'INFEASIBLE_UNDER_ASSUMPTIONS', 'PS16') : null;
  const runFailure = x.acquisitionS === null ? chain(0, end, false, 'RUN') : null;
  let reacq: SearchFailure | null = null;
  if (x.status['PS-19 reacquisition'] === 'FAIL') {
    const ev = x.recoveryEvents.find(e => e.total_reacquisition_s > 1);
    let from = ev?.loss_at_s ?? null;
    if (from === null) for (let k = 1; k < rows.length; k++) if (rows[k - 1][C.state] === 'TRACKING' && rows[k][C.state] !== 'TRACKING') from = T(rows[k]);
    if (from !== null) reacq = chain(from, from + 1, x.feasibility['PS-19 reacquisition'] === 'INFEASIBLE_UNDER_ASSUMPTIONS', 'PS19');
  }
  const ttc0 = rows.length ? (rows[0][C.search_ttc_s] as number | null) : null; // plan of the initial cold search
  return {
    pattern: cgt?.coldSearch ?? 'spiral',
    first_hit_s: firstHit, first_candidate_s: candK < 0 ? null : T(rows[candK]), acquisition_s: x.acquisitionS,
    miss_count: misses, commands_issued: cmds, commanded_slew_deg: slew, command_saturated_percent: scanning.length ? (100 * sat) / scanning.length : null,
    search_time_s: scanning.length * dt,
    coverage_percent: { at_1s: at[1], at_2s: at[2], at_5s: at[5], at_10s: at[10], before_end_of_first_search: nx ? (100 * covered) / (nx * ny) : 0 },
    first_search_end_s: endK < rows.length ? T(rows[endK]) : end,
    time_to_cover_s: { p95: t95, p99: t99 }, predicted_time_to_cover_s: ttc0,
    exhausted_at_s: exhaustedAt, stalled, planner_events: events,
    feasibility: { label, first_hit_lower_bound_s: bound, reason: why }, contradiction,
    failure: { acquisition: acqFailure, within_run: runFailure, reacquisition: reacq },
  };
}

// ------------------------------------------------------------------ statistics

const logFact = (() => { const t = [0]; return (n: number) => { while (t.length <= n) t.push(t[t.length - 1] + Math.log(t.length)); return t[n]; }; })();
const binomPmf = (k: number, n: number, p: number) => (p <= 0 ? (k === 0 ? 1 : 0) : p >= 1 ? (k === n ? 1 : 0) : Math.exp(logFact(n) - logFact(k) - logFact(n - k) + k * Math.log(p) + (n - k) * Math.log(1 - p)));
const binomCdf = (k: number, n: number, p: number) => { let s = 0; for (let j = 0; j <= k; j++) s += binomPmf(j, n, p); return Math.min(1, s); };
/** Exact Clopper-Pearson interval for k successes in n trials. */
export function clopperPearson(k: number, n: number, alpha = 0.05) {
  if (n === 0) return { low: null, high: null };
  const solve = (fn: (p: number) => number) => { let lo = 0, hi = 1; for (let i = 0; i < 80; i++) { const mid = (lo + hi) / 2; if (fn(mid) > 0) lo = mid; else hi = mid; } return (lo + hi) / 2; };
  const low = k === 0 ? 0 : solve(p => (1 - binomCdf(k - 1, n, p)) < alpha / 2 ? 1 : -1); // P(X >= k | p) = alpha/2
  const high = k === n ? 1 : solve(p => binomCdf(k, n, p) > alpha / 2 ? 1 : -1);            // P(X <= k | p) = alpha/2
  return { low, high };
}
function mulberry32(seed: number) { return () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
/** Percentile bootstrap CI of the mean paired difference; resamples seeds (independent runs). */
export function pairedBootstrap(diffs: number[], resamples = 2000, seed = 26169) {
  if (!diffs.length) return { mean: null, low: null, high: null, n: 0 };
  const rng = mulberry32(seed), means: number[] = [], n = diffs.length;
  for (let b = 0; b < resamples; b++) { let s = 0; for (let i = 0; i < n; i++) s += diffs[Math.floor(rng() * n)]; means.push(s / n); }
  means.sort((a, b) => a - b);
  return { mean: diffs.reduce((a, b) => a + b, 0) / n, low: means[Math.floor(0.025 * resamples)], high: means[Math.ceil(0.975 * resamples) - 1], n };
}
const median = (v: number[]) => { if (!v.length) return null; const s = [...v].sort((a, b) => a - b), h = s.length >> 1; return s.length % 2 ? s[h] : (s[h - 1] + s[h]) / 2; };

// ------------------------------------------------------------------ aggregation

export interface CellPlan { id: string; stratum: string; description: string; config: Record<string, unknown>; arms: { arm: string; patch: Record<string, unknown> }[]; seeds: number[] }

export function summariseCell(cell: CellPlan, evals: RunEvaluation[]) {
  const arms: Record<string, unknown> = {};
  for (const { arm } of cell.arms) {
    const e = evals.filter(x => x.arm === arm), n = e.length;
    const rowStats = Object.fromEntries(ROWS.map(row => {
      const applicable = e.filter(x => x.rows[row] !== 'N/A'), k = applicable.filter(x => x.rows[row] === 'PASS').length;
      return [row, { pass: k, n: applicable.length, na: n - applicable.length, rate: applicable.length ? k / applicable.length : null, ci95: clopperPearson(k, applicable.length), feasibility: count(e.map(x => x.feasibility[row])), classification: count(e.map(x => x.classification[row])) }];
    }));
    const okAll = e.filter(x => x.overall === 'PASS').length;
    const num = (f: (x: RunEvaluation) => number | null) => e.map(f).filter((v): v is number => v !== null);
    arms[arm] = {
      runs: n, overall: { pass: okAll, n, rate: n ? okAll / n : null, ci95: clopperPearson(okAll, n) }, rows: rowStats,
      median_acquisition_s: median(num(x => x.metrics.acquisition_s)), median_truth_verified_lock_retention_percent: median(num(x => x.metrics.truth_verified_lock_retention_percent)),
      median_max_error_px: median(num(x => x.metrics.max_error_tracking_px)), median_max_reacquisition_s: median(num(x => x.metrics.max_reacquisition_s)),
      median_max_recovery_after_return_s: median(num(x => x.metrics.max_recovery_after_return_s)),
      false_lock_events: e.reduce((a, x) => a + x.metrics.false_lock_events, 0),
      wrong_target_lock_events: e.reduce((a, x) => a + x.metrics.wrong_target_lock_events, 0),
      pointing_lock_events: e.reduce((a, x) => a + x.metrics.pointing_lock_events, 0),
      accepted_true_detection_rate: ratio(e.reduce((a, x) => a + x.metrics.accepted_true_detections, 0), e.reduce((a, x) => a + x.metrics.true_detections, 0)),
      missed_visible_rate: ratio(e.reduce((a, x) => a + x.metrics.missed_visible_frames, 0), e.reduce((a, x) => a + x.metrics.visible_frames, 0)),
      median_processing_fps: median(num(x => x.metrics.processing_fps)),
      contradictions: e.flatMap(x => ROWS.filter(r => x.classification[r] === 'ENVELOPE_CONTRADICTION').map(r => ({ run_id: x.run_id, row: r }))),
      failures: e.filter(x => x.first_failure).map(x => ({ run_id: x.run_id, seed: x.seed, ...x.first_failure!, snapshot: undefined })),
      ...(e.some(x => x.designation) ? { designation: summariseDesignation(e) } : {}),
    };
  }
  // Paired deltas against the baseline arm, seed by seed.
  const base = cell.arms[0].arm, paired: Record<string, unknown> = {};
  for (const { arm } of cell.arms.slice(1)) {
    const pairs = cell.seeds.map(s => [evals.find(x => x.arm === base && x.seed === s), evals.find(x => x.arm === arm && x.seed === s)] as const).filter(([a, b]) => a && b) as [RunEvaluation, RunEvaluation][];
    const d = (f: (x: RunEvaluation) => number | null) => pairs.map(([a, b]) => { const va = f(a), vb = f(b); return va === null || vb === null ? null : vb - va; }).filter((v): v is number => v !== null);
    paired[`${arm}-minus-${base}`] = {
      pairs: pairs.length,
      overall_pass: pairedBootstrap(d(x => Number(x.overall === 'PASS'))),
      ...Object.fromEntries(ROWS.map(r => [`pass_${r}`, pairedBootstrap(d(x => x.rows[r] === 'N/A' ? null : Number(x.rows[r] === 'PASS')))])),
      truth_verified_lock_retention_percent: pairedBootstrap(d(x => x.metrics.truth_verified_lock_retention_percent)),
      acquisition_s: pairedBootstrap(d(x => x.metrics.acquisition_s)),
      false_lock_events: pairedBootstrap(d(x => x.metrics.false_lock_events)),
      wrong_target_lock_events: pairedBootstrap(d(x => x.metrics.wrong_target_lock_events)),
      max_reacquisition_s: pairedBootstrap(d(x => x.metrics.max_reacquisition_s)),
      max_recovery_after_return_s: pairedBootstrap(d(x => x.metrics.max_recovery_after_return_s)),
      accepted_true_detection_rate: pairedBootstrap(d(x => x.metrics.true_detections ? x.metrics.accepted_true_detections / x.metrics.true_detections : null)),
    };
  }
  return { cell_id: cell.id, stratum: cell.stratum, description: cell.description, seeds: cell.seeds.length, arms, paired };
}
const ratio = (a: number, b: number) => (b ? a / b : null);
const count = (v: string[]) => v.reduce((o, k) => { o[k] = (o[k] ?? 0) + 1; return o; }, {} as Record<string, number>);

// ------------------------------------------------------------------ verify

/** Rebuild every stored verdict and summary from raw logs; list any difference. */
export function recomputeAndVerify(plan: { cells: CellPlan[] }, runs: RunFile[], storedEvals: RunEvaluation[], storedSummary: unknown[]) {
  const diffs: string[] = [];
  const evals = runs.map(r => {
    if (nonTimingHash(r.rows) !== r.non_timing_sha256) diffs.push(`${r.run_id}: raw log hash mismatch`);
    return evaluateRun(r);
  });
  const byId = new Map(storedEvals.map(e => [e.run_id, e]));
  for (const e of evals) {
    const s = byId.get(e.run_id);
    if (!s) { diffs.push(`${e.run_id}: no stored evaluation`); continue; }
    if (sha256(e) !== sha256(s)) diffs.push(`${e.run_id}: stored evaluation differs from recomputation`);
  }
  if (storedEvals.length !== evals.length) diffs.push(`stored evaluations ${storedEvals.length} != raw logs ${evals.length}`);
  const summary = plan.cells.map(cell => summariseCell(cell, evals.filter(e => e.cell_id === cell.id)));
  if (sha256(summary) !== sha256(storedSummary)) diffs.push('campaign summary differs from recomputation');
  return { runs_checked: runs.length, differences: diffs, verified: diffs.length === 0 };
}

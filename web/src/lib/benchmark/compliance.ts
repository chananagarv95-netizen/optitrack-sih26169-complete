/**
 * PS26169 Benchmark Performance-2 compliance, report and comparison.
 *
 * Requirement text is copied VERBATIM from the preserved PS source
 * (docs/PS26169_COMPLIANCE_MATRIX.json, field `ps_requirement`);
 * scripts/fsoc-benchmark-check.mjs fails if any row drifts from it. Nothing
 * here invents a requirement. A status is PASS only when a measured value
 * exists and meets the stated threshold.
 */
import { ReferenceScorer, type ReferenceScore, type CentroidReference } from '../fsoc-scout/reference-scoring';
import type { BenchmarkMetrics, Explanation, FrameRecord, Mp4Info } from './analysis';

export type Tag = 'MEASURED' | 'CALCULATED' | 'SIMULATED' | 'SOURCE-REPORTED' | 'NOT VERIFIED';
export type Status = 'PASS' | 'FAIL' | 'PENDING' | 'NOT VERIFIED' | 'INFEASIBLE UNDER ASSUMPTIONS';

export const PS_ROWS = [
  { id: 'B2-01', requirement: 'Evaluator MP4 input around30FPS' },
  { id: 'B2-02', requirement: 'Bypass PTZ/virtual-camera source' },
  { id: 'PS-16', requirement: 'Acquisition <=2 sec' },
  { id: 'PS-17', requirement: 'Tracking error <=10 px' },
  { id: 'PS-18', requirement: 'Target loss <5%' },
  { id: 'PS-19', requirement: 'Reacquisition <=1 sec' },
  { id: 'PS-20', requirement: 'Processing >=20 FPS' },
  { id: 'B2-03', requirement: 'Centroiding error and RMSE against evaluator references' },
  { id: 'B2-04', requirement: 'Acquisition/reacquisition/lock retention/FPS evidence' },
  { id: 'B2-05', requirement: 'Full-screen MP4 coordinates retained for comparison' },
  { id: 'DEL-05', requirement: 'Automatic report duration/FPS/acquisition/mean/max error/retention/processing time' },
] as const;
export const PS_SOURCE = 'docs/PS26169_COMPLIANCE_MATRIX.json (preserved official PS26169 text: docs/audit/ps26169-20260924T192532Z-f310d486/official.txt)';
/** This tool's reading of "around 30 FPS" — stated, not taken from the PS. */
export const FPS_TOLERANCE = 1;

export type RunContainer = Omit<Mp4Info, 'frameTimes'>;
export interface RunContext {
  runId: string;
  createdAt: string;
  source: { kind: 'library' | 'upload'; name: string; file: string; sha256: string | null; bytes: number; labels: string[]; groundTruth: boolean; condition?: string; manifestMatch?: boolean | null };
  container: RunContainer;
  profile: string;
  analysis: readonly [number, number];
  /** Fingerprint of every analysed frame (A/B input identity) and the PS beacon prior, when the PS path ran. */
  inputDigest?: string;
  beacon?: { shape: string; sizePx: number } | null;
  execution: string;
  policy: 'baseline' | 'cgt';
  decode: string;
  frameSync: { verified: number; unverified: number; mismatched: number } | null;
  build: { commit: string | null; referenceCommit: string | null };
  metrics: BenchmarkMetrics;
  explanations: Explanation[];
  traceSha256: string;
  complete: boolean;
  replay: { status: 'NOT RUN' | 'IDENTICAL' | 'CONSISTENT' | 'DIFFERENT'; detail: string };
  reference: (ReferenceScore & { file: string }) | null;
}

const f = (v: number | null | undefined, d = 2, unit = '') => v === null || v === undefined || !Number.isFinite(v) ? '—' : `${v.toFixed(d)}${unit}`;

/* --------------------------------------------------------- PS evaluation */

export interface PsRow { id: string; requirement: string; measured: string; tag: Tag; status: Status; evidence: string }

export function evaluatePs(c: RunContext): PsRow[] {
  const m = c.metrics, gt = !!c.reference && c.reference.centroid_error_px.samples > 0;
  const rows: Record<string, Omit<PsRow, 'id' | 'requirement'>> = {};
  const done = (s: Status) => c.complete ? s : 'PENDING';
  const fpsOk = Math.abs(c.container.fps - 30) <= FPS_TOLERANCE;
  rows['B2-01'] = { measured: `${f(c.container.fps, 3)} FPS source (${c.container.frameCount} frames, ${c.container.codec}) read from the MP4 sample table`, tag: 'MEASURED', status: fpsOk ? 'PASS' : 'FAIL', evidence: `Container stts/ctts; "around 30" read as ±${FPS_TOLERANCE} FPS (this tool's tolerance).` };
  rows['B2-02'] = { measured: `${m.frames}/${c.container.frameCount} frames taken straight from the MP4; 0 camera commands applied to pixels`, tag: 'MEASURED', status: done(m.frames === c.container.frameCount ? 'PASS' : 'FAIL'), evidence: 'CONTROL INPUT: OBSERVATION ONLY — the advisory gimbal model never moves recorded pixels (VideoTracker).' };
  rows['PS-16'] = m.acquisitionTimeSec === null
    ? { measured: `no lock in ${f(m.durationSec, 2, ' s')}`, tag: 'MEASURED', status: done('FAIL'), evidence: 'First TRACKING sample, source time from frame 0 (PerformanceLog.acquisitionTimeSec).' }
    : { measured: `${f(m.acquisitionTimeSec, 3, ' s')} (frame ${m.acquisitionFrame})`, tag: 'MEASURED', status: m.acquisitionTimeSec <= 2 ? 'PASS' : 'FAIL', evidence: 'First TRACKING sample, source time from frame 0; includes any beacon-absent lead-in.' };
  rows['PS-17'] = gt
    ? { measured: `centroid RMSE ${f(c.reference!.centroid_error_px.rmse, 2, ' px')} (mean ${f(c.reference!.centroid_error_px.mean, 2)}, max ${f(c.reference!.centroid_error_px.max, 2)}; ${c.reference!.centroid_error_px.samples} frames) in SOURCE-video px`, tag: 'MEASURED', status: done((c.reference!.centroid_error_px.rmse ?? Infinity) <= 10 ? 'PASS' : 'FAIL'), evidence: `Scored after tracking against ${c.reference!.file} (GROUND TRUTH: EVALUATION ONLY). Units are video px, not degrees; the PS statistic is unspecified, RMSE is graded.` }
    : { measured: 'scored once reference labels are loaded', tag: 'NOT VERIFIED', status: 'NOT VERIFIED', evidence: 'NO_GROUND_TRUTH. Boresight offset (distance to frame centre) is NOT tracking error and is never graded as such. Load a reference file to score.' };
  rows['PS-18'] = m.postAcquisitionLossPercent === null
    ? { measured: 'no lock, so post-lock loss is undefined', tag: 'NOT VERIFIED', status: 'NOT VERIFIED', evidence: 'See PS-16.' }
    : { measured: `${f(m.postAcquisitionLossPercent, 2, '%')} of time after first lock not TRACKING (${m.lossEvents} loss events)`, tag: 'CALCULATED', status: done(m.postAcquisitionLossPercent < 5 ? 'PASS' : 'FAIL'), evidence: 'Time-weighted from measured per-frame states (PerformanceLog.postAcquisitionLossPercent). Beacon-off time counts as loss.' };
  rows['PS-19'] = ps19(c);
  rows['PS-20'] = { measured: `${f(m.processingFps, 1)} FPS core (detector + Kalman + state machine, mean ${f(m.processingMs.mean, 2, ' ms')}/frame); end-to-end ${f(m.wallThroughputFps, 1)} FPS incl. decode`, tag: 'MEASURED', status: m.processingFps === null ? 'NOT VERIFIED' : m.processingFps >= 20 ? 'PASS' : 'FAIL', evidence: `${c.execution}. Core clock only is graded; end-to-end depends on ${c.decode}.` };
  rows['B2-03'] = gt
    ? { measured: `RMSE ${f(c.reference!.centroid_error_px.rmse, 3, ' px')}, P95 ${f(c.reference!.centroid_error_px.p95, 3)}, max ${f(c.reference!.centroid_error_px.max, 3)} over ${c.reference!.reference_frames} reference frames`, tag: 'MEASURED', status: 'PENDING', evidence: 'The evaluator compares these with its predefined error values (not known to this tool).' }
    : { measured: 'no evaluator reference loaded', tag: 'NOT VERIFIED', status: 'NOT VERIFIED', evidence: 'Load the evaluator reference (frame, x, y in source px) after the run; it is never sent to the tracker.' };
  rows['B2-04'] = { measured: `acquisition ${f(m.acquisitionTimeSec, 3, ' s')}, ${m.completedReacquisitions} reacquisitions (max ${f(m.maxReacquisitionSec, 3, ' s')}), lock retention ${f(m.lockRetentionPercent, 1, '%')}, ${f(m.processingFps, 1)} FPS`, tag: 'MEASURED', status: done(m.lockRetentionPercent !== null && m.processingFps !== null ? 'PASS' : 'FAIL'), evidence: 'Computed for this run and exported in the report / CSV.' };
  rows['B2-05'] = { measured: `${m.frames} per-frame centroids exported in full-frame source px (${c.container.width}×${c.container.height})`, tag: 'MEASURED', status: done('PASS'), evidence: `x = (u+0.5)·W/${c.analysis[0]} − 0.5, y = (v+0.5)·H/${c.analysis[1]} − 0.5. Detection runs at ${c.analysis[0]}×${c.analysis[1]}: sub-pixel centroid, but on that grid.` };
  rows['DEL-05'] = gt
    ? { measured: 'duration, FPS, acquisition, mean/max error, retention, processing time all present', tag: 'MEASURED', status: done('PASS'), evidence: 'Generate Report (Markdown + JSON).' }
    : { measured: 'duration, FPS, acquisition, retention, processing time present; mean/max error are scored from reference labels', tag: 'MEASURED', status: done('PENDING'), evidence: 'Report is generated automatically; load reference labels to fill its error fields.' };
  return PS_ROWS.map(r => ({ id: r.id, requirement: r.requirement, ...rows[r.id] }));
}

function ps19(c: RunContext): Omit<PsRow, 'id' | 'requirement'> {
  const m = c.metrics, ev = m.recoveryEvents;
  const evidence = 'Loss of TRACKING -> next TRACKING, source time (PerformanceLog.recoveryEvents). Detector outage = first missed detection -> detection return.';
  if (!m.lossEvents) return { measured: 'no loss occurred', tag: 'NOT VERIFIED', status: c.complete ? 'NOT VERIFIED' : 'PENDING', evidence: 'Requirement not exercised by this video. ' + evidence };
  const late = ev.filter(e => e.total_reacquisition_s > 1);
  const outageLimited = late.every(e => e.observed_outage_s !== null && e.observed_outage_s > 1);
  const measured = `${ev.length} completed (max ${f(m.maxReacquisitionSec, 3, ' s')}, ${late.length} over 1 s)${m.pendingLoss ? `; 1 unresolved at end (${f(m.pendingLossSec, 3, ' s')})` : ''}`;
  const pendingLate = m.pendingLoss && (m.pendingLossSec ?? 0) > 1;
  if (!late.length && !pendingLate) return { measured, tag: 'MEASURED', status: m.pendingLoss && !c.complete ? 'PENDING' : 'PASS', evidence };
  if (outageLimited && (!pendingLate || m.pendingNoDetection)) return { measured, tag: 'MEASURED', status: 'INFEASIBLE UNDER ASSUMPTIONS', evidence: 'Every late recovery followed a detector outage longer than 1 s; assuming that outage was beacon absence (unverified: NO_GROUND_TRUTH), <=1 s was unreachable. ' + evidence };
  return { measured, tag: 'MEASURED', status: 'FAIL', evidence };
}

/* ------------------------------------------------------------ reference */

/** Evaluation-only reference: {frame|frame_index|frame_id, x, y, visible?, exclude?} rows as JSON (array or {frames}) or CSV. Source-video px. */
export function parseReference(text: string): Map<number, CentroidReference> {
  let rows: Record<string, unknown>[];
  const trimmed = text.trim();
  if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
    const data = JSON.parse(trimmed);
    rows = Array.isArray(data) ? data : Array.isArray(data?.frames) ? data.frames : [];
  } else {
    const [head, ...lines] = trimmed.split(/\r?\n/);
    const cols = head.split(',').map(c => c.trim().replace(/^"|"$/g, '').toLowerCase());
    rows = lines.filter(Boolean).map(l => Object.fromEntries(l.split(',').map((v, i) => [cols[i], v.trim().replace(/^"|"$/g, '')])));
  }
  const out = new Map<number, CentroidReference>();
  for (const r of rows) {
    const frame = Number(r.frame_index ?? r.frame ?? r.frame_id);
    if (!Number.isInteger(frame) || frame < 0) throw Error('Reference rows need a zero-based integer frame / frame_index / frame_id');
    if (r.exclude === true || r.exclude === 'true') continue;
    const visible = !(r.visible === false || r.visible === 'false' || r.visible === '0' || r.visible === 0);
    const x = r.x === '' || r.x == null ? null : Number(r.x), y = r.y === '' || r.y == null ? null : Number(r.y);
    if (visible && (x === null || y === null || !Number.isFinite(x) || !Number.isFinite(y))) throw Error(`Reference frame ${frame} is visible but has no finite x, y`);
    if (out.has(frame)) throw Error(`Duplicate reference frame ${frame}`);
    out.set(frame, { visible, u: visible ? x : null, v: visible ? y : null });
  }
  if (!out.size) throw Error('No reference rows found');
  return out;
}

/** Runs AFTER tracking on the finished records; nothing here reaches the worker. */
export function scoreReference(records: FrameRecord[], refs: Map<number, CentroidReference>): ReferenceScore {
  const scorer = new ReferenceScorer();
  for (const r of records) scorer.add({ detected: r.detected, u: r.x, v: r.y }, refs.get(r.i));
  return scorer.summary();
}

/* --------------------------------------------------------- tagged values */

export interface Value { key: string; label: string; value: string; tag: Tag; note?: string }

export function runValues(c: RunContext): Value[] {
  const m = c.metrics, gt = !!c.reference && c.reference.centroid_error_px.samples > 0;
  const e = c.reference?.centroid_error_px;
  return [
    { key: 'source', label: 'Source', value: `${c.source.name} (${c.source.file})`, tag: 'SOURCE-REPORTED', note: c.source.labels.join(' · ') },
    { key: 'resolution', label: 'Resolution / FPS', value: `${c.container.width}×${c.container.height} @ ${f(c.container.fps, 3)} FPS, ${c.container.frameCount} frames, ${f(c.container.durationSec, 3, ' s')}`, tag: 'MEASURED', note: `${c.container.codec}${c.container.variableFrameRate ? ', variable frame rate' : ''}` },
    { key: 'detector', label: 'Detector status', value: `${c.profile} profile at ${c.analysis[0]}×${c.analysis[1]}; detection ${f(m.detectionRatePercent, 1, '%')} of frames (${m.missingDetectionFrames} missed)`, tag: 'MEASURED', note: 'Identity is confirmed against reference labels when loaded.' },
    ...(c.inputDigest ? [{ key: 'input', label: 'Analysed input', value: `${c.inputDigest} · ${c.analysis[0]}×${c.analysis[1]}${c.beacon ? ` · beacon ${c.beacon.shape} ${c.beacon.sizePx} px (operator parameter)` : ''}`, tag: 'MEASURED' as Tag, note: 'Same digest on two runs = identical analysed frames (A/B input identity).' }] : []),
    { key: 'tracker', label: 'Tracker mode', value: `${c.policy === 'cgt' ? 'Adaptive' : 'Baseline'} Kalman + state machine · ${c.execution}`, tag: 'MEASURED' },
    { key: 'acquisition', label: 'Acquisition time', value: m.acquisitionTimeSec === null ? 'never acquired' : `${f(m.acquisitionTimeSec, 3, ' s')} (frame ${m.acquisitionFrame})`, tag: 'MEASURED' },
    { key: 'error', label: 'Tracking error', value: gt ? `RMSE ${f(e!.rmse, 3, ' px')}, mean ${f(e!.mean, 3)}, max ${f(e!.max, 3)} (${e!.samples} frames)` : 'load reference labels to score', tag: gt ? 'MEASURED' : 'NOT VERIFIED', note: gt ? `vs ${c.reference!.file}, source px` : 'Boresight offset is not tracking error.' },
    { key: 'loss', label: 'Loss rate', value: `${f(m.postAcquisitionLossPercent, 2, '%')} after first lock · ${m.lossEvents} loss events`, tag: 'CALCULATED' },
    { key: 'reacquisition', label: 'Reacquisition', value: m.completedReacquisitions ? `${m.completedReacquisitions} completed · mean ${f(m.meanReacquisitionSec, 3, ' s')} · max ${f(m.maxReacquisitionSec, 3, ' s')}${m.pendingLoss ? ' · 1 unresolved' : ''}` : m.pendingLoss ? '1 unresolved at end' : 'no loss occurred', tag: 'MEASURED' },
    { key: 'processing', label: 'Processing rate', value: `${f(m.processingFps, 1)} FPS core (p95 ${f(m.processingMs.p95, 2, ' ms')}) · ${f(m.wallThroughputFps, 1)} FPS end-to-end`, tag: 'MEASURED', note: c.decode },
    { key: 'retention', label: 'Lock retention', value: `${f(m.lockRetentionPercent, 1, '%')} of all time · longest lock ${f(m.longestLockSec, 2, ' s')}`, tag: 'CALCULATED', note: 'Includes acquisition time in the denominator.' },
    { key: 'uncertainty', label: 'Uncertainty (filter consistency)', value: `innovation mean ${f(m.innovationPx.mean, 2, ' px')} / p95 ${f(m.innovationPx.p95, 2, ' px')} · NIS mean ${f(m.nis.mean, 2)} (${f(m.nis.withinNis95Percent, 1, '%')} ≤ 3.84)`, tag: 'MEASURED', note: 'Measured one-step prediction miss; the covariance σ itself is not exposed by the video observation.' },
    { key: 'search', label: 'Search mode', value: `full-frame detection each frame (fixed recording; no PTZ search) · time LOST ${f(m.stateSeconds.LOST ?? 0, 2, ' s')}, SCANNING ${f(m.stateSeconds.SCANNING ?? 0, 2, ' s')}`, tag: 'MEASURED' },
    { key: 'failures', label: 'Failure classification', value: c.explanations.length ? c.explanations.map(x => x.status).join(', ') : 'none', tag: 'CALCULATED' },
    { key: 'replay', label: 'Replay status', value: `${c.replay.status === 'NOT RUN' ? 'OPEN' : c.replay.status} — ${c.replay.detail}`, tag: c.replay.status === 'NOT RUN' ? 'NOT VERIFIED' : 'MEASURED' },
  ];
}

/* ---------------------------------------------------------------- report */

export function buildReport(c: RunContext) {
  const m = c.metrics, ps = evaluatePs(c), values = runValues(c);
  const pass = ps.filter(r => r.status === 'PASS').map(r => r.id);
  const summary = [
    `OptiTrack analysed ${c.complete ? 'all' : `${m.frames} of`} ${c.container.frameCount} frames of "${c.source.name}" (${c.container.width}×${c.container.height}, ${f(c.container.fps, 2)} FPS, ${f(c.container.durationSec, 2)} s) directly from the MP4, bypassing the PTZ camera.`,
    m.acquisitionTimeSec === null ? 'It never achieved lock.' : `It first locked at ${f(m.acquisitionTimeSec, 3)} s, lost lock ${m.lossEvents} time(s)${m.completedReacquisitions ? ` and recovered ${m.completedReacquisitions} time(s) (slowest ${f(m.maxReacquisitionSec, 3)} s)` : ''}, and was tracking ${f(m.trackingContinuityPercent, 1)}% of the time after first lock.`,
    `Core processing ran at ${f(m.processingFps, 1)} FPS (PS target >= 20).`,
    c.reference ? `Centroid RMSE against the supplied reference is ${f(c.reference.centroid_error_px.rmse, 3)} px.` : 'Tracking error is scored once ground-truth labels are loaded; this video has none.',
    `PS rows passing on measured values: ${pass.length ? pass.join(', ') : 'none'}.`,
  ].join(' ');
  const esc = (s: string) => s.replace(/\|/g, '\\|');
  const md = [
    `# OptiTrack Benchmark Report — ${c.source.name}`,
    '',
    `Run \`${c.runId}\` · generated ${c.createdAt} · SIH26169 Benchmark Performance-2 (MP4 input, PTZ bypassed)`,
    '',
    '## Human summary',
    '',
    summary,
    '',
    '**CONTROL INPUT: OBSERVATION ONLY** · **GROUND TRUTH: EVALUATION ONLY** — reference data, if any, was loaded after tracking and never reached the tracker.',
    '',
    '## Run identity',
    '',
    '| Field | Value | Tag |', '|---|---|---|',
    `| Run ID | ${c.runId} | MEASURED |`,
    `| Software | optitrack-web · build commit ${c.build.commit ?? 'NOT AVAILABLE (local build)'} · stored-reference commit ${c.build.referenceCommit ?? '—'} | SOURCE-REPORTED |`,
    `| Source file | ${esc(c.source.file)} · ${c.source.bytes} bytes · SHA-256 ${c.source.sha256 ?? 'not computed'}${c.source.manifestMatch === undefined || c.source.manifestMatch === null ? '' : c.source.manifestMatch ? ' (matches library manifest)' : ' (DOES NOT match library manifest)'} | MEASURED |`,
    `| Labels | ${c.source.labels.join(', ')} | SOURCE-REPORTED |`,
    `| Decode | ${esc(c.decode)}${c.frameSync ? ` · frame-exact checks: ${c.frameSync.verified} verified, ${c.frameSync.mismatched} mismatched, ${c.frameSync.unverified} unverifiable` : ''} | MEASURED |`,
    `| Trace SHA-256 | ${c.traceSha256} | MEASURED |`,
    '',
    '## Results',
    '',
    '| Metric | Value | Tag | Note |', '|---|---|---|---|',
    ...values.map(v => `| ${v.label} | ${esc(v.value)} | ${v.tag} | ${esc(v.note ?? '')} |`),
    '',
    '## PS compliance',
    '',
    `Requirements verbatim from ${PS_SOURCE}.`,
    '',
    '| ID | Requirement | Measured | Status | Evidence |', '|---|---|---|---|---|',
    ...ps.map(r => `| ${r.id} | ${esc(r.requirement)} | ${esc(r.measured)} (${r.tag}) | **${r.status}** | ${esc(r.evidence)} |`),
    '',
    '## Failure analysis',
    '',
    ...(c.explanations.length ? c.explanations.flatMap(x => [
      `### ${x.title} — ${x.status} (frames ${x.frames[0]}–${x.frames[1]})`, '',
      `- **Why:** ${x.why}`, `- **What the tracker did:** ${x.did}`, `- **What it expected:** ${x.expected}`,
      `- **Limit hit:** ${x.limit}`, `- **Feasible?** ${x.feasible}`, `- **What happened next:** ${x.next}`, '',
    ]) : ['No acquisition failure, loss or unrecovered event in this run.', '']),
    '## Technical details',
    '',
    `- Decision reason codes (per frame): ${Object.entries(m.decisions).map(([k, n]) => `${k} ${n}`).join(', ')}`,
    `- Dominant detector rejection on undetected frames: ${Object.entries(m.rejections).map(([k, n]) => `${k} ${n}`).join(', ') || 'none'}`,
    `- Time per display state (s): ${Object.entries(m.stateSeconds).map(([k, s]) => `${k} ${s.toFixed(3)}`).join(', ')}`,
    `- Processing ms/frame: mean ${f(m.processingMs.mean, 3)}, p95 ${f(m.processingMs.p95, 3)}, max ${f(m.processingMs.max, 3)}; wall ${f(m.wallSeconds, 2)} s`,
    `- NIS (per-axis max): ${m.nis.samples} samples, mean ${f(m.nis.mean, 3)}, p95 ${f(m.nis.p95, 3)}; innovation px mean ${f(m.innovationPx.mean, 3)}, max ${f(m.innovationPx.max, 3)}`,
    `- Boresight offset (distance to frame centre, NOT accuracy): mean ${f(m.boresightOffsetPx.mean, 2)} px, max ${f(m.boresightOffsetPx.max, 2)} px (analysis px)`,
    `- Tracker resets from capture gaps > 2 s: ${m.trackerResets}`,
    '',
    '## Evidence artifacts',
    '',
    '- This report (Markdown) and its JSON twin (same values, machine-readable).',
    '- Per-frame CSV: frame index, time, state, decision code, centroid in source and analysis px, prediction, innovation, NIS, SNR, processing ms.',
    `- Trace SHA-256 above: re-run REPLAY and compare to prove the decisions are reproducible (${c.replay.status}).`,
    '',
  ].join('\n');
  const json = { report_schema: 'optitrack-benchmark-report/1', human_summary: summary, run: c, values, ps_compliance: ps, ps_source: PS_SOURCE, truth_isolation: { control_input: 'OBSERVATION ONLY', ground_truth: 'EVALUATION ONLY' } };
  return { markdown: md, json };
}

/* --------------------------------------------------------------- compare */

export interface Comparable {
  label: string; recording: string; profile: string; policy: string; execution: string; fps: number; groundTruth: boolean; condition?: string;
  metrics: BenchmarkMetrics;
}

export function compareRuns(a: Comparable, b: Comparable) {
  const reasons: string[] = [];
  if (a.recording !== b.recording) reasons.push(`Different recordings (${a.recording} vs ${b.recording})${a.condition && b.condition ? ` — ${a.condition} vs ${b.condition}` : ''}: differences reflect the scene as much as the tracker.`);
  if (a.profile !== b.profile) reasons.push(`Different target profiles (${a.profile} vs ${b.profile}): different detectors — NOT COMPARABLE as a tracker test.`);
  if (Math.abs(a.fps - b.fps) > FPS_TOLERANCE) reasons.push(`Source FPS differs (${a.fps.toFixed(2)} vs ${b.fps.toFixed(2)}): frame-count dwells last different times; per-frame rates are not comparable.`);
  if (a.execution !== b.execution) reasons.push(`Different execution/decoder (${a.execution} vs ${b.execution}): sub-pixel centroids and timing differ; processing FPS is not comparable.`);
  if (!a.groundTruth || !b.groundTruth) reasons.push('Accuracy is scored with reference labels: load them for both runs to add the error comparison.');
  const rows: [string, (m: BenchmarkMetrics) => number | null, number][] = [
    ['Frames', m => m.frames, 0], ['Detection rate %', m => m.detectionRatePercent, 1], ['Acquisition s', m => m.acquisitionTimeSec, 3],
    ['Loss events', m => m.lossEvents, 0], ['Max reacquisition s', m => m.maxReacquisitionSec, 3], ['Post-lock loss %', m => m.postAcquisitionLossPercent, 2],
    ['Lock retention %', m => m.lockRetentionPercent, 1], ['Longest lock s', m => m.longestLockSec, 2], ['Core FPS', m => m.processingFps, 1],
    ['Innovation mean px', m => m.innovationPx.mean, 2], ['NIS ≤3.84 %', m => m.nis.withinNis95Percent, 1],
  ];
  return {
    verdict: reasons.filter(r => !r.startsWith('Accuracy is scored with reference labels')).length ? 'NOT DIRECTLY COMPARABLE' : 'COMPARABLE',
    reasons,
    rows: rows.map(([label, get, d]) => {
      const x = get(a.metrics), y = get(b.metrics);
      return { label, a: f(x, d), b: f(y, d), delta: x === null || y === null ? '—' : (y - x >= 0 ? '+' : '') + (y - x).toFixed(d) };
    }),
  };
}

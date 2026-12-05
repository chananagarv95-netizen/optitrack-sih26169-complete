/**
 * Benchmark Lab core (SIH26169 Benchmark Performance-2).
 *
 * Pure and DOM-free, so the /benchmark page and scripts/fsoc-benchmark-run.mjs
 * execute the SAME code for everything around the tracker: container parse,
 * frame downscale, per-frame records, metric summary, reason codes, replay
 * hash and failure explanations. The tracker itself is not here — both callers
 * drive the existing BrowserFrameTracker (the browser through the existing
 * src/lib/fsoc-scout/tracking.worker.ts, exactly as the hosted MP4 mode does).
 *
 * Imports are relative (no "@/") so the Node script can compile this file with
 * a plain tsc invocation.
 */
import { PerformanceLog, csvCell, type Sample } from '../fsoc-scout/metrics';
import type { VideoObservation } from '../fsoc-scout/video-observation';
import { TRACK } from '../../sim/config';

/* ------------------------------------------------------------------ MP4 */

export interface Mp4Info {
  codec: string;
  width: number; height: number;
  rotationDeg: number;
  timescale: number;
  frameCount: number;
  durationSec: number;
  fps: number;
  /** Presentation times in seconds, sorted, first frame = 0. From stts/ctts — never frame/nominal-fps. */
  frameTimes: number[];
  minIntervalSec: number; maxIntervalSec: number;
  variableFrameRate: boolean;
  bFrames: boolean;
}

type Box = { type: string; start: number; end: number };
const fourcc = (v: DataView, o: number) => String.fromCharCode(v.getUint8(o), v.getUint8(o + 1), v.getUint8(o + 2), v.getUint8(o + 3));

function children(v: DataView, start: number, end: number): Box[] {
  const out: Box[] = [];
  for (let o = start; o + 8 <= end;) {
    let size = v.getUint32(o), header = 8;
    const type = fourcc(v, o + 4);
    if (size === 1) { size = Number(v.getBigUint64(o + 8)); header = 16; } else if (size === 0) size = end - o;
    if (size < header || o + size > end) break;
    out.push({ type, start: o + header, end: o + size });
    o += size;
  }
  return out;
}
const find = (v: DataView, box: Box | undefined, ...path: string[]) =>
  path.reduce<Box | undefined>((b, type) => b && children(v, b.start, b.end).find(c => c.type === type), box);

/**
 * Reads the video track of an MP4/MOV from its sample tables. Only the moov box
 * is loaded, so a multi-hundred-MB file costs a few header reads. Fragmented MP4
 * (samples in moof) is refused rather than guessed.
 */
export async function readMp4Info(blob: Blob): Promise<Mp4Info> {
  let moov: DataView | null = null, header = 8;
  for (let o = 0; o + 8 <= blob.size;) {
    const h = new DataView(await blob.slice(o, o + 16).arrayBuffer());
    let size = h.getUint32(0); header = 8;
    if (size === 1) { size = Number(h.getBigUint64(8)); header = 16; } else if (size === 0) size = blob.size - o;
    if (size < 8) throw Error('Not an MP4 file (invalid box header).');
    if (fourcc(h, 4) === 'moov') { moov = new DataView(await blob.slice(o, o + size).arrayBuffer()); break; }
    o += size;
  }
  if (!moov) throw Error('Not an MP4 file: no moov box (index) found.');
  const v = moov, root: Box = { type: 'moov', start: header, end: v.byteLength };
  const trak = children(v, root.start, root.end).filter(b => b.type === 'trak').find(t => {
    const hdlr = find(v, t, 'mdia', 'hdlr');
    return hdlr && fourcc(v, hdlr.start + 8) === 'vide';
  });
  if (!trak) throw Error('MP4 has no video track.');
  const mdhd = find(v, trak, 'mdia', 'mdhd'), tkhd = find(v, trak, 'tkhd'), stbl = find(v, trak, 'mdia', 'minf', 'stbl');
  const stsd = find(v, stbl, 'stsd'), stts = find(v, stbl, 'stts'), ctts = find(v, stbl, 'ctts');
  if (!mdhd || !stbl || !stsd || !stts) throw Error('MP4 video track is missing its sample tables.');
  const timescale = v.getUint32(mdhd.start + (v.getUint8(mdhd.start) === 1 ? 20 : 12));
  const entry = stsd.start + 8;
  const codec = fourcc(v, entry + 4), width = v.getUint16(entry + 32), height = v.getUint16(entry + 34);
  let rotationDeg = 0;
  if (tkhd) {
    const m = tkhd.start + (v.getUint8(tkhd.start) === 1 ? 52 : 40);
    rotationDeg = Math.round(Math.atan2(v.getInt32(m + 4) / 65536, v.getInt32(m) / 65536) * 180 / Math.PI);
  }
  const dts: number[] = [];
  let clock = 0, total = 0;
  for (let k = 0, n = v.getUint32(stts.start + 4); k < n; k++) {
    const count = v.getUint32(stts.start + 8 + 8 * k), delta = v.getUint32(stts.start + 12 + 8 * k);
    for (let j = 0; j < count; j++) { dts.push(clock); clock += delta; }
    total += count * delta;
  }
  if (!dts.length || !timescale) throw Error('MP4 video track has no samples in moov (fragmented MP4 is not supported; remux with ffmpeg -movflags +faststart).');
  const pts = dts.slice();
  let bFrames = false;
  if (ctts) {
    for (let k = 0, s = 0, n = v.getUint32(ctts.start + 4); k < n; k++) {
      const count = v.getUint32(ctts.start + 8 + 8 * k), offset = v.getInt32(ctts.start + 12 + 8 * k);
      for (let j = 0; j < count && s < pts.length; j++) pts[s++] += offset;
    }
    bFrames = pts.some((p, i) => i > 0 && p < pts[i - 1]);
  }
  pts.sort((a, b) => a - b);
  const frameTimes = pts.map(p => (p - pts[0]) / timescale);
  const intervals = frameTimes.slice(1).map((t, i) => t - frameTimes[i]);
  const minIntervalSec = intervals.length ? Math.min(...intervals) : 0, maxIntervalSec = intervals.length ? Math.max(...intervals) : 0;
  const durationSec = total / timescale;
  return {
    codec, width, height, rotationDeg, timescale, frameCount: dts.length, durationSec, fps: dts.length / durationSec,
    frameTimes, minIntervalSec, maxIntervalSec, variableFrameRate: minIntervalSec > 0 && maxIntervalSec / minIntervalSec > 1.05, bFrames,
  };
}

/* ------------------------------------------------------------ downscale */

/**
 * Box-average an RGB(A) frame to the tracker's analysis size. Integer box
 * bounds and Math.round make it bit-identical in every JS engine, so the only
 * difference between a browser run and the offline ffmpeg run is the decoder's
 * YUV->RGB conversion — not the resampling filter.
 */
export function downscaleRgb(src: ArrayLike<number>, sw: number, sh: number, stride: 3 | 4, dw: number, dh: number): Uint8Array {
  const out = new Uint8Array(dw * dh * 3);
  const bounds = (n: number, s: number, d: number) => { const a = Math.floor(n * s / d); return [a, Math.max(a + 1, Math.floor((n + 1) * s / d))]; };
  const cols = Array.from({ length: dw }, (_, x) => bounds(x, sw, dw));
  for (let oy = 0; oy < dh; oy++) {
    const [y0, y1] = bounds(oy, sh, dh);
    for (let ox = 0; ox < dw; ox++) {
      const [x0, x1] = cols[ox];
      let r = 0, g = 0, b = 0;
      for (let y = y0; y < y1; y++) for (let x = x0, i = (y * sw + x0) * stride; x < x1; x++, i += stride) { r += src[i]; g += src[i + 1]; b += src[i + 2]; }
      const n = (y1 - y0) * (x1 - x0), o = 3 * (oy * dw + ox);
      out[o] = Math.round(r / n); out[o + 1] = Math.round(g / n); out[o + 2] = Math.round(b / n);
    }
  }
  return out;
}

/* -------------------------------------------------------- frame records */

export interface FrameRecord {
  i: number; t: number; dt: number;
  state: string; display: string;
  detected: boolean; accepted: boolean;
  /** Analysis pixels (what the detector measured). */
  u: number | null; v: number | null;
  /** Same centroid mapped to full-frame SOURCE pixels (pixel-centre convention). */
  x: number | null; y: number | null;
  /** Kalman one-step prediction, analysis px. */
  pu: number | null; pv: number | null;
  /** |measurement - prediction|, analysis px (measured innovation). */
  innovation: number | null;
  /** Per-axis NIS (max of the two axes); null when no measurement/prediction. */
  nis: number | null;
  snr: number | null;
  /** Estimator decision reason code for this frame (src/sim/reasons.ts vocabulary). */
  decision: string;
  candidates: number;
  /** Dominant detector rejection token when nothing was detected. */
  rejection: string | null;
  boresight: number | null;
  ms: number;
  /** Tracker restarted after a >2 s capture gap. */
  reset: boolean;
  /** Estimator reset on a strong returning candidate (fresh lock dwell needed). */
  recovery: boolean;
}

export function toRecord(i: number, sample: Sample, o: VideoObservation | null, reset: boolean, analysis: readonly [number, number], source: { width: number; height: number }): FrameRecord {
  const [AW, AH] = analysis;
  const X = (u: number | null) => u === null ? null : (u + .5) * source.width / AW - .5;
  const Y = (v: number | null) => v === null ? null : (v + .5) * source.height / AH - .5;
  let rejection: string | null = null;
  if (!sample.detected) {
    const counts: Record<string, number> = {};
    for (const c of o?.candidates ?? []) for (const r of (c.rejection || '').split(',').filter(Boolean)) counts[r] = (counts[r] || 0) + 1;
    rejection = Object.entries(counts).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0]?.[0] ?? (o?.candidates?.length ? 'not_selected' : 'no_candidates');
  }
  const nis = o && o.nis_x !== null && o.nis_y !== null && Number.isFinite(o.nis_x) && Number.isFinite(o.nis_y) ? Math.max(o.nis_x, o.nis_y) : null;
  const innovation = o && o.innovation_x_px !== null && o.innovation_y_px !== null ? Math.hypot(o.innovation_x_px, o.innovation_y_px) : null;
  return {
    i, t: sample.t, dt: sample.dt, state: sample.state, display: o?.display_state ?? sample.state,
    detected: sample.detected, accepted: sample.accepted,
    u: sample.u, v: sample.v, x: X(sample.u), y: Y(sample.v),
    pu: o?.predicted_x ?? null, pv: o?.predicted_y ?? null, innovation, nis, snr: sample.snrDb,
    decision: o?.decision ?? (sample.detected ? 'UNLABELLED' : 'NO_DETECTION'),
    candidates: o?.candidates?.length ?? 0, rejection, boresight: sample.boresightOffsetPx, ms: sample.processingMs, reset, recovery: !!o?.recovery_reset,
  };
}

/** Decision-only trace (no timing), so an identical hash means identical tracker decisions. */
export function traceText(records: FrameRecord[]): string {
  return records.map(r => [r.i, r.t, r.state, r.display, +r.detected, +r.accepted, r.u, r.v, r.decision].join(',')).join('\n');
}
export async function sha256Hex(text: string): Promise<string> {
  const digest = await globalThis.crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, '0')).join('');
}

/* -------------------------------------------------------------- summary */

const rank = (xs: number[], q: number) => { const s = [...xs].sort((a, b) => a - b); return s.length ? s[Math.ceil(q * s.length) - 1] : null; };
const stats = (xs: number[]) => xs.length
  ? { samples: xs.length, mean: xs.reduce((a, b) => a + b, 0) / xs.length, p95: rank(xs, .95), max: Math.max(...xs) }
  : { samples: 0, mean: null, p95: null, max: null };
const tally = (xs: (string | null)[]) => xs.reduce<Record<string, number>>((m, x) => { if (x) m[x] = (m[x] || 0) + 1; return m; }, {});

/** chi-square(1 dof) 95% quantile: a consistent Kalman filter keeps ~95% of per-axis NIS below it. */
export const NIS_95_1DOF = 3.841;

export function summarize(records: FrameRecord[], wallSeconds: number) {
  const log = new PerformanceLog(0);
  for (const r of records) log.add({ seq: r.i + 1, t: r.t, dt: r.dt, state: r.state as Sample['state'], detected: r.detected, accepted: r.accepted, u: r.u, v: r.v, centroidErrorPx: null, boresightOffsetPx: r.boresight, truthPointingErrorPx: null, processingMs: r.ms, snrDb: r.snr, azCmdDegS: 0, elCmdDegS: 0 });
  const s = log.summary(wallSeconds);
  let longest = 0, run = 0;
  const stateSeconds: Record<string, number> = {};
  for (const r of records) {
    stateSeconds[r.display] = (stateSeconds[r.display] || 0) + r.dt;
    run = r.state === 'TRACKING' ? run + r.dt : 0; longest = Math.max(longest, run);
  }
  const nis = records.flatMap(r => r.nis === null ? [] : [r.nis]);
  const first = records.findIndex(r => r.state === 'TRACKING');
  let lossStart = records.length;
  if (s.pendingLoss) while (lossStart > 0 && records[lossStart - 1].state !== 'TRACKING') lossStart--;
  const tail = records.slice(lossStart);
  return {
    frames: s.frames,
    durationSec: s.durationSec,
    detectionRatePercent: s.detectionRatePercent,
    acceptedRatePercent: s.acceptedTargetRatePercent,
    missingDetectionFrames: s.missingDetectionFrames,
    acquisitionTimeSec: s.acquisitionTimeSec,
    acquisitionFrame: first >= 0 ? first : null,
    lossEvents: s.lossEvents,
    completedReacquisitions: s.reacquisitionTimesSec.length,
    reacquisitionTimesSec: s.reacquisitionTimesSec,
    meanReacquisitionSec: s.meanReacquisitionSec,
    maxReacquisitionSec: s.maxReacquisitionSec,
    pendingLoss: s.pendingLoss,
    /** Duration of the unresolved loss at the end of the video, source s. */
    pendingLossSec: s.pendingLoss && tail.length ? tail[tail.length - 1].t - tail[0].t : null,
    /** True when not a single detection occurred during that unresolved loss. */
    pendingNoDetection: s.pendingLoss ? tail.every(r => !r.detected) : null,
    recoveryEvents: s.recoveryEvents,
    lockRetentionPercent: s.lockRetentionPercent,
    postAcquisitionLossPercent: s.postAcquisitionLossPercent,
    trackingContinuityPercent: s.postAcquisitionLossPercent === null ? null : 100 - s.postAcquisitionLossPercent,
    longestLockSec: longest,
    processingMs: stats(records.map(r => r.ms)),
    processingFps: s.processingFps,
    wallSeconds,
    wallThroughputFps: s.wallThroughputFps,
    nis: { ...stats(nis), withinNis95Percent: nis.length ? 100 * nis.filter(n => n <= NIS_95_1DOF).length / nis.length : null },
    innovationPx: stats(records.flatMap(r => r.innovation === null ? [] : [r.innovation])),
    boresightOffsetPx: s.boresightOffsetPx,
    decisions: tally(records.map(r => r.decision)),
    rejections: tally(records.map(r => r.rejection)),
    stateSeconds,
    trackerResets: records.filter(r => r.reset).length,
  };
}
export type BenchmarkMetrics = ReturnType<typeof summarize>;

/* --------------------------------------------------------- explanations */

export interface Explanation {
  title: string; status: string; why: string; did: string; expected: string; limit: string; feasible: string; next: string;
  frames: [number, number];
}

const DECISION_WHY: Record<string, string> = {
  NO_DETECTION: 'no candidate passed the detector',
  REJECT_LOW_SNR: 'a candidate was found but its SNR was below the floor for the current state',
  REJECT_STATISTICAL: 'a candidate fell outside the Kalman innovation (NIS) gate',
  REJECT_IMPLAUSIBLE: 'a candidate would have needed a physically impossible jump',
};
const LIMIT: Record<string, string> = {
  REJECT_LOW_SNR: 'detection SNR floor', REJECT_STATISTICAL: 'per-axis NIS gate (25)', REJECT_IMPLAUSIBLE: 'physical-motion gate',
};
const PHASE: Record<string, string> = {
  DEGRADED: 'coasted on the Kalman prediction (DEGRADED)',
  LOST: 'abandoned the stale track and re-searched the whole frame (LOST)',
  SCANNING: 'searched the whole frame (SCANNING)',
  ACQUIRING: 'confirmed a candidate over the lock dwell (ACQUIRING)',
  REACQUIRING: 'confirmed a returning candidate over the reacquisition dwell (REACQUIRING)',
};
const describe = (counts: Record<string, number>) => Object.entries(counts).sort((a, b) => b[1] - a[1]).map(([k, n]) => `${n}× ${k}${DECISION_WHY[k] ? ` (${DECISION_WHY[k]})` : ''}`).join('; ');

/**
 * Turns reason codes into a sentence per failure, never a bare "FAILED".
 * Every clause is derived from the frames' own decision codes and states.
 * Beacon visibility is unknown without ground truth, so a detector outage is
 * never presented as proof the beacon was absent — it is stated as an assumption.
 */
export function explain(m: BenchmarkMetrics, records: FrameRecord[], hasGroundTruth: boolean): Explanation[] {
  const out: Explanation[] = [];
  const gtNote = hasGroundTruth ? '' : ' Beacon visibility in these frames is confirmed once reference labels are loaded.';
  const at = (t: number) => Math.max(0, records.findIndex(r => r.t >= t - 1e-9));
  const slice = (a: number, b: number) => records.slice(a, b + 1);
  const rejected = (a: number, b: number) => tally(slice(a, b).filter(r => !r.accepted).map(r => r.decision));
  const did = (a: number, b: number) => [...new Set(slice(a, b).map(r => r.display))].filter(s => s !== 'TRACKING').map(s => PHASE[s] ?? s).join(', then ') || 'kept its state';
  const needs = (a: number, b: number) => slice(a, b).some(r => r.recovery)
    ? `Accepted detections for ${TRACK.lockDwell} consecutive frames: the estimator was reset on a strong returning candidate, so a fresh lock dwell applied (${TRACK.reacquireDwell} frames otherwise).`
    : `Accepted detections for ${TRACK.reacquireDwell} consecutive frames inside the innovation gate.`;
  const limits = (a: number, b: number) => {
    const hit = Object.keys(rejected(a, b)).flatMap(k => LIMIT[k] ? [LIMIT[k]] : []);
    if (slice(a, b).some(r => r.display === 'LOST')) hit.push(`coast limit (${TRACK.maxCoast} s without an accepted measurement) or recovery reset`);
    return hit.length ? hit.join('; ') + '; ' : '';
  };
  if (m.acquisitionTimeSec === null) {
    const b = records.length - 1;
    out.push({
      title: 'Never acquired', status: 'NO LOCK', frames: [0, b],
      why: `No lock in ${m.frames} frames: ${describe(rejected(0, b)) || 'no rejected frames'}. Dominant detector rejection: ${Object.entries(m.rejections).sort((x, y) => y[1] - x[1])[0]?.[0] ?? 'none'}.`,
      did: `The tracker ${did(0, b)}.`,
      expected: `${TRACK.lockDwell} consecutive accepted detections above the acquisition SNR floor.`,
      limit: `${limits(0, b)}PS-16 acquisition <=2 s never met.`,
      feasible: `Unknown.${gtNote}`,
      next: 'Run ended without lock. Check that the target profile (green laser vs grayscale beacon) matches the video.',
    });
  } else if (m.acquisitionTimeSec > 2) {
    const k = m.acquisitionFrame ?? 0;
    out.push({
      title: 'Late acquisition', status: 'ACQUIRED LATE', frames: [0, k],
      why: `First lock at ${m.acquisitionTimeSec.toFixed(3)} s (frame ${k}). Frames before it: ${describe(rejected(0, k)) || 'accepted, dwell still completing'}.`,
      did: `The tracker ${did(0, k)}.`,
      expected: `${TRACK.lockDwell} consecutive accepted detections.`,
      limit: `${limits(0, k)}PS-16 acquisition <=2 s.`,
      feasible: `Time is counted from the first video frame; if the beacon appeared later, part of it is beacon-absent time.${gtNote}`,
      next: `Locked at ${m.acquisitionTimeSec.toFixed(3)} s and continued tracking.`,
    });
  }
  m.recoveryEvents.forEach((e, n) => {
    const a = at(e.loss_at_s), b = at(e.locked_at_s), outage = e.observed_outage_s;
    const outageLimited = outage !== null && outage > 1;
    out.push({
      title: `Loss ${n + 1} at ${e.loss_at_s.toFixed(3)} s`, frames: [a, b],
      status: e.total_reacquisition_s <= 1 ? 'RECOVERED WITHIN 1 s' : outageLimited ? 'RECOVERED — DETECTOR OUTAGE >1 s' : 'RECOVERED LATE',
      why: `Lock dropped at frame ${a}: ${describe(rejected(a, b)) || 'state change only'}.`,
      did: `The tracker ${did(a, b)}.`,
      expected: needs(a, b),
      limit: `${limits(a, b)}PS-19 reacquisition <=1 s: measured ${e.total_reacquisition_s.toFixed(3)} s total${e.recovery_after_detection_s !== null ? `, ${e.recovery_after_detection_s.toFixed(3)} s after detections returned` : ''}.`,
      feasible: outageLimited
        ? `Infeasible under the assumption that the ${outage!.toFixed(3)} s with no detection was beacon absence: no tracker relocks on a beacon it cannot see.${gtNote}`
        : `Feasible: the detector outage was ${outage === null ? 'not observed (rejections, not misses)' : `only ${outage.toFixed(3)} s`}, so the delay is tracker-side.${gtNote}`,
      next: `Relocked at ${e.locked_at_s.toFixed(3)} s (frame ${b}).`,
    });
  });
  if (m.pendingLoss) {
    const b = records.length - 1;
    let a = b; while (a > 0 && records[a - 1].state !== 'TRACKING') a--;
    out.push({
      title: `Loss at ${records[a].t.toFixed(3)} s — not recovered`, status: 'UNRECOVERED AT END', frames: [a, b],
      why: `From frame ${a} to the end: ${describe(rejected(a, b)) || 'state change only'}.`,
      did: `The tracker ${did(a, b)}.`,
      expected: needs(a, b),
      limit: `${limits(a, b)}PS-19 reacquisition <=1 s unresolved: the video ended first.`,
      feasible: `Unknown.${gtNote}`,
      next: 'The video ended while not tracking; counted as a pending loss, never as a success.',
    });
  }
  return out;
}

/* ------------------------------------------------------------------ CSV */

const CSV_COLUMNS: (keyof FrameRecord)[] = ['i', 't', 'dt', 'state', 'display', 'detected', 'accepted', 'decision', 'x', 'y', 'u', 'v', 'pu', 'pv', 'innovation', 'nis', 'snr', 'candidates', 'rejection', 'ms', 'reset', 'recovery'];
const CSV_HEAD = ['frame_index', 't_s', 'dt_s', 'state', 'display_state', 'detected', 'accepted', 'decision', 'x_source_px', 'y_source_px', 'u_analysis_px', 'v_analysis_px', 'pred_u_analysis_px', 'pred_v_analysis_px', 'innovation_analysis_px', 'nis_max_axis', 'snr_db', 'candidates', 'dominant_rejection', 'processing_ms', 'tracker_reset', 'estimator_recovery_reset'];
export function recordsCsv(records: FrameRecord[]): string {
  return [CSV_HEAD.join(','), ...records.map(r => CSV_COLUMNS.map(k => csvCell(r[k])).join(','))].join('\r\n') + '\r\n';
}

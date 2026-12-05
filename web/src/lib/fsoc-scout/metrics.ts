import type { FSOCFrame, TrackState } from '../../sim/types';

/** Original adapter. Null means unobservable, never a zero-error success. */
export interface Sample {
  seq: number;
  t: number;
  dt: number;
  state: TrackState;
  detected: boolean;
  accepted: boolean;
  u: number | null;
  v: number | null;
  centroidErrorPx: number | null;
  boresightOffsetPx: number | null;
  truthPointingErrorPx: number | null;
  processingMs: number;
  snrDb: number | null;
  azCmdDegS: number;
  elCmdDegS: number;
}

export const METRIC_DEFINITIONS = {
  centroidErrorPx: 'Euclidean distance from raw detected centroid to same-frame truth; only detected frames with visible/supplied truth. Zero errors are included. Null without truth.',
  boresightOffsetPx: 'Euclidean distance from raw detected centroid to image centre; detected frames only. Not centroid accuracy.',
  truthPointingErrorPx: 'Simulation truth to image centre, whenever the truth projection is finite, including outside FOV. Not available for uncalibrated video.',
  errorStatistics: 'Sample-weighted mean, maximum, RMSE=sqrt(sum(error^2)/count); each error family has its own valid sample count.',
  acquisitionTimeSec: 'Source/simulation time from run start to first TRACKING sample; null if never acquired.',
  firstVisibleSec: 'SECONDARY, simulation only: source/simulation time of the first sample whose target is truth-visible (inside the FOV and not occluded; scorer truth, never used by tracking); null if never visible or without truth (video).',
  acquisitionFromFirstVisibleSec: 'SECONDARY, simulation only: acquisitionTimeSec minus firstVisibleSec (detect-to-lock after first visibility, excluding search coverage); null if either is null. acquisitionTimeSec stays the primary PS-16 number.',
  reacquisitionTimeSec: 'Time from first non-TRACKING sample after established lock to next TRACKING sample; unfinished losses counted separately.',
  lockRetentionPercent: '100 * sum(dt of TRACKING samples) / sum(dt of all samples), including acquisition.',
  postAcquisitionLossPercent: '100 * non-TRACKING duration after first lock / duration from first lock onward; null if never locked.',
  processingFps: '1000 * processed frames / sum(core processing milliseconds). Excludes decoding, scheduling, transport, serialization and disk I/O.',
  wallThroughputFps: 'Processed frames / elapsed wall time from runner start, including decode and scheduling; stops when the run ends.',
  recoveryAfterReappearanceSec: 'Time from first selected detection in the final uninterrupted detection stretch to restored TRACKING. Detection-based proxy, not independently verified physical reappearance.',
  observedOutageDurationSec: 'Time from first missing detection after loss to that detection reappearance; null if no detection outage was observed. Includes intermittent gaps before the final return.',
  sourceFps: 'Simulation configured rate or video average frame rate from ffprobe; distinct from measured processing throughput.',
};

class ErrorStats {
  count = 0;
  sum = 0;
  squares = 0;
  max = 0;
  add(value: number | null) {
    if (value === null || !Number.isFinite(value)) return;
    this.count++;
    this.sum += value;
    this.squares += value * value;
    this.max = Math.max(this.max, value);
  }
  summary() {
    return {
      samples: this.count,
      mean: this.count ? this.sum / this.count : null,
      max: this.count ? this.max : null,
      rmse: this.count ? Math.sqrt(this.squares / this.count) : null,
    };
  }
}

export class PerformanceLog {
  constructor(private readonly retainRows = Infinity) {}
  private count = 0;
  private lastTime = -Infinity;
  readonly rows: Sample[] = [];
  private centroid = new ErrorStats();
  private boresight = new ErrorStats();
  private truthPointing = new ErrorStats();
  private processing = new ErrorStats();
  private elapsed = 0;
  private locked = 0;
  private detected = 0;
  private accepted = 0;
  private missingAt: number | null = null;
  private appearedAt: number | null = null;
  private recoveryEvents: { loss_at_s:number; missing_at_s:number|null; detected_return_at_s:number|null; locked_at_s:number; observed_outage_s:number|null; recovery_after_detection_s:number|null; total_reacquisition_s:number }[] = [];
  private acquired: number | null = null;
  private firstVisible: number | null = null;
  private lossStarted: number | null = null;
  private afterAcquisition = 0;
  private afterAcquisitionLost = 0;
  private reacquisitions: number[] = [];
  private lastLocked = false;

  add(row: Sample) {
    if (!Number.isFinite(row.dt) || row.dt <= 0 || !Number.isFinite(row.t)) throw new Error('Invalid sample clock');
    if (row.t <= this.lastTime) throw new Error('Sample timestamps must increase');
    this.lastTime = row.t;
    this.count++;
    if (this.retainRows > 0) {
      this.rows.push({ ...row });
      if (this.rows.length > this.retainRows) this.rows.shift();
    }
    this.elapsed += row.dt;
    this.detected += Number(row.detected);
    this.accepted += Number(row.accepted);
    this.centroid.add(row.centroidErrorPx);
    this.boresight.add(row.boresightOffsetPx);
    this.truthPointing.add(row.truthPointingErrorPx);
    this.processing.add(row.processingMs);
    const locked = row.state === 'TRACKING';
    if (!locked && this.lastLocked) { this.lossStarted=row.t; this.missingAt=null; this.appearedAt=null; }
    if (this.lossStarted !== null) {
      if (!row.detected) { if(this.missingAt===null)this.missingAt=row.t; this.appearedAt=null; }
      else if(this.appearedAt===null)this.appearedAt=row.t;
    }
    if (locked) {
      this.locked += row.dt;
      if (this.acquired === null) this.acquired = row.t;
      if (this.lossStarted !== null) {
        this.reacquisitions.push(row.t - this.lossStarted);
        this.recoveryEvents.push({loss_at_s:this.lossStarted,missing_at_s:this.missingAt,detected_return_at_s:this.appearedAt,locked_at_s:row.t,observed_outage_s:this.missingAt!==null&&this.appearedAt!==null?this.appearedAt-this.missingAt:null,recovery_after_detection_s:this.appearedAt!==null?row.t-this.appearedAt:null,total_reacquisition_s:row.t-this.lossStarted});
        this.lossStarted = null;
      }
    }
    if (this.acquired !== null) {
      this.afterAcquisition += row.dt;
      if (!locked) this.afterAcquisitionLost += row.dt;
    }
    this.lastLocked = locked;
  }

  /** Simulation only: the sample at time t has a truth-visible target (scorer truth; never enters tracking). */
  noteTruthVisible(t: number) { if (this.firstVisible === null) this.firstVisible = t; }

  summary(wallSeconds: number) {
    const n = this.count;
    const reacq = this.reacquisitions;
    return {
      frames: n,
      durationSec: this.elapsed,
      acquisitionTimeSec: this.acquired,
      firstVisibleSec: this.firstVisible,
      acquisitionFromFirstVisibleSec: this.acquired !== null && this.firstVisible !== null ? this.acquired - this.firstVisible : null,
      reacquisitionTimesSec: [...reacq],
      meanReacquisitionSec: reacq.length ? reacq.reduce((a, b) => a + b, 0) / reacq.length : null,
      maxReacquisitionSec: reacq.length ? Math.max(...reacq) : null,
      pendingLoss: this.lossStarted !== null,
      lossEvents: this.reacquisitions.length + Number(this.lossStarted !== null),
      missingDetectionFrames: n - this.detected,
      lockRetentionPercent: this.elapsed ? 100 * this.locked / this.elapsed : null,
      postAcquisitionLossPercent: this.afterAcquisition ? 100 * this.afterAcquisitionLost / this.afterAcquisition : null,
      recoveryEvents: [...this.recoveryEvents],
      acceptedTargetRatePercent: n ? 100 * this.accepted / n : null,
      falseTargetRatePercent: null, // Requires independent identity labels.
      falseAssociationCount: null,
      detectionRatePercent: n ? 100 * this.detected / n : null,
      centroidErrorPx: this.centroid.summary(),
      boresightOffsetPx: this.boresight.summary(),
      truthPointingErrorPx: this.truthPointing.summary(),
      processingMs: this.processing.summary(),
      processingFps: this.processing.sum > 0 ? 1000 * n / this.processing.sum : null,
      wallThroughputFps: wallSeconds > 0 ? n / wallSeconds : null,
      wallDurationSec: wallSeconds,
    };
  }
}

export function simulationSample(frame: FSOCFrame, processingMs: number): Sample {
  const d = frame.detection;
  const cx = (frame.camera.width - 1) / 2;
  const cy = (frame.camera.height - 1) / 2;
  const truthFinite = Number.isFinite(frame.truth.u) && Number.isFinite(frame.truth.v);
  return {
    seq: frame.seq, t: frame.t, dt: frame.dt, state: frame.track.state,
    detected: d !== null, accepted: d !== null && !frame.estimate.coasting,
    u: d?.u ?? null, v: d?.v ?? null,
    centroidErrorPx: d && frame.truth.visible && truthFinite ? Math.hypot(d.u - frame.truth.u, d.v - frame.truth.v) : null,
    boresightOffsetPx: d ? Math.hypot(d.u - cx, d.v - cy) : null,
    truthPointingErrorPx: truthFinite ? Math.hypot(frame.truth.u - cx, frame.truth.v - cy) : null,
    processingMs, snrDb: d?.snrDb ?? null,
    azCmdDegS: frame.control.azCmdRate_mdeg / 1000,
    elCmdDegS: frame.control.elCmdRate_mdeg / 1000,
  };
}

export function csvCell(value: unknown): string {
  if (value === null || value === undefined) return '';
  let s = typeof value === 'object' ? JSON.stringify(value) : String(value);
  if (typeof value === 'string' && /^[\s]*[=+@-]/.test(s)) s = "'" + s;
  return '"' + s.replace(/"/g, '""') + '"';
}

const COLUMNS: (keyof Sample)[] = ['seq', 't', 'dt', 'state', 'detected', 'accepted', 'u', 'v', 'centroidErrorPx', 'boresightOffsetPx', 'truthPointingErrorPx', 'processingMs', 'snrDb', 'azCmdDegS', 'elCmdDegS'];
export function samplesCsv(rows: Sample[]): string {
  return [COLUMNS.join(','), ...rows.map(row => COLUMNS.map(key => csvCell(row[key])).join(','))].join('\r\n') + '\r\n';
}

export function summaryCsv(summary: object): string {
  const rows = ['metric,value'];
  function visit(value: unknown, path: string) {
    if (value !== null && typeof value === 'object' && !Array.isArray(value)) {
      for (const [key, child] of Object.entries(value)) visit(child, path ? `${path}.${key}` : key);
    } else rows.push(`${csvCell(path)},${csvCell(value)}`);
  }
  visit(summary, '');
  return rows.join('\r\n') + '\r\n';
}

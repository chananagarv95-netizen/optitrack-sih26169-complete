/** Post-perception scoring only. Reference data must never enter tracking. */
export interface CentroidReference { visible: boolean; u: number | null; v: number | null; }
export interface CentroidObservation { detected: boolean; u: number | null; v: number | null; }
export const REFERENCE_CONVENTION = 'Zero-based frame_index; exact source PTS in seconds (tolerance 1e-6); unrotated native source pixels, integer pixel centres; no interpolation';
export class ReferenceScorer {
  private frames = 0;
  private labelled = 0;
  private visible = 0;
  private detected = 0;
  private missed = 0;
  private falseDetections = 0;
  private lossEvents = 0;
  private missing = false;
  private errors: number[] = [];
  add(observation: CentroidObservation, reference?: CentroidReference): number | null {
    this.frames++;
    if (!reference) { this.missing = false; return null; }
    this.labelled++;
    if (!reference.visible) {
      this.falseDetections += Number(observation.detected);
      this.missing = false;
      return null;
    }
    if (reference.u === null || reference.v === null || !Number.isFinite(reference.u) || !Number.isFinite(reference.v)) throw new Error('Visible reference requires finite coordinates');
    this.visible++;
    if (!observation.detected || observation.u === null || observation.v === null) {
      this.missed++;
      if (!this.missing) this.lossEvents++;
      this.missing = true;
      return null;
    }
    if (!Number.isFinite(observation.u) || !Number.isFinite(observation.v)) throw new Error('Detected centroid must be finite');
    this.missing = false;
    this.detected++;
    const error = Math.hypot(observation.u - reference.u, observation.v - reference.v);
    this.errors.push(error);
    return error;
  }
  summary() {
    const errors = [...this.errors].sort((a,b) => a-b), n = errors.length;
    const status = this.labelled === 0 ? 'NOT VERIFIED' : this.labelled < this.frames ? 'PARTIAL' : 'PASS';
    return {
      status, status_scope: 'Reference coverage and score calculation only; not SIH performance acceptance',
      performance_status: 'NOT VERIFIED',
      coordinate_units: 'px', percentile_method: 'nearest rank: sorted[ceil(0.95*N)-1]',
      frames: this.frames, reference_frames: this.labelled, unlabelled_frames: this.frames-this.labelled,
      visible_reference_frames: this.visible, detected_visible_frames: this.detected,
      missed_visible_frames: this.labelled ? this.missed : null,
      detection_rate_percent: this.visible ? 100*this.detected/this.visible : null,
      loss_events: this.labelled ? this.lossEvents : null,
      loss_event_definition: 'Consecutive missed visible-reference frames; starts at first miss, including initial acquisition. Unlabelled or invisible frames split events.',
      false_detections_on_invisible_frames: this.labelled ? this.falseDetections : null,
      centroid_error_px: {
        status: n ? 'PASS' : 'NOT VERIFIED', samples:n,
        mean:n ? errors.reduce((a,b)=>a+b,0)/n : null,
        rmse:n ? Math.sqrt(errors.reduce((a,b)=>a+b*b,0)/n) : null,
        p95:n ? errors[Math.ceil(.95*n)-1] : null, max:n ? errors[n-1] : null,
      },
    };
  }
}
export type ReferenceScore = ReturnType<ReferenceScorer['summary']> & { provenance?: Record<string, unknown> };

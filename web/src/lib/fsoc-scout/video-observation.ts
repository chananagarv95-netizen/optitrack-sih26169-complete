export interface VideoCandidate {
  id: number; box: [number, number, number, number]; x: number; y: number;
  area: number | null; halo: number | null; contrast: number | null; gradient: number | null; compactness: number | null;
  quality: number | null;
  core_box?: [number, number, number, number] | null;
  component_area?: number; core_area?: number; core_kind?: string;
  aspect?: number; peak?: number; dominance?: number; snr_db?: number;
  bg_mean?: number; bg_std?: number; fov_margin_px?: number;
  rejection?: string; track_id?: number; age?: number;
  /** Slice of GreenLaserProfile.componentPixels holding this component's pixel
   *  indices. Lets the ML feature extractor reuse the detector's own
   *  segmentation instead of rebuilding the mask and components. */
  pixel_offset?: number; pixel_count?: number;
  previous_distance_px?: number; predicted_distance_px?: number | null;
  velocity_residual_px_s?: number; association_score?: number;
}
export interface VideoObservation {
  candidates: VideoCandidate[];
  selected_id: number | null;
  confidence: number | null;
  confidence_kind: 'heuristic_evidence_score' | 'unavailable';
  predicted_x: number | null; predicted_y: number | null;
  velocity_x_px_s: number | null; velocity_y_px_s: number | null;
  innovation_x_px: number | null; innovation_y_px: number | null;
  nis_x: number | null; nis_y: number | null;
  boresight_x_px: number | null; boresight_y_px: number | null;
  display_state: string;
  recovery_reset: boolean;
  last_reacquisition_s: number | null;
  source_timestamp_s: number;
  processing_fps: number;
  preview_ms?: number;
  calibration_status: 'UNCALIBRATED';
  /** Dimensionless display coordinates from the existing advisory camera model. */
  virtual_target_x: number | null; virtual_target_y: number | null;
  virtual_gimbal_x: number; virtual_gimbal_y: number;
  /** Dark-Horse CGT evidence (present when the tracker records it). */
  tracker_policy?: 'baseline' | 'cgt';
  decision?: string;
  nis_pregate?: number | null;
  r_hat_sigma_px?: number | null;
  consistency?: string;
}

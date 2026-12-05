/**
 * FSOC virtual tracking — shared types.
 *
 * UNITS
 *  - Internal simulation angles: degrees (deg), rates deg/s.
 *  - Wire/telemetry angles: millidegrees (`_mdeg`), rates mdeg/s.
 *  - Microradians are a *display* conversion only (1 deg = 17453.293 urad).
 *  - All angular quantities are SIMULATION UNITS. They are not calibrated
 *    against any physical FSOC terminal.
 */

export type TrackState =
  | 'IDLE'
  | 'SCANNING'
  | 'ACQUIRING'
  | 'TRACKING'
  | 'DEGRADED';

export type TrajectoryId =
  | 'circular'
  | 'figure8'
  | 'linear-pass'
  | 'orbital-arc'
  | 'serpentine'
  | 'evasive';

export interface TruthState {
  /** Absolute target bearing in the world frame. */
  az: number;
  el: number;
  azRate: number;
  elRate: number;
  rangeKm: number;
}

export interface CameraState {
  /** Gimbal boresight commanded/actual pointing (includes base disturbance). */
  az: number;
  el: number;
  azRate: number;
  elRate: number;
}

/** Pixel-space detection. Produced from image pixels only. */
export interface Detection {
  u: number;
  v: number;
  peak: number;
  bgMean: number;
  bgStd: number;
  snrDb: number;
  areaPx: number;
  /** Intensity-weighted RMS radius — the PSF-consistency statistic. */
  blobSigmaPx: number;
  nCandidates: number;
  latencyMs: number;
  /** True when the winning candidate lay inside the predicted gate. */
  inGate: boolean;
  /** Phase 4C B2: background-subtracted integrated flux of the winning candidate. */
  fluxSum?: number;
}

export interface Gate {
  u: number;
  v: number;
  r: number;
  /** Phase 4C O1: candidates beyond r are not the designated target (operator-cue region). Absent = soft gate, as before. */
  hard?: boolean;
}

export interface AxisEstimate {
  angle: number;
  rate: number;
  sigma: number;
  innovation: number;
  nis: number;
}

export interface DisturbanceSettings {
  vibration: number;
  turbulence: number;
  gust: number;
  glint: boolean;
  occlusion: boolean;
  /** Extra sensor gain noise (0..1) — raises read noise, lowers SNR. */
  sensorNoise: number;
}

export type TrackerPolicy = 'baseline' | 'cgt';

/** Per-frame CGT evidence. Present for both policies; baseline leaves the
 * adaptive fields at their inactive values so the two arms share one schema. */
export interface CgtTelemetry {
  policy: TrackerPolicy;
  decision: string;
  reason: string;
  nis_pregate: number | null;
  nis_window_mean: number | null;
  consistency: string;
  consistent_percent: number | null;
  r_hat_sigma_px: { az: number; el: number };
  /** Lag-1 innovation autocorrelation (whiteness test; > whitenessMax = lag, not noise). */
  whiteness: number | null;
  q_scale: number;
  phys_gate_px: number | null;
  gate_px: number | null;
  sigma_px: number | null;
  ellipse99_px: { az: number; el: number } | null;
  /** P(target inside the FOV) if the boresight holds the prediction (Gaussian posterior). */
  p_in_fov: number | null;
  lock_basis: 'raw' | 'estimate';
  search: { mode: 'WARM' | 'COLD'; centre_az_deg: number; centre_el_deg: number; a_deg: number; b_deg: number; progress: number; elapsed_s: number; time_to_cover_s: number;
    /** T1-C+ planner arms only (cgt.cold_search != 'spiral'). */
    planner?: { pattern: string; reason: string; pass: number; max_passes: number; region: { az0: number; az1: number; el0: number; el1: number };
      path: { az: number; el: number }[]; carrot: { az: number; el: number }; coverage_percent: number; expected_first_hit_s: number } } | null;
  /** Loss/search sequence position: HOLD -> WARM_SEARCH/COLD_SEARCH -> REASSESS -> REACQUIRED (see reasons.ts PLANNER_MODES). */
  planner_mode: string | null;
  /** Rate command as requested of the actuator, before its rate limit, deg/s. */
  cmd_requested_deg_s: { az: number; el: number };
}

export interface FSOCFrame {
  /** Scoring/visualization only; never passed to detection or control. */
  scene?: {
    width_px: number; height_px: number;
    target: { x_px: number; y_px: number };
    camera_at_exposure: { x_px: number; y_px: number };
    camera_after_control: { x_px: number; y_px: number };
  };
  t: number;
  seq: number;
  dt: number;

  /**
   * GROUND TRUTH. Consumed by the world-view overlay and the scoring code only.
   * Never reaches the detector — see the boundary note in detector.ts.
   */
  truth: {
    az_mdeg: number;
    el_mdeg: number;
    azRate_mdeg: number;
    elRate_mdeg: number;
    rangeKm: number;
    /** Truth projected to pixels — overlay/scoring only. */
    u: number;
    v: number;
    visible: boolean;
    /** Phase 4C O1: distractor beacons projected to pixels (scoring only); present only when configured. */
    extras?: { u: number; v: number; visible: boolean }[];
  };

  camera: {
    az_mdeg: number;
    el_mdeg: number;
    azRate_mdeg: number;
    elRate_mdeg: number;
    fovX_mdeg: number;
    fovY_mdeg: number;
    width: number;
    height: number;
    focalPx: number;
  };

  detection: Detection | null;

  /** Angular offset recovered by inverse projection of the detected centroid. */
  measured: { azErr_mdeg: number; elErr_mdeg: number } | null;

  estimate: {
    azErr_mdeg: number;
    elErr_mdeg: number;
    azRate_mdeg: number;
    elRate_mdeg: number;
    innovation_mdeg: number;
    nis: number;
    sigma_mdeg: number;
    coasting: boolean;
    coastFrames: number;
    valid: boolean;
  };

  control: {
    actuation?: import('./actuator').Actuation | null;
    azCmdRate_mdeg: number;
    elCmdRate_mdeg: number;
    azSat: boolean;
    elSat: boolean;
    integratorAz: number;
    integratorEl: number;
  };

  track: {
    state: TrackState;
    quality: number;
    inFov: boolean;
    totalErr_mdeg: number;
  };

  metrics: TrackingMetrics;

  disturbance: {
    applied_base_deg?: { az: number; el: number };
    aoa_deg?: { az: number; el: number };
    vibration: number;
    turbulence: number;
    gustAz_mdeg: number;
    gustEl_mdeg: number;
    occluded: boolean;
    glint: boolean;
    /** Relative scintillation index of the received beacon amplitude. */
    scintillation: number;
    psfSigmaPx: number;
  };

  /** Dark-Horse evidence block (both policies). */
  cgt?: CgtTelemetry;

  alert: {
    severity: 'INFO' | 'MODERATE' | 'HIGH' | 'CRITICAL';
    message: string;
    action: string;
  } | null;
}

export interface TrackingMetrics {
  rms1s_mdeg: number;
  rms10s_mdeg: number;
  rmsAll_mdeg: number;
  peakErr_mdeg: number;
  lockPercent: number;
  timeToFirstLock: number | null;
  lastReacqTime: number | null;
  detectionRate: number;
  meanSnrDb: number;
  meanDetectLatencyMs: number;
  saturationPercent: number;
  controlEffort: number;
  fps: number;
  framesTotal: number;
  elapsed: number;
}

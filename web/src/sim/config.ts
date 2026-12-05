/**
 * Simulation configuration.
 *
 * Every value below is a *simulation parameter*. They are chosen to be
 * self-consistent and representative of a narrow-FOV coarse-acquisition
 * camera, not measured from any physical FSOC terminal.
 */

import type { SearchPattern } from './searchPlanner';

export const SENSOR = {
  /** Detector array size in pixels. Render resolution == detector resolution. */
  width: 384,
  height: 288,
  /** Full-angle field of view. */
  fovX: 6.0, // deg
  fovY: 4.5, // deg
  /** Frame integration/read parameters. */
  baseLevel: 16, // DN
  readNoiseSigma: 3.2, // DN
  wellDepth: 255, // 8-bit DN
} as const;

/** Pinhole focal length in pixels, derived from FOV. f = (W/2) / tan(FOVx/2). */
export const FOCAL_PX =
  SENSOR.width / 2 / Math.tan((SENSOR.fovX / 2) * (Math.PI / 180));

/** Instantaneous field of view of one pixel, at boresight. */
export const IFOV_DEG = (Math.atan(1 / FOCAL_PX) * 180) / Math.PI;

export const GIMBAL = {
  maxRate: 22, // deg/s
  maxAccel: 110, // deg/s^2
  /** First-order actuator lag: rate_dot = (cmd - rate)/tau. */
  tau: 0.055, // s
  /** Encoder quantisation applied to the reported boresight angle. */
  encoderLsb: 0.0015, // deg
} as const;

export const BEACON = {
  /**
   * Peak DN above background at the reference range, AT THE BASE PSF WIDTH.
   * The renderer conserves flux, so a PSF broadened by turbulence has a
   * proportionally lower peak — which is what makes turbulence degrade SNR
   * rather than merely blur the spot.
   */
  refAmplitude: 210,
  refRangeKm: 12,
  /** Diffraction/defocus limited spot size before turbulence. */
  basePsfSigma: 1.35, // px
  /** Additional PSF spread at full turbulence. */
  turbPsfSigma: 1.6, // px
} as const;

/**
 * Background field.
 *
 * A coarse-acquisition camera looks through a narrowband optical filter
 * centred on the beacon wavelength, which suppresses broadband sources by
 * orders of magnitude. That is modelled here simply by giving the background
 * field peak amplitudes well below the beacon's: stars remain visible and
 * remain genuine detection candidates, but they cannot out-compete the beacon
 * on SNR. Rejecting them is still the detector's job, not the renderer's.
 */
export const STARS = {
  count: 340,
  /** Angular half-extent of the generated background field around origin. */
  spreadAz: 26, // deg
  spreadEl: 16, // deg
  minAmp: 7,
  maxAmp: 24,
  sigma: 1.15, // px
} as const;

/** Solar glint / specular return: an extended, out-of-family bright source. */
export const GLINT = {
  amplitude: 150,
  sigma: 7.6, // px — deliberately inconsistent with the optical PSF
} as const;

export const DETECTOR = {
  /** Threshold = bgMean + k * bgStd. */
  kSigma: 5.0,
  /** Sigma-clipping pass for the background estimate. */
  clipSigma: 3.0,
  /** Background is sampled on a stride to keep the estimate cheap. */
  bgStride: 3,
  minAreaPx: 3,
  maxAreaPx: 900,
  /**
   * PSF-consistency test. The blob's intensity-weighted RMS radius must be
   * consistent with the optical point-spread function. This is what rejects an
   * extended source such as a solar glint, which is far too broad to be a
   * point beacon imaged through this optic.
   */
  minBlobSigma: 0.5,
  maxBlobSigma: 4.6,
  /** bbox aspect limits — generous, motion blur legitimately elongates the spot. */
  minAspect: 0.16,
  maxAspect: 6.2,
  /** Candidate scoring weights. */
  wPeak: 1.0,
  wArea: 0.35,
  wGate: 2.6,
  maxCandidates: 64,
  /** Extra pixels beyond the gate radius included in the search window. */
  roiMargin: 26,
} as const;

export const KALMAN = {
  /** Process noise (angular acceleration PSD), deg^2/s^3. */
  q: 2.4,
  /** Measurement noise floor, deg^2, scaled up as SNR falls. */
  rBase: 4.0e-6,
  rSnrRef: 26, // dB — R doubles roughly every 6 dB below this
  /** Initial covariance on acquisition. */
  p0Angle: 0.25,
  p0Rate: 9.0,
  /** Innovation gate: reject updates beyond this many sigma. */
  nisReject: 25,
} as const;

export const CONTROL = {
  kp: 4.6,
  ki: 0.55,
  kd: 0.42,
  /** Feed-forward from the estimated target angular rate. */
  kff: 0.96,
  integratorClamp: 1.6, // deg*s
} as const;

export const TRACK = {
  /** Hysteresis thresholds on total angular error. */
  lockEnter: 0.11, // deg
  lockExit: 0.30, // deg
  /** Consecutive-frame dwell counts, at nominal 60 Hz. */
  acquireDwell: 3,
  lockDwell: 8,
  unlockDwell: 12,
  reacquireDwell: 2,
  /** Maximum coast time before the track is abandoned. */
  maxCoast: 2.6, // s
  /**
   * Acquisition requires high confidence because no gate is available while
   * scanning; maintenance is far more permissive because the gate and the
   * innovation test are already constraining the association.
   */
  minAcquireSnrDb: 20,
  minTrackSnrDb: 9,
  /** Gate radius bounds, px. */
  gateMin: 14,
  gateMax: 70,
  gateSigmaK: 3.2,
} as const;

export const SCAN = {
  /**
   * Expanding-spiral search. The sweep must cover the initial uncertainty
   * volume faster than the beacon can traverse it, or a cold acquisition
   * never happens — see the acquisition-time measurements in src/sim/results.generated.ts (Validation Lab panel).
   */
  rateDegPerS: 15,
  growth: 2.6, // deg per revolution
  maxRadius: 7.5, // deg
  omega: 2.4, // rad/s
} as const;

export const SIM = {
  /** Fixed physics step. The rAF loop accumulates real time into these. */
  fixedDt: 1 / 60,
  maxStepsPerFrame: 4,
  /** Telemetry ring length for charts. */
  telemetryLength: 420,
  /** Push one telemetry sample every N physics steps. */
  telemetryDecimation: 3,
} as const;

/**
 * Consistency-Governed Tracking (CGT), Dark-Horse Tier 1. Used only when an
 * engine/tracker is constructed with policy 'cgt'; the baseline policy never
 * reads these values. Labels: PROPOSED = engineering choice to be judged by the
 * paired campaign; DERIVED = computed from a stated formula; the chi-square
 * quantiles were computed with scipy.stats.chi2.ppf.
 */
export const CGT = {
  // --- T1-A gate 1: physical identity (per axis) -----------------------------
  // |innovation| <= maxTargetRateDegS * (time since last accepted update)
  //                 + (jitterBoundPx + gateMarginPx) * IFOV
  /** PROPOSED. Above the fastest PS scene motion (random, <= 170 px/s ~ 1.1 deg/s)
   *  and the 5-10 deg/s slew range, so a real target is never excluded by speed. */
  maxTargetRateDegS: 12,
  /** PROPOSED default: the PS maximum camera jitter (+/-20 px/frame, row 23) as a
   *  declared operating bound. An operator value, never the injected truth. */
  jitterBoundPx: 20,
  /** PROPOSED. Centroid + raster margin. */
  gateMarginPx: 6,
  // --- T1-A gate 2: statistical adequacy --------------------------------------
  /** DERIVED chi2(2 dof) 0.999 quantile = 13.8155. Above it a physically
   *  plausible measurement is treated as a manoeuvre, not rejected. */
  nisAccept: 13.8155,
  /** Window of physically plausible (pre-decision) innovations for R-hat and the
   *  consistency monitor: 2 s at 30 Hz. MEASURED on model-matched synthetic truth
   *  (white-noise-acceleration target, q = 2.4, 1-8 px noise; dev test): 30 frames
   *  gave 39-86 % CONSISTENT windows and 1.6-5.1 % false manoeuvre flags (a noisy
   *  R-hat makes the filter over-confident); 60 frames gave 69-93 % and 1.2-2.1 %. */
  window: 60,
  /** Innovation whiteness (Mehra 1970): noise is white, lag/manoeuvre is not. R-hat
   *  may grow only while the lag-1 autocorrelation of the windowed innovations is
   *  below this on both axes; above it Q is raised instead (bounded). DERIVED-ish:
   *  for white innovations and N = 60 the estimate's sd is ~1/sqrt(60) = 0.13, so
   *  0.4 is ~3 sd. (MEASURED need: dev-v2 platform-motion cell, lag read as noise ->
   *  122 NOISE_ADAPT frames, 4 false locks.) */
  whitenessMax: 0.4,
  /** PROPOSED upper bound on adaptive measurement sigma, px (the uniform +/-20 px
   *  jitter sigma is 11.5 px; 16 px leaves headroom without admitting clutter). */
  rMaxSigmaPx: 16,
  /** Bounds on process-noise scaling. Up: x qScaleStep per manoeuvre, or
   *  1/qScaleDecay per OVERCONFIDENT frame; decays back to 1 otherwise.
   *  qScaleMin < 1 would also shrink Q while UNDERCONFIDENT (nominal PS tracking runs
   *  at window NIS ~0.55: q = 2.4 is pessimistic for the PS motions). REJECTED on the
   *  dev sweep (docs/darkhorse-tier1/dev-tuning/sweep-1): with floors 1/64..1/4 it
   *  produced 8 false locks under platform motion (0 at 1) and lowered nominal
   *  <=10 px passes 53 % -> 47 %, with no reacquisition gain. Default 1 = upward only. */
  qScaleMax: 16,
  qScaleMin: 1,
  qScaleStep: 2,
  qScaleDecay: 0.92,
  /** DERIVED: two-sided 95 % band for the mean of 60 joint 2-dof NIS values,
   *  chi2(120).ppf(0.025)/60 and chi2(120).ppf(0.975)/60. Consecutive frames are
   *  correlated, so this is a health indicator, not a hypothesis test. */
  nisBandLow: 1.5262,
  nisBandHigh: 2.5369,
  // --- T1-B lock (seconds; PROPOSED = the existing frame counts at the 30 Hz PS rate)
  acquireDwellS: 3 / 30,
  lockDwellS: 8 / 30,
  unlockDwellS: 12 / 30,
  reacquireDwellS: 2 / 30,
  /** PROPOSED. Misses tolerated in TRACKING before DEGRADED: 2 frames at 30 Hz,
   *  deliberately shorter than the 3-frame false-lock window of the evaluator, so
   *  a coast can never be scored (or hidden) as a lock. */
  missToleranceS: 2 / 30,
  /** Phase 4A, EXPERIMENTAL (B2): slack in nominal frames added to the miss tolerance,
   *  missTime <= missToleranceS + slack * dt, so "2 frames" survives sub-ms timestamp
   *  jitter (phone frames of 33.27-33.40 ms summed to 66.8 ms > 66.667 ms). At constant dt
   *  0.5 keeps exactly the same frame counts (2 kept, 3 dropped at 30 Hz; 4/5 at 60 Hz).
   *  Default 0 = unchanged behaviour. */
  missToleranceSlackFrames: 0,
  /** PROPOSED. Lock test on the estimate: |e_hat| + k*sigma < lockEnter. */
  lockSigmaK: 1,
  // --- T1-C search ------------------------------------------------------------
  /** DERIVED chi2(2 dof) 0.99 quantile: warm-search ellipse confidence. */
  warmChi2: 9.2103,
  /** PROPOSED. Give up a warm search after this long and search cold. */
  warmTimeoutS: 3,
  /** While DEGRADED the camera holds the prediction; an early warm search starts
   *  only if P(target still inside the FOV) under the Gaussian posterior,
   *  erf(hx/(sx*sqrt2)) * erf(hy/(sy*sqrt2)), falls below this. Default 0 = hold
   *  until the coast limit, then search warm around the retained posterior.
   *  MEASURED on dev seeds (dev-tuning/sweep-3): trigger 0.5 made relock after the
   *  beacon reappears 0.17 s [0.11, 0.24] slower than baseline (the search had moved
   *  the camera off a still-good prediction); holding: +0.02 s [-0.02, 0.06]. */
  warmTriggerPInFov: 0,
  /** PROPOSED spiral pitch as a fraction of the smaller FOV extent (overlap 20 %). */
  pitchFovFraction: 0.8,
  /** 'covariance' bounds the warm spiral by the 99 % ellipse; 'predicted_centre'
   *  keeps a fixed-extent spiral around the moving prediction. Stop rule: the
   *  covariance variant ships only if it beats predicted-centre with an interval
   *  excluding zero. Dev campaigns dev-v1, dev-v2 and sweep-3 found no difference,
   *  so the simpler predicted-centre spiral is the default; the covariance variant
   *  stays selectable and is a campaign arm. */
  warmSearch: 'predicted_centre' as 'covariance' | 'predicted_centre',
  // --- T1-C+ search planner (src/sim/searchPlanner.ts) --------------------------
  /** Cold and post-loss search. 'spiral' = the existing SpiralSearch and warm
   *  CoverageSearch, unchanged (the Tier-1 default, study arm A). 'lawnmower',
   *  'centred', 'greedy' = FOV-aware planner arms B, C, D with bounded passes. */
  coldSearch: 'spiral' as SearchPattern,
  /** PROPOSED. Planner only: cold passes between locks before SEARCH_EXHAUSTED. */
  searchMaxPasses: 3,
  /** Planner only. > 0 = hybrid: after a loss the existing spiral searches around the loss
   *  point for this long (the Tier-1 reacquisition behaviour), then the planner covers the
   *  screen. 0 = the planner's posterior-ordered warm pass immediately (dev-v1 design, which
   *  measured +1.6..1.8 s slower recovery after the target reappears). One spiral cycle,
   *  (SCAN.maxRadius - 0.6) / (SCAN.growth * SCAN.omega / 2pi) = 6.95 s, is the registered value. */
  localSearchS: 0,
  // --- Phase 4C experiments (EXPERIMENTAL; every default = unchanged behaviour) ---------------
  /** H2: floor the measurement variance at the declared jitter bound, R >= (jitterBoundPx*IFOV)^2/3
   *  (uniform +/-J per axis), so bounded jitter is treated as measurement noise instead of a
   *  manoeuvre. false = unchanged. docs/PHASE4C_RESEARCH_EXPERIMENT_PLAN.md H2.
   *  Phase 4C outcome: REJECTED (eval-03: harmful, PS-max loss 52-70 %). Keep false. */
  jitterNoiseFloor: false as boolean,
  /** D2: pull-in after the first confident detection. 'pid' = unchanged (the GimbalController PID
   *  move). 'ptos' = proximate-time-optimal move at the actuator limits to the measured position,
   *  linear tracking inside ptosLinearDeg. 'ptos_smear' = the same, aimed at the end of the exposure
   *  streak (centroid + rate x half exposure). 'ptos_lead' = the same, aimed at the predicted position
   *  after the loop lag. docs/PHASE4C_RESEARCH_EXPERIMENT_PLAN.md D2.
   *  Phase 4C outcome: EXPERIMENTAL, not promoted. 'ptos' +7.6 pp P(lock <= 2 s) pooled; the pre-registered
   *  rule passes only at 10 deg/s (handover 0.60 s). docs/phase4c/results/D2_PULLIN.md. */
  pullIn: 'pid' as 'pid' | 'ptos' | 'ptos_smear' | 'ptos_lead',
  /** D2: half-width of the linear region of the PTOS move, deg (PROPOSED 0.3 deg, the plan's value). */
  ptosLinearDeg: 0.3,
  /** A1: commanded cold-search speed, deg/s (scalar along the path). 0 = the planner's own speed
   *  (unchanged). docs/PHASE4C_RESEARCH_EXPERIMENT_PLAN.md A1.
   *  Phase 4C outcome: EXPERIMENTAL. Slower than the actuator limit was better at sigma 20 (4 deg/s) and
   *  sigma 10 (8 deg/s, A3 P4); no speed rule is promoted. docs/PHASE4C_ACQUISITION_MODEL_RESULTS.md. */
  searchSpeedDegS: 0,
  // --- Phase 4D experiments (EXPERIMENTAL; every default = unchanged behaviour) ---------------
  /** Candidate hold: in a cold SCANNING search, an accepted detection that has not (yet) left SCANNING
   *  zeroes the commanded search rate for at most this many frames from the first such frame, so the
   *  streak shortens and the unchanged 3-frame / 20 dB confirmation can happen on a slowing camera.
   *  Early release after CANDIDATE_HOLD_MISS frames without an accepted detection; no re-trigger for
   *  CANDIDATE_HOLD_REFRACTORY frames after a release. 0 = off. Pre-registered test value 9 (0.3 s).
   *  docs/phase4d/hold/CHANGES.md. */
  candidateHoldFrames: 0,
  /** Cold-search speed rule. 'noise_cap' = lower the planner's cold-search speed to the Phase 4C A3
   *  confirmation edge v_c = s_c * fps / (eta * k), s_c = 2100 / ((10 - 2.8) * sqrt(3.2^2 + sigma_hat^2)) px,
   *  sigma_hat from the tracker's own pixel noise estimate (never the configured noise). 'none' = unchanged. */
  searchSpeedRule: 'none' as 'none' | 'noise_cap',
} as const;
export type CgtParams = { -readonly [K in keyof typeof CGT]: (typeof CGT)[K] extends number ? number : (typeof CGT)[K] };

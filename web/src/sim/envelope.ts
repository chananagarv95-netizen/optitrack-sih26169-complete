/**
 * T1-D — PS feasibility envelope. Pure analytical functions, no simulation.
 *
 * Every result is DERIVED under the assumptions stated next to its formula; it
 * is never a measurement. Labels:
 *   INFEASIBLE_UNDER_ASSUMPTIONS  a necessary condition fails: no policy of this
 *                                 loop can meet the threshold if the assumptions hold.
 *   FEASIBLE                      a stated sufficient condition (ideal loop,
 *                                 simple error budget) holds.
 *   UNKNOWN                       neither; the outcome depends on the tracker.
 * A measured PASS in an INFEASIBLE cell is an ENVELOPE_CONTRADICTION: the
 * derivation or its assumptions must be reviewed before results are published.
 *
 * Units: angles deg, rates deg/s, pixels px, time s. Small-angle pinhole
 * geometry near the optical axis (off-axis error < 0.2 % inside 6 deg).
 */

export type Feasibility = 'FEASIBLE' | 'INFEASIBLE_UNDER_ASSUMPTIONS' | 'UNKNOWN';
export type PsRow = 'PS-16 acquisition' | 'PS-17 tracking error' | 'PS-18 target loss' | 'PS-19 reacquisition' | 'PS-20 processing';

export interface EnvelopeInput {
  resolution: { width: number; height: number };
  fovDeg: { x: number; y: number };
  /** Scene (screen) extent in px; null = unbounded legacy sky. */
  screenPx: { width: number; height: number } | null;
  slewDegS: { pan: number; tilt: number };
  /** Upper bound of the target's own angular rate, deg/s (declared by the motion model). */
  targetRateDegS: number;
  jitterPx: number;
  jitterSemantics: 'excursion' | 'bounded_step';
  /** Platform motion amplitude (peak px per frame) and frame rate. */
  platformPxPerFrame: number;
  fps: number;
  /** State-machine dwell constants (s) and the policy's miss tolerance (0 for baseline). */
  dwellS: { acquire: number; lock: number; reacquire: number };
  missToleranceS: number;
  /** Lock-enter threshold, deg. */
  lockEnterDeg: number;
  /** Actuator first-order lag + any known loop latency, s. */
  lagS: number;
  /** Process-noise spectral density of the CV filter, deg^2/s^3. */
  qDeg2S3: number;
  /** Search pitch as a fraction of the smaller FOV extent, and search speed fraction of slew. */
  searchPitchFovFraction: number;
  searchSpeedFraction: number;
  /** Known initial target offset from the initial boresight (deg); null = random/unknown. */
  initialOffsetDeg: { az: number; el: number } | null;
  occlusion: { startS: number; durationS: number } | null;
  /**
   * Evaluation only: the run's first-lock time. The occlusion bounds on PS-18/19 are
   * CONDITIONAL necessary conditions — they hold only if lock was achieved before the
   * outage (an outage before first lock forces no post-acquisition loss). Pre-run
   * this is unknown (null) and those rows stay UNKNOWN with the conditional stated.
   * (Found by the dev campaign: 45 contradictions when the condition was assumed.)
   */
  acquiredAtS?: number | null;
  durationS: number;
  thresholds: { acquisitionS: number; errorPx: number; lossPercent: number; reacquisitionS: number; fps: number };
  /** How the evaluator scores PS-17: the maximum while TRACKING (campaign default) or RMS. */
  errorStatistic: 'max' | 'rms';
}

export interface RowResult { row: PsRow; label: Feasibility; reason: string; quantities: Record<string, number | null> }

/** Pinhole focal length in px: f = (W/2) / tan(FOV/2). */
export const focalPx = (widthPx: number, fovDeg: number) => widthPx / 2 / Math.tan((fovDeg / 2) * Math.PI / 180);
/** Angle subtended by one central pixel, deg: atan(1/f). */
export const ifovDeg = (f: number) => Math.atan(1 / f) * 180 / Math.PI;
/** Full angle of a centred extent of n px, deg: 2*atan((n/2)/f). */
export const extentDeg = (nPx: number, f: number) => 2 * Math.atan(nPx / 2 / f) * 180 / Math.PI;

/**
 * Jitter error floor for independent uniform per-axis excursion U(-J, J):
 * per-axis sigma = J/sqrt(3); radial RMS = J*sqrt(2/3); supremum = J*sqrt(2).
 * Assumes the error is measured in the jittered frame and the gimbal points
 * perfectly (any real tracker adds to it: white per-frame jitter cannot be
 * cancelled by a controller that acts after the exposure).
 */
export function jitterFloor(J: number) {
  return { axisSigmaPx: J / Math.sqrt(3), radialRmsPx: J * Math.sqrt(2 / 3), supPx: J * Math.SQRT2 };
}

/**
 * Probability that one frame's radial jitter exceeds E for uniform U(-J,J)^2:
 * p = 1 - |{x,y in [-J,J]: x^2+y^2 <= E^2}| / (4 J^2). Exact area of a circle
 * clipped to a square (quadrant integral).
 */
export function jitterExceedProbability(J: number, E: number) {
  if (J <= 0) return 0;
  if (E >= J * Math.SQRT2) return 0;
  // Area inside the circle within one quadrant [0,J]^2.
  let quadrant: number;
  if (E <= J) quadrant = (Math.PI * E * E) / 4;
  else {
    const x0 = Math.sqrt(E * E - J * J); // circle meets x = J... symmetric
    // area = x0*J + integral_{x0}^{J} sqrt(E^2 - x^2) dx
    const F = (x: number) => 0.5 * (x * Math.sqrt(Math.max(0, E * E - x * x)) + E * E * Math.asin(Math.min(1, x / E)));
    quadrant = x0 * J + (F(J) - F(x0));
  }
  return 1 - quadrant / (J * J);
}

/** Ideal swept coverage bound (mentor study 13.4): A(T) <= A_fov + D * v * T, deg^2. */
export const coverageBoundDeg2 = (fov: { x: number; y: number }, speedDegS: number, T: number) =>
  fov.x * fov.y + Math.hypot(fov.x, fov.y) * speedDegS * Math.max(0, T);

/**
 * T1-C+ search bound: the earliest time ANY search can bring a target at known offset e
 * (deg, from the initial boresight) into the image. Per axis the boresight and the target
 * close at most at v_i + r_t, and pointing disturbance can shift the view by at most d:
 *   t_hit >= max_i max(0, |e_i| - fov_i/2 - d) / (v_i + r_t).
 */
export const firstHitLowerBoundS = (e: { az: number; el: number }, fov: { x: number; y: number }, slew: { pan: number; tilt: number }, targetRateDegS: number, disturbanceDeg: number) =>
  Math.max(Math.max(0, Math.abs(e.az) - fov.x / 2 - disturbanceDeg) / (slew.pan + targetRateDegS), Math.max(0, Math.abs(e.el) - fov.y / 2 - disturbanceDeg) / (slew.tilt + targetRateDegS));

/** CV-filter prediction sigma after coasting t s, process-noise term only (optimistic): sqrt(q t^3 / 3). */
export const coastSigmaDeg = (q: number, t: number) => Math.sqrt((q * t ** 3) / 3);

/** Spiral time to cover an ellipse with semi-axes a, b at pitch p and speed v: pi*a*b/(p*v). */
export const timeToCoverS = (a: number, b: number, pitch: number, v: number) => (Math.PI * a * b) / (pitch * v);

export function evaluateEnvelope(i: EnvelopeInput): { geometry: Record<string, number | null>; rows: RowResult[] } {
  const f = focalPx(i.resolution.width, i.fovDeg.x), fy = focalPx(i.resolution.height, i.fovDeg.y), ifov = ifovDeg(f);
  const screen = i.screenPx ? { x: extentDeg(i.screenPx.width, f), y: extentDeg(i.screenPx.height, fy) } : null;
  const vPan = i.slewDegS.pan, vTilt = i.slewDegS.tilt, vMax = Math.hypot(vPan, vTilt);
  // Platform motion: 0.5 Hz sinusoid whose peak per-frame step is A px -> rate A*fps px/s.
  const platformRateDegS = i.platformPxPerFrame * i.fps * ifov;
  const relRate = i.targetRateDegS + platformRateDegS;
  const T = i.thresholds, rows: RowResult[] = [];
  const geometry = {
    focal_px: f, ifov_deg: ifov, px_per_deg: 1 / ifov, threshold_error_deg: T.errorPx * ifov,
    screen_deg_x: screen?.x ?? null, screen_deg_y: screen?.y ?? null, screen_area_deg2: screen ? screen.x * screen.y : null,
    fov_area_deg2: i.fovDeg.x * i.fovDeg.y, fov_diagonal_deg: Math.hypot(i.fovDeg.x, i.fovDeg.y),
    max_boresight_speed_deg_s: vMax, platform_rate_deg_s: platformRateDegS, relative_rate_deg_s: relRate,
    max_trackable_rate_deg_s: Math.min(vPan, vTilt),
  };

  // ---- PS-16 acquisition ------------------------------------------------------
  {
    const budget = T.acquisitionS - i.dwellS.lock; // time available to bring the error below lockEnter
    const reach = (e: number, v: number) => (Math.abs(e) <= i.lockEnterDeg ? 0 : v > i.targetRateDegS ? (Math.abs(e) - i.lockEnterDeg) / (v - i.targetRateDegS) : Infinity);
    const searchT = T.acquisitionS - i.dwellS.acquire - i.dwellS.lock;
    const coverFrac = screen ? Math.min(1, coverageBoundDeg2(i.fovDeg, vMax, searchT) / (screen.x * screen.y)) : null;
    // Offsets from which even a known-direction slew can lock in time (rectangle per axis).
    const reachHalf = (v: number) => Math.max(0, budget) * Math.max(0, v - i.targetRateDegS) + i.lockEnterDeg;
    const reachFrac = screen ? Math.min(1, (Math.min(screen.x, 2 * reachHalf(vPan)) * Math.min(screen.y, 2 * reachHalf(vTilt))) / (screen.x * screen.y)) : null;
    const q = { dwell_s: i.dwellS.acquire + i.dwellS.lock, search_time_s: searchT, blind_coverage_fraction_upper: coverFrac, known_direction_reachable_fraction: reachFrac, min_time_known_direction_s: null as number | null };
    if (i.initialOffsetDeg) {
      // Necessary condition: boresight and target close at most at v + target rate (the
      // target may move toward the boresight). T1-C+ correction: this used v - target
      // rate, which over-states the minimum; it never decided a PS label (every screen
      // offset is reachable at 5 deg/s either way), but a faster search could expose it.
      const closeMin = (e: number, v: number) => Math.max(0, Math.abs(e) - i.lockEnterDeg) / (v + i.targetRateDegS);
      const tMin = Math.max(closeMin(i.initialOffsetDeg.az, vPan), closeMin(i.initialOffsetDeg.el, vTilt)) + i.dwellS.lock;
      q.min_time_known_direction_s = tMin;
      // Sufficient: starts inside the FOV with margin for dwell drift, ideal centring slew fits.
      const margin = i.targetRateDegS * i.dwellS.acquire;
      const inside = Math.abs(i.initialOffsetDeg.az) <= i.fovDeg.x / 2 - margin && Math.abs(i.initialOffsetDeg.el) <= i.fovDeg.y / 2 - margin;
      const ideal = i.dwellS.acquire + Math.max(reach(i.initialOffsetDeg.az, vPan), reach(i.initialOffsetDeg.el, vTilt)) + i.dwellS.lock;
      if (tMin > T.acquisitionS) rows.push({ row: 'PS-16 acquisition', label: 'INFEASIBLE_UNDER_ASSUMPTIONS', reason: `Even a known-direction slew needs ${tMin.toFixed(2)} s (> ${T.acquisitionS} s) to bring the error under lock-enter and dwell.`, quantities: q });
      else if (inside && ideal <= T.acquisitionS) rows.push({ row: 'PS-16 acquisition', label: 'FEASIBLE', reason: `Target starts inside the FOV; ideal detect-centre-lock takes ${ideal.toFixed(2)} s.`, quantities: q });
      else rows.push({ row: 'PS-16 acquisition', label: 'UNKNOWN', reason: 'Target starts outside the FOV but within slew reach: depends on the search policy.', quantities: q });
    } else {
      rows.push({ row: 'PS-16 acquisition', label: 'UNKNOWN', reason: screen ? `Random start: at most ${(100 * (coverFrac ?? 0)).toFixed(0)} % of the screen can be searched within ${T.acquisitionS} s by any pattern (ideal sweep bound).` : 'Random start in an unbounded field.', quantities: q });
    }
  }

  // ---- PS-17 tracking error ---------------------------------------------------
  {
    const J = i.jitterPx, floor = jitterFloor(J);
    const lagPx = (relRate * (i.lagS + 1 / i.fps)) / ifov; // one frame + lag of uncompensated motion
    const frames = Math.max(1, Math.round(i.durationS * i.fps));
    const pFrame = jitterExceedProbability(J, T.errorPx);
    const pAllBelow = Math.pow(1 - pFrame, frames);
    const q = { jitter_axis_sigma_px: floor.axisSigmaPx, jitter_radial_rms_px: floor.radialRmsPx, jitter_sup_px: floor.supPx, lag_budget_px: lagPx, p_frame_exceeds: pFrame, p_run_max_within: pAllBelow, max_trackable_rate_deg_s: Math.min(vPan, vTilt), relative_rate_deg_s: relRate };
    if (relRate > Math.min(vPan, vTilt)) rows.push({ row: 'PS-17 tracking error', label: 'INFEASIBLE_UNDER_ASSUMPTIONS', reason: `Relative rate ${relRate.toFixed(2)} deg/s exceeds the slower slew limit ${Math.min(vPan, vTilt)} deg/s.`, quantities: q });
    else if (i.jitterSemantics === 'excursion' && i.errorStatistic === 'max' && pAllBelow < 1e-3) rows.push({ row: 'PS-17 tracking error', label: 'INFEASIBLE_UNDER_ASSUMPTIONS', reason: `Independent +/-${J} px jitter alone exceeds ${T.errorPx} px on ${(100 * pFrame).toFixed(1)} % of frames; P(max over ${frames} frames <= ${T.errorPx} px) = ${pAllBelow.toExponential(1)} even with perfect pointing.`, quantities: q });
    else if (i.jitterSemantics === 'excursion' && i.errorStatistic === 'rms' && floor.radialRmsPx > T.errorPx) rows.push({ row: 'PS-17 tracking error', label: 'INFEASIBLE_UNDER_ASSUMPTIONS', reason: `Jitter RMS floor ${floor.radialRmsPx.toFixed(1)} px > ${T.errorPx} px.`, quantities: q });
    else if ((i.jitterSemantics === 'excursion' ? floor.supPx : J * Math.SQRT2) + lagPx <= T.errorPx) rows.push({ row: 'PS-17 tracking error', label: 'FEASIBLE', reason: `Error budget: jitter sup ${floor.supPx.toFixed(1)} px + one-frame lag ${lagPx.toFixed(1)} px <= ${T.errorPx} px.`, quantities: q });
    else rows.push({ row: 'PS-17 tracking error', label: 'UNKNOWN', reason: 'Neither excluded nor inside the simple error budget.', quantities: q });
  }

  // ---- PS-18 target loss ------------------------------------------------------
  // Conditional necessary condition: IF first lock happened at t_a before the
  // occlusion starts, the post-acquisition loss fraction is at least
  // (D - missTolerance) / (duration - t_a), because no detection is possible while
  // the beacon flux is removed. An occlusion before first lock forces nothing.
  const occ = i.occlusion, lockedBefore = occ && i.acquiredAtS !== undefined && i.acquiredAtS !== null ? i.acquiredAtS < occ.startS : null;
  {
    const D = occ?.durationS ?? 0;
    const forcedLoss = Math.max(0, D - i.missToleranceS);
    const tA = lockedBefore ? i.acquiredAtS! : 0;
    const lossLower = (100 * forcedLoss) / Math.max(1e-9, i.durationS - tA);
    const q = { occlusion_s: D, forced_loss_s: forcedLoss, loss_lower_bound_if_locked_before_percent: lossLower, locked_before_occlusion: lockedBefore === null ? null : Number(lockedBefore) };
    if (D > 0 && lossLower >= T.lossPercent && lockedBefore === true) rows.push({ row: 'PS-18 target loss', label: 'INFEASIBLE_UNDER_ASSUMPTIONS', reason: `Locked at ${tA.toFixed(2)} s, before the ${D} s occlusion: it forces >= ${lossLower.toFixed(1)} % post-acquisition loss (beyond the ${i.missToleranceS.toFixed(3)} s miss tolerance).`, quantities: q });
    else rows.push({ row: 'PS-18 target loss', label: 'UNKNOWN', reason: D > 0 ? (lockedBefore === false ? 'The occlusion ended before first lock: it forces no post-acquisition loss.' : lossLower >= T.lossPercent ? `If lock precedes the occlusion, it forces >= ${lossLower.toFixed(1)} % loss (conditional).` : `Occlusion forces at most ${lossLower.toFixed(1)} %; depends on the tracker.`) : 'No forced loss; depends on the tracker.', quantities: q });
  }

  // ---- PS-19 reacquisition ----------------------------------------------------
  {
    const D = i.occlusion?.durationS ?? 0;
    const sigma = coastSigmaDeg(i.qDeg2S3, D), a99 = Math.sqrt(9.2103) * sigma;
    const pitch = i.searchPitchFovFraction * Math.min(i.fovDeg.x, i.fovDeg.y), speed = i.searchSpeedFraction * Math.min(vPan, vTilt);
    const outsideFov = a99 > Math.min(i.fovDeg.x, i.fovDeg.y) / 2;
    const q = { occlusion_s: D, coast_sigma_deg: sigma, ellipse99_semi_axis_deg: a99, ellipse99_semi_axis_px: a99 / ifov, prediction_may_leave_fov: outsideFov ? 1 : 0, warm_time_to_cover_s: D > 0 ? timeToCoverS(Math.max(a99, pitch / 2), Math.max(a99, pitch / 2), pitch, speed) : null, total_reacq_lower_bound_s: D > 0 ? Math.max(0, D - i.missToleranceS) + i.dwellS.reacquire : null, after_return_lower_bound_s: D > 0 ? i.dwellS.reacquire : null };
    // Conditional like PS-18: the occlusion is a loss event only if lock preceded it.
    const bound = q.total_reacq_lower_bound_s;
    if (D > 0 && bound! > T.reacquisitionS && lockedBefore === true) rows.push({ row: 'PS-19 reacquisition', label: 'INFEASIBLE_UNDER_ASSUMPTIONS', reason: `Locked before the ${D} s occlusion: loss-to-relock includes it, >= ${bound!.toFixed(2)} s (> ${T.reacquisitionS} s) under the loss-start definition. Measured after visibility returns it is only bounded below by ${i.dwellS.reacquire.toFixed(2)} s.`, quantities: q });
    else rows.push({ row: 'PS-19 reacquisition', label: 'UNKNOWN', reason: D > 0 ? (lockedBefore === false ? 'The occlusion ended before first lock: not a loss event.' : bound! > T.reacquisitionS ? `If lock precedes the occlusion, loss-to-relock >= ${bound!.toFixed(2)} s (conditional).` : outsideFov ? 'The 99 % prediction ellipse outgrows the FOV during the outage: needs a warm search.' : 'Prediction stays inside the FOV: holding the predicted bearing should suffice.') : 'No scheduled outage; any loss is tracker-induced.', quantities: q });
  }

  rows.push({ row: 'PS-20 processing', label: 'UNKNOWN', reason: 'Throughput is machine- and load-dependent: measured only.', quantities: { threshold_fps: T.fps } });
  return { geometry, rows };
}

/** Upper bound of the PS scene motion models' angular rate (scene.ts engineering defaults). */
export function sceneMotionRateBound(motion: string, ifov: number): number {
  // linear 80/24 px/s; circle r=120, w=.35; figure-8 140*.4 / 80*.8; random |v| <= 120 per axis.
  const px = { linear: Math.hypot(80, 24), circular: 120 * 0.35, figure8: Math.hypot(140 * 0.4, 80 * 0.8), random: Math.hypot(120, 120) }[motion as 'linear'] ?? 0;
  return px * ifov;
}

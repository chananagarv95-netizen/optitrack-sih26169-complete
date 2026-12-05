/**
 * Phase 5 smear-aware acquisition decision support (DERIVED; RESEARCH model, not a physical truth claim).
 * Classifies a configuration's cold-search operating point from the relations validated in Phase 4C / 4D:
 *   per-frame sweep smear  s = eta * v_lane * k / f           (camera lane speed v_lane, k = image px per degree)
 *   gate edge              s <= L + 2                          (B1 370/378, EXP-C1 105/105 smear bins)
 *   detection edge         s_d = b*A0 / (5 * sigma_tot)        (continuous form; 50 % crossing 16-20 px at sigma 20)
 *   confirmation edge      s_c = b*A0 / ((10 - 2.8) * sigma_tot)   (CGT acquire = 3 frames at >= 20 dB; A3 P1 16/16)
 *   sigma_tot = sqrt(3.2^2 + sigma^2) DN; b*A0 = beacon size x 210 DN (the simulator's PS beacon; re-measure on hardware, H6).
 * OBSERVABLE   s <= min(L + 2, s_c): detected and confirmable while sweeping
 * MARGINAL     min(L + 2, s_c) < s <= min(L + 2, s_d): detected but not reliably confirmable (the measured "pile-up")
 * UNOBSERVABLE s > min(L + 2, s_d): beyond the gate or the detection edge; acquisition only where the camera slows
 * Validated domain: Gaussian noise 0-20 DN, lane speed 2-10 deg/s, eta 0.3-0.9, 30 / 60 fps, 10 px beacon, no jitter.
 * Outside it (jitter > 0 is where the Phase 4D model failed, F7) the result is flagged outsideValidatedDomain.
 */
import { sceneMotionRateBound } from './envelope';

export type ObservabilityStatus = 'OBSERVABLE' | 'MARGINAL' | 'UNOBSERVABLE';
export interface ObservabilityAssessment {
  slew_deg_s: number; lane_speed_deg_s: number; exposure_fraction: number; fps: number; px_per_deg: number;
  image_velocity_px_s: number; smear_px: number; smear_worst_case_px: number; detector_tolerance_px: number;
  gate_edge_px: number; detection_edge_px: number; confirmation_edge_px: number; noise_sigma_dn: number;
  status: ObservabilityStatus; limiting: 'gate' | 'detection' | 'confirmation' | 'none'; outside_validated_domain: boolean; basis: string;
}
type Loose = { gimbal_rate_deg_s?: number; pan_rate_deg_s?: number | null; tilt_rate_deg_s?: number | null; exposure_fraction?: number; fps?: number;
  resolution?: { width: number }; fov_deg?: { x: number }; motion?: string; jitter_px_per_frame?: number; platform_motion?: { pattern?: string; amplitude_px_per_frame?: number };
  noise?: unknown; detector_smear_tolerance_px?: number; target?: { size_px?: number }; cgt?: { search_speed_deg_s?: number } };
const BEACON_PEAK_DN = 210, BASE_NOISE_DN = 3.2, BETA = 2.8;
export function assessObservability(c: Loose): ObservabilityAssessment {
  const slew = Math.min(c.pan_rate_deg_s ?? c.gimbal_rate_deg_s ?? 5, c.tilt_rate_deg_s ?? c.gimbal_rate_deg_s ?? 5);
  const lane = c.cgt?.search_speed_deg_s ? Math.min(c.cgt.search_speed_deg_s, slew) : 0.9 * slew;   // planner lane speed (0.9 x slew default)
  const eta = c.exposure_fraction ?? 0.6, fps = c.fps ?? 30, k = (c.resolution?.width ?? 640) / (c.fov_deg?.x ?? 4);
  const noise = (Array.isArray(c.noise) ? c.noise : c.noise ? [c.noise] : []) as { type?: string; sigma?: number }[];
  const sigma = noise.filter(n => n.type === 'gaussian').reduce((a, n) => a + (n.sigma ?? 0), 0), sTot = Math.hypot(BASE_NOISE_DN, sigma);
  const bA0 = (c.target?.size_px ?? 10) * BEACON_PEAK_DN, L = c.detector_smear_tolerance_px ?? 0;
  const s = eta * lane * k / fps, vt = sceneMotionRateBound(c.motion ?? 'linear', 1 / k);
  const plat = c.platform_motion?.pattern && c.platform_motion.pattern !== 'none' ? (c.platform_motion.amplitude_px_per_frame ?? 0) : 0;
  const worst = eta * ((Math.SQRT2 * slew + vt) * k / fps + plat + (c.jitter_px_per_frame ?? 0));
  const gate = L + 2, sd = bA0 / (5 * sTot), sc = bA0 / ((10 - BETA) * sTot);
  const okEdge = Math.min(gate, sc), seenEdge = Math.min(gate, sd);
  const status: ObservabilityStatus = s <= okEdge ? 'OBSERVABLE' : s <= seenEdge ? 'MARGINAL' : 'UNOBSERVABLE';
  const limiting = status === 'OBSERVABLE' ? 'none' : status === 'MARGINAL' ? 'confirmation' : gate < sd ? 'gate' : 'detection';
  const outside = (c.jitter_px_per_frame ?? 0) > 0 || sigma > 20 || noise.some(n => n.type && n.type !== 'gaussian' && n.type !== 'none') || lane > 10 || eta < 0.3 || eta > 0.9;
  const r1 = (x: number) => Math.round(x * 10) / 10;
  return { slew_deg_s: slew, lane_speed_deg_s: r1(lane), exposure_fraction: eta, fps, px_per_deg: r1(k), image_velocity_px_s: r1(lane * k), smear_px: r1(s), smear_worst_case_px: r1(worst),
    detector_tolerance_px: L, gate_edge_px: gate, detection_edge_px: r1(sd), confirmation_edge_px: r1(sc), noise_sigma_dn: sigma, status, limiting, outside_validated_domain: outside,
    basis: 'DERIVED decision support (Phase 4C/4D relations); classification uses the camera lane smear, as validated (A3 P1 16/16); worst case adds diagonal slew, target, platform and jitter' };
}

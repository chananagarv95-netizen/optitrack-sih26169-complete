/**
 * T1-C+ search row of the feasibility envelope (browser-safe: the A/B view shows it live;
 * the campaign pre-registers it and evaluateSearch compares it with the log).
 */
import { firstHitLowerBoundS, sceneMotionRateBound, type Feasibility } from '../sim/envelope';
import { TRACK } from '../sim/config';
import { effectiveCgt } from './sim-run';
import type { SimulationConfig } from './schema';

/** Search row of the envelope, computable BEFORE a run (config + the seed's initial
 * target offset): can any search bring the target into view early enough to lock by
 * 2 s? INFEASIBLE if the first-hit lower bound is later than 2 s - acquire - lock dwell;
 * FEASIBLE if the target starts inside the image (not occluded); else UNKNOWN. */
export function searchFeasibility(c: SimulationConfig, offset: { az: number; el: number } | null) {
  const cgt = effectiveCgt(c), f = c.resolution.width / 2 / Math.tan((c.fov_deg.x / 2) * Math.PI / 180), ifov = Math.atan(1 / f) * 180 / Math.PI;
  const pan = c.pan_rate_deg_s ?? c.gimbal_rate_deg_s, tilt = c.tilt_rate_deg_s ?? c.gimbal_rate_deg_s, dt = 1 / c.fps;
  const dwell = cgt ? cgt.acquireDwellS + cgt.lockDwellS : (TRACK.acquireDwell + TRACK.lockDwell) / c.fps;
  const vt = sceneMotionRateBound(c.motion, ifov);
  const dist = (c.jitter_px_per_frame + (c.platform_motion.pattern === 'none' ? 0 : (c.platform_motion.amplitude_px_per_frame * c.fps) / Math.PI)) * ifov;
  const bound = offset ? firstHitLowerBoundS(offset, c.fov_deg, { pan, tilt }, vt, dist) : null;
  const disturbed = c.vibration > 0 || c.turbulence > 0 || c.gust > 0, latestHit = 2 - dwell;
  let label: Feasibility = 'UNKNOWN', reason = bound === null ? 'Random start: no per-run bound.' : `Any search needs >= ${bound.toFixed(3)} s to bring the target into view.`;
  if (bound !== null && !disturbed) {
    const m = vt * dt + dist;
    if (bound > latestHit) { label = 'INFEASIBLE_UNDER_ASSUMPTIONS'; reason += ` Later than ${latestHit.toFixed(3)} s, the last first-hit time that can still lock by 2 s.`; }
    else if (!(c.occlusion && c.occlusion.start_s <= 0) && Math.abs(offset!.az) < c.fov_deg.x / 2 - m && Math.abs(offset!.el) < c.fov_deg.y / 2 - m) { label = 'FEASIBLE'; reason = 'Target starts inside the image: first hit on the first frame.'; }
  } else if (disturbed) reason += ' Base disturbance (vibration/turbulence/gust) not bounded: UNKNOWN.';
  return { label, first_hit_lower_bound_s: bound, reason, disturbed };
}

import { z } from 'zod';
import { GREEN_DEFAULTS } from '../sim/green-laser';

const noiseStage = z.discriminatedUnion('type', [
  z.object({ type: z.literal('none') }).strict(),
  z.object({ type: z.literal('gaussian'), sigma: z.number().min(0).max(20).default(2) }).strict(),
  z.object({ type: z.literal('salt_pepper'), probability: z.number().min(0).max(0.3).default(0.1) }).strict(),
  z.object({ type: z.literal('poisson'), photons_per_dn: z.number().min(0.1).max(10).default(1) }).strict(),
]);
/**
 * SIH26169 row 21 says image noise is "User Selectable (one or more)". A single
 * object keeps every existing client and stored configuration valid; a list
 * composes stages in the order supplied. Order is significant and is stored
 * verbatim with the run, so the result stays reproducible from its config.
 */
const noise = z.union([noiseStage, z.array(noiseStage).min(1).max(3)]);
/** OFF is the only mode with a validated production path today; SHADOW and
 *  ACTIVE are rejected by the server until a verifier artifact exists. */
export const MlMode = z.enum(['off', 'shadow', 'active']).default('off');
const common = {
  realtime: z.boolean().default(true),
  ml_mode: MlMode,
  fov_deg: z.object({ x: z.number().min(0.5).max(30), y: z.number().min(0.5).max(30) }).strict().default({ x: 4, y: 3 }),
  gimbal_rate_deg_s: z.number().min(1).max(30).default(5),
  pan_rate_deg_s: z.number().min(1).max(30).nullable().default(null),
  tilt_rate_deg_s: z.number().min(1).max(30).nullable().default(null),
  pan_acceleration_deg_s2: z.number().positive().max(1000).default(110),
  tilt_acceleration_deg_s2: z.number().positive().max(1000).default(110),
  // 'median3_roi' (Dark-Horse Step 1): median only inside the detector ROI, and only
  // when the frame shows impulse noise. Existing values keep their exact behaviour.
  preprocess: z.enum(['none', 'median3', 'median3_roi']).default('none'),
  // Dark-Horse Tier 1. Optional without a default, so every existing request and
  // its stored config hash resolve exactly as before (absent = baseline).
  tracker_policy: z.enum(['baseline', 'cgt']).optional(),
  // Every CGT tunable (src/sim/config.ts CGT, snake_case). Absent = PROPOSED default.
  cgt: z.object({
    warm_search: z.enum(['covariance', 'predicted_centre']).optional(),
    cold_search: z.enum(['spiral', 'spiral_cs', 'lawnmower', 'centred', 'greedy']).optional(),
    search_max_passes: z.number().int().min(1).max(20).optional(),
    local_search_s: z.number().min(0).max(60).optional(),
    // Phase 4C experiments (EXPERIMENTAL; absent = unchanged)
    jitter_noise_floor: z.boolean().optional(),
    pull_in: z.enum(['pid', 'ptos', 'ptos_smear', 'ptos_lead']).optional(),
    ptos_linear_deg: z.number().min(0.01).max(2).optional(),
    search_speed_deg_s: z.number().min(0).max(30).optional(),
    // Phase 4D experiments (EXPERIMENTAL; absent = unchanged)
    candidate_hold_frames: z.number().int().min(0).max(30).optional(),
    search_speed_rule: z.enum(['none', 'noise_cap']).optional(),
    jitter_bound_px: z.number().min(0).max(40).optional(),
    gate_margin_px: z.number().min(0).max(40).optional(),
    max_target_rate_deg_s: z.number().min(1).max(60).optional(),
    nis_accept: z.number().min(1).max(100).optional(),
    window: z.number().int().min(5).max(300).optional(),
    r_max_sigma_px: z.number().min(1).max(40).optional(),
    q_scale_max: z.number().min(1).max(256).optional(),
    q_scale_min: z.number().min(0.001).max(1).optional(),
    q_scale_step: z.number().min(1).max(16).optional(),
    q_scale_decay: z.number().min(0.5).max(1).optional(),
    whiteness_max: z.number().min(0).max(1).optional(),
    nis_band_low: z.number().min(0).max(10).optional(),
    nis_band_high: z.number().min(0).max(20).optional(),
    acquire_dwell_s: z.number().min(0).max(2).optional(),
    lock_dwell_s: z.number().min(0).max(2).optional(),
    unlock_dwell_s: z.number().min(0).max(5).optional(),
    reacquire_dwell_s: z.number().min(0).max(2).optional(),
    miss_tolerance_s: z.number().min(0).max(1).optional(),
    miss_tolerance_slack_frames: z.number().min(0).max(1).optional(),
    lock_sigma_k: z.number().min(0).max(5).optional(),
    warm_chi2: z.number().min(1).max(50).optional(),
    warm_timeout_s: z.number().min(0).max(60).optional(),
    warm_trigger_p_in_fov: z.number().min(0).max(1).optional(),
    pitch_fov_fraction: z.number().min(0.1).max(1).optional(),
  }).strict().optional(),
};
const simulationBase = z.object({
  mode: z.literal('simulation').default('simulation'),
  seed: z.number().int().min(0).max(0xffffffff).default(42),
  ...common,
  motion: z.enum(['linear', 'circular', 'figure8', 'random', 'serpentine', 'orbital-arc']).default('figure8'),
  duration_s: z.number().min(1).max(300).default(20),
  fps: z.number().int().min(20).max(60).default(30),
  // Camera raster only. The PS profile declares an independent scene below.
  resolution: z.object({ width: z.number().int().min(128).max(2048), height: z.number().int().min(96).max(2048) }).strict().default({ width: 640, height: 480 }),
  // Rows 9-11: target geometry and start position.
  target: z.object({
    shape: z.enum(['gaussian', 'square', 'circle']).default('gaussian'),
    size_px: z.number().min(5).max(20).default(10),
    initial_deg: z.object({ az: z.number().min(-30).max(30), el: z.number().min(-30).max(30) }).strict().nullable().default(null),
  }).strict().default({ shape: 'gaussian', size_px: 10, initial_deg: null }),
  // Row 25: platform motion, amplitude in image pixels per frame. Linear is the
  // problem statement's mandatory pattern; the others are its optional set.
  platform_motion: z.object({
    pattern: z.enum(['none', 'linear', 'circular', 'random', 'figure8', 'spiral']).default('none'),
    amplitude_px_per_frame: z.number().min(0).max(20).default(0),
  }).strict().default({ pattern: 'none', amplitude_px_per_frame: 0 }),
  noise: noise.default({ type: 'none' }),
  jitter_px_per_frame: z.number().min(0).max(20).default(0),
  // Row 23 has two readings: 'excursion' (existing default: independent +/-J each
  // frame, consecutive steps up to 2J) or 'bounded_step' (|step| <= J and |offset| <= J).
  jitter_semantics: z.enum(['excursion', 'bounded_step']).optional(),
  // Dark-Horse Step-1 perception hardening: square/circle geometry test also accepts
  // the same target smeared by exposure up to this length (px). Absent/0 = strict.
  /** Phase 4C: upper bound raised 40 -> 64 px for the pre-registered B1 sweep (46 px arm); optional, so no existing config changes. */
  detector_smear_tolerance_px: z.number().min(0).max(64).optional(),
  /** Phase 4C EXP-C1: shutter-open fraction of the frame period (renderer exposure smear). Omitted = 0.6. */
  exposure_fraction: z.number().min(0.05).max(1).optional(),
  /** Phase 4C P1: 'physical' renders the full exposure smear (no 24 px clamp). Omitted = legacy clamp. */
  smear_model: z.enum(['clamp24', 'physical']).optional(),
  atmosphere: z.enum(['clear', 'haze', 'fog', 'rain', 'low_light']).default('clear'),
  // Row 24 "user-defined reduction in contrast and brightness": optional overrides
  // of the preset's contrast gain and additive veil (DN). Absent = preset values.
  atmosphere_contrast: z.number().min(0.05).max(1).optional(),
  atmosphere_veil_dn: z.number().min(0).max(80).optional(),
  vibration: z.number().min(0).max(1).default(0),
  turbulence: z.number().min(0).max(1).default(0),
  gust: z.number().min(0).max(1).default(0),
  glint: z.boolean().default(false),
  occlusion: z.object({ start_s: z.number().min(0), duration_s: z.number().positive().max(60) }).strict().optional(),
}).strict();
const checkOcclusion = (c: z.infer<typeof simulationBase>, ctx: z.RefinementCtx) => {
  if (c.occlusion && c.occlusion.start_s + c.occlusion.duration_s > c.duration_s) ctx.addIssue({ code: 'custom', path: ['occlusion'], message: 'Occlusion must fit within run duration' });
};

/** Versioned opt-in contract. Legacy requests resolve exactly as before. */
export const PS26169_ID = 'PS26169_COMPLIANCE' as const;
export const PS26169Schema = simulationBase.extend({
  profile: z.literal(PS26169_ID),
  profile_version: z.literal(1).default(1),
  scene: z.object({
    width_px: z.number().int().min(2000).max(16000).default(2000),
    height_px: z.number().int().min(2000).max(16000).default(2000),
  }).strict().prefault({}),
  camera_type: z.literal('monochrome_fpa').default('monochrome_fpa'),
  camera_initial_position: z.literal('scene_centre').default('scene_centre'),
  fps: z.number().int().min(30).max(60).default(30),
  motion: z.enum(['linear', 'circular', 'figure8', 'random']).default('linear'),
  duration_s: z.number().min(1).max(300).default(60),
  target: z.object({
    count: z.literal(1).default(1),
    shape: z.enum(['square', 'circle']).default('square'),
    size_px: z.number().int().min(5).max(20).default(10),
    // Row 10 "5-20 x 5-20": optional independent height for a rectangular 'square'
    // target; size_px is then the width. Absent = square, exactly as before.
    height_px: z.number().int().min(5).max(20).optional(),
    initial_location: z.discriminatedUnion('mode', [
      z.object({ mode: z.literal('random') }).strict(),
      z.object({ mode: z.literal('position'), x_px: z.number().finite(), y_px: z.number().finite() }).strict(),
    ]).default({ mode: 'random' }),
    // Kept for typed compatibility; PS locations are exclusively scene pixels.
    initial_deg: z.null().default(null),
  }).strict().prefault({}),
  // Phase 4C O1 (PS row 8, optional "multiple targets"): distractor beacons with the target's shape and
  // size, a fixed bearing offset from it and an amplitude factor. `target` stays the DESIGNATED target.
  // Optional without a default: absent = the single target, and every existing config hash is unchanged.
  extra_beacons: z.array(z.object({
    offset_deg: z.object({ az: z.number().min(-12).max(12), el: z.number().min(-12).max(12) }).strict(),
    amplitude: z.number().min(0.05).max(2).default(1),
  }).strict()).min(1).max(4).optional(),
  // OPERATOR INPUT: the screen point the operator clicks on the designated target at t = 0, the click
  // uncertainty, and the declared bound on target screen speed (default DERIVED: the fastest PS motion,
  // random, |v| <= 120 px/s per axis = 170 px/s). Used only to choose the first acquisition.
  designation: z.object({
    mode: z.literal('operator_cue'),
    x_px: z.number().finite(), y_px: z.number().finite(),
    radius_px: z.number().min(1).max(200).default(20),
    max_speed_px_s: z.number().min(0).max(2000).default(170),
    // Phase 4D MB: 'cue_directed' (default) also centres the search on the cue; 'gate_only' = O1.
    acquisition: z.enum(['cue_directed', 'gate_only']).default('cue_directed'),
    // SCORING LABEL only (never passed to the tracker): the beacon the operator means, 0 = `target`,
    // i = extra_beacons[i - 1].
    intended_beacon: z.number().int().min(0).max(4).default(0),
  }).strict().optional(),
  // Phase 4D MB, OPERATOR INPUT: runtime re-designation. At t_s the operator gives a new cue; the tracker
  // releases its track and acquires the beacon at the cue (same rules as the initial designation).
  designation_events: z.array(z.object({
    t_s: z.number().positive().finite(),
    cue_px: z.object({ x_px: z.number().finite(), y_px: z.number().finite() }).strict(),
    radius_px: z.number().min(1).max(200).optional(), // omitted = designation.radius_px
    intended_beacon: z.number().int().min(0).max(4).optional(), // SCORING LABEL only, as above
  }).strict()).min(1).max(20).optional(),
}).strict().superRefine((c, ctx) => {
  checkOcclusion(c, ctx);
  for (const [axis, rate] of [['pan_rate_deg_s', c.pan_rate_deg_s ?? c.gimbal_rate_deg_s], ['tilt_rate_deg_s', c.tilt_rate_deg_s ?? c.gimbal_rate_deg_s]] as const)
    if (rate < 5 || rate > 10) ctx.addIssue({code:'custom',path:[axis],message:'PS pan/tilt rates must be within 5..10 deg/s'});
  if (c.resolution.width > c.scene.width_px || c.resolution.height > c.scene.height_px)
    ctx.addIssue({ code: 'custom', path: ['resolution'], message: 'Camera raster must fit inside the scene' });
  if (c.target.height_px !== undefined && c.target.shape !== 'square')
    ctx.addIssue({ code: 'custom', path: ['target', 'height_px'], message: 'Independent height applies to the square (rectangular) target only' });
  const p = c.target.initial_location, half = (Math.max(c.target.size_px, c.target.height_px ?? 0) - 1) / 2;
  if (p.mode === 'position' && (p.x_px < half || p.x_px > c.scene.width_px - 1 - half || p.y_px < half || p.y_px > c.scene.height_px - 1 - half))
    ctx.addIssue({ code: 'custom', path: ['target', 'initial_location'], message: 'Target centre must leave room for its full configured extent inside the scene' });
  const d = c.designation, off = (p: { x_px: number; y_px: number }) => p.x_px < 0 || p.x_px > c.scene.width_px - 1 || p.y_px < 0 || p.y_px > c.scene.height_px - 1;
  const beacons = 1 + (c.extra_beacons?.length ?? 0);
  if (d && off(d)) ctx.addIssue({ code: 'custom', path: ['designation'], message: 'The operator cue must lie on the screen' });
  if (d && d.intended_beacon >= beacons) ctx.addIssue({ code: 'custom', path: ['designation', 'intended_beacon'], message: 'No such beacon' });
  (c.designation_events ?? []).forEach((e, i, all) => {
    const path = ['designation_events', i];
    if (!d) ctx.addIssue({ code: 'custom', path, message: 'Re-designation needs an initial designation' });
    if (off(e.cue_px)) ctx.addIssue({ code: 'custom', path, message: 'The operator cue must lie on the screen' });
    if (e.t_s >= c.duration_s || (i > 0 && e.t_s <= all[i - 1].t_s)) ctx.addIssue({ code: 'custom', path, message: 'Events must be in time order within the run' });
    if ((e.intended_beacon ?? 0) >= beacons) ctx.addIssue({ code: 'custom', path, message: 'No such beacon' });
  });
});
export const SimulationSchema = z.union([PS26169Schema, simulationBase.superRefine(checkOcclusion)]);
export const VideoSchema = z.object({ mode: z.literal('video'), ...common,
  beacon_geometry: z.object({shape:z.enum(['square','circle']),size_px:z.number().int().min(5).max(20)}).strict().nullable().default(null),
  target_profile: z.enum(['legacy', 'green_laser']).default('legacy'),
  green: z.object({
    hue_min: z.number().min(0).max(360).default(75),
    hue_max: z.number().min(0).max(360).default(165),
    saturation_min: z.number().min(0).max(1).default(0.18),
    dominance_min: z.number().min(0).max(255).default(18),
    contrast_min: z.number().min(0).max(255).default(10),
    core_min_area: z.number().int().min(1).max(100).default(GREEN_DEFAULTS.core_min_area),
    core_max_area_fraction: z.number().min(.00001).max(.2).default(GREEN_DEFAULTS.core_max_area_fraction),
    component_max_area_fraction: z.number().min(.01).max(.8).default(GREEN_DEFAULTS.component_max_area_fraction),
    core_max_aspect: z.number().min(1).max(40).default(GREEN_DEFAULTS.core_max_aspect),
    core_min_compactness: z.number().min(.01).max(1).default(GREEN_DEFAULTS.core_min_compactness),
    core_fraction: z.number().min(.5).max(.98).default(GREEN_DEFAULTS.core_fraction),
    acquire_snr_db: z.number().min(6).max(40).default(GREEN_DEFAULTS.acquire_snr_db),
    track_snr_db: z.number().min(4).max(40).default(GREEN_DEFAULTS.track_snr_db),
    evidence_min: z.number().min(.4).max(1).default(GREEN_DEFAULTS.evidence_min),
    recovery_frames: z.number().int().min(3).max(30).default(GREEN_DEFAULTS.recovery_frames),
    association_radius_fraction: z.number().min(.01).max(.4).default(GREEN_DEFAULTS.association_radius_fraction),
    // 0 keeps the recorded-footage scoring exactly as before; see GreenOptions.
    chroma_core_dominance: z.number().min(0).max(255).default(GREEN_DEFAULTS.chroma_core_dominance),
  }).strict().default(GREEN_DEFAULTS),
}).strict().refine(c => c.green.hue_min < c.green.hue_max, { message: 'Green hue_min must be below hue_max', path: ['green'] });
export const LiveCameraSchema = z.object({
  ...VideoSchema.shape,
  mode: z.literal('live_camera'),
  ml_mode: z.literal('off').default('off'),
  target_profile: z.enum(['legacy', 'green_laser']).default('green_laser'),
  device_index: z.number().int().min(0).max(64),
  resolution: z.object({ width: z.literal(640), height: z.literal(480) }).strict().default({ width: 640, height: 480 }),
  fps: z.literal(30).default(30),
  duration_s: z.number().int().min(1).max(300).default(120),
}).strict().refine(c => c.green.hue_min < c.green.hue_max, { message: 'Green hue_min must be below hue_max', path: ['green'] });
export const RunSchema = z.union([SimulationSchema, VideoSchema, LiveCameraSchema]);
export type SimulationConfig = z.infer<typeof SimulationSchema>;
export type VideoConfig = z.infer<typeof VideoSchema>;
export type RunConfig = z.infer<typeof RunSchema>;
export type RunStatus = 'CREATED' | 'QUEUED' | 'RUNNING' | 'COMPLETED' | 'FAILED' | 'STOPPED';
export const terminal = (s: RunStatus) => ['COMPLETED', 'FAILED', 'STOPPED'].includes(s);
export class ApiError extends Error {
  constructor(readonly statusCode: number, readonly code: string, message: string) { super(message); }
}
export const BENCHMARKS = [
  { id: 'figure8-clear', label: 'Figure-8 / clear', config: { motion: 'figure8' } },
  { id: 'circular-clear', label: 'Circular / clear', config: { motion: 'circular' } },
  { id: 'gaussian', label: 'Gaussian sigma 2 DN', config: { noise: { type: 'gaussian', sigma: 2 } } },
  { id: 'salt-pepper', label: '10% impulse noise + median preprocessing', config: { noise: { type: 'salt_pepper', probability: 0.1 }, preprocess: 'median3' } },
  { id: 'poisson', label: 'Poisson shot noise', config: { noise: { type: 'poisson', photons_per_dn: 2 } } },
  { id: 'reacquisition', label: '1 second dropout / reacquisition', config: { occlusion: { start_s: 4, duration_s: 1 } } },
  { id: 'haze', label: 'Haze', config: { atmosphere: 'haze' } },
] as const;

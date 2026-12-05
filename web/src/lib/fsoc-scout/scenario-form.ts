/** Pure GUI-to-configuration adapter; validation remains on the server. */
export type NoiseType = "none" | "gaussian" | "salt_pepper" | "poisson";

export interface FormState {
  profile: "legacy" | "PS26169_COMPLIANCE";
  sceneW:number; sceneH:number; targetX:number; targetY:number; panAccel:number; tiltAccel:number;
  motion: string;
  duration_s: number;
  noise: NoiseType;
  strength: number;
  jitter_px_per_frame: number;
  atmosphere: string;
  preprocess: "none" | "median3" | "median3_roi";
  /* Dark-Horse: tracker policy and Step-1 perception hardening (defaults = previous behaviour). */
  trackerPolicy: "baseline" | "cgt";
  /** CGT only (T1-C+): cold-start search. "spiral" = the Tier-1 search; "hybrid_lawnmower" =
   *  FOV-aware lawnmower at cold start, existing spiral around the loss point after a loss. */
  searchPlanner: "spiral" | "hybrid_lawnmower" | "lawnmower";
  smearTolerancePx: number;
  /** "derived": detector smear tolerance from the configured slew (derivedSmearPx); "manual": smearTolerancePx. */
  smearMode: "derived" | "manual";
  noise2: NoiseType;
  strength2: number;
  gimbal_rate_deg_s: number;
  fovX: number;
  fovY: number;
  seed: number;
  realtime: boolean;
  /* SIH26169 parameters that the backend already accepted but the GUI did not expose. */
  resW: number;
  resH: number;
  fps: number;
  panRate: number;
  tiltRate: number;
  targetShape: "gaussian" | "square" | "circle";
  targetSize: number;
  targetInit: "default" | "custom";
  targetInitAz: number;
  targetInitEl: number;
  platformPattern: string;
  platformAmp: number;
  vibration: number;
  turbulence: number;
  gust: number;
  glint: boolean;
  occlusionStart: number;
  occlusionDuration: number;
}

export const CLEAN: FormState = {
  profile:"legacy",sceneW:2000,sceneH:2000,targetX:999.5,targetY:999.5,panAccel:110,tiltAccel:110,
  motion: "figure8",
  duration_s: 20,
  noise: "none",
  strength: 2,
  jitter_px_per_frame: 0,
  atmosphere: "clear",
  preprocess: "none",
  trackerPolicy: "baseline",
  searchPlanner: "spiral",
  smearTolerancePx: 0,
  smearMode: "manual",
  noise2: "none",
  strength2: 2,
  gimbal_rate_deg_s: 5,
  fovX: 4,
  fovY: 3,
  seed: 42,
  realtime: true,
  resW: 640,
  resH: 480,
  fps: 30,
  panRate: 0,
  tiltRate: 0,
  targetShape: "gaussian",
  targetSize: 10,
  targetInit: "default",
  targetInitAz: 0,
  targetInitEl: 0,
  platformPattern: "none",
  platformAmp: 0,
  vibration: 0,
  turbulence: 0,
  gust: 0,
  glint: false,
  occlusionStart: 0,
  occlusionDuration: 0,
};

/** Mirrors the backend's `SimulationSchema` discriminated noise union. */
export function toConfig(f: FormState) {
  const stage = (kind: NoiseType, strength: number) =>
    kind === "none"
      ? { type: "none" }
      : kind === "gaussian"
        ? { type: "gaussian", sigma: strength }
        : kind === "salt_pepper"
          ? { type: "salt_pepper", probability: strength }
          : { type: "poisson", photons_per_dn: strength };
  // One stage stays a bare object so existing configurations are unchanged;
  // a second selection composes an ordered list, per PS row 21.
  const noise =
    f.noise2 === "none"
      ? stage(f.noise, f.strength)
      : [stage(f.noise, f.strength), stage(f.noise2, f.strength2)].filter(
          (n) => n.type !== "none",
        );
  return {
    mode: "simulation",
    ...(f.profile === "PS26169_COMPLIANCE" ? {profile:f.profile,scene:{width_px:f.sceneW,height_px:f.sceneH}} : {}),
    motion: f.motion,
    duration_s: f.duration_s,
    seed: f.seed,
    realtime: f.realtime,
    noise,
    jitter_px_per_frame: f.jitter_px_per_frame,
    fov_deg: { x: f.fovX, y: f.fovY },
    gimbal_rate_deg_s: f.gimbal_rate_deg_s,
    atmosphere: f.atmosphere,
    preprocess: f.preprocess,
    resolution: { width: f.resW, height: f.resH },
    fps: f.fps,
    // 0 means "follow the single gimbal rate", which is what the backend null does.
    pan_rate_deg_s: f.panRate > 0 ? f.panRate : null,
    tilt_rate_deg_s: f.tiltRate > 0 ? f.tiltRate : null,
    pan_acceleration_deg_s2:f.panAccel, tilt_acceleration_deg_s2:f.tiltAccel,
    target: f.profile === "PS26169_COMPLIANCE" ? {count:1,shape:f.targetShape,size_px:f.targetSize,initial_location:f.targetInit==="custom"?{mode:"position",x_px:f.targetX,y_px:f.targetY}:{mode:"random"}} : {
      shape: f.targetShape,
      size_px: f.targetSize,
      initial_deg: f.targetInit === "custom" ? { az: f.targetInitAz, el: f.targetInitEl } : null,
    },
    platform_motion: { pattern: f.platformPattern, amplitude_px_per_frame: f.platformAmp },
    vibration: f.vibration,
    turbulence: f.turbulence,
    gust: f.gust,
    glint: f.glint,
    ...(f.occlusionDuration > 0
      ? { occlusion: { start_s: f.occlusionStart, duration_s: f.occlusionDuration } }
      : {}),
    // The verifier has no trained artifact, so the backend refuses anything else.
    ml_mode: "off",
    // Only emitted when changed, so previous configurations (and hashes) are unchanged.
    ...(f.trackerPolicy === "cgt" ? { tracker_policy: "cgt" } : {}),
    ...(f.trackerPolicy === "cgt" && f.searchPlanner === "hybrid_lawnmower" ? { cgt: { cold_search: "lawnmower", local_search_s: 6.95 } } : {}),
    ...(f.trackerPolicy === "cgt" && f.searchPlanner === "lawnmower" ? { cgt: { cold_search: "lawnmower" } } : {}),
    ...(f.smearMode === "derived" ? { detector_smear_tolerance_px: derivedSmearPx(f) } : f.smearTolerancePx > 0 ? { detector_smear_tolerance_px: f.smearTolerancePx } : {}),
  };
}

/**
 * Phase 4A acquisition A/B (docs/phase4a/acquisition-ab/AB_RESULTS.md, pre-registered rule): the derived smear
 * tolerance and the lawnmower cold search were promoted as the PS form defaults. The API schema defaults are
 * unchanged (strict gate, spiral) so every stored campaign and golden run stays reproducible.
 * Derived = ceil(0.6 * (slew + 1.1 deg/s) * (px per deg) / fps) + 2 px: 0.6 = the renderer's exposure fraction,
 * 1.1 deg/s = the fastest PS target motion, 2 px = the gate's boundary allowance. 22 px at 5 deg/s, 38 px at 10.
 */
export function derivedSmearPx(f: Pick<FormState, "gimbal_rate_deg_s" | "panRate" | "tiltRate" | "resW" | "fovX" | "fps">) {
  const slew = Math.max(f.panRate > 0 ? f.panRate : f.gimbal_rate_deg_s, f.tiltRate > 0 ? f.tiltRate : f.gimbal_rate_deg_s);
  return Math.min(40, Math.ceil(0.6 * (slew + 1.1) * (f.resW / f.fovX) / f.fps) + 2);
}
export const PS_FORM:FormState={...CLEAN,profile:"PS26169_COMPLIANCE",motion:"linear",duration_s:60,targetShape:"square",smearMode:"derived",searchPlanner:"lawnmower"};

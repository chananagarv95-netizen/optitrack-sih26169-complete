/**
 * SIH26169 row 25. `amplitude_px_per_frame` is the peak per-frame image
 * displacement; the excursion that produces it at a fixed 0.5 Hz platform
 * frequency is derived from it, so the configured number means what the problem
 * statement says it means rather than being an arbitrary excursion.
 */
export function platformOffset(pattern: string, amplitudePxPerFrame: number, fps: number, frame: number, rng: () => number, walk: { u: number; v: number }) {
  if (pattern === 'none' || amplitudePxPerFrame <= 0) return { u: 0, v: 0 };
  const hz = 0.5, peak = amplitudePxPerFrame * fps / (2 * Math.PI * hz), theta = 2 * Math.PI * hz * frame / fps;
  switch (pattern) {
    case 'linear': return { u: peak * Math.sin(theta), v: 0 };
    case 'circular': return { u: peak * Math.cos(theta), v: peak * Math.sin(theta) };
    case 'figure8': return { u: peak * Math.sin(theta), v: peak * Math.sin(2 * theta) / 2 };
    case 'spiral': { const grow = Math.min(1, frame / Math.max(1, fps * 10)); return { u: peak * grow * Math.cos(theta * 2), v: peak * grow * Math.sin(theta * 2) }; }
    case 'random': {
      walk.u = Math.max(-peak, Math.min(peak, walk.u + (rng() - 0.5) * 2 * amplitudePxPerFrame));
      walk.v = Math.max(-peak, Math.min(peak, walk.v + (rng() - 0.5) * 2 * amplitudePxPerFrame));
      return { u: walk.u, v: walk.v };
    }
    default: return { u: 0, v: 0 };
  }
}


/** Evidence only. Offsets are equivalent boresight pixels before pinhole
 * conversion; independent jitter is an excursion, not a consecutive-step cap. */
export const DISTURBANCE_SEMANTICS = {
  order: ['platform+jitter+vibration+gust -> camera pointing', 'AoA -> apparent target bearing', 'shape/PSF/smear/scintillation/occlusion/glint/read-noise -> pixels', 'finite scene clipping', 'atmosphere -> ordered selected noise -> rain streaks -> median'],
  platform: 'linear = horizontal sinusoidal displacement along a straight axis at 0.5Hz; amplitude parameter bounds consecutive offset increments for linear/circular/figure8/random. Optional spiral historically rotates twice as fast and can exceed this nominal bound; not PS-certified.',
  jitter: 'Independent uniform per-axis excursion in [-J,+J] equivalent boresight pixels each frame; consecutive differences can approach 2J. This is not a per-frame random walk.',
  atmosphere: 'Fixed presets: clear contrast1/veil0, haze .75/15, fog .4/35, rain .7/8, low_light .3/0; DN units; rain adds dark streaks.',
  noise: 'Intrinsic read noise sigma3.2DN before selected stages; Gaussian selected sigma0..20DN; salt/pepper independent pixels; Poisson photons/DN. Ordered composition before optional median3.',
  occlusion: 'Only beacon flux removed; background/noise/distractors remain. Worker schedules against pre-step source clock, preserved from baseline.',
  distractor: 'Optional broad Gaussian glint enters pixel synthesis; never supplied directly to detector.',
  gust: 'Seeded transient base-angle kicks with exponential 0.75s decay; same image-formation seam as vibration.',
  turbulence: 'Existing seeded OU AoA wander, broadened Gaussian PSF and log-normal amplitude fluctuations; geometric targets retain their shape; no phase screen.',
  // Phase 3: explicit parameter meaning and unit for every disturbance (src/sim/disturbances.ts,
  // src/sim/imageSynth.ts). PS IFOV = 4 deg / 640 px = 0.00625 deg/px.
  units: {
    noise: 'gaussian.sigma DN (8-bit grey levels, 0-20; PS row 22 "20 pixels" read as 20 DN); salt_pepper.probability = fraction of all pixels set to 0 or 255 (0-0.3); poisson.photons_per_dn photo-electrons per DN (0.1-10, shot sigma = sqrt(I/q) DN); intrinsic read noise 3.2 DN always added first',
    jitter_px_per_frame: 'equivalent boresight image offset per axis, px (0-20); excursion: uniform in [-J,+J] each frame; bounded_step: |step| <= J and |offset| <= J',
    platform_motion: 'amplitude_px_per_frame = peak per-frame image displacement, px (0-20); fixed 0.5 Hz; pattern none|linear|circular|figure8|random|spiral; default pattern none',
    vibration: 'level 0-1, dimensionless; 4 modal sinusoids 7.3/13.9/22.7/41.1 Hz, relative 1/.55/.32/.15, peak 0.075 deg x level on the main mode (= 12 px x level at the PS IFOV), elevation x0.78, plus OU noise sigma 0.0375 deg x level, tau 0.045 s; base motion, invisible to the encoders',
    turbulence: 'level 0-1, dimensionless; angle-of-arrival OU sigma 0.05 deg x level (= 8 px x level at the PS IFOV), tau 0.28 s; log-normal scintillation sigma_chi 0.42 x level, tau 0.12 s; Gaussian-PSF broadening (gaussian targets only); ALSO scales read noise by (1 + 0.5 x level)',
    gust: 'level 0-1, dimensionless; kicks of up to +/-0.55 deg x level (azimuth; elevation x0.7) at random 2.5-7.5 s intervals after 3.5 s, exponential decay tau 0.75 s',
    atmosphere: 'preset clear|haze|fog|rain|low_light, or atmosphere_contrast (multiplicative gain on every pixel, 0.05-1: reduces contrast and brightness together) + atmosphere_veil_dn (additive DN, 0-80); rain adds 15 dark streaks per frame',
    blur: 'motion smear: flux spread over eta x the per-frame image displacement of the beacon (camera slew, target motion, jitter and platform motion together), rendered as up to 7 flux-split beacon copies along the smear vector; eta = exposure_fraction, default 0.6. Phase 4C P1: smear_model = physical removes the legacy 24 px clamp (128 px numerical guard only); the default (clamp24) keeps the legacy clamp so stored campaigns reproduce. Pan and tilt are rate-limited separately, so a diagonal slew moves at up to sqrt(2) x the per-axis limit. detector_smear_tolerance_px (0-64) is the DETECTOR acceptance, not the rendered blur',
    occlusion: 'start_s and duration_s, seconds; beacon flux removed',
    glint: 'boolean; broad Gaussian distractor',
  },
  truth_boundary: 'Disturbance truth is for rendering and evidence only; detector/estimator/controller consume pixels and actuator feedback.'
} as const;

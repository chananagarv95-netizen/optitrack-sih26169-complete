/**
 * Golden per-frame hashes of the PRE-Dark-Horse engine, for the "baseline policy
 * is bit-identical" regression test.
 *
 *   node scripts/fsoc-darkhorse-golden.mjs <compiled-backend-dir> <out.json>   # write goldens
 *   (the check suite recomputes with the current engine and compares)
 *
 * The loop below is the pre-refactor worker simulation loop, verbatim in
 * behaviour, so goldens can be produced from the baseline commit's .backend.
 */
import { createRequire } from 'node:module';
import { createHash } from 'node:crypto';
import { writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

export const GOLDEN_CONFIGS = [
  { profile: 'PS26169_COMPLIANCE', duration_s: 6, realtime: false, seed: 7, motion: 'linear' },
  { profile: 'PS26169_COMPLIANCE', duration_s: 6, realtime: false, seed: 8, motion: 'figure8', jitter_px_per_frame: 10, noise: { type: 'gaussian', sigma: 8 } },
  { profile: 'PS26169_COMPLIANCE', duration_s: 6, realtime: false, seed: 9, motion: 'random', occlusion: { start_s: 2, duration_s: 1 }, atmosphere: 'haze', platform_motion: { pattern: 'linear', amplitude_px_per_frame: 10 } },
  { profile: 'PS26169_COMPLIANCE', duration_s: 4, realtime: false, seed: 10, motion: 'circular', noise: { type: 'salt_pepper', probability: 0.1 }, preprocess: 'median3' },
  { mode: 'simulation', duration_s: 4, realtime: false, seed: 42, motion: 'figure8', jitter_px_per_frame: 5 },
];

/** Non-timing projection of a frame (detection latency and fps are timing). */
export const project = f => [f.seq, f.t, f.track.state, f.detection ? [f.detection.u, f.detection.v, f.detection.snrDb, f.detection.areaPx, f.detection.nCandidates] : null,
  [f.estimate.azErr_mdeg, f.estimate.elErr_mdeg, f.estimate.sigma_mdeg, f.estimate.nis, f.estimate.coasting], [f.camera.az_mdeg, f.camera.el_mdeg],
  [f.truth.u, f.truth.v, f.truth.visible], [f.control.azCmdRate_mdeg, f.control.elCmdRate_mdeg], f.track.totalErr_mdeg];

export function legacyRun(backend, raw) {
  const require = createRequire(import.meta.url), L = p => require(resolve(backend, p + '.js'));
  const { TrackingEngine } = L('sim/engine'), { makeRng } = L('sim/mathx'), { PixelPipeline } = L('backend/pixels');
  const { platformOffset } = L('backend/disturbance-contract'), { SimulationSchema } = L('backend/schema');
  const c = SimulationSchema.parse(raw), ps = 'profile' in c ? c : null;
  const pipeline = new PixelPipeline(c), jitter = makeRng(c.seed ^ 0xaade), platformRng = makeRng(c.seed ^ 0x9e3d), walk = { u: 0, v: 0 };
  let platformFrame = 0;
  const engine = new TrackingEngine({
    width: c.resolution.width, height: c.resolution.height, fovX: c.fov_deg.x, fovY: c.fov_deg.y, maxRate: c.gimbal_rate_deg_s,
    maxAzRate: c.pan_rate_deg_s ?? c.gimbal_rate_deg_s, maxElRate: c.tilt_rate_deg_s ?? c.gimbal_rate_deg_s,
    maxAzAccel: c.pan_acceleration_deg_s2, maxElAccel: c.tilt_acceleration_deg_s2, seed: c.seed, targetShape: c.target.shape, targetSizePx: c.target.size_px,
    ...(ps ? { scene: ps.scene, sceneMotion: ps.motion, sceneInitialLocation: ps.target.initial_location } : {}),
    processPixels: (g, w, h) => pipeline.process(g, w, h),
    cameraJitter: () => {
      const platform = platformOffset(c.platform_motion.pattern, c.platform_motion.amplitude_px_per_frame, c.fps, platformFrame++, platformRng, walk);
      const ju = (jitter() - 0.5) * 2 * c.jitter_px_per_frame, jv = (jitter() - 0.5) * 2 * c.jitter_px_per_frame;
      return { az: Math.atan((ju + platform.u) / engine.camera.focal) * 180 / Math.PI, el: Math.atan((jv + platform.v) / engine.camera.focalY) * 180 / Math.PI };
    },
  });
  const trajectories = { linear: 'linear-pass', random: 'evasive', circular: 'circular', figure8: 'figure8', serpentine: 'serpentine', 'orbital-arc': 'orbital-arc' };
  const randomStart = { az: -0.3 * c.fov_deg.x / 2, el: -0.2 * c.fov_deg.y / 2 };
  engine.reset(trajectories[c.motion], c.seed, c.target.initial_deg ?? (c.motion === 'random' ? randomStart : undefined));
  engine.setDisturbance({ vibration: c.vibration, turbulence: c.turbulence, gust: c.gust, glint: c.glint });
  engine.start();
  const steps = Math.round(c.duration_s * c.fps), dt = 1 / c.fps, frames = [];
  for (let i = 0; i < steps; i++) {
    engine.setDisturbance({ occlusion: !!c.occlusion && engine.t >= c.occlusion.start_s && engine.t < c.occlusion.start_s + c.occlusion.duration_s });
    frames.push(project(engine.step(dt)));
  }
  return createHash('sha256').update(JSON.stringify(frames)).digest('hex');
}

if (import.meta.filename === resolve(process.argv[1] ?? '')) {
  const [backend, out] = process.argv.slice(2);
  const goldens = GOLDEN_CONFIGS.map(config => ({ config, sha256: legacyRun(resolve(backend), config) }));
  writeFileSync(out, JSON.stringify({ source_backend: resolve(backend), note: 'Pre-Dark-Horse engine (baseline commit 4e1a35f), legacy worker loop', goldens }, null, 2) + '\n');
  console.log(goldens.map(g => g.sha256.slice(0, 16)).join(' '));
}

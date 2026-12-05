/**
 * B2 pre-condition: with cgt.miss_tolerance_slack_frames = 0.5 the SIMULATION (constant dt)
 * must make bit-identical per-frame decisions to the default (0), at 30 and 60 fps, so the
 * intended frame-count behaviour (2 misses kept, 3 dropped at 30 Hz) is preserved.
 * Uses the golden projection of scripts/fsoc-darkhorse-golden.mjs.   node scripts/phase4a/misstol-sim-identity.mjs
 */
import { createRequire } from 'node:module';
import { createHash } from 'node:crypto';
import { resolve } from 'node:path';
import { project } from '../fsoc-darkhorse-golden.mjs';
const L = p => createRequire(import.meta.url)(resolve(import.meta.dirname, '../../.backend', p));
const { createSimulationRun } = L('backend/sim-run.js'), { SimulationSchema } = L('backend/schema.js');
const configs = [];
for (const fps of [30, 60]) for (const motion of ['linear', 'circular', 'figure8', 'random']) for (const extra of [
  { occlusion: { start_s: 3, duration_s: 0.05 } }, { occlusion: { start_s: 3, duration_s: 0.1 } }, { jitter_px_per_frame: 10 },
  { noise: [{ type: 'gaussian', sigma: 20 }, { type: 'salt_pepper', probability: 0.1 }], preprocess: 'median3_roi', jitter_px_per_frame: 20, platform_motion: { pattern: 'linear', amplitude_px_per_frame: 20 }, occlusion: { start_s: 4, duration_s: 1 } },
]) configs.push({ profile: 'PS26169_COMPLIANCE', duration_s: 8, realtime: false, seed: 4100 + configs.length, fps, motion, tracker_policy: 'cgt', detector_smear_tolerance_px: 24, target: { initial_location: { mode: 'position', x_px: 1000, y_px: 1000 } }, ...extra });
const hash = c => { const r = createSimulationRun(SimulationSchema.parse(c)); const h = createHash('sha256'); let drops = 0, prev = null;
  for (let i = 0; i < r.steps; i++) { const { frame } = r.step(); h.update(JSON.stringify(project(frame))); if (prev === 'TRACKING' && frame.track.state !== 'TRACKING') drops++; prev = frame.track.state; }
  return { sha: h.digest('hex'), drops }; };
let same = 0;
for (const c of configs) {
  const a = hash(c), b = hash({ ...c, cgt: { miss_tolerance_slack_frames: 0.5 } });
  if (a.sha === b.sha) same++; else console.log('DIFFERENT', JSON.stringify({ fps: c.fps, motion: c.motion, occlusion: c.occlusion, jitter: c.jitter_px_per_frame }));
}
console.log(`misstol-sim-identity: ${same}/${configs.length} configs bit-identical with slack 0.5 vs 0 (30 and 60 fps, CGT)`);
process.exitCode = same === configs.length ? 0 : 1;

/**
 * Profile where per-frame time goes in a PS simulation run (default: the confirm-v2
 * "combined/linear/max" cell, seed 50000, both arms). Wraps, never changes, the stages:
 *   pixels   = PixelPipeline.process (atmosphere + selected noise + optional full median3)
 *   median   = BeaconDetector.medianRoi (detector ROI median, 'median3_roi')
 *   detect   = BeaconDetector.detect minus medianRoi
 *   engine   = the whole TrackingEngine.step (render + pixels + detect + estimate + control)
 *   render   = engine - pixels - detect (scene/image synthesis, estimator, controller, bookkeeping)
 * Reported FPS = frames / sum(engine) — the same quantity the campaign's processing FPS
 * measures (src/backend/sim-run.ts times engine.step).
 *   node scripts/phase3/profile-sim-fps.mjs [backendDir] [cellId] [seed]
 */
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
const ROOT = resolve(import.meta.dirname, '../..');
const backend = resolve(ROOT, process.argv[2] ?? '.backend'), cellId = process.argv[3] ?? 'combined/linear/max', seed = Number(process.argv[4] ?? 50000);
const R = createRequire(import.meta.url), L = p => R(resolve(backend, p));
const { createSimulationRun } = L('backend/sim-run.js');
const schema = L('backend/schema.js'), det = L('sim/detector.js'), px = L('backend/pixels.js');
const cell = JSON.parse(readFileSync(resolve(ROOT, 'docs/darkhorse-tier1/campaign/confirm-v2/plan.json'), 'utf8')).cells.find(c => c.id === cellId);
const T = { pixels: 0, median: 0, detect: 0, engine: 0 };
const wrap = (proto, name, key) => { const f = proto[name]; proto[name] = function (...a) { const t = performance.now(); try { return f.apply(this, a); } finally { T[key] += performance.now() - t; } }; };
wrap(px.PixelPipeline.prototype, 'process', 'pixels');
wrap(det.BeaconDetector.prototype, 'medianRoi', 'median');
wrap(det.BeaconDetector.prototype, 'detect', 'detect');
for (const arm of cell.arms) {
  for (const k in T) T[k] = 0;
  const cfg = schema.SimulationSchema.parse({ ...cell.config, ...arm.patch, seed });
  const run = createSimulationRun(cfg);
  let frames = 0;
  for (let i = 0; i < run.steps; i++) { const t = performance.now(); run.step(); T.engine += performance.now() - t; frames++; }
  const detectOnly = T.detect - T.median, render = T.engine - T.pixels - T.detect;
  const ms = v => (v / frames).toFixed(2);
  console.log(`${cellId} seed ${seed} arm ${arm.arm}: ${frames} frames, ${(1000 * frames / T.engine).toFixed(1)} FPS (engine.step)`);
  console.log(`  per frame ms: engine ${ms(T.engine)} = pixels ${ms(T.pixels)} + detector median ${ms(T.median)} + detector rest ${ms(detectOnly)} + render/estimate/control ${ms(render)}`);
}

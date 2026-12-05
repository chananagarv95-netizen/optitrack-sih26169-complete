/**
 * Phase 4D feasibility engine — predictions for a campaign grid (expanded exactly as scripts/fsoc-darkhorse-campaign.mjs
 * does), BEFORE the campaign runs.
 *   node research/acquisition-feasibility/predict.mjs specs   <grid.json> <seedSet> <specs.json>
 *   node research/acquisition-feasibility/paths.mjs <specs.json> <cacheDir> [k/K]            (geometry, parallel)
 *   node research/acquisition-feasibility/predict.mjs predict <grid.json> <seedSet> <cacheDir> <calibration.json> <out.json> [k/K]
 * out.json: one record per planned run {cell, seed, arm, tVis, pLockT, pLock15, rmst, pConfBy, medConf, label, ...}.
 */
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join } from 'node:path';
import { predictRun } from './engine.mjs';
import { recordRun } from './geometry.mjs';

const merge = (a, b) => { const o = { ...a }; for (const [k, v] of Object.entries(b)) o[k] = v && typeof v === 'object' && !Array.isArray(v) && a[k] && typeof a[k] === 'object' && !Array.isArray(a[k]) ? merge(a[k], v) : v; return o; };
const h = x => createHash('sha256').update(JSON.stringify(x)).digest('hex').slice(0, 16);
export function expand(grid, seedSet) {
  const set = grid.seed_sets[seedSet], runs = [];
  for (const st of grid.strata) {
    const n = set.count[st.name] ?? set.count.default, seeds = Array.from({ length: n }, (_, i) => set.start + i);
    const arms = grid.arms[st.name] ?? grid.arms.default;
    for (const motion of st.motions) for (const cs of st.cases) {
      const cell = `${st.name}/${motion}/${cs.id}`, config = merge(merge(grid.base, { motion }), cs.patch);
      for (const seed of seeds) for (const [arm, patch] of arms) runs.push({ cell, seed, arm, config: merge(merge(config, patch), { seed }) });
    }
  }
  return runs;
}
const disturbed = c => (c.jitter_px_per_frame ?? 0) > 0 || (c.platform_motion?.amplitude_px_per_frame ?? 0) > 0 || (c.vibration ?? 0) > 0;
export const camKey = c => {
  const { seed, motion, noise, ...rest } = c;
  return h({ ...rest, ...(c.cgt?.search_speed_rule ? { noise } : {}), ...(disturbed(c) ? { seed } : {}) });
};
export const tgtKey = c => h({ seed: c.seed, motion: c.motion, target: c.target ?? null, scene: c.scene ?? null, fov: c.fov_deg ?? null, res: c.resolution ?? null, fps: c.fps ?? null, dur: c.duration_s });
const sigmaOf = c => (Array.isArray(c.noise) ? c.noise : c.noise ? [c.noise] : []).filter(n => n.type === 'gaussian').reduce((a, n) => a + n.sigma, 0);

const [mode, gridFile, seedSet, ...rest] = process.argv.slice(2);
if (mode) {
  const grid = JSON.parse(readFileSync(gridFile, 'utf8')), runs = expand(grid, seedSet);
  if (mode === 'specs') {
    const cam = new Map(), tgt = new Map();
    for (const r of runs) { cam.set(camKey(r.config), r.config); tgt.set(tgtKey(r.config), r.config); }
    writeFileSync(rest[0], JSON.stringify({ camera: [...cam].map(([key, config]) => ({ key, config })), target: [...tgt].map(([key, config]) => ({ key, config })) }));
    console.log(`specs: ${runs.length} runs -> ${cam.size} camera paths, ${tgt.size} target paths`);
  } else if (mode === 'predict') {
    const [cache, calFile, out, shardArg = '0/1'] = rest, [k, K] = shardArg.split('/').map(Number);
    const cal = JSON.parse(readFileSync(calFile, 'utf8')), load = f => JSON.parse(readFileSync(join(cache, f), 'utf8'));
    const camera = recordRun({ ...runs[0].config, duration_s: 1 }).camera;   // the engine camera for this grid's optics
    const recs = [];
    runs.forEach((r, i) => {
      if (i % K !== k) return;
      const cp = load(`cam-${camKey(r.config)}.json`), tp = load(`tgt-${tgtKey(r.config)}.json`);
      const camPath = cp.frames.map(([t, camAz, camEl]) => ({ t, camAz, camEl })), tgtPath = tp.frames.map(([t, tgtAz, tgtEl]) => ({ t, tgtAz, tgtEl }));
      const c = r.config, p = predictRun({ camPath, tgtPath, camera, eta: cp.eta, sigma: sigmaOf(c), L: c.detector_smear_tolerance_px ?? 0, slew: c.gimbal_rate_deg_s ?? 5,
        pull: c.cgt?.pull_in ?? 'pid', hold: c.cgt?.candidate_hold_frames ?? 0, cal, seed: r.seed * 31 + i });
      recs.push({ cell: r.cell, seed: r.seed, arm: r.arm, ...p });
    });
    writeFileSync(out, JSON.stringify(recs));
    console.log(`predict shard ${k}/${K}: ${recs.length} runs -> ${out}`);
  }
}

/**
 * Build and cache the geometry inputs for a set of runs: one occluded camera-path run per search configuration and
 * one occluded target-path run per (seed, motion). Cached as compact JSON (camAz/camEl/tgtAz/tgtEl per frame).
 *   node research/acquisition-feasibility/paths.mjs <specs.json> <cacheDir> [shard/shards]
 * specs.json: { camera: [{key, config}], target: [{key, config}] }   (config = a full simulation config)
 */
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { recordRun } from './geometry.mjs';
const [specFile, cache, shardArg = '0/1'] = process.argv.slice(2), [k, K] = shardArg.split('/').map(Number);
const spec = JSON.parse(readFileSync(specFile, 'utf8')); mkdirSync(cache, { recursive: true });
const jobs = [...spec.camera.map(x => ({ ...x, kind: 'cam' })), ...spec.target.map(x => ({ ...x, kind: 'tgt' }))].filter((_, i) => i % K === k);
for (const j of jobs) {
  const f = join(cache, `${j.kind}-${j.key}.json`); if (existsSync(f)) continue;
  const r = recordRun(j.config);
  const frames = r.frames.map(x => j.kind === 'cam' ? [x.t, x.camAz, x.camEl] : [x.t, x.tgtAz, x.tgtEl]);
  writeFileSync(f, JSON.stringify({ key: j.key, eta: r.eta, frames }));
}
console.log(`paths shard ${k}/${K}: ${jobs.length} jobs`);

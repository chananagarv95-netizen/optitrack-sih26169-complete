/**
 * PS-20 under campaign load: the confirm-v2 cells that reported the lowest FPS, run as
 * K parallel shard processes (confirm-v2 used 7), recording every engine.step() time.
 * Run it on an otherwise idle machine; the shards are the load.
 *   node scripts/phase4a/fps-under-load.mjs <backendDir> <label> [shards=7]
 * Output (Phase 6 copy): docs/phase6/remeasure/fps/<label>.json — per run FPS (frames / sum of step time) and pooled
 * frame-time p50/p95/p99 per cell x arm. Same quantity as the campaign's processing_fps
 * (src/backend/sim-run.ts times engine.step).
 */
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { resolve, join } from 'node:path';
import os from 'node:os';
const ROOT = resolve(import.meta.dirname, '../..');
if (process.argv[2] === '--child') {
  const { backend, specs } = JSON.parse(process.argv[3]);
  const L = p => createRequire(import.meta.url)(resolve(backend, p));
  const { createSimulationRun } = L('backend/sim-run.js'), { SimulationSchema } = L('backend/schema.js');
  for (const s of specs) {
    const run = createSimulationRun(SimulationSchema.parse(s.config)), ms = new Float64Array(run.steps);
    for (let i = 0; i < run.steps; i++) { const t = performance.now(); run.step(); ms[i] = performance.now() - t; }
    process.stdout.write(JSON.stringify({ cell: s.cell, arm: s.arm, seed: s.seed, ms: Array.from(ms, v => +v.toFixed(3)) }) + '\n');
  }
  process.exit(0);
}
const backend = resolve(process.argv[2]), label = process.argv[3], K = Number(process.argv[4] ?? 7);
const plan = JSON.parse(readFileSync(join(ROOT, 'docs/darkhorse-tier1/campaign/confirm-v2/plan.json'), 'utf8'));
const CELLS = ['combined/linear/max', 'combined/figure8/max', 'noise/linear/sp10-median3'];
const specs = [];
for (const c of plan.cells.filter(c => CELLS.includes(c.id))) for (const seed of c.seeds) for (const a of c.arms) specs.push({ cell: c.id, arm: a.arm, seed, config: { ...c.config, ...a.patch, seed } });
// Phase 4A: the A/B's PS-noise case (Gaussian 10 + S&P 10 % + Poisson 1, median3_roi), which ran below 20 FPS under load.
const PSNOISE = { profile: 'PS26169_COMPLIANCE', duration_s: 15, realtime: false, motion: 'linear', detector_smear_tolerance_px: 22, noise: [{ type: 'gaussian', sigma: 10 }, { type: 'salt_pepper', probability: 0.1 }, { type: 'poisson', photons_per_dn: 1 }], preprocess: 'median3_roi' };
CELLS.push('acq/psnoise-G10-SP10-P1');
for (let seed = 80000; seed < 80010; seed++) for (const [arm, patch] of [['baseline', {}], ['cgt', { tracker_policy: 'cgt' }]]) specs.push({ cell: 'acq/psnoise-G10-SP10-P1', arm, seed, config: { ...PSNOISE, ...patch, seed } });
const shards = Array.from({ length: K }, () => []); specs.forEach((s, i) => shards[i % K].push(s));
const t0 = Date.now(), results = [];
await Promise.all(shards.map(sh => new Promise((ok, fail) => {
  const ch = spawn(process.execPath, [import.meta.filename, '--child', JSON.stringify({ backend, specs: sh })], { stdio: ['ignore', 'pipe', 'inherit'] });
  let buf = ''; ch.stdout.on('data', d => { buf += d; let i; while ((i = buf.indexOf('\n')) >= 0) { results.push(JSON.parse(buf.slice(0, i))); buf = buf.slice(i + 1); } });
  ch.on('close', c => c === 0 ? ok() : fail(Error('shard ' + c)));
})));
const q = (s, p) => s[Math.min(s.length - 1, Math.ceil(p * s.length) - 1)];
const out = { label, backend, shards: K, cpu: os.cpus()[0].model, cores: os.cpus().length, wall_s: (Date.now() - t0) / 1000, created_utc: new Date().toISOString(), cells: [] };
for (const cell of CELLS) for (const arm of ['baseline', 'cgt']) {
  const rs = results.filter(r => r.cell === cell && r.arm === arm); if (!rs.length) continue;
  const fps = rs.map(r => r.ms.length / (r.ms.reduce((a, b) => a + b, 0) / 1000)).sort((a, b) => a - b);
  const all = rs.flatMap(r => r.ms).sort((a, b) => a - b);
  out.cells.push({ cell, arm, runs: rs.length, frames: all.length, fps_per_run: { min: +fps[0].toFixed(1), median: +q(fps, .5).toFixed(1), max: +fps[fps.length - 1].toFixed(1) }, runs_below_20_fps: fps.filter(f => f < 20).length,
    frame_ms: { p50: +q(all, .5).toFixed(2), p95: +q(all, .95).toFixed(2), p99: +q(all, .99).toFixed(2), max: +all[all.length - 1].toFixed(2) }, frames_over_50ms: all.filter(v => v > 50).length });
}
mkdirSync(join(ROOT, 'docs/phase6/remeasure/fps'), { recursive: true });
writeFileSync(join(ROOT, 'docs/phase6/remeasure/fps', label + '.json'), JSON.stringify(out, null, 1));
console.table(out.cells.map(c => ({ cell: c.cell, arm: c.arm, runs: c.runs, 'fps min/med/max': `${c.fps_per_run.min}/${c.fps_per_run.median}/${c.fps_per_run.max}`, '<20': c.runs_below_20_fps, 'ms p50/p95/p99': `${c.frame_ms.p50}/${c.frame_ms.p95}/${c.frame_ms.p99}` })));

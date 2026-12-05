/**
 * Dark-Horse T1-E — paired PS acceptance campaign runner.
 *
 *   node scripts/fsoc-darkhorse-campaign.mjs --seeds dev|confirm --out DIR [--jobs 6] [--only STRATUM[,..]] [--arms a,b]
 *
 * 1. Expands configs/darkhorse-campaign.json into cells x seeds x arms (optional grid.seed_patches[cell][seed]
 *    = a per-run world/operator patch, merged before the arm patch; covered by grid_sha256).
 * 2. Refuses any (cell, seed) whose arms differ in physics fingerprint or engine.
 * 3. Writes plan.json (the pre-registration: cells, seeds, arms, success rules,
 *    envelope assumptions, engine identity) BEFORE the first run. An existing
 *    plan with different content is never overwritten: losing runs are kept.
 * 4. Runs shards in child processes; each run stores its raw per-frame log.
 * 5. Writes results.json (per-run verdicts), summary.json/.md, failures.json.
 * Requires a compiled backend (npm run backend:build).
 */
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync, readFileSync, existsSync, readdirSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { cpus } from 'node:os';

const root = resolve(import.meta.dirname, '..'), require = createRequire(import.meta.url);
const dh = require(root + '/.backend/backend/darkhorse.js');
const { buildIdentity, engineVersion, ENGINE_MODULES } = require(root + '/.backend/backend/fingerprint.js');
const arg = (name, fallback) => { const i = process.argv.indexOf('--' + name); return i > 0 ? process.argv[i + 1] : fallback; };

// ------------------------------------------------------------------ child mode
if (process.argv[2] === '--child') {
  const { specs, out } = JSON.parse(readFileSync(process.argv[3], 'utf8'));
  for (const spec of specs) {
    const config = dh.parseConfig(spec.config);
    const run = dh.executeRun({ ...spec, config });
    const evaluation = dh.evaluateRun(run);
    writeFileSync(join(out, 'runs', run.run_id + '.json.gz'), dh.packRun(run));
    writeFileSync(join(out, 'evals', run.run_id + '.json'), JSON.stringify(evaluation));
    process.stdout.write(JSON.stringify({ done: run.run_id, cell: spec.cellId, arm: spec.arm, seed: spec.seed, overall: evaluation.overall }) + '\n');
  }
  process.exit(0);
}

// ------------------------------------------------------------------ plan
const merge = (a, b) => { const o = { ...a }; for (const [k, v] of Object.entries(b)) o[k] = v && typeof v === 'object' && !Array.isArray(v) && a[k] && typeof a[k] === 'object' && !Array.isArray(a[k]) ? merge(a[k], v) : v; return o; };
const grid = JSON.parse(readFileSync(resolve(root, arg('grid', 'configs/darkhorse-campaign.json')), 'utf8'));
const seedSet = arg('seeds', 'dev'), out = resolve(arg('out', join(root, 'docs/darkhorse-tier1/campaign', seedSet)));
const only = arg('only') ? new Set(arg('only').split(',')) : null;
const armFilter = arg('arms') ? new Set(arg('arms').split(',')) : null;
const set = grid.seed_sets[seedSet]; if (!set) throw new Error('unknown seed set ' + seedSet);
const identity = buildIdentity(join(root, 'src'), join(root, '.backend'), {
  ...ENGINE_MODULES, sim: [...ENGINE_MODULES.sim, 'envelope', 'reasons'], backend: [...ENGINE_MODULES.backend, 'sim-run', 'darkhorse', 'fingerprint', 'search-feasibility'],
});
const engine = engineVersion(identity);
const cells = [];
for (const st of grid.strata) {
  if (only && !only.has(st.name)) continue;
  const n = set.count[st.name] ?? set.count.default;
  const seeds = Array.from({ length: n }, (_, i) => set.start + i);
  const arms = (grid.arms[st.name] ?? grid.arms.default).filter(([a]) => !armFilter || armFilter.has(a)).map(([arm, patch]) => ({ arm, patch }));
  for (const motion of st.motions) for (const cs of st.cases) {
    const id = `${st.name}/${motion}/${cs.id}`;
    const config = merge(merge(grid.base, { motion }), cs.patch);
    cells.push({ id, stratum: st.name, description: `${st.name}: ${motion}, ${cs.id}`, config, arms, seeds });
  }
}
const specs = [], preRun = {};
for (const cell of cells) for (const seed of cell.seeds) {
  const group = cell.arms.map(({ arm, patch }) => {
    // Phase 4D MB: optional per-(cell, seed) world/operator patches (scene layouts); absent = unchanged.
    const sp = grid.seed_patches ? grid.seed_patches[cell.id]?.[seed] : {};
    if (!sp) throw new Error(`seed_patches has no entry for ${cell.id} seed ${seed}`);
    const raw = merge(merge(merge(cell.config, sp), patch), { seed });
    const config = dh.parseConfig(raw);
    return { cellId: cell.id, seed, arm, config: raw, engine, physics: dh.physicsFingerprint(config) };
  });
  dh.assertPaired(group); // throws INVALID_COMPARISON
  // Pre-registration of the envelope's verdict (arms share physics, so once per cell x seed).
  if (grid.pre_run_feasibility) preRun[`${cell.id}|${seed}`] = dh.preRunFeasibility(dh.parseConfig(group[0].config));
  specs.push(...group);
}
const plan = {
  campaign: `${grid.campaign_prefix ?? 'darkhorse-tier1'}-${seedSet}`, seed_set: seedSet, created_utc: new Date().toISOString(), engine, build_identity: identity,
  grid_sha256: dh.sha256(grid), success_rules: dh.PS_RULES,
  envelope_assumptions: 'src/sim/envelope.ts header; per-run inputs recorded in each evaluation (feasibility, envelope_reasons)',
  false_lock_definition: '>= 3 consecutive TRACKING frames with the truth beacon not visible or beyond lock-exit (0.30 deg)',
  truth_use: 'scorer only; never enters detection/estimation/control (engine truth boundary)',
  ...(grid.pre_registration ? { pre_registration: grid.pre_registration } : {}),
  ...(grid.pre_run_feasibility ? { pre_run_feasibility: preRun } : {}),
  cells, runs: specs.length,
};
mkdirSync(join(out, 'runs'), { recursive: true }); mkdirSync(join(out, 'evals'), { recursive: true });
const planPath = join(out, 'plan.json');
const comparable = p => dh.sha256({ ...p, created_utc: null });
if (existsSync(planPath)) {
  const old = JSON.parse(readFileSync(planPath, 'utf8'));
  if (comparable(old) !== comparable(plan)) { console.error(`REFUSED: ${planPath} holds a different plan (engine ${old.engine}); use a new --out so earlier runs are kept.`); process.exit(2); }
} else writeFileSync(planPath, JSON.stringify(plan, null, 2) + '\n');
console.log(`plan: ${cells.length} cells, ${specs.length} runs, engine ${engine} -> ${out}`);

// ------------------------------------------------------------------ execute
const done = new Set(readdirSync(join(out, 'evals')).map(f => f.replace('.json', '')));
const todo = specs.filter(s => !done.has(dh.runId(s.cellId, s.seed, s.arm, s.physics, engine)));
const jobs = Math.max(1, Number(arg('jobs', Math.max(1, cpus().length - 2))));
const shards = Array.from({ length: jobs }, () => []); todo.forEach((s, i) => shards[i % jobs].push(s));
let finished = done.size; const t0 = Date.now();
await Promise.all(shards.filter(s => s.length).map((shard, k) => new Promise((ok, fail) => {
  const file = join(out, `.shard-${k}.json`); writeFileSync(file, JSON.stringify({ specs: shard, out }));
  const child = spawn(process.execPath, [import.meta.filename, '--child', file], { cwd: root, stdio: ['ignore', 'pipe', 'inherit'] });
  let buf = '';
  child.stdout.on('data', d => { buf += d; let i; while ((i = buf.indexOf('\n')) >= 0) { const line = buf.slice(0, i); buf = buf.slice(i + 1); if (line.startsWith('{')) { finished++; if (finished % 25 === 0 || finished === specs.length) console.log(`  ${finished}/${specs.length} runs (${((Date.now() - t0) / 1000).toFixed(0)} s)`); } } });
  child.on('close', code => code === 0 ? ok() : fail(new Error(`shard ${k} exited ${code}`)));
})));

// ------------------------------------------------------------------ aggregate
const evals = readdirSync(join(out, 'evals')).map(f => JSON.parse(readFileSync(join(out, 'evals', f), 'utf8'))).sort((a, b) => a.run_id.localeCompare(b.run_id));
const summary = cells.map(cell => dh.summariseCell(cell, evals.filter(e => e.cell_id === cell.id)));
writeFileSync(join(out, 'results.json'), JSON.stringify(evals) + '\n');
writeFileSync(join(out, 'summary.json'), JSON.stringify(summary, null, 1) + '\n');
const failures = evals.filter(e => e.first_failure).map(e => ({ run_id: e.run_id, cell_id: e.cell_id, seed: e.seed, arm: e.arm, row: e.first_failure.row, frame: e.first_failure.frame, t: e.first_failure.t, cause: e.first_failure.cause, feasibility: e.first_failure.feasibility, classification: e.classification[e.first_failure.row], replay: `node scripts/fsoc-darkhorse-replay.mjs ${out} ${e.run_id}` }));
writeFileSync(join(out, 'failures.json'), JSON.stringify(failures, null, 1) + '\n');

const pct = v => (v === null || v === undefined ? '—' : (100 * v).toFixed(0) + '%');
const ci = c => (c.low === null ? '' : ` [${(100 * c.low).toFixed(0)}–${(100 * c.high).toFixed(0)}]`);
const lines = [`# Dark-Horse paired campaign — ${seedSet} seeds`, '', `Engine \`${engine}\`; ${cells.length} cells; ${evals.length} runs; per-cell rates with 95 % Clopper–Pearson intervals; paired delta = mean over seeds of (arm − baseline) with a 95 % percentile bootstrap interval. SIMULATED.`, '',
  '| Cell | Arm | Overall PASS | Acq ≤2 s | Err ≤10 px | Loss <5 % | Reacq ≤1 s | TV lock % (median) | False locks: wrong-target / pointing | Contradictions |', '|---|---|---|---|---|---|---|---|---|---|'];
for (const s of summary) for (const [arm, a] of Object.entries(s.arms)) {
  const r = a.rows;
  lines.push(`| ${s.cell_id} | ${arm} | ${a.overall.pass}/${a.overall.n}${ci(a.overall.ci95)} | ${pct(r['PS-16 acquisition'].rate)} | ${pct(r['PS-17 tracking error'].rate)} | ${pct(r['PS-18 target loss'].rate)} | ${r['PS-19 reacquisition'].n ? pct(r['PS-19 reacquisition'].rate) : 'N/A'} | ${a.median_truth_verified_lock_retention_percent?.toFixed(1) ?? '—'} | ${a.wrong_target_lock_events} / ${a.pointing_lock_events} | ${a.contradictions.length} |`);
}
writeFileSync(join(out, 'summary.md'), lines.join('\n') + '\n');
const contradictions = summary.flatMap(s => Object.values(s.arms).flatMap(a => a.contradictions));
console.log(JSON.stringify({ cells: cells.length, runs: evals.length, failures: failures.length, contradictions: contradictions.length, out }));

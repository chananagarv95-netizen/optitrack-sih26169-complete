// Phase 6 §1: freeze the Phase 5 tree as the engineering baseline. Read-only over <baselineTree>; writes <outDir>.
//   node scripts/phase6/baseline-freeze.mjs <baselineTree> <outDir>
//   node scripts/phase6/baseline-freeze.mjs --check <baselineTree> <outDir>/manifest.sha256   (exit 1 on any difference)
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import { readFileSync, writeFileSync, readdirSync, statSync, existsSync, mkdirSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
const check = process.argv[2] === '--check', [treeArg, out] = process.argv.slice(check ? 3 : 2), tree = resolve(treeArg);
const ROOTS = ['src', 'configs', 'scripts', 'research', 'hardware-tests', 'packaging', 'benchmarks/gt-ps-v1/results', 'docs'];
const FILES = ['package.json', 'package-lock.json', 'tsconfig.json', 'tsconfig.backend.json', 'next.config.ts', '.vercelignore',
  ...['PROTOCOL.md', 'score.mjs', 'aggregate.mjs', 'render.py', 'verify.py', 'run-eval.sh'].map(f => 'benchmarks/gt-ps-v1/' + f)];
const SKIP = /(^|\/)(node_modules|\.next|runs|evals|base-at-clone)(\/|$)|\.(mp4|gz|png|jpg)$/;   // raw logs / media: hashed per campaign below
const walk = d => readdirSync(d).flatMap(n => { const p = join(d, n); return statSync(p).isDirectory() ? walk(p) : [p]; });
const files = [...ROOTS.flatMap(r => (existsSync(join(tree, r)) ? walk(join(tree, r)) : [])), ...FILES.map(f => join(tree, f)).filter(existsSync)]
  .map(p => relative(tree, p)).filter(p => !SKIP.test(p)).sort();
const sha = p => createHash('sha256').update(readFileSync(join(tree, p))).digest('hex');
const lines = files.map(p => `${sha(p)}  ${p}`);
if (check) {
  const want = readFileSync(out, 'utf8').trim().split('\n'), have = new Set(lines), diff = want.filter(l => !have.has(l));
  const extra = lines.filter(l => !new Set(want).has(l));
  console.log(`baseline check: ${want.length} recorded, ${diff.length} changed / missing, ${extra.length} new`); diff.slice(0, 10).forEach(l => console.log('  -', l)); extra.slice(0, 10).forEach(l => console.log('  +', l));
  process.exit(diff.length || extra.length ? 1 : 0);
}
mkdirSync(out, { recursive: true });
writeFileSync(join(out, 'manifest.sha256'), lines.join('\n') + '\n');
// Campaign identifiers: every plan.json under docs/, with its verification record when present.
const plans = walk(join(tree, 'docs')).filter(p => p.endsWith('/plan.json') && !SKIP.test(relative(tree, p))).sort().map(p => {
  const j = JSON.parse(readFileSync(p, 'utf8')), d = p.slice(0, -'/plan.json'.length), v = existsSync(join(d, 'verify.json')) ? JSON.parse(readFileSync(join(d, 'verify.json'), 'utf8')) : null;
  const raw = existsSync(join(d, 'runs')) ? readdirSync(join(d, 'runs')).length : 0;
  return { dir: relative(tree, d), campaign: j.campaign ?? null, engine: j.engine ?? null, grid_sha256: j.grid_sha256 ?? null, created_utc: j.created_utc ?? null,
    seed_set: j.seed_set ?? null, runs: j.runs ?? null, raw_logs: raw, verify: v ? { verified: v.verified ?? null, runs_checked: v.runs_checked ?? null, differences: Array.isArray(v.differences) ? v.differences.length : null, verified_utc: v.verified_utc ?? null } : null };
});
writeFileSync(join(out, 'experiments.json'), JSON.stringify(plans, null, 1) + '\n');
// Exact defaults, from the code itself.
const require = createRequire(import.meta.url), ts = require(join(tree, 'node_modules/typescript'));
const form = {}; new Function('exports', ts.transpileModule(readFileSync(join(tree, 'src/lib/fsoc-scout/scenario-form.ts'), 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText)(form);
const { SimulationSchema } = require(join(tree, '.backend/backend/schema.js')), fp = require(join(tree, '.backend/backend/fingerprint.js'));
const id = fp.buildIdentity(join(tree, 'src'), join(tree, '.backend'), { ...fp.ENGINE_MODULES, sim: [...fp.ENGINE_MODULES.sim, 'envelope', 'reasons'], backend: [...fp.ENGINE_MODULES.backend, 'sim-run', 'darkhorse', 'fingerprint', 'search-feasibility'] });
writeFileSync(join(out, 'defaults.json'), JSON.stringify({
  engine: fp.engineVersion(id), build_identity: id,
  api_schema_default: SimulationSchema.parse({}),
  gui_ps_form_default: form.toConfig(form.PS_FORM),
  gui_ps_form_cgt_darkhorse: form.toConfig({ ...form.PS_FORM, trackerPolicy: 'cgt' }),
  gui_clean_default: form.toConfig(form.CLEAN),
}, null, 1) + '\n');
console.log(`baseline: ${lines.length} files, ${plans.length} campaigns, engine ${fp.engineVersion(id)} -> ${out}`);

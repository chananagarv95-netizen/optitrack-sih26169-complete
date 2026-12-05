/**
 * T1-C+ Tier-1 reproducibility: re-executes stored Tier-1 campaign runs with the
 * current engine and compares every stored (non-timing) column frame by frame.
 * The planner only adds log columns, so the Tier-1 projection must be identical.
 *
 *   node scripts/fsoc-search-tier1-repro.mjs CAMPAIGN_DIR [--every N] [--fixture OUT.json] [--fixture-count K]
 *
 * --fixture writes K of the compared runs (config + expected projected hash) for
 * the test suite, which then needs no campaign directory.
 */
import { createRequire } from 'node:module';
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { resolve, join } from 'node:path';

const root = resolve(import.meta.dirname, '..'), require = createRequire(import.meta.url);
const dh = require(root + '/.backend/backend/darkhorse.js');
const dir = resolve(process.argv[2]);
const arg = (n, f) => { const i = process.argv.indexOf('--' + n); return i > 0 ? process.argv[i + 1] : f; };
const every = Number(arg('every', 50)), fixture = arg('fixture'), fixtureCount = Number(arg('fixture-count', 12));

/** Rows restricted to `columns` (minus proc_ms), from a run file with any column list. */
export const project = (run, columns) => { const idx = columns.filter(c => c !== 'proc_ms').map(c => run.columns.indexOf(c)); return run.rows.map(r => idx.map(i => r[i])); };

const files = readdirSync(join(dir, 'runs')).filter(f => f.endsWith('.json.gz')).sort();
const picked = files.filter((_, i) => i % every === 0);
let same = 0; const diffs = [], compared = [];
for (const f of picked) {
  const old = dh.unpackRun(readFileSync(join(dir, 'runs', f)));
  const fresh = dh.executeRun({ cellId: old.cell_id, seed: old.seed, arm: old.arm, config: dh.parseConfig(old.config), engine: 'repro' });
  const a = project(old, old.columns), b = project(fresh, old.columns);
  const k = a.findIndex((r, i) => JSON.stringify(r) !== JSON.stringify(b[i]));
  if (k < 0 && a.length === b.length) { same++; compared.push({ run_id: old.run_id, cell_id: old.cell_id, arm: old.arm, seed: old.seed, config: old.config, columns: old.columns, projected_sha256: dh.sha256(a) }); }
  else diffs.push({ run_id: old.run_id, cell_id: old.cell_id, arm: old.arm, first_diff_frame: k, old: a[k], new: b[k] });
}
if (fixture) {
  // Spread over strata and arms: round-robin by arm.
  const byArm = {}; for (const r of compared) (byArm[r.arm] ??= []).push(r);
  const pick = []; for (let i = 0; pick.length < fixtureCount && i < compared.length; i++) for (const a of Object.keys(byArm).sort()) if (byArm[a][i] && pick.length < fixtureCount) pick.push(byArm[a][i]);
  writeFileSync(resolve(fixture), JSON.stringify({ source: dir, note: 'Tier-1 confirm-v2 logs (Tier-1 engine); projected_sha256 = sha256 of the stored rows minus proc_ms', runs: pick }, null, 1) + '\n');
}
console.log(JSON.stringify({ campaign: dir, compared: picked.length, identical: same, different: diffs.length, diffs: diffs.slice(0, 5) }));
process.exit(diffs.length ? 1 : 0);

/**
 * Dark-Horse RECOMPUTE & VERIFY.
 *
 *   node scripts/fsoc-darkhorse-verify.mjs <campaign-dir>
 *
 * Reads every raw per-frame log, checks its hash, recomputes every run verdict
 * and every cell summary, and compares them with results.json / summary.json.
 * Exit 0 and "VERIFIED: 0 differences" only when everything matches.
 */
import { createRequire } from 'node:module';
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { resolve, join } from 'node:path';

const root = resolve(import.meta.dirname, '..'), require = createRequire(import.meta.url);
const dh = require(root + '/.backend/backend/darkhorse.js');
const dir = resolve(process.argv[2] ?? '');
const plan = JSON.parse(readFileSync(join(dir, 'plan.json'), 'utf8'));
const runs = readdirSync(join(dir, 'runs')).filter(f => f.endsWith('.json.gz')).sort().map(f => dh.unpackRun(readFileSync(join(dir, 'runs', f))));
const storedEvals = JSON.parse(readFileSync(join(dir, 'results.json'), 'utf8'));
const storedSummary = JSON.parse(readFileSync(join(dir, 'summary.json'), 'utf8'));
const result = dh.recomputeAndVerify(plan, runs, storedEvals, storedSummary);
const out = { verified_utc: new Date().toISOString(), campaign: plan.campaign, engine: plan.engine, ...result };
writeFileSync(join(dir, 'verify.json'), JSON.stringify(out, null, 1) + '\n');
console.log(result.verified ? `VERIFIED: ${result.runs_checked} raw logs, 0 differences` : `DIFFERENCES (${result.differences.length}):\n  ${result.differences.slice(0, 50).join('\n  ')}`);
process.exit(result.verified ? 0 : 1);

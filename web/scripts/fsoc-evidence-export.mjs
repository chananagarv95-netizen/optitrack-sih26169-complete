#!/usr/bin/env node
/**
 * Static copy of the Dark-Horse campaign evidence for the HOSTED site (Vercel has no local backend and docs/ is not
 * deployed). Writes public/evidence/ in exactly the shapes the local API returns (src/backend/darkhorse-routes.ts):
 *
 *   campaigns.json                         = GET /api/darkhorse/campaigns        (+ static: true, bundled run counts)
 *   <name>/summary.json | failures.json     = GET .../:name/summary | failures    (copied byte-identical)
 *   <name>/verify.json                      = the stored recompute & verify result (read-only on the hosted site)
 *   <name>/runs/<id>.json                   = GET .../:name/runs/:id  {run, evaluation} for a CURATED subset:
 *                                             per campaign, up to PER_CLASS failures per (arm, classification)
 *   manifest.json                           = provenance: source dir, git HEAD, file SHA-256, what was bundled
 *
 * Needs the compiled backend (npm run backend:build) for unpackRun/evaluateRun - the same code the API uses.
 *   node scripts/fsoc-evidence-export.mjs [--per-class 2]
 */
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..');
const require = createRequire(import.meta.url);
const { unpackRun, evaluateRun } = require(join(root, '.backend/backend/darkhorse.js'));
const SRC = resolve(root, process.env.FSOC_DARKHORSE_DIR || 'docs/darkhorse-tier1/campaign');
const OUT = join(root, 'public/evidence');
const PER_CLASS = Number(process.argv[process.argv.indexOf('--per-class') + 1]) || 2;
const sha = b => createHash('sha256').update(b).digest('hex');

rmSync(OUT, { recursive: true, force: true });
mkdirSync(OUT, { recursive: true });
const head = readFileSync(join(root, '.git/HEAD'), 'utf8').trim();
const commit = head.startsWith('ref:') ? readFileSync(join(root, '.git', head.slice(5).trim()), 'utf8').trim() : head;
const manifest = { generated_utc: new Date().toISOString(), source_dir: SRC.replace(root + '/', ''), git_commit: commit, per_class: PER_CLASS, files: {}, campaigns: {} };
const write = (rel, buf) => { const p = join(OUT, rel); mkdirSync(join(p, '..'), { recursive: true }); writeFileSync(p, buf); manifest.files[rel] = { bytes: buf.length, sha256: sha(buf) }; };

const campaigns = [];
for (const name of readdirSync(SRC).sort()) {
  const dir = join(SRC, name);
  if (!statSync(dir).isDirectory() || !existsSync(join(dir, 'plan.json'))) continue;
  const plan = JSON.parse(readFileSync(join(dir, 'plan.json'), 'utf8'));
  let verify = null;
  if (existsSync(join(dir, 'verify.json'))) { const v = readFileSync(join(dir, 'verify.json')); verify = JSON.parse(v); write(`${name}/verify.json`, v); }
  const entry = { name, campaign: plan.campaign, seed_set: plan.seed_set, engine: plan.engine, cells: plan.cells.length, runs: plan.runs,
    created_utc: plan.created_utc, success_rules: plan.success_rules, verified: verify ? verify.verified : null, verified_utc: verify?.verified_utc ?? null };
  for (const f of ['summary.json', 'failures.json']) if (existsSync(join(dir, f))) write(`${name}/${f}`, readFileSync(join(dir, f)));
  // curated replayable runs: up to PER_CLASS failures per (arm, classification), in the stored failure order
  const failures = existsSync(join(dir, 'failures.json')) ? JSON.parse(readFileSync(join(dir, 'failures.json'), 'utf8')) : [];
  const list = Array.isArray(failures) ? failures : failures.failures || [];
  const seen = new Map(), chosen = new Set();
  for (const f of list) {
    const k = `${f.arm}|${f.classification}`;
    if ((seen.get(k) || 0) >= PER_CLASS || chosen.has(f.run_id)) continue;
    const gz = join(dir, 'runs', f.run_id + '.json.gz');
    if (!existsSync(gz)) continue;
    const run = unpackRun(readFileSync(gz));
    write(`${name}/runs/${f.run_id}.json`, Buffer.from(JSON.stringify({ run, evaluation: evaluateRun(run) })));
    seen.set(k, (seen.get(k) || 0) + 1); chosen.add(f.run_id);
  }
  entry.static_runs_bundled = chosen.size;
  entry.static_failures_total = list.length;
  manifest.campaigns[name] = { failures: list.length, runs_bundled: chosen.size, classes: [...seen.keys()] };
  campaigns.push(entry);
}
write('campaigns.json', Buffer.from(JSON.stringify({ root: 'static:' + manifest.source_dir, static: true, campaigns }, null, 1)));
writeFileSync(join(OUT, 'manifest.json'), JSON.stringify(manifest, null, 1));
const total = Object.values(manifest.files).reduce((a, f) => a + f.bytes, 0);
console.log(`exported ${campaigns.length} campaigns, ${Object.keys(manifest.files).length} files, ${(total / 1e6).toFixed(1)} MB -> public/evidence`);
for (const [n, c] of Object.entries(manifest.campaigns)) console.log(`  ${n}: ${c.failures} failures, ${c.runs_bundled} replayable runs bundled (${c.classes.length} arm x class groups)`);

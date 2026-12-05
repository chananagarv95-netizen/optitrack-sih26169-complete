/**
 * Phase 4D evidence cleanup: re-execute stored runs with this tree's engine.
 *   mode 'default'  : the stored config unchanged (legacy 24 px clamp). It must reproduce the stored log exactly; this
 *                     proves the current engine equals the one that wrote the campaign.
 *   mode 'physical' : the stored config + smear_model 'physical' (P1, no clamp). This is the corrected run.
 * Selection comes from scripts/phase4d/smear-audit.mjs output: 'flagged', 'unflagged', or a sample 'flagged:N' /
 * 'unflagged:N' (deterministic: every k-th run). Writes <out>/runs/*.json.gz and <out>/evals/*.json for physical runs
 * (never into the source campaign) and appends one JSON line per run to <out>/reexec-<mode>.ndjson:
 *   {file, cell, arm, seed, identical_to_stored, ps_rows_changed, acq_stored, acq_new}
 *   node scripts/phase4d/reexec-physical.mjs <campaignDir> <audit.json> <outDir> <mode> <selection> [shard/shards]
 */
import { createRequire } from 'node:module';
import { readFileSync, mkdirSync, writeFileSync, appendFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
const require = createRequire(import.meta.url);
const dh = require(resolve(import.meta.dirname, '../../.backend/backend/darkhorse.js'));
const [dir, auditFile, out, mode, selection, shardArg = '0/1'] = process.argv.slice(2);
const [shard, shards] = shardArg.split('/').map(Number);
const entry = JSON.parse(readFileSync(auditFile, 'utf8')).find(c => resolve(c.dir) === resolve(dir));
if (!entry) throw new Error('campaign not in audit: ' + dir);
const [kind, nStr] = selection.split(':');
let list = entry.runList.filter(r => (kind === 'flagged' ? r.flagged : !r.flagged));
if (nStr) { const n = +nStr, k = Math.max(1, Math.floor(list.length / n)); list = list.filter((_, i) => i % k === 0).slice(0, n); }
list = list.filter((_, i) => i % shards === shard);
mkdirSync(join(out, 'runs'), { recursive: true }); mkdirSync(join(out, 'evals'), { recursive: true });
const acqOf = run => { const C = Object.fromEntries(run.columns.map((c, i) => [c, i])); const r = run.rows.find(x => x[C.state] === 'TRACKING'); return r ? r[C.t] : null; };
for (const r of list) {
  const stored = dh.unpackRun(readFileSync(join(dir, 'runs', r.file)));
  const raw = mode === 'physical' ? { ...stored.config, smear_model: 'physical' } : stored.config;
  const run = dh.executeRun({ cellId: stored.cell_id, seed: stored.seed, arm: stored.arm, config: dh.parseConfig(raw), engine: stored.engine });
  const keep = stored.columns.filter(c => c !== 'proc_ms').map(c => run.columns.indexOf(c));
  const sha = keep.includes(-1) ? null : dh.sha256(run.rows.map(x => keep.map(i => x[i])));
  const e0 = dh.evaluateRun(stored), e1 = dh.evaluateRun(run);
  const changed = Object.keys(e0.rows).filter(k => e0.rows[k] !== e1.rows[k]);
  if (mode === 'physical') { writeFileSync(join(out, 'runs', run.run_id + '.json.gz'), dh.packRun(run)); writeFileSync(join(out, 'evals', run.run_id + '.json'), JSON.stringify(e1)); }
  appendFileSync(join(out, `reexec-${mode}.ndjson`), JSON.stringify({ file: r.file, new_run_id: run.run_id, cell: stored.cell_id, arm: stored.arm, seed: stored.seed, flagged: r.flagged, identical_to_stored: sha === stored.non_timing_sha256, ps_rows_changed: changed, acq_stored: acqOf(stored), acq_new: acqOf(run) }) + '\n');
}
console.log(`reexec ${mode} ${selection} shard ${shard}/${shards}: ${list.length} runs`);

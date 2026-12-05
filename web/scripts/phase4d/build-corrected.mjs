/**
 * Phase 4D: assemble a CORRECTED copy of a stored campaign — every run the smear audit flagged is replaced by its
 * physical-renderer re-execution (scripts/phase4d/reexec-physical.mjs); every unflagged run is the stored run (APFS
 * clone, byte-identical; the screen's negative check reproduced 20/20 unflagged runs per evidence campaign).
 * The source campaign is never modified. summary.json is recomputed with the engine's own summariseCell.
 *   node scripts/phase4d/build-corrected.mjs <campaignDir> <reexecDir> <outDir>
 */
import { readFileSync, writeFileSync, mkdirSync, readdirSync, copyFileSync, constants } from 'node:fs';
import { createRequire } from 'node:module';
import { join, resolve } from 'node:path';
const dh = createRequire(import.meta.url)(resolve(import.meta.dirname, '../../.backend/backend/darkhorse.js'));
const [src, rx, out] = process.argv.slice(2);
mkdirSync(join(out, 'runs'), { recursive: true }); mkdirSync(join(out, 'evals'), { recursive: true });
const swaps = readFileSync(join(rx, 'reexec-physical.ndjson'), 'utf8').trim().split('\n').map(l => JSON.parse(l));
const replaced = new Map(swaps.map(s => [s.file.replace('.json.gz', ''), s.new_run_id]));
let kept = 0, swapped = 0;
for (const f of readdirSync(join(src, 'evals'))) {
  const id = f.replace('.json', '');
  if (replaced.has(id)) {
    const nid = replaced.get(id);
    copyFileSync(join(rx, 'evals', nid + '.json'), join(out, 'evals', nid + '.json'));
    copyFileSync(join(rx, 'runs', nid + '.json.gz'), join(out, 'runs', nid + '.json.gz')); swapped++;
  } else {
    copyFileSync(join(src, 'evals', f), join(out, 'evals', f), constants.COPYFILE_FICLONE);
    copyFileSync(join(src, 'runs', id + '.json.gz'), join(out, 'runs', id + '.json.gz'), constants.COPYFILE_FICLONE); kept++;
  }
}
const plan = JSON.parse(readFileSync(join(src, 'plan.json'), 'utf8'));
const evals = readdirSync(join(out, 'evals')).map(f => JSON.parse(readFileSync(join(out, 'evals', f), 'utf8')));
writeFileSync(join(out, 'summary.json'), JSON.stringify(plan.cells.map(c => dh.summariseCell(c, evals.filter(e => e.cell_id === c.id))), null, 1) + '\n');
writeFileSync(join(out, 'CORRECTED.json'), JSON.stringify({ source: src, reexec: rx, kept_stored: kept, replaced_physical: swapped, built_utc: new Date().toISOString(),
  note: 'Unflagged runs are the stored runs; flagged runs re-executed with smear_model physical (no 24 px clamp). plan.json is the source plan (engine id of the source).' }, null, 1));
copyFileSync(join(src, 'plan.json'), join(out, 'plan.json'));
console.log(`corrected ${out}: ${kept} stored + ${swapped} re-executed`);

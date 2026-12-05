/**
 * Phase 4D evidence cleanup summary over docs/phase4d/reexec/<campaign>/ (scripts/phase4d/run-reexec.sh output).
 *   node scripts/phase4d/reexec-summary.mjs docs/phase4d/reexec docs/phase4d/audit/smear-audit.json > docs/phase4d/audit/REEXEC_SUMMARY.md
 */
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { join } from 'node:path';
const [root, auditFile] = process.argv.slice(2), audit = JSON.parse(readFileSync(auditFile, 'utf8'));
const nd = f => (existsSync(f) ? readFileSync(f, 'utf8').trim().split('\n').filter(Boolean).map(l => JSON.parse(l)) : []);
const out = ['# Phase 4D evidence cleanup — re-execution summary (SIMULATED)', '',
  '| Campaign | Runs | Flagged by the screen | Default-mode reproduction (engine equivalence) | Flagged re-executed physical | … of which identical to stored | … with a PS-row change | … with a changed acquisition time | Unflagged sample, physical: identical |',
  '|---|---|---|---|---|---|---|---|---|'];
const detail = [];
for (const d of readdirSync(root).sort()) {
  const dir = join(root, d), def = nd(join(dir, 'reexec-default.ndjson')), phy = nd(join(dir, 'reexec-physical.ndjson')), unf = nd(join(dir, 'unflagged-check', 'reexec-physical.ndjson'));
  if (!def.length && !phy.length) continue;
  const a = audit.find(x => x.dir.replace(/^docs\//, '').replace(/\//g, '_') === d);
  const rowCh = phy.filter(r => r.ps_rows_changed.length), acqCh = phy.filter(r => r.acq_stored !== r.acq_new);
  out.push(`| ${d} | ${a?.runs ?? '?'} | ${a?.flagged ?? '?'} | ${def.filter(r => r.identical_to_stored).length}/${def.length} | ${phy.length} | ${phy.filter(r => r.identical_to_stored).length} | ${rowCh.length} | ${acqCh.length} | ${unf.filter(r => r.identical_to_stored).length}/${unf.length} |`);
  const byRow = {}; for (const r of rowCh) for (const k of r.ps_rows_changed) byRow[k] = (byRow[k] ?? 0) + 1;
  const byCell = {}; for (const r of acqCh) { const c = r.cell.split('/')[0]; byCell[c] = (byCell[c] ?? 0) + 1; }
  detail.push(`- **${d}**: PS rows changed: ${Object.entries(byRow).map(([k, v]) => `${k} ${v}`).join(', ') || 'none'}; acquisition-time changes by stratum: ${Object.entries(byCell).map(([k, v]) => `${k} ${v}`).join(', ') || 'none'}.`);
}
console.log([...out, '', '## Where the changes are', '', ...detail].join('\n'));

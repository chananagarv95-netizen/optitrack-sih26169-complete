/**
 * Phase 4A blink experiment analysis (docs/phase4a/LOCK_REACQ_PROTOCOL.md).
 *   node scripts/phase4a/blink-analyse.mjs <results dir of fsoc-gt-benchmark --label> <videos dir>
 * Reads harness records (per-frame state) and the truth/meta files; nothing else.
 */
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
const [resDir, vidDir] = process.argv.slice(2);
const files = readdirSync(resDir, { recursive: true }).filter(f => f.endsWith('.json') && !f.endsWith('summary.json'));
const rows = [];
for (const f of files) {
  const r = JSON.parse(readFileSync(join(resDir, f), 'utf8'));
  const meta = JSON.parse(readFileSync(join(vidDir, `${r.video}.meta.json`), 'utf8'));
  const st = r.records.map(x => x.state);
  const ev = { 1: { n: 0, drop: 0 }, 2: { n: 0, drop: 0 }, 3: { n: 0, drop: 0 } };
  let heldOccluded = 0;
  for (const [k0, nk] of meta.scenario.blinks) {
    if (st[k0 - 1] !== 'TRACKING') continue;
    ev[nk].n++;
    if (st.slice(k0, k0 + nk + 1).some(s => s !== 'TRACKING')) ev[nk].drop++;
    heldOccluded += st.slice(k0, k0 + nk).filter(s => s === 'TRACKING').length;
  }
  rows.push({ video: r.video, path: r.path, arm: r.policy, ev, heldOccluded, loss: r.score.target_loss_percent, falseLock: r.score.false_lock_frames, states: st.join('') });
}
rows.sort((a, b) => (a.video + a.path + a.arm).localeCompare(b.video + b.path + b.arm));
const f = (x, d = 2) => x === null || x === undefined ? '—' : x.toFixed(d);
const out = ['| video | path | arm | 1-frame blinks dropped | 2-frame blinks dropped | 3-frame blinks dropped | lock held on blink frames | visible-frame loss % | false-lock frames |', '|---|---|---|---|---|---|---|---|---|'];
for (const r of rows) out.push(`| ${r.video} | ${r.path} | ${r.arm} | ${r.ev[1].drop}/${r.ev[1].n} | ${r.ev[2].drop}/${r.ev[2].n} | ${r.ev[3].drop}/${r.ev[3].n} | ${r.heldOccluded} | ${f(r.loss)} | ${r.falseLock} |`);
// Decision rule items 2-4 (CGT arm)
const get = (v, p) => rows.find(r => r.video === v && r.path === p && r.arm === 'cgt');
const items = [];
for (const v of ['blink_vfr_clean', 'blink_vfr_noise']) {
  const s = get(v, 'ps-benchmark-local-slack');
  items.push([`2 (${v}): slack drops 0 one/two-frame blinks and all three-frame blinks`, !!s && s.ev[1].drop === 0 && s.ev[2].drop === 0 && s.ev[3].n > 0 && s.ev[3].drop === s.ev[3].n]);
}
const c0 = get('blink_cfr_clean', 'ps-benchmark-local'), c1 = get('blink_cfr_clean', 'ps-benchmark-local-slack');
items.push(['3 (blink_cfr_clean): slack per-frame states identical to default', !!c0 && !!c1 && c0.states === c1.states]);
for (const v of ['blink_vfr_clean', 'blink_vfr_noise', 'blink_cfr_clean']) {
  const d = get(v, 'ps-benchmark-local'), s = get(v, 'ps-benchmark-local-slack');
  items.push([`4 (${v}): loss not worse, false-lock frames not increased`, !!d && !!s && (s.loss ?? 100) <= (d.loss ?? 100) + 1e-9 && s.falseLock <= d.falseLock]);
}
out.push('', '**Decision rule items 2–4 (CGT):**', ...items.map(([k, ok]) => `- ${ok ? 'MET' : 'NOT MET'} — ${k}`));
console.log(out.join('\n'));

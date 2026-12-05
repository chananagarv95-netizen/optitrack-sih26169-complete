/**
 * Phase 4C POST-HOC analysis (written after the A1 / A2 results were known; descriptive, not a pre-registered test).
 * Reads raw per-frame logs of one campaign directory and reports, per group (arm, or cell + arm with --by-cell):
 *   detected   runs with a true acceptance (accepted, centroid error < 20 px) before lock
 *   episodes   pre-lock SCANNING -> ACQUIRING transitions; fallbacks: pre-lock ACQUIRING -> SCANNING
 *   pile-up    true-accepted SCANNING frames before the first ACQUIRING, and the share below the CGT acquire
 *              threshold TRACK.minAcquireSnrDb = 20 dB (state machine needs acquireDwellS = 3 frames of accept + SNR >= 20 dB)
 *   lane-end   share of first true acceptances / of pre-detection visible frames with camera speed < 0.5 x commanded
 *              (A1 arms only, where the commanded speed is the arm name cgt_v<speed>)
 *   node research/acquisition-model/posthoc/acq-chain.mjs <campaignDir> [--by-cell]
 */
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { gunzipSync } from 'node:zlib';
const dir = process.argv[2], byCell = process.argv.includes('--by-cell'), TH = 20;
const G = {};
for (const f of readdirSync(join(dir, 'runs'))) {
  const d = JSON.parse(gunzipSync(readFileSync(join(dir, 'runs', f)))); const C = Object.fromEntries(d.columns.map((c, i) => [c, i]));
  const key = byCell ? `${d.cell_id.split('/')[0]} ${d.arm}` : d.arm, v = /^cgt_v/.test(d.arm) ? +d.arm.slice(5).replace('_', '.') : null;
  const g = (G[key] ??= { key, v, runs: 0, det: 0, lock: 0, epis: 0, fall: 0, pile: 0, low: 0, snr: [], firstSlow: 0, visPre: 0, visPreSlow: 0, spd: [] });
  g.runs++;
  let det = false, locked = false, entered = false, prev = null, px = null, py = null;
  for (const r of d.rows) {
    const st = r[C.state], tru = r[C.accepted] && r[C.centroid_err_px] !== null && r[C.centroid_err_px] < 20;
    const bx = r[C.bore_x_px], by = r[C.bore_y_px], sp = px === null ? null : Math.hypot(bx - px, by - py) * 30 / 160; px = bx; py = by;
    if (st === 'ACQUIRING') entered = true;
    if (!entered && st === 'SCANNING' && tru) { g.pile++; g.snr.push(r[C.snr_db]); if (r[C.snr_db] < TH) g.low++; }
    if (v !== null && sp !== null && !det && r[C.truth_visible]) { g.visPre++; if (sp < 0.5 * v) g.visPreSlow++; }
    if (!det && tru) { det = true; if (v !== null && sp !== null) { g.spd.push(sp); if (sp < 0.5 * v) g.firstSlow++; } }
    if (st === 'TRACKING') locked = true;
    if (!locked && st === 'ACQUIRING' && prev !== 'ACQUIRING') g.epis++;
    if (!locked && prev === 'ACQUIRING' && st === 'SCANNING') g.fall++;
    prev = st;
  }
  if (det) g.det++; if (det && locked) g.lock++;
}
const med = x => { const s = [...x].sort((p, q) => p - q); return s.length ? s[Math.floor((s.length - 1) / 2)] : NaN; };
const rows = Object.values(G).sort((p, q) => (p.v !== null && q.v !== null ? p.v - q.v : p.key < q.key ? -1 : 1));
const lane = rows.some(g => g.v !== null);
console.log(`| group | runs | detected | locked ≤ 15 s given detected | pre-lock ACQUIRING episodes | fallbacks to SCANNING | accepted-unconfirmed SCANNING frames per run | of which SNR < ${TH} dB | median SNR dB |${lane ? ' first detections at < ½ commanded speed | pre-detection visible frames at < ½ speed | median camera speed at first detection °/s |' : ''}`);
console.log(`|---|---|---|---|---|---|---|---|---|${lane ? '---|---|---|' : ''}`);
for (const g of rows) console.log(`| ${g.key} | ${g.runs} | ${g.det} | ${g.lock}/${g.det} | ${g.epis} | ${g.fall} | ${(g.pile / g.runs).toFixed(1)} | ${(100 * g.low / Math.max(1, g.pile)).toFixed(0)} % | ${med(g.snr).toFixed(1)} |${lane ? ` ${(100 * g.firstSlow / Math.max(1, g.spd.length)).toFixed(0)} % | ${(100 * g.visPreSlow / Math.max(1, g.visPre)).toFixed(0)} % | ${med(g.spd).toFixed(2)} |` : ''}`);

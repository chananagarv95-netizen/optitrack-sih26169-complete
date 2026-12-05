/**
 * Phase 4D feasibility engine — calibration from DEVELOPMENT data only (Phase 4C campaigns, physical smear; these
 * seeds are never used for Phase 4D evaluation). Produces:
 *   obs[sigma][L][bin]  over SCANNING frames with the beacon centre inside the image (not occluded):
 *                       n, acc (accepted with centroid error < 20 px), good (acc AND snr_db >= 20 dB, the CGT
 *                       acquire condition), per 1 px smear bin (smear = eta * |delta truth_uv|)
 *   handover[pull][slew][offBin]  time from entering ACQUIRING to the first TRACKING frame (Infinity if never within
 *                       the run), by pull-in mode, slew limit and the beacon's offset from the image centre at entry
 *   v1.1 (2026-10-03, dev data only): each obs bin also counts frame PAIRS (previous frame also SCANNING + inside):
 *     pg = previous good, gg = good after good, pb = previous not good, gb = good after not good — first-order Markov
 *     confirmation, because marginal frames are positively correlated (sigma 10, 28-32 px: P(good) 0.16, P(good|good) 0.50).
 *                       (40 px bins), for entries on the true beacon.
 *   node research/acquisition-feasibility/calibrate.mjs <campaignDir> ...  > calibration.json
 */
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { gunzipSync } from 'node:zlib';
const obs = {}, hand = {}, sources = [];
for (const dir of process.argv.slice(2)) {
  let nRuns = 0;
  for (const f of readdirSync(join(dir, 'runs'))) {
    const d = JSON.parse(gunzipSync(readFileSync(join(dir, 'runs', f)))); nRuns++;
    const c = d.config, C = Object.fromEntries(d.columns.map((x, i) => [x, i])), eta = c.exposure_fraction ?? 0.6;
    if ((c.smear_model ?? 'physical-by-tree') === 'clamp24') continue;
    const W = c.resolution?.width ?? 640, H = c.resolution?.height ?? 480;
    const noise = (Array.isArray(c.noise) ? c.noise : c.noise ? [c.noise] : []).filter(n => n.type !== 'none');
    if (noise.some(n => n.type !== 'gaussian')) continue;   // calibration covers Gaussian sensor noise only
    const sigma = noise.reduce((a, n) => a + n.sigma, 0);
    if (c.jitter_px_per_frame || c.platform_motion?.amplitude_px_per_frame || c.vibration || c.turbulence || c.gust || c.glint || (c.atmosphere ?? 'clear') !== 'clear') continue;
    const L = c.detector_smear_tolerance_px ?? 0, pull = c.cgt?.pull_in ?? 'pid', slew = c.gimbal_rate_deg_s ?? 5;
    const T = (obs[sigma] ??= {})[L] ??= {};
    let pu = NaN, pv = NaN, entry = null, lockT = null, prevGood = null;
    for (const r of d.rows) {
      const u = r[C.truth_u], v = r[C.truth_v], st = r[C.state];
      const s = Number.isFinite(pu) && u !== null ? eta * Math.hypot(u - pu, v - pv) : null;
      const inside = u !== null && u >= 0 && u <= W - 1 && v >= 0 && v <= H - 1 && !r[C.occluded];
      if (st === 'SCANNING' && inside && s !== null) {
        const b = Math.floor(s), cell = (T[b] ??= { n: 0, acc: 0, good: 0, pg: 0, gg: 0, pb: 0, gb: 0 });
        const acc = r[C.accepted] && r[C.centroid_err_px] !== null && r[C.centroid_err_px] < 20, good = !!(acc && r[C.snr_db] >= 20);
        cell.n++; if (acc) { cell.acc++; if (good) cell.good++; }
        if (prevGood === true) { cell.pg++; if (good) cell.gg++; } else if (prevGood === false) { cell.pb++; if (good) cell.gb++; }
        prevGood = good;
      } else prevGood = null;
      if (entry === null && st === 'ACQUIRING' && inside && r[C.centroid_err_px] !== null && r[C.centroid_err_px] < 20) entry = { t: r[C.t], off: Math.hypot(u - W / 2, v - H / 2) };
      if (entry !== null && lockT === null && st === 'TRACKING') lockT = r[C.t];
      pu = u ?? NaN; pv = v ?? NaN;
    }
    if (entry) { const key = Math.min(7, Math.floor(entry.off / 40)); ((((hand[pull] ??= {})[slew] ??= {})[key]) ??= []).push(lockT === null ? null : +(lockT - entry.t).toFixed(4)); }
  }
  sources.push({ dir, runs: nRuns });
}
console.log(JSON.stringify({ written: new Date().toISOString(), sources, obs, handover: hand }));

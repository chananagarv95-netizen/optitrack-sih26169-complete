/**
 * Phase 4D supplementary per-run extract (pre-registered secondary metrics, entry 4D-1), read-only over runs/*.json.gz.
 * Complements scripts/phase4c/extract.mjs (acquisition, PS rows, false / wrong locks, early-lock error, reacquisition).
 *   tVisCentre   first frame with the beacon centre inside the image (truth_u/v; the engine's definition), s, or null
 *   v2l          acquisition (first TRACKING) - tVisCentre, s, or null
 *   scanVis      SCANNING frames with the beacon centre visible; scanAcc: of those, true accepted (centroid err < 20 px)
 *   scanAccAll   all accepted SCANNING frames (detector load, incl. false); pileUp: true-accepted SCANNING frames before
 *                the first ACQUIRING
 *   smearMed / smearP95 / smearMax   smear (eta*|delta truth_uv|) over visible SCANNING frames, px
 *   holdFrames   frames with planner_mode CANDIDATE_HOLD
 *   trackRmsPx   RMS of truth_err_px over TRACKING frames (null if never locked)
 *   cmdChanges   frames whose commanded (az, el) rate differs from the previous frame's (actuator command count)
 *   cmdSlewDeg   total commanded slew, sum |cmd rate| * dt, deg
 *   node scripts/phase4d/extract-4d.mjs <campaignDir>  -> <campaignDir>/phase4d-extract.json
 */
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { gunzipSync } from 'node:zlib';
const dir = process.argv[2], out = [];
const q = (a, p) => (a.length ? [...a].sort((x, y) => x - y)[Math.min(a.length - 1, Math.floor(p * a.length))] : null);
for (const f of readdirSync(join(dir, 'runs'))) {
  const d = JSON.parse(gunzipSync(readFileSync(join(dir, 'runs', f))));
  const C = Object.fromEntries(d.columns.map((c, i) => [c, i])), eta = d.config.exposure_fraction ?? 0.6;
  const W = d.config.resolution?.width ?? 640, H = d.config.resolution?.height ?? 480;
  let cmdChanges = 0, cmdSlew = 0, pa = null, pe = null, tPrev = 0, tVis = null, acq = null, scanVis = 0, scanAcc = 0, scanAccAll = 0, pileUp = 0, entered = false, hold = 0, pu = NaN, pv = NaN, se = 0, sn = 0;
  const sm = [];
  for (const r of d.rows) {
    const u = r[C.truth_u], v = r[C.truth_v], st = r[C.state], t = r[C.t];
    const inside = u !== null && u >= 0 && u <= W - 1 && v >= 0 && v <= H - 1 && !r[C.occluded];
    const s = Number.isFinite(pu) && u !== null ? eta * Math.hypot(u - pu, v - pv) : null;
    if (inside && tVis === null) tVis = t;
    if (acq === null && st === 'TRACKING') acq = t;
    if (st === 'ACQUIRING') entered = true;
    const tru = r[C.accepted] && r[C.centroid_err_px] !== null && r[C.centroid_err_px] < 20;
    if (st === 'SCANNING') {
      if (r[C.accepted]) scanAccAll++;
      if (inside) { scanVis++; if (tru) scanAcc++; if (s !== null) sm.push(s); }
      if (!entered && tru) pileUp++;
    }
    if (r[C.planner_mode] === 'CANDIDATE_HOLD') hold++;
    const ca = r[C.cmd_az_deg_s] ?? 0, ce = r[C.cmd_el_deg_s] ?? 0;
    if (pa !== null && (ca !== pa || ce !== pe)) cmdChanges++;
    cmdSlew += Math.hypot(ca, ce) * Math.max(0, t - tPrev); pa = ca; pe = ce; tPrev = t;
    if (st === 'TRACKING' && r[C.truth_err_px] !== null) { se += r[C.truth_err_px] ** 2; sn++; }
    pu = u ?? NaN; pv = v ?? NaN;
  }
  out.push({ cell: d.cell_id, seed: d.seed, arm: d.arm, tVisCentre: tVis, acq, v2l: acq !== null && tVis !== null ? +(acq - tVis).toFixed(4) : null,
    scanVis, scanAcc, scanAccAll, pileUp, smearMed: q(sm, 0.5), smearP95: q(sm, 0.95), smearMax: sm.length ? Math.max(...sm) : null, holdFrames: hold,
    trackRmsPx: sn ? +Math.sqrt(se / sn).toFixed(3) : null, cmdChanges, cmdSlewDeg: +cmdSlew.toFixed(2) });
}
writeFileSync(join(dir, 'phase4d-extract.json'), JSON.stringify(out));
console.log(`extract-4d: ${out.length} runs -> ${join(dir, 'phase4d-extract.json')}`);

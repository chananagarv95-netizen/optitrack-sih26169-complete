/**
 * Phase 4C: reduce one campaign directory (scripts/fsoc-darkhorse-campaign.mjs output) to compact
 * per-run records for the pre-registered decision scripts. Read-only over evals/*.json and the raw
 * per-frame logs runs/*.json.gz. Definitions are those fixed in docs/phase4c/PREREGISTRATION_LOG.md.
 *   node scripts/phase4c/extract.mjs <campaignDir>   ->  <campaignDir>/phase4c-extract.json
 * Per run:
 *   acq            first TRACKING time (s) or null           (PS-16 cold acquisition)
 *   firstVisible   first frame the target is truth-visible (s) or null
 *   firstTrueAcc   first accepted detection with centroid error < 20 px (s) or null
 *   handover       firstTrueAcc -> acq (s) or null
 *   visFrames, visAccepted   truth-visible frames / of which accepted
 *   smearBins      { binLo(px, 2 px bins): [visible frames, accepted] } using smear = eta * |d truth_uv|
 *   chatter        1 if TRACKING -> ACQUIRING within 1 s of the first lock
 *   earlyErrMax    max truth_err_px over the first 2 s after the first lock
 *   reacq          [s] per occlusion end: occlusion end -> next TRACKING (only if not TRACKING at the end)
 *   plus the runner's metrics: falseLocks, wrongLocks, ps17, ps18, contradiction
 */
import { readdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { gunzipSync } from 'node:zlib';
const dir = process.argv[2];
const evals = new Map(readdirSync(join(dir, 'evals')).map(f => { const e = JSON.parse(readFileSync(join(dir, 'evals', f), 'utf8')); return [e.run_id, e]; }));
const out = [];
for (const f of readdirSync(join(dir, 'runs'))) {
  const d = JSON.parse(gunzipSync(readFileSync(join(dir, 'runs', f))).toString());
  const C = Object.fromEntries(d.columns.map((c, i) => [c, i])), R = d.rows, eta = d.config.exposure_fraction ?? 0.6;
  const e = evals.get(d.run_id);
  let acq = null, firstVisible = null, firstTrueAcc = null, visFrames = 0, visAccepted = 0, chatter = 0, earlyErrMax = 0;
  const bins = {}, reacq = [];
  let prevU = NaN, prevV = NaN, lockedAt = null, prevState = null, prevOcc = false;
  for (const r of R) {
    const t = r[C.t], st = r[C.state], vis = r[C.truth_visible], acc = r[C.accepted], u = r[C.truth_u], v = r[C.truth_v];
    if (acq === null && st === 'TRACKING') acq = t;
    if (vis && firstVisible === null) firstVisible = t;
    if (firstTrueAcc === null && acc && r[C.centroid_err_px] !== null && r[C.centroid_err_px] < 20) firstTrueAcc = t;
    const s = Number.isFinite(prevU) && u !== null && v !== null ? eta * Math.hypot(u - prevU, v - prevV) : null;
    if (vis) { visFrames++; if (acc) visAccepted++; if (s !== null) { const b = 2 * Math.floor(s / 2); (bins[b] ??= [0, 0])[0]++; if (acc) bins[b][1]++; } }
    if (lockedAt === null && st === 'TRACKING') lockedAt = t;
    if (lockedAt !== null && t <= lockedAt + 1 && prevState === 'TRACKING' && st === 'ACQUIRING') chatter = 1;
    if (lockedAt !== null && t <= lockedAt + 2 && r[C.truth_err_px] !== null) earlyErrMax = Math.max(earlyErrMax, r[C.truth_err_px]);
    const occ = !!r[C.occluded];
    if (prevOcc && !occ) reacq.push({ end: t, pending: st !== 'TRACKING' });
    for (const q of reacq) if (q.pending && st === 'TRACKING') { q.s = t - q.end; q.pending = false; }
    prevOcc = occ; prevState = st; prevU = u ?? NaN; prevV = v ?? NaN;
  }
  out.push({ run_id: d.run_id, cell: d.cell_id, seed: d.seed, arm: d.arm, acq, firstVisible, firstTrueAcc,
    handover: firstTrueAcc !== null && acq !== null && acq >= firstTrueAcc ? acq - firstTrueAcc : null,
    visFrames, visAccepted, smearBins: bins, chatter, earlyErrMax: lockedAt === null ? null : earlyErrMax,
    reacq: reacq.map(q => (q.pending ? null : (q.s ?? 0))),
    falseLocks: e?.metrics.false_lock_events ?? null, wrongLocks: e?.metrics.wrong_target_lock_events ?? null,
    ps17: e?.rows['PS-17 tracking error'] === 'PASS' ? 1 : 0, ps18: e?.rows['PS-18 target loss'] === 'PASS' ? 1 : 0,
    contradiction: e ? (Object.values(e.classification).includes('ENVELOPE_CONTRADICTION') ? 1 : 0) : 0 });
}
writeFileSync(join(dir, 'phase4c-extract.json'), JSON.stringify(out));
console.log(`extract: ${out.length} runs -> ${join(dir, 'phase4c-extract.json')}`);

/**
 * Paired probe (fresh seeds 70000-70019): does the DEFAULT PS profile (strict geometry gate,
 * detector_smear_tolerance_px absent) acquire as the campaign (smear tolerance 24 px) did?
 * PS defaults otherwise: random start, linear motion, 5 deg/s, 15 s, no disturbance.
 * Read-only measurement; nothing is tuned.   node scripts/phase3/acq-smear-probe.mjs [n]
 */
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
const L = p => createRequire(import.meta.url)(resolve(import.meta.dirname, '../../.backend', p));
const { createSimulationRun } = L('backend/sim-run.js'), { SimulationSchema } = L('backend/schema.js');
const n = Number(process.argv[2] ?? 20), rows = [];
for (const policy of ['baseline', 'cgt']) for (const smear of [0, 24]) {
  const acq = [], fpsS = [];
  for (let s = 0; s < n; s++) {
    const cfg = SimulationSchema.parse({ profile: 'PS26169_COMPLIANCE', duration_s: 15, realtime: false, seed: 70000 + s, motion: 'linear', ...(policy === 'cgt' ? { tracker_policy: 'cgt' } : {}), ...(smear ? { detector_smear_tolerance_px: smear } : {}) });
    const run = createSimulationRun(cfg); let first = null, inView = null;
    for (let i = 0; i < run.steps; i++) { const { frame, sample } = run.step(); if (inView === null && frame.truth.visible && Number.isFinite(frame.truth.u)) inView = frame.t; if (first === null && sample.state === 'TRACKING') first = frame.t; }
    acq.push({ first, inView });
  }
  const got = acq.filter(a => a.first !== null), le2 = got.filter(a => a.first <= 2).length, sorted = got.map(a => a.first).sort((a, b) => a - b);
  const seenNotLocked = acq.filter(a => a.inView !== null && a.first === null).length;
  rows.push({ policy, smear_tolerance_px: smear, runs: n, acquired_15s: got.length, acquired_le_2s: le2, median_acq_s: sorted.length ? +sorted[Math.floor(sorted.length / 2)].toFixed(3) : null, target_entered_view_but_never_locked: seenNotLocked });
}
console.table(rows);

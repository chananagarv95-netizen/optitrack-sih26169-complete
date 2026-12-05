/** PS-16 outcomes of the confirm-v2 campaign (SIMULATED) grouped by the envelope's pre-run label
 *  and arm, plus the DERIVED coverage bound at 5 and 10 deg/s.  node scripts/phase3/acq-by-envelope.mjs */
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
const R = createRequire(import.meta.url), ROOT = resolve(import.meta.dirname, '../..');
const runs = Object.values(R(resolve(ROOT, 'docs/darkhorse-tier1/campaign/confirm-v2/results.json')));
const t = {};
for (const x of runs) { const k = `${x.feasibility['PS-16 acquisition']} | ${x.arm}`; const o = (t[k] ??= { n: 0, pass: 0, never: 0, acq: [] }); o.n++; o.pass += x.rows['PS-16 acquisition'] === 'PASS'; if (x.metrics.acquisition_s == null) o.never++; else o.acq.push(x.metrics.acquisition_s); }
for (const [k, o] of Object.entries(t).sort()) { o.acq.sort((a, b) => a - b); console.log(`${k.padEnd(36)} n ${o.n}  PS-16 pass ${o.pass}  never acquired ${o.never}  median acq ${o.acq.length ? o.acq[Math.floor(o.acq.length / 2)].toFixed(2) : '—'} s`); }
const E = R(resolve(ROOT, '.backend/sim/envelope.js'));
for (const v of [5, 10]) {
  const g = E.evaluateEnvelope({ resolution: { width: 640, height: 480 }, fovDeg: { x: 4, y: 3 }, screenPx: { width: 2000, height: 2000 }, slewDegS: { pan: v, tilt: v }, targetRateDegS: 1.1, jitterPx: 0, jitterSemantics: 'excursion', platformPxPerFrame: 0, fps: 30, dwellS: { acquire: 3 / 30, lock: 8 / 30, reacquire: 2 / 30 }, missToleranceS: 2 / 30, lockEnterDeg: 0.11, lagS: 0, thresholds: { acquisitionS: 2, errorPx: 10, lossPercent: 5, reacquisitionS: 1, fps: 20 } });
  const q = g.rows.find(r => r.row === 'PS-16 acquisition').quantities;
  console.log(`DERIVED ${v} deg/s: screen ${g.geometry.screen_area_deg2.toFixed(1)} deg^2, search time ${q.search_time_s.toFixed(3)} s, blind coverage upper bound ${(100 * q.blind_coverage_fraction_upper).toFixed(1)} %`);
}

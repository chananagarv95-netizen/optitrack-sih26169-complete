// Phase 5: assert the observability classification reproduces the Phase 4C A3 regime map (P1, 16/16 on fresh seeds).
import { createRequire } from 'node:module';
const { assessObservability } = createRequire(import.meta.url)(process.cwd() + '/.backend/sim/observability.js');
const base = { gimbal_rate_deg_s: 10, detector_smear_tolerance_px: 38, motion: 'linear', fps: 30, resolution: { width: 640 }, fov_deg: { x: 4 } };
const want = { 10: { 3: 'OBSERVABLE', 8: 'OBSERVABLE', 9: 'MARGINAL', 10: 'MARGINAL' }, 20: { 4: 'OBSERVABLE', 5: 'MARGINAL', 6: 'MARGINAL', 7: 'UNOBSERVABLE', 10: 'UNOBSERVABLE' } };
let ok = 0, n = 0;
for (const [sg, m] of Object.entries(want)) for (const [v, st] of Object.entries(m)) {
  const a = assessObservability({ ...base, noise: [{ type: 'gaussian', sigma: +sg }], cgt: { search_speed_deg_s: +v } }); n++;
  if (a.status === st) ok++; else console.log('MISMATCH', sg, v, a.status, 'want', st, a.smear_px, a.confirmation_edge_px, a.detection_edge_px);
}
const clean = assessObservability({ ...base, cgt: { search_speed_deg_s: 10 } });
if (clean.status !== 'OBSERVABLE') { console.log('MISMATCH clean 10'); } else ok++, n++;
const jit = assessObservability({ ...base, jitter_px_per_frame: 10 }); if (jit.outside_validated_domain) ok++; n++;
const tol24 = assessObservability({ ...base, detector_smear_tolerance_px: 24, cgt: { search_speed_deg_s: 10 } }); if (tol24.status === 'UNOBSERVABLE' && tol24.limiting === 'gate') ok++; n++;
console.log(`observability-selfcheck: ${ok}/${n} ${ok === n ? 'PASS' : 'FAIL'}`); process.exitCode = ok === n ? 0 : 1;

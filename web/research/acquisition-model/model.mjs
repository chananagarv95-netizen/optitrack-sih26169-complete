/**
 * Phase 4C R1 — camera coarse-loop acquisition / observability model (EXPERIMENTAL analysis module).
 * Not part of the product: nothing in src/ imports it, and it never feeds a PS row.
 *
 * Written from first principles in Phase 4C, independently of the Phase 4B strand's scratch
 * model (docs/phase4b/raw/LIT_ACQUISITION_SMEAR.md §d.3), so the two can be cross-checked.
 * The structure is prior art and is NOT claimed as novel:
 *  - coverage x per-look detectability (Koopman's sweep rate W(v)·v; Mallett & Brennan 1963);
 *  - camera-blur detection loss vs speed (Lanča et al. 2025);
 *  - trailing loss split into a detection-algorithm part and an SNR part (Jones et al. 2018);
 *  - star-tracker peak ∝ 1/v (Wei 2014; Yan 2016);
 *  - v <= actuator limit and blur <= tolerance as coverage constraints (Tankasala 2022).
 * See docs/PHASE4B_FSOC_RESEARCH_LEDGER.md §4.2.
 *
 * Model (per frame; image px; deg; s):
 *   smear           s = eta * w_img / f, with w_img the beacon's image-plane speed (px/s)
 *   gate ratio      Gamma_g = s / (L + 2): the detector's smear branch accepts a streak whose extent
 *                   along the motion, b + s, is <= b + 2 + L (src/sim/detector.ts geometryOk)
 *   photometric     peak(s) = A0 * (max copies covering one pixel) / steps for the renderer's
 *                   flux-split copies (src/sim/imageSynth.ts, <= 7 copies along the smear)
 *                   Gamma_p = peak(s) / (kSigma * sigma_tot), sigma_tot = sqrt(read^2 + sigma_n^2)
 *   per-frame Pd    Pd = 1[Gamma_g <= 1] * Phi((peak - kSigma*sigma_tot) / sigma_tot)
 *   coverage        first-visibility time t_vis(x) of a uniformly placed static target, from an exact
 *                   kinematic sweep of the planner's own deterministic waypoints (no target information)
 *   acquisition     t_lock(x) = t_vis(x) + (frames to first detection) / f + h(cell),
 *                   with h = first-visible -> lock fitted on dev seeds only (A2-dev)
 *   outputs         P(lock <= T), RMST(15 s), and the predicted feasibility / observability boundary
 */
import { createRequire } from 'node:module';
import { resolve } from 'node:path';

export const RENDER = { A0: 210, readSigma: 3.2, beaconPx: 10, maxCopies: 7, kSigma: 5 };

/** Normal CDF (Abramowitz–Stegun 7.1.26 via erf). */
export function Phi(x) {
  const t = 1 / (1 + 0.3275911 * Math.abs(x) / Math.SQRT2);
  const y = 1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-(x * x) / 2);
  return x >= 0 ? (1 + y) / 2 : (1 - y) / 2;
}

/** Peak DN of the renderer's streak: `steps` copies of a b-px square, each A0/steps, centred at
 *  offsets s*(k/(steps-1) - 1/2). Exact max over a fine 1-D grid along the motion. */
export function streakPeak(s, A0 = RENDER.A0, b = RENDER.beaconPx) {
  const steps = Math.max(1, Math.min(RENDER.maxCopies, Math.round(s)));
  if (steps === 1) return A0;
  const off = Array.from({ length: steps }, (_, k) => s * (k / (steps - 1) - 0.5));
  let best = 0;
  for (let x = -s / 2 - b; x <= s / 2 + b; x += 0.05) {
    let n = 0; for (const o of off) if (Math.abs(x - o) <= b / 2) n++;
    best = Math.max(best, n);
  }
  return A0 * best / steps;
}

/** Normalised observability of one frame. s = smear px, L = detector smear tolerance px (0 = strict). */
export function observability(s, L, sigmaN) {
  const sigmaTot = Math.hypot(RENDER.readSigma, sigmaN), peak = streakPeak(s);
  const gammaG = s / (L + 2), gammaP = peak / (RENDER.kSigma * sigmaTot);
  const pd = (gammaG <= 1 ? 1 : 0) * Phi((peak - RENDER.kSigma * sigmaTot) / sigmaTot);
  return { s, gammaG, gammaP, peak, sigmaTot, pd };
}

/** Smear for a camera moving at v deg/s along the path (plus target rate rt), eta, fps, k px/deg. */
export const smearPx = (v, { eta = 0.6, fps = 30, k = 160, rt = 0 } = {}) => eta * (v + rt) * k / fps;

/** Search geometry of the PS profile, read from the engine itself (no target information used). */
export function psGeometry(backend, { slew, searchSpeed = 0 }) {
  const L = p => createRequire(import.meta.url)(resolve(backend, p));
  const { createSimulationRun } = L('backend/sim-run.js'), { SimulationSchema } = L('backend/schema.js');
  const r = createSimulationRun(SimulationSchema.parse({ profile: 'PS26169_COMPLIANCE', duration_s: 1, realtime: false, seed: 1, motion: 'linear', gimbal_rate_deg_s: slew, tracker_policy: 'cgt', cgt: { cold_search: 'lawnmower', ...(searchSpeed ? { search_speed_deg_s: searchSpeed } : {}) } }));
  const e = r.engine, g = e.searchSup.searchGeometry(), path = e.searchSup.planner.path.map(p => ({ ...p }));
  return { screen: e.screenBox(), footprint: g.fov, speed: g.speed, path, k: 1 / e.ifovDeg };
}

/**
 * Exact kinematic sweep of the waypoint path (both axes move together; leg time = max axis time),
 * sampled per frame. For every cell of a 0.05 deg grid returns the first frame it is inside the
 * detectable footprint, and how many consecutive frames it then stays inside, plus the boresight
 * speed (deg/s, vector) of every frame.
 */
export function sweep(geo, { fps = 30, T = 15, cell = 0.05 } = {}) {
  const { screen: S, footprint: F, speed: V, path } = geo;
  const nx = Math.round((S.az1 - S.az0) / cell), ny = Math.round((S.el1 - S.el0) / cell);
  const first = new Int32Array(nx * ny).fill(-1), dwell = new Int32Array(nx * ny);
  const legs = []; let t0 = 0;
  for (let i = 1; i < path.length; i++) { const a = path[i - 1], b = path[i]; const dt = Math.max(Math.abs(b.az - a.az) / V.az, Math.abs(b.el - a.el) / V.el); legs.push({ a, b, t0, dt }); t0 += dt; }
  const pose = t => { for (const l of legs) if (t <= l.t0 + l.dt) { const f = l.dt ? (t - l.t0) / l.dt : 1; return { az: l.a.az + f * (l.b.az - l.a.az), el: l.a.el + f * (l.b.el - l.a.el), v: l.dt ? Math.hypot(l.b.az - l.a.az, l.b.el - l.a.el) / l.dt : 0 }; } const z = path[path.length - 1]; return { az: z.az, el: z.el, v: 0 }; };
  const speeds = [], inside = new Uint8Array(nx * ny);
  for (let fI = 0; fI <= T * fps; fI++) {
    const p = pose(fI / fps); speeds.push(p.v);
    const i0 = Math.max(0, Math.floor((p.az - F.az / 2 - S.az0) / cell)), i1 = Math.min(nx - 1, Math.floor((p.az + F.az / 2 - S.az0) / cell));
    const j0 = Math.max(0, Math.floor((p.el - F.el / 2 - S.el0) / cell)), j1 = Math.min(ny - 1, Math.floor((p.el + F.el / 2 - S.el0) / cell));
    const now = new Uint8Array(nx * ny);
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const c = j * nx + i; now[c] = 1;
      if (first[c] < 0) first[c] = fI;
      if (first[c] >= 0 && inside[c] !== 2) { if (now[c]) dwell[c]++; }
    }
    for (let c = 0; c < nx * ny; c++) if (first[c] >= 0 && inside[c] !== 2) inside[c] = now[c] ? 1 : 2;
  }
  return { first, dwell, speeds, nx, ny, legsEnd: t0 };
}

/**
 * Predicted acquisition for one cell.
 * opts: slew (actuator limit, deg/s), searchSpeed (0 = planner default), sigmaN (DN), L (px tolerance),
 *       eta, fps, h (handover s, fitted on dev), T (P(lock <= T) horizon, default 2), horizon 15 s.
 */
export function predict(backend, opts) {
  const { slew, searchSpeed = 0, sigmaN = 0, L, eta = 0.6, fps = 30, h, T = 2, horizon = 15 } = opts;
  const geo = psGeometry(backend, { slew, searchSpeed });
  const sw = sweep(geo, { fps, T: horizon });
  let okT = 0, rmst = 0, n = 0, pdSum = 0;
  for (let c = 0; c < sw.first.length; c++) {
    if (sw.first[c] < 0) { n++; rmst += horizon; continue; }
    const fV = sw.first[c], v = sw.speeds[Math.min(fV, sw.speeds.length - 1)];
    const ob = observability(smearPx(v, { eta, fps, k: geo.k }), L, sigmaN);
    // Frames until the first detection while the cell stays in view; a miss on this pass means
    // the cell is acquired on the next coverage (approximated by the end of the pattern).
    const N = Math.max(1, sw.dwell[c]), pPass = 1 - (1 - ob.pd) ** N;
    const eWait = ob.pd > 0 ? Math.min(N, (1 - ob.pd) / ob.pd) : N;
    const tFirst = fV / fps + eWait / fps + h;
    const tLock = pPass * tFirst + (1 - pPass) * Math.max(tFirst, sw.legsEnd + h);
    okT += pPass * (tFirst <= T ? 1 : 0); rmst += Math.min(horizon, tLock); pdSum += ob.pd; n++;
  }
  const vSearch = Math.max(geo.speed.az, geo.speed.el);
  return { pLockT: okT / n, rmst: rmst / n, meanPdAtEntry: pdSum / n, searchSpeed: vSearch, smearAtSearch: smearPx(vSearch, { eta, fps, k: geo.k }),
    gate: observability(smearPx(vSearch, { eta, fps, k: geo.k }), L, sigmaN), coverageEnd_s: sw.legsEnd };
}

// --- self-check (numbers checked by hand from the definitions) -----------------------------
if (process.argv[2] === '--selfcheck') {
  const assert = (c, m) => { if (!c) { console.error('FAIL', m); process.exit(1); } };
  assert(Math.abs(Phi(0) - 0.5) < 1e-9 && Math.abs(Phi(1.96) - 0.975) < 1e-3, 'Phi');
  assert(streakPeak(0) === 210 && streakPeak(1) === 210, 'no-smear peak = A0');
  assert(Math.abs(streakPeak(6) - 210) < 1e-9, 's=6: all 6 copies overlap one pixel (spacing 1.2 < 10)');
  assert(streakPeak(60) < 105 && streakPeak(60) > 0, 'long streak dims');
  assert(Math.abs(smearPx(5) - 16) < 1e-9, '5 deg/s -> 16 px at eta 0.6, 160 px/deg, 30 fps');
  const o = observability(16, 22, 0); assert(o.gammaG < 1 && o.pd > 0.999, 'derived tolerance accepts 5 deg/s, clean');
  assert(observability(16, 0, 0).pd === 0, 'strict gate rejects 16 px smear');
  console.log('model selfcheck OK', { peak16: streakPeak(16).toFixed(1), peak32: streakPeak(32).toFixed(1), gammaP_s20_v10: observability(32, 38, 20).gammaP.toFixed(3) });
}

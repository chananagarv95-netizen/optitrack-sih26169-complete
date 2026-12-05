/**
 * Phase 4D acquisition feasibility engine (RESEARCH; not in any control path).
 *
 * Decomposition (docs/PHASE4D_ACQUISITION_MODEL.md):
 *   T_lock = T_vis + (T_conf - T_vis) + h
 *   T_vis   cold start -> first frame with the beacon centre in the image. EXACT: camera path from an occluded run of the
 *           same search configuration (open-loop until confirmation, verified) x the target's bearing path (seed, motion),
 *           projected with the engine's own camera.
 *   T_conf  first frame completing CGT confirmation: 3 consecutive "good" frames (accepted and SNR >= 20 dB). Per-frame
 *           P(accepted), P(good) come from calibration tables over DEV data, keyed by noise sigma, gate L and smear (1 px).
 *   h       ACQUIRING -> TRACKING handover, sampled from the DEV distribution for (pull-in, slew, offset at entry).
 * Optional candidate hold (Phase 4D, opt-in): on an accepted frame in SCANNING the camera stops for up to N frames,
 * released after 2 frames without an accepted detection, refractory 15 frames (modelled as an instantaneous stop).
 *
 * Feasibility labels per run for a target time T (default 2 s):
 *   ORACLE_INFEASIBLE        even a known-direction slew cannot lock in T (the existing envelope, src/sim/envelope.ts)
 *   COVERAGE_LIMITED         this policy's path does not bring the beacon into view before T - h_min
 *   OBSERVABILITY_LIMITED    visible early enough, but P(confirm before T - h_min) < 5 %
 *   HANDOVER_LIMITED         P(confirm before T - h_min) >= 5 %, but P(lock <= T) < 5 %
 *   FEASIBLE_STOCHASTIC      P(lock <= T) >= 5 %: a miss is a stochastic / algorithmic outcome, not a geometric limit
 */
import { projector } from './geometry.mjs';

const BACKOFF_N = 40;
/** Per-frame probabilities (accepted, good) for smear s. Back-off when a bin has < 40 frames: same sigma at L = 38
 *  if the gate passes (s <= L + 2), else 0 (the gate edge is validated: B1 97.9 %, EXP-C1 100 %). */
export function obsLookup(cal, sigma, L) {
  const T = cal.obs[sigma]?.[L] ?? {}, T38 = cal.obs[sigma]?.[38] ?? {};
  return s => {
    const b = Math.floor(s);
    let c = T[b];
    if (!c || c.n < BACKOFF_N) { if (s > L + 2) return [0, 0, 0, 0]; c = T38[b]; }
    if (!c || c.n < BACKOFF_N) { // beyond calibrated range: nearest calibrated bin below, else 0
      for (let k = b - 1; k >= 0; k--) { const x = T[k] ?? T38[k]; if (x && x.n >= BACKOFF_N) { c = x; break; } }
      if (!c) return [0, 0, 0, 0];
    }
    const pg = c.good / c.n, pa = c.acc / c.n;
    // v1.1 Markov: P(good | previous good / not good); fall back to the marginal when a pair count is small
    const pGG = c.pg >= 20 ? c.gg / c.pg : pg, pGB = c.pb >= 20 ? c.gb / c.pb : pg;
    return [pa, pg, pGG, pGB];
  };
}

export function handoverSampler(cal, pull, slew) {
  const bySlew = cal.handover[pull] ?? cal.handover.pid, S = bySlew[slew] ?? bySlew[String(slew)] ?? bySlew['10'] ?? Object.values(bySlew)[0];
  const pooled = Object.values(S).flat();
  return (off, rnd) => {
    const k = Math.min(7, Math.floor(off / 40)); let a = S[k];
    if (!a || a.length < 20) a = pooled;
    const x = a[Math.floor(rnd() * a.length)];
    return x === null ? Infinity : x;
  };
}

export const H_MIN_S = 0.1 + 0.25;   // 3 confirmation frames + the fastest dev handover bin (0.27 s at the image centre)

let s0 = 0; const lcg = seed => { s0 = seed >>> 0 || 1; return () => (s0 = (Math.imul(s0, 1103515245) + 12345) >>> 0) / 2 ** 32; };

/** Predict one run. camPath/tgtPath: frames from geometry.recordRun. Returns per-run statistics over `draws` draws. */
export function predictRun({ camPath, tgtPath, camera, eta, sigma, L, slew, pull = 'pid', hold = 0, cal, draws = 200, T = 2, horizon = 15, seed = 26169 }) {
  const proj = projector(camera), W = camera.width, H = camera.height, n = Math.min(camPath.length, tgtPath.length);
  const ob = obsLookup(cal, sigma, L), hs = handoverSampler(cal, pull, slew), rnd = lcg(seed);
  // Open-loop geometry (no hold): visibility and smear per frame.
  const geo = []; let pu = NaN, pv = NaN;
  for (let i = 0; i < n; i++) {
    const { u, v } = proj(camPath[i].camAz, camPath[i].camEl, tgtPath[i].tgtAz, tgtPath[i].tgtEl);
    geo.push({ t: camPath[i].t, u, v, vis: u >= 0 && u <= W - 1 && v >= 0 && v <= H - 1, s: Number.isFinite(pu) ? eta * Math.hypot(u - pu, v - pv) : 0 });
    pu = u; pv = v;
  }
  const iVis = geo.findIndex(g => g.vis), tVis = iVis >= 0 ? geo[iVis].t : Infinity;
  const tLock = [], tConf = [];
  for (let d = 0; d < draws; d++) {
    let good = 0, entry = -1, j = 0, holding = 0, idle = 0, refr = 0, qu = NaN, qv = NaN, held = null, eu = NaN, ev = NaN, prevVis = false;
    for (let i = 0; i < n; i++) {
      let g = geo[i];
      if (hold > 0 && (held !== null || j !== i)) {   // camera off its open-loop schedule: recompute the geometry
        const cp = held ?? camPath[Math.min(j, n - 1)];
        const { u, v } = proj(cp.camAz, cp.camEl, tgtPath[i].tgtAz, tgtPath[i].tgtEl);
        g = { t: geo[i].t, u, v, vis: u >= 0 && u <= W - 1 && v >= 0 && v <= H - 1, s: Number.isFinite(qu) ? eta * Math.hypot(u - qu, v - qv) : 0 };
      }
      qu = g.u; qv = g.v; eu = g.u; ev = g.v;
      let acc = false;
      if (g.vis) {
        const [pa, pg, pGG = pg, pGB = pg] = ob(g.s), pCond = prevVis ? (good > 0 ? pGG : pGB) : pg;
        const isGood = rnd() < pCond;
        acc = isGood || rnd() < (pa > pg ? (pa - pg) / (1 - pg) : 0);
        good = isGood ? good + 1 : 0;
        if (good >= 3) { entry = i; break; }
      } else good = 0;
      prevVis = g.vis;
      if (hold > 0) {
        if (holding > 0) { idle = acc ? 0 : idle + 1; holding--; if (holding === 0 || idle >= 2) { holding = 0; held = null; refr = 15; } }
        else if (acc && refr === 0) { holding = hold; idle = 0; held = camPath[Math.min(j, n - 1)]; }
        else if (refr > 0) refr--;
        if (holding === 0) j++;
      } else j++;
    }
    if (entry < 0) { tConf.push(Infinity); tLock.push(Infinity); continue; }
    const off = Math.hypot(eu - W / 2, ev - H / 2);   // beacon offset at ACQUIRING entry (actual camera, held or not)
    tConf.push(geo[entry].t); tLock.push(geo[entry].t + hs(off, rnd));
  }
  const mean = a => a.reduce((x, y) => x + y, 0) / a.length;
  const pLe = (a, x) => a.filter(v => v <= x).length / a.length;
  const pConfBy = pLe(tConf, T - H_MIN_S), pLockT = pLe(tLock, T);
  const label = !Number.isFinite(tVis) || tVis > T - H_MIN_S ? 'COVERAGE_LIMITED' : pConfBy < 0.05 ? 'OBSERVABILITY_LIMITED' : pLockT < 0.05 ? 'HANDOVER_LIMITED' : 'FEASIBLE_STOCHASTIC';
  return {
    tVis, pLockT, pLock15: pLe(tLock, horizon), rmst: mean(tLock.map(x => Math.min(horizon, x))),
    pConfBy, medConf: [...tConf].sort((a, b) => a - b)[Math.floor(draws / 2)], label,
    sweepSmearMax: Math.max(0, ...geo.filter(g => g.vis).map(g => g.s)),
  };
}

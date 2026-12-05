/**
 * Dark-Horse T1-C+ — FOV-aware acquisition / reacquisition search planner.
 *
 * Deterministic and explainable: every pattern is a polyline of boresight
 * waypoints computed from geometry alone (no learning, no randomness), flown by
 * a path follower whose per-axis speed stays below the actuator rate limit, so
 * the camera executes the plan it reports. Selected by cgt.cold_search; the
 * default 'spiral' keeps the existing SpiralSearch and never constructs this.
 *
 * Geometry (deg, small-angle az/el; off-axis error < 0.2 % inside 6 deg):
 *   region R     screen (cold) or screen ∩ bbox(99 % posterior ellipse) (warm)
 *   footprint F  FOV minus the target footprint per axis (a target is detectable
 *                only when fully inside the image)
 *   box B        boresight positions whose footprint stays on R: R shrunk by F/2
 *   speed v_i    0.9 x slew limit per axis; lane pitch p_i = k F_i (k = 0.8)
 *   leg time     max_i |b_i - a_i| / v_i  (both axes move together)
 *   swept-area rate at velocity (v_az, v_el): |v_az| F_el + |v_el| F_az, which is
 *                <= |F| |v| (the envelope bound, Cauchy-Schwarz), largest on the
 *                diagonal where both axes run at their limit.
 *
 * Patterns (study arms; A = the existing spiral):
 *   lawnmower (B) boustrophedon lanes at pitch p; orientation (lanes along el or
 *                 az) and start corner chosen to minimise the pass time from the
 *                 current boresight.
 *   centred   (C) concentric rectangular rings around the prior mean (screen
 *                 centre cold, posterior mean warm), K rings evenly spaced out to
 *                 the edge of B (spacing <= p): highest prior density first.
 *   greedy    (D) Stone's optimal-search condition, discretised: from the current
 *                 point fly to the lane-grid waypoint maximising
 *                 (uncovered prior mass swept on the way) / (leg time). With a
 *                 uniform prior this maximises the instantaneous coverage rate
 *                 and so prefers diagonal legs.
 * Before each pass: predicted time-to-cover = sum of leg times; expected first-hit
 * time of a static target drawn from the prior = integral of (1 - covered mass) dt,
 * both from the same ideal kinematics.
 *
 * Termination (never searches forever): a warm pass ends by expanding to cold
 * (WARM_EXPIRED); cold passes repeat (SEARCH_PASS_COMPLETE, the target may have
 * moved into swept ground) until `maxPasses` cold passes since the last lock, then
 * SEARCH_EXHAUSTED: the gimbal holds and only a detection restarts anything. A
 * plan the camera does not follow for STALL_S is abandoned (SEARCH_STALLED).
 */
import { clamp } from './mathx';

/** 'spiral_cs' (Phase 4A, EXPERIMENTAL): cold search on the existing constant-linear-speed
 *  CoverageSearch spiral instead of SpiralSearch; not a planner pattern. */
export type SearchPattern = 'spiral' | 'spiral_cs' | 'lawnmower' | 'centred' | 'greedy';
export type PlannedPattern = Exclude<SearchPattern, 'spiral' | 'spiral_cs'>;
export interface Pt { az: number; el: number }
export interface Box { az0: number; az1: number; el0: number; el1: number }
export interface SearchGeometry {
  region: Box;
  fov: Pt;
  /** Actuator rate limit per axis, deg/s. */
  slew: Pt;
  speed: Pt;
  pitch: Pt;
}
/** Gaussian prior (the retained posterior); null = uniform over the region. */
export interface Prior { az: number; el: number; sAz: number; sEl: number }
export type PlannerReason = 'SEARCH_COLD' | 'SEARCH_WARM' | 'WARM_EXPIRED' | 'SEARCH_PASS_COMPLETE' | 'SEARCH_EXHAUSTED' | 'SEARCH_STALLED';

export const SPEED_FRACTION = 0.9;
const CELL_DEG = 0.1;
const GAIN = 8; // 1/s, follower proportional gain on top of the feed-forward (zeta ~0.7 with the 55 ms actuator lag)
const LAG_MAX_DEG = 0.5; // carrot waits while the camera is further behind than this
const ARRIVE_DEG = 0.05; // waypoint reached (1/3 of the target-footprint margin at 10 px)
const STALL_S = 1;
const DT_PREDICT = 1 / 30;

export const legTime = (a: Pt, b: Pt, v: Pt) => Math.max(Math.abs(b.az - a.az) / v.az, Math.abs(b.el - a.el) / v.el);
export const pathTime = (p: Pt[], v: Pt) => p.slice(1).reduce((s, b, i) => s + legTime(p[i], b, v), 0);

export function geometry(region: Box, fov: Pt, slew: Pt, pitchFraction: number): SearchGeometry {
  return { region, fov, slew, speed: { az: SPEED_FRACTION * slew.az, el: SPEED_FRACTION * slew.el }, pitch: { az: pitchFraction * fov.az, el: pitchFraction * fov.el } };
}
export function boresightBox(g: SearchGeometry): Box {
  const shrink = (lo: number, hi: number, f: number) => (hi - lo > f ? [lo + f / 2, hi - f / 2] : [(lo + hi) / 2, (lo + hi) / 2]);
  const [az0, az1] = shrink(g.region.az0, g.region.az1, g.fov.az), [el0, el1] = shrink(g.region.el0, g.region.el1, g.fov.el);
  return { az0, az1, el0, el1 };
}
/** Evenly spaced lane positions over [lo, hi] with spacing <= pitch. */
export function lanes(lo: number, hi: number, pitch: number): number[] {
  if (hi - lo < 1e-9) return [(lo + hi) / 2];
  const n = Math.ceil((hi - lo) / pitch - 1e-9) + 1;
  return Array.from({ length: n }, (_, i) => lo + (i * (hi - lo)) / (n - 1));
}
const same = (a: Pt, b: Pt) => Math.abs(a.az - b.az) < 1e-9 && Math.abs(a.el - b.el) < 1e-9;
const dedupe = (w: Pt[]) => w.filter((p, i) => i === 0 || !same(p, w[i - 1]));

export function lawnmower(g: SearchGeometry, from: Pt): Pt[] {
  const b = boresightBox(g);
  let best: Pt[] = [], bestT = Infinity;
  for (const alongEl of [true, false]) {
    const ls = alongEl ? lanes(b.az0, b.az1, g.pitch.az) : lanes(b.el0, b.el1, g.pitch.el);
    const [lo, hi] = alongEl ? [b.el0, b.el1] : [b.az0, b.az1];
    for (const rev of [false, true]) for (const flip of [false, true]) {
      const w: Pt[] = [];
      (rev ? [...ls].reverse() : ls).forEach((x, i) => {
        for (const y of (i % 2 === 0) !== flip ? [lo, hi] : [hi, lo]) w.push(alongEl ? { az: x, el: y } : { az: y, el: x });
      });
      const T = pathTime([from, ...w], g.speed);
      if (T < bestT - 1e-9) { best = w; bestT = T; }
    }
  }
  return dedupe(best);
}

export function centred(g: SearchGeometry, centre: Pt): Pt[] {
  const b = boresightBox(g), v = g.speed;
  const c = { az: clamp(centre.az, b.az0, b.az1), el: clamp(centre.el, b.el0, b.el1) };
  const reachAz = Math.max(c.az - b.az0, b.az1 - c.az), reachEl = Math.max(c.el - b.el0, b.el1 - c.el);
  const K = Math.max(1, Math.ceil(Math.max(reachAz / g.pitch.az, reachEl / g.pitch.el) - 1e-9));
  const w: Pt[] = [c];
  for (let k = 1; k <= K; k++) {
    const r = { az0: Math.max(b.az0, c.az - (k * reachAz) / K), az1: Math.min(b.az1, c.az + (k * reachAz) / K), el0: Math.max(b.el0, c.el - (k * reachEl) / K), el1: Math.min(b.el1, c.el + (k * reachEl) / K) };
    const corners = [{ az: r.az0, el: r.el0 }, { az: r.az1, el: r.el0 }, { az: r.az1, el: r.el1 }, { az: r.az0, el: r.el1 }];
    const last = w[w.length - 1];
    let i0 = 0;
    corners.forEach((p, i) => { if (legTime(last, p, v) < legTime(last, corners[i0], v) - 1e-9) i0 = i; });
    for (let j = 0; j <= 4; j++) w.push(corners[(i0 + j) % 4]);
  }
  return dedupe(w);
}

export function greedy(g: SearchGeometry, from: Pt, prior: Prior | null): Pt[] {
  const b = boresightBox(g), grid = new CoverageGrid(g.region, prior), tiles: Pt[] = [];
  for (const az of lanes(b.az0, b.az1, g.pitch.az)) for (const el of lanes(b.el0, b.el1, g.pitch.el)) tiles.push({ az, el });
  const used = new Uint8Array(tiles.length), w: Pt[] = [];
  let cur = from;
  grid.sweep(cur, cur, g.fov);
  for (;;) {
    let best = -1, score = 0;
    for (let i = 0; i < tiles.length; i++) {
      if (used[i]) continue;
      const gain = grid.gain(cur, tiles[i], g.fov);
      if (gain <= 1e-12) { used[i] = 1; continue; }
      const s = gain / (legTime(cur, tiles[i], g.speed) + DT_PREDICT);
      if (s > score * (1 + 1e-9)) { best = i; score = s; }
    }
    if (best < 0) return w;
    used[best] = 1;
    grid.sweep(cur, tiles[best], g.fov);
    cur = tiles[best];
    w.push(cur);
  }
}

export function planPattern(pattern: PlannedPattern, g: SearchGeometry, from: Pt, prior: Prior | null): Pt[] {
  const r = g.region, centre = prior ? { az: prior.az, el: prior.el } : { az: (r.az0 + r.az1) / 2, el: (r.el0 + r.el1) / 2 };
  const w = pattern === 'lawnmower' ? lawnmower(g, from) : pattern === 'centred' ? centred(g, centre) : greedy(g, from, prior);
  return dedupe([from, ...w]);
}

/** Ideal-kinematics prediction of one pass (legs flown at the L-inf leg time, no
 *  corner settling): time-to-cover and expected first-hit time of a static target. */
export function predictPass(path: Pt[], g: SearchGeometry, prior: Prior | null) {
  const timeS = pathTime(path, g.speed), grid = new CoverageGrid(g.region, prior);
  let expected = 0;
  grid.sweep(path[0], path[0], g.fov);
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1], b = path[i], T = legTime(a, b, g.speed), n = Math.max(1, Math.ceil(T / DT_PREDICT));
    let prev = a;
    for (let k = 1; k <= n; k++) {
      const p = { az: a.az + ((b.az - a.az) * k) / n, el: a.el + ((b.el - a.el) * k) / n };
      expected += (1 - grid.mass) * (T / n);
      grid.sweep(prev, p, g.fov);
      prev = p;
    }
  }
  return { timeS, expectedFirstHitS: expected, coveredFraction: grid.area };
}

/** Raster of the region: prior mass per cell and which cells the footprint has swept. */
export class CoverageGrid {
  readonly nx: number; readonly ny: number;
  /** Cell size per axis: the region divided exactly, so no cell overhangs it. */
  readonly cx: number; readonly cy: number;
  readonly w: Float64Array; readonly seen: Uint8Array;
  mass = 0;
  private count = 0;
  constructor(readonly box: Box, prior: Prior | null, cell = CELL_DEG) {
    this.nx = Math.max(1, Math.ceil((box.az1 - box.az0) / cell - 1e-9));
    this.ny = Math.max(1, Math.ceil((box.el1 - box.el0) / cell - 1e-9));
    this.cx = Math.max(1e-9, (box.az1 - box.az0) / this.nx); this.cy = Math.max(1e-9, (box.el1 - box.el0) / this.ny);
    const n = this.nx * this.ny;
    this.w = new Float64Array(n); this.seen = new Uint8Array(n);
    let sum = 0;
    for (let j = 0; j < this.ny; j++) for (let i = 0; i < this.nx; i++) {
      const x = box.az0 + (i + 0.5) * this.cx, y = box.el0 + (j + 0.5) * this.cy;
      const wk = prior ? Math.exp(-0.5 * (((x - prior.az) / Math.max(prior.sAz, 1e-6)) ** 2 + ((y - prior.el) / Math.max(prior.sEl, 1e-6)) ** 2)) : 1;
      this.w[j * this.nx + i] = wk; sum += wk;
    }
    // A prior concentrated off the region degenerates to uniform rather than to NaN.
    for (let k = 0; k < n; k++) this.w[k] = sum > 1e-300 ? this.w[k] / sum : 1 / n;
  }
  get area() { return this.count / (this.nx * this.ny); }
  /** Cells whose centre lies in the footprint swept from a to b (Minkowski sum of segment and footprint). */
  private band(a: Pt, b: Pt, f: Pt, fn: (k: number) => void) {
    const hx = f.az / 2 + 1e-9, hy = f.el / 2 + 1e-9, dx = b.az - a.az, dy = b.el - a.el, B = this.box, cx = this.cx, cy = this.cy;
    const i0 = Math.max(0, Math.floor((Math.min(a.az, b.az) - hx - B.az0) / cx)), i1 = Math.min(this.nx - 1, Math.floor((Math.max(a.az, b.az) + hx - B.az0) / cx));
    const j0 = Math.max(0, Math.floor((Math.min(a.el, b.el) - hy - B.el0) / cy)), j1 = Math.min(this.ny - 1, Math.floor((Math.max(a.el, b.el) + hy - B.el0) / cy));
    for (let j = j0; j <= j1; j++) {
      const [ylo, yhi] = clip(B.el0 + (j + 0.5) * cy - a.el, dy, hy);
      if (ylo > yhi) continue;
      for (let i = i0; i <= i1; i++) {
        const [xlo, xhi] = clip(B.az0 + (i + 0.5) * cx - a.az, dx, hx);
        if (Math.max(xlo, ylo) <= Math.min(xhi, yhi)) fn(j * this.nx + i);
      }
    }
  }
  gain(a: Pt, b: Pt, f: Pt) { let s = 0; this.band(a, b, f, k => { if (!this.seen[k]) s += this.w[k]; }); return s; }
  sweep(a: Pt, b: Pt, f: Pt) { this.band(a, b, f, k => { if (!this.seen[k]) { this.seen[k] = 1; this.mass += this.w[k]; this.count++; } }); }
}
/** Parameter interval s in [0, 1] with |rel - s d| <= h. */
function clip(rel: number, d: number, h: number): [number, number] {
  if (Math.abs(d) < 1e-12) return Math.abs(rel) <= h ? [0, 1] : [1, 0];
  const s0 = (rel - h) / d, s1 = (rel + h) / d;
  return [Math.max(0, Math.min(s0, s1)), Math.min(1, Math.max(s0, s1))];
}

/** Executes plans, one pass at a time, and owns termination. */
export class SearchPlanner {
  kind: 'COLD' | 'WARM' = 'COLD';
  exhausted = false;
  reason: PlannerReason = 'SEARCH_COLD';
  path: Pt[] = [];
  carrot: Pt = { az: 0, el: 0 };
  /** Cold passes planned since the last lock (the budget). */
  coldPasses = 0;
  passStartedAt = 0;
  startedAt = 0;
  timeToCoverS = 0;
  expectedFirstHitS = 0;
  g: SearchGeometry | null = null;
  grid: CoverageGrid | null = null;
  private cold: SearchGeometry | null = null;
  private prior: Prior | null = null;
  private leg = 1;
  private tauLeg = 0;
  private stall = 0;
  private last: Pt | null = null;
  constructor(readonly pattern: PlannedPattern, readonly maxPasses: number) {}

  lockAchieved() { this.coldPasses = 0; this.exhausted = false; }
  /** New episode. Warm: region + prior from the posterior, then expands to `cold`.
   * `warmPattern` (Phase 4D MB cue-directed search) overrides the pattern of this warm pass only. */
  start(kind: 'COLD' | 'WARM', t: number, g: SearchGeometry, cold: SearchGeometry, from: Pt, prior: Prior | null, warmPattern?: PlannedPattern) {
    this.kind = kind; this.reason = kind === 'WARM' ? 'SEARCH_WARM' : 'SEARCH_COLD';
    this.startedAt = t; this.cold = cold; this.exhausted = false; this.last = null;
    if (kind === 'WARM') this.plan(t, g, from, prior, warmPattern);
    else this.planCold(t, from);
  }
  private planCold(t: number, from: Pt) {
    if (this.coldPasses >= this.maxPasses) { this.exhaust('SEARCH_EXHAUSTED'); return; }
    this.coldPasses++;
    this.plan(t, this.cold!, from, null);
  }
  private plan(t: number, g: SearchGeometry, from: Pt, prior: Prior | null, pattern = this.pattern) {
    this.g = g; this.prior = prior;
    this.path = planPattern(pattern, g, from, prior);
    const pred = predictPass(this.path, g, prior);
    this.timeToCoverS = pred.timeS; this.expectedFirstHitS = pred.expectedFirstHitS;
    this.passStartedAt = t; this.leg = 1; this.tauLeg = 0; this.stall = 0; this.carrot = { ...from };
    this.grid = new CoverageGrid(g.region, null);
  }
  /** Phase 4D noise_cap: new along-path speed for this cold pass and later ones. The carrot keeps its
   *  fraction of the current leg, so it does not jump. Predictions are not re-run (time-to-cover is
   *  rescaled; expected first hit stays from the plan). */
  setColdSpeed(speed: Pt) {
    if (!this.cold) return;
    this.cold = { ...this.cold, speed };
    if (this.kind !== 'COLD' || !this.g) return;
    const a = this.path[this.leg - 1], b = this.path[this.leg];
    const T0 = a && b ? legTime(a, b, this.g.speed) : 0;
    if (T0 > 0) this.tauLeg *= legTime(a, b, speed) / T0;
    this.g = { ...this.g, speed };
    this.timeToCoverS = pathTime(this.path, speed);
  }
  private exhaust(reason: 'SEARCH_EXHAUSTED' | 'SEARCH_STALLED') { this.exhausted = true; this.reason = reason; this.path = []; }

  /** @param pose encoder boresight, deg. @returns requested rate command, deg/s (within the slew limit). */
  step(dt: number, t: number, pose: Pt): Pt {
    if (this.exhausted || !this.g) return { az: 0, el: 0 };
    const g = this.g;
    this.grid!.sweep(this.last ?? pose, pose, g.fov);
    this.last = { ...pose };
    const lag = Math.max(Math.abs(this.carrot.az - pose.az), Math.abs(this.carrot.el - pose.el));
    let ff = { az: 0, el: 0 }, advanced = false;
    // The carrot moves along the current leg while the camera keeps up, and waits at
    // each waypoint until the camera arrives, so lane ends and corners are flown.
    if (lag <= LAG_MAX_DEG) {
      let rem = dt;
      while (this.leg < this.path.length) {
        const a = this.path[this.leg - 1], b = this.path[this.leg], T = legTime(a, b, g.speed);
        if (this.tauLeg + rem < T) {
          this.tauLeg += rem; advanced = advanced || rem > 0;
          const f = this.tauLeg / T;
          this.carrot = { az: a.az + (b.az - a.az) * f, el: a.el + (b.el - a.el) * f };
          ff = { az: (b.az - a.az) / T, el: (b.el - a.el) / T };
          break;
        }
        if (this.tauLeg < T) { advanced = true; rem -= T - this.tauLeg; this.tauLeg = T; }
        this.carrot = { ...b };
        if (Math.max(Math.abs(b.az - pose.az), Math.abs(b.el - pose.el)) > ARRIVE_DEG) break;
        this.leg++; this.tauLeg = 0; advanced = true;
      }
    }
    this.stall = advanced ? 0 : this.stall + dt;
    if (this.stall > STALL_S) { this.exhaust('SEARCH_STALLED'); return { az: 0, el: 0 }; }
    if (this.leg >= this.path.length) {
      if (this.kind === 'WARM') { this.kind = 'COLD'; this.planCold(t, pose); if (!this.exhausted) this.reason = 'WARM_EXPIRED'; }
      else { this.planCold(t, pose); if (!this.exhausted) this.reason = 'SEARCH_PASS_COMPLETE'; }
      if (this.exhausted) return { az: 0, el: 0 };
      return this.step(0, t, pose);
    }
    return {
      az: clamp(ff.az + GAIN * (this.carrot.az - pose.az), -g.slew.az, g.slew.az),
      el: clamp(ff.el + GAIN * (this.carrot.el - pose.el), -g.slew.el, g.slew.el),
    };
  }
  progressAt(t: number) { return this.timeToCoverS > 0 ? Math.min(1, (t - this.passStartedAt) / this.timeToCoverS) : 1; }
}

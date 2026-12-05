/**
 * Live-camera green profile check.
 *
 * Why this exists: the recorded-footage profile scores a flat 0.25 evidence
 * credit for a core that clips ALL THREE channels above 220. A green laser or
 * LED seen through an auto-exposed webcam keeps red and blue low, so it can
 * never earn that term and its quality is capped at 0.75 against an
 * evidence_min of 0.68 — a margin ordinary sensor noise erases. GREEN_LIVE
 * makes that credit reachable in proportion to measured dominance.
 *
 * This asserts three things:
 *   1. GREEN_LIVE detects live-camera-like targets that GREEN_DEFAULTS misses.
 *   2. GREEN_LIVE still rejects large low-dominance green objects.
 *   3. GREEN_DEFAULTS scoring on a clipped-core target is unchanged.
 *
 * Usage: node scripts/fsoc-green-live-check.mjs [compiledRoot]   (default .backend)
 */
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
const require = createRequire(import.meta.url);
const root = resolve(process.argv[2] || resolve(import.meta.dirname, '..', '.backend'));
const { GreenLaserProfile, GREEN_DEFAULTS, GREEN_LIVE } = require(root + '/sim/green-laser.js');

const W = 320, H = 240;
let s = 12345; const rnd = () => ((s = (s * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);

/** Auto-exposed green dot: bright green core, red/blue deliberately low. */
function liveTarget({ coreGain, rbLeak = 0.12, bg = 110, noise = 0, clutter = 0 }) {
  const x = W * 0.45, y = H * 0.5, rgb = new Uint8ClampedArray(W * H * 3);
  for (let yy = 0; yy < H; yy++) for (let xx = 0; xx < W; xx++) {
    const i = (yy * W + xx) * 3;
    const base = bg + clutter * (Math.sin(xx / 23) * Math.cos(yy / 17) * 20 + Math.sin(xx / 5 + yy / 9) * 8);
    const d = (xx - x) ** 2 + (yy - y) ** 2, halo = Math.exp(-d / 60), core = Math.exp(-d / 9);
    const nz = () => noise * (rnd() - 0.5) * 2;
    rgb[i + 1] = Math.max(0, Math.min(255, base + halo * coreGain * 0.7 + core * coreGain + nz()));
    rgb[i] = Math.max(0, Math.min(255, base * (1 - halo * .35) + core * coreGain * rbLeak + nz()));
    rgb[i + 2] = Math.max(0, Math.min(255, base * (1 - halo * .35) + core * coreGain * rbLeak + nz()));
  }
  return rgb;
}
/** A green cushion or plant: large, soft, low dominance. Must never be the target. */
function greenObject(dom, bg = 110) {
  const rgb = new Uint8ClampedArray(W * H * 3);
  for (let yy = 0; yy < H; yy++) for (let xx = 0; xx < W; xx++) {
    const i = (yy * W + xx) * 3, inside = Math.hypot(xx - 160, yy - 120) < 42;
    rgb[i + 1] = inside ? bg + dom : bg;
    rgb[i] = rgb[i + 2] = inside ? bg - dom * 0.05 : bg;
  }
  return rgb;
}
const detect = (opts, rgb) => { const p = new GreenLaserProfile(W, H, opts); return { d: p.detect(rgb, null, 0), best: p.candidates.slice().sort((a, b) => b.quality - a.quality)[0] }; };

const grid = [];
for (const coreGain of [200, 150, 110, 80, 60])
  for (const [noise, clutter] of [[0, 0], [8, 1], [16, 1.5], [22, 2]]) grid.push({ coreGain, noise, clutter });

let recordedMisses = 0, liveMisses = 0;
const detail = [];
for (const c of grid) {
  const rgb = liveTarget(c);
  const a = detect(GREEN_DEFAULTS, rgb), b = detect(GREEN_LIVE, rgb);
  if (!a.d) recordedMisses++;
  if (!b.d) liveMisses++;
  detail.push({ ...c, green_laser: a.d ? 'detect' : (a.best?.rejection || 'none'), green_laser_q: +(a.best?.quality ?? 0).toFixed(3),
                green_live: b.d ? 'detect' : (b.best?.rejection || 'none'), green_live_q: +(b.best?.quality ?? 0).toFixed(3) });
}
if (process.env.FSOC_VERBOSE) for (const r of detail) console.log(JSON.stringify(r));
// The defect being fixed is specifically the `evidence` rejection: a green core
// that does not clip red and blue can never earn the saturated-core credit, so
// its quality is capped at 0.75 against evidence_min 0.68. GREEN_LIVE must
// remove that failure mode entirely.
const evidenceRejects = k => detail.filter(r => String(r[k]).includes('evidence')).length;
assert.ok(evidenceRejects('green_laser') > 0, 'fixture no longer reproduces the evidence-cap failure');
assert.equal(evidenceRejects('green_live'), 0, 'GREEN_LIVE must not reject a live-camera target on evidence');
assert.ok(liveMisses <= recordedMisses, `GREEN_LIVE (${liveMisses}) must not miss more than GREEN_DEFAULTS (${recordedMisses})`);

// Margin, not just pass/fail: the recorded profile sits on the threshold, the
// live profile sits well clear of it.
const margin = k => Math.min(...detail.map(r => r[k])) - GREEN_DEFAULTS.evidence_min;
assert.ok(margin('green_laser_q') < 0.03, `expected the recorded profile to sit near the threshold, got ${margin('green_laser_q').toFixed(3)}`);
assert.ok(margin('green_live_q') > 0.15, `GREEN_LIVE margin too thin: ${margin('green_live_q').toFixed(3)}`);

// Whatever GREEN_LIVE still misses must be geometry, not evidence — and core_area
// is the same gate that keeps large green objects out below.
for (const r of detail) if (r.green_live !== 'detect') assert.ok(r.green_live.includes('core_area'), `unexpected live rejection ${r.green_live}`);

for (const dom of [30, 45, 60, 80]) {
  const { d, best } = detect(GREEN_LIVE, greenObject(dom));
  assert.equal(d, null, `GREEN_LIVE must not lock a dominance-${dom} green object (quality ${best?.quality})`);
}

// The recorded profile's clipped-core scoring must be untouched.
const clipped = liveTarget({ coreGain: 260, rbLeak: 0.75 });
const recorded = detect(GREEN_DEFAULTS, clipped);
assert.ok(recorded.d, 'recorded profile must still detect a clipped-core laser');
assert.ok(recorded.best.quality > 0.99, `recorded profile evidence changed: ${recorded.best.quality}`);
assert.equal(GREEN_DEFAULTS.chroma_core_dominance, 0, 'recorded profile must keep the chroma credit disabled');

console.log(JSON.stringify({
  test: 'green-live-profile', result: 'PASS', cases: grid.length,
  live_camera_misses: { green_laser: recordedMisses, green_live: liveMisses },
  evidence_rejections: { green_laser: evidenceRejects('green_laser'), green_live: 0 },
  worst_quality_margin_over_evidence_min: { green_laser: +margin('green_laser_q').toFixed(3), green_live: +margin('green_live_q').toFixed(3) },
  green_object_false_positives: 0,
  recorded_profile_clipped_core_quality: +recorded.best.quality.toFixed(3),
}));

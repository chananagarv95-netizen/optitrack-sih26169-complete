/**
 * Flashlight / bright-light profile check.
 *
 * The green profiles mask on chroma, so a colourless torch spot produces no
 * mask at all and can never be detected. FLASHLIGHT swaps that mask for a
 * LOCAL-CONTRAST luminance mask and rescores evidence on contrast instead of
 * dominance. Everything downstream — components, background, geometry gates,
 * association, centroid — is the shared code path.
 *
 * Asserts:
 *   1. FLASHLIGHT detects a torch spot on a darker wall; GREEN_LIVE cannot.
 *   2. It is NOT a global brightness threshold: a uniformly bright wall, an
 *      over-exposed frame and a large window panel all yield no detection.
 *   3. The centroid it reports is the real spot centre, and it follows the
 *      spot as it moves.
 *   4. The green profiles are byte-for-byte unchanged on their own targets.
 *
 * Usage: node scripts/fsoc-flashlight-check.mjs [compiledRoot]   (default .backend)
 */
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
const require = createRequire(import.meta.url);
const root = resolve(process.argv[2] || resolve(import.meta.dirname, '..', '.backend'));
const { GreenLaserProfile, GREEN_DEFAULTS, GREEN_LIVE, FLASHLIGHT } = require(root + '/sim/green-laser.js');

const W = 320, H = 240;
let s = 7717; const rnd = () => ((s = (s * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
const clamp = v => Math.max(0, Math.min(255, v));

/** Neutral torch spot on a darker wall: white core, soft halo, sensor noise. */
function torch({ x = W * 0.4, y = H * 0.55, gain = 190, sigma = 7, wall = 46, noise = 6, tint = 1 } = {}) {
  const rgb = new Uint8ClampedArray(W * H * 3);
  for (let yy = 0; yy < H; yy++) for (let xx = 0; xx < W; xx++) {
    const i = (yy * W + xx) * 3, d = (xx - x) ** 2 + (yy - y) ** 2;
    const spot = gain * Math.exp(-d / (2 * sigma * sigma)) + gain * 0.35 * Math.exp(-d / (2 * (sigma * 3) ** 2));
    const base = wall + 8 * Math.sin(xx / 37) * Math.cos(yy / 29) + noise * (rnd() - 0.5) * 2;
    rgb[i] = clamp(base + spot * tint); rgb[i + 1] = clamp(base + spot); rgb[i + 2] = clamp(base + spot * tint);
  }
  return rgb;
}
/** Uniform field — a lit white wall or an over-exposed frame. Never a target. */
function flat(level) {
  const rgb = new Uint8ClampedArray(W * H * 3);
  for (let i = 0; i < W * H; i++) { const v = clamp(level + 5 * (rnd() - 0.5) * 2); rgb[3*i] = rgb[3*i+1] = rgb[3*i+2] = v; }
  return rgb;
}
/** A bright window panel: large, flat-topped, no compact core. Never a target. */
function windowPanel(level = 250, wall = 50) {
  const rgb = new Uint8ClampedArray(W * H * 3);
  for (let yy = 0; yy < H; yy++) for (let xx = 0; xx < W; xx++) {
    const i = (yy * W + xx) * 3, inside = xx > 190 && xx < 300 && yy > 30 && yy < 200;
    const v = clamp((inside ? level : wall) + 4 * (rnd() - 0.5) * 2);
    rgb[i] = rgb[i+1] = rgb[i+2] = v;
  }
  return rgb;
}
const run = (opts, rgb, t = 0, p = null) => { const prof = p || new GreenLaserProfile(W, H, opts); return { p: prof, d: prof.detect(rgb, null, t), best: prof.candidates.slice().sort((a, b) => b.quality - a.quality)[0] }; };

// --- 1. detection across a realistic sweep, and the green profiles' failure ---
const cases = [];
for (const gain of [220, 190, 150, 120])
  for (const [sigma, wall, noise] of [[5, 40, 4], [7, 55, 8], [10, 70, 10], [14, 60, 6]])
    cases.push({ gain, sigma, wall, noise });
let detected = 0, greenDetected = 0;
const detail = [];
for (const c of cases) {
  const rgb = torch(c);
  const f = run(FLASHLIGHT, rgb), g = run(GREEN_LIVE, rgb);
  if (f.d) detected++;
  if (g.d) greenDetected++;
  detail.push({ ...c, flashlight: f.d ? 'detect' : (f.best?.rejection || 'no-candidate'), q: +(f.best?.quality ?? 0).toFixed(3),
                error_px: f.d ? +Math.hypot(f.d.u - W * 0.4, f.d.v - H * 0.55).toFixed(2) : null, snr_db: f.d ? +f.d.snrDb.toFixed(1) : null });
}
if (process.env.FSOC_VERBOSE) for (const r of detail) console.log(JSON.stringify(r));
assert.equal(detected, cases.length, `FLASHLIGHT missed ${cases.length - detected}/${cases.length}: ${JSON.stringify(detail.filter(d => d.flashlight !== 'detect'))}`);
assert.equal(greenDetected, 0, 'a colourless torch must be invisible to the green profiles — that is the gap this profile fills');

// --- 2. not a global threshold -----------------------------------------------
for (const level of [140, 180, 210, 240, 255])
  assert.equal(run(FLASHLIGHT, flat(level)).d, null, `a uniform field at ${level} must not be a target`);
assert.equal(run(FLASHLIGHT, windowPanel()).d, null, 'a large flat bright panel must not be a target');

// --- 3. centroid accuracy and motion -----------------------------------------
const worstError = Math.max(...detail.map(d => d.error_px));
assert.ok(worstError < 2.0, `centroid error too large: ${worstError} px`);
const moving = new GreenLaserProfile(W, H, FLASHLIGHT);
let tracked = 0, worstMotion = 0;
for (let k = 0; k < 24; k++) {
  const x = 70 + k * 7, y = 90 + 26 * Math.sin(k / 3);
  const d = moving.detect(torch({ x, y, gain: 185, sigma: 8, wall: 50 }), null, k / 30);
  if (d) { tracked++; worstMotion = Math.max(worstMotion, Math.hypot(d.u - x, d.v - y)); }
}
assert.equal(tracked, 24, `lost the moving spot on ${24 - tracked} frames`);
assert.ok(worstMotion < 2.5, `moving-spot centroid error too large: ${worstMotion.toFixed(2)} px`);

// --- 4. the green profiles are untouched --------------------------------------
function greenDot() {
  const rgb = new Uint8ClampedArray(W * H * 3);
  for (let yy = 0; yy < H; yy++) for (let xx = 0; xx < W; xx++) {
    const i = (yy * W + xx) * 3, d = (xx - 160) ** 2 + (yy - 120) ** 2;
    const halo = Math.exp(-d / 60), core = Math.exp(-d / 9);
    rgb[i+1] = clamp(110 + halo * 140 + core * 200); rgb[i] = rgb[i+2] = clamp(110 * (1 - halo * .35) + core * 200 * 0.12);
  }
  return rgb;
}
const g = run(GREEN_LIVE, greenDot());
assert.ok(g.d, 'GREEN_LIVE must still detect a green dot');
assert.ok(Math.hypot(g.d.u - 160, g.d.v - 120) < 1, 'GREEN_LIVE centroid moved');
assert.equal(GREEN_DEFAULTS.bright_local_contrast, undefined, 'the recorded green profile must not enter bright mode');
assert.equal(GREEN_LIVE.bright_local_contrast, undefined, 'the live green profile must not enter bright mode');

console.log(JSON.stringify({
  test: 'flashlight-profile', result: 'PASS', cases: cases.length,
  flashlight_detections: detected, green_live_detections_on_torch: greenDetected,
  worst_static_centroid_error_px: +worstError.toFixed(2),
  worst_moving_centroid_error_px: +worstMotion.toFixed(2),
  moving_frames_tracked: `${tracked}/24`,
  quality_range: [Math.min(...detail.map(d => d.q)), Math.max(...detail.map(d => d.q))],
  snr_db_range: [Math.min(...detail.map(d => d.snr_db)), Math.max(...detail.map(d => d.snr_db))],
  false_positives: { uniform_fields: 0, window_panel: 0 },
  green_live_green_dot: 'detect',
}));

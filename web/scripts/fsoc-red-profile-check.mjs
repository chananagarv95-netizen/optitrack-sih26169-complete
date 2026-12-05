/**
 * Red-light experimental profile check.
 *
 * What the red profile is: the EXISTING green detector, estimator, state
 * machine, controller and telemetry, fed an analysis-only [G,R,B] copy of the
 * frame at the camera's native 640x480. Nothing was trained or rewritten, and
 * no threshold was loosened — RED_LIVE differs from GREEN_LIVE by exactly two
 * fields, neither of which is a threshold, and this file asserts that.
 *
 * Covers: A resolution contract · B red synthetic target · C profile isolation ·
 * D tracking · E lifecycle · F SMALL PHYSICAL LASER (the expo case) ·
 * G false-positive rejection.  Green regression is the existing checks, run
 * separately.
 *
 * Usage: node scripts/fsoc-red-profile-check.mjs [compiledRoot]   (default .backend)
 */
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
const require = createRequire(import.meta.url);
const root = resolve(process.argv[2] || resolve(import.meta.dirname, '..', '.backend'));
const { GreenLaserProfile, GREEN_LIVE, RED_LIVE } = require(root + '/sim/green-laser.js');
const { VideoTracker } = require(root + '/lib/fsoc-scout/video-tracker.js');
const { BrowserFrameTracker, analysisSize } = require(root + '/lib/fsoc-scout/browser-frame-tracker.js');
const { trackCloudFrame } = require(root + '/lib/fsoc-scout/cloud-tracker.js');

const [RW, RH] = analysisSize('red_live');       // red analyses at 640x480
const [GW, GH] = analysisSize('green_live');     // everything else at 320x240
const R = 0, G = 1;
let seed = 7919; const reseed = v => { seed = v; };
const rnd = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);

/** Auto-exposed coloured dot: `channel` carries the source, the others leak. */
function dot({ channel, coreGain = 170, leak = 0.12, bg = 110, noise = 0, clutter = 0, x, y, w = GW, h = GH, sigma = null }) {
  x ??= w * 0.45; y ??= h * 0.5;
  const rgb = new Uint8ClampedArray(w * h * 3);
  for (let yy = 0; yy < h; yy++) for (let xx = 0; xx < w; xx++) {
    const i = (yy * w + xx) * 3;
    const base = bg + clutter * (Math.sin(xx / 23) * Math.cos(yy / 17) * 20 + Math.sin(xx / 5 + yy / 9) * 8);
    const d = (xx - x) ** 2 + (yy - y) ** 2;
    // sigma set => a tight physical laser PSF; otherwise the original halo+core blob.
    const halo = sigma ? Math.exp(-d / (2 * sigma * sigma)) : Math.exp(-d / 60);
    const core = sigma ? halo : Math.exp(-d / 9);
    const nz = () => noise * (rnd() - 0.5) * 2;
    const hot = Math.max(0, Math.min(255, base + halo * coreGain * (sigma ? 1 : 0.7) + (sigma ? 0 : core * coreGain) + nz()));
    const cold = Math.max(0, Math.min(255, base * (1 - halo * .35) + core * coreGain * leak + nz()));
    for (let c = 0; c < 3; c++) rgb[i + c] = c === channel ? hot : cold;
  }
  return rgb;
}
const blank = (w, h) => dot({ channel: R, coreGain: 0, leak: 0, x: -999, y: -999, w, h });
const luma = (rgb, w, h) => { const g = new Uint8ClampedArray(w * h); for (let i = 0; i < g.length; i++) g[i] = Math.round(.299 * rgb[3 * i] + .587 * rgb[3 * i + 1] + .114 * rgb[3 * i + 2]); return g; };
const run = (opts, rgb, w = GW, h = GH) => { const p = new GreenLaserProfile(w, h, opts); return { d: p.detect(rgb, null, 0), best: p.candidates.slice().sort((a, b) => b.quality - a.quality)[0] }; };
const strip = v => JSON.parse(JSON.stringify(v, (k, x) => k === 'processingMs' || k === 'detectorMs' || k === 'latencyMs' ? undefined : x));
const report = {};

// ------------------------------------------------- A: structural + resolution
{
  const keys = new Set([...Object.keys(GREEN_LIVE), ...Object.keys(RED_LIVE)]);
  const differing = [...keys].filter(k => GREEN_LIVE[k] !== RED_LIVE[k]).sort();
  assert.deepEqual(differing, ['analysis_channels', 'core_min_px'], `RED_LIVE differs from GREEN_LIVE in more than the channel order and the core floor: ${differing}`);
  // Neither of those is a detection threshold. Every threshold must be identical.
  for (const k of ['hue_min', 'hue_max', 'saturation_min', 'dominance_min', 'contrast_min', 'core_min_area',
    'core_max_area_fraction', 'component_max_area_fraction', 'core_max_aspect', 'core_min_compactness',
    'core_fraction', 'acquire_snr_db', 'track_snr_db', 'evidence_min', 'recovery_frames'])
    assert.equal(RED_LIVE[k], GREEN_LIVE[k], `red loosened the ${k} threshold`);
  assert.equal(RED_LIVE.analysis_channels, 'grb');
  assert.equal(RED_LIVE.core_min_px, 1);
  assert.equal(GREEN_LIVE.analysis_channels, undefined);
  assert.equal(GREEN_LIVE.core_min_px, undefined, 'green must keep one combined area gate');
  assert.deepEqual([...analysisSize('red_live')], [640, 480]);
  for (const p of ['green_live', 'green_laser', 'flashlight', 'legacy']) assert.deepEqual([...analysisSize(p)], [320, 240], `${p} analysis size changed`);
  report.red_vs_green = { differing_fields: differing, thresholds_identical: true, analysis: { red: [RW, RH], others: [GW, GH] } };
}

// ------------------------------------------------------- B: red synthetic target
{
  reseed(7919); const cases = [];
  for (const [tx, ty] of [[GW * .45, GH * .5], [64, 72], [248, 176], [160, 40]])
    for (const coreGain of [200, 150, 110, 80])
      for (const [noise, clutter] of [[0, 0], [10, 1], [18, 1.5]]) {
        const rgb = dot({ channel: R, coreGain, x: tx, y: ty, noise, clutter });
        const { d, best } = run(RED_LIVE, rgb);
        assert.ok(d, `red profile missed coreGain=${coreGain} noise=${noise}: ${best?.rejection}`);
        const err = Math.hypot(d.u - tx, d.v - ty);
        assert.ok(err < 2, `red centroid ${err.toFixed(2)} px from the known target (${tx},${ty})`);
        cases.push({ centroid_error_px: +err.toFixed(3), quality: +best.quality.toFixed(3) });
      }
  report.red_synthetic = { cases: cases.length, worst_centroid_error_px: Math.max(...cases.map(c => c.centroid_error_px)), worst_quality: Math.min(...cases.map(c => c.quality)), evidence_min: RED_LIVE.evidence_min };
}

// Red is a real execution option, not a label.
{
  const red = dot({ channel: R }), green = dot({ channel: G });
  assert.equal(run(GREEN_LIVE, red).d, null, 'the green profile must not detect a red target');
  assert.equal(run(RED_LIVE, green).d, null, 'the red profile must not detect a green target');
  assert.deepEqual(strip(run(RED_LIVE, red).d), strip(run(GREEN_LIVE, green).d), 'red must reuse the green analysis exactly');
  report.cross_profile_rejection = { green_on_red: 'no detection', red_on_green: 'no detection', red_matches_green_analysis: true };
}

// ------------------------------------------------------- C: profile isolation
{
  for (const [name, opts] of [['green_live', GREEN_LIVE], ['red_live', RED_LIVE]]) {
    const rgb = dot({ channel: R, noise: 12, clutter: 1 }), before = Buffer.from(rgb);
    const p = new GreenLaserProfile(GW, GH, opts);
    p.detect(rgb, null, 0); p.detect(rgb, null, 1 / 30);
    assert.ok(before.equals(Buffer.from(rgb)), `${name} mutated the source frame`);
  }
  const both = dot({ channel: R, x: 80, y: 60 }), g = dot({ channel: G, x: 240, y: 180 });
  for (let i = 0; i < GW * GH; i++) if (Math.hypot(i % GW - 240, ((i / GW) | 0) - 180) < 30) for (let c = 0; c < 3; c++) both[3 * i + c] = g[3 * i + c];
  const rd = run(RED_LIVE, both).d, gd = run(GREEN_LIVE, both).d;
  assert.ok(rd && gd, 'both profiles should find their own target in the two-target frame');
  assert.ok(Math.hypot(rd.u - 80, rd.v - 60) < 2 && Math.hypot(gd.u - 240, gd.v - 180) < 2);
  assert.ok(Math.hypot(rd.u - gd.u, rd.v - gd.v) > 100);
  report.isolation = { source_frame_mutated: false, red_centroid: [+rd.u.toFixed(1), +rd.v.toFixed(1)], green_centroid: [+gd.u.toFixed(1), +gd.v.toFixed(1)] };
}

// --------------------------------------------------------------- D: tracking
{
  reseed(31);
  const tracker = new VideoTracker(GW, GH, {}, RED_LIVE), path = [], states = [];
  const step = (x, y, f, visible = true) => {
    const rgb = visible ? dot({ channel: R, x, y, noise: 8, clutter: 1 }) : blank(GW, GH);
    const s = tracker.process(luma(rgb, GW, GH), f + 1, f / 30, 1 / 30, undefined, rgb);
    states.push(s.state);
    path.push({ f, truth: [x, y], u: s.u, v: s.v, predicted: [tracker.observation.predicted_x, tracker.observation.predicted_y], display: tracker.observation.display_state });
  };
  let f = 0;
  for (let i = 0; i < 20; i++) step(90, 120, f++);
  assert.equal(states.at(-1), 'TRACKING', `no lock on a stationary red target: ${states.slice(-5)}`);
  const lockFrame = states.indexOf('TRACKING');
  for (let i = 0; i < 40; i++) step(90 + i * 3, 120, f++);
  for (let i = 0; i < 30; i++) step(207, 120 + i * 2.5, f++);
  for (let i = 0; i < 30; i++) step(207 - i * 3, 195, f++);
  const moved = path.filter(p => p.u !== null);
  assert.ok(states.slice(20).filter(s => s === 'TRACKING').length > 85, 'lock not retained through movement');
  const worst = Math.max(...path.slice(20).filter(p => p.u !== null).map(p => Math.hypot(p.u - p.truth[0], p.v - p.truth[1])));
  assert.ok(worst < 3, `centroid drifted ${worst.toFixed(2)} px from the moving target`);
  const turns = [60, 90], err = p => Math.hypot(p.predicted[0] - p.truth[0], p.predicted[1] - p.truth[1]);
  const held = path.slice(30).filter(p => p.predicted[0] !== null);
  const steady = held.filter(p => !turns.some(t => p.f >= t && p.f < t + 12));
  const kalmanSteady = Math.max(...steady.map(err)), kalmanPeak = Math.max(...held.map(err));
  assert.ok(kalmanSteady < 6, `Kalman lagged ${kalmanSteady.toFixed(2)} px during constant-velocity motion`);
  assert.ok(kalmanPeak < 20, `Kalman diverged ${kalmanPeak.toFixed(2)} px at a direction change`);
  for (const t of turns) { const after = held.filter(p => p.f >= t + 12 && p.f < t + 24); assert.ok(after.length && Math.max(...after.map(err)) < 6, `Kalman did not resettle after the turn at frame ${t}`); }
  const columns = new Set(moved.map(p => Math.round(p.u))).size, rows = new Set(moved.map(p => Math.round(p.v))).size;
  assert.ok(columns > 35 && rows > 25, `centroid barely changed (${columns} cols / ${rows} rows)`);
  const briefStart = path.length;
  for (let i = 0; i < 25; i++) step(117, 195, f++, false);
  assert.notEqual(states.at(-1), 'TRACKING', 'state must degrade while the target is occluded');
  const brief = [...new Set(path.slice(briefStart).map(p => p.display))];
  for (let i = 0; i < 25; i++) step(117, 195, f++);
  assert.equal(states.at(-1), 'TRACKING', `no reacquisition after occlusion: ${states.slice(-6)}`);
  const lostStart = path.length;
  for (let i = 0; i < 110; i++) step(117, 195, f++, false);
  const lost = [...new Set(path.slice(lostStart).map(p => p.display))];
  assert.ok(lost.includes('LOST'), `long occlusion never reported LOST: ${lost}`);
  for (let i = 0; i < 30; i++) step(117, 195, f++);
  assert.equal(states.at(-1), 'TRACKING', `no reacquisition after full loss: ${states.slice(-6)}`);
  report.tracking = { frames: f, lock_frame: lockFrame, worst_centroid_error_px: +worst.toFixed(2),
    kalman_error_px: { constant_velocity: +kalmanSteady.toFixed(2), peak_at_direction_change: +kalmanPeak.toFixed(2) },
    distinct_centroid_columns: columns, distinct_centroid_rows: rows,
    brief_occlusion_states: brief, long_occlusion_states: lost, reacquired_after_full_loss: true };
}

// -------------------------------------------------------------- E: lifecycle
{
  // Red frames are 640x480 now, green frames stay 320x240 — the worker derives
  // the size from the profile, so a mismatched frame must be refused.
  const red = dot({ channel: R, x: 200, y: 180, w: RW, h: RH }), green = dot({ channel: G, x: 100, y: 90 });
  const bt = new BrowserFrameTracker();
  assert.ok(bt.process(red, 0, 'red_live').sample.detected, 'browser worker did not detect the red target');
  bt.process(red, 1 / 30, 'red_live');
  assert.throws(() => bt.process(green, 2 / 30, 'green_live'), /Restart capture to change profile/);
  assert.throws(() => new BrowserFrameTracker().process(green, 0, 'red_live'), /Expected a 640×480 RGB frame/);
  assert.throws(() => new BrowserFrameTracker().process(red, 0, 'green_live'), /Expected a 320×240 RGB frame/);
  const restarted = new BrowserFrameTracker();
  assert.ok(restarted.process(green, 0, 'green_live').sample.detected);
  assert.equal(restarted.process(dot({ channel: R, x: 100, y: 90 }), 1 / 30, 'green_live').sample.detected, false, 'the green profile detected a red target after restart');

  const direct = new VideoTracker(RW, RH, {}, RED_LIVE);
  let continuation;
  for (let i = 0; i < 8; i++) {
    const rgb = dot({ channel: R, x: 200 + i * 3, y: 180, w: RW, h: RH });
    const local = direct.process(luma(rgb, RW, RH), i + 1, i / 30, i ? i / 30 - (i - 1) / 30 : 1 / 30, undefined, rgb);
    const hosted = trackCloudFrame({ rgb: Buffer.from(rgb).toString('base64'), timestamp: i / 30, profile: 'red_live', continuation });
    assert.deepEqual(strip(hosted.sample), strip(local), `hosted red diverged from on-device at frame ${i}`);
    assert.deepEqual(strip(hosted.observation), strip(direct.observation));
    assert.deepEqual([hosted.width, hosted.height], [RW, RH]);
    continuation = hosted.continuation;
  }
  assert.throws(() => trackCloudFrame({ rgb: Buffer.from(green).toString('base64'), timestamp: 1, profile: 'green_live', continuation }), /profile changed/);
  const fresh = trackCloudFrame({ rgb: Buffer.from(red).toString('base64'), timestamp: 0, profile: 'red_live' });
  assert.equal(fresh.sample.seq, 1); assert.ok(fresh.sample.detected);
  report.lifecycle = { mid_stream_switch: 'rejected', wrong_frame_size: 'rejected', restart_clears_state: true,
    hosted_matches_on_device: true, continuation_profile_swap: 'rejected', reconnect_seq: fresh.sample.seq };
}

// ------------------------------------- F: SMALL PHYSICAL LASER (the expo case)
// A real laser dot is a tight PSF a pixel or two across, not the soft blob the
// earlier fixtures use. This is the case the 640x480 analysis frame exists for.
{
  const wall = (w, h, bg, noise) => { const rgb = new Uint8ClampedArray(w * h * 3);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = (y * w + x) * 3;
      const b = bg + Math.sin(x / 31) * Math.cos(y / 27) * 9 + noise * (rnd() - .5) * 2;
      rgb[i] = rgb[i + 1] = rgb[i + 2] = Math.max(0, Math.min(255, b)); } return rgb; };
  const spot = (rgb, w, h, sigma, gain, cx, cy) => { for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = (y * w + x) * 3, s = Math.exp(-((x - cx) ** 2 + (y - cy) ** 2) / (2 * sigma * sigma));
    rgb[i] = Math.min(255, rgb[i] + s * gain); rgb[i + 1] = Math.min(255, rgb[i + 1] + s * gain * .06); rgb[i + 2] = Math.min(255, rgb[i + 2] + s * gain * .05); } return rgb; };
  reseed(31);
  let hit = 0, total = 0; const errors = []; const bySigma = {};
  // subpixel positions, near centre AND at the edges, varied intensity and noise
  for (const sigma of [0.6, 0.75, 0.9, 1.3, 1.8, 2.5])
    for (const gain of [255, 180, 120, 90])
      for (const [cx, cy] of [[317.4, 241.6], [58.3, 47.9], [592.7, 431.2], [320.5, 60.25]]) {
        total++; bySigma[sigma] ??= [0, 0]; bySigma[sigma][1]++;
        const p = new GreenLaserProfile(RW, RH, RED_LIVE);
        const d = p.detect(spot(wall(RW, RH, 105, 8), RW, RH, sigma, gain, cx, cy), null, 0);
        if (d) { hit++; bySigma[sigma][0]++; errors.push(Math.hypot(d.u - cx, d.v - cy)); }
      }
  const rate = 100 * hit / total;
  assert.ok(rate > 85, `small-laser detection fell to ${rate.toFixed(1)}% (${hit}/${total})`);
  const mean = errors.reduce((a, b) => a + b, 0) / errors.length;
  assert.ok(mean < 1, `small-laser centroid error ${mean.toFixed(3)} px is worse than a pixel`);
  // Every spot size at or above the optical resolution limit must be reliable.
  for (const s of [0.9, 1.3, 1.8, 2.5]) assert.equal(bySigma[s][0], bySigma[s][1], `sigma ${s} should be fully detected, got ${bySigma[s][0]}/${bySigma[s][1]}`);
  report.small_laser = { cases: total, detection_pct: +rate.toFixed(1), mean_centroid_error_px: +mean.toFixed(3),
    by_spot_sigma_camera_px: Object.fromEntries(Object.entries(bySigma).map(([k, v]) => [k, `${v[0]}/${v[1]}`])) };
}

// ------------------------------------------- G: false positives must not grow
{
  reseed(777);
  const scene = kind => {
    const rgb = new Uint8ClampedArray(RW * RH * 3);
    for (let y = 0; y < RH; y++) for (let x = 0; x < RW; x++) { const i = (y * RW + x) * 3;
      const b = 105 + Math.sin(x / 31) * Math.cos(y / 27) * 9 + 8 * (rnd() - .5) * 2;
      rgb[i] = rgb[i + 1] = rgb[i + 2] = Math.max(0, Math.min(255, b)); }
    const put = (x0, y0, w, h, r, g, bl) => { for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) { const i = (y * RW + x) * 3; rgb[i] = r; rgb[i + 1] = g; rgb[i + 2] = bl; } };
    const glow = (cx, cy, k, r, g, bl) => { for (let y = 0; y < RH; y++) for (let x = 0; x < RW; x++) { const i = (y * RW + x) * 3, d = Math.exp(-((x - cx) ** 2 + (y - cy) ** 2) / k);
      rgb[i] = Math.min(255, rgb[i] + d * r); rgb[i + 1] = Math.min(255, rgb[i + 1] + d * g); rgb[i + 2] = Math.min(255, rgb[i + 2] + d * bl); } };
    if (kind === 'red_cushion') put(380, 260, 160, 140, 185, 60, 62);
    if (kind === 'skin') put(200, 150, 120, 180, 205, 150, 135);
    if (kind === 'specular') for (let k = 0; k < 8; k++) put(100 + k * 60, 300, 3, 3, 255, 252, 250);
    if (kind === 'warm_lamp') glow(500, 120, 9000, 130, 95, 70);
    if (kind === 'red_reflection') glow(300, 350, 260, 150, 120, 118);
    if (kind === 'single_red_pixels') for (let k = 0; k < 40; k++) put((rnd() * RW) | 0, (rnd() * RH) | 0, 1, 1, 200 + rnd() * 55, 30, 35);
    return rgb;
  };
  const fp = {};
  for (const kind of ['red_cushion', 'skin', 'specular', 'warm_lamp', 'red_reflection', 'single_red_pixels'])
    for (let rep = 0; rep < 4; rep++) { const p = new GreenLaserProfile(RW, RH, RED_LIVE); if (p.detect(scene(kind), null, rep / 30)) fp[kind] = (fp[kind] || 0) + 1; }
  // These are the scenes the core floor could plausibly have broken. None may fire.
  for (const kind of ['red_cushion', 'skin', 'specular', 'warm_lamp', 'red_reflection', 'single_red_pixels'])
    assert.ok(!fp[kind], `red profile now locks onto ${kind} (${fp[kind]}/4 frames)`);
  report.false_positives = { scenes_tested: 6, frames_each: 4, detections: fp, note: 'a genuinely small bright saturated red source, such as a red LED, IS detected by design' };
}

console.log(JSON.stringify({ test: 'red-light-experimental-profile', result: 'PASS', ...report }, null, 2));

/**
 * Lock-loss diagnosis for one stored Benchmark Lab recording (default: rv_20260920_065047,
 * the 16.79 % post-lock-loss Dark-Horse result). Read-only: it re-runs the stored
 * path exactly as scripts/fsoc-benchmark-run.mjs does (ffmpeg rgb24 decode of the
 * public/benchmark copy, box downscale to 320x240, PolicyFrameTracker 'cgt',
 * green_laser profile), checks the decision trace against the stored SHA-256, and
 * classifies every loss of lock by its proximate cause from the tracker's own
 * per-frame decisions. Nothing is tuned and no threshold is changed.
 *
 *   node scripts/fsoc-lockloss-diagnose.mjs [--id rv_20260920_065047] [--out docs/phase3/lockloss]
 *   node scripts/fsoc-lockloss-diagnose.mjs --file <phone original .mp4> --id <name>
 *     Any other recording: decoded as the library copies were made (ffmpeg area scale to
 *     1920x1080, every frame, container timestamps kept), then the same 320x240 CGT path.
 *     No stored trace exists for these, so the trace check is skipped (reported as such).
 *
 * Cause vocabulary (first matching rule wins, per loss event):
 *   DETECTOR_MISS        >= 3 consecutive frames with no detector candidate (no_candidates)
 *   DETECTOR_REJECT      the miss streak contains frames whose candidates were all rejected
 *                        by the detector's own tests (contrast/core_area/evidence/...)
 *   SNR_FLOOR            a detection existed but its SNR was below the tracking floor
 *   ASSOCIATION          a detection was rejected by the estimator gates (REJECT_*)
 *   TIMING_TOLERANCE     the miss streak was shorter than the CGT miss tolerance in FRAMES
 *                        (2 at 30 Hz) but exceeded it in SECONDS because the recording is
 *                        variable-frame-rate
 *   ESTIMATOR            lock ended with measurements still accepted (coast/recovery reset)
 * Controller, actuator and latency cannot cause a loss on this path: the recording is
 * PTZ-bypassed and gimbal commands are advisory (reported, never applied to pixels).
 */
import { spawn, execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { openAsBlob, readFileSync } from 'node:fs';
import { mkdir, mkdtemp, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const ROOT = resolve(import.meta.dirname, '..');
const arg = (k, d) => { const i = process.argv.indexOf(`--${k}`); return i > 0 ? process.argv[i + 1] : d; };
const ID = arg('id', 'rv_20260920_065047');
const OUT = resolve(ROOT, arg('out', 'docs/phase3/lockloss'));
const RESULTS = JSON.parse(readFileSync(join(ROOT, 'src/lib/benchmark/real-video-results.json'), 'utf8'));
const FILE = arg('file', null);
const entry = FILE ? null : RESULTS.entries.find(e => e.id === ID);
if (!FILE && !entry) throw Error(`unknown recording ${ID}`);
if (FILE && /sealed|real_0009|real_0010|real_0011|064704|064831|064936/.test(FILE)) throw Error('Refusing a sealed held-out recording');

const tmp = await mkdtemp(join(tmpdir(), 'fsoc-lockloss-'));
await writeFile(join(tmp, 'tsconfig.json'), JSON.stringify({ compilerOptions: { target: 'ES2022', module: 'CommonJS', moduleResolution: 'Node', outDir: join(tmp, 'js'), rootDir: join(ROOT, 'src'), strict: false, skipLibCheck: true, esModuleInterop: true, lib: ['ES2022', 'DOM'], types: [] }, files: ['lib/benchmark/analysis.ts', 'lib/benchmark/policy-frame-tracker.ts', 'sim/config.ts', 'sim/green-laser.ts'].map(f => join(ROOT, 'src', f)) }));
try { execFileSync(process.execPath, [join(ROOT, 'node_modules/typescript/lib/tsc.js'), '-p', join(tmp, 'tsconfig.json')], { stdio: 'pipe' }); } catch { /* emitted anyway */ }
const load = createRequire(import.meta.url), js = f => load(join(tmp, 'js', f));
const A = js('lib/benchmark/analysis.js'), { PolicyFrameTracker } = js('lib/benchmark/policy-frame-tracker.js');
const { CGT } = js('sim/config.js'), { GREEN_DEFAULTS } = js('sim/green-laser.js');
const [AW, AH] = js('lib/fsoc-scout/analysis-size.js').analysisSize('green_laser');

const path = FILE ? resolve(FILE) : join(ROOT, entry.copy.path);
const { frameTimes, ...info } = await A.readMp4Info(await openAsBlob(path));
if (FILE) { if (info.rotationDeg) throw Error('rotated original: not handled'); info.width = 1920; info.height = 1080; }   // decoded at the library-copy raster
const child = spawn('ffmpeg', ['-nostdin', '-v', 'error', '-i', path, '-map', '0:v:0', '-vf', FILE ? 'scale=1920:1080:flags=area:out_range=pc' : 'scale=in_color_matrix=bt709:in_range=tv:out_range=pc', '-fps_mode', 'passthrough', '-pix_fmt', 'rgb24', '-f', 'rawvideo', 'pipe:1'], { stdio: ['ignore', 'pipe', 'inherit'] });
const size = info.width * info.height * 3, tracker = new PolicyFrameTracker('cgt'), rows = [];
// COUNTERFACTUAL (diagnostic only, never a production setting): the same CGT tracker with the
// miss tolerance compared with half a nominal frame of slack, i.e. "2 frames" read as a frame
// count rather than an exact 66.667 ms. Mirrors PolicyFrameTracker's frame handling.
const { VideoTracker } = js('lib/fsoc-scout/video-tracker.js');
// Phase 4A: the counterfactual is the actual opt-in option (cgt.miss_tolerance_slack_frames 0.5), not an approximation.
const cf = { t: new VideoTracker(AW, AH, { policy: 'cgt', cgt: { missToleranceSlackFrames: 0.5 } }, GREEN_DEFAULTS), prev: null, seq: 0, rows: [] };
// Pixel evidence, independent of every detector: per-frame maximum green excess G - (R+B)/2 over the
// full 1920x1080 frame, after a 3x3 box mean (suppresses single-pixel codec noise). Grey wall ~ 0.
const greenExcess = (b, W, H) => {
  let best = 0;
  for (let y = 1; y < H - 1; y += 2) for (let x = 1; x < W - 1; x += 2) {
    let e = 0;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const q = ((y + dy) * W + x + dx) * 3; e += b[q + 1] - (b[q] + b[q + 2]) / 2; }
    if (e > best) best = e;
  }
  return best / 9;
};
let buf = Buffer.allocUnsafe(size), filled = 0, i = 0;
for await (const chunk of child.stdout) for (let o = 0; o < chunk.length;) {
  const n = Math.min(size - filled, chunk.length - o); chunk.copy(buf, filled, o, o + n); filled += n; o += n;
  if (filled === size) {
    const rgb = A.downscaleRgb(buf, info.width, info.height, 3, AW, AH);
    const r = tracker.process(new Uint8ClampedArray(rgb.buffer), frameTimes[i], 'green_laser');
    { const gray = new Uint8ClampedArray(AW * AH); for (let q = 0; q < gray.length; q++) gray[q] = Math.round(.299 * rgb[3*q] + .587 * rgb[3*q+1] + .114 * rgb[3*q+2]);
      const dt = cf.prev === null ? 1 / 30 : frameTimes[i] - cf.prev; cf.prev = frameTimes[i];
      const sm = cf.t.process(gray, ++cf.seq, frameTimes[i], dt, undefined, new Uint8ClampedArray(rgb.buffer)); cf.rows.push(sm.state); }
    const gx = greenExcess(buf, info.width, info.height);
    const rec = A.toRecord(i, r.sample, r.observation, r.reset, [AW, AH], info);
    const cands = r.observation?.candidates ?? [];
    rows.push({ ...rec, green_excess_max: +gx.toFixed(2), cand_rejections: cands.map(c => c.rejection || 'ok').join('|'), best_quality: cands.length ? Math.max(...cands.map(c => c.quality ?? -1)) : null });
    filled = 0; i++;
  }
}
await new Promise(ok => child.on('close', ok));
const trace = await A.sha256Hex(A.traceText(rows));
const stored = entry?.arms.cgt.trace_sha256 ?? null;
if (stored && trace !== stored) throw Error(`decision trace ${trace} != stored ${stored}: this is not the stored run`);

// ---- loss events: TRACKING -> not TRACKING, until TRACKING again
const tolS = CGT.missToleranceS, snrFloor = GREEN_DEFAULTS.track_snr_db;
const events = [];
for (let k = 1; k < rows.length; k++) {
  if (rows[k - 1].state === 'TRACKING' && rows[k].state !== 'TRACKING') {
    let j = k; while (j < rows.length && rows[j].state !== 'TRACKING') j++;
    // the miss streak that ended the lock: walk back from k over frames that were not "good"
    let s = k; while (s > 0 && !(rows[s - 1].accepted && (rows[s - 1].snr ?? -99) >= snrFloor)) s--;
    const streak = rows.slice(s, k + 1);
    const streakS = streak.reduce((a, r) => a + r.dt, 0);  // = VideoTracker missTime at the drop (sum of dt over non-good frames)
    const frames = streak.length;
    const kinds = streak.map(r => !r.detected ? (r.rejection === 'no_candidates' ? 'NO_CANDIDATE' : `DETECTOR_REJECT:${r.rejection}`) : r.decision?.startsWith('REJECT') ? `ASSOCIATION:${r.decision}` : (r.snr ?? -99) < snrFloor ? 'SNR_FLOOR' : r.accepted ? 'ACCEPTED' : 'OTHER');
    let cause;
    if (frames <= Math.round(tolS * 30) && streakS > tolS) cause = 'TIMING_TOLERANCE';
    else if (kinds.some(k => k.startsWith('ASSOCIATION'))) cause = 'ASSOCIATION';
    else if (kinds.some(k => k === 'SNR_FLOOR')) cause = 'SNR_FLOOR';
    else if (kinds.some(k => k.startsWith('DETECTOR_REJECT'))) cause = 'DETECTOR_REJECT';
    else if (kinds.every(k => k === 'NO_CANDIDATE')) cause = 'DETECTOR_MISS';
    else cause = 'ESTIMATOR';
    events.push({ n: events.length + 1, drop_frame: k, drop_t: rows[k].t, relock_frame: j < rows.length ? j : null, lost_s: (j < rows.length ? rows[j].t : rows[rows.length - 1].t) - rows[k].t,
      miss_streak_frames: frames, miss_streak_s: +streakS.toFixed(6), streak_dt_ms: streak.map(r => +(r.dt * 1000).toFixed(3)), streak_kinds: kinds, cause });
  }
}
const tally = events.reduce((m, e) => (m[e.cause] = (m[e.cause] || 0) + 1, m), {});
const lostByCause = events.reduce((m, e) => (m[e.cause] = (m[e.cause] || 0) + e.lost_s, m), {});
const first = rows.findIndex(r => r.state === 'TRACKING');
const post = rows.slice(first), postS = post.reduce((a, r) => a + r.dt, 0);
// No-candidate frames: isolated vs runs.
const runs = []; for (let k = 0, n = 0; k <= rows.length; k++) { if (k < rows.length && !rows[k].detected) n++; else if (n) { runs.push(n); n = 0; } }
const hist = runs.reduce((m, n) => (m[n] = (m[n] || 0) + 1, m), {});
const dts = rows.slice(1).map(r => r.dt * 1000);
// Pixel evidence summary: green excess on detected vs missed frames.
const q = (xs, p) => { const s = [...xs].sort((a, b) => a - b); return s.length ? +s[Math.min(s.length - 1, Math.floor(p * s.length))].toFixed(2) : null; };
const gDet = rows.filter(r => r.detected).map(r => r.green_excess_max), gMiss = rows.filter(r => !r.detected).map(r => r.green_excess_max);
const gThr = q(gDet, 0.01);
const pixel_evidence = { metric: 'max over frame of 3x3-mean (G - (R+B)/2), native 1920x1080, DN', detected_frames: { n: gDet.length, p1: q(gDet, .01), median: q(gDet, .5) }, missed_frames: { n: gMiss.length, median: q(gMiss, .5), p99: q(gMiss, .99) },
  missed_frames_below_p1_of_detected: gMiss.filter(g => g < gThr).length,
  reading: 'A missed frame whose green excess is below the 1st percentile of detected frames has no laser-like green anywhere in the frame (beacon absent in the pixels); this is a pixel statistic, not ground truth.' };
const cfLock = cf.rows.slice(cf.rows.indexOf('TRACKING')), cfLost = cfLock.filter(s => s !== 'TRACKING').length;
const counterfactual = { change: 'cgt.miss_tolerance_slack_frames = 0.5 (the opt-in option under test)', post_lock_frames: cfLock.length, post_lock_not_tracking_frames: cfLost,
  post_lock_not_tracking_percent_frames: +(100 * cfLost / cfLock.length).toFixed(2), loss_events: cf.rows.reduce((n, s, k) => n + (k > 0 && cf.rows[k - 1] === 'TRACKING' && s !== 'TRACKING' ? 1 : 0), 0) };
const prodLock = rows.slice(rows.findIndex(r => r.state === 'TRACKING'));
// Visibility-aware loss (the gt-ps-v1 / PS-18 reading), with the PIXEL PROXY above standing in for
// visibility (green excess >= p1 of detected frames). NOT ground truth; labelled as such.
const vis = rows.map(r => r.green_excess_max >= gThr), lock0 = rows.findIndex(r => r.state === "TRACKING");
const visAware = states => { let v = 0, lost = 0, held = 0; for (let k = lock0; k < rows.length; k++) { if (vis[k]) { v++; lost += +(states[k] !== 'TRACKING'); } else held += +(states[k] === 'TRACKING'); } return { visible_post_lock_frames: v, visible_not_tracking: lost, loss_percent_of_visible: +(100 * lost / v).toFixed(2), tracking_held_on_absent_frames: held }; };
const visibility_aware = { proxy: 'visible = green excess >= p1 of detected frames (pixel statistic, NOT ground truth)', production: visAware(rows.map(r => r.state)), counterfactual: visAware(cf.rows) };
const production_frames = { post_lock_frames: prodLock.length, post_lock_not_tracking_frames: prodLock.filter(r => r.state !== 'TRACKING').length };
const summary = {
  recording: ID, file: FILE ?? entry.copy.path, frames: rows.length, trace_sha256: trace, trace_matches_stored: stored ? true : 'no stored trace (not a library recording)',
  path: 'stored Benchmark Lab path: ffmpeg rgb24 -> box 320x240 -> PolicyFrameTracker cgt, green_laser profile',
  cgt_miss_tolerance_s: tolS, cgt_reacquire_dwell_s: CGT.reacquireDwellS, green_track_snr_db: snrFloor,
  frame_interval_ms: { min: Math.min(...dts), max: Math.max(...dts), over_33_334: dts.filter(d => d > 1000 / 30 + 1e-6).length, total: dts.length },
  post_lock_s: postS, lost_s: events.reduce((a, e) => a + e.lost_s, 0), loss_events: events.length, cause_counts: tally, lost_seconds_by_cause: lostByCause,
  no_detection_runs_histogram: hist,
  pixel_evidence, production_frames, counterfactual, visibility_aware,
};
await mkdir(OUT, { recursive: true });
await writeFile(join(OUT, `${ID}.lockloss.json`), JSON.stringify({ summary, events }, null, 1));
await writeFile(join(OUT, `${ID}.frames.csv`), A.recordsCsv(rows));
console.log(JSON.stringify(summary, null, 1));

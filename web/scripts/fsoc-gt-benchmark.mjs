/**
 * GT-1 benchmark harness: run OptiTrack's MP4 code paths on the gt-ps-v1 videos
 * and score them against the independent truth (benchmarks/gt-ps-v1/score.mjs).
 *
 *   node scripts/fsoc-gt-benchmark.mjs --label <name> [--paths hosted-current,local-current,ps-benchmark] [--only id,id] [--videos dir]
 *
 * Paths (each one is the code a user actually reaches, run in-process):
 *   hosted-current  /benchmark Benchmark Lab as deployed: decode RGB, box-downscale to
 *                   analysisSize('legacy') = 320x240, PolicyFrameTracker(policy) 'legacy'.
 *   local-current   local backend MP4 analysis as the GUI sends it for "PS square beacon":
 *                   Mp4FrameSource (ffmpeg area-scaled to FSOC_ANALYSIS_MAX_PIXELS, 2,073,600),
 *                   no preprocessing (PS_FORM default), VideoTracker fov 4x3, beacon_geometry
 *                   square 10 px, rates 5 deg/s, accel 110 (src/backend/worker.ts runVideo).
 *                   The GUI never sends tracker_policy (baseline); the cgt arm is the API path.
 *   ps-benchmark    the corrected shared PS benchmark path (src/lib/benchmark/ps-benchmark.ts),
 *                   when present.
 *
 * Fairness: within a path, both arms are fed the SAME decoded frame object, in lock-step.
 * The frame's SHA-256 is taken before the arms run and re-checked after them, and the
 * per-path input digest (hash of every analysed frame) is written with each result.
 * Truth is read only after all arms have finished a video; it never reaches a tracker.
 */
import { spawn, execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, openAsBlob, readFileSync, readdirSync } from 'node:fs';
import { mkdir, mkdtemp, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import os, { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { score, PROTOCOL } from '../benchmarks/gt-ps-v1/score.mjs';

const ROOT = resolve(import.meta.dirname, '..');
const arg = (k, d) => { const i = process.argv.indexOf(`--${k}`); return i > 0 ? process.argv[i + 1] : d; };
const LABEL = arg('label', `run-${new Date().toISOString().replace(/\D/g, '').slice(0, 14)}`);
const VIDEOS = resolve(ROOT, arg('videos', 'benchmarks/gt-ps-v1/out'));
const OUT = join(ROOT, 'benchmarks/gt-ps-v1/results', LABEL);
const ONLY = arg('only', '')?.split(',').filter(Boolean);
const PATHS = arg('paths', 'hosted-current,local-current').split(',');
// GT_POLICIES (Phase 4C): restrict scored trackers, e.g. GT_POLICIES=cgt for experiment arms. Default = both.
const POLICIES = (process.env.GT_POLICIES ?? 'baseline,cgt').split(',');

// ---- compile the shared TS unchanged (same approach as fsoc-benchmark-run.mjs)
const tmp = await mkdtemp(join(tmpdir(), 'fsoc-gt-'));
const files = ['lib/benchmark/analysis.ts', 'lib/benchmark/policy-frame-tracker.ts', 'lib/fsoc-scout/video-tracker.ts', 'lib/fsoc-scout/frame-source.ts', 'backend/pixels.ts',
  ...(existsSync(join(ROOT, 'src/lib/benchmark/ps-benchmark.ts')) ? ['lib/benchmark/ps-benchmark.ts'] : [])];
await writeFile(join(tmp, 'tsconfig.json'), JSON.stringify({ compilerOptions: { target: 'ES2022', module: 'CommonJS', moduleResolution: 'Node', outDir: join(tmp, 'js'), rootDir: join(ROOT, 'src'), strict: false, skipLibCheck: true, esModuleInterop: true, lib: ['ES2022', 'DOM'], types: ['node'], typeRoots: [join(ROOT, 'node_modules/@types')] }, files: files.map(f => join(ROOT, 'src', f)) }));
try { execFileSync(process.execPath, [join(ROOT, 'node_modules/typescript/lib/tsc.js'), '-p', join(tmp, 'tsconfig.json')], { stdio: 'pipe' }); }
catch (e) { console.warn('tsc diagnostics (emitted anyway):\n' + String(e.stdout).slice(0, 1500)); }
const load = createRequire(import.meta.url), js = f => load(join(tmp, 'js', f));
const A = js('lib/benchmark/analysis.js');
const { PolicyFrameTracker } = js('lib/benchmark/policy-frame-tracker.js');
const { VideoTracker } = js('lib/fsoc-scout/video-tracker.js');
const { Mp4FrameSource } = js('lib/fsoc-scout/frame-source.js');
const { analysisSize } = js('lib/fsoc-scout/analysis-size.js');
const PSB = files.includes('lib/benchmark/ps-benchmark.ts') ? js('lib/benchmark/ps-benchmark.js') : null;

const sha = b => createHash('sha256').update(b).digest('hex');
const head = readFileSync(join(ROOT, '.git/HEAD'), 'utf8').trim();
const commit = head.startsWith('ref: ') ? readFileSync(join(ROOT, '.git', head.slice(5)), 'utf8').trim() : head;
const dirty = execFileSync('git', ['-C', ROOT, 'status', '--porcelain', '--untracked-files=no']).toString().trim().length > 0;

/** RGB24 full-range decode at native size, exactly as scripts/fsoc-benchmark-run.mjs (what a browser canvas receives). */
async function decodeRgb(path, W, H, consume) {
  const child = spawn('ffmpeg', ['-nostdin', '-v', 'error', '-i', path, '-map', '0:v:0', '-vf', 'scale=in_color_matrix=bt709:in_range=tv:out_range=pc', '-fps_mode', 'passthrough', '-pix_fmt', 'rgb24', '-f', 'rawvideo', 'pipe:1'], { stdio: ['ignore', 'pipe', 'inherit'] });
  const size = W * H * 3; let frame = Buffer.allocUnsafe(size), filled = 0, index = 0;
  for await (const chunk of child.stdout) for (let o = 0; o < chunk.length;) {
    const n = Math.min(size - filled, chunk.length - o); chunk.copy(frame, filled, o, o + n); filled += n; o += n;
    if (filled === size) { await consume(frame, index++); frame = Buffer.allocUnsafe(size); filled = 0; }
  }
  if (await new Promise(ok => child.on('close', ok)) !== 0 || filled) throw Error('ffmpeg decode failed');
  return index;
}

/** One record in scorer units (source px). r = analysis.toRecord output. */
const rec = r => {
  const usedMeasurement = r.accepted && r.x !== null;
  const [tx, ty] = usedMeasurement ? [r.x, r.y] : [r.px ?? null, r.py ?? null];
  return { i: r.i, t: r.t, locked: r.state === 'TRACKING', detected: r.detected, x: r.x, y: r.y, tx, ty, ms: r.ms, state: r.state, decision: r.decision };
};
const toSource = (u, AW, W) => u === null || u === undefined ? null : (u + .5) * W / AW - .5;

async function runHosted(mp4, info) {
  const [AW, AH] = analysisSize('legacy');
  const arms = Object.fromEntries(POLICIES.map(p => [p, { tracker: new PolicyFrameTracker(p), records: [], wall: 0 }]));
  const digest = createHash('sha256'); let prep = 0;
  const t0 = performance.now();
  const n = await decodeRgb(mp4, info.width, info.height, async (frame, i) => {
    const a = performance.now();
    const rgb = A.downscaleRgb(frame, info.width, info.height, 3, AW, AH);
    prep += performance.now() - a;
    const before = sha(rgb); digest.update(rgb);
    for (const p of POLICIES) {
      const arm = arms[p], s = performance.now();
      const r = arm.tracker.process(new Uint8ClampedArray(rgb.buffer, rgb.byteOffset, rgb.byteLength), info.frameTimes[i], 'legacy');
      arm.wall += performance.now() - s;
      const x = A.toRecord(i, r.sample, r.observation, r.reset, [AW, AH], info);
      arm.records.push(rec({ ...x, px: toSource(x.pu, AW, info.width), py: toSource(x.pv, AH, info.height) }));
    }
    if (sha(rgb) !== before) throw Error(`frame ${i} was modified by a tracker arm`);
  });
  const total = (performance.now() - t0) / 1000;
  const shared = total - POLICIES.reduce((s, p) => s + arms[p].wall / 1000, 0);
  return { n, raster: [AW, AH], digest: digest.digest('hex'), arms, shared, prepMs: prep,
    config: { analysis: `${AW}x${AH} box downscale (analysisSize('legacy'))`, preprocess: 'none', geometry: 'none (point-source PSF gate)', tracker: 'PolicyFrameTracker', profile: 'legacy' } };
}

async function runLocal(mp4, make, describe, opened) {
  if (!opened) delete process.env.FSOC_ANALYSIS_MAX_PIXELS;           // backend default cap (2,073,600)
  const source = opened ?? await Mp4FrameSource.open(mp4, 'gray');
  const W = source.metadata.width, H = source.metadata.height;
  const arms = Object.fromEntries(POLICIES.map(p => [p, { tracker: make(p, W, H, source.metadata), records: [], wall: 0 }]));
  const digest = createHash('sha256'); const t0 = performance.now(); let prep = 0;
  const n = await source.consume(new AbortController().signal, async frame => {
    const a = performance.now();
    const gray = describe.preprocess ? describe.preprocess(frame.pixels, W, H) : frame.pixels;
    const pf = performance.now() - a; prep += pf;
    const before = sha(gray); digest.update(gray);
    for (const p of POLICIES) {
      const arm = arms[p], s = performance.now();
      const out = describe.adapter ? arm.tracker.process(gray, frame.timestampSec) : null;
      const sample = out ? out.sample : arm.tracker.processFrame(frame, undefined, gray);
      arm.wall += performance.now() - s;
      const o = out ? out.observation : arm.tracker.observation, sx = source.metadata.sourceWidth / W, sy = source.metadata.sourceHeight / H;
      const S = (u, k) => u === null || u === undefined ? null : (u + .5) * k - .5;
      arm.records.push(rec({ i: frame.index, t: frame.timestampSec, state: sample.state, detected: sample.detected, accepted: sample.accepted,
        x: S(sample.u, sx), y: S(sample.v, sy), px: S(o?.predicted_x, sx), py: S(o?.predicted_y, sy), ms: sample.processingMs, decision: o?.decision ?? null }));
    }
    if (sha(gray) !== before) throw Error(`frame ${frame.index} was modified by a tracker arm`);
  });
  const total = (performance.now() - t0) / 1000;
  const shared = total - POLICIES.reduce((s, p) => s + arms[p].wall / 1000, 0);
  return { n, raster: [W, H], digest: digest.digest('hex'), arms, shared, prepMs: prep, config: describe.config };
}

/** Corrected path, browser decode (what the Benchmark Lab page receives): RGB -> PS analysis gray. */
async function runPs(mp4, info, beacon, mode, arm = {}) {
  const r = PSB.analysisRaster(info.width, info.height, mode);
  const arms = Object.fromEntries(POLICIES.map(p => [p, { tracker: new PSB.PsBenchmarkTracker(r, beacon, p, arm), records: [], wall: 0 }]));
  const digest = createHash('sha256'); let prep = 0; const t0 = performance.now();
  const n = await decodeRgb(mp4, info.width, info.height, async (frame, i) => {
    const a = performance.now();
    const gray = PSB.toAnalysisGray(frame, info.width, info.height, 3, r);
    const pf = performance.now() - a; prep += pf;
    const before = sha(gray); digest.update(gray);
    for (const p of POLICIES) {
      const arm = arms[p], s = performance.now();
      const out = arm.tracker.process(gray, info.frameTimes[i]);
      arm.wall += performance.now() - s;
      const x = A.toRecord(i, out.sample, out.observation, out.reset, [r.width, r.height], info);
      arm.records.push(rec({ ...x, px: toSource(x.pu, r.width, info.width), py: toSource(x.pv, r.height, info.height) }));
    }
    if (sha(gray) !== before) throw Error(`frame ${i} was modified by a tracker arm`);
  });
  const total = (performance.now() - t0) / 1000;
  return { n, raster: [r.width, r.height], digest: digest.digest('hex'), arms, prepMs: prep,
    shared: total - POLICIES.reduce((s, p) => s + arms[p].wall / 1000, 0),
    config: { analysis: r.note, raster_mode: r.mode, beacon, preprocess: "detector ROI median when impulse noise is present ('roi_median')", angular_scale: 'PS focal length (640 px / 4 deg)', tracker: 'PsBenchmarkTracker (src/lib/benchmark/ps-benchmark.ts)', decode: 'ffmpeg rgb24 BT.709 tv->pc (browser-equivalent), luma .299/.587/.114' } };
}

/** Corrected path, backend decode (Mp4FrameSource gray at native size). */
async function runPsLocal(mp4, beacon, arm = {}) {
  process.env.FSOC_ANALYSIS_MAX_PIXELS = String(PSB.MAX_ANALYSIS_PIXELS);
  const source = await Mp4FrameSource.open(mp4, 'gray');
  const r = PSB.analysisRaster(source.metadata.sourceWidth, source.metadata.sourceHeight, 'native');
  if (r.width !== source.metadata.width || r.height !== source.metadata.height) throw Error('backend decode raster differs from the PS raster');
  return runLocal(mp4, p => new PSB.PsBenchmarkTracker(r, beacon, p, arm), {
    config: { analysis: r.note + ' (backend Mp4FrameSource, ffmpeg gray)', beacon, experiment_arm: Object.keys(arm).length ? arm : 'none (default)', preprocess: "detector ROI median ('roi_median')", angular_scale: 'PS focal length (640 px / 4 deg)', tracker: 'PsBenchmarkTracker' },
    adapter: true,
  }, source);
}

const LOCAL_CURRENT = {
  config: { analysis: 'Mp4FrameSource, ffmpeg scale flags=area to FSOC_ANALYSIS_MAX_PIXELS (2,073,600)', preprocess: "none (PS_FORM default 'none')", geometry: 'square, size_px 10 (GUI default, interpreted in ANALYSIS px)', fov_deg: '4x3', rates: '5 deg/s, 110 deg/s^2', tracker_policy: 'GUI: never sent (baseline); cgt = API path' },
  make: (p, W, H) => new VideoTracker(W, H, { fovX: 4, fovY: 3, maxRate: 5, maxAzRate: 5, maxElRate: 5, maxAzAccel: 110, maxElAccel: 110, beaconGeometry: { shape: 'square', sizePx: 10 }, ...(p === 'cgt' ? { policy: 'cgt', cgt: {} } : {}) }, undefined),
};

const videos = readdirSync(VIDEOS).filter(f => f.endsWith('.mp4')).map(f => f.slice(0, -4)).filter(id => !ONLY?.length || ONLY.includes(id)).sort();
await mkdir(OUT, { recursive: true });
const summary = [];
for (const id of videos) {
  const mp4 = join(VIDEOS, `${id}.mp4`);
  const verify = existsSync(join(VIDEOS, `${id}.verify.json`)) ? JSON.parse(readFileSync(join(VIDEOS, `${id}.verify.json`), 'utf8')) : null;
  if (!verify?.pass) { console.warn(`skip ${id}: truth not verified (run benchmarks/gt-ps-v1/verify.py)`); continue; }
  const { frameTimes, ...container } = await A.readMp4Info(await openAsBlob(mp4));
  const info = { ...container, frameTimes };
  for (const path of PATHS) {
    let res;
    if (path === 'hosted-current') res = await runHosted(mp4, info);
    else if (path === 'local-current') res = await runLocal(mp4, LOCAL_CURRENT.make, LOCAL_CURRENT);
    else if (path.startsWith('ps-benchmark')) {
      if (!PSB) throw Error('src/lib/benchmark/ps-benchmark.ts not present');
      const sc = JSON.parse(readFileSync(join(VIDEOS, `${id}.meta.json`), 'utf8')).scenario;
      // The beacon spec is an operator-entered PS target PARAMETER (rows 9-10), never per-frame truth.
      const beacon = path.endsWith('-default') ? PSB.PS_BEACON : { shape: sc.beacon.shape, sizePx: sc.beacon.size_px };
      // Opt-in experiment arms, by path suffix: -fullsearch, -smear<N> (declared max smear, video px), -slack (miss tolerance + 0.5 frame).
      // Phase 4C: -h1 (innovation ROI), -h2 (jitter-noise floor), -e1 (coverage-triggered full-frame search),
      // -b2 (photometry-conditioned smear: peak SNR >= 6, flux >= 0.6 x mean of the last 30 accepted; pre-registered).
      const arm = { ...(path.includes('-fullsearch') ? { coastSearch: 'full_frame' } : {}), ...(path.includes('-e1') ? { coastSearch: 'coverage' } : {}), ...(/-smear(\d+)/.test(path) ? { smearTolerancePx: Number(path.match(/-smear(\d+)/)[1]) } : {}), ...(path.includes('-slack') ? { missToleranceSlackFrames: 0.5 } : {}),
        ...(path.includes('-h1') ? { roiMode: 'innovation' } : {}), ...(path.includes('-h2') ? { jitterNoiseFloor: true } : {}), ...(path.includes('-b2') ? { smearCondition: { minPeakSnr: 6, minFluxFraction: 0.6, window: 30 } } : {}) };
      res = path.startsWith('ps-benchmark-local') ? await runPsLocal(mp4, beacon, arm) : await runPs(mp4, info, beacon, path.includes('640') ? 'ps_camera_640x480' : 'native', arm);
    }
    else throw Error(`unknown path ${path}`);
    // Truth is opened only now, after every arm finished this video.
    const truth = JSON.parse(readFileSync(join(VIDEOS, `${id}.truth.json`), 'utf8'));
    const meta = JSON.parse(readFileSync(join(VIDEOS, `${id}.meta.json`), 'utf8'));
    for (const p of POLICIES) {
      const arm = res.arms[p];
      const wall_s = res.shared + arm.wall / 1000;
      const s = score(truth, arm.records, { wall_s, note: 'end-to-end = decode + resample/preprocess (shared by both arms) + this arm\'s tracker time, single process on this machine' });
      const out = { protocol: PROTOCOL, video: id, path, policy: p, analysis_raster: res.raster, input_digest_sha256: res.digest, frames_analysed: res.n,
        path_config: res.config, truth_verify: verify, scenario: meta.scenario,
        provenance: { git_commit: commit, working_tree_dirty: dirty, node: process.version, cpu: os.cpus()[0]?.model, harness: 'scripts/fsoc-gt-benchmark.mjs', scorer: 'benchmarks/gt-ps-v1/score.mjs' },
        score: s, records: arm.records };
      await writeFile(join(OUT, `${id}.${path}.${p}.json`), JSON.stringify(out));
      summary.push({ video: id, path, policy: p, raster: res.raster.join('x'), digest: res.digest.slice(0, 12), ...Object.fromEntries(Object.entries({
        det: s.detection_rate_visible_percent, cRMSE: s.centroid_error_px.rmse, cMax: s.centroid_error_px.max, tRMSE: s.tracking_error_px.rmse,
        acq: s.acquisition_time_s, loss: s.target_loss_percent, reacqMax: s.reacquisition_max_s, reacqFail: s.reacquisition_failed, falseLock: s.false_lock_frames,
        fpsCore: s.fps_core, fpsE2e: s.fps_end_to_end }).map(([k, v]) => [k, typeof v === 'number' ? +v.toFixed(3) : v])), ps: s.ps });
      const L = summary[summary.length - 1];
      console.log(`${id.padEnd(18)} ${path.padEnd(15)} ${p.padEnd(8)} ${L.raster.padEnd(9)} det ${L.det}% cRMSE ${L.cRMSE} acq ${L.acq} loss ${L.loss}% reacqMax ${L.reacqMax} fail ${L.reacqFail} falseLock ${L.falseLock} fps ${L.fpsCore}/${L.fpsE2e}`);
    }
  }
}
await writeFile(join(OUT, 'summary.json'), JSON.stringify({ protocol: PROTOCOL, label: LABEL, created_at: new Date().toISOString(), git_commit: commit, working_tree_dirty: dirty, paths: PATHS, rows: summary }, null, 1));
console.log('wrote', OUT);

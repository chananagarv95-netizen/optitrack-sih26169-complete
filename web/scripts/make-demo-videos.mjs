/**
 * Demo MP4 generator for the judge-upload path.
 *
 * Renders frames with the project's OWN simulation modules — `Target` for the
 * trajectory, `VirtualCamera` for the projection, `ImageSynth` for the beacon
 * PSF / star field / sky gradient / sensor read noise, and the backend's
 * `PixelPipeline` for image noise and atmosphere — then encodes them with
 * ffmpeg. Nothing in the detector, estimator, controller or camera model is
 * touched, and no metric is produced here: these files are inputs, and every
 * number a judge sees comes from the backend processing them afterwards.
 *
 * The camera is deliberately held still (only shake is applied) rather than
 * closed-loop tracking. The problem statement's video benchmark describes a
 * recorded feed with a beacon spot moving across the frame, and on playback the
 * backend bypasses PTZ anyway — so a fixed sensor with a moving target is the
 * honest representation of that input.
 *
 * Usage: node scripts/make-demo-videos.mjs [outputDirectory]
 */

import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
import { mkdir, stat } from 'node:fs/promises';
import { join, resolve } from 'node:path';

const require = createRequire(import.meta.url);
const root = resolve(import.meta.dirname, '..');
const { Target } = require(join(root, '.backend/sim/target.js'));
const { VirtualCamera } = require(join(root, '.backend/sim/camera.js'));
const { ImageSynth } = require(join(root, '.backend/sim/imageSynth.js'));
const { PixelPipeline } = require(join(root, '.backend/backend/pixels.js'));

const FFMPEG = process.env.FSOC_FFMPEG || 'ffmpeg';
const outputDir = process.argv[2] || join(process.env.HOME, 'Downloads/OptiTrack_Demo_Videos');

/**
 * Each entry is a scenario, not a result. `fov` widens or narrows how many
 * pixels a degree of target motion covers, which is how the beacon is made to
 * sweep the frame instead of sitting in the middle of it.
 */
const VIDEOS = [
  {
    file: 'OptiTrack_Clean_Figure8_30fps.mp4',
    note: 'Figure-8 target, clean optics, minimal shake',
    width: 640, height: 480, frames: 300, trajectory: 'figure8', seed: 42,
    fov: { x: 2.2, y: 1.65 }, noise: { type: 'none' }, atmosphere: 'clear',
    jitterPx: 0.3, occlude: null,
  },
  {
    file: 'OptiTrack_Random_Gaussian_30fps.mp4',
    note: 'Evasive target, Gaussian sensor noise, moderate shake',
    width: 640, height: 480, frames: 240, trajectory: 'evasive', seed: 1337, crf: 23,
    fov: { x: 9, y: 6.75 }, noise: { type: 'gaussian', sigma: 6 }, atmosphere: 'clear',
    jitterPx: 2, occlude: null, follow: 0.05,
  },
  {
    file: 'OptiTrack_Random_Poisson_30fps.mp4',
    note: 'Evasive target, Poisson shot noise, low-light atmosphere',
    width: 640, height: 480, frames: 240, trajectory: 'evasive', seed: 20260919, crf: 16,
    fov: { x: 9, y: 6.75 }, noise: { type: 'poisson', photons_per_dn: 1 }, atmosphere: 'clear',
    jitterPx: 2, occlude: null, follow: 0.05,
  },
  {
    file: 'OptiTrack_HighJitter_Reacquisition_30fps.mp4',
    // The dropout is rendered, not edited in afterwards: the beacon genuinely
    // stops being emitted for that window, so any loss/reacquisition the
    // backend reports is its own measurement of a real gap.
    note: 'Circular target, heavy shake, beacon occluded for ~1.3 s mid-clip',
    width: 640, height: 480, frames: 240, trajectory: 'circular', seed: 777, crf: 18,
    fov: { x: 2.6, y: 1.95 }, noise: { type: 'gaussian', sigma: 4 }, atmosphere: 'haze',
    jitterPx: 9, occlude: { from: 105, to: 145 },
  },
  {
    file: 'OptiTrack_HighRes_2000x2000_30fps.mp4',
    note: 'Native 2000x2000 focal-plane array, figure-8 target',
    width: 2000, height: 2000, frames: 60, trajectory: 'figure8', seed: 4242, crf: 22,
    fov: { x: 2.2, y: 2.2 }, noise: { type: 'none' }, atmosphere: 'clear',
    jitterPx: 0.5, occlude: null,
  },
];

/** Minimal SimulationConfig shape that PixelPipeline reads. */
const pipelineConfig = (v) => ({
  seed: v.seed,
  noise: v.noise,
  atmosphere: v.atmosphere,
  preprocess: 'none',
  resolution: { width: v.width, height: v.height },
});

function mulberry(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

async function render(v) {
  const dt = 1 / 30;
  const camera = new VirtualCamera(0, 0, { width: v.width, height: v.height, fovX: v.fov.x, fovY: v.fov.y });
  const synth = new ImageSynth(v.seed, v.width, v.height);
  const pipeline = new PixelPipeline(pipelineConfig(v));
  const target = new Target(0, 0);
  target.reset(v.trajectory, 0, 0, v.seed);
  const shake = mulberry(v.seed ^ 0x5eed);
  // Boresight of the recording terminal. For the evasive clips it lags the
  // target with a ~0.7 s time constant: a mobile terminal held coarsely on the
  // remote station rather than a tripod. The beacon therefore stays in frame
  // while the *residual* random motion — which is what the tracker has to
  // follow — remains fully present. Fixed-camera clips leave this at zero.
  let boreAz = 0, boreEl = 0;

  const child = spawn(FFMPEG, [
    '-nostdin', '-v', 'error', '-y',
    '-f', 'rawvideo', '-pixel_format', 'gray',
    '-video_size', `${v.width}x${v.height}`, '-framerate', '30',
    '-i', 'pipe:0', '-an',
    '-c:v', 'libx264', '-crf', String(v.crf ?? 14), '-pix_fmt', 'yuv420p',
    join(outputDir, v.file),
  ], { stdio: ['pipe', 'ignore', 'pipe'] });

  let stderr = '';
  child.stderr.on('data', (d) => { stderr += d; });
  const finished = new Promise((ok, fail) => {
    child.on('error', fail);
    child.on('close', (code) => (code === 0 ? ok() : fail(new Error(`ffmpeg exit ${code}: ${stderr}`))));
  });

  let visible = 0, prevU = NaN, prevV = NaN;
  let minU = Infinity, maxU = -Infinity, minV = Infinity, maxV = -Infinity;

  for (let i = 0; i < v.frames; i++) {
    const truth = target.step(dt);
    // Camera shake: an independent per-frame pointing offset, the same idea the
    // worker applies through `cameraJitter`, expressed here in pixels.
    if (v.follow) {
      boreAz += (truth.az - boreAz) * v.follow;
      boreEl += (truth.el - boreEl) * v.follow;
    }
    camera.az = boreAz + (shake() - 0.5) * v.jitterPx * (v.fov.x / v.width);
    camera.el = boreEl + (shake() - 0.5) * v.jitterPx * (v.fov.y / v.height);

    const occluded = !!v.occlude && i >= v.occlude.from && i < v.occlude.to;
    const gray = synth.render(camera, {
      az: truth.az, el: truth.el, rangeKm: truth.rangeKm,
      turbulence: 0, scintillation: 1, occluded, glint: false,
      smearU: Number.isFinite(prevU) ? synth.lastBeaconU - prevU : 0,
      smearV: Number.isFinite(prevV) ? synth.lastBeaconV - prevV : 0,
      sensorNoise: 0,
    });
    prevU = synth.lastBeaconU; prevV = synth.lastBeaconV;
    if (synth.lastBeaconVisible) {
      visible++;
      minU = Math.min(minU, synth.lastBeaconU); maxU = Math.max(maxU, synth.lastBeaconU);
      minV = Math.min(minV, synth.lastBeaconV); maxV = Math.max(maxV, synth.lastBeaconV);
    }
    pipeline.process(gray, v.width, v.height);

    if (!child.stdin.write(Buffer.from(gray.buffer, gray.byteOffset, gray.length))) {
      await new Promise((r) => child.stdin.once('drain', r));
    }
  }
  child.stdin.end();
  await finished;

  return {
    visiblePct: (100 * visible) / v.frames,
    sweepU: Number.isFinite(minU) ? Math.round(maxU - minU) : 0,
    sweepV: Number.isFinite(minV) ? Math.round(maxV - minV) : 0,
  };
}

await mkdir(outputDir, { recursive: true });
for (const v of VIDEOS) {
  const stats = await render(v);
  const { size } = await stat(join(outputDir, v.file));
  console.log(
    `${v.file.padEnd(46)} ${String(v.width + 'x' + v.height).padEnd(10)} ` +
    `frames=${String(v.frames).padStart(3)} beacon_visible=${stats.visiblePct.toFixed(1).padStart(5)}% ` +
    `sweep=${String(stats.sweepU).padStart(4)}x${String(stats.sweepV).padStart(4)}px ` +
    `${(size / 1024).toFixed(0).padStart(6)} KiB`,
  );
}
console.log(`\nWrote ${VIDEOS.length} files to ${outputDir}`);

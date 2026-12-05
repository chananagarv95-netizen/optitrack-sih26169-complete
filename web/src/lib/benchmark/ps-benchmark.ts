/**
 * PS BENCHMARK PATH — SIH26169 Benchmark Performance-2 ("few video files (.mp4) @30 fps,
 * covering a complete screen with noise and moving beacon spot"; the PTZ camera is
 * bypassed and the video is the camera input).
 *
 * One definition, imported by the hosted Benchmark Lab worker, the local backend MP4
 * worker and scripts/fsoc-gt-benchmark.mjs, so every place that claims to run the PS
 * benchmark runs the same perception. It configures the EXISTING VideoTracker; it
 * adds no tracking logic.
 *
 * Why each choice (measured on gt-ps-v1 clean videos with the earlier paths, 2026-10-01):
 * - Raster: NATIVE video pixels. The PS states target size (5-20 px) and tracking error
 *   (<= 10 px) in the pixels of the image the tracker sees; the video is that image.
 *   The old hosted path box-downscaled every frame to 320x240, so a 10 px beacon on a
 *   2000x2000 screen became ~1.6x1.2 px, under the detector's 3 px minimum area
 *   (15.9-27.2 % detection, never locked). Frames above the tracker's 4,194,304 px
 *   limit are box-averaged by the smallest INTEGER factor that fits, so pixel units
 *   stay exact multiples and the beacon prior is scaled by the same factor.
 * - Beacon prior: the PS target parameters (shape, size in VIDEO pixels), passed to the
 *   existing geometry gate. The old local path took the size in analysis pixels after
 *   an area downscale to 1440x1440, so a 10 px beacon arrived as 7.2 px and the 10 +- 2 px
 *   gate rejected it (8.5-18.5 % detection, never locked).
 * - Impulse noise: the detector's existing ROI median (applied only when the frame
 *   shows impulse noise), the same option the PS simulation uses (preprocess
 *   'median3_roi'). Without it, 10 % salt & pepper puts more than 64 components in
 *   the first rows of a full-frame search and inflates the background sigma.
 * - Angular model: the video is given the PS camera's focal length (640 px across 4 deg),
 *   so the CGT physical gate (deg/s) and jitter bound (px) mean what they mean in the
 *   PS simulation. A recording has no true angular calibration; this is a declared scale.
 * - Tracker: always explicit (baseline | cgt), never implied by a default elsewhere.
 */
import { VideoTracker } from '../fsoc-scout/video-tracker';

/** PS rows 3-4: 640 px across a 4 deg FOV (pinhole). */
export const PS_FOCAL_PX = 320 / Math.tan(2 * Math.PI / 180);
/** VideoTracker's own frame-size limit. */
export const MAX_ANALYSIS_PIXELS = 4_194_304;

export type Policy = 'baseline' | 'cgt';
export interface BeaconSpec { shape: 'square' | 'circle'; sizePx: number; heightPx?: number }
/** PS row 9/10 defaults: square, 10 x 10 px. */
export const PS_BEACON: BeaconSpec = { shape: 'square', sizePx: 10 };
export type RasterMode = 'native' | 'ps_camera_640x480';

export interface AnalysisRaster { width: number; height: number; factorX: number; factorY: number; mode: RasterMode; note: string }

/**
 * native: exact video pixels, or an integer box factor k when the frame exceeds the limit.
 * ps_camera_640x480: resampled to the PS camera raster (comparison only; changes the
 * pixel unit and, for a non-4:3 video, the aspect).
 */
export function analysisRaster(width: number, height: number, mode: RasterMode = 'native'): AnalysisRaster {
  if (mode === 'ps_camera_640x480') return { width: 640, height: 480, factorX: width / 640, factorY: height / 480, mode, note: `resampled ${width}x${height} -> 640x480 (box), units are PS-camera px` };
  let k = 1;
  while (Math.floor(width / k) * Math.floor(height / k) > MAX_ANALYSIS_PIXELS) k++;
  return { width: Math.floor(width / k), height: Math.floor(height / k), factorX: k, factorY: k, mode,
    note: k === 1 ? 'native video pixels, no resampling' : `integer box average x${k} (frame above ${MAX_ANALYSIS_PIXELS} px)` };
}

/** VideoTracker options for the PS benchmark on a given raster. Beacon spec is in VIDEO px. */
/** Opt-in experiment arms (all off by default): full-frame coast search, a declared maximum
 *  motion smear for the beacon gate (video px), and the CGT miss-tolerance slack (frames). */
export interface PsArmOptions { coastSearch?: 'gate' | 'full_frame' | 'coverage'; smearTolerancePx?: number; missToleranceSlackFrames?: number;
  /** Phase 4C (EXPERIMENTAL): H1 innovation ROI, H2 jitter-noise floor, B2 photometry-conditioned smear. */
  roiMode?: 'state' | 'innovation'; jitterNoiseFloor?: boolean; smearCondition?: { minPeakSnr: number; minFluxFraction: number; window: number } }
export function trackerOptions(r: AnalysisRaster, beacon: BeaconSpec, policy: Policy, arm: PsArmOptions = {}) {
  const coastSearch = arm.coastSearch ?? 'gate';
  const fx = PS_FOCAL_PX / r.factorX, fy = PS_FOCAL_PX / r.factorY;
  const w = beacon.sizePx / r.factorX, h = (beacon.heightPx ?? beacon.sizePx) / r.factorY;
  const square = Math.abs(w - h) < 1e-9;
  return {
    width: r.width, height: r.height,
    fovX: 2 * Math.atan(r.width / 2 / fx) * 180 / Math.PI,
    fovY: 2 * Math.atan(r.height / 2 / fy) * 180 / Math.PI,
    maxRate: 5, maxAzRate: 5, maxElRate: 5, maxAzAccel: 110, maxElAccel: 110,
    beaconGeometry: { shape: beacon.shape, sizePx: w, ...(square ? {} : { heightPx: h }), ...(arm.smearTolerancePx ? { smearTolerancePx: arm.smearTolerancePx / r.factorX } : {}), ...(arm.smearCondition ? { smearCondition: arm.smearCondition } : {}) },
    impulseFilter: 'roi_median' as const,
    ...(coastSearch !== 'gate' ? { coastSearch } : {}),
    ...(arm.roiMode === 'innovation' ? { roiMode: arm.roiMode } : {}),
    ...(policy === 'cgt' ? { policy: 'cgt' as const, cgt: { ...(arm.missToleranceSlackFrames ? { missToleranceSlackFrames: arm.missToleranceSlackFrames } : {}), ...(arm.jitterNoiseFloor ? { jitterNoiseFloor: true } : {}) } } : {}),
  };
}

/**
 * RGB(A) or gray frame -> analysis gray. Luma = .299R + .587G + .114B (the existing
 * browser conversion); integer box average for k > 1; area box for the 640x480 mode.
 */
export function toAnalysisGray(src: ArrayLike<number>, W: number, H: number, stride: 1 | 3 | 4, r: AnalysisRaster): Uint8ClampedArray {
  const out = new Uint8ClampedArray(r.width * r.height);
  const luma = (i: number) => stride === 1 ? src[i] : .299 * src[i] + .587 * src[i + 1] + .114 * src[i + 2];
  if (r.factorX === 1 && r.factorY === 1) {
    for (let p = 0, i = 0; p < out.length; p++, i += stride) out[p] = Math.round(luma(i));
    return out;
  }
  const bounds = (n: number, s: number, d: number) => { const a = Math.floor(n * s / d); return [a, Math.max(a + 1, Math.floor((n + 1) * s / d))]; };
  for (let oy = 0; oy < r.height; oy++) {
    const [y0, y1] = bounds(oy, H, r.height);
    for (let ox = 0; ox < r.width; ox++) {
      const [x0, x1] = bounds(ox, W, r.width);
      let s = 0;
      for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) s += luma((y * W + x) * stride);
      out[oy * r.width + ox] = Math.round(s / ((y1 - y0) * (x1 - x0)));
    }
  }
  return out;
}

/** Same frame handling as BrowserFrameTracker/PolicyFrameTracker (dt from PTS, reset on >2 s gaps). */
export class PsBenchmarkTracker {
  private tracker: VideoTracker | null = null;
  private previous: number | null = null;
  private seq = 0;
  constructor(readonly raster: AnalysisRaster, readonly beacon: BeaconSpec, readonly policy: Policy, readonly arm: PsArmOptions = {}) {}

  process(gray: Uint8ClampedArray, timestamp: number) {
    if (gray.length !== this.raster.width * this.raster.height) throw Error(`Expected a ${this.raster.width}×${this.raster.height} gray frame`);
    if (!Number.isFinite(timestamp) || timestamp < 0) throw Error('Invalid capture timestamp');
    let dt = this.previous === null ? 1 / 30 : timestamp - this.previous;
    if (dt <= 0) throw Error('Capture timestamp must increase');
    const reset = dt > 2;
    if (!this.tracker || reset) {
      this.tracker = new VideoTracker(this.raster.width, this.raster.height, trackerOptions(this.raster, this.beacon, this.policy, this.arm));
      dt = 1 / 30;
    }
    this.previous = timestamp;
    const sample = this.tracker.process(gray, ++this.seq, timestamp, dt);
    return { sample, observation: this.tracker.observation, reset, execution: `PS benchmark path (${this.raster.width}×${this.raster.height}, policy ${this.policy})` };
  }
}

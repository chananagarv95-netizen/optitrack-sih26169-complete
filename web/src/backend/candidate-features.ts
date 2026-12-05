import type { VideoCandidate } from '../lib/fsoc-scout/video-observation';
import type { GreenOptions } from '../sim/green-laser';

/**
 * feature_schema_v1 — Tier-A (appearance) + Tier-B (geometry) candidate features.
 *
 * THIS IS THE SINGLE IMPLEMENTATION. `scripts/ml/features.mjs` re-exports the
 * compiled form of this file, so the features written into a training dataset
 * and the features scored in the worker are produced by the same code.
 *
 * READ-ONLY with respect to production: this module imports nothing from the
 * tracking path and is never imported by it. It re-derives each candidate's
 * component from the frame using the SAME mask rules as
 * src/sim/green-laser.ts, so exported features describe exactly the pixels the
 * production detector saw.
 *
 * Deliberately absent, per verifier-spec-1.0:
 *   - every ground-truth-derived quantity (label leakage)
 *   - the heuristic `quality` evidence score (shortcut to the current failure)
 *   - every Tier-C tracker-coupled feature (closed-loop train/serve shift)
 *
 * Values are exported RAW. Normalization constants travel in NORMALIZATION and
 * are applied at training time, so changing them never forces a dataset rebuild.
 */
export const FEATURE_VERSION = 'feature_schema_v1';

export const FEATURE_ORDER: string[] = [
  'core_area_log', 'total_area_log', 'core_to_bloom_ratio', 'peak_intensity',
  'saturation_fraction', 'mean_intensity', 'intensity_std', 'green_dominance',
  'hue_mean', 'hue_circular_std', 'local_contrast', 'background_mean',
  'background_std', 'snr_db', 'gradient_mean', 'radial_falloff',
  'circularity', 'aspect_ratio', 'compactness', 'bbox_diag_frac',
  'elongation_angle_sin', 'elongation_angle_cos', 'fov_margin',
  'candidate_count_log', 'rank_by_area', 'rank_by_peak',
];

/** Features whose computation can legitimately fail; each gets a `<name>_valid` flag
 *  and a 0 substitute, which both linear and tree models consume without imputation. */
export const NULLABLE: Set<string> = new Set([
  'core_to_bloom_ratio', 'intensity_std', 'hue_mean', 'hue_circular_std',
  'background_std', 'snr_db', 'radial_falloff', 'circularity', 'aspect_ratio',
  'compactness', 'elongation_angle_sin', 'elongation_angle_cos',
]);

/** Applied at training time, not at export. */
export const NORMALIZATION: Record<string, number> = {
  core_area_log: 1 / 12, total_area_log: 1 / 14, core_to_bloom_ratio: 1,
  peak_intensity: 1 / 255, saturation_fraction: 1, mean_intensity: 1 / 255,
  intensity_std: 1 / 128, green_dominance: 1 / 255, hue_mean: 1 / 360,
  hue_circular_std: 1 / 180, local_contrast: 1 / 255, background_mean: 1 / 255,
  background_std: 1 / 64, snr_db: 1 / 40, gradient_mean: 1 / 64, radial_falloff: 1,
  circularity: 1, aspect_ratio: 1 / 8, compactness: 1, bbox_diag_frac: 1,
  elongation_angle_sin: 1, elongation_angle_cos: 1, fov_margin: 1,
  candidate_count_log: 1 / 6, rank_by_area: 1, rank_by_peak: 1,
};

const NEIGHBOURS4: [number, number][] = [[1, 0], [-1, 0], [0, 1], [0, -1]];

/**
 * Rebuild the production green mask for a whole frame.
 * Mirrors src/sim/green-laser.ts detect() lines 38-52 (mask + summed-area table
 * + clipped-white adjacency). Any divergence is caught by `area_agreement`.
 */
function buildMask(rgb: Uint8ClampedArray, w: number, h: number, o: GreenOptions) {
  const n = w * h, stride = w + 1;
  const mask = new Uint8Array(n), integral = new Int32Array((w + 1) * (h + 1));
  for (let y = 0; y < h; y++) {
    let row = 0;
    for (let x = 0; x < w; x++) {
      const i = y * w + x, r = rgb[3 * i], g = rgb[3 * i + 1], b = rgb[3 * i + 2];
      let green = false;
      if (g >= 40 && g - r >= o.dominance_min && g - b >= o.dominance_min) {
        const lo = Math.min(r, b), d = g - lo, hue = d ? 60 * ((b - r) / d + 2) : 0;
        green = d / Math.max(1, g) >= o.saturation_min && hue >= o.hue_min && hue <= o.hue_max;
      }
      mask[i] = Number(green);
      row += Number(green);
      integral[(y + 1) * stride + x + 1] = row + integral[y * stride + x + 1];
    }
  }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x;
    if (mask[i] || Math.min(rgb[3 * i], rgb[3 * i + 1], rgb[3 * i + 2]) < 220) continue;
    const x0 = Math.max(0, x - 3), x1 = Math.min(w, x + 4), y0 = Math.max(0, y - 3), y1 = Math.min(h, y + 4);
    if (integral[y1 * stride + x1] - integral[y0 * stride + x1] - integral[y1 * stride + x0] + integral[y0 * stride + x0] > 0) mask[i] = 1;
  }
  return mask;
}

/** 8-connected labelling of the mask; returns a label image and per-label pixel lists. */
function label(mask: Uint8Array, w: number, h: number) {
  const n = w * h, labels = new Int32Array(n).fill(-1), stack = new Int32Array(n), groups: number[][] = [];
  for (let seed = 0; seed < n; seed++) {
    if (mask[seed] !== 1 || labels[seed] !== -1) continue;
    const id = groups.length, pixels: number[] = [];
    let head = 0, count = 1;
    stack[0] = seed; labels[seed] = id;
    while (head < count) {
      const i = stack[head++], x = i % w, y = (i / w) | 0;
      pixels.push(i);
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const xx = x + dx, yy = y + dy, j = yy * w + xx;
        if (xx >= 0 && xx < w && yy >= 0 && yy < h && mask[j] === 1 && labels[j] === -1) { labels[j] = id; stack[count++] = j; }
      }
    }
    groups.push(pixels);
  }
  return { labels, groups };
}

/** Find the component belonging to a production candidate: the labelled pixel
 *  nearest its reported centroid, searched within its reported bounding box. */
function componentFor(candidate: VideoCandidate, labels: Int32Array, w: number, h: number) {
  const [bx, by, bw, bh] = candidate.box;
  let best = -1, bestDistance = Infinity;
  for (let y = by; y < by + bh; y++) for (let x = bx; x < bx + bw; x++) {
    if (x < 0 || x >= w || y < 0 || y >= h) continue;
    const id = labels[y * w + x];
    if (id < 0) continue;
    const d = (x - candidate.x) ** 2 + (y - candidate.y) ** 2;
    if (d < bestDistance) { bestDistance = d; best = id; }
  }
  return best;
}

function circularHue(rgb: Uint8ClampedArray, pixels: ArrayLike<number>) {
  let sx = 0, sy = 0;
  for (let k = 0; k < pixels.length; k++) {
    const i = pixels[k];
    const r = rgb[3 * i], g = rgb[3 * i + 1], b = rgb[3 * i + 2];
    const hi = Math.max(r, g, b), lo = Math.min(r, g, b), d = hi - lo;
    if (d === 0) continue;
    let hue = hi === r ? 60 * (((g - b) / d) % 6) : hi === g ? 60 * ((b - r) / d + 2) : 60 * ((r - g) / d + 4);
    if (hue < 0) hue += 360;
    const rad = hue * Math.PI / 180;
    sx += Math.cos(rad); sy += Math.sin(rad);
  }
  const n = pixels.length;
  if (!n) return { mean: null as number | null, std: null as number | null };
  const rBar = Math.hypot(sx, sy) / n;
  if (rBar <= 1e-9) return { mean: null as number | null, std: null as number | null };
  let mean = Math.atan2(sy, sx) * 180 / Math.PI;
  if (mean < 0) mean += 360;
  return { mean, std: Math.sqrt(Math.max(0, -2 * Math.log(rBar))) * 180 / Math.PI };
}

/**
 * Extract one feature record per production candidate.
 * @param rgb  rgb24 frame, length w*h*3
 * @param candidates the array produced by GreenLaserProfile.candidates
 */
/**
 * The detector's own segmentation, handed to the extractor so it does not
 * rebuild the mask and components. `pixels` is GreenLaserProfile.componentPixels;
 * each candidate addresses its slice through pixel_offset/pixel_count.
 */
export interface SharedSegmentation { pixels: Int32Array }

/** Reusable stamp buffer for O(1) "is this neighbour in the same component". */
let stampBuffer: Int32Array | null = null;
let stampCounter = 0;
function stampFor(n: number) {
  if (!stampBuffer || stampBuffer.length !== n) { stampBuffer = new Int32Array(n); stampCounter = 0; }
  if (stampCounter > 2_000_000_000) { stampBuffer.fill(0); stampCounter = 0; }
  return stampBuffer;
}

export interface CandidateFeatures {
  features: Record<string, number>;
  valid: Record<string, number>;
  area_agreement: number | null;
  recomputed_component_px: number;
}

export function extractFrameFeatures(
  rgb: Uint8ClampedArray, w: number, h: number,
  candidates: VideoCandidate[], options: GreenOptions,
  shared?: SharedSegmentation,
): CandidateFeatures[] {
  // With the detector's segmentation supplied, the mask, summed-area table,
  // white-adjacency pass and connected-component labelling are all skipped:
  // they are recomputations of work the detector has already done. Feature
  // definitions are untouched either way.
  const rebuilt = shared ? null : (() => {
    const mask = buildMask(rgb, w, h, options);
    return label(mask, w, h);
  })();
  const labels = rebuilt?.labels;
  const groups = rebuilt?.groups;
  const stamp = shared ? stampFor(w * h) : null;
  const diagonal = Math.hypot(w, h);
  const countLog = Math.log1p(candidates.length);

  const areaRank = [...candidates].sort((a, b) => (b.component_area ?? 0) - (a.component_area ?? 0)).map(c => c.id);
  const peakRank = [...candidates].sort((a, b) => (b.peak ?? 0) - (a.peak ?? 0)).map(c => c.id);
  const denominator = Math.max(1, candidates.length - 1);

  return candidates.map(candidate => {
    let pixels: ArrayLike<number>;
    let inComponent: (index: number) => boolean;
    if (shared && stamp) {
      const offset = candidate.pixel_offset ?? 0, length = candidate.pixel_count ?? 0;
      pixels = shared.pixels.subarray(offset, offset + length);
      const mark = ++stampCounter;
      for (let k = 0; k < pixels.length; k++) stamp[pixels[k]] = mark;
      inComponent = index => stamp[index] === mark;
    } else {
      const id = componentFor(candidate, labels!, w, h);
      pixels = id >= 0 ? groups![id] : [];
      inComponent = index => labels![index] === id;
    }
    const bg = candidate.bg_mean ?? 0;

    let sum = 0, sumSquares = 0, saturated = 0, dominance = 0, perimeter = 0;
    let sumDistance = 0, sumDistanceSquares = 0, sumCross = 0;
    let mu20 = 0, mu02 = 0, mu11 = 0, weight = 0;
    for (let k = 0; k < pixels.length; k++) {
      const i = pixels[k];
      const x = i % w, y = (i / w) | 0;
      const r = rgb[3 * i], g = rgb[3 * i + 1], b = rgb[3 * i + 2];
      sum += g; sumSquares += g * g;
      if (Math.min(r, g, b) >= 250) saturated++;
      dominance += g - Math.max(r, b);
      for (const [dx, dy] of NEIGHBOURS4) {
        const xx = x + dx, yy = y + dy;
        if (xx < 0 || xx >= w || yy < 0 || yy >= h || !inComponent(yy * w + xx)) { perimeter++; break; }
      }
      const distance = Math.hypot(x - candidate.x, y - candidate.y);
      sumDistance += distance; sumDistanceSquares += distance * distance; sumCross += distance * g;
      const v = Math.max(0, g - bg);
      weight += v;
      mu20 += v * (x - candidate.x) ** 2; mu02 += v * (y - candidate.y) ** 2; mu11 += v * (x - candidate.x) * (y - candidate.y);
    }
    const count = pixels.length;
    const mean = count ? sum / count : null;
    const variance = count && mean !== null ? Math.max(0, sumSquares / count - mean * mean) : null;

    // Pearson correlation of intensity against radial distance: a physical bloom
    // falls off monotonically, textured clutter does not.
    let falloff: number | null = null;
    if (count >= 8 && variance !== null && variance > 1e-9) {
      const meanDistance = sumDistance / count;
      const distanceVariance = Math.max(0, sumDistanceSquares / count - meanDistance * meanDistance);
      if (distanceVariance > 1e-9 && mean !== null) falloff = (sumCross / count - meanDistance * mean) / Math.sqrt(distanceVariance * variance);
    }

    const hue = circularHue(rgb, pixels);
    const componentArea = candidate.component_area ?? candidate.area ?? count;
    const coreArea = candidate.core_area ?? candidate.area ?? 0;
    const theta = weight > 0 ? 0.5 * Math.atan2(2 * mu11, mu20 - mu02) : null;

    const values: Record<string, number | null> = {
      core_area_log: Math.log1p(coreArea),
      total_area_log: Math.log1p(componentArea),
      core_to_bloom_ratio: componentArea > 0 ? coreArea / componentArea : null,
      peak_intensity: candidate.peak ?? 0,
      saturation_fraction: count ? saturated / count : 0,
      mean_intensity: mean ?? 0,
      intensity_std: variance === null ? null : Math.sqrt(variance),
      green_dominance: count ? dominance / count : 0,
      hue_mean: hue.mean,
      hue_circular_std: hue.std,
      local_contrast: candidate.contrast ?? 0,
      background_mean: bg,
      background_std: candidate.bg_std ?? null,
      snr_db: Number.isFinite(candidate.snr_db) ? (candidate.snr_db as number) : null,
      gradient_mean: candidate.gradient ?? 0,
      radial_falloff: falloff,
      circularity: perimeter > 0 && count ? Math.min(1, 4 * Math.PI * count / (perimeter * perimeter)) : null,
      aspect_ratio: Number.isFinite(candidate.aspect) ? (candidate.aspect as number) : null,
      compactness: Number.isFinite(candidate.compactness) ? (candidate.compactness as number) : null,
      bbox_diag_frac: Math.hypot(candidate.box[2], candidate.box[3]) / diagonal,
      elongation_angle_sin: theta === null ? null : Math.sin(2 * theta),
      elongation_angle_cos: theta === null ? null : Math.cos(2 * theta),
      fov_margin: Math.min(1, (candidate.fov_margin_px ?? 0) / (Math.min(w, h) / 2)),
      candidate_count_log: countLog,
      rank_by_area: areaRank.indexOf(candidate.id) / denominator,
      rank_by_peak: peakRank.indexOf(candidate.id) / denominator,
    };

    const features: Record<string, number> = {}, valid: Record<string, number> = {};
    for (const name of FEATURE_ORDER) {
      const v = values[name];
      const ok = v !== null && v !== undefined && Number.isFinite(v);
      features[name] = ok ? v : 0;
      if (NULLABLE.has(name)) valid[name + '_valid'] = ok ? 1 : 0;
    }
    return {
      features, valid,
      // Quality control, not a model input: divergence between the component this
      // module rebuilt and the one production reported.
      area_agreement: componentArea > 0 ? Math.abs(count - componentArea) / componentArea : null,
      recomputed_component_px: count,
    };
  });
}

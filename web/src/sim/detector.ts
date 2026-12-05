/**
 * ============================================================================
 *  PIXEL-ONLY BEACON DETECTOR  —  TRUTH BOUNDARY
 * ============================================================================
 *  This module is the reason the demonstration is a closed loop rather than an
 *  animation. It receives ONLY:
 *
 *      - the rendered 8-bit grayscale frame,
 *      - its dimensions,
 *      - an optional tracking gate, which is itself derived from the Kalman
 *        filter's own prediction (i.e. from past measurements), never truth.
 *
 *  It MUST NOT import target.ts, engine.ts, or any module that carries the
 *  beacon's true bearing, and it must never be handed the truth projection.
 *  If that boundary is ever broken the tracking claim collapses, so the
 *  dependency is deliberately kept to config + local types.
 *
 *  Algorithm (explainable line by line):
 *    1. Background estimate: strided mean/σ, then one σ-clipping pass so a
 *       bright beacon does not inflate its own noise floor.
 *    2. Threshold at  bgMean + k·bgStd.
 *    2b. Region-of-interest processing: once a track exists, only a window
 *       around the predicted position is segmented. A real tracker does the
 *       same — full-frame search is an acquisition mode, not a steady-state
 *       one — and it is what keeps the loop real-time.
 *    3. Connected components, 8-connectivity, iterative stack (never
 *       recursive — a large blob would overflow the call stack).
 *    4. Candidate rejection on area, bounding-box aspect ratio, and
 *       PSF consistency (the blob's intensity-weighted RMS radius must match
 *       what this optic can produce for a point source).
 *    5. Candidate scoring on SNR, area, and proximity to the tracking gate
 *       (a hard gate, Phase 4C O1 operator designation, also excludes blobs beyond it).
 *    6. Sub-pixel centroid: background-subtracted intensity-weighted first
 *       moment over the winning component.
 * ============================================================================
 */

import { DETECTOR } from './config';
import { median3x3 } from './median';
import { Detection, Gate } from './types';

const MAXC = DETECTOR.maxCandidates;

/** Known target geometry is a configuration prior, never a truth position.
 * heightPx: rectangular square-shape target (sizePx = width). smearTolerancePx:
 * Dark-Horse Step-1 hardening — accept the same shape elongated by exposure
 * smear up to this length (0/absent = the original strict test only). */
export interface BeaconGeometry { shape: 'square' | 'circle'; sizePx: number; heightPx?: number; smearTolerancePx?: number;
  /** Phase 4C B2 (EXPERIMENTAL): grant the smear allowance only to a blob with peak SNR >= minPeakSnr and,
   *  once accepted detections exist, integrated flux >= minFluxFraction x the mean flux of the last
   *  `window` accepted detections. Absent = unconditional allowance (unchanged).
   *  Phase 4C outcome: REJECTED (eval-03: figure8_psmax detection and loss worse vs default). */
  smearCondition?: { minPeakSnr: number; minFluxFraction: number; window: number } }

/** Impulse (salt-and-pepper) handling: median-filter only the segmented ROI, and
 * only when the frame shows impulse noise. PROPOSED threshold: 1 % of sampled
 * pixels at exactly 0 or 255 (a clean frame has a few saturated beacon pixels). */
const IMPULSE_FRACTION = 0.01;

/**
 * Phase 4D (noise_cap): robust background noise sigma of a frame, DN, from pixels only.
 * Median over every `rowStep`-th row of that row's interquartile range / 1.349, with quantiles
 * interpolated inside the integer histogram bins. Per row, so a vertical sky gradient does not count
 * as noise; quartiles, so the beacon, stars and 0/255 clipping of up to 25 % of a row do not bias it.
 * (The detector's sigma-clipped bgStd reads 17.1 DN at a configured sigma of 20 because ~21 % of
 * pixels clip at 0; this reads 20.1 against the model's sqrt(3.2^2 + 20^2) = 20.25.)
 */
export function rowNoiseSigmaDn(px: Uint8ClampedArray, width: number, height: number, rowStep = 16): number {
  const hist = new Uint32Array(256), sig: number[] = [];
  const q = (p: number) => {
    const target = p * width;
    let c = 0;
    for (let v = 0; v < 256; v++) { if (hist[v] && c + hist[v] >= target) return v - 0.5 + (target - c) / hist[v]; c += hist[v]; }
    return 255;
  };
  for (let y = rowStep >> 1; y < height; y += rowStep) {
    hist.fill(0);
    for (let x = 0, i = y * width; x < width; x++, i++) hist[px[i]]++;
    sig.push((q(0.75) - q(0.25)) / 1.349);
  }
  sig.sort((a, b) => a - b);
  return sig.length ? sig[sig.length >> 1] : NaN;
}

export class BeaconDetector {
  private labels: Int32Array;
  private stack: Int32Array;

  // Per-candidate accumulators, preallocated.
  private cArea = new Int32Array(MAXC);
  private cPeak = new Float32Array(MAXC);
  private cSumI = new Float64Array(MAXC);
  private cSumIx = new Float64Array(MAXC);
  private cSumIy = new Float64Array(MAXC);
  private cSumIxx = new Float64Array(MAXC);
  private cSumIyy = new Float64Array(MAXC);
  private cSumIxy = new Float64Array(MAXC);
  private cMinX = new Int32Array(MAXC);
  private cMaxX = new Int32Array(MAXC);
  private cMinY = new Int32Array(MAXC);
  private cMaxY = new Int32Array(MAXC);

  /** Diagnostics for the UI overlay: bounding boxes of accepted candidates. */
  readonly candidateBoxes: number[] = [];
  /** Region of interest actually segmented this frame: [x0, y0, x1, y1]. */
  readonly roi = [0, 0, 0, 0];
  /** True when the whole array was segmented (acquisition mode). */
  fullFrame = true;

  /** True when the latest frame hit the MAXC candidate cap (segmentation incomplete). */
  capReached = false;

  /** True when the latest frame was median-filtered in its ROI (impulse noise seen). */
  impulseActive = false;
  private filtered: Uint8ClampedArray | null = null;

  constructor(
    private readonly width: number,
    private readonly height: number,
    private readonly geometry?: BeaconGeometry,
    private readonly impulse?: 'roi_median',
  ) {
    const n = width * height;
    this.labels = new Int32Array(n);
    this.stack = new Int32Array(n);
  }

  /** Fraction of strided samples at exactly 0 or 255. */
  private impulseFraction(px: Uint8ClampedArray) {
    let hits = 0, c = 0;
    for (let i = 0; i < px.length; i += 7) { const v = px[i]; if (v === 0 || v === 255) hits++; c++; }
    return c ? hits / c : 0;
  }

  /** 3x3 median of px into this.filtered over [x0..x1]x[y0..y1] (edge-clamped). */
  private medianRoi(px: Uint8ClampedArray, x0: number, y0: number, x1: number, y1: number) {
    return median3x3(px, (this.filtered ??= new Uint8ClampedArray(this.width * this.height)), this.width, this.height, x0, y0, x1, y1);
  }

  /** Background over a rectangle (impulse mode only). Same estimator as background(). */
  private backgroundRoi(px: Uint8ClampedArray, x0: number, y0: number, x1: number, y1: number) {
    let s = 0, s2 = 0, c = 0;
    const W = this.width, stride = DETECTOR.bgStride;
    for (let y = y0; y <= y1; y += stride) for (let x = x0; x <= x1; x += stride) { const v = px[y * W + x]; s += v; s2 += v * v; c++; }
    let mean = s / Math.max(1, c), std = Math.sqrt(Math.max(1e-6, s2 / Math.max(1, c) - mean * mean));
    const hi = mean + DETECTOR.clipSigma * std;
    s = 0; s2 = 0; let k = 0;
    for (let y = y0; y <= y1; y += stride) for (let x = x0; x <= x1; x += stride) { const v = px[y * W + x]; if (v <= hi) { s += v; s2 += v * v; k++; } }
    if (k > 64) { mean = s / k; std = Math.sqrt(Math.max(1e-6, s2 / k - mean * mean)); }
    return { mean, std: Math.max(0.6, std) };
  }

  /**
   * Geometry prior for square/circle (and rectangular) targets.
   * Strict test (original, for an unsmeared spot) first; if that fails and a smear
   * tolerance L is configured, accept a spot smeared by up to L px along any
   * direction. Uniform linear smear of length l adds l^2/12 variance along the
   * motion only, so: minor principal variance ~ nominal, major <= nominal + L^2/12.
   */
  /** Phase 4C B2: fluxes of the last accepted detections (fed back by the tracker). */
  private acceptedFlux: number[] = [];
  /** Phase 4C B2: the tracker reports the integrated flux of each accepted detection. */
  noteAccepted(flux: number | undefined) {
    const c = this.geometry?.smearCondition;
    if (!c || flux === undefined || !Number.isFinite(flux)) return;
    this.acceptedFlux.push(flux); if (this.acceptedFlux.length > c.window) this.acceptedFlux.shift();
  }

  private geometryOk(k: number, bw: number, bh: number, aspect: number, area: number, u: number, v: number, varX: number, varY: number, sumI: number, bgMean: number, bgStd = 1): boolean {
    const g = this.geometry!;
    const size = g.sizePx, square = g.shape === 'square';
    const fill = area / (bw * bh);
    const flatness = sumI / (area * Math.max(1, this.cPeak[k] - bgMean));
    if (g.heightPx === undefined) {
      // A uniform N-pixel square has variance (N²-1)/12 per axis:
      // N=20 => sigma=5.766, incompatible with the Gaussian 4.6px gate.
      // Validate extent, occupancy, flatness and normalized moment instead
      // of relaxing the point-source PSF gate for every bright blob.
      const nominalVariance = square ? (size * size - 1) / 12 : size * size / 16;
      const varianceRatio = (varX + varY) / (2 * nominalVariance);
      // Two pixels of boundary uncertainty cover raster phase, a median
      // filter and modest exposure smear. Larger smear is not certified.
      if (!(bw < size - 2 || bh < size - 2 || bw > size + 2 || bh > size + 2 ||
          aspect < .7 || aspect > 1 / .7 || fill < (square ? .7 : .55) ||
          flatness < .6 || varianceRatio < .55 || varianceRatio > 1.5)) return true;
    } else {
      const w = size, h = g.heightPx;
      const nx = (w * w - 1) / 12, ny = (h * h - 1) / 12;
      const ratioX = varX / nx, ratioY = varY / ny, expect = w / h;
      if (!(bw < w - 2 || bh < h - 2 || bw > w + 2 || bh > h + 2 || aspect < .7 * expect || aspect > expect / .7 ||
          fill < .7 || flatness < .6 || ratioX < .55 || ratioX > 1.5 || ratioY < .55 || ratioY > 1.5)) return true;
    }
    const L = g.smearTolerancePx ?? 0;
    if (L <= 0) return false;
    const w = size, h = g.heightPx ?? size;
    const nomA = square ? (w * w - 1) / 12 : (w * w) / 16, nomB = square ? (h * h - 1) / 12 : (h * h) / 16;
    const nomMin = Math.min(nomA, nomB), nomMax = Math.max(nomA, nomB);
    const cxy = this.cSumIxy[k] / sumI - u * v;
    const half = (varX + varY) / 2, disc = Math.sqrt(Math.max(0, ((varX - varY) / 2) ** 2 + cxy * cxy));
    const lMin = half - disc, lMax = half + disc;
    const lo = Math.min(w, h) - 2, hi = Math.max(w, h) + 2 + L;
    const smearOk = bw >= lo && bh >= lo && bw <= hi && bh <= hi &&
      lMin >= 0.55 * nomMin && lMin <= 1.6 * nomMax && lMax <= 1.5 * (nomMax + (L * L) / 12) &&
      area >= 0.6 * w * h && area <= 1.3 * (w + 2 + L) * (h + 2 + L) && flatness >= 0.3;
    const c = g.smearCondition;
    if (!smearOk || !c) return smearOk;
    if ((this.cPeak[k] - bgMean) / bgStd < c.minPeakSnr) return false;
    if (this.acceptedFlux.length) {
      const nominal = this.acceptedFlux.reduce((a, b) => a + b, 0) / this.acceptedFlux.length;
      if (sumI < c.minFluxFraction * nominal) return false;
    }
    return true;
  }

  /** Background mean/σ with one σ-clipping iteration. */
  private background(px: Uint8ClampedArray): { mean: number; std: number } {
    const n = px.length;
    const stride = DETECTOR.bgStride;
    let s = 0,
      s2 = 0,
      c = 0;
    for (let i = 0; i < n; i += stride) {
      const v = px[i];
      s += v;
      s2 += v * v;
      c++;
    }
    let mean = s / c;
    let varr = Math.max(1e-6, s2 / c - mean * mean);
    let std = Math.sqrt(varr);

    // Reject bright outliers (the beacon, stars, glint) and re-estimate.
    const hi = mean + DETECTOR.clipSigma * std;
    s = 0;
    s2 = 0;
    c = 0;
    for (let i = 0; i < n; i += stride) {
      const v = px[i];
      if (v <= hi) {
        s += v;
        s2 += v * v;
        c++;
      }
    }
    if (c > 64) {
      mean = s / c;
      varr = Math.max(1e-6, s2 / c - mean * mean);
      std = Math.sqrt(varr);
    }
    return { mean, std: Math.max(0.6, std) };
  }

  /**
   * @param px    the rendered frame
   * @param gate  predicted search region, or null while scanning
   */
  detect(px: Uint8ClampedArray, gate: Gate | null): Detection | null {
    const t0 =
      typeof performance !== 'undefined' ? performance.now() : Date.now();
    const W = this.width,
      H = this.height,
      n = W * H;

    // ---- 2b. region of interest ----------------------------------------
    // With a gate available the search window is bounded; without one (cold
    // acquisition) the whole array must be segmented.
    let x0 = 0,
      y0 = 0,
      x1 = W - 1,
      y1 = H - 1;
    this.fullFrame = true;
    if (gate) {
      const pad = gate.r + DETECTOR.roiMargin;
      x0 = Math.max(0, Math.floor(gate.u - pad));
      x1 = Math.min(W - 1, Math.ceil(gate.u + pad));
      y0 = Math.max(0, Math.floor(gate.v - pad));
      y1 = Math.min(H - 1, Math.ceil(gate.v + pad));
      this.fullFrame = false;
      if (x1 <= x0 || y1 <= y0) {
        x0 = 0;
        y0 = 0;
        x1 = W - 1;
        y1 = H - 1;
        this.fullFrame = true;
      }
    }
    this.capReached = false;
    this.roi[0] = x0;
    this.roi[1] = y0;
    this.roi[2] = x1;
    this.roi[3] = y1;

    // ---- 1. background (after the ROI: it does not depend on it, and impulse
    // mode needs the ROI first). Default path is numerically unchanged.
    this.impulseActive = !!this.impulse && this.impulseFraction(px) > IMPULSE_FRACTION;
    if (this.impulseActive) px = this.medianRoi(px, x0, y0, x1, y1);
    const { mean: bgMean, std: bgStd } = this.impulseActive ? this.backgroundRoi(px, x0, y0, x1, y1) : this.background(px);
    const thr = bgMean + DETECTOR.kSigma * bgStd;

    // ---- 3. threshold + connected components ---------------------------
    // Clear only the region about to be labelled.
    const labels = this.labels,
      stack = this.stack;
    if (this.fullFrame) {
      labels.fill(0);
    } else {
      for (let y = y0; y <= y1; y++) labels.fill(0, y * W + x0, y * W + x1 + 1);
    }
    let nComp = 0;

    for (let yy = y0; yy <= y1; yy++) {
      for (let xx = x0; xx <= x1; xx++) {
      const i = yy * W + xx;
      if (px[i] <= thr || labels[i] !== 0) continue;
      if (nComp >= MAXC) { this.capReached = true; break; }

      const id = nComp + 1;
      let sp = 0;
      stack[sp++] = i;
      labels[i] = id;

      let area = 0,
        peak = 0,
        sumI = 0,
        sumIx = 0,
        sumIy = 0,
        sumIxx = 0,
        sumIyy = 0,
        sumIxy = 0;
      let minX = W,
        maxX = -1,
        minY = H,
        maxY = -1;

      while (sp > 0) {
        const p = stack[--sp];
        const y = (p / W) | 0;
        const x = p - y * W;
        const v = px[p];
        const w = v - bgMean; // background-subtracted weight

        area++;
        if (v > peak) peak = v;
        sumI += w;
        sumIx += w * x;
        sumIy += w * y;
        sumIxx += w * x * x;
        sumIyy += w * y * y;
        sumIxy += w * x * y;
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;

        // 8-connected neighbours, iterative — no recursion.
        // Growth is confined to the ROI so labelling can never escape the
        // cleared region.
        for (let dy = -1; dy <= 1; dy++) {
          const ny = y + dy;
          if (ny < y0 || ny > y1) continue;
          const rowN = ny * W;
          for (let dx = -1; dx <= 1; dx++) {
            if (dx === 0 && dy === 0) continue;
            const nx = x + dx;
            if (nx < x0 || nx > x1) continue;
            const q = rowN + nx;
            if (labels[q] === 0 && px[q] > thr) {
              labels[q] = id;
              stack[sp++] = q;
            }
          }
        }
      }

      // A component below the minimum area is rejected below anyway; it must not
      // take one of the MAXC candidate slots. Its pixels stay labelled (visited).
      // Without this, isolated noise pixels exhaust the slots in the first rows of a
      // large noisy frame (measured: ~260 noise specks in a 2000x2000 PS-noise frame),
      // and a beacon further down is never segmented. Below the cap: identical result.
      if (area < DETECTOR.minAreaPx) continue;
      const k = nComp;
      this.cArea[k] = area;
      this.cPeak[k] = peak;
      this.cSumI[k] = sumI;
      this.cSumIx[k] = sumIx;
      this.cSumIy[k] = sumIy;
      this.cSumIxx[k] = sumIxx;
      this.cSumIyy[k] = sumIyy;
      this.cSumIxy[k] = sumIxy;
      this.cMinX[k] = minX;
      this.cMaxX[k] = maxX;
      this.cMinY[k] = minY;
      this.cMaxY[k] = maxY;
      nComp++;
      }
    }

    // ---- 4/5. reject and score ----------------------------------------
    this.candidateBoxes.length = 0;
    let best = -1,
      bestScore = -Infinity,
      bestU = 0,
      bestV = 0,
      bestSigma = 0,
      bestInGate = false;
    let accepted = 0;

    for (let k = 0; k < nComp; k++) {
      const area = this.cArea[k];
      if (area < DETECTOR.minAreaPx || area > DETECTOR.maxAreaPx) continue;

      const bw = this.cMaxX[k] - this.cMinX[k] + 1;
      const bh = this.cMaxY[k] - this.cMinY[k] + 1;
      const aspect = bw / bh;
      if (aspect < DETECTOR.minAspect || aspect > DETECTOR.maxAspect) continue;

      const sumI = this.cSumI[k];
      if (sumI <= 1e-6) continue;

      const u = this.cSumIx[k] / sumI;
      const v = this.cSumIy[k] / sumI;
      if (!Number.isFinite(u) || !Number.isFinite(v)) continue;

      // PSF consistency. The second central moment of a point source imaged
      // through this optic is bounded; an extended source such as a solar
      // glint off a structure is far broader and is rejected here rather than
      // being left for the tracking gate to argue with.
      const varX = Math.max(0, this.cSumIxx[k] / sumI - u * u);
      const varY = Math.max(0, this.cSumIyy[k] / sumI - v * v);
      const blobSigma = Math.sqrt((varX + varY) / 2);
      if (this.geometry) {
        if (!this.geometryOk(k, bw, bh, aspect, area, u, v, varX, varY, sumI, bgMean, bgStd)) continue;
      } else if (
        blobSigma < DETECTOR.minBlobSigma ||
        blobSigma > DETECTOR.maxBlobSigma
      )
        continue;
      // Phase 4C O1: a hard gate is the operator's designation region; outside it a blob is not the designated target.
      if (gate?.hard && Math.hypot(u - gate.u, v - gate.v) > gate.r) continue;

      accepted++;
      this.candidateBoxes.push(this.cMinX[k], this.cMinY[k], bw, bh);

      const snr = (this.cPeak[k] - bgMean) / bgStd;
      let score =
        DETECTOR.wPeak * Math.min(snr / 30, 1.5) +
        DETECTOR.wArea * Math.min(area / 60, 1);

      let inGate = false;
      if (gate) {
        const d = Math.hypot(u - gate.u, v - gate.v);
        if (d <= gate.r) {
          inGate = true;
          score += DETECTOR.wGate * (1 - d / gate.r);
        } else {
          // Outside the gate is not fatal — the gate can drift after a long
          // coast — but it is strongly disfavoured.
          score -= DETECTOR.wGate * Math.min(1.4, (d - gate.r) / gate.r);
        }
      }

      if (score > bestScore) {
        bestScore = score;
        best = k;
        bestU = u;
        bestV = v;
        bestSigma = blobSigma;
        bestInGate = inGate;
      }
    }

    const t1 =
      typeof performance !== 'undefined' ? performance.now() : Date.now();

    if (best < 0) return null;

    const peak = this.cPeak[best];
    const snrLin = Math.max(1e-3, (peak - bgMean) / bgStd);
    return {
      u: bestU,
      v: bestV,
      peak,
      bgMean,
      bgStd,
      snrDb: 20 * Math.log10(snrLin),
      areaPx: this.cArea[best],
      nCandidates: accepted,
      latencyMs: t1 - t0,
      inGate: bestInGate,
      blobSigmaPx: bestSigma,
      ...(this.geometry?.smearCondition ? { fluxSum: this.cSumI[best] } : {}),
    };
  }
}

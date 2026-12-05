import { GaussLut, makeRng } from '../sim/mathx';
import { median3x3 } from '../sim/median';
import type { SimulationConfig } from './schema';

/** Pixels only: these functions have no access to target location or truth. */
export function median3(gray: Uint8ClampedArray, width: number, height: number, scratch: Uint8ClampedArray) {
  scratch.set(gray);
  median3x3(scratch, gray, width, height);
}

/** Poisson inverse CDF, constructed around the mode to avoid exp(-lambda) underflow.
 * Tails beyond 12 sigma + 32 counts are negligible; not a Gaussian approximation. */
export function poissonTable(lambda: number): Float64Array {
  if (lambda === 0) return new Float64Array([1]);
  const mode = Math.floor(lambda), end = Math.ceil(lambda + 12 * Math.sqrt(lambda) + 32);
  const p = new Float64Array(end + 1); p[mode] = 1;
  for (let k = mode; k > 0; k--) p[k - 1] = p[k] * k / lambda;
  for (let k = mode; k < end; k++) p[k + 1] = p[k] * lambda / (k + 1);
  let total = 0; for (const v of p) total += v;
  let cumulative = 0; for (let i = 0; i < p.length; i++) p[i] = cumulative += p[i] / total;
  p[p.length - 1] = 1;
  return p;
}
/** Guide table for samplePoissonGuided: guide[j] = smallest i with table[i] >= j / POISSON_GUIDE. Phase 4A: the
 *  per-pixel binary search was the identified PS-noise bottleneck (scripts/phase4a/poisson-check.mjs). */
export const POISSON_GUIDE = 256;
export function poissonGuide(table: Float64Array): Int32Array {
  const g = new Int32Array(POISSON_GUIDE + 1);
  for (let j = 0, i = 0; j <= POISSON_GUIDE; j++) { while (i < table.length - 1 && table[i] < j / POISSON_GUIDE) i++; g[j] = i; }
  return g;
}
/** Same result as samplePoisson (smallest i with table[i] >= random), from the guide's start point. */
export function samplePoissonGuided(table: Float64Array, guide: Int32Array, random: number): number {
  let i = guide[Math.floor(random * POISSON_GUIDE)];
  while (table[i] < random) i++;
  return i;
}
export function samplePoisson(table: Float64Array, random: number): number {
  let lo = 0, hi = table.length - 1;
  while (lo < hi) { const mid = (lo + hi) >>> 1; if (table[mid] < random) lo = mid + 1; else hi = mid; }
  return lo;
}

type NoiseStage = { type: string; sigma?: number; probability?: number; photons_per_dn?: number };

export class PixelPipeline {
  private rng: () => number;
  private gaussian: GaussLut;
  private scratch: Uint8ClampedArray;
  private frame = 0;
  /**
   * Ordered noise stages. A single configured object becomes a one-element
   * list, so the per-pixel RNG consumption pattern is unchanged and existing
   * seeded runs stay bit-identical.
   */
  private stages: { noise: NoiseStage; tables: Float64Array[]; guides: Int32Array[] }[] = [];
  constructor(readonly config: SimulationConfig) {
    this.rng = makeRng(config.seed ^ 0x45ac12);
    this.gaussian = new GaussLut(65536, config.seed ^ 0x78923);
    this.scratch = new Uint8ClampedArray(config.resolution.width * config.resolution.height);
    const configured = (Array.isArray(config.noise) ? config.noise : [config.noise]) as NoiseStage[];
    for (const noise of configured) {
      if (noise.type === 'none') continue;
      const tables = noise.type === 'poisson'
        ? Array.from({ length: 256 }, (_, v) => poissonTable(v * (noise.photons_per_dn ?? 1)))
        : [];
      this.stages.push({ noise, tables, guides: tables.map(poissonGuide) });
    }
  }
  process(gray: Uint8ClampedArray, width: number, height: number) {
    const c = this.config;
    // Row 24: user overrides replace the preset's contrast gain / veil (DN) when given.
    const contrast = c.atmosphere_contrast ?? { clear: 1, haze: 0.75, fog: 0.4, rain: 0.7, low_light: 0.3 }[c.atmosphere];
    const veil = c.atmosphere_veil_dn ?? { clear: 0, haze: 15, fog: 35, rain: 8, low_light: 0 }[c.atmosphere];
    for (let i = 0; i < gray.length; i++) {
      let value = gray[i] * contrast + veil;
      for (const { noise, tables, guides } of this.stages) {
        if (noise.type === 'gaussian') value += (noise.sigma ?? 0) * this.gaussian.next();
        else if (noise.type === 'salt_pepper') { const p = noise.probability ?? 0; const r = this.rng(); if (r < p) value = r < p / 2 ? 0 : 255; }
        else if (noise.type === 'poisson') { const v = Math.max(0, Math.min(255, Math.round(value))); value = samplePoissonGuided(tables[v], guides[v], this.rng()) / (noise.photons_per_dn ?? 1); }
      }
      gray[i] = value;
    }
    if (c.atmosphere === 'rain') {
      for (let s = 0; s < 15; s++) {
        const x = Math.floor(this.rng() * width), y = Math.floor(this.rng() * height);
        for (let dy = 0; dy < 15 && y + dy < height; dy++) gray[(y + dy) * width + Math.min(width - 1, x + Math.floor(dy / 4))] *= 0.4;
      }
    }
    if (c.preprocess === 'median3') median3(gray, width, height, this.scratch);
    this.frame++;
  }
}

/**
 * Bit-identity of src/sim/median.ts against the original insertion-sort 3x3 median
 * (copied verbatim from src/backend/pixels.ts before Phase 3), on random, impulse,
 * constant and tiny images, full frame and random ROIs including the borders.
 *   node scripts/phase3/median-check.mjs [backendDir]
 */
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
const backend = resolve(import.meta.dirname, '../..', process.argv[2] ?? '.backend');
const { median3x3 } = createRequire(import.meta.url)(resolve(backend, 'sim/median.js'));

function reference(px, W, H, x0, y0, x1, y1, out) {          // original algorithm
  const v9 = new Uint8Array(9);
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    let n = 0;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) v9[n++] = px[Math.max(0, Math.min(H - 1, y + dy)) * W + Math.max(0, Math.min(W - 1, x + dx))];
    for (let i = 1; i < 9; i++) { const v = v9[i]; let j = i - 1; while (j >= 0 && v9[j] > v) { v9[j + 1] = v9[j]; j--; } v9[j + 1] = v; }
    out[y * W + x] = v9[4];
  }
  return out;
}
let s = 26169; const rnd = () => (s = (Math.imul(s, 1103515245) + 12345) >>> 0) / 2 ** 32;
let cases = 0, pixels = 0;
for (const [W, H] of [[1, 1], [2, 3], [3, 1], [17, 9], [64, 48], [640, 480]]) for (const kind of ['uniform', 'impulse', 'constant', 'levels']) for (let rep = 0; rep < 4; rep++) {
  const px = new Uint8ClampedArray(W * H).map(() => kind === 'uniform' ? rnd() * 256 : kind === 'constant' ? 77 : kind === 'levels' ? [0, 1, 255][Math.floor(rnd() * 3)] : (rnd() < .1 ? (rnd() < .5 ? 0 : 255) : 40 + rnd() * 20));
  const roi = rep === 0 ? [0, 0, W - 1, H - 1] : (() => { const a = Math.floor(rnd() * W), b = Math.floor(rnd() * W), c = Math.floor(rnd() * H), d = Math.floor(rnd() * H); return [Math.min(a, b), Math.min(c, d), Math.max(a, b), Math.max(c, d)]; })();
  const A = reference(px, W, H, ...roi, new Uint8ClampedArray(W * H).fill(9)), B = median3x3(px, new Uint8ClampedArray(W * H).fill(9), W, H, ...roi);
  for (let i = 0; i < A.length; i++) if (A[i] !== B[i]) throw Error(`mismatch ${W}x${H} ${kind} roi ${roi} at ${i}: ${A[i]} vs ${B[i]}`);
  cases++; pixels += (roi[2] - roi[0] + 1) * (roi[3] - roi[1] + 1);
}
const W = 2000, H = 2000, big = new Uint8ClampedArray(W * H).map(() => rnd() < .1 ? 255 : 40 + rnd() * 30), o1 = new Uint8ClampedArray(W * H), o2 = new Uint8ClampedArray(W * H);
let t = performance.now(); reference(big, W, H, 0, 0, W - 1, H - 1, o1); const tRef = performance.now() - t;
t = performance.now(); median3x3(big, o2, W, H); const tNew = performance.now() - t;
for (let i = 0; i < o1.length; i++) if (o1[i] !== o2[i]) throw Error('2000x2000 mismatch at ' + i);
console.log(`median-check: ${cases + 1} cases, ${pixels + W * H} px, bit-identical. 2000x2000: insertion sort ${tRef.toFixed(0)} ms, sorted columns ${tNew.toFixed(0)} ms`);

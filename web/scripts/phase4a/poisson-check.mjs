/** Bit-identity of the guided Poisson sampler against the original binary search, over every table the PS
 *  pipeline builds (DN 0..255 at 0.1, 1 and 10 photons/DN) and 2M uniform draws including the ends. */
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
const P = createRequire(import.meta.url)(resolve(import.meta.dirname, '../../.backend/backend/pixels.js'));
let s = 26169, n = 0; const rnd = () => (s = (Math.imul(s, 1103515245) + 12345) >>> 0) / 2 ** 32;
for (const q of [0.1, 1, 10]) for (let v = 0; v < 256; v++) {
  const t = P.poissonTable(v * q), g = P.poissonGuide(t);
  for (const u of [0, 1 - 2 ** -32, ...Array.from({ length: 2600 }, rnd)]) { if (P.samplePoissonGuided(t, g, u) !== P.samplePoisson(t, u)) throw Error(`mismatch q=${q} v=${v} u=${u}`); n++; }
}
console.log(`poisson-check: ${n} draws bit-identical (guided vs binary search)`);

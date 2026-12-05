/**
 * N1 stage 1 (CALCULATED, no simulation): adaptive acquisition FOV envelope, plan §D3 / N1.
 * ceiling(z) = min(1, (A_fov(z) + D(z)·√2·v·T) / A_S), the Phase 4A blind-coverage bound generalised by the FOV factor z
 * (z = 1 reproduces the Phase 4A DERIVED ceilings 45 % / 82 %). FOV 4z° × 3z°, swath D = 4z°, diagonal speed √2·v,
 * T = 2 s; A_S = (1991 px / 160 px/°)². Optics fixed, z × z binning: beacon 10/z px, smear η·√2·v·(k/z)/f px,
 * binned peak = A0·z²·b/(b + s), binned noise = z·σ_tot, P_d = Φ(peak/noise − 5). Also the confirmation margin peak/noise vs 10.
 *   node research/acquisition-model/n1-envelope.mjs
 */
const Phi = x => 0.5 * (1 + Math.sign(x) * Math.sqrt(1 - Math.exp(-2 * x * x / Math.PI))); // ponytail: Pólya erf approx, |err| < 0.003
const AS = (1991 / 160) ** 2, A0 = 210, k = 160, f = 30, eta = 0.6;
const row = (z, v, sigma, T = 2) => {
  const ceil = Math.min(1, (12 * z * z + 4 * z * Math.SQRT2 * v * T) / AS), b = 10 / z, s = eta * Math.SQRT2 * v * (k / z) / f;
  const snr = (A0 * z * z * b / (b + s)) / (z * Math.hypot(3.2, sigma));
  return { z, ceil, b, s, snr, pd: Phi(snr - 5) };
};
const z1 = row(1, 5, 10), z1b = row(1, 10, 10);
if (Math.abs(z1.ceil - 0.443) > 0.01 || Math.abs(z1b.ceil - 0.81) > 0.02) throw new Error('z = 1 must reproduce the Phase 4A ceilings');
const out = ['| z | FOV ° | ceiling P(≤ 2 s), 5 °/s | ceiling with T = 2 − h (h = 1.1 s) | beacon px | smear px | peak SNR (σ) at σ 10 | P_d at σ 10 | confirmation margin (≥ 10 σ) | peak SNR at σ 20 |', '|---|---|---|---|---|---|---|---|---|---|'];
let pass = false;
for (const z of [1, 1.5, 2, 3]) {
  const r = row(z, 5, 10), h = row(z, 5, 10, 0.9), r20 = row(z, 5, 20);
  if (z > 1 && r.ceil > 0.6 && r.pd >= 0.9) pass = true;
  out.push(`| ${z} | ${4 * z} × ${3 * z} | ${(100 * r.ceil).toFixed(0)} % | ${(100 * h.ceil).toFixed(0)} % | ${r.b.toFixed(1)} | ${r.s.toFixed(1)} | ${r.snr.toFixed(1)} | ${r.pd.toFixed(2)} | ${r.snr >= 10 ? 'yes' : 'no'} | ${r20.snr.toFixed(1)} |`);
}
console.log(out.join('\n') + `\n\n**Stage-1 rule** (abandon if no z ∈ {1.5, 2, 3} gives a ceiling > 60 % at 5 °/s with P_d ≥ 0.9 at σ 10 DN): **${pass ? 'NOT abandoned' : 'ABANDONED'}**.`);

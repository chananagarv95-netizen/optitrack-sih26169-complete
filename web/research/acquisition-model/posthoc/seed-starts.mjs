/**
 * Correction 4C-4 evidence: target start per seed, replicated from src/sim/scene.ts (makeRng(seed ^ 0x26169001),
 * mulberry32 as in src/sim/mathx.ts; 2000 px screen, 10 px target, camera starts centred at (1000, 1000)).
 * Prints, per seed range, how many targets start inside the first 640 × 480 px field of view and within 500 px.
 *   node research/acquisition-model/posthoc/seed-starts.mjs
 */
const mul = seed => { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
const start = s => { const R = mul(s ^ 0x26169001); return [4.5 + R() * 1990, 4.5 + R() * 1990]; };
if (Math.abs(start(101008)[0] - 1097) > 1) throw new Error('replication drifted from scene.ts (seed 101008 starts at x ≈ 1097 in the D2 log)');
for (const [n, a, c] of [['A2-dev', 96000, 20], ['A1', 100000, 25], ['A2', 100025, 25], ['B1', 100050, 25], ['C1', 100075, 25], ['D2', 101000, 33], ['A3', 104000, 25], ['population', 200000, 10000]]) {
  let fov = 0, near = 0;
  for (let s = a; s < a + c; s++) { const [x, y] = start(s); if (Math.abs(x - 1000) < 320 && Math.abs(y - 1000) < 240) fov++; if (Math.hypot(x - 1000, y - 1000) < 500) near++; }
  console.log(`${n.padEnd(11)} seeds ${a}–${a + c - 1}: in first FOV ${fov}/${c} (${(100 * fov / c).toFixed(1)} %), within 500 px ${near}/${c}`);
}

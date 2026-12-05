/**
 * Phase 4D evidence audit: which stored simulation runs could the legacy 24 px smear clamp have changed?
 * The engine renders smear = eta x the beacon's per-frame image displacement (src/sim/engine.ts), clamped at 24 px in the
 * legacy renderer. Every raw log stores the beacon's image position on every frame (truth_u / truth_v, also outside the
 * field of view), so the clamp's activity can be recomputed exactly from the log:
 *   clamped frame   = eta * |delta truth_uv| > 24 px
 *   flagged run     = at least one clamped frame whose streak can reach the image (|u - W/2| <= W/2 + s + size, same for v)
 * A flagged run MAY differ under the physical renderer; an unflagged run cannot (scripts/phase4d/reexec-physical.mjs
 * re-executes a sample of both to confirm). Read-only over runs/*.json.gz.
 *   node scripts/phase4d/smear-audit.mjs <campaignDir> ...  > audit.json
 */
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { gunzipSync } from 'node:zlib';
const CAP = 24, out = [];
for (const dir of process.argv.slice(2)) {
  const runs = [], cells = {};
  for (const f of readdirSync(join(dir, 'runs')).sort()) {
    const d = JSON.parse(gunzipSync(readFileSync(join(dir, 'runs', f))));
    const C = Object.fromEntries(d.columns.map((c, i) => [c, i])), eta = d.config.exposure_fraction ?? 0.6;
    const W = d.config.resolution?.width ?? 640, H = d.config.resolution?.height ?? 480, size = d.config.target?.size_px ?? 10;
    let pu = NaN, pv = NaN, maxS = 0, maxIn = 0, clampedIn = 0;
    for (const r of d.rows) {
      const u = r[C.truth_u], v = r[C.truth_v];
      if (u !== null && v !== null && Number.isFinite(pu)) {
        const s = eta * Math.hypot(u - pu, v - pv); maxS = Math.max(maxS, s);
        const reach = Math.abs(u - W / 2) <= W / 2 + s + size && Math.abs(v - H / 2) <= H / 2 + s + size;
        if (reach) { maxIn = Math.max(maxIn, s); if (s > CAP) clampedIn++; }
      }
      pu = u ?? NaN; pv = v ?? NaN;
    }
    const flagged = clampedIn > 0, cell = d.cell_id.split('/')[0];
    (cells[cell] ??= { runs: 0, flagged: 0 }).runs++; if (flagged) cells[cell].flagged++;
    runs.push({ file: f, run_id: d.run_id, cell: d.cell_id, arm: d.arm, seed: d.seed, rate: d.config.gimbal_rate_deg_s ?? null, smear_model: d.config.smear_model ?? null, maxSmear: +maxS.toFixed(2), maxReach: +maxIn.toFixed(2), clampedFrames: clampedIn, flagged });
  }
  out.push({ dir, runs: runs.length, flagged: runs.filter(r => r.flagged).length, cells, runList: runs });
}
console.log(JSON.stringify(out));

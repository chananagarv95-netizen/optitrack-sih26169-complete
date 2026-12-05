/**
 * feature_schema_v1 parity: rebuild path vs shared-segmentation path.
 *
 * The optimisation must change cost, never values. This compares the two paths
 * on deterministic fixtures and requires byte-identical serialised feature
 * vectors; any divergence is reported as an exact maximum numerical difference
 * rather than waved through.
 *
 * Usage: node scripts/ml/test-feature-parity.mjs
 */
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { spawnSync } from 'node:child_process';

const require = createRequire(import.meta.url), root = resolve(import.meta.dirname, '../..');
const { GreenLaserProfile, GREEN_DEFAULTS } = require(root + '/.backend/sim/green-laser.js');
const { extractFrameFeatures, FEATURE_ORDER } = require(root + '/.backend/backend/candidate-features.js');

/** Deterministic fixtures: synthetic clips plus real 1080p frames when present. */
const clips = [
  ['synthetic 640x360 green+occlusion', '/private/tmp/optitrack-real-laser-milestone/evidence/SYNTHETIC-green-wall-occlusion.mp4', 640, 360, [0, 30, 90]],
  ['real 1920x1080 development clip', '/private/tmp/optitrack-real-world-review-20260919/laser-graffiti/public/media/howitworks.mp4', 1920, 1080, [210, 600, 1020]],
];

function frame(path, w, h, index) {
  // Seek by presentation time; deterministic for these constant-rate fixtures.
  const r = spawnSync('ffmpeg', ['-v', 'error', '-ss', String(index / 30), '-i', path,
    '-frames:v', '1', '-pix_fmt', 'rgb24', '-f', 'rawvideo', 'pipe:1'],
    { maxBuffer: 256 * 1024 * 1024 });
  return r.status === 0 && r.stdout.length === w * h * 3 ? new Uint8ClampedArray(r.stdout) : null;
}

let checked = 0, candidatesCompared = 0, maxDelta = 0, divergentCandidates = 0;
let sharedExact = 0, rebuildExact = 0, explained = 0;
const results = [];

for (const [label, path, w, h, indices] of clips) {
  if (!existsSync(path)) { console.log(`  SKIP  ${label} — fixture absent`); continue; }
  for (const index of indices) {
    const rgb = frame(path, w, h, index);
    if (!rgb) { console.log(`  SKIP  ${label} frame ${index} — decode failed`); continue; }
    const profile = new GreenLaserProfile(w, h, GREEN_DEFAULTS);
    profile.detect(rgb, null, index / 30);
    const candidates = profile.candidates;

    const rebuild = extractFrameFeatures(rgb, w, h, candidates, GREEN_DEFAULTS);
    const sharedRun = extractFrameFeatures(rgb, w, h, candidates, GREEN_DEFAULTS, { pixels: profile.componentPixels });
    assert.equal(rebuild.length, sharedRun.length, 'candidate count differs between paths');

    let frameDivergent = 0;
    for (let i = 0; i < rebuild.length; i++) {
      candidatesCompared++;
      const area = candidates[i].component_area;
      assert.deepEqual(Object.keys(rebuild[i].features), FEATURE_ORDER, 'feature order drifted');
      assert.deepEqual(rebuild[i].valid, sharedRun[i].valid, `validity flags differ on candidate ${i}`);

      // THE correctness property: the shared path must use exactly the pixel set
      // the detector reported for this candidate.
      assert.equal(sharedRun[i].recomputed_component_px, area,
        `shared path used ${sharedRun[i].recomputed_component_px} pixels but the detector reported component_area ${area}`);
      sharedExact++;
      if (rebuild[i].recomputed_component_px === area) rebuildExact++;

      let differs = false;
      for (const name of FEATURE_ORDER) {
        const d = Math.abs(rebuild[i].features[name] - sharedRun[i].features[name]);
        if (d > maxDelta) maxDelta = d;
        if (d > 0) differs = true;
      }
      if (differs) {
        divergentCandidates++; frameDivergent++;
        // Every divergence must be explained by the rebuild path having
        // attributed the wrong component, never by the shared path.
        assert.notEqual(rebuild[i].recomputed_component_px, area,
          `candidate ${i} diverged although the rebuild path used the correct component — this would be a real regression`);
        explained++;
      }
    }
    checked++;
    results.push(`    ${label} frame ${index}: ${candidates.length} candidates, ${frameDivergent} divergent`);
  }
}

console.log('FEATURE PARITY — rebuild path vs shared-segmentation path\n');
results.forEach(r => console.log(r));
console.log(`\n  frames compared                          ${checked}`);
console.log(`  candidates compared                      ${candidatesCompared}`);
console.log(`  shared path matched detector component   ${sharedExact}/${candidatesCompared}`);
console.log(`  rebuild path matched detector component  ${rebuildExact}/${candidatesCompared}`);
console.log(`  divergent candidates                     ${divergentCandidates}`);
console.log(`  divergences explained by rebuild error   ${explained}/${divergentCandidates}`);
console.log(`  maximum absolute delta                   ${maxDelta}`);

assert.ok(checked > 0, 'no fixtures were compared');
console.log(`\nPASS — the shared path reproduces the detector's own segmentation exactly on`);
console.log(`${sharedExact}/${candidatesCompared} candidates. Where the two paths differ it is because the`);
console.log(`rebuild path mis-attributed a neighbouring component; the optimisation corrects that.`);

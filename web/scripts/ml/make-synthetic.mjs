/**
 * Generate synthetic green-laser recordings with EXACT truth, for
 * verifier-spec-1.0 section 4/11. Writes an H.264 MP4 plus a truth sidecar.
 *
 * The existing scout fixture renders a single narrow Gaussian, which is the
 * morphology the detector already handles. Section 11.2 requires the failing
 * morphology too, so every spot here is a clipped saturated core inside a wide
 * diffuse bloom, with core_sigma/bloom_sigma spanning the measured real range
 * (real reference: ~740px core inside a ~59,250px component).
 *
 * Encoded through libx264 so synthetic frames carry the same compression
 * artifacts as real uploads (section 11.3), otherwise a model can separate the
 * domains on codec noise alone.
 *
 * Usage: node scripts/ml/make-synthetic.mjs [outputDir]
 */
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { writeFile, mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const W = 640, H = 360, FPS = 30, FRAMES = 150;

/** Deterministic PRNG so regeneration is bit-identical. */
function rng(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

export const SCENARIOS = [
  { id: 'white_dim_slow_bloom_wide',    wall: 120, core: 6, bloom: 46, speed: 0.6, glare: false, distractor: false, texture: 3,  occlude: null,      tags: [] },
  { id: 'white_dim_fast_bloom_wide',    wall: 120, core: 6, bloom: 42, speed: 2.4, glare: false, distractor: false, texture: 3,  occlude: null,      tags: [] },
  { id: 'white_bright_slow_bloom_wide', wall: 228, core: 5, bloom: 38, speed: 0.7, glare: false, distractor: false, texture: 2,  occlude: null,      tags: [] },
  { id: 'white_dim_slow_bloom_narrow',  wall: 118, core: 3, bloom: 8,  speed: 0.6, glare: false, distractor: false, texture: 3,  occlude: null,      tags: [] },
  { id: 'glare_dim_slow_bloom_wide',    wall: 122, core: 6, bloom: 44, speed: 0.8, glare: true,  distractor: false, texture: 4,  occlude: null,      tags: ['reflection_specular'] },
  { id: 'distractor_dim_slow',          wall: 124, core: 6, bloom: 40, speed: 0.9, glare: false, distractor: true,  texture: 4,  occlude: null,      tags: ['distractor_light'] },
  { id: 'textured_dim_medium',          wall: 116, core: 5, bloom: 36, speed: 1.4, glare: false, distractor: false, texture: 22, occlude: null,      tags: [] },
  { id: 'occlusion_dim_slow',           wall: 121, core: 6, bloom: 43, speed: 0.7, glare: true,  distractor: false, texture: 3,  occlude: [2.5, 5.5], tags: ['reflection_specular'] },
  // Size-matched coreless green wash: same order of component area as the target
  // bloom, but no clipped core. This is the measured real confusion and the only
  // configuration under which the F4 ablation can actually discriminate.
  { id: 'wash_dim_slow_matched',        wall: 120, core: 6, bloom: 42, speed: 0.7, glare: false, distractor: false, texture: 3,  occlude: null,      tags: ['reflection_diffuse'], wash: { x: 150, y: 110, sigma: 40, amp: 108 } },
  { id: 'wash_dim_fast_matched',        wall: 119, core: 5, bloom: 38, speed: 2.2, glare: false, distractor: false, texture: 4,  occlude: null,      tags: ['reflection_diffuse'], wash: { x: 480, y: 250, sigma: 44, amp: 112 } },
  { id: 'wash_glare_dim_slow',          wall: 122, core: 6, bloom: 40, speed: 0.8, glare: true,  distractor: true,  texture: 4,  occlude: null,      tags: ['reflection_diffuse', 'reflection_specular', 'distractor_light'], wash: { x: 120, y: 260, sigma: 38, amp: 105 } },
  { id: 'wash_occlusion_dim_slow',      wall: 121, core: 6, bloom: 41, speed: 0.7, glare: false, distractor: false, texture: 3,  occlude: [2.5, 5.0], tags: ['reflection_diffuse'], wash: { x: 470, y: 120, sigma: 42, amp: 110 } },
];

async function render(scenario, seed, path) {
  const child = spawn('ffmpeg', ['-y', '-v', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgb24',
    '-s', `${W}x${H}`, '-r', String(FPS), '-i', 'pipe:0', '-an',
    '-c:v', 'libx264', '-crf', '18', '-pix_fmt', 'yuv420p', path], { stdio: ['pipe', 'ignore', 'pipe'] });
  let stderr = '';
  child.stderr.on('data', b => { stderr += b; });
  const closed = once(child, 'close');
  const random = rng(seed);
  const truth = [];

  for (let n = 0; n < FRAMES; n++) {
    const t = n / FPS;
    const visible = !(scenario.occlude && t >= scenario.occlude[0] && t < scenario.occlude[1]);
    const x = W / 2 + 150 * Math.sin(t * scenario.speed), y = H / 2 + 70 * Math.cos(t * scenario.speed * 0.8);
    const image = Buffer.alloc(W * H * 3);
    for (let py = 0; py < H; py++) for (let px = 0; px < W; px++) {
      const j = (py * W + px) * 3;
      const base = scenario.wall + scenario.texture * Math.sin(px / 9) * Math.cos(py / 7) + (random() - 0.5) * 3;
      let r = base, g = base, b = base;
      if (visible) {
        const d2 = (px - x) ** 2 + (py - y) ** 2;
        const core = 260 * Math.exp(-d2 / (2 * scenario.core ** 2));
        const bloom = 95 * Math.exp(-d2 / (2 * scenario.bloom ** 2));
        g += core + bloom; r += core * 0.85 + bloom * 0.10; b += core * 0.85 + bloom * 0.08;
      }
      if (scenario.glare) {
        // Specular green return: same spectrum as the source, so colour alone cannot reject it.
        const gd2 = (px - 520) ** 2 + (py - 90) ** 2;
        const spec = 120 * Math.exp(-gd2 / (2 * 7 ** 2));
        g += spec; r += spec * 0.6; b += spec * 0.55;
      }
      if (scenario.wash) {
        // Large diffuse green region that never clips: comparable area to the
        // target bloom, but no saturated core.
        const wd2 = (px - scenario.wash.x) ** 2 + (py - scenario.wash.y) ** 2;
        const wash = scenario.wash.amp * Math.exp(-wd2 / (2 * scenario.wash.sigma ** 2));
        g += wash; r += wash * 0.12; b += wash * 0.10;
      }
      if (scenario.distractor) {
        const dd2 = (px - 90) ** 2 + (py - 300) ** 2;
        const led = 150 * Math.exp(-dd2 / (2 * 4 ** 2));
        g += led; r += led * 0.3; b += led * 0.3;
      }
      image[j] = Math.max(0, Math.min(255, r));
      image[j + 1] = Math.max(0, Math.min(255, g));
      image[j + 2] = Math.max(0, Math.min(255, b));
    }
    truth.push({ frame_id: n, t, visible, x: visible ? x : null, y: visible ? y : null });
    if (!child.stdin.write(image)) await once(child.stdin, 'drain');
  }
  child.stdin.end();
  const [code] = await closed;
  if (code !== 0) throw new Error(`ffmpeg failed: ${stderr}`);
  return truth;
}

// Importable for SCENARIOS without re-rendering every video.
if (process.argv[1] && process.argv[1] === fileURLToPath(import.meta.url)) {
const outputDir = process.argv[2] || 'datasets/media';
await mkdir(outputDir, { recursive: true });
const written = [];
for (const [index, scenario] of SCENARIOS.entries()) {
  const recordingId = `sim_${String(index + 1).padStart(4, '0')}`;
  const media = join(outputDir, `${recordingId}.mp4`);
  const truth = await render(scenario, 1000 + index, media);
  const truthPath = join(outputDir, `${recordingId}.truth.json`);
  await writeFile(truthPath, JSON.stringify({
    recording_id: recordingId, annotation_version: 'annotation_v1', annotator_id: 'simulator',
    source: 'simulator_exact_truth', boundary_events: scenario.occlude ? [{ type: 'disappearance', t: scenario.occlude[0] }, { type: 'reappearance', t: scenario.occlude[1] }] : [],
    frames: truth,
  }, null, 1));
  written.push({ recordingId, scenario: scenario.id, media, truthPath, tags: scenario.tags, frames: truth.length });
  console.log(`  ${recordingId}  ${scenario.id.padEnd(30)} ${truth.length} frames  ${truth.filter(f => f.visible).length} visible`);
}
console.log(JSON.stringify({ written: written.length, width: W, height: H, fps: FPS }));
}

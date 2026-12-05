/**
 * Stale-artifact check for the Benchmark Lab real-video library: re-runs every stored
 * recording x arm with the CURRENT source exactly as scripts/fsoc-benchmark-run.mjs does
 * (ffmpeg rgb24 of the public/benchmark copy -> 320x240 box downscale -> BrowserFrameTracker
 * for baseline, PolicyFrameTracker('cgt')), streaming frame by frame, and compares the
 * decision-trace SHA-256 with src/lib/benchmark/real-video-results.json. Read-only.
 *   node scripts/phase3/library-reverify.mjs
 */
import { spawn, execFileSync } from 'node:child_process';
import { openAsBlob, readFileSync } from 'node:fs';
import { mkdtemp, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
const ROOT = resolve(import.meta.dirname, '../..');
const tmp = await mkdtemp(join(tmpdir(), 'fsoc-libcheck-'));
await writeFile(join(tmp, 'tsconfig.json'), JSON.stringify({ compilerOptions: { target: 'ES2022', module: 'CommonJS', moduleResolution: 'Node', outDir: join(tmp, 'js'), rootDir: join(ROOT, 'src'), strict: false, skipLibCheck: true, esModuleInterop: true, lib: ['ES2022', 'DOM'], types: [] }, files: ['lib/benchmark/analysis.ts', 'lib/benchmark/policy-frame-tracker.ts', 'lib/fsoc-scout/browser-frame-tracker.ts'].map(f => join(ROOT, 'src', f)) }));
try { execFileSync(process.execPath, [join(ROOT, 'node_modules/typescript/lib/tsc.js'), '-p', join(tmp, 'tsconfig.json')], { stdio: 'pipe' }); } catch { /* emitted */ }
const L = f => createRequire(import.meta.url)(join(tmp, 'js', f));
const A = L('lib/benchmark/analysis.js'), { PolicyFrameTracker } = L('lib/benchmark/policy-frame-tracker.js'), { BrowserFrameTracker } = L('lib/fsoc-scout/browser-frame-tracker.js');
const [AW, AH] = L('lib/fsoc-scout/analysis-size.js').analysisSize('green_laser');
const RESULTS = JSON.parse(readFileSync(join(ROOT, 'src/lib/benchmark/real-video-results.json'), 'utf8'));
let bad = 0;
for (const e of RESULTS.entries) for (const arm of ['baseline', 'cgt']) {
  const path = join(ROOT, e.copy.path), { frameTimes, ...info } = await A.readMp4Info(await openAsBlob(path));
  const tracker = arm === 'cgt' ? new PolicyFrameTracker('cgt') : new BrowserFrameTracker(), recs = [];
  const child = spawn('ffmpeg', ['-nostdin', '-v', 'error', '-i', path, '-map', '0:v:0', '-vf', 'scale=in_color_matrix=bt709:in_range=tv:out_range=pc', '-fps_mode', 'passthrough', '-pix_fmt', 'rgb24', '-f', 'rawvideo', 'pipe:1'], { stdio: ['ignore', 'pipe', 'inherit'] });
  const size = info.width * info.height * 3; let buf = Buffer.allocUnsafe(size), filled = 0, i = 0;
  for await (const c of child.stdout) for (let o = 0; o < c.length;) { const n = Math.min(size - filled, c.length - o); c.copy(buf, filled, o, o + n); filled += n; o += n;
    if (filled === size) { const rgb = A.downscaleRgb(buf, info.width, info.height, 3, AW, AH); const r = tracker.process(new Uint8ClampedArray(rgb.buffer), frameTimes[i], 'green_laser'); recs.push(A.toRecord(i, r.sample, r.observation, r.reset, [AW, AH], info)); filled = 0; i++; } }
  await new Promise(ok => child.on('close', ok));
  const sha = await A.sha256Hex(A.traceText(recs)), stored = e.arms[arm].trace_sha256;
  console.log(`${e.id} ${arm.padEnd(8)} ${sha === stored ? 'IDENTICAL' : 'DIFFERENT'} ${sha.slice(0, 16)} (stored ${stored.slice(0, 16)})`);
  bad += sha !== stored;
}
console.log(bad ? `${bad} STALE` : 'library-reverify: all 6 stored traces reproduce with the current source');
process.exitCode = bad ? 1 : 0;

/**
 * GT-0 steps 3-5: score the sealed held-out recordings ONCE with a frozen tracker (PHASE2_GROUND_TRUTH_PROTOCOL §9).
 *   node scripts/phase4a/gt0-score-once.mjs --freeze     # record the frozen build (commit, dirty-diff hash, engine source hash)
 *   node scripts/phase4a/gt0-score-once.mjs --score      # refuses unless every guard holds; writes a lock so it never runs twice
 * Guards: ACCEPTANCE.json verdict PASS (human §8 review); FREEZE.json present and still matching the tree; the
 * sealed MP4s present (RecoveryUSB mounted) with SHA-256 = the frozen labels' media_sha256; no SCORED.lock.
 * Path scored: the Benchmark Lab real-video path (green_laser, 320x240, Baseline + Dark-Horse CGT), exactly as
 * scripts/fsoc-benchmark-run.mjs; truth applied after the run only (scoreReference + gt-ps-v1 score).
 */
import { spawn, execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { createReadStream, existsSync, openAsBlob, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { mkdtemp, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
const ROOT = resolve(import.meta.dirname, '../..'), DIR = join(ROOT, 'datasets/sealed-heldout'), IDS = ['real_0009', 'real_0010', 'real_0011'];
const sha = p => new Promise((ok, f) => { const h = createHash('sha256'); createReadStream(p).on('data', d => h.update(d)).on('end', () => ok(h.digest('hex'))).on('error', f); });
const git = (...a) => execFileSync('git', ['-C', ROOT, ...a]).toString();
const fingerprint = () => createHash('sha256').update(git('rev-parse', 'HEAD')).update(git('diff', 'HEAD', '--', 'src')).digest('hex');
const refuse = m => { console.error('REFUSED: ' + m); process.exit(2); };

if (process.argv.includes('--freeze')) {
  const f = { frozen_utc: new Date().toISOString(), commit: git('rev-parse', 'HEAD').trim(), src_fingerprint: fingerprint(), note: 'No change to src/ is allowed between --freeze and --score; any change after --score invalidates the held-out evaluation.' };
  writeFileSync(join(DIR, 'FREEZE.json'), JSON.stringify(f, null, 1)); console.log(f); process.exit(0);
}
if (!process.argv.includes('--score')) { console.log('usage: --freeze | --score'); process.exit(1); }
const acc = existsSync(join(DIR, 'human-review/ACCEPTANCE.json')) ? JSON.parse(readFileSync(join(DIR, 'human-review/ACCEPTANCE.json'), 'utf8')) : null;
if (acc?.verdict !== 'PASS') refuse('human §8 acceptance missing or not PASS (run gt0-agreement.mjs on a completed human review)');
if (!existsSync(join(DIR, 'FREEZE.json'))) refuse('no FREEZE.json (run --freeze first)');
if (JSON.parse(readFileSync(join(DIR, 'FREEZE.json'), 'utf8')).src_fingerprint !== fingerprint()) refuse('src/ changed since --freeze');
if (existsSync(join(DIR, 'SCORED.lock'))) refuse('already scored once (SCORED.lock); the held-out set is not re-scored');
for (const id of IDS) {
  const mp4 = join(DIR, `${id}.mp4`), want = JSON.parse(readFileSync(join(DIR, `${id}.truth.json`), 'utf8')).media_sha256;
  if (!existsSync(mp4)) refuse(`${mp4} missing (mount RecoveryUSB)`);
  if (await sha(mp4) !== want) refuse(`${id} SHA-256 does not match the frozen labels`);
}
writeFileSync(join(DIR, 'SCORED.lock'), JSON.stringify({ started_utc: new Date().toISOString(), freeze: JSON.parse(readFileSync(join(DIR, 'FREEZE.json'), 'utf8')) }));
// ---- compile the shipped code (as fsoc-benchmark-run.mjs) and run both arms
const tmp = await mkdtemp(join(tmpdir(), 'fsoc-gt0-'));
await writeFile(join(tmp, 'tsconfig.json'), JSON.stringify({ compilerOptions: { target: 'ES2022', module: 'CommonJS', moduleResolution: 'Node', outDir: join(tmp, 'js'), rootDir: join(ROOT, 'src'), strict: false, skipLibCheck: true, esModuleInterop: true, lib: ['ES2022', 'DOM'], types: [] }, files: ['lib/benchmark/analysis.ts', 'lib/benchmark/compliance.ts', 'lib/benchmark/policy-frame-tracker.ts', 'lib/fsoc-scout/browser-frame-tracker.ts'].map(f => join(ROOT, 'src', f)) }));
try { execFileSync(process.execPath, [join(ROOT, 'node_modules/typescript/lib/tsc.js'), '-p', join(tmp, 'tsconfig.json')], { stdio: 'pipe' }); } catch { /* emitted */ }
const L = f => createRequire(import.meta.url)(join(tmp, 'js', f));
const A = L('lib/benchmark/analysis.js'), C = L('lib/benchmark/compliance.js'), { PolicyFrameTracker } = L('lib/benchmark/policy-frame-tracker.js'), { BrowserFrameTracker } = L('lib/fsoc-scout/browser-frame-tracker.js');
const { score } = await import(join(ROOT, 'benchmarks/gt-ps-v1/score.mjs'));
const [AW, AH] = L('lib/fsoc-scout/analysis-size.js').analysisSize('green_laser');
const out = join(DIR, `results-${new Date().toISOString().slice(0, 10)}`); mkdirSync(out, { recursive: true });
for (const id of IDS) {
  const mp4 = join(DIR, `${id}.mp4`), labels = JSON.parse(readFileSync(join(DIR, `${id}.truth.json`), 'utf8'));
  const { frameTimes, ...info } = await A.readMp4Info(await openAsBlob(mp4));
  for (const arm of ['baseline', 'cgt']) {
    const tracker = arm === 'cgt' ? new PolicyFrameTracker('cgt') : new BrowserFrameTracker(), recs = [];
    const child = spawn('ffmpeg', ['-nostdin', '-v', 'error', '-i', mp4, '-map', '0:v:0', '-vf', 'scale=in_color_matrix=bt709:in_range=tv:out_range=pc', '-fps_mode', 'passthrough', '-pix_fmt', 'rgb24', '-f', 'rawvideo', 'pipe:1'], { stdio: ['ignore', 'pipe', 'inherit'] });
    const size = info.width * info.height * 3; let buf = Buffer.allocUnsafe(size), filled = 0, i = 0;
    for await (const c of child.stdout) for (let o = 0; o < c.length;) { const n = Math.min(size - filled, c.length - o); c.copy(buf, filled, o, o + n); filled += n; o += n;
      if (filled === size) { const rgb = A.downscaleRgb(buf, info.width, info.height, 3, AW, AH); const r = tracker.process(new Uint8ClampedArray(rgb.buffer), frameTimes[i], 'green_laser'); recs.push(A.toRecord(i, r.sample, r.observation, r.reset, [AW, AH], info)); filled = 0; i++; } }
    await new Promise(ok => child.on('close', ok));
    const refs = C.parseReference(JSON.stringify(labels.frames.map(f => ({ frame_index: f.frame_id, x: f.visible ? f.x : null, y: f.visible ? f.y : null, visible: f.visible, exclude: f.exclude }))));
    const truth = { frames: labels.frames.filter(f => !f.exclude).length === labels.frames.length ? labels.frames.map((f, k) => ({ frame_index: k, source_timestamp_s: frameTimes[k], visible: f.visible, u: f.visible ? f.x : null, v: f.visible ? f.y : null })) : null };
    const res = { id, arm, labels: labels.annotation_version, reviewer_acceptance: acc, reference_score: C.scoreReference(recs, refs), metrics: A.summarize(recs, 0),
      gt_ps_v1_score: truth.frames ? score(truth, recs.map(r => ({ i: r.i, t: frameTimes[r.i], locked: r.state === 'TRACKING', detected: r.detected, x: r.x, y: r.y, tx: r.x, ty: r.y, ms: r.ms }))) : 'labels contain excluded frames: use reference_score' };
    writeFileSync(join(out, `${id}.${arm}.json`), JSON.stringify(res, null, 1)); console.log(id, arm, JSON.stringify(res.reference_score.centroid_error_px));
  }
}

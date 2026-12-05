/**
 * Benchmark Lab — build the REAL BEACON TEST LIBRARY and its MEASURED results.
 *
 *   node scripts/fsoc-benchmark-run.mjs [--transcode]
 *
 * 1. Transcodes each selected real recording to a browser-playable H.264 copy in
 *    public/benchmark/ (only if missing, or with --transcode). Frame count and every
 *    source timestamp are preserved (-fps_mode passthrough -enc_time_base demux);
 *    the command and ffprobe of original + copy go to public/benchmark/manifest.json.
 * 2. Decodes every frame of each COPY (the file the browser plays) with ffmpeg,
 *    box-downscales it with src/lib/benchmark/analysis.ts#downscaleRgb, and feeds it
 *    to the existing BrowserFrameTracker — the same class the hosted MP4 mode runs
 *    in src/lib/fsoc-scout/tracking.worker.ts. Timestamps come from the same MP4
 *    sample-table parser the page uses. Baseline is run twice (replay determinism);
 *    the existing VideoTracker 'cgt' policy is run once on the same frames (A/B).
 *    PolicyFrameTracker('baseline') is asserted bit-identical to BrowserFrameTracker first.
 * 3. Writes src/lib/benchmark/real-video-results.json and per-frame baseline traces
 *    public/benchmark/<id>.trace.json.
 *
 * Never touches datasets/sealed-heldout. No ground truth exists for these files, so
 * nothing here computes an accuracy figure.
 */
import { spawn, execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { createReadStream, existsSync, openAsBlob, readFileSync, statSync } from 'node:fs';
import { mkdir, mkdtemp, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import os, { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const ROOT = resolve(import.meta.dirname, '..');
const PUBLIC = join(ROOT, 'public/benchmark');
const RESULTS = join(ROOT, 'src/lib/benchmark/real-video-results.json');
const PROFILE = 'green_laser';
const force = process.argv.includes('--transcode');

/**
 * Real phone recordings, same session/phone as the dataset (2026-09-20, phone_a).
 * The dataset development media (datasets/media/real_0002..0008.mp4) are symlinks to an
 * unmounted volume on this machine, so these three untouched originals — not part of
 * datasets/real-recordings.json and not in the sealed split — are used instead.
 */
const SELECTED = [
  { id: 'rv_20260920_064558', name: 'Matte grey wall — steady beacon', original: join(os.homedir(), 'Downloads/20260920_064558.mp4'),
    condition: 'Plain grey matte wall, ordinary room light, beacon visible throughout, slow/medium motion (clean reference condition).' },
  { id: 'rv_20260920_065047', name: 'Tiled wall — intermittent beacon', original: join(os.homedir(), 'Downloads/20260920_065047.mp4'),
    condition: 'Textured grey tile wall; the laser is switched off and on several times (real disappearance / reacquisition events).' },
  { id: 'rv_20260920_063934', name: 'Dim magenta wall — 24 FPS, motion blur', original: join(os.homedir(), 'Downloads/20260920_063934.mp4'),
    condition: 'Dim magenta-lit wall, visible beam streak through the air, fast sweeps smear the spot; phone delivered ~24 FPS (below the 30 FPS target).' },
];

const sha256File = path => new Promise((ok, fail) => { const h = createHash('sha256'); createReadStream(path).on('data', d => h.update(d)).on('end', () => ok(h.digest('hex'))).on('error', fail); });
const run = (cmd, args) => execFileSync(cmd, args, { maxBuffer: 64 << 20 }).toString();
const probe = path => JSON.parse(run('ffprobe', ['-v', 'error', '-show_entries', 'stream=index,codec_name,codec_type,profile,width,height,pix_fmt,avg_frame_rate,r_frame_rate,time_base,nb_frames,duration,bit_rate,color_range,color_space,color_transfer,color_primaries:stream_side_data=rotation:format=duration,size,bit_rate,format_name', '-of', 'json', path]));

// ---- sealed guard: identifiers from the dataset manifest (metadata only; the sealed directory is never opened)
const recordings = JSON.parse(readFileSync(join(ROOT, 'datasets/real-recordings.json'), 'utf8')).recordings;
const sealedIds = recordings.filter(r => r.split === 'sealed_test').map(r => r.recording_id);
for (const s of SELECTED) if (/sealed/i.test(s.original) || sealedIds.some(id => s.original.includes(id) || s.id.includes(id))) throw Error(`Refusing sealed input ${s.original}`);

// ---- 1. transcode + manifest
await mkdir(PUBLIC, { recursive: true });
const manifest = { schema: 'optitrack-benchmark-manifest/1', note: 'Browser-playable H.264 copies of real phone recordings. Content is unchanged apart from scaling 3840x2160 -> 1920x1080 (exact 2x area), HEVC -> H.264 re-encode and dropping the audio track. Frame count and every frame timestamp are preserved.', entries: [] };
for (const s of SELECTED) {
  if (!existsSync(s.original)) throw Error(`Original not found: ${s.original}`);
  const copy = join(PUBLIC, `${s.id.replace(/^rv_/, '')}_h264_1080p.mp4`);
  const args = ['-nostdin', '-v', 'error', '-y', '-i', s.original, '-map', '0:v:0', '-an', '-sn', '-dn', '-vf', 'scale=1920:1080:flags=area', '-fps_mode', 'passthrough', '-enc_time_base:v', 'demux',
    '-c:v', 'libx264', '-preset', 'medium', '-crf', '24', '-g', '15', '-keyint_min', '15', '-sc_threshold', '0', '-bf', '0', '-pix_fmt', 'yuv420p',
    '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv', '-movflags', '+faststart', copy];
  if (force || !existsSync(copy)) { console.log('transcode', s.id); run('ffmpeg', args); }
  const [o, c] = [probe(s.original), probe(copy)];
  const frames = p => Number(p.streams.find(x => x.codec_type === 'video').nb_frames);
  if (frames(o) !== frames(c)) throw Error(`${s.id}: frame count changed ${frames(o)} -> ${frames(c)}`);
  manifest.entries.push({
    id: s.id,
    original: { filename: s.original.split('/').pop(), bytes: statSync(s.original).size, sha256: await sha256File(s.original), ffprobe: o, note: 'Untouched phone original (HEVC 4K, VFR). Not redistributed.' },
    copy: { path: `public/benchmark/${copy.split('/').pop()}`, url: `/benchmark/${copy.split('/').pop()}`, bytes: statSync(copy).size, sha256: await sha256File(copy), ffprobe: c,
      transcode_command: ['ffmpeg', ...args.map(a => a === s.original ? `<original ${s.original.split('/').pop()}>` : a === copy ? `public/benchmark/${copy.split('/').pop()}` : a)].join(' '),
      rationale: '-g 15 / -bf 0: short GOP and no B-frames so the page can seek frame-exactly; bt709 tags so browser and ffmpeg apply the same YUV->RGB matrix.' },
  });
}
await writeFile(join(PUBLIC, 'manifest.json'), JSON.stringify(manifest, null, 1) + '\n');

// ---- 2. compile the shared TS (tracker + benchmark core) to a temp dir, unchanged
const out = await mkdtemp(join(tmpdir(), 'fsoc-benchmark-'));
await writeFile(join(out, 'tsconfig.json'), JSON.stringify({ compilerOptions: { target: 'ES2022', module: 'CommonJS', moduleResolution: 'Node', outDir: join(out, 'js'), rootDir: join(ROOT, 'src'), strict: false, skipLibCheck: true, esModuleInterop: true, lib: ['ES2022', 'DOM'], types: [] },
  files: ['lib/benchmark/analysis.ts', 'lib/benchmark/compliance.ts', 'lib/benchmark/policy-frame-tracker.ts', 'lib/fsoc-scout/browser-frame-tracker.ts'].map(f => join(ROOT, 'src', f)) }));
try { run(process.execPath, [join(ROOT, 'node_modules/typescript/lib/tsc.js'), '-p', join(out, 'tsconfig.json')]); }
catch (e) { console.warn('tsc reported diagnostics (emitted anyway):\n' + String(e.stdout).slice(0, 2000)); }
const load = createRequire(import.meta.url);
const A = load(join(out, 'js/lib/benchmark/analysis.js'));
const C = load(join(out, 'js/lib/benchmark/compliance.js'));
const { BrowserFrameTracker } = load(join(out, 'js/lib/fsoc-scout/browser-frame-tracker.js'));
const { PolicyFrameTracker } = load(join(out, 'js/lib/benchmark/policy-frame-tracker.js'));
const { analysisSize } = load(join(out, 'js/lib/fsoc-scout/analysis-size.js'));
const [AW, AH] = analysisSize(PROFILE);

/** Every frame of the copy as full-range RGB24 at native size, BT.709 (what the browser canvas receives). */
async function decode(path, width, height, consume) {
  const child = spawn('ffmpeg', ['-nostdin', '-v', 'error', '-i', path, '-map', '0:v:0', '-vf', 'scale=in_color_matrix=bt709:in_range=tv:out_range=pc', '-fps_mode', 'passthrough', '-pix_fmt', 'rgb24', '-f', 'rawvideo', 'pipe:1'], { stdio: ['ignore', 'pipe', 'inherit'] });
  const size = width * height * 3; let frame = Buffer.allocUnsafe(size), filled = 0, index = 0;
  for await (const chunk of child.stdout) {
    for (let o = 0; o < chunk.length;) {
      const n = Math.min(size - filled, chunk.length - o); chunk.copy(frame, filled, o, o + n); filled += n; o += n;
      if (filled === size) { consume(frame, index++); filled = 0; }
    }
  }
  const code = await new Promise(ok => child.on('close', ok));
  if (code !== 0 || filled) throw Error(`ffmpeg decode failed (${code})`);
  return index;
}

async function arm(entry, info, make) {
  const tracker = make(), records = [];
  const began = performance.now();
  const n = await decode(join(ROOT, entry.copy.path), info.width, info.height, (frame, i) => {
    const rgb = A.downscaleRgb(frame, info.width, info.height, 3, AW, AH);
    const r = tracker.process(new Uint8ClampedArray(rgb.buffer), info.frameTimes[i], PROFILE);
    records.push(A.toRecord(i, r.sample, r.observation, r.reset, [AW, AH], info));
  });
  const wall = (performance.now() - began) / 1000;
  if (n !== info.frameCount) throw Error(`${entry.id}: decoded ${n} frames, container says ${info.frameCount}`);
  return { records, metrics: A.summarize(records, wall), trace: await A.sha256Hex(A.traceText(records)) };
}

// ---- 3. analyse
const head = readFileSync(join(ROOT, '.git/HEAD'), 'utf8').trim();
const branch = head.startsWith('ref: ') ? head.slice(5) : null;
const commit = branch ? (existsSync(join(ROOT, '.git', branch)) ? readFileSync(join(ROOT, '.git', branch), 'utf8').trim() : null) : head;
const entries = [];
for (const [k, s] of SELECTED.entries()) {
  const m = manifest.entries[k];
  const { frameTimes, ...container } = await A.readMp4Info(await openAsBlob(join(ROOT, m.copy.path)));
  const info = { ...container, frameTimes };
  console.log(`analyse ${s.id}: ${info.width}x${info.height} ${info.fps.toFixed(3)} fps ${info.frameCount} frames`);
  const base = await arm(m, info, () => new BrowserFrameTracker());
  const again = await arm(m, info, () => new BrowserFrameTracker());
  const mirror = await arm(m, info, () => new PolicyFrameTracker('baseline'));
  if (mirror.trace !== base.trace) throw Error(`${s.id}: PolicyFrameTracker('baseline') diverged from BrowserFrameTracker — the CGT arm would not be a like-for-like A/B`);
  const cgt = await arm(m, info, () => new PolicyFrameTracker('cgt'));
  const tracePath = `public/benchmark/${s.id}.trace.json`;
  await writeFile(join(ROOT, tracePath), JSON.stringify({ id: s.id, arm: 'baseline', columns: ['i', 't', 'state', 'display', 'detected', 'accepted', 'u', 'v', 'decision'], sha256: base.trace, frames: base.records.map(r => [r.i, r.t, r.state, r.display, +r.detected, +r.accepted, r.u, r.v, r.decision]) }) + '\n');
  const execution = policy => policy === 'cgt' ? "Node offline · PolicyFrameTracker (VideoTracker policy 'cgt')" : 'Node offline · BrowserFrameTracker';
  const armOut = (a, policy, replay) => {
    const explanations = A.explain(a.metrics, a.records, false), decode = 'ffmpeg rgb24 (BT.709 limited->full), every frame';
    const ps = C.evaluatePs({ runId: `stored-${s.id}-${policy}`, createdAt: new Date().toISOString(), complete: true, profile: PROFILE, analysis: [AW, AH], policy, container, execution: execution(policy), decode, frameSync: null,
      source: { kind: 'library', name: s.name, file: m.copy.path, sha256: m.copy.sha256, bytes: m.copy.bytes, labels: ['REAL_VIDEO', 'NO_GROUND_TRUTH'], groundTruth: false, condition: s.condition, manifestMatch: true },
      build: { commit, referenceCommit: commit }, metrics: a.metrics, explanations, traceSha256: a.trace, reference: null,
      replay: replay ? { status: replay.identical ? 'IDENTICAL' : 'DIFFERENT', detail: 'two offline runs' } : { status: 'NOT RUN', detail: '' } });
    return { policy, execution: execution(policy), decode, metrics: a.metrics, trace_sha256: a.trace, ps, explanations, ...(replay ? { replay } : {}) };
  };
  entries.push({
    id: s.id, name: s.name, condition: s.condition, profile: PROFILE, analysis_size: [AW, AH],
    labels: ['REAL_VIDEO', 'NO_GROUND_TRUTH'], ground_truth: false,
    ground_truth_note: 'No frozen labels exist for this recording (it is not in datasets/real-recordings.json); no accuracy claim is made.',
    dataset_status: 'Real phone recording from the 2026-09-20 session (phone_a). Not part of the dataset manifest; not in the sealed split.',
    original: { filename: m.original.filename, bytes: m.original.bytes, sha256: m.original.sha256 },
    copy: { path: m.copy.path, url: m.copy.url, bytes: m.copy.bytes, sha256: m.copy.sha256, transcode_command: m.copy.transcode_command },
    container,
    trace: { path: tracePath, url: `/${tracePath.replace(/^public\//, '')}`, bytes: statSync(join(ROOT, tracePath)).size, sha256: await sha256File(join(ROOT, tracePath)) },
    arms: {
      baseline: armOut(base, 'baseline', { runs: 2, identical: base.trace === again.trace, second_trace_sha256: again.trace }),
      cgt: armOut(cgt, 'cgt'),
    },
  });
  console.log(`  baseline det ${base.metrics.detectionRatePercent.toFixed(1)}% acq ${base.metrics.acquisitionTimeSec} loss ${base.metrics.lossEvents} core ${base.metrics.processingFps.toFixed(0)} fps replay ${base.trace === again.trace ? 'IDENTICAL' : 'DIFFERENT'}`);
}

const ffmpegVersion = run('ffmpeg', ['-version']).split('\n')[0];
await writeFile(RESULTS, JSON.stringify({
  schema: 'optitrack-benchmark-results/1',
  generated_at: new Date().toISOString(),
  provenance: {
    command: 'node scripts/fsoc-benchmark-run.mjs', git_commit: commit, git_branch: branch?.replace(/^refs\/heads\//, '') ?? null,
    git_note: 'Commit read from .git/HEAD; the working tree had uncommitted changes, so it identifies the base only.',
    node: process.version, ffmpeg: ffmpegVersion, platform: `${process.platform} ${process.arch}`, cpu: os.cpus()[0]?.model ?? null,
    analysis: {
      profile: PROFILE, analysis_size: [AW, AH], every_frame: true,
      decoder: 'ffmpeg -pix_fmt rgb24, scale=in_color_matrix=bt709:in_range=tv:out_range=pc (no resize)',
      downscale: 'box average to analysis size (src/lib/benchmark/analysis.ts downscaleRgb) — same function the page uses',
      timestamps: 'MP4 sample tables (src/lib/benchmark/analysis.ts readMp4Info) — same parser the page uses',
      tracker: 'BrowserFrameTracker (src/lib/fsoc-scout/browser-frame-tracker.ts), the class inside tracking.worker.ts',
      ab_arm: "PolicyFrameTracker('cgt') = BrowserFrameTracker frame handling + existing VideoTracker option policy:'cgt'; PolicyFrameTracker('baseline') is asserted trace-identical to BrowserFrameTracker on every video",
      timing_note: 'processingFps = core detector+tracker clock; wallThroughputFps includes ffmpeg decode and downscale on this machine.',
    },
    sealed_heldout: 'datasets/sealed-heldout was not opened, analysed, copied or used for tuning.',
  },
  entries,
}, null, 1) + '\n');
console.log('wrote', RESULTS);

/**
 * Benchmark Lab integrity check — node scripts/fsoc-benchmark-check.mjs
 *  1. >= 2 REAL library entries with complete metadata
 *  2. nothing references the sealed held-out set (paths, ids, media hashes)
 *  3. every stored PASS has a measured value that meets its requirement; requirement
 *     text matches the preserved PS source verbatim
 *  4. results + manifest match the files in public/benchmark (sizes, SHA-256, frames)
 * Reads dataset METADATA only (datasets/*.json); never opens datasets/sealed-heldout.
 */
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const ROOT = resolve(import.meta.dirname, '..');
const read = p => readFileSync(join(ROOT, p));
const json = p => JSON.parse(read(p).toString());
const sha = buf => createHash('sha256').update(buf).digest('hex');
let failed = 0, passed = 0;
const test = (name, fn) => { try { fn(); passed++; console.log(`PASS  ${name}`); } catch (e) { failed++; console.log(`FAIL  ${name}\n      ${e.message}`); } };

const results = json('src/lib/benchmark/real-video-results.json');
const manifest = json('public/benchmark/manifest.json');
const E = results.entries;

test('library has >= 2 REAL entries with complete metadata', () => {
  const real = E.filter(e => e.labels.includes('REAL_VIDEO'));
  assert.ok(real.length >= 2, `only ${real.length} REAL entries`);
  for (const e of real) {
    for (const k of ['id', 'name', 'condition', 'profile', 'dataset_status', 'ground_truth_note']) assert.ok(typeof e[k] === 'string' && e[k].length, `${e.id}: ${k}`);
    assert.equal(typeof e.ground_truth, 'boolean');
    if (!e.ground_truth) assert.ok(e.labels.includes('NO_GROUND_TRUTH'), `${e.id}: no GT but not labelled NO_GROUND_TRUTH`);
    assert.ok(e.original.filename && e.original.bytes > 0 && /^[0-9a-f]{64}$/.test(e.original.sha256), `${e.id}: original provenance`);
    assert.ok(e.copy.path && e.copy.url && e.copy.bytes > 0 && /^[0-9a-f]{64}$/.test(e.copy.sha256) && e.copy.transcode_command.startsWith('ffmpeg '), `${e.id}: copy provenance`);
    const c = e.container;
    assert.ok(c.width > 0 && c.height > 0 && c.fps > 0 && c.frameCount > 0 && c.durationSec > 0 && c.codec, `${e.id}: container`);
    for (const arm of ['baseline', 'cgt']) assert.equal(e.arms[arm].metrics.frames, c.frameCount, `${e.id}/${arm}: every frame analysed`);
  }
  assert.equal(new Set(E.map(e => e.condition)).size, E.length, 'conditions must differ');
});

test('no sealed-heldout reference (paths, recording ids, media hashes)', () => {
  const recs = json('datasets/real-recordings.json').recordings;
  const sealedIds = recs.filter(r => r.split === 'sealed_test').map(r => r.recording_id);
  assert.ok(sealedIds.length, 'sealed ids unreadable from metadata');
  const sealedHashes = json('datasets/sessions.json').recordings.filter(r => sealedIds.includes(r.recording_id)).map(r => r.media_sha256).filter(Boolean);
  const files = ['src/lib/benchmark/real-video-results.json', 'public/benchmark/manifest.json', ...readdirSync(join(ROOT, 'public/benchmark')).filter(f => f.endsWith('.trace.json')).map(f => `public/benchmark/${f}`)];
  for (const f of files) {
    const text = read(f).toString();
    assert.ok(!/sealed-heldout\/[\w.-]+\.(mp4|json)/.test(text), `${f} points at a sealed-heldout file`);
    for (const id of sealedIds) assert.ok(!text.includes(id), `${f} mentions ${id}`);
    for (const h of sealedHashes) assert.ok(!text.includes(h), `${f} contains a sealed media hash`);
  }
  for (const e of E) assert.ok(!/sealed/i.test(e.original.filename + e.copy.path), `${e.id}: sealed path`);
});

// Independent thresholds, per preserved PS row: PASS must be justified by the measured metric itself.
const MEETS = {
  'B2-01': (m, e) => Math.abs(e.container.fps - 30) <= 1,
  'B2-02': (m, e) => m.frames === e.container.frameCount,
  'PS-16': m => m.acquisitionTimeSec !== null && m.acquisitionTimeSec <= 2,
  'PS-17': () => false,                                   // no ground truth in the library: can never PASS
  'PS-18': m => m.postAcquisitionLossPercent !== null && m.postAcquisitionLossPercent < 5,
  'PS-19': m => m.lossEvents > 0 && m.recoveryEvents.every(r => r.total_reacquisition_s <= 1) && !(m.pendingLoss && m.pendingLossSec > 1),
  'PS-20': m => m.processingFps !== null && m.processingFps >= 20,
  'B2-03': () => false,
  'B2-04': m => m.lockRetentionPercent !== null && m.processingFps !== null,
  'B2-05': (m, e) => m.frames === e.container.frameCount,
  'DEL-05': () => false,                                  // needs error fields, i.e. ground truth
};
test('every stored PASS is backed by a measured value meeting its requirement', () => {
  const matrix = Object.fromEntries(json('docs/PS26169_COMPLIANCE_MATRIX.json').requirements.map(r => [r.id, r.ps_requirement]));
  const source = read('src/lib/benchmark/compliance.ts').toString();
  const rows = [...source.matchAll(/\{ id: '([\w-]+)', requirement: '([^']+)' \}/g)];
  assert.ok(rows.length >= 8, 'PS_ROWS not found');
  for (const [, id, text] of rows) assert.equal(text, matrix[id], `${id} requirement drifted from the preserved PS source`);
  let pass = 0;
  for (const e of E) for (const arm of ['baseline', 'cgt']) {
    const { ps, metrics } = e.arms[arm];
    assert.equal(ps.length, rows.length, `${e.id}/${arm}: PS rows missing`);
    for (const r of ps) {
      assert.ok(['PASS', 'FAIL', 'PENDING', 'NOT VERIFIED', 'INFEASIBLE UNDER ASSUMPTIONS'].includes(r.status), `${r.id}: status ${r.status}`);
      assert.equal(r.requirement, matrix[r.id], `${r.id}: stored requirement text`);
      if (r.status !== 'PASS') continue;
      pass++;
      assert.ok(r.tag === 'MEASURED' || r.tag === 'CALCULATED', `${e.id}/${arm} ${r.id}: PASS without a measured value (${r.tag})`);
      assert.ok(MEETS[r.id](metrics, e), `${e.id}/${arm} ${r.id}: PASS but the measured value does not meet the requirement`);
    }
    if (!e.ground_truth) for (const id of ['PS-17', 'B2-03']) assert.equal(ps.find(r => r.id === id).status, 'NOT VERIFIED', `${e.id}/${arm} ${id} must be NOT VERIFIED without ground truth`);
  }
  console.log(`      ${pass} PASS cells verified against independent thresholds`);
});

test('results and manifest match public/benchmark (sizes, SHA-256, frame counts, traces)', () => {
  const mp4 = readdirSync(join(ROOT, 'public/benchmark')).filter(f => f.endsWith('.mp4'));
  assert.deepEqual(mp4.sort(), manifest.entries.map(m => m.copy.path.split('/').pop()).sort(), 'stray or missing mp4 in public/benchmark');
  for (const e of E) {
    const m = manifest.entries.find(x => x.id === e.id);
    assert.ok(m, `${e.id} missing from manifest`);
    const buf = read(e.copy.path);
    assert.equal(buf.length, e.copy.bytes, `${e.id}: size`); assert.equal(m.copy.bytes, e.copy.bytes, `${e.id}: manifest size`);
    assert.equal(sha(buf), e.copy.sha256, `${e.id}: SHA-256`); assert.equal(m.copy.sha256, e.copy.sha256, `${e.id}: manifest SHA-256`);
    assert.equal(m.original.sha256, e.original.sha256, `${e.id}: original hash`);
    assert.ok(buf.length <= 20 * 2 ** 20, `${e.id}: copy exceeds 20 MB`);
    const probed = Number(execFileSync('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=nb_frames,codec_name', '-of', 'csv=p=0', join(ROOT, e.copy.path)]).toString().trim().split(',')[1]);
    const orig = Number(m.original.ffprobe.streams.find(s => s.codec_type === 'video').nb_frames);
    assert.equal(probed, e.container.frameCount, `${e.id}: ffprobe frames vs container`); assert.equal(orig, probed, `${e.id}: original vs copy frames`);
    const tbuf = read(e.trace.path);
    assert.equal(tbuf.length, e.trace.bytes, `${e.id}: trace size`); assert.equal(sha(tbuf), e.trace.sha256, `${e.id}: trace SHA-256`);
    const t = JSON.parse(tbuf.toString());
    assert.equal(t.frames.length, e.container.frameCount, `${e.id}: trace frames`);
    assert.equal(sha(t.frames.map(f => f.join(',')).join('\n')), e.arms.baseline.trace_sha256, `${e.id}: trace content does not reproduce the stored decision hash`);
    assert.equal(e.arms.baseline.replay.identical, true, `${e.id}: offline replay not identical`);
  }
});

test('stored numbers are consistent with the stored per-frame trace', () => {
  for (const e of E) {
    const t = json(e.trace.path).frames, m = e.arms.baseline.metrics;
    assert.equal(t.filter(f => f[4] === 1).length, m.frames - m.missingDetectionFrames, `${e.id}: detected frames`);
    const first = t.findIndex(f => f[2] === 'TRACKING');
    assert.equal(first === -1 ? null : first, m.acquisitionFrame, `${e.id}: acquisition frame`);
  }
});

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);

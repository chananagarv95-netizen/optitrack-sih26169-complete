/** Phase 2 evaluator — implements docs/PS26169_PHASE2_EVALUATION_PROTOCOL.md (phase2-protocol-v1).
 * Runs the UNCHANGED baseline worker on recordings with truth and computes metrics + failure evidence.
 * Truth is read only after tracking has finished and never reaches the worker.
 *   node scripts/fsoc-phase2-eval.mjs --out DIR [--reps 3] real_0007 real_0008 ...
 * Sealed recordings additionally require frozen protocol, evaluator and label hashes. */
import assert from 'node:assert/strict';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { join, relative } from 'node:path';
import { BUILD, ROOT, SEALED, recording, sha256, sha256File, baselineConfig, engineIdentity, gitIdentity, toolVersions, runWorker } from './phase2/common.mjs';
import { toCanonical, toReferenceBundle } from './phase2/truth-canonical.mjs';

const R = 20, R_SENS = [10, 40], SPEED_FAST = 15, CLUTTER = 5, EDGE = 10, CONTRAST_MIN = 10, DOMINANCE_MIN = 18, WARMUP = 30, BLOCK = 30, BOOT = 2000, SEED = 26169;
const PROTOCOL = 'docs/PS26169_PHASE2_EVALUATION_PROTOCOL.md';
const FREEZE = join(ROOT, 'docs/implementation/phase2-20260926/freeze');
export const EVALUATOR_FILES = ['scripts/fsoc-phase2-eval.mjs', 'scripts/phase2/common.mjs', 'scripts/phase2/truth-canonical.mjs'];

const argv = process.argv.slice(2);
const opt = n => { const i = argv.indexOf('--' + n); return i >= 0 ? argv.splice(i, 2)[1] : undefined; };
const out = opt('out'), reps = Number(opt('reps') ?? 3);
const ids = argv;
if (!out || !ids.length) throw new Error('Usage: fsoc-phase2-eval.mjs --out DIR [--reps 3] <recording_id...>');
await mkdir(out, { recursive: true });

// ---- integrity gates -------------------------------------------------------------------------
const protocolSha = await sha256File(join(ROOT, PROTOCOL));
const protocolFreeze = JSON.parse(await readFile(join(FREEZE, 'protocol.freeze.json'), 'utf8'));
assert.equal(protocolSha, protocolFreeze.sha256, 'Protocol changed after freeze');
const evaluatorHashes = Object.fromEntries(await Promise.all(EVALUATOR_FILES.map(async f => [f, await sha256File(join(ROOT, f))])));
const sealedRequested = ids.some(id => SEALED.includes(id));
let labelFreeze = null;
if (sealedRequested) {
  const ef = JSON.parse(await readFile(join(FREEZE, 'evaluator.freeze.json'), 'utf8'));
  assert.deepEqual(evaluatorHashes, ef.files, 'Evaluator code changed after freeze');
  labelFreeze = JSON.parse(await readFile(join(FREEZE, 'heldout-labels.freeze.json'), 'utf8'));
}

// ---- helpers ---------------------------------------------------------------------------------
const rank = (xs, q) => { const s = [...xs].sort((a, b) => a - b); return s.length ? s[Math.ceil(q * s.length) - 1] : null; };
const stats = xs => xs.length ? { samples: xs.length, mean: xs.reduce((a, b) => a + b, 0) / xs.length, rmse: Math.sqrt(xs.reduce((a, b) => a + b * b, 0) / xs.length), p95: rank(xs, .95), max: Math.max(...xs), median: rank(xs, .5) } : { samples: 0, mean: null, rmse: null, p95: null, max: null, median: null };
const pct = (a, b) => b ? 100 * a / b : null;
function mulberry32(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
/** Moving-block bootstrap over frame sequences (one array per clip; blocks resampled within each clip). */
function bootstrap(clips, statistic) {
  const rnd = mulberry32(SEED), values = [];
  for (let b = 0; b < BOOT; b++) {
    const sample = [];
    for (const frames of clips) {
      const n = frames.length, blocks = Math.ceil(n / BLOCK);
      for (let k = 0; k < blocks; k++) { const s = Math.floor(rnd() * Math.max(1, n - BLOCK + 1)); for (let j = s; j < Math.min(n, s + BLOCK); j++) sample.push(frames[j]); }
    }
    const v = statistic(sample); if (v !== null && Number.isFinite(v)) values.push(v);
  }
  return values.length ? { lo: rank(values, .025), hi: rank(values, .975), resamples: values.length, method: `moving-block bootstrap, block ${BLOCK} frames, ${BOOT} resamples, seed ${SEED}, 95% percentile` } : null;
}
const S = {
  detectionRate: fs => { const vis = fs.filter(f => f.cls !== 'unlabelled' && f.visible); return vis.length ? pct(vis.filter(f => f.detected).length, vis.length) : null; },
  correctRate: fs => { const vis = fs.filter(f => f.cls !== 'unlabelled' && f.visible); return vis.length ? pct(vis.filter(f => f.cls === 'correct').length, vis.length) : null; },
  rmse: fs => stats(fs.filter(f => f.error !== null).map(f => f.error)).rmse,
  p95: fs => stats(fs.filter(f => f.error !== null).map(f => f.error)).p95,
};

/** Pixel evidence at a location from decoded RGB (protocol §7). */
function pixelEvidence(rgb, w, h, x, y) {
  const cx = Math.round(x), cy = Math.round(y); let sat = 0, disc = 0, peakG = 0, peakL = -1, dom = null;
  const luma = i => .299 * rgb[3 * i] + .587 * rgb[3 * i + 1] + .114 * rgb[3 * i + 2];
  const ring = [];
  for (let dy = -24; dy <= 24; dy++) for (let dx = -24; dx <= 24; dx++) {
    const px = cx + dx, py = cy + dy; if (px < 0 || py < 0 || px >= w || py >= h) continue;
    const r2 = dx * dx + dy * dy, i = py * w + px;
    if (r2 <= 16) {
      disc++; const [r, g, b] = [rgb[3 * i], rgb[3 * i + 1], rgb[3 * i + 2]];
      if (r >= 250 && g >= 250 && b >= 250) sat++;
      peakG = Math.max(peakG, g);
      const L = luma(i); if (L > peakL) { peakL = L; dom = g - Math.max(r, b); }
    } else if (r2 >= 144 && r2 <= 576) ring.push(luma(i));
  }
  return { saturated_fraction: disc ? sat / disc : null, peak_g: peakG, peak_luma: peakL, dominance_at_peak: dom, local_contrast: ring.length ? peakL - rank(ring, .5) : null, edge_distance_px: Math.min(x, y, w - 1 - x, h - 1 - y) };
}

// ---- per recording ---------------------------------------------------------------------------
const { configuration, config_hash, source: configSource } = await baselineConfig();
const engine = await engineIdentity();
const git = gitIdentity();
const { ReferenceBundleSchema, scoreReferences } = await import(join(BUILD, 'backend/reference-contract.js'));
const { Mp4FrameSource } = await import(join(BUILD, 'lib/fsoc-scout/frame-source.js'));
const results = [], allFrames = [];

for (const id of ids) {
  const rec = await recording(id);
  const mediaSha = await sha256File(rec.media_path);
  assert.equal(mediaSha, rec.expected_sha256, `${id}: media hash differs from datasets/sessions.json`);
  assert.ok(existsSync(rec.truth_path), `${id}: truth sidecar missing (${rec.truth_path})`);
  const truthText = await readFile(rec.truth_path, 'utf8'), truthSha = sha256(truthText);
  if (rec.sealed) assert.equal(truthSha, labelFreeze.labels[id]?.sha256, `${id}: sealed labels differ from frozen hash`);

  // 1. Track first (truth unread by the worker), repeated for determinism and timing.
  const runs = [];
  for (let k = 0; k < reps; k++) {
    const run = await runWorker({ runId: `${id}-rep${k + 1}`, configuration, config_hash, engine_version: engine.engine_version, videoPath: rec.media_path, directory: out });
    const tracking = sha256(run.rows.map(r => JSON.stringify({ seq: r.seq, t: r.t, state: r.state, detected: r.detected, accepted: r.accepted, u: r.u, v: r.v, snrDb: r.snrDb, candidates: r.video?.candidates, selected: r.video?.selected_id })).join('\n'));
    runs.push({ ...run, tracking_sha256: tracking, env: toolVersions() });
  }
  const identical = runs.every(r => r.tracking_sha256 === runs[0].tracking_sha256);
  assert.ok(identical, `${id}: non-timing tracking output differs across repetitions`);
  const { rows, source, metrics } = runs[0];
  assert.equal(rows.length, source.expected_frames, `${id}: dropped frames in offline processing`);

  // 2. Truth, after tracking.
  const canonical = toCanonical(JSON.parse(truthText), { sourceFile: relative(ROOT, rec.truth_path), sourceSha256: truthSha });
  assert.equal(canonical.media_sha256, mediaSha, `${id}: truth is bound to a different media file`);
  const bundle = ReferenceBundleSchema.parse(toReferenceBundle(canonical, { filename: `${id}.truth.json`, sourceWidth: source.source_width, sourceHeight: source.source_height, startTimeSec: source.start_time_s }));
  async function* iter() { for (const r of rows) yield r; }
  const apiScore = await scoreReferences({ source: { media_sha256: mediaSha, source_width: source.source_width, source_height: source.source_height, scale_x: source.scale_x, scale_y: source.scale_y } }, bundle, iter());
  const truth = new Map(canonical.frames.map(f => [f.frame, f]));

  // 3. Per-frame classification (protocol §4).
  const sx = source.scale_x, sy = source.scale_y;
  const frames = rows.map((r, i) => {
    const tr = truth.get(r.frame_input.frame_index);
    const u = r.u === null ? null : (r.u + .5) / sx - .5, v = r.v === null ? null : (r.v + .5) / sy - .5;
    const base = { i, t: r.t, state: r.state, detected: r.detected, accepted: r.accepted, u, v, processingMs: r.processingMs };
    if (!tr || tr.exclude) return { ...base, cls: 'unlabelled', visible: null, error: null };
    if (!tr.visible) return { ...base, cls: r.detected ? 'false' : 'true_negative', visible: false, error: null, keyframe: tr.source === 'annotated' };
    if (!r.detected) return { ...base, cls: 'miss', visible: true, error: null, tu: tr.u, tv: tr.v, keyframe: tr.source === 'annotated' };
    const error = Math.hypot(u - tr.u, v - tr.v);
    return { ...base, cls: error <= R ? 'correct' : 'wrong', visible: true, error, tu: tr.u, tv: tr.v, keyframe: tr.source === 'annotated' };
  });
  frames.forEach(f => { f.correctLock = f.cls === 'correct' && f.state === 'TRACKING'; });
  const labelled = frames.filter(f => f.cls !== 'unlabelled'), vis = labelled.filter(f => f.visible), absent = labelled.filter(f => f.visible === false);
  const errors = frames.filter(f => f.error !== null);

  // Acquisition / reacquisition (truth-verified).
  const firstVisible = frames.find(f => f.visible === true), firstCL = frames.find(f => f.correctLock && (!firstVisible || f.i >= firstVisible.i));
  const lossEvents = []; let hadCL = false, open = null;
  for (const f of labelled) {
    if (f.correctLock) { if (open) { open.end_frame = f.i; open.reacquisition_s = open.clock_start_t === null ? null : f.t - open.clock_start_t; lossEvents.push(open); open = null; } hadCL = true; continue; }
    if (hadCL && !open) open = { onset_frame: f.i, onset_t: f.t, onset_truth_visible: f.visible, clock_start_frame: f.visible ? f.i : null, clock_start_t: f.visible ? f.t : null };
    if (open && open.clock_start_t === null && f.visible) { open.clock_start_frame = f.i; open.clock_start_t = f.t; }
  }
  if (open) lossEvents.push({ ...open, censored: true, censor_reason: open.clock_start_t === null ? 'target never reappeared before clip end' : 'not reacquired before clip end' });
  const reacq = lossEvents.filter(e => !e.censored && e.reacquisition_s !== null).map(e => e.reacquisition_s);

  // Runs (MISS / WRONG / FALSE): consecutive rows of one class; any other class or unlabelled row splits.
  const runsOf = cls => { const ev = []; let cur = null; for (const f of frames) { if (f.cls === cls) { if (!cur) cur = { type: cls, frames: [] }; cur.frames.push(f.i); } else if (cur) { ev.push(cur); cur = null; } } if (cur) ev.push(cur); return ev; };
  const events = [...runsOf('miss').map(e => ({ ...e, type: 'MISS' })), ...runsOf('wrong').map(e => ({ ...e, type: 'WRONG_TARGET' })), ...runsOf('false').map(e => ({ ...e, type: 'FALSE_DETECTION' })),
    ...lossEvents.map(e => ({ type: 'LOCK_LOSS', frames: frames.filter(f => f.cls !== 'unlabelled' && f.i >= e.onset_frame && f.i < (e.end_frame ?? frames.length)).map(f => f.i), detail: e }))];

  // 4. Failure evidence (protocol §7): one decode pass for pixel statistics at needed frames.
  const need = new Set(events.flatMap(e => e.frames));
  const pix = new Map();
  if (need.size) {
    const src = await Mp4FrameSource.open(rec.media_path, 'rgb24');
    await src.consume(new AbortController().signal, async fr => {
      if (!need.has(fr.index)) return;
      const f = frames[fr.index];
      const at = f.visible ? [f.tu, f.tv] : f.u !== null ? [f.u, f.v] : null;
      pix.set(fr.index, at ? pixelEvidence(fr.pixels, fr.width, fr.height, at[0] * sx + (sx - 1) / 2, at[1] * sy + (sy - 1) / 2) : null);
    });
  }
  const visibleTruth = frames.filter(f => f.visible === true);
  const speedAt = i => { const k = visibleTruth.findIndex(f => f.i === i); if (k < 0) return null; const a = visibleTruth[k - 1], b = visibleTruth[k + 1];
    const pts = [a, visibleTruth[k], b].filter(p => p && Math.abs(p.i - i) <= 1); if (pts.length < 2) return null; const p = pts[0], q = pts.at(-1); return Math.hypot(q.tu - p.tu, q.tv - p.tv) / (q.i - p.i); };
  function evidenceAt(i) {
    const f = frames[i], r = rows[i], cands = r.video?.candidates ?? [], sel = r.video?.selected_id ?? null;
    const ev = { frame: i, cls: f.cls, state: f.state, candidate_count: cands.length, pixel: pix.get(i) ?? null, speed_px_per_frame: f.visible ? speedAt(i) : null };
    if (f.visible) {
      const near = cands.map(c => ({ c, d: Math.hypot((c.x + .5) / sx - .5 - f.tu, (c.y + .5) / sy - .5 - f.tv) })).filter(x => x.d <= R).sort((a, b) => a.d - b.d)[0];
      ev.nearest = near ? { id: near.c.id, distance_px: near.d, rejection: near.c.rejection ?? null, area: near.c.area, component_area: near.c.component_area, aspect: near.c.aspect, quality: near.c.quality, snr_db: near.c.snr_db, core_kind: near.c.core_kind } : null;
      ev.selected_near_truth = near ? near.c.id === sel : false;
      ev.unrejected_near_not_selected = !!(near && !near.c.rejection && sel !== null && near.c.id !== sel);
    } else if (f.detected) {
      const s = cands.find(c => c.id === sel); ev.false_object = s ? { x: s.x, y: s.y, area: s.area, core_kind: s.core_kind, quality: s.quality, snr_db: s.snr_db } : null;
    }
    const fire = [], tags = [], reasons = (ev.nearest?.rejection ?? '').split(',').filter(Boolean), px = ev.pixel;
    if (f.visible) {
      if (f.cls === 'wrong' || ev.unrejected_near_not_selected) fire.push('FALSE_CANDIDATE_COMPETITION');
      if (reasons.some(x => ['contrast', 'snr', 'evidence'].includes(x))) fire.push('LOW_CONTRAST_SNR');
      const spot = reasons.some(x => ['core_area', 'component_area'].includes(x)); if (spot) fire.push('SPOT_SIZE');
      if (reasons.includes('core_shape')) fire.push(ev.speed_px_per_frame !== null && ev.speed_px_per_frame >= SPEED_FAST ? 'MOTION_BLUR' : 'SPOT_SHAPE');
      const notSeg = !ev.nearest && f.cls !== 'correct';
      if (notSeg && px) { if (px.local_contrast < CONTRAST_MIN) fire.push('NOT_SEGMENTED_LOW_CONTRAST'); else if (px.dominance_at_peak < DOMINANCE_MIN && px.saturated_fraction < .5) fire.push('NOT_SEGMENTED_LOW_CHROMA'); }
      if ((spot || notSeg) && px && px.saturated_fraction >= .5) fire.push('SATURATION');
      if (f.cls === 'correct' && !f.correctLock) fire.push('TRACKER_STATE');
      if (ev.speed_px_per_frame !== null && ev.speed_px_per_frame >= SPEED_FAST) tags.push('FAST_MOTION');
      if (px && px.edge_distance_px < EDGE) tags.push('EDGE');
    } else if (f.cls === 'false') fire.push('FALSE_DETECTION_ON_ABSENT');
    if (cands.length >= CLUTTER) tags.push('CLUTTER');
    return { ...ev, rules: fire, tags };
  }
  for (const e of events) {
    const evs = e.frames.map(evidenceAt);
    e.onset = evs[0]; e.primary_causes = evs[0]?.rules.length ? evs[0].rules : ['UNKNOWN'];
    const tally = {}; for (const x of evs) for (const r of x.rules.length ? x.rules : ['UNKNOWN']) tally[r] = (tally[r] ?? 0) + 1;
    e.rule_fraction = Object.fromEntries(Object.entries(tally).map(([k, v]) => [k, v / evs.length]));
    e.start_frame = e.frames[0]; e.length_frames = e.frames.length; e.start_t = frames[e.frames[0]]?.t;
    e.frame_evidence = evs; delete e.frames;
  }
  const causeTable = {}; for (const e of events) for (const c of e.primary_causes) { causeTable[e.type] ??= {}; causeTable[e.type][c] = (causeTable[e.type][c] ?? 0) + 1; }

  // 5. Runtime.
  const lat = rows.map(r => r.processingMs), latW = lat.slice(WARMUP);
  const runtime = runs.map((r, k) => ({ rep: k + 1, processing_fps: r.metrics.processingFps, wall_throughput_fps: r.metrics.wallThroughputFps, independent_wall_fps: r.rows.length * 1000 / r.wall_ms,
    processing_fps_after_warmup: 1000 * r.rows.slice(WARMUP).length / r.rows.slice(WARMUP).reduce((a, x) => a + x.processingMs, 0), env: r.env }));
  const med = k => rank(runtime.map(x => x[k]), .5);

  const clip = frames.map(f => f);
  allFrames.push(clip);
  const result = {
    label: 'MEASURED — OWN REAL FOOTAGE — NOT OFFICIAL BENCHMARK-2 — NOT A PS26169 COMPLIANCE RESULT',
    recording: { recording_id: id, split: rec.split, sealed: rec.sealed, media_path: relative(ROOT, rec.media_path), media_sha256: mediaSha },
    truth: { file: relative(ROOT, rec.truth_path), sha256: truthSha, annotation_version: canonical.annotation_version, annotator_id: canonical.annotator_id, source: canonical.source, created_utc: canonical.created_utc ?? null, qc: canonical.qc, counts: canonical.counts, coordinate_convention: canonical.coordinate_convention },
    counts: { frames: frames.length, labelled: labelled.length, unlabelled: frames.length - labelled.length, visible: vis.length, absent: absent.length },
    detection: { detection_rate_percent: S.detectionRate(frames), correct_detection_rate_percent: S.correctRate(frames), estimator_accepted_visible_percent: pct(vis.filter(f => f.accepted).length, vis.length),
      missed_visible_frames: vis.filter(f => f.cls === 'miss').length, wrong_target_frames: vis.filter(f => f.cls === 'wrong').length,
      false_detections_on_absent: absent.filter(f => f.cls === 'false').length, false_detection_rate_percent: pct(absent.filter(f => f.cls === 'false').length, absent.length),
      sensitivity: Object.fromEntries(R_SENS.map(r => [`R=${r}px`, { correct_detection_rate_percent: pct(vis.filter(f => f.error !== null && f.error <= r).length, vis.length), truth_lock_retention_percent: pct(vis.filter(f => f.error !== null && f.error <= r && f.state === 'TRACKING').length, vis.length) }])) },
    centroid_error_px: { all_detected_visible: stats(errors.map(f => f.error)), correct_only: stats(errors.filter(f => f.cls === 'correct').map(f => f.error)), keyframes_only: stats(errors.filter(f => f.keyframe).map(f => f.error)) },
    tracking: { target_loss_rate_percent: pct(vis.filter(f => f.cls === 'miss').length, vis.length), loss_events_detection_based: apiScore.loss_events,
      lock_retention_percent: metrics.lockRetentionPercent, truth_lock_retention_percent: pct(vis.filter(f => f.correctLock).length, vis.length), post_acquisition_loss_percent: metrics.postAcquisitionLossPercent,
      acquisition_time_truth_s: firstVisible && firstCL ? firstCL.t - firstVisible.t : null, acquisition_status: firstCL ? 'acquired' : 'not acquired',
      acquisition_time_tracker_s: metrics.acquisitionTimeSec,
      reacquisition_truth: { events: lossEvents.length, resolved: reacq.length, censored: lossEvents.filter(e => e.censored).length, median_s: rank(reacq, .5), max_s: reacq.length ? Math.max(...reacq) : null, values_s: reacq },
      reacquisition_tracker: { times_s: metrics.reacquisitionTimesSec, pending_loss: metrics.pendingLoss, loss_events: metrics.lossEvents } },
    confidence_intervals: { detection_rate_percent: bootstrap([clip], S.detectionRate), correct_detection_rate_percent: bootstrap([clip], S.correctRate), rmse_px: bootstrap([clip], S.rmse), p95_px: bootstrap([clip], S.p95) },
    runtime: { repetitions: runtime, median_processing_fps: med('processing_fps'), median_processing_fps_after_warmup: med('processing_fps_after_warmup'), median_wall_throughput_fps: med('wall_throughput_fps'),
      latency_ms_all: stats(lat), latency_ms_after_warmup: stats(latW), dropped_frames: source.expected_frames - rows.length, source_fps: source.fps },
    determinism: { repetitions: reps, identical_non_timing_output: identical, tracking_sha256: runs[0].tracking_sha256 },
    api_reference_score: apiScore,
    failure_analysis: { events: events.length, primary_cause_counts: causeTable },
    provenance: { configuration_source: configSource, config_hash, configuration, engine, git, protocol: { file: PROTOCOL, sha256: protocolSha, version: 'phase2-protocol-v1' }, evaluator_sha256: evaluatorHashes, label_freeze: rec.sealed ? labelFreeze.labels[id] : null, seed: 'not applicable: no randomness in video processing; bootstrap seed ' + SEED, created_utc: new Date().toISOString(), worker_source: source },
  };
  await writeFile(join(out, `${id}.result.json`), JSON.stringify(result, null, 2));
  await writeFile(join(out, `${id}.events.json`), JSON.stringify(events, null, 1));
  await writeFile(join(out, `${id}.frames.ndjson`), frames.map(f => JSON.stringify(f)).join('\n') + '\n');
  results.push(result);
  console.log(JSON.stringify({ id, split: rec.split, counts: result.counts, detection: { rate: result.detection.detection_rate_percent, correct: result.detection.correct_detection_rate_percent, missed: result.detection.missed_visible_frames, wrong: result.detection.wrong_target_frames, false: result.detection.false_detections_on_absent }, err: result.centroid_error_px.all_detected_visible, tracking: { loss: result.tracking.target_loss_rate_percent, lock: result.tracking.lock_retention_percent, truthLock: result.tracking.truth_lock_retention_percent, acq: result.tracking.acquisition_time_truth_s, reacq: result.tracking.reacquisition_truth }, fps: result.runtime.median_processing_fps, causes: causeTable }));
}

// ---- pooled ----------------------------------------------------------------------------------
const pooled = allFrames.flat();
const summary = {
  label: 'MEASURED — OWN REAL FOOTAGE — NOT OFFICIAL BENCHMARK-2 — NOT A PS26169 COMPLIANCE RESULT',
  recordings: results.map(r => ({ id: r.recording.recording_id, split: r.recording.split, media_sha256: r.recording.media_sha256, truth_sha256: r.truth.sha256 })),
  pooled: { detection_rate_percent: S.detectionRate(pooled), correct_detection_rate_percent: S.correctRate(pooled), centroid_error_px: stats(pooled.filter(f => f.error !== null).map(f => f.error)),
    ci: { detection_rate_percent: bootstrap(allFrames, S.detectionRate), correct_detection_rate_percent: bootstrap(allFrames, S.correctRate), rmse_px: bootstrap(allFrames, S.rmse), p95_px: bootstrap(allFrames, S.p95) } },
  per_clip_median: Object.fromEntries(['detection_rate_percent', 'correct_detection_rate_percent'].map(k => [k, rank(results.map(r => r.detection[k]), .5)])),
  note: 'Pooled figures describe these clips only; three clips cannot establish general real-world robustness.',
  provenance: { config_hash, engine: engine.engine_version, git, protocol_sha256: protocolSha, evaluator_sha256: evaluatorHashes, created_utc: new Date().toISOString() },
};
await writeFile(join(out, 'summary.json'), JSON.stringify(summary, null, 2));
console.log(JSON.stringify(summary.pooled));

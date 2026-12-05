/**
 * End-to-end check of the LOCAL product path for Benchmark-2 (no harness shortcuts):
 * starts this tree's compiled backend on its own port with its own runs dir, uploads a
 * gt-ps-v1 MP4 through POST /api/video/analyze exactly as the GUI's "PS square beacon"
 * mode does (now including tracker_policy), waits for completion, then attaches the
 * independent truth through POST /api/runs/:id/references (strict ReferenceBundle:
 * input SHA-256, native raster, exact PTS) and prints the backend's own scoring.
 *   node scripts/phase3/backend-ps-e2e.mjs <video.mp4> [port]
 */
import { spawn } from 'node:child_process';
import { openAsBlob, readFileSync, mkdirSync } from 'node:fs';
import { basename, resolve } from 'node:path';
const ROOT = resolve(import.meta.dirname, '../..'), mp4 = resolve(process.argv[2]), port = process.argv[3] ?? '4071';
const runs = resolve(ROOT, 'docs/phase3/checks/backend-e2e-runs'); mkdirSync(runs, { recursive: true });
const server = spawn(process.execPath, ['.backend/backend/server.js'], { cwd: ROOT, env: { ...process.env, FSOC_PORT: port, FSOC_RUNS_DIR: runs }, stdio: ['ignore', 'pipe', 'pipe'] });
const base = `http://127.0.0.1:${port}`, wait = ms => new Promise(r => setTimeout(r, ms));
try {
  for (let i = 0; ; i++) { try { if ((await fetch(base + '/api/health')).ok) break; } catch {} if (i > 100) throw Error('backend did not start'); await wait(200); }
  const out = {};
  for (const policy of ['baseline', 'cgt']) {
    const body = new FormData();
    body.append('config', JSON.stringify({ mode: 'video', target_profile: 'legacy', beacon_geometry: { shape: 'square', size_px: 10 }, tracker_policy: policy, realtime: false, preprocess: 'none', ml_mode: 'off' }));
    body.append('file', new File([await openAsBlob(mp4)], basename(mp4), { type: 'video/mp4' }));
    const created = await (await fetch(base + '/api/video/analyze', { method: 'POST', body })).json();
    if (!created.run_id) throw Error('analyze refused: ' + JSON.stringify(created));
    let rec; for (;;) { rec = await (await fetch(`${base}/api/runs/${created.run_id}`)).json(); if (['COMPLETED', 'FAILED', 'STOPPED'].includes(rec.status)) break; await wait(500); }
    if (rec.status !== 'COMPLETED') throw Error(`${policy}: ${rec.status} ${rec.error ?? ''}`);
    const truth = JSON.parse(readFileSync(mp4.replace(/\.mp4$/, '.truth.json'), 'utf8'));
    const scored = await (await fetch(`${base}/api/runs/${created.run_id}/references`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(truth) })).json();
    const m = await (await fetch(`${base}/api/runs/${created.run_id}/metrics`)).json();
    out[policy] = { run_id: created.run_id, source: { analysis: `${rec.source?.analysis_width}x${rec.source?.analysis_height}`, tracker_policy: rec.source?.tracker_policy, ps_benchmark: rec.source?.ps_benchmark }, reference_scoring: scored.reference_scoring ?? scored, metrics: m };
    const rs = out[policy].reference_scoring, ce = rs?.centroid_error_px;
    console.log(`${policy}: analysis ${out[policy].source.analysis}, tracker_policy ${out[policy].source.tracker_policy}; backend reference scoring: detection ${rs?.detection_rate_percent?.toFixed?.(2)}% of visible, centroid RMSE ${ce?.rmse?.toFixed?.(3)} px, max ${ce?.max?.toFixed?.(3)} px (${ce?.samples} frames); acquisition ${m.acquisition_time_s ?? m.performance_report?.acquisition_time_s}`);
  }
  console.log(JSON.stringify(out, null, 1).slice(0, 1500));
} finally { server.kill(); }

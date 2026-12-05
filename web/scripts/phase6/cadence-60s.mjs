/**
 * R5/R15 sustained cadence: a 60 s REALTIME PS run on this tree's real backend, observed at an
 * SSE client exactly as the dashboard receives it (/api/runs/:id/stream, ?preview=0).
 * Per update: wall arrival time, latest frame seq and its source time t. Reports the
 * delivered frame period (delta wall / delta seq) p50/p95/p99, the schedule lag
 * (arrival - start - t) and frames delivered vs expected. Granularity: one update per
 * 3-frame batch.   node scripts/phase4a/cadence-60s.mjs [port]
 */
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve, join } from 'node:path';
const ROOT = resolve(import.meta.dirname, '../..'), port = process.argv[2] ?? '4081', base = `http://127.0.0.1:${port}`;
const runs = join(ROOT, 'docs/phase6/remeasure/cadence-runs'); mkdirSync(runs, { recursive: true });
const server = spawn(process.execPath, ['.backend/backend/server.js'], { cwd: ROOT, env: { ...process.env, FSOC_PORT: port, FSOC_RUNS_DIR: runs }, stdio: 'ignore' });
const wait = ms => new Promise(r => setTimeout(r, ms));
const CASES = {
  ps_nominal: { profile: 'PS26169_COMPLIANCE', duration_s: 60, realtime: true, seed: 90001, motion: 'linear', tracker_policy: 'cgt', detector_smear_tolerance_px: 24 },
  ps_combined_max: { profile: 'PS26169_COMPLIANCE', duration_s: 60, realtime: true, seed: 90002, motion: 'linear', tracker_policy: 'cgt', detector_smear_tolerance_px: 24, noise: [{ type: 'gaussian', sigma: 20 }, { type: 'salt_pepper', probability: 0.1 }], preprocess: 'median3_roi', jitter_px_per_frame: 20, atmosphere: 'fog', platform_motion: { pattern: 'linear', amplitude_px_per_frame: 20 }, occlusion: { start_s: 30, duration_s: 1 } },
};
const q = (s, p) => s[Math.min(s.length - 1, Math.ceil(p * s.length) - 1)];
const out = { created_utc: new Date().toISOString(), method: 'SSE client arrival times, 1 update per 3-frame batch; machine otherwise idle', cases: {} };
try {
  for (let i = 0; ; i++) { try { if ((await fetch(base + '/api/health')).ok) break; } catch {} if (i > 150) throw Error('backend did not start'); await wait(200); }
  for (const [name, cfg] of Object.entries(CASES)) {
    const run = await (await fetch(base + '/api/runs', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(cfg) })).json();
    const res = await fetch(`${base}/api/runs/${run.run_id}/stream?preview=0`);
    const reader = res.body.getReader(), dec = new TextDecoder(); let buf = '', start = null; const ev = [];
    await fetch(`${base}/api/runs/${run.run_id}/start`, { method: 'POST' });
    for (;;) {
      const { value, done } = await reader.read(); if (done) break;
      buf += dec.decode(value, { stream: true }); let k;
      while ((k = buf.indexOf('\n\n')) >= 0) {
        const block = buf.slice(0, k); buf = buf.slice(k + 2);
        const now = performance.now(), data = block.split('\n').find(l => l.startsWith('data: '));
        if (!block.includes('event: telemetry') || !data) continue;
        const r = JSON.parse(data.slice(6)); if (!r.latest) continue;
        if (start === null) start = now - r.latest.t * 1000;
        ev.push({ wall: now, seq: r.latest.seq, t: r.latest.t, status: r.status });
      }
      if (ev.length && ['COMPLETED', 'FAILED', 'STOPPED'].includes(ev[ev.length - 1].status)) break;
    }
    reader.cancel().catch(() => {});
    const period = [], lag = ev.map(e => e.wall - start - e.t * 1000).sort((a, b) => a - b);
    for (let i = 1; i < ev.length; i++) if (ev[i].seq > ev[i - 1].seq) period.push((ev[i].wall - ev[i - 1].wall) / (ev[i].seq - ev[i - 1].seq));
    period.sort((a, b) => a - b);
    const rec = await (await fetch(`${base}/api/runs/${run.run_id}`)).json();
    out.cases[name] = { config: cfg, status: rec.status, frames_delivered: ev[ev.length - 1]?.seq ?? 0, frames_expected: cfg.duration_s * 30, updates: ev.length,
      wall_s: ev.length ? (ev[ev.length - 1].wall - ev[0].wall) / 1000 : null,
      frame_period_ms: { p50: +q(period, .5).toFixed(2), p95: +q(period, .95).toFixed(2), p99: +q(period, .99).toFixed(2), max: +period[period.length - 1].toFixed(2) },
      schedule_lag_ms: { p50: +q(lag, .5).toFixed(1), p99: +q(lag, .99).toFixed(1), max: +lag[lag.length - 1].toFixed(1) },
      processing_fps: rec.metrics?.processing_fps ?? rec.performance_report?.processing_fps ?? null };
    console.log(name, JSON.stringify(out.cases[name]));
  }
  writeFileSync(join(ROOT, 'docs/phase6/remeasure/cadence-60s.json'), JSON.stringify(out, null, 1));
} finally { server.kill(); }

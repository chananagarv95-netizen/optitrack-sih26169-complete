"use client";

import { useEffect, useRef, useState } from 'react';
import type { Preview, RunRecord } from '@/backend/types';
import { ControlButton } from '@/components/ui/controls';

const API = process.env.NEXT_PUBLIC_FSOC_API || 'http://127.0.0.1:4010';
type State = RunRecord & { preview?: Preview | null };
type Device = { index: number; name: string };
const terminal = (s?: string) => !!s && ['STOPPED', 'FAILED', 'COMPLETED'].includes(s);
async function call<T>(path: string, body?: unknown): Promise<T> {
  const response = await fetch(API + path, body === undefined ? undefined : { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const result = await response.json();
  if (!response.ok) throw new Error(result.error?.message || result.message || `Camera request failed (${response.status})`);
  return result;
}

export default function LiveCameraWorkspace() {
  const [devices, setDevices] = useState<Device[]>([]), [device, setDevice] = useState('');
  const [profile, setProfile] = useState('green_laser');
  const [record, setRecord] = useState<State | null>(null), [error, setError] = useState('');
  const [busy, setBusy] = useState(false), [connected, setConnected] = useState(false);
  const [boxes, setBoxes] = useState(true);
  const [stale, setStale] = useState(false);
  const raw = useRef<HTMLCanvasElement>(null), tracked = useRef<HTMLCanvasElement>(null);
  const stream = useRef<EventSource | null>(null), runId = useRef<string | null>(null);
  const mounted = useRef(true), lastFrameAt = useRef(0), lastFrame = useRef(0);
  const active = !!record && !terminal(record.status);
  useEffect(() => {
    mounted.current = true;
    const timer = setInterval(() => setStale(!!runId.current && Date.now() - lastFrameAt.current > 2000), 500);
    return () => {
      mounted.current = false; clearInterval(timer); stream.current?.close();
      if (runId.current) void fetch(`${API}/api/runs/${runId.current}/stop`, { method: 'POST', keepalive: true }).catch(() => {});
    };
  }, []);
  async function scan() {
    setBusy(true); setError('');
    try { const result = await call<{ devices: Device[] }>('/api/camera/devices'); setDevices(result.devices); setDevice(String(result.devices[0]?.index ?? '')); if (!result.devices.length) setError('No camera found. Connect a camera and allow camera access for the terminal running the backend.'); }
    catch (e) { setError(String(e)); }
    finally { setBusy(false); }
  }
  async function start() {
    setBusy(true); setError(''); setRecord(null); setConnected(false); lastFrame.current = 0; lastFrameAt.current = Date.now();
    try {
      const created = await call<State>('/api/runs', { mode: 'live_camera', device_index: Number(device), target_profile: profile, ml_mode: 'off', duration_s: 120 });
      runId.current = created.run_id;
      if (!mounted.current) { await call(`/api/runs/${created.run_id}/stop`, {}); return; }
      setRecord(created);
      await call(`/api/runs/${created.run_id}/start`, {});
      if (!mounted.current) { await call(`/api/runs/${created.run_id}/stop`, {}); return; }
      stream.current?.close();
      const events = new EventSource(`${API}/api/runs/${created.run_id}/stream`); stream.current = events;
      events.onopen = () => setConnected(true);
      events.onerror = () => setConnected(false);
      events.addEventListener('telemetry', e => {
        const state = JSON.parse((e as MessageEvent).data) as State;
        if (state.latest && state.latest.frame !== lastFrame.current) { lastFrame.current = state.latest.frame; lastFrameAt.current = Date.now(); setStale(false); }
        setRecord(state); if (state.error) setError(state.error.message);
      });
      events.addEventListener('done', () => { events.close(); runId.current = null; setConnected(false); });
    } catch (e) {
      setError(String(e));
      setRecord(previous => previous ? { ...previous, status: "FAILED" } : previous);
      if (runId.current) { void call(`/api/runs/${runId.current}/stop`, {}).catch(() => {}); runId.current = null; }
    } finally { setBusy(false); }
  }
  async function stop() {
    if (!runId.current) return;
    setBusy(true);
    try { await call(`/api/runs/${runId.current}/stop`, {}); }
    catch (e) { setError(String(e)); }
    finally { setBusy(false); }
  }
  useEffect(() => {
    const p = record?.preview, row = record?.latest;
    for (const canvas of [raw.current, tracked.current]) {
      if (!canvas) continue;
      const ctx = canvas.getContext('2d'); if (!ctx) continue;
      if (!p || !row || p.frame !== row.frame) { ctx.clearRect(0, 0, canvas.width, canvas.height); continue; }
      canvas.width = p.width; canvas.height = p.height;
      const bytes = atob(p.rgbBase64 || p.grayBase64), rgb = !!p.rgbBase64;
      const image = ctx.createImageData(p.width, p.height);
      for (let i = 0; i < p.width * p.height; i++) {
        image.data[i * 4] = bytes.charCodeAt(rgb ? i * 3 : i);
        image.data[i * 4 + 1] = bytes.charCodeAt(rgb ? i * 3 + 1 : i);
        image.data[i * 4 + 2] = bytes.charCodeAt(rgb ? i * 3 + 2 : i); image.data[i * 4 + 3] = 255;
      }
      ctx.putImageData(image, 0, 0);
      if (canvas !== tracked.current) continue;
      // Backend previews use stride sampling, not resampling: x_preview=x_analysis/stride.
      const stride = Math.max(1, Math.ceil(Math.max(p.source_width, p.source_height) / 480));
      ctx.lineWidth = 1;
      if (boxes) for (const candidate of row.video?.candidates || []) {
        const b = candidate.box; if (!b) continue;
        ctx.strokeStyle = '#ffbd59'; ctx.strokeRect(b[0] / stride, b[1] / stride, b[2] / stride, b[3] / stride);
      }
      if (row.centroid_x !== null && row.centroid_y !== null) {
        const x = row.centroid_x / stride, y = row.centroid_y / stride;
        ctx.strokeStyle = '#42ff96'; ctx.beginPath(); ctx.arc(x, y, 7, 0, Math.PI * 2); ctx.moveTo(x-11,y); ctx.lineTo(x+11,y); ctx.moveTo(x,y-11); ctx.lineTo(x,y+11); ctx.stroke();
      }
      if (row.estimated_x !== null && row.estimated_y !== null) { ctx.strokeStyle = '#63cfff'; ctx.beginPath(); ctx.arc(row.estimated_x / stride, row.estimated_y / stride, 10, 0, Math.PI*2); ctx.stroke(); }
    }
  }, [record, boxes]);
  const m = record?.metrics;
  const n = (v: unknown, digits=1) => typeof v === 'number' ? v.toFixed(digits) : '—';
  return <section className="relative z-10 mx-auto max-w-[1500px] space-y-5 p-6 text-star-white">
    <header><h1 className="font-orbitron text-2xl">Live Mac camera</h1><p className="mt-2 text-sm text-slate-400">Live camera pixels through the existing detector and Kalman tracker. Preview and overlays share the same capture frame.</p></header>
    <div className="flex flex-wrap items-end gap-4 rounded-xl border border-white/10 bg-black/40 p-4">
      <ControlButton onClick={scan} disabled={busy || active}>Find cameras</ControlButton>
      <label className="text-xs">Camera<select aria-label="Live camera device" className="mt-2 block rounded bg-slate-900 p-2" value={device} onChange={e=>setDevice(e.target.value)} disabled={active || busy}><option value="">Choose camera</option>{devices.map(d=><option key={d.index} value={d.index}>{d.name}</option>)}</select></label>
      <label className="text-xs">Target<select aria-label="Live target profile" className="mt-2 block rounded bg-slate-900 p-2" value={profile} onChange={e=>setProfile(e.target.value)} disabled={active || busy}><option value="green_laser">Green laser</option><option value="legacy">Grayscale beacon (reference)</option></select></label>
      <ControlButton variant="primary" onClick={start} disabled={busy || active || !device}>Start camera</ControlButton>
      <ControlButton onClick={stop} disabled={busy || !active}>Stop camera</ControlButton>
      <label className="text-xs"><input type="checkbox" checked={boxes} onChange={e=>setBoxes(e.target.checked)} /> Candidate boxes</label>
      <span className="text-xs text-slate-400">640×480 · 30 Hz requested · 2 minute session · ML off</span>
    </div>
    {error && <p role="alert" className="rounded border border-red-400/40 bg-red-950/40 p-3 text-sm text-red-200">{error}</p>}
    <div className="flex flex-wrap gap-4 font-mono text-sm"><span>{record?.status || 'CAMERA OFF'}</span><span>{active ? stale ? 'WAITING FOR FRESH FRAMES' : connected ? 'LIVE' : 'CONNECTING' : 'CAPTURE STOPPED'}</span><span>Frame {record?.latest?.frame ?? '—'} · {n(record?.latest?.timestamp,3)} s</span><span>{record?.latest?.tracking_state || 'NO OBSERVATION'}</span></div>
    <div className="grid gap-4 md:grid-cols-2">{[['Camera preview',raw],['Tracked camera preview',tracked]].map(([title,ref])=><figure key={String(title)} className="rounded-xl border border-white/10 bg-black p-3"><figcaption className="mb-2 font-mono text-xs uppercase">{String(title)}</figcaption><canvas ref={ref as React.RefObject<HTMLCanvasElement>} aria-label={String(title)} width={320} height={240} className={`aspect-[4/3] w-full ${stale && active ? 'opacity-40' : ''}`} /><p className="mt-2 text-xs text-slate-500">{record?.preview ? `Frame ${record.preview.frame} · downsampled preview of 640×480 analysis` : 'Start the camera to see live pixels'}</p></figure>)}</div>
    <div className="grid grid-cols-2 gap-3 rounded-xl border border-white/10 p-4 font-mono text-sm md:grid-cols-4">
      <div>Processed frames<br/>{m?.frames ?? 0}</div><div>Queue drops<br/>{n(record?.source.dropped_frames,0)}</div><div>Queue age<br/>{n(record?.source.queue_age_ms)} ms</div><div>Compute / wall FPS<br/>{n(m?.processingFps)} / {n(m?.wallThroughputFps)}</div><div>Detection<br/>{n(m?.detectionRatePercent)}%</div><div>Lock retention<br/>{n(m?.lockRetentionPercent)}%</div><div>Post-lock loss<br/>{n(m?.postAcquisitionLossPercent)}%</div><div>Centroid truth error<br/>Unavailable</div>
    </div>
    <p className="text-xs text-slate-400">Capture timestamps come from AVFoundation. Under load, pending frames are replaced by the newest frame; queue drops exclude frames dropped inside the camera driver. Queue age measures application waiting time, not total camera latency. Stop or leave this mode to release capture. A disconnected dashboard is stopped automatically within 20 seconds. Preview pixels are not saved as a recording.</p>
    {record?.report_ready && <p className="text-sm">Session reports: {['json','csv','ndjson'].map(format=><a key={format} className="ml-4 text-cyan-300 underline" href={`${API}/api/runs/${record.run_id}/report?format=${format}`}>{format.toUpperCase()}</a>)}</p>}
  </section>;
}

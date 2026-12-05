'use client';

import { useEffect, useRef, useState } from 'react';
import type { snapshot } from '../../lib/fsoc-scout/runner';

type Run = ReturnType<typeof snapshot>;
const API = '/api/fsoc/scout';

export default function FSOCScoutLab() {
  const [run, setRun] = useState<Run | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [seconds, setSeconds] = useState(20);
  const [trajectory, setTrajectory] = useState('linear-pass');
  const [suite, setSuite] = useState<unknown>(null);
  const input = useRef<HTMLInputElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);

  async function start(body: object) {
    setBusy(true); setError('');
    try {
      const res = await fetch(API, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      if (data.results) setSuite(data);
      else setRun(data);
    } catch (err) { setError(String(err)); }
    finally { setBusy(false); }
  }

  async function upload() {
    const file = input.current?.files?.[0];
    if (!file) { setError('Choose an MP4 file first.'); return; }
    setBusy(true); setError('');
    try {
      const res = await fetch(`${API}?action=video&name=${encodeURIComponent(file.name)}`, { method: 'POST', headers: { 'Content-Type': 'video/mp4' }, body: file });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setRun(data);
    } catch (err) { setError(String(err)); }
    finally { setBusy(false); }
  }

  const id = run?.id;
  useEffect(() => {
    if (!id) return;
    let stopped = false;
    let timer: ReturnType<typeof setTimeout>;
    const controller = new AbortController();
    async function poll() {
      try {
        const res = await fetch(`${API}?id=${id}&preview=1`, { signal: controller.signal });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error);
        if (!stopped) {
          setRun(data);
          if (data.status === 'running' || (!data.reportsSaved && !data.error)) timer = setTimeout(poll, 250);
        }
      } catch (err) { if (!stopped) setError(String(err)); }
    }
    void poll();
    return () => { stopped = true; clearTimeout(timer); controller.abort(); };
  }, [id]);

  useEffect(() => {
    if (!run?.preview || !canvas.current) return;
    const { width, height, grayBase64 } = run.preview;
    const ctx = canvas.current.getContext('2d');
    if (!ctx) return;
    canvas.current.width = width; canvas.current.height = height;
    const bytes = atob(grayBase64);
    const pixels = ctx.createImageData(width, height);
    for (let i = 0; i < bytes.length; i++) {
      pixels.data[i * 4] = pixels.data[i * 4 + 1] = pixels.data[i * 4 + 2] = bytes.charCodeAt(i);
      pixels.data[i * 4 + 3] = 255;
    }
    ctx.putImageData(pixels, 0, 0);
  }, [run]);

  function saveSuite() {
    const url = URL.createObjectURL(new Blob([JSON.stringify(suite, null, 2)], { type: 'application/json' }));
    const link = document.createElement('a'); link.href = url; link.download = 'fsoc-benchmark.json'; link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  const active = run?.status === 'running';
  return <main style={{ padding: '100px 24px 32px', maxWidth: 1100, margin: 'auto', color: '#ddd' }}>
    <h1 style={{ fontSize: 28 }}>FSOC backend demo</h1>
    <p>Existing engine → pixels → detector → centroid → Kalman → PID → telemetry → reports.</p>
    <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', margin: '20px 0' }}>
      <label>Duration (s) <input aria-label="Duration" type="number" min={1} max={120} value={seconds} onChange={e => setSeconds(Number(e.target.value))} style={{ width: 70 }} /></label>
      <select aria-label="Trajectory" value={trajectory} onChange={e => setTrajectory(e.target.value)}>
        {['linear-pass', 'orbital-arc', 'serpentine', 'evasive'].map(t => <option key={t}>{t}</option>)}
      </select>
      <button disabled={busy || active} onClick={() => start({ action: 'simulation', durationSec: seconds, trajectory, realtime: true })}>Start live simulation</button>
      <button disabled={busy || active} onClick={() => start({ action: 'benchmark', durationSec: seconds })}>Run 5 scenarios</button>
      <button disabled={!active || busy} onClick={() => start({ action: 'stop', id })}>Stop</button>
    </div>
    <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', marginBottom: 20 }}>
      <input aria-label="MP4 file" ref={input} type="file" accept="video/mp4,.mp4" />
      <button disabled={busy || active} onClick={upload}>Process MP4</button>
    </div>
    <p>MP4: every native-resolution frame is decoded on the server. PTZ is bypassed; PID commands are advisory using assumed FOV. Centroid accuracy requires reference coordinates and is null without them.</p>
    {busy && <p role="status">Processing request…</p>}
    {(error || run?.error) && <p role="alert" style={{ color: '#ffadad' }}>{error || run?.error}</p>}
    {run && <>
      <p>Run {run.id} · {run.mode} · <strong>{run.status}</strong> · {run.latest?.state ?? 'starting'}</p>
      <nav style={{ display: 'flex', gap: 18, margin: '14px 0' }}>
        <a href={`${API}?id=${id}&format=json`}>JSON report</a>
        <a href={`${API}?id=${id}&format=csv`}>Frame CSV</a>
        <a href={`${API}?id=${id}&format=summary.csv`}>Summary CSV</a>
      </nav>
      <canvas ref={canvas} style={{ width: 'min(100%, 640px)', imageRendering: 'pixelated', border: '1px solid #444' }} />
      <pre style={{ whiteSpace: 'pre-wrap', fontSize: 12 }}>{JSON.stringify({ summary: run.summary, latest: run.latest, videoTelemetry: run.videoTelemetry, metadata: run.metadata, reportsSaved: run.reportsSaved }, null, 2)}</pre>
    </>}
    {suite !== null && <><button onClick={saveSuite}>Download benchmark JSON</button><pre style={{ whiteSpace: 'pre-wrap', fontSize: 12 }}>{JSON.stringify(suite, null, 2)}</pre></>}
  </main>;
}

"use client";
import { useEffect, useRef, useState } from 'react';
import { PerformanceLog, samplesCsv, type Sample } from '@/lib/fsoc-scout/metrics';
import type { VideoObservation } from '@/lib/fsoc-scout/video-observation';
import { analysisSize, type TargetProfile } from '@/lib/fsoc-scout/analysis-size';
import CodexSceneMount, { type CodexSceneHandle, type VideoSceneTelemetry } from '@/components/three/CodexSceneMount';
import TelemetrySpark, { type SparkPoint } from '@/components/mission/TelemetrySpark';
import { ControlButton } from '@/components/ui/controls';
import HelpTip from '@/components/guide/HelpTip';
import { HudFrame, HudPanel, StatusDot, stateTone as toneOf } from '@/components/ui/fx';

type Result = { sample: Sample; observation: VideoObservation; continuation?: string; reset: boolean };
/** One bounded history serving the trail, the coordinate readout and the graphs. */
type Track = { t: number; u: number | null; v: number | null; bx: number | null; by: number | null };

/**
 * Every centroid, prediction and candidate box below is in ANALYSIS PIXELS, and
 * the analysis frame size depends on the selected profile (`analysisSize`) — red
 * analyses at the camera's native 640x480 so a small laser dot is not averaged
 * away. Display canvases are a different size again, so overlay geometry is
 * mapped through `X`/`Y` rather than drawn straight onto the canvas.
 *
 * The profile cannot change while a capture is running, so the `AW`/`AH` a run
 * captures stay valid for its whole lifetime.
 */
const DISPLAY_MAX = 960;   // long edge of the presented canvases
const TRAIL = 90;          // ~3 s of analysed centroids
const HISTORY = 240;       // graph window
/** What the operator sees for the profile actually sent to the tracker. */
const PROFILE_LABEL: Record<TargetProfile, string> = {
  green_live: 'GREEN', green_laser: 'GREEN', red_live: 'RED — EXPERIMENTAL',
  flashlight: 'BRIGHT LIGHT', legacy: 'GRAYSCALE',
};

export default function HostedTrackingWorkspace({ source = 'camera' }: { source?: 'camera' | 'video' }) {
  const video = useRef<HTMLVideoElement>(null), raw = useRef<HTMLCanvasElement>(null), tracked = useRef<HTMLCanvasElement>(null);
  const media = useRef<MediaStream | null>(null), url = useRef<string | null>(null), abort = useRef<AbortController | null>(null);
  const worker = useRef<Worker | null>(null), workerReject = useRef<((error: Error) => void) | null>(null);
  const active = useRef(false), generation = useRef(0), continuation = useRef<string | undefined>(undefined), log = useRef(new PerformanceLog(6000));
  const began = useRef(0), sourceStart = useRef<number | null>(null), previous = useRef(-1);
  const animation = useRef(0), frameCallback = useRef<number | null>(null);
  const scene = useRef<CodexSceneHandle>(null), sceneValue = useRef<VideoSceneTelemetry | null>(null);

  // --- the two clocks -------------------------------------------------------
  // `latest` is the newest completed tracking result and is the ONLY thing the
  // overlay reads. `inFlight` bounds the tracking queue at exactly one frame:
  // video frames that arrive while it is set are presented and counted as
  // dropped, never queued, so latency cannot accumulate behind playback.
  const latest = useRef<Result | null>(null), latestAt = useRef(0);
  const inFlight = useRef(false), dropped = useRef(0), presented = useRef(0);
  const track = useRef<Track[]>([]);

  const [running, setRunning] = useState(false), [busy, setBusy] = useState(false), [error, setError] = useState(''), [online, setOnline] = useState(false);
  const [profile, setProfile] = useState<TargetProfile>(source === 'camera' ? 'flashlight' : 'green_laser');
  const [file, setFile] = useState<File | null>(null);
  const [execution, setExecution] = useState<'device' | 'server'>('device');
  const [result, setResult] = useState<Result | null>(null), [summary, setSummary] = useState<ReturnType<PerformanceLog['summary']> | null>(null);
  const [latency, setLatency] = useState(0), [note, setNote] = useState(''), [boxes, setBoxes] = useState(false), [trail, setTrail] = useState(true);
  const [history, setHistory] = useState<Track[]>([]);
  const [rate, setRate] = useState({ display: 0, dropped: 0, queue: 0 });
  // USB Android phone shows up as an ordinary macOS camera device, so the only
  // thing needed is a device picker; no index is hard-coded.
  const [cameras, setCameras] = useState<MediaDeviceInfo[]>([]), [cameraId, setCameraId] = useState('');
  // Read by the overlay, which runs outside React's render cycle.
  const layers = useRef({ boxes: false, trail: true });
  useEffect(() => { layers.current = { boxes, trail }; }, [boxes, trail]);
  const [AW, AH] = analysisSize(profile);

  // Labels only appear once camera permission has been granted, so this also
  // re-runs after a stream opens and whenever a device is plugged in.
  const refreshCameras = async () => {
    if (!navigator.mediaDevices?.enumerateDevices) return;
    try { setCameras((await navigator.mediaDevices.enumerateDevices()).filter(d => d.kind === 'videoinput')); } catch { /* ignore */ }
  };
  useEffect(() => {
    if (source !== 'camera') return;
    void refreshCameras();
    navigator.mediaDevices?.addEventListener?.('devicechange', refreshCameras);
    return () => navigator.mediaDevices?.removeEventListener?.('devicechange', refreshCameras);
  }, [source]);

  /**
   * Changing the target profile stops capture and drops every result produced
   * under the previous profile, so no stale detection, trail point or summary
   * can be read as evidence for the profile now selected. The worker is
   * terminated here and rebuilt by start(), so no frame state survives either.
   */
  function selectProfile(next: TargetProfile) {
    if (next === profile) return;
    stop();
    latest.current = null; track.current = []; dropped.current = 0; presented.current = 0;
    log.current = new PerformanceLog(6000); continuation.current = undefined;
    setProfile(next); setResult(null); setSummary(null); setHistory([]); setNote(''); setError(''); setLatency(0);
  }

  function stop() {
    active.current = false; generation.current++; setRunning(false); setBusy(false);
    abort.current?.abort(); cancelAnimationFrame(animation.current);
    worker.current?.terminate(); worker.current = null; workerReject.current?.(Error('Stopped')); workerReject.current = null;
    if (frameCallback.current !== null) video.current?.cancelVideoFrameCallback?.(frameCallback.current);
    frameCallback.current = null; inFlight.current = false;
    media.current?.getTracks().forEach(t => t.stop()); media.current = null;
    video.current?.pause(); if (video.current) video.current.srcObject = null;
  }

  useEffect(() => {
    let alive = true; const runGeneration = generation;
    void fetch('/api/cloud/track').then(r => r.json()).then(r => { if (alive) setOnline(r.available === true); }).catch(() => { if (alive) setOnline(false); });
    return () => {
      alive = false; active.current = false; runGeneration.current++; abort.current?.abort();
      worker.current?.terminate(); workerReject.current?.(Error('Stopped')); cancelAnimationFrame(animation.current);
      media.current?.getTracks().forEach(t => t.stop()); if (url.current) URL.revokeObjectURL(url.current);
    };
  }, []);

  // Presented-frame rate, sampled off the render path so counting costs nothing.
  useEffect(() => {
    let last = performance.now(), seen = 0;
    const id = setInterval(() => {
      const now = performance.now(), elapsed = (now - last) / 1000;
      if (elapsed > 0) setRate({ display: (presented.current - seen) / elapsed, dropped: dropped.current, queue: inFlight.current ? 1 : 0 });
      last = now; seen = presented.current;
    }, 500);
    return () => clearInterval(id);
  }, []);

  /**
   * Overlay. Runs on the VIDEO clock and paints whatever the tracker last
   * produced — it never waits for analysis. Analysis-pixel coordinates are
   * mapped into canvas pixels here and nowhere else.
   */
  function overlay(ctx: CanvasRenderingContext2D, dw: number, dh: number) {
    const X = (u: number) => u * dw / AW, Y = (v: number) => v * dh / AH;
    const hair = Math.max(1, dw / 900);
    const r = latest.current, o = r?.observation;

    if (layers.current.boxes && o) {                                   // debug layer, deliberately faint
      ctx.globalAlpha = 0.28; ctx.lineWidth = hair;
      for (const c of o.candidates || []) {
        if (c.id === o.selected_id) continue;                          // the winner is the reticle, not a box
        ctx.strokeStyle = '#eac65f';
        ctx.strokeRect(X(c.box[0]), Y(c.box[1]), X(c.box[2]), Y(c.box[3]));
      }
      ctx.globalAlpha = 1;
    }

    if (layers.current.trail) {                                        // historical centroid trail
      const points = track.current.slice(-TRAIL);
      ctx.lineWidth = Math.max(1.2, dw / 700); ctx.lineJoin = 'round';
      let pen = false;
      ctx.beginPath();
      for (const p of points) {
        if (p.u === null || p.v === null) { pen = false; continue; }   // a gap the tracker could not measure
        if (pen) ctx.lineTo(X(p.u), Y(p.v)); else ctx.moveTo(X(p.u), Y(p.v));
        pen = true;
      }
      ctx.globalAlpha = 0.45; ctx.strokeStyle = '#00ff88'; ctx.stroke(); ctx.globalAlpha = 1;
      // Fading dots make direction of travel readable at a glance.
      points.forEach((p, i) => {
        if (p.u === null || p.v === null) return;
        ctx.globalAlpha = 0.12 + 0.5 * (i / Math.max(1, points.length - 1));
        ctx.fillStyle = '#00ff88'; ctx.beginPath();
        ctx.arc(X(p.u), Y(p.v), Math.max(1.4, dw / 420), 0, Math.PI * 2); ctx.fill();
      });
      ctx.globalAlpha = 1;
    }

    if (o && o.predicted_x !== null && o.predicted_y !== null) {       // Kalman prediction, under the reticle
      ctx.globalAlpha = 0.5; ctx.strokeStyle = '#63cfff'; ctx.lineWidth = hair;
      ctx.beginPath(); ctx.arc(X(o.predicted_x), Y(o.predicted_y), Math.max(7, dw / 110), 0, Math.PI * 2); ctx.stroke();
      ctx.globalAlpha = 1;
    }

    const u = r?.sample.u ?? null, v = r?.sample.v ?? null;
    if (r && u !== null && v !== null) {                               // the reticle, at the measured centroid
      const st = o?.display_state ?? r.sample.state;
      const colour = st === 'TRACKING' ? '#00ff88' : st === 'REACQUIRING' ? '#ffc857' : st === 'LOST' ? '#ff5a5a' : '#9ecbff';
      const cx = X(u), cy = Y(v);
      const s = Math.max(22, dw / 24), gap = s * 0.42, arm = s * 0.85, lw = Math.max(1.6, dw / 520);
      ctx.strokeStyle = colour; ctx.lineWidth = lw; ctx.shadowColor = colour; ctx.shadowBlur = dw / 150;
      ctx.strokeRect(cx - s / 2, cy - s / 2, s, s);
      ctx.beginPath();
      ctx.moveTo(cx - gap - arm, cy); ctx.lineTo(cx - gap, cy);
      ctx.moveTo(cx + gap, cy); ctx.lineTo(cx + gap + arm, cy);
      ctx.moveTo(cx, cy - gap - arm); ctx.lineTo(cx, cy - gap);
      ctx.moveTo(cx, cy + gap); ctx.lineTo(cx, cy + gap + arm);
      ctx.stroke();
      ctx.globalAlpha = 0.6; ctx.lineWidth = lw * 0.8;
      ctx.beginPath(); ctx.arc(cx, cy, s * 1.3, 0, Math.PI * 2); ctx.stroke(); ctx.globalAlpha = 1;
      ctx.fillStyle = colour; ctx.beginPath(); ctx.arc(cx, cy, Math.max(2, lw * 1.3), 0, Math.PI * 2); ctx.fill();
      ctx.shadowBlur = 0;
      // Coordinates travel with the reticle, so they cannot drift out of step
      // with the overlay they describe.
      const fs = Math.max(11, Math.round(dw / 52)), lh = Math.round(fs * 1.34), pad = fs * 0.45;
      ctx.font = `600 ${fs}px ui-monospace,monospace`;
      const lines = [st, `X ${Math.round(u)}`, `Y ${Math.round(v)}`];
      if (r.sample.snrDb !== null) lines.push(`${r.sample.snrDb.toFixed(1)} dB`);
      const boxW = Math.max(...lines.map(l => ctx.measureText(l).width)) + pad * 2;
      const lx = cx + s * 1.4 + boxW > dw ? cx - s * 1.4 - boxW : cx + s * 1.4;
      let ly = cy - s * 1.3;
      ctx.fillStyle = '#000c'; ctx.fillRect(lx, ly - lh + pad, boxW, lh * lines.length);
      ctx.strokeStyle = colour; ctx.lineWidth = hair; ctx.strokeRect(lx, ly - lh + pad, boxW, lh * lines.length);
      for (const line of lines) { ctx.fillStyle = colour; ctx.fillText(line, lx + pad, ly); ly += lh; }
    }

    ctx.strokeStyle = '#ffffff55'; ctx.lineWidth = hair;              // frame centre = virtual camera boresight
    const tick = dw / 80;
    ctx.beginPath();
    ctx.moveTo(dw / 2 - tick, dh / 2); ctx.lineTo(dw / 2 + tick, dh / 2);
    ctx.moveTo(dw / 2, dh / 2 - tick); ctx.lineTo(dw / 2, dh / 2 + tick); ctx.stroke();

    const hud = Math.max(20, Math.round(dw / 30)), hudFont = Math.max(11, Math.round(dw / 58));
    ctx.fillStyle = '#000b'; ctx.fillRect(0, 0, dw, hud);
    ctx.fillStyle = '#fff'; ctx.font = `${hudFont}px ui-monospace,monospace`;
    const age = r ? Math.round(performance.now() - latestAt.current) : null;
    ctx.fillText(
      r ? `${o?.display_state ?? r.sample.state} | analysed frame ${r.sample.seq} | ${r.sample.t.toFixed(3)} s | overlay ${age} ms old${u === null ? ' | NO CENTROID THIS FRAME' : ''}`
        : 'WAITING FOR FIRST ANALYSED FRAME',
      hudFont * 0.6, hud * 0.72);
  }

  async function start() {
    stop(); setBusy(true); setError(''); setResult(null); setSummary(null); setNote(''); setHistory([]);
    log.current = new PerformanceLog(6000); continuation.current = undefined; sourceStart.current = null; previous.current = -1;
    latest.current = null; track.current = []; dropped.current = 0; presented.current = 0; inFlight.current = false;
    const epoch = generation.current;
    try {
      const v = video.current!;
      if (source === 'camera') {
        if (!navigator.mediaDevices?.getUserMedia) throw Error('Camera access requires HTTPS and a supported browser.');
        const stream = await navigator.mediaDevices.getUserMedia({ video: { ...(cameraId ? { deviceId: { exact: cameraId } } : { facingMode: { ideal: 'environment' } }), width: { ideal: 640 }, height: { ideal: 480 }, frameRate: { ideal: 30 } }, audio: false });
        void refreshCameras();
        if (epoch !== generation.current) { stream.getTracks().forEach(t => t.stop()); return; }
        media.current = stream; v.srcObject = stream;
      } else {
        if (!file) throw Error('Choose a recording first');
        if (url.current) URL.revokeObjectURL(url.current);
        url.current = URL.createObjectURL(file); v.src = url.current; v.currentTime = 0;
      }
      if (execution === 'device') worker.current = new Worker(new URL('../../lib/fsoc-scout/tracking.worker.ts', import.meta.url));
      await v.play();
      if (epoch !== generation.current) { media.current?.getTracks().forEach(t => t.stop()); return; }
      began.current = performance.now(); active.current = true; setRunning(true); setBusy(false);

      const scratch = document.createElement('canvas'); scratch.width = AW; scratch.height = AH;
      const sctx = scratch.getContext('2d', { willReadFrequently: true })!;

      /** TRACKING CLOCK — best effort, never more than one frame outstanding. */
      const analyse = async (t: number) => {
        sctx.drawImage(v, 0, 0, AW, AH);
        const image = sctx.getImageData(0, 0, AW, AH), rgb = new Uint8Array(AW * AH * 3);
        for (let i = 0; i < AW * AH; i++) { rgb[3 * i] = image.data[4 * i]; rgb[3 * i + 1] = image.data[4 * i + 1]; rgb[3 * i + 2] = image.data[4 * i + 2]; }
        const sent = performance.now(); const controller = new AbortController(); abort.current = controller;
        const timeout = setTimeout(() => { controller.abort(); workerReject.current?.(Error('Tracking timed out')); }, 15000);
        try {
          let r: Result;
          if (execution === 'device') {
            const engine = worker.current!;
            r = await new Promise<Result>((resolve, reject) => {
              workerReject.current = reject;
              engine.onmessage = (event: MessageEvent<{ result: Result; error?: string }>) => { workerReject.current = null; if (event.data.error) reject(Error(event.data.error)); else resolve(event.data.result); };
              engine.onerror = () => { workerReject.current = null; reject(Error('Tracking worker failed to load; reload the page and retry.')); };
              engine.postMessage({ rgb: rgb.buffer, timestamp: t, profile }, [rgb.buffer]);
            });
          } else {
            let binary = ''; for (let i = 0; i < rgb.length; i += 8192) binary += String.fromCharCode(...rgb.subarray(i, i + 8192));
            const response = await fetch('/api/cloud/track', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ rgb: btoa(binary), timestamp: t, profile, continuation: continuation.current }), signal: controller.signal });
            const data = await response.json(); if (!response.ok) throw Error(data.error || 'Hosted tracker failed');
            r = data as Result;
          }
          if (!active.current || generation.current !== epoch) return;
          continuation.current = r.continuation;
          if (r.reset) { log.current = new PerformanceLog(6000); track.current = []; setNote('A capture gap exceeded two seconds; tracking, trail and summary restarted.'); }
          log.current.add(r.sample);
          track.current.push({ t: r.sample.t, u: r.sample.u, v: r.sample.v, bx: r.observation?.boresight_x_px ?? null, by: r.observation?.boresight_y_px ?? null });
          if (track.current.length > HISTORY) track.current.shift();
          latest.current = r; latestAt.current = performance.now();
          const o = r.observation;
          sceneValue.current = o ? { frame: r.sample.seq, t: r.sample.t, targetX: o.virtual_target_x, targetY: o.virtual_target_y, gimbalX: o.virtual_gimbal_x, gimbalY: o.virtual_gimbal_y, detected: r.sample.detected } : null;
          scene.current?.setTelemetry(sceneValue.current);
          setResult(r); setLatency(performance.now() - sent);
          setSummary(log.current.summary((performance.now() - began.current) / 1000));
          setHistory(track.current.slice());
        } catch (e) { if (generation.current === epoch && active.current) { setError(e instanceof Error ? e.message : String(e)); stop(); } }
        finally { clearTimeout(timeout); }
      };

      /** VIDEO CLOCK — presents every decoded frame and is never awaited. */
      const present = (mediaTime: number) => {
        if (!active.current || generation.current !== epoch) return;
        const cw = v.videoWidth, ch = v.videoHeight;
        if (cw && ch) {
          const k = Math.min(1, DISPLAY_MAX / Math.max(cw, ch));
          const dw = Math.max(1, Math.round(cw * k)), dh = Math.max(1, Math.round(ch * k));
          for (const canvas of [raw.current, tracked.current]) {
            if (!canvas) continue;
            if (canvas.width !== dw || canvas.height !== dh) { canvas.width = dw; canvas.height = dh; }
            const ctx = canvas.getContext('2d'); if (!ctx) continue;
            ctx.drawImage(v, 0, 0, dw, dh);
            if (canvas === tracked.current) overlay(ctx, dw, dh);
          }
          presented.current++;
        }
        // Dispatch only when the tracker is free. Everything else is dropped:
        // no backlog, and the frame that IS analysed is always the newest one.
        if (!inFlight.current && cw && mediaTime > previous.current) {
          if (sourceStart.current === null) sourceStart.current = mediaTime;
          const t = mediaTime - sourceStart.current;
          if (t > 120 || log.current.rows.length >= 6000) { setNote('Session ended at the demonstration limit.'); stop(); return; }
          previous.current = mediaTime; inFlight.current = true;
          void analyse(t).finally(() => { inFlight.current = false; });
        } else if (inFlight.current) dropped.current++;
        arm();
      };
      const arm = () => {
        if (!active.current || generation.current !== epoch) return;
        if (v.requestVideoFrameCallback) frameCallback.current = v.requestVideoFrameCallback((_now, meta) => present(meta.mediaTime));
        else animation.current = requestAnimationFrame(() => present(v.currentTime));
      };
      arm();
    } catch (e) { if (generation.current === epoch) { setError(e instanceof Error ? e.message : String(e)); stop(); } }
  }

  function download(format: 'json' | 'csv') {
    const text = format === 'csv' ? samplesCsv(log.current.rows) : JSON.stringify({
      execution: execution === 'device' ? 'Browser worker' : 'Vercel server', source, analysis: { width: AW, height: AH }, profile,
      sampling: 'one frame per completed analysis; skipped source frames are presented but not evaluated',
      presentation: { presented_frames: presented.current, dropped_from_analysis: dropped.current, max_queue_depth: 1 },
      summary, samples: log.current.rows,
    }, null, 2);
    const object = URL.createObjectURL(new Blob([text], { type: format === 'csv' ? 'text/csv' : 'application/json' }));
    const a = document.createElement('a'); a.href = object; a.download = `optitrack-hosted-${source}.${format}`; a.click();
    setTimeout(() => URL.revokeObjectURL(object), 1000);
  }

  const n = (v: number | null | undefined, d = 1) => v == null ? '—' : v.toFixed(d);
  const o = result?.observation;
  const state = o?.display_state ?? result?.sample.state ?? 'WAITING';
  const hasCentroid = !!result && result.sample.u !== null && result.sample.v !== null;
  const stateTone = state === 'TRACKING' ? 'text-lock-green border-lock-green/40 bg-lock-green/10'
    : state === 'REACQUIRING' ? 'text-warn-amber border-warn-amber/40 bg-warn-amber/10'
      : state === 'LOST' ? 'text-alert-red border-alert-red/40 bg-alert-red/10'
        : 'text-plasma-blue border-plasma-blue/30 bg-plasma-blue/8';
  const bx: SparkPoint[] = history.map(p => ({ t: p.t, v: p.bx }));
  const by: SparkPoint[] = history.map(p => ({ t: p.t, v: p.by }));
  const live = source === 'camera';
  const profileTone = profile === 'red_live' ? 'border-alert-red/40 bg-alert-red/10 text-alert-red' : 'border-lock-green/30 bg-lock-green/8 text-lock-green';

  return <section className="relative z-10 mx-auto max-w-[1500px] space-y-5 px-4 py-6 text-star-white sm:px-6">
    <header className="flex flex-wrap items-end justify-between gap-3 border-b border-white/[0.06] pb-4">
      <div>
        <h1 className="font-orbitron text-2xl tracking-wide">{live ? 'Live camera' : 'Recorded video'} · pixel tracking</h1>
        <p className="mt-1 font-mono text-[10px] tracking-[0.12em] text-star-white/40">
          {live ? 'CAMERA → DETECTOR → KALMAN → STATE MACHINE → VIRTUAL CAMERA → TELEMETRY'
                : 'MP4 → DECODER → DETECTOR → KALMAN → STATE MACHINE → VIRTUAL CAMERA → TELEMETRY'}
        </p>
      </div>
      <div className="flex flex-wrap items-center gap-2 font-mono text-[10px] tracking-[0.12em]">
        <span className={`inline-flex items-center gap-1.5 rounded border px-2 py-1 ${stateTone}`}><StatusDot tone={toneOf(state).tone} pulse={running && toneOf(state).pulse} />{state}</span>
        <span className={`rounded border px-2 py-1 ${profileTone}`} data-testid="active-profile">{PROFILE_LABEL[profile]}</span>
        {live
          ? <>
              <span className="rounded border border-lock-green/30 bg-lock-green/8 px-2 py-1 text-lock-green">LIVE CAMERA</span>
              <span className={`rounded border px-2 py-1 ${running ? 'border-lock-green/30 bg-lock-green/8 text-lock-green' : 'border-white/15 bg-white/5 text-star-white/45'}`}>{running ? 'CAMERA CONNECTED' : 'CAMERA IDLE'}</span>
              <span className="rounded border border-white/15 bg-white/5 px-2 py-1 text-star-white/50">REAL-TIME SOURCE</span>
            </>
          : <>
              <span className="rounded border border-plasma-blue/30 bg-plasma-blue/8 px-2 py-1 text-plasma-blue">REAL VIDEO TRACKING</span>
              <span className="rounded border border-white/15 bg-white/5 px-2 py-1 text-star-white/50">MP4 SOURCE</span>
              <span className="rounded border border-signal-gold/25 bg-signal-gold/8 px-2 py-1 text-signal-gold">PTZ BYPASSED</span>
            </>}
      </div>
    </header>
    <p className="text-sm text-slate-400">
      Actual {live ? 'camera' : 'recording'} pixels drive the deterministic detector and Kalman tracker.
      {live ? ' The virtual camera follows the tracker\'s pointing model.' : ' The PTZ is bypassed for recordings.'}
    </p>

    <HudPanel as="div" className="flex flex-wrap items-end gap-4">
      {!live && <label className="text-sm text-star-white/75">Recording<input aria-label="Hosted video file" type="file" accept="video/*" disabled={running || busy} onChange={e => setFile(e.target.files?.[0] || null)} className="mt-2 block" /></label>}
      {live && <label className="text-sm text-star-white/75">Camera<select aria-label="Camera device" value={cameraId} disabled={running || busy} onChange={e => setCameraId(e.target.value)} className="ml-2 rounded border border-white/15 bg-slate-950 p-2 text-sm">
        <option value="">Rear camera (phone) / default</option>
        {cameras.map((d, i) => <option key={d.deviceId} value={d.deviceId}>{d.label || `Camera ${i + 1}`}</option>)}
      </select></label>}
      <label className="text-sm text-star-white/75">Target<select aria-label="Hosted target profile" value={profile} disabled={running || busy} onChange={e => selectProfile(e.target.value as TargetProfile)} className="ml-2 rounded border border-white/15 bg-slate-950 p-2 text-sm">
        <option value="green_live">Green light — live camera</option>
        <option value="red_live">Red light — experimental</option>
        <option value="flashlight">Flashlight / bright light</option>
        <option value="green_laser">Green laser — recorded</option>
        <option value="legacy">Grayscale beacon</option>
      </select></label>
      <label className="text-sm text-star-white/75">Processing<select aria-label="Tracking processing" value={execution} disabled={running || busy} onChange={e => { setExecution(e.target.value as typeof execution); setResult(null); setSummary(null); setLatency(0); }} className="ml-2 rounded border border-white/15 bg-slate-950 p-2 text-sm"><option value="device">On-device · fast</option><option value="server">Vercel server · network limited</option></select></label>
      <ControlButton variant="primary" onClick={start} disabled={running || busy || (execution === 'server' && !online) || (!live && !file)}>{busy ? 'Opening…' : live ? 'Start my camera' : 'Analyze recording'}</ControlButton>
      <ControlButton onClick={stop} disabled={!running && !busy}>Stop</ControlButton>
      <label className="text-sm text-star-white/75"><input type="checkbox" checked={trail} onChange={e => setTrail(e.target.checked)} /> Centroid trail</label>
      <label className="text-sm text-star-white/75"><input type="checkbox" checked={boxes} onChange={e => setBoxes(e.target.checked)} /> Candidate boxes (debug)</label>
      <span className="text-xs text-cyan-300">{execution === 'device' ? 'ON-DEVICE TRACKER' : online ? 'VERCEL BACKEND ONLINE' : 'CONNECTING TO BACKEND'} · ML off</span>
    </HudPanel>
    <p className="text-xs text-slate-400">
      {execution === 'device'
        ? 'The detector and Kalman tracker run in a worker on your device. Camera pixels stay in this browser; playback does not wait for the network.'
        : 'Sampled frames are sent to this site’s Vercel backend. Network speed limits analyzed FPS; camera images are not stored by the application.'}
      {' '}Playback and tracking run on separate clocks: every decoded frame is presented, and a frame is analysed only when the tracker is free — at most one analysis is ever outstanding, so no backlog can form. Frames skipped while the tracker was busy are counted below, not queued.
      {' '}Analysis is {AW}×{AH}, resized to 4:3; geometry is uncalibrated.
    </p>
    {error && <p role="alert" className="rounded border border-red-400/40 p-3 text-red-200">{error}</p>}
    {note && <p className="text-sm text-amber-200">{note}</p>}
    <div className="flex flex-wrap items-center gap-2 font-mono text-sm tabular-nums"><StatusDot tone={running ? 'lock' : 'muted'} pulse={running} />{running ? 'RUNNING' : 'STOPPED'} · {state} · analysed frame {result?.sample.seq ?? '—'} · source time {n(result?.sample.t, 3)} s</div>
    <video ref={video} muted playsInline className="hidden" onEnded={() => { setNote('Recording finished.'); stop(); }} />

    <div className="grid gap-4 md:grid-cols-2">
      <figure className="console-panel m-0 p-3">
        <figcaption className="mb-2 font-mono text-[10px] uppercase tracking-[0.14em] text-star-white/60">{live ? 'Camera source' : 'Original video'} · continuous playback</figcaption>
        <HudFrame tone="cyan"><canvas ref={raw} aria-label="Source frame" width={AW} height={AH} className="block w-full rounded bg-black" /></HudFrame>
      </figure>
      <figure className="console-panel m-0 border-lock-green/20 p-3">
        <figcaption className="mb-2 font-mono text-[10px] uppercase tracking-[0.14em] text-star-white/60">Tracked · newest tracking result over the current frame</figcaption>
        <HudFrame tone={running ? 'lock' : 'muted'}><canvas ref={tracked} aria-label="Tracked frame" width={AW} height={AH} className="block w-full rounded bg-black" /></HudFrame>
      </figure>
    </div>

    {/* ---------------------------------------- centroid readout + environment */}
    <div className="grid gap-4 xl:grid-cols-[1.15fr_1fr_1fr]">
      <HudPanel as="div">
        <h3 className="mb-2 font-mono text-[10px] tracking-[0.16em] text-star-white/45">CENTROID</h3>
        {hasCentroid ? (
          <div className="grid grid-cols-2 gap-3">
            <div><div className="font-mono text-[9px] tracking-[0.14em] text-star-white/35">X</div><div className="font-mono text-2xl text-lock-green" data-testid="centroid-x">{Math.round(result!.sample.u!)}<span className="ml-1 text-xs text-star-white/35">px</span></div></div>
            <div><div className="font-mono text-[9px] tracking-[0.14em] text-star-white/35">Y</div><div className="font-mono text-2xl text-lock-green" data-testid="centroid-y">{Math.round(result!.sample.v!)}<span className="ml-1 text-xs text-star-white/35">px</span></div></div>
          </div>
        ) : (
          <div className="font-mono text-sm text-warn-amber" data-testid="centroid-x">NO CENTROID THIS FRAME</div>
        )}
        <div className="mt-3 grid grid-cols-2 gap-2 font-mono text-[10px] text-star-white/45">
          <span>Boresight X {n(o?.boresight_x_px)} px</span><span>Boresight Y {n(o?.boresight_y_px)} px</span>
          <span>Predicted {n(o?.predicted_x)}, {n(o?.predicted_y)}</span><span>SNR {n(result?.sample.snrDb)} dB</span>
        </div>
        <p className="mt-3 font-mono text-[9px] leading-relaxed text-star-white/30">
          Analysis pixels: origin top-left of the {AW}×{AH} analysis frame, X right, Y down. Boresight is the
          centroid relative to the analysis frame centre ({(AW - 1) / 2}, {(AH - 1) / 2}). The source frame is a
          different size and is scaled to this frame, so these are not source pixels.
        </p>
      </HudPanel>
      <HudPanel as="div">
        <h3 className="mb-2 font-mono text-[10px] tracking-[0.16em] text-star-white/45">VIRTUAL ENVIRONMENT</h3>
        <div className="h-52 overflow-hidden rounded border border-white/10">
          <CodexSceneMount ref={scene} telemetryMode onReady={() => { scene.current?.setTelemetry(sceneValue.current); scene.current?.setPerspective('boresight'); }} />
        </div>
        <p className="mt-2 font-mono text-[9px] leading-relaxed text-star-white/30">
          Virtual camera and target from the tracker&apos;s own pointing model.
        </p>
      </HudPanel>
      <div className="space-y-3">
        <TelemetrySpark label="Boresight X history" unit="analysis px · signed, + right of centre" points={bx} colour="#38bdf8" empty="no detected centroid" />
        <TelemetrySpark label="Boresight Y history" unit="analysis px · signed, + below centre" points={by} colour="#ffc857" empty="no detected centroid" />
      </div>
    </div>

    <HudPanel as="div">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-mono text-[10px] tracking-[0.16em] text-star-white/45">TRACKING TELEMETRY · ANALYSED SAMPLES</h3>
        <span className="font-mono text-[9.5px] tracking-[0.14em] text-star-white/35">{live ? 'CAMERA' : 'RECORDING'} · MEASURED</span>
      </div>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-6">
        <Metric label="Analyzed frames" value={summary?.frames ?? 0} />
        <Metric label="Compute FPS" tip="FPS" value={n(summary?.processingFps)} />
        <Metric label="Wall FPS" value={n(summary?.wallThroughputFps)} />
        <Metric label={execution === 'device' ? 'Worker turnaround' : 'Request round trip'} tip="LATENCY" value={`${n(latency)} ms`} />
        <Metric label="Playback FPS" value={n(rate.display)} />
        <Metric label="Frames not analysed" value={rate.dropped} />
        <Metric label="Detection" value={`${n(summary?.detectionRatePercent)}%`} />
        <Metric label="Lock retention" tip="LOCK" value={`${n(summary?.lockRetentionPercent)}%`} />
        <Metric label="Post-lock loss" value={`${n(summary?.postAcquisitionLossPercent)}%`} />
        <Metric label="Queue depth" value={`${rate.queue} / 1 max`} />
        <Metric label="Trail points" value={history.filter(p => p.u !== null).length} />
        <Metric label="Centroid truth error" value="Unavailable" muted />
      </div>
    </HudPanel>
    <p className="text-xs text-slate-400">Playback FPS is presented frames; compute FPS is detector and tracker cost; wall FPS is completed analyses per second. They are not interchangeable. &ldquo;Frames not analysed&rdquo; were presented but skipped because an analysis was already in flight — they are dropped, never queued. Metrics describe analyzed samples, not all {live ? 'camera' : 'source'} frames. Detection does not establish correct target identity. No physical steering or calibrated angular accuracy is claimed.</p>
    <div className="flex gap-3"><ControlButton onClick={() => download('json')} disabled={!summary}>Download JSON</ControlButton><ControlButton onClick={() => download('csv')} disabled={!summary}>Download CSV</ControlButton></div>
  </section>;
}

function Metric({ label, value, tip, muted = false }: { label: string; value: string | number; tip?: string; muted?: boolean }) {
  return (
    <div className="relative rounded border border-white/[0.08] bg-black/30 px-2.5 py-2"><span aria-hidden className="absolute inset-y-1 left-0 w-0.5 bg-cyan-300/35" />
      <div className="flex items-center font-mono text-[9.5px] tracking-[0.08em] text-star-white/45">{label}{tip && <HelpTip term={tip} />}</div>
      <div className={`mt-0.5 font-mono text-[15px] tabular-nums ${muted ? 'text-star-white/35' : 'text-star-white/90'}`}>{value}</div>
    </div>
  );
}

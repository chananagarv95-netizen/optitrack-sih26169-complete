"use client";
import { useEffect, useRef, useState } from 'react';
import { ControlButton } from '@/components/ui/controls';
import HelpTip from '@/components/guide/HelpTip';
import { HudFrame, StatusDot } from '@/components/ui/fx';
import { analysisSize, type TargetProfile } from '@/lib/fsoc-scout/analysis-size';
import type { Sample } from '@/lib/fsoc-scout/metrics';
import type { VideoObservation } from '@/lib/fsoc-scout/video-observation';
import { downscaleRgb, toRecord, type FrameRecord, type Mp4Info } from '@/lib/benchmark/analysis';
import { analysisRaster, PS_BEACON, type BeaconSpec } from '@/lib/benchmark/ps-benchmark';

export interface RunnerSource { key: string; url: string; name: string; info: Mp4Info }
export type FrameSync = { verified: number; unverified: number; mismatched: number };
export interface RunnerOutput { records: FrameRecord[]; wallSeconds: number; frameSync: FrameSync; complete: boolean; policy: 'baseline' | 'cgt'; profile: TargetProfile; analysis: readonly [number, number]; beacon: BeaconSpec | null; inputDigest: string }
type Result = { sample: Sample; observation: VideoObservation | null; reset: boolean };
/** A sought frame (frame-sync already checked), held as a VideoFrame where supported, and the same frame read back. */
type Sought = { i: number; W: number; H: number; held: VideoFrame | null };
type Captured = { i: number; W: number; H: number; frame: Uint8ClampedArray; view: HTMLCanvasElement };
/** Grayscale PS beacon = the PS benchmark path (native raster); other profiles keep their fixed analysis size. */
const isPs = (p: TargetProfile) => p === 'legacy';
const fnv = (b: ArrayLike<number>, h = 0x811c9dc5) => { for (let i = 0; i < b.length; i++) h = Math.imul(h ^ b[i], 0x01000193); return h >>> 0; };

const DISPLAY_MAX = 960;
const displaySize = (W: number, H: number) => { const k = Math.min(1, DISPLAY_MAX / Math.max(W, H)); return [Math.round(W * k), Math.round(H * k)] as const; };
const TONE: Record<string, string> = { TRACKING: '#00ff88', REACQUIRING: '#ffc857', ACQUIRING: '#9ecbff', DEGRADED: '#ffc857', LOST: '#ff5a5a', SCANNING: '#9ecbff' };

/**
 * Seek to `t` and, when `waitForFrame`, wait for the presented-frame callback so
 * the browser's own mediaTime can confirm which frame is on screen.
 */
function seek(v: HTMLVideoElement, t: number, waitForFrame: boolean): Promise<number | null> {
  return new Promise(resolve => {
    let media: number | null = null, handle: number | null = null;
    if (waitForFrame && v.requestVideoFrameCallback) handle = v.requestVideoFrameCallback((_, meta) => { media = meta.mediaTime; handle = null; });
    v.addEventListener('seeked', () => {
      const started = performance.now();
      const wait = () => {
        if (handle === null || performance.now() - started > 250) { if (handle !== null) v.cancelVideoFrameCallback(handle); resolve(media); }
        else setTimeout(wait, 4);
      };
      wait();
    }, { once: true });
    v.currentTime = t;
  });
}

/**
 * PS BENCHMARK runner. Every source frame is decoded exactly once, in order, by
 * seeking the browser's own decoder to that frame (no frame is skipped, so a
 * re-run is deterministic), box-downscaled with the shared function and sent to
 * the tracking worker — the existing tracking.worker.ts for Baseline (the hosted
 * MP4 mode's path) or cgt.worker.ts for the Dark-Horse arm. At most one frame is
 * ever in the worker; while it runs, the next frame is read back and the one after
 * is sought, and results are committed strictly in frame order. Recorded pixels are
 * never moved: CONTROL INPUT: OBSERVATION ONLY.
 */
export default function BenchmarkRunner({ source, profile, policy, beacon = PS_BEACON, clean, command, onFinish, onReset }: {
  source: RunnerSource | null; profile: TargetProfile; policy: 'baseline' | 'cgt'; beacon?: BeaconSpec; clean: boolean;
  command: { nonce: number } | null; onFinish: (out: RunnerOutput) => void; onReset: () => void;
}) {
  const video = useRef<HTMLVideoElement>(null), tracked = useRef<HTMLCanvasElement>(null);
  const scratch = useRef<HTMLCanvasElement | null>(null), worker = useRef<Worker | null>(null), views = useRef<HTMLCanvasElement[]>([]), mark = useRef(0);
  const records = useRef<FrameRecord[]>([]), index = useRef(0), playing = useRef(false), busy = useRef(false);
  const wall = useRef(0), base = useRef(0), sync = useRef<FrameSync>({ verified: 0, unverified: 0, mismatched: 0 }), digest = useRef(0x811c9dc5);
  const generation = useRef(0), ready = useRef<Promise<void> | null>(null), recent = useRef<number[]>([]);
  // Browsers that never fire the frame callback on a paused seek stop being waited for after 3 misses.
  const frameCallbackMisses = useRef(0);
  const [runState, setStatus] = useState<'ready' | 'playing' | 'paused' | 'done' | 'error'>('ready');
  // Which source has finished loading; anything else is still 'loading'.
  const [loadedKey, setLoadedKey] = useState<string | null>(null);
  const status = !source ? 'empty' : loadedKey !== source.key ? 'loading' : runState;
  const [error, setError] = useState('');
  const [readout, setReadout] = useState<{ r: FrameRecord; fps: number } | null>(null);
  const [AW, AH] = isPs(profile) && source ? (r => [r.width, r.height] as const)(analysisRaster(source.info.width, source.info.height)) : analysisSize(profile);
  const n = source?.info.frameCount ?? 0;
  // Latest callbacks/props for the async loop, which outlives renders.
  const live = useRef({ profile, policy, beacon, onFinish, onReset, source });
  useEffect(() => { live.current = { profile, policy, beacon, onFinish, onReset, source }; });

  function freshWorker() {
    worker.current?.terminate();
    worker.current = isPs(live.current.profile)
      ? new Worker(new URL('../../lib/benchmark/ps.worker.ts', import.meta.url))
      : live.current.policy === 'cgt'
      ? new Worker(new URL('../../lib/benchmark/cgt.worker.ts', import.meta.url))
      : new Worker(new URL('../../lib/fsoc-scout/tracking.worker.ts', import.meta.url));
  }

  function reset(announce = true) {
    generation.current++; playing.current = false; busy.current = false;
    worker.current?.terminate(); worker.current = null;
    records.current = []; index.current = 0; wall.current = 0; base.current = 0; recent.current = [];
    sync.current = { verified: 0, unverified: 0, mismatched: 0 }; digest.current = 0x811c9dc5;
    setReadout(null); setError('');
    if (announce) live.current.onReset();
  }

  // Load a new source: decode frame 0 for display, analyse nothing yet.
  useEffect(() => {
    const v = video.current;
    if (!source || !v) return;
    generation.current++; playing.current = false; worker.current?.terminate(); worker.current = null;
    records.current = []; index.current = 0; wall.current = 0; base.current = 0; recent.current = [];
    sync.current = { verified: 0, unverified: 0, mismatched: 0 };
    ready.current = new Promise<void>((resolve, reject) => {
      v.onloadeddata = () => resolve();
      v.onerror = () => reject(Error(`This browser cannot decode ${source.info.codec}. Transcode to H.264: ffmpeg -i in.mp4 -an -c:v libx264 -fps_mode passthrough -g 15 -bf 0 -pix_fmt yuv420p out.mp4`));
      v.src = source.url; v.load();
    }).then(async () => { await seek(v, 0, false); paint(null); setReadout(null); setError(''); setStatus('ready'); setLoadedKey(source.key); })
      .catch(e => { setError(e instanceof Error ? e.message : String(e)); setStatus('error'); setLoadedKey(source.key); throw e; });
    ready.current.catch(() => {});
    const counter = generation;
    return () => { counter.current++; playing.current = false; worker.current?.terminate(); worker.current = null; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [source?.key]);

  // RUN / REPLAY from the library: restart once the source is loaded.
  useEffect(() => {
    if (!command) return;
    void (async () => { try { await ready.current; restart(); } catch { /* shown above */ } })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [command?.nonce]);

  useEffect(() => () => { worker.current?.terminate(); }, []);

  // A different policy or profile invalidates every result so far.
  const armed = useRef(false);
  useEffect(() => {
    if (!armed.current) { armed.current = true; return; }
    if (video.current?.videoWidth) void resetToStart();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [policy, profile, beacon.shape, beacon.sizePx]);

  /** `image`: the display copy of the frame `r` belongs to (the video element may already show the next one). */
  function paint(r: FrameRecord | null, image: CanvasImageSource | null = null) {
    const v = video.current, c = tracked.current;
    if (!v || !c || !v.videoWidth) return;
    const [dw, dh] = displaySize(v.videoWidth, v.videoHeight);
    if (c.width !== dw || c.height !== dh) { c.width = dw; c.height = dh; }
    const ctx = c.getContext('2d')!;
    ctx.drawImage(image ?? v, 0, 0, dw, dh);
    const X = (u: number) => (u + .5) * dw / AW - .5, Y = (y: number) => (y + .5) * dh / AH - .5;
    const lw = Math.max(1.5, dw / 520), font = Math.max(11, Math.round(dw / 58));
    ctx.strokeStyle = '#ffffff55'; ctx.lineWidth = 1; const tick = dw / 80;          // frame centre (boresight)
    ctx.beginPath(); ctx.moveTo(dw / 2 - tick, dh / 2); ctx.lineTo(dw / 2 + tick, dh / 2); ctx.moveTo(dw / 2, dh / 2 - tick); ctx.lineTo(dw / 2, dh / 2 + tick); ctx.stroke();
    const trail = records.current.slice(-45);
    trail.forEach((p, i) => { if (p.u === null || p.v === null) return; ctx.globalAlpha = .12 + .5 * i / trail.length; ctx.fillStyle = '#00ff88'; ctx.beginPath(); ctx.arc(X(p.u), Y(p.v), Math.max(1.5, dw / 420), 0, 7); ctx.fill(); });
    ctx.globalAlpha = 1;
    if (r && r.pu !== null && r.pv !== null) {                                        // estimate + measured uncertainty
      const px = X(r.pu), py = Y(r.pv), ring = Math.max(8, (r.innovation ?? 0) * dw / AW);
      ctx.strokeStyle = '#63cfff'; ctx.lineWidth = lw; ctx.setLineDash([5, 4]);
      ctx.beginPath(); ctx.arc(px, py, ring, 0, 7); ctx.stroke(); ctx.setLineDash([]);
      ctx.beginPath(); ctx.moveTo(px - 5, py); ctx.lineTo(px + 5, py); ctx.moveTo(px, py - 5); ctx.lineTo(px, py + 5); ctx.stroke();
      if (r.u !== null && r.v !== null) { ctx.globalAlpha = .6; ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(X(r.u), Y(r.v)); ctx.stroke(); ctx.globalAlpha = 1; }
    }
    if (r && r.u !== null && r.v !== null) {                                          // beacon: measured centroid
      const colour = TONE[r.display] ?? '#9ecbff', cx = X(r.u), cy = Y(r.v), s = Math.max(22, dw / 24);
      ctx.strokeStyle = colour; ctx.lineWidth = lw; ctx.shadowColor = colour; ctx.shadowBlur = dw / 150;
      ctx.strokeRect(cx - s / 2, cy - s / 2, s, s);
      ctx.beginPath(); ctx.moveTo(cx - s, cy); ctx.lineTo(cx - s * .4, cy); ctx.moveTo(cx + s * .4, cy); ctx.lineTo(cx + s, cy); ctx.moveTo(cx, cy - s); ctx.lineTo(cx, cy - s * .4); ctx.moveTo(cx, cy + s * .4); ctx.lineTo(cx, cy + s); ctx.stroke();
      ctx.shadowBlur = 0;
    }
    const hud = Math.round(font * 1.8);
    ctx.fillStyle = '#000b'; ctx.fillRect(0, 0, dw, hud); ctx.fillRect(0, dh - hud, dw, hud);
    ctx.font = `600 ${font}px ui-monospace,monospace`;
    ctx.fillStyle = r ? TONE[r.display] ?? '#fff' : '#fff';
    ctx.fillText(r ? `${r.display}  ·  frame ${r.i + 1}/${n}  ·  t ${r.t.toFixed(3)} s  ·  ${r.decision}` : 'READY — frame 1 shown; press RUN to analyse', font * .6, hud * .68);
    ctx.fillStyle = '#ffffffb0'; ctx.font = `${Math.round(font * .85)}px ui-monospace,monospace`;
    ctx.fillText('□ measured beacon   + Kalman estimate   ◌ innovation |z−ẑ| (not the covariance)   · trail', font * .6, dh - hud * .32);
  }

  function call(pixels: Uint8Array | Uint8ClampedArray, t: number, size?: [number, number]): Promise<Result> {
    const w = worker.current!;
    return new Promise((resolve, reject) => {
      w.onmessage = (e: MessageEvent<{ result: Result; error?: string; fingerprint?: number }>) => {
        if (e.data.error) return reject(Error(e.data.error));
        if (e.data.fingerprint !== undefined) digest.current = Math.imul(digest.current ^ e.data.fingerprint, 0x01000193) >>> 0;
        resolve(e.data.result);
      };
      w.onerror = () => reject(Error('Tracking worker failed to load; reload the page.'));
      const { profile: p, policy: pol, beacon: b } = live.current;
      if (size) w.postMessage({ rgba: pixels.buffer, width: size[0], height: size[1], timestamp: t, policy: pol, beacon: b }, [pixels.buffer]);
      else { digest.current = Math.imul(digest.current ^ fnv(pixels), 0x01000193) >>> 0; w.postMessage({ rgb: pixels.buffer, timestamp: t, profile: p }, [pixels.buffer]); }
    });
  }

  /**
   * Frame-exact seek to frame i with the unchanged frame-sync check. Where the browser has WebCodecs, the presented
   * frame is held as a VideoFrame (bit-identical when drawn), so the next seek can start before it is read back.
   */
  async function seekFrame(i: number, epoch: number): Promise<Sought | null> {
    const src = live.current.source!, v = video.current!, times = src.info.frameTimes;
    const half = ((times[i + 1] ?? times[i] + 1 / src.info.fps) - times[i]) / 2;
    const media = await seek(v, base.current + times[i] + half, frameCallbackMisses.current < 3);
    frameCallbackMisses.current = media === null ? frameCallbackMisses.current + 1 : 0;
    if (epoch !== generation.current) return null;
    if (i === 0 && media !== null) base.current = media;                          // calibrate the browser timeline once
    if (media === null) sync.current.unverified++;
    else if (Math.abs(media - (base.current + times[i])) < half) sync.current.verified++;
    else sync.current.mismatched++;
    return { i, W: v.videoWidth, H: v.videoHeight, held: typeof VideoFrame === 'function' ? new VideoFrame(v) : null };
  }

  /** The same drawImage + getImageData readback as before, plus a display copy for paint(). */
  function read(s: Sought): Captured {
    const img = s.held ?? video.current!, { i, W, H } = s;
    if (!scratch.current) scratch.current = document.createElement('canvas');
    const sc = scratch.current; if (sc.width !== W || sc.height !== H) { sc.width = W; sc.height = H; }
    const sctx = sc.getContext('2d', { willReadFrequently: true })!;
    sctx.drawImage(img, 0, 0, W, H);
    const frame = sctx.getImageData(0, 0, W, H).data;
    // Two display copies alternate, so frame i is still paintable once frame i+1 is on the video element.
    const view = views.current[i % 2] ??= document.createElement('canvas'), [dw, dh] = displaySize(W, H);
    if (view.width !== dw || view.height !== dh) { view.width = dw; view.height = dh; }
    view.getContext('2d')!.drawImage(img, 0, 0, dw, dh);
    s.held?.close();
    return { i, W, H, frame, view };
  }

  function submit(c: Captured): Promise<Result> {
    const times = live.current.source!.info.frameTimes;
    return isPs(live.current.profile) ? call(c.frame, times[c.i], [c.W, c.H]) : call(downscaleRgb(c.frame, c.W, c.H, 4, AW, AH), times[c.i]);
  }

  function commit(c: Captured, r: Result) {
    const rec = toRecord(c.i, r.sample, r.observation, r.reset, [AW, AH], { width: c.W, height: c.H });
    records.current.push(rec); index.current = c.i + 1;
    const now = performance.now(); wall.current += (now - mark.current) / 1000; mark.current = now;
    recent.current.push(now); if (recent.current.length > 15) recent.current.shift();
    const span = (recent.current[recent.current.length - 1] - recent.current[0]) / 1000;
    paint(rec, c.view);
    setReadout({ r: rec, fps: span > 0 ? (recent.current.length - 1) / span : 0 });
  }

  /**
   * Analyse the next frame, then keep seeking new ones while `more()`; frames already sought are always finished
   * (so the video element ends on the last recorded frame). Pipeline: the decoder seeks frame i+1 while frame i is
   * read back and frame i-1 is in the worker; frames are posted and committed strictly in order, one in the worker.
   */
  async function analyse(more: () => boolean): Promise<boolean> {
    const src = live.current.source, v = video.current;
    if (!src || !v || busy.current || index.current >= src.info.frameCount) return false;
    busy.current = true;
    const epoch = generation.current;
    let sought: Promise<Sought | null> | null = null, inWorker: { c: Captured; result: Promise<Result> } | null = null;
    // Wait for the frame in the worker, post `next` (if any) so the worker never waits on the paint, then commit.
    const drain = async (next: Captured | null) => {
      const prev = inWorker, r = prev && await prev.result;
      if (epoch !== generation.current) return false;
      inWorker = next && { c: next, result: submit(next) };
      if (prev) commit(prev.c, r!);
      return true;
    };
    mark.current = performance.now();
    try {
      if (!worker.current) freshWorker();
      do {
        for (let s = await (sought = seekFrame(index.current, epoch)); s; s = sought && await sought) {
          let c = s.held ? null : read(s);                                             // no VideoFrame: read before the video moves on
          sought = s.i + 1 < src.info.frameCount && more() ? seekFrame(s.i + 1, epoch) : null;
          sought?.catch(() => {});                                                     // awaited by the loop
          c ??= read(s);
          if (!(await drain(c))) return false;
        }
        if (!(await drain(null))) return false;
      } while (more() && index.current < src.info.frameCount);                         // PLAY again while a PAUSE was finishing the pipeline
      return true;
    } catch (e) {
      if (epoch === generation.current) { playing.current = false; setError(e instanceof Error ? e.message : String(e)); setStatus('error'); }
      return false;
    } finally { (await sought?.catch(() => null))?.held?.close(); if (epoch === generation.current) busy.current = false; }
  }

  function output(complete: boolean): RunnerOutput {
    return { records: records.current.slice(), wallSeconds: wall.current, frameSync: { ...sync.current }, complete, policy: live.current.policy, profile: live.current.profile,
      analysis: [AW, AH], beacon: isPs(live.current.profile) ? live.current.beacon : null, inputDigest: `fnv1a32:${digest.current.toString(16).padStart(8, '0')}:${records.current.length}` };
  }

  async function play() {
    if (playing.current || !source) return;
    playing.current = true; setStatus('playing');
    const epoch = generation.current;
    await analyse(() => playing.current);
    if (epoch !== generation.current) return;
    if (index.current >= n) { playing.current = false; setStatus('done'); live.current.onFinish(output(true)); }
  }
  function pause() {
    if (!playing.current) return;
    playing.current = false; setStatus('paused');
    if (records.current.length) live.current.onFinish(output(false));
  }
  async function stepOnce() {
    if (playing.current) return;
    if (await analyse(() => false)) { setStatus(index.current >= n ? 'done' : 'paused'); if (index.current >= n) live.current.onFinish(output(true)); }
  }
  async function resetToStart() {
    reset();
    const v = video.current; if (!v || !source) return;
    await seek(v, 0, false); paint(null); setStatus('ready');
  }
  function restart() { reset(); void play(); }

  const r = readout?.r, pct = n ? 100 * index.current / n : 0;
  const idle = status === 'empty' || status === 'loading';
  return <div className="space-y-3">
    {!clean && <div className="flex flex-wrap items-center gap-2">
      <ControlButton variant="primary" onClick={() => void play()} disabled={idle || status === 'playing' || status === 'done' || status === 'error'}>PLAY</ControlButton>
      <ControlButton onClick={pause} disabled={status !== 'playing'}>PAUSE</ControlButton>
      <ControlButton onClick={() => void stepOnce()} disabled={idle || status === 'playing' || status === 'done' || status === 'error'}>STEP FRAME</ControlButton>
      <ControlButton variant="warn" onClick={() => void resetToStart()} disabled={idle}>RESET</ControlButton>
      <ControlButton variant="primary" onClick={restart} disabled={idle || status === 'error'}>RESTART ANALYSIS</ControlButton>
      <StatusDot tone={status === 'playing' ? 'lock' : status === 'error' ? 'alert' : status === 'done' ? 'cyan' : 'muted'} pulse={status === 'playing'} />
      <span className="font-mono text-[10px] tabular-nums tracking-[0.12em] text-star-white/50">
        {status.toUpperCase()} · {index.current}/{n} FRAMES ANALYSED · {policy === 'cgt' ? 'ADAPTIVE TRACKER' : 'BASELINE'} · {profile} @ {AW}×{AH}
      </span>
    </div>}
    <div className="h-1 overflow-hidden rounded bg-white/10"><div className="h-full bg-gradient-to-r from-lock-green/50 to-lock-green shadow-[0_0_10px_rgba(0,255,136,0.7)] transition-[width]" style={{ width: `${pct}%` }} /></div>
    {error && <p role="alert" className="rounded border border-alert-red/40 bg-alert-red/10 p-3 text-sm text-red-200">{error}</p>}
    <div className="grid gap-3 md:grid-cols-2">
      <figure className="m-0 rounded-xl border border-white/10 bg-black p-2">
        <figcaption className="mb-1.5 flex justify-between font-mono text-[10px] tracking-[0.14em] text-star-white/60"><span>RAW VIDEO · decoded source frame</span><span>{source?.info.width}×{source?.info.height}</span></figcaption>
        <HudFrame tone="cyan"><video ref={video} muted playsInline preload="auto" className="block aspect-video w-full rounded bg-black object-contain" aria-label="Raw benchmark video frame" /></HudFrame>
      </figure>
      <figure className="m-0 rounded-xl border border-lock-green/25 bg-black p-2">
        <figcaption className="mb-1.5 flex justify-between font-mono text-[10px] tracking-[0.14em] text-star-white/60"><span>TRACKED VIDEO · result for this exact frame</span><span className="text-lock-green/80">PTZ BYPASSED</span></figcaption>
        <HudFrame tone="lock"><canvas ref={tracked} className="block aspect-video w-full rounded bg-black object-contain" aria-label="Tracked benchmark frame" /></HudFrame>
      </figure>
    </div>
    <div className="grid grid-cols-2 rounded-xl border border-white/10 bg-[#060912]/85 font-mono text-[11px] tabular-nums sm:grid-cols-4 lg:grid-cols-8" data-testid="frame-readout">
      <Cell k="FRAME" v={r ? `${r.i + 1} / ${n}` : '—'} />
      <Cell k="TIME" v={r ? `${r.t.toFixed(3)} s` : '—'} />
      <Cell k="ANALYSIS FPS" v={readout ? readout.fps.toFixed(1) : '—'} help="FPS" />
      <Cell k="DETECTION" v={r ? (r.detected ? 'YES' : `NO · ${r.rejection}`) : '—'} tone={r && !r.detected ? 'text-warn-amber' : undefined} />
      <Cell k="ACCEPT / REJECT" v={r ? `${r.accepted ? 'ACCEPT' : 'REJECT'} · ${r.decision}` : '—'} tone={r && !r.accepted ? 'text-warn-amber' : undefined} />
      <Cell k="NIS" v={r?.nis != null ? r.nis.toFixed(2) : '—'} help="NIS" />
      <Cell k="STATE" v={r?.display ?? '—'} help="TRACKER_STATE" tone={r ? (r.display === 'TRACKING' ? 'text-lock-green' : r.display === 'LOST' ? 'text-alert-red' : 'text-warn-amber') : undefined} />
      <Cell k="ERROR" v="—" help="ERROR" tone="text-star-white/45" sub="scored after the run against reference labels" />
      <Cell k="SEARCH / REACQ" v={r ? (r.display === 'LOST' || r.display === 'SCANNING' ? 'FULL-FRAME SEARCH' : r.display === 'REACQUIRING' ? 'REACQUIRING' : r.display === 'DEGRADED' ? 'COASTING' : 'LOCKED / CLOSING') : '—'} help="REACQUISITION" />
      <Cell k="CENTROID (SOURCE PX)" v={r && r.x !== null ? `${r.x.toFixed(1)}, ${r.y!.toFixed(1)}` : '—'} />
      <Cell k="INNOVATION" v={r?.innovation != null ? `${r.innovation.toFixed(2)} px` : '—'} help="INNOVATION" />
      <Cell k="CORE MS" v={r ? r.ms.toFixed(2) : '—'} help="LATENCY" />
      <Cell k="FRAME-EXACT" v={`${sync.current.verified} ✓ · ${sync.current.mismatched} ✗ · ${sync.current.unverified} ?`} sub="browser-reported mediaTime vs container PTS" />
      <Cell k="CONTROL INPUT" v="OBSERVATION ONLY" tone="text-plasma-blue" />
      <Cell k="GROUND TRUTH" v="EVALUATION ONLY" tone="text-plasma-blue" />
      <Cell k="SNR" v={r?.snr != null ? `${r.snr.toFixed(1)} dB` : '—'} />
    </div>
  </div>;
}

function Cell({ k, v, help, tone, sub }: { k: string; v: string; help?: string; tone?: string; sub?: string }) {
  return <div className="min-w-0 px-2.5 py-2 shadow-[inset_-1px_-1px_0_rgba(255,255,255,0.05)]">
    <div className="flex items-center text-[9px] tracking-[0.14em] text-star-white/40">{k}{help && <HelpTip term={help} />}</div>
    <div className={`truncate ${tone ?? 'text-star-white'}`} title={v}>{v}</div>
    {sub && <div className="truncate text-[9px] text-star-white/30" title={sub}>{sub}</div>}
  </div>;
}

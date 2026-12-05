"use client";

import { useEffect, useRef, useState } from 'react';
import CodexSceneMount, { type CodexSceneHandle, type VideoSceneTelemetry } from '../three/CodexSceneMount';
import type { RunRecord, Telemetry } from '@/backend/types';

const fmt = (v: number | null | undefined, digits = 2) => v == null || !Number.isFinite(v) ? '—' : v.toFixed(digits);
const pct = (v: number | null | undefined) => v == null || !Number.isFinite(v) ? '—' : `${v.toFixed(1)}%`;

type Series = { label: string; unit: string; value: (r: Telemetry) => number | null | undefined };
/**
 * Ordered so the judge reads tracking behaviour first, tracker health second,
 * verifier and cost last. Every series reads a backend field directly; none is
 * derived from anything the browser measured.
 */
const SERIES: Series[] = [
  { label: 'Tracked target speed', unit: 'px/s', value: r => r.video?.velocity_x_px_s == null || r.video?.velocity_y_px_s == null ? null : Math.hypot(r.video.velocity_x_px_s, r.video.velocity_y_px_s) },
  { label: 'Boresight error X', unit: 'px', value: r => r.video?.boresight_x_px },
  { label: 'Boresight error Y', unit: 'px', value: r => r.video?.boresight_y_px },
  { label: 'Lock state', unit: '0 / 1', value: r => r.lock_state ? 1 : 0 },
  { label: 'Candidates detected', unit: 'count', value: r => r.video?.candidates?.length },
  { label: 'Innovation magnitude', unit: 'px', value: r => r.video?.innovation_x_px == null || r.video?.innovation_y_px == null ? null : Math.hypot(r.video.innovation_x_px, r.video.innovation_y_px) },
  { label: 'ML confidence', unit: 'calibrated 0–1', value: r => r.ml?.ml_max_score },
  { label: 'Evidence score', unit: 'heuristic 0–1', value: r => r.video?.confidence },
  { label: 'Processing latency', unit: 'ms', value: r => r.processingMs },
];

function Graph({ rows, series }: { rows: Telemetry[]; series: Series }) {
  const values = rows.map(series.value);
  const numbers = values.filter((v): v is number => v != null && Number.isFinite(v));
  const low = Math.min(0, ...numbers), high = Math.max(1, ...numbers);
  const last = values.at(-1);
  const path = values.map((v, i) => {
    if (v == null || !Number.isFinite(v)) return '';
    const previous = values[i-1];
    const cmd = previous != null && Number.isFinite(previous) ? 'L' : 'M';
    const span = (rows.at(-1)?.t ?? 0) - (rows[0]?.t ?? 0);
    return `${cmd}${4 + (span > 0 ? (rows[i].t-rows[0].t)/span : 0)*232},${70-(v-low)/(high-low)*60}`;
  }).join(' ');
  return (
    <div className="rounded border border-white/10 bg-white/[0.02] p-2.5">
      <div className="flex items-baseline justify-between gap-2">
        <span className="font-mono text-[10px] uppercase tracking-[0.1em] text-star-white/45">{series.label}</span>
        <span className="font-mono text-sm text-plasma-blue">{fmt(last)}</span>
      </div>
      <div className="font-mono text-[9px] text-star-white/25">{series.unit} · range {fmt(low,1)} – {fmt(high,1)}</div>
      <svg viewBox="0 0 240 78" className="mt-1 h-20 w-full" aria-label={`${series.label} (${series.unit})`} preserveAspectRatio="none">
        <path d={path} fill="none" stroke="#38bdf8" strokeWidth="1.6" vectorEffect="non-scaling-stroke" />
      </svg>
      {!numbers.length && <p className="font-mono text-[9px] text-star-white/30">no samples — field not produced by this run</p>}
    </div>
  );
}

function Stat({ label, value, sub, tone }: { label: string; value: string; sub?: string; tone?: 'good' | 'warn' | 'muted' }) {
  const colour = tone === 'good' ? 'text-lock-green' : tone === 'warn' ? 'text-warn-amber' : tone === 'muted' ? 'text-star-white/45' : 'text-star-white/90';
  return (
    <div className="rounded border border-white/10 bg-white/[0.02] px-3 py-2">
      <div className="font-mono text-[9px] uppercase tracking-[0.14em] text-star-white/35">{label}</div>
      <div className={`mt-0.5 font-mono text-[15px] leading-tight ${colour}`}>{value}</div>
      {sub && <div className="font-mono text-[9px] leading-tight text-star-white/30">{sub}</div>}
    </div>
  );
}

/** Both canvases are copied from ONE decoded video frame in the same callback. */
export default function VideoTrackingWorkspace({ api, run }: { api: string; run: RunRecord }) {
  const video = useRef<HTMLVideoElement>(null);
  const original = useRef<HTMLCanvasElement>(null), tracked = useRef<HTMLCanvasElement>(null);
  const scene = useRef<CodexSceneHandle>(null);
  const sceneValue = useRef<VideoSceneTelemetry | null>(null);
  const rows = useRef<Telemetry[]>([]);
  const offset = useRef<number | null>(null);
  const redraw = useRef<(() => void) | null>(null);
  const pendingSeek = useRef<{ position: number; mediaTime: number } | null>(null);
  const [sample, setSample] = useState<Telemetry | null>(null);
  const [available, setAvailable] = useState(0);
  const [history, setHistory] = useState<Telemetry[]>([]);
  const [playing, setPlaying] = useState(false);
  const [error, setError] = useState('');
  const [ready, setReady] = useState(false);
  const [unmatched, setUnmatched] = useState(false);
  // Diagnostic layers stay available but subordinate: the reticle is the claim,
  // these are supporting detail the operator opts into.
  const [showTrail, setShowTrail] = useState(true);
  const [showCandidates, setShowCandidates] = useState(false);
  const layers = useRef({ trail: true, candidates: false });
  layers.current = { trail: showTrail, candidates: showCandidates };
  const width = Number(run.source.width ?? 0), height = Number(run.source.height ?? 0);
  const rotation = ((Number(run.source.rotation_deg ?? 0) % 360)+360)%360;

  useEffect(() => {
    const abort = new AbortController(); let timer: ReturnType<typeof setTimeout>;
    const poll = async () => {
      try {
        const response = await fetch(`${api}/api/runs/${run.run_id}/observations?after=${rows.current.at(-1)?.seq ?? 0}&limit=600`, { signal: abort.signal });
        if (!response.ok) throw new Error(`Observations: HTTP ${response.status}`);
        const result = await response.json() as { rows: Telemetry[]; status: string };
        rows.current.push(...result.rows);
        setAvailable(rows.current.length);
        if (video.current?.paused) redraw.current?.();
        const terminal = ['COMPLETED','STOPPED','FAILED'].includes(result.status);
        if (!terminal || result.rows.length === 600) timer = setTimeout(poll, result.rows.length === 600 ? 0 : 400);
      } catch (e) { if (!abort.signal.aborted) setError(String(e)); }
    };
    void poll();
    return () => { abort.abort(); clearTimeout(timer); };
  }, [api, run.run_id]);

  useEffect(() => {
    const player = video.current;
    if (!player) return;
    let handle = 0, lastMediaTime: number | null = null, disposed = false;
    const draw = (mediaTime: number) => {
      if (!original.current || !tracked.current || player.readyState < 2) return;
      if (offset.current === null) offset.current = mediaTime; // first decoded source frame, before controls are enabled
      const t = mediaTime-offset.current;
      const data = rows.current;
      let lo=0,hi=data.length-1;
      while(lo<=hi) { const mid=(lo+hi)>>1; if(data[mid].t<t)lo=mid+1;else hi=mid-1; }
      const possible=[data[lo],data[lo-1]].filter(Boolean);
      const row = possible.find(r => Math.abs(r.t-t)<.002) ?? null;
      const cw=player.videoWidth,ch=player.videoHeight;
      for(const canvas of [original.current,tracked.current]) {
        if(canvas.width!==cw||canvas.height!==ch){canvas.width=cw;canvas.height=ch;}
        const ctx=canvas.getContext('2d');ctx?.drawImage(player,0,0,cw,ch);
        canvas.dataset.frame = row ? String(row.seq) : '';
        canvas.dataset.mediaTime=String(mediaTime);
      }
      const ctx=tracked.current.getContext('2d');
      if(ctx&&row&&width&&height) {
        ctx.save();
        const rotated=rotation===90||rotation===270;
        ctx.scale(cw/(rotated?height:width),ch/(rotated?width:height));
        if(rotation===90)ctx.transform(0,-1,1,0,0,width);
        else if(rotation===180)ctx.transform(-1,0,0,-1,width,height);
        else if(rotation===270)ctx.transform(0,1,-1,0,height,0);
        const hair=Math.max(1,width/1100);

        // --- layer 5: rejected candidate boxes, deliberately faint ----------
        if(layers.current.candidates) {
          ctx.globalAlpha=0.3; ctx.lineWidth=hair;
          for(const c of row.video?.candidates??[]) {
            if(c.id===row.video?.selected_id) continue;   // the winner is the reticle, not a box
            ctx.strokeStyle='#eab308'; ctx.strokeRect(...c.box);
            if(c.core_box){ctx.strokeStyle='#f0abfc';ctx.strokeRect(...c.core_box);}
          }
          ctx.globalAlpha=1;
        }
        // --- layer 4: recent centroid trail, subordinate --------------------
        if(layers.current.trail) {
          const trail=data.filter(r=>r.seq<=row.seq).slice(-45);
          ctx.globalAlpha=0.35; ctx.strokeStyle='#00ff88'; ctx.lineWidth=hair;
          ctx.beginPath(); let pen=false;
          for(const r of trail) {
            if(r.u===null||r.v===null){pen=false;continue;}
            if(pen)ctx.lineTo(r.u,r.v);else ctx.moveTo(r.u,r.v);pen=true;
          }
          ctx.stroke(); ctx.globalAlpha=1;
        }
        // --- layer 3b: Kalman prediction, dim, under the reticle ------------
        if(row.video?.predicted_x!=null&&row.video?.predicted_y!=null){
          ctx.globalAlpha=0.5; ctx.strokeStyle='#00d4ff'; ctx.lineWidth=hair;
          ctx.beginPath();
          ctx.arc(row.video.predicted_x,row.video.predicted_y,Math.max(6,width/140),0,Math.PI*2);ctx.stroke();
          ctx.globalAlpha=1;
        }
        // --- layer 1+2: the tracking reticle, at the ACTUAL measured centroid.
        // Brightest element on the panel. Every value is backend state; nothing
        // here is animated, smoothed or assumed.
        if(row.u!=null&&row.v!=null){
          const st=row.video?.display_state??row.state;
          const colour=st==='TRACKING'?'#00ff88':st==='REACQUIRING'?'#ffc857':st==='LOST'?'#ff5a5a':'#9ecbff';
          const s=Math.max(26,width/22), gap=s*0.42, arm=s*0.85, lw=Math.max(2,width/560);
          ctx.strokeStyle=colour; ctx.lineWidth=lw; ctx.shadowColor=colour; ctx.shadowBlur=width/150;
          ctx.strokeRect(row.u-s/2,row.v-s/2,s,s);                       // centre box
          ctx.beginPath();                                               // crosshair arms
          ctx.moveTo(row.u-gap-arm,row.v); ctx.lineTo(row.u-gap,row.v);
          ctx.moveTo(row.u+gap,row.v);     ctx.lineTo(row.u+gap+arm,row.v);
          ctx.moveTo(row.u,row.v-gap-arm); ctx.lineTo(row.u,row.v-gap);
          ctx.moveTo(row.u,row.v+gap);     ctx.lineTo(row.u,row.v+gap+arm);
          ctx.stroke();
          ctx.globalAlpha=0.6; ctx.lineWidth=lw*0.8; ctx.beginPath();     // tracking ring
          ctx.arc(row.u,row.v,s*1.35,0,Math.PI*2); ctx.stroke(); ctx.globalAlpha=1;
          ctx.fillStyle=colour; ctx.beginPath();                          // centroid point
          ctx.arc(row.u,row.v,Math.max(2,lw*1.2),0,Math.PI*2); ctx.fill();
          ctx.shadowBlur=0;
          // Side label: state, SNR and ML confidence, all measured.
          const fs=Math.max(13,Math.round(width/46));
          ctx.font=`600 ${fs}px ui-monospace,monospace`;
          const lines=[st];
          if(row.snrDb!=null) lines.push(`${row.snrDb.toFixed(1)} dB`);
          const conf=row.ml?.ml_max_score;
          if(conf!=null) lines.push(`ML ${conf.toFixed(2)}`);
          lines.push(`${Math.round(row.u)}, ${Math.round(row.v)}`);
          const lh=Math.round(fs*1.32), pad=fs*0.4;
          const boxW=Math.max(...lines.map(l=>ctx.measureText(l).width))+pad*2;
          // Flip the label to the left of the reticle when it would leave the frame.
          const lx=row.u+s*1.5+boxW>width ? row.u-s*1.5-boxW : row.u+s*1.5;
          let ly=row.v-s*1.35;
          ctx.fillStyle='#000c'; ctx.fillRect(lx,ly-lh+pad,boxW,lh*lines.length);
          ctx.strokeStyle=colour; ctx.lineWidth=hair; ctx.strokeRect(lx,ly-lh+pad,boxW,lh*lines.length);
          for(const line of lines){ ctx.fillStyle=colour; ctx.fillText(line,lx+pad,ly); ly+=lh; }
        }
        // Frame centre, i.e. where the virtual camera is pointing.
        ctx.strokeStyle='#ffffff55';ctx.lineWidth=hair;ctx.beginPath();
        const tick=width/80;
        ctx.moveTo(width/2-tick,height/2);ctx.lineTo(width/2+tick,height/2);
        ctx.moveTo(width/2,height/2-tick);ctx.lineTo(width/2,height/2+tick);ctx.stroke();ctx.restore();
        const hud=Math.max(24,Math.round(cw/26)), hudFont=Math.max(13,Math.round(cw/52));
        ctx.fillStyle='#000b';ctx.fillRect(0,0,cw,hud);ctx.fillStyle='#fff';ctx.font=`${hudFont}px monospace`;
        const measured=row.u!=null&&row.v!=null;
        ctx.fillText(`${row.video?.display_state??row.state} | frame ${row.seq} | ${row.t.toFixed(3)} s${measured?'':' | NO CENTROID THIS FRAME'}${row.ml?` | ML ${row.ml.mode.toUpperCase()}`:''}`,hudFont*0.6,hud*0.72);
      }
      const v=row?.video;
      sceneValue.current = row&&v ? {frame:row.seq,t:row.t,targetX:v.virtual_target_x,targetY:v.virtual_target_y,gimbalX:v.virtual_gimbal_x,gimbalY:v.virtual_gimbal_y,detected:row.detected} : null;
      scene.current?.setTelemetry(sceneValue.current);
      setSample(row);setHistory(row ? data.filter(r=>r.seq<=row.seq).slice(-180) : []);setUnmatched(!row);setReady(true);
      if(!row&&!player.paused){player.pause();setPlaying(false);}
    };
    const callback: VideoFrameRequestCallback = (_now, meta) => {
      if(disposed)return;
      const target=pendingSeek.current;
      if(!player.paused||!target||Math.abs(meta.mediaTime-target.mediaTime)<.002){lastMediaTime=meta.mediaTime;draw(meta.mediaTime);}
      handle=player.requestVideoFrameCallback(callback);
    };
    // Chromium may omit a compositor callback for a paused, hidden video.
    // A completed exact seek still supplies decoded pixels. Use only the known
    // source-frame PTS of that seek, never nominal FPS or wall-clock time.
    const seeked=()=>{
      const target=pendingSeek.current;
      if(target&&player.paused&&!player.seeking&&player.readyState>=2&&Math.abs(player.currentTime-target.position)<.002){
        lastMediaTime=target.mediaTime;draw(target.mediaTime);
      }
    };
    player.addEventListener('seeked',seeked);
    if(typeof player.requestVideoFrameCallback==='function')handle=player.requestVideoFrameCallback(callback);
    else queueMicrotask(()=>setError('Frame-accurate playback requires a browser with requestVideoFrameCallback support.'));
    redraw.current=()=>{if(lastMediaTime!==null)draw(lastMediaTime);};
    return()=>{disposed=true;player.removeEventListener('seeked',seeked);player.cancelVideoFrameCallback?.(handle);redraw.current=null;};
  }, [width,height,rotation]);

  // Toggling a diagnostic layer must repaint the held frame, not wait for the
  // next decoded one, or a paused panel would not respond.
  useEffect(() => { if (video.current?.paused) redraw.current?.(); }, [showTrail, showCandidates]);

  const toggle = async () => {
    const player=video.current;if(!player)return;
    if(player.paused){pendingSeek.current=null;try{await player.play();setPlaying(true);}catch(e){setError(String(e));}}
    else{player.pause();setPlaying(false);}
  };
  const seek = (index: number) => {
    const row=rows.current[index],player=video.current;if(!row||!player||offset.current===null)return;
    player.pause();setPlaying(false);
    const mediaTime=row.t+offset.current;
    const position=mediaTime+Math.min(.001,row.dt/4);
    pendingSeek.current={position,mediaTime};
    player.currentTime=position;
  };
  const v=sample?.video;
  const m=run.metrics;
  const recovery=run.metrics?.recoveryEvents?.filter(e=>e.locked_at_s <= (sample?.t??-1)).at(-1);
  const state=v?.display_state??sample?.state??'WAITING';
  const stateTone=state==='TRACKING'?'text-lock-green border-lock-green/40 bg-lock-green/10'
    :state==='REACQUIRING'?'text-warn-amber border-warn-amber/40 bg-warn-amber/10'
      :state==='LOST'?'text-alert-red border-alert-red/40 bg-alert-red/10'
        :'text-plasma-blue border-plasma-blue/30 bg-plasma-blue/8';
  const mlMode=String(run.configuration.ml_mode ?? 'off').toUpperCase();
  const mlScore=sample?.ml?.ml_max_score;
  // Truth is never available for recorded video, so centroid accuracy has no
  // reference. Say so rather than printing a number that means something else.
  const truth=(m?.centroidErrorPx?.samples ?? 0) > 0;

  return <section className="glass-panel mb-5 rounded-xl p-4" aria-label="Video tracking workspace">
    <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h2 className="font-orbitron text-base tracking-[0.06em] text-star-white">TRACKING WORKSPACE</h2>
        <p className="mt-0.5 font-mono text-[10px] tracking-[0.1em] text-star-white/40">
          MP4 → DECODER → DETECTOR → TRACKER → VIRTUAL CAMERA → TELEMETRY
        </p>
      </div>
      <div className="flex flex-wrap items-center gap-2 font-mono text-[10px]">
        <span className={`rounded border px-2 py-1 tracking-[0.12em] ${stateTone}`}>{state}</span>
        <label className="flex items-center gap-1.5 text-star-white/45">
          <input type="checkbox" checked={showTrail} onChange={e=>setShowTrail(e.target.checked)} className="accent-plasma-blue" />
          centroid trail
        </label>
        <label className="flex items-center gap-1.5 text-star-white/45">
          <input type="checkbox" checked={showCandidates} onChange={e=>setShowCandidates(e.target.checked)} className="accent-plasma-blue" />
          candidate boxes
        </label>
      </div>
    </div>
    <p className="mb-3 font-mono text-[10px] leading-relaxed text-star-white/35">
      Source {String(run.source.source_width??width)}×{String(run.source.source_height??height)} → analysis {width}×{height} ·
      scale {fmt(Number(run.source.scale_x??1),4)}, {fmt(Number(run.source.scale_y??1),4)} ·
      uncalibrated camera · analysis-pixel measurements · virtual pointing only.
      Reticle: measured centroid. Faint cyan ring: pre-update Kalman prediction. White tick: frame centre.
    </p>
    <video ref={video} src={`${api}/api/runs/${run.run_id}/media`} crossOrigin="anonymous" preload="auto" muted playsInline className="hidden" onEnded={()=>setPlaying(false)} onError={()=>setError('This browser cannot decode the original media. Use an H.264 MP4; the original upload is retained.')} />
    {error&&<p role="alert" className="my-2 text-red-300">{error}</p>}

    {/* ---------------------------------------------- the two-panel centrepiece */}
    <div className="grid gap-4 lg:grid-cols-2">
      <figure className="m-0">
        <figcaption className="mb-1.5">
          <div className="font-orbitron text-xs tracking-[0.14em] text-star-white/85">ORIGINAL VIDEO</div>
          <div className="font-mono text-[9px] tracking-[0.1em] text-star-white/35">RAW SOURCE — PTZ BYPASSED</div>
        </figcaption>
        <canvas ref={original} className="max-h-[34rem] w-full rounded border border-white/10 bg-black object-contain" aria-label="Original video frame" />
      </figure>
      <figure className="m-0">
        <figcaption className="mb-1.5">
          <div className="font-orbitron text-xs tracking-[0.14em] text-star-white/85">TRACKED VIDEO</div>
          <div className="font-mono text-[9px] tracking-[0.1em] text-star-white/35">VIRTUAL CAMERA / TRACKING — recorded pixels are never moved</div>
        </figcaption>
        <canvas ref={tracked} className="max-h-[34rem] w-full rounded border border-lock-green/20 bg-black object-contain" aria-label="Tracked video frame" />
      </figure>
    </div>

    <div className="my-3 flex flex-wrap items-center gap-3 text-xs">
      <button disabled={!ready||!available} onClick={()=>void toggle()} className="rounded border border-cyan-400/40 px-3 py-1">{playing?'Pause':'Play'}</button>
      <button disabled={!ready||!available} onClick={()=>seek(0)} className="rounded border border-white/20 px-3 py-1">First frame</button>
      <input aria-label="Playback frame" type="range" min={1} max={Math.max(1,available)} value={sample?.seq??1} disabled={!ready||!available} onChange={e=>seek(Number(e.target.value)-1)} className="min-w-40 flex-1" />
      <span data-testid="playback-frame">Playback frame {sample?.seq??'—'} · {fmt(sample?.t,3)} s</span>
      <span>Processed {run.metrics?.frames??0} · {(run.progress*100).toFixed(1)}%</span>
    </div>
    {unmatched&&<p className="mb-2 text-xs text-amber-300">Waiting for the exact frame observation. No stale overlay or gimbal telemetry is substituted.</p>}

    {/* ------------------------------------------------- live tracking + gimbal */}
    <div className="grid gap-4 xl:grid-cols-[2.2fr_1fr]">
      <div>
        <h3 className="mb-2 font-mono text-[10px] tracking-[0.16em] text-star-white/45">LIVE TRACKING</h3>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-5">
          <Stat label="State" value={state} tone={state==='TRACKING'?'good':state==='WAITING'?'muted':'warn'} sub={`frame ${sample?.seq??'—'}`} />
          <Stat label="Detection" value={pct(m?.detectionRatePercent)} sub="frames with a detection" />
          <Stat label="Lock" value={pct(m?.lockRetentionPercent)} sub="lock retention, run total" />
          <Stat label="Target loss" value={pct(m?.postAcquisitionLossPercent)} sub="post-acquisition" />
          <Stat label="Reacquisition" value={m?.meanReacquisitionSec==null?'none':`${fmt(m.meanReacquisitionSec,3)} s`} sub={`${m?.reacquisitionTimesSec?.length??0} event(s) · max ${fmt(m?.maxReacquisitionSec,3)} s`} />
          <Stat label="Compute FPS" value={fmt(m?.processingFps,1)} sub="detector + tracker cost only" />
          <Stat label="Wall throughput" value={fmt(m?.wallThroughputFps,1)} sub={run.configuration.realtime ? 'paced to the video clock' : 'uncapped'} />
          <Stat label="Latency" value={`${fmt(m?.processingMs?.mean)} ms`} sub={`max ${fmt(m?.processingMs?.max)} ms`} />
          <Stat label="Error" value={truth?`${fmt(m?.centroidErrorPx?.rmse)} px`:'—'} tone={truth?undefined:'muted'} sub={truth?'centroid RMSE vs truth':'REFERENCE: load labels to score'} />
          <Stat label="Boresight offset" value={`${fmt(m?.boresightOffsetPx?.rmse)} px`} sub="RMSE · pointing, not accuracy" />
        </div>
        <p className="mt-2 font-mono text-[9px] leading-relaxed text-star-white/30">
          Compute FPS is detector and tracker cost. Wall throughput is the end-to-end rate and is paced by
          the video clock when the run is realtime — the two are not interchangeable. Outage and recovery
          use detector appearance events.
        </p>
      </div>
      <div>
        <h3 className="mb-2 font-mono text-[10px] tracking-[0.16em] text-star-white/45">VIRTUAL GIMBAL</h3>
        <div className="h-56 overflow-hidden rounded border border-white/10"><CodexSceneMount ref={scene} telemetryMode onReady={()=>{ scene.current?.setTelemetry(sceneValue.current); scene.current?.setPerspective('boresight'); }} /></div>
      </div>
    </div>

    {/* ------------------------------------------------------------ ML verifier */}
    <div className="my-4 rounded border border-white/10 bg-white/[0.02] p-3">
      <div className="flex flex-wrap items-center gap-2">
        <span className="font-mono text-[10px] tracking-[0.16em] text-star-white/45">ML VERIFIER</span>
        <span className={`rounded border px-2 py-0.5 font-mono text-[10px] tracking-[0.12em] ${mlMode==='OFF'?'border-white/15 bg-white/5 text-star-white/50':'border-plasma-blue/35 bg-plasma-blue/10 text-plasma-blue'}`}>{mlMode}</span>
        <span className="rounded border border-signal-gold/25 bg-signal-gold/8 px-2 py-0.5 font-mono text-[10px] tracking-[0.12em] text-signal-gold">ACTIVE: NOT PROMOTED</span>
        <span className="font-mono text-[10px] text-star-white/40">
          confidence this frame: {mlScore==null ? <em className="not-italic text-star-white/30">not available{mlMode==='OFF'?' — verifier OFF for this run':''}</em> : mlScore.toFixed(3)}
        </span>
      </div>
      <p className="mt-1.5 text-[11px] leading-relaxed text-star-white/45">
        Real-data verifier observes candidate confidence but does not control tracking. The deterministic
        detector and Kalman tracker select the target in every mode; SHADOW only records what the model
        would have chosen. ACTIVE remains refused until a verifier is promoted on held-out recordings.
      </p>
    </div>

    {/* ---------------------------------------------------------- frame detail */}
    <details className="mb-3 rounded border border-white/10 bg-white/[0.02] p-3">
      <summary className="cursor-pointer font-mono text-[10px] tracking-[0.16em] text-star-white/45">FRAME DETAIL</summary>
      <div className="mt-2 grid grid-cols-2 gap-2 font-mono text-[11px] md:grid-cols-4">
        <span>Raw state: {sample?.state??'—'}</span><span>Detected / accepted: {sample?`${sample.detected} / ${sample.accepted}`:'—'}</span>
        <span>Centroid: {fmt(sample?.u)}, {fmt(sample?.v)} px</span><span>Prediction: {fmt(v?.predicted_x)}, {fmt(v?.predicted_y)} px</span>
        <span>Velocity X/Y: {fmt(v?.velocity_x_px_s)}, {fmt(v?.velocity_y_px_s)} px/s</span><span>Innovation X/Y: {fmt(v?.innovation_x_px)}, {fmt(v?.innovation_y_px)} px</span>
        <span>Compute / preview: {fmt(sample?.processingMs)} / {fmt(v?.preview_ms)} ms</span><span>Frame compute FPS: {fmt(v?.processing_fps,1)}</span>
        <span>Source PTS: {fmt(v?.source_timestamp_s,6)} s</span><span>Total reacquisition: {fmt(v?.last_reacquisition_s,3)} s</span>
        <span>Observed outage: {fmt(recovery?.observed_outage_s,3)} s</span><span>Recovery after detection: {fmt(recovery?.recovery_after_detection_s,3)} s</span>
        <span>Evidence score: {fmt(v?.confidence)} (not probability)</span><span>Angular measurements: unavailable</span>
        <span>Candidates this frame: {v?.candidates?.length??'—'}</span><span>Reference labels: load to score error</span>
      </div>
    </details>

    <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2 xl:grid-cols-3">{SERIES.map(s=><Graph key={s.label} rows={history} series={s}/>)}</div>
  </section>;
}

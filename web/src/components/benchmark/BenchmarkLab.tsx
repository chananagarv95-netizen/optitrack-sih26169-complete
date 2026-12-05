"use client";
import { useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { motion, MotionConfig } from 'framer-motion';
import { Chip, ScanLine } from '@/components/ui/fx';
import { ControlButton } from '@/components/ui/controls';
import HelpTip from '@/components/guide/HelpTip';
import { summaryCsv } from '@/lib/fsoc-scout/metrics';
import { analysisSize, type TargetProfile } from '@/lib/fsoc-scout/analysis-size';
import { explain, readMp4Info, recordsCsv, sha256Hex, summarize, traceText, type BenchmarkMetrics, type Explanation, type FrameRecord, type Mp4Info } from '@/lib/benchmark/analysis';
import { buildReport, compareRuns, evaluatePs, FPS_TOLERANCE, parseReference, PS_SOURCE, runValues, scoreReference, type Comparable, type RunContext } from '@/lib/benchmark/compliance';
import RESULTS from '@/lib/benchmark/real-video-results.json';
import BenchmarkRunner, { type RunnerOutput, type RunnerSource } from './BenchmarkRunner';
import { PS_BEACON, type BeaconSpec } from '@/lib/benchmark/ps-benchmark';
import { Badge, CompareView, Explanations, PsTable, Section, ValuesGrid } from './BenchmarkPanels';

type Arm = { policy: 'baseline' | 'cgt'; execution: string; metrics: BenchmarkMetrics; trace_sha256: string; explanations: Explanation[]; replay?: { runs: number; identical: boolean } };
interface LibraryEntry {
  id: string; name: string; condition: string; profile: TargetProfile; labels: string[]; ground_truth: boolean; ground_truth_note: string; dataset_status: string;
  original: { filename: string; bytes: number; sha256: string };
  copy: { path: string; url: string; bytes: number; sha256: string; transcode_command: string };
  container: Omit<Mp4Info, 'frameTimes'>;
  trace: { url: string; sha256: string };
  arms: { baseline: Arm; cgt: Arm };
}
const LIBRARY = RESULTS.entries as unknown as LibraryEntry[];
const PROV = RESULTS.provenance;
const BUILD_COMMIT = process.env.NEXT_PUBLIC_VERCEL_GIT_COMMIT_SHA ?? null;
const POLICY_LABEL = { baseline: 'Baseline (hosted MP4-mode worker)', cgt: 'Adaptive Tracker (same detector + VideoTracker, adaptive policy)' } as const;
const PROFILES: [TargetProfile, string][] = [['legacy', 'Grayscale beacon (PS benchmark spot)'], ['green_laser', 'Green laser — recorded'], ['green_live', 'Green light — live'], ['flashlight', 'Flashlight / bright spot'], ['red_live', 'Red light — experimental']];

const f = (v: number | null | undefined, d = 2) => v === null || v === undefined || !Number.isFinite(v) ? '—' : v.toFixed(d);
const hex = async (blob: Blob) => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', await blob.arrayBuffer())), b => b.toString(16).padStart(2, '0')).join('');
function download(name: string, text: string, type: string) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = document.createElement('a'); a.href = url; a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
const container = (i: Mp4Info) => { const { frameTimes: _omit, ...rest } = i; void _omit; return rest; };

type Picked = { kind: 'library'; entry: LibraryEntry } | { kind: 'upload'; file: File };
type Loaded = { picked: Picked; sha256: string | null; bytes: number; manifestMatch: boolean | null; name: string; file: string };

export default function BenchmarkLab() {
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [source, setSource] = useState<RunnerSource | null>(null);
  const [busy, setBusy] = useState(false), [loadError, setLoadError] = useState('');
  const [profile, setProfile] = useState<TargetProfile>('legacy');
  const [policy, setPolicy] = useState<'baseline' | 'cgt'>('cgt');   // Dark-Horse by default here (measured better on all three real recordings); Baseline one click away
  const [clean, setClean] = useState(false);
  const [beacon, setBeacon] = useState<BeaconSpec>(PS_BEACON);   // PS rows 9-10, video pixels
  const [command, setCommand] = useState<{ nonce: number } | null>(null);
  const [current, setCurrent] = useState<RunContext | null>(null);
  const [runs, setRuns] = useState<RunContext[]>([]);
  const [refError, setRefError] = useState('');
  const [cmp, setCmp] = useState<[string, string]>([`lib:${LIBRARY[0].id}:baseline`, `lib:${LIBRARY[0].id}:cgt`]);
  const records = useRef(new Map<string, FrameRecord[]>()), runsRef = useRef<RunContext[]>([]), loadedRef = useRef<Loaded | null>(null);
  const abQueue = useRef<('baseline' | 'cgt')[]>([]), urlRef = useRef<string | null>(null), nonce = useRef(0);
  const go = () => setCommand({ nonce: ++nonce.current });

  async function open(picked: Picked, run: boolean) {
    const same = loaded && (picked.kind === 'library' ? loaded.picked.kind === 'library' && loaded.picked.entry.id === picked.entry.id : loaded.picked.kind === 'upload' && loaded.picked.file === picked.file);
    if (same) { if (run) go(); return; }
    setBusy(true); setLoadError(''); setCurrent(null);
    try {
      const blob = picked.kind === 'library' ? await (await fetch(picked.entry.copy.url)).blob() : picked.file;
      const info = await readMp4Info(blob);
      const sha256 = blob.size <= 512 * 2 ** 20 ? await hex(blob) : null;
      const next: Loaded = picked.kind === 'library'
        ? { picked, sha256, bytes: blob.size, manifestMatch: sha256 === picked.entry.copy.sha256, name: picked.entry.name, file: picked.entry.copy.path }
        : { picked, sha256, bytes: blob.size, manifestMatch: null, name: picked.file.name, file: picked.file.name };
      if (urlRef.current) URL.revokeObjectURL(urlRef.current);
      urlRef.current = URL.createObjectURL(blob);
      loadedRef.current = next; setLoaded(next);
      if (picked.kind === 'library') setProfile(picked.entry.profile);
      setSource({ key: `${picked.kind}:${picked.kind === 'library' ? picked.entry.id : `${picked.file.name}:${picked.file.size}:${picked.file.lastModified}`}`, url: urlRef.current, name: next.name, info });
      if (run) go();
    } catch (e) { setLoadError(e instanceof Error ? e.message : String(e)); }
    finally { setBusy(false); }
  }

  async function replayOf(ctx: RunContext, recs: FrameRecord[]): Promise<RunContext['replay']> {
    if (!ctx.complete) return { status: 'NOT RUN', detail: 'run incomplete' };
    const parts: string[] = []; let status: RunContext['replay']['status'] = 'NOT RUN';
    const prev = runsRef.current.find(r => r.complete && r.source.sha256 === ctx.source.sha256 && r.source.bytes === ctx.source.bytes && r.profile === ctx.profile && r.policy === ctx.policy);
    if (prev) {
      const old = records.current.get(prev.runId) ?? [];
      const diff = recs.filter((r, i) => traceText([r]) !== traceText([old[i] ?? r]) || !old[i]).length;
      status = prev.traceSha256 === ctx.traceSha256 ? 'IDENTICAL' : 'DIFFERENT';
      parts.push(status === 'IDENTICAL' ? `bit-identical decision trace to run ${prev.runId} in this browser` : `${diff}/${recs.length} frames differ from run ${prev.runId}`);
    }
    const lib = loadedRef.current?.picked.kind === 'library' ? loadedRef.current.picked.entry : null;
    if (lib && ctx.profile === lib.profile && ctx.source.manifestMatch) {
      const stored = lib.arms[ctx.policy];
      if (stored.trace_sha256 === ctx.traceSha256) { parts.push('bit-identical to the stored offline reference trace'); if (status === 'NOT RUN') status = 'IDENTICAL'; }
      else {
        let agree = '';
        if (ctx.policy === 'baseline') {
          const t = await (await fetch(lib.trace.url)).json() as { frames: (string | number | null)[][] };
          const both = recs.filter((r, i) => t.frames[i] && r.detected && t.frames[i][4] === 1);
          const d = both.map(r => Math.hypot((r.u ?? 0) - Number(t.frames[r.i][6]), (r.v ?? 0) - Number(t.frames[r.i][7])));
          const st = recs.filter((r, i) => t.frames[i]?.[3] === r.display).length, det = recs.filter((r, i) => t.frames[i]?.[4] === +r.detected).length;
          agree = `state agreement ${f(100 * st / recs.length, 1)}%, detection agreement ${f(100 * det / recs.length, 1)}%, centroid Δ mean ${f(d.reduce((a, b) => a + b, 0) / Math.max(1, d.length), 3)} px (analysis px); `;
        }
        const s = stored.metrics, m = ctx.metrics;
        const ok = Math.abs((m.detectionRatePercent ?? 0) - (s.detectionRatePercent ?? 0)) <= 1 && Math.abs((m.lockRetentionPercent ?? 0) - (s.lockRetentionPercent ?? 0)) <= 2 && Math.abs(m.lossEvents - s.lossEvents) <= 2 && (m.acquisitionTimeSec === null) === (s.acquisitionTimeSec === null) && Math.abs((m.acquisitionTimeSec ?? 0) - (s.acquisitionTimeSec ?? 0)) <= .1;
        parts.push(`vs stored offline reference (ffmpeg decoder, so bit-identity is not expected): ${agree}detection ${f(m.detectionRatePercent, 1)}% vs ${f(s.detectionRatePercent, 1)}%, lock retention ${f(m.lockRetentionPercent, 1)}% vs ${f(s.lockRetentionPercent, 1)}%, loss events ${m.lossEvents} vs ${s.lossEvents} → ${ok ? 'CONSISTENT' : 'DIFFERENT'} (tolerance: detection ±1 pp, retention ±2 pp, loss events ±2, acquisition ±0.1 s)`);
        if (status === 'NOT RUN') status = ok ? 'CONSISTENT' : 'DIFFERENT';
      }
    }
    return { status, detail: parts.join('; ') || 'No earlier run of this exact video, profile and policy — press REPLAY to re-run and compare.' };
  }

  async function finished(out: RunnerOutput) {
    const l = loadedRef.current, src = source;
    if (!l || !src) return;
    const metrics = summarize(out.records, out.wallSeconds);
    const traceSha256 = await sha256Hex(traceText(out.records));
    const lib = l.picked.kind === 'library' ? l.picked.entry : null;
    const createdAt = new Date().toISOString();
    const ctx: RunContext = {
      runId: `bm-${createdAt.replace(/\D/g, '').slice(0, 14)}-${traceSha256.slice(0, 8)}`, createdAt,
      source: { kind: l.picked.kind, name: l.name, file: l.file, sha256: l.sha256, bytes: l.bytes, labels: lib ? lib.labels : ['USER_SUPPLIED_MP4', 'NO_GROUND_TRUTH'], groundTruth: false, condition: lib?.condition, manifestMatch: l.manifestMatch },
      container: container(src.info), profile: out.profile, analysis: out.analysis, policy: out.policy, inputDigest: out.inputDigest, beacon: out.beacon,
      execution: out.beacon ? `Browser worker · ps.worker.ts → PsBenchmarkTracker (PS benchmark path, ${out.analysis.join('×')}, beacon ${out.beacon.shape} ${out.beacon.sizePx} px, policy ${out.policy === 'cgt' ? 'adaptive' : out.policy})`
        : out.policy === 'cgt' ? "Browser worker · cgt.worker.ts → PolicyFrameTracker (VideoTracker, adaptive policy)" : 'Browser worker · tracking.worker.ts → BrowserFrameTracker (hosted MP4-mode path)',
      decode: 'browser video decoder, one frame-exact seek per frame (every frame analysed, none skipped)', frameSync: out.frameSync,
      build: { commit: BUILD_COMMIT, referenceCommit: PROV.git_commit }, metrics, explanations: explain(metrics, out.records, false),
      traceSha256, complete: out.complete, replay: { status: 'NOT RUN', detail: '' }, reference: null,
    };
    ctx.replay = await replayOf(ctx, out.records);
    records.current.set(ctx.runId, out.records);
    setCurrent(ctx);
    if (out.complete) {
      runsRef.current = [ctx, ...runsRef.current].slice(0, 10); setRuns(runsRef.current);
      const next = abQueue.current.shift();
      if (next) { setPolicy(next); go(); }
      else if (runsRef.current[1] && runsRef.current[1].source.sha256 === ctx.source.sha256 && runsRef.current[1].policy !== ctx.policy) setCmp([`run:${runsRef.current[1].runId}`, `run:${ctx.runId}`]);
    }
  }

  async function loadReference(file: File) {
    setRefError('');
    if (!current) return;
    try {
      const refs = parseReference(await file.text());
      const score = scoreReference(records.current.get(current.runId) ?? [], refs);
      const ctx: RunContext = { ...current, reference: { ...score, file: file.name }, source: { ...current.source, groundTruth: score.centroid_error_px.samples > 0, labels: [...current.source.labels.filter(x => x !== 'NO_GROUND_TRUTH'), 'REFERENCE_LOADED_EVALUATION_ONLY'] } };
      setCurrent(ctx); runsRef.current = runsRef.current.map(r => r.runId === ctx.runId ? ctx : r); setRuns(runsRef.current);
    } catch (e) { setRefError(e instanceof Error ? e.message : String(e)); }
  }

  function report(ctx: RunContext) {
    const { markdown, json } = buildReport(ctx);
    const base = `optitrack-benchmark-${ctx.source.name.replace(/[^\w.-]+/g, '_')}-${ctx.runId}`;
    download(`${base}.md`, markdown, 'text/markdown');
    setTimeout(() => download(`${base}.json`, JSON.stringify(json, null, 2), 'application/json'), 300);
  }

  const comparables = useMemo(() => {
    const out = new Map<string, Comparable>();
    for (const e of LIBRARY) for (const p of ['baseline', 'cgt'] as const)
      out.set(`lib:${e.id}:${p}`, { label: `${e.name} · ${p === 'cgt' ? 'Adaptive' : 'Baseline'} (stored)`, recording: e.id, profile: e.profile, policy: p, execution: 'offline ffmpeg decode', fps: e.container.fps, groundTruth: e.ground_truth, condition: e.condition, metrics: e.arms[p].metrics });
    for (const r of runs) out.set(`run:${r.runId}`, { label: `${r.source.name} · ${r.policy === 'cgt' ? 'Adaptive' : 'Baseline'} (this browser, ${r.createdAt.slice(11, 19)})`, recording: LIBRARY.find(e => e.copy.sha256 === r.source.sha256)?.id ?? r.source.sha256 ?? r.source.file, profile: r.profile, policy: r.policy, execution: 'browser decode', fps: r.container.fps, groundTruth: r.source.groundTruth, condition: r.source.condition, metrics: r.metrics });
    return out;
  }, [runs]);
  const [ca, cb] = [comparables.get(cmp[0]), comparables.get(cmp[1])];

  const info = source?.info;
  const validation = info && loaded ? [
    { k: 'Container', v: `MP4 · ${info.codec}${info.bFrames ? ' · B-frames' : ''}`, s: /^(avc|hvc|hev|av01|vp09)/.test(info.codec) ? 'PASS' : 'NOT VERIFIED', n: info.codec.startsWith('h') ? 'HEVC decodes only where the browser supports it.' : 'Read from the moov sample tables.' },
    { k: 'Resolution', v: `${info.width} × ${info.height}`, s: 'PASS', n: profile === 'legacy' ? 'PS benchmark path: analysed at the native video raster (integer box factor only above 4.19 MP); beacon size and errors are in these video px.' : `Analysed at ${analysisSize(profile).join('×')} (resized to 4:3, same as MP4 mode); centroids are mapped back to these source px.` },
    { k: 'Frame rate vs 30 FPS target', v: `${f(info.fps, 3)} FPS`, s: Math.abs(info.fps - 30) <= FPS_TOLERANCE ? 'PASS' : 'FAIL', n: `B2-01 "around 30 FPS" read as ±${FPS_TOLERANCE} FPS. Off-target video still runs; time-based metrics stay valid.` },
    { k: 'Frame count', v: `${info.frameCount}`, s: 'PASS', n: 'Every one of these frames is analysed.' },
    { k: 'Duration', v: `${f(info.durationSec, 3)} s`, s: info.durationSec <= 600 ? 'PASS' : 'FAIL', n: 'Limit 600 s.' },
    { k: 'Frame timing', v: info.variableFrameRate ? `VARIABLE (${f(info.minIntervalSec * 1000, 2)}–${f(info.maxIntervalSec * 1000, 2)} ms)` : `constant ${f(info.minIntervalSec * 1000, 3)} ms`, s: 'PASS', n: 'Tracker dt uses each frame’s own container timestamp, never frame ÷ nominal FPS.' },
    { k: 'Rotation metadata', v: `${info.rotationDeg}°`, s: info.rotationDeg === 0 ? 'PASS' : 'NOT VERIFIED', n: info.rotationDeg === 0 ? 'None.' : 'Browser displays rotated; coordinates follow the displayed frame.' },
    { k: 'File identity', v: loaded.sha256 ? `SHA-256 ${loaded.sha256.slice(0, 16)}… · ${(loaded.bytes / 2 ** 20).toFixed(2)} MB` : `${(loaded.bytes / 2 ** 20).toFixed(1)} MB (not hashed > 512 MB)`, s: loaded.manifestMatch === false ? 'FAIL' : 'PASS', n: loaded.manifestMatch === null ? 'User-supplied file.' : loaded.manifestMatch ? 'Matches the library manifest byte-for-byte.' : 'Does NOT match the library manifest.' },
    { k: 'Reference labels', v: loaded.picked.kind === 'library' ? 'Real recording — load labels to score error' : 'load a reference file to score error', s: 'NOT VERIFIED', n: 'Tracking error is scored once a reference is loaded after the run (evaluation only).' },
  ] as const : null;

  const ps = current ? evaluatePs(current) : null;
  const steps = [['1', 'SELECT VIDEO', !!loaded], ['2', 'VALIDATE', !!info], ['3', 'RUN OPTITRACK', !!current?.complete], ['4', 'METRICS', !!current], ['5', 'PS COMPLIANCE', !!current], ['6', 'REPORT', !!current?.complete]] as const;

  const runner = <BenchmarkRunner source={source} profile={profile} policy={policy} beacon={beacon} clean={clean} command={command} onFinish={out => void finished(out)} onReset={() => setCurrent(null)} />;

  if (clean) return <section className="relative z-10 mx-auto max-w-[1600px] p-4 text-star-white">
    {runner}
    <button type="button" onClick={() => setClean(false)} className="fixed bottom-3 right-3 z-50 rounded border border-white/15 bg-black/70 px-2 py-1 font-mono text-[10px] text-star-white/50 hover:text-star-white">SHOW CONTROLS</button>
  </section>;

  const activeStep = steps.findIndex(x => !x[2]);
  return <MotionConfig reducedMotion="user"><section className="relative z-10 mx-auto max-w-[1500px] space-y-4 p-4 text-star-white sm:p-6">
    <header className="flex flex-wrap items-end justify-between gap-3">
      <div className="min-w-0">
        <p className="font-mono text-[10px] tracking-[0.2em] text-cyan-300/70">SIH26169 · BENCHMARK PERFORMANCE-2<HelpTip term="BENCHMARK" /></p>
        <h1 className="font-orbitron text-2xl tracking-wide">Benchmark Lab · PS BENCHMARK</h1>
      </div>
      <div className="flex flex-wrap gap-2">
        <ControlButton size="sm" onClick={() => setClean(true)} disabled={!source}>Hide controls (clean recording)</ControlButton>
        <Link href="/dashboard" className="rounded border border-white/10 px-2.5 py-1.5 text-[11px] text-slate-300 transition-[background-color,border-color,box-shadow] hover:border-cyan-300/30 hover:bg-white/5 hover:shadow-[0_0_14px_-4px_rgba(103,232,249,0.55)] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-cyan-300/70">Mission Control →</Link>
      </div>
    </header>
    <ScanLine />
    <div className="relative overflow-hidden rounded-xl border border-signal-gold/30 bg-gradient-to-r from-signal-gold/[0.09] to-signal-gold/[0.03] p-4">
      <span aria-hidden className="absolute inset-y-0 left-0 w-1 bg-signal-gold/60" />
      <p className="text-[15px] text-star-white"><b>This system bypasses the live PTZ camera and processes the supplied benchmark MP4 directly.</b> Every frame of the file is decoded, detected, tracked and logged in this browser; nothing is uploaded.</p>
      <div className="mt-2 flex flex-wrap gap-2">
        {['PTZ BYPASSED', 'CONTROL INPUT: OBSERVATION ONLY', 'GROUND TRUTH: EVALUATION ONLY', 'EVERY FRAME ANALYSED'].map(t => <Chip key={t} tone="muted" className="bg-black/40 text-star-white/75">{t}</Chip>)}
      </div>
    </div>
    <ol aria-label="PS BENCHMARK steps" className="grid grid-cols-2 gap-1.5 font-mono text-[10px] tracking-[0.12em] sm:grid-cols-3 lg:grid-cols-6">
      {steps.map(([n, label, done], i) => <li key={n} aria-current={i === activeStep ? 'step' : undefined} className={`relative overflow-hidden rounded-lg border px-2.5 py-2 transition-colors duration-300 ${done ? 'border-lock-green/40 text-lock-green' : i === activeStep ? 'border-cyan-300/45 text-cyan-100' : 'border-white/10 text-star-white/40'}`}>
        {i === activeStep && <motion.span layoutId="bench-step" aria-hidden className="absolute inset-0 bg-cyan-300/[0.07]" transition={{ type: 'spring', stiffness: 380, damping: 36 }} />}
        <motion.span aria-hidden className="absolute inset-x-0 bottom-0 h-0.5 origin-left bg-lock-green/80" initial={false} animate={{ scaleX: done ? 1 : 0 }} transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }} />
        <span className="relative flex items-center gap-2">
          <span className={`grid h-5 w-5 shrink-0 place-items-center rounded-full border text-[10px] transition-colors duration-300 ${done ? 'border-lock-green/60 bg-lock-green/15' : i === activeStep ? 'border-cyan-300/60 bg-cyan-300/10' : 'border-white/15'}`}>{n}</span>
          <span className="min-w-0 truncate">{label}</span>
          {i < steps.length - 1 && <span aria-hidden className="ml-auto hidden text-star-white/25 lg:inline">→</span>}
        </span>
      </li>)}
    </ol>

    <Section step="1 ·" title="SELECT VIDEO — REAL BEACON TEST LIBRARY or your MP4" tour="bench-library">
      <div className="grid gap-4 xl:grid-cols-[1fr_320px]">
        <div className="grid gap-3 lg:grid-cols-3">
          {LIBRARY.map(e => <article key={e.id} className={`group relative flex min-w-0 flex-col overflow-hidden rounded-lg border p-3 transition-[border-color,box-shadow,transform] duration-200 hover:-translate-y-0.5 hover:border-cyan-300/35 hover:shadow-[0_14px_32px_-20px_rgba(103,232,249,0.7)] ${loaded?.picked.kind === 'library' && loaded.picked.entry.id === e.id ? 'border-cyan-300/50 bg-cyan-300/[0.05] shadow-[0_0_26px_-12px_rgba(103,232,249,0.8)]' : 'border-white/10 bg-gradient-to-b from-white/[0.04] to-white/[0.01]'}`}>
            <span aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-cyan-300/60 to-transparent opacity-40 transition-opacity group-hover:opacity-100" />
            <h3 className="text-sm text-star-white">{e.name}</h3>
            <p className="mt-1 text-[11px] leading-snug text-star-white/55">{e.condition}</p>
            <dl className="mt-2 grid grid-cols-2 gap-x-2 gap-y-0.5 font-mono text-[10px] text-star-white/60">
              <dt>SOURCE</dt><dd className="truncate" title={e.original.filename}>real phone · {e.original.filename}</dd>
              <dt>RESOLUTION</dt><dd>{e.container.width}×{e.container.height}</dd>
              <dt>FPS</dt><dd className={Math.abs(e.container.fps - 30) <= FPS_TOLERANCE ? '' : 'text-warn-amber'}>{f(e.container.fps, 3)}</dd>
              <dt>DURATION</dt><dd>{f(e.container.durationSec, 2)} s</dd>
              <dt>FRAMES</dt><dd>{e.container.frameCount}</dd>
              <dt>REFERENCE</dt><dd className="text-plasma-blue">{e.ground_truth ? 'LABELLED' : 'LOAD TO SCORE'}</dd>
            </dl>
            <div className="mt-1.5 flex flex-wrap gap-1">{e.labels.map(l => <span key={l} className="rounded border border-white/15 px-1.5 py-0.5 font-mono text-[9px] text-star-white/60">{l === 'NO_GROUND_TRUTH' ? 'REFERENCE ON LOAD' : l}</span>)}</div>
            <p className="mt-2 font-mono text-[10px] text-star-white/45">STORED (MEASURED, offline): baseline lock {f(e.arms.baseline.metrics.lockRetentionPercent, 1)}% · Adaptive {f(e.arms.cgt.metrics.lockRetentionPercent, 1)}%</p>
            <div aria-hidden className="mt-1.5 space-y-1">
              {(['baseline', 'cgt'] as const).map(p => <div key={p} className="h-1 overflow-hidden rounded-full bg-white/[0.06]"><div className={`h-full rounded-full ${p === 'cgt' ? 'bg-cyan-300/80' : 'bg-star-white/35'}`} style={{ width: `${Math.max(0, Math.min(100, e.arms[p].metrics.lockRetentionPercent ?? 0))}%` }} /></div>)}
            </div>
            <div className="mt-auto flex flex-wrap gap-1.5 pt-2">
              <ControlButton size="sm" variant="primary" disabled={busy} onClick={() => void open({ kind: 'library', entry: e }, true)}>RUN</ControlButton>
              <ControlButton size="sm" disabled={busy} title="Re-run deterministically and compare with the stored result" onClick={() => void open({ kind: 'library', entry: e }, true)}>REPLAY</ControlButton>
              <ControlButton size="sm" onClick={() => setCmp([`lib:${e.id}:baseline`, `lib:${e.id}:cgt`])}>COMPARE</ControlButton>
              <ControlButton size="sm" onClick={() => download(`${e.id}.json`, JSON.stringify(e, null, 2), 'application/json')}>JSON</ControlButton>
              <ControlButton size="sm" onClick={() => download(`${e.id}.csv`, summaryCsv({ id: e.id, labels: e.labels.join(' '), baseline: e.arms.baseline.metrics, cgt: e.arms.cgt.metrics }), 'text/csv')}>CSV</ControlButton>
            </div>
          </article>)}
        </div>
        <div className="min-w-0 space-y-3 rounded-lg border border-white/10 bg-gradient-to-b from-white/[0.04] to-white/[0.01] p-3 text-sm">
          <label className="block">Benchmark MP4 (from the evaluator)
            <input aria-label="Benchmark MP4 file" type="file" accept="video/mp4,video/quicktime,.mp4,.mov" disabled={busy} className="mt-1.5 block w-full text-xs"
              onChange={e => { const file = e.target.files?.[0]; if (file) { setProfile('legacy'); void open({ kind: 'upload', file }, false); } }} />
          </label>
          <label className="block">Target profile
            <select aria-label="Target profile" value={profile} onChange={e => setProfile(e.target.value as TargetProfile)} className="mt-1 block w-full rounded border border-white/10 bg-slate-900 p-2 text-xs focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-cyan-300/70">
              {PROFILES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </select>
          </label>
          <label className="block">Tracker<HelpTip term="CGT" />
            <select aria-label="Tracker policy" value={policy} onChange={e => setPolicy(e.target.value as 'baseline' | 'cgt')} className="mt-1 block w-full rounded border border-white/10 bg-slate-900 p-2 text-xs focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-cyan-300/70">
              {(['baseline', 'cgt'] as const).map(p => <option key={p} value={p}>{POLICY_LABEL[p]}</option>)}
            </select>
          </label>
          {profile === 'legacy' && <div className="grid grid-cols-2 gap-2">
            <label className="block">Beacon shape
              <select aria-label="Beacon shape" value={beacon.shape} onChange={e => setBeacon(b => ({ ...b, shape: e.target.value as BeaconSpec['shape'] }))} className="mt-1 block w-full rounded border border-white/10 bg-slate-900 p-2 text-xs focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-cyan-300/70">
                <option value="square">Square (PS default)</option><option value="circle">Circle</option>
              </select>
            </label>
            <label className="block">Beacon size (video px)
              <input aria-label="Beacon size in video pixels" type="number" min={5} max={20} step={1} value={beacon.sizePx} onChange={e => { const v = Math.round(Number(e.target.value)); if (v >= 5 && v <= 20) setBeacon(b => ({ ...b, sizePx: v })); }} className="mt-1 block w-full rounded border border-white/10 bg-slate-900 p-2 text-xs focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-cyan-300/70" />
            </label>
          </div>}
          <ControlButton className="w-full" disabled={!source || busy} onClick={() => { abQueue.current = ['cgt']; setPolicy('baseline'); go(); }}>Run A/B on this video (Baseline → Adaptive)</ControlButton>
          {busy && <p className="font-mono text-[10px] text-cyan-300">Loading and hashing the file…</p>}
          {loadError && <p role="alert" className="rounded border border-alert-red/40 p-2 text-[12px] text-red-200">{loadError}</p>}
          <p className="text-[11px] text-star-white/45">Grayscale beacon is the default for evaluator footage (white spot on a noisy screen); library videos use the green-laser profile they were recorded with.</p>
        </div>
      </div>
    </Section>

    <Section step="2 ·" title="VALIDATE METADATA" aside={info && <span className="font-mono text-[10px] text-star-white/45">read from the file itself (MEASURED)</span>}>
      {validation ? <div className="overflow-x-auto rounded-lg border border-white/[0.06]"><table className="w-full min-w-[640px] text-left text-[12px]"><tbody>{validation.map(r => <tr key={r.k} className="border-b border-white/5 transition-colors last:border-b-0 hover:bg-cyan-300/[0.035]">
        <td className="w-48 bg-white/[0.02] px-2 py-1.5 font-mono text-[10px] tracking-[0.12em] text-star-white/50">{r.k.toUpperCase()}</td><td className="px-2 py-1.5 font-mono tabular-nums">{r.v}</td><td className="w-40 py-1.5"><Badge status={r.s} /></td><td className="py-1.5 pr-2 text-[11px] text-star-white/45">{r.n}</td>
      </tr>)}</tbody></table></div> : <p className="text-sm text-star-white/45">Pick a library recording or choose an MP4.</p>}
    </Section>

    <Section step="3 ·" title="RUN OPTITRACK — RAW VIDEO | TRACKED VIDEO" tour="bench-runner">{runner}</Section>

    {current && <>
      <Section step="4 ·" title={`METRICS${current.complete ? '' : ' (partial — paused)'}`} aside={<span className="font-mono text-[10px] text-star-white/45">{current.runId}</span>}>
        <ValuesGrid values={runValues(current)} />
        <h3 className="mb-2 mt-4 font-mono text-[10px] tracking-[0.16em] text-star-white/50">FAILURE EXPLANATION — from the tracker&apos;s own reason codes</h3>
        <Explanations items={current.explanations} />
      </Section>
      <Section step="5 ·" title="PS COMPLIANCE" tour="bench-compliance" aside={<span className="font-mono text-[10px] text-star-white/40">requirements verbatim from {PS_SOURCE.split(' ')[0]}</span>}>
        <PsTable rows={ps!} />
        <p className="mt-2 text-[11px] text-star-white/40">PASS only where a measured value meets the stated threshold. Pixel units are source-video pixels; no degree calibration exists for recordings. INFEASIBLE UNDER ASSUMPTIONS names its assumption.</p>
      </Section>
      <Section step="6 ·" title="REPORT & EVIDENCE" tour="bench-report">
        <div className="flex flex-wrap items-center gap-2">
          <ControlButton variant="primary" onClick={() => report(current)} className="shadow-[0_0_18px_-6px_rgba(103,232,249,0.7)] hover:shadow-[0_0_22px_-4px_rgba(103,232,249,0.8)]">Generate Report (Markdown + JSON)</ControlButton>
          <ControlButton onClick={() => download(`${current.runId}.frames.csv`, recordsCsv(records.current.get(current.runId) ?? []), 'text/csv')}>Per-frame CSV</ControlButton>
          <ControlButton disabled={!current.complete} onClick={() => go()}>REPLAY this video</ControlButton>
          <label className="cursor-pointer rounded border border-white/10 px-3 py-1.5 text-xs text-slate-300 transition-colors hover:border-white/20 hover:bg-white/5">Load ground-truth reference (evaluation only)
            <input type="file" accept=".json,.csv,application/json,text/csv" className="hidden" disabled={!current.complete} onChange={e => { const file = e.target.files?.[0]; if (file) void loadReference(file); }} />
          </label>
        </div>
        {refError && <p role="alert" className="mt-2 text-[12px] text-red-200">{refError}</p>}
        <div className="mt-3 rounded-lg border border-white/10 bg-white/[0.02] p-3 text-[12px] [overflow-wrap:anywhere]">
          <span className="font-mono text-[10px] tracking-[0.14em] text-star-white/50">REPLAY<HelpTip term="REPLAY" /></span>{' '}
          <span className={current.replay.status === 'IDENTICAL' ? 'text-lock-green' : current.replay.status === 'DIFFERENT' ? 'text-alert-red' : 'text-signal-gold'}>{current.replay.status}</span>
          <span className="text-star-white/60"> — {current.replay.detail}</span>
          <div className="mt-1 font-mono text-[10px] text-star-white/40">trace SHA-256 {current.traceSha256}</div>
        </div>
        <p className="mt-2 text-[11px] text-star-white/40">Reference: rows of frame_index (zero-based), x, y in source-video px, optional visible — JSON array, {'{frames:[…]}'} or CSV. It is applied to the finished per-frame log only; it never reaches the tracker.</p>
      </Section>
    </>}

    <Section title="COMPARE" aside={<span className="font-mono text-[10px] text-star-white/40">library (stored) and this session&apos;s runs</span>}>
      <div className="mb-3 flex flex-wrap gap-2 text-xs">
        {[0, 1].map(k => <select key={k} aria-label={`Compare ${k ? 'B' : 'A'}`} value={cmp[k]} onChange={e => setCmp(c => (k ? [c[0], e.target.value] : [e.target.value, c[1]]) as [string, string])} className="max-w-full min-w-0 rounded border border-white/10 bg-slate-900 p-2 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-cyan-300/70">
          {[...comparables].map(([key, c]) => <option key={key} value={key}>{k ? 'B' : 'A'}: {c.label}</option>)}
        </select>)}
      </div>
      {ca && cb && <CompareView result={compareRuns(ca, cb)} a={ca.label} b={cb.label} />}
    </Section>

    <Section title="BASELINE vs ADAPTIVE TRACKER — same real frames" aside={<span className="font-mono text-[10px] text-lock-green/70">MEASURED · offline, identical frames and detector; only the VideoTracker policy differs</span>}>
      <div className="overflow-x-auto rounded-lg border border-white/[0.06]"><table className="w-full min-w-[760px] text-left text-[12px] tabular-nums [&_td]:pr-2 [&_th]:pr-2">
        <thead className="bg-white/[0.035] font-mono text-[9px] tracking-[0.14em] text-star-white/45"><tr className="border-b border-white/10"><th className="py-1.5 pl-2">RECORDING</th><th>ARM</th><th>ACQUISITION</th><th>LOSS EVENTS</th><th>MAX REACQ.</th><th>POST-LOCK LOSS</th><th>LOCK RETENTION</th><th>CORE FPS</th><th>REPLAY</th></tr></thead>
        <tbody>{LIBRARY.flatMap(e => (['baseline', 'cgt'] as const).map(p => { const m = e.arms[p].metrics; return <tr key={e.id + p} className="border-b border-white/5 transition-colors hover:bg-cyan-300/[0.035]">
          <td className="py-1.5 pl-2 text-star-white/75">{p === 'baseline' ? e.name : ''}</td><td className={p === 'cgt' ? 'text-cyan-200' : 'text-star-white/70'}>{p === 'cgt' ? 'Adaptive Tracker' : 'Baseline'}</td>
          <td>{m.acquisitionTimeSec === null ? 'never' : `${f(m.acquisitionTimeSec, 3)} s`}</td><td>{m.lossEvents}{m.pendingLoss ? ' (1 open)' : ''}</td><td>{m.maxReacquisitionSec === null ? '—' : `${f(m.maxReacquisitionSec, 3)} s`}</td>
          <td>{m.postAcquisitionLossPercent === null ? '—' : `${f(m.postAcquisitionLossPercent, 2)}%`}</td><td>{f(m.lockRetentionPercent, 1)}%</td><td>{f(m.processingFps, 0)}</td>
          <td className="font-mono text-[10px] text-star-white/50">{e.arms[p].replay ? (e.arms[p].replay!.identical ? '2 runs identical' : 'DIFFERED') : '—'}</td>
        </tr>; }))}</tbody>
      </table></div>
      <p className="mt-2 text-[11px] text-star-white/45">All three are scored on lock, continuity, reacquisition and speed; tracking error is added when reference labels are loaded. The browser can run either arm on any video (Tracker selector, or “Run A/B”). The A/B with ground truth runs on the virtual engine in <Link href="/dashboard?mode=adaptive_ab" className="text-cyan-300 hover:underline">Mission Control → Adaptive A/B</Link>.</p>
    </Section>

    <footer className="rounded-xl border border-white/5 p-4 font-mono text-[10px] leading-relaxed text-star-white/40 [overflow-wrap:anywhere]">
      STORED RESULTS · {PROV.command} · commit {PROV.git_commit?.slice(0, 12)} · {RESULTS.generated_at} · {PROV.node} · {PROV.ffmpeg.split(' Copyright')[0]} · {PROV.cpu}<br />
      {PROV.analysis.tracker} · {PROV.analysis.downscale} · {PROV.analysis.timestamps}<br />
      {PROV.sealed_heldout} Library copies: public/benchmark (manifest.json records the transcode command and ffprobe of original and copy).
    </footer>
  </section></MotionConfig>;
}

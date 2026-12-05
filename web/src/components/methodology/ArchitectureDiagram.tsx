'use client';

/**
 * Interactive architecture console (Methodology hero): the closed loop from camera input to pan/tilt with the
 * parallel services beside it. Inline SVG, scales to phone width.
 *
 *  - Illustrative data-flow pulses (CSS stroke-dash, paused off-screen, hidden under prefers-reduced-motion).
 *  - Hover / focus a stage: its path from INPUT lights up. Click / Enter: the detail panel opens with the matching
 *    method(s), claims and code links from data.ts (desktop: over the hero text column; phones: under the diagram).
 *  - One tab stop: arrow keys move between stages, Home / End jump, Enter / Space open, Esc closes.
 *
 * `children` is the server-rendered hero text shown beside the diagram.
 */
import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { AnimatePresence, motion, useInView } from 'framer-motion';
import { ArrowRight, ChevronLeft, ChevronRight, X as CloseIcon } from 'lucide-react';
import { Chip, HudPanel, ScanLine, StatusDot, type Tone as ChipTone } from '@/components/ui/fx';
import { BENCHMARK, METHODS, type Claim } from './data';
import { ClaimList } from './parts';
import css from './methodology.module.css';

type Tone = 'in' | 'core' | 'dh' | 'hw' | 'svc';
/** refs: method ids in data.ts whose content the panel shows ('MP4' = the Benchmark Performance-2 entry). */
type Stage = { key: string; t: string; s: string; tone: Tone; refs: string[] };

const INPUTS: Stage[] = [
  { key: 'in0', t: 'PHONE USB', s: 'UVC / scrcpy, 30 fps', tone: 'in', refs: ['P'] },
  { key: 'in1', t: 'BENCHMARK MP4', s: 'PTZ bypassed, PTS kept', tone: 'in', refs: ['MP4'] },
];
const MAIN: Stage[] = [
  { key: 'm0', t: 'FRAME INGESTION', s: 'FramePacket / MP4 PTS, one stream', tone: 'core', refs: ['P'] },
  { key: 'm1', t: 'DETECTION', s: 'sigma-clip, components, centroid', tone: 'core', refs: ['B'] },
  { key: 'm2', t: 'PHYSICAL PLAUSIBILITY', s: 'rate x dt + jitter bound', tone: 'dh', refs: ['C'] },
  { key: 'm3', t: 'NIS / GATE', s: 'joint chi2(2), pre-decision', tone: 'dh', refs: ['D'] },
  { key: 'm4', t: 'ADAPTIVE KF', s: 'CV Kalman, R-hat, bounded Q', tone: 'dh', refs: ['G', 'E', 'F'] },
  { key: 'm5', t: 'UNCERTAINTY', s: '99 % ellipse, NIS band', tone: 'dh', refs: ['H'] },
  { key: 'm6', t: 'TRACK / PREDICT / LOST', s: 'estimate lock, reason codes', tone: 'dh', refs: ['I', 'J', 'K'] },
  { key: 'm7', t: 'SEARCH / REACQ', s: 'hold, warm / cold, spiral', tone: 'dh', refs: ['L', 'M'] },
  { key: 'm8', t: 'CONTROL', s: 'PID + feed-forward, limits', tone: 'core', refs: ['O'] },
  { key: 'm9', t: 'ESP32', s: 'serial, HOLD / SAFE_STOP', tone: 'hw', refs: ['Q', 'V'] },
  { key: 'm10', t: 'PAN / TILT', s: 'servos', tone: 'hw', refs: ['Q', 'T'] },
];
const SIDE: Stage[] = [
  { key: 's0', t: 'FEASIBILITY', s: 'envelope.ts', tone: 'svc', refs: ['N'] },
  { key: 's1', t: 'EVIDENCE', s: 'raw logs, verify', tone: 'svc', refs: ['R'] },
  { key: 's2', t: 'REPLAY', s: 'deterministic', tone: 'svc', refs: ['S'] },
  { key: 's3', t: 'CALIBRATION', s: 'px/deg, gain', tone: 'svc', refs: ['T'] },
  { key: 's4', t: 'TELEMETRY', s: 'state, NIS, sigma', tone: 'svc', refs: ['U'] },
];
const ALL = [...INPUTS, ...MAIN, ...SIDE];

const STROKE: Record<Tone, string> = {
  in: 'stroke-star-white/45', core: 'stroke-plasma-blue/55', dh: 'stroke-lock-green/60', hw: 'stroke-signal-gold/60', svc: 'stroke-plasma-blue/45',
};
const FILL: Record<Tone, string> = {
  in: 'fill-star-white/[0.04]', core: 'fill-plasma-blue/[0.07]', dh: 'fill-lock-green/[0.07]', hw: 'fill-signal-gold/[0.07]', svc: 'fill-plasma-blue/[0.05]',
};
const KIND: Record<Tone, [string, ChipTone]> = {
  in: ['input', 'muted'], core: ['shared core', 'info'], dh: ['Adaptive Tracker stage', 'lock'], hw: ['hardware', 'warn'], svc: ['parallel service', 'cyan'],
};

/* ---------------------------------------------------------------- geometry */
const X = 34, W = 216, H = 34, GAP = 12, Y0 = 84, IY = 18, IH = 40, IW = W / 2 - 4;
const rowY = (i: number) => Y0 + i * (H + GAP);
const LAST = rowY(MAIN.length - 1), CX = X + W / 2;
const SX = 284, SW = 108, SH = 44, BUS = SX - 16;
const BUS_TOP = rowY(0) + H / 2, BUS_BOT = LAST + H / 2;
const sideY = (i: number) => BUS_TOP - SH / 2 + (i * (BUS_BOT - BUS_TOP)) / (SIDE.length - 1);
const inX = (i: number) => X + i * (W / 2 + 4);
/** Main row whose connector feeds service i (nearest row; illustrative routing). */
const tap = (i: number) => {
  const y = sideY(i) + SH / 2;
  return MAIN.reduce((b, _, k) => (Math.abs(rowY(k) + H / 2 - y) < Math.abs(rowY(b) + H / 2 - y) ? k : b), 0);
};
const spine = (i: number, to = LAST + H) => `M ${inX(i) + IW / 2} ${IY + IH} L ${CX} ${rowY(0)} V ${to}`;
const svcPath = (i: number) => `M ${X + W} ${rowY(tap(i)) + H / 2} H ${BUS} V ${sideY(i) + SH / 2} H ${SX}`;
const LOOP = `M ${X} ${LAST + H / 2} H 14 V ${IY + IH / 2} H ${X - 2}`;
const BOX = (key: string) => {
  const i = MAIN.findIndex(m => m.key === key);
  if (i >= 0) return { x: X, y: rowY(i), w: W, h: H };
  if (key.startsWith('in')) return { x: inX(+key.slice(2)), y: IY, w: IW, h: IH };
  return { x: SX, y: sideY(+key.slice(1)), w: SW, h: SH };
};

/** Stages lit while `k` is active (its path from the input), or null when nothing is active. */
function litSet(k: string | null): Set<string> | null {
  if (!k) return null;
  const i = MAIN.findIndex(m => m.key === k);
  if (i >= 0) return new Set([...INPUTS, ...MAIN.slice(0, i + 1)].map(s => s.key));
  if (k.startsWith('in')) return new Set([k, 'm0']);
  return new Set([k, MAIN[tap(+k.slice(1))].key]);
}
function trail(k: string | null): string[] {
  if (!k) return [];
  const i = MAIN.findIndex(m => m.key === k);
  if (i >= 0) return [spine(0, rowY(i) + H / 2), spine(1, rowY(i) + H / 2)];
  if (k.startsWith('in')) return [spine(+k.slice(2), rowY(0) + H / 2)];
  return [svcPath(+k.slice(1))];
}

type Item = { id?: string; title: string; body: string[]; claims: Claim[]; href: string };
function item(r: string): Item {
  if (r === 'MP4') {
    const b = BENCHMARK.find(x => x.title.includes('MP4'))!;
    return { title: b.title, body: [b.body], claims: b.claims, href: '#benchmarking' };
  }
  const m = METHODS.find(x => x.id === r)!;
  return { id: m.id, title: m.title, body: m.body.slice(0, 1), claims: m.claims, href: `#m-${m.id}` };
}

const MOVE: Record<string, number> = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 };

export default function ArchitectureDiagram({ children }: { children?: ReactNode }) {
  const [sel, setSel] = useState<string | null>(null);
  const [hover, setHover] = useState<string | null>(null);
  const [focusIdx, setFocusIdx] = useState(0);
  const nodes = useRef<(SVGGElement | null)[]>([]);
  const svgRef = useRef<SVGSVGElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const inView = useInView(svgRef, { margin: '120px' });
  const active = hover ?? sel;
  const lit = litSet(active);
  const selIdx = ALL.findIndex(s => s.key === sel);

  const toggle = (k: string) => setSel(cur => (cur === k ? null : k));
  const step = (d: number) => {
    const i = (selIdx + d + ALL.length) % ALL.length;
    setSel(ALL[i].key);
    setFocusIdx(i);
  };

  useEffect(() => {
    const p = panelRef.current;
    if (!sel || !p) return;
    p.scrollTop = 0;
    if (!window.matchMedia('(min-width: 1024px)').matches) {
      const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      p.scrollIntoView({ block: 'nearest', behavior: reduce ? 'auto' : 'smooth' });
    }
  }, [sel]);

  const onKey = (e: KeyboardEvent<SVGSVGElement>) => {
    const n = ALL.length;
    let i: number | null = null;
    if (MOVE[e.key]) i = (focusIdx + MOVE[e.key] + n) % n;
    else if (e.key === 'Home') i = 0;
    else if (e.key === 'End') i = n - 1;
    else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggle(ALL[focusIdx].key); return; }
    else if (e.key === 'Escape') { setSel(null); return; }
    if (i === null) return;
    e.preventDefault();
    setFocusIdx(i);
    nodes.current[i]?.focus();
  };

  const stage = (st: Stage) => {
    const idx = ALL.indexOf(st);
    const b = BOX(st.key);
    const on = sel === st.key, hov = hover === st.key, dim = lit && !lit.has(st.key);
    const centre = st.tone === 'in' || st.tone === 'svc';
    const tx = centre ? b.x + b.w / 2 : b.x + 12;
    return (
      <g key={st.key} ref={el => { nodes.current[idx] = el; }} role="button" tabIndex={idx === focusIdx ? 0 : -1}
        aria-label={`${st.t}: ${st.s}`} aria-pressed={on}
        onClick={() => { setFocusIdx(idx); toggle(st.key); }}
        onMouseEnter={() => setHover(st.key)} onMouseLeave={() => setHover(null)}
        onFocus={() => { setFocusIdx(idx); setHover(st.key); }} onBlur={() => setHover(null)}
        className={`cursor-pointer outline-none transition-opacity duration-300 ${dim ? 'opacity-30' : ''}`}>
        <rect x={b.x} y={b.y} width={b.w} height={b.h} rx={6}
          className={`${FILL[st.tone]} ${on ? 'stroke-cyan-200' : hov ? 'stroke-cyan-300/85' : STROKE[st.tone]} transition-[stroke]`}
          strokeWidth={on ? 1.8 : 1.2} strokeDasharray={st.tone === 'svc' && !on ? '4 3' : undefined}
          style={on ? { filter: 'drop-shadow(0 0 6px rgba(103,232,249,0.65))' } : undefined} />
        <text x={tx} y={b.y + (st.tone === 'core' || st.tone === 'dh' || st.tone === 'hw' ? 15 : 18)} textAnchor={centre ? 'middle' : undefined}
          className={`${st.tone === 'svc' ? 'fill-plasma-blue' : 'fill-star-white'} font-mono`} fontSize={st.tone === 'svc' ? 10 : st.tone === 'in' ? 10.5 : 11} fontWeight={700}>{st.t}</text>
        <text x={tx} y={b.y + (st.tone === 'core' || st.tone === 'dh' || st.tone === 'hw' ? 27 : 32)} textAnchor={centre ? 'middle' : undefined}
          className="fill-star-white/55" fontSize={st.tone === 'in' ? 8 : st.tone === 'svc' ? 8.5 : 9}>{st.s}</text>
      </g>
    );
  };

  const current = sel ? ALL[selIdx] : null;
  const readout = active ? ALL.find(s => s.key === active)! : null;

  return (
    <div id="loop" className="relative grid scroll-mt-24 grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,440px)] lg:gap-10">
      <div className={`lg:col-start-1 lg:row-start-1 ${sel ? 'lg:invisible' : ''}`}>{children}</div>

      <div className="lg:col-start-2 lg:row-start-1" data-tour="meth-diagram">
        <HudPanel as="div" dense className="relative overflow-hidden"
          title="ARCHITECTURE"
          status={<Chip tone="muted" className="whitespace-nowrap"><StatusDot tone="cyan" pulse />DATA FLOW</Chip>}>
          <div aria-hidden className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_40%_30%,rgba(0,212,255,0.08),transparent_60%)]" />
          <figure className="relative w-full">
            <svg ref={svgRef} viewBox={`0 0 400 ${LAST + H + 34}`} onKeyDown={onKey}
              className="mx-auto block h-auto w-full max-w-[460px] select-none" role="group"
              aria-label="OptiTrack architecture: phone USB or benchmark MP4 input, frame ingestion, detection, physical plausibility gate, NIS gate, adaptive Kalman filter, uncertainty, track/predict/lost state, search and reacquisition, control, ESP32, pan/tilt; feasibility, evidence, replay, calibration and telemetry run in parallel. Each stage is a button that opens its details.">
              <defs>
                <marker id="mt-arrow" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
                  <path d="M0,0 L8,4 L0,8 z" className="fill-star-white/55" />
                </marker>
              </defs>

              {/* static wiring */}
              <text x={X} y={11} className="fill-star-white/45 font-mono" fontSize="9" letterSpacing="1.2">INPUT</text>
              {INPUTS.map((_, i) => (
                <line key={i} x1={inX(i) + IW / 2} y1={IY + IH} x2={CX} y2={rowY(0) - 2} className="stroke-star-white/45" strokeWidth={1.2} markerEnd="url(#mt-arrow)" />
              ))}
              {MAIN.slice(0, -1).map((_, i) => (
                <line key={i} x1={CX} y1={rowY(i) + H} x2={CX} y2={rowY(i) + H + GAP - 2} className="stroke-star-white/45" strokeWidth={1.2} markerEnd="url(#mt-arrow)" />
              ))}
              {/* closed loop: the camera rides on the gimbal (phone path only) */}
              <path d={LOOP} fill="none" className="stroke-signal-gold/55" strokeWidth={1.2} strokeDasharray="4 3" markerEnd="url(#mt-arrow)" />
              <text transform={`translate(10 ${(LAST + 60) / 2}) rotate(-90)`} textAnchor="middle" className="fill-signal-gold/80 font-mono" fontSize="8.5" letterSpacing="0.8">CAMERA MOVES WITH THE GIMBAL</text>
              <text x={SX} y={rowY(0) - 10} className="fill-star-white/45 font-mono" fontSize="9" letterSpacing="1.2">PARALLEL</text>
              <line x1={BUS} y1={BUS_TOP} x2={BUS} y2={BUS_BOT} className="stroke-plasma-blue/45" strokeWidth={1.2} strokeDasharray="3 3" />
              {MAIN.map((_, i) => (
                <line key={i} x1={X + W} y1={rowY(i) + H / 2} x2={BUS} y2={rowY(i) + H / 2} className="stroke-plasma-blue/25" strokeWidth={1} strokeDasharray="2 3" />
              ))}
              {SIDE.map((_, i) => (
                <line key={i} x1={BUS} y1={sideY(i) + SH / 2} x2={SX} y2={sideY(i) + SH / 2} className="stroke-plasma-blue/45" strokeWidth={1.2} strokeDasharray="3 3" />
              ))}

              {/* illustrative data flow (decorative) */}
              <g aria-hidden className={inView ? '' : css.paused}>
                {INPUTS.map((_, i) => (
                  <path key={i} d={spine(i)} fill="none" pathLength={100} className={`${css.pulse} text-cyan-200`} style={{ animationDelay: `${-i * 2.4}s` }} />
                ))}
                {SIDE.map((_, i) => (
                  <path key={i} d={svcPath(i)} fill="none" pathLength={100} className={`${css.pulse} text-plasma-blue`} style={{ animationDelay: `${-0.7 * i}s`, ['--dur' as string]: '3.4s' }} />
                ))}
                <path d={LOOP} fill="none" pathLength={100} className={`${css.pulse} text-signal-gold`} style={{ animationDelay: '-1.2s', ['--dur' as string]: '5.6s' }} />
              </g>

              {/* path of the active stage */}
              <g aria-hidden>
                {trail(active).map(d => <path key={`${active}|${d}`} d={d} fill="none" pathLength={100} className={`${css.trail} text-cyan-300`} />)}
              </g>

              {ALL.map(stage)}
            </svg>
            <figcaption className="mt-3 flex flex-wrap justify-center gap-x-4 gap-y-1 text-[11px] text-star-white/55">
              <span><i className="mr-1.5 inline-block h-2.5 w-2.5 rounded-sm border border-plasma-blue/60 align-middle" />shared core</span>
              <span><i className="mr-1.5 inline-block h-2.5 w-2.5 rounded-sm border border-lock-green/60 align-middle" />Adaptive Tracker stages</span>
              <span><i className="mr-1.5 inline-block h-2.5 w-2.5 rounded-sm border border-signal-gold/60 align-middle" />hardware</span>
              <span><i className="mr-1.5 inline-block h-2.5 w-2.5 rounded-sm border border-dashed border-plasma-blue/60 align-middle" />parallel services</span>
            </figcaption>
          </figure>
          <div className="relative mt-3 flex min-h-[34px] items-center justify-between gap-3 border-t border-white/[0.06] pt-2.5 font-mono text-[10px] tracking-[0.1em]">
            {readout
              ? <span className="min-w-0 truncate text-cyan-100">{readout.t} <span className="text-star-white/40">· {readout.s}</span></span>
              : <span className="text-star-white/40"><span className="sm:hidden">TAP A STAGE TO OPEN ITS DETAILS</span><span className="hidden sm:inline">HOVER TO TRACE · CLICK OR ENTER TO OPEN · ARROWS MOVE</span></span>}
          </div>
        </HudPanel>
      </div>

      <AnimatePresence>
        {current && (
          <motion.div ref={panelRef} key="panel" id="meth-stage-panel"
            initial={{ opacity: 0, x: -12 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -12 }} transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
            onKeyDown={e => { if (e.key === 'Escape') { setSel(null); nodes.current[selIdx]?.focus(); } }}
            className="z-10 scroll-mt-32 lg:absolute lg:inset-0 lg:[grid-area:1/1/2/2] lg:overflow-y-auto lg:overscroll-contain">
            <StagePanel st={current} idx={selIdx} onStep={step} onClose={() => { setSel(null); nodes.current[selIdx]?.focus(); }} />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function StagePanel({ st, idx, onStep, onClose }: { st: Stage; idx: number; onStep: (d: number) => void; onClose: () => void }) {
  const [kind, tone] = KIND[st.tone];
  const btn = 'flex h-7 w-7 items-center justify-center rounded border border-white/12 text-star-white/60 transition-colors hover:border-cyan-300/50 hover:text-cyan-100 focus-visible:border-cyan-300/60 outline-none';
  return (
    <HudPanel as="div" className="min-h-full bg-[#070b18]/95" title={`STAGE ${String(idx + 1).padStart(2, '0')} / ${ALL.length}`} status={<Chip tone={tone}>{kind}</Chip>}>
      <section aria-label={`${st.t} details`}>
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 className="font-orbitron text-lg font-bold tracking-wide text-star-white sm:text-xl">{st.t}</h2>
            <p className="mt-0.5 font-mono text-[11px] text-star-white/50">{st.s}</p>
          </div>
          <div className="flex shrink-0 gap-1">
            <button type="button" aria-label="Previous stage" onClick={() => onStep(-1)} className={btn}><ChevronLeft size={15} /></button>
            <button type="button" aria-label="Next stage" onClick={() => onStep(1)} className={btn}><ChevronRight size={15} /></button>
            <button type="button" aria-label="Close stage details" onClick={onClose} className={btn}><CloseIcon size={15} /></button>
          </div>
        </div>
        <ScanLine className="my-3.5" />
        <motion.div key={st.key} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3 }}>
          {st.refs.map(item).map(it => (
            <article key={it.title} className="mb-5 last:mb-0">
              <div className="mb-2 flex items-center gap-2.5">
                {it.id && <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded border border-plasma-blue/30 bg-plasma-blue/10 font-orbitron text-[11px] font-bold text-plasma-blue">{it.id}</span>}
                <h3 className="text-[14px] font-semibold leading-tight text-star-white">{it.title}</h3>
              </div>
              {it.body.map(b => <p key={b.slice(0, 32)} className="mb-2.5 text-[12.5px] leading-relaxed text-star-white/70">{b}</p>)}
              <ClaimList claims={it.claims} dense />
              <a href={it.href} className="mt-2.5 inline-flex items-center gap-1 text-[11.5px] font-medium text-plasma-blue hover:underline">
                {it.id ? `Full method ${it.id}` : 'Benchmarking'} <ArrowRight size={12} />
              </a>
            </article>
          ))}
        </motion.div>
      </section>
    </HudPanel>
  );
}

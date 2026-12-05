'use client';

/**
 * OptiTrack visual kit ("mission console" language): one source for the premium look shared by Mission Control,
 * the Benchmark Lab, the Methodology page and the guide. Presentation only - no data, no behaviour.
 *
 *  <HudPanel title="TARGET" status={<Chip tone="lock">LOCKED</Chip>} brackets> ... </HudPanel>
 *  <Reveal delay={0.05}> ... </Reveal>            fade-up on first view (respects prefers-reduced-motion)
 *  <StatusDot tone="lock" pulse />                pulsing state dot
 *  <AnimatedNumber value={x} digits={2} />        tweens only when the value changes (no per-frame work)
 *  <Chip tone="warn">SIMULATION</Chip>
 *  <ScanLine />                                    slow HUD sweep line for headers
 *
 * Palette: deep space background, 1px hairlines (white/8-12 %), cyan = interactive/primary, lock-green = locked /
 * OK, warn-amber = degraded / simulation / pending, alert-red = lost / fault / E-STOP, plasma-blue = info.
 */
import { animate, motion, useInView, useReducedMotion } from 'framer-motion';
import { useEffect, useRef, useState, type ReactNode } from 'react';

export type Tone = 'lock' | 'warn' | 'alert' | 'info' | 'cyan' | 'muted';

export const TONE_TEXT: Record<Tone, string> = {
  lock: 'text-lock-green', warn: 'text-warn-amber', alert: 'text-alert-red', info: 'text-plasma-blue', cyan: 'text-cyan-200', muted: 'text-star-white/55',
};
const TONE_CHIP: Record<Tone, string> = {
  lock: 'border-lock-green/40 bg-lock-green/10 text-lock-green shadow-[0_0_12px_-4px_rgba(0,255,136,0.55)]',
  warn: 'border-warn-amber/40 bg-warn-amber/10 text-warn-amber',
  alert: 'border-alert-red/50 bg-alert-red/12 text-alert-red shadow-[0_0_14px_-4px_rgba(255,90,90,0.6)]',
  info: 'border-plasma-blue/35 bg-plasma-blue/10 text-plasma-blue',
  cyan: 'border-cyan-300/40 bg-cyan-300/10 text-cyan-100',
  muted: 'border-white/12 bg-white/[0.03] text-star-white/60',
};
const TONE_DOT: Record<Tone, string> = {
  lock: 'bg-lock-green shadow-[0_0_10px_rgba(0,255,136,0.8)]', warn: 'bg-warn-amber shadow-[0_0_10px_rgba(255,200,87,0.7)]',
  alert: 'bg-alert-red shadow-[0_0_10px_rgba(255,90,90,0.8)]', info: 'bg-plasma-blue', cyan: 'bg-cyan-300 shadow-[0_0_10px_rgba(103,232,249,0.7)]', muted: 'bg-white/40',
};

export function Chip({ tone = 'muted', children, className = '' }: { tone?: Tone; children: ReactNode; className?: string }) {
  return <span className={`inline-flex items-center gap-1.5 rounded border px-2 py-0.5 font-mono text-[10px] uppercase tracking-[0.14em] ${TONE_CHIP[tone]} ${className}`}>{children}</span>;
}

export function StatusDot({ tone = 'muted', pulse = false }: { tone?: Tone; pulse?: boolean }) {
  return <span className="relative inline-flex h-2 w-2">
    {pulse && <span className={`absolute inline-flex h-full w-full animate-ping rounded-full opacity-50 ${TONE_DOT[tone].split(' ')[0]}`} />}
    <span className={`relative inline-flex h-2 w-2 rounded-full ${TONE_DOT[tone]}`} />
  </span>;
}

/** Corner-bracket HUD frame: the signature element of the console. */
export function HudPanel({ title, status, children, className = '', brackets = true, dense = false, as: As = 'section', tour }: {
  title?: ReactNode; status?: ReactNode; children: ReactNode; className?: string; brackets?: boolean; dense?: boolean; as?: 'section' | 'div';
  /** optional guided-tour anchor (data-tour attribute) */
  tour?: string;
}) {
  return <As data-tour={tour} className={`relative rounded-xl border border-white/[0.09] bg-gradient-to-b from-white/[0.035] to-white/[0.01] ${dense ? 'p-3' : 'p-4'} shadow-[inset_0_1px_0_rgba(255,255,255,0.04),0_10px_30px_-18px_rgba(0,0,0,0.9)] backdrop-blur-[2px] ${className}`}>
    {brackets && <>
      <span aria-hidden className="pointer-events-none absolute left-0 top-0 h-3 w-3 rounded-tl-xl border-l border-t border-cyan-300/45" />
      <span aria-hidden className="pointer-events-none absolute right-0 top-0 h-3 w-3 rounded-tr-xl border-r border-t border-cyan-300/45" />
      <span aria-hidden className="pointer-events-none absolute bottom-0 left-0 h-3 w-3 rounded-bl-xl border-b border-l border-cyan-300/25" />
      <span aria-hidden className="pointer-events-none absolute bottom-0 right-0 h-3 w-3 rounded-br-xl border-b border-r border-cyan-300/25" />
    </>}
    {(title || status) && <header className="mb-2.5 flex items-center justify-between gap-3">
      {title && <h3 className="font-mono text-[10px] uppercase tracking-[0.2em] text-star-white/55">{title}</h3>}
      {status}
    </header>}
    {children}
  </As>;
}

/** Fade-up once when scrolled into view. Reduced motion: renders immediately. */
export function Reveal({ children, delay = 0, className = '', y = 10 }: { children: ReactNode; delay?: number; className?: string; y?: number }) {
  const ref = useRef<HTMLDivElement>(null);
  const seen = useInView(ref, { once: true, margin: '-40px' });
  const reduce = useReducedMotion();
  return <motion.div ref={ref} className={className} initial={reduce ? false : { opacity: 0, y }}
    animate={seen || reduce ? { opacity: 1, y: 0 } : undefined} transition={{ duration: 0.45, delay, ease: [0.22, 1, 0.36, 1] }}>{children}</motion.div>;
}

/** Tweens between values when `value` changes; shows the exact final value. Null/NaN renders `fallback`. */
export function AnimatedNumber({ value, digits = 1, suffix = '', fallback = '—', className = '' }: {
  value: number | null | undefined; digits?: number; suffix?: string; fallback?: string; className?: string;
}) {
  const [shown, setShown] = useState<number | null>(value ?? null);
  const last = useRef<number | null>(value ?? null);
  const reduce = useReducedMotion();
  useEffect(() => {
    if (value == null || !Number.isFinite(value)) { last.current = null; return; }
    const from = last.current;
    last.current = value;
    if (reduce || from == null || !Number.isFinite(from)) { const id = setTimeout(() => setShown(value), 0); return () => clearTimeout(id); }
    const ctl = animate(from, value, { duration: 0.35, ease: 'easeOut', onUpdate: v => setShown(v) });
    return () => ctl.stop();
  }, [value, reduce]);
  if (value == null || !Number.isFinite(value)) return <span className={className}>{fallback}</span>;
  return <span className={`tabular-nums ${className}`}>{(shown ?? value).toFixed(digits)}{suffix}</span>;
}

/** Slow sweep line for headers (decorative, aria-hidden, disabled with reduced motion). */
export function ScanLine({ className = '' }: { className?: string }) {
  const reduce = useReducedMotion();
  return <div aria-hidden className={`pointer-events-none relative h-px w-full overflow-hidden bg-white/[0.06] ${className}`}>
    {!reduce && <motion.div className="absolute inset-y-0 w-1/4 bg-gradient-to-r from-transparent via-cyan-300/70 to-transparent"
      initial={{ x: '-30%' }} animate={{ x: '430%' }} transition={{ duration: 5.5, repeat: Infinity, ease: 'linear' }} />}
  </div>;
}

/** Section heading used across pages: small index + title + hairline. */
export function SectionHeader({ index, title, sub, className = '' }: { index?: string; title: ReactNode; sub?: ReactNode; className?: string }) {
  return <div className={`mb-4 ${className}`}>
    <div className="flex items-baseline gap-3">
      {index && <span className="font-mono text-[10px] tracking-[0.2em] text-cyan-300/70">{index}</span>}
      <h2 className="font-orbitron text-lg tracking-wide text-star-white md:text-xl">{title}</h2>
    </div>
    {sub && <p className="mt-1 max-w-3xl text-sm text-slate-400">{sub}</p>}
    <ScanLine className="mt-3" />
  </div>;
}

const FRAME_EDGE: Record<Tone, string> = {
  lock: 'border-lock-green/70', warn: 'border-warn-amber/70', alert: 'border-alert-red/80', info: 'border-plasma-blue/70', cyan: 'border-cyan-300/70', muted: 'border-white/30',
};

/**
 * HUD overlay around a canvas / img / video: corner brackets and edge FOV ticks, drawn in CSS on top of the media
 * (pointer-events none). It never touches what the media element draws.
 */
export function HudFrame({ children, className = '', tone = 'cyan', label, ticks = true }: {
  children: ReactNode; className?: string; tone?: Tone; label?: ReactNode; ticks?: boolean;
}) {
  const e = FRAME_EDGE[tone];
  return <div className={`relative ${className}`}>
    {children}
    <span aria-hidden className="pointer-events-none absolute inset-0">
      <span className={`absolute left-1 top-1 h-3.5 w-3.5 border-l-2 border-t-2 ${e}`} />
      <span className={`absolute right-1 top-1 h-3.5 w-3.5 border-r-2 border-t-2 ${e}`} />
      <span className={`absolute bottom-1 left-1 h-3.5 w-3.5 border-b-2 border-l-2 ${e}`} />
      <span className={`absolute bottom-1 right-1 h-3.5 w-3.5 border-b-2 border-r-2 ${e}`} />
      {ticks && <>
        <span className={`absolute left-1/2 top-1 h-2 -translate-x-1/2 border-l ${e}`} />
        <span className={`absolute bottom-1 left-1/2 h-2 -translate-x-1/2 border-l ${e}`} />
        <span className={`absolute left-1 top-1/2 w-2 -translate-y-1/2 border-t ${e}`} />
        <span className={`absolute right-1 top-1/2 w-2 -translate-y-1/2 border-t ${e}`} />
      </>}
      {label && <span className="absolute left-6 top-1.5 rounded-sm bg-black/55 px-1 font-mono text-[9px] tracking-[0.16em] text-star-white/70">{label}</span>}
    </span>
  </div>;
}

/** Tracker / rig state -> chip tone. Live states pulse: TRACK green, DEGRADED / (RE)ACQUIRE amber, LOST / SAFE_STOP red. */
export function stateTone(state?: string | null): { tone: Tone; pulse: boolean } {
  const s = (state ?? '').toUpperCase();
  if (['TRACK', 'TRACKING', 'OK', 'LOCKED', 'CONNECTED', 'RUNNING'].includes(s)) return { tone: 'lock', pulse: true };
  if (['DEGRADED', 'REACQUIRE', 'REACQUIRING', 'ACQUIRE', 'ACQUIRING'].includes(s)) return { tone: 'warn', pulse: true };
  if (['WAIT', 'WAITING', 'HOLDING', 'PREVIEW'].includes(s)) return { tone: 'warn', pulse: false };
  if (['LOST', 'SAFE_STOP', 'SAFE STOP', 'ESTOP', 'E_STOP', 'FAIL'].includes(s)) return { tone: 'alert', pulse: true };
  if (['SCANNING', 'SEARCH', 'SEARCHING'].includes(s)) return { tone: 'cyan', pulse: true };
  return { tone: 'muted', pulse: false };
}

/** Chip + pulsing dot for a state word; the text content is exactly `state`. */
export function StateChip({ state, className = '' }: { state: string; className?: string }) {
  const { tone, pulse } = stateTone(state);
  return <Chip tone={tone} className={className}><StatusDot tone={tone} pulse={pulse} />{state}</Chip>;
}

/** Shared class strings for instrument tables (thead / row) so every results table reads the same. */
export const TABLE_HEAD = 'bg-white/[0.035] font-mono text-[9.5px] tracking-[0.14em] text-star-white/45 [&_th]:font-normal';
export const TABLE_ROW = 'border-t border-white/[0.06] transition-colors hover:bg-cyan-300/[0.035]';

'use client';

/**
 * Spotlight tour engine. Steps: { anchor (data-tour value | null), title, body, placement, mood }.
 * - A step whose anchor is missing or hidden (zero size, e.g. a panel hidden on phones) is skipped.
 * - The page is dimmed around a cut-out over the target; Scout looks/points at it from the bubble.
 * - Repositions on scroll and resize (event-driven, rAF-coalesced; nothing runs per frame).
 * - Native modal <dialog>: focus stays in the bubble, Esc ends the tour, ←/→ step, focus returns on close.
 * - Each opened step is announced as a window event 'optitrack:tour' ({ id, perspective }) so a page can react
 *   (the Mission page flies its 3-D camera through the existing setPerspective API).
 * Geometry lives in tourMath.ts (headless check: tourMath.check.mjs).
 */
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useReducedMotion } from 'framer-motion';
import { ChevronLeft, X } from 'lucide-react';
import type { TourStep } from '@/lib/guide/tours';
import Scout, { Say } from './Scout';
import { clampRect, nextAvailable, placeBubble, pointAngle } from './tourMath';

export type { TourStep };

function target(anchor: string | null): Element | null | undefined {
  if (!anchor) return null;                                            // centred step, no spotlight
  const el = document.querySelector(`[data-tour="${anchor}"]`);
  if (!el) return undefined;
  const r = el.getBoundingClientRect();
  return r.width > 0 && r.height > 0 ? el : undefined;                 // display:none at this width -> skip
}
const available = (s: TourStep) => target(s.anchor) !== undefined;

export default function TourOverlay({ steps, onClose, onLauncher }: {
  steps: TourStep[]; onClose: () => void; onLauncher?: () => void;
}) {
  const dlg = useRef<HTMLDialogElement>(null);
  const spot = useRef<HTMLDivElement>(null);
  const dim = useRef<HTMLDivElement>(null);
  const bubble = useRef<HTMLDivElement>(null);
  const reduce = useReducedMotion();
  const [i, setI] = useState(() => nextAvailable(steps.length, 0, 1, k => available(steps[k])));
  const [gaze, setGaze] = useState<number | null>(null);
  const step = steps[i];

  const avail = steps.map(available);
  const pos = avail.slice(0, i + 1).filter(Boolean).length, total = avail.filter(Boolean).length;
  const next = () => { const n = nextAvailable(steps.length, i + 1, 1, k => available(steps[k])); if (n < 0) onClose(); else setI(n); };
  const back = () => { const n = nextAvailable(steps.length, i - 1, -1, k => available(steps[k])); if (n >= 0) setI(n); };
  const isLast = nextAvailable(steps.length, i + 1, 1, k => avail[k]) < 0;

  useEffect(() => {
    const d = dlg.current;
    if (d && !d.open) d.showModal();
    return () => { if (d?.open) d.close(); };
  }, []);
  useEffect(() => { if (i < 0) onClose(); }, [i, onClose]);

  /** Measure the target and write spotlight/bubble geometry straight to the DOM; returns Scout's gaze angle. */
  const place = useCallback((): number | null => {
    if (!step || !bubble.current || !spot.current || !dim.current) return null;
    const vw = window.innerWidth, vh = window.innerHeight;
    const el = target(step.anchor);
    const r = el ? clampRect(el.getBoundingClientRect(), 8, vw, vh) : null;
    const s = spot.current.style;
    s.display = r ? 'block' : 'none';
    dim.current.style.display = r ? 'none' : 'block';
    if (r) Object.assign(s, { top: `${r.top}px`, left: `${r.left}px`, width: `${r.width}px`, height: `${r.height}px` });
    const b = bubble.current, bw = b.offsetWidth, bh = b.offsetHeight;
    const p = placeBubble(r, step.placement ?? 'bottom', vw, vh, bw, bh);
    Object.assign(b.style, { top: `${p.top}px`, left: `${p.left}px` });
    if (!r) return null;
    // Scout sits at the bubble's top-left; aim from there to the target centre, snapped to 5 degrees.
    return Math.round(pointAngle(p.left + 40, p.top + 40, r.left + r.width / 2, r.top + r.height / 2) / 5) * 5;
  }, [step]);

  useLayoutEffect(() => {
    if (!step) return;
    window.dispatchEvent(new CustomEvent('optitrack:tour', { detail: { id: step.id, perspective: step.perspective } }));
    const el = target(step.anchor);
    if (el) {
      const r = el.getBoundingClientRect();
      if (r.top < 0 || r.bottom > window.innerHeight) el.scrollIntoView({ block: r.height > window.innerHeight ? 'start' : 'center', behavior: reduce ? 'auto' : 'smooth' });
    }
    place();
    let raf = 0;
    const update = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(() => setGaze(place())); };
    update();
    const settle = setTimeout(update, 700);                          // after smooth scroll / 3-D flight settle
    window.addEventListener('scroll', update, { passive: true, capture: true });
    window.addEventListener('resize', update);
    return () => { cancelAnimationFrame(raf); clearTimeout(settle); window.removeEventListener('scroll', update, true); window.removeEventListener('resize', update); };
  }, [step, place, reduce]);

  // Focus Next on each step; deferred a frame so a dialog closing at the same time cannot pull focus back.
  useEffect(() => { const r = requestAnimationFrame(() => bubble.current?.querySelector<HTMLElement>('[data-primary]')?.focus()); return () => cancelAnimationFrame(r); }, [i]);

  if (!step) return null;
  const mood = step.mood === 'pointing' && gaze == null ? 'happy' : step.mood ?? 'idle';
  const ease = reduce ? '' : 'transition-[top,left,width,height] duration-300 ease-out';

  return (
    <dialog ref={dlg} aria-labelledby="tour-title" aria-describedby="tour-body"
      onCancel={e => { e.preventDefault(); onClose(); }}
      onKeyDown={e => { if (e.key === 'ArrowRight') { e.preventDefault(); next(); } else if (e.key === 'ArrowLeft') { e.preventDefault(); back(); } }}
      className="fixed inset-0 m-0 h-full max-h-none w-full max-w-none overflow-hidden bg-transparent p-0 text-star-white backdrop:bg-transparent print:hidden">
      <div ref={dim} className="absolute inset-0 bg-[#01030a]/70" />
      <div ref={spot} aria-hidden className={`pointer-events-none absolute rounded-xl ring-1 ring-cyan-300/60 shadow-[0_0_0_9999px_rgba(1,3,10,0.72),0_0_28px_2px_rgba(95,228,255,0.25)] ${ease}`}>
        <span className="absolute -left-px -top-px h-4 w-4 rounded-tl-xl border-l-2 border-t-2 border-cyan-300" />
        <span className="absolute -right-px -top-px h-4 w-4 rounded-tr-xl border-r-2 border-t-2 border-cyan-300" />
        <span className="absolute -bottom-px -left-px h-4 w-4 rounded-bl-xl border-b-2 border-l-2 border-cyan-300" />
        <span className="absolute -bottom-px -right-px h-4 w-4 rounded-br-xl border-b-2 border-r-2 border-cyan-300" />
      </div>

      <div ref={bubble} className={`absolute w-[min(400px,calc(100vw-24px))] rounded-xl border border-cyan-300/25 bg-[#050a17]/95 p-4 shadow-[0_24px_60px_-20px_rgba(0,0,0,0.95),0_0_40px_-18px_rgba(95,228,255,0.5)] backdrop-blur-md ${ease}`}>
        <div className="flex items-start gap-3">
          <Scout mood={mood} gaze={step.mood === 'pointing' ? gaze : null} size={64} className="-mt-1 shrink-0" />
          <div className="min-w-0 flex-1" aria-live="polite">
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-[10px] tracking-[0.2em] text-cyan-300/70">SCOUT · {pos} / {total}</span>
              <button type="button" onClick={onClose} aria-label="End the tour" className="rounded p-1 text-star-white/50 hover:bg-white/5 hover:text-star-white focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-cyan-300/70">
                <X className="h-4 w-4" />
              </button>
            </div>
            <h2 id="tour-title" className="mt-1 font-orbitron text-[15px] font-semibold leading-snug text-star-white">{step.title}</h2>
            <Say key={step.id} id="tour-body" text={step.body} className="mt-1.5 text-[13px] leading-relaxed text-slate-300" />
          </div>
        </div>
        <div className="mt-3 h-0.5 overflow-hidden rounded bg-white/[0.06]" aria-hidden>
          <div className={`h-full bg-cyan-300/70 ${reduce ? '' : 'transition-[width] duration-300'}`} style={{ width: `${(pos / Math.max(total, 1)) * 100}%` }} />
        </div>
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
          <button type="button" onClick={onClose} className="rounded px-2 py-1.5 font-mono text-[10px] tracking-[0.14em] text-star-white/50 hover:text-star-white focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-cyan-300/70">SKIP TOUR</button>
          <div className="flex gap-2">
            <button type="button" onClick={back} disabled={pos <= 1}
              className="inline-flex items-center gap-1 rounded border border-white/10 px-3 py-1.5 text-xs text-slate-200 hover:bg-white/5 disabled:opacity-35 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-cyan-300/70">
              <ChevronLeft className="h-3.5 w-3.5" /> Back
            </button>
            {isLast && onLauncher && (
              <button type="button" onClick={onLauncher} className="rounded border border-white/10 px-3 py-1.5 text-xs text-slate-200 hover:bg-white/5 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-cyan-300/70">What next?</button>
            )}
            <button type="button" data-primary onClick={next}
              className="rounded border border-cyan-300/40 bg-cyan-300/15 px-3.5 py-1.5 text-xs font-medium text-cyan-50 hover:bg-cyan-300/25 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-cyan-300">
              {isLast ? 'Done' : 'Next →'}
            </button>
          </div>
        </div>
      </div>
    </dialog>
  );
}

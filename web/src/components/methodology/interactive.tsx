'use client';

/**
 * Small client islands of the Methodology page: the section navigator (sticky rail on desktop, compact selector on
 * phones, scroll progress, active-section highlight), the method accordion controls, and the traceability tabs.
 * Content stays server-rendered; these only toggle, observe and scroll.
 */
import { Children, useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { motion, useInView, useReducedMotion, useScroll } from 'framer-motion';
import { ChevronsDownUp, ChevronsUpDown } from 'lucide-react';

const pad = (i: number) => String(i + 1).padStart(2, '0');

export function SectionNav({ items }: { items: [string, string][] }) {
  const [active, setActive] = useState(items[0][0]);
  const reduce = useReducedMotion();
  const { scrollYProgress } = useScroll();

  useEffect(() => {
    const io = new IntersectionObserver(entries => {
      const hit = entries.filter(e => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0];
      if (hit) setActive(hit.target.id);
    }, { rootMargin: '-30% 0px -60% 0px' });
    items.forEach(([id]) => { const el = document.getElementById(id); if (el) io.observe(el); });
    return () => io.disconnect();
  }, [items]);

  const go = (id: string) => {
    document.getElementById(id)?.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
    history.replaceState(null, '', `#${id}`);
    setActive(id);
  };

  return (
    <nav aria-label="Contents" className="sticky top-16 z-30 -mx-4 mb-8 border-b border-white/[0.07] bg-[#05070f]/85 px-4 py-2 backdrop-blur-xl sm:-mx-6 sm:px-6 lg:top-24 lg:mx-0 lg:mb-0 lg:self-start lg:border-0 lg:bg-transparent lg:p-0 lg:backdrop-blur-none">
      {/* phones / tablets: compact selector */}
      <div className="flex items-center gap-2 lg:hidden">
        <label htmlFor="meth-jump" className="shrink-0 font-mono text-[9.5px] tracking-[0.16em] text-cyan-300/70">SECTION</label>
        <select id="meth-jump" value={active} onChange={e => go(e.target.value)}
          className="min-w-0 flex-1 rounded border border-white/12 bg-[#0a0e1c] px-2 py-1.5 text-[12.5px] text-star-white outline-none focus-visible:border-cyan-300/60">
          {items.map(([id, t], i) => <option key={id} value={id}>{pad(i)} · {t}</option>)}
        </select>
      </div>
      <motion.div aria-hidden style={{ scaleX: scrollYProgress }} className="absolute inset-x-0 bottom-0 h-px origin-left bg-gradient-to-r from-cyan-300 to-lock-green lg:hidden" />

      {/* desktop: sticky rail */}
      <div className="hidden lg:block">
        <div className="mb-3 font-mono text-[10px] tracking-[0.2em] text-star-white/40">CONTENTS</div>
        <div className="relative pl-4">
          <span aria-hidden className="absolute left-0 top-0 h-full w-px bg-white/10" />
          <motion.span aria-hidden style={{ scaleY: scrollYProgress }} className="absolute left-0 top-0 h-full w-px origin-top bg-gradient-to-b from-cyan-300 to-lock-green shadow-[0_0_8px_rgba(103,232,249,0.6)]" />
          <ol className="space-y-0.5">
            {items.map(([id, t], i) => {
              const on = id === active;
              return (
                <li key={id}>
                  <a href={`#${id}`} aria-current={on ? 'location' : undefined}
                    onClick={e => { e.preventDefault(); go(id); }}
                    className={`group flex items-baseline gap-2 rounded px-2 py-1.5 text-[12.5px] transition-colors ${on ? 'bg-cyan-300/[0.07] text-star-white' : 'text-star-white/50 hover:text-star-white/85'}`}>
                    <span className={`font-mono text-[9.5px] ${on ? 'text-cyan-300' : 'text-star-white/30'}`}>{pad(i)}</span>
                    <span>{t}</span>
                  </a>
                </li>
              );
            })}
          </ol>
        </div>
      </div>
    </nav>
  );
}

/** Expand / collapse every method card, and open the card a #m-X link points at. */
export function MethodControls() {
  const [all, setAll] = useState(false);
  useEffect(() => {
    const open = (hash: string) => {
      const d = hash.startsWith('#m-') ? document.getElementById(hash.slice(1)) : null;
      if (d instanceof HTMLDetailsElement) d.open = true;
    };
    const onHash = () => open(location.hash);
    const onClick = (e: MouseEvent) => {
      const a = (e.target as Element | null)?.closest?.('a[href^="#m-"]');
      if (a) open(a.getAttribute('href') ?? '');
    };
    onHash();
    window.addEventListener('hashchange', onHash);
    document.addEventListener('click', onClick);
    return () => { window.removeEventListener('hashchange', onHash); document.removeEventListener('click', onClick); };
  }, []);
  const toggle = () => {
    document.querySelectorAll<HTMLDetailsElement>('details[data-method]').forEach(d => { d.open = !all; });
    setAll(!all);
  };
  return (
    <button type="button" onClick={toggle} aria-pressed={all}
      className="inline-flex items-center gap-1.5 rounded border border-cyan-300/30 bg-cyan-300/[0.06] px-2.5 py-1 font-mono text-[10px] tracking-[0.12em] text-cyan-100 transition-colors hover:bg-cyan-300/[0.12]">
      {all ? <ChevronsDownUp size={13} /> : <ChevronsUpDown size={13} />}{all ? 'COLLAPSE ALL' : 'EXPAND ALL'}
    </button>
  );
}

/** Master/detail tabs; every panel stays in the DOM (hidden), the active one replays its chain animation when shown. */
export function TraceTabs({ labels, children }: { labels: string[]; children: ReactNode }) {
  const panels = Children.toArray(children);
  const [active, setActive] = useState(0);
  const ref = useRef<HTMLDivElement>(null);
  const seen = useInView(ref, { once: true, margin: '-80px' });
  const tabs = useRef<(HTMLButtonElement | null)[]>([]);
  const onKey = (e: KeyboardEvent, i: number) => {
    const d = ({ ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 } as Record<string, number>)[e.key];
    if (!d) return;
    e.preventDefault();
    const n = (i + d + labels.length) % labels.length;
    setActive(n);
    tabs.current[n]?.focus();
  };
  return (
    <div ref={ref} className="grid grid-cols-1 gap-5 lg:grid-cols-[260px_minmax(0,1fr)]">
      <div role="tablist" aria-label="Features" aria-orientation="vertical" className="flex flex-wrap gap-1.5 lg:flex-col lg:gap-1">
        {labels.map((l, i) => {
          const on = i === active;
          return (
            <button key={l} ref={el => { tabs.current[i] = el; }} type="button" role="tab" id={`tr-tab-${i}`} aria-selected={on}
              aria-controls={`tr-panel-${i}`} tabIndex={on ? 0 : -1} onClick={() => setActive(i)} onKeyDown={e => onKey(e, i)}
              className={`relative flex items-baseline gap-2 rounded-md border px-2.5 py-1.5 text-left text-[12px] leading-snug outline-none transition-colors focus-visible:ring-1 focus-visible:ring-cyan-300/60 lg:py-2 ${on
                ? 'border-cyan-300/40 bg-cyan-300/[0.08] text-star-white shadow-[0_0_18px_-8px_rgba(103,232,249,0.7)]'
                : 'border-white/[0.08] bg-white/[0.015] text-star-white/55 hover:border-white/20 hover:text-star-white/85'}`}>
              <span className={`font-mono text-[9.5px] ${on ? 'text-cyan-300' : 'text-star-white/30'}`}>{pad(i)}</span>{l}
            </button>
          );
        })}
      </div>
      <div key={seen ? 'seen' : 'pre'} className="min-w-0">
        {panels.map((p, i) => (
          <div key={i} role="tabpanel" id={`tr-panel-${i}`} aria-labelledby={`tr-tab-${i}`} hidden={i !== active}>{p}</div>
        ))}
      </div>
    </div>
  );
}

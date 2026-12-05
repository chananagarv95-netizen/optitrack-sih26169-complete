'use client';

/**
 * Global Scout companion, mounted once from the root layout.
 *  - "Ask Scout" dock (bottom-right, print-hidden). It shrinks to a slim edge tab while it would sit on top of a
 *    button, link or input (so it never covers E-STOP or any other control), and when the user hides it (remembered).
 *  - One native modal <dialog> with four views: welcome (first visit on the Mission page), menu, launcher, glossary.
 *  - The page tour (src/lib/guide/tours.ts) through the spotlight engine in ./tour.
 * Anywhere: openScout('menu' | 'welcome' | 'launcher' | 'glossary') / startTour().
 * Scout is scripted: it shows no data of its own and never replaces a technical status.
 */
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ChevronLeft, EyeOff, LifeBuoy, Route, Search, Sparkles, X } from 'lucide-react';
import { GLOSSARY } from '@/lib/guide/glossary';
import { tourFor, type LaunchItem, type ScoutMood } from '@/lib/guide/tours';
import Scout, { Say } from './Scout';
import Launcher from './Launcher';
import TourOverlay from './tour';

type View = 'welcome' | 'menu' | 'launcher' | 'glossary';
const WELCOME_KEY = 'optitrack.tour.v1';                 // '1' = the first-visit welcome has been shown
const HIDE_KEY = 'optitrack.scout.hidden';               // '1' = the user tucked Scout away

function read(k: string) { try { return localStorage.getItem(k); } catch { return null; } }
function write(k: string, v: string | null) { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch { /* blocked storage: never block the page */ } }

let state: { view: View | null; touring: boolean } = { view: null, touring: false };
const subs = new Set<() => void>();
const emit = () => subs.forEach(f => f());
const set = (p: Partial<typeof state>) => { state = { ...state, ...p }; emit(); };
const subscribe = (f: () => void) => { subs.add(f); return () => { subs.delete(f); }; };
export const openScout = (view: View = 'menu') => set({ view, touring: false });
export const startTour = () => set({ view: null, touring: true });
const close = () => set({ view: null });

const PAGE: Record<string, string> = { '/': 'the Mission page', '/dashboard': 'Mission Control', '/benchmark': 'the Benchmark Lab', '/research': 'Methodology', '/guide': 'the evaluator guide' };
const FOCUS = 'focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-cyan-300/70';

export default function ScoutDock() {
  const pathname = usePathname() || '/';
  const { view, touring } = useSyncExternalStore(subscribe, () => state, () => state);
  const hidden = useSyncExternalStore(subscribe, () => read(HIDE_KEY) === '1', () => false);
  const steps = tourFor(pathname);
  const dlg = useRef<HTMLDialogElement>(null);
  const dock = useRef<HTMLDivElement>(null);
  const [covering, setCovering] = useState(false);
  const onMission = pathname === '/';

  // First visit on the Mission page: greet once, after the 3-D hero has painted. Flag is set when it shows.
  useEffect(() => {
    if (!onMission || read(WELCOME_KEY) === '1') return;
    const t = setTimeout(() => { if (!state.view && !state.touring) { openScout('welcome'); write(WELCOME_KEY, '1'); } }, 900);
    return () => clearTimeout(t);
  }, [onMission]);

  useEffect(() => set({ view: null, touring: false }), [pathname]);   // a new page ends any open panel/tour

  useEffect(() => {
    const d = dlg.current;
    if (!d) return;
    if (view && !d.open) d.showModal();
    if (!view && d.open) d.close();
    if (view) d.querySelector<HTMLElement>('[data-autofocus]')?.focus();
  }, [view]);

  // Yield: test the dock's full-size footprint against what is under it (events only, rAF-coalesced).
  // ponytail: rechecks on scroll/resize/click, not on DOM mutations; add a MutationObserver if a control can appear under it silently.
  useEffect(() => {
    if (onMission) return;
    let raf = 0, t = 0;
    const check = () => {
      const w = window.innerWidth, h = window.innerHeight, bottom = pathname === '/benchmark' ? 56 : 16;
      const pts: [number, number][] = [[w - 16 - 136, h - bottom - 44], [w - 16, h - bottom - 44], [w - 16 - 136, h - bottom], [w - 16, h - bottom], [w - 84, h - bottom - 22]];
      const hit = pts.some(([x, y]) => {
        const under = document.elementsFromPoint(Math.max(0, x + (x > w - 20 ? -4 : 4)), Math.max(0, y + (y > h - 20 ? -4 : 4))).find(n => !dock.current?.contains(n));
        return !!under?.closest('button, a[href], input, select, textarea, [role="button"], [role="slider"]');
      });
      setCovering(hit);
    };
    const update = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(check); };
    const later = () => { clearTimeout(t); t = window.setTimeout(update, 350); };
    update();
    window.addEventListener('scroll', update, { passive: true, capture: true });
    window.addEventListener('resize', update);
    window.addEventListener('click', later);
    return () => { cancelAnimationFrame(raf); clearTimeout(t); window.removeEventListener('scroll', update, true); window.removeEventListener('resize', update); window.removeEventListener('click', later); };
  }, [onMission, pathname]);

  const pick = (it: LaunchItem) => { if (it.action === 'tour') startTour(); else close(); };
  const setHidden = (v: boolean) => { write(HIDE_KEY, v ? '1' : null); emit(); };
  const centred = view === 'welcome' || view === 'launcher';

  return (
    <>
      {!onMission && (
        <div ref={dock} className="fixed right-0 z-[60] print:hidden" style={{ bottom: pathname === '/benchmark' ? 56 : 16 }}>
          {hidden || covering ? (
            <button type="button" aria-label="Show Scout, the guide" title="Ask Scout"
              onClick={() => { if (hidden) setHidden(false); openScout('menu'); }}
              className={`flex h-12 w-4 items-center justify-center rounded-l-md border border-r-0 border-cyan-300/30 bg-[#050a17]/85 backdrop-blur ${FOCUS}`}>
              <span className="h-1.5 w-1.5 rounded-full bg-[#ffc061] shadow-[0_0_6px_rgba(255,192,97,0.9)]" />
            </button>
          ) : (
            <div className="group relative mr-4">
              <button type="button" onClick={() => openScout('menu')} aria-haspopup="dialog"
                className={`flex h-11 items-center gap-1.5 rounded-full border border-cyan-300/30 bg-[#050a17]/90 pl-0.5 pr-3.5 text-[12px] font-medium text-cyan-50 shadow-[0_10px_30px_-10px_rgba(0,0,0,0.9),0_0_24px_-10px_rgba(95,228,255,0.6)] backdrop-blur-md transition-colors hover:border-cyan-300/55 hover:bg-[#081226] ${FOCUS}`}>
                <Scout size={38} className="-mt-1" />
                Ask Scout
              </button>
              <button type="button" onClick={() => setHidden(true)} aria-label="Hide Scout (a small tab stays at the screen edge)" title="Hide Scout"
                className={`absolute -left-1.5 -top-1.5 grid h-5 w-5 place-items-center rounded-full border border-white/15 bg-[#050a17] text-star-white/60 opacity-100 hover:text-star-white sm:opacity-0 sm:group-hover:opacity-100 sm:focus-visible:opacity-100 ${FOCUS}`}>
                <X className="h-3 w-3" />
              </button>
            </div>
          )}
        </div>
      )}

      <dialog ref={dlg} aria-label="Scout, the OptiTrack guide" onCancel={e => { e.preventDefault(); close(); }}
        onClick={e => { if (e.target === e.currentTarget) close(); }}
        style={centred ? undefined : { inset: 'auto 12px 76px auto', margin: 0 }}
        className={`overflow-y-auto rounded-2xl border border-cyan-300/20 bg-[#050a17]/[0.97] p-0 text-star-white shadow-[0_30px_80px_-30px_rgba(0,0,0,1),0_0_60px_-30px_rgba(95,228,255,0.45)] print:hidden ${centred ? 'm-auto max-h-[calc(100dvh-24px)] w-[min(940px,calc(100vw-24px))] max-w-none backdrop:bg-[#01030a]/75 backdrop:backdrop-blur-[2px]' : 'max-h-[calc(100dvh-100px)] w-[min(390px,calc(100vw-24px))] max-w-none backdrop:bg-black/30'}`}>
        {view && <div className="relative p-4 sm:p-5">
          <span aria-hidden className="pointer-events-none absolute left-0 top-0 h-4 w-4 rounded-tl-2xl border-l border-t border-cyan-300/60" />
          <span aria-hidden className="pointer-events-none absolute right-0 top-0 h-4 w-4 rounded-tr-2xl border-r border-t border-cyan-300/60" />
          <button type="button" onClick={close} aria-label="Close Scout" className={`absolute right-3 top-3 rounded p-1 text-star-white/50 hover:bg-white/5 hover:text-star-white ${FOCUS}`}><X className="h-4 w-4" /></button>
          {view === 'welcome' && <Welcome canTour={!!steps} onPick={pick} />}
          {view === 'launcher' && <>
            <Header mood="excited" size={72} text="Pick one. Each card takes you straight there." back />
            <Heading />
            <Launcher onPick={pick} canTour={!!steps} />
          </>}
          {view === 'menu' && <Menu page={PAGE[pathname] ?? 'this page'} tourSteps={steps?.length ?? 0} onHide={() => { setHidden(true); close(); }} />}
          {view === 'glossary' && <Glossary />}
        </div>}
      </dialog>

      {touring && steps && <TourOverlay key={pathname} steps={steps} onClose={() => set({ touring: false })} onLauncher={() => openScout('launcher')} />}
    </>
  );
}

function Header({ mood, text, size = 64, back = false }: { mood: ScoutMood; text: string; size?: number; back?: boolean }) {
  return (
    <div className="flex items-center gap-3 pr-8">
      <Scout mood={mood} size={size} className="shrink-0" />
      <div className="min-w-0">
        {back && <button type="button" onClick={() => openScout('menu')} className={`mb-1 inline-flex items-center gap-1 rounded font-mono text-[10px] tracking-[0.14em] text-cyan-300/80 hover:text-cyan-100 ${FOCUS}`}><ChevronLeft className="h-3 w-3" /> MENU</button>}
        <div className="relative rounded-xl rounded-tl-sm border border-white/10 bg-white/[0.04] px-3 py-2">
          <Say key={text} text={text} className="text-[13px] leading-relaxed text-star-white/90" />
        </div>
      </div>
    </div>
  );
}

function Heading() {
  return <h2 data-autofocus tabIndex={-1} className="mb-3 mt-5 font-mono text-[11px] tracking-[0.24em] text-cyan-200/80 focus:outline-none">WHAT DO YOU WANT TO DO?</h2>;
}

function Welcome({ canTour, onPick }: { canTour: boolean; onPick: (it: LaunchItem) => void }) {
  const [never, setNever] = useState(true);            // matches the stored flag: shown once unless unticked
  return <>
    <div className="flex flex-col items-start gap-4 pr-6 sm:flex-row sm:items-center">
      <Scout mood="happy" size={96} className="shrink-0" title="Scout, the OptiTrack guide robot" />
      <div className="min-w-0 rounded-xl rounded-tl-sm border border-cyan-300/20 bg-cyan-300/[0.05] px-4 py-3">
        <h2 className="font-orbitron text-lg font-semibold text-star-white">Hi, I’m Scout — I’ll show you OptiTrack in about a minute.</h2>
        <Say text="OptiTrack finds a laser beacon in a camera image, estimates where it is and how sure it is, points a pan/tilt gimbal at it, and recovers when the beacon is lost. That is SIH26169: coarse alignment for mobile free-space optical links."
          className="mt-1.5 text-[13px] leading-relaxed text-slate-300" />
      </div>
    </div>
    <Heading />
    <Launcher onPick={onPick} canTour={canTour} />
    <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-white/8 pt-3">
      <label className="flex cursor-pointer items-center gap-2 text-xs text-slate-400">
        <input type="checkbox" className="accent-cyan-300" checked={never}
          onChange={e => { setNever(e.target.checked); write(WELCOME_KEY, e.target.checked ? '1' : null); }} />
        Don’t show this welcome again
      </label>
      <div className="flex items-center gap-3 font-mono text-[10px] text-slate-500">
        <span>Scripted guide · no AI chat · no data of its own</span>
        <button type="button" onClick={() => openScout('menu')} className={`rounded text-cyan-300/80 hover:text-cyan-100 ${FOCUS}`}>MORE HELP →</button>
      </div>
    </div>
  </>;
}

function Menu({ page, tourSteps, onHide }: { page: string; tourSteps: number; onHide: () => void }) {
  const row = `flex w-full items-center gap-3 rounded-lg border border-white/[0.08] bg-white/[0.02] px-3 py-2.5 text-left transition-colors hover:border-cyan-300/35 hover:bg-cyan-300/[0.05] ${FOCUS}`;
  const icon = 'grid h-8 w-8 shrink-0 place-items-center rounded-lg border border-cyan-300/25 bg-cyan-300/[0.07] text-cyan-200';
  const item = (Icon: typeof Route, label: string, sub: string) => <>
    <span className={icon}><Icon className="h-4 w-4" /></span>
    <span className="min-w-0"><span className="block text-sm text-star-white">{label}</span><span className="block text-[11px] text-slate-400">{sub}</span></span>
  </>;
  return <>
    <Header mood="idle" text={`Hi! You’re on ${page}. What can I help with?`} />
    <h2 data-autofocus tabIndex={-1} className="sr-only">Scout menu</h2>
    <div className="mt-4 space-y-2">
      {tourSteps > 0 && <button type="button" className={row} onClick={startTour}>{item(Route, 'Take the tour of this page', `${tourSteps} short steps · Esc stops`)}</button>}
      <button type="button" className={row} onClick={() => openScout('launcher')}>{item(Sparkles, 'What do you want to do?', 'Demo, benchmark video, hardware, method')}</button>
      <button type="button" className={row} onClick={() => openScout('glossary')}>{item(Search, 'Explain a term', `${Object.keys(GLOSSARY).length} plain-language definitions`)}</button>
      <Link href="/guide#troubleshooting" className={row} onClick={close}>{item(LifeBuoy, 'Something’s not working', 'Phone, camera, laser, ESP32, Chrome permission')}</Link>
    </div>
    <div className="mt-4 flex items-center justify-between gap-3 border-t border-white/8 pt-3">
      <p className="text-[11px] leading-snug text-slate-500">I’m a scripted guide: I can’t chat, and I never show live data of my own.</p>
      <button type="button" onClick={onHide} className={`inline-flex shrink-0 items-center gap-1.5 rounded border border-white/10 px-2 py-1 font-mono text-[10px] text-slate-400 hover:bg-white/5 hover:text-star-white ${FOCUS}`}><EyeOff className="h-3 w-3" /> HIDE SCOUT</button>
    </div>
  </>;
}

function Glossary() {
  const [q, setQ] = useState('');
  const needle = q.trim().toLowerCase();
  const hits = Object.entries(GLOSSARY).filter(([k, g]) => !needle || k.toLowerCase().includes(needle) || g.term.toLowerCase().includes(needle) || g.short.toLowerCase().includes(needle));
  const mood = !needle ? 'thinking' : hits.length ? 'focused' : 'concerned';
  const text = !needle ? 'Type a word you saw on screen, like NIS, lock or HOLD.' : hits.length ? `${hits.length} match${hits.length === 1 ? '' : 'es'}.` : 'I don’t have that one. The full glossary is on the guide page.';
  return <>
    <Header mood={mood} text={text} back />
    <label className="mt-4 flex items-center gap-2 rounded-lg border border-white/10 bg-black/40 px-3 focus-within:border-cyan-300/50">
      <Search className="h-4 w-4 shrink-0 text-star-white/40" />
      <input data-autofocus value={q} onChange={e => setQ(e.target.value)} placeholder="Search terms" aria-label="Search the glossary"
        className="h-10 min-w-0 flex-1 bg-transparent text-sm text-star-white placeholder:text-star-white/30 focus:outline-none" />
    </label>
    <dl className="mt-3 max-h-[46dvh] space-y-2 overflow-y-auto pr-1" aria-live="polite">
      {hits.map(([k, g]) => (
        <div key={k} className="rounded-lg border border-white/[0.07] bg-white/[0.02] p-2.5">
          <dt className="text-[13px] font-medium text-cyan-100">{g.term}</dt>
          <dd className="mt-0.5 text-xs leading-relaxed text-slate-300">{g.short}{g.more && <span className="mt-1 block text-slate-500">{g.more}</span>}</dd>
        </div>
      ))}
    </dl>
    {!hits.length && <Link href="/guide#glossary" onClick={close} className="mt-2 inline-block text-sm text-cyan-300 hover:underline">Open the guide glossary →</Link>}
  </>;
}

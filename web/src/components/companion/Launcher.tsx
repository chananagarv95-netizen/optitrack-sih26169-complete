'use client';

/** "WHAT DO YOU WANT TO DO?" card grid. Items live in src/lib/guide/tours.ts (LAUNCH). */
import Link from 'next/link';
import { ArrowUpRight, BookOpen, Crosshair, Eye, Film, Play, Route, Usb } from 'lucide-react';
import { Chip } from '@/components/ui/fx';
import { LAUNCH, type LaunchItem } from '@/lib/guide/tours';

const ICON: Record<string, typeof Play> = { demo: Play, bench: Film, rig: Usb, mc: Crosshair, method: BookOpen, tour: Route, look: Eye };

export default function Launcher({ onPick, canTour, hide = [] }: {
  /** Called for every choice (links included) so a dialog can close itself. */
  onPick: (item: LaunchItem) => void; canTour: boolean; hide?: string[];
}) {
  const items = LAUNCH.filter(it => !hide.includes(it.id) && (it.action !== 'tour' || canTour));
  const card = 'group relative flex h-full min-w-0 flex-col rounded-xl border border-white/[0.09] bg-gradient-to-b from-white/[0.04] to-white/[0.01] p-3.5 text-left shadow-[inset_0_1px_0_rgba(255,255,255,0.04)] transition-colors duration-150 hover:border-cyan-300/35 hover:from-cyan-300/[0.07] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-cyan-300/70';
  return (
    <ul className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
      {items.map(it => {
        const Icon = ICON[it.id] ?? Play;
        const body = <>
          <span className="flex items-start justify-between gap-2">
            <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg border border-cyan-300/25 bg-cyan-300/[0.07] text-cyan-200 transition-colors group-hover:border-cyan-300/50">
              <Icon className="h-4 w-4" />
            </span>
            <Chip tone={it.tone}>{it.tag}</Chip>
          </span>
          <span className="mt-3 flex items-center gap-1 font-orbitron text-[13px] font-semibold tracking-wide text-star-white">
            {it.title}
            {it.href && <ArrowUpRight className="h-3.5 w-3.5 text-cyan-300/60 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5 motion-reduce:transition-none" />}
          </span>
          <span className="mt-1 text-xs leading-relaxed text-slate-400">{it.blurb}</span>
        </>;
        return (
          <li key={it.id} className="relative min-w-0">
            {it.href
              ? <Link href={it.href} onClick={() => onPick(it)} className={`${card} ${it.also ? 'pb-10' : ''}`}>{body}</Link>
              : <button type="button" onClick={() => onPick(it)} className={`${card} w-full`}>{body}</button>}
            {it.also && (
              <Link href={it.also.href} onClick={() => onPick(it)}
                className="absolute bottom-3 right-3 rounded border border-white/10 bg-black/40 px-2 py-0.5 font-mono text-[10px] text-cyan-200/80 hover:bg-white/5 hover:text-cyan-100">
                {it.also.label} →
              </Link>
            )}
          </li>
        );
      })}
    </ul>
  );
}

'use client';

/**
 * "?" contextual help: <HelpTip term="NIS" /> shows the glossary definition on hover/focus/click.
 * Terms live in src/lib/guide/glossary.ts (one source for tips and the /guide glossary).
 */
import { useState } from 'react';
import { glossary } from '@/lib/guide/glossary';

export default function HelpTip({ term, className = '' }: { term: string; className?: string }) {
  const [open, setOpen] = useState(false);
  const g = glossary(term);
  if (!g) return null;
  return (
    <span className={`relative inline-flex align-middle ${className}`}>
      <button
        type="button"
        aria-label={`What is ${g.term}?`}
        aria-expanded={open}
        onClick={() => setOpen(o => !o)}
        onMouseEnter={() => setOpen(true)}
        onMouseLeave={() => setOpen(false)}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        className="ml-1 inline-flex h-4 w-4 items-center justify-center rounded-full border border-white/25 font-mono text-[9px] leading-none text-star-white/60 hover:border-cyan-300/60 hover:text-cyan-100"
      >
        ?
      </button>
      {open && (
        <span role="tooltip" className="absolute left-1/2 top-5 z-50 w-64 max-w-[calc(100vw-2rem)] -translate-x-1/2 rounded-md border border-white/15 bg-slate-950/95 p-2.5 text-left font-sans text-[11px] normal-case leading-snug tracking-normal text-star-white/85 shadow-xl">
          <b className="block text-[11px] text-cyan-100">{g.term}</b>
          {g.short}
          {g.more && <span className="mt-1 block text-star-white/55">{g.more}</span>}
        </span>
      )}
    </span>
  );
}

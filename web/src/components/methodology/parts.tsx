/** Presentational pieces of the Methodology page (server-renderable; HelpTip and the fx kit are the client parts). */
import type { ReactNode } from 'react';
import { ChevronDown } from 'lucide-react';
import HelpTip from '@/components/guide/HelpTip';
import { HudPanel, Reveal, SectionHeader } from '@/components/ui/fx';
import type { Claim, Label, Method } from './data';

const LABEL_STYLE: Record<Label, string> = {
  MEASURED: 'border-lock-green/45 text-lock-green bg-lock-green/[0.07]',
  CALCULATED: 'border-plasma-blue/45 text-plasma-blue bg-plasma-blue/[0.07]',
  SIMULATED: 'border-signal-gold/45 text-signal-gold bg-signal-gold/[0.07]',
  'SOURCE-REPORTED': 'border-white/25 text-star-white/75 bg-white/[0.04]',
  UNKNOWN: 'border-warn-amber/50 text-warn-amber bg-warn-amber/[0.07]',
};
/** Shape per label so the chips read without colour: filled dot / square / diamond, hollow dot / diamond. */
const LABEL_MARK: Record<Label, string> = {
  MEASURED: 'rounded-full bg-current shadow-[0_0_6px_currentColor]',
  CALCULATED: 'rounded-[1px] bg-current',
  SIMULATED: 'rotate-45 rounded-[1px] bg-current',
  'SOURCE-REPORTED': 'rounded-full border border-current',
  UNKNOWN: 'rotate-45 border border-current',
};
export const LABEL_HELP: Record<Label, string> = {
  MEASURED: 'observed on this software or on the physical rig',
  CALCULATED: 'derived by a stated formula',
  SIMULATED: 'closed-loop runs of the virtual system',
  'SOURCE-REPORTED': 'read from the named source (PS text, code constant, report)',
  UNKNOWN: 'open item: planned measurement',
};
/** Chip text; the Label keys in data.ts (and docs/METHODOLOGY.md) are unchanged. */
const LABEL_TEXT: Record<Label, string> = { MEASURED: 'MEASURED', CALCULATED: 'CALCULATED', SIMULATED: 'VIRTUAL', 'SOURCE-REPORTED': 'SOURCE-REPORTED', UNKNOWN: 'OPEN' };
export const LABELS: Label[] = ['MEASURED', 'CALCULATED', 'SIMULATED', 'SOURCE-REPORTED', 'UNKNOWN'];

function Mark({ l, className = '' }: { l: Label; className?: string }) {
  return <i aria-hidden className={`inline-block h-1.5 w-1.5 shrink-0 ${LABEL_MARK[l]} ${className}`} />;
}

/** Claim label as an instrument chip. */
export function Tag({ l }: { l: Label }) {
  return (
    <span title={LABEL_HELP[l]} className={`inline-flex shrink-0 items-center gap-1.5 self-start whitespace-nowrap rounded-[3px] border px-1.5 py-px font-mono text-[9px] font-semibold tracking-[0.08em] ${LABEL_STYLE[l]}`}>
      <Mark l={l} />{LABEL_TEXT[l]}
    </span>
  );
}

export function Status({ children }: { children: string }) {
  const tone = /NOT/.test(children) ? 'border-warn-amber/40 bg-warn-amber/[0.06] text-warn-amber'
    : /^IMPLEMENTED|DEFAULT/.test(children) ? 'border-lock-green/40 bg-lock-green/[0.06] text-lock-green'
      : 'border-plasma-blue/40 bg-plasma-blue/[0.06] text-plasma-blue';
  return <span className={`inline-block rounded-[3px] border px-1.5 py-px font-mono text-[9px] font-semibold tracking-[0.08em] ${tone}`}>{children}</span>;
}

export function Section({ id, n, title, tips, tour, sub, children }: {
  id: string; n: string; title: string; tips?: string[]; tour?: string; sub?: ReactNode; children: ReactNode;
}) {
  return (
    <section id={id} data-tour={tour} className="mb-16 scroll-mt-32 lg:scroll-mt-24">
      <SectionHeader index={n} title={<>{title}{tips?.map(t => <HelpTip key={t} term={t} />)}</>} sub={sub} />
      <Reveal>{children}</Reveal>
    </section>
  );
}

export function P({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <p className={`mb-3 text-[13.5px] leading-relaxed text-star-white/70 ${className}`}>{children}</p>;
}

/** Small uppercase instrument label. */
export function Kicker({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <div className={`mb-2 font-mono text-[10px] tracking-[0.16em] text-star-white/45 ${className}`}>{children}</div>;
}

export function ClaimList({ claims, dense = false }: { claims: Claim[]; dense?: boolean }) {
  if (!claims.length) return null;
  return (
    <ul className={dense ? 'space-y-2' : 'space-y-2.5'}>
      {claims.map(c => (
        <li key={c.t} className="flex gap-2.5">
          <Tag l={c.l} />
          <span className="min-w-0 text-[12.5px] leading-snug text-star-white/80">
            {c.t}
            <span className="mt-0.5 block [overflow-wrap:anywhere] font-mono text-[9.5px] text-star-white/35">{c.src}</span>
          </span>
        </li>
      ))}
    </ul>
  );
}

/** Legend of the five claim labels. */
export function LabelLegend({ className = '' }: { className?: string }) {
  return (
    <ul className={`grid grid-cols-1 gap-x-5 gap-y-2 sm:grid-cols-2 ${className}`}>
      {LABELS.map(l => (
        <li key={l} className="flex items-start gap-2 text-[12px] leading-snug text-star-white/65"><Tag l={l} /><span>{LABEL_HELP[l]}</span></li>
      ))}
    </ul>
  );
}

/** Method A-V as an accordion card (native <details>: keyboard, find-in-page and no-JS work). Hash #m-X opens it. */
export function MethodCard({ m }: { m: Method }) {
  return (
    <HudPanel as="div" className="!p-0">
      <details id={`m-${m.id}`} data-method className="group scroll-mt-32 lg:scroll-mt-24">
        <summary className="flex cursor-pointer list-none items-start gap-3 rounded-xl p-4 outline-none transition-colors hover:bg-white/[0.025] focus-visible:ring-1 focus-visible:ring-cyan-300/60 sm:p-5 [&::-webkit-details-marker]:hidden">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-plasma-blue/30 bg-plasma-blue/10 font-orbitron text-[13px] font-bold text-plasma-blue shadow-[0_0_14px_-6px_rgba(0,212,255,0.8)] group-open:border-cyan-300/60 group-open:text-cyan-100">{m.id}</span>
          <span className="min-w-0 flex-1">
            <span className="block text-[15px] font-semibold leading-tight text-star-white">
              {m.title}{m.tips?.map(t => <HelpTip key={t} term={t} />)}
            </span>
            {m.status && <span className="mt-1.5 flex flex-wrap gap-1.5">{m.status.map(s => <Status key={s}>{s}</Status>)}</span>}
            <span className="mt-2 flex flex-wrap items-center gap-1.5" aria-hidden>
              {m.claims.map(c => <Mark key={c.t} l={c.l} className={`!h-2 !w-2 ${LABEL_STYLE[c.l].split(' ')[1]}`} />)}
            </span>
          </span>
          <ChevronDown size={16} aria-hidden className="mt-1.5 shrink-0 text-star-white/40 transition-transform duration-300 group-open:rotate-180 group-open:text-cyan-200" />
        </summary>
        <div className="border-t border-white/[0.06] px-4 pb-4 pt-3.5 sm:px-5 sm:pb-5">
          {m.body.map(b => <P key={b.slice(0, 32)} className="!text-[13px]">{b}</P>)}
          <div className="mt-3 border-t border-white/[0.06] pt-3">
            <ClaimList claims={m.claims} dense />
          </div>
          <p className="mt-3 [overflow-wrap:anywhere] font-mono text-[10px] leading-relaxed text-plasma-blue/60">
            <span className="text-star-white/35">CODE </span>{m.impl.join(' · ')}
          </p>
        </div>
      </details>
    </HudPanel>
  );
}

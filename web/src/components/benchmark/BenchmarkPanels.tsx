"use client";
import { useState } from 'react';
import type { Explanation } from '@/lib/benchmark/analysis';
import type { PsRow, Status, Tag, Value, compareRuns } from '@/lib/benchmark/compliance';
import { HudPanel, StatusDot, TABLE_HEAD, TABLE_ROW, type Tone } from '@/components/ui/fx';

const STATUS_TONE: Record<Status, string> = {
  PASS: 'border-lock-green/40 bg-lock-green/10 text-lock-green',
  FAIL: 'border-alert-red/40 bg-alert-red/10 text-alert-red',
  PENDING: 'border-signal-gold/35 bg-signal-gold/10 text-signal-gold',
  'NOT VERIFIED': 'border-white/20 bg-white/5 text-star-white/60',
  'INFEASIBLE UNDER ASSUMPTIONS': 'border-warn-amber/40 bg-warn-amber/10 text-warn-amber',
};
const STATUS_DOT: Record<Status, Tone> = { PASS: 'lock', FAIL: 'alert', PENDING: 'warn', 'NOT VERIFIED': 'muted', 'INFEASIBLE UNDER ASSUMPTIONS': 'warn' };
const TAG_TONE: Record<Tag, string> = {
  MEASURED: 'text-lock-green/80', CALCULATED: 'text-plasma-blue', SIMULATED: 'text-signal-gold', 'SOURCE-REPORTED': 'text-star-white/55', 'NOT VERIFIED': 'text-star-white/40',
};

/** Display names only; the stored/enum values (NOT VERIFIED, SIMULATED) are unchanged. */
const SHOWN: Record<string, string> = { 'NOT VERIFIED': 'OPEN', PENDING: 'OPEN', SIMULATED: 'VIRTUAL' };
export const Badge = ({ status }: { status: Status }) =>
  <span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded border px-1.5 py-0.5 font-mono text-[9px] tracking-[0.1em] ${STATUS_TONE[status]}`}><StatusDot tone={STATUS_DOT[status]} />{SHOWN[status] ?? status}</span>;
export const TagLabel = ({ tag }: { tag: Tag }) => <span className={`font-mono text-[9px] tracking-[0.12em] ${TAG_TONE[tag]}`}>{SHOWN[tag] ?? tag}</span>;

export function Section({ step, title, children, aside, tour }: { step?: string; title: string; children: React.ReactNode; aside?: React.ReactNode; tour?: string }) {
  return <HudPanel tour={tour} className="min-w-0 bg-black/35">
    <header className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.06] pb-2.5">
      <h2 className="min-w-0 font-orbitron text-sm tracking-[0.08em] text-star-white">{step && <span className="mr-2 text-cyan-300/80">{step}</span>}{title}</h2>
      {aside}
    </header>
    {children}
  </HudPanel>;
}

export function ValuesGrid({ values }: { values: Value[] }) {
  return <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
    {values.map(v => <div key={v.key} className="relative overflow-hidden rounded-lg border border-white/[0.08] bg-black/30 p-2.5 transition-colors hover:border-cyan-300/25"><span aria-hidden className="absolute inset-y-0 left-0 w-0.5 bg-cyan-300/35" />
      <div className="flex items-center justify-between gap-2"><span className="font-mono text-[9px] tracking-[0.14em] text-star-white/45">{v.label.toUpperCase()}</span><TagLabel tag={v.tag} /></div>
      <div className="mt-1 font-mono text-[13px] tabular-nums text-star-white [overflow-wrap:anywhere]">{v.value}</div>
      {v.note && <div className="mt-0.5 text-[10px] text-star-white/40">{v.note}</div>}
    </div>)}
  </div>;
}

export function PsTable({ rows }: { rows: PsRow[] }) {
  return <div className="overflow-x-auto rounded-lg border border-white/[0.06]">
    <table className="w-full min-w-[760px] border-collapse text-left text-[12px]">
      <thead className={TABLE_HEAD}><tr>
        <th className="px-2 py-2 pr-3">REQUIREMENT</th><th className="py-2 pr-3">MEASURED</th><th className="py-2 pr-3">STATUS</th><th className="py-2 pr-2">EVIDENCE</th>
      </tr></thead>
      <tbody>{rows.map(r => <tr key={r.id} className={`${TABLE_ROW} align-top`}>
        <td className="px-2 py-2 pr-3"><span className="font-mono text-cyan-300/80">{r.id}</span> <span className="text-star-white/85">{r.requirement}</span></td>
        <td className="py-2 pr-3 font-mono tabular-nums text-star-white/80">{r.measured}<div><TagLabel tag={r.tag} /></div></td>
        <td className="py-2 pr-3"><Badge status={r.status} /></td>
        <td className="py-2 pr-2 text-[11px] text-star-white/50">{r.evidence}</td>
      </tr>)}</tbody>
    </table>
  </div>;
}

export function Explanations({ items }: { items: Explanation[] }) {
  const [all, setAll] = useState(false);
  if (!items.length) return <p className="text-sm text-lock-green/80">No acquisition failure, loss or unrecovered event in this run.</p>;
  const shown = all ? items : items.slice(0, 4);
  return <div className="space-y-2">
    {shown.map((x, k) => <details key={k} open={k === 0} className="rounded-lg border border-white/10 bg-white/[0.02] p-3 transition-colors open:border-warn-amber/25 open:bg-warn-amber/[0.03]">
      <summary className="cursor-pointer text-sm"><span className="font-mono text-[10px] tracking-[0.12em] text-warn-amber">{x.status}</span> <span className="text-star-white">{x.title}</span> <span className="text-[11px] text-star-white/40">frames {x.frames[0]}–{x.frames[1]}</span></summary>
      <dl className="mt-2 grid gap-1.5 text-[12px] sm:grid-cols-[170px_1fr]">
        {([['STATUS', x.status], ['WHY', x.why], ['WHAT THE TRACKER DID', x.did], ['WHAT IT EXPECTED', x.expected], ['WHAT LIMIT WAS HIT', x.limit], ['FEASIBLE?', x.feasible], ['WHAT HAPPENED NEXT', x.next]] as const).map(([k, v]) =>
          <div key={k} className="contents"><dt className="font-mono text-[9px] tracking-[0.14em] text-star-white/40">{k}</dt><dd className="m-0 text-star-white/80">{v}</dd></div>)}
      </dl>
    </details>)}
    {items.length > 4 && <button type="button" onClick={() => setAll(a => !a)} className="font-mono text-[10px] text-cyan-300/80 hover:text-cyan-200">{all ? 'show fewer' : `show all ${items.length} events`}</button>}
  </div>;
}

export function CompareView({ result, a, b }: { result: ReturnType<typeof compareRuns>; a: string; b: string }) {
  return <div className="space-y-2">
    <div className="flex flex-wrap items-center gap-2 text-sm"><span className={`rounded border px-2 py-0.5 font-mono text-[10px] tracking-[0.1em] ${result.verdict === 'COMPARABLE' ? 'border-lock-green/40 text-lock-green' : 'border-warn-amber/40 text-warn-amber'}`}>{result.verdict}</span></div>
    {result.reasons.length > 0 && <ul className="list-disc space-y-0.5 pl-5 text-[12px] text-warn-amber/85">{result.reasons.map(r => <li key={r}>{r}</li>)}</ul>}
    <div className="overflow-x-auto rounded-lg border border-white/[0.06]"><table className="w-full min-w-[520px] text-left text-[12px] [&_td]:px-2 [&_th]:px-2">
      <thead className={TABLE_HEAD}><tr><th className="py-1.5">METRIC (MEASURED)</th><th className="py-1.5">{a}</th><th className="py-1.5">{b}</th><th className="py-1.5">B − A</th></tr></thead>
      <tbody>{result.rows.map(r => <tr key={r.label} className={TABLE_ROW}><td className="py-1.5 text-star-white/70">{r.label}</td><td className="py-1.5 font-mono tabular-nums">{r.a}</td><td className="py-1.5 font-mono tabular-nums">{r.b}</td><td className="py-1.5 font-mono text-star-white/60">{r.delta}</td></tr>)}</tbody>
    </table></div>
  </div>;
}

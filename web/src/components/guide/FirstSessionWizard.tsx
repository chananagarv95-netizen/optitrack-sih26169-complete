'use client';

/** "Run your first session": pick a source, then step through the same seven steps with that source's actions. */
import { useState } from 'react';
import Link from 'next/link';
import { WIZARD, WIZARD_STEPS } from '@/lib/guide/content';
import { ControlButton } from '@/components/ui/controls';
import CopyCommand from './CopyCommand';

export default function FirstSessionWizard() {
  const [src, setSrc] = useState<keyof typeof WIZARD>('sim');
  const [i, setI] = useState(0);
  const step = WIZARD[src].steps[i];
  return (
    <div className="rounded-xl border border-white/10 bg-white/[0.02] p-4">
      <div className="flex flex-wrap gap-2">
        {Object.entries(WIZARD).map(([id, w]) => (
          <ControlButton key={id} size="sm" selected={src === id} onClick={() => { setSrc(id); setI(0); }}>{w.name}</ControlButton>
        ))}
      </div>
      <ol className="mt-4 flex flex-wrap gap-1.5" aria-label="Session steps">
        {WIZARD_STEPS.map((s, k) => (
          <li key={s}>
            <button type="button" onClick={() => setI(k)} aria-current={k === i ? 'step' : undefined}
              className={`rounded border px-2 py-1 font-mono text-[10px] ${k === i ? 'border-cyan-300/50 bg-cyan-300/15 text-cyan-100' : k < i ? 'border-lock-green/30 text-lock-green/80' : 'border-white/10 text-star-white/45'}`}>
              {k + 1}. {s}
            </button>
          </li>
        ))}
      </ol>
      <div className="mt-4 min-h-[112px] rounded-lg border border-white/8 bg-black/40 p-3" aria-live="polite">
        <div className="font-mono text-[10px] tracking-[0.14em] text-star-white/45">STEP {i + 1} / {WIZARD_STEPS.length} · {WIZARD_STEPS[i].toUpperCase()} · {WIZARD[src].name.toUpperCase()}</div>
        <p className="mt-2 text-sm leading-relaxed text-star-white/85">{step.text}</p>
        {step.cmd && <CopyCommand cmd={step.cmd} />}
        {step.link && <Link href={step.link.href} className="mt-2 inline-block text-sm text-cyan-300 underline-offset-2 hover:underline">Open {step.link.label} →</Link>}
      </div>
      <div className="mt-3 flex justify-between">
        <ControlButton size="sm" disabled={i === 0} onClick={() => setI(i - 1)}>← Back</ControlButton>
        <ControlButton size="sm" variant="primary" disabled={i === WIZARD_STEPS.length - 1} onClick={() => setI(i + 1)}>Next →</ControlButton>
      </div>
    </div>
  );
}

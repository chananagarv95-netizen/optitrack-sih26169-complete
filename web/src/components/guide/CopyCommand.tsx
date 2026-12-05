'use client';

/** A shell command with a COPY COMMAND button. The text stays selectable when the clipboard is blocked. */
import { useState } from 'react';

export default function CopyCommand({ cmd }: { cmd: string }) {
  const [state, setState] = useState<'' | 'COPIED' | 'SELECT + COPY MANUALLY'>('');
  async function copy() {
    try { await navigator.clipboard.writeText(cmd); setState('COPIED'); }
    catch { setState('SELECT + COPY MANUALLY'); }
    setTimeout(() => setState(''), 1800);
  }
  return (
    <div className="mt-2 flex min-w-0 items-start gap-2 rounded border border-white/10 bg-black/60 p-2">
      <code className="min-w-0 flex-1 whitespace-pre-wrap break-all font-mono text-[11px] leading-relaxed text-cyan-200">{cmd}</code>
      <button type="button" onClick={copy}
        className="shrink-0 rounded border border-cyan-300/30 bg-cyan-300/10 px-2 py-1 font-mono text-[9px] tracking-[0.12em] text-cyan-100 hover:bg-cyan-300/20 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-cyan-300/70">
        {state || 'COPY COMMAND'}
      </button>
    </div>
  );
}

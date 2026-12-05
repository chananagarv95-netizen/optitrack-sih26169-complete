'use client';

/**
 * Gimbal quick start: a live checklist for the real rig. The automatic rows read GIMBAL-LAUNCHER/gimbal_launcher.py's
 * /health on this Mac every 2 s; the physical rows are ticked by the operator (remembered in this browser).
 * START BACKEND asks the launcher to run the fixed backend command, then opens the Gimbal tab already connected.
 */
import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import Link from 'next/link';
import { ControlButton } from '@/components/ui/controls';
import { StatusDot } from '@/components/ui/fx';
import CopyCommand from './CopyCommand';

const LAUNCHER = 'http://127.0.0.1:8764';
const LAUNCH_CMD = 'python3 ~/SIH-Optical-Tracking-Phase1/GIMBAL-LAUNCHER/gimbal_launcher.py';
const STORE = 'optitrack.rigcheck.v1';
type Health = { running: boolean; esp32: boolean; mode: string; gimbal?: string; link: string | null; key: string | null };

const MANUAL: [id: string, title: string, hint: string][] = [
  ['power', 'Servo power on', '5 V supply to the servos, ESP32 ground shared, nothing touching the gimbal.'],
  ['phone', 'Phone ready', 'Unlocked, camera app closed, USB debugging allowed, Do Not Disturb on.'],
  ['laser', 'Laser ready', 'Red laser pointer in hand, dot inside the camera view, no shiny surface behind it.'],
  ['hand', 'Hand under the phone', 'Starting the backend resets the ESP32: the servos go limp for ~2 s, then hold the saved centre.'],
];

// Ticks live in localStorage (per browser); `mem` keeps them for this visit when storage is blocked (private window).
let mem = '{}';
const EVT = 'optitrack-rigcheck';
function readTicks() { try { return localStorage.getItem(STORE) ?? mem; } catch { return mem; } }
function writeTicks(v: Record<string, boolean>) {
  mem = JSON.stringify(v);
  try { if (Object.keys(v).length) localStorage.setItem(STORE, mem); else localStorage.removeItem(STORE); } catch { /* memory only */ }
  window.dispatchEvent(new Event(EVT));
}
function subscribe(cb: () => void) {
  window.addEventListener('storage', cb); window.addEventListener(EVT, cb);
  return () => { window.removeEventListener('storage', cb); window.removeEventListener(EVT, cb); };
}

function Row({ n, title, ok, hint, children }: { n: number; title: string; ok: boolean | null; hint: React.ReactNode; children?: React.ReactNode }) {
  return (
    <li className={`grid grid-cols-[1.5rem_minmax(0,1fr)] gap-x-3 rounded-lg border px-3 py-2.5 transition-colors ${ok ? 'border-lock-green/30 bg-lock-green/[0.05]' : 'border-white/10 bg-white/[0.02]'}`}>
    <span className={`mt-0.5 flex h-6 w-6 items-center justify-center rounded-full border font-mono text-[11px] ${ok ? 'border-lock-green/60 bg-lock-green/20 text-lock-green' : 'border-white/20 text-star-white/50'}`}>{ok ? '✓' : n}</span>
    <div className="min-w-0">
      <div className="flex flex-wrap items-center gap-2 text-sm text-slate-100">{title}{ok === null ? null : <StatusDot tone={ok ? 'lock' : 'warn'} pulse={!ok} />}{children}</div>
      <div className="mt-0.5 text-xs leading-relaxed text-slate-400">{hint}</div>
    </div>
  </li>
);
}

export default function RigCheck() {
  const [h, setH] = useState<Health | null>(null);
  const [reach, setReach] = useState<boolean | null>(null);
  const raw = useSyncExternalStore(subscribe, readTicks, () => '{}');
  const ticks = useMemo<Record<string, boolean>>(() => { try { return JSON.parse(raw); } catch { return {}; } }, [raw]);
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);

  const tick = (id: string) => writeTicks({ ...ticks, [id]: !ticks[id] });

  const probe = useCallback(async () => {
    try {
      const r = await fetch(`${LAUNCHER}/health`, { cache: 'no-store' });
      setH(await r.json()); setReach(true);
    } catch { setH(null); setReach(false); }
  }, []);
  useEffect(() => {
    const first = setTimeout(() => void probe(), 0);
    const id = setInterval(() => void probe(), 2000);
    return () => { clearTimeout(first); clearInterval(id); };
  }, [probe]);

  async function start() {
    setBusy(true); setMsg('Starting the backend on the Mac …');
    try {
      const j = await (await fetch(`${LAUNCHER}/start`, { method: 'POST', cache: 'no-store' })).json();
      if (j.key) { setMsg('Backend running. Opening the Gimbal console …'); window.location.href = `/dashboard#gimbal&bridge=${encodeURIComponent(j.link)}&key=${encodeURIComponent(j.key)}`; }
      else setMsg(j.error ?? 'The launcher did not start the backend.');
    } catch { setMsg('Launcher not reachable: run the command in step 1, then try again.'); }
    finally { setBusy(false); void probe(); }
  }

  const auto: [title: string, ok: boolean | null, hint: React.ReactNode][] = [
    ['Launcher running on this Mac', reach, reach ? 'gimbal_launcher.py answers on 127.0.0.1:8764.' : <>Open Terminal once and leave it open:<CopyCommand cmd={LAUNCH_CMD} /><span className="text-[11px]">Chrome / Edge: allow local-network access when asked.</span></>],
    ['ESP32 connected', reach ? !!h?.esp32 : null, h?.esp32 ? 'Serial port /dev/cu.usbserial-5A770550981 present.' : 'Plug the ESP32 into the Mac (data cable).'],
    ['Final 3D gimbal selected', reach ? h?.gimbal === 'final-3d' : null, h?.gimbal === 'final-3d' ? `ESP32 firmware, saved centre, profile codex3d (${h.mode === 'mock' ? 'MOCK: nothing moves' : 'servos live'}).` : 'Restart the launcher without --cardboard.'],
  ];
  const manualDone = MANUAL.filter(([id]) => ticks[id]).length;
  const autoDone = auto.filter(([, ok]) => ok).length;
  const total = auto.length + MANUAL.length + 1, done = autoDone + manualDone + (h?.running ? 1 : 0);
  const ready = autoDone === auto.length && manualDone === MANUAL.length;


  return (
    <div className="rounded-xl border border-cyan-300/20 bg-gradient-to-b from-cyan-300/[0.05] to-transparent p-4" data-testid="guide-rigcheck">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="font-mono text-[10px] tracking-[0.16em] text-cyan-200/80">LIVE RIG CHECK · {done} / {total} READY</div>
        <div className="h-1.5 w-full max-w-xs overflow-hidden rounded bg-white/10 sm:w-64">
          <div className="h-full rounded bg-gradient-to-r from-cyan-300 to-lock-green transition-all duration-500" style={{ width: `${Math.round((100 * done) / total)}%` }} />
        </div>
      </div>
      <ol className="mt-3 space-y-2">
        {auto.map(([title, ok, hint], k) => <Row key={title} n={k + 1} title={title} ok={ok} hint={hint} />)}
        {MANUAL.map(([id, title, hint], k) => (
          <Row key={id} n={auto.length + k + 1} title={title} ok={!!ticks[id]} hint={hint}>
            <button type="button" onClick={() => tick(id)} aria-pressed={!!ticks[id]}
              className={`ml-auto rounded border px-2 py-0.5 font-mono text-[10px] ${ticks[id] ? 'border-lock-green/50 text-lock-green' : 'border-cyan-300/40 text-cyan-200 hover:bg-cyan-300/10'}`}>
              {ticks[id] ? 'DONE' : 'MARK DONE'}
            </button>
          </Row>
        ))}
        <Row n={total} title="Start the backend and track" ok={!!h?.running}
          hint={h?.running ? 'Backend running: open the console, press TRACK [g], move the laser. E-STOP is [x].' : ready ? 'Everything is ready.' : 'Finish the steps above first.'}>
          <span className="ml-auto flex gap-2">
            {h?.running && h.link && h.key
              ? <Link href={`/dashboard#gimbal&bridge=${encodeURIComponent(h.link)}&key=${encodeURIComponent(h.key)}`} className="rounded border border-lock-green/50 bg-lock-green/10 px-3 py-1 font-mono text-[11px] text-lock-green hover:bg-lock-green/20">OPEN CONSOLE →</Link>
              : <ControlButton size="sm" variant="primary" disabled={!ready || busy} onClick={() => void start()}>START BACKEND</ControlButton>}
          </span>
        </Row>
      </ol>
      {msg && <p className="mt-2 font-mono text-[11px] text-star-white/70" aria-live="polite">{msg}</p>}
      <button type="button" onClick={() => writeTicks({})}
        className="mt-2 font-mono text-[10px] text-star-white/40 hover:text-star-white/70">reset checklist</button>
    </div>
  );
}

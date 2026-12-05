'use client';

/**
 * GIMBAL mode: the operator console of the REAL phone-on-gimbal rig, in the dashboard.
 *
 * A website cannot reach USB devices, so the Mac runs the proven hardware backend
 * (OPTITRACK-REAL-CAMERA-IMPL/software/demo_phone.py --web: phone camera over USB, detector, Darkhorse tracker,
 * controller, ESP32 serial, safety). This page connects to its local link (web_bridge.py, 127.0.0.1 only, per-run key)
 * and shows exactly what the Python console shows: the ORIGINAL frames the detector processes, the TRACKED frames
 * with the console's overlays, every console panel, and the console's buttons. A button here goes through the SAME
 * action handling as the console window (TRACK arms, HOLD holds with PWM on, E-STOP latches).
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import TimeSeriesChart, { type Series } from '@/components/analytics/TimeSeriesChart';
import CodexSceneMount, { type CodexSceneHandle } from '@/components/three/CodexSceneMount';
import { ControlButton } from '@/components/ui/controls';
import HelpTip from '@/components/guide/HelpTip';
import { HudFrame, HudPanel, StatusDot, stateTone, type Tone } from '@/components/ui/fx';
import { brand, healthStrip, startupSteps, type Health, type Num, type Pair, type Status, type StepTone } from '@/lib/guide/hardwareStatus';

const BUTTONS: [action: string, label: string, key: string, hint: string][] = [
  ['CALIBRATE', 'CALIBRATE', 'c', 'step + latency test'], ['TEST', 'TEST', 't', 'layers + 2° move'],
  ['TRACK', 'TRACK', 'g', 'start loop'], ['HOLD', 'HOLD', ' ', 'servos hold'], ['ESTOP', 'E-STOP', 'x', 'immediate'],
  ['TOGGLE_TRACKER', 'TRACKER', 'b', ''], ['CYCLE_SEARCH', 'SEARCH', 's', ''], ['HOME', 'HOME', 'h', 'neutral'],
  ['RESET', 'RESET', 'r', 'to SEARCH'],
];
const LAUNCHER = 'http://127.0.0.1:8764';             // GIMBAL-LAUNCHER/gimbal_launcher.py: starts / stops START below
const LAUNCH_CMD = 'python3 ~/SIH-Optical-Tracking-Phase1/GIMBAL-LAUNCHER/gimbal_launcher.py';
const START = '.venv/bin/python demo_phone.py --mode real --port /dev/cu.usbserial-5A770550981 --protocol codex --profile codex3d --colour red --size 1280x720 --search hold --start-pose 0 0 --web';   // FINAL 3D gimbal (OPTITRACK-FINAL-GIMBAL/software)

const PHASE_TIP: Record<string, string> = { PREVIEW: 'PREVIEW', TRACKING: 'ARMED', HOLDING: 'HOLD', ESTOP: 'E_STOP' };
const f = (v: Num, d = 1, u = '') => (v == null || !Number.isFinite(v) ? '—' : `${v.toFixed(d)}${u}`);
const sgn = (v: Num, d = 2) => (v == null || !Number.isFinite(v) ? '—' : `${v >= 0 ? '+' : ''}${v.toFixed(d)}`);
const pair = (p: Pair, d = 2) => (p ? `${sgn(p[0], d)}, ${sgn(p[1], d)}` : '—');

function tone(state?: string) {
  if (state === 'TRACK' || state === 'TRACKING' || state === 'OK') return 'text-lock-green border-lock-green/40 bg-lock-green/10';
  if (state === 'ACQUIRE' || state === 'REACQUIRE' || state === 'DEGRADED' || state === 'WAIT' || state === 'HOLDING' || state === 'PREVIEW')
    return 'text-warn-amber border-warn-amber/40 bg-warn-amber/10';
  if (state === 'LOST' || state === 'SAFE_STOP' || state === 'ESTOP' || state === 'FAIL') return 'text-alert-red border-alert-red/40 bg-alert-red/10';
  return 'text-plasma-blue border-plasma-blue/30 bg-plasma-blue/8';
}

function Panel({ title, children, className = '' }: { title: React.ReactNode; children: React.ReactNode; className?: string }) {
  return <HudPanel as="div" className={className}>
    <h3 className="mb-2 flex items-center gap-1.5 border-b border-white/[0.06] pb-1.5 font-mono text-[10px] tracking-[0.16em] text-star-white/50"><span aria-hidden className="h-2.5 w-0.5 bg-cyan-300/60" />{title}</h3>{children}
  </HudPanel>;
}

function KV({ k, v, cls = '' }: { k: React.ReactNode; v: React.ReactNode; cls?: string }) {
  return <div className="flex justify-between gap-3 border-b border-dashed border-white/[0.05] py-0.5 font-mono text-[11px] tabular-nums last:border-b-0"><span className="text-star-white/45">{k}</span><span className={`text-right ${cls}`}>{v}</span></div>;
}

/** Health cell: [text colour, top accent bar, dot tone, pulse]. */
const HEALTH_TONE: Record<Health, [string, string, Tone, boolean]> = {
  CONNECTED: ['text-lock-green', 'bg-lock-green/70', 'lock', false], RUNNING: ['text-lock-green', 'bg-lock-green', 'lock', true],
  READY: ['text-plasma-blue', 'bg-plasma-blue/60', 'info', false], DEGRADED: ['text-warn-amber', 'bg-warn-amber', 'warn', true],
  LOST: ['text-alert-red', 'bg-alert-red', 'alert', true], 'SAFE STOP': ['text-alert-red', 'bg-alert-red', 'alert', true],
  UNAVAILABLE: ['text-star-white/45', 'bg-white/15', 'muted', false], OFF: ['text-star-white/45', 'bg-white/15', 'muted', false],
};
const STEP_TONE: Record<StepTone, [string, string]> = {
  ok: ['OK', 'text-lock-green border-lock-green/40'], wait: ['WAITING', 'text-warn-amber border-warn-amber/40'],
  fail: ['BLOCKED', 'text-alert-red border-alert-red/50'], info: ['NOTE', 'text-plasma-blue border-plasma-blue/30'],
};

/** SYSTEM HEALTH: one cell per subsystem, from live status fields only (st = null → UNAVAILABLE). */
function HealthStrip({ st }: { st: Status | null }) {
  return <div className="grid grid-cols-2 gap-px overflow-hidden rounded-lg border border-white/10 bg-white/[0.08] sm:grid-cols-5 xl:grid-cols-10" data-testid="gimbal-health" aria-label="System health">
    {healthStrip(st).map(c => {
      const [text, bar, dot, pulse] = HEALTH_TONE[c.state];
      return <div key={c.name} className={`relative min-w-0 bg-[#060912] px-2 pb-1.5 pt-2 font-mono ${text}`} title={`${c.name}: ${c.state} — ${brand(c.detail)}`}>
        <span aria-hidden className={`absolute inset-x-0 top-0 h-0.5 ${bar}`} />
        <div className="text-[9px] tracking-[0.14em] text-star-white/50">{c.name}</div>
        <div className="flex items-center gap-1.5 text-[11px] font-bold"><StatusDot tone={dot} pulse={pulse} />{c.state}</div>
        <div className="truncate text-[9px] text-star-white/50">{brand(c.detail)}</div>
      </div>;
    })}
  </div>;
}

/** REAL-HARDWARE STARTUP ASSISTANT: expected / current / next action per step, from the same live status. Advice only: it never sends an action. */
function StartupAssistant({ st, stale }: { st: Status | null; stale: boolean }) {
  const steps = st ? startupSteps(st) : [];
  const nextIdx = steps.findIndex(s => s.tone === 'fail' || s.tone === 'wait');
  return <details open className="rounded-xl border border-white/[0.09] bg-gradient-to-b from-white/[0.035] to-white/[0.01] p-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.04)]" data-testid="gimbal-assistant">
    <summary className="cursor-pointer font-mono text-[10px] tracking-[0.16em] text-star-white/45">
      REAL-HARDWARE STARTUP ASSISTANT
      <span className="ml-2 normal-case tracking-normal text-star-white/70">
        {!st ? '· connect first: press START BACKEND (gimbal_launcher.py open in Terminal, command at the bottom), or run demo_phone.py --web and open the link it prints'
          : nextIdx < 0 ? '· all steps OK' : `· next: ${nextIdx + 1}. ${steps[nextIdx].title}`}
      </span>
    </summary>
    {stale && st && <p className="mt-2 font-mono text-[11px] text-warn-amber">LINK STALE: these are the last values received, not live.</p>}
    {st && <ol className="mt-3 space-y-1.5">
      {steps.map((s, i) => (
        <li key={s.title} className={`grid gap-x-3 gap-y-0.5 rounded border px-3 py-2 text-[11px] transition-colors md:grid-cols-[minmax(0,14rem)_5.5rem_minmax(0,1fr)_minmax(0,1fr)] ${i === nextIdx ? 'border-cyan-300/40 bg-cyan-300/[0.06] shadow-[inset_2px_0_0_rgba(103,232,249,0.8)]' : 'border-white/8'}`}>
          <span className="text-star-white/85">{i + 1}. {s.title}{s.help && <HelpTip term={s.help} />}
            <span className="block text-[10px] text-star-white/40">expected: {s.expected}</span></span>
          <span><span className={`rounded border px-1.5 font-mono text-[10px] ${STEP_TONE[s.tone][1]}`}>{STEP_TONE[s.tone][0]}</span></span>
          <span className="font-mono text-star-white/65"><span className="text-star-white/35">now </span>{s.current}</span>
          <span className="text-star-white/70"><span className="font-mono text-star-white/35">next </span>{s.next}
            {s.guide && s.tone !== 'ok' && <a href={`/guide#${s.guide}`} target="_blank" rel="noreferrer" className="ml-1 text-cyan-300/80 hover:underline">help</a>}</span>
        </li>))}
    </ol>}
  </details>;
}

/** FINAL 3D GIMBAL: what changed since the cardboard rig, each item labelled by how it is known. Static text. */
const NEW: [tag: 'MEASURED' | 'TUNED' | 'NEW' | 'TESTED', text: string][] = [
  ['NEW', 'Start backend now runs the final 3D gimbal (ESP32 firmware, profile codex3d, 1280x720). The old rig stays available with gimbal_launcher.py --cardboard.'],
  ['MEASURED', 'Centre set by the operator, then saved in the ESP32 (NVS): pan 1800 µs (direction −1), tilt 1568 µs (+1). After a reboot the firmware reports config_source SAVED.'],
  ['MEASURED', 'Travel verified with the camera before saving: a resting laser dot had to move on every 4° step (no stall). Pan ±20°, tilt ±12°, slew 30°/s (the firmware ceiling).'],
  ['MEASURED', 'Portrait phone mount: frames rotated 90° clockwise, so the image is upright. Phone accelerometer roll 89°.'],
  ['MEASURED', 'Camera gain per commanded degree: pan 18.5 px/°, tilt 17.0 px/°. Gear play on reversal: about 1.8° pan, 0.8–2.1° tilt.'],
  ['MEASURED', 'First live run: 30 fps camera, about 120 ms capture-to-Mac delay, 27 ms serial round trip. A still dot is held within about 0.2° on pan. Hand swings above 30°/s fall behind (firmware slew cap).'],
  ['NEW', 'Live tracking graphs (pointing error, gimbal vs laser direction) and a 3D gimbal that turns with the real pan / tilt, on this page. The same graph is drawn in the Mac console and in every recorded MP4.'],
  ['NEW', 'MOVE commands are sent from a background thread, so the camera loop no longer waits 27 ms per command. HOLD and E-STOP stay synchronous and always win.'],
  ['TUNED', 'Command rate 15 → 20 Hz: error at rest 5.5 → 3.6 px in the rig model (same delay and gear play as the real gimbal).'],
  ['TESTED', 'Aim-ahead (latency lead) was tested and made tracking worse (slow target 4.6 → 19 px), so it stays off.'],
];
const NEW_TONE = { MEASURED: 'text-lock-green border-lock-green/40', TUNED: 'text-plasma-blue border-plasma-blue/30', NEW: 'text-cyan-300 border-cyan-300/40', TESTED: 'text-signal-gold border-signal-gold/40' };

function WhatsNew() {
  return <details className="rounded-xl border border-white/[0.09] bg-white/[0.02] p-4" data-testid="gimbal-whats-new">
    <summary className="cursor-pointer font-mono text-[10px] tracking-[0.16em] text-star-white/45">FINAL 3D GIMBAL · METHOD AND NEW FEATURES (2026-10-04)</summary>
    <ul className="mt-3 space-y-1.5 text-[12px] text-star-white/75">
      {NEW.map(([t, x]) => <li key={x} className="flex gap-2"><span className={`h-fit shrink-0 rounded border px-1.5 font-mono text-[9px] ${NEW_TONE[t]}`}>{t}</span><span>{x}</span></li>)}
    </ul>
  </details>;
}

/** One live sample per new backend frame (polled ~10 Hz): angles in degrees, null when the laser is not detected. */
type GSample = { t: number; errPan: number | null; errTilt: number | null; errTot: number | null; pan: number | null; tilt: number | null;
  tgtPan: number | null; tgtTilt: number | null; occluded: boolean; coasting: boolean };
const num = (v: Num) => (v == null || !Number.isFinite(v) ? null : v);
const ERR_SERIES: Series<GSample>[] = [
  { key: 'tot', label: 'TOTAL', color: '#34d399', unit: '°', value: s => s.errTot },
  { key: 'pan', label: 'PAN', color: '#fbbf24', unit: '°', value: s => s.errPan },
  { key: 'tilt', label: 'TILT', color: '#38bdf8', unit: '°', value: s => s.errTilt },
];
const POINT_SERIES: Series<GSample>[] = [
  { key: 'pan', label: 'GIMBAL PAN', color: '#fbbf24', unit: '°', value: s => s.pan },
  { key: 'tgtPan', label: 'LASER PAN', color: '#fb7185', unit: '°', value: s => s.tgtPan },
  { key: 'tilt', label: 'GIMBAL TILT', color: '#38bdf8', unit: '°', value: s => s.tilt },
  { key: 'tgtTilt', label: 'LASER TILT', color: '#a78bfa', unit: '°', value: s => s.tgtTilt },
];
/** Real degrees -> the telemetry scene's offset units (offset*160 at depth 400), so the 3D aim angle equals the gimbal angle. */
const sceneUnit = (deg: number) => 2.5 * Math.tan((deg * Math.PI) / 180);

function fromHash() {
  if (typeof window === 'undefined') return { bridge: '', key: '' };
  const h = new URLSearchParams(window.location.hash.replace(/^#/, '').replace(/^gimbal&?/, ''));
  return { bridge: h.get('bridge') || '', key: h.get('key') || '' };
}

export default function GimbalBridgeWorkspace() {
  // link address + key from the URL printed by demo_phone --web (client-only tab: no server render to mismatch)
  const [bridge, setBridge] = useState(() => fromHash().bridge || 'http://127.0.0.1:8765');
  const [key, setKey] = useState(() => fromHash().key);
  const [connected, setConnected] = useState(() => !!fromHash().key);
  const [st, setSt] = useState<Status | null>(null);
  const [error, setError] = useState('');
  const [lastOk, setLastOk] = useState(0);
  const [now, setNow] = useState(0);
  const [nonce, setNonce] = useState(0);
  const [sent, setSent] = useState('');
  const [launch, setLaunch] = useState('');
  const [launching, setLaunching] = useState(false);
  const hist = useRef<{ samples: GSample[] }>({ samples: [] });   // ring for the live graphs (never React state)
  const lastFrame = useRef<number | null>(null);
  const scene = useRef<CodexSceneHandle>(null);
  const [win, setWin] = useState(20);

  const base = bridge.replace(/\/+$/, '');
  const poll = useCallback(async () => {
    try {
      const r = await fetch(`${base}/status?t=${encodeURIComponent(key)}`, { cache: 'no-store' });
      if (r.status === 403) { setError('The link refused the key: copy the key (or the whole link) printed by demo_phone.py --web for THIS run.'); return; }
      if (!r.ok) { setError(`Link answered HTTP ${r.status}`); return; }
      const j: Status = await r.json();
      setSt(j); setLastOk(performance.now()); setError('');
      const rw = j.row ?? {};
      if (rw.frame != null && rw.frame !== lastFrame.current) {
        lastFrame.current = rw.frame;
        const det = !!rw.detected, ep = det ? num(rw.err_pan_deg) : null, et = det ? num(rw.err_tilt_deg) : null;
        const pan = num(rw.pan_cmd_deg), tilt = num(rw.tilt_cmd_deg);
        const smp: GSample = { t: performance.now() / 1000, errPan: ep, errTilt: et, errTot: ep != null && et != null ? Math.hypot(ep, et) : null,
          pan, tilt, tgtPan: pan != null && ep != null ? pan + ep : null, tgtTilt: tilt != null && et != null ? tilt + et : null,
          occluded: !det, coasting: rw.state === 'DEGRADED' };
        const h = hist.current.samples; h.push(smp); if (h.length > 1200) h.splice(0, h.length - 1200);
        scene.current?.setTelemetry({ frame: rw.frame, t: smp.t, detected: det, gimbalX: sceneUnit(pan ?? 0), gimbalY: sceneUnit(tilt ?? 0),
          targetX: smp.tgtPan != null ? sceneUnit(smp.tgtPan) : null, targetY: smp.tgtTilt != null ? sceneUnit(smp.tgtTilt) : null });
      }
    } catch {
      setError('Link not reachable. On the Mac run demo_phone.py with --web (command below); if Chrome asks to allow access to devices on your local network, allow it. Use Chrome or Edge (Safari blocks http://127.0.0.1 from an https page).');
    }
  }, [base, key]);

  useEffect(() => {                                      // poll 10 Hz while connected (live graphs + 3D) (poll's state updates follow an await)
    if (!connected) return;
    const first = setTimeout(() => void poll(), 0);
    const id = setInterval(() => { void poll(); setNow(performance.now()); }, 100);
    return () => { clearTimeout(first); clearInterval(id); };
  }, [connected, poll]);
  function connect() { setConnected(true); setNonce(x => x + 1); setError(''); }
  function disconnect() { setConnected(false); }

  /** START / STOP BACKEND: ask gimbal_launcher.py (on the Mac) to run or Ctrl-C the fixed START command, then connect to it. */
  async function launcher(path: 'start' | 'stop') {
    setLaunching(true); setLaunch(path === 'start' ? 'Starting the backend on the Mac …' : 'Stopping the backend …');
    if (path === 'stop') disconnect();
    try {
      const r = await fetch(`${LAUNCHER}/${path}`, { method: 'POST', cache: 'no-store' });
      const j = await r.json();
      if (path === 'start' && j.key) {
        setBridge(j.link); setKey(j.key); connect();
        setLaunch(j.started ? 'Backend started on the Mac (PREVIEW: nothing moves until TRACK). Connected.' : 'Backend was already running. Connected.');
      } else if (path === 'stop') setLaunch(j.stopped ? 'Backend stopped: servos held, port closed, run evidence written.' : j.note ?? `HTTP ${r.status}`);
      else setLaunch(brand(`${j.error ?? `HTTP ${r.status}`}${j.output?.length ? ` · last output: ${j.output.slice(-3).join(' | ')}` : ''}`) ?? '');
    } catch {
      setLaunch(`Launcher not reachable. Once, in Terminal: ${LAUNCH_CMD} and leave it open, then press START BACKEND again (Chrome / Edge; allow local-network access if asked).`);
    } finally { setLaunching(false); }
  }

  const act = useCallback(async (action: string) => {
    if (!connected) return;
    setSent(`${action} …`);
    try {
      const r = await fetch(`${base}/action?t=${encodeURIComponent(key)}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action }) });
      setSent(r.ok ? `${action} sent` : `${action} refused (HTTP ${r.status})`);
    } catch { setSent(`${action} NOT sent: link not reachable`); }
  }, [base, key, connected]);

  const enabled = (a: string) => connected && !!st && (a === 'ESTOP' || (st.buttons_enabled?.[a] ?? true));
  useEffect(() => {                                      // the console's keys (not while typing in a field)
    function onKey(e: KeyboardEvent) {
      const t = e.target as HTMLElement | null;
      if (!connected || e.metaKey || e.ctrlKey || e.altKey || (t && ['INPUT', 'SELECT', 'TEXTAREA'].includes(t.tagName))) return;
      const k = e.key.toLowerCase();
      if (k === ' ') { e.preventDefault(); void act(st?.phase === 'HOLDING' ? 'TRACK' : 'HOLD'); return; }
      const b = BUTTONS.find(([, , key2]) => key2 === k);
      if (b && enabled(b[0])) { e.preventDefault(); void act(b[0]); }
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const row = st?.row ?? {};
  const dh = st?.darkhorse ?? null;
  const se = st?.search ?? null;
  const cam = st?.camera ?? null;
  const real = st?.run_mode === 'REAL_HARDWARE';
  const age = lastOk ? Math.max(0, now - lastOk) : null;
  const stale = connected && (age == null || age > 1500);
  const stream = (which: 'original' | 'tracked') => `${base}/stream/${which}.mjpg?t=${encodeURIComponent(key)}&n=${nonce}`;
  const stateLabel = dh?.state ?? row.state ?? 'NO LINK';

  return <section className={`relative z-10 mx-auto max-w-[1500px] space-y-5 p-6 text-star-white ${real ? 'rounded-2xl ring-4 ring-alert-red/60' : ''}`}>
    <header data-tour="mc-gimbal" className="flex flex-wrap items-end justify-between gap-3 border-b border-white/[0.06] pb-4">
      <div>
        <h1 className="font-orbitron text-2xl tracking-wide">Gimbal · live phone camera on the final 3D gimbal</h1>
        <p className="mt-1 font-mono text-[10px] tracking-[0.12em] text-star-white/40">
          PHONE CAMERA (USB) → DETECTOR → ADAPTIVE / BASELINE TRACKER → CONTROLLER → ESP32 → PAN / TILT SERVOS
        </p>
      </div>
      <div className="flex flex-wrap items-center gap-2 font-mono text-[10px] tracking-[0.12em]">
        <span className={`inline-flex items-center gap-1.5 rounded border px-2 py-1 ${tone(stateLabel)}`} data-testid="gimbal-state"><StatusDot tone={stateTone(stateLabel).tone} pulse={stateTone(stateLabel).pulse} />{stateLabel}</span><HelpTip term="TRACKER_STATE" />
        {st && <>
          <span className={`rounded border px-2 py-1 ${real ? 'border-alert-red/50 bg-alert-red/15 text-alert-red' : 'border-plasma-blue/30 bg-plasma-blue/8 text-plasma-blue'}`}>{st.run_mode}</span>
          <span className={`rounded border px-2 py-1 ${st.actuator === 'REAL_ESP32' ? 'border-alert-red/50 bg-alert-red/15 text-alert-red' : 'border-white/15 bg-white/5 text-star-white/60'}`}>{st.actuator}</span>
          <span className="rounded border border-lock-green/30 bg-lock-green/8 px-2 py-1 text-lock-green">{cam?.label ?? 'CAMERA'}{cam?.source ? ` [${cam.source}]` : ''}</span>
          <span className={`rounded border px-2 py-1 ${tone(st.phase)}`}>phase {st.phase}</span>
          {PHASE_TIP[st.phase ?? ''] && <HelpTip term={PHASE_TIP[st.phase ?? '']} />}
          {real && <span className="rounded border border-alert-red bg-alert-red/80 px-2 py-1 font-bold text-white">SERVOS LIVE</span>}
        </>}
      </div>
    </header>
    <p className="text-sm text-slate-400">
      The Mac runs the hardware backend; this page is its console. Frames, overlays and numbers come from that backend.{' '}
      {!st ? 'Connect to see what it is running.'
        : real ? <b className="text-alert-red">This run is REAL HARDWARE: the phone camera and the ESP32 servos are real and they move.</b>
          : <b className="text-warn-amber">This run is {st.run_mode} with a {st.actuator}: {st.actuator === 'MOCK_ESP32' ? 'no servo moves' : 'check the actuator'}{st.run_mode === 'SIMULATION' ? ', and the camera is synthetic' : ''}.</b>}
      {' '}Buttons go through the same safety rules as the console window: TRACK arms, HOLD and a lost target hold the
      servos with PWM on, E-STOP latches. If this page stops polling while tracking, the backend holds the servos.
    </p>

    <HudPanel as="div" className="flex flex-wrap items-end gap-4 bg-black/40">
      <ControlButton variant="primary" onClick={() => void launcher('start')} disabled={launching || connected} data-testid="gimbal-start">Start backend</ControlButton>
      <ControlButton onClick={() => void launcher('stop')} disabled={launching} data-testid="gimbal-stop">Stop backend</ControlButton>
      <label className="text-sm">Link<input aria-label="Bridge address" value={bridge} onChange={e => setBridge(e.target.value)} disabled={connected} className="ml-2 w-56 rounded border border-white/10 bg-slate-900 p-2 font-mono text-xs focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-cyan-300/70" /></label>
      <label className="text-sm">Key<input aria-label="Bridge key" value={key} onChange={e => setKey(e.target.value.trim())} disabled={connected} placeholder="printed by demo_phone.py --web" className="ml-2 w-72 rounded border border-white/10 bg-slate-900 p-2 font-mono text-xs focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-cyan-300/70" /></label>
      {!connected
        ? <ControlButton onClick={connect} disabled={!key}>Connect to gimbal</ControlButton>
        : <ControlButton onClick={disconnect}>Disconnect</ControlButton>}
      <StatusDot tone={connected && !stale && st ? 'lock' : connected ? 'warn' : 'muted'} pulse={connected} />
      <span className={`-ml-2.5 font-mono text-xs tabular-nums ${connected && !stale && st ? 'text-lock-green' : 'text-warn-amber'}`} data-testid="gimbal-link">
        {!connected ? 'NOT CONNECTED' : stale ? 'CONNECTING / LINK STALE' : `CONNECTED · run ${st?.run?.id ?? '—'} · frame ${row.frame ?? '—'} · ${f(age, 0)} ms`}
      </span>
    </HudPanel>
    {launch && <p className="font-mono text-xs text-star-white/70" data-testid="gimbal-launch">{launch}</p>}
    {error && <p role="alert" className="rounded border border-red-400/40 p-3 text-sm text-red-200">{error}</p>}
    <HealthStrip st={connected && !stale ? st : null} />

    <HudPanel as="div" dense className="flex flex-wrap items-center gap-2 bg-black/40">
      {BUTTONS.map(([a, label, k, hint]) => (
        <ControlButton key={a} size="sm" variant={a === 'ESTOP' ? 'danger' : a === 'TRACK' ? 'primary' : 'ghost'}
          selected={(a === 'TRACK' && st?.phase === 'TRACKING') || (a === 'HOLD' && st?.phase === 'HOLDING')}
          disabled={!enabled(a)} onClick={() => void act(a)} title={hint}
          className={a === 'ESTOP'
            ? '!border-alert-red !bg-alert-red/80 !px-4 !py-2 !text-[12px] font-bold tracking-[0.14em] !text-white shadow-[0_0_24px_-4px_rgba(255,45,85,0.85)] ring-1 ring-alert-red/60 ring-offset-2 ring-offset-black hover:!bg-alert-red'
            : 'hover:shadow-[0_0_14px_-4px_rgba(103,232,249,0.55)]'}>
          {label} [{k === ' ' ? 'space' : k}]
        </ControlButton>
      ))}
      <span className="ml-2 font-mono text-[11px] text-star-white/50">{sent}</span>
    </HudPanel>
    <StartupAssistant st={connected ? st : null} stale={stale} />
    <WhatsNew />

    <div className="grid gap-4 md:grid-cols-2">
      <figure className="m-0 rounded-xl border border-white/10 bg-black p-3">
        <figcaption className="mb-2 font-mono text-[11px] uppercase tracking-[0.12em] text-star-white/70">Original · phone camera frames the detector processes</figcaption>
        <HudFrame tone="cyan">
        {connected && key
          // eslint-disable-next-line @next/next/no-img-element -- MJPEG stream from the local link: next/image cannot proxy it
          ? <img src={stream('original')} alt="Original phone camera frame" className="mx-auto block max-h-[75vh] w-full rounded bg-black object-contain" />
          : <div className="flex aspect-video items-center justify-center rounded bg-black font-mono text-xs text-star-white/35">not connected</div>}
        </HudFrame>
      </figure>
      <figure className={`m-0 rounded-xl border bg-black p-3 ${st?.estop || stateLabel === 'SAFE_STOP' ? 'border-alert-red' : 'border-lock-green/20'}`}>
        <figcaption className="mb-2 font-mono text-[11px] uppercase tracking-[0.12em] text-star-white/70">Tracked · console overlays: aim, laser, prediction, 99 % ellipse, gate, search path</figcaption>
        <HudFrame tone={st?.estop || stateLabel === 'SAFE_STOP' ? 'alert' : 'lock'}>
        {connected && key
          // eslint-disable-next-line @next/next/no-img-element -- MJPEG stream from the local link: next/image cannot proxy it
          ? <img src={stream('tracked')} alt="Tracked frame with overlays" className="mx-auto block max-h-[75vh] w-full rounded bg-black object-contain" />
          : <div className="flex aspect-video items-center justify-center rounded bg-black font-mono text-xs text-star-white/35">not connected</div>}
        </HudFrame>
      </figure>
    </div>

    <div className="grid gap-4 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]" data-testid="gimbal-live">
      <Panel title={<>LIVE TRACKING GRAPHS<span className="ml-auto flex gap-1">{[10, 20, 60].map(w => <button key={w} onClick={() => setWin(w)} className={`rounded border px-1.5 font-mono text-[9px] ${win === w ? 'border-cyan-300/60 text-cyan-200' : 'border-white/10 text-star-white/45 hover:text-star-white/80'}`}>{w}s</button>)}
        <button onClick={() => { hist.current.samples = []; }} className="rounded border border-white/10 px-1.5 font-mono text-[9px] text-star-white/45 hover:text-star-white/80">clear</button></span></>}>
        <p className="mb-1 font-mono text-[9px] tracking-[0.12em] text-star-white/40">POINTING ERROR · laser vs camera centre · shaded = laser not seen</p>
        <TimeSeriesChart<GSample> store={hist} series={ERR_SERIES} height={150} windowSeconds={win} zeroLine sampleHz={10} />
        <p className="mb-1 mt-3 font-mono text-[9px] tracking-[0.12em] text-star-white/40">GIMBAL vs LASER DIRECTION</p>
        <TimeSeriesChart<GSample> store={hist} series={POINT_SERIES} height={150} windowSeconds={win} zeroLine sampleHz={10} />
      </Panel>
      <Panel title="3D GIMBAL · follows the live pan / tilt">
        <div className="h-[340px] overflow-hidden rounded border border-white/10">
          <CodexSceneMount ref={scene} telemetryMode onReady={() => scene.current?.setPerspective('boresight')} />
        </div>
        <p className="mt-1 font-mono text-[9px] text-star-white/40">The craft turns with the gimbal&apos;s commanded pan / tilt; the beacon sits where the laser is.</p>
      </Panel>
    </div>

    <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
      <Panel title="TARGET">
        <KV k="laser" v={row.detected ? `${f(row.x, 1)}, ${f(row.y, 1)} px` : 'not detected'} cls={row.detected ? 'text-lock-green' : 'text-warn-amber'} />
        <div className="my-2 h-2 rounded bg-white/10"><div className="h-2 rounded bg-lock-green" style={{ width: `${Math.round(100 * Math.min(1, Math.max(0, (row.detected ? row.confidence : 0) ?? 0)))}%` }} /></div>
        <KV k="confidence" v={f(row.detected ? row.confidence : null, 2)} />
        <KV k="image error" v={`${sgn(row.err_x_px, 0)}, ${sgn(row.err_y_px, 0)} px`} />
        <KV k={<>angle error<HelpTip term="ERROR" /></>} v={`${sgn(row.err_pan_deg)}, ${sgn(row.err_tilt_deg)} °`} />
        <KV k="candidates" v={row.n_candidates ?? '—'} />
      </Panel>
      <Panel title="COMMAND (logical °)">
        <KV k="pan" v={`${sgn(row.pan_cmd_deg)}  fw ${sgn(row.fw_pan_deg)}`} />
        <KV k="tilt" v={`${sgn(row.tilt_cmd_deg)}  fw ${sgn(row.fw_tilt_deg)}`} />
        <KV k="limits" v={st?.fw_limits ? `pan ${st.fw_limits[0].map(v => v.toFixed(0)).join('..')} · tilt ${st.fw_limits[1].map(v => v.toFixed(0)).join('..')}` : '—'} />
        <KV k="pulse" v={`${row.pan_us ?? '—'} / ${row.tilt_us ?? '—'} µs`} />
        <KV k="event" v={brand(row.event) || '—'} />
        <KV k="note" v={brand(row.note) || '—'} cls="text-warn-amber" />
      </Panel>
      <Panel title="LINK">
        <KV k="serial" v={st?.link_ok ? 'OK' : 'FAIL'} cls={st?.link_ok ? 'text-lock-green' : 'text-alert-red'} />
        <KV k="port" v={`${st?.protocol ?? '—'} · ${st?.port ?? '—'}`} />
        <KV k={<>armed<HelpTip term="ARMED" /></>} v={st?.armed ? 'yes' : 'no'} />
        <KV k="E-STOP" v={st?.estop ? 'LATCHED' : 'no'} cls={st?.estop ? 'text-alert-red' : ''} />
        <KV k="serial rtt" v={f(row.serial_rtt_ms, 1, ' ms')} />
        <KV k={<>paused<HelpTip term="HOLD" /></>} v={st?.paused ? 'yes (holding)' : 'no'} />
      </Panel>
      <Panel title="TIMING">
        <KV k={<>loop FPS<HelpTip term="FPS" /></>} v={f(st?.fps_avg, 1)} />
        <KV k={<>frame age<HelpTip term="LATENCY" /></>} v={f(row.frame_age_ms, 0, ' ms')} />
        <KV k="detect" v={f(row.detect_ms, 1, ' ms')} />
        <KV k="command latency" v={f(row.command_latency_ms, 1, ' ms')} />
        <KV k="camera FPS" v={f(cam?.fps_measured, 1)} />
        <KV k="dropped" v={cam?.dropped ?? '—'} />
      </Panel>
      <Panel title="CAMERA">
        <KV k="source" v={cam?.source ?? '—'} />
        <KV k="device" v={cam?.device ?? '—'} />
        <KV k="id" v={cam?.camera_id ?? '—'} />
        <KV k="resolution" v={cam ? `${cam.width}×${cam.height}` : '—'} />
        <KV k="frame" v={cam?.frame_id ?? '—'} />
        <KV k="status" v={!cam ? '—' : cam.stalled ? 'STALLED' : cam.connected ? 'CONNECTED' : 'DISCONNECTED'} cls={cam?.connected && !cam.stalled ? 'text-lock-green' : 'text-alert-red'} />
      </Panel>
      <Panel title="ADAPTIVE TRACKER" className="md:col-span-1 xl:col-span-2">
        <div className="grid gap-x-6 md:grid-cols-2">
          <KV k="tracker" v={brand(dh?.tracker_mode ?? st?.run?.tracker_mode) ?? '—'} />
          <KV k={<>state<HelpTip term="LOCK" /></>} v={`${dh?.state ?? '—'}${dh?.cgt_state ? ` (estimator ${dh.cgt_state})` : ''}`} />
          <KV k="reason" v={dh?.reason ?? '—'} />
          <KV k="decision" v={dh?.decision ?? '—'} cls={dh?.decision?.startsWith('ACCEPT') ? 'text-lock-green' : dh?.decision?.startsWith('REJECT') ? 'text-alert-red' : ''} />
          <KV k="candidate" v={dh?.accepted == null ? '—' : dh.accepted ? 'ACCEPTED' : 'REJECTED'} />
          <KV k={<>NIS / window<HelpTip term="NIS" /></>} v={`${f(dh?.nis, 2)} / ${f(dh?.nis_window, 2)}`} />
          <KV k="consistency" v={dh?.consistency ?? '—'} />
          <KV k="R-hat σ / Q×" v={`${f(dh?.r_hat_sigma_deg, 3)} ° / ${f(dh?.q_scale, 2)}`} />
          <KV k={<>σ (pan, tilt)<HelpTip term="UNCERTAINTY" /></>} v={`${pair(dh?.sigma_deg, 3)} °`} />
          <KV k="estimate" v={`${pair(dh?.estimate_deg)} °`} />
          <KV k="P(in FOV)" v={f(dh?.p_in_fov, 2)} />
        </div>
      </Panel>
      <Panel title="LAYERS">
        <div className="space-y-1">
          {(st?.layers ?? []).map(([name, s, detail]) => (
            <div key={name} className="flex items-center justify-between gap-2 font-mono text-[11px]">
              <span className="text-star-white/60">{brand(name)}</span>
              <span className="truncate text-star-white/40">{brand(detail)}</span>
              <span className={`rounded border px-1.5 ${tone(s)}`}>{s}</span>
            </div>))}
          {!st?.layers?.length && <span className="font-mono text-[11px] text-star-white/35">—</span>}
        </div>
      </Panel>
    </div>

    <div className="grid gap-4 xl:grid-cols-3">
      <Panel title={<>FEASIBILITY (as reported)<HelpTip term="FEASIBILITY" /></>}>
        {(st?.feasibility ?? []).map((r, i) => (
          <div key={i} className="mb-1 grid grid-cols-[auto_1fr] gap-2 font-mono text-[10px]">
            <span className={`rounded border px-1.5 ${r.label?.startsWith('INFEASIBLE') ? 'border-alert-red/50 text-alert-red' : r.label === 'FEASIBLE' ? 'border-lock-green/40 text-lock-green' : 'border-warn-amber/40 text-warn-amber'}`}>{r.label}</span>
            <span className="text-star-white/55"><b className="text-star-white/75">{r.row}</b> {brand(r.reason)}</span>
          </div>))}
        {!st?.feasibility?.length && <span className="font-mono text-[11px] text-star-white/35">— (baseline tracker reports no envelope)</span>}
      </Panel>
      <Panel title={<>SEARCH<HelpTip term="SEARCH" /></>}>
        <KV k="mode" v={se?.mode ?? st?.run?.search_mode ?? '—'} />
        <KV k="planner" v={se?.planner_mode ?? '—'} />
        <KV k="active" v={se ? (se.active ? 'yes' : 'no') : '—'} />
        <KV k="kind / reason" v={se ? `${se.kind ?? '—'} / ${se.reason ?? '—'}` : '—'} />
        <KV k="elapsed" v={f(se?.elapsed_s, 1, ' s')} />
        <KV k={<>coverage<HelpTip term="COVERAGE" /></>} v={f(se?.coverage_percent, 0, ' %')} />
        <KV k="pass" v={se?.pass != null ? `${se.pass} / ${se.max_passes ?? '—'}` : '—'} />
      </Panel>
      <Panel title="RUN">
        <KV k="run" v={st?.run?.id ?? '—'} />
        <KV k="label" v={st?.run?.label ?? '—'} cls={real ? 'text-alert-red' : ''} />
        <KV k="tracker / search" v={`${brand(st?.run?.tracker_mode) ?? '—'} / ${st?.run?.search_mode ?? '—'}`} />
        <KV k="profile" v={st?.run?.profile ?? 'default'} />
        <KV k={<>calibration<HelpTip term="CALIBRATION" /></>} v={st?.calibration_quality?.status ?? '—'} />
        <KV k="TEST" v={st?.tests ? st.tests.map(([n, ok]) => `${n} ${ok ? 'PASS' : 'FAIL'}`).join(' · ') : '—'} />
        <KV k="evidence" v={st?.run?.dir ?? '—'} cls="text-star-white/50" />
      </Panel>
    </div>

    <Panel title="OPERATOR LOG (backend)">
      <div className="max-h-48 space-y-0.5 overflow-auto font-mono text-[11px] text-star-white/70">
        {(st?.notes ?? []).slice().reverse().map(([t, m], i) => <div key={i}><span className="text-star-white/35">{t.toFixed(1)}</span> {brand(m)}</div>)}
        {!st?.notes?.length && <span className="text-star-white/35">—</span>}
      </div>
    </Panel>

    <Panel title="START THE GIMBAL BACKEND ON THE MAC (phone + ESP32 on USB)">
      <p className="mb-2 text-xs text-slate-400">
        Once, in Terminal (leave it open): then START BACKEND / STOP BACKEND above run and stop the command below, and its
        output prints in that Terminal. Add <code>--mock</code> for a simulated ESP32 (servos never move).
      </p>
      <pre className="mb-3 overflow-x-auto whitespace-pre-wrap rounded bg-black/60 p-3 font-mono text-[11px] text-cyan-200">{LAUNCH_CMD}</pre>
      <p className="mb-2 text-xs text-slate-400">Or run the backend by hand:</p>
      <pre className="overflow-x-auto whitespace-pre-wrap rounded bg-black/60 p-3 font-mono text-[11px] text-cyan-200">cd ~/SIH-Optical-Tracking-Phase1/OPTITRACK-REAL-CAMERA-IMPL/software{'\n'}{START}</pre>
      <p className="mt-2 text-xs text-slate-400">
        It prints a link to this page with the address and the key for that run; open it (or paste the key above).
        Add <code>--no-display</code> to use only this page. Use <code>--mode mock</code> for the same console with a
        simulated ESP32 (servos never move). The link listens on 127.0.0.1 only and accepts only this dashboard.
      </p>
    </Panel>
  </section>;
}

/**
 * Real-hardware startup assistant + SYSTEM HEALTH strip for the Gimbal tab, derived ONLY from the status JSON that
 * demo_phone.py --web publishes (web_bridge.py /status). Nothing is PASS/READY because a module exists: every state
 * comes from a live field (camera.connected, link_ok, armed, phase, fw_limits, row.detected, darkhorse.state, ...).
 * Pure functions, no imports, so `node src/lib/guide/hardwareStatus.check.mjs` can exercise them directly.
 */

export type Num = number | null | undefined;
export type Pair = [number, number] | null | undefined;
export type Row = {
  frame?: number; state?: string; detected?: number; x?: Num; y?: Num; confidence?: Num; n_candidates?: Num;
  err_x_px?: Num; err_y_px?: Num; err_pan_deg?: Num; err_tilt_deg?: Num; pan_cmd_deg?: Num; tilt_cmd_deg?: Num;
  fw_pan_deg?: Num; fw_tilt_deg?: Num; pan_us?: Num; tilt_us?: Num; frame_age_ms?: Num; detect_ms?: Num;
  command_latency_ms?: Num; serial_rtt_ms?: Num; link_ok?: number; event?: string; note?: string;
};
export type Status = {
  mode?: string; protocol?: string; port?: string; link_ok?: boolean; armed?: boolean; estop?: boolean;
  fw_limits?: [[number, number], [number, number]] | null; fps_avg?: Num; paused?: boolean; phase?: string;
  run_mode?: string; actuator?: string;
  camera?: { label?: string; source?: string; camera_id?: string; device?: string; width?: number; height?: number;
    fps_measured?: Num; frame_id?: number; frame_age_ms?: Num; dropped?: number; connected?: boolean; stalled?: boolean } | null;
  layers?: [string, string, string][];
  darkhorse?: { tracker_mode?: string; state?: string; cgt_state?: string; reason?: string | null; decision?: string | null;
    accepted?: boolean | null; confidence?: Num; nis?: Num; nis_window?: Num; consistency?: string; r_hat_sigma_deg?: Num;
    q_scale?: Num; sigma_deg?: Pair; estimate_deg?: Pair; p_in_fov?: Num } | null;
  search?: { mode?: string; active?: boolean; planner_mode?: string; reason?: string; kind?: string; elapsed_s?: Num;
    time_to_cover_s?: Num; coverage_percent?: Num; pass?: Num; max_passes?: Num } | null;
  feasibility?: { row?: string; label?: string; reason?: string }[];
  buttons_enabled?: Record<string, boolean>;
  row?: Row; notes?: [number, string][]; tests?: [string, boolean, string][] | null;
  calibration_quality?: { status?: string } | null;
  run?: { id?: string; dir?: string; label?: string; tracker_mode?: string; search_mode?: string; profile?: string | null; real?: boolean };
};

export type StepTone = 'ok' | 'wait' | 'fail' | 'info';
export type Step = { title: string; help?: string; expected: string; current: string; next: string; tone: StepTone; guide?: string };
export type Health = 'CONNECTED' | 'READY' | 'RUNNING' | 'DEGRADED' | 'LOST' | 'SAFE STOP' | 'UNAVAILABLE' | 'OFF';
export type Cell = { name: string; state: Health; detail: string };

/** Display names only (same rules as the backend's vision/overlay.py brand()): the tracker codename and its acronym read
 *  as the Adaptive Tracker, the 'Codex' firmware as ESP32. Status keys and compared values are never passed through this. */
export const brand = (s: string | null | undefined) => (s == null ? s : String(s)
  .replace(/CGT \((?:Dark-?[Hh]orse|DARK-?HORSE)\)|DARK-?HORSE(?: \(CGT\)| CGT)?|\bCGT\b/g, 'ADAPTIVE')
  .replace(/(?:Dark-?[Hh]orse)(?: \(CGT\)| CGT)?/g, 'Adaptive').replace(/\b(?:darkhorse|cgt)\b/g, 'adaptive').replace(/\bCodex\b/g, 'ESP32'));

const n = (v: Num, d = 1) => (v == null || !Number.isFinite(v) ? '—' : v.toFixed(d));
const LOSS = ['DEGRADED', 'PREDICT', 'LOST', 'REACQUIRE'];

function facts(st: Status) {
  const row = st.row ?? {};
  const ts = st.darkhorse?.state ?? row.state;
  const layer = (name: string) => st.layers?.find(l => l[0] === name);
  const safe = !!st.estop || st.phase === 'ESTOP' || ts === 'SAFE_STOP' || row.state === 'SAFE_STOP';
  const started = st.phase === 'TRACKING' || st.phase === 'HOLDING' || !!st.armed;
  return { row, ts, layer, safe, started, cam: st.camera ?? null, mock: st.actuator !== 'REAL_ESP32' };
}

export function startupSteps(st: Status): Step[] {
  const { row, ts, safe, started, cam, mock } = facts(st);
  const dh = st.darkhorse ?? null;
  const se = st.search ?? null;
  const q = st.calibration_quality?.status;
  const profile = st.run?.profile;
  const trackEnabled = st.buttons_enabled?.TRACK ?? true;     // same default as the TRACK button
  const phone = !!cam?.source?.toUpperCase().startsWith('PHONE');
  const lim = st.fw_limits;
  return [
    {
      title: 'Phone camera connected',
      expected: 'CAMERA CONNECTED from the phone (PHONE_SCRCPY or PHONE_UVC), about 30 fps, not stalled.',
      current: cam ? `${cam.label ?? 'camera'} [${cam.source ?? '—'}] · ${n(cam.fps_measured)} fps · ${cam.stalled ? 'STALLED' : cam.connected ? 'connected' : 'DISCONNECTED'}` : 'no camera status',
      tone: !cam || !cam.connected ? 'fail' : cam.stalled ? 'wait' : phone ? 'ok' : 'info',
      next: !cam || !cam.connected ? 'Close the phone camera app and the site’s Real Camera tab, check adb devices -l and camera_diagnostic.py --phone, restart the run.'
        : cam.stalled ? 'Frames stopped arriving (>500 ms). A call or another app may have taken the camera; turn on Do Not Disturb.'
          : phone ? 'None.' : `This run uses ${cam.source}, not the phone. Restart demo_phone.py with the phone connected for a phone or hardware run.`,
      guide: 't-busy',
    },
    {
      title: 'ESP32 / serial OK',
      help: 'SAFE_STOP',
      expected: 'SERIAL OK, no E-STOP. Actuator REAL_ESP32 for a hardware run (MOCK_ESP32 never moves).',
      current: `serial ${st.link_ok ? 'OK' : 'FAIL'} · ${st.actuator ?? '—'} · ${st.protocol ?? '—'} ${st.port ?? ''}${st.estop ? ' · E-STOP LATCHED' : ''}`,
      tone: st.estop || !st.link_ok ? 'fail' : mock ? 'info' : 'ok',
      next: st.estop ? 'E-STOP is latched: inspect the rig, then restart the run (re-opening the port resets the cardboard board).'
        : !st.link_ok ? 'Servos hold. Check cable and power; unplug the ESP32 and use another Mac port; run cardboard_test.py --link-only; restart.'
          : mock ? 'Mock ESP32: nothing moves. Use --mode real --port … for the rig.' : 'None.',
      guide: 't-esp32',
    },
    {
      title: 'Pan & tilt limits adopted',
      expected: 'Firmware limits read and applied (cardboard: ±20° on both axes). They are read when TRACK sends HELLO.',
      current: lim ? `pan ${lim[0].map(v => v.toFixed(0)).join('..')}° · tilt ${lim[1].map(v => v.toFixed(0)).join('..')}°` : 'read at TRACK',
      tone: lim ? 'ok' : 'wait',
      next: lim ? 'None.' : 'Adopted automatically at TRACK (HELLO → limits → ENABLE). Nothing to do in PREVIEW.',
    },
    {
      title: 'Calibration profile loaded',
      help: 'CALIBRATION',
      expected: 'A measured profile (e.g. --profile cardboard) or CALIBRATE PASS in this run.',
      current: `profile ${profile ?? 'none named'} · CALIBRATE ${q ?? '—'}`,
      tone: q === 'FAIL' ? 'fail' : q === 'PASS' || (profile && q !== 'WARN') ? 'ok' : 'wait',
      next: q === 'FAIL' ? (mock ? 'Expected on the mock ESP32 (the phone does not move). Use a profile or calibrate on the rig.' : 'Profile NOT saved. Close the camera app, keep the phone unlocked, press CALIBRATE [c] again.')
        : q === 'PASS' || (profile && q !== 'WARN') ? 'None.' : 'Restart with --profile cardboard, or press CALIBRATE [c] on the real gimbal. Without one, px/deg is a default assumption.',
      guide: 't-calibration',
    },
    {
      title: 'PREVIEW (no motion)',
      help: 'PREVIEW',
      expected: 'Every run starts in PREVIEW: camera and tracker live, nothing commanded.',
      current: `phase ${st.phase ?? '—'} · ${st.armed ? 'armed' : 'not armed'}`,
      tone: safe ? 'fail' : st.phase === 'CALIBRATING' || st.phase === 'TESTING' ? 'wait' : 'ok',
      next: safe ? 'SAFE_STOP / E-STOP latched: restart after inspection.' : st.phase === 'PREVIEW' ? 'Check the ORIGINAL frame shows the scene and the laser before arming.' : started ? 'Passed.' : 'Wait for CALIBRATE / TEST to finish.',
    },
    {
      title: 'Detector sees the target',
      help: 'DETECTION',
      expected: 'TARGET shows the laser position with a confidence; at least one candidate.',
      current: row.detected ? `laser at ${n(row.x)}, ${n(row.y)} px · conf ${n(row.confidence, 2)} · ${row.n_candidates ?? '—'} candidates` : `not detected · ${row.n_candidates ?? 0} candidates`,
      tone: row.detected ? 'ok' : 'wait',
      next: row.detected ? 'None.' : 'Put the laser spot in the clear part of the view, match --colour to the laser, dim the room (automatic exposure).',
      guide: 't-laser',
    },
    {
      title: 'Tracker healthy',
      help: 'NIS',
      expected: 'Not SAFE_STOP; candidate ACCEPTED by the physical and NIS gates while the laser is visible; NIS consistency OK.',
      current: `${brand(dh?.tracker_mode ?? st.run?.tracker_mode) ?? '—'} · ${ts ?? '—'} · decision ${dh?.decision ?? '—'} · NIS ${n(dh?.nis, 2)} · ${dh?.consistency ?? '—'}`,
      tone: ts === 'SAFE_STOP' ? 'fail' : dh?.decision?.startsWith('REJECT') ? 'wait' : ts ? 'ok' : 'wait',
      next: ts === 'SAFE_STOP' ? 'Tracker fault latched SAFE_STOP (servos hold). Read the operator log, restart the run.'
        : dh?.decision?.startsWith('REJECT') ? `Candidate rejected (${dh.reason ?? 'see reason'}): remove reflections, move the laser more slowly.` : 'None.',
      guide: 't-reject',
    },
    {
      title: 'ARM / TRACK',
      help: 'ARMED',
      expected: 'Press TRACK [g] only when the camera, serial and PREVIEW steps are OK. The backend enables TRACK only with no E-STOP and a healthy link.',
      current: `phase ${st.phase ?? '—'} · ${st.armed ? 'ARMED' : 'not armed'} · TRACK ${trackEnabled ? 'enabled' : 'disabled by backend'}`,
      tone: st.phase === 'TRACKING' && st.armed ? 'ok' : !trackEnabled || safe ? 'fail' : 'wait',
      next: st.phase === 'TRACKING' && st.armed ? (mock ? 'Closed loop on the MOCK ESP32.' : 'Closed loop on the REAL servos: they move. E-STOP is [x].')
        : !trackEnabled || safe ? 'TRACK is refused while E-STOP or a serial fault is latched.'
          : st.phase === 'HOLDING' ? 'HOLD (PWM on). Press TRACK [g] or space to resume.' : `Press TRACK [g]${mock ? '' : ' — the real servos will move'}.`,
    },
    {
      title: 'If lost: inspect reacquisition',
      help: 'REACQUISITION',
      expected: 'On loss: DEGRADED coast (≤2.6 s) → LOST → search (or hold with --search hold) → REACQUIRE → TRACK.',
      current: `${ts ?? '—'} · reason ${dh?.reason ?? '—'} · search ${se?.mode ?? st.run?.search_mode ?? '—'} ${se ? (se.active ? 'active' : 'idle') : ''} · coverage ${n(se?.coverage_percent, 0)} %`,
      tone: ts && LOSS.includes(ts) ? 'wait' : ts === 'TRACK' ? 'ok' : 'info',
      next: ts && LOSS.includes(ts) ? 'Bring the laser back inside ±20°. With --search hold the gimbal holds (PWM on); otherwise watch coverage in SEARCH. RESET [r] restarts from SEARCH.'
        : ts === 'TRACK' ? 'Locked. Nothing to recover.' : 'No loss.',
      guide: 't-lost',
    },
  ];
}

export const HEALTH_NAMES = ['CAMERA', 'ESP32', 'PAN', 'TILT', 'TRACKER', 'DETECTOR', 'SERIAL', 'SEARCH', 'CALIBRATION', 'EVIDENCE'] as const;

/** `st` = null when there is no live status (not connected, or the link is stale): everything UNAVAILABLE. */
export function healthStrip(st: Status | null): Cell[] {
  if (!st) return HEALTH_NAMES.map(name => ({ name, state: 'UNAVAILABLE', detail: 'no live status' }));
  const { row, ts, layer, safe, cam, mock } = facts(st);
  const se = st.search ?? null;
  const tracking = st.phase === 'TRACKING' && !!st.armed;
  const hw = mock ? 'MOCK' : 'REAL';
  const axis = (i: 0 | 1): Cell => {
    const name = i ? 'TILT' : 'PAN';
    const fw = i ? row.fw_tilt_deg : row.fw_pan_deg;
    const lim = st.fw_limits?.[i];
    const fwTxt = fw != null && Number.isFinite(fw) ? `fw ${fw >= 0 ? '+' : ''}${fw.toFixed(1)}°` : 'no fw reply';
    if (safe) return { name, state: 'SAFE STOP', detail: 'holding' };
    if (!st.link_ok) return { name, state: 'UNAVAILABLE', detail: 'serial down' };
    if (lim && fw != null && Number.isFinite(fw) && (Math.abs(fw - lim[0]) < 0.5 || Math.abs(fw - lim[1]) < 0.5))
      return { name, state: 'DEGRADED', detail: `at end stop · ${fwTxt}` };
    return { name, state: tracking ? 'RUNNING' : 'READY', detail: `${hw} · ${tracking ? fwTxt : st.phase === 'HOLDING' ? `HOLD · ${fwTxt}` : 'not armed'}` };
  };
  const q = st.calibration_quality?.status;
  const det = layer('DETECTOR');
  const searchLayer = layer('SEARCH');
  return [
    !cam ? { name: 'CAMERA', state: 'UNAVAILABLE', detail: 'no camera status' }
      : cam.stalled ? { name: 'CAMERA', state: 'DEGRADED', detail: 'stalled >500 ms' }
        : cam.connected ? { name: 'CAMERA', state: 'CONNECTED', detail: `${cam.source ?? '—'} ${n(cam.fps_measured)} fps` }
          : { name: 'CAMERA', state: 'LOST', detail: 'disconnected' },
    st.estop || st.phase === 'ESTOP' ? { name: 'ESP32', state: 'SAFE STOP', detail: `${hw} · E-STOP` }
      : !st.link_ok ? { name: 'ESP32', state: safe ? 'SAFE STOP' : 'UNAVAILABLE', detail: `${hw} · no link` }
        : { name: 'ESP32', state: tracking ? 'RUNNING' : 'READY', detail: `${hw} · ${st.armed ? 'armed' : 'not armed'}${st.phase === 'HOLDING' ? ' · HOLD' : ''}` },
    axis(0), axis(1),
    !ts ? { name: 'TRACKER', state: 'UNAVAILABLE', detail: 'no state' }
      : ts === 'SAFE_STOP' ? { name: 'TRACKER', state: 'SAFE STOP', detail: 'fault latched' }
        : ts === 'LOST' ? { name: 'TRACKER', state: 'LOST', detail: st.darkhorse?.reason ?? 'LOST' }
          : ts === 'DEGRADED' || ts === 'PREDICT' ? { name: 'TRACKER', state: 'DEGRADED', detail: `${ts} · coasting` }
            : { name: 'TRACKER', state: 'RUNNING', detail: `${ts}${st.darkhorse?.consistency ? ` · ${st.darkhorse.consistency}` : ''}` },
    !det || det[1] !== 'OK' ? { name: 'DETECTOR', state: 'UNAVAILABLE', detail: 'no frame processed' }
      : { name: 'DETECTOR', state: 'RUNNING', detail: row.detected ? `target · conf ${n(row.confidence, 2)}` : 'no target in view' },
    st.link_ok ? { name: 'SERIAL', state: 'CONNECTED', detail: mock ? 'mock (firmware core)' : `${st.port ?? 'port'}` }
      : { name: 'SERIAL', state: safe ? 'SAFE STOP' : 'UNAVAILABLE', detail: 'FAIL' },
    searchLayer?.[1] === 'OFF' || se?.mode === 'hold' ? { name: 'SEARCH', state: 'OFF', detail: `${searchLayer?.[2] || se?.mode || 'off'} · no search motion` }
      : !se ? { name: 'SEARCH', state: 'UNAVAILABLE', detail: 'no search status' }
        : se.active ? { name: 'SEARCH', state: 'RUNNING', detail: `${se.kind ?? se.mode ?? ''} ${n(se.coverage_percent, 0)} %` }
          : { name: 'SEARCH', state: 'READY', detail: `${se.mode ?? '—'} · idle` },
    q === 'PASS' ? { name: 'CALIBRATION', state: 'READY', detail: 'CALIBRATE PASS' }
      : q === 'WARN' || q === 'FAIL' ? { name: 'CALIBRATION', state: 'DEGRADED', detail: `CALIBRATE ${q}` }
        : st.run?.profile ? { name: 'CALIBRATION', state: 'READY', detail: `profile ${st.run.profile}` }
          : { name: 'CALIBRATION', state: 'DEGRADED', detail: 'no profile named' },
    st.run?.dir ? { name: 'EVIDENCE', state: 'RUNNING', detail: `run ${st.run.id ?? st.run.dir.split('/').pop()}` }
      : { name: 'EVIDENCE', state: 'UNAVAILABLE', detail: 'no run folder' },
  ];
}

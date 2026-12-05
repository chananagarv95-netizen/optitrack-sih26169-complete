"use client";

/**
 * Guided demonstration. One CGT arm of the CGT A/B engine (makeArm/account/draw
 * from DarkHorseABWorkspace -> createSimulationRun) is stepped at the same 30 Hz
 * tick. The script only (a) advances captions when the ENGINE reaches an event
 * (first detection, ACQUIRING, TRACKING, loss, SCANNING, relock) and (b) injects
 * the existing A/B disturbances: live jitter and config.occlusion, exactly as
 * the jitter slider and "Occlude 3 s" button do. At each event the engine is
 * held (not stepped) for a few seconds so the caption can be read; holding does
 * not touch the simulation, so the run is the same frames every time.
 */
import { useEffect, useRef, useState } from "react";
import { ControlButton } from "@/components/ui/controls";
import HelpTip from "@/components/guide/HelpTip";
import DarkhorseStateCard from "@/components/mission/DarkhorseStateCard";
import { motion, MotionConfig } from "framer-motion";
import { HudFrame, HudPanel, StateChip, stateTone } from "@/components/ui/fx";
import { makeArm, account, draw, drawMap, Spark, fmt, type ArmRun } from "@/components/mission/DarkHorseABWorkspace";
import { CGT } from "@/sim/config";
import { TRANSITION_REASONS } from "@/sim/reasons";

const SEED = 1001, BASE_JITTER = 10, DISTURB_JITTER = 18, OCCLUSION_S = 3;
const HOLD_TICKS = 105; // 3.5 s caption hold per event at the 30 Hz tick
const GIVE_UP_S = 90;   // guard: jump to the summary if an event never occurs

export interface Run { a: ArmRun; step: number; marks: number[]; hold: number; acted: boolean; timedOut: boolean }
interface Step {
  label: string; tip?: string; what: string; why: string;
  /** Engine condition that starts this step (checked after every simulated frame). */
  trigger?: (a: ArmRun, marks: number[]) => boolean;
  enter?: (a: ArmRun) => void;
  /** One scripted disturbance, `after` simulated seconds into this step. */
  act?: { after: number; run: (a: ArmRun) => void };
}

const t = (a: ArmRun) => a.last?.frame.t ?? 0;
const st = (a: ArmRun) => a.last?.frame.track.state;

const STEPS: Step[] = [
  { label: "Idle", what: `The engine is built with seed ${SEED}; no frame has been simulated. The tracker has no estimate of where the beacon is.`, why: "Every number that follows comes from this one deterministic run: Restart replays exactly the same frames." },
  { label: "Beacon appears", tip: "COLD_SEARCH", trigger: () => true, what: "The run starts. A beacon is lit somewhere in the scene but the tracker is not told where, so it begins a cold search, sweeping its field of view across the scene.", why: "Coarse pointing starts from ignorance: the terminal must find its partner's beacon before any optical link can close." },
  { label: "Detection", trigger: a => !!a.last?.frame.detection, what: "A candidate passed the detector in this frame. It is only a candidate: the gate and plausibility checks decide whether it is the beacon.", why: "Detection is not identity. Rejecting glints and noise here is what prevents a wrong-target lock later." },
  { label: "Acquisition", tip: "ACQUIRE", trigger: a => st(a) === "ACQUIRING", what: "Detections held for the acquisition dwell, so the state machine moved to ACQUIRING and the gimbal is closing on the candidate.", why: "Time to acquire is requirement PS-16: the loop must centre the beacon quickly without overshooting." },
  { label: "LOCK", tip: "LOCK", trigger: a => st(a) === "TRACKING", what: "The pointing error stayed inside the lock threshold for the lock dwell: TRACKING. The Kalman filter now predicts the beacon's motion and the gimbal follows it.", why: "Lock is the hand-over point from coarse pointing to fine tracking in a real FSOC terminal." },
  { label: "Uncertainty", tip: "UNCERTAINTY", trigger: (a, m) => t(a) >= m[4] + 1.5, what: "The amber ellipse is the filter's 99 % uncertainty region and the dashed cyan ring is the measurement gate. NIS checks whether measurements agree with the model.", why: "A tracker that knows how uncertain it is can decide when to trust a detection, when to hold and where to search." },
  { label: "Disturbance", tip: "NIS", trigger: (a, m) => t(a) >= m[5] + 1.5, enter: a => { a.config.jitter_px_per_frame = DISTURB_JITTER; },
    act: { after: 2.5, run: a => { a.config.jitter_px_per_frame = BASE_JITTER; a.config.occlusion = { start_s: a.sim.engine.t, duration_s: OCCLUSION_S }; } },
    what: `The script raises platform jitter from ±${BASE_JITTER} to ±${DISTURB_JITTER} px/frame (the same live control as the Adaptive A/B jitter slider). Watch NIS and the ellipse respond.`, why: "Mobile platforms vibrate; the consistency check must separate real motion from noise without dropping lock." },
  // Jitter is restored in the same act that injects the occlusion, so this cannot fire on a jitter-only loss.
  { label: "Brief loss", tip: "HOLD", trigger: a => a.config.jitter_px_per_frame === BASE_JITTER && st(a) !== "TRACKING", what: `Jitter was restored and the beacon occluded for ${OCCLUSION_S} s (the same mechanism as "Occlude ${OCCLUSION_S} s"). No usable measurement arrives; the tracker holds and coasts on its prediction.`, why: "Obstructions and fades are normal; holding the predicted bearing first is cheaper and safer than searching at once." },
  { label: "Search", tip: "SEARCH", trigger: a => st(a) === "SCANNING", what: "Holding did not recover the beacon, so the tracker searches. The engine's own reason and search mode are shown below.", why: "The search is bounded and planned from what the filter still knows; reacquisition time (PS-19) depends on it." },
  { label: "Reacquisition", tip: "REACQUISITION", trigger: a => st(a) === "TRACKING", what: "The beacon was found again and confirmed: TRACKING restored.", why: "Time from loss to relock is requirement PS-19; the measured value for this run is in the telemetry below." },
  { label: "Telemetry", trigger: (a, m) => t(a) >= m[9] + 1.5, what: "Everything on screen is the engine's own telemetry for this run: acquisition time, lock fraction, truth-verified lock, maximum reacquisition time and wrong-target locks.", why: "Evaluators can reproduce these numbers (same seed, same frames) in Adaptive A/B, and see campaign statistics in Evidence." },
  { label: "Summary", trigger: (a, m) => t(a) >= m[10] + 1.5, what: "Demonstration complete. The summary below lists what this run measured.", why: "One run, reproducible from its seed. Campaign statistics with confidence intervals are in the Evidence tab." },
];
export const LAST = STEPS.length - 1;

export const fresh = (): Run => ({ a: makeArm("cgt", "figure8", SEED, BASE_JITTER, "tracker", "lawnmower"), step: 0, marks: [0], hold: 0, acted: false, timedOut: false });

/** One simulated frame plus the script bookkeeping (pure: no DOM, no React). */
export function advance(R: Run) {
  const s = R.a.sim.step(); account(R.a, s);
  const cur = STEPS[R.step];
  if (cur.act && !R.acted && s.frame.t >= R.marks[R.step] + cur.act.after) { cur.act.run(R.a); R.acted = true; }
  const timedOut = s.frame.t > GIVE_UP_S;
  if (timedOut || STEPS[R.step + 1].trigger?.(R.a, R.marks)) {
    R.step = timedOut ? LAST : R.step + 1; R.marks[R.step] = s.frame.t; R.acted = false; R.timedOut = timedOut;
    STEPS[R.step].enter?.(R.a); R.hold = HOLD_TICKS;
  }
}

export default function DemoWorkspace() {
  // Render reads `snap` (state); the 30 Hz tick mutates the same Run through `run` and re-publishes it every 3 ticks.
  const [snap, setSnap] = useState(() => ({ R: fresh() }));
  const run = useRef(snap.R);
  const canvas = useRef<HTMLCanvasElement | null>(null), map = useRef<HTMLCanvasElement | null>(null);
  const [playing, setPlaying] = useState(false);
  const [captions, setCaptions] = useState(true);

  useEffect(() => {
    if (!playing) return;
    let n = 0;
    const id = setInterval(() => {
      const R = run.current; if (R.step === LAST) return;
      if (R.hold > 0) R.hold--;
      else {
        advance(R); draw(canvas.current, R.a, false); drawMap(map.current, R.a, true);
        if (R.step === LAST) setPlaying(false);
      }
      if (++n % 3 === 0) setSnap({ R });
    }, 1000 / 30);
    return () => clearInterval(id);
  }, [playing]);

  const restart = () => { const R = fresh(); run.current = R; const c = canvas.current?.getContext("2d"); c?.clearRect(0, 0, canvas.current!.width, canvas.current!.height); setSnap({ R }); setPlaying(true); };

  const R = snap.R, a = R?.a ?? null, s = a?.last ?? null, L = a?.live, g = s?.frame.cgt;
  const idx = R?.step ?? 0, step = STEPS[idx], state = s?.frame.track.state ?? "IDLE";
  const started = idx > 0, done = idx === LAST;
  const reason = g?.reason as keyof typeof TRANSITION_REASONS | undefined;

  return (
    <MotionConfig reducedMotion="user">
    <div className="relative z-10 mx-auto max-w-[1500px] space-y-4 px-4 py-4 sm:px-6">
      <HudPanel as="div" dense className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-orbitron text-lg font-semibold tracking-wide text-star-white">Guided demonstration</h1>
          <p className="mt-0.5 font-mono text-[10px] tracking-[0.14em] text-signal-gold">VIRTUAL ENGINE · deterministic seed {SEED} · ADAPTIVE TRACKER · figure-8 motion</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {!started
            ? <ControlButton variant="primary" onClick={() => setPlaying(true)} disabled={playing}>START DEMO</ControlButton>
            : !done && <ControlButton variant={playing ? "ghost" : "primary"} onClick={() => setPlaying(p => !p)}>{playing ? "Pause" : "Resume"}</ControlButton>}
          <ControlButton onClick={restart} disabled={!started}>Restart</ControlButton>
          <label className="flex items-center gap-1.5 font-mono text-[10px] tracking-[0.12em] text-star-white/55"><input type="checkbox" checked={!captions} onChange={e => setCaptions(!e.target.checked)} /> Hide captions</label>
        </div>
      </HudPanel>

      <ol className="grid grid-cols-3 gap-1 sm:grid-cols-6 xl:grid-cols-12" aria-label="Demo steps">
        {STEPS.map((x, i) => (
          <li key={x.label} aria-current={i === idx ? "step" : undefined}
            className={`relative overflow-hidden rounded border px-1.5 py-1 font-mono text-[9.5px] tracking-[0.08em] transition-colors duration-300 ${i === idx ? "border-cyan-300/50 text-cyan-100 shadow-[0_0_14px_-6px_rgba(103,232,249,0.8)]" : i < idx ? "border-lock-green/20 text-star-white/55" : "border-white/[0.06] text-star-white/25"}`}>
            {i === idx && <motion.span layoutId="demo-step" aria-hidden className="absolute inset-0 bg-cyan-300/10" transition={{ type: "spring", stiffness: 380, damping: 36 }} />}
            {i < idx && <span aria-hidden className="absolute inset-x-0 bottom-0 h-px bg-lock-green/50" />}
            <span className="relative"><span className="text-star-white/35">{i + 1}</span> {x.label}</span>
          </li>
        ))}
      </ol>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.35fr)_minmax(300px,1fr)]">
        <HudPanel as="div" dense className="space-y-3">
          <div className="flex items-center justify-between">
            <span className="font-mono text-[10px] tracking-[0.16em] text-star-white/50">SYNTHETIC CAMERA · ENGINE PIXELS</span>
            <StateChip state={state} className="text-[11px]" />
          </div>
          <HudFrame tone={stateTone(state).tone === "muted" ? "cyan" : stateTone(state).tone}>
            <canvas ref={canvas} className="block w-full rounded border border-white/10 bg-black" style={{ aspectRatio: "4 / 3" }} />
          </HudFrame>
          <div className="flex flex-wrap items-start gap-3">
            <HudFrame ticks={false} className="shrink-0"><canvas ref={map} className="block rounded border border-white/10 bg-black" style={{ width: 150, height: 150 }} /></HudFrame>
            <p className="min-w-0 flex-1 text-[10.5px] leading-relaxed text-slate-500">
              Scene map: white = camera FOV, green = actual scan path, dashed = search region, amber = 99 % ellipse, violet = true beacon position (scorer truth, never given to the tracker).
              Camera: cyan dot/ring = Kalman prediction and gate, cross = detection (green accepted, red rejected).
            </p>
          </div>
        </HudPanel>

        <div className="space-y-3">
          {captions && (
            <HudPanel as="div" dense className="border-cyan-300/15"><div aria-live="polite">
              <div className="mb-2 flex items-center justify-between">
                <span className="flex items-center font-orbitron text-sm font-semibold text-star-white">{idx + 1} · {step.label}{step.tip && <HelpTip term={step.tip} />}</span>
                <span className="font-mono text-[9.5px] tracking-[0.12em] text-star-white/40">{R && R.hold > 0 && playing ? "ENGINE HELD FOR CAPTION" : playing ? "RUNNING" : started && !done ? "PAUSED" : ""}</span>
              </div>
              <div className="font-mono text-[9.5px] tracking-[0.16em] text-plasma-blue/80">WHAT IS HAPPENING</div>
              <p className="mb-2 text-[13px] leading-relaxed text-star-white/85">{step.what}</p>
              <div className="font-mono text-[9.5px] tracking-[0.16em] text-signal-gold/80">WHY IT MATTERS</div>
              <p className="text-[13px] leading-relaxed text-star-white/70">{step.why}</p>
              {started && reason && <p className="mt-2 border-t border-white/[0.06] pt-2 font-mono text-[10.5px] text-slate-400">engine reason <b className="text-slate-200">{reason}</b> — {TRANSITION_REASONS[reason] ?? ""}</p>}
              {R?.timedOut && <p className="mt-2 text-[11px] text-warn-amber">The expected engine event did not occur within {GIVE_UP_S} s of simulated time; the sequence skipped to the summary.</p>}
            </div></HudPanel>
          )}
          <DarkhorseStateCard step={s} title="ENGINE STATE (LIVE)" />
          <HudPanel as="div" dense className="grid grid-cols-2 gap-x-3 gap-y-1 font-mono text-[11px] tabular-nums text-slate-300">
            <span>t {fmt(s?.frame.t, 2)} s</span>
            <span>jitter ±{a?.config.jitter_px_per_frame ?? "—"} px/frame</span>
            <span>occluded {s ? (s.frame.disturbance.occluded ? "YES" : "no") : "—"}</span>
            <span>search {g?.search ? `${g.search.mode} ${fmt(100 * g.search.progress, 0)} %` : "—"}</span>
          </HudPanel>
        </div>
      </div>

      <HudPanel as="div" dense className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="font-mono text-[10px] tracking-[0.16em] text-star-white/50">{done ? "FINAL SUMMARY · THIS RUN" : "TELEMETRY · THIS RUN"}</span>
          <span className="font-mono text-[9.5px] tracking-[0.14em] text-signal-gold/80">DETERMINISTIC · seed {SEED}</span>
        </div>
        <div className="grid grid-cols-2 gap-2 font-mono text-[11px] sm:grid-cols-3 lg:grid-cols-6">
          <Tile label="acquisition" value={L?.acquired == null ? "—" : `${L.acquired.toFixed(2)} s`} />
          <Tile label="lock (state)" value={L && L.frames ? `${(100 * L.tracking / L.frames).toFixed(0)} %` : "—"} />
          <Tile label="lock (truth-verified)" value={L && L.frames ? `${(100 * L.tvLock / L.frames).toFixed(0)} %` : "—"} />
          <Tile label="max err while TRACKING" value={L?.maxErr == null ? "—" : `${L.maxErr.toFixed(1)} px`} />
          <Tile label="max reacquisition" value={L?.maxReacq == null ? "—" : `${L.maxReacq.toFixed(2)} s`} />
          <Tile label="wrong-target locks" value={L ? String(L.wrongLocks) : "—"} />
        </div>
        <div className="flex flex-wrap items-center gap-2 text-[10px] text-slate-400"><Spark values={L?.win ?? []} band={[CGT.nisBandLow, CGT.nisBandHigh]} /> window-mean NIS<HelpTip term="NIS" />; green = derived 95 % band</div>
        {done && <p className="text-[11px] leading-relaxed text-slate-400">
          {L?.frames ?? 0} frames simulated. Event times (simulated s): detection {fmt(R?.marks[2], 2)}, acquisition {fmt(R?.marks[3], 2)}, lock {fmt(R?.marks[4], 2)}, loss {fmt(R?.marks[7], 2)}, search {fmt(R?.marks[8], 2)}, reacquisition {fmt(R?.marks[9], 2)}.
          For the paired baseline comparison and the PS requirement table open Adaptive A/B; for campaign results open Evidence.
        </p>}
      </HudPanel>
    </div>
    </MotionConfig>
  );
}

const Tile = ({ label, value }: { label: string; value: string }) => (
  <div className="relative overflow-hidden rounded border border-white/[0.08] bg-black/30 px-2 py-1.5"><span aria-hidden className="absolute inset-y-0 left-0 w-0.5 bg-cyan-300/40" /><div className="text-[9px] text-slate-500">{label}</div><div className="mt-0.5 text-[13px] tabular-nums text-slate-100">{value}</div></div>
);

"use client";

/**
 * Mission Control — the engineering surface.
 *
 * Two independent execution paths share this route:
 *
 *   LIVE BACKEND (default) — `LiveBackendConsole` drives the Fastify FSOC
 *   service: real run lifecycle, worker threads, SSE telemetry and reports
 *   persisted to disk. This is the primary path and the one demonstrated.
 *
 *   BROWSER SIMULATION — `LocalMissionControlPage` below, the original
 *   in-tab closed-loop engine. It contacts no network service and still works
 *   with the backend stopped, which makes it a useful fallback, but it is a
 *   separate engine and is never the source of the live numbers.
 */

import { useEffect, useRef, useState } from "react";
import { AlertTriangle, Clock, Crosshair, Info } from "lucide-react";
import { motion, MotionConfig } from "framer-motion";
import { Chip, HudPanel, StatusDot, type Tone } from "@/components/ui/fx";
import { useTrackingSim } from "@/hooks/useTrackingSim";
import { useTelemetryHistory } from "@/lib/telemetry/useTelemetryHistory";
import CameraView from "@/components/mission/CameraView";
import WorldView from "@/components/mission/WorldView";
import TrackingStats from "@/components/mission/TrackingStats";
import MissionControls from "@/components/mission/MissionControls";
import FailureInjectionPanel from "@/components/mission/FailureInjectionPanel";
import AutonomySupervisorPanel from "@/components/mission/AutonomySupervisorPanel";
import TrackingHealthPanel from "@/components/mission/TrackingHealthPanel";
import ErrorDriversPanel from "@/components/mission/ErrorDriversPanel";
import ValidationLabPanel from "@/components/mission/ValidationLabPanel";
import SimConfigPanel from "@/components/mission/SimConfigPanel";
import HostedTrackingWorkspace from "@/components/mission/HostedTrackingWorkspace";
import LiveCameraWorkspace from "@/components/mission/LiveCameraWorkspace";
import LiveBackendConsole from "@/components/mission/LiveBackendConsole";
import DarkHorseABWorkspace from "@/components/mission/DarkHorseABWorkspace";
import DarkHorseEvidenceWorkspace from "@/components/mission/DarkHorseEvidenceWorkspace";
import GimbalBridgeWorkspace from "@/components/mission/GimbalBridgeWorkspace";
import DemoWorkspace from "@/components/demo/DemoWorkspace";
import AnalyticsDeck from "@/components/analytics/AnalyticsDeck";
import { ControlButton } from "@/components/ui/controls";
import HelpTip from "@/components/guide/HelpTip";
import {
  LockQualityMeter,
  StateBadge,
  StateExplainer,
} from "@/components/mission/LockQualityMeter";
import { secondaryConditions } from "@/lib/telemetry/selectors";
import { IFOV_DEG, SENSOR, TRACK } from "@/sim/config";
import { DEG_TO_URAD } from "@/sim/mathx";

function LocalMissionControlPage() {
  const { engine, snapshot, register, controls } = useTrackingSim();
  const { store, clear } = useTelemetryHistory(register);
  const { frame } = snapshot;
  const [clock, setClock] = useState("");

  useEffect(() => {
    const tick = () =>
      setClock(
        new Date().toLocaleTimeString("en-IN", {
          timeZone: "Asia/Kolkata",
          hour12: false,
        }) + " IST",
      );
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, []);

  /**
   * `/dashboard?demo=1` starts the engine's own scripted stress sequence on
   * arrival, so the Mission page's "run the scripted demo" link lands on a
   * console that is already running it. `window.location` is read rather than
   * `useSearchParams` so the page needs no Suspense boundary.
   */
  const demoStartedRef = useRef(false);
  useEffect(() => {
    if (demoStartedRef.current) return;
    demoStartedRef.current = true;
    if (new URLSearchParams(window.location.search).get("demo") === "1") {
      controls.runDemo();
    }
  }, [controls]);

  const state = frame?.track.state ?? "IDLE";
  const alert = frame?.alert ?? null;
  const conditions = secondaryConditions(frame);

  return (
    <div className="relative z-10 mx-auto max-w-[1600px] px-4 py-6 sm:px-6 lg:px-8">
      {/* ------------------------------------------------------------ header */}
      <header className="mb-5 flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
        <div className="flex items-start gap-3">
          <Crosshair className="mt-1 shrink-0 text-plasma-blue" size={26} />
          <div>
            <h1 className="font-orbitron text-2xl font-bold leading-tight text-star-white">
              FSOC Mission Control
            </h1>
            <p className="mt-1 text-xs text-star-white/50">
              Vision-based coarse alignment · closed-loop virtual camera tracking ·
              SIH26169
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <StateBadge state={state} />
          {conditions.map((c) => (
            <span
              key={c.id}
              className="rounded border px-2 py-1.5 font-mono text-[9.5px] tracking-[0.12em]"
              style={{ color: c.color, borderColor: `${c.color}55`, background: `${c.color}12` }}
              title="A condition signal, reported alongside the primary state — not a state of its own."
            >
              {c.label}
            </span>
          ))}
          <div className="flex items-center gap-2 rounded-md border border-white/8 bg-black/30 px-3 py-2">
            <Clock className="text-star-white/40" size={14} />
            <span className="font-mono text-xs tabular-nums text-star-white/70">
              {clock}
            </span>
          </div>
        </div>
      </header>

      {alert && (
        <div
          className={`mb-5 flex items-start gap-3 rounded-lg border px-4 py-3 ${
            alert.severity === "CRITICAL"
              ? "border-alert-red/40 bg-alert-red/8"
              : alert.severity === "HIGH"
                ? "border-warn-amber/40 bg-warn-amber/8"
                : "border-signal-gold/35 bg-signal-gold/8"
          }`}
        >
          <AlertTriangle
            size={17}
            className={`mt-0.5 shrink-0 ${
              alert.severity === "CRITICAL"
                ? "text-alert-red"
                : alert.severity === "HIGH"
                  ? "text-warn-amber"
                  : "text-signal-gold"
            }`}
          />
          <div className="min-w-0">
            <p className="text-sm text-star-white/90">{alert.message}</p>
            <p className="mt-0.5 text-xs text-star-white/50">{alert.action}</p>
          </div>
        </div>
      )}

      {/* ------------------- 1 synthetic camera · 2 detection · 3 state ----- */}
      <div className="mb-5 grid grid-cols-1 gap-5 xl:grid-cols-12">
        <Panel
          index="01"
          title="Synthetic Camera"
          right={`${SENSOR.width}×${SENSOR.height} · ${SENSOR.fovX}°×${SENSOR.fovY}° · ${(IFOV_DEG * 1000).toFixed(1)} mdeg/px`}
          className="xl:col-span-8"
        >
          <CameraView register={register} engine={engine} />
          <p className="mt-3 border-t border-white/6 pt-3 text-[11px] leading-relaxed text-star-white/40">
            These are the exact pixels the detector consumed this frame —
            <span className="code mx-1">engine.synth.gray</span>— not a second,
            prettier rendering. The detector receives the image and the Kalman
            gate only; it is never given the beacon&apos;s true position. The red
            truth marker is drawn afterwards, for verification.
          </p>
        </Panel>

        <div className="flex flex-col gap-5 xl:col-span-4">
          <Panel index="03" title="Tracking State" tip="TRACKER_STATE" right="state machine">
            <div className="flex flex-col items-center">
              <LockQualityMeter quality={frame?.track.quality ?? 0} state={state} />
              <div className="mt-3 w-full border-t border-white/6 pt-3">
                <StateExplainer state={state} />
              </div>
              <div className="mt-3 w-full">
                <div className="mb-1.5 font-mono text-[9px] tracking-[0.14em] text-star-white/30">
                  CONDITIONS ASSERTED
                </div>
                {conditions.length === 0 ? (
                  <div className="font-mono text-[10px] text-star-white/25">
                    none
                  </div>
                ) : (
                  <div className="flex flex-wrap gap-1.5">
                    {conditions.map((c) => (
                      <span
                        key={c.id}
                        className="rounded border px-1.5 py-1 font-mono text-[9.5px]"
                        style={{ color: c.color, borderColor: `${c.color}55` }}
                      >
                        {c.label}
                        {c.level !== null ? ` ${c.level.toFixed(2)}` : ""}
                      </span>
                    ))}
                  </div>
                )}
              </div>
              <div className="mt-3 grid w-full grid-cols-2 gap-3 text-center">
                <MiniStat
                  tip="LOCK"
                  label="LOCK THRESHOLD"
                  value={`${(TRACK.lockEnter * 1000).toFixed(0)} mdeg`}
                  sub={`${(TRACK.lockEnter * DEG_TO_URAD).toFixed(0)} µrad`}
                />
                <MiniStat
                  tip="SEARCH"
                  label="COAST LIMIT"
                  value={`${TRACK.maxCoast.toFixed(1)} s`}
                  sub="before search"
                />
              </div>
            </div>
          </Panel>

          <Panel title="Loop Control" right="transport">
            <MissionControls
              running={snapshot.running}
              trajectory={snapshot.trajectory}
              scriptRunning={snapshot.scriptRunning}
              scriptLabel={snapshot.scriptLabel}
              handlers={controls}
            />
          </Panel>
        </div>
      </div>

      {/* ------------------------- 4 health · 5 pointing error · 6 estimation */}
      <div className="mb-5 grid grid-cols-1 gap-5 lg:grid-cols-2 xl:grid-cols-12">
        <Panel
          index="04"
          title="Tracking Health"
          right="derived — see drivers"
          className="xl:col-span-4"
        >
          <TrackingHealthPanel frame={frame} settings={snapshot.settings} />
        </Panel>

        <Panel
          index="05"
          title="Pointing Error Drivers"
          right="not a fabricated error budget"
          className="xl:col-span-4"
        >
          <ErrorDriversPanel frame={frame} settings={snapshot.settings} />
        </Panel>

        <Panel
          index="06"
          title="Virtual Environment"
          right="world frame"
          className="xl:col-span-4"
        >
          <WorldView register={register} />
          <p className="mt-3 text-[11px] text-star-white/40">
            The field-of-view box is the camera. Watch it chase the red beacon
            track — that motion is the controller output, not an animation.
          </p>
        </Panel>
      </div>

      {/* ------------------------------- 7 gimbal / estimation full telemetry */}
      <Panel
        index="07"
        title="Estimation and Gimbal Telemetry"
        right="all values measured from the running loop"
        className="mb-5"
      >
        <div className="-mx-4 -mb-4 overflow-x-auto">
          <div className="min-w-[640px]">
            <TrackingStats frame={frame} />
          </div>
        </div>
      </Panel>

      {/* ------------------------- 8 disturbances · 9 autonomous recovery ---- */}
      <div className="mb-5 grid grid-cols-1 gap-5 xl:grid-cols-12">
        <Panel
          index="08"
          title="Failure Injection"
          right="writes into the real disturbance model"
          className="xl:col-span-5"
        >
          <FailureInjectionPanel
            frame={frame}
            settings={snapshot.settings}
            feedForward={snapshot.feedForward}
            onChange={controls.setDisturbance}
            onGust={controls.triggerGust}
            onFeedForward={controls.setFeedForward}
          />
        </Panel>

        <Panel
          index="09"
          title="Autonomous Failure / Recovery"
          right="derived from real loop signals"
          className="xl:col-span-7"
        >
          <AutonomySupervisorPanel
            frame={frame}
            settings={snapshot.settings}
            scriptRunning={snapshot.scriptRunning}
            scriptLabel={snapshot.scriptLabel}
            onRunDemo={controls.runDemo}
            onStopDemo={controls.stopScript}
          />
        </Panel>
      </div>

      {/* ------------------------------------------------------ 10 analytics */}
      <HudPanel className="mb-5">
        <AnalyticsDeck store={store} clear={clear} />
      </HudPanel>

      {/* -------------------------------------- validation + configuration */}
      <div className="mb-5 grid grid-cols-1 gap-5 xl:grid-cols-12">
        <Panel
          title="Monte Carlo Validation Lab"
          right="browser-run trials over the validated engine"
          className="xl:col-span-7"
        >
          <ValidationLabPanel />
        </Panel>
        <Panel
          title="Engine Configuration"
          right="parameters, not telemetry"
          className="xl:col-span-5"
        >
          <SimConfigPanel />
        </Panel>
      </div>

      <footer className="mt-6 flex items-start gap-2.5 border-t border-white/6 pt-4 text-[11px] leading-relaxed text-star-white/35">
        <Info size={14} className="mt-0.5 shrink-0" />
        <p>
          All angular quantities come from the virtual camera model described
          on the{" "}
          <a
            href="/research"
            className="text-plasma-blue/70 underline hover:text-plasma-blue"
          >
            methodology page
          </a>
          . The engine runs entirely in this browser tab; no backend service is
          contacted.
        </p>
      </footer>
    </div>
  );
}

function Panel({
  index,
  title,
  tip,
  right,
  className = "",
  children,
}: {
  index?: string;
  title: string;
  tip?: string;
  right?: string;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <HudPanel className={className}>
      <div className="mb-3 flex items-baseline justify-between gap-3 border-b border-white/[0.05] pb-2.5">
        <h2 className="flex items-center gap-2 font-orbitron text-sm font-semibold tracking-wide text-star-white">
          {index && (
            <span className="font-mono text-[10px] text-cyan-300/55">{index}</span>
          )}
          <span>{title}</span>
          {tip && <HelpTip term={tip} />}
        </h2>
        {right && (
          <span className="shrink-0 text-right font-mono text-[10px] text-star-white/35">
            {right}
          </span>
        )}
      </div>
      {children}
    </HudPanel>
  );
}

function MiniStat({
  label,
  value,
  sub,
  tip,
}: {
  label: string;
  value: string;
  sub: string;
  tip?: string;
}) {
  return (
    <div className="rounded-md border border-white/[0.07] bg-black/25 py-2">
      <div className="flex items-center justify-center font-mono text-[9px] tracking-[0.12em] text-star-white/35">{label}{tip && <HelpTip term={tip} />}</div>
      <div className="mt-0.5 font-mono text-sm tabular-nums text-star-white/85">{value}</div>
      <div className="text-[9px] text-star-white/30">{sub}</div>
    </div>
  );
}


/**
 * Live-backend mode mounts no browser TrackingEngine at all — the local engine
 * is unmounted so it cannot contribute a single number to the live surface.
 */
const MODES = [
  ["live_camera", "Real Camera", "Mac camera capture · live tracking · timestamp-matched preview", "LIVE"],
  ["video", "MP4", "Recorded MP4 through the real detector · original and tracked panels side by side · PTZ bypassed", "RECORDED"],
  ["simulation", "Synthetic", "Server-executed synthetic scenario · worker threads · SSE telemetry · reports persisted to disk", "VIRTUAL"],
  ["browser", "Browser simulation", "Independent in-tab engine · contacts no backend · offline fallback", "VIRTUAL"],
  ["adaptive_ab", "Adaptive A/B", "Baseline vs Adaptive Tracker · same seed and physics · live jitter/occlusion · derived PS feasibility", "VIRTUAL"],
  ["demo", "Demo", "Guided 12-step demonstration on the Adaptive A/B engine · deterministic seed · captions", "VIRTUAL"],
  ["evidence", "Evidence", "Paired campaign results with intervals · failure replay · recompute & verify from raw logs", "EVIDENCE"],
  ["gimbal", "Gimbal (ESP32)", "Phone camera on the real gimbal · ESP32 servos · live closed-loop tracking from the Mac backend · console controls", "LIVE"],
] as const;

type Mode = (typeof MODES)[number][0];
const GROUPS = ["LIVE", "RECORDED", "VIRTUAL", "EVIDENCE"] as const;
const GROUP_TONE: Record<(typeof GROUPS)[number], Tone> = { LIVE: "lock", RECORDED: "info", VIRTUAL: "info", EVIDENCE: "cyan" };
/** Presentation only: the status line under the mode bar (data source · live / recorded / virtual). */
const SOURCE: Record<Mode, [source: string, tone: Tone, reality: string]> = {
  live_camera: ["CAMERA PIXELS", "lock", "REAL CAMERA · TRACKING"],
  video: ["MP4 FILE", "info", "RECORDED · REAL VIDEO"],
  simulation: ["SERVER SCENARIO", "info", "VIRTUAL ENGINE"],
  browser: ["IN-TAB ENGINE", "info", "VIRTUAL ENGINE"],
  adaptive_ab: ["IN-TAB ENGINE · PAIRED ARMS", "info", "VIRTUAL ENGINE"],
  demo: ["IN-TAB ENGINE · SCRIPTED", "info", "VIRTUAL ENGINE"],
  evidence: ["RAW RUN LOGS", "cyan", "CAMPAIGN LOGS"],
  gimbal: ["PHONE + ESP32 VIA MAC LINK", "alert", "HARDWARE RIG · RUN MODE BELOW"],
};

export default function MissionControlPage() {
  const hosted = process.env.NEXT_PUBLIC_FSOC_HOSTED === "1";
  const [mode, setMode] = useState<Mode>(hosted ? "live_camera" : "video");
  // the link printed by demo_phone.py --web opens /dashboard#gimbal&bridge=...&key=... straight into the Gimbal tab;
  // /dashboard?mode=demo (or any visible mode id) opens that tab. Read in an effect, so no Suspense boundary is needed.
  useEffect(() => {
    const q = new URLSearchParams(window.location.search).get("mode"), m = q === "darkhorse_ab" ? "adaptive_ab" : q;   // old links keep working
    if (window.location.hash.startsWith("#gimbal")) setMode("gimbal");
    else if (MODES.some(([id]) => id === m) && !(hosted && m === "simulation")) setMode(m as Mode);
  }, [hosted]);
  const visible = MODES.filter(([id]) => !hosted || id !== "simulation");
  const group = MODES.find(([id]) => id === mode)?.[3] ?? "LIVE";
  const [sourceLabel, tone, reality] = SOURCE[mode];
  // Same component identity as before: local MP4 and Synthetic share one LiveBackendConsole instance (not remounted on switch).
  const paneKey = !hosted && (mode === "video" || mode === "simulation") ? "backend" : mode;
  return (
    <MotionConfig reducedMotion="user">
      <nav aria-label="Mission Control modes" data-tour="mc-modebar" className="relative z-10 border-b border-white/[0.07] bg-gradient-to-b from-black/55 to-black/25 px-4 pb-2.5 pt-3 backdrop-blur-md sm:px-6">
        <div className="mx-auto flex max-w-[1600px] flex-wrap items-end gap-x-6 gap-y-3">
          {GROUPS.map((g, gi) => (
            <div key={g} className={`flex flex-col gap-1.5 ${gi ? "sm:border-l sm:border-white/[0.07] sm:pl-6" : ""}`}>
              <span className={`flex items-center gap-1.5 font-mono text-[9px] tracking-[0.22em] ${g === group ? "text-cyan-200/80" : "text-star-white/35"}`}><StatusDot tone={GROUP_TONE[g]} pulse={g === group && g === "LIVE"} />{g}</span>
              <div className="flex flex-wrap items-center gap-1.5">
                {visible.filter(m => m[3] === g).map(([id, label]) => (
                  <span key={id} className="relative">
                    <ControlButton
                      size="sm"
                      variant={mode === id ? "primary" : "ghost"}
                      selected={mode === id}
                      onClick={() => setMode(id)}
                      className="tracking-wide hover:shadow-[0_0_14px_-4px_rgba(103,232,249,0.55)]"
                    >
                      {hosted && id === "browser" ? "Simulation" : label}
                    </ControlButton>
                    {mode === id && <motion.span layoutId="mc-mode-indicator" aria-hidden className="pointer-events-none absolute inset-x-1.5 -bottom-[7px] h-0.5 rounded-full bg-cyan-300 shadow-[0_0_10px_rgba(103,232,249,0.9)]" transition={{ type: "spring", stiffness: 520, damping: 40 }} />}
                  </span>
                ))}
                {g === "RECORDED" && (
                  <a href="/benchmark" className="inline-flex items-center rounded border border-white/10 px-2.5 py-1.5 text-[11px] font-medium text-slate-300 transition-[background-color,border-color,color,box-shadow] hover:border-cyan-300/30 hover:bg-white/5 hover:text-slate-100 hover:shadow-[0_0_14px_-4px_rgba(103,232,249,0.55)] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-cyan-300/70">
                    PS Benchmark ↗
                  </a>
                )}
              </div>
            </div>
          ))}
        </div>
        <div className="mx-auto mt-3 flex max-w-[1600px] flex-wrap items-center gap-x-3 gap-y-1.5 border-t border-white/[0.05] pt-2">
          <Chip tone={tone}><StatusDot tone={tone} pulse={group === "LIVE"} />{reality}</Chip>
          <span className="font-mono text-[9px] tracking-[0.2em] text-star-white/35">SOURCE <span className="text-star-white/70">{sourceLabel}</span></span>
          <span aria-hidden className="h-3 w-px bg-white/10" />
          <p className="min-w-0 text-[11px] text-slate-400">
            <span className="mr-2 font-mono text-[9px] tracking-[0.2em] text-star-white/35">MODE</span>
            {hosted && mode !== "gimbal" && mode !== "demo" ? "Camera/video · on-device or Vercel tracking · virtual engine in your browser" : MODES.find(([id]) => id === mode)?.[2]}
          </p>
        </div>
      </nav>
      {/* Enter-only transition: the outgoing workspace unmounts at once (as before), so no stale controls or streams linger. */}
      <motion.div key={paneKey} data-tour="mc-workspace" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}>
          {mode === "gimbal" ? <GimbalBridgeWorkspace /> : mode === "demo" ? <DemoWorkspace /> : mode === "adaptive_ab" ? <DarkHorseABWorkspace /> : mode === "evidence" ? <DarkHorseEvidenceWorkspace /> : mode === "browser" ? <LocalMissionControlPage /> : hosted ? <HostedTrackingWorkspace key={mode} source={mode === "video" ? "video" : "camera"} /> : mode === "live_camera" ? <LiveCameraWorkspace /> : <LiveBackendConsole mode={mode} />}
      </motion.div>
    </MotionConfig>
  );
}

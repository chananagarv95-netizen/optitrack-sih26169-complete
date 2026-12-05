"use client";

/**
 * Live backend mission control.
 *
 * Every value on this surface is produced by the Fastify FSOC service and read
 * from the frame it emitted. The data path is:
 *
 *   control → fetch(API) → Fastify route → RunManager → worker thread →
 *   FSOC engine (detector → centroid → Kalman → PID/gimbal) → telemetry batch →
 *   SSE → this component's state → rendered panel
 *
 * Nothing here simulates anything locally. With the backend down the page shows
 * an explicit offline state rather than invented numbers.
 *
 * This replaces an <iframe> of the backend's own standalone console. That
 * console still ships at the service root as a zero-dependency fallback; this
 * is the integrated surface.
 */

import { cloneElement, useCallback, useEffect, useId, useRef, useState, type ReactElement } from "react";
import { Crosshair, Info, Radio, Upload } from "lucide-react";
import { ControlButton } from "@/components/ui/controls";
import {CLEAN,PS_FORM,derivedSmearPx,toConfig,type FormState,type NoiseType} from "@/lib/fsoc-scout/scenario-form";
import {assessObservability} from "@/sim/observability";
import {PS_COMPLIANCE} from "@/lib/fsoc-scout/ps-compliance";
import VideoTrackingWorkspace from './VideoTrackingWorkspace';
import type { Preview, RunRecord, Telemetry } from "@/backend/types";
import type { SimulationConfig } from "@/backend/schema";

/** Build-time override for a non-default backend host. */
const API = process.env.NEXT_PUBLIC_FSOC_API || "http://127.0.0.1:4010";

/** `/state` and the SSE `telemetry` event both carry the preview alongside the record. */
type LiveRecord = RunRecord & { preview?: Preview | null };

interface MlStatus {
  available: boolean; shadow_available: boolean; active_available: boolean; promoted: boolean;
  artifact: string | null; model_version: string | null; feature_version: string | null;
  model_type: string | null; evidence_class: string | null; calibration: string | null;
  threshold: number | null; warnings: string[]; reason?: string; note: string;
}
interface Health {
  status: string;
  engine_version: string;
  uptime_s: number;
  workers: number;
  decoder: { ffmpeg: boolean; ffprobe: boolean };
  ml?: MlStatus;
}

const TERMINAL = ["COMPLETED", "FAILED", "STOPPED"];
const isTerminal = (s: string) => TERMINAL.includes(s);

/** Unwraps the backend's `{ error: { code, message } }` envelope into a thrown Error. */
async function call<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(API + path, init);
  const type = response.headers.get("content-type") || "";
  const body = type.includes("json") ? await response.json() : await response.text();
  if (!response.ok) {
    const detail =
      typeof body === "string"
        ? body
        : `${body?.error?.code ?? "ERROR"} — ${body?.error?.message ?? "Request failed"}`;
    throw new Error(detail);
  }
  return body as T;
}

const postJson = <T,>(path: string, body: unknown) =>
  call<T>(path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body ?? {}),
  });

/** Display label for a backend status; the API keeps NOT VERIFIED as its enum value. */
const shown = (s?: string | null) => (!s || s === "NOT VERIFIED" ? "OPEN" : s);
const num = (v: number | null | undefined, digits = 2) =>
  v === null || v === undefined || !Number.isFinite(v) ? "—" : v.toFixed(digits);

/** Renders one noise stage with its actual parameter and unit. */
type NoiseStage = Exclude<SimulationConfig["noise"], unknown[]>;
const stageLabel = (n: NoiseStage) =>
  n.type === "none"
    ? "none (intrinsic camera only)"
    : n.type === "gaussian"
      ? `gaussian · sigma ${n.sigma} DN`
      : n.type === "salt_pepper"
        ? `salt & pepper · p ${n.probability}`
        : `poisson · ${n.photons_per_dn} photons/DN`;
/** The backend accepts one stage or an ordered list, so render either. */
const noiseLabel = (n: SimulationConfig["noise"]) =>
  Array.isArray(n) ? n.map(stageLabel).join(" → ") : stageLabel(n);

/* ------------------------------------------------------------------ presets */

/**
 * Demo presets are configurations, never recorded results — each one is
 * executed by the backend when selected and produces its own fresh numbers.
 */
const PRESETS: { id: string; label: string; note: string; form: FormState }[] = [
  {id:"ps",label:"PS26169 profile",note:"2000×2000 scene, 640×480 camera, square beacon",form:PS_FORM},
  {
    id: "clean",
    label: "1 · Clean tracking",
    note: "Figure-8, no injected noise, 5 °/s gimbal",
    form: CLEAN,
  },
  {
    id: "noisy",
    label: "2 · Noisy tracking",
    note: "10% impulse noise + 3×3 median, 1 px/frame jitter",
    form: {
      ...CLEAN,
      motion: "circular",
      noise: "salt_pepper",
      strength: 0.1,
      preprocess: "median3",
      jitter_px_per_frame: 1,
      atmosphere: "haze",
    },
  },
];

/* ---------------------------------------------------------------- component */

export default function LiveBackendConsole({ mode = "video" }: { mode?: "video" | "simulation" } = {}) {
  const [health, setHealth] = useState<Health | null>(null);
  const [record, setRecord] = useState<LiveRecord | null>(null);
  const [runs, setRuns] = useState<RunRecord[]>([]);
  const [form, setForm] = useState<FormState>(PS_FORM);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [referenceFile,setReferenceFile]=useState<File|null>(null);
  const [beaconSize,setBeaconSize]=useState(10);
  const [targetProfile, setTargetProfile] = useState('green_laser');
  /** Validated on held-out recordings: lock 24.3% -> 83.2% on real_0007. */
  const [videoFovX, setVideoFovX] = useState(1.2);
  const [videoFovY, setVideoFovY] = useState(0.67);
  const [videoMlMode, setVideoMlMode] = useState("off");

  const camera = useRef<HTMLCanvasElement>(null);
  const chart = useRef<HTMLCanvasElement>(null);
  const stream = useRef<EventSource | null>(null);
  const points = useRef<Telemetry[]>([]);

  const set = <K extends keyof FormState>(key: K, value: FormState[K]) =>
    setForm((prev) => ({ ...prev, [key]: value }));

  /** Every control routes through here so failures surface instead of silently no-op'ing. */
  const act = useCallback(async (fn: () => Promise<void>) => {
    setError("");
    setBusy(true);
    try {
      await fn();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }, []);

  const refreshRuns = useCallback(async () => {
    const { runs } = await call<{ runs: RunRecord[] }>("/api/runs");
    setRuns(runs.filter(r => r.mode !== "live_camera"));
  }, []);

  /**
   * Health heartbeat. The run list rides along on the same tick so the history
   * dropdown recovers by itself after the backend restarts, with no extra timer.
   */
  useEffect(() => {
    let alive = true;
    const poll = async () => {
      try {
        const h = await call<Health>("/api/health");
        if (!alive) return;
        setHealth(h);
        const { runs } = await call<{ runs: RunRecord[] }>("/api/runs");
        if (alive) setRuns(runs.filter(r => r.mode !== "live_camera"));
      } catch {
        if (alive) setHealth(null);
      }
    };
    void poll();
    const id = setInterval(poll, 3000);
    return () => {
      alive = false;
      clearInterval(id);
    };
  }, []);

  /* --------------------------------------------------------- run attachment */
  const attach = useCallback(
    async (id: string) => {
      stream.current?.close();
      points.current = [];
      const state = await call<LiveRecord>(`/api/runs/${id}/state`);
      setRecord(state);
      if (isTerminal(state.status)) {
        void refreshRuns().catch(() => {});
        return;
      }
      // VideoTrackingWorkspace renders retained source media on one playback
      // clock; it does not consume the generic backend thumbnail preview.
      const source = new EventSource(`${API}/api/runs/${id}/stream${state.mode === "video" ? "?preview=0" : ""}`);
      stream.current = source;
      source.addEventListener("telemetry", (e) =>
        setRecord(JSON.parse((e as MessageEvent).data) as LiveRecord),
      );
      source.addEventListener("done", () => {
        source.close();
        void refreshRuns().catch(() => {});
      });
    },
    [refreshRuns],
  );

  useEffect(() => () => stream.current?.close(), []);

  /* ---------------------------------------------------------------- actions */
  /**
   * Drops everything belonging to the previous run before the next one is
   * created, so no metric, telemetry row or frame from run A can still be on
   * screen while run B is starting.
   */
  const clearView = useCallback(() => {
    stream.current?.close();
    stream.current = null;
    points.current = [];
    setRecord(null);
  }, []);

  const startRun = (f: FormState) =>
    act(async () => {
      clearView();
      const created = await postJson<RunRecord>("/api/runs", toConfig(f));
      await postJson(`/api/runs/${created.run_id}/start`, {});
      await refreshRuns();
      await attach(created.run_id);
    });

  const stopRun = () =>
    act(async () => {
      if (!record) return;
      setRecord(await postJson<LiveRecord>(`/api/runs/${record.run_id}/stop`, {}));
      await refreshRuns();
    });

  const validate = () =>
    act(async () => {
      await postJson("/api/config/validate", toConfig(form));
      setError("Configuration valid — accepted by the backend schema.");
    });

  const analyzeVideo = () =>
    act(async () => {
      if (!file) throw new Error("Select an MP4 file first.");
      clearView();
      const body = new FormData();
      body.append(
        "config",
        JSON.stringify({
          mode: "video",
          target_profile: targetProfile === "ps_square" ? "legacy" : targetProfile,
          ...(targetProfile === "ps_square" ? {beacon_geometry:{shape:"square",size_px:beaconSize}} : {}),
          pan_rate_deg_s:form.panRate||null,tilt_rate_deg_s:form.tiltRate||null,
          pan_acceleration_deg_s2:form.panAccel,tilt_acceleration_deg_s2:form.tiltAccel,
          realtime: form.realtime,
          // Video uses its own angular scale, not the simulation's. On the
          // recorded path `fov_deg` is an UNCALIBRATED scale between pixels and
          // the estimator's internal angular units, not a claim about the
          // phone's real field of view. 1.2x0.67 was selected on held-out
          // validation recordings; see docs/REAL_VIDEO_EVALUATION.md.
          fov_deg: { x: videoFovX, y: videoFovY },
          gimbal_rate_deg_s: form.gimbal_rate_deg_s,
          preprocess: form.preprocess,
          tracker_policy: form.trackerPolicy,
          ml_mode: videoMlMode,
        }),
      );
      body.append("file", file);
      const created = await call<RunRecord>("/api/video/analyze", { method: "POST", body });
      await refreshRuns();
      await attach(created.run_id);
    });

  /* ----------------------------------------------------- sensor pixel canvas */
  const preview = record?.preview ?? null;
  const latest = record?.latest ?? null;

  useEffect(() => {
    const canvas = camera.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    // A run with no preview (a failed decode, or the backend going away) must not
    // leave the previous run's frame on screen looking like current sensor data.
    if (!preview) {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      return;
    }
    canvas.width = preview.width;
    canvas.height = preview.height;

    // The worker ships the exact 8-bit frame the detector consumed, base64'd.
    const gray = atob(preview.grayBase64);
    const image = ctx.createImageData(preview.width, preview.height);
    for (let i = 0; i < gray.length; i++) {
      const v = gray.charCodeAt(i);
      image.data[4 * i] = image.data[4 * i + 1] = image.data[4 * i + 2] = v;
      image.data[4 * i + 3] = 255;
    }
    ctx.putImageData(image, 0, 0);

    // Telemetry coordinates are in source pixels; the preview may be downscaled.
    const sx = preview.width / preview.source_width;
    const sy = preview.height / preview.source_height;
    const project = (x: number, y: number) => [(x + 0.5) * sx - 0.5, (y + 0.5) * sy - 0.5];

    // Boresight: the pointing reference, always at the image centre.
    const [bx, by] = [(preview.width - 1) / 2, (preview.height - 1) / 2];
    ctx.strokeStyle = "#ffd70099";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(bx - 11, by);
    ctx.lineTo(bx + 11, by);
    ctx.moveTo(bx, by - 11);
    ctx.lineTo(bx, by + 11);
    ctx.stroke();

    if (latest && latest.seq === preview.frame) {
      const marks: [number | null, number | null, string][] = [
        [latest.u, latest.v, "#00ff88"], // detected centroid
        [latest.estimated_x, latest.estimated_y, "#00d4ff"], // Kalman estimate
      ];
      for (const [x, y, color] of marks) {
        if (x === null || y === null) continue;
        const [px, py] = project(x, y);
        ctx.strokeStyle = color;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(px, py, 8, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
  }, [preview, latest]);

  /* ----------------------------------------------------- boresight-offset chart */
  useEffect(() => {
    if (latest && points.current.at(-1)?.seq !== latest.seq) {
      points.current.push(latest);
      if (points.current.length > 240) points.current.shift();
    }
    const canvas = chart.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const series = points.current;
    const max = Math.max(10, ...series.map((p) => p.boresightOffsetPx ?? 0));

    ctx.strokeStyle = "#ffffff12";
    ctx.beginPath();
    ctx.moveTo(0, canvas.height - 10);
    ctx.lineTo(canvas.width, canvas.height - 10);
    ctx.stroke();

    ctx.fillStyle = "#8ba1bf";
    ctx.font = "10px ui-monospace, monospace";
    ctx.fillText(`${max.toFixed(1)} px`, 6, 12);

    ctx.strokeStyle = "#00d4ff";
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    let pen = false;
    series.forEach((p, i) => {
      if (p.boresightOffsetPx === null) {
        pen = false; // a gap means no detection that frame — do not interpolate across it
        return;
      }
      const x = 6 + (i * (canvas.width - 12)) / Math.max(1, series.length - 1);
      const y = canvas.height - 10 - (p.boresightOffsetPx / max) * (canvas.height - 24);
      if (pen) ctx.lineTo(x, y);
      else ctx.moveTo(x, y);
      pen = true;
    });
    ctx.stroke();
  }, [latest]);

  /* ------------------------------------------------------------------ render */
  const m = record?.metrics ?? null;
  const video = record?.mode === "video";
  const videoMode = mode === "video";
  const running = record ? ["RUNNING", "QUEUED"].includes(record.status) : false;
  const done = record ? isTerminal(record.status) : false;
  const source = (record?.source ?? {}) as Record<string, unknown>;

  return (
    <div className="relative z-10 mx-auto max-w-[1600px] px-4 py-6 sm:px-6 lg:px-8">
      {/* ------------------------------------------------------ mission control */}
      <header className="mb-5 flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
        <div className="flex items-start gap-3">
          <Crosshair className="mt-1 shrink-0 text-plasma-blue" size={26} />
          <div>
            <p className="font-mono text-[10px] tracking-[0.3em] text-star-white/35">OPTITRACK</p>
            <h1 className="font-orbitron text-2xl font-bold leading-tight text-star-white">
              {videoMode ? "REAL VIDEO TRACKING" : "FSOC Mission Control"}
            </h1>
            <p className="mt-1 text-xs text-star-white/50">
              {videoMode
                ? "Recorded laser footage → decoder → deterministic detector → Kalman tracker → virtual camera → telemetry"
                : "Coarse alignment · server-executed closed loop · SSE telemetry · persisted performance reports"}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <span
            className={`flex items-center gap-2 rounded border px-2.5 py-1.5 font-mono text-[10px] tracking-[0.13em] ${
              health
                ? "border-lock-green/35 bg-lock-green/8 text-lock-green"
                : "border-alert-red/40 bg-alert-red/8 text-alert-red"
            }`}
          >
            <Radio size={12} />
            {health ? "BACKEND ONLINE" : "BACKEND OFFLINE"}
          </span>
          <span
            className={`rounded border px-2.5 py-1.5 font-mono text-[10px] tracking-[0.13em] ${
              videoMode
                ? "border-warn-amber/40 bg-warn-amber/10 text-warn-amber"
                : "border-plasma-blue/30 bg-plasma-blue/8 text-plasma-blue"
            }`}
          >
            {videoMode ? "VIDEO MODE" : "MODE: SYNTHETIC SCENARIO"}
          </span>
          {videoMode && (
            <>
              <span className="rounded border border-lock-green/30 bg-lock-green/8 px-2.5 py-1.5 font-mono text-[10px] tracking-[0.13em] text-lock-green">
                REAL RECORDED LASER TRACKING
              </span>
              <span className="rounded border border-warn-amber/30 bg-warn-amber/8 px-2.5 py-1.5 font-mono text-[10px] tracking-[0.13em] text-warn-amber">
                {video
                  ? `PTZ_BYPASSED: ${String(record?.source.ptz_bypassed ?? true).toUpperCase()}`
                  : "PTZ BYPASSED"}
              </span>
            </>
          )}
        </div>
      </header>

      {!health && (
        <Banner tone="error">
          No response from the FSOC service at <span className="code">{API}</span>. Start it
          with <span className="code">npm run demo</span>. The surface stays empty until
          the service answers.
        </Banner>
      )}
      {error && <Banner tone={error.startsWith("Configuration valid") ? "ok" : "error"}>{error}</Banner>}

      {video && record?.source.media_retained === true ? (
        <VideoTrackingWorkspace key={record.run_id} api={API} run={record} />
      ) : videoMode ? (
        <div className="mb-5 rounded border border-white/10 bg-white/[0.02] p-8 text-center">
          <p className="font-orbitron text-sm tracking-[0.14em] text-star-white/70">
            ORIGINAL VIDEO | TRACKED VIDEO
          </p>
          <p className="mx-auto mt-2 max-w-xl text-[11px] leading-relaxed text-star-white/40">
            The two synchronized panels appear here once a recording has been analysed.
            Upload an MP4 below; every pixel and every overlay is drawn from the run the
            backend actually produced. Nothing is rendered before then.
          </p>
        </div>
      ) : null}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        {/* --------------------------------------------- scenario configuration */}
        <div className="flex flex-col gap-5 xl:col-span-4">
          <details className="rounded border border-white/10 p-3 text-xs text-star-white/65">
            <summary className="cursor-pointer">PS26169 · Phase 1B implementation status</summary>
            <p className="my-2">Implementation contract checks for this build; per-run results are in the Performance panel.</p>
            {PS_COMPLIANCE.categories.map(c=><p key={c.name} className="mt-2"><strong>{c.name}: {shown(c.status)}</strong><br/>{c.detail.replace(/ pending\.$/, ": open item.")}</p>)}
          </details>
          {!videoMode && (
          <Panel index="01" title="Scenario Configuration" right="sent to /api/runs">
            <div className="mb-3 flex flex-wrap gap-2">
              {PRESETS.map((p) => (
                <ControlButton
                  key={p.id}
                  size="sm"
                  variant="ghost"
                  title={p.note}
                  onClick={() => setForm(p.form)}
                >
                  {p.label}
                </ControlButton>
              ))}
            </div>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Scene profile"><Select value={form.profile} onChange={v=>setForm(v==="PS26169_COMPLIANCE"?PS_FORM:CLEAN)} options={[["PS26169_COMPLIANCE","PS26169 compliance"],["legacy","Legacy scenarios"]]}/></Field>
              {form.profile==="PS26169_COMPLIANCE"&&<>
              <Field label="Scene width (px)"><Num value={form.sceneW} min={2000} max={16000} onChange={v=>set("sceneW",v)}/></Field>
              <Field label="Scene height (px)"><Num value={form.sceneH} min={2000} max={16000} onChange={v=>set("sceneH",v)}/></Field>
              </>}
              <Field label="Motion">
                <Select
                  value={form.motion}
                  onChange={(v) => set("motion", v)}
                  options={[
                    ["linear", "Straight line"],
                    ["circular", "Circular"],
                    ["figure8", "Figure-8"],
                    ["random", "Random"],
                    ["serpentine", "Serpentine"],
                    ["orbital-arc", "Orbital arc"],
                  ].filter(([id])=>form.profile!=="PS26169_COMPLIANCE"||["linear","circular","figure8","random"].includes(id)) as [string,string][]}
                />
              </Field>
              <Field label="Duration (s)">
                <Num value={form.duration_s} min={1} max={300} onChange={(v) => set("duration_s", v)} />
              </Field>
              <Field label="Image noise">
                <Select
                  value={form.noise}
                  onChange={(v) => {
                    const next = v as NoiseType;
                    setForm((p) => ({
                      ...p,
                      noise: next,
                      strength: next === "salt_pepper" ? 0.1 : 2,
                      preprocess: next === "salt_pepper" ? "median3" : p.preprocess,
                    }));
                  }}
                  options={[
                    ["none", "Intrinsic camera only"],
                    ["gaussian", "Gaussian"],
                    ["salt_pepper", "Salt & pepper"],
                    ["poisson", "Poisson shot"],
                  ]}
                />
              </Field>
              <Field
                label={
                  form.noise === "gaussian"
                    ? "Sigma (DN)"
                    : form.noise === "salt_pepper"
                      ? "Probability (0–0.3)"
                      : form.noise === "poisson"
                        ? "Photons per DN"
                        : "Noise strength"
                }
              >
                <Num
                  value={form.strength}
                  step={form.noise === "salt_pepper" ? 0.01 : 0.1}
                  disabled={form.noise === "none"}
                  onChange={(v) => set("strength", v)}
                />
              </Field>
              <Field label="Second noise stage">
                <Select
                  value={form.noise2}
                  onChange={(v) => set("noise2", v as NoiseType)}
                  options={[
                    ["none", "None"],
                    ["gaussian", "Gaussian"],
                    ["salt_pepper", "Salt & pepper"],
                    ["poisson", "Poisson"],
                  ]}
                />
              </Field>
              <Field label="Second noise level">
                <Num
                  value={form.strength2}
                  min={0}
                  max={20}
                  step={form.noise2 === "salt_pepper" ? 0.01 : 0.1}
                  disabled={form.noise2 === "none"}
                  onChange={(v) => set("strength2", v)}
                />
              </Field>
              <Field label="Atmosphere">
                <Select
                  value={form.atmosphere}
                  onChange={(v) => set("atmosphere", v)}
                  options={[
                    ["clear", "Clear"],
                    ["haze", "Haze"],
                    ["fog", "Fog"],
                    ["rain", "Rain"],
                    ["low_light", "Low light"],
                  ]}
                />
              </Field>
              <Field label="Preprocessing">
                <Select
                  value={form.preprocess}
                  onChange={(v) => set("preprocess", v as "none" | "median3" | "median3_roi")}
                  options={[
                    ["none", "None"],
                    ["median3", "3×3 median"],
                    ["median3_roi", "3×3 median, ROI only (when impulse noise)"],
                  ]}
                />
              </Field>
              <Field label="Tracker policy">
                <Select
                  value={form.trackerPolicy}
                  onChange={(v) => set("trackerPolicy", v as "baseline" | "cgt")}
                  options={[
                    ["baseline", "Baseline"],
                    ["cgt", "Adaptive Tracker"],
                  ]}
                />
              </Field>
              {form.trackerPolicy === "cgt" && (
                <Field label="Search (adaptive)">
                  <Select
                    value={form.searchPlanner}
                    onChange={(v) => set("searchPlanner", v as "spiral" | "hybrid_lawnmower" | "lawnmower")}
                    options={[
                      ["lawnmower", "Lawnmower (A/B-tested: promoted)"],
                      ["spiral", "Existing spiral"],
                      ["hybrid_lawnmower", "FOV-aware lawnmower + local spiral after loss"],
                    ]}
                  />
                </Field>
              )}
              <Field label="Detector smear tolerance">
                <Select value={form.smearMode} onChange={(v) => set("smearMode", v as "derived" | "manual")} options={[["derived", `Derived from slew: ${derivedSmearPx(form)} px`], ["manual", "Manual (px)"]]} />
              </Field>
              {(() => { const o = assessObservability(toConfig(form) as Parameters<typeof assessObservability>[0]); return (
                <Field label="Observability (model, decision support)">
                  <span title={o.basis}>{o.status}{o.outside_validated_domain ? " (outside validated domain)" : ""} · smear {o.smear_px} px vs gate {o.gate_edge_px} / confirm {o.confirmation_edge_px} / detect {o.detection_edge_px} px</span>
                </Field>); })()}
              {form.smearMode === "manual" && (
                <Field label="Smear tolerance, manual (px)">
                  <Num value={form.smearTolerancePx} min={0} max={40} step={1} onChange={(v) => set("smearTolerancePx", v)} />
                </Field>
              )}
              <Field label="Jitter (px/frame)">
                <Num value={form.jitter_px_per_frame} min={0} max={20} step={0.5} onChange={(v) => set("jitter_px_per_frame", v)} />
              </Field>
              <Field label="Gimbal rate (°/s)">
                <Num value={form.gimbal_rate_deg_s} min={1} max={30} step={0.5} onChange={(v) => set("gimbal_rate_deg_s", v)} />
              </Field>
              <Field label="FOV X (°)">
                <Num value={form.fovX} min={0.5} max={30} step={0.5} onChange={(v) => set("fovX", v)} />
              </Field>
              <Field label="FOV Y (°)">
                <Num value={form.fovY} min={0.5} max={30} step={0.5} onChange={(v) => set("fovY", v)} />
              </Field>
              <Field label="Seed (deterministic)">
                <Num value={form.seed} min={0} onChange={(v) => set("seed", v)} />
              </Field>
              <Field label="Execution">
                <Select
                  value={String(form.realtime)}
                  onChange={(v) => set("realtime", v === "true")}
                  options={[
                    ["true", `Real time (${form.fps} Hz)`],
                    ["false", "Maximum throughput"],
                  ]}
                />
              </Field>
              <Field label="Camera width (px)">
                <Num value={form.resW} min={128} max={2048} step={16} onChange={(v) => set("resW", v)} />
              </Field>
              <Field label="Camera height (px)">
                <Num value={form.resH} min={96} max={2048} step={16} onChange={(v) => set("resH", v)} />
              </Field>
              <Field label="Camera update rate (Hz)">
                <Num value={form.fps} min={form.profile === "PS26169_COMPLIANCE" ? 30 : 20} max={60} onChange={(v) => set("fps", v)} />
              </Field>
              <Field label="Target shape">
                <Select
                  value={form.targetShape}
                  onChange={(v) => set("targetShape", v as FormState["targetShape"])}
                  options={[
                    ["gaussian", "Gaussian PSF (optical)"],
                    ["square", "Square"],
                    ["circle", "Circle"],
                  ].filter(([id])=>form.profile!=="PS26169_COMPLIANCE"||id!=="gaussian") as [string,string][]}
                />
              </Field>
              <Field label="Target size (px)">
                <Num
                  value={form.targetSize}
                  min={5}
                  max={20}
                  disabled={form.targetShape === "gaussian"}
                  onChange={(v) => set("targetSize", v)}
                />
              </Field>
              <Field label="Initial target location">
                <Select
                  value={form.targetInit}
                  onChange={(v) => set("targetInit", v as FormState["targetInit"])}
                  options={[
                    ["default", form.profile === "PS26169_COMPLIANCE" ? "Random scene location" : "Trajectory default"],
                    ["custom", "User-defined"],
                  ]}
                />
              </Field>
              {form.profile === "PS26169_COMPLIANCE" ? <>
              <Field label="Target scene X (px)"><Num value={form.targetX} min={0} max={form.sceneW-1} step={0.5} disabled={form.targetInit!=="custom"} onChange={v=>set("targetX",v)}/></Field>
              <Field label="Target scene Y (px)"><Num value={form.targetY} min={0} max={form.sceneH-1} step={0.5} disabled={form.targetInit!=="custom"} onChange={v=>set("targetY",v)}/></Field>
              </> : <>
              <Field label="Target start az (°)">
                <Num value={form.targetInitAz} min={-30} max={30} step={0.1} disabled={form.targetInit !== "custom"} onChange={(v) => set("targetInitAz", v)} />
              </Field>
              <Field label="Target start el (°)">
                <Num value={form.targetInitEl} min={-30} max={30} step={0.1} disabled={form.targetInit !== "custom"} onChange={(v) => set("targetInitEl", v)} />
              </Field>
              </>}
              <Field label="Max pan speed (°/s)">
                <Num value={form.panRate} min={0} max={30} step={0.5} onChange={(v) => set("panRate", v)} />
              </Field>
              <Field label="Max tilt speed (°/s)">
                <Num value={form.tiltRate} min={0} max={30} step={0.5} onChange={(v) => set("tiltRate", v)} />
              </Field>
              <Field label="Pan acceleration (°/s²)"><Num value={form.panAccel} min={0.01} max={1000} onChange={v=>set("panAccel",v)}/></Field>
              <Field label="Tilt acceleration (°/s²)"><Num value={form.tiltAccel} min={0.01} max={1000} onChange={v=>set("tiltAccel",v)}/></Field>
              <Field label="Platform motion">
                <Select
                  value={form.platformPattern}
                  onChange={(v) => set("platformPattern", v)}
                  options={[
                    ["none", "None"],
                    ["linear", "Linear"],
                    ["circular", "Circular"],
                    ["random", "Random"],
                    ["figure8", "Figure-8"],
                    ["spiral", "Spiral"],
                  ]}
                />
              </Field>
              <Field label="Platform motion (px/frame)">
                <Num value={form.platformAmp} min={0} max={20} step={0.5} disabled={form.platformPattern === "none"} onChange={(v) => set("platformAmp", v)} />
              </Field>
              <Field label="Platform vibration (0–1)">
                <Num value={form.vibration} min={0} max={1} step={0.05} onChange={(v) => set("vibration", v)} />
              </Field>
              <Field label="Atmospheric turbulence (0–1)">
                <Num value={form.turbulence} min={0} max={1} step={0.05} onChange={(v) => set("turbulence", v)} />
              </Field>
              <Field label="Wind gust (0–1)">
                <Num value={form.gust} min={0} max={1} step={0.05} onChange={(v) => set("gust", v)} />
              </Field>
              <Field label="Glint distractor">
                <Select
                  value={String(form.glint)}
                  onChange={(v) => set("glint", v === "true")}
                  options={[
                    ["false", "Off"],
                    ["true", "On"],
                  ]}
                />
              </Field>
              <Field label="Occlusion start (s)">
                <Num value={form.occlusionStart} min={0} max={300} step={0.5} disabled={form.occlusionDuration <= 0} onChange={(v) => set("occlusionStart", v)} />
              </Field>
              <Field label="Occlusion length (s)">
                <Num value={form.occlusionDuration} min={0} max={60} step={0.5} onChange={(v) => set("occlusionDuration", v)} />
              </Field>
            </div>
            <div className="mt-4 flex flex-wrap gap-2">
              <ControlButton
                variant="primary"
                loading={busy}
                disabled={!health || running}
                onClick={() => startRun(form)}
              >
                Create &amp; start run
              </ControlButton>
              <ControlButton variant="danger" disabled={!running} onClick={stopRun}>
                Stop
              </ControlButton>
              <ControlButton variant="ghost" disabled={!health} onClick={validate}>
                Validate
              </ControlButton>
            </div>
          </Panel>
          )}

          {/* ------------------------------------------------------ external MP4 */}
          {videoMode && (
          <Panel index="02" title="External Video (MP4)" right="POST /api/video/analyze">
            <p className="mb-3 text-[11px] leading-relaxed text-star-white/45">
              Benchmark-2 input. The PTZ camera is bypassed and the decoder feeds actual video
              pixels straight to the detector — no synthetic scene is generated. Gimbal
              output is advisory: recorded video cannot be steered.
            </p>
            <ol className="mb-3 grid gap-x-4 gap-y-0.5 font-mono text-[10px] leading-relaxed text-star-white/40 sm:grid-cols-2">
              <li>1 · Choose MP4</li>
              <li>2 · Select target profile</li>
              <li>3 · Set angular scale</li>
              <li>4 · Choose ML mode</li>
              <li>5 · Upload &amp; analyze</li>
              <li>6 · Watch tracking</li>
              <li className="sm:col-span-2">7 · Inspect metrics and charts</li>
            </ol>
            <div className="mb-3 grid grid-cols-2 gap-3">
              <Field label="Advisory pan rate (°/s)"><Num value={form.panRate} min={0} max={30} onChange={v=>set("panRate",v)}/></Field>
              <Field label="Advisory tilt rate (°/s)"><Num value={form.tiltRate} min={0} max={30} onChange={v=>set("tiltRate",v)}/></Field>
              <Field label="Advisory pan acceleration (°/s²)"><Num value={form.panAccel} min={0.01} max={1000} onChange={v=>set("panAccel",v)}/></Field>
              <Field label="Advisory tilt acceleration (°/s²)"><Num value={form.tiltAccel} min={0.01} max={1000} onChange={v=>set("tiltAccel",v)}/></Field>
              <Field label="Angular scale X (uncalibrated)">
                <Num value={videoFovX} min={0.5} max={30} step={0.1} onChange={setVideoFovX} />
              </Field>
              <Field label="Angular scale Y (uncalibrated)">
                <Num value={videoFovY} min={0.5} max={30} step={0.1} onChange={setVideoFovY} />
              </Field>
              {targetProfile==="ps_square"&&<Field label="Beacon size in video pixels"><Num value={beaconSize} min={5} max={20} onChange={setBeaconSize}/></Field>}
              <Field label="ML verifier mode">
                <Select
                  value={videoMlMode}
                  onChange={setVideoMlMode}
                  options={[["off", "OFF — deterministic only"], ["shadow", "SHADOW — observe + log"], ["active", "ACTIVE — requires promotion"]]}
                />
              </Field>
              <Field label="Video target profile">
                <Select value={targetProfile} onChange={v=>{setTargetProfile(v);if(v==="ps_square"){setVideoFovX(4);setVideoFovY(3);setVideoMlMode("off");}}} options={[["green_laser", "Green laser (RGB evidence)"], ["legacy", "Legacy grayscale reference"],["ps_square","PS square beacon"]]} />
              </Field>
            </div>
            <p className="mb-3 text-[11px] leading-relaxed text-star-white/40">
              Angular scale is the uncalibrated pixel-to-angle factor the estimator uses on
              recorded video — not a measurement of the camera&apos;s real field of view.
              1.2 × 0.67 was selected on held-out recordings; the previous 4 × 3 default
              gave 24.3% lock retention against 83.2% here.
            </p>
            <input
              type="file"
              accept="video/mp4,.mp4"
              aria-label="MP4 file"
              onChange={(e) => setFile(e.target.files?.[0] ?? null)}
              className="w-full text-[11px] text-star-white/70 file:mr-3 file:rounded file:border file:border-white/10 file:bg-white/5 file:px-2.5 file:py-1.5 file:text-[11px] file:text-star-white/80"
            />
            <ControlButton
              className="mt-3"
              variant="primary"
              icon={<Upload size={13} />}
              loading={busy}
              disabled={!health || !file || !health?.decoder.ffmpeg}
              onClick={analyzeVideo}
            >
              Upload &amp; analyze
            </ControlButton>
            {health && !health.decoder.ffmpeg && (
              <p className="mt-2 text-[11px] text-alert-red/80">
                ffmpeg/ffprobe unavailable on the server — video mode is disabled.
              </p>
            )}
          </Panel>
          )}
          <MlVerifierPanel health={health} latest={m ? record?.latest : null} />
        </div>

        {/* ------------------------------------------------- live tracking + data */}
        <div className="flex flex-col gap-5 xl:col-span-8">
          {!video && <Panel
            index="03"
            title="Live Tracking"
            right={
              preview
                ? `${preview.source_width}×${preview.source_height} px · frame ${preview.frame}`
                : "no frame received"
            }
          >
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              <div>
                <canvas
                  ref={camera}
                  width={640}
                  height={480}
                  className="w-full rounded border border-white/10 bg-black"
                  style={{ imageRendering: "pixelated" }}
                />
                <div className="mt-2 flex flex-wrap gap-3 font-mono text-[9.5px] tracking-[0.1em]">
                  <Legend color="#00ff88">DETECTED CENTROID</Legend>
                  <Legend color="#00d4ff">KALMAN ESTIMATE</Legend>
                  <Legend color="#ffd700">BORESIGHT</Legend>
                </div>
                <p className="mt-2 text-[11px] leading-relaxed text-star-white/40">
                  These are the exact pixels the detector consumed, returned by the worker.
                  Reference truth is retained separately for report scoring and is not drawn here.
                  It never enters the detector, estimator or controller.
                </p>
              </div>
              <div>
                <div className="mb-1 flex items-baseline justify-between">
                  <span className="font-mono text-[10px] tracking-[0.12em] text-star-white/45">
                    BORESIGHT OFFSET
                  </span>
                  <span className="font-mono text-[10px] text-star-white/35">px</span>
                </div>
                <canvas
                  ref={chart}
                  width={520}
                  height={140}
                  className="w-full rounded border border-white/10 bg-black/40"
                />
                <p className="mt-2 text-[11px] leading-relaxed text-star-white/40">
                  Detected centroid distance from image centre. This is a pointing
                  quantity — it is <em>not</em> centroid accuracy against truth.
                </p>
                <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-1.5 font-mono text-[11px]">
                  <Row label="State" value={latest?.tracking_state ?? "—"} />
                  <Row label="Detected" value={latest ? (latest.target_detected ? "YES" : "NO") : "—"} />
                  <Row label="Frame" value={latest ? String(latest.frame) : "—"} />
                  <Row label="Time (s)" value={num(latest?.timestamp, 3)} />
                  <Row label="Centroid X (px)" value={num(latest?.centroid_x, 2)} />
                  <Row label="Centroid Y (px)" value={num(latest?.centroid_y, 2)} />
                  <Row label="Estimate X (px)" value={num(latest?.estimated_x, 2)} />
                  <Row label="Estimate Y (px)" value={num(latest?.estimated_y, 2)} />
                  <Row label="Pixel error (px)" value={num(latest?.pixel_error, 3)} />
                  <Row label="Pan (°)" value={num(latest?.pan_deg, 3)} />
                  <Row label="Tilt (°)" value={num(latest?.tilt_deg, 3)} />
                  <Row label="Az cmd (°/s)" value={num(latest?.azCmdDegS, 3)} />
                  <Row label="El cmd (°/s)" value={num(latest?.elCmdDegS, 3)} />
                  <Row label="Frame FPS" value={num(latest?.fps, 1)} />
                </dl>
              </div>
            </div>
          </Panel>

          }
          {/* ------------------------------------------------------ run lifecycle */}
          <Panel
            index="04"
            title="Run Lifecycle"
            right={record ? record.engine_version : "no run"}
          >
            <div className="flex flex-wrap items-center gap-3">
              <StatusPill status={record?.status ?? "NO RUN"} />
              <span className="font-mono text-[11px] text-star-white/60">
                {record ? record.run_id : "— create a run to begin —"}
              </span>
              {record && (
                <span className="font-mono text-[10px] text-star-white/35">
                  config {record.config_hash.slice(0, 12)}
                </span>
              )}
            </div>
            <div className="mt-2 text-[10px] text-slate-400">Processing progress (independent of video playback)</div>
            <progress
              value={record?.progress ?? 0}
              max={1}
              className="mt-3 h-2 w-full [accent-color:#00d4ff]"
            />
            {/*
              Read back from the record the backend actually accepted, not from
              the form — so what is shown is what ran, and changing an input is
              visibly reflected in the executed configuration.
            */}
            {record?.configuration.mode === "simulation" && (
              <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-1.5 border-t border-white/6 pt-3 font-mono text-[11px] sm:grid-cols-3">
                <Row label="Profile" value={"profile" in record.configuration ? record.configuration.profile : "legacy"} />
                {"scene" in record.configuration&&<Row label="Scene (px)" value={`${record.configuration.scene.width_px} × ${record.configuration.scene.height_px}`}/>}
                <Row label="Pan/tilt acceleration" value={`${record.configuration.pan_acceleration_deg_s2} / ${record.configuration.tilt_acceleration_deg_s2} °/s²`}/>
                <Row label="Motion" value={record.configuration.motion} />
                <Row label="Duration (s)" value={String(record.configuration.duration_s)} />
                <Row label="Noise" value={noiseLabel(record.configuration.noise)} />
                <Row label="Jitter (px/frame)" value={String(record.configuration.jitter_px_per_frame)} />
                <Row label="FOV (°)" value={`${record.configuration.fov_deg.x} × ${record.configuration.fov_deg.y}`} />
                <Row label="Gimbal rate (°/s)" value={String(record.configuration.gimbal_rate_deg_s)} />
                <Row label="Sensor (px)" value={`${record.configuration.resolution.width} × ${record.configuration.resolution.height}`} />
                <Row label="Source rate (Hz)" value={String(record.configuration.fps)} />
                <Row label="Seed" value={String(record.configuration.seed)} />
                <Row label="Atmosphere" value={record.configuration.atmosphere} />
                <Row label="Preprocessing" value={record.configuration.preprocess} />
                <Row label="Pacing" value={record.configuration.realtime ? "real time" : "max throughput"} />
              </dl>
            )}
            {record?.error && (
              <p className="mt-2 font-mono text-[11px] text-alert-red">
                {record.error.code}: {record.error.message}
              </p>
            )}
            {video && (
              <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-1.5 font-mono text-[11px] sm:grid-cols-3">
                <Row label="File" value={String(source.filename ?? "—")} />
                <Row label="Source" value={`${source.source_width ?? source.width ?? "—"}×${source.source_height ?? source.height ?? "—"} px`} />
                <Row label="Analysis" value={`${source.width ?? "—"}×${source.height ?? "—"} px`} />
                <Row label="Source FPS" value={String(source.fps ?? "—")} />
                <Row label="Frames expected" value={String(source.expected_frames ?? "—")} />
                <Row label="Frames processed" value={String(m?.frames ?? 0)} />
                <Row label="Reference truth" value={shown(record?.reference_scoring?.status)} />
              </dl>
            )}
            <div className="mt-4 flex flex-wrap items-center gap-3">
              <span className="font-mono text-[10px] tracking-[0.12em] text-star-white/40">
                REPORT
              </span>
              {(["json", "csv", "ndjson"] as const).map((f) => (
                <a
                  key={f}
                  href={done ? `${API}/api/runs/${record!.run_id}/report?format=${f}` : undefined}
                  aria-disabled={!done}
                  className={`rounded border px-2.5 py-1.5 font-mono text-[11px] ${
                    done
                      ? "border-plasma-blue/35 text-plasma-blue hover:bg-plasma-blue/10"
                      : "pointer-events-none border-white/8 text-star-white/25"
                  }`}
                >
                  {f.toUpperCase()}
                </a>
              ))}
              <span className="text-[10px] text-star-white/30">
                {done ? "finalized on disk" : "available once the run reaches a terminal state"}
              </span>
            </div>
            {videoMode&&<div className="mt-4 border-t border-white/10 pt-3">
              <p className="mb-2 text-xs text-star-white/60">Reference scoring: {shown(record?.reference_scoring?.status)}. Import native, unrotated pixel labels with source PTS and the MP4 SHA-256 from this run’s JSON report.</p>
              <input type="file" accept="application/json,.json" aria-label="Reference JSON" onChange={e=>setReferenceFile(e.target.files?.[0]??null)} className="max-w-full text-xs"/>
              <ControlButton size="sm" disabled={!done||!referenceFile||busy} onClick={()=>void act(async()=>{if(!record||!referenceFile)return;await postJson(`/api/runs/${record.run_id}/references`,JSON.parse(await referenceFile.text()));await attach(record.run_id);})}>Score references</ControlButton>
            </div>}
            {record?.reference_scoring&&<dl className="mt-3 grid grid-cols-2 gap-2 text-xs">
              <Row label="Reference frames" value={`${record.reference_scoring.reference_frames} / ${record.reference_scoring.frames}`}/>
              <Row label="Centroid P95 (px)" value={num(record.reference_scoring.centroid_error_px.p95,4)}/>
              <Row label="Centroid max (px)" value={num(record.reference_scoring.centroid_error_px.max,4)}/>
              <Row label="SIH performance" value="OPEN"/>
            </dl>}
            {runs.length > 0 && (
              <select
                aria-label="Run history"
                value={record?.run_id ?? ""}
                onChange={(e) => e.target.value && void act(() => attach(e.target.value))}
                className="mt-3 w-full rounded border border-white/10 bg-black/40 px-2 py-1.5 font-mono text-[11px] text-star-white/80"
              >
                <option value="">Run history — {runs.length} cached</option>
                {runs.map((r) => (
                  <option key={r.run_id} value={r.run_id}>
                    {r.mode} · {String(r.configuration.mode === "simulation" ? r.configuration.motion : (r.source as { filename?: string })?.filename ?? "video")} · {r.status} · {r.run_id.slice(0, 8)}
                  </option>
                ))}
              </select>
            )}
          </Panel>

          {/* --------------------------------------------------------- performance */}
          <Panel index="05" title="Performance" right="this run">
            <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
              <Metric label="Frames processed" value={String(m?.frames ?? 0)} unit="source frames" />
              <Metric label="Processing throughput" value={num(m?.processingFps, 1)} unit="FPS · compute only" />
              <Metric label="Wall throughput" value={num(m?.wallThroughputFps, 1)} unit="FPS · incl. decode + I/O" />
              <Metric label="Run duration" value={num(m?.durationSec, 2)} unit="s · source clock" />
              <Metric label="Acquisition time" value={num(m?.acquisitionTimeSec, 3)} unit="s · spec ≤ 2" />
              <Metric label="Reacquisition" value={num(m?.meanReacquisitionSec, 3)} unit="s · mean · spec ≤ 1" />
              <Metric label="Lock retention" value={num(m?.lockRetentionPercent, 1)} unit="% · incl. acquisition" />
              <Metric label="Target loss" value={num(m?.postAcquisitionLossPercent, 2)} unit="% · post-lock · spec < 5" />
              <Metric
                label="Centroid RMSE"
                value={num(record?.reference_scoring?.centroid_error_px.rmse??m?.centroidErrorPx.rmse, 4)}
                unit={record?.reference_scoring?.centroid_error_px.samples||m?.centroidErrorPx.samples ? "px · vs reference" : "load reference labels to score"}
                muted={!(record?.reference_scoring?.centroid_error_px.samples||m?.centroidErrorPx.samples)}
              />
              <Metric
                label="Mean centroid error"
                value={num(m?.centroidErrorPx.mean, 4)}
                unit={record?.reference_scoring?.centroid_error_px.samples||m?.centroidErrorPx.samples ? "px · vs reference" : "load reference labels to score"}
                muted={!(record?.reference_scoring?.centroid_error_px.samples||m?.centroidErrorPx.samples)}
              />
              <Metric
                label="Max centroid error"
                value={num(m?.centroidErrorPx.max, 4)}
                unit={record?.reference_scoring?.centroid_error_px.samples||m?.centroidErrorPx.samples ? "px · vs reference" : "load reference labels to score"}
                muted={!(record?.reference_scoring?.centroid_error_px.samples||m?.centroidErrorPx.samples)}
              />
              <Metric label="Detection rate" value={num(m?.detectionRatePercent, 1)} unit="% of frames" />
              <Metric label="Mean boresight offset" value={num(m?.boresightOffsetPx.mean, 3)} unit="px · pointing" />
              <Metric label="Max boresight offset" value={num(m?.boresightOffsetPx.max, 3)} unit="px · pointing" />
              <Metric
                label="Mean pointing error"
                value={num(m?.truthPointingErrorPx.mean, 3)}
                unit={m?.truthPointingErrorPx.samples ? "px · VALIDATION ONLY" : "unavailable — no truth"}
                muted={!m?.truthPointingErrorPx.samples}
              />
              <Metric
                label="Max pointing error"
                value={num(m?.truthPointingErrorPx.max, 3)}
                unit={m?.truthPointingErrorPx.samples ? "px · VALIDATION ONLY" : "unavailable — no truth"}
                muted={!m?.truthPointingErrorPx.samples}
              />
            </div>
            <p className="mt-3 border-t border-white/6 pt-3 text-[11px] leading-relaxed text-star-white/40">
              <strong className="text-star-white/60">Centroid error</strong> is the detected
              centroid against same-frame truth, in pixels — it needs reference truth and is
              reported as unavailable without it.{" "}
              <strong className="text-star-white/60">Boresight offset</strong> is the detected
              centroid&apos;s distance from image centre, also in pixels, and is a pointing
              quantity rather than an accuracy one. Neither is an angular error.{" "}
              {video ? "This video is uncalibrated; degree-based measurements are unavailable. " : "Angles are reported separately in degrees from the camera FOV model. "}
              <strong className="text-star-white/60">Processing FPS</strong> counts core
              compute only and is not a browser frame rate.
            </p>
          </Panel>
        </div>
      </div>

      <footer className="mt-6 flex items-start gap-2.5 border-t border-white/6 pt-4 text-[11px] leading-relaxed text-star-white/35">
        <Info size={14} className="mt-0.5 shrink-0" />
        <p>
          Detection, centroiding, Kalman estimation
          and PID control are classical computer-vision and state-estimation methods; no
          machine-learned model is used anywhere in this pipeline.
        </p>
      </footer>
    </div>
  );
}

/* ----------------------------------------------------------------- partials */

function Banner({ tone, children }: { tone: "error" | "ok"; children: React.ReactNode }) {
  return (
    <div
      role="alert"
      className={`mb-5 rounded-lg border px-4 py-3 text-sm ${
        tone === "ok"
          ? "border-lock-green/35 bg-lock-green/8 text-lock-green"
          : "border-alert-red/40 bg-alert-red/8 text-star-white/85"
      }`}
    >
      {children}
    </div>
  );
}

function Panel({
  index,
  title,
  right,
  children,
}: {
  index?: string;
  title: string;
  right?: string;
  children: React.ReactNode;
}) {
  return (
    <section className="glass-panel rounded-xl p-4">
      <div className="mb-3 flex items-baseline justify-between gap-3">
        <h2 className="flex items-center gap-2 font-orbitron text-sm font-semibold tracking-wide text-star-white">
          {index && <span className="font-mono text-[10px] text-cyan-300/55">{index}</span>}
          <span>{title}</span>
        </h2>
        {right && (
          <span className="shrink-0 text-right font-mono text-[10px] text-star-white/35">
            {right}
          </span>
        )}
      </div>
      {children}
    </section>
  );
}

/**
 * Honest ML status. Shows only what the backend actually reports; when no
 * artifact exists it says so rather than implying a model is present, and it
 * never renders a confidence number that has not been measured.
 */
function MlVerifierPanel({ health, latest }: { health: Health | null; latest?: LiveRecord["latest"] | null }) {
  const ml = health?.ml;
  const shadow = latest?.ml;
  const mode = shadow?.mode ? shadow.mode.toUpperCase() : "OFF";
  return (
    <div className="mt-4 rounded border border-white/10 bg-white/[0.02] p-3">
      <div className="flex flex-wrap items-center gap-2 text-[11px]">
        <span className="font-orbitron tracking-wide text-star-white/70">ML VERIFIER</span>
        <span
          className={
            mode === "ACTIVE" ? "rounded bg-alert-red/20 px-2 py-0.5 text-alert-red"
              : mode === "SHADOW" ? "rounded bg-signal-cyan/20 px-2 py-0.5 text-signal-cyan"
                : "rounded bg-white/10 px-2 py-0.5 text-star-white/70"
          }
        >
          {mode}
        </span>
        {!ml?.available && (
          <span className="text-star-white/50">
            not trained — {ml?.reason ? "shadow mode unavailable: no validated artifact" : "no backend status"}
          </span>
        )}
      </div>
      <p className="mt-2 text-[11px] leading-relaxed text-star-white/45">
        <b className="text-star-white/70">SHADOW = OBSERVATION ONLY.</b> The verifier scores
        candidates and its decisions are logged beside the deterministic ones; it does not
        select the candidate, and it does not touch the centroid, the Kalman filter, the
        state machine or the PID/gimbal. <b className="text-star-white/70">ACTIVE = PROMOTED
        ONLY</b>, and no promotion has been granted, so the backend refuses it.
      </p>
      {ml?.available ? (
        <div className="mt-2 grid grid-cols-2 gap-x-4 gap-y-1 font-mono text-[11px] text-star-white/60 md:grid-cols-3">
          <span>model {ml.model_type}</span>
          <span>version {ml.model_version}</span>
          <span>features {ml.feature_version}</span>
          <span>calibration {ml.calibration}</span>
          <span>threshold {ml.threshold}</span>
          <span className={ml.evidence_class === "synthetic_only" ? "text-alert-amber" : ""}>
            evidence {ml.evidence_class}
          </span>
          {shadow && (
            <>
              <span>scored {shadow.n_scored}/{shadow.n_candidates}</span>
              <span>agreement {String(shadow.selection_agreement)}</span>
              <span>ML latency {shadow.ml_score_ms.toFixed(3)} ms</span>
            </>
          )}
        </div>
      ) : (
        <p className="mt-2 font-mono text-[11px] text-star-white/40">
          {ml?.reason ?? "backend ML status unavailable"}
        </p>
      )}
      {ml?.evidence_class === "synthetic_only" && (
        <p className="mt-2 text-[11px] text-alert-amber/80">
          This artifact was trained on synthetic data only. It is not evidence of real-world
          verifier quality and must not be presented as such.
        </p>
      )}
    </div>
  );
}

function Field({ label, children }: { label: string; children: ReactElement<{ id?: string }> }) {
  const id = useId();
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="font-mono text-[9.5px] tracking-[0.1em] text-star-white/40">
        {label.toUpperCase()}
      </label>
      {cloneElement(children, { id })}
    </div>
  );
}

const INPUT =
  "rounded border border-white/10 bg-black/40 px-2 py-1.5 font-mono text-[11px] text-star-white/85 " +
  "focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-cyan-300/70 disabled:opacity-40";

function Select({
  id,
  value,
  onChange,
  options,
}: {
  id?: string;
  value: string;
  onChange: (v: string) => void;
  options: [string, string][];
}) {
  return (
    <select id={id} className={INPUT} value={value} onChange={(e) => onChange(e.target.value)}>
      {options.map(([v, label]) => (
        <option key={v} value={v}>
          {label}
        </option>
      ))}
    </select>
  );
}

function Num({
  id,
  value,
  onChange,
  min,
  max,
  step = 1,
  disabled,
}: {
  id?: string;
  value: number;
  onChange: (v: number) => void;
  min?: number;
  max?: number;
  step?: number;
  disabled?: boolean;
}) {
  return (
    <input
      id={id}
      type="number"
      className={INPUT}
      value={value}
      min={min}
      max={max}
      step={step}
      disabled={disabled}
      onChange={(e) => onChange(Number(e.target.value))}
    />
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <>
      <dt className="text-star-white/40">{label}</dt>
      <dd className="text-right tabular-nums text-star-white/85">{value}</dd>
    </>
  );
}

function Legend({ color, children }: { color: string; children: React.ReactNode }) {
  return (
    <span className="flex items-center gap-1.5 text-star-white/45">
      <span className="h-2 w-2 rounded-full" style={{ background: color }} />
      {children}
    </span>
  );
}

function Metric({
  label,
  value,
  unit,
  muted,
}: {
  label: string;
  value: string;
  unit: string;
  muted?: boolean;
}) {
  return (
    <div className="rounded-md border border-white/8 bg-black/25 p-3">
      <div className="text-[9.5px] tracking-[0.1em] text-star-white/35">
        {label.toUpperCase()}
      </div>
      <div
        className={`mt-1 font-mono text-lg tabular-nums ${
          muted ? "text-star-white/30" : "text-plasma-blue"
        }`}
      >
        {value}
      </div>
      <div className="text-[9.5px] text-star-white/35">{unit}</div>
    </div>
  );
}

const STATUS_TONE: Record<string, string> = {
  CREATED: "border-white/15 text-star-white/60",
  QUEUED: "border-signal-gold/40 text-signal-gold",
  RUNNING: "border-plasma-blue/45 text-plasma-blue",
  COMPLETED: "border-lock-green/40 text-lock-green",
  STOPPED: "border-warn-amber/40 text-warn-amber",
  FAILED: "border-alert-red/45 text-alert-red",
};

function StatusPill({ status }: { status: string }) {
  return (
    <span
      className={`rounded border px-2.5 py-1 font-mono text-[11px] tracking-[0.12em] ${
        STATUS_TONE[status] ?? "border-white/12 text-star-white/45"
      }`}
    >
      {status}
    </span>
  );
}

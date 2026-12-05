"use client";

/**
 * Dark-Horse A/B: the baseline tracker and Consistency-Governed Tracking (CGT)
 * run side by side in this tab through the SAME simulation loop the backend and
 * the paired campaign use (createSimulationRun). Both arms get an identical
 * config except `tracker_policy`, so target motion, image noise, jitter and the
 * occlusion schedule are the same exogenous streams. Live controls mutate both
 * arms' configs identically; nothing is scripted or hard-coded.
 *
 * Labels: MEASURED = computed from this run's frames (simulation); DERIVED = the
 * analytic envelope from the backend; truth overlays are marked DEBUG ONLY.
 *
 * T1-C+ "search" comparison: both arms run CGT and differ only in cgt.cold_search
 * (left: the existing spiral; right: the selected planner). The screen map shows the
 * search region, the planned path, the actual scan trajectory, the FOV, the predicted
 * target point and its 99 % ellipse.
 *
 * Multi-beacon tracking (Phase 4D MB): 2 or 3 identical beacons in a row, MB_SEP_DEG apart. The operator's cue (a
 * screen point with an uncertainty radius) designates one; "Switch target" cues the next beacon on the screen at run
 * time (engine.redesignate). Arms with a search planner use cue-directed acquisition, the others use the cue as a
 * gate on the first lock only. Beacons = 1 builds exactly the single-beacon config used before.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { ControlButton } from "@/components/ui/controls";
import { createSimulationRun, type SimStep } from "@/backend/sim-run";
import { SimulationSchema, type SimulationConfig } from "@/backend/schema";
import { MEASUREMENT_DECISIONS, PLANNER_MODES, PLANNER_REASONS, TRANSITION_REASONS } from "@/sim/reasons";
import { CGT, TRACK } from "@/sim/config";
import type { FSOCFrame } from "@/sim/types";
import { searchFeasibility } from "@/backend/search-feasibility";
import HelpTip from "@/components/guide/HelpTip";
import DarkhorseStateCard from "@/components/mission/DarkhorseStateCard";
import { Chip, HudFrame, HudPanel, StateChip, StatusDot, TABLE_HEAD, TABLE_ROW, stateTone } from "@/components/ui/fx";

const API = process.env.NEXT_PUBLIC_FSOC_API || "http://127.0.0.1:4010";
/**
 * Hosted site without a backend: never POST the envelope to 127.0.0.1. envelopeFor lives in src/backend/darkhorse.ts,
 * which needs node:crypto / node:zlib, so the table falls back to the evaluator thresholds with the DERIVED column
 * marked "local backend only". Local builds are unchanged.
 */
const hostedStatic = process.env.NEXT_PUBLIC_FSOC_HOSTED === "1" && !process.env.NEXT_PUBLIC_FSOC_API;
export type Arm = "baseline" | "cgt";
const ARMS: Arm[] = ["baseline", "cgt"];
const MOTIONS = ["linear", "circular", "figure8", "random"] as const;
export type Motion = (typeof MOTIONS)[number];
export type Compare = "tracker" | "search";
const PLANNERS = ["lawnmower", "centred", "greedy"] as const;
export type Planner = (typeof PLANNERS)[number];
export type Beacons = 1 | 2 | 3;
/** Multi-beacon layout and operator cue: beacon spacing (deg) and the cue's declared radius (px, as in the MB campaign). */
const MB_SEP_DEG = 1.5, MB_CUE_RADIUS_PX = 96;

export interface Live {
  frames: number; acquired: number | null; tracking: number; tvLock: number; maxErr: number | null;
  trueDet: number; acceptedTrue: number; lossStart: number | null; maxReacq: number | null; wrongRun: number; wrongLocks: number;
  /** Multi-beacon: beacon the lock is on (index; -1 = none within 20 px; null = not TRACKING), locked frames, of which on the designated beacon. */
  lockedOn: number | null; mbLocked: number; mbOnDesignated: number;
  nis: (number | null)[]; win: (number | null)[];
  /** True boresight on the scene (scan trajectory), scene px. */
  trail: { x: number; y: number }[];
}
const freshLive = (): Live => ({ frames: 0, acquired: null, tracking: 0, tvLock: 0, maxErr: null, trueDet: 0, acceptedTrue: 0, lossStart: null, maxReacq: null, wrongRun: 0, wrongLocks: 0, lockedOn: null, mbLocked: 0, mbOnDesignated: 0, nis: [], win: [], trail: [] });
export interface ArmRun {
  config: SimulationConfig; sim: ReturnType<typeof createSimulationRun>; last: SimStep | null; live: Live; feasibility: ReturnType<typeof searchFeasibility>;
  /** Multi-beacon: bearing offsets (deg) of beacons 2.. from beacon 1 ([] = single beacon) and the designated beacon (0 = beacon 1). */
  offsets: { az: number; el: number }[]; designated: number;
  /** Latest camera frame when the arm is stepped in ab.worker.ts (the local `sim` is then never stepped). */
  gray?: Uint8ClampedArray;
  /** The estimator's bearing after that step (worker); the map draws it. */
  est?: { initialized: boolean; az: number; el: number };
}

/** Multi-beacon config: identical beacons MB_SEP_DEG apart in a row through beacon 1 (along az, else el, whichever keeps
 * them on the screen at the start); the operator cues beacon 1 where it starts. */
function withBeacons(raw: Record<string, unknown>, beacons: Beacons, cueDirected: boolean) {
  const e = createSimulationRun(SimulationSchema.parse(raw)).engine, sc = e.scene!, p = e.sceneInitialTarget!, b = sc.toBearing(p), S = MB_SEP_DEG;
  const onScreen = ([az, el]: number[]) => { const q = sc.fromBearing({ az: b.az + az, el: b.el + el }); return q.x_px >= 5 && q.y_px >= 5 && q.x_px <= sc.bounds.width_px - 6 && q.y_px <= sc.bounds.height_px - 6; };
  const layouts = beacons === 2 ? [[[S, 0]], [[-S, 0]], [[0, S]], [[0, -S]]] : [[[S, 0], [-S, 0]], [[0, S], [0, -S]]];
  const offsets = layouts.find(l => l.every(onScreen)) ?? layouts[0];
  return { ...raw, extra_beacons: offsets.map(([az, el]) => ({ offset_deg: { az, el }, amplitude: 1 })),
    designation: { mode: "operator_cue", x_px: p.x_px, y_px: p.y_px, radius_px: MB_CUE_RADIUS_PX, acquisition: cueDirected ? "cue_directed" : "gate_only" } };
}

export function makeArm(arm: Arm, motion: Motion, seed: number, jitter: number, compare: Compare, planner: Planner, beacons: Beacons = 1): ArmRun {
  // Search compare: the evaluated hybrid (pattern at cold start; existing spiral around the loss point for 6.95 s after a loss).
  // Multi-beacon tracker compare: the adaptive arm searches with the lawnmower planner, which cue-directed acquisition needs.
  const policy = compare === "search" ? { tracker_policy: "cgt", cgt: arm === "cgt" ? { cold_search: planner, local_search_s: 6.95 } : { cold_search: "spiral" } } : arm === "cgt" ? (beacons > 1 ? { tracker_policy: "cgt", cgt: { cold_search: "lawnmower" } } : { tracker_policy: "cgt" }) : {};
  const raw = {
    profile: "PS26169_COMPLIANCE", motion, seed, jitter_px_per_frame: jitter, duration_s: 300, realtime: false,
    detector_smear_tolerance_px: 24, ...policy,
  };
  const config = SimulationSchema.parse(beacons > 1 ? withBeacons(raw, beacons, (policy.cgt?.cold_search ?? "spiral") !== "spiral") : raw);
  const sim = createSimulationRun(config), e = sim.engine, init = e.sceneInitialTarget;
  // DERIVED before the run: this seed's start offset -> earliest first view by any search.
  const feasibility = searchFeasibility(config, e.scene && init ? e.scene.toBearing(init) : null);
  const offsets = "extra_beacons" in config ? (config.extra_beacons ?? []).map(x => x.offset_deg) : [];
  return { config, sim, last: null, live: freshLive(), feasibility, offsets, designated: 0 };
}

/** Pixel truth of beacon k in this frame (0 = beacon 1). Multi-beacon scoring and overlays only. */
const beaconPx = (f: FSOCFrame, k: number) => (k ? f.truth.extras?.[k - 1] : undefined) ?? f.truth;
/** Screen position of beacon k (scene px): beacon 1 is the scene target, the others sit at their bearing offsets. */
export function beaconScreen(a: ArmRun, k: number) {
  const sc = a.sim.engine.scene, p = a.last?.frame.scene?.target ?? a.sim.engine.sceneInitialTarget; if (!sc || !p) return null;
  if (!k) return p;
  const o = a.offsets[k - 1], b = sc.toBearing(p);
  return sc.fromBearing({ az: b.az + o.az, el: b.el + o.el });
}

export function account(a: ArmRun, s: SimStep) {
  const L = a.live, f = s.frame, t = f.t, tracking = f.track.state === "TRACKING";
  // Truth = the designated beacon (beacon 1 when single, so these equal the sample's own errors).
  const ref = beaconPx(f, a.designated), d = f.detection, refFinite = Number.isFinite(ref.u) && Number.isFinite(ref.v);
  const err = refFinite ? Math.hypot(ref.u - (f.camera.width - 1) / 2, ref.v - (f.camera.height - 1) / 2) : null, cErr = d && ref.visible && refFinite ? Math.hypot(d.u - ref.u, d.v - ref.v) : null;
  const lockExitPx = TRACK.lockExit / (Math.atan(1 / f.camera.focalPx) * 180 / Math.PI);
  L.frames++;
  if (tracking) {
    L.tracking++;
    if (L.acquired === null) L.acquired = t;
    if (err !== null) L.maxErr = Math.max(L.maxErr ?? 0, err);
    if (ref.visible && err !== null && err <= lockExitPx) L.tvLock++;
    if (L.lossStart !== null) { L.maxReacq = Math.max(L.maxReacq ?? 0, t - L.lossStart); L.lossStart = null; }
  } else if (L.acquired !== null && L.lossStart === null && a.last?.frame.track.state === "TRACKING") L.lossStart = t;
  const wrong = tracking && (!ref.visible || (cErr !== null && cErr > 20));
  L.wrongRun = wrong ? L.wrongRun + 1 : 0; if (L.wrongRun === 3) L.wrongLocks++;
  if (cErr !== null && cErr <= 20) { L.trueDet++; if (s.sample.accepted) L.acceptedTrue++; }
  // Multi-beacon identity, as the campaign scorer: the beacon nearest the accepted measurement within 20 px.
  if (f.truth.extras) {
    if (!tracking) L.lockedOn = null;
    else if (s.sample.accepted && d) {
      let id = -1, best = 20;
      [f.truth, ...f.truth.extras].forEach((b, k) => { const r = b.visible ? Math.hypot(d.u - b.u, d.v - b.v) : Infinity; if (r <= best) { best = r; id = k; } });
      L.lockedOn = id; L.mbLocked++; if (id === a.designated) L.mbOnDesignated++;
    }
  }
  L.nis.push(f.cgt?.nis_pregate ?? null); L.win.push(f.cgt?.nis_window_mean ?? null);
  if (f.scene) { L.trail.push({ x: f.scene.camera_at_exposure.x_px, y: f.scene.camera_at_exposure.y_px }); if (L.trail.length > 9000) L.trail.shift(); }
  if (L.nis.length > 180) { L.nis.shift(); L.win.shift(); }
  a.last = s;
}

export const STATE_COLOR: Record<string, string> = { SCANNING: "#00d4ff", ACQUIRING: "#ffd700", TRACKING: "#00ff88", DEGRADED: "#ff6b35", IDLE: "#8b93a7" };

/** One reused ImageData per canvas (a fresh 1.2 MB buffer per frame and arm fed the garbage collector). */
const frameBuf = new WeakMap<HTMLCanvasElement, { img: ImageData; u32: Uint32Array }>();

export function draw(canvas: HTMLCanvasElement | null, a: ArmRun, showTruth: boolean) {
  const s = a.last; if (!canvas || !s) return;
  const ctx = canvas.getContext("2d"); if (!ctx) return;
  const w = s.frame.camera.width, h = s.frame.camera.height, gray = a.gray ?? a.sim.engine.synth.gray;
  if (canvas.width !== w) { canvas.width = w; canvas.height = h; }
  let fb = frameBuf.get(canvas);
  if (!fb || fb.img.width !== w || fb.img.height !== h) { const img = ctx.createImageData(w, h); fb = { img, u32: new Uint32Array(img.data.buffer) }; frameBuf.set(canvas, fb); }
  const u32 = fb.u32;                                  // gray is 8-bit: one 32-bit write per pixel, opaque grey
  for (let i = 0; i < gray.length; i++) { const v = gray[i]; u32[i] = 0xff000000 | (v << 16) | (v << 8) | v; }
  ctx.putImageData(fb.img, 0, 0);
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = "rgba(255,255,255,.35)"; ctx.beginPath(); ctx.moveTo(w / 2 - 10, h / 2); ctx.lineTo(w / 2 + 10, h / 2); ctx.moveTo(w / 2, h / 2 - 10); ctx.lineTo(w / 2, h / 2 + 10); ctx.stroke();
  const g = s.frame.cgt, px = s.extras.estimated_x, py = s.extras.estimated_y;
  if (g && px !== null && py !== null) {
    if (g.ellipse99_px) { ctx.strokeStyle = "#ffb020"; ctx.beginPath(); ctx.ellipse(px, py, Math.min(900, g.ellipse99_px.az), Math.min(900, g.ellipse99_px.el), 0, 0, 2 * Math.PI); ctx.stroke(); }
    if (g.gate_px) { ctx.strokeStyle = "#00d4ff"; ctx.setLineDash([4, 4]); ctx.beginPath(); ctx.arc(px, py, g.gate_px, 0, 2 * Math.PI); ctx.stroke(); ctx.setLineDash([]); }
    ctx.fillStyle = "#00d4ff"; ctx.fillRect(px - 2, py - 2, 4, 4);
  }
  const d = s.frame.detection;
  if (d) { ctx.strokeStyle = s.sample.accepted ? "#00ff88" : "#ff4d4d"; ctx.beginPath(); ctx.moveTo(d.u - 8, d.v); ctx.lineTo(d.u + 8, d.v); ctx.moveTo(d.u, d.v - 8); ctx.lineTo(d.u, d.v + 8); ctx.stroke(); }
  // Multi-beacon: the designated beacon in gold brackets, the others in dashed grey rings.
  if (s.frame.truth.extras) [s.frame.truth, ...s.frame.truth.extras].forEach((b, k) => {
    if (!b.visible) return;
    const des = k === a.designated, r = des ? 16 : 13, q = 6;
    ctx.lineWidth = des ? 2 : 1.2; ctx.strokeStyle = des ? "#ffd700" : "rgba(203,213,225,.6)";
    ctx.beginPath();
    if (des) for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { ctx.moveTo(b.u + sx * r, b.v + sy * (r - q)); ctx.lineTo(b.u + sx * r, b.v + sy * r); ctx.lineTo(b.u + sx * (r - q), b.v + sy * r); }
    else { ctx.setLineDash([3, 3]); ctx.arc(b.u, b.v, r, 0, 2 * Math.PI); }
    ctx.stroke(); ctx.setLineDash([]);
    const text = des ? `BEACON ${k + 1} · DESIGNATED` : `BEACON ${k + 1}`;
    ctx.fillStyle = des ? "#ffd700" : "rgba(203,213,225,.85)"; ctx.font = `${des ? "bold " : ""}17px monospace`;
    ctx.fillText(text, Math.max(4, Math.min(b.u + r + 6, w - 4 - ctx.measureText(text).width)), Math.min(h - 6, Math.max(18, des ? b.v - r - 4 : b.v + r + 18)));
  });
  ctx.lineWidth = 1.5;
  if (showTruth && s.frame.truth.visible) { ctx.strokeStyle = "#b388ff"; ctx.beginPath(); ctx.arc(s.frame.truth.u, s.frame.truth.v, 12, 0, 2 * Math.PI); ctx.stroke(); ctx.fillStyle = "#b388ff"; ctx.font = "11px monospace"; ctx.fillText("TRUTH · DEBUG ONLY", 8, h - 10); }
}

/** Screen map (2000 x 2000 scene): search region, plan, scan trajectory, FOV, prediction, ellipse. */
export function drawMap(canvas: HTMLCanvasElement | null, a: ArmRun, showTruth: boolean) {
  const s = a.last, scene = a.sim.engine.scene; if (!canvas || !s || !scene || !s.frame.scene) return;
  const ctx = canvas.getContext("2d"); if (!ctx) return;
  const N = 240, k = N / scene.bounds.width_px, P = (b: { az: number; el: number }) => { const q = scene.fromBearing(b); return [q.x_px * k, q.y_px * k] as const; };
  if (canvas.width !== N) { canvas.width = N; canvas.height = N; }
  ctx.fillStyle = "#05070c"; ctx.fillRect(0, 0, N, N); ctx.strokeStyle = "rgba(255,255,255,.25)"; ctx.strokeRect(0.5, 0.5, N - 1, N - 1);
  const g = s.frame.cgt, sr = g?.search, ifov = Math.atan(1 / s.frame.camera.focalPx) * 180 / Math.PI;
  if (sr?.planner) {
    const r = sr.planner.region, [x0, y0] = P({ az: r.az0, el: r.el1 }), [x1, y1] = P({ az: r.az1, el: r.el0 });
    ctx.strokeStyle = sr.mode === "WARM" ? "#ffb020" : "#00d4ff"; ctx.setLineDash([2, 3]); ctx.strokeRect(x0, y0, x1 - x0, y1 - y0); ctx.setLineDash([]);
    ctx.strokeStyle = "rgba(0,212,255,.45)"; ctx.beginPath(); sr.planner.path.forEach((p, i) => { const [x, y] = P(p); if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y); }); ctx.stroke();
  } else if (sr) {
    const [x, y] = P({ az: sr.centre_az_deg, el: sr.centre_el_deg });
    ctx.strokeStyle = "#00d4ff"; ctx.setLineDash([2, 3]); ctx.beginPath(); ctx.ellipse(x, y, sr.a_deg / ifov * k, sr.b_deg / ifov * k, 0, 0, 2 * Math.PI); ctx.stroke(); ctx.setLineDash([]);
  }
  ctx.strokeStyle = "rgba(0,255,136,.8)"; ctx.lineWidth = 1; ctx.beginPath(); a.live.trail.forEach((p, i) => { if (i) ctx.lineTo(p.x * k, p.y * k); else ctx.moveTo(p.x * k, p.y * k); }); ctx.stroke();
  const c = s.frame.scene.camera_at_exposure, w = s.frame.camera.width * k, h = s.frame.camera.height * k;
  ctx.strokeStyle = "#ffffff"; ctx.strokeRect(c.x_px * k - w / 2, c.y_px * k - h / 2, w, h);
  const le = a.sim.engine.estimator, est = a.est ?? { initialized: le.initialized, az: le.az.angle, el: le.el.angle };
  if (est.initialized) {
    const [x, y] = P({ az: est.az, el: est.el });
    if (g?.ellipse99_px) { ctx.strokeStyle = "#ffb020"; ctx.beginPath(); ctx.ellipse(x, y, Math.min(N, g.ellipse99_px.az * k), Math.min(N, g.ellipse99_px.el * k), 0, 0, 2 * Math.PI); ctx.stroke(); }
    ctx.fillStyle = "#00d4ff"; ctx.fillRect(x - 2, y - 2, 4, 4);
  }
  for (let i = 0; a.offsets.length && i <= a.offsets.length; i++) {
    const p = beaconScreen(a, i), des = i === a.designated; if (!p) continue;
    ctx.fillStyle = des ? "#ffd700" : "#94a3b8"; ctx.beginPath(); ctx.arc(p.x_px * k, p.y_px * k, des ? 3 : 2.2, 0, 2 * Math.PI); ctx.fill();
    if (des) { ctx.strokeStyle = "#ffd700"; ctx.beginPath(); ctx.arc(p.x_px * k, p.y_px * k, 6.5, 0, 2 * Math.PI); ctx.stroke(); }
  }
  if (showTruth) { const t = s.frame.scene.target; ctx.strokeStyle = "#b388ff"; ctx.beginPath(); ctx.arc(t.x_px * k, t.y_px * k, 4, 0, 2 * Math.PI); ctx.stroke(); }
}

export function Spark({ values, band }: { values: (number | null)[]; band?: [number, number] }) {
  const W = 260, H = 48, max = 12;
  const y = (v: number) => H - Math.min(max, v) / max * H;
  const pts = values.map((v, i) => (v === null ? null : `${(i / 179) * W},${y(v)}`)).filter(Boolean).join(" ");
  return (
    <svg width={W} height={H} className="bg-black/40 rounded">
      {band && <rect x={0} y={y(band[1])} width={W} height={y(band[0]) - y(band[1])} fill="rgba(0,255,136,.12)" />}
      <polyline points={pts} fill="none" stroke="#00d4ff" strokeWidth={1.2} />
    </svg>
  );
}

export const fmt = (v: number | null | undefined, d = 1) => (v === null || v === undefined || !Number.isFinite(v) ? "—" : v.toFixed(d));
const beaconName = (k: number | null | undefined) => (k === null || k === undefined ? "—" : k < 0 ? "no beacon" : `Beacon ${k + 1}`);


function ArmPanel({ arm, a, canvasRef, mapRef, title }: { arm: Arm; a: ArmRun | null; canvasRef: (c: HTMLCanvasElement | null) => void; mapRef: (c: HTMLCanvasElement | null) => void; title: string }) {
  const s = a?.last, g = s?.frame.cgt, L = a?.live;
  const state = s?.frame.track.state ?? "IDLE", sr = g?.search, pl = sr?.planner, fz = a?.feasibility;
  return (
    <HudPanel as="div" dense className="min-w-[320px] flex-1 space-y-3">
      <div className="flex items-center justify-between gap-2 border-b border-white/[0.06] pb-2">
        <span className="font-orbitron text-[12px] font-semibold tracking-[0.12em] text-star-white/85">{title}</span>
        <StateChip state={state} className="text-[11px]" />
      </div>
      <div className="grid gap-3 lg:grid-cols-[1fr_minmax(230px,0.72fr)]">
        <HudFrame tone={stateTone(state).tone === "muted" ? "cyan" : stateTone(state).tone}>
          <canvas ref={canvasRef} className="block w-full rounded border border-white/10 bg-black" style={{ aspectRatio: "4 / 3" }} />
        </HudFrame>
        <DarkhorseStateCard step={s} />
      </div>
      <div className="grid grid-cols-1 gap-x-4 gap-y-1 font-mono text-[11px] text-slate-300 sm:grid-cols-2">
        <span title={g ? TRANSITION_REASONS[g.reason as keyof typeof TRANSITION_REASONS] : ""}>reason <b className="text-slate-100">{g?.reason ?? "—"}</b></span>
        <span title={g ? MEASUREMENT_DECISIONS[g.decision as keyof typeof MEASUREMENT_DECISIONS] : ""}>decision <b className="text-slate-100">{g?.decision ?? "—"}</b></span>
        <span className="inline-flex items-center">NIS (pre-gate) {fmt(g?.nis_pregate, 2)}<HelpTip term="NIS" /></span>
        <span>window mean {fmt(g?.nis_window_mean, 2)} · {g?.consistency ?? "—"}</span>
        <span>R̂ σ {fmt(g ? Math.max(g.r_hat_sigma_px.az, g.r_hat_sigma_px.el) : null)} px · q×{fmt(g?.q_scale, 2)}</span>
        <span>whiteness ρ {fmt(g?.whiteness, 2)} · P(in FOV) {fmt(g?.p_in_fov, 2)}</span>
        <span className="inline-flex items-center">gate {fmt(g?.gate_px, 0)} px · 99 % ellipse {g?.ellipse99_px ? `${fmt(g.ellipse99_px.az, 0)}×${fmt(g.ellipse99_px.el, 0)}` : "—"} px<HelpTip term="UNCERTAINTY" /></span>
        <span className="inline-flex items-center">search {g?.search ? `${g.search.mode} ${fmt(100 * g.search.progress, 0)} % · cover ${fmt(g.search.time_to_cover_s)} s` : "—"}<HelpTip term="SEARCH" /></span>
        {a && a.offsets.length > 0 && <span className="sm:col-span-2">locked on <b className={L?.lockedOn === a.designated ? "text-signal-gold" : L?.lockedOn != null ? "text-alert-red" : "text-slate-100"}>{beaconName(L?.lockedOn)}</b>{L?.lockedOn != null && L.lockedOn >= 0 && (L.lockedOn === a.designated ? " (designated)" : " (not designated)")} · designated target <b className="text-signal-gold">Beacon {a.designated + 1}</b></span>}
      </div>
      <div className="flex flex-wrap gap-3 border-t border-white/[0.06] pt-3">
        <HudFrame ticks={false} className="shrink-0"><canvas ref={mapRef} data-map={arm} className="block rounded border border-white/10 bg-black" style={{ width: 160, height: 160 }} /></HudFrame>
        <div className="grid min-w-0 flex-1 content-start gap-y-1 font-mono text-[11px] text-slate-300">
          <span title={g?.planner_mode ? PLANNER_MODES[g.planner_mode as keyof typeof PLANNER_MODES] : ""}>mode <b className="text-slate-100">{g?.planner_mode ?? "—"}</b>{pl ? ` · ${pl.pattern}` : sr ? " · spiral" : ""}</span>
          <span title={pl ? PLANNER_REASONS[pl.reason as keyof typeof PLANNER_REASONS] : ""}>search reason <b className="text-slate-100">{pl?.reason ?? (sr ? g?.reason : "—")}</b></span>
          <span>elapsed {fmt(sr?.elapsed_s, 1)} s · pass {pl ? `${pl.pass}/${pl.max_passes}` : "—"}</span>
          <span>predicted time-to-cover {sr ? (Number.isFinite(sr.time_to_cover_s) ? `${fmt(sr.time_to_cover_s)} s` : "never (pattern exceeds slew limit)") : "—"}</span>
          <span className="inline-flex flex-wrap items-center">covered {pl ? `${fmt(pl.coverage_percent, 0)} % this pass` : "—"} · E[first hit] {pl ? `${fmt(pl.expected_first_hit_s)} s` : "—"}<HelpTip term="COVERAGE" /></span>
          <span title={fz?.reason}>search feasibility <b style={{ color: fz?.label === "FEASIBLE" ? "#00ff88" : fz?.label === "UNKNOWN" ? "#ffd700" : "#ff6b35" }}>{fz?.label ?? "—"}</b> · any search ≥ {fmt(fz?.first_hit_lower_bound_s, 2)} s to first view · DERIVED<HelpTip term="FEASIBILITY" /></span>
          <span className="text-[10px] text-slate-500">map: dashed = region, cyan = plan, green = scan (MEASURED), white = FOV, amber = 99 % ellipse</span>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-2 text-[10px] text-slate-400"><Spark values={L?.win ?? []} band={[CGT.nisBandLow, CGT.nisBandHigh]} /> window-mean NIS; green = derived 95 % band</div>
      <div className="grid grid-cols-2 gap-2 font-mono text-[11px] sm:grid-cols-3">
        <Stat label="acquisition" value={L?.acquired === null || !L ? "—" : `${L.acquired.toFixed(2)} s`} />
        <Stat label="lock (state)" tip="LOCK" value={L && L.frames ? `${(100 * L.tracking / L.frames).toFixed(0)} %` : "—"} />
        <Stat label="lock (truth-verified)" value={L && L.frames ? `${(100 * L.tvLock / L.frames).toFixed(0)} %` : "—"} />
        <Stat label="max err while TRACKING" value={L?.maxErr === null || !L ? "—" : `${L.maxErr.toFixed(1)} px`} />
        <Stat label="true detections accepted" value={L && L.trueDet ? `${(100 * L.acceptedTrue / L.trueDet).toFixed(0)} %` : "—"} />
        <Stat label="max reacquisition · wrong-target locks" tip="REACQUISITION" value={L ? `${L.maxReacq === null ? "—" : L.maxReacq.toFixed(2) + " s"} · ${L.wrongLocks}` : "—"} />
        {a && a.offsets.length > 0 && <Stat label="locked frames on designated target" tip="DESIGNATION" value={L && L.mbLocked ? `${(100 * L.mbOnDesignated / L.mbLocked).toFixed(0)} %` : "—"} />}
      </div>
    </HudPanel>
  );
}
const Stat = ({ label, value, tip }: { label: string; value: string; tip?: string }) => (
  <div className="relative rounded border border-white/[0.08] bg-black/30 px-2 py-1.5"><span aria-hidden className="absolute inset-y-1 left-0 w-0.5 bg-cyan-300/40" /><div className="flex items-center text-[9px] text-slate-500">{label} · MEASURED{tip && <HelpTip term={tip} />}</div><div className="mt-0.5 text-[12px] tabular-nums text-slate-100">{value}</div></div>
);

interface EnvRow { row: string; label: string; reason: string }
type Thresholds = { acquisitionS: number; errorPx: number; lossPercent: number; reacquisitionS: number; fps: number };
interface EnvResult { rows: EnvRow[]; input?: { thresholds?: Thresholds } }

/**
 * Evaluator-facing PS view. Thresholds come from the envelope response when the
 * backend answered; otherwise the same values the campaign evaluator applies
 * (src/backend/darkhorse.ts: acquisition <= 2 s, max error while TRACKING <= 10 px,
 * loss < 5 %, reacquisition <= 1 s, >= 20 fps). A row is PASS only with a
 * measured value from this run; rows this view does not measure are N/A.
 */
const PS_ROWS = ["PS-16 acquisition", "PS-17 tracking error", "PS-18 target loss", "PS-19 reacquisition", "PS-20 processing"] as const;
type PsRow = (typeof PS_ROWS)[number];
const EVALUATOR_T: Thresholds = { acquisitionS: 2, errorPx: 10, lossPercent: 5, reacquisitionS: 1, fps: 20 };
type Status = "PASS" | "FAIL" | "OPEN" | "N/A" | "INFEASIBLE UNDER ASSUMPTIONS";
const STATUS_TONE: Record<Status, string> = {
  PASS: "text-lock-green border-lock-green/40 bg-lock-green/10 shadow-[0_0_12px_-5px_rgba(0,255,136,0.7)]",
  FAIL: "text-alert-red border-alert-red/40 bg-alert-red/10 shadow-[0_0_12px_-5px_rgba(255,45,85,0.7)]",
  OPEN: "text-star-white/55 border-white/15 bg-white/[0.04]",
  "N/A": "text-star-white/45 border-white/10 bg-white/[0.03]",
  "INFEASIBLE UNDER ASSUMPTIONS": "text-warn-amber border-warn-amber/40 bg-warn-amber/10",
};
const STATUS_DOT: Record<Status, "lock" | "alert" | "muted" | "warn"> = { PASS: "lock", FAIL: "alert", OPEN: "muted", "N/A": "muted", "INFEASIBLE UNDER ASSUMPTIONS": "warn" };
const requirement = (r: PsRow, T: Thresholds) => ({
  "PS-16 acquisition": `acquire lock ≤ ${T.acquisitionS} s`,
  "PS-17 tracking error": `max error while TRACKING ≤ ${T.errorPx} px`,
  "PS-18 target loss": `post-acquisition loss < ${T.lossPercent} %`,
  "PS-19 reacquisition": `reacquire ≤ ${T.reacquisitionS} s after a loss`,
  "PS-20 processing": `≥ ${T.fps} fps processing`,
})[r];

function measured(r: PsRow, a: ArmRun | null, T: Thresholds): { value: string; status: Status } {
  const L = a?.live, t = a?.last?.frame.t ?? 0;
  if (r === "PS-18 target loss") return { value: "scored in Evidence campaigns", status: "N/A" };
  if (r === "PS-20 processing") return { value: "UI steps at a fixed 30 Hz", status: "N/A" };
  if (!L || !L.frames) return { value: "—", status: "OPEN" };
  if (r === "PS-16 acquisition") return L.acquired !== null ? { value: `${L.acquired.toFixed(2)} s`, status: L.acquired <= T.acquisitionS ? "PASS" : "FAIL" }
    : t > T.acquisitionS ? { value: `not acquired at ${t.toFixed(2)} s`, status: "FAIL" } : { value: "searching", status: "OPEN" };
  if (r === "PS-17 tracking error") return L.maxErr !== null ? { value: `${L.maxErr.toFixed(1)} px`, status: L.maxErr <= T.errorPx ? "PASS" : "FAIL" } : { value: "no TRACKING frames", status: "OPEN" };
  if (L.lossStart !== null && t - L.lossStart > T.reacquisitionS) return { value: `lost ${(t - L.lossStart).toFixed(2)} s`, status: "FAIL" };
  return L.maxReacq !== null ? { value: `${L.maxReacq.toFixed(2)} s`, status: L.maxReacq <= T.reacquisitionS ? "PASS" : "FAIL" } : { value: "no loss event", status: "OPEN" };
}

function PsFeasibilityTable({ arms, names, env, envError }: { arms: Record<Arm, ArmRun> | null; names: Record<Arm, string>; env: EnvResult | null; envError: string | null }) {
  const T = env?.input?.thresholds ?? EVALUATOR_T;
  return (
    <HudPanel as="div" dense>
      <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
        <span className="flex items-center font-orbitron text-[12px] font-semibold tracking-[0.12em] text-star-white/85">PS FEASIBILITY<HelpTip term="FEASIBILITY" /></span>
        <span className="flex flex-wrap items-center gap-2">
          {hostedStatic && <Chip tone="info">ENVELOPE: LOCAL BACKEND ONLY</Chip>}
          <span className="rounded border border-signal-gold/30 bg-signal-gold/8 px-2 py-0.5 font-mono text-[9.5px] tracking-[0.14em] text-signal-gold">THIS RUN SO FAR</span>
        </span>
      </div>
      <div className="mb-2 font-mono text-[10px] tracking-[0.14em] text-star-white/40">EVIDENCE: DERIVED (analytic envelope, src/sim/envelope.ts) — for these physics, random start, 60 s run · STATUS: MEASURED from this run&apos;s frames</div>
      {envError && <div className="mb-2 text-xs text-amber-300">{envError}</div>}
      {hostedStatic && <div className="mb-2 text-[11px] text-slate-400">Hosted site: the DERIVED envelope is computed by the local backend, which this site does not run; STATUS uses the campaign evaluator&apos;s thresholds and this run&apos;s MEASURED frames.</div>}
      <div className="overflow-x-auto rounded-lg border border-white/[0.06]">
        <table className="w-full min-w-[720px] text-left text-xs">
          <thead className={TABLE_HEAD}>
            <tr><th className="px-2 py-1.5 font-normal">REQUIREMENT</th><th className="py-1.5 pr-3 font-normal">THIS RUN</th><th className="py-1.5 pr-3 font-normal">STATUS</th><th className="py-1.5 pr-2 font-normal">EVIDENCE</th></tr>
          </thead>
          <tbody>
            {PS_ROWS.map(row => {
              const e = env?.rows.find(x => x.row === row);
              return (
                <tr key={row} className={`${TABLE_ROW} align-top`}>
                  <td className="px-2 py-2"><div className="font-mono text-slate-200">{row}</div><div className="text-[10.5px] text-slate-500">{requirement(row, T)}</div></td>
                  <td className="py-2 pr-3 font-mono text-[11px] tabular-nums text-slate-300">{ARMS.map(arm => <div key={arm}><span className="text-slate-500">{names[arm]}</span> {measured(row, arms?.[arm] ?? null, T).value}</div>)}</td>
                  <td className="py-2 pr-3">{ARMS.map(arm => {
                    const m = measured(row, arms?.[arm] ?? null, T);
                    const st: Status = e?.label === "INFEASIBLE_UNDER_ASSUMPTIONS" && m.status !== "PASS" ? "INFEASIBLE UNDER ASSUMPTIONS" : m.status;
                    return <div key={arm} className="mb-1 flex items-center gap-1.5"><span className="w-16 truncate font-mono text-[9.5px] text-slate-500">{names[arm]}</span><span className={`inline-flex items-center gap-1.5 rounded border px-1.5 py-0.5 font-mono text-[9.5px] tracking-[0.08em] ${STATUS_TONE[st]}`}><StatusDot tone={STATUS_DOT[st]} />{st}</span></div>;
                  })}</td>
                  <td className="py-2 pr-2">
                    {e ? <><span className="font-mono" style={{ color: e.label === "FEASIBLE" ? "#00ff88" : e.label === "UNKNOWN" ? "#ffd700" : "#ff6b35" }}>{e.label}</span> <span className="text-slate-400">{e.reason}</span></> : <span className="text-slate-500">{hostedStatic ? "envelope: local backend only" : "envelope from the local backend"}</span>}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <div className="mt-2 text-[11px] text-slate-500">A measured PASS where the envelope says INFEASIBLE UNDER ASSUMPTIONS would be an envelope contradiction to review; it is shown as PASS, never hidden. Cyan dot/ring: Kalman prediction and gate. Amber: 99 % uncertainty ellipse. Cross: detection (green accepted, red rejected). Measured tiles are this run only; campaign statistics with intervals are in the Evidence mode.</div>
    </HudPanel>
  );
}

export default function DarkHorseABWorkspace() {
  const [motion, setMotion] = useState<Motion>("figure8");
  const [seed, setSeed] = useState(1000);
  const [jitter, setJitter] = useState(10);
  const [running, setRunning] = useState(false);
  const [showTruth, setShowTruth] = useState(false);
  const [, setTick] = useState(0);
  const [env, setEnv] = useState<EnvResult | null>(null);
  const [envError, setEnvError] = useState<string | null>(null);
  const [compare, setCompare] = useState<Compare>("tracker");
  const [planner, setPlanner] = useState<Planner>("lawnmower");
  const [beacons, setBeacons] = useState<Beacons>(1);
  const [designated, setDesignated] = useState(0);
  const arms = useRef<Record<Arm, ArmRun> | null>(null);
  const canvases = useRef<Record<Arm, HTMLCanvasElement | null>>({ baseline: null, cgt: null });
  const maps = useRef<Record<Arm, HTMLCanvasElement | null>>({ baseline: null, cgt: null });

  // Both engines step in ab.worker.ts, so a busy main thread (renders, input) never slows or stalls them. The page
  // accounts every step and draws only the newest frame, once per display frame. `gen` drops steps still in flight
  // from a run that was reset.
  const worker = useRef<Worker | null>(null);
  const gen = useRef(0), showTruthRef = useRef(showTruth), runningRef = useRef(running), drawQueued = useRef(false);
  useEffect(() => { showTruthRef.current = showTruth; runningRef.current = running; });
  useEffect(() => {
    const w = new Worker(new URL("./ab.worker.ts", import.meta.url));
    let n = 0;
    w.onmessage = (e: MessageEvent) => {
      const m = e.data, A = arms.current;
      if (m.type === "error") { console.error("[Adaptive A/B worker]", m.error); setRunning(false); return; }
      if (!A || m.gen !== gen.current) return;
      for (const arm of ARMS) { account(A[arm], m.steps[arm]); A[arm].gray = new Uint8ClampedArray(m.gray[arm]); A[arm].est = m.est[arm]; }
      if (++n % 3 === 0) setTick(t => t + 1);
      if (drawQueued.current) return;
      drawQueued.current = true;
      requestAnimationFrame(() => {
        drawQueued.current = false;
        const B = arms.current; if (!B) return;
        for (const arm of ARMS) { draw(canvases.current[arm], B[arm], showTruthRef.current); drawMap(maps.current[arm], B[arm], showTruthRef.current); }
      });
    };
    worker.current = w;
    return () => { w.terminate(); worker.current = null; };
  }, []);
  const post = (m: Record<string, unknown>) => worker.current?.postMessage({ ...m, gen: gen.current });

  const reset = useCallback(() => {
    arms.current = { baseline: makeArm("baseline", motion, seed, jitter, compare, planner, beacons), cgt: makeArm("cgt", motion, seed, jitter, compare, planner, beacons) };
    gen.current++;
    worker.current?.postMessage({ type: "init", gen: gen.current, configs: { baseline: arms.current.baseline.config, cgt: arms.current.cgt.config } });
    if (runningRef.current) worker.current?.postMessage({ type: "run" });
    setDesignated(0);
    setTick(t => t + 1);
  }, [motion, seed, compare, planner, beacons]); // jitter changes are applied live, not by reset
  useEffect(() => { reset(); }, [reset]);

  // Live jitter: both arms read c.jitter_px_per_frame every frame (same RNG draws per frame).
  useEffect(() => { if (arms.current) for (const a of ARMS) arms.current[a].config.jitter_px_per_frame = jitter; post({ type: "jitter", value: jitter }); }, [jitter]);

  useEffect(() => { post({ type: running ? "run" : "pause" }); }, [running]);
  // a redraw when only the overlay toggle changes while paused
  useEffect(() => { const A = arms.current; if (A) for (const arm of ARMS) { draw(canvases.current[arm], A[arm], showTruth); drawMap(maps.current[arm], A[arm], showTruth); } }, [showTruth]);

  /** Re-designation (operator input): cue the next beacon that is on the screen now; both arms release and acquire it. */
  const switchTarget = () => {
    const A = arms.current; if (!A) return;
    const n = A.cgt.offsets.length + 1, sc = A.cgt.sim.engine.scene;
    for (let i = 1; sc && i < n; i++) {
      const next = (A.cgt.designated + i) % n, p = beaconScreen(A.cgt, next);
      if (!p || p.x_px < 0 || p.y_px < 0 || p.x_px > sc.bounds.width_px - 1 || p.y_px > sc.bounds.height_px - 1) continue;
      post({ type: "redesignate", x: p.x_px, y: p.y_px, r: MB_CUE_RADIUS_PX });
      for (const arm of ARMS) A[arm].designated = next;
      setDesignated(next); return;
    }
  };

  const occlude = (seconds: number) => {
    const A = arms.current; if (!A) return;
    const t0 = A.cgt.last?.frame.t ?? 0;
    for (const a of ARMS) A[a].config.occlusion = { start_s: t0, duration_s: seconds };
    post({ type: "occlude", start_s: t0, duration_s: seconds });
  };

  // DERIVED envelope for the physics both arms share (no policy), from the backend.
  useEffect(() => {
    const A = arms.current; if (!A || hostedStatic) return;
    const { tracker_policy: _p, cgt: _c, ...physics } = A.baseline.config as SimulationConfig & { tracker_policy?: string; cgt?: unknown };
    const body = { config: { ...physics, jitter_px_per_frame: jitter, duration_s: 60 } };
    fetch(`${API}/api/darkhorse/envelope`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) })
      .then(r => (r.ok ? r.json() : Promise.reject(new Error(String(r.status))))).then(j => { setEnv(j); setEnvError(null); })
      .catch(e => setEnvError(`envelope unavailable (backend ${API}: ${e.message})`));
  }, [motion, seed, jitter]);

  const A = arms.current;
  const titles: Record<Arm, string> = compare === "search"
    ? { cgt: `ADAPTIVE + HYBRID ${planner.toUpperCase()} planner`, baseline: "ADAPTIVE + EXISTING SPIRAL (A)" }
    : { cgt: "ADAPTIVE TRACKER", baseline: "BASELINE (original tracker)" };
  const names: Record<Arm, string> = compare === "search" ? { baseline: "SPIRAL", cgt: planner.toUpperCase() } : { baseline: "BASELINE", cgt: "ADAPTIVE" };
  const label = "font-mono text-[10px] tracking-[0.12em] text-star-white/50";
  const input = "rounded border border-white/15 bg-black/60 px-1.5 py-1 font-mono text-[11px] text-star-white/85 transition-colors hover:border-cyan-300/40 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-cyan-300/70";
  return (
    <div className="relative z-10 mx-auto max-w-[1600px] space-y-4 px-4 py-4 sm:px-6">
      <HudPanel as="div" dense className="space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="font-mono text-[10px] tracking-[0.18em] text-star-white/45">PAIRED A/B · SAME SEED · SAME PHYSICS · ONLY {compare === "search" ? "cold_search DIFFERS" : beacons > 1 ? "tracker_policy AND cold_search DIFFER" : "tracker_policy DIFFERS"}</span>
          <div className="flex items-center gap-2">
            <span className="rounded border border-signal-gold/30 bg-signal-gold/8 px-2 py-0.5 font-mono text-[9.5px] tracking-[0.14em] text-signal-gold">VIRTUAL ENGINE</span>
            <span className="inline-flex items-center gap-1.5 rounded border border-white/10 bg-black/40 px-2 py-0.5 font-mono text-[11px] tabular-nums text-star-white/70"><StatusDot tone={running ? "lock" : "muted"} pulse={running} />t = {fmt(A?.cgt.last?.frame.t, 2)} s</span>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
          <div className="flex items-center gap-1.5">
            <ControlButton size="sm" variant="primary" onClick={() => setRunning(r => !r)} className="min-w-[4.5rem] hover:shadow-[0_0_14px_-4px_rgba(103,232,249,0.6)]">{running ? "Pause" : "Run"}</ControlButton>
            <ControlButton size="sm" onClick={() => { setRunning(false); reset(); }}>Reset</ControlButton>
          </div>
          <span className="hidden h-5 w-px bg-white/10 sm:block" />
          <div className="flex items-center gap-1.5">
            <ControlButton size="sm" variant="warn" onClick={() => occlude(1)}>Occlude 1 s</ControlButton>
            <ControlButton size="sm" variant="warn" onClick={() => occlude(3)}>Occlude 3 s</ControlButton>
          </div>
          <label className={`flex items-center gap-2 ${label}`}>jitter ±{jitter} px/frame
            <input type="range" min={0} max={20} value={jitter} onChange={e => setJitter(Number(e.target.value))} className="accent-cyan-300" /></label>
          <span className="hidden h-5 w-px bg-white/10 sm:block" />
          <label className={label}>compare <select className={input} value={compare} onChange={e => { setRunning(false); setCompare(e.target.value as Compare); }}><option value="tracker">tracker (baseline vs adaptive)</option><option value="search">search (spiral vs planner)</option></select></label>
          {compare === "search" && <label className={label}>planner <select className={input} value={planner} onChange={e => { setRunning(false); setPlanner(e.target.value as Planner); }}>{PLANNERS.map(p => <option key={p} value={p}>{p}</option>)}</select></label>}
          <label className={label}>motion <select className={input} value={motion} onChange={e => { setRunning(false); setMotion(e.target.value as Motion); }}>{MOTIONS.map(m => <option key={m}>{m}</option>)}</select></label>
          <label className={label}>seed <input className={`w-20 ${input}`} type="number" value={seed} onChange={e => { setRunning(false); setSeed(Number(e.target.value)); }} /></label>
          <label className={`flex items-center gap-1 ${label}`}><input type="checkbox" checked={showTruth} onChange={e => setShowTruth(e.target.checked)} /> show truth (debug)</label>
        </div>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2 border-t border-white/[0.06] pt-2.5">
          <span className="flex items-center font-orbitron text-[11px] font-semibold tracking-[0.12em] text-star-white/80">Multi-beacon tracking<HelpTip term="DESIGNATION" /></span>
          <div role="group" aria-label="Beacons" className="flex items-center gap-1">
            <span className={`mr-1 ${label}`}>beacons</span>
            {([1, 2, 3] as const).map(n => <ControlButton key={n} size="sm" selected={beacons === n} onClick={() => { setRunning(false); setBeacons(n); }} className="w-8 tabular-nums" aria-label={`${n} beacon${n > 1 ? "s" : ""}`}>{n}</ControlButton>)}
          </div>
          {beacons > 1 ? <>
            <span className="inline-flex items-center gap-1.5 rounded border border-signal-gold/40 bg-signal-gold/10 px-2 py-1 font-mono text-[11px] text-signal-gold"><StatusDot tone="warn" />Designated target · Beacon {designated + 1}</span>
            <ControlButton size="sm" variant="warn" onClick={switchTarget} title="Cue the next beacon on the screen: both arms release their lock and acquire it">Switch target</ControlButton>
            <span className="text-[11px] text-slate-400">{beacons} identical beacons {MB_SEP_DEG}° apart · the operator&apos;s cue marks the designated target · {compare === "tracker" ? "adaptive arm: search centred on the cue · baseline: cue gates the first lock" : "planner arm: search centred on the cue · spiral arm: cue gates the first lock"}</span>
          </> : <span className="text-[11px] text-slate-500">Single beacon. Choose 2 or 3 to designate one beacon and switch between them.</span>}
        </div>
      </HudPanel>
      <div className="flex flex-wrap gap-4">
        {ARMS.map(arm => <ArmPanel key={arm} arm={arm} a={A?.[arm] ?? null} canvasRef={c => { canvases.current[arm] = c; }} mapRef={c => { maps.current[arm] = c; }} title={titles[arm]} />)}
      </div>
      <PsFeasibilityTable arms={A} names={names} env={env} envError={envError} />
    </div>
  );
}

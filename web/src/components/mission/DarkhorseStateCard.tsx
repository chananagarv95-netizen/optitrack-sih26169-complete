"use client";

/**
 * Darkhorse state card: one compact read of the loop for a single simulation
 * step. Every value is read from the engine's own SimStep (frame, sample,
 * extras); nothing is inferred beyond the planner-mode -> action mapping
 * stated below. Absent fields render "—".
 */
import type { SimStep } from "@/backend/sim-run";
import HelpTip from "@/components/guide/HelpTip";
import { HudPanel, StatusDot, stateTone } from "@/components/ui/fx";

const STATE_COLOR: Record<string, string> = { SCANNING: "#00d4ff", ACQUIRING: "#ffd700", TRACKING: "#00ff88", DEGRADED: "#ff6b35", IDLE: "#8b93a7" };

/** planner_mode (reasons.ts PLANNER_MODES) -> the action the loop is taking. */
const ACTION: Record<string, "TRACK" | "HOLD" | "SEARCH"> = {
  ACQUIRED: "TRACK", REACQUIRED: "TRACK", REASSESS: "TRACK",
  HOLD: "HOLD", SEARCH_EXHAUSTED: "HOLD", CANDIDATE_HOLD: "HOLD",
  WARM_SEARCH: "SEARCH", COLD_SEARCH: "SEARCH",
};
const ACTION_COLOR = { TRACK: "#00ff88", HOLD: "#ffb020", SEARCH: "#00d4ff" } as const;

const f = (v: number | null | undefined, d = 1) => (v === null || v === undefined || !Number.isFinite(v) ? "—" : v.toFixed(d));

function Row({ k, tip, value, sub, color, dot }: { k: string; tip?: string; value: string; sub?: string; color?: string; dot?: React.ReactNode }) {
  return (
    <div className="grid grid-cols-[104px_1fr] items-baseline gap-2 border-t border-dashed border-white/[0.07] py-1.5 first:border-t-0">
      <span className="flex items-center font-mono text-[9.5px] tracking-[0.14em] text-star-white/40">{k}{tip && <HelpTip term={tip} />}</span>
      <span className="min-w-0 font-mono text-[11px] tabular-nums text-star-white/85">
        {dot && <span className="mr-1.5 inline-flex align-middle">{dot}</span>}
        <b className="font-semibold" style={color ? { color, textShadow: `0 0 12px ${color}55` } : undefined}>{value}</b>
        {sub && <span className="ml-1.5 text-star-white/40">{sub}</span>}
      </span>
    </div>
  );
}

export default function DarkhorseStateCard({ step, title = "ADAPTIVE TRACKER STATE", className = "" }: { step: SimStep | null | undefined; title?: string; className?: string }) {
  const fr = step?.frame, g = fr?.cgt, est = fr?.estimate, x = step?.extras;
  const state = fr?.track.state ?? null;
  const target = !fr ? "—" : !fr.detection ? "NO DETECTION" : step!.sample.accepted ? "ACCEPTED" : "REJECTED";
  const targetColor = target === "ACCEPTED" ? "#00ff88" : target === "REJECTED" ? "#ff4d4d" : undefined;
  const action = g?.planner_mode ? ACTION[g.planner_mode] : undefined;
  return (
    <HudPanel as="div" dense tour="mc-state-card" className={`!px-3 !py-2 bg-black/30 ${className}`}>
      <div className="mb-1.5 flex items-center justify-between gap-2 border-b border-white/[0.07] pb-1.5">
        <span className="flex items-center gap-1.5 font-mono text-[9.5px] tracking-[0.18em] text-cyan-100/70"><span aria-hidden className="h-2.5 w-0.5 bg-cyan-300/70" />{title}</span>
        <span className="font-mono text-[9px] tabular-nums tracking-[0.14em] text-signal-gold/80">VIRTUAL ENGINE · t {f(fr?.t, 2)} s</span>
      </div>
      <Row k="STATE" tip="TRACKER_STATE" value={state ?? "—"} sub={g?.reason} color={state ? STATE_COLOR[state] : undefined} dot={state ? <StatusDot tone={stateTone(state).tone} pulse={stateTone(state).pulse} /> : undefined} />
      <Row k="TARGET" tip="DETECTION" value={target} sub={g?.decision} color={targetColor} />
      <Row k="MODEL" tip="KALMAN" value={est?.valid ? `${f(est.azRate_mdeg, 0)} / ${f(est.elRate_mdeg, 0)}` : "—"} sub={est?.valid ? `az/el rate mdeg/s${est.coasting ? " · COASTING" : ""}` : undefined} />
      <Row k="CONSISTENCY" tip="NIS" value={`NIS ${f(g?.nis_pregate, 2)}`} sub={g ? `window ${f(g.nis_window_mean, 2)} · ${g.consistency}` : undefined} />
      <Row k="UNCERTAINTY" tip="UNCERTAINTY" value={g?.ellipse99_px ? `${f(g.ellipse99_px.az, 0)} × ${f(g.ellipse99_px.el, 0)} px` : "—"} sub={g?.ellipse99_px ? `99 % ellipse · P(in FOV) ${f(g.p_in_fov, 2)}` : undefined} />
      <Row k="ACTUATOR" value={x ? `pan ${f(x.pan_deg, 2)}° · tilt ${f(x.tilt_deg, 2)}°` : "—"} sub={x ? `${f(x.pan_rate_deg_s, 1)} / ${f(x.tilt_rate_deg_s, 1)} °/s` : undefined} />
      <Row k="NEXT ACTION" tip={action === "SEARCH" ? "SEARCH" : action === "HOLD" ? "HOLD" : "LOCK"} value={action ?? "—"} sub={g?.planner_mode ?? undefined} color={action ? ACTION_COLOR[action] : undefined} />
    </HudPanel>
  );
}

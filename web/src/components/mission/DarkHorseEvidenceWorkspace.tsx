"use client";

/**
 * Dark-Horse evidence: paired-campaign results, failure list and deterministic
 * failure replay. Everything shown is read from the campaign folder through the
 * backend (raw logs, verdicts computed from them, summary) or re-simulated here
 * from the stored config with the same simulation loop. All results SIMULATED.
 */
import { useEffect, useMemo, useRef, useState } from "react";
import { ControlButton } from "@/components/ui/controls";
import { createSimulationRun } from "@/backend/sim-run";
import { SimulationSchema } from "@/backend/schema";
import { Chip, HudFrame, HudPanel, TABLE_HEAD, TABLE_ROW } from "@/components/ui/fx";

const API = process.env.NEXT_PUBLIC_FSOC_API || "http://127.0.0.1:4010";
/**
 * Hosted site without a backend: read the static export in public/evidence (scripts/fsoc-evidence-export.mjs; same
 * response shapes as the API) and never contact 127.0.0.1. Local builds are unchanged.
 */
const hostedStatic = process.env.NEXT_PUBLIC_FSOC_HOSTED === "1" && !process.env.NEXT_PUBLIC_FSOC_API;
/** /api/darkhorse/campaigns[/<name>/summary|failures|runs/<id>] -> /evidence/campaigns.json | /evidence/<name>/....json */
const staticUrl = (p: string) => `/evidence${p.replace(/^\/api\/darkhorse\/campaigns/, "") || "/campaigns"}.json`;
const ROWS = ["PS-16 acquisition", "PS-17 tracking error", "PS-18 target loss", "PS-19 reacquisition"] as const;
type J = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
const get = (p: string) => hostedStatic
  ? fetch(staticUrl(p)).then(r => (r.ok ? r.json() : Promise.reject(Object.assign(new Error(`HTTP ${r.status}`), { status: r.status }))))
  : fetch(API + p).then(r => (r.ok ? r.json() : r.json().then(e => Promise.reject(new Error(e.message || r.status)))));
/** Display name of a stored arm / comparison id (the data keeps "cgt", "cgt_covariance_search", "cgt-minus-baseline"). */
const armName = (a: string) => a.replace(/^cgt/, "adaptive");
const pct = (v: number | null | undefined) => (v === null || v === undefined ? "—" : `${(100 * v).toFixed(0)} %`);
const ci = (c: { low: number | null; high: number | null } | undefined, scale = 100, d = 0) => (!c || c.low === null ? "" : ` [${(scale * c.low).toFixed(d)}, ${(scale * c.high!).toFixed(d)}]`);

function aggregate(summary: J[]) {
  const agg: Record<string, J> = {};
  for (const c of summary) for (const [arm, a] of Object.entries<J>(c.arms)) {
    const k = `${c.stratum}|${arm}`, g = (agg[k] ??= { stratum: c.stratum, arm, runs: 0, pass: 0, rows: Object.fromEntries(ROWS.map(r => [r, [0, 0]])), wrong: 0, pointing: 0, contradictions: 0, tv: [] as number[] });
    g.runs += a.runs; g.pass += a.overall.pass; g.wrong += a.wrong_target_lock_events ?? 0; g.pointing += a.pointing_lock_events ?? 0; g.contradictions += a.contradictions.length;
    for (const r of ROWS) { g.rows[r][0] += a.rows[r].pass; g.rows[r][1] += a.rows[r].n; }
    if (a.median_truth_verified_lock_retention_percent !== null) g.tv.push(a.median_truth_verified_lock_retention_percent);
  }
  return Object.values(agg);
}

function Timeline({ run, focus }: { run: J; focus: number }) {
  const cols: string[] = run.columns, C = Object.fromEntries(cols.map((c, i) => [c, i])), rows: J[] = run.rows, W = 900, H = 110;
  const x = (i: number) => (i / Math.max(1, rows.length - 1)) * W;
  const color: Record<string, string> = { SCANNING: "#00d4ff", ACQUIRING: "#ffd700", TRACKING: "#00ff88", DEGRADED: "#ff6b35", IDLE: "#555" };
  const err = rows.map((r, i) => (r[C.truth_err_px] === null ? null : `${x(i)},${60 - Math.min(60, r[C.truth_err_px]) }`)).filter(Boolean).join(" ");
  const nis = rows.map((r, i) => (r[C.nis] === null ? null : `${x(i)},${110 - Math.min(40, r[C.nis]) }`)).filter(Boolean).join(" ");
  const fi = rows.findIndex(r => r[C.seq] === focus);
  return (
    <svg width="100%" viewBox={`0 0 ${W} ${H}`} className="rounded bg-black/40">
      {rows.map((r, i) => <rect key={i} x={x(i)} y={0} width={W / rows.length + 0.5} height={6} fill={color[r[C.state]] ?? "#555"} />)}
      <line x1={0} x2={W} y1={50} y2={50} stroke="rgba(255,255,255,.2)" strokeDasharray="3 3" />
      <polyline points={err} fill="none" stroke="#b388ff" strokeWidth={1} />
      <polyline points={nis} fill="none" stroke="#00d4ff" strokeWidth={1} />
      {fi >= 0 && <line x1={x(fi)} x2={x(fi)} y1={0} y2={H} stroke="#ff4d4d" />}
      <text x={4} y={20} fill="#999" fontSize={10}>state band · truth error px (violet, dashed = 10 px) · pre-gate NIS (cyan, lower) · red = first failure</text>
    </svg>
  );
}

function Replay({ campaign, id, bundledNote }: { campaign: string; id: string; bundledNote: string }) {
  const [data, setData] = useState<J | null>(null);
  const [check, setCheck] = useState<string | null>(null);
  const canvas = useRef<HTMLCanvasElement | null>(null);
  useEffect(() => { setData(null); setCheck(null); get(`/api/darkhorse/campaigns/${campaign}/runs/${id}`).then(setData).catch(e => setCheck(hostedStatic && e?.status === 404 ? bundledNote : String(e))); }, [campaign, id, bundledNote]);
  if (!data) return <HudPanel as="div" dense className="text-xs text-slate-400">{check ?? "loading run…"}</HudPanel>;
  const { run, evaluation } = data, f = evaluation.first_failure, cols: string[] = run.columns, C = Object.fromEntries(cols.map((c, i) => [c, i]));
  const at = f ? run.rows.findIndex((r: J) => r[C.seq] === f.frame) : 0;
  const window = run.rows.slice(Math.max(0, at - 12), at + 13);
  const resimulate = () => {
    const sim = createSimulationRun(SimulationSchema.parse(run.config));
    let s = sim.step(); while (s.frame.seq < (f?.frame ?? 1) && !sim.done) s = sim.step();
    const stored = run.rows[at], same = stored[C.state] === s.frame.track.state && stored[C.detected] === !!s.frame.detection && Math.abs((stored[C.truth_u] ?? 0) - (s.extras.reference.u ?? 0)) < 1e-3;
    setCheck(same ? `IDENTICAL at frame ${s.frame.seq}: re-simulated state ${s.frame.track.state}, reason ${s.frame.cgt?.reason}` : `DIFFERENT at frame ${s.frame.seq}`);
    const cv = canvas.current; if (!cv) return;
    const w = s.frame.camera.width, h = s.frame.camera.height, g = sim.engine.synth.gray, ctx = cv.getContext("2d")!;
    cv.width = w; cv.height = h; const img = ctx.createImageData(w, h);
    for (let i = 0, j = 0; i < g.length; i++, j += 4) { img.data[j] = img.data[j + 1] = img.data[j + 2] = g[i]; img.data[j + 3] = 255; }
    ctx.putImageData(img, 0, 0); ctx.lineWidth = 1.5;
    if (s.frame.truth.visible) { ctx.strokeStyle = "#b388ff"; ctx.beginPath(); ctx.arc(s.frame.truth.u, s.frame.truth.v, 12, 0, 7); ctx.stroke(); }
    if (s.frame.detection) { const d = s.frame.detection; ctx.strokeStyle = "#00ff88"; ctx.strokeRect(d.u - 7, d.v - 7, 14, 14); }
    if (s.extras.estimated_x !== null && s.frame.cgt?.ellipse99_px) { ctx.strokeStyle = "#ffb020"; ctx.beginPath(); ctx.ellipse(s.extras.estimated_x, s.extras.estimated_y!, Math.min(900, s.frame.cgt.ellipse99_px.az), Math.min(900, s.frame.cgt.ellipse99_px.el), 0, 0, 7); ctx.stroke(); }
  };
  return (
    <HudPanel as="div" dense className="space-y-2">
      <div className="font-mono text-xs text-slate-200">{run.cell_id} · seed {run.seed} · arm <b>{armName(run.arm)}</b> · run {id}</div>
      <div className="flex flex-wrap gap-3 font-mono text-[11px]">
        {ROWS.map(r => <span key={r}>{r}: <b>{evaluation.rows[r]}</b> · {evaluation.feasibility[r]} · {evaluation.classification[r]}</span>)}
      </div>
      {f ? <div className="text-xs text-amber-200">First failure: {f.row} — {f.cause} at frame {f.frame} (t = {f.t} s). Envelope: {evaluation.envelope_reasons[f.row]}</div> : <div className="text-xs text-slate-400">No failure in this run.</div>}
      <Timeline run={run} focus={f?.frame ?? -1} />
      <div className="flex items-center gap-2"><ControlButton size="sm" variant="primary" onClick={resimulate}>Re-simulate to failure frame</ControlButton><span className="font-mono text-[11px] text-slate-300">{check}</span></div>
      <HudFrame className="w-full max-w-[640px]" tone="cyan"><canvas ref={canvas} className="block w-full rounded border border-white/10 bg-black" /></HudFrame>
      <div className="overflow-x-auto rounded border border-white/[0.06]">
        <table className="text-[10px] font-mono tabular-nums text-slate-300">
          <thead className="bg-white/[0.035]"><tr>{["seq", "t", "state", "reason", "decision", "truth_u", "truth_v", "truth_err_px", "det_u", "det_v", "est_u", "est_v", "sigma_px", "ellipse99_px", "nis", "consistency", "r_hat_px", "q_scale", "search_mode", "cmd_az_deg_s", "cmd_el_deg_s", "occluded"].map(h => <th key={h} className="px-1 text-left text-slate-500">{h}</th>)}</tr></thead>
          <tbody>{window.map((r: J) => <tr key={r[C.seq]} className={r[C.seq] === f?.frame ? "bg-red-500/20" : "border-t border-white/[0.04]"}>{["seq", "t", "state", "reason", "decision", "truth_u", "truth_v", "truth_err_px", "det_u", "det_v", "est_u", "est_v", "sigma_px", "ellipse99_px", "nis", "consistency", "r_hat_px", "q_scale", "search_mode", "cmd_az_deg_s", "cmd_el_deg_s", "occluded"].map(h => <td key={h} className="px-1">{String(r[C[h]] ?? "—")}</td>)}</tr>)}</tbody>
        </table>
      </div>
    </HudPanel>
  );
}

export default function DarkHorseEvidenceWorkspace() {
  const [list, setList] = useState<J[]>([]);
  const [name, setName] = useState<string>("");
  const [summary, setSummary] = useState<J[] | null>(null);
  const [failures, setFailures] = useState<J[]>([]);
  const [filter, setFilter] = useState({ arm: "", stratum: "", cls: "" });
  const [selected, setSelected] = useState<string | null>(null);
  const [verify, setVerify] = useState<J | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [bundled, setBundled] = useState<Set<string>>(new Set());   // hosted static: run ids whose per-frame log is bundled
  const [replayableOnly, setReplayableOnly] = useState(hostedStatic);
  useEffect(() => { get("/api/darkhorse/campaigns").then(j => { setList(j.campaigns); const c = [...j.campaigns].reverse().find((x: J) => x.seed_set === "confirm" && (!hostedStatic || x.static_runs_bundled)) ?? j.campaigns.at(-1); if (c) setName(c.name); }).catch(e => setError(hostedStatic ? `static evidence (/evidence): ${e.message}` : `backend ${API}: ${e.message}`)); }, []);
  useEffect(() => { if (!hostedStatic) return; fetch("/evidence/manifest.json").then(r => r.json()).then(m => setBundled(new Set(Object.keys(m.files ?? {}).map(k => k.match(/^(.+)\/runs\/(\w+)\.json$/)).filter((m): m is RegExpMatchArray => !!m).map(m => `${m[1]}/${m[2]}`)))).catch(() => {}); }, []);
  useEffect(() => { if (!name) return; setSummary(null); setSelected(null); setVerify(null);
    get(`/api/darkhorse/campaigns/${name}/summary`).then(setSummary).catch(e => setError(hostedStatic && e?.status === 404 ? `${name}: this campaign is not bundled on the hosted site (it needs the local backend)` : e.message));
    get(`/api/darkhorse/campaigns/${name}/failures`).then(setFailures).catch(() => setFailures([])); }, [name]);
  const agg = useMemo(() => (summary ? aggregate(summary) : []), [summary]);
  const shown = failures.filter(f => (!filter.arm || f.arm === filter.arm) && (!filter.stratum || f.cell_id.startsWith(filter.stratum + "/")) && (!filter.cls || f.classification === filter.cls) && (!hostedStatic || !replayableOnly || bundled.has(`${name}/${f.run_id}`))).slice(0, 300);
  const plan = list.find(c => c.name === name);
  const bundledNote = `Replay of this run needs the local backend — ${plan?.static_runs_bundled ?? 0} of ${plan?.static_failures_total ?? failures.length} failure runs are bundled on the hosted site (2 per arm × failure class)`;
  const verifyNow = () => {
    setBusy(true);
    // hosted static: no recompute (it needs every per-run log); show the stored verify.json instead
    (hostedStatic ? get(`/api/darkhorse/campaigns/${name}/verify`).catch(() => ({ stored_missing: true })) : fetch(`${API}/api/darkhorse/campaigns/${name}/verify`, { method: "POST" }).then(r => r.json())).then(setVerify).finally(() => setBusy(false));
  };
  return (
    <div data-tour="mc-evidence" className="relative z-10 mx-auto max-w-[1600px] space-y-4 px-4 py-4 text-slate-200 sm:px-6">
      {error && <div className="rounded border border-warn-amber/30 bg-warn-amber/8 px-3 py-2 text-xs text-amber-300">{error}</div>}
      <HudPanel as="div" dense className="space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <span className="font-mono text-[10px] tracking-[0.18em] text-star-white/40">CAMPAIGN</span>
        {hostedStatic && <Chip tone="info">HOSTED STATIC EVIDENCE</Chip>}
        <select className="rounded border border-white/15 bg-black/70 px-1.5 py-1 text-xs transition-colors hover:border-cyan-300/40 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-cyan-300/70" value={name} onChange={e => setName(e.target.value)}>{list.map(c => <option key={c.name} value={c.name}>{c.name} · {c.seed_set} · {c.runs} runs · {c.engine}</option>)}</select>
        <ControlButton size="sm" variant="primary" loading={busy} onClick={verifyNow} title={hostedStatic ? "Hosted site: shows the stored verification (recompute needs the local backend with all per-run logs)" : undefined}>Recompute &amp; verify</ControlButton>
        {verify && hostedStatic && <span className="font-mono text-[10px] tracking-[0.12em] text-signal-gold/85">STORED VERIFICATION — recompute needs the local backend with all per-run logs{verify.verified_utc ? ` · ${verify.verified_utc}` : ""}</span>}
        {verify && (verify.stored_missing ? <span className="font-mono text-xs text-amber-300">no stored verification is bundled for this campaign</span>
          : <span className={`font-mono text-xs ${verify.verified ? "text-emerald-300" : "text-red-300"}`}>{verify.verified ? `VERIFIED: ${verify.runs_checked} raw logs, 0 differences` : `${verify.differences.length} differences: ${verify.differences.slice(0, 3).join("; ")}`}</span>)}
      </div>
      {plan && <div className="text-[11px] text-slate-400">Pre-registered success rules (written to plan.json before the first run): {Object.entries<string>(plan.success_rules).map(([k, v]) => `${k}: ${v}`).join(" · ")}. Intervals are 95 % Clopper–Pearson.</div>}
      </HudPanel>
      <HudPanel as="div" dense className="overflow-x-auto">
      <table className="w-full min-w-[860px] text-left text-xs [&_td]:py-1 [&_td]:pr-2 [&_th]:py-1.5 [&_th]:pr-2">
        <thead className={TABLE_HEAD}><tr><th>stratum</th><th>arm</th><th>runs</th><th>overall PASS</th>{ROWS.map(r => <th key={r}>{r.replace("PS-", "")}</th>)}<th>TV lock % (avg of cell medians)</th><th>wrong-target / pointing locks</th><th>contradictions</th></tr></thead>
        <tbody>{agg.map(g => (
          <tr key={g.stratum + g.arm} className={`${TABLE_ROW} font-mono tabular-nums`}>
            <td>{g.stratum}</td><td>{armName(g.arm)}</td><td>{g.runs}</td><td>{pct(g.pass / g.runs)}</td>
            {ROWS.map(r => <td key={r}>{g.rows[r][1] ? `${pct(g.rows[r][0] / g.rows[r][1])} (${g.rows[r][1]})` : "N/A"}</td>)}
            <td>{g.tv.length ? (g.tv.reduce((a: number, b: number) => a + b, 0) / g.tv.length).toFixed(0) : "—"}</td><td>{g.wrong} / {g.pointing}</td><td>{g.contradictions}</td>
          </tr>))}</tbody>
      </table>
      </HudPanel>
      <details className="console-panel overflow-x-auto p-3 transition-colors open:border-cyan-300/20">
        <summary className="cursor-pointer text-xs text-slate-300">Per-cell paired deltas (arm − baseline, mean over seeds, 95 % bootstrap interval)</summary>
        <table className="mt-2 w-full text-left text-[11px] font-mono tabular-nums [&_td]:py-0.5 [&_td]:pr-2">
          <thead className={TABLE_HEAD}><tr><th>cell</th><th>comparison</th><th>overall pass Δ</th><th>TV lock Δ (pts)</th><th>max reacq Δ (s)</th><th>recovery after return Δ (s)</th><th>wrong-target locks Δ</th></tr></thead>
          <tbody>{summary?.flatMap(c => Object.entries<J>(c.paired).map(([k, d]) => (
            <tr key={c.cell_id + k} className="border-t border-white/5"><td>{c.cell_id}</td><td>{armName(k)}</td>
              <td>{d.overall_pass.mean === null ? "—" : `${(100 * d.overall_pass.mean).toFixed(0)}${ci(d.overall_pass)}`}</td>
              <td>{d.truth_verified_lock_retention_percent.mean === null ? "—" : `${d.truth_verified_lock_retention_percent.mean.toFixed(1)}${ci(d.truth_verified_lock_retention_percent, 1, 1)}`}</td>
              <td>{d.max_reacquisition_s.mean === null ? "—" : `${d.max_reacquisition_s.mean.toFixed(2)}${ci(d.max_reacquisition_s, 1, 2)}`}</td>
              <td>{d.max_recovery_after_return_s?.mean == null ? "—" : `${d.max_recovery_after_return_s.mean.toFixed(2)}${ci(d.max_recovery_after_return_s, 1, 2)}`}</td>
              <td>{d.wrong_target_lock_events?.mean == null ? "—" : `${d.wrong_target_lock_events.mean.toFixed(2)}${ci(d.wrong_target_lock_events, 1, 2)}`}</td></tr>)))}</tbody>
        </table>
      </details>
      <HudPanel as="div" dense className="flex flex-wrap items-center gap-2 text-xs">
        <span className="font-mono text-[10px] tracking-[0.18em] text-star-white/40">FAILURES ({failures.length})</span>
        <select className="bg-black border border-white/20 rounded px-1" value={filter.arm} onChange={e => setFilter({ ...filter, arm: e.target.value })}><option value="">all arms</option>{[...new Set(failures.map(f => f.arm))].map(a => <option key={a} value={a}>{armName(a)}</option>)}</select>
        <select className="bg-black border border-white/20 rounded px-1" value={filter.stratum} onChange={e => setFilter({ ...filter, stratum: e.target.value })}><option value="">all strata</option>{[...new Set(failures.map(f => f.cell_id.split("/")[0]))].map(a => <option key={a}>{a}</option>)}</select>
        <select className="bg-black border border-white/20 rounded px-1" value={filter.cls} onChange={e => setFilter({ ...filter, cls: e.target.value })}><option value="">all classes</option>{["FEASIBILITY_FAIL", "IN_ENVELOPE_FAILURE", "ENVELOPE_CONTRADICTION"].map(a => <option key={a}>{a}</option>)}</select>
        {hostedStatic && <label className="flex items-center gap-1.5 font-mono text-[10px] tracking-[0.12em] text-star-white/60"><input type="checkbox" checked={replayableOnly} onChange={e => setReplayableOnly(e.target.checked)} /> show replayable only ({plan?.static_runs_bundled ?? bundled.size} bundled)</label>}
      </HudPanel>
      <div className="grid gap-4 lg:grid-cols-[minmax(320px,1fr)_2fr]">
        <HudPanel as="div" dense className="max-h-[560px] overflow-auto !p-1.5">
          <table className="w-full text-[11px] font-mono">
            <tbody>{shown.map(f => (
              <tr key={f.run_id} onClick={() => setSelected(f.run_id)} className={`cursor-pointer border-t border-white/5 transition-colors hover:bg-cyan-300/[0.05] ${selected === f.run_id ? "bg-cyan-300/10 shadow-[inset_2px_0_0_rgba(103,232,249,0.8)]" : ""}`}>
                <td className="px-1">{f.cell_id}</td><td>{f.seed}</td><td>{armName(f.arm)}</td><td>{f.row.replace("PS-", "")}</td><td>{f.cause}</td><td style={{ color: f.classification === "FEASIBILITY_FAIL" ? "#aaa" : "#ffb020" }}>{f.classification}</td>
                {hostedStatic && <td className="px-1 text-lock-green/80" title={bundled.has(`${name}/${f.run_id}`) ? "per-frame log bundled: replayable on the hosted site" : "replay needs the local backend"}>{bundled.has(`${name}/${f.run_id}`) ? "▶ replayable" : ""}</td>}
              </tr>))}</tbody>
          </table>
        </HudPanel>
        <div>{selected ? <Replay campaign={name} id={selected} bundledNote={bundledNote} /> : <div className="text-xs text-slate-400">Select a failure to replay it: stored per-frame log, first failing frame, feasibility label, and an in-browser re-simulation that must reproduce the stored frame.</div>}</div>
      </div>
    </div>
  );
}

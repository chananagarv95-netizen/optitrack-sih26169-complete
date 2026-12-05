import fs from 'fs';
// Regenerate docs/METHODOLOGY.md from data.ts:  node src/components/methodology/gen-md.mjs  (Node >= 23.6, type stripping)
import { fileURLToPath } from 'url';
const W = fileURLToPath(new URL('../../..', import.meta.url)).replace(/\/$/, '');
const d = await import(W + '/src/components/methodology/data.ts');
const esc = s => s.replace(/\|/g, '\\|');
const cl = cs => cs.map(c => `- **${c.l}** — ${c.t} _(${c.src})_`).join('\n');
const audit = [];
const add = (sec, cs) => cs.forEach(c => audit.push([sec, c]));
add('01 Problem', d.PS_REQUIREMENTS);
add('03 Why the Adaptive Tracker?', d.WHY_CLAIMS);
d.METHODS.forEach(m => add(`04 ${m.id}. ${m.title}`, m.claims));
d.TRACEABILITY.forEach(t => add(`05 ${t.feature}`, [t.observation, t.benefit]));
d.BENCHMARK.forEach(b => add(`07 ${b.title}`, b.claims));
add('08 Limitations', d.LIMITATIONS);
const counts = {}; audit.forEach(([, c]) => (counts[c.l] = (counts[c.l] || 0) + 1));

let md = `# OptiTrack Methodology (SIH26169)

Mirror of the web page **/research** (nav label "Methodology"). Page source: \`src/app/research/page.tsx\`; content and every labelled claim: \`src/components/methodology/data.ts\` (this file is generated from it by \`node src/components/methodology/gen-md.mjs\`). Related pages: /guide, /benchmark, /dashboard.

**Claim labels.** MEASURED = observed on this software or on the physical rig · CALCULATED = derived by a stated formula · SIMULATED = closed-loop runs of the virtual system · SOURCE-REPORTED = read from the named source (PS text, code constant or report) · UNKNOWN = open item (planned measurement or verification).

**Source roots.** \`web:\` = DARKHORSE-TIER1-IMPL/optitrack-web · \`hw:\` = OPTITRACK-REAL-CAMERA-IMPL/software · \`research:\` = DARKHORSE-RESEARCH-2026-09-29 (all under ~/SIH-Optical-Tracking-Phase1).

Tracker performance numbers come from closed-loop runs of the virtual system on the PS profile unless labelled MEASURED. Rig rows come from the cardboard backup gimbal with a phone camera; closed-loop tracking now also runs live on the final 3D-printed gimbal (ESP32 firmware, phone camera at 30 fps).

## 01 Problem

A free-space optical link is carried by a very narrow beam, so before fine pointing can take over, a coarse stage must keep the remote terminal inside the camera field of view. SIH26169 asks for that stage in software: observe the scene, acquire and detect the beacon, estimate its position, and continuously re-point a virtual pan-tilt camera, under noise, jitter, atmosphere and platform motion.

The software must also run as a standalone application, generate its own performance log, and for **Benchmark Performance-2** bypass its PTZ camera and take the evaluators' MP4 files as input to the same coarse pointing system. OptiTrack keeps both paths on one loop: the virtual camera and MP4 files for the PS benchmarks, and a real phone camera driving an ESP32 pan/tilt rig to show the same tracker on hardware.

**What the PS requires**

${cl(d.PS_REQUIREMENTS)}

## 02 Architecture

\`\`\`
INPUT: PHONE USB (UVC / scrcpy)  |  BENCHMARK VIDEO / MP4 (PTZ bypassed, PTS kept)
  -> FRAME INGESTION        (FramePacket / MP4 PTS, one stream)            PARALLEL SERVICES
  -> DETECTION              (sigma-clip, components, centroid)             - FEASIBILITY  (envelope.ts)
  -> PHYSICAL PLAUSIBILITY  (rate x dt + jitter bound)                     - EVIDENCE     (raw logs, verify)
  -> NIS / GATE             (joint chi2(2), pre-decision)                  - REPLAY       (deterministic)
  -> ADAPTIVE KF            (CV Kalman, R-hat, bounded Q)                  - CALIBRATION  (px/deg, gain, backlash)
  -> UNCERTAINTY            (99 % ellipse, NIS band)                       - TELEMETRY    (state, NIS, sigma)
  -> TRACK / PREDICT / LOST (estimate lock, reason codes)
  -> SEARCH / REACQ         (hold, warm / cold, spiral)
  -> CONTROL                (PID + feed-forward, limits)
  -> ESP32                  (serial, HOLD / SAFE_STOP)
  -> PAN / TILT             (servos)  --- camera moves with the gimbal ---> back to INPUT (phone path)
\`\`\`

One loop runs per frame. Frames arrive from the phone over USB or from a benchmark MP4 (the simulation renders into the same boundary), pass the detector, then two gates before the Kalman update: is the candidate physically possible, and is it statistically consistent with the prediction? The state machine decides lock on the estimate, the search supervisor handles loss, and the controller turns the error into pan/tilt commands that the ESP32 executes. With the phone on the gimbal the loop is closed physically; on an MP4 the camera cannot move, so commands are advisory and lock is persistent measurement association. The parallel services read the loop without being part of the decision chain, except calibration, which converts between pixels, real degrees and servo degrees.

Three explicit switches, recorded in every run: **tracker** baseline (default, unchanged) or adaptive; **search** spiral (default), hybrid / lawnmower / auto (experimental), hold; **run mode** SIMULATION, RECORDED, PHONE_USB, MAC_WEBCAM (explicit only), REAL_HARDWARE (only with a serial port that answered HELLO).

## 03 Why the Adaptive Tracker?

- **Baseline:** ${d.BASELINE_CHAIN.join(' -> ')}
- **Adaptive Tracker:** ${d.DARKHORSE_CHAIN.map(s => `${s.step} (${s.where})`).join(' -> ')}

The baseline trusts every detection that passes one per-axis gate and declares lock after a frame count. The Adaptive Tracker separates *could this be the beacon?* from *does it agree with the estimate?*, lets the measurement noise follow observed jitter, locks on the estimate with its uncertainty, keeps the posterior through short losses, labels which PS thresholds are reachable, and leaves a replayable record. The baseline stays selectable and unchanged.

${cl(d.WHY_CLAIMS)}

## 04 Method A-V

`;
for (const m of d.METHODS) {
  md += `### ${m.id}. ${m.title}${m.status ? ` — ${m.status.join('; ')}` : ''}\n\n${m.body.join('\n\n')}\n\n${cl(m.claims)}\n\nCode: ${m.impl.map(i => '`' + i + '`').join(', ')}\n\n`;
}
md += `## 05 Why these features exist\n\nEach feature traces from a preserved research observation to the engineering problem, the code, the measured effect and its verification status. A feature with no measured benefit is reported as such.\n\n| Feature | Research observation | Engineering problem | OptiTrack implementation | Measurable benefit | Verification status |\n|---|---|---|---|---|---|\n`;
for (const t of d.TRACEABILITY) md += `| ${esc(t.feature)} | ${esc(t.observation.t)} **[${t.observation.l}]** | ${esc(t.problem)} | ${esc(t.implementation)} | ${esc(t.benefit.t)} **[${t.benefit.l}]** | ${esc(t.verification)} |\n`;
md += `\n## 06 Design-space review\n\nWhat public SIH26169 implementations were observed to do, next to the approach OptiTrack took. Not a ranking; no scores are compared (metric definitions and geometry differ). Observations are SOURCE-REPORTED from research:COMPETITOR_VIDEO_INSIGHTS.md, research:_raw/INDEPENDENT_GITHUB_YT_FINDINGS.md and research:COMPETITOR_FEATURE_GAP_MATRIX.md (frames sampled every 10 s, shallow code reads), plus one visit to a public site on 2026-09-30. Per-source accounting: [COMPETITOR_FEATURE_ACCOUNTING.md](COMPETITOR_FEATURE_ACCOUNTING.md).\n\n| Feature | Observed in public implementations | OptiTrack approach |\n|---|---|---|\n`;
for (const x of d.DESIGN_SPACE) md += `| ${esc(x.feature)} | ${esc(x.observed)} | ${esc(x.approach)} |\n`;
md += `\n## 07 Benchmarking\n\n`;
for (const b of d.BENCHMARK) md += `### ${b.title} — ${b.status}\n\n${b.body}${b.href ? ` See ${b.href}.` : ''}\n\n${b.claims.length ? cl(b.claims) + '\n\n' : ''}`;
md += `## 08 Limitations\n\n${cl(d.LIMITATIONS)}\n\n`;
md += `## Claim audit\n\nEvery quantitative statement on the page is a labelled claim with its source; the page body text carries no unlabelled numbers except confidence levels (99 %, 95 %) that are defined by a labelled claim. Each claim below was checked against its source on 2026-09-30.\n\n**Totals:** ${audit.length} claims — ${Object.entries(counts).map(([k, v]) => `${k} ${v}`).join(' · ')}.\n\n**Corrections made during the audit:** numbers moved out of body text into labelled claims (success rules, planner pitch/speed, pointing-lock counts, the USB-drop observation); "16 vs 4" restated as pointing-lock *events* (the source counts events in 7 runs); the baseline NIS gate split from the CALCULATED chi-square quantile (it is a configured constant); the Q decay restated as a factor toward 1 (its per-frame schedule is not asserted); multi-beacon support stated as not implemented (PS row 8 PARTIAL); ellipse coverage calibration labelled UNKNOWN (planned, not produced); warm/posterior search reported with no measured benefit.\n\n| # | Section | Claim | Source | Label |\n|---|---|---|---|---|\n`;
audit.forEach(([sec, c], i) => (md += `| ${i + 1} | ${esc(sec)} | ${esc(c.t)} | ${esc(c.src)} | ${c.l} |\n`));
fs.writeFileSync(W + '/docs/METHODOLOGY.md', md);
console.log('claims', audit.length, counts);

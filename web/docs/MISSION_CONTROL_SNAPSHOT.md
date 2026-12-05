# Mission Control surface snapshot (/dashboard)

Taken BEFORE the final productization pass (visual polish + Darkhorse state card +
PS feasibility view + Demo mode). Purpose: prove the pass removed/renamed/disabled
nothing. GimbalBridgeWorkspace is owned by another agent and is listed only for
the dashboard routing that mounts it.

## Dashboard shell — src/app/dashboard/page.tsx

Modes (id → label → selection):
- `live_camera` → "Real Camera" (hosted build: HostedTrackingWorkspace source=camera; local: LiveCameraWorkspace)
- `video` → "MP4" (hosted: HostedTrackingWorkspace source=video; local: LiveBackendConsole mode=video)
- `simulation` → "Synthetic" (hidden when NEXT_PUBLIC_FSOC_HOSTED=1; LiveBackendConsole mode=simulation)
- `browser` → "Browser simulation" (label "Simulation" when hosted; LocalMissionControlPage)
- `darkhorse_ab` → "CGT A/B" (DarkHorseABWorkspace)
- `evidence` → "Evidence" (DarkHorseEvidenceWorkspace)
- `gimbal` → "Gimbal (ESP32)" (GimbalBridgeWorkspace)

Default selection: hosted → `live_camera`; local → `video`.
Hash: `window.location.hash.startsWith("#gimbal")` → `gimbal` (on mount).
Query: `/dashboard?demo=1` (browser mode only, LocalMissionControlPage) → `controls.runDemo()` once on mount.
Mode bar: "MODE" caption, one ControlButton per mode (selected = primary/active), description text for the active mode (hosted non-gimbal shows the fixed hosted caption).
Keyboard shortcuts: none registered in owned files (the only `keydown` handler in the app is inside GimbalBridgeWorkspace, not owned).

### LocalMissionControlPage (browser mode)
Header chips: "SIMULATION — NOT HARDWARE VALIDATED", StateBadge, condition chips, IST clock. Alert banner (CRITICAL/HIGH/other).
Panels: 01 Synthetic Camera (CameraView), 03 Tracking State (LockQualityMeter, StateExplainer, CONDITIONS ASSERTED, LOCK THRESHOLD, COAST LIMIT), Loop Control (MissionControls), 04 Tracking Health, 05 Pointing Error Drivers, 06 Virtual Environment (WorldView), 07 Estimation and Gimbal Telemetry (TrackingStats), 08 Failure Injection, 09 Autonomous Failure / Recovery, AnalyticsDeck, Monte Carlo Validation Lab, Simulation Configuration, footer methodology link (/research).
- CameraView: checkboxes "candidates", "truth overlay"; legend swatches.
- MissionControls: "RUN DEMO SEQUENCE" / "STOP DEMO"; demo phase timeline (Search, Track, Vibration, Turbulence, Gust, Occluded, Reacquire, Glint, Steady, Done); "RUN"/"PAUSE"; "STEP" (disabled while running); "RESET"; TARGET TRAJECTORY buttons (one per trajectory in src/sim/target.ts).
- FailureInjectionPanel: sliders "Platform vibration", "Wind gust rate", "Atmospheric turbulence", "Sensor read noise"; toggles "Occlusion", "Solar glint", "Feed-forward"; action "Gust now".
- AutonomySupervisorPanel: "Run Recovery Demo" / "Stop Demo".
- AnalyticsDeck: window buttons 10/20/40/60 s; "FREEZE CHARTS"/"RESUME CHARTS"; "CLEAR HISTORY"; charts Tracking Error, Gimbal Response, Centroid — column (u), Centroid — row (v), Tracking Health (+ StateDisturbanceTimeline); TimeSeriesChart legend series toggle buttons.
- ValidationLabPanel: "Run Trials" / "Stop (n/N)".
- SimConfigPanel: collapsible group buttons (one per config group).

### LiveBackendConsole (local `simulation` and `video` modes)
PS compliance details; 01 Scenario Configuration: preset buttons ("PS26169 profile", "1 · Clean tracking", "2 · Noisy tracking", ...); fields: Scene profile, Scene width/height, Motion, Duration, Image noise, Second noise stage/level, Atmosphere, Preprocessing, Tracker policy, Search (CGT), Detector smear tolerance, Jitter, Gimbal rate, FOV X/Y, Seed, Execution, Camera width/height, Camera update rate, Target shape/size, Initial target location, Target scene X/Y, Target start az/el, Max pan/tilt speed, Pan/Tilt acceleration, Platform motion (+px/frame), Platform vibration, Atmospheric turbulence, Wind gust, Glint distractor, Occlusion start/length, Advisory pan/tilt rate and acceleration, Angular scale X/Y, Beacon size, ML verifier mode, Video target profile. Buttons "Create & start run", "Stop" (danger), "Validate". External Video (MP4): file input "MP4 file", "Upload & analyze". Reference JSON input + "Score references". "Run history" select. Panels Live Tracking, Performance, Run Lifecycle, Tracking Health; VideoTrackingWorkspace (checkboxes trail / candidates, "Play"/"Pause", "First frame", "Playback frame" scrubber).

### LiveCameraWorkspace (local `live_camera`)
"Find cameras", "Live camera device" select, "Live target profile" select (Green laser, Grayscale beacon (reference)), "Start camera", "Stop camera"; Camera preview / Tracked camera preview canvases.

### HostedTrackingWorkspace (hosted `live_camera` / `video`)
Status chips (state, profile, LIVE CAMERA / CAMERA CONNECTED|IDLE / REAL-TIME SOURCE, or REAL VIDEO TRACKING / MP4 SOURCE / PTZ BYPASSED). Controls: "Hosted video file" (video), "Camera device" select (camera), "Hosted target profile" select (5 options), "Tracking processing" select (On-device / Vercel server), "Start my camera"/"Analyze recording" (Opening…), "Stop", "Centroid trail", "Candidate boxes (debug)". Panels: source + tracked canvases, CENTROID, VIRTUAL ENVIRONMENT (CodexSceneMount, telemetryMode, boresight perspective), Boresight X/Y history sparks, 12 metric tiles, "Download JSON", "Download CSV". Safety: profile change stops capture and clears results; 120 s / 6000-row demonstration limit; one-frame analysis queue.

### DarkHorseABWorkspace (`darkhorse_ab`)
Controls: "compare" select (tracker (baseline vs CGT) / search (spiral vs planner)), "planner" select (search compare only: lawnmower, centred, greedy), "Run"/"Pause", "Reset", "Occlude 1 s", "Occlude 3 s", jitter range 0–20 px/frame (live), "motion" select (linear, circular, figure8, random), "seed" number, "show truth (debug)" checkbox, t readout.
Per arm: state chip, camera canvas, reason/decision/NIS/window mean/R̂/whiteness/P(in FOV)/gate/ellipse/search lines, screen map canvas, planner/search lines, search feasibility (DERIVED), window-mean NIS spark with 95 % band, 6 MEASURED tiles (acquisition, lock (state), lock (truth-verified), max err while TRACKING, true detections accepted, max reacquisition · wrong-target locks).
PS FEASIBILITY · DERIVED table (row | label | reason) from POST /api/darkhorse/envelope, envelope error line, legend.
Semantics: select changes pause the run; Reset pauses + rebuilds; jitter applied live.

### DarkHorseEvidenceWorkspace (`evidence`)
"CAMPAIGN" select, "Recompute & verify" (loading), verify result line, pre-registered success rules, stratum×arm table, "Per-cell paired deltas" details, FAILURES filters (all arms / all strata / all classes), failure list rows (click to select), Replay: "Re-simulate to failure frame", timeline SVG, canvas, per-frame table window.

### GimbalBridgeWorkspace (`gimbal`) — not owned; mounted unchanged.

---

## AFTER (re-checked against the edited code)

AFTER: identical — every mode id, label, default selection (hosted → `live_camera`, local → `video`), the `#gimbal` hash, `?demo=1`, and every control/label/aria-label/data-testid listed above is still present with the same handler and semantics (checked by grep of each label in the edited files). No keyboard shortcuts existed in owned files and none were added. Safety behaviour (profile-change stop, 120 s / 6000-row limit, one-frame queue, Reset/select-change pausing the A/B run, live jitter) is untouched.

Differences (visual only, or ADDED):
- Mode bar is grouped LIVE (Real Camera, Gimbal (ESP32)) / RECORDED (MP4, **added** "PS Benchmark ↗" link to /benchmark) / SIMULATION (Synthetic — still hidden when hosted, Browser simulation/"Simulation", CGT A/B, **added** Demo) / EVIDENCE (Evidence). Button order changed by grouping; the "MODE" description line is kept below the groups.
- **Added** mode `demo` → "Demo" (src/components/demo/DemoWorkspace.tsx): START DEMO, Pause/Resume, Restart, Hide captions; 12 captioned steps on one CGT arm of the A/B engine, seed 1001.
- **Added** `/dashboard?mode=<id>` (e.g. `?mode=demo`), read from `window.location` in the same effect as the `#gimbal` hash (hash wins; `simulation` ignored when hosted).
- CGT A/B: toolbar in a console panel with a SIMULATION chip (Occlude buttons use the `warn` skin); each arm is a card with the **added** DarkhorseStateCard; HelpTips on NIS, uncertainty, search, coverage, feasibility, lock, reacquisition. The PS feasibility table is now REQUIREMENT | MEASURED / SIMULATED (both arms) | STATUS (per arm: PASS / FAIL / PENDING / NOT VERIFIED / INFEASIBLE UNDER ASSUMPTIONS) | EVIDENCE (the same envelope label + reason as before); PS-18 and PS-20 show NOT VERIFIED (not measured in this view). Envelope error line and legend kept.
- Evidence: panel chrome, SIMULATED CAMPAIGN chip, horizontal scroll for wide tables. Same controls.
- Hosted Real Camera / MP4: console panels, telemetry tiles (same 12 metrics and labels) with HelpTips on FPS, latency, lock; running dot. CodexSceneMount usage unchanged.
- Browser simulation: HelpTips on Tracking State, LOCK THRESHOLD, COAST LIMIT.
- Untouched: LiveBackendConsole, LiveCameraWorkspace, VideoTrackingWorkspace, MissionControls, FailureInjectionPanel, AutonomySupervisorPanel, CameraView, AnalyticsDeck, ValidationLabPanel, SimConfigPanel, mission-view/*, three/*.

---

## VISUAL PASS AFTER (NASA-Eyes console pass, re-checked against the edited code)

VISUAL PASS AFTER: identical — every mode id and label ("Real Camera", "MP4", "Synthetic" (hidden when hosted), "Browser simulation"/"Simulation", "CGT A/B", "Demo", "Evidence", "Gimbal (ESP32)", "PS Benchmark ↗"), the default selection, `#gimbal` hash, `?mode=`, `?demo=1`, the "MODE" caption + description, every control/label/aria-label/data-testid listed above (gimbal-state, gimbal-link, gimbal-health, gimbal-assistant, active-profile, centroid-x/y, frame-readout), the Gimbal keyboard shortcuts (c t g space x b s h r), E-STOP, and all Benchmark buttons (RUN, REPLAY, COMPARE, JSON, CSV, PLAY, PAUSE, STEP FRAME, RESET, RESTART ANALYSIS, Generate Report (Markdown + JSON), Per-frame CSV, REPLAY this video, SHOW CONTROLS) and the runner status text `<STATUS> · <i>/<n> FRAMES ANALYSED · …` are present with the same handlers (grep-verified). Component identity is preserved: local MP4 ↔ Synthetic still share one LiveBackendConsole instance; hosted Real Camera ↔ MP4 still remount. The CGT A/B / Evidence strings matched by scripts/fsoc-darkhorse-ui-check.mjs are unchanged (no text-transform added over them), no select / number input / `tr.cursor-pointer` / canvas was added ahead of the ones the script queries.

Differences (visual only, or ADDED):
- Shell: glass navbar with hairline, animated active-route pill (framer `layoutId`), ScanLine; mode bar with group labels + status dots and a sliding active indicator (`layoutId`); a status line under the mode bar (reality chip REAL CAMERA / RECORDED / SIMULATION / SIMULATED CAMPAIGN / HARDWARE RIG, SOURCE label, then the unchanged MODE description); workspace enter transition (fade/slide 0.28 s, enter-only so the outgoing workspace still unmounts at once; reduced motion respected via MotionConfig).
- Panels are HudPanel corner-bracket frames; canvases / MJPEG imgs / benchmark video wrapped in HudFrame (CSS corner brackets + edge FOV ticks, drawn over the media, pointer-events none; nothing drawn on the canvases changed). State chips use StatusDot pulses (TRACK green, DEGRADED/REACQUIRE amber, LOST/SAFE_STOP red). DarkhorseStateCard is an instrument readout. PS feasibility / Evidence / Benchmark tables use one instrument-table style with dot status chips. Gimbal health strip is a compact instrument bar; E-STOP is larger with a red glow ring (same ControlButton, same variant, same position).
- Benchmark Lab: 6-step flow is an animated stepper (active step highlight via `layoutId`, done bars); library cards are mission cards with stored-lock meters (same numbers as the text line); validation table scrolls horizontally on narrow screens; long hashes wrap (no 375 px page overflow).
- **Added** data-tour anchors: mc-modebar, mc-workspace, mc-state-card, mc-gimbal, mc-evidence, bench-library, bench-runner, bench-compliance, bench-report.
- **Added (hosted static build only, `NEXT_PUBLIC_FSOC_HOSTED=1` and no `NEXT_PUBLIC_FSOC_API`)**: Evidence reads public/evidence (campaigns/summary/failures/runs), shows a HOSTED STATIC EVIDENCE chip, a "show replayable only" checkbox (default on) and a "▶ replayable" column for bundled runs, an honest note for non-bundled runs, and "Recompute & verify" shows the stored verify.json labelled STORED VERIFICATION (no POST). CGT A/B never POSTs the envelope there (ENVELOPE: LOCAL BACKEND ONLY chip; evaluator thresholds). Local behaviour is unchanged.
- Untouched: LiveBackendConsole, LiveCameraWorkspace, VideoTrackingWorkspace, MissionControls, FailureInjectionPanel, AutonomySupervisorPanel, CameraView, AnalyticsDeck internals, ValidationLabPanel, SimConfigPanel, mission-view/*, three/*.

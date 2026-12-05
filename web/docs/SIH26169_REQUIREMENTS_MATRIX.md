# SIH26169 requirements matrix (re-verified)

**Problem statement:** SIH 2026 PS **SIH26169** (ISRO, Software): "Development of an AI-Based Virtual Camera Tracking System for Coarse Alignment of Mobile Free Space Optical Communication (FSOC) Terminals".

**Source of truth:** `docs/audit/ps26169-20260924T192532Z-f310d486/official.txt` (145 lines). Line references below (`L..`) point into that file. Every requirement is quoted from it verbatim, including its original row numbering (21, 2, 3, 4, 5 for the disturbance rows).

**Date:** 2026-10-01. **Scope:** documentation only. No code, configuration, visuals, CAD or firmware were changed.

**Prior matrix:** `docs/PS26169_COMPLIANCE_MATRIX.{json,md}`, `PS26169_GAP_ANALYSIS.md`, `SIH26169_TRACEABILITY.md`, `PS26169_TEST_PLAN.md` and `PS26169_TEST_CASES.json` were used as leads only. Each claim was re-checked against the code and tests. Rows where this audit disagrees with the old matrix are marked **(changed)**.

**Hardware:** the phone, ESP32 and gimbal rig are **not required** by this Software-category PS. They are mentioned only as context.

## Status vocabulary

Each row has exactly one status. When several apply, the first one in this list wins.

| Status | Meaning |
|---|---|
| **MISSING** | Not implemented. |
| **EXPERIMENTAL** | Code exists, but it is off in the default path or not promoted. |
| **UNVERIFIED** | Implemented, but never exercised on the medium the PS names (for example evaluator MP4s), so the outcome is unknown. |
| **PARTIAL** | Implemented, but with a documented gap against the PS wording, or the threshold is met in only part of the measured population. |
| **SIMULATED** | Met, but the only supporting evidence comes from the simulation engine. Used where the evaluators will judge it on other evidence. |
| **IMPLEMENTED** | Code is present and reachable in the PS path, and a named automated check exercises it. A pass/fail threshold is not implied for performance rows. |

## Two builds (read first)

| Build | What it provides | Where |
|---|---|---|
| **Local** (launcher + Fastify backend on 127.0.0.1:4010) | Full PS profile `PS26169_COMPLIANCE`, configurable from the GUI (**Synthetic** tab) and from the JSON API. MP4 analysis via ffmpeg. Automatic JSON/CSV/NDJSON reports. | `packaging/optitrack-launch.mjs`, `src/backend/*`, `src/components/mission/LiveBackendConsole.tsx` |
| **Hosted** (https://optitrack-red-demo.vercel.app) | **No configurable PS Synthetic mode.** It is filtered out by `src/app/dashboard/page.tsx` (`visible = MODES.filter(([id]) => !hosted \|\| id !== "simulation")`). What remains: Real Camera, MP4, **CGT A/B** (PS profile, but only motion/seed/jitter/occlusion controls), Browser simulation, Demo, Evidence, Gimbal, and the **Benchmark Lab** at `/benchmark`. | `src/app/dashboard/page.tsx`, `src/components/mission/DarkHorseABWorkspace.tsx`, `src/components/benchmark/*` |

The hosted **Browser simulation** constructs `new TrackingEngine()` with no options (`src/hooks/useTrackingSim.ts`). It therefore runs the non-PS defaults from `src/sim/config.ts`: `SENSOR` 384×288 px, 6°×4.5° FOV, and `GIMBAL.maxRate` 22 °/s.

## Checks executed for this audit (2026-10-01)

Outputs went to the session scratchpad and are **not** kept in the repository.

| Command | Result | Notes |
|---|---|---|
| `node scripts/fsoc-darkhorse-check.mjs` | **48 passed, 0 failed** (~120 s) | In-process against `.backend/` (compiled 2026-09-30 17:37). The only newer source file is `src/sim/config.ts`. Its exported SENSOR/TRACK/CGT/SIM/SCAN constants were compared with the compiled module: 0 differences. No rebuild was done. |
| `FSOC_PHASE1A_EVIDENCE=<scratch> node scripts/fsoc-phase1a-check.mjs` | **9/9** | PS-profile contract tests. |
| `FSOC_PHASE1B_EVIDENCE=<scratch> node scripts/fsoc-phase1b-check.mjs` | **13/13** | Includes real workers, MP4 upload, scoring and restart. |
| `FSOC_TEST_URL=http://127.0.0.1:4061 node scripts/fsoc-ps-check.mjs` | **18/18** | Run against a temporary `node .backend/backend/server.js` (port 4061, `FSOC_RUNS_DIR` in the scratchpad, engine `fsoc-bb275df046c89a6f`), stopped afterwards. **Most of its checks use the legacy profile, not `PS26169_COMPLIANCE`, and many check only schema validation.** |
| `node scripts/fsoc-benchmark-check.mjs` | **5 passed, 0 failed** (37 PASS cells re-verified) | Reads `src/lib/benchmark/real-video-results.json`, `public/benchmark/*`. |
| `node node_modules/eslint/bin/eslint.js src` | **49 errors, 14 warnings**, in 16 files with errors | Read-only. |
| `curl` of hosted `/`, `/dashboard`, `/benchmark`, `/guide`, `/research` | all HTTP 200 | The hosted `/dashboard` HTML contains no "Synthetic" mode. |

**Not run:**
- `fsoc-phase1b-browser-check.mjs`, `fsoc-scout-check.mjs` (writes into `scout-output/`), `fsoc-ml-shadow-check.mjs`, `fsoc-regression-all.mjs`.
- The browser smoke, Scout and bench scripts. They live in a session scratch directory, not in the repo (handoff §7).
- `tsc`, `next build`.

A pre-existing backend on 127.0.0.1:4010 (pid 29015, uptime about 11.3 days, engine `fsoc-4c9cb2af10c17f64`) was **not** used, because it predates the current build.

## Summary

| Status | Count |
|---|---|
| IMPLEMENTED | 43 |
| PARTIAL | 25 |
| SIMULATED | 2 |
| EXPERIMENTAL | 1 |
| UNVERIFIED | 3 |
| MISSING | 3 |
| **Total rows** | **77** |

| Group | Rows | IMPL | PART | SIM | EXP | UNV | MISS |
|---|---|---|---|---|---|---|---|
| A. Coarse-alignment functions and objective | 5 | 5 | 0 | 0 | 0 | 0 | 0 |
| B. Camera parameters (rows 1–6) | 6 | 5 | 1 | 0 | 0 | 0 | 0 |
| C. Target parameters (rows 7–12) | 8 | 5 | 2 | 0 | 0 | 0 | 1 |
| D. Camera motion constraints (rows 13–15) | 3 | 2 | 1 | 0 | 0 | 0 | 0 |
| E. Performance specifications (rows 16–20) | 5 | 0 | 5 | 0 | 0 | 0 | 0 |
| F. Disturbances and noise (rows 21, 2, 3, 4, 5) | 5 | 2 | 3 | 0 | 0 | 0 | 0 |
| G. Expected-solution capabilities | 11 | 9 | 2 | 0 | 0 | 0 | 0 |
| H. AI | 1 | 0 | 0 | 0 | 1 | 0 | 0 |
| I. Deliverables | 6 | 1 | 3 | 0 | 0 | 0 | 2 |
| J. Performance log fields | 7 | 7 | 0 | 0 | 0 | 0 | 0 |
| K. Evaluation criteria | 20 | 7 | 8 | 2 | 0 | 3 | 0 |

---

## A. Coarse-alignment functions and functional objective (L21–L31)

| ID | Exact requirement | Current implementation | File / module | Status | How tested | Evidence | Still to do |
|---|---|---|---|---|---|---|---|
| A1 | "Observe the surrounding environment," | Pinhole virtual camera renders its FOV of the scene each frame. SCANNING state runs the spiral search (or the opt-in lawnmower/centred/greedy planner). | `src/sim/camera.ts`, `src/sim/imageSynth.ts`, `src/sim/scene.ts`, `src/sim/controller.ts` (`SpiralSearch`, `CoverageSearch`), `src/sim/searchSupervisor.ts`, `src/sim/searchPlanner.ts` | IMPLEMENTED | `fsoc-darkhorse-check.mjs` SEARCH tests; `fsoc-phase1b-check.mjs` "independent rectangular scene, sensor and horizontal/vertical FOV" | 48/48 and 13/13 today. Planner pass covers the screen in 11.4–17.1 s; spiral covers 49 % in 30 s (darkhorse-check SEARCH output). | Search coverage speed limits acquisition (see R16). |
| A2 | "Acquire and detect the remote terminal or beacon," | σ-clipped threshold, 8-connected components, shape/PSF gates, then ACQUIRING → TRACKING dwell. | `src/sim/detector.ts`, `src/sim/stateMachine.ts`, `src/sim/perception.ts` | IMPLEMENTED | `fsoc-phase1a-check.mjs` "detector all integer sizes 5..20 …"; darkhorse-check RUNTIME closed loop | 9/9 today. Closed loop: "acquire -> TRACK -> loss -> … -> REACQUIRE -> TRACK" PASS. | Timing threshold: see R16. |
| A3 | "Estimate the position, and" | Per-axis constant-velocity Kalman on absolute bearing (baseline). CGT adds a joint NIS gate, adaptive R/Q and a consistency monitor. | `src/sim/estimator.ts`, `src/sim/config.ts` (`KALMAN`, `CGT`) | IMPLEMENTED | darkhorse-check T1-A tests | 48/48 today, e.g. "adaptive R converges to the jitter variance" (R̂ σ 5.58 px vs 5.77). | — |
| A4 | "Continuously adjust the pointing direction to maintain visibility." | PID with target-rate feed-forward and anti-windup, driving a rate/acceleration-limited virtual gimbal. | `src/sim/controller.ts` (`GimbalController`), `src/sim/actuator.ts`, `src/sim/engine.ts` | IMPLEMENTED | `fsoc-phase1b-check.mjs` "per-axis rate/acceleration limiting…"; `fsoc-ps-check.mjs` [13,14] | 13/13 and 18/18 today. | Continuity quality: see R18. |
| A5 | "Develop a software system that autonomously detects, identifies, and continuously tracks a designated moving target within a virtual scene by controlling a virtual camera viewport." | Closed loop on the PS scene. Single designated target; distractors (glint) are rejected by geometry/PSF gates. | `src/backend/sim-run.ts`, `src/sim/engine.ts` | IMPLEMENTED | `fsoc-phase1b-check.mjs` "real workers: rectangular PS …"; darkhorse-check "no false locks under a glint distractor" | Today: PASS. Glint false locks: baseline 0, CGT 0. | Functionally present. Meeting the PS thresholds is not shown (section E). |

## B. Camera parameters (rows 1–6, L34–L41)

| ID | Exact requirement | Current implementation | File / module | Status | How tested | Evidence | Still to do |
|---|---|---|---|---|---|---|---|
| R1 | "Screen Size (min.) 2000 x 2000 pixels — Optional: User-defined" | PS profile `scene.width_px/height_px`, integers 2000–16000, default 2000. Finite reference plane independent of the sensor; out-of-scene pixels are blank. **Legacy profile and Browser simulation have no finite screen.** | `src/backend/schema.ts` (`PS26169Schema.scene`), `src/sim/scene.ts` (`VirtualScene`), GUI `src/lib/fsoc-scout/scenario-form.ts` (`sceneW/sceneH`) | IMPLEMENTED | `fsoc-phase1a-check.mjs` "independent scene and sensor geometry"; `fsoc-phase1b-check.mjs` 3000×2200 / 2200×3500 / 2400×2100 scenes | 9/9 and 13/13 today. **Note:** `fsoc-ps-check.mjs` [1,3] sets the *camera raster* to 2000×2000 on the legacy profile (36.5 FPS today). That is not screen-size evidence. | Fix the ps-check row so it tests `scene` on the PS profile. Hosted GUI: scene fixed at 2000×2000 (CGT A/B only). |
| R2 | "Camera Type Monochrome, Focal Plane Array — Optional: Colour" | 8-bit grayscale raster (`camera_type: 'monochrome_fpa'` literal in the PS profile). Colour (RGB green-laser) is supported on the video path. | `src/sim/imageSynth.ts`, `src/backend/schema.ts`, `src/sim/green-laser.ts`, `src/backend/worker.ts` | IMPLEMENTED | `fsoc-phase1a-check.mjs` "versioned profile, defaults …"; `fsoc-phase1b-check.mjs` MP4 tests | Today: PASS. | — |
| R3 | "Camera Resolution 640 x 480 pixels — Optional: User-defined" | `resolution` default 640×480; width 128–2048, height 96–2048; must fit inside the scene. GUI `resW/resH`. | `src/backend/schema.ts`, `src/sim/camera.ts` | IMPLEMENTED | `fsoc-ps-check.mjs` [3] (default 640×480); phase1b independent sensor sizes (800×300, 320×720, 1280×240) | 18/18 and 13/13 today. | Browser simulation uses 384×288 (non-PS); label it as such or align it. |
| R4 | "Camera FOV User-defined — Default: 4° x 3°" | `fov_deg` default {4, 3}, 0.5–30° per axis, with independent focal lengths per axis. GUI `fovX/fovY`. | `src/backend/schema.ts`, `src/sim/camera.ts` | IMPLEMENTED | `fsoc-ps-check.mjs` [4]; phase1b FOV 8×2 / 2×9 / 12×1 | Today: PASS. | Browser simulation default is 6°×4.5° (`SENSOR`). For recorded video, `fov_deg` is an uncalibrated scale (`LiveBackendConsole.tsx`, default 1.2×0.67). |
| R5 | "Camera update Rate 30 Hz (min.)" | PS profile `fps` 30–60, default 30. Legacy profile allows 20–60. `realtime: true` paces the worker to source time. Browser simulation steps at 60 Hz. | `src/backend/schema.ts`, `src/backend/worker.ts` (`runSimulation` pacing), `src/hooks/useTrackingSim.ts` | PARTIAL | `fsoc-ps-check.mjs` [5] (default 30, accepts 60) — schema level only | 18/18 today. No test measures the delivered wall-clock frame cadence over a sustained realtime run. | Add a sustained (≥60 s) realtime cadence test that records inter-frame wall times (p50/p99). |
| R6 | "Initial Camera Position Centre of the Screen" | `camera_initial_position: 'scene_centre'` literal. Boresight az = el = 0 maps to the scene centre (`VirtualScene.cx/cy`). | `src/backend/schema.ts`, `src/sim/scene.ts`, `src/sim/engine.ts` | IMPLEMENTED | `fsoc-phase1a-check.mjs` "… actual pinhole FOV and centred camera"; `fsoc-ps-check.mjs` [6] (legacy engine az = el = 0) | Today: PASS. Worker reports `camera_initial_scene_px` per run. | — |

## C. Target parameters (rows 7–12, L42–L50)

| ID | Exact requirement | Current implementation | File / module | Status | How tested | Evidence | Still to do |
|---|---|---|---|---|---|---|---|
| R7 | "Target Type Beacon Spot" | Rendered intensity beacon (square/circle in the PS profile; Gaussian PSF in legacy). Background-subtracted weighted centroid. | `src/sim/imageSynth.ts`, `src/sim/detector.ts` | IMPLEMENTED | `fsoc-ps-check.mjs` [9,10]; phase1a renderer tests | Today: square 10 lights 100 px, circle 10 lights 78 px, square 20 lights 400 px. | — |
| R8a | "Number of Targets 1, mandatory" | `target.count: z.literal(1)`. One `SceneTarget`. | `src/backend/schema.ts`, `src/sim/scene.ts` | IMPLEMENTED | phase1a/1b PS runs | Today: PASS. Worker reports `target_count: 1`. | — |
| R8b | "multiple optional" | **Not implemented.** The schema accepts only count = 1, and the engine has one truth target. Confirmed: handoff §12, "Multiple simultaneous beacons are **not implemented**". | `src/backend/schema.ts`, `src/sim/engine.ts` | MISSING | — | Code inspection: `count: z.literal(1)`. | Optional. A second target needs a target list in `SceneTarget`/`ImageSynth` plus identity handling in the detector and estimator. |
| R9 | "Target Shape User-defined — Default: Square" | PS profile: `square` (default) or `circle`. Rectangle via `target.height_px` (API only). Legacy also has `gaussian`. No arbitrary user-defined shape. | `src/backend/schema.ts`, `src/sim/imageSynth.ts`, `src/sim/detector.ts` | PARTIAL | `fsoc-phase1a-check.mjs` "optional circle remains selectable …"; darkhorse-check STEP1 rectangle | Today: PASS. | Decide whether a fixed shape set satisfies "User-defined". If not, add a mask/bitmap shape. |
| R10 | "Target Size 5-20 x 5-20 pixels (user-defined) — Default: 10 x 10" | `size_px` integer 5–20, default 10. `height_px` 5–20 optional for an independent height (rectangle, square shape only). The GUI exposes `size_px` only. | `src/backend/schema.ts`, `src/sim/imageSynth.ts`, `src/sim/detector.ts`, `src/sim/engine.ts` (`targetHeightPx`) | IMPLEMENTED **(changed: old PS-10 PARTIAL)** | phase1a "all integer sizes 5..20"; darkhorse-check "STEP1 rectangular 5x20 target renders w x h …"; `fsoc-ps-check.mjs` [10] | Today: PASS (centroid 319.00, 239.52 for 5×20). | Expose `height_px` in the GUI form (`scenario-form.ts`). |
| R11 | "Initial Target Location User-defined — Default: Random" | PS profile `initial_location` {mode: random} (seeded, whole scene minus a half-size margin) or {mode: position, x_px, y_px}. GUI `targetInit`. | `src/sim/scene.ts` (`SceneTarget.reset`), `src/backend/schema.ts` | IMPLEMENTED | phase1a "four scene trajectories …"; `fsoc-ps-check.mjs` [11] (legacy) | Today: PASS. Worker reports `target_initial_scene_px`. | Random starts are often outside the FOV, which drives R16 failures. |
| R12a | "Motion Selectable, at least four: Straight Line, Circular, Figure of 8, Random" | PS `motion`: linear (80/24 px/s), circular (r 120 px), figure8 (140/80 px), random (piecewise acceleration, ≤120 px/s per axis). Reflecting scene walls. | `src/sim/scene.ts` (`SceneTarget.step`), `src/backend/schema.ts` | IMPLEMENTED | phase1a "four scene trajectories: analytic geometry, random replay …"; `fsoc-ps-check.mjs` [12] | Today: PASS. ps-check lock retention (legacy, 3 s): linear 23 %, circular 71 %, figure8 87 %, random 70 %. | Speeds and amplitudes are engineering defaults and not user-configurable. |
| R12b | "Optional: Spiral, Sinusoidal, User-defined" | PS profile: none. Legacy angular profile has `serpentine` (sinusoidal weave) and `orbital-arc`. No spiral target motion. No user-defined trajectory. | `src/sim/target.ts` (`TRAJECTORIES`), `src/backend/schema.ts` | PARTIAL | — (no PS-profile test) | Code inspection. | Optional. Add spiral, sinusoidal and waypoint/CSV trajectories to `SceneTarget`. |

## D. Camera motion constraints (rows 13–15, L51–L54)

| ID | Exact requirement | Current implementation | File / module | Status | How tested | Evidence | Still to do |
|---|---|---|---|---|---|---|---|
| R13 | "Max. Pan Speed 5-10 °/s (User-defined) — Default: 5 °/s" | PS `superRefine` enforces 5–10. `pan_rate_deg_s` null inherits `gimbal_rate_deg_s` (default 5). Per-axis caps in the controller and actuator. Acceleration 110 °/s² default. | `src/backend/schema.ts`, `src/sim/controller.ts`, `src/sim/actuator.ts`, `src/sim/camera.ts` | IMPLEMENTED | `fsoc-phase1b-check.mjs` "per-axis rate/acceleration limiting, reversals and invalid boundaries"; `fsoc-ps-check.mjs` [13,14] | Today: PASS. ps-check max pan 1.791/5 °/s (legacy run). | Browser simulation runs at 22 °/s (non-PS). |
| R14 | "Max. Tilt Speed 5-10 °/s (User-defined) — Default: 5 °/s" | As R13 (`tilt_rate_deg_s`). | as R13 | IMPLEMENTED | as R13 | Today: PASS. Max tilt 0.506/10 °/s. | as R13 |
| R15 | "Update Interval ≥ 20 Hz" | One detect/estimate/control step per frame at `fps` (PS ≥ 30, legacy ≥ 20; 19 is rejected). | `src/backend/schema.ts`, `src/sim/engine.ts`, `src/backend/worker.ts` | PARTIAL | `fsoc-ps-check.mjs` [15] (validation only) | Today: 20 Hz accepted, 19 Hz rejected. darkhorse-check PERF core 255 (baseline) / 298 (CGT) FPS in-process. | Same as R5: no sustained wall-clock update-interval measurement under realtime pacing. |

## E. Performance specifications (rows 16–20, L55–L62)

Simulated evidence for this section comes from the confirm-v2 campaign:
- Source: `docs/darkhorse-tier1/campaign/confirm-v2/tables.md`, labelled SIMULATED.
- Engine `fsoc-220b710ae742cd8f`, **which is not the current build** (`fsoc-bb275df046c89a6f`).
- 99 cells, 3,380 runs of 15 s each, random start, arms baseline and CGT. Recompute and verify found 0 differences.

Real-video evidence comes from `src/lib/benchmark/real-video-results.json`:
- Generated 2026-09-30.
- 3 REAL_VIDEO recordings, all **NO_GROUND_TRUTH**.
- Green-laser phone footage analysed at 320×240.

| ID | Exact requirement | Current implementation | File / module | Status | How tested | Evidence | Still to do |
|---|---|---|---|---|---|---|---|
| R16 | "Acquisition Time ≤ 2 sec" | `acquisitionTimeSec` = source time to the first TRACKING sample. | `src/lib/fsoc-scout/metrics.ts`, `src/sim/stateMachine.ts` | PARTIAL | confirm-v2 campaign; Benchmark Lab per-recording `compliance.ts` | **Simulation:** PS-16 PASS in **95/3380** runs. Median acquisition 5.33 s; about half the runs never acquired in 15 s (TECHNICAL_REPORT §8). DERIVED: at most about 45 % of the screen can be searched in 2 s at 5 °/s and 4°×3° (`src/sim/envelope.ts`). **Real video (CGT):** 0.233 / 0.433 / 0.875 s. Baseline: 0.233 s / never / 3.332 s. In the video the beacon is in view and the camera is fixed. | Faster or better cold search within the 10 °/s cap (planner covers the screen in 11.4 s, still over 2 s). State the infeasibility from an arbitrary start in the report and the GUI. |
| R17 | "Tracking Error ≤ 10 pixels" | Three error families: `centroidErrorPx` (detection vs truth), `truthPointingErrorPx` (truth vs image centre), `boresightOffsetPx` (detection vs centre). | `src/lib/fsoc-scout/metrics.ts` (`METRIC_DEFINITIONS`) | PARTIAL | confirm-v2; `fsoc-ps-check.mjs` [21] | **Simulation:** PS-17 PASS **1251/3380**. Jitter stratum 10 %. Nominal 63 %. DERIVED: the max-error form is unreachable above J ≈ 7 px (TECHNICAL_REPORT §9). **Real video:** NOT VERIFIED on all 3 recordings (no ground truth). | Ground-truth MP4 set (see top gap 1). Decide and document which statistic (RMSE / mean / max) and which error family the PS means. |
| R18 | "Target Loss < 5%" | `postAcquisitionLossPercent`. Loss events and pending loss are reported. | `src/lib/fsoc-scout/metrics.ts` | PARTIAL | confirm-v2; Benchmark Lab | **Simulation:** PASS **1222/3380**. Jitter: baseline 10 %, CGT 52 %. **Real video (CGT):** 4.27 % / **16.79 %** / 3.08 %. Baseline: 98.54 % / — / 88.26 %. | Reduce loss on intermittent beacons (recording 065047). Make CGT the MP4 default (see K9). |
| R19 | "Re-acquisition Time ≤ 1 sec" | `reacquisitionTimesSec`, mean/max, and `recoveryEvents`. | `src/lib/fsoc-scout/metrics.ts`, `src/sim/searchSupervisor.ts` | PARTIAL | confirm-v2; darkhorse-check SEARCH reacquisition | **Simulation:** PASS **293/650** applicable runs (2730 N/A). **Real video (CGT):** max 0.500 / 0.267 / 0.167 s. Baseline max 15.996 s on 063934. | Same as R18. |
| R20 | "Processing Speed ≥ 20 FPS" | `processingFps` (core detector + tracker only) and `wallThroughputFps` (decode-inclusive). | `src/lib/fsoc-scout/metrics.ts`, `src/backend/worker.ts` | PARTIAL | darkhorse-check PERF; confirm-v2 table E | Today: core 255 / 298 FPS (640×480, J = 10). **Simulation:** 3272/3380 ≥ 20. Combined/max median **16**. S&P 10 % + full median3 median **17**. **Real video** (320×240): core 1520–1844, end-to-end 104–113. Phase 2 held-out at about 1080p (local backend): wall **18.3** FPS on real_0010 (`docs/implementation/phase2-20260926/README.md` §2E). | Optimise the combined-disturbance path. Report end-to-end FPS as the PS figure, not core-only. |

## F. Disturbances and noise (PS rows 21, 2, 3, 4, 5; L63–L74)

| ID | Exact requirement | Current implementation | File / module | Status | How tested | Evidence | Still to do |
|---|---|---|---|---|---|---|---|
| R21 | "Image Noise 1. Salt & Pepper (around 10% of image), 2. Gaussian & 3. Poisson — User Selectable (one or more)" | `noise`: one stage or an ordered list of up to 3. `salt_pepper.probability` 0–0.3 (default 0.1, pixels set to 0 or 255), `gaussian.sigma`, `poisson.photons_per_dn`. GUI exposes 2 stages. | `src/backend/pixels.ts` (`PixelPipeline`), `src/backend/schema.ts`, `src/lib/fsoc-scout/scenario-form.ts` | IMPLEMENTED | `fsoc-ps-check.mjs` [21]; phase1a "required sizes with impulse + median and Poisson noise" | Today: centroid RMSE S&P 0.176 px (with median3), Gaussian 0.039 px, Poisson 0.054 px. confirm-v2 noise stratum: loss < 5 % in 55 % of runs. | — |
| R22 | "Max. Standard Deviation of Noise 20 pixels — User-defined" | Gaussian `sigma` 0–20 **in DN (8-bit grey levels)**, not "pixels". S&P and Poisson have no σ parameter. Intrinsic read noise of 3.2 DN is always added on top. The user manual states that "20" is read as 20 DN. | `src/backend/schema.ts`, `src/backend/pixels.ts`, `src/sim/config.ts` (`SENSOR.readNoiseSigma`) | PARTIAL **(confirms old matrix)** | `fsoc-ps-check.mjs` [22] (σ 20 accepted, 21 rejected) | Today: PASS (validation only). confirm-v2 cell `noise/gauss20` exists. | Resolve the unit: either justify "pixel value σ = 20 DN" in the report, or add a spatial (positional) noise reading. Expose the effective total σ (√(σ² + 3.2²)). |
| R23 | "Max. Camera Jitter ± 20 pixels / frame — User-defined" | `jitter_px_per_frame` 0–20, applied as an equivalent boresight angle `atan(px/focal)`. `jitter_semantics`: `excursion` (default; uniform ±J each frame, so consecutive steps can reach 2J) or `bounded_step` (\|step\| ≤ J and \|offset\| ≤ J). | `src/backend/sim-run.ts` (`cameraJitter`), `src/backend/schema.ts`, `src/backend/disturbance-contract.ts` | IMPLEMENTED **(changed: old PS-23 PARTIAL)** | `fsoc-ps-check.mjs` [23]; darkhorse-check "STEP1 bounded_step jitter"; phase1b "disturbance seams" | Today: PASS. confirm-v2 jitter stratum: CGT loss < 5 % in 52 % of runs, baseline 10 %. | Expose `jitter_semantics` in the GUI. State in the report which reading is used. |
| R24 | "Atmospheric Disturbance Clear, Haze, Fog, Rain, Low light — User-defined reduction in contrast and brightness" | Presets (contrast gain / veil DN): clear 1/0, haze 0.75/15, fog 0.4/35, rain 0.7/8 plus dark streaks, low_light 0.3/0. Overrides `atmosphere_contrast` 0.05–1 and `atmosphere_veil_dn` 0–80 are **API only**. The GUI has presets only. Hosted: no atmosphere control. | `src/backend/pixels.ts`, `src/backend/schema.ts` | PARTIAL | `fsoc-ps-check.mjs` [24]; phase1b seams (exact pixel values); darkhorse-check "STEP1 atmosphere contrast/veil overrides reach the pixels" | Today: PASS. confirm-v2 atmosphere stratum: loss < 5 % in 65 % of runs (both arms). | Add contrast/brightness sliders to `scenario-form.ts` / `LiveBackendConsole.tsx`. Brightness and contrast are not independently controllable (gain changes both). |
| R25 | "Platform Motion ± 20 pixels/frame (max.) — User selectable — Default/Mandatory: Linear — Optional: Circular, random, spiral, figure of 8, etc." | `platform_motion.pattern`: none, linear, circular, random, figure8, spiral. `amplitude_px_per_frame` 0–20 (peak per-frame displacement at a fixed 0.5 Hz). "Linear" is a sinusoidal oscillation along x. **Default pattern is `none`, not linear.** Spiral can exceed the nominal bound. | `src/backend/disturbance-contract.ts` (`platformOffset`), `src/backend/sim-run.ts`, `src/backend/schema.ts` | PARTIAL | phase1b seams (consecutive increments ≤ 20 px over 900 frames for 4 patterns); `fsoc-ps-check.mjs` [25] | Today: PASS. Centroid RMSE 0.1085 → 4.8605 px with 3 px/frame. confirm-v2 platform stratum: loss < 5 % in 48–50 % of runs. | Make linear the default when enabled. Bound spiral. Add a platform control to the hosted CGT A/B. |

## G. Expected-solution capabilities (L76–L89)

| ID | Exact requirement | Current implementation | File / module | Status | How tested | Evidence | Still to do |
|---|---|---|---|---|---|---|---|
| G1 | "Generate a configurable virtual environment," | PS profile JSON, validated by Zod. The GUI form (default `PS_FORM`) exposes scene, camera, FOV, fps, target, motion, rates, noise ×2, jitter, atmosphere preset, platform, vibration, turbulence, gust, glint, occlusion and tracker. API-only keys: `target.height_px`, `atmosphere_contrast`, `atmosphere_veil_dn`, `jitter_semantics`, `cgt.*`. | `src/backend/schema.ts`, `src/lib/fsoc-scout/scenario-form.ts`, `src/components/mission/LiveBackendConsole.tsx`, `GET /api/config`, `POST /api/config/validate` | IMPLEMENTED | phase1b "GUI PS/legacy configuration adapter preserves independent geometry and limits"; phase1a "API profile discovery, OpenAPI, validation …" | Today: PASS. | The hosted build has no configurable PS Synthetic mode (see "Two builds"). |
| G2 | "Generate one or more moving targets," | One moving target (4 PS motions). | `src/sim/scene.ts` | IMPLEMENTED | as R12a | Today: PASS. | "More" is optional: see R8b (MISSING). |
| G3 | "Implement a movable virtual camera," | Pinhole pan/tilt camera over the scene with an encoder model. Boresight clamped to the scene. | `src/sim/camera.ts`, `src/sim/scene.ts` (`constrainCamera`) | IMPLEMENTED | phase1b scene/FOV and actuator tests | Today: PASS. | — |
| G4 | "Detect the target beacon automatically," | Pixel-only detector; truth never enters detection (truth boundary). | `src/sim/detector.ts`, `src/sim/engine.ts` | IMPLEMENTED | phase1a "reject hot pixels, wrong size, thin streak, broad Gaussian/glint and noise-only images" | Today: PASS. Real video detection rate 98.3 / 67.5 / 94.4 % (real-video-results.json). | — |
| G5 | "Track the beacon continuously using computer vision," | Detector + Kalman + state machine. Simulation uses `stateMachine.ts`; MP4 uses state logic inside `VideoTracker` (shared constants, different lock semantics). | `src/sim/*`, `src/lib/fsoc-scout/video-tracker.ts` | IMPLEMENTED | darkhorse-check T1-A/T1-B video path; phase1b "source kind cannot alter shared perception …" | Today: PASS. Video path test: lock 0 % baseline vs 98 % CGT on a ±12 px jittered recording. | Continuity thresholds: R18. |
| G6 | "Control and reposition the virtual camera," | PID/feed-forward → `VirtualGimbal`. Search commands while SCANNING. | `src/sim/controller.ts`, `src/sim/actuator.ts` | IMPLEMENTED | phase1b actuator tests | Today: PASS. | — |
| G7a | "Generate and introduce disturbances due to atmospheric turbulence, …" | A turbulence model exists: OU angle-of-arrival wander (σ 0.05° × level ≈ 8 px at the PS IFOV), log-normal scintillation (σχ 0.42 × level) and Gaussian-PSF broadening (+1.6 px σ). **No phase screen.** PSF broadening is not applied to PS square/circle targets ("geometric targets retain their shape", `DISTURBANCE_SEMANTICS.turbulence`). | `src/sim/disturbances.ts`, `src/sim/imageSynth.ts`, `src/backend/disturbance-contract.ts` | PARTIAL | phase1b seams: only asserts AoA ≠ 0 and scintillation ≠ 1 at turbulence = 1 | Today: PASS (unit level). **Not** in the confirm-v2 grid, so its effect on tracking is unmeasured. | Add turbulence cells to the campaign. Optionally apply broadening/blur to geometric targets. Document the simplified model in the report. |
| G7b | "… platform vibrations, …" | 4 modal sinusoids (7.3 / 13.9 / 22.7 / 41.1 Hz, 0.075° × level ≈ 12 px) plus OU noise, added to the base pointing. Encoder-invisible. | `src/sim/disturbances.ts` | PARTIAL | No PS-profile check. Legacy `src/sim/validate.ts` / `fsoc-scout-check.mjs` (not run) | Last recorded measurement: 60 s vibration 0.5/1.0 → **0 % lock** (docs/ML_BASELINE.md, 2026-09-19, older engine). Not in the confirm-v2 grid. | Re-measure on the current engine, add a vibration stratum, and fix or document the failure. |
| G7c | "… camera motion, …" | Jitter (R23), platform motion (R25) and gust transients (0.75 s exponential decay). | `src/backend/sim-run.ts`, `src/sim/disturbances.ts` | IMPLEMENTED | phase1b seams (gust decay, pointing seam); ps-check [23], [25] | Today: PASS. | — |
| G7d | "… noise, etc., in the virtual camera feed," | R21/R22, plus occlusion (beacon flux removed) and glint distractor. | `src/backend/pixels.ts`, `src/sim/imageSynth.ts` | IMPLEMENTED | phase1a/1b; ps-check [21] | Today: PASS. | — |
| G8 | "Display tracking performance and statistics in real-time" | **Local:** SSE batches every 3 frames feed Metric tiles (processing/wall FPS, acquisition, reacquisition, lock retention, centroid RMSE/mean/max, truth pointing mean/max). **Hosted:** Real Camera/MP4 tiles (compute/wall FPS, detection, lock retention, post-lock loss), Benchmark Lab per-frame cells, CGT A/B MEASURED tiles, Browser simulation `TrackingStats`. | `src/components/mission/LiveBackendConsole.tsx` (L1033–1071), `HostedTrackingWorkspace.tsx`, `src/components/benchmark/BenchmarkRunner.tsx`, `TrackingStats.tsx`, `src/backend/worker.ts` | IMPLEMENTED | `fsoc-darkhorse-ui-check.mjs` 9/9 and production smoke 25/25 on 2026-09-30 (handoff §6–7; not re-run); `fsoc-phase1b-browser-check.mjs` (not re-run) | Hosted routes return 200 today. | The Browser simulation Validation Lab shows static `src/sim/results.generated.ts` (2026-09-02). ML_BASELINE.md found it contradicted by fresh runs. Label it or regenerate it. Commit the browser smoke scripts into `scripts/`. |

## H. AI requirement

| ID | Exact requirement | Current implementation | File / module | Status | How tested | Evidence | Still to do |
|---|---|---|---|---|---|---|---|
| H1 | Title: "Development of an AI-Based Virtual Camera Tracking System …" (L4). Expected solution: "Participants shall develop an AI-assisted camera tracking system …" (L77). | **The default path is classical CV and estimation**: threshold/CC detector, Kalman, CGT (online covariance matching, whiteness test, NIS monitor — "statistical learning in the classical sense", TECHNICAL_REPORT §6). **ML candidate verifier:** HistGradientBoosting, 26 `feature_schema_v1` features, isotonic calibration, threshold 0.99, artifact `datasets/models/verifier_20260920-075924.json`, trained on real_0002–0006 (115,039 rows). `ml_mode` defaults to **off**. SHADOW mode is observation only and is allowed only for local `video` + `green_laser`. It is refused for simulation (`ML_MODE_UNSUPPORTED`). ACTIVE is refused unless `FSOC_ML_ALLOW_ACTIVE=1`. The GUI hard-codes `ml_mode: "off"` for simulation. The hosted build has no ML. | `src/backend/ml-shadow.ts`, `src/backend/verifier.ts`, `src/backend/candidate-features.ts`, `src/backend/server.ts` (`mlGate`, `mlStatus`), `src/backend/schema.ts` (`MlMode`), `scripts/ml/*` | EXPERIMENTAL | `fsoc-ps-check.mjs` [ML] today (off by default, refusals, promoted = false); `fsoc-ml-shadow-check.mjs` 17/17 and `scripts/ml/test-verifier-parity.mjs` 8/8 (docs/SPRINT_TESTS_ML.md; not re-run) | Today: PASS. `/api/health` reports the warning "Artifact trained against engine 8c9e65de10e726e0". `docs/implementation/phase2_5-20260926/README.md` L71 says the real_0002–0008 labels are "**Invalid as centre truth** … The ML verifier trained on real_0002–0006 used these labels". SPRINT_TESTS_ML.md: calibrated held-out operating point **NOT VALIDATED**. | Either (a) retrain the verifier on valid labels, validate it on held-out data and promote it to an on-by-default, measurable role (e.g. candidate verification in Benchmark-2), or (b) argue the classical choice explicitly as the "AI-assisted" design. The PS title says "AI-Based", so (b) carries scoring risk. |

## I. Deliverables (L90–L107)

| ID | Exact requirement | Current implementation | File / module | Status | How tested | Evidence | Still to do |
|---|---|---|---|---|---|---|---|
| D1 | "A standalone executable application implementing the complete virtual camera tracking system. The application shall provide all the mandatory functions and features as described above." | **No packaged executable.** `packaging/optitrack-launch.mjs` and `packaging/OptiTrack.command` form a one-command launcher. It needs Node ≥ 20 installed, `npm ci` (network), and FFmpeg for MP4; it builds and starts the backend and dashboard. A `Dockerfile` exists (a container, not an executable). `packaging/README.md`: "Self-contained binary (bundled Node, no install) — NOT BUILT"; "DEL-01 is **PARTIAL**, not PASS". No `.next/standalone`. | `packaging/*`, `Dockerfile`, `package.json` | MISSING **(confirms old DEL-01 FAIL)** | Launcher "TESTED on macOS" per `packaging/README.md`; not run in this audit | Directory inspection 2026-10-01. | Build a self-contained app (Electron/Tauri shell, or Node SEA + `next build` standalone + bundled ffmpeg). Verify on a clean machine. Include the PS Synthetic mode. |
| D2 | "Complete source code with proper documentation. The code shall be modular and adequately commented." | Modular `src/` (151 TS/TSX files): `sim/` (core), `backend/` (API/worker), `lib/fsoc-scout/` (video), `components/`. Most core modules have explanatory header comments. **`README.md` is the unmodified create-next-app boilerplate.** About 40 scattered docs in `docs/`. Dataset dev media are symlinks to an unmounted volume (handoff §4). | `src/**`, `README.md`, `docs/*` | PARTIAL | ESLint today; `tsc --noEmit` 0 errors on 2026-09-30 (handoff §7; not re-run) | ESLint `src`: **49 errors, 14 warnings, 16 files** (2026-10-01). | Write a real README (architecture, build, run, test, module map). Fix the lint errors. Add an `npm test` script. Remove the external symlink dependency from the source package. |
| D3 | "The technical report (about 10-15 pages) containing problem understanding, system architecture, description of software modules, tracking methods, AI methods (if used), test methodology, performance analysis and future improvements shall be submitted." | `docs/TECHNICAL_REPORT.md`: 207 lines, **2,610 words**, about **5–7 pages** at 400–500 words/page. One ASCII diagram and no figures. Markdown only (no PDF). Content map: problem understanding §1 ✓; system architecture §2 ✓; software modules §2 (one table) ✓ but thin; tracking methods §3–5 ✓; AI methods §6 ✓; test methodology §7 ✓; performance analysis §8 ✓ (**SIMULATED campaign only; omits the 2026-09-30 real-video Benchmark Lab results and the Phase 2 held-out results**); future improvements §9 ✓. **(changed: old DEL-03 said no report existed.)** | `docs/TECHNICAL_REPORT.md`; supporting `docs/METHODOLOGY.md` (9,744 words), `/research` page | PARTIAL | No acceptance check | `wc -w` today: 2,610. | Expand to 10–15 pages with figures (architecture, state machine, error/retention plots). Add real-video and held-out results, the PS row-by-row compliance table, and the disturbance model definitions. Export to PDF. |
| D4 | "The user manual with the description of installation of software, application operation, parameter configuration, GUI description, etc. shall be submitted." | `docs/USER_MANUAL.md` (117 lines, 1,182 words): installation §1, starting §2, modes §3, parameter configuration §4 (full key table), CGT A/B §5, Evidence §6, CLI §7, reports §8. Also `docs/HOW_TO_USE_OPTITRACK.md` (587 words) and the in-app `/guide`. **No screenshots. No description of `/benchmark` Benchmark Lab. No hosted-vs-local differences** (it lists the "Synthetic" tab, which the hosted build lacks). Not validated by a clean-machine walkthrough. | `docs/USER_MANUAL.md`, `docs/HOW_TO_USE_OPTITRACK.md`, `src/app/guide` | PARTIAL | — | File inspection. | Add annotated GUI screenshots, the Benchmark Lab workflow and reference-file format, and hosted/local differences. Do a fresh-machine walkthrough. Export to PDF. |
| D4v | "A 3–5 minutes video may also be provided as an optional deliverable for demonstration of the application." | None found. Only test recordings in `public/benchmark/*.mp4`. | — | MISSING | — | `find` for demo video/PDF in the project tree: none. | Optional: record a 3–5 min walkthrough. |
| D5 | "The software should be capable of automatically generating a performance report containing simulation duration, FPS, acquisition time, average and maximum tracking error, lock retention rate, processing time, etc." | **Local:** on run completion `manager.ts` writes `runs/<id>.json` (schema v2, `performance_report`, `definitions`, `provenance`) plus per-frame CSV/NDJSON. Served at `GET /api/runs/:id/report?format=json\|csv\|ndjson`. `performance_status: 'NOT VERIFIED'` is hard-coded. **Hosted Benchmark Lab:** Markdown + JSON report and per-frame CSV. Its own DEL-05 row shows **PENDING** because the error fields need ground truth. | `src/backend/manager.ts` (`persist`), `src/backend/worker.ts`, `src/lib/fsoc-scout/metrics.ts`, `src/lib/benchmark/compliance.ts` (`buildReport`), `analysis.ts` (`recordsCsv`) | IMPLEMENTED | `fsoc-ps-check.mjs` [16-20] (fields present; JSON/CSV/NDJSON reachable); phase1b "real workers … report provenance and restart" | Today: PASS. Example (legacy, 4 s, occlusion): acquisition 0.433 s, lock 63.3 %, loss 29.6 %, 432 FPS. | See section J for each field. |

## J. Performance log fields (L105–L107)

| ID | Exact requirement | Current implementation | File / module | Status | How tested | Evidence | Still to do |
|---|---|---|---|---|---|---|---|
| L1 | "simulation duration" | `performance_report.duration_s` (sum of source/sim dt) and `wall_duration_s`. Benchmark Lab `durationSec`. | `metrics.ts`, `manager.ts` | IMPLEMENTED | ps-check [16-20] (`duration_s`) | Today: PASS. | — |
| L2 | "FPS" | `source_fps`, `processing_fps` (core only: excludes decode, I/O and ML scoring), `wall_throughput_fps`. | `metrics.ts`, `manager.ts`, `worker.ts` | IMPLEMENTED | ps-check [16-20] (`processing_fps`) | Today: PASS. | Label core vs end-to-end clearly in the report. |
| L3 | "acquisition time" | `acquisition_time_s` (null if never acquired). | `metrics.ts` | IMPLEMENTED | ps-check [16-20] | Today: PASS (0.433 s). | — |
| L4 | "average … tracking error" | Simulation: `truth_pointing_error_px.mean` and `centroid_error_px.mean` (reference scoring against simulation truth). Video: centroid error only after a reference file is attached; `average_boresight_offset_px` is **not** tracking error. **`/api/runs/:id/metrics` aliases `tracking_error_px` to the boresight-offset mean** (`server.ts` `metrics()`), which is misleading for fixed-camera MP4 runs. | `metrics.ts`, `manager.ts`, `server.ts`, `reference-scoring.ts` | IMPLEMENTED | ps-check [16-20] (`mean_centroid_error_px`) | Today: PASS. | Rename or retire the `tracking_error_px` alias. Name the PS "tracking error" family in the report. |
| L5 | "maximum tracking error" | As L4, `.max`. | as L4 | IMPLEMENTED | ps-check [16-20] (`max_centroid_error_px`) | Today: PASS. | as L4 |
| L6 | "lock retention rate" | `lock_retention_percent` = 100 × TRACKING time / total time, **including the acquisition period**. Also `postAcquisitionLossPercent`. | `metrics.ts` | IMPLEMENTED | ps-check [16-20] (`lock_retention_pct`) | Today: PASS (63.3 %). | — |
| L7 | "processing time" | `processing_ms` {mean, max, rmse} per frame (core). | `metrics.ts`, `manager.ts` | IMPLEMENTED | phase1b real workers; ps-check [16-20] (indirectly) | Today: PASS. | Add p95 latency. Include ML feature/score time when ML is on. |

## K. Evaluation criteria (L108–L140)

Weights: Functional Verification **20 %**, Benchmark Performance-1 **30 %**, Benchmark Performance-2 **30 %**, Technical Evaluation **20 %**.

| ID | Exact requirement | Current implementation | File / module | Status | How tested | Evidence | Still to do |
|---|---|---|---|---|---|---|---|
| K1 | Functional Verification (20 %): "Implementation of all mandatory functions" | All mandatory functions exist in the local build (sections A, G). The AI requirement is EXPERIMENTAL (H1) and the standalone executable is MISSING (D1). The hosted build lacks the configurable PS Synthetic mode. | see A, G, H, I | PARTIAL | as cited per row | — | Close H1 and D1. Expose the API-only parameters in the GUI. |
| K2 | Functional Verification: "Operational success" | Runs complete reliably (all suites pass today). **However, in PS scenarios from a random start, acquisition within 2 s happens in about 3 % of simulated runs.** A live demo may visibly sit in SCANNING. | `src/sim/*` | PARTIAL | confirm-v2; ps-check today | confirm-v2 overall PS PASS 0–1 % per stratum and arm. Demo mode (seed 1001): lock 5.53 s (handoff §20). | Prepare a demo script with honest feasibility framing (envelope labels). Improve cold search. |
| K3 | Functional Verification: "GUI" | Mission Control (8 modes), Benchmark Lab, `/guide`, `/research` with 99 labelled claims, Scout tour. | `src/app/*`, `src/components/*` | IMPLEMENTED | darkhorse-ui-check 9/9, smoke 25/25, Scout 11/11 (2026-09-30, handoff §7; not re-run) | Hosted routes 200 today. | Commit the browser test scripts. GUI gaps for some PS parameters (G1). |
| K4 | Benchmark-1 (30 %): "Execution of the scenario" | Any PS scenario runs through the local GUI form (default `PS_FORM`), presets, or `POST /api/runs` JSON. `GET /api/benchmarks` lists 7 fixed presets. **No scenario-file import in the GUI. Not available in the hosted build.** | `LiveBackendConsole.tsx`, `src/backend/server.ts`, `src/backend/schema.ts` (`BENCHMARKS`) | IMPLEMENTED | phase1b "real workers: rectangular PS …"; ps-check [12] | Today: PASS. | Add a GUI "load scenario JSON" for evaluator scenarios. Outcomes against thresholds: section E. |
| K5 | Benchmark-1: "Log of Centroiding error" | Per-frame `centroidErrorPx` (detection vs simulation truth) in CSV/NDJSON. Summary mean/max/RMSE/P95 in `reference_scoring`. | `metrics.ts` (`simulationSample`), `worker.ts`, `reference-scoring.ts` | IMPLEMENTED | ps-check [16-20], [21]; phase1b "reference arithmetic, percentiles, missing truth …" | Today: PASS. | — |
| K6 | Benchmark-1: "Automatically generated performance logs" | As D5. | as D5 | IMPLEMENTED | as D5 | Today: PASS. | — |
| K7 | Benchmark-2 (30 %): "few video files (.mp4) @30 fps, covering a complete screen with noise and moving beacon spot" | **Local:** ffprobe/ffmpeg decode keeping PTS; analysis capped at 2,073,600 px with aspect preserved (`FSOC_ANALYSIS_MAX_PIXELS`), so a 2000×2000 video is analysed at about 1440×1440. GUI profile "ps_square" (legacy grayscale + square geometry). **Hosted Benchmark Lab:** moov parse, frame-exact seek, every frame **downscaled to 320×240** (`src/lib/fsoc-scout/analysis-size.ts`; "resized to 4:3"). A 2000×2000 frame becomes 6.25 × 8.33 source px per analysis px, so a 10×10 px beacon is about 1.6×1.2 analysis px and a 5×5 beacon is below one pixel. | `src/lib/fsoc-scout/video-decoder.ts`, `frame-source.ts`, `src/lib/benchmark/analysis.ts`, `analysis-size.ts`, `BenchmarkLab.tsx` | PARTIAL | phase1b MP4 PTS/VFR tests (today); benchmark-check 5/5 (today); `fsoc-scout-check.mjs` 2000×2000 clean fixture (not re-run) | Real recordings: 30.000 / 29.998 / **24.006** FPS, 1920×1080 green laser. **No noisy full-screen grayscale beacon video was ever tested.** | Generate evaluator-format MP4s from the simulator (`scripts/make-demo-videos.mjs` + `PixelPipeline`: full screen, 30 fps, S&P/Gaussian/Poisson, 5–20 px square, with truth). Raise or make adaptive the hosted analysis size, keeping aspect. |
| K8 | Benchmark-2: "The software needs to bypass its PTZ camera and take this video as an input to the coarse pointing system." | Fixed camera; gimbal commands advisory only; `source.ptz_bypassed = true`. Benchmark Lab "CONTROL INPUT: OBSERVATION ONLY". | `src/backend/worker.ts` (`runVideo`), `video-tracker.ts`, `BenchmarkLab.tsx` | IMPLEMENTED | phase1b "source kind cannot alter shared perception, estimation or advisory control" | Today: PASS. | — |
| K9 | Benchmark-2: "Comparison of Centroiding error with predefined error values" | Scoring exists. **Local:** reference JSON bound to the input SHA-256, native unrotated raster and exact absolute PTS (strict contract). **Hosted:** frame_index, x, y as JSON or CSV. The predefined values are unknown (Benchmark Lab B2-03 = PENDING with a reference loaded). **The local MP4 GUI never sends `tracker_policy`** (`LiveBackendConsole.tsx` `analyzeVideo`, ~L255–281), so local MP4 always runs **baseline**. The hosted Benchmark Lab defaults to CGT. | `reference-contract.ts`, `reference-scoring.ts`, `manager.ts` (`attachReferences`), `compliance.ts` (`scoreReference`) | UNVERIFIED | phase1b reference tests (analytic fixtures, today) | The 3 Benchmark Lab recordings have NO_GROUND_TRUTH. Phase 2 sealed clips real_0009–0011 (baseline, local, **AI-made labels, not human-verified**): centroid RMSE 1.47 / 47.91 (one wrong-target frame; 0.88 without it) / 1.41 px. | Ground-truth evaluator-format set (see K7). Accept a looser reference format locally (frame, x, y). Send `tracker_policy` from the local MP4 GUI. |
| K10 | Benchmark-2: "Performance w.r.t. various parameters like RMSE, …" | RMSE is computed (`ErrorStats`, `ReferenceScorer`). | as K9 | UNVERIFIED | as K9 | As K9. Sim centroid RMSE today: S&P 0.176, Gaussian 0.039, Poisson 0.054 px (legacy). | As K9. |
| K11 | Benchmark-2: "… acquisition and re-acquisition time, …" | As R16/R19 on video. | `metrics.ts`, `analysis.ts` (`summarize`) | PARTIAL | `scripts/fsoc-benchmark-run.mjs` → `real-video-results.json`; benchmark-check 5/5 today | CGT acquisition 0.233 / 0.433 / 0.875 s, max reacquisition 0.500 / 0.267 / 0.167 s (pass). Baseline: acquisition never on 065047 and 3.332 s on 063934; reacquisition 15.996 s (fail). Hosted MP4 mode and local MP4 default to baseline. | Make CGT the default in every MP4 path. Re-measure on evaluator-format footage. |
| K12 | Benchmark-2: "… Lock retention rate, …" | As L6. | as L6 | PARTIAL | as K11 | CGT lock retention 94.92 / 81.59 / 94.68 %, post-lock loss 4.27 / **16.79** / 3.08 %. Baseline 1.45 / 0.00 / 10.69 %. | As R18. |
| K13 | Benchmark-2: "… FPS, etc." | As R20 on video. | as R20 | PARTIAL | as K11 | 320×240: core 1520–1844, end-to-end 104–113 (Node). Production browser runs: 827 frames in about 31 s and 668 frames in about 25 s (handoff §8). About 1080p local held-out: wall 26.8 / **18.3** / 32.8. | Measure at the evaluator resolution; optimise the full-resolution path. |
| K14 | Technical (20 %): "Understanding of the problem" | TECHNICAL_REPORT §1 (budget arithmetic: 1 px = 0.00625°; infeasible combinations), `/research` methodology. | `docs/TECHNICAL_REPORT.md`, `src/components/methodology/data.ts` | IMPLEMENTED | — (material present) | — | — |
| K15 | Technical: "System architecture and software design" | Report §2 diagram and module table; animated diagram on `/research`. | as K14, `ArchitectureDiagram.tsx` | IMPLEMENTED | — (material present) | — | Add a proper figure to the report (D3). |
| K16 | Technical: "Selection of Algorithms" | Choices and rejections argued in report §4 (e.g. rejected Q shrinkage, the 30-frame window, early warm trigger). | `docs/TECHNICAL_REPORT.md`, `docs/darkhorse-tier1/dev-tuning/*` | SIMULATED | dev-seed campaigns | All justification comes from simulated dev campaigns. | Add real-video justification (ground truth needed). |
| K17 | Technical: "AI and computer vision" | CV implemented (G4, G5). AI is EXPERIMENTAL (H1). | see G, H | PARTIAL | see H1 | — | See H1. |
| K18 | Technical: "Innovation and Novelty" | CGT (physical gate + pre-decision NIS + whiteness-gated adaptive R/Q), analytic PS feasibility envelope, pre-registered paired campaign with recompute and verify. | `src/sim/estimator.ts`, `src/sim/envelope.ts`, `src/backend/darkhorse.ts` | SIMULATED | darkhorse-check (today, 48/48); confirm-v2 | SIMULATED: jitter loss < 5 % +42 pts [37, 47]; reacquisition ≤ 1 s +17 pts [12, 22]. Real video: lock retention improved (e.g. 1.45 → 94.92 %) but **without ground truth**. | Demonstrate the CGT accuracy gain on ground-truth video. |
| K19 | Technical: "Technical Documentation and Presentation" | Report (D3, about 6 pages), manual (D4), about 40 docs, `/research`. **README boilerplate. No presentation deck found** (search of the project tree for .pptx/.key/slides). | `docs/*`, `README.md` | PARTIAL | — | ESLint 49 errors today. | Write a deck. Bring D2/D3/D4 to submission quality. |
| K20 | Technical: "Technical Discussion and Q&A" | Live activity. Supporting material: METHODOLOGY (99 labelled claims), the handoff. | `docs/METHODOLOGY.md`, `docs/OPTITRACK_CURRENT_STATE_HANDOFF_2026-10-01.md` | UNVERIFIED | — | Not assessable from the repository. | Prepare Q&A on the known limits (R16 infeasibility, the R22 unit, H1). |

---

## Changes against the prior matrix (`docs/PS26169_COMPLIANCE_MATRIX.json`)

| Old row | Old status | This audit | Reason |
|---|---|---|---|
| PS-10 | PARTIAL | IMPLEMENTED (R10) | `target.height_px` added. Darkhorse-check "STEP1 rectangular 5x20" passes today. GUI exposure still missing. |
| PS-23 | PARTIAL | IMPLEMENTED (R23) | `jitter_semantics: bounded_step` added and tested today. |
| PS-24 | PARTIAL | PARTIAL (R24) | Overrides now exist but are API only. |
| PS-22 | PARTIAL | PARTIAL (R22) | Confirmed: σ is in DN (0–20), not "pixels". |
| FN-07 | PASS | Split: turbulence PARTIAL, vibration PARTIAL, camera motion and noise IMPLEMENTED | Turbulence is unit-tested only; vibration was last measured at 0 % lock; neither is in the campaign. |
| FN-02 / PS-08 | PASS | R8a IMPLEMENTED, R8b MISSING | Multi-target confirmed not implemented (optional). |
| DEL-01 | FAIL | MISSING | Launcher only; `packaging/README.md` "NOT BUILT". |
| DEL-03 | NOT VERIFIED | PARTIAL | `docs/TECHNICAL_REPORT.md` exists, but at about 6 pages it is below the 10–15 page target. |
| DEL-04 | PARTIAL | PARTIAL | `docs/USER_MANUAL.md` exists: no screenshots, no Benchmark Lab, no hosted/local differences. |
| DEL-02 | PARTIAL | PARTIAL | README is boilerplate; ESLint src has 49 errors today (old: 128 errors on the full tree). |
| B2-01 | PASS | PARTIAL (K7) | Hosted 320×240 downscale; no noisy full-screen test; one recording at 24 fps. |
| B2-03 | PARTIAL | UNVERIFIED (K9) | Infrastructure exists, but no evaluator ground truth. New finding: the local MP4 GUI forces baseline. |
| — (AI) | not a row | EXPERIMENTAL (H1) | The old matrix had no explicit AI row. |
| `fsoc-ps-check.mjs` rows 1/3 and 6 | used as PASS evidence | Not counted as screen-size evidence | They test the legacy profile (camera raster 2000×2000; angular engine). The PS-profile evidence is phase1a/1b. |

---

## TOP GAPS

Ordered by evaluation weight first (Benchmark-2 30 %, Benchmark-1 30 %, Functional 20 %, Technical 20 %), then by severity within each stage. Only MISSING, PARTIAL, UNVERIFIED and EXPERIMENTAL rows are listed.

1. **[Benchmark-2, 30 %] Centroiding error and RMSE against evaluator references — UNVERIFIED (K9, K10; also R17).**
   - None of the 3 Benchmark Lab recordings has ground truth.
   - The only real-clip scores are against AI-made, non-human-verified labels.
   - No noisy full-screen grayscale beacon MP4 was ever scored.
   - Do: generate an evaluator-format MP4 set with exact truth from the existing simulator, run it through both MP4 paths, and report RMSE/mean/max.
2. **[Benchmark-2, 30 %] MP4 input path not fit for full-screen footage — PARTIAL (K7).**
   - The hosted Benchmark Lab analyses at a fixed 320×240 with a 4:3 resize, so a 10×10 px beacon on a 2000×2000 frame becomes about 1.6×1.2 analysis px.
   - The local GUI MP4 path always runs **baseline** because `tracker_policy` is not sent (`LiveBackendConsole.tsx` `analyzeVideo`).
   - One of the 3 recordings is 24 fps.
3. **[Benchmark-2, 30 %] Lock retention and target loss on video — PARTIAL (K12, R18).**
   - CGT post-lock loss on recording 065047 is 16.79 %.
   - Baseline, the default in Mission Control MP4 modes, retains lock 0–10.7 %.
4. **[Benchmark-2, 30 %] Acquisition/reacquisition and FPS on video — PARTIAL (K11, K13).**
   - Passes for CGT on our 3 recordings only; baseline fails.
   - About 1080p local wall throughput is 18.3 FPS on one held-out clip.
5. **[Benchmark-1, 30 %] Acquisition ≤ 2 s from a random start — PARTIAL (R16).**
   - 95 of 3,380 simulated PS runs pass; median 5.33 s.
   - The analytic envelope bounds search coverage at about 45 % of the screen in 2 s at 5 °/s.
   - Do: improve cold search within the 10 °/s cap, and present the infeasibility explicitly in the GUI, report and logs.
6. **[Benchmark-1, 30 %] Tracking error, loss and reacquisition in simulated scenarios — PARTIAL (R17, R18, R19).**
   - Pass rates: 1251/3380, 1222/3380 and 293/650.
   - Jitter at ±5–20 px drives the error and loss failures; the max-error form is DERIVED to be unreachable above J ≈ 7 px.
   - The campaign engine (`fsoc-220b710ae742cd8f`) is not the current build, so it should be re-run.
7. **[Benchmark-1, 30 %] Disturbance definitions and coverage — PARTIAL (R22, R24, R25, G7a, G7b).**
   - "20 pixels" noise σ is implemented as 20 DN.
   - Atmosphere contrast/brightness is user-defined through the API only, not the GUI.
   - Platform motion defaults to `none`, not linear, and spiral exceeds the bound.
   - Turbulence is a simplified model, tested at unit level only, and does not broaden geometric targets.
   - Vibration was last measured at 0 % lock.
   - Neither turbulence nor vibration is in the campaign.
8. **[Benchmark-1, 30 %] Processing and update rate — PARTIAL (R20, R5, R15).**
   - Combined/max disturbance median core FPS is 16; full median3 under S&P is 17.
   - Sustained wall-clock 30 Hz cadence has never been measured.
9. **[Functional 20 % + Technical 20 %] "AI-assisted / AI-Based" — EXPERIMENTAL (H1, K17).**
   - The default path has no learned model.
   - The ML verifier is shadow-only, local video + green_laser only, and was trained on labels later declared invalid; its held-out operating point is not validated.
10. **[Functional 20 %] Standalone executable — MISSING (D1); hosted build lacks the PS Synthetic mode (K1).**
    - Only a Node launcher exists.
11. **[Functional 20 %] Operational success in a live demo — PARTIAL (K2).**
    - From a random start the system usually takes longer than 2 s to acquire.
    - Several PS parameters are API-only in the GUI: rectangle, atmosphere overrides, jitter semantics.
12. **[Technical 20 %] Technical report and documentation — PARTIAL (D3, D2, D4, K19).**
    - The report is about 6 pages, simulated-only in its performance section, has no figures and no PDF.
    - README is boilerplate; ESLint has 49 errors.
    - The manual has no screenshots and no Benchmark Lab section.
    - There is no presentation deck, and the optional video is MISSING (D4v).
13. **[Low weight, optional rows]** Multiple targets MISSING (R8b); optional spiral, sinusoidal and user-defined motions PARTIAL (R12b); "user-defined" shape limited to square/circle/rectangle (R9).

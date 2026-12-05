# SIH26169 — final requirements status (Phase 4A, 2026-10-02; Phase 4C update, 2026-10-03)

**Source of requirements:** `docs/audit/ps26169-20260924T192532Z-f310d486/official.txt`. Rows and IDs follow `docs/SIH26169_REQUIREMENTS_MATRIX.md` (Phase 2, 77 rows). Every status was re-decided from the Phase 3 and Phase 4A evidence. **Phase 4C (2026-10-03):** rows R16–R20, R24, K7, K11–K13 were updated from measured Phase 4C results only. Status changes: R20 and K13 move from PARTIAL to IMPLEMENTED (hosted Benchmark Lab 14.2 → 29.6 FPS).

**Status** (exactly one per row):

| Status | Meaning |
|---|---|
| **IMPLEMENTED** | Present in the PS path and exercised by a named check |
| **PARTIAL** | Implemented, but with a gap against the PS wording, or the threshold is met only in part of the measured population |
| **SIMULATED** | Met, but the only evidence is the simulation engine |
| **EXPERIMENTAL** | Exists but is off by default or not promoted |
| **UNVERIFIED** | Never exercised on the medium the PS names |
| **MISSING** | Not implemented |

**Measured criterion** (performance rows only):

| Value | Meaning |
|---|---|
| PASS | A measured value meets the PS threshold under the stated condition |
| FAIL | A measured value does not |
| — | No pass/fail threshold applies |

**PASS is never inferred from a simulated or derived value.** When a row is SIMULATED and PASS, the measurement is a simulation measurement and is labelled as such.

**Evidence keys:**

| Key | Source |
|---|---|
| GT1-e01 | `benchmarks/gt-ps-v1/results/eval-01/RESULTS.md` |
| GT1-e02 | `benchmarks/gt-ps-v1/results/eval-02/RESULTS.md` |
| AB | `docs/phase4a/acquisition-ab/AB_RESULTS.md` |
| DIST | `docs/phase4a/DISTURBANCE_CAMPAIGN.md` |
| BLINK | `benchmarks/gt-ps-v1/results/blink-01/BLINK_RESULTS.md` |
| FPS | `docs/phase4a/fps/*.json` |
| CAD | `docs/phase4a/checks/cadence-60s.json` |
| PKG | `docs/phase4a/checks/portable-test.json` |
| CV2 | confirm-v2 campaign |
| LIB | `src/lib/benchmark/real-video-results.json` |
| HW | `hardware-tests/README.md` |
| GT1-e03 | `docs/phase4c/results/EXP_A_EVAL03.md` (eval-03, 26 fresh videos; raw results in `optitrack-web-PHASE4C-RUN3/benchmarks/gt-ps-v1/results/eval-03*`) |
| P2 | `docs/phase4c/results/P2_TWO_METRICS.md` |
| DIST4C | `docs/phase4c/results/DIST_4C.md` |
| FPS1 | `docs/phase4c/fps1/FPS1_RESULTS.md` |
| ACQ4C | `docs/PHASE4C_ACQUISITION_MODEL_RESULTS.md`, `docs/phase4c/results/{D2_PULLIN,A3_CONFIRM}.md` |

## Summary

| Status | Count |
|---|---|
| IMPLEMENTED | 51 |
| PARTIAL | 20 |
| SIMULATED | 2 |
| EXPERIMENTAL | 1 |
| UNVERIFIED | 1 |
| MISSING | 2 |
| **Total** | **77** |

These counts come from the rows below, by script. Compared with Phase 2 (43 / 25 / 2 / 1 / 3 / 3), the moves are:
- **To IMPLEMENTED:** R5, R15 (sustained 30 Hz measured), G7b (vibration measured), D3, D4, K7.
- **MISSING to PARTIAL:** D1 (portable package).
- **UNVERIFIED to PARTIAL:** K9, K10 (synthetic-truth measured).
- **Unchanged at PARTIAL:** K19. Documentation is done, but there is no presentation deck or video.
- **Phase 4C (2026-10-03), PARTIAL to IMPLEMENTED:** R20 and K13. The hosted Benchmark Lab now measures 29.6 FPS (FPS-1). No other status changed. R16, R18 and R19 remain FAIL under their stated conditions.

## A. Coarse-alignment functions (L21–L31)

| ID | Requirement | Status | Measured criterion | Evidence |
|---|---|---|---|---|
| A1 | Observe the surrounding environment | IMPLEMENTED | — | Virtual camera renders its FOV; cold search (spiral / lawnmower) |
| A2 | Acquire and detect the remote terminal or beacon | IMPLEMENTED | — | Pixel-only detector; AB (100 % of runs acquire within 15 s with derived smear + lawnmower) |
| A3 | Estimate the position | IMPLEMENTED | — | Kalman / CGT; 48/48 check suite |
| A4 | Continuously adjust the pointing direction | IMPLEMENTED | — | PID + feed-forward; rate/accel-limited gimbal |
| A5 | Detect, identify and track a designated moving target by controlling a virtual camera | IMPLEMENTED | — | Closed loop; DIST nominal 20/20 |

## B. Camera parameters (rows 1–6)

| ID | Requirement | Status | Measured criterion | Evidence |
|---|---|---|---|---|
| R1 | Screen ≥ 2000×2000 (user-defined) | IMPLEMENTED | — | `scene` 2000–16000 px; GT-1 videos 2000×2000 |
| R2 | Monochrome FPA (optional colour) | IMPLEMENTED | — | 8-bit gray; RGB on the video path |
| R3 | 640×480 (user-defined) | IMPLEMENTED | — | Default 640×480. On MP4 input the native video raster is analysed (Benchmark-2 semantics). |
| R4 | FOV 4°×3° (user-defined) | IMPLEMENTED | — | Default 4×3 |
| R5 | Update rate ≥ 30 Hz | IMPLEMENTED | **PASS** (simulation, realtime, 60 s) | CAD: 1,800/1,800 frames, period p99 34.3–35.9 ms |
| R6 | Initial camera at screen centre | IMPLEMENTED | — | `scene_centre` |

## C. Target parameters (rows 7–12)

| ID | Requirement | Status | Measured criterion | Evidence |
|---|---|---|---|---|
| R7 | Beacon spot | IMPLEMENTED | — | Square / circle |
| R8a | 1 target (mandatory) | IMPLEMENTED | — | `count: 1` |
| R8b | Multiple targets (optional) | MISSING | — | — |
| R9 | Shape user-defined, default square | PARTIAL | — | Square, circle, rectangle; no free-form shape |
| R10 | Size 5–20 px, default 10 | IMPLEMENTED | — | GT1-e01 supplementary: 5 and 20 px pass every PS row |
| R11 | Initial location user-defined / random | IMPLEMENTED | — | random / position |
| R12a | Motions: linear, circular, figure-8, random | IMPLEMENTED | — | All four in simulation and GT-1 |
| R12b | Optional spiral / sinusoidal / user-defined motion | PARTIAL | — | Not in the PS profile |

## D. Camera motion (rows 13–15)

| ID | Requirement | Status | Measured criterion | Evidence |
|---|---|---|---|---|
| R13 | Pan 5–10 °/s, default 5 | IMPLEMENTED | — | Enforced; AB ran at 5 and 10 |
| R14 | Tilt 5–10 °/s, default 5 | IMPLEMENTED | — | As R13 |
| R15 | Update interval ≥ 20 Hz | IMPLEMENTED | **PASS** (simulation, realtime): 1,800 of 1,800 frames in 60 s; frame period p50 33.3 ms, p99 34.3–35.9 ms (nominal and combined-max) | CAD (30 Hz sustained) |

## E. Performance specifications (rows 16–20)

| ID | Requirement | Status | Measured criterion | Evidence |
|---|---|---|---|---|
| R16 | Acquisition ≤ 2 s | PARTIAL | **FAIL** from a random start (simulation): 14.4 % (5 °/s) / 12.1 % (10 °/s) of runs with the best arm (Phase 4A). **Phase 4D correction:** the 10 °/s figure was simulated with the legacy 24 px smear clamp; on the physical renderer it is **7.6 %** (`docs/PHASE4D_EVIDENCE_CLEANUP.md`). Phase 4C: 9–22 % at 5 °/s depending on the seed set (20.5 % pooled over 128 seeds), and 91–99 % within 2 s of first visibility (P2). The limit is coverage plus a ≈ 1.1 s handover. An EXPERIMENTAL fast pull-in (`pull_in: 'ptos'`) adds +9.1 pp at 10 °/s. DERIVED ceiling: 45 % / 82 %. **PASS** on video with the target in view: GT-1, corrected path, CGT, acquisition 0.27–0.97 s on 11/12 main videos (eval-01), 0.27–1.47 s on 11/12 (eval-02; linear_psmax took 2.17 s) and 0.23–1.10 s on 12/12 (eval-03). | AB, P2, ACQ4C, GT1-e01, GT1-e02, GT1-e03 |
| R17 | Tracking error ≤ 10 px | PARTIAL | **PASS** centroid error on synthetic Benchmark-2 video: RMSE 0.06–0.25 px on every corrected-path video (eval-01), 0.064–0.45 px over all 90 eval-02 rows and 0.056–0.216 px on the 12 eval-03 main videos (default arm); largest detection error on the main set 1.43 px. **FAIL** for tracking error under PS-max jitter: 9–19 px RMSE (eval-01) and 9.6–18.2 px (eval-02), the jitter floor (DERIVED). **FAIL** under jitter, vibration, platform ≥ 10 px/frame and turbulence 1.0 (DIST). **UNVERIFIED** on real optics (GT-0 pending). | GT1-e01, GT1-e02, GT1-e03, DIST |
| R18 | Target loss < 5 % | PARTIAL | Mixed. GT-1, CGT, default path: **PASS** in 4/12 main videos in eval-01, 6/12 in eval-02 and 4/12 in eval-03 (clean / noise only); **FAIL** under PS-max (25–59 % eval-01, 28.8–70.7 % eval-02, 12.2–57.3 % eval-03, including 8 extra PS-max videos). Phase 4C experimental arms reached < 5 % on PS-max: E1 9/12 videos, E2 11/12. Both failed their false-lock guard (3 videos vs a limit of 2) and are not promoted. Full-frame coast search is now killed for the PS path. Experimental full-frame coast search: PS-max 6.1–16.1 %, still FAIL, and it failed its false-lock guard. Simulation, target in view: **PASS** for noise, jitter (CGT), vibration (CGT), turbulence ≤ 1.0 (CGT). Re-confirmed on the physical-smear renderer (DIST-4C: one run of 680 changed) and for the atmosphere family (160/160). | GT1-e01, GT1-e02, GT1-e03, DIST, DIST4C |
| R19 | Reacquisition ≤ 1 s | PARTIAL | GT-1 default path: **PASS** in 5/12 videos (eval-01), 8/12 (eval-02) and 5/12 (eval-03; 13/24 occlusion events). FAIL where the coast prediction leaves the search window (curved occlusions; eval-02 figure8 1.87 s; eval-03 figure8 / random 2.07–2.17 s). EXPERIMENTAL E1 reached 24/24 events but failed its false-lock guard. | GT1-e01, GT1-e02, GT1-e03, BLINK |
| R20 | Processing ≥ 20 FPS | IMPLEMENTED | **PASS** in simulation under 7-shard load, per run: 0 of 140 runs below 20 FPS over two independent runs (combined/max, salt & pepper, and PS noise with Poisson at 23.7–44.3 FPS). Under that load, single frames in the PS noise + Poisson cell exceed 50 ms 2.9 % of the time (p99 55–56 ms). **PASS** on the local video path (2000×2000, CGT, 45–99 FPS). **PASS** in the hosted Benchmark Lab at 2000×2000 after FPS-1: 29.6–29.7 FPS on a quiet machine (the 30 fps source rate) and 23.7–23.8 FPS under heavy concurrent load (before FPS-1: 14.2 idle). | FPS, FPS1 |

## F. Disturbances (rows 21, 2, 3, 4, 5)

| ID | Requirement | Status | Measured criterion | Evidence |
|---|---|---|---|---|
| R21 | Salt & pepper ~10 %, Gaussian, Poisson (one or more) | IMPLEMENTED | — | DIST: all noise cells pass every PS row (simulation) |
| R22 | Max noise σ 20 "pixels" | PARTIAL | — | σ in DN (8-bit grey levels); documented reading |
| R23 | Camera jitter ±20 px/frame | IMPLEMENTED | — | Excursion / bounded-step; DIST 5–20 |
| R24 | Atmosphere: clear / haze / fog / rain / low light, user-defined contrast and brightness | PARTIAL | — | Presets plus API overrides; GUI presets only; contrast and brightness not independent. Phase 4C DIST-4C: haze / fog / rain / low light × 2 motions × 2 trackers, 160/160 runs pass PS-17 / PS-18 at the configured strength (simulation; this did not stress the detector). |
| R25 | Platform motion ±20 px/frame, default linear | PARTIAL | — | Default pattern `none`; DIST 5–20 linear |

## G. Expected-solution capabilities (L76–L89)

| ID | Requirement | Status | Measured criterion | Evidence |
|---|---|---|---|---|
| G1 | Configurable virtual environment | IMPLEMENTED | — | Schema + GUI form (local). Hosted: no Synthetic mode. |
| G2 | One or more moving targets | IMPLEMENTED | — | One moving target ("more" is optional: R8b) |
| G3 | Movable virtual camera | IMPLEMENTED | — | — |
| G4 | Automatic beacon detection | IMPLEMENTED | — | GT1-e01: 89–100 % detection on clean/noise videos |
| G5 | Continuous CV tracking | IMPLEMENTED | — | — |
| G6 | Control and reposition the camera | IMPLEMENTED | — | — |
| G7a | Atmospheric turbulence | PARTIAL | — | Model without phase screen; now measured in DIST (lock 97 % CGT at level 1.0) |
| G7b | Platform vibration | IMPLEMENTED | — | DIST: measured at three levels (baseline loses lock; CGT 88–97 %) |
| G7c | Camera motion | IMPLEMENTED | — | Jitter, platform, gust |
| G7d | Noise in the camera feed | IMPLEMENTED | — | — |
| G8 | Real-time statistics | IMPLEMENTED | — | Live tiles; SSE; Benchmark Lab per-frame |

## H. AI

| ID | Requirement | Status | Measured criterion | Evidence |
|---|---|---|---|---|
| H1 | "AI-Based" / "AI-assisted" | EXPERIMENTAL | — | Classical CV + adaptive estimation (CGT). The ML verifier is shadow-only and its labels are invalid. |

## I. Deliverables

| ID | Requirement | Status | Measured criterion | Evidence |
|---|---|---|---|---|
| D1 | Standalone executable application | PARTIAL | — | **Portable macOS package built and tested in a clean environment** (PKG 11/11: bundled Node and FFmpeg, PS simulation and report, MP4 with truth, Benchmark Lab in a browser). Not a single-file executable; not tested on a second machine or Windows. |
| D2 | Modular, documented source | PARTIAL | — | Modular `src/`; README rewritten. 49 ESLint errors remain (pre-existing, 0 added). |
| D3 | Technical report (10–15 pp) | IMPLEMENTED | — | `docs/TECHNICAL_REPORT.md`: all required sections, measured results, 4 figures |
| D4 | User manual | IMPLEMENTED | — | `docs/USER_MANUAL.md`: installation, operation, parameters with units, GUI, Benchmark Lab |
| D4v | 3–5 min video (optional) | MISSING | — | — |
| D5 | Automatic performance report | IMPLEMENTED | — | `docs/PERFORMANCE_LOG.md`; real example from the portable package |

## J. Performance-log fields

| ID | Field | Status | Measured criterion | Evidence |
|---|---|---|---|---|
| L1 | Simulation duration | IMPLEMENTED | — | `duration_s`, `wall_duration_s` |
| L2 | FPS | IMPLEMENTED | — | `processing_fps`, `wall_throughput_fps` |
| L3 | Acquisition time | IMPLEMENTED | — | `acquisition_time_s` |
| L4 | Average tracking error | IMPLEMENTED | — | `truth_pointing_error_px.mean`, `centroid_error_px.mean` |
| L5 | Maximum tracking error | IMPLEMENTED | — | `.max` |
| L6 | Lock retention rate | IMPLEMENTED | — | `lock_retention_percent` |
| L7 | Processing time | IMPLEMENTED | — | `processing_ms` |

## K. Evaluation criteria

**Functional verification (20 %):**

| ID | Requirement | Status | Measured criterion | Evidence |
|---|---|---|---|---|
| K1 | All mandatory functions | PARTIAL | — | All present locally. The AI component is experimental (H1); standalone is partial (D1). |
| K2 | Operational success | PARTIAL | — | The GUI default now acquires: derived smear; median 6.5 s with the default baseline tracker at 5 °/s, 57 % within 15 s. With CGT + lawnmower: 100 % within 15 s. Rarely within 2 s (R16). |
| K3 | GUI | IMPLEMENTED | — | Mission Control, Benchmark Lab, Guide; browser checks |

**Benchmark Performance-1 (30 %):**

| ID | Requirement | Status | Measured criterion | Evidence |
|---|---|---|---|---|
| K4 | Execution of the scenario | IMPLEMENTED | — | GUI, API, portable package |
| K5 | Log of centroiding error | IMPLEMENTED | — | Per-frame CSV/NDJSON |
| K6 | Automatic performance logs | IMPLEMENTED | — | As D5 |

**Benchmark Performance-2 (30 %):**

| ID | Requirement | Status | Measured criterion | Evidence |
|---|---|---|---|---|
| K7 | MP4 @30 fps, full screen with noise and moving spot | IMPLEMENTED | — | Corrected PS path, native raster; 58 GT-1 videos (eval-01 + eval-02 + eval-03) |
| K8 | PTZ bypassed; video as input | IMPLEMENTED | — | — |
| K9 | Centroiding error vs predefined values | PARTIAL | **PASS** vs synthetic truth (RMSE ≤ 0.25 px eval-01, ≤ 0.45 px eval-02). Evaluator values unknown; real optics UNVERIFIED (GT-0). | GT1-e01, GT1-e02 |
| K10 | RMSE | PARTIAL | As K9 | — |
| K11 | Acquisition / reacquisition on video | PARTIAL | Acquisition PASS (target in view) in 11/12 + 11/12 + 12/12; reacquisition PASS in 5/12 (eval-01), 8/12 (eval-02) and 5/12 (eval-03) | GT1-e01, GT1-e02, GT1-e03 |
| K12 | Lock retention on video | PARTIAL | CGT: 4/12 (eval-01), 6/12 (eval-02) and 4/12 (eval-03) videos with loss < 5 % (default path); real video 81.6–94.9 % retention (no ground truth) | GT1-e01, GT1-e02, LIB |
| K13 | FPS on video | IMPLEMENTED | **PASS** local path (45–99 FPS, CGT, 2000×2000); **PASS** hosted page after FPS-1 (29.6–29.7 FPS quiet, 23.7 under load; before: 14.2) | FPS, FPS1 |

**Technical evaluation (20 %):**

| ID | Requirement | Status | Measured criterion | Evidence |
|---|---|---|---|---|
| K14 | Understanding of the problem | IMPLEMENTED | — | Report §1 |
| K15 | Architecture and design | IMPLEMENTED | — | Report §2 |
| K16 | Selection of algorithms | SIMULATED | — | Choices justified by pre-registered SIMULATED A/Bs and synthetic-truth video (no real-optics truth yet) |
| K17 | AI and computer vision | PARTIAL | — | CV implemented and measured; AI experimental (H1) |
| K18 | Innovation and novelty | SIMULATED | — | CGT gains measured on simulation and synthetic truth (e.g. jitter lock 79–97 % vs 0–24 %) |
| K19 | Documentation and presentation | PARTIAL | — | Report, manual, README and performance log done; **no presentation deck or video** |
| K20 | Technical discussion / Q&A | UNVERIFIED | — | Live activity |

## Hardware (context only — the PS is Software-category)

| Level | Items |
|---|---|
| FULLY VERIFIED HARDWARE | Phone frame rate and drops; servo range and direction; tilt calibration |
| PARTIAL HARDWARE | Detector, tracker and closed loop on the rig |
| MOCK | Web control (T2 MOCK_PASS), serial-fault SAFE_STOP |
| UNVERIFIED | Photon-to-motion latency; 3D-printed gimbal |

No firmware was flashed. The test scripts for every open item are in `hardware-tests/`.

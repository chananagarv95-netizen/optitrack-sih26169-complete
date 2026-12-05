# OptiTrack — Dark-Horse Stack

Date 2026-09-29. **Research only — no code, CAD or existing document was changed.**

Companion files (same folder):
[COMPETITOR_VIDEO_INSIGHTS.md](COMPETITOR_VIDEO_INSIGHTS.md) ·
[COMPETITOR_FEATURE_GAP_MATRIX.md](COMPETITOR_FEATURE_GAP_MATRIX.md) ·
[RESEARCH_TO_FEATURE_MAPPING.md](RESEARCH_TO_FEATURE_MAPPING.md) ·
[DARKHORSE_IMPLEMENTATION_ROADMAP.md](DARKHORSE_IMPLEMENTATION_ROADMAP.md) ·
[DARKHORSE_DEMO_FLOW.md](DARKHORSE_DEMO_FLOW.md) ·
[DARKHORSE_EVIDENCE_PLAN.md](DARKHORSE_EVIDENCE_PLAN.md) ·
[DARKHORSE_FEATURE_MATRIX.csv](DARKHORSE_FEATURE_MATRIX.csv) ·
raw independent sweep: [_raw/INDEPENDENT_GITHUB_YT_FINDINGS.md](_raw/INDEPENDENT_GITHUB_YT_FINDINGS.md)

Labels used throughout: **MEASURED** (in an existing OptiTrack evidence file, path given) · **DERIVED** (our arithmetic under stated assumptions, not a run) · **PROPOSED** (not built) · **SOURCE-REPORTED** (an external author's claim).

---

## 0. The one-paragraph answer

OptiTrack does not need more subsystems. It needs to **stop rejecting its own correct detections** and to **know — and prove — where the PS thresholds are physically reachable**. The existing evidence shows that the detector is not the bottleneck: under ±5 px/frame jitter the detector finds the beacon on 100 % of frames but only 59.6 % pass the Kalman NIS gate, and acquisition takes 7.9 s; at ±10 px it never locks (MEASURED, `docs/audit/ps26169-20260924T192532Z-f310d486/experiments/jitter-5.json`, `jitter-10.json`). On sealed real footage detection is 82.6–100 % but truth-verified lock retention is 56.6–95.6 %, and the failure tables attribute most lock losses to `TRACKER_STATE` (gating/dwell/coast) (MEASURED, `docs/implementation/phase2-20260926/README.md` §2E–2F). The fix already exists **in our own hardware tracker** (`SOFTWARE-FINAL-SOFTWAREONLY/tracker/state_machine.py`: physical-plausibility gate for identity + covariance inflation for statistically large but plausible innovations) but not in the web SIH26169 engine. The dark-horse stack is therefore:

> **Consistency-Governed Tracking (CGT)** — one loop in which *identity* is decided by physics, *model adequacy* is decided by NIS statistics, the filter re-tunes its own noise within bounds, the lock is declared on the estimate rather than on a jittery single frame, the posterior survives a loss and shapes the search, and a **live PS Feasibility Envelope** tells the judge, before each run, whether the PS threshold is reachable at all.

Everything else is either already built (keep it), hardening (do it), or optional.

---

## 1. Which OptiTrack is "current"

| Line | Path | Role | State |
|---|---|---|---|
| **OptiTrack-web** (SIH26169 core) | `~/Projects/OptiTrack-RED-DEMO-phase2-20260925T194354Z` (branch `feature/red-light-demo`, HEAD `f310d486`, uncommitted Phase 1A/1B/2/2.5 work) | Virtual camera, pixel-driven closed loop, MP4 Benchmark-2 path, live camera, dashboard, reports | 47-row compliance matrix: PASS 24 / PARTIAL 21 / FAIL 1 (DEL-01 executable) / NOT VERIFIED 1 (DEL-03 report). Overall performance NOT VERIFIED |
| **OptiTrack-HW** (physical laser tracker) | `~/SIH-Optical-Tracking-Phase1/SOFTWARE-FINAL-SOFTWAREONLY` (release `1.0.0-softwareonly`) | Phone camera → detector → Singer KF + 7-state machine → Codex ESP32 → 2×MG996R | 126/126 tests, 12/12 simulated scenarios, 3 real recordings; **no hardware connected yet** |

The PS is a *software* problem (Category: Software). OptiTrack-web is the submission; OptiTrack-HW is an optional real-world bridge and a **source of already-written logic** (the two-gate tracker) that the web engine lacks.

---

## 2. Complete-solution capability map (PS §11 audit)

Status key: ✓ implemented and evidenced · ◐ partial / measured failure · ○ missing. "Evidence" cites the file that supports the status.

| Capability | Status | What exists | Gap that matters | Evidence |
|---|---|---|---|---|
| PERCEPTION | ✓ | Sigma-clipped background, k·σ threshold, PSF-consistency test (rejects glints), shape/extent checks for squares, sub-pixel intensity-weighted centroid, green/red real-laser profiles, optional median preprocess | Raw 10 % salt-and-pepper → wrong target (655 px); median fixes it but costs throughput (33.7 FPS core); independent rectangular 5×20 targets absent | `src/sim/detector.ts`, gap analysis table (salt-raw, salt-median), PS-10 |
| MEASUREMENT QUALITY | ◐ | SNR → R rule; per-candidate rejection reasons in video evidence | R ignores jitter/blur/saturation; no residual-calibrated error model | `estimator.ts rFromSnr`, Phase 2 `*.events.json` |
| ESTIMATION | ✓ | Web: per-axis CV KF on absolute bearing (encoder + offset). HW: Singer 3-state per axis | Axes accept/reject sequentially (one axis can update while the pair is rejected) | `estimator.ts`, `tracker/filter.py`, national study §2 |
| UNCERTAINTY | ◐ | Covariance propagation, σ-scaled gate radius, per-axis NIS reject at 25, NIS logged in video rows | Gate is the *only* identity test; no consistency monitor; circle not ellipse; no NEES in sim | `engine.ts` §5, `video-tracker.ts` L145 |
| SUPERVISION | ◐ | 5-state SM with hysteresis and dwell; alerts with message/action; display-only "autonomy supervisor" | Frame-count dwell; lock tested on raw per-frame error; video path drops TRACKING on a single rejected frame; two supervisors (authoritative SM + derived display) | `stateMachine.ts`, `video-tracker.ts` L96–108, `lib/telemetry/supervisor.ts` |
| ACQUISITION | ◐ | Open-loop expanding spiral | Straight-line acquisition 2.33–2.40 s (> 2 s); no statement of what is physically reachable in 2 s | gap analysis: linear-seed1/42/4242 |
| TRACKING | ◐ | PID + FF, mean centroid error 0.08–0.7 px nominal | ±10–20 px/frame jitter → never locks; combined-moderate → never locks | jitter-10/15/20, combined-moderate |
| PREDICTION | ✓ | Coasting on KF prediction (2.6 s max); HW path PREDICT state with freshness + σ limit | Web resets the estimator when coast expires → posterior discarded | `engine.ts` L367–372 |
| REACQUISITION | ◐ | Spiral restart at current camera pose; video reacquisition dwell | dropout-1s total reacquisition 1.033 s; search ignores the retained covariance | dropout-1s.json |
| CALIBRATION | ◐ | HW: px/deg, image sign, latency, profiles with provenance (not yet run on hardware). Web video: FOV is an *uncalibrated assumption* (1.2×0.67) | No calibration for video angular scale; no self-check | `calibrate.py`, `FINAL_DEMO.md` |
| DISTURBANCE HANDLING | ◐ | S&P, Gaussian, Poisson, jitter, 5 atmosphere presets, platform motion, vibration modes, OU angle-of-arrival wander, PSF broadening, log-normal scintillation, gust, occlusion, glint | Unit semantics (noise DN vs "pixels", ±J excursion), no independent brightness/contrast sliders; vibration modes above frame Nyquist | PS-22..25 rows |
| CONTROL | ✓ | PID + target-rate feed-forward + conditional anti-windup; per-axis rate/accel limits | — | `controller.ts`, `actuator.ts` |
| ACTUATOR MODEL | ✓ | Web: rate/accel saturation + first-order lag + encoder LSB. HW: pose model with latency, backlash, deadband; Codex firmware core in simulation | HW numbers are ASSUMED until bench characterization | `actuator.ts`, HW qualification report §2 |
| FAILURE HANDLING | ✓ | Web: coast/degrade/search, failure-injection panel. HW: serial/camera/frame/e-stop/lease faults tested | Reasons are free text, not a code vocabulary shared by report and UI | `FailureInjectionPanel.tsx`, HW report §5 |
| QUALIFICATION | ◐ | 38 Phase-0 diagnostics with PASS/FAIL/NOT VERIFIED threshold observations and failure causes; 12-trial validation lab; frozen evaluation protocol with block bootstrap | No multi-seed acceptance campaign; no envelope; no paired A/B | gap analysis, `validationHarness.ts`, `PS26169_PHASE2_EVALUATION_PROTOCOL.md` |
| REAL-VIDEO BENCHMARK | ✓ | MP4 ingestion with PTS, native-coordinate reference scoring, sealed held-out, failure breakdown, AI-labelled truth audited | Official evaluator data unavailable; development labels invalid (halo); lock retention ≪ detection | Phase 2, Phase 2.5 READMEs |
| HARDWARE-IN-LOOP | ○ | HW software complete, firmware core simulated | Nothing physical measured | HW report §6 |
| EVIDENCE / TRACEABILITY | ✓ | Compliance matrix, evidence schema, config/source hashes, deterministic replay, sealed-data freezes | Full automatic manifest on every path (U-04) | compliance matrix |
| DEMO / OPERATOR UX | ◐ | Dashboard (sim/MP4/live), gate circle, prediction ring, trail, lock-quality gauge, failure injection, reports JSON/CSV/NDJSON, 3D mission scene | **No standalone executable (DEL-01 FAIL)**, no 10–15 p report, no consolidated manual | DEL-01..04 |

**Reading of the map:** OptiTrack is already ahead of the field on evidence discipline (sealed held-out, truth isolation, deterministic replay — see the gap matrix). Its weakness is **measured PS performance under the PS's own disturbance ranges**, and the three delivery artefacts.

---

## 3. Architecture layers — keep, extend, or leave alone (PS §9)

| # | Layer | Have? | Decision |
|---|---|---|---|
| 1 | Perception | Yes | Keep. Only harden impulse noise (ROI-restricted median, Step 1) |
| 2 | Measurement quality | Partly | **Extend** — R becomes adaptive (T1-A); image-feature R model is Tier 2 |
| 3 | Estimation | Yes | Keep the CV filter; make acceptance joint across axes |
| 4 | Uncertainty | Partly | **Extend** — pre-gate joint NIS, consistency monitor, ellipse (T1-A) |
| 5 | Supervision | Yes | **Extend, don't duplicate** — reason codes and time-based estimate lock inside the existing SM (T1-B); retire the derived display supervisor into those codes |
| 6 | Acquisition / reacquisition | Partly | **Extend** — warm/cold policy using the retained posterior (T1-C) |
| 7 | Control | Yes | Keep |
| 8 | Actuator model | Yes | Keep; HW characterisation is Tier 2 |
| 9 | Qualification | Partly | **Extend** — PS campaign + paired A/B (T1-E) |
| 10 | Failure analysis | Partly | **Extend** — Feasibility Envelope separates "physics says no" from "our bug" (T1-D) |
| 11 | Evidence | Yes | Keep; add feasibility label and reason codes to reports |
| 12 | Demonstration | Yes | Keep; add the CGT A/B split view and envelope panel only |

No new layer is added. Two layers (4, 10) gain the one piece each is missing.

---

## 4. Combination features (PS §8) — the loops that matter

| Loop | Components already present | Missing link | Result |
|---|---|---|---|
| **L1 Identity/adequacy split** | detector SNR + shape, KF covariance, NIS, state machine | physical-plausibility gate (exists in OptiTrack-HW), joint pre-gate NIS, bounded Q/R adaptation | true detections no longer rejected under jitter/manoeuvre; distractors still rejected (T1-A) |
| **L2 Estimate-based lock** | posterior error, covariance, hysteresis | lock on filtered error in seconds, not raw frames | lock survives per-frame jitter the camera cannot remove (T1-B) |
| **L3 Posterior → search → time-to-lock** | coasting prediction, spiral generator, rate limits, acquisition/reacq metrics | keep posterior at loss; ellipse-bounded warm search; FOV-spaced cold search | reacquisition decided by uncertainty, measured by time-to-relock (T1-C) |
| **L4 Envelope → benchmark → classification → replay** | Phase-0 threshold observations, failure causes, deterministic replay, run history | analytic feasibility per scenario + multi-seed campaign with CIs | every failure is labelled *physically infeasible* or *ours to fix*, with a replayable run (T1-D + T1-E) |
| L5 Prediction + measured latency + slew limit | HW aim-ahead (disabled), pose model, calibrate `t` | bench-measured latency and servo model | lead enabled only after measurement (Tier 2, HW) |
| L6 Calibration + uncertainty + self-check | HW calibration profiles with provenance | held-out residual check that disables a bad profile | Tier 2 (HW) |
| L7 Sim + real video + HW parameters + residuals | sim, MP4 path, HW pose model | model-vs-observation residual monitor | Tier 2 / experimental until hardware exists |

L1–L4 together are the signature. L5–L7 are the real-world bridge.

---

## 5. Signature capability (PS §10)

**Name:** Consistency-Governed Tracking with a live PS Feasibility Envelope.

| Step | What happens (per frame / per run) |
|---|---|
| INPUT | detection candidate (u, v, SNR, shape), KF prediction x⁻, P⁻, timestamps; run config (FOV, slew limits, declared jitter bound, dwell constants) |
| INFERENCE | (1) *Is it the same target?* — physical gate: \|ν\| ≤ v_max·Δt_since_accept + J_max + margin. (2) *Is my model still adequate?* — joint 2-DOF NIS d² = νᵀS⁻¹ν, computed **before** any gate, compared with χ²₂; windowed mean NIS against the two-sided χ² band |
| DECISION | ACCEPT · ACCEPT_MANEUVER (inflate P/Q, bounded) · ACCEPT_NOISE_ADAPT (R̂ from windowed covariance matching, bounded) · REJECT_IMPLAUSIBLE · REJECT_SHAPE; lock / degrade / lose on the *estimate* in seconds; WARM vs COLD search |
| ACTION | controller drives on the estimate; warm search sweeps the propagated χ²₂(0.99) ellipse at the slew limit; cold search runs a FOV-spaced spiral over the screen |
| MEASUREMENT | accepted-true-detection rate, truth-verified lock retention, acquisition/reacquisition time, false-lock events, % of NIS windows inside the band, NEES (sim only) |
| EXPLANATION | reason code on every decision and state change; before the run, the envelope states which PS rows are reachable for this config; after the run, each miss is labelled *infeasible-under-assumptions* or *in-envelope failure* with a replay link |

**Why it is memorable in < 60 s:** the judge turns jitter to ±10 px. Left pane (current baseline): never locks, NIS gate red. Right pane (CGT): R̂ climbs to ≈ jitter², NIS returns into the χ² band, lock declared, error stays at the jitter floor that the envelope predicted before the run. Both panes use the same seed and disturbance stream.

**Why it is not a buzzword:** every element is textbook (Bar-Shalom/Li/Kirubarajan consistency tests and adjustable process noise; Mehra / Mohamed–Schwarz innovation-based adaptive estimation; Singer manoeuvre model). **Several pieces already exist in competitor code** — NIS gating (AstraLock-X, Atulya, HORIZON, ASTRAQ), NIS-adaptive Q (HORIZON), IMM (AstraLock-X, HORIZON), posterior-driven recovery search (AstraLock-X, Atulya), a heuristic pre-run trackability check (FSOC Track Lab) — see [COMPETITOR_FEATURE_GAP_MATRIX.md](COMPETITOR_FEATURE_GAP_MATRIX.md). The contribution is therefore narrower and checkable: the **identity/adequacy split with jitter-adaptive R** that fixes OptiTrack's measured failure, the **measured before/after on the PS's own disturbance ranges**, **truth-verified lock**, and an **analytic** feasibility label checked against the campaign — see novelty classes in [RESEARCH_TO_FEATURE_MAPPING.md](RESEARCH_TO_FEATURE_MAPPING.md) §6. In the 12 competitor videos sampled, none showed a lock held at PS-max jitter, a failure replay, or a run-time reason for a lock loss.

**Why this and not the others in the PS §10 list:**

| Candidate | Verdict | Reason |
|---|---|---|
| A. Uncertainty-aware autonomous reacquisition | **Inside the signature (T1-C)** | Only worth it once the filter's covariance is consistent (T1-A) |
| B. Live acquisition envelope | **Inside the signature (T1-D)** | Directly answers PS-16/17/19 feasibility; cheap; rare among competitors |
| C. Self-calibrating boresight | Tier 2 (HW) | Needs hardware; parameters confounded with target motion |
| D. Failure-boundary explorer | Tier 2 | Builds on T1-E; worthless before the campaign exists |
| E. Actuator-aware predictive tracking | Tier 2 (HW) | Web FF already exists; HW lead was *measured to destabilise* the loop until latency is measured |
| F. Confidence + covariance supervisor | **Inside the signature (T1-A/B)** | This is the fix for the measured failure |
| G. Automatic benchmark generator | **Inside (T1-E)** | Reuses Phase-0/validation-lab scaffolding |
| H. Digital-twin residual monitor | Experimental | No physical twin yet |
| I. Degradation-aware gain scheduling | Rejected for now | No measured controller-bandwidth failure; the failures are estimation/supervision |
| J. Evidence-linked qualification engine | **Already exists** | Compliance matrix + evidence schema; extend with feasibility labels only |

---

## 6. CORE — existing capabilities that must remain (do not rewrite)

1. Pixel-only perception behind the **truth boundary** (`engine.ts` §"TRUTH BOUNDARY"). Competitor audits found truth leakage in several repositories; this is OptiTrack's strongest defensible property.
2. Absolute-bearing CV Kalman filter, SNR-derived R floor, covariance-sized gate.
3. 5-state machine with hysteresis (extended, not replaced).
4. PID + feed-forward + anti-windup; explicit per-axis rate/acceleration actuator contract.
5. Full PS disturbance set and the Phase 1B geometry/limits contract.
6. MP4 ingestion with PTS, native-coordinate reference scoring, sealed held-out protocol, failure-cause classification.
7. Deterministic replay, config/source hashing, compliance matrix and evidence schema.
8. ML verifier kept in **SHADOW** only.
9. Scoped, non-fabricated PS compliance status in the GUI (U-02) — competitors' PASS cards show PASS at 7 FPS or LOCKED at 55 px; ours must stay honest.
10. Live-camera path and own real-laser recordings — 0 of 12 competitor videos showed a live camera.
11. OptiTrack-HW: two-gate tracker, safety states, protocol tests, simulated firmware.

---

## 7. TIER 1 — implement now (smallest set that changes PS outcomes)

Each item names the exact module, input, output, algorithm, state-machine interaction, UI, test and acceptance metric. Numeric gates are **PROPOSED** engineering gates, not predictions.

### T1-A · Two-gate association + consistency-adaptive noise (the CGT core)

- **Modules:** `src/sim/estimator.ts` (joint accept, pre-gate NIS, adaptive R/Q), `src/sim/perception.ts` (pass reason codes), `src/sim/config.ts` (new `KALMAN.*` keys), `src/lib/fsoc-scout/video-tracker.ts` (same policy in the MP4 path). Port logic from `SOFTWARE-FINAL-SOFTWAREONLY/tracker/state_machine.py` (physical gate + manoeuvre inflation) — reuse, don't reinvent.
- **Input:** detection (u, v, snrDb, shape metrics); x⁻, P⁻; Δt since last accepted update; config `v_max_target_deg_s`, `jitter_bound_px` (declared operating bound, an operator parameter — **not** the injected truth), `r_max`, `q_scale_max`, window N.
- **Output:** `decision ∈ {ACCEPT, ACCEPT_MANEUVER, ACCEPT_NOISE_ADAPT, REJECT_IMPLAUSIBLE, REJECT_SHAPE, NO_DETECTION}`; `nis_joint_pregate`; `r_hat_px2`; `q_scale`; `nis_window_mean`, `consistency ∈ {CONSISTENT, OVERCONFIDENT, UNDERCONFIDENT}`; 2×2 posterior covariance → ellipse (semi-axes √(c·λᵢ), c = χ²₂(p)).
- **Algorithm:**
  1. Physical identity gate per axis: \|νᵢ\| ≤ v_max·Δt + J_max·IFOV + m. Fail → `REJECT_IMPLAUSIBLE` (distractor, glint, decoy).
  2. Joint d² = νᵀS⁻¹ν on the **selected candidate before gating** (records the statistic the arXiv 2512.18508 contraction result says a post-gate log would bias).
  3. d² > χ²₂(0.999) = 13.8 but physically plausible → `ACCEPT_MANEUVER`: inflate P as OptiTrack-HW does (P += diag(ν², (ν/Δt)²)) or multiply Q by a bounded factor that decays back to 1.
  4. R̂ by windowed covariance matching over the last N accepted innovations, R̂ = clamp(mean(ννᵀ) − HP⁻Hᵀ, R_snr, R_max) (Mehra 1970; Mohamed & Schwarz 1999). R_snr (the existing SNR rule) stays the floor.
  5. Consistency monitor: mean NIS over N = 30 frames against [χ²₆₀,0.025/30, χ²₆₀,0.975/30] = [1.35, 2.78]. Consecutive frames are correlated, so this is a **health indicator**, not a hypothesis test; the formal NIS/NEES check is done across independent seeds in T1-E.
  6. Both axes accept or reject together.
- **State machine:** ACCEPT* counts as a good frame for dwell; REJECT_* counts as a miss; the decision becomes the DEGRADED sub-reason.
- **UI:** NIS strip chart with the χ² band (existing `TelemetrySpark`), R̂ shown in px, a decision chip, gate drawn as an ellipse instead of a circle.
- **Tests:** (a) synthetic jitter J ∈ {0, 5, 10, 15, 20} px, 20 seeds each: accepted-true-detection rate; (b) far distractor always `REJECT_IMPLAUSIBLE`; (c) acceleration step accepted within ≤ 3 frames; (d) existing Phase 1A/1B suites unchanged; nominal non-timing outputs diffed and reported.
- **Acceptance (PROPOSED):** accepted-true-detection rate ≥ 95 % for J ≤ 20 px; **no increase** in false-lock events against baseline (paired, same exogenous streams); ≥ 90 % of NIS windows CONSISTENT in nominal scenarios.

### T1-B · Estimate-based, time-based lock declaration

- **Modules:** `src/sim/stateMachine.ts`, `src/lib/fsoc-scout/video-tracker.ts`, `src/sim/config.ts` (`TRACK.*Dwell` → seconds).
- **Input:** posterior pointing error ê = x̂ − encoder and its σ; exposure timestamps; decision stream from T1-A.
- **Output:** state + reason; `lock_basis = 'estimate'`.
- **Algorithm:** dwell in seconds (e.g. lock 0.27 s, unlock 0.40 s, reacquire 0.07 s — today's frame counts at 30 Hz); lock test on the filtered error, \|ê\| + k·σ_ê < lockEnter; hysteresis retained; in the MP4 path a TRACKING track tolerates misses up to `t_predict` (as OptiTrack-HW's PREDICT) before DEGRADED.
- **Guard against gaming:** every report keeps **truth-verified lock retention** (already implemented in Phase 2) beside state-based retention. A lock that the scorer's truth contradicts is a false lock and is counted.
- **UI:** state badge shows the reason and the lock basis.
- **Tests:** J = 20 px synthetic; occlusion 0.25/0.8 s; real dev clips with the *new* saturated-core labels (Phase 2.5 found the old dev labels invalid).
- **Acceptance (PROPOSED):** zero "TRACKING while truth error > lockExit for > 0.2 s" events in sim; on dev clips, truth-verified lock retention ≥ correct-detection rate − 3 pp.

### T1-C · Warm/cold acquisition and reacquisition from the retained posterior

- **Modules:** `src/sim/engine.ts` step 7 (stop `estimator.reset()` on coast expiry; keep posterior + age), `src/sim/controller.ts` `SpiralSearch` (parametrised centre, pitch, bound, orientation), `src/sim/config.ts` `SCAN.*`.
- **Input:** posterior (x, P, age); FOV extents; per-axis slew limits; PS screen bounds.
- **Output:** mode (`SEARCH_WARM` / `SEARCH_COLD`, as SCANNING sub-reasons, not new states); waypoints; predicted time-to-cover; ellipse.
- **Algorithm:** WARM when age < validity horizon and the χ²₂(0.99) ellipse is coverable within the remaining reacquisition budget → elliptical spiral centred on the propagated prediction, pitch ≤ 0.8 × FOV minor extent, at the slew limit; if the ellipse is covered without a confirmed detection → one inflation → COLD. COLD: FOV-spaced spiral from the prior (or screen centre) at the slew limit. Vocabulary borrowed from SDA OCT "warm/cold start" (terminology only).
- **UI:** ellipse + planned path + time-to-cover on the world view.
- **Tests (paired, identical exogenous streams):** occlusion {0.25, 0.5, 1, 2, 3} s × 4 PS motions × 20 seeds, policies {current reset+spiral, predicted-centre only, covariance-bounded}; cold acquisition from 50 random starts.
- **Acceptance (PROPOSED):** inside the envelope's feasible region, P(reacquired ≤ 1 s after visibility returns) ≥ 95 % and P(acquired ≤ 2 s) ≥ 95 %, both with Clopper–Pearson intervals; covariance-bounded search is **kept only if** it beats predicted-centre spiral with a paired interval excluding zero — otherwise ship the simpler one and say so.

### T1-D · Live PS Feasibility Envelope

- **Modules:** new pure module `src/sim/envelope.ts`; one panel in `LiveBackendConsole.tsx` / `ValidationLabPanel.tsx`; a `feasibility` block in the run report.
- **Input:** FOV, resolution, screen size, per-axis slew limits, declared jitter bound, target motion bounds, dwell constants, q, measured loop latency (when known).
- **Output (per config / per scenario):** acquisition-feasible region mask; jitter error floor vs 10 px; max trackable rate; warm-reacquisition feasibility vs outage duration; label `FEASIBLE | INFEASIBLE_UNDER_ASSUMPTIONS | UNKNOWN`.
- **Algorithm (DERIVED, default PS config):** f = 320/tan 2° = 9163.6 px → 1 px ≈ 0.00625°, 10 px ≈ 0.0625°, 2000 px screen ≈ 12.46° (155 deg²). Ideal sweep coverage A(T) ≤ A_FOV + D·v·T (4×3° FOV, D = 5°, v ≤ 5√2 °/s) → ≤ 70 deg² in the 1.63 s left after 0.37 s of confirm/lock dwell, i.e. **≤ 45 % of the screen for any search pattern** from a cold random start. Uniform ±J jitter gives a per-frame radial RMS floor J·√(2/3): **8.2 px at J = 10, 16.3 px at J = 20** — so "≤ 10 px" is unreachable above J ≈ 12 px if error is measured in the jittered frame. With q = 2.4 deg²/s³ (process-noise term q·t³/3 only, ignoring the initial rate uncertainty, so optimistic) the CV prediction's 3σ reaches ~150 px after 0.5 s and ~430 px after 1 s of coasting — so warm search, not waiting, is what decides PS-19 for outages ≳ 0.5 s.
- **UI:** a panel that turns each PS row green/amber/grey for the current settings *before* Run; after the run, measured outcomes are overlaid.
- **Tests:** unit checks against the hand numbers above; campaign check that no measured PASS lands in an `INFEASIBLE` cell (a contradiction means the bound is wrong and must be fixed).
- **Acceptance:** every campaign run carries a label; zero contradictions.

### T1-E · PS acceptance campaign with paired A/B and failure replay

- **Modules:** extend `scripts/fsoc-ps-check.mjs` + `src/lib/telemetry/validationHarness.ts`; reuse Phase 0 `threshold_observations` / `failure_causes` and the Phase 2 evaluator (block bootstrap).
- **Input:** PS grid — 4 mandatory motions, sizes 5/10/20, S&P/Gaussian/Poisson, jitter 0–20, 5 atmospheres, platform ±20, occlusions — × seeds; policies {baseline, CGT}.
- **Output:** per-cell pass rates with intervals, paired deltas, feasibility label, failure list with run IDs that open in dashboard history/replay.
- **Credibility behaviours adopted from AstraLock-X (behaviour, not code):** show the cases, seeds, arms and success rule on screen *before* a campaign runs; refuse a comparison whose physics/config fingerprints differ between arms; keep and list losing cases; one "recompute & verify" action that regenerates every summary field from the raw per-frame logs and reports zero differences.
- **Acceptance:** deterministic non-timing output on repeat; recompute-and-verify reports zero differences; each of PS-16…20 moves from PARTIAL to a **MEASURED** status for a declared population. (Planning figure: 59 zero-failure independent trials bound failure < 5 % at 95 % for one cell — mentor study §13.7.)

### Step-1 hardening that is not a "feature" but is mandatory

- Impulse noise at ≥ 20 FPS: median only inside the gate ROI plus a cheap impulse-fraction detector to switch it on (PS-21; today median costs ~6× throughput).
- **DEL-01 standalone executable**, consolidated user manual, 10–15 page technical report (DEL-01…04). These are scored deliverables; no dark-horse feature compensates for a FAIL here.

---

## 8. TIER 2 — strong differentiators if time allows

| ID | Capability | Depends on | Why |
|---|---|---|---|
| T2-1 | Coarse-to-fine handoff readiness flag (residual, σ, rate, validity horizon, per mentor study §22.4) | T1-A/B | Answers "is LOCKED good enough for fine pointing?" in 1–3 days; no FSM claimed. **Parity only** — AstraLock-X, BeamLock and FSOC Track Lab already show a handoff flag |
| T2-2 | Image-feature R model for real video (blur length, saturation, core area → R) | T1-A, new dev labels | Measured misses on real_0010 are blur/saturation/size |
| T2-3 | OptiTrack-HW bridge: bench bring-up, measured latency & servo characterisation, then gradual aim-ahead; calibration self-check | hardware | Real physical closed loop; lead currently OFF because it was measured to destabilise |
| T2-4 | Failure-boundary explorer (2-axis adaptive bisection, e.g. jitter × target rate, with confirmation runs) | T1-E | Turns the envelope from analytic into empirical |
| T2-5 | One supervisor vocabulary: retire derived `supervisor.ts` phases into T1 reason codes | T1-A/B | Removes a duplicate "supervisor" a judge could catch |
| T2-6 | "Jump to failure" in dashboard history (open the run at the first failing frame) | T1-E | Replay exists; this is the missing click. No competitor video showed failure replay |
| T2-7 | Command-composition / actuator panel (requested vs rate-limited vs applied, FF vs feedback, saturation) | none | Telemetry already recorded (`actuator.ts`); explains *why* error exists. Seen in AstraLock-X |

## 9. EXPERIMENTAL — separate until evidence exists

| Idea | Condition to promote |
|---|---|
| IMM (CV + high-Q/CA) | Only if T1-A's bounded Q inflation still loses lock on manoeuvre strata |
| Probability-per-time search planner G(a)/τ(a) | Only if covariance-bounded spiral misses the ≤ 1 s gate inside the feasible region |
| Iteratively weighted / Gaussian-fit centroid | Only if centroid error (today 0.08–0.7 px sim) becomes the dominant error term |
| ML verifier ACTIVE | Held-out, recording-level benefit on false locks with no recall loss |
| Gate-contraction-corrected post-gate NIS | Analysis tool only; T1-A logs pre-gate NIS instead |
| Digital-twin residual monitor | After T2-3 produces a physical plant |
| Disturbance observer | Only on hardware with rate feedback; not on the virtual plant or MG996R |

## 10. REJECTED

| Feature | Reason |
|---|---|
| YOLO / large detector swap | Detector is not the measured bottleneck; tiny spot; cost; both research sources agree |
| RL controller | No measured control failure; qualification burden |
| Event-camera branch | Different sensor; no PS benefit |
| Full orbital mechanics / TLE / SGP4 | Does not change a single PS metric |
| Point-ahead as a coarse-loop headline | ~0.2–0.5 px at the PS scale (mentor study §22.3) |
| Link budget / BER / QBER centrepiece | Not a measured process here |
| Kolmogorov phase screens | Unvalidatable; existing log-normal + OU wander suffices |
| Disturbance observer on the virtual plant | We would be cancelling a disturbance we injected into our own model; two of the four vibration modes (22.7, 41.1 Hz, `disturbances.ts`) lie above the 15 Hz Nyquist of a 30 Hz camera, so camera feedback cannot reject them anyway |
| CCSDS TDM / SDA OCT "compliance" | Real standards, wrong problem: OCT-016 allows ≤ 100 s acquisition vs the PS's ≤ 2 s; claiming DoD terminal compliance would mislead. Only the warm/cold vocabulary is borrowed |
| Beaconless acquisition | PS mandates a beacon spot |
| Quadrant-detector emulation | No PS row consumes it |
| Coded / blinking beacon identity (AstraLock-X, Orbi) | The PS target is a static beacon spot; keep as an idea only if a judge scenario adds modulated decoys |
| New dashboards / more 3D scene | Duplicate UI; the mission scene already exists and is cosmetic |
| Unexplained "AI confidence" gauge | The codebase already refuses this (`TrackingHealthPanel.tsx`); keep refusing |

---

## 11. Final question (PS §20)

**"If we had to build only the smallest set of additional capabilities that would transform the current OptiTrack into a complete, technically deep, visibly impressive and evidence-backed SIH26169 system, what exactly would those capabilities be?"**

Five capabilities and three deliverables:

1. **Two-gate association with consistency-adaptive noise** (T1-A) — fixes the measured jitter and real-video lock-loss failures, and is partly already written in OptiTrack-HW.
2. **Estimate-based, time-based lock** (T1-B) — lock survives what the camera physically cannot remove.
3. **Posterior-retaining warm/cold search** (T1-C) — reacquisition driven by the covariance the filter now reports honestly.
4. **Live PS Feasibility Envelope** (T1-D) — says, before a run, which PS thresholds are reachable at the current settings.
5. **PS acceptance campaign with paired A/B and replayable failures** (T1-E) — turns five PARTIAL performance rows into measured ones.
6. Plus the three scored deliverables: **standalone executable, user manual, technical report.**

**"What should a judge be able to SEE, what should the system MEASURE, and what should we be able to PROVE?"**

- **SEE:** the same seed run twice side by side — baseline loses the beacon under ±10 px jitter, CGT holds it; the NIS trace entering the χ² band; the uncertainty ellipse growing during an occlusion and the search sweeping exactly that ellipse; the envelope panel turning a PS row grey *before* the run and the measured result landing where it predicted; every state change with a plain reason.
- **MEASURE:** acquisition time, reacquisition time after visibility returns, truth-verified lock retention, target loss, tracking error, FPS (core and wall), accepted-true-detection rate, false-lock events, NIS consistency, NEES (sim), all with seeds, hashes and intervals.
- **PROVE:** (a) the change causes the improvement — paired runs on identical exogenous disturbance streams; (b) it does not buy lock with false locks — truth-verified retention and false-lock counts reported beside state metrics; (c) where a PS threshold is missed, it is either outside the analytic envelope (with the derivation shown) or listed as an in-envelope failure with its replay; (d) held-out real footage was evaluated once, after freezing. Nothing is called "qualified for space", "novel" in the patent sense, or "hardware-validated" until it is.

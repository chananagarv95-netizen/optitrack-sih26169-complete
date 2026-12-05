# Phase 4B — baseline capability map

**Date:** 2026-10-02. **Type:** documentation only. No code, defaults, visuals, CAD or firmware were changed.

**Sources:**
- Phase 3 and Phase 4A reports: `docs/PHASE3_SIH_CLOSURE_REPORT.md`, `docs/PHASE4A_SIH_CLOSURE_REPORT.md`, `docs/TECHNICAL_REPORT.md`;
- `docs/SIH26169_FINAL_REQUIREMENTS_STATUS.md`, `docs/PUBLIC_FEATURE_RECONCILIATION.md`, `docs/PHYSICS_INFORMED_FSOC_RESEARCH.md`, `docs/PHASE2_EXPERIMENT_PLAN.md`, `docs/phase3/HIL_CHECKLIST.md`;
- the code, read at the cited paths in this working copy (`optitrack-web-PHASE4B-20261002`, cloned from the Phase 4A copy). `hw:` paths are relative to `~/SIH-Optical-Tracking-Phase1/OPTITRACK-REAL-CAMERA-IMPL/software/`.
- `docs/FINAL_PRODUCTION_REPORT.md` does not exist; the root `FINAL_PRODUCTIZATION_REPORT.md` predates Phase 3 and was not used for any measured value.

**Status vocabulary:**

| Status | Meaning |
|---|---|
| **CORE** | Needed for the SIH26169 baseline |
| **DARKHORSE** | OptiTrack's differentiated layer (CGT and its evidence machinery) |
| **EXPERIMENTAL** | Available behind an option, not promoted |

Evidence labels are as in the Phase 4A report: MEASURED, SIMULATED, DERIVED, THEORETICAL.

---

## 1. Capability table

### 1.1 Perception

| Capability | Current implementation | Module / file | Current default | Evidence | Measured limitation | Status |
|---|---|---|---|---|---|---|
| Beacon detector | σ-clipped background, k·σ threshold (k = 5), 8-connected components (min area 3 px, cap 64 candidates; the cap fix stops sub-minimum components taking a slot), PSF / area / aspect tests, intensity-weighted centroid | `src/sim/detector.ts`; `DETECTOR` in `src/sim/config.ts` L81–105 | On in every path | GT-1 centroid RMSE 0.064–0.45 px over 90 eval-02 rows; largest detection error on the main set 1.43 px (MEASURED, synthetic truth) | PS-max detection 47–72 %; blurred beacon 3–15 % at default settings (MEASURED) | CORE |
| Smear-aware geometry gate | Extended test: minor second moment matched to the beacon shape, major bounded by nominal + declared smear `detector_smear_tolerance_px` | `detector.ts` (search "smear"); `schema.ts` L95; `derivedSmearPx()` in `src/lib/fsoc-scout/scenario-form.ts` | **API: off. GUI PS form: derived** = ceil(0.6·(slew + 1.1)·px/°/fps) + 2, i.e. 22 px at 5 °/s. **Video path: off** (benchmark option `smearTolerancePx` only, `src/lib/benchmark/ps-benchmark.ts` L63–74). | A/B: −5.27 s restricted-mean acquisition (SIMULATED). eval-02 blur detection 15/5/3 → 100/91/80 % with 24 px (MEASURED). | On video, 24 px hurt figure8_psmax (47 → 30 % detection), so rule 3 failed | CORE (simulation GUI); EXPERIMENTAL (video) |
| Impulse-noise preprocessing | Exact 3×3 median, full-frame or impulse-gated ROI (`median3_roi`); bit-identical sorted-column implementation | `src/sim/median.ts`; `src/backend/pixels.ts` | `preprocess: 'none'` in the API (`schema.ts` L31); the PS benchmark path uses `roi_median` | median-check: 97 cases bit-identical (MEASURED) | Was 72 % of frame time before Phase 3 | CORE |
| Learned candidate verifier | Hist-gradient-boosting verifier on candidate features | `src/backend/ml-shadow.ts`, `candidate-features.ts`, `verifier.ts`; `datasets/models/verifier_20260920-075924.json` | `MlMode` default `off` (`schema.ts` L19); ACTIVE refused without `FSOC_ML_ALLOW_ACTIVE=1` | Labels proven invalid (halo, not core) | No valid training labels | EXPERIMENTAL |

### 1.2 Estimation and the CGT layer

| Capability | Current implementation | Module / file | Current default | Evidence | Measured limitation | Status |
|---|---|---|---|---|---|---|
| Kalman estimation | Per-axis constant-velocity Kalman on absolute bearing, q = 2.4; per-axis NIS gate 25 (baseline) | `src/sim/estimator.ts`; `KALMAN` in `config.ts` L110 | Baseline policy everywhere (`worker.ts` L134 `?? 'baseline'`; GUI `trackerPolicy: "baseline"`, `scenario-form.ts` L59) | darkhorse-check 48/48 | Baseline never locks under PS-max video (MEASURED) | CORE |
| CGT physical-plausibility identity gate | \|innovation\| ≤ maxTargetRate·Δt + (jitterBound + margin)·IFOV, giving `REJECT_IMPLAUSIBLE` | `estimator.ts`; `CGT` in `config.ts` L185–200 | Only with `tracker_policy: 'cgt'` | 48/48; 0 wrong-target locks in 680 disturbance runs (SIMULATED) | — | DARKHORSE |
| CGT joint 2-DOF NIS gate | χ²₂ 0.999 = 13.82, logged before the decision; above it but plausible → manoeuvre | `estimator.ts` | CGT only | 48/48 | — | DARKHORSE |
| Adaptive R and Q | Whiteness-gated R̂ by covariance matching (window 60, lag-1 < 0.4, σ_R ≤ 16 px); Q scaling ×2 per manoeuvre, ≤ 16, upward only | `estimator.ts`; `config.ts` L205–230 | CGT only | Jitter lock 79–97 % vs baseline 0–24 %; vibration 88–97 % (SIMULATED) | Error floor under jitter (physical) | DARKHORSE |
| Consistency monitor | Windowed NIS vs the χ²(120)/60 band → CONSISTENT / OVER / UNDER; whiteness | `estimator.ts`; `nisBandLow/High` | CGT only | 81 % CONSISTENT windows on model-matched truth (SIMULATED) | **No NEES and no ellipse-coverage table** (reconciliation D3 / E1) | DARKHORSE |

### 1.3 Lock, coast and reacquisition

| Capability | Current implementation | Module / file | Current default | Evidence | Measured limitation | Status |
|---|---|---|---|---|---|---|
| State machine | SEARCH / ACQUIRE / TRACKING / DEGRADED / LOST with reason codes; time-based dwells (3 / 8 / 12 / 2 frames at 30 Hz) | `src/sim/stateMachine.ts`, `src/sim/reasons.ts`; `CGT.acquireDwellS…` | Frame-count dwells (baseline) or seconds (CGT) | demo-script check, 12 steps | — | CORE |
| Estimate-based lock | \|ê\| + k·σ < lockEnter, k = 1 | `stateMachine.ts`; `CGT.lockSigmaK` | CGT only | — | — | DARKHORSE |
| Miss tolerance | 2/30 s in TRACKING before DEGRADED; optional slack `missToleranceSlackFrames` | `stateMachine.ts`; `src/lib/fsoc-scout/video-tracker.ts`; `CGT.missToleranceS`, L241–247 | Slack 0 | Simulation bit-identical with slack (32/32). Real 065047: 12.27 % → 3.18 % with slack. VFR blink rule NOT MET (MEASURED). | Fragile to timestamp jitter | CORE (default); EXPERIMENTAL (slack) |
| Posterior retention and coast | DEGRADED coast up to 2.6 s holding the prediction; warm search around the retained posterior (`predicted_centre`; `covariance` selectable) | `src/sim/searchSupervisor.ts`; `CGT.warmSearch`, `warmChi2`, `warmTimeoutS` | CGT only; `predicted_centre` | Covariance vs predicted-centre identical on 480 runs (SIMULATED) | The posterior outgrows the screen by the coast limit (DERIVED) | DARKHORSE |
| Full-frame coast search (video) | Search the whole frame while coasting | `coastSearch: 'full_frame'` in `ps-benchmark.ts` and `video-tracker.ts` | Off | eval-01 / eval-02 median loss 8.52 → 2.26 % and 2.59 → 1.85 % (MEASURED) | False-lock frames up in 3/12 and 4/12 videos, so rule 2 NOT MET twice | EXPERIMENTAL |

### 1.4 Search and acquisition

| Capability | Current implementation | Module / file | Current default | Evidence | Measured limitation | Status |
|---|---|---|---|---|---|---|
| Spiral search | Archimedean spiral (ω 2.4 rad/s, growth 2.6 °/rev, max radius 7.5°) | `SpiralSearch` in `src/sim/controller.ts`; `SCAN` in `config.ts` L156 | Cold-search default in the engine (`CGT.coldSearch: 'spiral'`) | 58 % of spiral frames request more than the 5 °/s slew limit (SIMULATED) | Covers ≤ 48 % of the screen in 15 s (SIMULATED) | CORE |
| Constant-speed coverage spiral | `CoverageSearch` at 0.9 × slew, pitch 0.8 × min FOV, radius to the farthest screen corner | `searchSupervisor.ts` (`spiral_cs`) | Off | −2.89 / −3.35 s vs spiral (SIMULATED A/B) | Beaten by lawnmower | EXPERIMENTAL |
| Lawnmower / centred / greedy planner | FOV-aware boustrophedon with bounded passes | `src/sim/searchPlanner.ts`; `cgt.cold_search` | **GUI PS form: lawnmower, but only when CGT is selected** (`scenario-form.ts` L143–145). The GUI default policy is baseline, so **the default UI path does not reach the lawnmower.** | −3.91 / −4.46 s vs spiral; 100 % acquired within 15 s (SIMULATED) | Within 2 s: 14.4 % / 12.1 %, against a DERIVED ceiling of 45 % / 82 % | CORE (GUI + CGT) |
| Feasibility envelope | Jitter floor (σ = J/√3 per axis), coverage bound A ≤ A_fov + D·v·T, first-hit bound, spiral cover time, coast σ = √(q t³/3), PS-17 lag budget | `src/sim/envelope.ts`; `src/backend/search-feasibility.ts` | Reported with runs | 0 contradictions in 3,380 runs (SIMULATED) | No smear term; no link-level row | DARKHORSE |

### 1.5 Control and actuation

| Capability | Current implementation | Module / file | Current default | Evidence | Measured limitation | Status |
|---|---|---|---|---|---|---|
| Gimbal control | PID (kp 4.6, ki 0.55, kd 0.42) + feed-forward (kff 0.96) + conditional anti-windup | `src/sim/controller.ts`; `CONTROL` in `config.ts` L123 | On | Simulation suites | — | CORE |
| Actuator model | Rate / acceleration limits (5 °/s, 110 °/s²), lag | `src/sim/actuator.ts`; `schema.ts` L24–28 | PS defaults | — | No backlash, deadband or quantisation in the simulation | CORE |
| Latency lead (aim-ahead) | Kalman lead `tracker.lead_fraction` | `hw:tracker/controller.py`; `hw:config/default.json` L83 | 0.0 (off by design) | Capture→host 101–118 ms (MEASURED) | Photon→motion NOT measured | EXPERIMENTAL |

### 1.6 Scene and disturbances

| Capability | Current implementation | Module / file | Current default | Evidence | Measured limitation | Status |
|---|---|---|---|---|---|---|
| PS scene profile | 2000×2000 screen, monochrome FPA, camera at scene centre, 10 px square beacon, random start, single target | `PS26169_COMPLIANCE` in `schema.ts` L115–137 | Selected via the profile | `fsoc-ps-check` 18/18 | `target.count: z.literal(1)`: no multiple targets | CORE |
| Noise stages | Gaussian (σ ≤ 20 DN), salt & pepper (≤ 0.3), Poisson (guided inverse-CDF sampler), in order | `src/backend/pixels.ts`; `schema.ts` L6–8 | none | Disturbance campaign: all noise cells pass every PS row (SIMULATED); Poisson sampler bit-identical over 2M draws | — | CORE |
| Jitter / platform / vibration / turbulence / atmosphere / glint / occlusion | Excursion or bounded-step jitter; 5 platform patterns; four-mode vibration + OU; OU angle-of-arrival wander + log-normal scintillation + PSF broadening; weather presets plus contrast / veil overrides | `src/sim/disturbances.ts`, `src/backend/disturbance-contract.ts`, `src/sim/imageSynth.ts` | All 0 / none | 680-run campaign, 0 differences on recompute (SIMULATED) | Jitter, vibration and turbulence 1.0 fail error ≤ 10 px (physical floor). Turbulence not parameterised by Cn². | CORE |

### 1.7 Video path, Benchmark-2 and ground truth

| Capability | Current implementation | Module / file | Current default | Evidence | Measured limitation | Status |
|---|---|---|---|---|---|---|
| MP4 / PTZ-bypass tracking | Decoder → frame source → tracker (baseline or CGT) | `src/lib/fsoc-scout/{video-decoder,frame-source,video-tracker,tracking.worker}.ts`; `src/lib/benchmark/{ps-benchmark,policy-frame-tracker,ps.worker,cgt.worker}.ts` | Explicit tracker selection | Local path 45–99 FPS at 2000×2000 with CGT (MEASURED) | **Hosted Benchmark Lab 14.2 FPS at 2000×2000** (MEASURED) | CORE |
| PS benchmark path semantics | Native raster (integer box factor only above 4,194,304 px), beacon prior in video px, impulse filter, explicit policy | `ps-benchmark.ts` | On for PS videos | 48/48 corrected-vs-current comparisons (Phase 3) | — | CORE |
| GT-1 synthetic-truth benchmark | Independent numpy + ffmpeg renderer (no `src/` imports), exact-area truth, VFR via stts rewrite; post-run scorer; aggregate with pre-registered rules | `benchmarks/gt-ps-v1/{render.py,verify.py,score.mjs,aggregate.mjs,run-eval.sh}` | — | eval-01 (17 videos), eval-02 (15 videos, 90 rows), blink-01 (MEASURED) | Synthetic only | DARKHORSE (evidence) |
| Reference scoring in the product | Strict reference bundle, post-run only | `src/lib/fsoc-scout/reference-scoring.ts`; `ReferenceBundleSchema` | Evaluation only | Backend API and hosted page reproduce the harness (Phase 3) | — | CORE |
| GT-0 real-video truth | Sealed real_0009–0011, hashed; one-shot scorer with guards | `scripts/phase4a/gt0-score-once.mjs`, `gt0-agreement.mjs`; `docs/phase4a/GT0_PROTOCOL.md` | Refuses today | SHA-256 verified | Labels are AI-made; **a human blind review is required** | CORE (blocked) |

### 1.8 Evidence machinery, reporting and delivery

| Capability | Current implementation | Module / file | Current default | Evidence | Measured limitation | Status |
|---|---|---|---|---|---|---|
| Pre-registered paired campaigns | Grid JSON → `plan.json`, paired arms, physics fingerprint, pairing guard, recompute-and-verify, replay | `scripts/fsoc-darkhorse-{campaign,verify,replay}.mjs`; `src/backend/darkhorse.ts` | — | confirm-v2: 3,380 runs; A/B: 3,168; disturbance: 680; 0 differences (SIMULATED) | — | DARKHORSE |
| Performance log / reports | Duration, acquisition, reacquisition, losses, lock retention, centroid and pointing error, processing and wall FPS; JSON / CSV / NDJSON / Markdown | `src/lib/fsoc-scout/metrics.ts`; `src/backend/server.ts`; `docs/PERFORMANCE_LOG.md` | On | Portable example log (MEASURED) | Hosted in-tab simulation has no report export | CORE |
| PS compliance card | Live PS rows; error NOT VERIFIED without truth | `src/lib/fsoc-scout/ps-compliance.ts`; `src/lib/benchmark/compliance.ts` | On | — | — | CORE |
| GUI | Mission Control, Benchmark Lab, Guide, CGT A/B and Evidence workspaces | `src/app/*`, `src/components/*` | — | Browser checks | Not redesigned in Phase 4B | CORE |
| Standalone package | `next build` standalone + bundled Node + FFmpeg closure (56 dylibs, `@loader_path`) | `packaging/build-portable.mjs`; `scripts/phase4a/portable-test.sh` | Built on demand | 11/11 clean-environment checks (MEASURED) | macOS only; no second machine; not a single-file executable | CORE (partial) |
| Simulation throughput | Bit-identical median and Poisson optimisations | `src/sim/median.ts`, `src/backend/pixels.ts` | On | 140/140 runs ≥ 20 FPS under 7-shard load (MEASURED) | p99 55–56 ms in the PS-noise + Poisson cell | CORE |

### 1.9 Hardware

| Capability | Current implementation | Module / file | Current default | Evidence | Measured limitation | Status |
|---|---|---|---|---|---|---|
| Phone camera → tracker → ESP32 → servos | Python pipeline, Dark-Horse tracker, serial protocols | `hw:demo_phone.py`, `hw:pipeline.py`, `hw:tracker/*`, `hw:serial_protocol/*` | `search_mode: hold` on the rig; `spiral` in the second profile (`hw:config/default.json` L89, L150) | One 482 s rig session, 1 lock (PARTIAL HARDWARE) | 76 % of frames at an end stop; no controlled protocol | DARKHORSE |
| Calibration | Tilt gain and backlash fit | `hw:calibrate.py`, `hw:cardboard_calibrate.py`, `hw:calibration/` | Tilt applied; pan fit NOT applied | Tilt 0.78° RMS after backlash compensation (MEASURED) | Whole-degree hobby servos; actuator error dominates the budget (DERIVED) | DARKHORSE |
| HIL test scripts | T1 serial fault, T2 web gimbal, T3 closed loop, T4 photon→host latency, T5 pointing error, screen beacon with ArUco homography | `hardware-tests/*` | Not run on hardware | Self-checks on synthetic data; T2 `MOCK_PASS` | Never run on the rig; servo identity unresolved | CORE (prepared) |
| Web gimbal bridge | Gimbal tab ↔ `hw:web_bridge.py` | `src/components/mission/GimbalBridgeWorkspace.tsx` | — | MOCK | Servos driven from the web UNVERIFIED | DARKHORSE |

---

## 2. Separation of the project

### A. SIH-required capability
Detector and centroid; Kalman estimation; state machine; search; PID control with rate limits; the PS disturbance generators (noise, jitter, platform, atmosphere, target motions); MP4 / PTZ-bypass input with Benchmark-2 scoring; performance log; GUI; standalone package; technical report and user manual.

- **Implemented:** all of these.
- **Still failing on the measured criterion:**
  - acquisition ≤ 2 s from a random start;
  - error ≤ 10 px and loss < 5 % under PS-max video;
  - reacquisition ≤ 1 s after curved occlusions;
  - hosted Benchmark Lab FPS at 2000×2000;
  - standalone on Windows.

### B. Strong existing OptiTrack capability (differentiated, with evidence)
- **CGT:** physical-plausibility identity gate, joint NIS, whiteness-gated adaptive R/Q, estimate-based lock, posterior retention. Jitter lock 79–97 % vs 0–24 %; 0 wrong-target locks (SIMULATED).
- **The smear-aware detector gate**, the measured slew–smear coupling, and the derived tolerance rule.
- **The analytic feasibility envelope** (0 contradictions in 3,380 runs).
- **The evidence machinery:** pre-registered paired campaigns, recompute-and-verify, replay, and the independent GT-1 renderer and scorer with pre-registered decision rules.
- **Truth isolation** throughout.
- **Real-hardware path:** phone → tracker → ESP32 → servos, with measured calibration.

### C. Competitor capability already replicated
From `docs/PUBLIC_FEATURE_RECONCILIATION.md` §5:
- Kalman / NIS gating;
- spiral, raster and covariance-driven search;
- noise, jitter, vibration, turbulence and weather generators;
- MP4 input;
- replay;
- live camera;
- state machine and timeline;
- PS presets and the compliance card;
- core vs end-to-end FPS;
- automatic reports;
- pre-registration, recompute-and-verify, paired Monte Carlo;
- 3D scene.

The Phase 4B competitor re-inspection (`docs/PHASE4B_COMPETITOR_CAPABILITY_LEDGER.md`) updates this list.

### D. Genuine missing capability (known before the Phase 4B sweep)

1. **Multiple beacons with one designated target.** PS row 8 is optional; `target.count = 1`.
2. **Consistency evidence beyond NIS:** per-seed NEES and ellipse-coverage calibration.
3. **Smear-aware detection on the video path by default.** Only a fixed 24 px benchmark option exists, and it failed its rule.
4. **A gated re-entry rule after full-frame coast search,** so that coasting can find the target without creating false locks.
5. **A pipelined browser video path.** Seek, draw and worker run strictly in sequence today.
6. **Any controlled hardware measurement:** photon→motion latency, closed-loop pointing error, servo identity.
7. **Real-video ground truth** (GT-0 human review).
8. **Windows packaging.**
9. **A coarse-to-fine or wide-acquisition mode.** The only route past the DERIVED 2 s acquisition ceiling is a larger effective field of regard per unit time.

### E. Research opportunities (to be tested against the literature in Phase 4B)

1. **The acquisition slew–observability tradeoff:** slew rate vs smear-limited detection vs coverage rate. Is the derived-tolerance rule at the optimum?
2. **Gated re-entry / track confirmation** after full-frame coast search, against the false-lock guard.
3. **Motion-model-aware reacquisition** for curved occlusions.
4. **Temporal evidence (TBD-style) for blurred or faint beacons.** Not for absent ones: 065047 was physically off.
5. **Latency-aware lead,** once photon→motion latency is measured.
6. **A link-level pointing budget** (a Farid–Hranilovic-type γ with corrected terms). Already judged **not novel** (`docs/PHYSICS_INFORMED_FSOC_RESEARCH.md` §9).

---

## 3. Updates after the Phase 4B sweep (append-only; same day)

These findings were verified directly and are recorded in `docs/phase4b/CORRECTIONS_AND_NEW_FINDINGS.md`.

| # | Finding | Status |
|---|---|---|
| C1 | The simulator caps rendered smear at 24 px (`engine.ts` L314–318), undocumented. Phase 4A's 10 °/s acquisition stratum never saw its physical ≈ 29–32 px smear. | D: add "physical smear rendering" |
| C2 | With the derived tolerance, ≤ 2 s acquisition is limited by the 1.03–1.10 s detection-to-lock handover (the lock centring requirement), not by smear | E: replaces "slew–observability" as the first acquisition lever |
| C3 | The promoted lawnmower is not reached by the default UI path (default policy baseline) | Default-tracker decision |
| C4 | PS-max false-lock frames are coasted predictions, not wrong-object locks | E: re-entry confirmation logic demoted |
| C5 | On video, the detection ROI ignores measurement noise, and CGT reads 6–45 % of PS-max frames as manoeuvres | D: innovation-covariance ROI; jitter as R |
| C6 | Figure-8 reacquisition (1.867 s) is the fixed 2.6 s coast timer | D: coverage-triggered gate widening |

**Section 2 C is extended** by `docs/PHASE4B_COMPETITOR_CAPABILITY_LEDGER.md`: 35 rows, 0 MUST INTEGRATE.

**Section 2 E is resolved** in `docs/PHASE4B_RESEARCH_WHITESPACE_AND_CANDIDATES.md`:
- Π_O: KILLED (a repackaging);
- slew–observability: KNOWN in neighbouring fields (NARROWED application);
- no inventive mechanism survives.

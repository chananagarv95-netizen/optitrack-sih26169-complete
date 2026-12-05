# Competitor feature accounting (SIH26169)

Date 2026-09-30. For each public SIH26169 implementation named in the preserved research: what was observed, where OptiTrack stands, and whether the idea was adopted. **This is not a ranking and contains no scores.** Metric definitions, geometry and truth access differ between projects, so their numbers are not comparable and none are reproduced here. No competitor code, text, branding or UI was copied; "adopted" always means a behaviour or idea, re-implemented from OptiTrack's own requirements.

## Sources

| Key | File (under `~/SIH-Optical-Tracking-Phase1/DARKHORSE-RESEARCH-2026-09-29/`) | Method |
|---|---|---|
| GAP | `COMPETITOR_FEATURE_GAP_MATRIX.md` | Code read of shallow clones + video frames. Evidence key: **I** implemented in code, **V** seen in the team's video, **R** README/docs claim only, **E** experimental/partial, **N** not found in the inspected snapshot, **?** not inspectable |
| VID | `COMPETITOR_VIDEO_INSIGHTS.md` | Video frames sampled every 10 s (+-5 s), captions where available |
| RAW | `_raw/INDEPENDENT_GITHUB_YT_FINDINGS.md` | ~50 repos shallow-cloned and read, 12 distinct videos |
| MAP | `RESEARCH_TO_FEATURE_MAPPING.md`, `DARKHORSE_FEATURE_MATRIX.csv` | Research → feature decisions (F-ids) |
| WEB-0930 | Lakshya only: one headless-Chrome visit to https://lakshya-beta.vercel.app/ on 2026-09-30 | Visible UI text and menus only; nothing run beyond opening the menus; no code read |

"Not found" means not found in the inspected snapshot or sampled frames, never "does not exist". All research files listed in the task brief were found (see the report at the end of this file).

**Adopted?** values: **YES (SOURCE-INSPIRED)** the idea was taken from this source and implemented · **PARALLEL** OptiTrack has the same kind of feature from another origin (named) · **PRE-EXISTING** OptiTrack had it before the research · **NO** reviewed and not adopted (reason given) · **PLANNED / IN PROGRESS** adopted as a plan, not yet verified.

**Verification** values follow the page labels: MEASURED / CALCULATED / SIMULATED / SOURCE-REPORTED / UNKNOWN, or "unit/regression test" where a named check covers it.

---

## AstraLock-X (Pranavsingh431/AstraLock-X · team PhotonLock_iitrpr)

| Source | Observed capability | OptiTrack status | Adopted? | Why | Implementation location | Verification |
|---|---|---|---|---|---|---|
| VID §1, RAW V2 (V, I) | Benchmark with cases, seed and success rule declared before the run; losing cases kept | Pre-registered `plan.json` before the first run; failures kept and classified | **YES (SOURCE-INSPIRED)** | Makes every summary traceable to a rule fixed before results (F50) | `src/backend/darkhorse.ts`, `scripts/fsoc-darkhorse-campaign.mjs` | MEASURED: 3,380-run confirmation pre-registered (Tier-1 report §3–10) |
| VID §1, RAW V2 (V) | "Recompute & verify" of every stored summary field from raw logs | Recompute & verify CLI and API | **YES (SOURCE-INSPIRED)** | Same (F50) | `scripts/fsoc-darkhorse-verify.mjs`, `src/backend/darkhorse-routes.ts`, dashboard Evidence mode | MEASURED: 0 differences over 3,380 logs; tamper detected in unit test |
| GAP, VID (I V) | Live NIS and 1-sigma angular uncertainty on screen | 99 % ellipse + NIS consistency band on dashboard and gimbal console | **PARALLEL** | Showing uncertainty was a stated gap (GAP §2); the ellipse form comes from the mentor study (F11) | `DarkHorseABWorkspace.tsx`, `GimbalBridgeWorkspace.tsx`, `src/sim/estimator.ts` | Ellipse coverage calibration UNKNOWN (not yet produced) |
| GAP, RAW (I V) | Mahalanobis-ordered search prior; local RECOVER search around the prediction | Warm search around the retained posterior, cold fallback | **YES (SOURCE-INSPIRED, with papers)** | Idea also from Hechenblaikner 2021 and Bashir & Alouini (MAP §3); prior art acknowledged (MAP §6) | `src/sim/searchSupervisor.ts` | SIMULATED: no measured benefit on the PS profile (covariance vs predicted-centre identical on 480 runs) |
| RAW (I) | FOV-derived boustrophedon search grid | FOV-aware lawnmower planner arm and hybrid | **YES (SOURCE-INSPIRED, experimental)** | Existing spiral measured at ≤ 48 % screen coverage in 15 s | `src/sim/searchPlanner.ts`; hw `--search lawnmower/hybrid/auto` | SIMULATED: T1-C+ study; **NOT PROMOTED** (1 feasibility contradiction under the registered rule); spiral stays default |
| GAP (I V) | IMM (CV/CA) estimator | Single CV Kalman + bounded Q | **NO** | No measured need; stays experimental until a manoeuvre stratum fails (F27) | — | — |
| GAP, RAW (I V) | `maxMeanNis` handoff gate / HANDOFF READY badge | No coarse-to-fine handoff flag | **NO** | Tier 2 (F20): no PS row scores it | — | — |
| GAP, RAW (I V) | Coded (temporal) beacon identity against decoys | Not implemented | **NO** | PS target is a static beacon spot (F52 REJECT) | — | — |
| VID §1 (V) | Command-composition panel (feed-forward vs feedback, RATE SATURATED) | Requested / rate-limited / applied commands recorded; no composition panel | **NO (not yet)** | Tier 2 (F51) | — | UNKNOWN |
| GAP (I) | Standalone desktop app (Tauri) | One-command launcher that needs Node.js (DEL-01 PARTIAL) | **NO (not yet)** | Packaging not built; reference only | `packaging/` | SOURCE-REPORTED: Tier-1 report §13 |
| RAW (I) | Ground-truth overlay labelled "DEBUG ONLY" | Truth boundary; scorer truth read only by the evaluator | **PRE-EXISTING** | — | `src/sim/engine.ts` (TRUTH BOUNDARY) | Regression suites |

## Atulya (AtulyaSRawat18/SIH26169-Virtual-Camera-Tracking-ISRO · Doomsday Squad; no video found)

| Source | Observed capability | OptiTrack status | Adopted? | Why | Implementation location | Verification |
|---|---|---|---|---|---|---|
| GAP, RAW (I) | Paired Monte Carlo with common exogenous streams | Paired arms on identical seeded exogenous streams (truth path, jitter, occlusion asserted equal) | **YES (SOURCE-INSPIRED)** | Credited in MAP §3 ("Reproducible experimentation", PRIOR-VERIFIED) | `src/backend/darkhorse.ts`, `src/backend/sim-run.ts` | Unit test: pairing guard refuses differing physics/engine/seed |
| GAP (I) | NIS / NEES metrics | Pre-decision joint NIS + window consistency monitor | **PARALLEL** | Origin: Bar-Shalom 2001 and the mentor study (F05); per-seed NEES table not produced | `src/sim/estimator.ts` | SIMULATED: 81 % CONSISTENT windows on model-matched truth |
| GAP (I) | Covariance-fed search input | Posterior-retaining warm search | **PARALLEL** | See AstraLock-X row; prior art acknowledged (MAP §6) | `src/sim/searchSupervisor.ts` | SIMULATED: no measured benefit on the PS profile |
| GAP (I) | Image-plane uncertainty ellipse | 99 % ellipse | **PARALLEL** | Mentor study origin (F11) | dashboard Darkhorse views | UNKNOWN (coverage) |
| GAP (I) | KF / EKF / UKF selection | CV Kalman | **NO** | No measured need for more estimators | — | — |
| GAP (I) | Replay test | Deterministic replay | **PRE-EXISTING** | — | `scripts/fsoc-darkhorse-replay.mjs` | MEASURED: 3 failures replay IDENTICAL |
| RAW (I) | Clohessy–Wiltshire orbit propagation | Not implemented | **NO** | Orbital mechanics rejected as off-PS (F36) | — | — |

## HORIZON (Black-Cat-23/HORIZON; no video found)

| Source | Observed capability | OptiTrack status | Adopted? | Why | Implementation location | Verification |
|---|---|---|---|---|---|---|
| GAP, RAW (I) | NIS-adaptive process noise Q | Bounded Q scaling (×2 per manoeuvre, [1, 16]) plus whiteness-gated adaptive R | **PARALLEL** | Prior art acknowledged (F04); OptiTrack's version came from its own hardware filter, and it adapts R for jitter (the measured failure), which HORIZON was not found to do | `src/sim/estimator.ts` | SIMULATED: jitter stratum loss < 5 % +42 points [37, 47] |
| GAP (I) | IMM-EKF | CV Kalman | **NO** | No measured need (F27) | — | — |
| GAP, RAW (I) | ADRC with extended-state observer | Not implemented | **NO** | Disturbance-observer family rejected on the virtual plant (circular model; F31) | — | — |
| GAP (R) | Robustness-envelope engine | Analytic PS feasibility envelope | **PARALLEL** | Independent analytic derivation from the mentor study §13 (MAP §2) | `src/sim/envelope.ts` | SIMULATED: 0 contradictions in 3,380 runs |
| GAP (R) | Covariance-ellipse screen; "failure replay" | Ellipse; deterministic replay | **PRE-EXISTING / PARALLEL** | — | see above | MEASURED (replay) |
| GAP (I) | PDF performance report, Monte Carlo | JSON / CSV / NDJSON reports; paired campaigns | **NO (format)** | Existing report formats cover DEL-05 | backend `/api/runs/:id/report` | Regression suites |
| RAW (I) | Link budget, Unity mirror, YOLOv8n | Not implemented | **NO** | Link budget off-scope (F38); scene work adds no PS metric (F42); detector not the bottleneck (F33) | — | — |
| GAP (I) | Installer | Launcher only | **NO (not yet)** | DEL-01 reference | `packaging/` | SOURCE-REPORTED |

## Asteria (soham-salunkhe/Asteria · team 8Bit)

| Source | Observed capability | OptiTrack status | Adopted? | Why | Implementation location | Verification |
|---|---|---|---|---|---|---|
| VID §1, RAW V3 (V) | Live PS compliance card (ACQ / ERR / LOSS / REACQ / LOCK / FPS) | Scoped compliance status in the GUI (U-02) | **PRE-EXISTING** | Lessons applied: PS-19 is N/A without a loss event; FPS reported as core processing with its conditions | success rules in `src/backend/darkhorse.ts`; PS panel on the dashboard | SOURCE-REPORTED: compliance matrix |
| VID (V) | Windows installer | Launcher only | **NO (not yet)** | DEL-01 reference | `packaging/` | SOURCE-REPORTED |
| VID (V) | Multi-target add / select | Single designated target | **NO** | PS marks multiple targets optional; not implemented (PS row 8 PARTIAL) | — | — |
| VID (V) | MP4 upload | MP4 path with PTS, native coordinates, reference scoring | **PRE-EXISTING** | — | `src/lib/fsoc-scout/video-*`, `frame-source.ts` | SOURCE-REPORTED: B2-01/02 PASS |
| VID (V) | PID sliders, manual pan/tilt | Simulation config panel; manual override not a differentiator | **NO** | Parity only (VID §2) | — | — |
| RAW (I) | Acquisition begins from an initial ephemeris cue in simulation | Blind acquisition; truth never enters the loop | **NO** | Incompatible with OptiTrack's truth boundary | `src/sim/engine.ts` | Regression suites |

## FSOC Track Lab (sandhiyarv2-345/fsoc-track-lab · team GitFlix)

| Source | Observed capability | OptiTrack status | Adopted? | Why | Implementation location | Verification |
|---|---|---|---|---|---|---|
| VID §1, RAW V6 (V, I) | Pre-run "likely untrackable" check with reasons (benchmark-calibrated heuristic) | Analytic per-row feasibility label with stated assumptions, checked for contradictions | **PARALLEL** | Same goal; OptiTrack's is analytic (mentor study §13), not heuristic (MAP §6) | `src/sim/envelope.ts`, `src/backend/search-feasibility.ts`; gimbal console FEASIBILITY panel | CALCULATED values hand-checked; SIMULATED: 0 contradictions (Tier-1) |
| VID (V) | Same-seed three-algorithm comparison | Paired baseline vs CGT campaigns | **PARALLEL** | Pairing credited to Atulya (MAP §3) | `src/backend/darkhorse.ts` | SIMULATED |
| RAW (I) | Own calibration notes report no lock at PS-maximum jitter | Jitter floor derived and the measured result shown, whatever it is | **YES (SOURCE-INSPIRED, reporting practice)** | VID §4 trap list: "show the jitter floor and the measured result" | `src/sim/envelope.ts` (PS-17 jitter floor); Methodology page | CALCULATED: jitter floor 16.33 px RMS at ±20 px |
| VID (V) | MP4 at 640×480 | MP4 path | **PRE-EXISTING** | — | video path | SOURCE-REPORTED |
| GAP (E) | ONNX CNN detector | Classical detector; ML verifier in SHADOW | **NO** | Detection not the bottleneck (MAP §4.2) | `src/backend/ml-shadow.ts` (shadow only) | — |
| VID (V) | Composite score | None | **NO** | Composite scores without a derivation are avoided (VID §3) | — | — |

## IRODOV (ThatKJ/FSOC · team IRODOV; no video found)

| Source | Observed capability | OptiTrack status | Adopted? | Why | Implementation location | Verification |
|---|---|---|---|---|---|---|
| RAW (I) | Multi-seed ablation (tracker on/off) reporting both gain and cost | Paired A/B reports gains and costs (e.g. pointing locks, relock penalty) | **PARALLEL** | Pairing credited to Atulya; "report both gain and cost" is RAW §5 item 3 | `docs/darkhorse-tier1/DARKHORSE_IMPLEMENTATION_REPORT.md` §8 | SIMULATED |
| RAW (I) | TinyBeaconNet CNN detector (OpenCV DNN) | Classical detector | **NO** | Detection not the bottleneck (F33) | — | — |
| RAW (I) | C++ core + web "mission control" cockpit | TypeScript engine + Next.js dashboard | **PRE-EXISTING** | — | — | — |
| RAW (I) | 42-column CSV, ctest + Playwright CI | JSON / CSV / NDJSON reports; headless UI check | **PRE-EXISTING / PARALLEL** | — | `scripts/fsoc-darkhorse-ui-check.mjs` | Test logs in `docs/darkhorse-*/checks/` |
| GAP (E) | MP4 export only | MP4 input path | **PRE-EXISTING** | — | video path | SOURCE-REPORTED |

## Orbi (sakilahmed-git/Orbi · team Scintilla; no video found)

| Source | Observed capability | OptiTrack status | Adopted? | Why | Implementation location | Verification |
|---|---|---|---|---|---|---|
| GAP, RAW (I) | FFT blink-frequency lock-on (identity by modulation) | Not implemented | **NO** | PS target is a static beacon spot (F52) | — | — |
| GAP, RAW (I) | Gradient-boosting envelope surrogate | Analytic envelope | **NO** | An analytic label can be hand-checked and contradicts itself visibly | `src/sim/envelope.ts` | CALCULATED |
| RAW (I) | DVS-style event-camera emulator | Not implemented | **NO** | Rejected (F35) | — | — |
| GAP (I) | Held-out seeds | Confirmation seeds never used for tuning | **PARALLEL** | Frozen-protocol practice from OptiTrack Phase 2 | `configs/darkhorse-*.json`, campaign plans | SIMULATED |
| GAP, RAW (I) | Spectral disturbance estimator | Not implemented | **NO** | Disturbance-estimation family rejected on the virtual plant (F31) | — | — |
| RAW (I) | Detection interpolation can fall back to ground truth | Truth boundary | **NO** | Incompatible with OptiTrack's truth boundary | `src/sim/engine.ts` | Regression suites |

## Astrionics (sakshamshaurya40-code/sih26169-virtual-camera-tracking)

| Source | Observed capability | OptiTrack status | Adopted? | Why | Implementation location | Verification |
|---|---|---|---|---|---|---|
| VID §1, RAW V4 (V) | Arena-scale overview with the spiral search trail | Planned search path and actual scan trajectory drawn | **YES (SOURCE-INSPIRED)** | "Visible search geometry" (RAW §5 item 7) | `DarkHorseABWorkspace.tsx` (search region, planned path, scan trajectory); `GimbalBridgeWorkspace.tsx` (search path overlay drawn from the planner's own path) | UI check `docs/darkhorse-search/checks/ui/search-ab.png` |
| VID (V) | PS preset buttons (S&P 10 %, fog, ±20 px jitter, load MP4) | Demo presets in the live backend console (configurations, never recorded results) | **PARALLEL** | — | `src/components/mission/LiveBackendConsole.tsx` (PRESETS) | UNKNOWN (no dedicated check) |
| VID (V) | PASS/FAIL tags that show FAIL | Evaluation classes PASS / FEASIBILITY_FAIL / IN_ENVELOPE_FAILURE / ENVELOPE_CONTRADICTION / N/A | **PRE-EXISTING / PARALLEL** | Lesson (VID §4): FPS must be judged against the PS rate, not a latency figure | `src/backend/darkhorse.ts`, `src/sim/reasons.ts` | Unit tests |

## BeamLock (team Cadets; video only, no public repo found)

| Source | Observed capability | OptiTrack status | Adopted? | Why | Implementation location | Verification |
|---|---|---|---|---|---|---|
| VID §1, RAW V1 (V) | Forced detector-blind hotkey → LOST → visible FOV-tiled raster → relock | Failure-injection console; planned search path drawn | **PRE-EXISTING (injection) / YES (SOURCE-INSPIRED, drawn search)** | Drawn search footprint (RAW §5 item 7) | `FailureInjectionPanel.tsx`; search overlays as in the Astrionics row | UI check |
| VID (V) | PS-mode vs physics-mode profile switch | PS profile vs legacy profiles | **PRE-EXISTING** | — | `src/backend/schema.ts` (profiles) | PS regression 18/18 (traceability doc) |
| VID §4 (V) | LOCKED shown while the displayed error exceeds the PS error spec | PS-17 scored from truth error while TRACKING, separately from the lock state | **NO (lesson applied)** | Lock state and PS error compliance are different questions | success rules in `src/backend/darkhorse.ts` | SIMULATED |
| VID (V) | Mock fine-stage handoff bar | No handoff flag | **NO** | Tier 2 (F20) | — | — |
| VID (V) | Matched-seed classical vs learned comparison | Paired campaigns | **PARALLEL** | — | `src/backend/darkhorse.ts` | SIMULATED |

## ASTRAQ (rangala-nithin15/SIH26169-ASTRAQ; no video found)

| Source | Observed capability | OptiTrack status | Adopted? | Why | Implementation location | Verification |
|---|---|---|---|---|---|---|
| GAP, RAW (I) | Spiral search tested for coverage | Search coverage measured per pattern | **PARALLEL** | Measured as part of the T1-C+ study | `src/sim/searchPlanner.ts`, `scripts/fsoc-darkhorse-search-report.mjs` | SIMULATED: spiral ≤ 48 % coverage in 15 s |
| GAP (R) | PS acceptance card scored against truth | Scoped compliance status; evaluator scores against truth | **PRE-EXISTING** | — | `src/backend/darkhorse.ts` | SOURCE-REPORTED |
| GAP (I) | NIS computed in the tracker and video analyser | Pre-decision joint NIS | **PARALLEL** | — | `src/sim/estimator.ts` | Unit test |
| GAP (I) | Truth scoring kept separate | Truth boundary | **PRE-EXISTING** | — | `src/sim/engine.ts` | Regression suites |

## RADIX (Rish-011/RADIX---FSOC-coarse-alignment-simulator; no video found)

| Source | Observed capability | OptiTrack status | Adopted? | Why | Implementation location | Verification |
|---|---|---|---|---|---|---|
| RAW (I) | Seven-state FSM | SEARCH / ACQUIRE / TRACK / DEGRADED / LOST / REACQUIRE / SAFE_STOP (hardware names) with reason codes | **PRE-EXISTING / PARALLEL** | — | `src/sim/stateMachine.ts`, hw `docs/DARKHORSE_RUNTIME_MODES.md` | Unit tests |
| RAW (I) | Video input with explicit video ground truth | MP4 reference import; null without truth | **PRE-EXISTING** | — | `src/lib/fsoc-scout/reference-scoring.ts` | SOURCE-REPORTED |
| RAW (I) | Gain-scheduled PID | Fixed-gain PID + feed-forward | **NO** | Not evaluated; no measured need | — | — |
| GAP (I) | PyInstaller executable | Launcher only | **NO (not yet)** | DEL-01 reference | `packaging/` | SOURCE-REPORTED |
| GAP (E) | ONNX detector | Classical detector | **NO** | F33 | — | — |

## Manishkumar4652 (Manishkumar4652/SIH26169-FSOC-AI-Camera-Tracking; no video found)

Snapshot inspected in the research: commit 2067378 (2026-09-02), no newer commits as of 2026-09-29 (RAW §1.1). React/Three front end + Python back end with a Kalman filter.

| Capability | Source | Observed | Compatible with OptiTrack? | Adopted? | Why | Implementation location | Verification |
|---|---|---|---|---|---|---|---|
| Learned detector / verifier | GAP (E: YOLO) | YOLO detection path, experimental | Partly (a verifier could sit after the classical detector) | **REVIEWED — NOT ADOPTED** | Detection is not the bottleneck: OptiTrack's detector found the beacon in 100 % of ±5 px jitter frames while the gate accepted 59.6 % (MAP §4.2); OptiTrack's own ML verifier stays in SHADOW mode | `src/backend/ml-shadow.ts` (shadow only, not in the loop) | — |
| Coded beacon | GAP (N) | Not found | n/a | **REVIEWED — NOT ADOPTED** | Not present in the snapshot; the PS target is a static beacon spot (F52) | — | — |
| Telemetry / performance report | GAP (E) | Partial | Yes | **REVIEWED — NOT ADOPTED** | OptiTrack already writes per-run JSON / CSV / NDJSON and campaign raw logs | backend reports; `src/backend/darkhorse.ts` | Regression suites |
| Recovery | GAP (I) | Explicit recovery state | Yes | **REVIEWED — NOT ADOPTED** | OptiTrack already has DEGRADED / LOST / REACQUIRE with reason codes and posterior retention | `src/sim/stateMachine.ts`, `src/sim/reasons.ts` | SIMULATED (confirm-v2) |
| Visualisation | GAP (I: 3D scene) | React / Three.js scene | Yes | **REVIEWED — NOT ADOPTED** | 3D scene work does not change a PS metric (F42) | — | — |
| Benchmark tooling | GAP (E) | Partial | Yes | **REVIEWED — NOT ADOPTED** | Covered by OptiTrack's pre-registered paired campaigns | `src/backend/darkhorse.ts` | MEASURED (verify) |
| Hardware in the loop | GAP (R) | README claim only | Yes | **REVIEWED — NOT ADOPTED** | OptiTrack independently runs a phone camera + ESP32 gimbal with measured calibration | hw `demo_phone.py`, `cardboard_calibrate.py` | MEASURED (rig) |
| Live webcam | GAP (E) | Partial | Yes | **REVIEWED — NOT ADOPTED** | OptiTrack already has live-camera and phone-USB paths | `LiveCameraWorkspace.tsx`; hw `camera/` | MEASURED (phone: 30 fps, ~115 ms) |
| Association | RAW §1.2 (I) | Detected boxes matched against ground-truth beacons (main.py:541) | **No** — incompatible with the truth boundary | **REVIEWED — NOT ADOPTED** | OptiTrack's detector and tracker never receive truth | `src/sim/engine.ts`, `src/sim/detector.ts` | Regression suites |

## Lakshya (https://lakshya-beta.vercel.app/)

Not in the preserved research. Observed once on 2026-09-30 in headless Chrome (WEB-0930): visible menus and panels only; no scenario was run to completion, no code was read, nothing was copied. Page title "Lakshya — FSOC Virtual Camera Tracking System".

| Source | Observed capability (visible) | OptiTrack status | Adopted? | Why | Implementation location | Verification |
|---|---|---|---|---|---|---|
| WEB-0930 | Workflow: top-level modes Simulation / Benchmark video / Webcam / Reports, plus Pause / Reset / Record | Dashboard tabs (simulation, MP4, real camera, gimbal, Darkhorse A/B, Evidence) | **PRE-EXISTING** | — | `src/app/dashboard/page.tsx` | — |
| WEB-0930 | Benchmark presentation: "Benchmark video" mode that bypasses the virtual scene for MP4/WebM, with a list of reference video scenarios by condition (turbulent beam, atmospheric wander, horizon clutter, specular reflections), a scorecard and report export | MP4 path pre-existing; real beacon test library added | **YES (SOURCE-INSPIRED: grouping recordings by condition with provenance)** | Makes Benchmark-2 style inputs easy to pick and explain | `/benchmark` (`src/components/benchmark/*`, `public/benchmark/manifest.json`) | MEASURED: 3 real phone recordings (REAL_VIDEO, NO_GROUND_TRUTH), run end to end in Chrome on the production site 2026-09-30 (827/827 and 668/668 frames, reports generated); `scripts/fsoc-benchmark-check.mjs` 5/5 |
| WEB-0930 | Scenario selection: 1 / 2 / 3 / 5 beacons, gimbal priority (closest / brightest / manual), drawn custom path | Single designated target; six motion models | **NO** | Multiple targets are optional in the PS and not implemented in the engine; not started in this pass | — | — |
| WEB-0930 | Telemetry: live PS threshold strip (acquisition, error, loss, re-acquisition, rate), tracking-error and FPS plots, spatial loss distribution, seed display | Scoped PS status, telemetry charts, feasibility labels, seed in every run | **PRE-EXISTING / PARALLEL** | OptiTrack adds an analytic feasibility label beside each threshold | Gimbal console FEASIBILITY panel; dashboard Darkhorse views | CALCULATED (envelope) |
| WEB-0930 | Recording / replay: Record button; Reports lists session runs with recorded frames to inspect; CSV / JSON / Python-script export | Per-run reports, raw logs, deterministic replay to the first failing frame | **PRE-EXISTING** | — | `scripts/fsoc-darkhorse-replay.mjs`, Evidence mode, hw `replay_tracker.py` | MEASURED (replay IDENTICAL) |
| WEB-0930 | Automated benchmark matrix: motion patterns × noise tiers, run from the Reports view | Pre-registered paired campaigns | **PRE-EXISTING** | — | `scripts/fsoc-darkhorse-campaign.mjs` | SIMULATED |
| WEB-0930 | Operator guidance: webcam instructions (point a torch, phone flash or laser spot at the camera), Help → keyboard shortcuts, per-panel inspector | Glossary help tips; guide page and real-hardware startup assistant | **YES (SOURCE-INSPIRED: step-by-step operator guidance)** | Evaluators and operators need the next action, not just a state | `/guide`, `src/components/guide/HelpTip.tsx`, `GimbalBridgeWorkspace.tsx` StartupAssistant + health strip (`src/lib/guide/hardwareStatus.ts`) | `/guide` loads on production (smoke test 2026-09-30); `hardwareStatus.check.mjs` passes; the assistant reads only live bridge status (NOT VERIFIED against the real rig from the web page) |
| WEB-0930 | Detection options (moment + Gaussian fit, saliency kernel, adaptive threshold k), disturbance and gimbal PID panels | Classical detector with fixed, documented parameters; disturbance panel; ROI median option | **NO** | Gaussian-fit centroiding stays experimental (F29): centroid error is not the dominant error | — | — |

---

## Summary of adopted ideas (all SOURCE-INSPIRED, re-implemented)

| Idea | Source | Where | Status |
|---|---|---|---|
| Pre-registration before a benchmark | AstraLock-X | `src/backend/darkhorse.ts`, campaign scripts | Implemented; MEASURED |
| Recompute & verify from raw logs | AstraLock-X | `scripts/fsoc-darkhorse-verify.mjs`, Evidence mode | Implemented; MEASURED (0 differences) |
| Paired runs on common exogenous streams | Atulya | `src/backend/darkhorse.ts`, `sim-run.ts` | Implemented; unit-tested |
| Posterior-centred local search after a loss | AstraLock-X (+ papers) | `src/sim/searchSupervisor.ts` | Implemented; SIMULATED, no measured benefit |
| FOV-derived boustrophedon search | AstraLock-X | `src/sim/searchPlanner.ts`; hw `--search` | Implemented; EXPERIMENTAL, NOT PROMOTED |
| Drawn search geometry | Astrionics, BeamLock | Darkhorse A/B view, gimbal console overlay | Implemented; UI check |
| Show the jitter floor and the measured result | FSOC Track Lab (own notes) | `src/sim/envelope.ts`, Methodology page | Implemented; CALCULATED |
| Recordings grouped by condition with provenance | Lakshya | `/benchmark` | Implemented; MEASURED on 3 real recordings (no ground truth) |
| Step-by-step operator guidance | Lakshya | `/guide`, gimbal startup assistant | Implemented; logic check passes; real-rig use from the web NOT VERIFIED |

## Research files: found / missing

All twelve files named in the brief were found (none are missing):

- `DARKHORSE-RESEARCH-2026-09-29/`: COMPETITOR_FEATURE_GAP_MATRIX.md, COMPETITOR_VIDEO_INSIGHTS.md, _raw/INDEPENDENT_GITHUB_YT_FINDINGS.md, RESEARCH_TO_FEATURE_MAPPING.md, OPTITRACK_DARKHORSE_STACK.md, DARKHORSE_IMPLEMENTATION_ROADMAP.md, DARKHORSE_DEMO_FLOW.md, DARKHORSE_EVIDENCE_PLAN.md, DARKHORSE_FEATURE_MATRIX.csv (copies also in `OPTITRACK-DARKHORSE-TIER1-RELEASE/docs/research/`)
- `~/SIH-Optical-Tracking-Phase1/BACKEND_RUNTIME_GRAPH.md`, `~/SIH-Optical-Tracking-Phase1/BACKEND_INTEGRATION_AUDIT_CODEX.md`
- `OPTITRACK-FINAL-BACKEND-INTEGRATION/software/FINAL_BACKEND_INTEGRATION_AUDIT.md`

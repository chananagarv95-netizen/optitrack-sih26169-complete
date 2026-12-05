# Public feature reconciliation (SIH26169)

**Date:** 2026-10-01. **Type:** documentation-only audit. No code, config, visuals, CAD or firmware were changed. No competitor code was copied or run.

**Scope:** every technically meaningful capability observed in the public SIH26169 implementations already covered by the preserved research, set against what OptiTrack has. OptiTrack's side was checked by reading the code. Problem statement: PS SIH26169 (ISRO), *AI-based virtual camera tracking for coarse alignment of mobile FSOC terminals*, Software category. Official text: `docs/audit/ps26169-20260924T192532Z-f310d486/official.txt`.

**This is not a ranking.** It reproduces no competitor score or league table. Competitor numbers appear only where they are part of a stated limitation, and then without values.

---

## 1. Sources used

| Key | Source | Method |
|---|---|---|
| GAP | `~/SIH-Optical-Tracking-Phase1/DARKHORSE-RESEARCH-2026-09-29/COMPETITOR_FEATURE_GAP_MATRIX.md` | Code read of shallow clones, plus video frames |
| VID | `…/COMPETITOR_VIDEO_INSIGHTS.md` | 12 distinct videos; one frame every 10 s (timestamps ±5 s), captions where available |
| RAW | `…/_raw/INDEPENDENT_GITHUB_YT_FINDINGS.md` | About 50 repos read; per-video notes; claim checks |
| MAP | `…/RESEARCH_TO_FEATURE_MAPPING.md` | Research → feature decisions |
| CSV | `…/DARKHORSE_FEATURE_MATRIX.csv` | Feature IDs F01–F52 with decisions (IMPLEMENT / ADAPT / EXPERIMENT / REJECT) |
| STACK | `…/OPTITRACK_DARKHORSE_STACK.md` | CGT (Darkhorse) definition; Tier 1/2, experimental, rejected |
| ROAD | `…/DARKHORSE_IMPLEMENTATION_ROADMAP.md` | Step plan |
| ACC | `docs/COMPETITOR_FEATURE_ACCOUNTING.md` | 13 sources: what was observed and what was adopted |
| HAND | `docs/OPTITRACK_CURRENT_STATE_HANDOFF_2026-10-01.md` | Current state, measured numbers, tests |
| CM | `docs/PS26169_COMPLIANCE_MATRIX.json` (2026-09-25) | 47 PS rows with statuses. Not re-run after the Darkhorse passes, so some gaps it lists have since been closed in code (noted where relevant). |
| WEB-0930 | Lakshya site, visible UI, 2026-09-30 (recorded in ACC) | Visible menus only |
| WEB-1001 | Lakshya site, this pass (see §1.1) | Visible text only |
| CODE | This pass's reading of the web repo and the Python hardware backend | File and line references in the table |

**Projects covered:**
- **The 13 in ACC:** AstraLock-X, Atulya, HORIZON, Asteria, FSOC Track Lab, IRODOV (ThatKJ), Orbi, Astrionics, BeamLock, ASTRAQ, RADIX, Manishkumar4652 and Lakshya.
- **Video-only teams in VID / RAW:** TELE-PAT, AI-CoarseAlign (ERROR404), BEATLES, Drishti-Optik, Exception in Error and AI-Vista.
- **Lower-depth repos named in RAW:** Nareshm03, sreechakri-dev (not BeamLock), sachusorav/astratrack and shruti12719.

**Paths:** unqualified paths are relative to `optitrack-web/`. Paths starting `hw:` are relative to `~/SIH-Optical-Tracking-Phase1/OPTITRACK-REAL-CAMERA-IMPL/software/`.

### 1.1 Light confirmation done in this pass (WEB-1001)

The research left one point open: whether Lakshya's benchmark-video mode scores against ground truth. That matters for row M1.

**How it was checked:**
- Headless Chrome (playwright-core, `channel: 'chrome'`) opened https://lakshya-beta.vercel.app/ on 2026-10-01.
- Only "Benchmark video" and "Reports" were clicked; visible text was read.
- Nothing was run, no code was read, nothing was copied.
- Scripts: `scratchpad/pw/lakshya-gt.mjs` and `lakshya-gt2.mjs`.

**Visible text:**
- **Reference video scenarios:** "Synthetic turbulent beam (Cₙ² scintillation)", "Atmospheric beacon wander with additive noise", "Field footage: horizon clutter", "Specular reflections and low-contrast background".
- **Scorecard:** "Tracking error", "Acquisition time", "Centroid offset", "Lock retention", "Processing rate (FPS)", and "Export report".
- **Reports:** "Execute benchmark suite".

**Result: UNRESOLVED.** No ground-truth upload control and no "ground truth" or "RMSE" text were visible. Whether "Centroid offset" is measured against truth or against the frame centre cannot be told from the page.

### 1.2 Code facts checked in this pass (CODE)

| Fact | Finding |
|---|---|
| Single target in the PS profile | `src/backend/schema.ts`: `target.count: z.literal(1)` |
| NEES | Not found anywhere in `src/` or `scripts/` (grep) |
| Handoff flag in the UI | Not found in `src/components/` (grep) |
| In-browser video recording | Not found: no `MediaRecorder` / `captureStream` in `src/` (grep) |
| Continuous integration | No `.github/` folder in either repository |
| ML verifier artifact | `datasets/models/verifier_20260920-075924.json` has `model_type` `hist_gradient_boosting` |
| ML ACTIVE mode | Refused unless `FSOC_ML_ALLOW_ACTIVE=1` (`src/backend/ml-shadow.ts` L77) |
| Report export from the hosted in-tab Simulation | None. The server "Synthetic" mode, which persists reports, is hidden when hosted (`src/app/dashboard/page.tsx` L426, L458–460). Downloads exist only in `HostedTrackingWorkspace.tsx` L324 (camera/MP4) and the Benchmark Lab. |
| `scripts/make-demo-videos.mjs` | Renders condition MP4s from OptiTrack's own sim modules. Writes no truth sidecar. |
| `scripts/ml/make-synthetic.mjs` | Writes exact-truth sidecars (640×360 green-laser set; 12 clips in `datasets/media-synthetic-parked/`) |

---

## 2. Vocabulary

**Source evidence markers** (as in GAP):

| Marker | Meaning |
|---|---|
| **I** | Implemented in code that the research read |
| **V** | Seen in the team's video |
| **[VIDEO-ONLY]** | Seen only in a video, never in code |
| **R** | README or docs claim only |
| **E** | Experimental, partial, or with a stated limitation |
| **T** | Truth leakage found in code |
| **WEB-0930 / WEB-1001** | Lakshya site, visible UI only |

"Not found" means not found in the inspected snapshot or sampled frames.

**Why it matters:** this column cites a PS row ID from CM (PS-xx, FN-xx, B2-xx, DEL-xx, U-xx) or an evaluation stage:

| Code | Stage | Weight |
|---|---|---|
| **Ev:FV** | Functional Verification | 20 % |
| **Ev:B1** | Benchmark Performance-1: (1) execution of the scenario, (2) log of centroiding error, (3) automatically generated performance logs | 30 % |
| **Ev:B2** | Benchmark Performance-2: (1) centroiding error compared with predefined values, (2) RMSE, acquisition, reacquisition, lock retention, FPS | 30 % |
| **Ev:TE-n** | Technical Evaluation item n: 1 problem understanding, 2 architecture, 3 algorithm selection, 4 AI and computer vision, 5 innovation, 6 documentation, 7 Q&A | 20 % |

**Has?** = does OptiTrack already have the capability: **YES** / **PARTIAL** / **NO**.

**Status** = state of OptiTrack's equivalent:

| Value | Meaning |
|---|---|
| IMPLEMENTED | Built and in use |
| PARTIAL | Built in part |
| SIMULATED | Evidence comes from the simulation engine |
| EXPERIMENTAL | Available, not promoted |
| UNVERIFIED | Built, but not exercised on the stated medium |
| MISSING | Not built. "(by decision)" means it was reviewed and rejected. |

These combine where needed, e.g. "IMPLEMENTED (SIMULATED)".

**Evidence labels:** MEASURED, SIMULATED and CALCULATED, as in HAND.

**Duplicate?** = would integrating the competitor capability duplicate something OptiTrack already has: **YES** or **NO**, with the reason.

**Class:**

| Class | Meaning |
|---|---|
| **CORE** | Needed for PS compliance |
| **CORE†** | Serves an optional PS row (not required for compliance) |
| **DARKHORSE** | Part of OptiTrack's differentiating stack (CGT and its evidence) |
| **EXPERIMENTAL** | Worth trying, unproven |
| **OUT** | Reviewed and not worth adopting (listed in §5) |

**Ground rules:**
- Nothing here recommends removing CGT / Darkhorse or any working feature.
- "Adopt" always means re-implementing a behaviour from OptiTrack's own requirements, never copying code.

---

## 3. Master table

### A. Detection and identification

| ID | Source project (evidence) | Capability | Why it matters | Has? | OptiTrack equivalent (verified) | Status | Evidence | Duplicate? | Class |
|---|---|---|---|---|---|---|---|---|---|
| A1 | IRODOV (I: TinyBeaconNet, OpenCV DNN); FSOC Track Lab (E: "Deep Beacon", two-stage ONNX CNN, heatmap + patch); RADIX (E: ONNX) | Learned CNN detector | PS title "AI-based"; Ev:TE-4. The measured bottleneck is gating, not detection. | NO | Classical pixel-only detector `src/sim/detector.ts`: σ-clipped background, k·σ threshold, 8-connected components, PSF/shape tests, intensity-weighted centroid | MISSING (by decision, CSV F33) | MAP §4.2: jitter-5 detection 100 % vs 59.6 % accepted by the gate (`docs/audit/ps26169-20260924T192532Z-f310d486/experiments/jitter-5.json`) | YES: a second detector for the same stage | OUT |
| A2 | HORIZON (I: YOLOv8n weights); Asteria (E: adapter, no weights); Manishkumar4652 (E); Nareshm03 (YOLO11n + synthetic YOLO dataset; RAW MEDIUM); sreechakri-dev (I: generic COCO YOLOv8n; not BeamLock); AI-Vista (slides only; RAW WEAK); BeamLock [VIDEO-ONLY] "async YOLO + classical fusion" | YOLO-family detector | Same as A1 | NO | Same as A1 | MISSING (rejected, F33) | STACK §10 | YES | OUT |
| A3 | BeamLock [VIDEO-ONLY] matched-seed classical vs AI+fusion slide; Atulya (E, GAP; not detailed); TELE-PAT [VIDEO-ONLY] footer "80-tree ExtraTrees", role not shown | Learned verifier after the classical detector; classical-vs-learned comparison | Ev:TE-4 (AI and computer vision); false locks (PS-18) | PARTIAL | Verifier: `src/backend/ml-shadow.ts`, `candidate-features.ts`, `verifier.ts`. Trainer: `scripts/ml/train_verifier.py` (logistic / random forest / hist gradient boosting). Artifact: `datasets/models/verifier_20260920-075924.json` (hist_gradient_boosting). | EXPERIMENTAL: SHADOW only, non-hosted backend, `green_laser` video runs; ACTIVE refused (`ml-shadow.ts` L77) | Training labels found on the halo, not the core (`docs/implementation/phase2_5-20260926/README.md` §1); `scripts/fsoc-ml-shadow-check.mjs` (not re-run this pass) | NO: completes the existing path | EXPERIMENTAL |
| A4 | Lakshya (WEB-0930: "moment + Gaussian fit" option visible) | Choice of centroiding method (Gaussian fit) | PS-17; Ev:B2-1 centroiding error | PARTIAL | Background-subtracted intensity-weighted first moment (`src/sim/detector.ts` step 6) | IMPLEMENTED (moment); Gaussian fit MISSING (F29 EXPERIMENTAL) | SIMULATED fixture: centroid mean 0.046 px, RMSE 0.054 px (`scout-output/validation.json`). Sealed real footage: about 1.3 px agreement, but accuracy better than a few px is not established (`docs/implementation/phase2-20260926/README.md` L111). | YES: the sub-pixel moment already exists | EXPERIMENTAL |
| A5 | Lakshya (WEB-0930: adaptive threshold k, saliency kernel visible) | User-tunable detection threshold / saliency | PS-21/24 robustness | PARTIAL | Fixed, documented `DETECTOR.kSigma` (`src/sim/config.ts`); ROI segmentation; impulse-gated ROI median `preprocess: median3_roi` (`detector.ts` L48, `schema.ts`) | IMPLEMENTED (fixed parameters) | — | YES | OUT |
| A6 | AstraLock-X (I V: hard-decoy case, identity ablation); FSOC Track Lab [VIDEO-ONLY] 8-target swarm; TELE-PAT [VIDEO-ONLY] 20 seeded distractors | Rejecting a distractor or glint | Functional Objective "identifies" the designated target; PS-24 | YES (one extended glint) | PSF / area / aspect rejection (`detector.ts` step 4); glint render (`src/sim/imageSynth.ts` §4); toggles `FailureInjectionPanel.tsx` L149, `DisturbancePanel.tsx` L75; CGT `REJECT_IMPLAUSIBLE` | IMPLEMENTED (SIMULATED) | Regression suites. Distractor count is not configurable (`glint: boolean`). | YES for the glint; NO for many distractors (see B2) | CORE |

### B. Coded beacons and multiple targets

| ID | Source project (evidence) | Capability | Why it matters | Has? | OptiTrack equivalent (verified) | Status | Evidence | Duplicate? | Class |
|---|---|---|---|---|---|---|---|---|---|
| B1 | AstraLock-X (I V: temporal optical code, identity on/off); Orbi (I: FFT blink-frequency lock-on) | Coded / modulated beacon identity against decoys | PS row 7 is a static "Beacon Spot"; matters only if a judge adds modulated decoys | NO | — | MISSING (rejected, F52) | STACK §10 | NO | OUT |
| B2 | Asteria [VIDEO-ONLY] add/select a second target (3:30); FSOC Track Lab [VIDEO-ONLY] 8 targets + designated beacon; Lakshya (WEB-0930: 1/2/3/5 beacons; priority closest / brightest / manual); AstraLock-X (V: two sources incl. decoy) | Several beacons, one designated or prioritised target | PS row 8 ("multiple optional"); Expected Solution "Generate one or more moving targets"; Functional Objective "detects, identifies … a designated moving target"; Ev:FV | NO | PS profile `target.count: z.literal(1)` (`src/backend/schema.ts`); single `Target` (`src/sim/target.ts`) | MISSING | HAND §12 "Multiple simultaneous beacons are not implemented". CM PS-08 / FN-02 are PASS on the single-target reading. | NO | CORE† |

### C. Estimation and filters

| ID | Source project (evidence) | Capability | Why it matters | Has? | OptiTrack equivalent (verified) | Status | Evidence | Duplicate? | Class |
|---|---|---|---|---|---|---|---|---|---|
| C1 | AstraLock-X, Atulya, HORIZON, Asteria, FSOC Track Lab, IRODOV, Astrionics, ASTRAQ, Manishkumar4652 (all I); RADIX (I: EKF); BeamLock (V) | Kalman filter with covariance | Expected Solution "Estimate the position" (FN-03); PS-17/19 | YES | Web: per-axis CV Kalman on absolute bearing (`src/sim/estimator.ts`). HW: Singer three-state per axis (`hw:tracker/filter.py`). | IMPLEMENTED | `scripts/fsoc-darkhorse-check.mjs` 48/48; hw pytest 212 passed, 2 skipped (HAND §7) | YES | CORE |
| C2 | AstraLock-X (I V: CV/CA IMM, model probabilities on screen); HORIZON (I: IMM-EKF) | IMM estimator | PS-18 on manoeuvres | NO | Bounded Q scaling (`estimator.ts` `ACCEPT_MANEUVER`, `qScale`); HW Singer model | MISSING (F27 EXPERIMENTAL; promote only if a manoeuvre stratum fails) | No such failure recorded | YES: overlaps bounded Q / Singer | EXPERIMENTAL |
| C3 | Atulya (I: KF / EKF / UKF, `AngularUKF`); RADIX (I: EKF) | Menu of filters, incl. nonlinear ones | Ev:TE-3 | NO | One linear CV Kalman; the measurement is linear in the reconstructed bearing (`estimator.ts` header) | MISSING (by decision) | — | YES | OUT |
| C4 | HORIZON (I: NIS-adaptive Q); Atulya (E: adaptive KF) | Adaptive noise estimation | PS-23 jitter; PS-18 | YES (R and Q) | Whiteness-gated R̂ by covariance matching, plus bounded `qScale` (`estimator.ts`, `ACCEPT_NOISE_ADAPT`) | IMPLEMENTED (SIMULATED) | Jitter stratum, loss < 5 %: +42 points [37, 47] (ACC, HORIZON row) | YES | DARKHORSE |
| C5 | BEATLES [VIDEO-ONLY] LSTM predicted crosshair; no KF comparison shown | Learned trajectory predictor for reacquisition | PS-19 | NO | KF coasting (DEGRADED up to 2.6 s) plus posterior retention (`src/sim/engine.ts`, `searchSupervisor.ts`) | MISSING (not adopted) | — | YES: overlaps coasting / warm search | OUT |

### D. Gating and consistency checks

| ID | Source project (evidence) | Capability | Why it matters | Has? | OptiTrack equivalent (verified) | Status | Evidence | Duplicate? | Class |
|---|---|---|---|---|---|---|---|---|---|
| D1 | AstraLock-X (I V: χ² gate, live NIS); Atulya (I: NIS gate 25); HORIZON (I); ASTRAQ (I: `kalman.ts:127`) | χ² / NIS innovation gate | PS-18; target identity | YES | Baseline: per-axis NIS > 25 rejects (`estimator.ts` `Axis.update`). CGT: joint two-DOF NIS, logged before the decision, χ²₂ 0.999. | IMPLEMENTED | 48/48 | YES | CORE |
| D2 | AstraLock-X (E: angular radius gate) | Physical-plausibility identity gate, separate from the statistical test | PS-18/23 | YES | CGT gate 1 → `REJECT_IMPLAUSIBLE` (`estimator.ts`, `src/sim/reasons.ts`); HW `hw:tracker/state_machine.py` L105 | IMPLEMENTED | 48/48 | YES | DARKHORSE |
| D3 | AstraLock-X (I V: `maxMeanNis` gate); Atulya (I: NIS, NEES, covariance-trace metrics); HORIZON (I: NIS track quality) | NIS consistency monitor and NEES | Ev:TE-3/5/7: shows the filter's covariance is honest | PARTIAL | Windowed NIS against a χ² band → CONSISTENT / OVERCONFIDENT / UNDERCONFIDENT, plus a whiteness test (`estimator.ts`). No NEES anywhere (§1.2). | IMPLEMENTED (NIS); MISSING (per-seed NEES) | 81 % CONSISTENT windows on model-matched truth (SIMULATED; ACC, Atulya row) | NO for NEES (new evidence; the sim has truth) | DARKHORSE |
| D4 | Manishkumar4652 (T: `main.py:541`, truth-matched association); Orbi (T: `control_loop.py:215`, truth fallback); Asteria (T: initial ephemeris cue) | Truth-assisted association or acquisition (a negative pattern) | Credibility of FN-04/05 | NO (by design) | Truth boundary in `src/sim/engine.ts` and the `src/sim/detector.ts` header; `ReferenceScorer` scores after the run only | IMPLEMENTED (isolation) | Regression suites | n/a | CORE |
| D5 | AstraLock-X (I V: isolation enforced five ways; "DEBUG ONLY" truth overlay); ASTRAQ (I: separate truth scoring); TELE-PAT [VIDEO-ONLY] residual-vs-truth note; Drishti-Optik [VIDEO-ONLY] SIMULATED tags | Truth isolation plus a labelled truth overlay | Same as D4; Ev:TE | YES | `CameraView.tsx` "Ground truth (overlay)" (L161–240); Benchmark Lab `NO_GROUND_TRUTH` / `REFERENCE_LOADED_EVALUATION_ONLY` (`BenchmarkLab.tsx` L145); Methodology's 99 labelled claims (`components/methodology/data.ts`) | IMPLEMENTED | — | YES | CORE |

### E. Uncertainty display

| ID | Source project (evidence) | Capability | Why it matters | Has? | OptiTrack equivalent (verified) | Status | Evidence | Duplicate? | Class |
|---|---|---|---|---|---|---|---|---|---|
| E1 | AstraLock-X (V: 1σ and NIS as numbers); Atulya (I: image-plane ellipse); HORIZON (R: covariance-ellipse screen) | Uncertainty shown to the operator | Ev:TE; FN-08 | YES | 99 % ellipse, gate and NIS in `DarkHorseABWorkspace.tsx` (L102, L133, L176), `GimbalBridgeWorkspace.tsx` and `DarkhorseStateCard.tsx`, from `BeaconEstimator.ellipse()` | IMPLEMENTED (display) | UI check 9/9 (`scripts/fsoc-darkhorse-ui-check.mjs`). Ellipse coverage calibration never produced (HAND §13). | YES for the display; NO for the coverage check | DARKHORSE |
| E2 | AI-CoarseAlign / ERROR404 [VIDEO-ONLY] prediction marker and "BEACON LOST — KALMAN PREDICTION ACTIVE" banner; BEATLES [VIDEO-ONLY]; AstraLock-X (V: prediction horizon as a number) | Predicted position shown during loss | PS-19; Ev:FV GUI | YES | Prediction-centred gate drawn (`CameraView.tsx` L12, L146); DROPOUT / DEGRADED reason text (`reasons.ts`) | IMPLEMENTED | — | YES | CORE |

### F. Lock logic and state machine

| ID | Source project (evidence) | Capability | Why it matters | Has? | OptiTrack equivalent (verified) | Status | Evidence | Duplicate? | Class |
|---|---|---|---|---|---|---|---|---|---|
| F1 | AstraLock-X (I V: SEARCH / ACQUIRE / TRACK / RECOVER / HANDOFF, timeline bar); RADIX (I: seven-state machine); Asteria (V: state badges + event log); Manishkumar4652 (I: recovery state) | Explicit search / acquire / track / loss / recovery states with visible transitions | FN-04/05; PS-16/19; FN-08 | YES | `src/sim/stateMachine.ts` + `src/sim/reasons.ts` (`TRANSITION_REASONS`). HW states SEARCH / ACQUIRE / TRACK / DEGRADED / LOST / REACQUIRE / SAFE_STOP (`hw:tracker/darkhorse.py`). Timelines: `components/mission-view/MissionTimelineBar.tsx`, `components/analytics/StateDisturbanceTimeline.tsx`. | IMPLEMENTED | `src/components/demo/demo-script.check.mjs`: 12 steps in order | YES | CORE |
| F2 | BeamLock [VIDEO-ONLY] showed "LOCKED" while the displayed error was several times the 10 px spec (a lesson, not a feature) | Lock declaration kept consistent with the PS error spec | PS-17 | YES | CGT estimate-based, time-based lock (`stateMachine.ts`; `cgt.lock_sigma_k`, dwells in seconds in `schema.ts`). PS-17 is scored from truth separately; `FALSE_LOCK` evaluation code (`reasons.ts`). | IMPLEMENTED (SIMULATED) | — | YES | DARKHORSE |
| F3 | AstraLock-X (I V: "HANDOFF READY"); BeamLock [VIDEO-ONLY] mock fine-stage handoff; FSOC Track Lab [VIDEO-ONLY] "hand-off ready" log line | Coarse-to-fine handoff readiness flag | PS background only; no PS row scores it | NO | — | MISSING (Tier 2, F20) | No "handoff" in `src/components/` (§1.2) | NO | EXPERIMENTAL |

### G. Search and reacquisition

| ID | Source project (evidence) | Capability | Why it matters | Has? | OptiTrack equivalent (verified) | Status | Evidence | Duplicate? | Class |
|---|---|---|---|---|---|---|---|---|---|
| G1 | ASTRAQ (I: spiral, coverage-tested); Astrionics (I V: spiral trail); HORIZON, RADIX, FSOC Track Lab (I) | Expanding spiral search | PS-16; FN-04 | YES | `SpiralSearch` and `CoverageSearch` (`src/sim/controller.ts`); spiral is the default (hw `darkhorse.search_mode`) | IMPLEMENTED | Spiral covers ≤ 48 % of the screen in 15 s (SIMULATED, T1-C+) | YES | CORE |
| G2 | AstraLock-X (I: FOV-derived boustrophedon); BeamLock [VIDEO-ONLY] FOV-tiled raster; Asteria (I: expanding sweep → raster) | FOV-aware raster / lawnmower search | PS-16/19 | PARTIAL | `src/sim/searchPlanner.ts` (lawnmower / centred / greedy), hybrid / auto; hw `--search` | EXPERIMENTAL (NOT PROMOTED: one feasibility contradiction, run `824db370cc7d7af27ba7`) | T1-C+ study, `docs/darkhorse-search/` | YES | EXPERIMENTAL |
| G3 | AstraLock-X (I V: Mahalanobis-ordered prior, local RECOVER search); Atulya (I: covariance fed into the search) | Search driven by the posterior / covariance after a loss | PS-19 | YES | `src/sim/searchSupervisor.ts` (warm / cold; `PLANNER_MODES` in `reasons.ts`) | IMPLEMENTED (SIMULATED; no measured benefit) | Covariance vs predicted-centre: identical on 480 runs (ACC) | YES | DARKHORSE |
| G4 | Astrionics (V: arena view with spiral trail and target trail); BeamLock [VIDEO-ONLY] raster tiles; Asteria (V: 3D trajectory line) | Search geometry and trails drawn on screen | Ev:FV GUI | YES | `DarkHorseABWorkspace.tsx` (region, plan, scan, FOV, ellipse); search overlay in `GimbalBridgeWorkspace.tsx`; truth trail in `WorldView.tsx` | IMPLEMENTED | `docs/darkhorse-search/checks/ui/search-ab.png` | YES | DARKHORSE |

### H. Feasibility

| ID | Source project (evidence) | Capability | Why it matters | Has? | OptiTrack equivalent (verified) | Status | Evidence | Duplicate? | Class |
|---|---|---|---|---|---|---|---|---|---|
| H1 | FSOC Track Lab (I V: heuristic "LIKELY UNTRACKABLE" pre-check, `trackabilityAnalysis.ts`; its own notes report no lock at PS-max jitter); HORIZON (R: robustness envelope); Orbi (I: gradient-boosting envelope surrogate) | Pre-run feasibility / trackability statement | PS-16/17/19; Ev:TE-5 | YES | Analytic `src/sim/envelope.ts` (jitter floor, coverage bound, first-hit bound); `src/backend/search-feasibility.ts`; FEASIBILITY panels | IMPLEMENTED (CALCULATED) | 0 contradictions in 3,380 runs (SIMULATED); jitter floor 16.33 px RMS at ±20 px (CALCULATED) | YES | DARKHORSE |

### I. Control, prediction and actuator display

| ID | Source project (evidence) | Capability | Why it matters | Has? | OptiTrack equivalent (verified) | Status | Evidence | Duplicate? | Class |
|---|---|---|---|---|---|---|---|---|---|
| I1 | Astrionics (I: detector → CV-KF → PID); Asteria [VIDEO-ONLY] PID sliders; IRODOV (I: PID in telemetry) | PID pointing control | Expected Solution "control and reposition the virtual camera" (FN-06); PS-13/14 | YES | `GimbalController`: PID + feed-forward + conditional anti-windup (`src/sim/controller.ts`); rate / acceleration limits and lag (`src/sim/actuator.ts`); gains shown read-only (`SimConfigPanel.tsx` L79); HW `hw:tracker/controller.py` | IMPLEMENTED | — | YES | CORE |
| I2 | RADIX (I: gain-scheduled PID) | Gain scheduling | No measured need | NO | Fixed gains (`src/sim/config.ts` `CONTROL`) | MISSING | No controller-bandwidth failure measured (STACK §5, item I) | NO | OUT |
| I3 | AstraLock-X [VIDEO-ONLY]: feed-forward vs feedback composition, commanded vs measured, "RATE SATURATED" badge | Panel showing the actuator's real state | FN-06/08; Ev:TE (explains why pointing error exists) | PARTIAL | Feed-forward `CONTROL.kff`; `ControlOutput` keeps requested and applied commands and `azSat` / `elSat`; "SATURATED" tile and saturation % (`TrackingStats.tsx` L138, L191). No composition panel. | IMPLEMENTED (saturation); MISSING (composition panel, F51 Tier 2) | — | Partly YES | EXPERIMENTAL |
| I4 | AstraLock-X [VIDEO-ONLY] prediction horizon; ERROR404 [VIDEO-ONLY] prediction-gain slider | Latency lead (aim-ahead) | PS-17 on real hardware with latency | PARTIAL | HW `tracker.lead_fraction`, default 0.0 (`hw:config/default.json`, `hw:tracker/controller.py`); `hw:simulation/robustness_sweep.py` | EXPERIMENTAL (OFF by design) | Capture→host 101–118 ms (MEASURED); photon→servo not measured (HAND §13) | NO | EXPERIMENTAL |
| I5 | HORIZON (I: ADRC with extended-state observer); Orbi (I: spectral disturbance estimator) | Disturbance estimation and cancellation | None on a virtual plant | NO | — | MISSING (rejected, F31) | Vibration modes at 22.7 and 41.1 Hz lie above the 15 Hz Nyquist limit of a 30 Hz camera (`src/sim/disturbances.ts` `VIB_MODES`) | NO | OUT |

### J. Disturbance generators

| ID | Source project (evidence) | Capability | Why it matters | Has? | OptiTrack equivalent (verified) | Status | Evidence | Duplicate? | Class |
|---|---|---|---|---|---|---|---|---|---|
| J1 | Asteria, FSOC Track Lab, ASTRAQ, RADIX (I: S&P / Gaussian / Poisson); Astrionics (I V); HORIZON (I: S&P); IRODOV (E: S&P, Gaussian); AstraLock-X (E: no S&P, Poisson approximated); TELE-PAT [VIDEO-ONLY] | Image noise: salt-and-pepper, Gaussian, Poisson, combinable | PS-21/22; FN-07 | YES | `src/backend/schema.ts` noise stages (1–3, applied in order); `src/backend/pixels.ts`; `median3` / `median3_roi` | IMPLEMENTED (SIMULATED) | CM: PS-21 PASS, PS-22 PARTIAL (DN units vs "pixels") | YES | CORE |
| J2 | Astrionics (I V: ±20 px jitter preset); AstraLock-X (V: vibration, wander, exposure, frame loss, each seeded); BeamLock [VIDEO-ONLY] combined stress; ERROR404 [VIDEO-ONLY] vibration slider | Camera jitter, platform motion, vibration | PS-23/25; Expected Solution "platform vibrations, camera motion" | YES | `jitter_px_per_frame` + `jitter_semantics`; `platform_motion` (5 patterns); four-mode vibration + OU noise (`src/sim/disturbances.ts`); contract `src/backend/disturbance-contract.ts` | IMPLEMENTED (SIMULATED) | CM PS-23/25 PARTIAL; envelopes on real video / hardware UNVERIFIED (HAND §13) | YES | CORE |
| J3 | BeamLock [VIDEO-ONLY] turbulence level; TELE-PAT [VIDEO-ONLY] turbulence toggle; Lakshya (WEB-1001: reference videos "Synthetic turbulent beam (Cₙ² scintillation)", "Atmospheric beacon wander"; labels only, model not verifiable) | Atmospheric turbulence: beam wander and scintillation | Expected Solution "atmospheric turbulence"; FN-07 | YES | OU angle-of-arrival wander, log-normal scintillation and PSF broadening (`src/sim/disturbances.ts` header and turbulence block); `turbulence` 0–1 (`schema.ts`); UI `DisturbancePanel.tsx` L42, `FailureInjectionPanel.tsx` L117 | IMPLEMENTED (SIMULATED). Not parameterised by Cₙ²; no phase screen (F39). | `disturbance-contract.ts` L36 | YES | CORE |
| J4 | Astrionics (V: fog preset); FSOC Track Lab (V: haze); TELE-PAT [VIDEO-ONLY] haze | Weather: clear / haze / fog / rain / low light, with brightness and contrast reduction | PS-24 | YES | Presets plus `atmosphere_contrast` and `atmosphere_veil_dn` overrides (`src/backend/pixels.ts` L65–66); rain streaks | IMPLEMENTED (SIMULATED) | The 09-25 CM lists "fixed presets" as the PS-24 gap; the overrides were added afterwards and the matrix was not re-run | YES | CORE |
| J5 | TELE-PAT [VIDEO-ONLY] seeded dropout start / duration; BeamLock [VIDEO-ONLY] forced-blind key; ERROR404 [VIDEO-ONLY] loss-probability slider | Seeded dropout / occlusion injection | PS-19 tests; FN-07 | YES | `occlusion {start_s, duration_s}` and `seed` (`schema.ts`); `BENCHMARKS` "reacquisition"; `FailureInjectionPanel.tsx` | IMPLEMENTED | — | YES | CORE |

### K. Benchmark design and automation

| ID | Source project (evidence) | Capability | Why it matters | Has? | OptiTrack equivalent (verified) | Status | Evidence | Duplicate? | Class |
|---|---|---|---|---|---|---|---|---|---|
| K1 | AstraLock-X (I V: AstraBench; cases, seed and success rule declared before the run; refuses arms with different fingerprints; keeps losing cases) | Pre-registered paired benchmark | Ev:B1; Ev:TE | YES | `src/backend/darkhorse.ts` (`plan.json`, pairing guard); `scripts/fsoc-darkhorse-campaign.mjs` | IMPLEMENTED (SIMULATED) | `confirm-v2`: 3,380 pre-registered runs | YES | DARKHORSE |
| K2 | AstraLock-X (I V: "Recompute & verify") | Recompute every summary field from raw logs | Credibility of DEL-05 | YES | `scripts/fsoc-darkhorse-verify.mjs`; `POST /api/darkhorse/:name/verify` (`darkhorse-routes.ts`); Evidence mode | IMPLEMENTED | 0 differences over 3,380 logs | YES | DARKHORSE |
| K3 | Atulya (I: paired Monte Carlo on common exogenous streams); HORIZON (I: Monte Carlo); IRODOV (I: 11×5-seed ablation reporting gain and cost); FSOC Track Lab (V: same-seed three-algorithm comparison); BeamLock [VIDEO-ONLY] matched-seed slide; Orbi (I: held-out seeds) | Paired multi-seed Monte Carlo, ablation, held-out seeds | Ev:B1; Ev:TE | YES | `darkhorse.ts`, `src/backend/sim-run.ts`; confirmation seeds never used for tuning (`configs/darkhorse-*.json`) | IMPLEMENTED (SIMULATED) | Pairing-guard unit test | YES | DARKHORSE |
| K4 | Lakshya (WEB-0930; WEB-1001 "Execute benchmark suite" button) | Benchmark matrix launched from the GUI | Ev:B1 "execution of the scenario" | PARTIAL | Campaign is a CLI; GUI has the Validation Lab (`ValidationLabPanel.tsx`, `src/lib/telemetry/validationHarness.ts`), `BENCHMARKS` presets (`schema.ts`) and CGT A/B | IMPLEMENTED (CLI + small GUI lab) | — | YES | CORE |
| K5 | FSOC Track Lab (V: composite score / recommendation); Asteria (V: confidence %); BeamLock [VIDEO-ONLY] "Link Readiness" | Composite score / confidence gauge | None: no stated derivation | NO (by design) | NIS consistency shown instead; `TrackingHealthPanel.tsx` | n/a | VID §3 | NO | OUT |
| K6 | Asteria [VIDEO-ONLY] live compliance card; Astrionics (V: PASS/FAIL tags that do show FAIL); ASTRAQ (R: acceptance card); Lakshya (WEB-0930: threshold strip) | Live PS threshold card | U-02; Ev:FV; Ev:B2 | YES | `src/lib/fsoc-scout/ps-compliance.ts`; `src/lib/benchmark/compliance.ts`; Benchmark Lab PS table; `BenchmarkRunner.tsx` L270 (error stays NOT VERIFIED without truth); PS-19 N/A when there was no loss | IMPLEMENTED | CM U-02 PASS; per-recording statuses (HAND §19) | YES | CORE |
| K7 | Astrionics [VIDEO-ONLY] FPS below 20 labelled PASS on a ms figure; Asteria (a lesson) | FPS judged against the PS rate | PS-20 | YES | Core and end-to-end FPS reported separately (`src/lib/fsoc-scout/metrics.ts` `processingFps`, `wallThroughputFps`) | IMPLEMENTED | Real recordings: end-to-end 104–113 FPS, core 1305–1844 FPS (MEASURED, Apple M2; HAND §8) | YES | CORE |

### L. Performance logs and reports

| ID | Source project (evidence) | Capability | Why it matters | Has? | OptiTrack equivalent (verified) | Status | Evidence | Duplicate? | Class |
|---|---|---|---|---|---|---|---|---|---|
| L1 | HORIZON (I: PDF); RADIX (I: ReportLab PDF); Asteria (I V: CSV / JSON / PDF); FSOC Track Lab (I V: CSV + PDF); IRODOV (I: 42-column CSV); AstraLock-X (I V: events.jsonl / telemetry.csv / evaluation.csv); BeamLock [VIDEO-ONLY] CSV + JSON + Streamlit report; Astrionics (V: CSV / JSON); Lakshya (WEB-0930: CSV / JSON / Python script); Exception in Error [VIDEO-ONLY] CSV dataset recorder | Automatic performance report with the PS fields: duration, FPS, acquisition, mean and max error, lock retention, processing time | DEL-05 (PS "Performance Log"); Ev:B1-3 | YES | `src/lib/fsoc-scout/metrics.ts` summary: duration, acquisition, reacquisition, loss events, lock retention, centroid and pointing mean / max / RMSE, processing ms, processing and wall FPS. Also `/api/runs/:id/report?format=json\|csv\|ndjson` (`src/backend/server.ts` L136, L260); Benchmark Lab Markdown + JSON + per-frame CSV; hosted camera / MP4 JSON / CSV (`HostedTrackingWorkspace.tsx` L324); HW `run.json`, `telemetry.csv`, `summary.json`, `hw:tracking_report.py`. | IMPLEMENTED | CM DEL-05 PASS. Limitation: the hosted in-tab Simulation has no report export (§1.2), so PS-scenario reports need the local backend. | YES (a PDF would only duplicate the format) | CORE |

### M. Ground truth and centroiding error

| ID | Source project (evidence) | Capability | Why it matters | Has? | OptiTrack equivalent (verified) | Status | Evidence | Duplicate? | Class |
|---|---|---|---|---|---|---|---|---|---|
| M1 | TELE-PAT [VIDEO-ONLY] MP4 scoring with optional ground-truth CSV; "max error UNSCORED" without one; RADIX (I: video input with explicit video ground truth); ASTRAQ (I / R: acceptance card scored against truth); Lakshya (WEB-1001: "Centroid offset" shown, basis UNRESOLVED) | Centroid error and RMSE against ground truth on MP4 input | B2-03 / B2-05; Ev:B2-1 (centroiding error vs predefined values) and Ev:B2-2 (RMSE); PS-17 | PARTIAL | Scorer `src/lib/fsoc-scout/reference-scoring.ts` (mean / RMSE / P95 / max, evaluation only); `src/lib/fsoc-scout/runner.ts` L239; Benchmark Lab "Load ground-truth reference" (JSON / CSV `frame_index, x, y`; `BenchmarkLab.tsx` L139–145, L296–307) | IMPLEMENTED (scorer); PARTIAL (labelled media) | Synthetic fixtures `scout-output/beacon-{640x480,2000x2000}-30fps.mp4` + `references.json` (81 reference frames, via `scripts/fsoc-scout-check.mjs`). Sealed real footage scored once with AI-assisted labels (Phase 2). The 3 library recordings are `NO_GROUND_TRUTH`, so PS-17 is NOT VERIFIED (HAND §8, §13). | NO: what is missing is labelled media, not scoring code | CORE |
| M2 | Lakshya (WEB-0930, WEB-1001: reference videos grouped by condition) | Library of condition-labelled benchmark videos | Rehearsal for Ev:B2 | PARTIAL | `/benchmark` library: 3 real recordings (`public/benchmark/manifest.json`). `scripts/make-demo-videos.mjs`: 5 condition MP4s from OptiTrack's own sim; no truth sidecar; FOVs are not the PS 4°×3°. `scripts/ml/make-synthetic.mjs`: exact truth, green-laser ML set (12 clips parked). | PARTIAL | — | NO | CORE |
| M3 | Astrionics (V: centroid RMSE on screen); RADIX (I: pointing-RMSE table) | Per-frame centroid-error log in simulation | Ev:B1-2 ("log of centroiding error") | YES | `Sample.centroidErrorPx` and `truthPointingErrorPx` per frame (`metrics.ts`); NDJSON / CSV reports | IMPLEMENTED (SIMULATED) | Simulation fixture: centroid RMSE 0.054 px (`scout-output/validation.json`) | YES | CORE |

### N. Replay and recording

| ID | Source project (evidence) | Capability | Why it matters | Has? | OptiTrack equivalent (verified) | Status | Evidence | Duplicate? | Class |
|---|---|---|---|---|---|---|---|---|---|
| N1 | Atulya (I: replay test); HORIZON (R: "failure replay"); AstraLock-X [VIDEO-ONLY] Replay marked "FUTURE" | Deterministic replay / failure replay | DEL-05; Ev:TE | YES | `scripts/fsoc-darkhorse-replay.mjs`; Evidence-mode replay (`DarkHorseEvidenceWorkspace.tsx` L61–74); Benchmark REPLAY against `public/benchmark/rv_*.trace.json`; HW `hw:replay_tracker.py` | IMPLEMENTED | IDENTICAL at frame 131 (UI check 9/9); 42 failure runs replayable on the hosted site | YES | CORE |
| N2 | Lakshya (WEB-0930: Record button); TELE-PAT [VIDEO-ONLY] download of the tracked video; IRODOV (E: MP4 export) | Record or export the annotated video | Optional 3–5 min demo video; DEL-04 | PARTIAL | HW `annotated.mp4` (`hw:demo_phone.py` L406). Nothing in the web app (§1.2). | PARTIAL | — | NO | OUT |

### O. MP4 input / PTZ bypass

| ID | Source project (evidence) | Capability | Why it matters | Has? | OptiTrack equivalent (verified) | Status | Evidence | Duplicate? | Class |
|---|---|---|---|---|---|---|---|---|---|
| O1 | Asteria (I V); FSOC Track Lab (I V); HORIZON (I); ASTRAQ (I); RADIX (I); Astrionics (E: button not demonstrated); BeamLock (R: slide); Lakshya (WEB-0930: "Benchmark video" mode) | MP4 input that bypasses the virtual PTZ | B2-01 / B2-02 (Ev:B2) | YES | Hosted MP4 (`HostedTrackingWorkspace.tsx`, `src/lib/fsoc-scout/video-decoder.ts`, `frame-source.ts`, `tracking.worker.ts`); `/benchmark` with metadata validation (fps vs 30, frame count, SHA-256) and frame-exact seek; backend video mode (ffmpeg); HW `hw:video_runner.py` | IMPLEMENTED | CM B2-01 / B2-02 PASS; 827/827 and 668/668 frames on production | YES | CORE |

### P. Hardware in the loop, live camera, calibration

| ID | Source project (evidence) | Capability | Why it matters | Has? | OptiTrack equivalent (verified) | Status | Evidence | Duplicate? | Class |
|---|---|---|---|---|---|---|---|---|---|
| P1 | Manishkumar4652 (R: README claim only); not seen in any of the 12 videos | Physical pan-tilt hardware in the loop | No PS row (the PS is software); Ev:TE credibility | YES | Phone → detector → tracker → ESP32 (`hw:demo_phone.py`, `hw:pipeline.py`, `hw:serial_protocol/cardboard.py`, `actuators.py`); web Gimbal tab `GimbalBridgeWorkspace.tsx` ↔ `hw:web_bridge.py` | IMPLEMENTED (MEASURED rig sessions); servos driven from the web UNVERIFIED | Run `123928`: 9,466 closed-loop frames, 1 lock, 75.96 % of frames at an end stop (HAND §9) | NO | DARKHORSE |
| P2 | Manishkumar4652 (E); Lakshya (WEB-0930: webcam mode, "point a torch / phone flash / laser" instructions); not seen in any of the 12 videos | Live camera tracking | FN-05; Ev:FV | YES | Hosted Real Camera (`HostedTrackingWorkspace.tsx`, `browser-frame-tracker.ts`, `live-camera-source.ts`, `cloud-tracker.ts`); `LiveCameraWorkspace.tsx`; HW `hw:camera/` (scrcpy, UVC) | IMPLEMENTED (UVC UNVERIFIED) | Phone 29.94–30.04 fps; 101–118 ms capture→host (MEASURED) | YES | CORE |
| P3 | AstraLock-X [VIDEO-ONLY] sidebar "Calibration: FUTURE"; no calibration shown in any video | Calibration | None (hardware) | YES | `hw:calibrate.py`, `hw:cardboard_calibrate.py`, `hw:calibration/` | IMPLEMENTED (tilt MEASURED; pan fit NOT APPLIED) | Tilt gain 0.876; backlash 2.081 servo °; compensated tilt RMS 0.78° (HAND §9) | NO | DARKHORSE |

### Q. GUI and operator guidance

| ID | Source project (evidence) | Capability | Why it matters | Has? | OptiTrack equivalent (verified) | Status | Evidence | Duplicate? | Class |
|---|---|---|---|---|---|---|---|---|---|
| Q1 | Astrionics (I V: PS presets); FSOC Track Lab (V: dialog with PS fields); TELE-PAT [VIDEO-ONLY] PS parameter panel | PS presets and a PS parameter form | U-01; Ev:FV | YES | `LiveBackendConsole.tsx` `PRESETS` (L99) + "Scene profile" select (L498); `src/lib/fsoc-scout/scenario-form.ts`; `SimConfigPanel.tsx`; `DisturbancePanel.tsx`; CGT A/B controls | IMPLEMENTED (full form only with the local backend) | No dedicated check (ACC) | YES | CORE |
| Q2 | BeamLock [VIDEO-ONLY] switch between PS mode and physics mode | PS profile vs an alternate physics profile | U-01 | YES | `PS26169_COMPLIANCE` vs legacy (`src/backend/schema.ts`) | IMPLEMENTED | `scripts/fsoc-ps-check.mjs` 18/18 | YES | CORE |
| Q3 | BeamLock [VIDEO-ONLY] forced-blind hotkey; TELE-PAT [VIDEO-ONLY] "Inject fault" | Fault-injection console | FN-07 | YES | `FailureInjectionPanel.tsx` | IMPLEMENTED | — | YES | CORE |
| Q4 | Lakshya (WEB-0930: guidance, keyboard shortcuts, per-panel inspector); AstraLock-X (V: panel captions); FSOC Track Lab (V: pre-check text) | Step-by-step operator guidance | DEL-04 GUI description; Ev:FV GUI | YES | `/guide` (`src/app/guide/page.tsx`, `src/components/guide/*`); Scout (`src/components/companion/*`); StartupAssistant (`src/lib/guide/hardwareStatus.ts`) | IMPLEMENTED | Smoke 25/25 and Scout 11/11 on production; the assistant against the real rig is NOT VERIFIED | YES | CORE |
| Q5 | Asteria (V: event log); AstraLock-X (V: state timeline) | Event log / state timeline | FN-08 | YES | `MissionTimelineBar.tsx`; `StateDisturbanceTimeline.tsx`; reason codes in `DarkhorseStateCard.tsx` | IMPLEMENTED | — | YES | CORE |
| Q6 | FSOC Track Lab [VIDEO-ONLY] error-over-time per algorithm; Lakshya (WEB-0930: error and FPS plots, spatial loss distribution) | Real-time error and FPS plots | Expected Solution "display tracking performance and statistics in real-time" (FN-08) | YES (no spatial-loss map) | `TrackingErrorChart.tsx`; `TelemetrySpark.tsx`; `TrackingStats.tsx` | IMPLEMENTED | CM FN-08 PARTIAL (sustained rendering cadence not qualified) | YES | CORE |
| Q7 | AstraLock-X [VIDEO-ONLY] manual-override checkbox; Asteria [VIDEO-ONLY] manual pan/tilt + PID sliders; FSOC Track Lab [VIDEO-ONLY] PTZ arrows | Manual override and live PID tuning | None (parity) | PARTIAL | HW console HOLD / HOME / TEST / E-STOP; web gains read-only | PARTIAL | VID §2 "parity, not a differentiator" | YES | OUT |
| Q8 | AstraLock-X [VIDEO-ONLY] playback speed ×0.25–4; scenario export / import | Run-speed control; scenario files | None | PARTIAL | Pause / Reset (`MissionControls.tsx`, `DarkHorseABWorkspace.tsx`); each run's config is stored as JSON | PARTIAL | — | YES | OUT |
| Q9 | Lakshya (WEB-0930: hand-drawn custom path) | User-defined target path | PS row 12, optional "Spiral, Sinusoidal, User-defined" | PARTIAL | PS motions linear / circular / figure-8 / random, plus serpentine, orbital-arc and evasive (`src/sim/target.ts`, `schema.ts`). No drawn path; spiral exists only as a platform motion. | PARTIAL | CM PS-12 PASS | NO | OUT |

### R. Deliverables and engineering

| ID | Source project (evidence) | Capability | Why it matters | Has? | OptiTrack equivalent (verified) | Status | Evidence | Duplicate? | Class |
|---|---|---|---|---|---|---|---|---|---|
| R1 | AstraLock-X (I: Tauri desktop app); Asteria (I V: Electron, Windows Setup + Portable); HORIZON (I: installer); RADIX (I: PyInstaller exe); sachusorav/astratrack (Windows exe; RAW MEDIUM); shruti12719 (exe; RAW MEDIUM); sreechakri-dev (I: ships `main.exe`) | Standalone executable | DEL-01: mandatory deliverable and the only FAIL row; Ev:FV | PARTIAL | `packaging/optitrack-launch.mjs` and `packaging/OptiTrack.command` (need Node ≥ 20, `npm ci` and FFmpeg); hosted site | PARTIAL (CM: FAIL) | `packaging/README.md`: self-contained binary NOT BUILT; Linux / Windows launch NOT TESTED | NO | CORE |
| R2 | HORIZON (I: PDF report, statistical-methods doc); RADIX (I: VALIDATION.md); IRODOV (I: MVP freeze doc) | Technical report / validation documentation | DEL-03 (10–15 pages); DEL-04; Ev:TE-6 | PARTIAL | `docs/TECHNICAL_REPORT.md` (2,610 words; 9 sections covering every PS-listed topic); `docs/METHODOLOGY.md`; `docs/USER_MANUAL.md` (1,182 words) | PARTIAL (CM: DEL-03 NOT VERIFIED, DEL-04 PARTIAL) | The report predates the 2026-09-30 benchmark and rig measurements and still says "No hardware was used" | NO | CORE |
| R3 | AstraLock-X (I: CI on 3 OSes); IRODOV (I: ctest + Playwright CI); RADIX (I: 29 pytest, ruff, mypy); ASTRAQ (I: vitest); HORIZON (I: pytest) | Automated tests and CI | DEL-02 (modular, documented source); Ev:TE-2 | PARTIAL | Suites: 48/48, 18/18, 5/5, hw pytest 212 passed. No CI configuration (§1.2). Browser smoke / Scout / benchmark scripts live outside the repo (HAND §7). | PARTIAL | — | NO | CORE (tests); CI itself is OUT |

### S. Visualisation and physics outside the PS

| ID | Source project (evidence) | Capability | Why it matters | Has? | OptiTrack equivalent (verified) | Status | Evidence | Duplicate? | Class |
|---|---|---|---|---|---|---|---|---|---|
| S1 | Asteria (V); AstraLock-X (V: 3D twin); FSOC Track Lab [VIDEO-ONLY] 3D world; Manishkumar4652 (I); ASTRAQ (I); HORIZON (R: Unity mirror); NoorulHamdh1 (Unity; RAW MEDIUM); Exception in Error [VIDEO-ONLY] Unity scene; Vedikgannoji (Three.js Earth) | 3D scene / digital twin | Ev:FV GUI only; changes no PS metric | YES | Imperative Three.js engine `src/components/three/*` (landing, `CodexSceneMount`) | IMPLEMENTED (cosmetic) | F42 | YES | OUT (keep the existing scene, never replace it; do not extend it) |
| S2 | Atulya (I: Clohessy–Wiltshire); TELE-PAT [VIDEO-ONLY] SGP4 constellation + inter-satellite routing | Orbital dynamics | None | NO | — | MISSING (F36) | — | NO | OUT |
| S3 | HORIZON (I) | Link budget / BER | None | NO | — | MISSING (F38) | — | NO | OUT |
| S4 | Orbi (I) | Event-camera (DVS) emulator | None | NO | — | MISSING (F35) | — | NO | OUT |
| S5 | ut-issl PAT simulator (not an SIH entry) | Fine-pointing FSM / quadrant-detector cascade | None | NO | — | MISSING (F41) | — | NO | OUT |

### Counts (72 rows)

| Has? | Rows |
|---|---|
| YES | 39 |
| PARTIAL | 17 |
| NO | 16 |

| Class | Rows |
|---|---|
| CORE | 33 |
| CORE† | 1 |
| DARKHORSE | 13 |
| EXPERIMENTAL | 7 |
| OUT | 18 |

**Status of what OptiTrack has, beyond the table:**
- **Checked and present:** turbulence models (J3), MP4/PTZ bypass (O1), the performance log with all PS fields (L1), replay (N1), live camera (P2) and hardware in the loop (P1).
- **Present but evidence-limited:** NIS consistency without NEES or ellipse coverage (D3, E1), and the learned verifier in SHADOW (A3).

---

## 4. MISSING AND MATERIAL (ordered)

These are competitor capabilities that OptiTrack lacks, or has only in part, and that would materially improve PS26169 compliance or evaluation. They are ordered by weight in the PS:
- Items 1–3 close deliverable or benchmark rows.
- Item 4 completes the functional list.
- Items 5–6 strengthen the Technical Evaluation.

### 1. Standalone executable (R1)

- **Serves:** DEL-01 "Software Application — a standalone executable application" (only FAIL row in CM); Ev:FV 20 %.
- **Competitors with it:** AstraLock-X (Tauri), Asteria (Electron Windows installer), HORIZON (installer), RADIX (PyInstaller).
- **The gap:** OptiTrack has a launcher that needs Node, and the hosted site.
- **Constraint found in this pass:**
  - PS-profile scenario reports (Ev:B1-3) and the ffmpeg video mode run only in the local backend.
  - The hosted in-tab Simulation has no report export (§1.2).
  - So the executable must bundle that backend.
- **Packaging path already named in `packaging/README.md`:** an Electron/Tauri shell or Node SEA, plus bundled FFmpeg, tested on a clean machine.
- **Duplicate?** No. **Class:** CORE.

### 2. Ground-truth centroid scoring on PS-style benchmark videos (M1 + M2)

- **Serves:** B2-03, B2-04 and B2-05; Ev:B2-1 and B2-2 (30 %); PS-17.
- **Competitors with it:** TELE-PAT [VIDEO-ONLY] ground-truth CSV, RADIX (I), ASTRAQ (I). Lakshya UNRESOLVED (§1.1).
- **The gap:** the scorer and the upload path exist and are verified. What is missing is labelled media. Concretely:
  - **(a)** PS-geometry MP4s (30 fps; noise, jitter, turbulence, atmosphere) with exact-truth sidecars, rendered from OptiTrack's own sim. `scripts/make-demo-videos.mjs` already renders such clips but writes no truth file.
  - **(b)** Human-verified core-centre labels for the `/benchmark` recordings, or new recordings with a known beacon position.
- **Why it matters:** without this, PS-17 stays NOT VERIFIED on every real recording (HAND, priority 1).
- **Duplicate?** No. **Class:** CORE.

### 3. Technical report of 10–15 pages and a consolidated user manual (R2)

- **Serves:** DEL-03 (NOT VERIFIED), DEL-04 (PARTIAL), Ev:TE-6.
- **Comparable competitor documentation:** HORIZON (PDF + methods doc), RADIX (VALIDATION.md), IRODOV (freeze doc).
- **The gap:** `docs/TECHNICAL_REPORT.md` is 2,610 words. It predates the 2026-09-30 Benchmark Lab and rig measurements and contains the now-wrong line "No hardware was used".
- **What to do:** extend it with the measured tables in HAND §8–9 and the results of item 2.
- **Duplicate?** No. **Class:** CORE.

### 4. Several beacons with one designated target (B2)

- **Serves:** PS row 8 (multiple optional); Expected Solution "Generate one or more moving targets"; Functional Objective "detects, identifies … a designated moving target"; Ev:FV.
- **Competitors with it:** FSOC Track Lab [VIDEO-ONLY], Asteria [VIDEO-ONLY], Lakshya (WEB-0930), AstraLock-X (V, decoy).
- **The gap:** the PS profile has `target.count = 1`.
- **Constraint:** it must stay off by default, so the single-target PS results and CGT evidence are unchanged.
- **Duplicate?** No. The single glint distractor is not a second beacon. **Class:** CORE† (optional row).

### 5. The existing learned verifier, re-trained and re-evaluated on valid labels (A3)

- **Serves:** Ev:TE-4 "AI and computer vision", and the "AI-based" PS title.
- **Competitors with learned components:** IRODOV, FSOC Track Lab, HORIZON (I/E), BeamLock [VIDEO-ONLY].
- **The gap:** the only ML component is a SHADOW-mode HGB verifier whose training labels were proven invalid (Phase 2.5). This item depends on item 2's labels.
- **Scope:** this is not a new detector. A learned *detector* would duplicate (§5). Promote to ACTIVE only on held-out recording-level evidence of fewer false locks with no recall loss; otherwise report the negative result.
- **Duplicate?** No. **Class:** EXPERIMENTAL.

### 6. Per-seed NEES and ellipse-coverage tables (D3, E1)

- **Serves:** Ev:TE-3, TE-5 and TE-7. They substantiate the CGT claim that the filter's covariance is honest.
- **Competitor with it:** Atulya (I: NIS/NEES metrics).
- **The gap:** the simulation campaigns already hold truth, but NEES is not computed anywhere and ellipse coverage was planned but never produced (HAND §13).
- **Duplicate?** No. **Class:** DARKHORSE.

**Not in this list, because OptiTrack already has them:**
- Turbulence, scintillation and vibration generators (J2, J3).
- MP4/PTZ bypass (O1).
- The performance log with every PS field (L1).
- Replay (N1).
- Live camera (P2).
- Pre-run feasibility (H1).
- Posterior-driven reacquisition (G3).

---

## 5. DUPLICATIVE — DO NOT INTEGRATE

Integrating any of these would duplicate a working OptiTrack component. All of the OptiTrack components named here stay as they are.

| Competitor capability (rows) | Already covered by |
|---|---|
| CNN or YOLO detector swap: IRODOV, FSOC Track Lab, RADIX, HORIZON, Asteria, Manishkumar4652, Nareshm03, sreechakri-dev, BeamLock [VIDEO-ONLY] (A1, A2) | The classical detector, which is not the measured bottleneck. The AI path is item 5 (verifier), not a second detector. |
| IMM (C2) and a KF/EKF/UKF menu (C3) | Bounded Q scaling plus HW Singer. IMM stays EXPERIMENTAL in case a manoeuvre stratum ever fails. |
| LSTM predictor (C5) | KF coasting plus warm search |
| Gaussian-fit centroiding (A4) | The sub-pixel intensity-weighted moment. Experimental only if centroid error ever dominates the error budget. |
| Tunable threshold / saliency (A5) | The documented fixed detector plus the ROI median |
| PDF report format (L1) | JSON / CSV / NDJSON / Markdown reports with every PS field |
| Composite scores and confidence gauges (K5) | NIS consistency and scoped PS status |
| Heuristic or learned trackability check (H1) | The analytic envelope (0 contradictions) |
| Spiral, raster and covariance-driven search (G1–G3) | `SpiralSearch` / `CoverageSearch` / `SearchPlanner` / `SearchSupervisor` |
| Drawn search geometry (G4) | A/B screen map and gimbal overlay |
| Live PS card (K6) and FPS reporting (K7) | `ps-compliance.ts` / `compliance.ts`; core and end-to-end FPS |
| Pre-registration, recompute-and-verify, paired Monte Carlo, ablation (K1–K3) | Darkhorse campaign, verify and pairing guard |
| Noise / jitter / platform / vibration / turbulence / weather / dropout generators (J1–J5) | `pixels.ts`, `disturbances.ts`, `schema.ts` |
| MP4 input (O1), replay (N1), live camera (P2), state machine and timeline (F1, Q5), presets (Q1), PS-vs-physics mode (Q2), fault injection (Q3), guidance (Q4), error / FPS plots (Q6) | The paths named in those rows |
| Manual PID sliders and manual override (Q7); speed control and scenario export (Q8) | Configuration panels and the HW console. Parity only. |
| Further 3D scenes or Unity mirrors (S1) | The existing imperative Three.js engine, which must not be replaced |

---

## 6. REVIEWED — NOT ADOPTED (reason)

| Capability (source) | Reason |
|---|---|
| Coded / modulated beacon identity (AstraLock-X I V; Orbi I) — B1 | The PS target is a static "Beacon Spot" (F52). Reconsider only if judges add modulated decoys. |
| Coarse-to-fine handoff flag (AstraLock-X I V; BeamLock [VIDEO-ONLY]; FSOC Track Lab [VIDEO-ONLY]) — F3 | No PS row scores it. Tier 2 (F20), parity only. |
| Command-composition panel (AstraLock-X [VIDEO-ONLY]) — I3 | The telemetry is already recorded and saturation is shown. The panel is Tier 2 (F51). |
| Gain-scheduled PID (RADIX I) — I2 | No measured controller-bandwidth failure |
| ADRC / extended-state observer (HORIZON I); spectral disturbance estimator (Orbi I) — I5 | On the virtual plant it would cancel a disturbance OptiTrack injects itself; two vibration modes lie above the camera's Nyquist limit (F31) |
| Latency lead used in the loop (AstraLock-X [VIDEO-ONLY]; ERROR404 [VIDEO-ONLY]) — I4 | Kept EXPERIMENTAL and OFF until photon→servo latency is measured (HAND, priorities 5 and 9) |
| Truth-cued acquisition, truth fallback, truth-matched association (Asteria T, Orbi T, Manishkumar4652 T) — D4 | Breaks OptiTrack's truth boundary |
| FOV raster / lawnmower as the default (AstraLock-X I; BeamLock [VIDEO-ONLY]) — G2 | Implemented but NOT PROMOTED (one feasibility contradiction). It stays available as EXPERIMENTAL, and spiral stays the default. |
| In-browser video recording / download (Lakshya WEB-0930; TELE-PAT [VIDEO-ONLY]) — N2 | HW writes `annotated.mp4`. The optional 3–5 min PS video can be screen-captured. No PS row consumes it. |
| User-drawn target path (Lakshya WEB-0930) — Q9 | PS row 12's optional motions are already PASS (sinusoidal ≈ serpentine) |
| Run-speed control and scenario export / import (AstraLock-X [VIDEO-ONLY]) — Q8 | No PS row; configs are already stored per run |
| CI service (AstraLock-X, IRODOV, RADIX) — R3 | The suites exist and run by command. CI is optional hygiene and adds no PS row. Committing the out-of-repo browser scripts is the useful part (HAND supporting items). |
| Orbital dynamics (Atulya I; TELE-PAT [VIDEO-ONLY]), link budget (HORIZON I), event camera (Orbi I), fine-pointing FSM / QD cascade (ut-issl) — S2–S5 | Off-PS; no PS metric changes (F35, F36, F38, F41) |
| Sign-in, chatbot, marketing pages (Drishti-Optik [VIDEO-ONLY]) | Not technical. Only its labelling discipline was relevant, and it is already present (D5). |
| Ground-truth-free "centroid offset" scorecards (Lakshya WEB-1001, basis UNRESOLVED; Asteria [VIDEO-ONLY] video-mode error measured against the camera centre) | OptiTrack keeps tracking error NOT VERIFIED until a reference is loaded. Showing an unreferenced number as accuracy would weaken B2 credibility. |

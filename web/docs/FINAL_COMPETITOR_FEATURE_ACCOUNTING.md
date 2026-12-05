# Final competitor feature accounting (SIH26169, Phase 6, 2026-10-04)

**Consolidates three records:**

| Record | Contents |
|---|---|
| `docs/COMPETITOR_FEATURE_ACCOUNTING.md` | 2026-09-30, the Tier-1 adoption record |
| `docs/PHASE4B_COMPETITOR_CAPABILITY_LEDGER.md` | 35 capability rows with code-read evidence |
| `docs/PHASE4D_COMPETITOR_INTEGRATION.md`, `docs/phase5/COMPETITOR_FEATURES.md` | The measured integration decisions |

**Rules:**
- **No competitor code, text, branding or UI was copied.** Every integrated item is an independent reimplementation of an *idea*. Licences are recorded in the ledger. "none" means no reuse right, and none was taken.
- **This is not a ranking.** No superiority over any team is claimed. Their metrics, geometry and truth access differ from OptiTrack's, so no numbers are compared.
- **Sources** are named by the public repository or team, as recorded in the ledger and the 09-30 accounting.

**Evidence labels:**

| Label | Meaning |
|---|---|
| MEASURED | This Mac or the hosted page |
| SIMULATED | Simulation engine |
| CALCULATED | Closed form |
| UI / unit check | A named check |

## 1. Integrated capabilities (competitor-inspired)

| # | Source | Technical idea | Independent OptiTrack implementation | Reason for inclusion | Test evidence | Status |
|---|---|---|---|---|---|---|
| 1 | AstraLock-X | Declare cases, seed and success rule before a benchmark; keep losing cases | Pre-registration logs + `plan.json` written before the first run; failures kept and classified (`src/backend/darkhorse.ts`, `scripts/fsoc-darkhorse-campaign.mjs`) | Every summary traceable to a rule fixed before the results | 25 campaigns with plans (`docs/phase6/baseline/experiments.json`); pre-registration logs 4A–6 | PRODUCTION (process) |
| 2 | AstraLock-X | Recompute and verify stored summaries from raw logs | `scripts/fsoc-darkhorse-verify.mjs`, Evidence mode | Detect any stored-result drift | MEASURED: Phase 5 campaign 4,800 / 4,800 re-executed, 0 differences; tamper detected in a unit test | PRODUCTION |
| 3 | Atulya | Paired runs on common exogenous streams | `assertPaired`, shared seeds and physics fingerprint (`darkhorse.ts`, `sim-run.ts`) | Paired comparisons with seed-clustered CIs | Unit test; every paired campaign | PRODUCTION |
| 4 | AstraLock-X (+ Hechenblaikner 2021; Bashir & Alouini 2021) | Search centred on the posterior after a loss | Warm search around the retained estimate, cold fallback (`searchSupervisor.ts`) | Reacquisition after loss | SIMULATED: no measured benefit on the PS profile | IMPLEMENTED, no measured benefit |
| 5 | AstraLock-X | FOV-derived boustrophedon (lawnmower) search | `searchPlanner.ts` lawnmower | The spiral covered ≤ 48 % of the screen in 15 s | SIMULATED: promoted as the PS-form default in Phase 4A (AB); kept over spiral and greedy in Phase 5 (`P5_SEARCH.md`) | PRODUCTION (PS form) |
| 6 | Aurya | Freeze the scan on the first candidate; confirm on a still camera | Candidate hold N = 9 in the search supervisor (`cgt.candidate_hold_frames`), followed by PTOS pull-in | The Phase 4C A3 pile-up of accepted-but-unconfirmable frames | SIMULATED: 4D-2 +6.3 pp P(≤ 2 s). Phase 5 entry 5-1 (with PTOS): +8.5 pp [4.0, 13.7], −0.73 s to lock, 0 added false locks. `docs/PHASE6_FAST_CENTERING.md` | **PRODUCTION** (GUI PS-form CGT path); inert on hardware |
| 7 | SAT | Two labelled acquisition metrics: cold and from first visibility | `first_visible_s`, `acquisition_from_first_visible_s` in the simulation report (4D) and the video reference score (5); cold stays primary | Separates coverage from detection and handover | `hold-cap-selfcheck` 5 / 5; `video-first-visibility-check` 5 / 5; end-to-end MP4 score | PRODUCTION (reporting) |
| 8 | SAT (idea), internal profile | Decode decoupled from processing | FPS-1: seek of frame i + 1 overlapped with processing of frame i, frame-exact | Hosted Benchmark Lab below 20 FPS | MEASURED: 14.2 → 29.6–29.7 FPS (quiet), 23.7 under load | PRODUCTION |
| 9 | SAT, Lakshya | Several beacons and a designated target | O1 + cue-directed acquisition + runtime re-designation (`optitrack-web-PHASE4D-MB`) | PS row 8 "multiple optional"; expected solution "one or more moving targets" | SIMULATED: pre-registered confirm 11 / 12 clean and 8 / 8 switching cells pass; figure-8 at 1° 93.7 %, a cue-information limit (`docs/phase6/multibeacon/MB_PHASE6.md`) | **EXPERIMENTAL** (pre-registered FAIL by one cell) |
| 10 | Astrionics, BeamLock | Draw the search geometry | Search path in the A/B view and the gimbal console overlay | Operator understanding | UI check | IMPLEMENTED |
| 11 | FSOC Track Lab | Show the jitter floor next to the measured result | `src/sim/envelope.ts`, Methodology page | Keeps impossible criteria apart from tracker failures | CALCULATED (envelope); every evaluation carries its envelope reasons | IMPLEMENTED |
| 12 | Lakshya | Recordings grouped by condition, with provenance | `/benchmark` | Real-video results with their conditions | MEASURED on 3 real recordings (no ground truth) | IMPLEMENTED |
| 13 | Lakshya | Step-by-step operator guidance | `/guide`, gimbal startup assistant | Rig bring-up | Logic check; real-rig use from the web NOT VERIFIED | IMPLEMENTED |

**Related, but not counted as integrated** (OptiTrack-origin, or parallel work):

| Item | Why it is not counted |
|---|---|
| Derived smear tolerance; observability decision support | Derived from OptiTrack's own Phase 4A B1 and Phase 4C A3 results. HORIZON's smear-aware *acceptance* is rejected below. |
| The greedy uncertainty planner (cf. ANVESHA's belief planner, HORIZON's belief map) | It predates them. Tested as the "adaptive search" arm: not promoted (row R10 below). |
| GT-1 synthetic-truth MP4 benchmark and the truth-sidecar scoring (cf. HORIZON, RADIX, kiranaksh, ANVESHA, SAT) | Parallel work |

## 2. Rejected capabilities

| # | Source | Capability | Reason rejected |
|---|---|---|---|
| R1 | COSTA, Parallax-PhotonLock, kiranaksh, SanskaarUndale21 | Declared external pointing cue (GPS / INS, ephemeris) for acquisition | The PS gives a random start and no cue; a cue taken from the truth breaks the truth boundary |
| R2 | Asteria, Manishkumar4652, prasansha06 LAKSHYA | Hidden truth-driven pointing (initial cue, reacquisition slew) | Truth leakage |
| R3 | Orbi | Detection interpolation that can fall back to ground truth | Truth leakage |
| R4 | beacon-sim | Separate low-resolution wide-field acquisition sensor | Not in the PS; truth-rendered |
| R5 | beacon-sim, ANVESHA | Simulated IMU / gyro feed-forward | A truth-rendered sensor in simulation. A real phone gyro on hardware stays RESEARCH until latency is measured. |
| R6 | ANVESHA | Adaptive FOV (search wide, track narrow) | The PS FOV is a user setting ("User-defined, Default 4° × 3°"). RESEARCH only (CALCULATED: 1.5 × FOV lifts the blind ≤ 2 s ceiling 44 → 72 %). |
| R7 | AstraLock-X | Step-and-stare boustrophedon | Pays a stop on every cell. The candidate hold (row 6) stops only when there is a candidate. |
| R8 | HORIZON | Streak acceptance conditioned on blob photometry | Tested in Phase 4C (B2): eval-03 detection and loss worse on figure8_psmax; failed rule 3 |
| R9 | PseudoStar | BYTE-style second-chance rescue inside the gate | PS-max misses are 91.5 % gate-limited and 1.5 % SNR-limited (eval-03 G1); a rescue inside a too-small gate cannot help |
| R10 | ANVESHA, HORIZON (as the "adaptive search" family) | Probability-weighted / belief-map search replacing the lawnmower | Phase 5: pooled NO DIFFERENCE SHOWN (−1.0 pp [−2.3, 0.0]) under the PS's uniform prior; the search rule was not met |
| R11 | ANVESHA, COSTA, Parallax, beacon-sim, HORIZON | Matched filter before a MAD / CFAR threshold | Misses are gate-limited, not SNR-limited (R9) |
| R12 | COSTA | Forced photometry at the predicted track position | Overlaps R9; biased by background structure; no measured need |
| R13 | mustafasidd05 | "Streak-tolerant" soft confidence | Admits any bright blob |
| R14 | IRODOV, FSOC Track Lab, RADIX, HORIZON | CNN / ONNX / YOLO detectors | Detection is not the bottleneck; centroid RMSE is already 0.06–0.45 px on synthetic truth |
| R15 | SAT, SanskaarUndale21, AstraLock-X | IMM with a coordinated-turn model | RESEARCH only. The curved-occlusion failure is the coast window and gate (C6), not the motion model; the CT re-analysis gave 180 px error at reappearance. |
| R16 | AstraLock-X; PseudoStar | 19-point covariance-scaled local pattern; five-phase loss search | Same cause as R15 |
| R17 | SAT | Ego-motion (common-mode) compensation | Needs static sources; the PS scene has none by default |
| R18 | HORIZON | Association gate widened by estimated speed | OptiTrack has its own coverage-triggered gate widening; no measured need for a second rule |
| R19 | SAT | Closed-loop video "screen" mode | Not a PS Benchmark-2 mode; easy to confuse with it |
| R20 | SAT, AstraLock-X, SanskaarUndale21, BeamLock | Coarse-to-fine handover criterion / handoff badge / mock fine-stage bar | No PS row scores it |
| R21 | AstraLock-X, COSTA, Orbi | Coded / blink beacon identity | The PS beacon is a static spot |
| R22 | SanskaarUndale21 | User-algorithm plug-ins | An attack surface on a hosted site; no measured need |
| R23 | Lakshya, HORIZON, mustafasidd05, Asteria; FSOC Track Lab; BeamLock | Default-filled scorecards; composite scores without a derivation; "LOCKED" shown while the error exceeds the spec | Misleading reporting practice; OptiTrack reports each PS row separately with its threshold |
| R24 | Atulya; HORIZON; RADIX | KF / EKF / UKF menu; IMM-EKF; gain-scheduled PID | No measured need |
| R25 | HORIZON; Orbi | ADRC / extended-state observer; spectral disturbance estimator | The disturbance-observer family was rejected on the virtual plant (circular model) |
| R26 | Atulya; HORIZON | Clohessy–Wiltshire orbit propagation; link budget; Unity scene | Outside the PS |
| R27 | Orbi | Gradient-boosting envelope surrogate; DVS-style event-camera emulator | An analytic envelope can be checked by hand; the event camera is outside the PS |
| R28 | AstraLock-X (Tauri), HORIZON, Asteria (installers), RADIX (PyInstaller) | Packaged executables | Used as a reference only. OptiTrack built its own portable macOS package (PKG 11 / 11); a single-file executable remains open (D1). |
| R29 | Asteria; HORIZON; AstraLock-X | PID sliders / manual pan-tilt; PDF Monte-Carlo report; command-composition panel | Parity or reporting features with no PS row; the existing report formats cover D5 |
| R30 | Lakshya | Detection options: moment + Gaussian fit, saliency kernel | Gaussian-fit centroiding stays experimental: centroid error is not the dominant error |

## 3. Cross-cutting finding (unchanged since Phase 4B)

Every competitor in the ledger that reports ≤ 2 s acquisition from a random start, or passing results at PS-max jitter, uses one of four routes:
- a truth-derived cue;
- a truth-rendered extra sensor;
- a wider FOV;
- a spawn near the boresight.

The teams that state the bounds plainly (SAT, Parallax) report the same limits OptiTrack measures. SAT derives the cold-acquisition bound and the jitter floor independently, so they are presented as **shared engineering facts**, not as OptiTrack findings.

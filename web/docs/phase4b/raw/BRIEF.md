# Phase 4B research brief (shared by every research strand)

**Project root (Phase 4B working copy):** `/Users/garvchanana/SIH-Optical-Tracking-Phase1/DARKHORSE-TIER1-IMPL/optitrack-web-PHASE4B-20261002`. Paths below are relative to it unless absolute.

**Phase 4B is research and documentation only.** Nothing in `src/`, `scripts/`, `configs/`, `public/`, `hardware-tests/`, CAD or firmware may be changed. Each strand writes **only its own file** in `docs/phase4b/raw/`.

## 1. The problem statement (PS SIH26169, ISRO)

"AI-based virtual camera tracking for coarse alignment of mobile FSOC terminals" (Software category). The official text is `docs/audit/ps26169-20260924T192532Z-f310d486/official.txt`.

**The setup:**
- A virtual pan-tilt camera watches a scene containing a moving beacon spot.
- The tracker must detect, identify and track the beacon, and drive the camera to keep it centred.
- It must do this under the PS disturbances.

**PS thresholds:**

| Metric | Threshold |
|---|---|
| Acquisition | ≤ 2 s |
| Tracking (centroid) error | ≤ 10 px |
| Target loss | < 5 % |
| Reacquisition | ≤ 1 s |
| Processing rate | ≥ 20 FPS (camera at 30 fps) |

**PS disturbances:**
- salt & pepper noise around 10 %, Gaussian noise, Poisson noise;
- maximum noise σ "20 pixels" (OptiTrack reads this as 20 DN);
- camera jitter ±20 px/frame;
- platform motion ±20 px/frame, linear by default;
- atmosphere: clear / haze / fog / rain / low light;
- target motions: linear, circular, figure-8, random (optional: spiral, sinusoidal, user-defined).

**Benchmark-2:** MP4 input with the PTZ bypassed; centroid error vs predefined values, RMSE, acquisition, reacquisition, lock retention and FPS are scored.

**OptiTrack's PS geometry:**

| Quantity | Value |
|---|---|
| FOV | 4° × 3°, 640 px wide → 160 px/° |
| Screen (search region) | 12.46° × 12.45° |
| Default slew | 5 °/s |
| Frame rate | 30 fps |
| Beacon | 10 px square |
| Exposure smear | 0.6 × per-frame image motion |

At 5 °/s the image moves 26.7 px/frame, so the smear is about 16 px.

## 2. OptiTrack today (read the files for detail)

**Pipeline:**
- **Detector** `src/sim/detector.ts`: pixel-only. σ-clipped background, k·σ threshold, 8-connected components, PSF/shape tests, intensity-weighted centroid. A smear-aware geometry tolerance `detector_smear_tolerance_px` compares the minor second moment with the square and bounds the major one. An impulse-gated ROI median (`median3_roi`) handles salt & pepper.
- **Estimator** `src/sim/estimator.ts`: per-axis constant-velocity Kalman on absolute bearing; per-axis NIS gate.
- **CGT ("Dark-Horse")**, the differentiated layer:
  - a physical-plausibility identity gate (`REJECT_IMPLAUSIBLE`);
  - a joint 2-DOF NIS gate logged before the decision;
  - whiteness-gated adaptive R by covariance matching, plus bounded Q scaling;
  - estimate-based, time-based lock;
  - posterior retention through loss (DEGRADED coast up to 2.6 s);
  - a warm/cold search supervisor (`src/sim/searchSupervisor.ts`).
- **Search:** spiral (default), constant-speed coverage spiral (`spiral_cs`), lawnmower / centred / greedy planner (`src/sim/searchPlanner.ts`). The analytic envelope `src/sim/envelope.ts` holds the jitter floor, the swept-coverage bound A(T) ≤ A_fov + D·v·T, the spiral cover time and the first-hit bound.
- **Controller:** PID + feed-forward + anti-windup with rate/acceleration limits and lag (`src/sim/controller.ts`, `src/sim/actuator.ts`).
- **Disturbances** `src/sim/disturbances.ts`: jitter, platform, four-mode vibration + OU noise, turbulence (OU angle-of-arrival wander, log-normal scintillation, PSF broadening).
- **Benchmarks:** pre-registered paired campaigns with recompute-and-verify; GT-1, an independent synthetic-truth MP4 renderer and scorer (`benchmarks/gt-ps-v1/`).

**Hardware (separate Python backend, real rig):** phone camera → detector → tracker → ESP32 + hobby servos (cardboard rig; a 3D-printed gimbal is being built in parallel).
- Capture→host latency 101–118 ms (MEASURED).
- Tilt calibration 0.78° RMS after backlash compensation (MEASURED).
- Photon-to-motion latency NOT measured.

## 3. Measured weaknesses after Phase 4A (all numbers MEASURED; simulation and synthetic-truth video labelled)

1. **Acquisition ≤ 2 s from a random start (simulation):**
   - best arm (derived smear + lawnmower, CGT): 14.4 % of runs at 5 °/s, 12.1 % at 10 °/s; 100 % within 15 s;
   - DERIVED ceiling for any blind search within 2 s: 45 % at 5 °/s, 82 % at 10 °/s;
   - with the strict (no-smear) gate only 1 of 132 runs acquired at 5 °/s — **the camera's own slew smears the beacon until the detector rejects it.**
2. **The slew–smear coupling:**
   - a derived tolerance ceil(0.6·(slew + 1.1 °/s)·px/° / fps) + 2 (22 px at 5 °/s, 38 px at 10 °/s) cut the restricted-mean acquisition time by 5.27 s [4.68, 5.87];
   - lawnmower beat spiral by 3.9–4.5 s.
3. **PS-max on video (±20 px/frame jitter + 20 px/frame platform + σ 20 DN):**
   - target loss 25–71 %;
   - tracking error 9–19 px RMS (the jitter floor);
   - detection 47–72 %;
   - an experimental full-frame coast search cut loss to 6–16 % but raised false-lock frames, so it was not promoted.
4. **Reacquisition ≤ 1 s:** fails when the target leaves the search window after a curved occlusion (figure-8: 1.87 s).
5. **Motion blur on video:** 3–15 % detection at default settings. A declared 24 px smear allowance raises it to 80–100 % but hurt one PS-max video, so it was not promoted.
6. **Miss tolerance:** a 2-frame miss rule is fragile to timestamp jitter (real recording 065047). The slack fix stays opt-in.
7. **Hosted browser Benchmark Lab:** 14.2 FPS at 2000×2000. The local path does 45–99 FPS; simulation under heavy load does ≥ 23.7 FPS per run.
8. **Hardware:** no controlled closed-loop, latency or pointing measurements; a whole-degree hobby-servo stage; actuator error dominates the error budget.
9. **Ground truth:** real recordings have no human-reviewed truth (GT-0 pending). A learned verifier exists only in SHADOW mode, because its labels were invalid.

## 4. Prior research already done (read before searching; do not redo, extend and verify)

- `docs/PHYSICS_INFORMED_FSOC_RESEARCH.md` (2026-10-01), 47 references with verification marks. Topics: Gaussian-beam pointing loss, beam wander, Cn², latency, predictive control, TBD, uncertainty-driven search, and the evaluation of the proposed metric
  **Π_O = (σ_m² + τ²σ_θ̇² + σ_turb²)/(w_eq/L)²**.
  Its verdict: Π_O = 1/(4γ²), with γ Farid & Hranilovic's 2007 ratio; also Toyoshima's w0/σ and Carrasco-Casado's β_pointing². **A repackaging, not novel.**
- `docs/PUBLIC_FEATURE_RECONCILIATION.md` (2026-10-01): 72-row competitor capability table across about 20 SIH26169 projects.
- `docs/COMPETITOR_FEATURE_ACCOUNTING.md`, plus `/Users/garvchanana/SIH-Optical-Tracking-Phase1/DARKHORSE-RESEARCH-2026-09-29/` (`COMPETITOR_FEATURE_GAP_MATRIX.md`, `COMPETITOR_VIDEO_INSIGHTS.md`, `_raw/INDEPENDENT_GITHUB_YT_FINDINGS.md`, `DARKHORSE_FEATURE_MATRIX.csv`).

**Already investigated by the user's earlier programme and judged NOT novel** (never present these as new):
- basic CV tracking and centroiding;
- Kalman / EKF / particle / IMM estimation;
- generic predictive tracking; disturbance-aware tracking;
- MPC / LQR / robust control; PID;
- event cameras as a straight sensor swap;
- generic information-gain search; a generic probability-of-beacon belief map;
- generic AI / deep learning / YOLO;
- digital twins;
- generic communication-aware control;
- photometric measurement-covariance inference;
- exposure-domain active sensing;
- three-way focal-plane disturbance decomposition;
- Gaussian pointing-loss models.

**Durable lesson from those passes:**
- Candidates framed as *estimators of a quantity* are crowded everywhere.
- Candidates framed as *derived invariants* (closed-form conditions on when the system can work at all) are less crowded.

## 5. Research standard (the user's standing rules)

- **Adversarial.** Try to kill each idea first: name the prior art that anticipates it. "No single reference found" is NOT evidence of novelty; a combination can still anticipate.
- **Search mechanism-first and cross-domain**, not only in FSOC vocabulary. Include aerospace, EO/IR search and IRST, star trackers, radar, sonar / search theory, robotics active perception, telescope pointing and astronomy.
- **Prefer** IEEE, Optica (OSA), SPIE, Nature / Scientific Reports, AIAA, NASA NTRS / ESA, university theses. Use arXiv when the primary is unavailable.
- **Mark every reference:**

  | Mark | Meaning |
  |---|---|
  | **[V-full]** | full text or the relevant section read |
  | **[V-abs]** | abstract or publisher page read |
  | **[V-bib]** | bibliographic record confirmed (Crossref / publisher), content not read |
  | **UNVERIFIED** | could not be confirmed |

  Never let an UNVERIFIED or V-bib reference carry an argument. **Never invent a DOI, author, year, equation or number.** Copy DOIs only from a page you actually opened (Crossref: `https://api.crossref.org/works?query.bibliographic=...`).
- **A search-result snippet is not research.** For the references that carry an argument, open the primary document.
- **State the depth actually achieved:** queries run, documents screened, documents read in full, and searches NOT run.
- **Vocabulary:** MEASURED (real or synthetic-truth measurement), SIMULATED, CALCULATED / DERIVED, THEORETICAL, SOURCE-REPORTED (a paper's or competitor's own claim).
- **Copyright:** summarise, do not reproduce. Equations may be restated in your own notation with attribution. Quotes under 15 words only.
- **Privacy:** do not send any personal data anywhere. Do not log in, create accounts, submit forms or download videos.
- **Tools:** WebSearch / WebFetch may need loading with ToolSearch (`select:WebSearch,WebFetch`). `gh` is authenticated for read-only GitHub API use. Shallow clones of public repos may go in `/private/tmp/claude-501/-Users-garvchanana/2609a06a-4091-4111-9568-e2f6d5123eb5/scratchpad/phase4b-clones/` (temporary; never copy competitor code into the project).

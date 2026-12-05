# OptiTrack — Technical Report (SIH26169)

**AI-Based Virtual Camera Tracking System for Coarse Alignment of Mobile FSOC Terminals**

**Version:** Phase 4A, 2026-10-02.

**Evidence labels.** Every number below carries one of these. No simulated or derived quantity is reported as measured.

| Label | Meaning |
|---|---|
| **MEASURED** | Produced by running the named script on this machine (Apple M2, 8 GB, macOS 26) |
| **MEASURED (synthetic truth)** | Measured against the independent GT-1 renderer's exact truth |
| **MEASURED FROM REAL VIDEO** | Our own phone recordings, without ground truth unless stated |
| **SIMULATED** | Closed-loop runs of the simulation engine |
| **DERIVED** | Analysis under stated assumptions |
| **PROPOSED** | An engineering choice judged by evidence |

Hardware results use the levels of `hardware-tests/README.md`: MOCK / PARTIAL HARDWARE / FULLY VERIFIED HARDWARE.

---

## 1. Problem understanding

Coarse alignment has four jobs: observe the scene, find the remote terminal's beacon, estimate where it is and where it is going, and keep it in the camera field of view. Only then can a fine-pointing stage take over. SIH26169 sets this as a software problem (a virtual camera over a virtual scene) with explicit numbers:

| Aspect | PS value |
|---|---|
| Scene | 2000×2000 px screen |
| Camera | 640×480 px, 4°×3° FOV, ≥ 30 Hz, pan/tilt 5–10 °/s |
| Target | A 5–20 px beacon on four mandatory motions |
| Disturbances | Gaussian, salt-and-pepper and Poisson noise; ±20 px/frame camera jitter; five atmospheres; ±20 px/frame platform motion; turbulence; vibration |
| Thresholds | Acquisition ≤ 2 s; tracking error ≤ 10 px; target loss < 5 %; reacquisition ≤ 1 s; processing ≥ 20 FPS |
| Benchmark-2 | MP4 videos at 30 fps "covering a complete screen with noise and moving beacon spot", fed to the tracker with the PTZ camera bypassed, scored against predefined centroid values |

Three things follow from these numbers and shape the design:

1. **One pixel is 0.00625°**, at 4°×3° over 640×480, so 10 px is 0.0625°.
   - Image-plane disturbances of ±20 px per frame are twice the error budget.
   - A tracker that trusts each frame literally cannot meet the budget; one that rejects every surprising frame loses the beacon.
   - The estimator must separate what the scene does from what the camera does.
2. **Not every combination of PS values is physically reachable.**
   - At 5 °/s no search can cover the 2000×2000 screen in 2 s from an arbitrary start. The ideal-sweep bound is ≤ 45 % (DERIVED, §8.3).
   - With ±20 px independent jitter, no pointing loop can hold every frame within 10 px.
   - A credible system says where the thresholds are reachable, not only whether they were met (`src/sim/envelope.ts`).
3. **Benchmark-2 accuracy can only be claimed against independent ground truth.**
   - OptiTrack therefore ships its own independent truth generator (GT-1, §7).
   - It keeps a frozen, human-reviewable label set for real recordings (GT-0, §8.8).
   - It never scores the tracker against labels produced by the same system or by an AI annotator.

## 2. System architecture

```
virtual scene + target motion ──► pinhole camera (pan/tilt, jitter, platform, vibration) ──► pixels (shape, smear, turbulence, noise, atmosphere)
        │ truth (scoring only)                                                                │
        ▼                                                                                     ▼  ═══ TRUTH BOUNDARY ═══
  evaluator / campaign ◄── per-frame log ◄── supervisor (state machine, reasons) ◄── estimator (CV Kalman, CGT) ◄── detector
                                                   │                                                             ▲
                                                   ▼                                                             │
                                          controller (PID + FF) ──► rate/accel-limited virtual gimbal ────────────┘
MP4 (Benchmark-2):  file ─► decode (native raster, container PTS) ─► same detector / estimator / supervisor  (PTZ bypassed)
```

**Simulation core:**

| Layer | Module (`src/`) | Role |
|---|---|---|
| Scene / truth | `sim/scene.ts`, `sim/target.ts` | 2000×2000 reference plane, mandatory motions, reflecting boundaries |
| Camera | `sim/camera.ts` | Pinhole projection, encoder model, rate/acceleration limits |
| Image formation | `sim/imageSynth.ts`, `backend/pixels.ts`, `sim/disturbances.ts` | Beacon shape, exposure smear, read noise, PS noise stages (guided Poisson sampler), atmosphere, platform, jitter, vibration, turbulence |
| Perception | `sim/detector.ts`, `sim/median.ts`, `sim/perception.ts`, `sim/green-laser.ts` | Pixel-only detection, geometry prior, exact sorted-column 3×3 median, sub-pixel centroid |
| Estimation | `sim/estimator.ts` | Per-axis constant-velocity Kalman on absolute bearing; CGT extensions |
| Supervision | `sim/stateMachine.ts`, `sim/reasons.ts` | SCANNING / ACQUIRING / TRACKING / DEGRADED with shared reason codes |
| Search | `sim/controller.ts`, `sim/searchSupervisor.ts`, `sim/searchPlanner.ts` | Cold spiral, constant-speed spiral, lawnmower planner, warm coverage search |
| Control | `sim/controller.ts`, `sim/actuator.ts` | PID with target-rate feed-forward and anti-windup; per-axis limits |
| Analysis | `sim/envelope.ts` | Analytic PS feasibility envelope |

**Benchmark, product and verification:**

| Layer | Module | Role |
|---|---|---|
| PS benchmark path | `lib/benchmark/ps-benchmark.ts`, `lib/benchmark/ps.worker.ts` | The single definition used by the Benchmark Lab, the backend and the harness: native raster, beacon prior in video px, impulse filter, explicit tracker |
| Video | `lib/fsoc-scout/*` | MP4/camera ingestion with container timestamps and native coordinates; reference scoring |
| Backend | `backend/*` | Fastify API, worker threads, automatic performance log, strict reference scoring |
| UI | `app/*`, `components/*` | Mission Control (Synthetic, MP4, Real Camera, CGT A/B, Evidence, Gimbal), Benchmark Lab, Guide |
| Evidence | `backend/darkhorse*.ts`, `scripts/fsoc-darkhorse-*.mjs` | Paired campaigns, verdicts from raw logs, replay, recompute & verify |
| Ground truth | `benchmarks/gt-ps-v1/` | Independent renderer, truth verifier, scorer, pre-registered protocols |
| Packaging | `packaging/build-portable.mjs` | Offline macOS package: bundled Node and FFmpeg |

**Truth boundary.** Below the boundary, detection, estimation and control see only pixels and the encoder. The simulated target position renders the frame and scores it; it never decides anything. The same holds for GT-1 and GT-0 truth, which are applied after a run, never inside it.

## 3. Perception

The detector (`sim/detector.ts`) is classical and explainable line by line:

1. A σ-clipped background estimate, and a threshold at mean + 5σ.
2. Once a track exists, segmentation only inside a region of interest around the prediction.
3. 8-connected components.
4. Rejection on area, aspect and shape:
   - a point-spread consistency test for point beacons;
   - for the PS square and circle targets, a known-geometry prior (extent, fill, flatness, second moment).
5. Scoring on SNR, area and proximity to the gate.
6. A background-subtracted, intensity-weighted sub-pixel centroid.

**Hardening.** Every item is opt-in or bit-identical, so earlier results stay reproducible.

- **Motion-smear-aware geometry** (`detector_smear_tolerance_px`).
  - A camera slewing at 5 °/s smears a 10 px square by about 16 px: 0.6 × 26.7 px per frame.
  - The strict ±2 px test then rejects it on every frame.
  - Uniform linear smear of length L adds L²/12 of variance along the motion only. The extended test therefore requires the *minor* principal second moment to match the square, and bounds the *major* one by nominal + L²/12.
  - Phase 4A makes the **derived** tolerance (§8.3) the GUI default.
- **Candidate-slot fix (Phase 3).**
  - Components smaller than the minimum area no longer use up the 64 candidate slots.
  - In a 2000×2000 frame with PS noise, about 260 noise specks had exhausted the slots in the first rows, so a beacon lower in the frame was never segmented.
  - Below the cap the result is identical (the golden suite is unchanged).
- **Exact fast median (Phase 3)** (`sim/median.ts`).
  - Both 3×3 medians now use sorted columns: the median of nine = med3(max of column minima, med3 of column medians, min of column maxima).
  - **Bit-identical** to the original insertion sort (97 cases, 5.6 M px; `scripts/phase3/median-check.mjs`).
  - 3–4× faster.
- **ROI median for impulse noise** (`median3_roi`). It runs only inside the segmented ROI, and only when more than 1 % of sampled pixels sit at exactly 0 or 255.
- **Rectangular targets, atmosphere overrides, bounded-step jitter:** as in the earlier report.

**The PS benchmark video path** (`lib/benchmark/ps-benchmark.ts`, Phase 3). Benchmark-2 states target size (5–20 px) and error (≤ 10 px) in the pixels of the image the tracker sees, and the video is that image. So the path:
- analyses the **native raster**, with an integer box factor only above 4.19 MP;
- takes the beacon prior in **video px**;
- applies the impulse filter;
- gives the video the PS camera's angular scale (640 px over 4°), so the CGT gates mean the same as in simulation.

The previous paths downscaled to 320×240 (hosted) or applied the beacon size in analysis pixels (local), and never locked on a PS video (§8.2).

## 4. Estimation and supervision: Consistency-Governed Tracking (CGT)

**Baseline.**
- A per-axis constant-velocity Kalman filter on the beacon's absolute bearing (encoder angle + detected offset).
- SNR-derived measurement noise.
- A per-axis innovation gate at NIS 25.
- Frame-count dwell rules.
- Its measured failure mode: under ±5 px/frame jitter the detector finds the beacon on 100 % of frames, but only about 60 % pass the gate, and at ±10 px it never locks (confirmed again in §8.5).

**CGT** (`tracker_policy: "cgt"`) separates two questions that the baseline gate conflates:

1. **Identity — can this detection physically be the beacon?**
   - Per axis: |innovation| ≤ v_max · (time since the last accepted update) + (J_declared + margin) · IFOV.
   - J_declared is the declared operating jitter bound (default: the PS maximum, 20 px), never the injected value.
   - A failure here is REJECT_IMPLAUSIBLE.
2. **Adequacy — is the model still right?**
   - The joint 2-dof NIS d² = νᵀS⁻¹ν is computed *before* any decision and logged, which avoids the known contraction of post-gate statistics.

A plausible but statistically surprising detection is not thrown away:

| Mechanism | What it does |
|---|---|
| **Noise** | R is estimated by covariance matching over a 60-frame window of plausible innovations and bounded (σ ≤ 16 px). It may rise only while the innovations are white (lag-1 autocorrelation ≤ 0.4, the Mehra whiteness test). Correlated innovations mean manoeuvre, so Q is raised instead. |
| **Manoeuvre** | d² above χ²₂(0.999) = 13.8 but physically plausible gives ACCEPT_MANEUVER. The covariance is scaled (fading memory) and Q is raised, both bounded at 16×. |
| **Consistency monitor** | The windowed mean NIS is compared with the derived χ²(120)/60 band [1.53, 2.54]. It is a health indicator. |
| **Joint decision** | Both axes update or neither. |

**Supervision (T1-B):**
- Dwell in seconds (acquire 0.1 s, lock 0.267 s, unlock 0.4 s, reacquire 0.067 s).
- Estimate-based lock: |ê| + σ < lock-enter.
- A 2-frame miss tolerance (`missToleranceS` = 2/30 s).
- Reason codes on every transition.

**Miss tolerance and timestamp jitter** (Phase 3/4A):
- **The defect:** the tolerance is compared as exactly 66.667 ms. Phone recordings, and even constant-rate MP4s whose timestamps are printed to 6 decimals, have frame intervals of 33.27–33.40 ms. So two missed frames often sum to just over the limit, and the lock drops.
- **The candidate fix:** an opt-in `cgt.miss_tolerance_slack_frames`. It is bit-identical in simulation (32/32 configurations) and halves real-video loss on recording 065047 (§8.4).
- **Not promoted:** the pre-registered blink experiment did not meet its strict rule (§8.4).

**Reacquisition (T1-C):**
- The posterior is retained through a loss; while DEGRADED the camera holds the prediction.
- At the coast limit (2.6 s), a warm coverage search runs around the prediction, or else a cold search.
- On fixed-camera video, an **experimental** full-frame coast search (`coastSearch: 'full_frame'`) reduces median target loss on GT-1 (eval-01: 8.52 % → 2.26 %; eval-02: 2.59 % → 1.85 %). It failed its pre-registered false-lock rule both times (§8.4), so it stays off.

**Rejected on dev evidence** (documented, off by default): Q shrinkage when under-confident; Q inflation when over-confident; a 30-frame R̂ window; additive manoeuvre inflation; the early warm-search trigger; the covariance-bounded warm extent.

## 5. Control and search

**Controller:** PID on the axis pointing error, with target-rate feed-forward from the Kalman rate and conditional anti-windup. The gimbal is a first-order lag with per-axis rate and acceleration limits.

**Search** (cold, while SCANNING):

| Pattern | What it is | Status |
|---|---|---|
| Existing spiral (`SpiralSearch`) | ω 2.4 rad/s, 2.6° per turn. Its command exceeds the 5 °/s slew beyond 2.08° radius, so the path deforms. | API default |
| Constant-speed spiral (`spiral_cs`, Phase 4A) | The constant-linear-speed `CoverageSearch` at 0.9 × slew, pitch 0.8 × the smaller FOV | Experimental option |
| Lawnmower planner | FOV-aware boustrophedon lanes | **GUI default for CGT** after the Phase 4A A/B (§8.3) |

API defaults are unchanged, so every stored campaign stays reproducible.

## 6. AI methods

The system is classical computer vision and estimation by design, and the choice is argued from evidence:
- At the PS scale the beacon is a small blob.
- The measured failures were in association, supervision, search and timing, not in detection.
- The adaptive parts of CGT are statistical learning in the classical sense: covariance matching, the whiteness test and the consistency monitor. The filter learns its noise model online and says when it no longer fits.

**ML candidate verifier** (`backend/ml-shadow.ts`):
- A gradient-boosting model that runs in **SHADOW** mode only and never touches the loop.
- Its training labels were found to be invalid in an earlier audit, so it is **EXPERIMENTAL** and not promoted.
- Promotion requires retraining on human-accepted labels (GT-0) and held-out evidence of fewer false locks with no recall loss.

## 7. Test methodology

**Ground truth GT-1** (`benchmarks/gt-ps-v1/`):

| Component | What it guarantees |
|---|---|
| `render.py` (numpy + ffmpeg) | Imports nothing from `src/`. It draws the beacon with exact area coverage, so truth = the centre it draws. Each frame asserts that the noise-free centroid equals the truth (≤ 1e-6 px). Supports variable frame rate (container PTS written exactly) and scripted blinks. |
| `verify.py` | Checks the MP4 SHA-256, frame count and PTS against the truth, and the decoded-pixel centroid (clean videos: 0.06 px mean). |
| `score.mjs` | Imports nothing from `src/`; run post-run only. Metrics: centroid and tracking error with block-bootstrap CIs, acquisition, visible-frame target loss, reacquisition, false locks, core and end-to-end FPS. |
| Truth files | Exactly OptiTrack's strict `ReferenceBundleSchema`. The real backend scores them through its own API (§8.2). |
| Protocols | `PROTOCOL.md` and `docs/phase4a/*_PROTOCOL.md`, written before the runs they govern. Development data is kept separate (`dev/`). |

**Paired campaigns** (`scripts/fsoc-darkhorse-campaign.mjs`):
- Every cell runs every seed in every arm. Arms differ only in the factor under test, and a physics-fingerprint check refuses any other comparison.
- `plan.json`, holding the success rules, is written before the first run, and an existing plan is never overwritten.
- Statistics: exact Clopper–Pearson rates, and paired deltas with 95 % percentile bootstraps.
- Recompute & verify rebuilds every verdict from the raw per-frame logs (0 differences required).

**Regression.**
- Golden per-frame hashes of the pre-Dark-Horse engine (5 configurations) must be reproduced bit-for-bit, and stored Tier-1 runs must re-execute identically.
- Suites: `fsoc-darkhorse-check` (48), `phase1a` (9), `phase1b` (13), `benchmark-check` (5).
- Bit-identity checks for the fast median, the guided Poisson sampler and the miss-tolerance option in simulation.

**Pre-registered Phase 4A experiments** (§8.3–§8.6):

| Experiment | Size |
|---|---|
| Acquisition A/B | 3,168 runs |
| VFR blink experiment | 3 videos × 2 arms × 2 trackers |
| Fresh GT-1 evaluation eval-02 | 15 videos × 3 paths × 2 trackers |
| Disturbance campaign | 680 runs |
| FPS under 7-shard load | 280 runs (2 independent runs × 2 engines) |
| 60 s realtime cadence | 2 runs |
| Portable package test | Clean environment, 11/11 checks; rebuilt after the last source change |

**Deviations**, each recorded in its protocol:
- The acquisition seed count was amended for compute budget before any outcome was read.
- The A/B analysis's bootstrap random-number generator was faulty (float multiplication) and was replaced (`Math.imul`). The faulty output is kept; the decisions were unchanged.

## 8. Performance analysis

### 8.1 Ground truth (GT-1) — Benchmark-2 under the PS's own description

**Matrix:** 4 PS motions × {clean, PS noise (salt & pepper 10 % + Gaussian σ 10 DN + Poisson), PS-max (+ σ 20 DN, ±20 px/frame jitter, 20 px/frame platform motion)}. Each video is 2000×2000, 30 fps, 20 s, with two occlusions.

**eval-01** (12 main + 5 supplementary videos; Phase 3; MEASURED, synthetic truth). Corrected PS path, CGT:

| Condition | Detection % (visible) | Centroid RMSE px | Acquired ≤ 2 s | Target loss < 5 % | Every reacq ≤ 1 s |
|---|---|---|---|---|---|
| Clean | 90.9–100 | 0.06–0.07 | 4/4 | 2/4 | 2/4 |
| PS noise | 89.3–94.8 | 0.14–0.15 | 4/4 | 2/4 | 2/4 |
| PS-max | 45.9–67.6 | 0.17–0.18 | 3/4 | 0/4 (25–59 %) | 1/4 |

- **Centroid accuracy:** RMSE is 0.06–0.25 px across every corrected-path video, arm and decode (72 rows). Detections never landed on a wrong object: max error 1.37 px.
- **PS-max tracking error** (the filtered estimate vs truth while locked) is 9–19 px. This is the jitter floor (DERIVED): independent ±20 px jitter cannot be followed within 10 px.
- **Supplementary:**
  - beacon 5 px and 20 px: every PS row passes;
  - circle and fog: loss 8 %;
  - **motion blur: 3.9 % detection, a failure**. The strict geometry gate has no smear allowance on the video path. A declared 24 px smear fixes it in eval-02, but that option is not yet a default (rule 3, below).

![GT-1 eval-01](figures/fig_gt1_eval-01.png)

**eval-02** (Phase 4A; 12 main videos on fresh seeds 2100–2103 with fresh trajectories and occlusions, plus 3 blur videos, seeds 2200–2202; pre-registered in `docs/phase4a/EVAL02_PROTOCOL.md`; MEASURED, synthetic truth; `benchmarks/gt-ps-v1/results/eval-02/RESULTS.md`). Corrected PS path, CGT, default options:

| Condition | Detection % (visible) | Centroid RMSE px | Acquired ≤ 2 s | Target loss < 5 % | Every reacq ≤ 1 s |
|---|---|---|---|---|---|
| Clean | 90.0–100 | 0.064–0.069 | 4/4 | 3/4 | 3/4 |
| PS noise | 84.2–94.2 | 0.138–0.148 | 4/4 | 3/4 | 3/4 |
| PS-max | 47.4–71.8 | 0.165–0.188 | 3/4 | 0/4 (28.8–70.7 %) | 2/4 |

- **Fresh seeds reproduce the eval-01 picture.** Centroid RMSE is 0.064–0.45 px over all 90 corrected-path rows. The largest error of any detection on the main set is 1.43 px, so no detection landed on a wrong object. PS-max loss stays far above 5 %.
- **The clean and noise failures are one video**, figure8: loss 10.8 % (clean) and 11.8 % (noise), with a 1.87 s reacquisition. The full-frame arm reacquires it in 0.07 s, with loss 0.75 % (clean) and 1.85 % (noise).
- **The baseline never locks under PS-max**, on every path.
- **Rule 2, full-frame coast search (CGT): NOT MET** again.
  - What improved: median loss 2.59 % → 1.85 %, with no video worse by more than 1 point and no ≤ 1 s reacquisition lost. Under PS-max, detection rose to 90.9–94.2 % and loss fell to 6.1–16.1 %.
  - What failed: false-lock frames increased in **4 of 12** videos, against a limit of 2. All four are PS-max: linear 10 → 20, circular 11 → 14, figure8 10 → 17, random 12 → 17. eval-01 had 3 of 12.
  - The arm stays experimental.
- **Rule 3, declared smear 24 px (CGT): NOT MET**, so it stays opt-in.
  - Blur detection: 15.3 % → 100 %, 4.7 % → 91.1 %, 3.3 % → 80.3 % at 120 / 240 / 360 px/s. This resolves the eval-01 motion-blur failure.
  - Centroid RMSE never rose by more than 0.05 px, and false-lock frames never increased (PS-max 3–6 vs 10–12).
  - But figure8_psmax fell: detection 47.4 % → 29.7 %, loss 70.7 % → 81.6 %.
- The eval-02 FPS column is throughput with 3 videos scored in parallel (a recorded protocol deviation), so it is not FPS evidence. All FPS evidence is in §8.6.

![GT-1 eval-02](figures/fig_gt1_eval-02.png)

### 8.2 Benchmark-2 path correction (Phase 3; MEASURED)

**Before** the correction, on the 4 clean GT-1 videos:

| Path | Detection | Lock |
|---|---|---|
| Hosted Benchmark Lab (320×240) | 15.9–27.2 % | Never |
| Local "PS square beacon" (1440², beacon size in analysis px) | 8.5–18.5 % | Never |

Under PS noise both paths detected 0–3 %.

**After:** see §8.1. The pre-registered rule "corrected path replaces both" was met in **48/48** comparisons.

**The same numbers come out of the product's own interfaces:**
- **Backend API:** upload → analyse → strict reference attach, with input SHA, native raster and exact PTS all checked. On the development video: 90.98 % detection, 0.147 px RMSE, identical to the harness.
- **Hosted page:** headless Chrome on the production build. 300/300 frames, the same input digest in both arms, RMSE 0.065 px.
- **Stored artifacts:** all 6 Benchmark Lab real-video traces reproduce bit-identically with the current source, so none are stale.

### 8.3 Acquisition (Phase 4A A/B, 3,168 runs, SIMULATED; `docs/phase4a/acquisition-ab/AB_RESULTS.md`)

**Design:**
- Factors: detector smear tolerance {strict (default), **derived**, 24 px} × cold search {current spiral, constant-speed spiral, lawnmower}.
- Arm under test: CGT, with baseline as reference.
- 16 cells: 4 motions × {clean, PS noise} × {5, 10 °/s}.
- Paired fresh seeds, 264 units.

The derived tolerance is ceil(0.6 · (slew + 1.1 °/s) · 160 px/° / 30) + 2: **22 px at 5 °/s, 38 px at 10 °/s**.

| Comparison (pre-registered) | Δ restricted-mean acquisition, s [95 % CI] | Guards (false / wrong-target locks, PS-17, PS-18, contradictions) | Rule |
|---|---|---|---|
| Derived vs strict (current spiral) | **−5.27 [−5.87, −4.68]** | none regress | PASS |
| 24 px vs strict | −5.28 [−5.89, −4.70] | none regress | PASS |
| Derived vs 24 px | +0.02 [0.00, 0.05] | — | No difference: derived chosen (rule) |
| Constant-speed spiral vs spiral (derived), 5 / 10 °/s | −2.89 [−3.48, −2.30] / −3.35 [−3.99, −2.73] | none regress | PASS |
| **Lawnmower** vs spiral (derived), 5 / 10 °/s | **−3.91 [−4.74, −3.03] / −4.46 [−5.29, −3.67]** | none regress | PASS: **promoted** |

**Absolute values** (CGT, derived smear, lawnmower):

| Slew | Restricted-mean acquisition | Acquired within 15 s | Acquired within 2 s |
|---|---|---|---|
| 5 °/s | 6.58 s | 100 % | **14.4 %** |
| 10 °/s | 4.32 s *(superseded)* → **4.44 s** | 100 % | 12.1 % *(superseded)* → **7.6 %** |

**Phase 4D correction** (`docs/PHASE4D_EVIDENCE_CLEANUP.md`):
- The 10 °/s row was simulated with the legacy 24 px smear clamp. Re-executed on the physical renderer, it gives 4.44 s / 100 % / 7.6 %.
- The 24 px tolerance at 10 °/s degrades to RMST 9.20 s, so derived − 24 px = −4.76 s (seed-clustered [−6.92, −2.92]).
- Lawnmower vs spiral at 10 °/s: −4.55 s [−6.08, −2.91].
- 5 °/s and both promotion decisions are unchanged.

The strict default acquired in **1 of 132** runs at 5 °/s. The DERIVED ceiling for any blind search within 2 s is 45 % (5 °/s) and 82 % (10 °/s). **PS-16 (≤ 2 s) from a random start remains unmet**, and its ceiling is below 100 % by geometry.

**Promoted:** the derived smear tolerance and the lawnmower (with CGT), as the GUI PS form defaults. API defaults are unchanged.

![Acquisition A/B](figures/fig_acquisition_ab.png)

### 8.4 Lock retention and reacquisition (MEASURED)

**Real recording 065047 (16.79 % post-lock loss).** Diagnosis from per-frame decisions plus an independent pixel statistic (green excess over the full 1920×1080 frame):

| Cause | Evidence |
|---|---|
| **Beacon physically absent** | 213 of 217 misses show no laser in the pixels (≈ 90 two-frame blinks) |
| **Miss-tolerance timing defect** | 38 of 46 drops |
| Detector rejects | 4 events |
| Association rejects | 3 events |
| Controller, actuator, latency | Not applicable (fixed camera) |

- On frames where the laser is present, the loss is 12.27 %, and **3.18 % with the slack option**.
- On 7 development recordings the defect changes loss by ≤ 0.8 percentage points (Phase 3).
- real_0005's 10.4 % loss is detector-side, with the laser present.

**VFR blink experiment** (Phase 4A, pre-registered). 40 scripted blinks (24 × 2-frame, 8 × 1-frame, 8 × 3-frame) on VFR clean, VFR noisy and CFR videos:

| Video | 2-frame blinks dropped: default → slack | Visible-frame loss: default → slack | False locks |
|---|---|---|---|
| VFR clean | 15/24 → 2/24 | 7.44 % → 3.52 % | 0 |
| VFR noisy | 14/24 → 4/24 | 9.16 % → 4.87 % | 0 |
| CFR control | 13/24 → 0/24 | 5.86 % → 1.56 % | 0 |

- In both arms, 3-frame blinks always drop, as intended. The baseline drops every blink by design.
- **The defect also occurs on the CFR control:** the decoder's timestamps alternate 33.333 / 33.334 ms. So the pre-registered "CFR identical" item failed, and its premise was wrong.
- The remaining slack drops are reappearance frames the detector also missed: three misses, so dropping is correct.
- **The strict rule (0 drops) was NOT MET, so the option stays opt-in.**

**Full-frame coast search** (experimental):
- eval-01: median CGT target loss 8.52 % → 2.26 %, with no video worse.
- Pre-registered rule 2: NOT MET, because false-lock frames increased in 3 of 12 videos against a limit of 2.
- eval-02 re-test (§8.1): median loss 2.59 % → 1.85 %, but false-lock frames increased in 4 of 12 videos, all PS-max. **NOT MET again; not promoted.**

### 8.5 Disturbance campaign (Phase 4A, 680 runs, SIMULATED; target starting in view; `docs/phase4a/DISTURBANCE_CAMPAIGN.md`)

| Family (levels, units) | Baseline | CGT | Limiting row |
|---|---|---|---|
| Noise: Gaussian σ 10/20 DN, salt & pepper 10 % + ROI median, Poisson 1 e⁻/DN | All PS rows pass (80/80) | 80/80 | — |
| Jitter 5/10/20 px/frame | Lock 0–24 % | **Lock 79–97 %, loss < 5 % in 100 %** | Error ≤ 10 px: jitter floor, both arms |
| Platform, linear, 5/10/20 px/frame | 5 passes; 10: error fails; 20: loss fails on linear motion (20 pointing false locks) | Same | Error, loss |
| Vibration 0.25/0.5/1.0 (3/6/12 px peak) | Lock 0–24 % | **Lock 88–97 %** | Error ≤ 10 px, both arms |
| Turbulence 0.25/0.5/1.0 | Overall 30–50 % at 0.5 | 80–90 % at 0.5; lock 97 % at 1.0 | Error at 1.0 |

Recompute & verify: 680 raw logs, **0 differences**. Wrong-target locks: 0.

### 8.6 Processing speed (MEASURED, Apple M2)

**Bottlenecks found by profiling, both optimised bit-identically:**
1. **The 3×3 median.** It was 72 % of frame time in the combined-max cell.
2. **The Poisson noise sampler** in the virtual camera feed, now a guided inverse-CDF. In a single profiled run under heavy load, PS noise with Poisson went from 12.4 to 21.1 engine-FPS (`docs/phase4a/fps/psnoise-profile.txt`); the controlled measurement is below.

**Under 7 parallel shards** (the confirm-v2 load on an otherwise idle Apple M2, 8 cores). There are two independent runs: run 1 is `docs/phase4a/fps/*-7shards.json`, run 2 is `*-7shards-v2.json`. Run 2 adds the A/B's PS-noise cell (Gaussian σ 10 DN + salt & pepper 10 % + Poisson 1 photon/DN, ROI median). FPS is frames divided by the summed `engine.step` time, per run; each cell is 10 seeds × 2 trackers.

| Cell | Original engine: FPS per run (runs < 20) | Current engine: FPS per run (runs < 20) | Current engine frame time p50 / p95 / p99 ms (run 2) | Current frames > 50 ms (run 2) |
|---|---|---|---|---|
| Combined/max, linear + figure8 | Run 1: 18.1–27.1 (35/40); run 2: 18.9–24.6 (36/40) | Run 1: 25.7–40.7 (0/40); run 2: **34.2–41.8 (0/40)** | 27 / 35–36 / 42–43 | 29 of 18,000 |
| Salt & pepper 10 % + median | Run 1: 21.8–24.9 (0/20); run 2: 21.8–24.4 (0/20) | Run 1: 33.6–39.9 (0/20); run 2: **39.9–47.5 (0/20)** | 22 / 31 / 37 | 13 of 9,000 |
| PS noise + Poisson (run 2 only) | 13.8–31.8 (**16/20**); median 15.3–16.3 | **23.7–44.3 (0/20)**; median 26.2–26.3 | 38 / 47–48 / **55–56** | 262 of 9,000 (2.9 %) |

- **Per-run ≥ 20 FPS under load is met in all 140 current-engine runs** across both runs. The original engine missed it in 87 of 140.
- **PS noise with Poisson remains the tightest cell.** Its p99 frame time is 55–56 ms, over the 50 ms budget for a single frame, and 2.9 % of its frames exceed 50 ms under this load. The 60 s realtime cadence test (below) covered nominal and combined-max, not this cell.

**Sustained cadence:** 60 s realtime runs on the backend, observed at the dashboard's stream client. 1,800 of 1,800 frames each; frame period p50 33.3 ms, p99 34.3–35.9 ms (nominal and combined-max). So the 30 Hz camera rate and the ≥ 20 Hz update interval are **sustained**.

**Video:**
- **Local backend, PS path, 2000×2000:** 45–99 FPS end-to-end with CGT; 17–22 FPS for the baseline under PS-max, which never locks.
- **Hosted Benchmark Lab, 2000×2000, idle, production build (Phase 4A): 14.2 FPS end-to-end (below 20).** Per frame, strictly sequential: seek 9.4 + frame wait 9.2 + drawImage 18.8 + getImageData 3.9 + worker round trip 26.0 ms.
- **After FPS-1 (Phase 4C):** seek / draw of frame i + 1 is overlapped with the worker on frame i, results are committed strictly in order, and frame identity guards are unchanged.
  - **29.6–29.7 FPS** end-to-end on a quiet machine, for both policies (the 30 fps source rate).
  - 23.7–23.8 FPS under heavy concurrent load.
  - Source: `docs/phase4c/fps1/FPS1_RESULTS.md`.
- Video FPS was measured on CGT; the baseline is slower when it never locks.

![FPS under load](figures/fig_fps_under_load.png)

### 8.7 Real video and hardware

**Real video** (MEASURED FROM REAL VIDEO; three phone recordings with no ground truth):
- CGT lock retention 81.6–94.9 % vs baseline 0–10.7 %.
- Detection 67.5–98.3 %.
- These are continuity measurements, not accuracy.

**Hardware** (`hardware-tests/README.md`):

| Level | What |
|---|---|
| FULLY VERIFIED HARDWARE | Phone frame rate and drops; servo range and direction; tilt calibration (0.78° RMS) |
| PARTIAL HARDWARE | Detector, tracker and closed loop on the rig (one 482 s session, 1 lock, not under a controlled protocol) |
| MOCK | Web control, including page-loss HOLD and E-STOP (the T2 test passes on the mock); serial-fault SAFE_STOP |
| UNVERIFIED | Photon-to-motion latency |
| Not built | 3D-printed gimbal |

Scripts for every remaining hardware test exist and are self-checked on synthetic data. **No firmware was flashed.**

### 8.8 Real-video ground truth (GT-0)

| Item | State |
|---|---|
| Sealed recordings | Three (real_0009–0011); SHA-256 verified against their frozen labels |
| Labels | Produced by an AI annotator, so they are **not** usable for scoring until a named human completes the blind review (`docs/phase4a/GT0_PROTOCOL.md`) |
| One-shot scorer | Prepared and guarded (`scripts/phase4a/gt0-score-once.mjs`); it refuses today |

**PS-17 on real optics is therefore UNVERIFIED.**

### 8.9 Phase 4C — acquisition / observability research and SIH closure (2026-10-03)

**Full report:** `docs/PHASE4C_RESEARCH_REPORT.md`. **Model:** `docs/PHASE4C_ACQUISITION_MODEL_RESULTS.md`. **Status:** `docs/PHASE4C_FINAL_STATUS.md`. All pre-registered: `docs/phase4c/PREREGISTRATION_LOG.md`.

**Defaults are unchanged.** Every Phase 4C tracker option is opt-in.

| Item | Result | Label |
|---|---|---|
| Physical smear renderer (P1, opt-in `smear_model: 'physical'`) | Removes the hidden 24 px smear clamp. Bit-identical below the clamp. | SIMULATED |
| Exact decoder timestamps (MP4-PTS) | CFR 2-frame drops 13/24 → 0/24 (blink-01) | MEASURED |
| Benchmark Lab pipeline (FPS-1) | 14.2 → 29.6 FPS | MEASURED |
| Gate-edge observability (B1, EXP-C1; 4,800 runs) | Validated on fresh data: 370/378 and 105/105 smear bins | SIMULATED |
| Acquisition model (A2, A1) | Pre-registered ranking **failed** (ρ 0.55; inverted speed ranking). A post-hoc confirmation-edge revision was **rejected** on fresh seeds (A3). Its edge location (16/16 cells) and the finding that sweeping at the actuator limit is not optimal at σ 10 DN (+6.3 s RMST vs 8 °/s) held. | SIMULATED |
| Fast pull-in (D2, `pull_in: 'ptos'`) | +7.6 pp P(lock ≤ 2 s) pooled. Pre-registered rule met only at 10 °/s. | SIMULATED; EXPERIMENTAL |
| Search pattern / strategy (D1, Phase 7) | Lawnmower stays | SIMULATED |
| PS-max video floor (eval-03, 26 fresh videos) | Gate / re-entry-limited, not SNR-limited (91.5 % vs 1.5 %). The innovation ROI (H1) cuts loss by 23 pp; full-frame re-entry reaches < 5 %. Every fix failed a guard (accepted error, or false-lock frames). Full-frame coast search is killed for the PS path. | MEASURED (synthetic truth) |
| Statistics (correction 4C-4) | A seed fixes the start for every motion. Seed-clustered CIs are 1.5–3 × wider; no promotion changed. | — |
| Multi-beacon (O1) | FAIL, not merged | SIMULATED |

## 9. PS compliance summary

See **`docs/SIH26169_FINAL_REQUIREMENTS_STATUS.md`** (77 rows). In short:
- **Measured and met:**
  - 30 Hz sustained cadence;
  - ≥ 20 FPS processing in simulation under load, on the local video path and in the hosted Benchmark Lab (29.6 FPS after FPS-1);
  - centroid error ≤ 10 px on synthetic Benchmark-2 video;
  - acquisition ≤ 2 s on video with the target in view;
  - the performance log fields;
  - MP4 input with the PTZ bypassed.
- **Measured and not met:**
  - acquisition ≤ 2 s from a random start (9–22 % at 5 °/s depending on the seed set; ceiling 45 %; 91–99 % within 2 s of first visibility);
  - target loss < 5 % and reacquisition ≤ 1 s under PS-max on video;
  - error ≤ 10 px under jitter, vibration and strong platform motion (physical floors);
  - detection under motion blur on video with default options (1.5–21 %; eval-01 to eval-03).
- **Unverified:** accuracy on real optics (GT-0 pending human review); hardware closed-loop accuracy and latency.

## 10. Limitations and future work

1. **Acquisition from a random start** is geometry-limited (DERIVED ceiling 45 % at 5 °/s). Beyond the promoted lawnmower, the only route past the ceiling is a wider acquisition FOV, i.e. a coarse-to-fine camera mode, which needs an evaluator-accepted reading of "FOV user-defined".
   - Phase 4C N1 stage 1 (CALCULATED): a 1.5 × FOV lifts the ceiling to 72 %; 2 × reaches 100 %. Stage 2 waits for the user's decision on that reading (DEC-2).
   - Inside the current FOV, the measured levers are the fast pull-in (D2) and a slower sweep under noise (A3 P4). Both are EXPERIMENTAL.
2. **PS-max on video:** target loss 25–59 % (eval-01), 28.8–70.7 % (eval-02) and 12.2–57.3 % (eval-03).
   - **eval-03 (Phase 4C):** the gated full-frame re-entry (E2) reached < 5 % on 11/12 PS-max videos, but failed its false-lock guard a third time. **Full-frame coast search is killed for the PS path.**
   - The innovation-covariance ROI (H1, −23 pp) and the coverage trigger (E1) are EXPERIMENTAL, each blocked by one guard.
   - The remaining problem is the loss vs false-lock trade-off, not observability.
3. **Motion blur on video:** a declared 24 px smear raises blur detection from 3–15 % to 80–100 % (eval-02), but it cost figure8_psmax 17.7 detection points, so rule 3 failed.
   - The photometry-conditioned variant (B2) failed the same way on eval-03.
   - Next: a smear allowance scaled to the tracker's own estimated image speed (the video analogue of the simulation's derived tolerance), pre-registered on fresh seeds.
4. **Miss-tolerance timing:** the slack option fixes the dominant real-video defect, but its strict rule failed. Re-register with a rule conditioned on the detector. Decoder timestamps are now exact (MP4-PTS, Phase 4C).
5. **Hosted Benchmark Lab speed:** done in Phase 4C (FPS-1, 29.6 FPS). The RGBA→gray conversion is now the dominant worker cost if more headroom is needed (§8.6).
6. **GT-0:** human review, then score the sealed set once with the frozen build.
7. **Hardware:** H0 servo identity; the serial-fault, web-control, latency, closed-loop and pointing tests (T1–T5); then the 3D-printed gimbal (T6), with flashing only with permission.
8. **Packaging:** Windows build and clean-machine tests (macOS package tested in a clean environment only).

## Appendix — reproduction

| What | Command |
|---|---|
| GT-1 evaluation | `benchmarks/gt-ps-v1/run-eval.sh <label>` (env `SCEN`, `VID`, `PATHS`), then `node benchmarks/gt-ps-v1/aggregate.mjs <label> [scenarios.json]` |
| Campaigns | `node scripts/fsoc-darkhorse-campaign.mjs --grid configs/<grid>.json --seeds <set> --out <dir>`, then `node scripts/fsoc-darkhorse-verify.mjs <dir>` |
| FPS under load | `node scripts/phase4a/fps-under-load.mjs <backendDir> <label> 7` |
| Cadence | `node scripts/phase4a/cadence-60s.mjs` |
| Portable package | `node packaging/build-portable.mjs`, then `scripts/phase4a/portable-test.sh` |
| Figures | `python3 docs/figures/make_figures.py` (drawn only from stored result files) |

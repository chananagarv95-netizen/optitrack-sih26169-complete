# Ground-truth benchmark design (Phase 4 of the strategic audit) — 2026-10-01

**Status:** DESIGN ONLY. No production code was changed. Nothing here is a result.

**Goal:** the smallest rigorous benchmark that measures the quantities below, for **known** beacon trajectories:
- pixel tracking error (mean, max, RMSE);
- acquisition time;
- reacquisition time;
- lock retention;
- FPS;
- latency.

This serves:
- PS26169 parameters 16–20;
- the Performance Log requirement;
- Benchmark Performance-2 ("comparison of centroiding error with predefined error values … RMSE, acquisition and re-acquisition time, lock retention rate, FPS").

## 0. What already exists (reuse, do not rebuild)

| Asset | Location | State |
|---|---|---|
| Ground-truth protocol `gt-protocol-v1` | `docs/PHASE2_GROUND_TRUTH_PROTOCOL.md` | Defines coordinates, visibility, target centre, saturation, blur, annotation, independent review (§8) and separation (§9) |
| Reference contract (truth bound to the input by SHA-256, frame index, visibility, u/v) | `src/backend/reference-contract.ts` (`ReferenceBundleSchema`) | Implemented |
| Reference scoring (evaluation only, post-run) | `src/lib/fsoc-scout/reference-scoring.ts`; Benchmark Lab "load reference" | Implemented; verified on analytic fixtures (PS matrix B2-03 PARTIAL) |
| Frozen labels for the sealed held-out set | `datasets/sealed-heldout/real_0009..0011.truth.json` | Protocol status: **partly conforming** (right centre definition, native-resolution review, frozen by hash; reviewed by AI, **human review §8 pending**) |
| Blind human-review kit for those labels | `datasets/sealed-heldout/human-review/review.html` + `img/` + `KEY-do-not-open-before-review.json` | Prepared, **not yet completed** |
| Sealed videos | `datasets/sealed-heldout/real_0009..0011.mp4` → symlinks to `/Volumes/RecoveryUSB/videos/derived-1080p30/…` | **Drive not mounted.** The labels are bound to these exact bytes by SHA-256, so the files cannot be re-derived. |
| Development labels `real_0002..0008` `annotation_v1` | `datasets/media/*.truth.json` | **Non-conforming** (wrong centre definition, downscale bias, no human review): debugging only |
| Synthetic video generator using the project's own modules | `scripts/make-demo-videos.mjs` | Exists. It renders with the same image model the system was developed on, which is a home-field risk (see GT-1). |

## 1. Benchmark tiers (smallest first)

### GT-0 — Real recordings, frozen labels (highest value, smallest effort)

1. A **named human** completes the blind review in `datasets/sealed-heldout/human-review/review.html`. Do not open the key first.
2. Compute the §8 agreement with the key:
   - visibility agreement;
   - centre-distance median / P95 / max;
   - per-axis bias with a 95 % CI.
   Apply §8 acceptance: |bias| CI within ±1.5 px, P95 ≤ 5 px, visibility ≥ 95 %. If it fails, re-annotate; never adjust.
3. Mount `/Volumes/RecoveryUSB`. Verify each video's SHA-256 equals `input_sha256` in its truth file.
4. **Freeze the tracker:** record the git commit, `config_sha256` and the runtime SHA. Run **once** per recording per arm (Baseline, Dark-Horse) through the MP4 path, with references loaded **after** the run.
5. Report the metrics in §2.

**Rule:** held-out results may not be used for any later change. Any change after this invalidates the held-out evaluation, per protocol §9.

**Measures:** centroiding error on real phone footage (B2-03), plus acquisition, reacquisition, lock retention and FPS. **Does not measure:** latency, closed loop.

### GT-1 — Synthetic PS-exact Benchmark-2 replica (no hardware)

**Purpose:** reproduce the evaluator's announced input exactly:
- `.mp4` at **30 fps** covering a complete screen, with noise and a moving beacon spot;
- the PS defaults: screen ≥ 2000×2000, beacon square 10×10 px, the four mandatory motions.

**Independence:** to avoid home-field bias, render with a **minimal renderer that does not import `src/`**, per the protocol's proposer-independence rule. That means numpy + ffmpeg, about 150 lines.

**Matrix (8 videos, 20 s each):**
- Motions: straight line, circular, figure-8, random.
- Conditions: **clean**, and **PS-maximum disturbance** (salt & pepper ≈ 10 % + Gaussian, std up to the PS bound; camera jitter ±20 px/frame; platform motion linear ±20 px/frame).
- Each video has **two scripted occlusions** (beacon hidden 0.5 s and 1.5 s at fixed times) to give reacquisition events.
- One fixed seed per video, recorded.

**Truth:** the renderer writes the exact per-frame beacon centre and visibility as a `ReferenceBundleSchema` file bound to the MP4's SHA-256.

**Pre-registration:** thresholds are the PS values. Write the analysis script and freeze it before the first run.

**Measures:** all of §2 except latency, under conditions the evaluator described. **Does not measure:** real optics.

### GT-2 — Real optics, known truth (screen beacon)

**Setup:**
- A monitor shows a 10×10 px bright square moving along a scripted trajectory.
- Four ArUco/AprilTag fiducials sit at the screen corners.
- A **visible frame counter** (binary code) is rendered in each displayed frame.
- The phone films the monitor (`camera_diagnostic.py --record`, which stores FFV1 + capture timestamps).

**Truth:**
- Per captured frame, detect the fiducials. This is independent of the beacon detector.
- Compute the screen→image homography and map the known screen position of the square into the image.
- Read the frame counter to get the exact displayed frame.

**Latency:** photon→host = capture timestamp − display time of the decoded frame counter. Subtract a separately measured monitor display latency (±1 refresh).

**Recordings:** 4 (static, linear, circular, figure-8), 30 s each, each with two scripted blank intervals.

**Measures:** centroiding error on real camera images with known truth, and photon→host latency.

### GT-3 — Closed loop on the physical rig (hardware demo validation)

- The cardboard gimbal (or later the 3D-printed one) points at the GT-2 monitor.
- The square moves inside the reachable window (|angle| ≤ 15°) at ≤ 5 °/s, the PS default maximum pan/tilt speed.
- Runs: static, a step of known size, a slow linear sweep. **3 repetitions each.**
- **Pointing error** = truth position (homography) − aim point (image centre), per frame.
- **Acquisition / reacquisition:** the square appears or blinks on the monitor at scripted times.
- **Latency photon→motion:**
  1. Step the square.
  2. Measure the time to the first camera-observed gimbal motion (image shift of the fiducials).
  3. Compare with the capture timestamp of the step frame.

**Measures:** closed-loop tracking error, settle time and end-to-end latency on real hardware.

## 2. Metric definitions (all tiers)

All quantities are computed **post-run from logs + references**. References never reach the tracker (truth isolation).

| Metric | Definition | Unit |
|---|---|---|
| Centroiding error e_c(k) | ‖ĉ(k) − c*(k)‖ on frames where the beacon is visible in truth and detected | px (native raster) |
| Pointing error e_p(k) (GT-3) | ‖c*(k) − a‖, a = aim point | px and real ° (÷ 18.952 px/° at 1280×720, or the re-measured scale) |
| Mean / max / RMSE / P95 | Over the scored frames; **95 % CI** by block bootstrap (1 s blocks) | px |
| Acquisition time | First frame in lock (Dark-Horse TRACK / baseline TRACKING) − first frame with the beacon visible in truth | s |
| Reacquisition time | First lock after a truth reappearance − the reappearance frame; also count **failed** reacquisitions (no lock before the next loss / end) | s |
| Lock retention | Locked frames ÷ truth-visible frames after first acquisition | % |
| Target loss | 1 − lock retention, plus loss events per minute | % |
| FPS | Core (detector + tracker) and end-to-end (decode-inclusive); median and P5 over the run | frames/s |
| Latency | GT-2: photon→host; GT-3: photon→motion; median, P95 | ms |

**Units rule:** PS-17 is "≤ 10 pixels" without a stated raster. Report on **both** the native video raster and the PS 640×480 camera raster (scaled), and state which one the claim uses.

## 3. Minimum to answer each PS performance row

| PS row | Smallest tier that answers it with real truth | With synthetic truth |
|---|---|---|
| 16 acquisition ≤ 2 s | GT-0 | GT-1 |
| 17 tracking error ≤ 10 px | GT-0 (centroid) / GT-3 (pointing) | GT-1 |
| 18 target loss < 5 % | GT-0 | GT-1 |
| 19 reacquisition ≤ 1 s | GT-0 (natural events) / GT-2 (scripted) | GT-1 |
| 20 processing ≥ 20 FPS | any (already measured: core 1305–1844 fps, end-to-end 104–113 fps on the Benchmark recordings, Apple M2) | — |
| Latency (not a PS row; needed for predictive control) | GT-2 / GT-3 | — |

**Recommended order:**
1. **GT-0**: needs only a human reviewer and the drive.
2. **GT-1**: software only.
3. **GT-2**: monitor + phone.
4. **GT-3**: rig.

GT-0 + GT-1 together answer the Benchmark-2 criteria; GT-2 + GT-3 are needed only for latency and hardware claims.

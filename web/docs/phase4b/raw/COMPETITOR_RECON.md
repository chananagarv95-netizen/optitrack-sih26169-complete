# Phase 4B competitor reconnaissance (SIH26169)

**Date:** 2026-10-02. **Type:** research and documentation only. No OptiTrack file other than this one was written. No competitor code was copied into the project or run. Shallow clones were read in the session scratchpad (`scratchpad/phase4b-clones/`, temporary).

**This is not a ranking.** No scores are assigned. Competitor numbers appear only as SOURCE-REPORTED context for a limitation.

Earlier audits extended here: `docs/PUBLIC_FEATURE_RECONCILIATION.md` (2026-10-01, rows A1–S5, cited below as "REC-xx"), `docs/COMPETITOR_FEATURE_ACCOUNTING.md` (ACC), and in `DARKHORSE-RESEARCH-2026-09-29/`: `COMPETITOR_FEATURE_GAP_MATRIX.md` (GAP), `COMPETITOR_VIDEO_INSIGHTS.md` (VID), `_raw/INDEPENDENT_GITHUB_YT_FINDINGS.md` (RAW).

---

## (a) Method and depth achieved

### Discovery

- `gh search repos` with 19 queries ("SIH26169", "26169", "SIH 26169", "SIH-26169", "FSOC camera tracking", "FSOC coarse alignment", "coarse alignment FSOC", "FSOC tracking", "FSOC PAT", "virtual camera tracking FSOC", "FSOC beacon", "mobile FSOC terminals", "FSOC terminal", "beacon tracking pan tilt", "SIH2026 FSOC", "optical beacon tracking FSOC", "pointing acquisition tracking FSOC", "free space optical tracking", "FSOC alignment"): 85 distinct repos.
- `gh search code` with 4 queries ("SIH26169", "26169 FSOC", "coarse alignment of mobile FSOC", "FSOC terminals"): 50 distinct repos, several of them problem-statement archives (excluded).
- Per repo: `gh api repos/OWNER/REPO` (push date, size, language), `gh api repos/OWNER/REPO/license` (licence; a 404 is recorded as "no licence file", which means **no reuse right**), `gh api .../commits?per_page=1` (HEAD SHA), `gh api .../languages`.
- 52 candidate repos were shallow-cloned (`--depth 1`). Video files found inside repos (74 files, names logged in `scratchpad/phase4b-clones/media_files_removed.txt`) and other binaries > 3 MB (123 files) were deleted unopened; no video was watched or downloaded on purpose.

### Depth per repo

| Depth | Meaning | Repos |
|---|---|---|
| **D3** (12) | README + core source read; capability claims checked at file:line; truth flow traced | Manishkumar4652, yojitha, FreidaBR, mustafasidd05, xarjunpatil, AstraLock-X (search/handoff/identity), HORIZON (new commits), Asteria (new commits), FSOC Track Lab (detector), ANVESHA, COSTA, beacon-sim |
| **D2** (15) | README + targeted grep + specific files read | IRODOV (blur), Orbi (re-verify), ASTRAQ + MakadiyaHarsh copy (diff), RADIX (video GT), SAT, PseudoStar, Parallax-PhotonLock, kiranaksh, SANKET, SanskaarUndale21, ASTRA-Track, VirtuPAT, Aurya, prasansha06 LAKSHYA, LumiTrack |
| **D1** (18) | Metadata + README head or earlier RAW notes | Astrionics and the table at the end of (b) |
| **WEB** | Visible UI only | Lakshya (lakshya-beta.vercel.app), WEB-1002 |

### Could not be accessed

- **Atulya** (`AtulyaSRawat18/SIH26169-Virtual-Camera-Tracking-ISRO`): `gh api` returns **404** and it is not among the user's public repos on 2026-10-02. It was deleted, renamed or made private after the 2026-09-29 sweep. Its earlier rows (REC-C3, D3, G3, K3, N1, S2) can no longer be re-verified.
- BeamLock, TELE-PAT, ERROR404, BEATLES, Exception in Error: still no public repo found (unchanged from RAW §6).

### Not done

- No competitor code was executed, so no competitor number here is MEASURED by us.
- No video was watched; video evidence is taken from VID/RAW and marked **V**.
- Repos below about 1 k LOC of tracker code, or not SIH26169 (FrustratedBoy420/SIH is PS26167/26143; jeevansai-hub/SIH-2026- is a PS archive), were not inspected beyond classification.
- Commit history was not read except for repos with pushes after the 2026-09-29 sweep.

---

## (b) Per-repo summaries

Licence column: "none" = `GET /license` returned 404, no licence file → code reuse **not permitted**. Size = GitHub `size` (KB). LOC = source lines in the clone (py/ts/tsx/js/jsx/cpp/h/cs/rs/html, excluding node_modules/dist/venv), an indicator only.

### Required repos (task items 1–5)

**1. Manishkumar4652/SIH26169-FSOC-AI-Camera-Tracking** — D3
- URL https://github.com/Manishkumar4652/SIH26169-FSOC-AI-Camera-Tracking · **MIT** · last push 2026-09-02 (HEAD 2067378, unchanged since the earlier audit) · 228 KB · 7.2 k LOC · React/Three.js front end + FastAPI/OpenCV back end.
- Implemented: HSV green-threshold detector (`backend/app/detection/detector.py` L24–60), optional YOLO path (no weights in `models/`), 2-D Kalman (`backend/app/tracking/kalman.py`), 3-D scene, telemetry.
- README-only: a "raster" search (`configs/search.json`) is stored and echoed (`backend/app/main.py` L73, L243–245, L769) but no search motion was found in front or back end.
- **Truth leakage (T), two places:**
  - association: detections are matched to ground-truth beacon projections within 100 px and identity is taken from the match (`backend/app/main.py` L541–590), as the earlier audit found;
  - **new:** pointing while the Kalman filter is inactive (before acquisition, after loss) uses the **true** beacon world position (`frontend/src/scene/GimbalCamera.jsx` L139–162, "Direct projection of target to camera frame"). Acquisition and reacquisition are therefore truth-driven.
- Default path: both leaks are in the default path.
- **Correction:** REC-P1 lists Manishkumar4652 as "R: README claim only" of physical hardware in the loop. The README actually describes a "software-defined … HIL simulation surrogate" that "replaces physical pan-tilt gimbals with … WebGL actuators" (README L48–53). There is no physical-hardware claim.

**2. yojithaboyina29-ship-it/SIH26169-FSOC-Camera-Tracking** — D3
- URL https://github.com/yojithaboyina29-ship-it/SIH26169-FSOC-Camera-Tracking · licence **none** · last push 2026-09-03 (923071e) · 18 KB · about 770 LOC · Python + static HTML.
- Implemented: HSV green-blob detector (`tracking.py` L7–33), PD controller (`tracking.py` L38–76), text performance report in degrees (`tracking.py` L123–146).
- No search: `update_missing()` returns zero rates (`tracking.py` L77–78), so the camera stops when the beacon is lost. "Lock retention" = fraction of frames with a detection (`tracking.py` L113–115).
- Truth leakage: none found (the loop uses detections only). Default path: the whole app. Nothing technically meaningful beyond parity.

**3. FreidaBR/SIH_FSOC** — D3 (earlier marked MEDIUM, "not inspected deeply")
- URL https://github.com/FreidaBR/SIH_FSOC · licence **none** · last push 2026-09-10 (c990094) · 36 KB · 2.2 k LOC · Python package `src/fsoc_pat/` + a no-build web prototype.
- Implemented (Python): mean + 4σ threshold, largest blob, SNR-sigmoid confidence (`detection.py` L39–73); alpha-beta estimator with coasting; PD + rate feed-forward; SEARCH/ACQUIRE/TRACK/DEGRADED/RECOVER machine (`state_machine.py`); fixed horizontal box motion blur (`disturbances.py` L26–41). FOV is **60°** (`config.py` L18), not PS geometry. No camera search: "SEARCH — boresight is not being driven" (`state_machine.py` L6); control runs only outside SEARCH (`simulation.py` L166).
- **Truth leakage (T, new):**
  - Python: the **true** angular error (`simulation.py` L156–158) is passed to the state machine (`simulation.py` L160), which uses it for the ACQUIRE→TRACK decision (`state_machine.py` L59).
  - Web prototype: the measurement is truth plus noise and detection is a random draw (`web_prototype/app.js` L105–111); the estimator's velocity blends the **true** target velocity (`app.js` L118); "recovery time" is a random number (`app.js` L134, L140); confidence includes `Math.random()`.
- Default path: both. The web prototype is a mock, not a tracker.

**4. mustafasidd05-collab/SIH-FSOC** — D3
- URL https://github.com/mustafasidd05-collab/SIH-FSOC · licence **none** · last push 2026-09-25 (29e606f) · 1.8 MB · 13.8 k LOC · Python + PySide6 desktop, PyInstaller exe; a parallel Vite/TS front end.
- Implemented:
  - slew-coupled directional motion blur in the **renderer**: kernel length = gain × camera angular speed, direction from pan/tilt rates (`disturbance/camera_motion_blur.py` L28–103), capped at 9 px by default;
  - "streak-tolerant" detector confidence = brightness × (0.4 + 0.6 × circularity) (`tracking/detect.py`, docstring and candidate loop), a soft shape penalty, not a geometric bound;
  - 5-state machine; PID with anti-windup; CNN patch classifier trained on simulator data (`tracking/ai_filter.py`, `training/`); MP4 evaluator (`evaluate_video.py`).
- Not found: any camera search motion. Control is gated off in SEARCH/ACQUIRE/LOST (`control/state_gate.py` L3, L18–21); SEARCH means "scan the whole frame" (`tracking/state_machine.py` L16). Runs at **60 fps** (`config/default_config.yaml` L6), not the PS 30 fps; FOV 4°×3°.
- MP4 "RMSE tracking error" is the tracker centroid minus the image centre, in TRACK only (`tracking/state_machine.py` L321–327; `evaluate_video.py` L66–68): an offset, **not** scored against truth.
- Truth leakage: none found in the tracker path (grep of `tracking/`, `runtime/`, `control/`).

**5. xarjunpatil/SIH26169-Development-of-an-AI-Based-Virtual-Camera-Tracking-System-for-Coarse** — D3 (exact name found with `gh search repos SIH26169`)
- URL https://github.com/xarjunpatil/SIH26169-Development-of-an-AI-Based-Virtual-Camera-Tracking-System-for-Coarse · licence **none** · last push 2026-08-31 (367ad2b) · 26 KB · about 620 LOC · FastAPI + one HTML page.
- A generated template, not a tracker: the domain is labelled "Landslide & Slope Stability GIS" (`project/app.py` L5, README badge) and the telemetry endpoint returns `random.randint` / `random.uniform` values (`project/app.py`, `/api/v1/telemetry/stats`). No detection, estimation, control or search code.

### Earlier substantial repos (task item 6)

**AstraLock-X — Pranavsingh431/AstraLock-X** — D3 on search/handoff/identity
- **MIT** · last push 2026-09-21 (a73651d, unchanged) · 6.3 MB · 60.9 k LOC · Tauri 2 + React 19 + TS + Rust.
- New depth on search:
  - global search is **step-and-stare**: a boustrophedon grid with spacing (1 − overlap)·FOV (`src/core/algorithms/astralock/search.ts` L62–79); a coverage assertion `spacing/2 + settleTolerance ≤ FOV/2` (L156–167); a waypoint counts as visited only when the **measured** pose is within `settleTolerance` **and** the measured rate is ≤ `measuredRateTolerance`, then dwells (L221–245);
  - defaults: overlap 0.25, settle 0.5°, rate gate 1.5 °/s, dwell 0.05 s, timeout 1.5 s (`config.ts` L374–378);
  - the Mahalanobis-ordered prior is **off by default** (`prior: null`, `config.ts` L379);
  - RECOVER uses a 19-point local pattern (centre, 6 at half radius, 12 at full radius), radius = k·σ clamped, 0.15 s per point (`search.ts` L253–299, `config.ts` L388).
- The camera integrates over the exposure with sub-samples, and the mount pose is sampled inside the exposure, so slew smear is physical (`src/core/sensors/virtual-camera.ts` L547–600).
- Handoff gate: residuals, angular σ ≤ 3e-4 rad, angular rate ≤ 5e-3 rad/s and track quality ≥ 0.6 must hold continuously for 1 s, with 1.5× exit hysteresis (`src/core/algorithms/astralock/evidence.ts` L373–403; `config.ts` L395–400).
- Coded optical identity is **off by default** (`config.ts` L410: "Off by default").
- Truth leakage: none found (isolation enforced, as RAW found). FOV 12°×9° and 60 fps in its bundled scenarios (RAW, docs), not PS geometry.

**HORIZON — Black-Cat-23/HORIZON** — D3 on the new commits
- **MIT** · last push **2026-10-02** (05c8125; 12 commits since 2026-09-26) · 1.1 GB (deploy artefacts) · 110 k LOC · Python (PySide6) + web UI + Unity + installer.
- New since the earlier audit:
  - **synthetic-truth MP4 benchmark**: `scripts/generate_square_beacon_video.py` renders 900 frames (30 fps, 640×480) of a sub-pixel square beacon in six phases (line, circle, sinusoid + scintillation, occlusion, figure-8 + jitter up to ±18 px, 10 % S&P), with `_gt.csv` sidecars; `scripts/evaluate_isro_video.py` scores against them;
  - ground-truth CSV/JSON datasets committed (`data/ground_truth/`, commit cfd1c93);
  - `HORIZON.exe` PyInstaller bundle (5e47b59).
- Evaluator limitations found:
  - error is computed from the **raw detection centroid**, only on frames with a detection and not occluded (`evaluate_isro_video.py` L228–230), so missed frames never enter the RMSE;
  - "acquisition" = first detection, not lock (L208–211);
  - if acquisition or reacquisition never happens, it reports **fixed fallback values 0.033 s / 0.067 s** (L273–274);
  - the generator models no exposure smear (grep), so its slew-free frames cannot reproduce OptiTrack's measured failure.
- Detector: streak acceptance up to 10:1 aspect ratio and relaxed circularity/radial thresholds when SNR ≥ 4 and flux ≥ 200 (`simulator/perception/candidate.py` L335–337, L384–416); association gate expanded by the estimated velocity (`candidate_matcher.py` L129–130; `consistency_features.py` L45–46).
- Belief-map search (`pat/search/belief_map.py`): a 0.25° grid with a Gaussian prior, negative evidence on visited cells and positive evidence from "weak cues". It is not the default (`search_manager.py` L22: SPIRAL). Its `update_belief` is called only from tests and `benchmarks/run_phase6_audit.py`, and there the cue is the **true target position + 0.2° noise** whenever the camera is within 2.5° (`run_phase6_audit.py` L316–318) → **T** in its search-strategy comparison.
- "HIL" (`control/hil_simulator.py`) is simulated latency and packet loss, not hardware; no serial I/O found.
- SOURCE-REPORTED headline (commit 29be5b8): 0.69 px RMSE, 4.35 ms latency on its own synthetic video.

**Asteria — soham-salunkhe/Asteria** — D3 on the new commits
- licence **none** · last push **2026-09-30** (92580e3; commits since 09-27 add auto-acquisition, a reacquire sweep, auto/manual tracking, deploy files) · 47.6 MB · 22.5 k LOC · Electron + React/Three + FastAPI.
- **Truth leakage, confirmed and extended:**
  - initial "ephemeris cue" from first-frame truth still slews the gimbal onto the beacon at start (`ai-service/simulation/engine.py` L505–527);
  - **new (09-30):** after a loss, "AUTOMATIC SEARCH AGAIN" slews onto the target's **current true position** before the sweep starts (`engine.py` L1826–1838);
  - target switch does the same (`engine.py` L1211–1215).
- Detector and video processor are image-based (`vision/detector.py` L117 comment; `vision/video_processor.py` L299).
- Default path: the cue runs on every start and every reacquisition.

**FSOC Track Lab — sandhiyarv2-345/fsoc-track-lab** — D3 on the detector
- licence **none** · last push 2026-09-20 (3b35ffc, unchanged) · 7.7 MB · 22.4 k LOC · React + Vite, onnxruntime-web.
- **Truth leakage (T, new):** the default "Conventional" detector (`src/App.tsx` L78) never reads the rendered image.
  - `findBeaconBlob` centres its window on `frame.beaconPixelX/Y`, the **true** projected beacon pixel (`src/services/beaconDetector.ts` L28–41), and synthesises Gaussian intensities around it;
  - it returns nothing when the truth-derived `beaconPresent` flag is false (L34, L95);
  - `beaconPresent` = in FOV ∧ intensity ∧ random dropout (`src/services/sensorModel.ts` L310–316).
  - The pixel image (`renderSensorImage`) feeds only the optional AI (ONNX) path (`simulationEngine.ts` L674–690).
- Its own calibration notes (0 % lock at 20 px jitter; RAW) therefore come from a noise model around truth, not from pixel detection.

**IRODOV — ThatKJ/FSOC** — D2 (blur only)
- licence **none** · last push 2026-09-12 (8949300, unchanged) · 25.5 MB · 26.6 k LOC · C++20 core + TinyBeaconNet + Next.js.
- TinyBeaconNet is trained with motion-blur augmentation of 3–11 px (`include/fsoc/ai_frame_synth.hpp` L99–103).
- Its own model card reports a **0.44 detect rate on motion-blurred positives** (`models/MODEL_CARD.md` L94, SOURCE-REPORTED). A learned detector did not solve blur there.

**Orbi — sakilahmed-git/Orbi** — D2 (re-verify)
- licence **none** · last push 2026-09-16 (5a79f8d, unchanged).
- Truth fallback re-confirmed: `_interpolate_detections(detections, times, fallback_xy)` (`ai/control_loop.py` L78) is called with `true_xy` (L215).

**Astrionics — sakshamshaurya40-code/sih26169-virtual-camera-tracking** — D1
- licence **none** · last push 2026-09-16 (580a68a, unchanged) · 1.9 k LOC Tkinter + OpenCV. Nothing new; REC rows stand.

**ASTRAQ — rangala-nithin15/SIH26169-ASTRAQ** (+ copy **MakadiyaHarsh/SIH26169-ASTRAQ**) — D2
- rangala: licence **none** · last push 2026-09-28 (0e38241; README edits only since 09-26).
- MakadiyaHarsh (created and pushed 2026-09-30): `diff -rq` shows identical source. It adds only `LICENSE`, `.gitignore`, `ASTRAQ_FORENSIC_AUDIT.md`, `ASTRAQ_SIH_TECHNICAL_SUMMARY.md` and a changed README. Its `LICENSE` is a **"PROPRIETARY SOFTWARE LICENSE … All Rights Reserved"** that forbids copying, modification and derivative works (GitHub: NOASSERTION).
- No new capability. REC rows for ASTRAQ stand.

**RADIX — Rish-011/RADIX---FSOC-coarse-alignment-simulator** — D2
- licence **none** · last push 2026-09-28 (e83653d, single commit, unchanged).
- Video ground truth is a sidecar `frame,x,y` CSV with validation (`fsoc_tracker/pipeline.py` L60–106).
- RMSE is computed only over frames with both an accepted detection and truth; misses are reported as detection rate; N/A without truth (`fsoc_tracker/audit_exporter.py` L169–173).
- Same design as OptiTrack's scorer. REC-M1 stands.

### New substantial SIH26169 repos (task item 7)

**ANVESHA — codebyAtharva09/Anvesha** (Team Regnum Carya) — D3 · **new**
- URL https://github.com/codebyAtharva09/Anvesha · licence **none** · created 2026-09-30, last push 2026-09-30 (d9741f5) · 7.5 MB · 3.8 k LOC Python + web GUI · PyInstaller packaging.
- Pipeline (README L5–11): matched filter + CFAR → IW-CoG → CNN veto → IMM with "jitter-aware" noise and IMU input → supervisor → **joint belief over beacon position × detectability** → look planner (pointing **and FOV**) → predictive controller with IMU feed-forward and latency compensation.
- Implemented and read:
  - `BeliefMap` holds 4 contrast hypotheses × a screen grid; a missed look applies `b ← b·(1 − Pd·cover)` per hypothesis, so repeated misses shift mass to low-contrast hypotheses (`anvesha/search/belief.py` L48–145);
  - `DetectionModel` predicts Pd from matched-filter SNR against the CFAR k at each zoom (L157–205);
  - `BeliefPlanner.choose` maximises Pd·mass / (slew + zoom + dwell) over candidate pointings and zoom levels, with 1.25× hysteresis (L208–269);
  - **adaptive FOV**: zoom levels [1, 2, 3] × the 4°×3° base, `allow_zoom = True`, zoom change 0.15 s, dwell 2 frames (`anvesha/config.py` L44–47, L135–137). The renderer area-averages z×z screen pixels into one camera pixel (`anvesha/sim/optics.py` L9–11), so a wider FOV shrinks the beacon;
  - simulated IMU with noise and bias for platform-rate feed-forward (`config.py` L85–87, L152; `pat/supervisor.py` L135–146).
- Not modelled: **exposure smear** (no smear/blur/exposure term in `anvesha/sim/`, grep). Its acquisition numbers never face OptiTrack's slew–smear coupling.
- Evidence (SOURCE-REPORTED, its committed `results/ablation/summary.json`, **3 seeds per cell**):
  - with zoom disabled, acquisition ≤ 2 s falls from 100 % to 0 % in the clean and fog scenarios (mean 1.29 s → 3.58 s);
  - with the belief planner replaced by the spiral, only 1 of 3 clean runs acquires at all;
  - in its worst-case scenario the full pipeline acquires in 0 of 3 runs.
  - So its ≤ 2 s acquisition comes from **widening the FOV during search**, not from the belief map alone.
- Truth: the supervisor states that ground truth never enters (`pat/supervisor.py` L10–12); the engine passes `truth.zoom_settling`, an observable lens state, and otherwise only frame, encoders and IMU (`pat/engine.py` L52–64). No leakage found.
- Default path: the "anvesha" pipeline uses belief + zoom + IMU feed-forward by default; the baselines use spiral without zoom (`config.py` L288–310).

**SAT — ka1rav6/SAT-satellite-tracker** ("Satellite Adaptive Tracker") — D2 · **new to these audits**
- URL https://github.com/ka1rav6/SAT-satellite-tracker · **MIT** · last push 2026-09-24 (HEAD 173b4e6, 2026-09-21) · 9.7 MB · 50 k LOC C++ (+ Python tools) · CMake/vcpkg, 20 test suites.
- Independently derives the **same two bounds OptiTrack holds**:
  - cold acquisition: 25 tiles and about 18.7 s of travel at 5 °/s, P(beacon visible at t = 0) = 7.68 %, "A cold search cannot meet 2 s" (`docs/RESULTS.md` L57–62);
  - jitter floor √(2·400/3) = 16.33 px (`docs/RESULTS.md` L72–79).
- Reports **two acquisition metrics, labelled**: `acquisition_cold_s` and `acquisition_in_fov_s` (beacon first enters view → confirmed), arguing the latter is the PS's intended reading (`docs/SAT-DESIGN.md` §10.5, L1396–1410). SOURCE-REPORTED in-view acquisition 0.067 s over 200 runs (README).
- Coarse-to-fine handover: criterion = RMS offset < capture/3 (333 µrad) for 30 consecutive frames against a modelled quadrant cell. SOURCE-REPORTED 20/20 clean and **0/20 under ±20 px/frame jitter**, explained by the same 16.33 px floor; it "does not hand over, and reports the number it got to" (`docs/RESULTS.md` L473–489).
- Throughput (native C++): 2.54 ms/frame synthetic; video path 10.8 ms p50 at 2000×2000. The video-path cost was a per-pixel bicubic crop, not the decode (README L140–152). Decode runs on its own thread into a ring buffer (`docs/SAT-DESIGN.md` L287, L439).
- Its own README lists failures: clutter/decoy discrimination and low light (57.96 % loss).
- Truth: the video path crops at the true boresight and adds no damage; truth is used only when a truth CSV is supplied (`docs/SAT-DESIGN.md` L457). No leakage found in the inspected docs; tracker source not traced line by line (D2).

**COSTA — ishwar-prog/COSTA** — D3 · **new**
- URL https://github.com/ishwar-prog/COSTA · licence **none** · last push 2026-09-30 (69ef147) · 98 MB · 17.3 k LOC Python (PySide6) + Arduino sketch · `COSTA.exe`.
- Implemented:
  - detector: white top-hat + Gaussian matched filter + MAD-based CFAR + ½, ¼ pyramid (README "How it works");
  - **blink-signature identity**: per-light tracklets, forced photometry at each track even with no detection, FFT features, naive-Bayes beacon-vs-clutter ratio that learns the signature while locked (README "Beacon identification"; `fsoc/core/pipeline.py`);
  - Singer-model LOS Kalman; FF + PI control at 60 Hz;
  - Arduino two-SG90 head over a 115200-baud ASCII protocol (`firmware/fsoc_pantilt/fsoc_pantilt.ino`, `fsoc/io/servo.py`) and a rig check (`tools/hw_check.py` L32–160: camera, beacon SNR, detector, head).
- **Truth-derived cue (declared, default in simulation):**
  - acquisition is "GPS-cued" or "ephemeris-cued": the cue is the **true** LOS 150 ms earlier plus a bias and 0.02–0.04° noise (`fsoc/sim/world.py` L124–144);
  - `require_cue = True` by default (`fsoc/core/pipeline.py` L67), turned off only for video (`fsoc/runtime/engine.py` L374).
  - Its "cold start" acquisition of 0.83–1.60 s (README, SOURCE-REPORTED) is therefore cue-assisted, which the PS ("Initial Target: Random") does not provide.
- The README's "Real footage" table is computed on clips generated by `tools/make_demo_video.py` ("realistic … test footage" with `_truth.csv` sidecars, L1–14), not on recordings.
- Hardware: no measured closed-loop, latency or pointing results found.

**BEACON-SIM — thirumani-vihaan/beacon-sim** (Team Larpers) — D3 · **new**
- URL https://github.com/thirumani-vihaan/beacon-sim · **MIT** · created 2026-09-30, last push **2026-10-01** (ae33973) · 3.6 MB · 5.8 k LOC Python (PySide6) · ONNX CNN verifier in OpenCV DNN.
- Two **auxiliary sensors that the PS does not specify, both on by default** and both behind its headline "18/18 runs meet every official spec, including SIH-MAX" (README, SOURCE-REPORTED):
  - **Wide-field acquisition cue:**
    - a separate 250×250 "whole-screen sensor" (1/8 resolution) is rendered from the **true** beacon position as a 2×2 spot (`beacon_sim/sim.py` L108–138);
    - its noise variance is the screen noise divided by 64, so S&P "averages out", and no jitter is applied to it;
    - its own detector issues a cue after two agreeing frames;
    - `wide_field = True` (`config.py` L27).
  - **"IMU" jitter feed-forward:**
    - the jitter estimate is the **true** jitter plus noise of σ = 0.15·jitter/√3 (`sim.py` L167);
    - the platform-rate estimate is the true rate plus noise (`sim.py` L93–96);
    - the measurement-noise model then shrinks jitter to 15 % (`sim.py` L101–103);
    - `imu_aid = True` (`config.py` L77).
    - Its own ablation (SOURCE-REPORTED): SIH-MAX mean error 4.1 px with the "IMU" and 27.6 px without.
- Also: matched filter + MAD threshold; IMM (calm + manoeuvre CV); M-of-N confirmation; feasibility checker; Benchmark-2 with tiled full-resolution search (`video_bench.py`).
- Truth: both auxiliary sensors are generated from truth inside the simulator (declared as sensor models, but no such sensor exists in the PS). The narrow-camera detector reads pixels.

**PseudoStar — Yash12b/PseudoStar** — D2 · **new to these audits**
- URL https://github.com/Yash12b/PseudoStar · **MIT** · last push 2026-09-24 (31a31d0) · 12 MB · 62 k LOC Python.
- Implemented:
  - **BYTE-style second-chance rescue**: when no primary candidate associates, low-confidence candidates (≥ 0.1) inside the gate may update the track, at most 5 times in a row before a miss is forced (`src/fsoc_tracker/tracking/config.py` L107–117; `tracking/tracker.py` L47–50);
  - five-phase loss search: local → covariance region → velocity-projected → spiral → global, with frame timeouts 15/20/20/40/60 (`tracking/search.py` L1–16, L79–88).
- Directional motion blur exists only as a disturbance (`disturbances/optical.py` L63–80), not slew-coupled.
- Truth: search module states no ground truth; GT is in `benchmark/ground_truth.py` (evaluation). Not traced further.

**Parallax-PhotonLock — dhruv-agarwal-cse/SIH2026-26169-Parallax-PhotonLock** — D2 · **new**
- URL https://github.com/dhruv-agarwal-cse/SIH2026-26169-Parallax-PhotonLock · licence **none** · created and pushed 2026-09-30 (c3e877b) · 5 MB · 2.1 k LOC Python.
- Pipeline (README L14–24): median (5×5 above 15 % impulses), local-mean subtraction, Gaussian matched filter + 5·MAD, MLP verifier on 10 blob features, NIS-adaptive CA Kalman, aim at predicted t + 1.
- **Truth-derived telemetry cue, default on:**
  - `cued = True`, `cue_sigma_px = 150` (`fsoctrack/sim.py` L40–41);
  - the initial cue is the true target + N(0, 150 px) (`fsoctrack/session.py` L39);
  - after a loss the cue is the true target − drift + noise (`session.py` L48–52).
- Its own README: in-spec runs pass (47 of 48, SOURCE-REPORTED); "Blind acquisition (no cue) … often takes more than 2 s at 5 °/s. This is a physical limit"; the PS-max stress (±20 jitter + 20 px/frame platform) is "not yet solved".

**kiranaksh (FSOC-PAT-Lab) — geethika-sandireddy/kiranaksh** — D2 · **new**
- URL https://github.com/geethika-sandireddy/kiranaksh · licence **none** · last push 2026-09-29 (e2dcb8b) · 120 MB · 20.9 k LOC Python (pygame-ce + FastAPI web) · PyInstaller exe.
- Implemented:
  - three-way metric split (detected centroid / boresight offset / true error; true error N/A without annotation) (README);
  - MP4 bypass with a truth-CSV sidecar (`core/simulator.py` L371–442);
  - covariance inflation in COASTING (README).
- **Truth-derived "ephemeris" prior:**
  - `EphemerisModel.predict_az_el` = true relative LOS + an injected mismatch + a bias of 0.55° growing 0.012 °/s (`core/orbital.py` L117–157; `config.py` L142–143);
  - it drives the SEARCHING spiral centre and the prediction (`core/control.py` L8–10).
  - The README's "Zero Ground-Truth Leakage" claim is therefore true for the detector but not for the search cue.

**SANKET — Ujjwal-Qubit/Run_Time_Terror** — D2 · **new**
- URL https://github.com/Ujjwal-Qubit/Run_Time_Terror · licence **none** · last push 2026-09-29 (7e10781) · 59 MB · 47.7 k LOC Python + React · installer, 492 tests (SOURCE-REPORTED).
- Parity pipeline: adaptive-contrast detection, 4-feature logistic-regression candidate classifier (`lr_model.json`), CoG, 6-state automaton, PID. Spiral search parameters (`src/config/config_manager.py` L80–81).
- Nothing found addressing smear, PS-max jitter or cold acquisition.

**FSOC Coarse-Alignment Tracker — SanskaarUndale21/SIH26169** — D2 · **new**
- URL https://github.com/SanskaarUndale21/SIH26169 · licence **none** · last push 2026-09-29 (0228d1a) · 652 KB · 12.8 k LOC Python (desktop + web console).
- Implemented:
  - **user-algorithm plug-ins**: detector, tracker or controller classes against `algorithms/api.py`, uploadable from the web console and compared on fixed seeds (README; `user_algorithms/` has three examples);
  - hybrid initial search: spiral, then raster after 3 s with no detection (`control/stepper.py` L50–58);
  - optional OBC pointing cue (`control/search_driver.py` L130–160);
  - a link-budget handoff flag (`control/run_loop.py` L108–115).
- Its default target spawn is "bounded" near the starting boresight (`control/stepper.py` comment L50–53), which makes cold acquisition easier than a uniformly random start.

**ASTRA-Track — Jeevith-Devs/SIH-** — D2 · **new to these audits**
- URL https://github.com/Jeevith-Devs/SIH- · licence **none** · last push 2026-09-09 (d89b33f) · 189 KB · 9.6 k LOC Python + Arduino sketch.
- Hardware layer exists but is not exercised:
  - `firmware/arduino_gimbal_controller.ino` (SG90/MG90S, 115200-baud text protocol);
  - `SerialServoPTUAdapter` sends `SET_PT <pan> <tilt>` to that sketch, rate-limited to 50 Hz, with a PING/PONG handshake (`astra_track/io/ptu_interface.py` L128–165);
  - the VISCA `RealPTUAdapter.set_pan_tilt` writes a **fixed byte template whose position bytes are all zero**, so its commanded angle is never encoded (L86–94);
  - both adapters' `get_pan_tilt` return the commanded value, not a measurement;
  - the hardware tests use a non-existent port (`tests/test_hardware.py` L20–28).
- No measured hardware results found.

**LumiTrack — kartikgupta372/LumiTrack** — D1/D2
- licence **none** · last push 2026-09-25 · 11.5 k LOC (FastAPI + three React front ends).
- `backend/app/services/serial_driver.py` sends ASCII pan/tilt and falls back to a printing "VirtualSerial"; no firmware, no measurements.

**VirtuPAT — DSingh256/simulationSIH26169** — D2 · **new**
- licence **none** · last push 2026-09-30 (8e7c4b1) · 18 k LOC JS (React Three Fiber, Vite).
- A 3-D city/drone scene rather than PS geometry. Detection from one `gl.readPixels` per frame at about 15 Hz per camera; TF.js CNN classifier in a worker; Kalman in a worker (README §3).
- MP4 path: OffscreenCanvas + full-frame `getImageData` after each seek (`src/sim/videoSource.js` L165–270), the same approach as OptiTrack's Benchmark Lab.

**Aurya — Kaushal2644/Aurya-fsoc-tracking** (Team Aurya, ID 129418) — D2 · **new**
- URL https://github.com/Kaushal2644/Aurya-fsoc-tracking · licence **none** · created 2026-09-29, pushed 2026-09-30 (4008113) · 36 MB · 3.5 k LOC Python (PyQt5) · PyInstaller.
- **Scan-and-freeze acquisition:** the scan command drops to zero on the **first** candidate detection, so the M-of-N confirmation runs on a stationary camera. Its own comment: without freezing, scan motion moves the target "enough between frames that two detections would never land within confirm_radius" (`core/controller.py` L144–152; `core/tracker.py` L265–271).
- Raster or spiral scan at 0.8 × max pan speed (`core/controller.py` L59–93, L117).
- Truth leakage: none found in `core/controller.py`, `core/tracker.py`, `core/detector.py` (grep).

**LAKSHYA (prasansha06) — prasansha06/LAKSHYA-AI-Based-Virtual-Camera-Tracking-System-for-Coarse-Alignment-of-Mobile-FSOC-Terminals** — D2 · **new**
- URL as named · licence **none** · last push 2026-09-29 (7268bb3) · 25 MB · 2.8 k LOC (Python + a JS simulator) · homepage `lakshya-ai-based-virtual-camera-tra.vercel.app`.
- **Not the lakshya-beta site:** its page title differs ("ISRO FSOC Virtual Camera Tracking System | PS 26169") and none of lakshya-beta's visible strings ("Centroid offset", "Benchmark video", the reference-scenario names) occur in its front end (grep). Two different teams use the name.
- **Truth leakage (T):** after more than 15 lost frames, the JS simulator slews the camera toward the **true** target world position (`frontend/simulation_engine.js` L902–914).
- `backend/claude_advisor.py`: heuristic (optionally LLM) tuning suggestions from logs; not in the tracking loop.

### Lower-depth SIH26169 repos (D1: metadata + README head, or earlier RAW notes)

| Repo | Licence | Last push | Note |
|---|---|---|---|
| ayushhroy77/SIH26169-v2 (and v1) | MIT | 2026-09-29 | React/Vite + FastAPI; README says "Smart India Hackathon 2024". Hardware mentions are UI text only (grep). |
| AKSHIT1129/SIH-26 | none | 2026-09-03 | README claims YOLOv8 + 6-DOF EKF; not inspected further. |
| k-ramya-sri-1/FSOC-PAT-26169 | NOASSERTION | 2026-09-25 | 10 k LOC Python; not inspected further. |
| shruti12719/FSOC-coarse-alignment-and-tracking-system- | none | 2026-09-29 | FastAPI + React/Three; ships `release/FSOC_Tracker.exe`; hosted on Render. |
| shruti12719/AI-based-virtual-camera-tracking-using-FSOC-technique | none | 2026-09-28 | Earlier version of the above. |
| renganathc/fsoc-beacon-tracking-simulation-sih | none | 2026-09-30 | 635 LOC "preliminary baseline" (README). |
| SoumyaranjanDS/FSOC---SIH | none | 2026-09-19 | React + Node + Python engine; no README. |
| sowmya-sruthidevi/fsoc | none | 2026-09-08 | 10.8 k LOC Python; no README. |
| dheepikaagovindh/FSOC_Tracking_Sim | none | 2026-09-15 | RAW MEDIUM; unchanged. |
| sachusorav/astratrack_SIH | none | 2026-09-25 | RAW MEDIUM; unchanged. |
| Nareshm03/fsoc-pat-simulator | none | 2026-09-25 | RAW MEDIUM; unchanged. |
| ashwininair489-hue/Drishti-Optik | none | 2026-09-28 | The Drishti-Optik video's web mock (VID); 26 k LOC TS. |
| Akhan18/…AI-Vista… | none | 2026-09-14 | RAW MEDIUM; unchanged. |
| Animesh2473/AI-Assisted-FSOC-Beacon-Tracking-System | MIT | 2026-09-06 | ASTRA-PAT; mostly vendored files (14 k files, 1.4 k LOC own). |
| geethika-sandireddy/New_Prototype | none | 2026-09-23 | Earlier prototype by the kiranaksh author (PySide6 + web). |
| Chintu127/SIH26169, Vedikgannoji/sky-lock, yojitha, xarjunpatil | none | ≤ 2026-09-28 | Small; see above or RAW. |

Not SIH26169 (excluded after reading the README): FrustratedBoy420/SIH (PS26167/26143), jeevansai-hub/SIH-2026- (PS archive), Ritabrata777/Spectra-Guard, Abhinav-Prabhakar/SIH2026. The user's own `chananagarv95-netizen/optitrack-sih26169` also appears in the search and was excluded.

### Lakshya — https://lakshya-beta.vercel.app/ (task item 8) — WEB-1002

**Method:**
- Headless Chrome via playwright-core, `channel: 'chrome'`, 2026-10-02. Scripts: `scratchpad/pw4b/lakshya1–3.mjs`.
- Clicked only menus (File, Scenario, View, Help), the About and Keyboard-shortcuts items, the collapsible DISTURBANCES and GIMBAL PID panels, and the "Benchmark video" and "Reports" modes.
- No sign-in, no form submitted, no file chosen, no download. "Execute benchmark suite" was **not** pressed. No source was found (see LAKSHYA (prasansha06) above).

**Visible now:**
- Version **2.6**; title "Lakshya — FSOC Virtual Camera Tracking System".
- About text: "The tracker only receives rendered image data, never ground-truth positions."
- Simulation: 1–5 beacons with "Gimbal priority: Closest / Brightest / Manual"; Detection "Moment + Gaussian", "Saliency kernel", adaptive threshold "mean + k·σ of background", k = 2.5 σ; FOV 4° × 3°; motions Straight / Circle / Fig-8 / Random; shapes Square / Circle / Gaussian / Cross; "Draw path".
- DISTURBANCES: Gaussian σ, salt & pepper 8 %, Clear / Haze / Fog / Turb. GIMBAL PID: Kp 10.5, Ki 4.8, Kd 0.1, Kff 0.95 (feed-forward).
- Benchmark video: "Bypasses virtual scene and runs detector loop directly on video frames"; the same four reference-scenario names as WEB-1001; scorecard "Tracking error / Acquisition time / Centroid offset / Lock retention".
- Reports: a compliance table with a **"Lock retention rate ≥ 85.0 %"** row (not a PS threshold) and a per-run log titled **"Boresight offset & gimbal telemetry"**; "ISRO PS 26169 benchmark matrix (4 motion patterns × 5 noise tiers)"; Python-script / CSV / JSON export.
- Before any frame was processed, the table already showed "Processing rate ≥ 20 FPS — 30.0 FPS — Pass" and "Passed: 1 / 1 evaluated".

**The open question from REC §1.1 (is "Centroid offset" scored against truth?):**
- **For a user-loaded video it cannot be**: the only input in Benchmark mode is one file control accepting `video/mp4, video/webm`, plus a range slider (DOM query). There is no reference/ground-truth input.
- For the four built-in reference scenarios it remains **UNRESOLVED**, since truth could be embedded with them. The labels "Centroid offset" and "Boresight offset" point to an offset from the frame centre, but the page does not state the basis.

---

## (c) Capability ledger

**How to read it:**
- **Evidence:** I = code read (file:line), R = README only, V = video only (VID/RAW), WEB = visible site UI, T = truth leakage found. "default" / "opt-in" says whether it is on the competitor's default path.
- **Licence** is given in the Source cell. "none" means no reuse right. MIT reuse would be legal with attribution, but **the project rule is to never copy competitor code**, so every row assumes an independent reimplementation, sketched in "Integration difficulty".
- **OptiTrack equivalents** were checked by grep or reading under `src/` in this working copy.
- **"Expected measurable benefit"** names the metric the existing paired-campaign or GT-1 machinery would measure. Every benefit is a hypothesis until measured; none is MEASURED here.
- No scores are assigned.

### C1. Acquisition and search (BRIEF §3 items 1–2)

| Source | Capability | Evidence | Actual technical mechanism | OptiTrack equivalent | Missing / duplicate | Relevant failure it addresses | Integration difficulty | Expected measurable benefit | Risk | Recommended status |
|---|---|---|---|---|---|---|---|---|---|---|
| Aurya (none) | Freeze the scan on the first candidate, confirm on a still camera | I `core/controller.py` L144–152, `core/tracker.py` L265–271; default | Scan rate set to 0 as soon as any candidate starts M-of-N confirmation; scan resumes if confirmation fails (`max_unconfirmed_frames`, tracker.py L82) | On a candidate the supervisor moves to acquisition and the controller centres it (`searchSupervisor.ts` L159–162). No brake, and no lenient "cue" detector distinct from the lock detector (`detector.ts` L207–242) | **Missing** | #1 acquisition ≤ 2 s; #2 slew–smear coupling (the strict gate rejects the smeared spot, so no candidate is ever raised); #5 video blur only indirectly | Medium. Reimplement as **brake-on-cue**: a lenient cue test (OptiTrack's derived smear tolerance, or a lower k) may only command a rate-limited stop. Identity and lock still need the strict test on the following, slower frames. Brake timeout and a cue blacklist bound wasted stops. | Restricted-mean acquisition time and the share of runs acquired ≤ 2 s on the registered random-start arm (paired against derived smear + lawnmower); false-lock frames must not rise | False cues (S&P 10 %, glint) waste search time; the deceleration limit makes the stop take frames | **STRONG CANDIDATE** — separates detection sensitivity during the slew from the lock criterion, the coupling BRIEF §3.2 measured |
| AstraLock-X (MIT) | Step-and-stare boustrophedon search with a measured-rate gate | I `src/core/algorithms/astralock/search.ts` L62–79 (grid), L156–167 (coverage assertion), L221–245 (visited only if measured pose within 0.5° **and** rate ≤ 1.5 °/s, then dwell 0.05 s); `config.ts` L374–378; default | Discrete pointings spaced (1 − overlap)·FOV; the detector gets near-stationary frames at each cell | Continuous-slew spiral, `spiral_cs` and lawnmower (`controller.ts` L133, L170; `searchPlanner.ts` L223); no dwell or stare (grep "dwell|stare|settle" in search files: none) | **Missing** | #2 smear; #5 smear on simulated frames | Medium: a dwell/rate-gated waypoint mode in `SearchPlanner`; the envelope needs a step-stare cover time (move + settle + dwell per cell) | DERIVED trade-off to compute first: about 30 cells at 0.25 overlap on the 12.46° screen, each ≥ 0.6 s of move at 5 °/s, so step-stare covers less screen in 2 s than a continuous sweep. Benefit expected only on detection probability per visited cell | Lowers the coverage rate when the 2 s ceiling is already coverage-limited (DERIVED 45 % at 5 °/s); likely worse on PS-16 | **RESEARCH ONLY** — run the envelope comparison before any code; brake-on-cue (row above) gets the smear benefit without paying the stare at every cell |
| ANVESHA (none) | Adaptive FOV: search wide, track narrow | I `anvesha/config.py` L44–47 (zoom [1, 2, 3]), L135–137; `search/belief.py` L242–256 (planner picks zoom); `sim/optics.py` L9–11 (z×z area-averaging); default in its main pipeline | The planner trades footprint area (∝ z²) against Pd (beacon shrinks as 1/z); zoom change costs 0.15 s; the run returns to z = 1 near the boresight | `fov_deg` configurable per run, 0.5–30° (`src/backend/schema.ts` L23); no zoom during a run | **Missing** (dynamic); static FOV duplicates | #1 coverage ceiling; #2 smear (pixel smear ∝ 1/z at fixed slew) | Medium–high: variable-FOV camera model in `camera.ts`/`imageSynth.ts` (bin z×z); detector PSF/size tests and `detector_smear_tolerance_px` scaled by z; envelope A_fov(z), smear(z), SNR(z) | DERIVED at z = 3: FOV 12°×9° ≈ the whole screen width; 53.3 px/°; smear at 5 °/s ≈ 5.3 px instead of 16; the 10 px beacon becomes about 3.3 px. Measure ≤ 2 s acquisition share vs the current best arm; SOURCE-REPORTED by ANVESHA: ≤ 2 s acquisition 100 % → 0 % with zoom disabled (3 seeds, no smear modelled) | PS default FOV is 4°×3° ("Camera FOV: User-defined, Default 4°×3°", official.txt L38), so judges may read a zoom as non-default; small beacons are harder under S&P and σ 20 DN; CGT shape gates were tuned for 10 px | **STRONG CANDIDATE** (opt-in, labelled "user-defined FOV") — the only mechanism found that raises the DERIVED blind-search ceiling and cuts pixel smear at once; derive the envelope first |
| ANVESHA (none) | Joint position × detectability belief; Pd-rate look planner | I `anvesha/search/belief.py` L48–145 (4 contrast hypotheses, miss update), L157–205 (Pd from matched-filter SNR vs CFAR), L208–269 (argmax Pd·mass/(slew + zoom + dwell)); default | Koopman/Stone-style optimal search with a detectability nuisance variable | `SearchPlanner` greedy mode + warm/cold `SearchSupervisor` | Partly duplicate (generic belief-map search is already judged not novel, BRIEF §4) | #1, #4 | High (grid belief, Pd model, planner) | Unclear: its own ablation credits the ≤ 2 s result to zoom; without belief, 1 of 3 clean runs acquired (SOURCE-REPORTED, 3 seeds) | Pd model depends on a contrast prior; no smear term | **RESEARCH ONLY** — the detectability layer is the only new part, and its benefit is not separated from zoom in the source's evidence |
| HORIZON (MIT) | Belief-map search fed by weak cues | I `pat/search/belief_map.py` L123–247; not default (`search_manager.py` L22 = SPIRAL); `update_belief` called only in tests and `benchmarks/run_phase6_audit.py`; **T**: that benchmark feeds the true target + 0.2° noise as the cue (L316–318) | Gaussian evidence kernel at cue, FOV-footprint negative evidence, slew to peak | Warm/cold supervisor (`searchSupervisor.ts`) | Duplicate concept | #1 | — | None demonstrable: its comparison is truth-cued | Evidence contaminated | **REJECT** — the benefit is shown only with truth cues |
| beacon-sim (MIT) | Separate low-resolution whole-screen "wide-field" acquisition sensor | I + **T** `beacon_sim/sim.py` L108–139: rendered from the **true** position as a 2×2 spot, noise divided by 64, no jitter; `config.py` L27 `wide_field = True` (default) | A second sensor that sees the whole 2000² screen at 1/8 resolution and cues the narrow camera | None | Missing — but a sensor the PS does not specify | #1 | Medium | Would bypass PS-16 search entirely | Not in the PS; its favourable noise model is an assumption; overlaps adaptive FOV, which keeps one camera | **REJECT** — adds an unspecified sensor; the PS-compatible version is the adaptive-FOV row |
| SAT (MIT) | Two labelled acquisition metrics: cold start and from first entry into the FOV | I/R `docs/SAT-DESIGN.md` §10.5 L1396–1410; README table (in-view acquisition 0.067 s, SOURCE-REPORTED) | Evaluator uses truth visibility only to start the second clock | Envelope already labels an in-FOV start FEASIBLE (`src/sim/envelope.ts` L160–164); the reported metric is a single acquisition time (no in-FOV metric in `src/sim/metrics.ts`, grep) | **Missing** (reporting) | #1 (interpretation of PS-16, not performance) | Low: the evaluator already has truth visibility (`engine.ts` L541, L670) | PS-16 reported as cold (primary) **and** in-FOV, both labelled; no tracker change | Could read as moving the goalposts unless cold stays primary and both are always shown | **STRONG CANDIDATE** — cheap and honest; it separates the search bound (DERIVED) from detect-to-lock latency, which OptiTrack can meet |
| COSTA, Parallax-PhotonLock, kiranaksh, SanskaarUndale21 (none) | Declared external pointing cue (GPS/INS, ephemeris, OBC) for acquisition and reacquisition | I + **T** (truth-derived): COSTA `fsoc/sim/world.py` L124–144, `require_cue = True` `fsoc/core/pipeline.py` L67 (default in sim); Parallax `fsoctrack/sim.py` L40–41, `session.py` L39, L48–52 (default); kiranaksh `core/orbital.py` L117–157; SanskaarUndale21 `control/search_driver.py` L130–160 (opt-in) | Cue = true LOS + bias + noise (150 px or 0.5–1.5°), used for the search centre and identity gating | None (truth boundary) | Missing by design | #1, #4 | Low to model | Would make ≤ 2 s acquisition trivially reachable for small cue σ | The PS gives a random initial target and no cue; with a cue from truth the acquisition metric no longer measures blind search | **RESEARCH ONLY** — only as an opt-in, labelled "cue σ" sweep showing how acquisition depends on prior quality; never in the default path or PS results |
| Asteria, Manishkumar4652, prasansha06 LAKSHYA (none / MIT) | Hidden truth-driven pointing (initial cue, reacquisition slew, pointing while unlocked) | I + **T**: Asteria `ai-service/simulation/engine.py` L505–527, **L1826–1838 (new)**, L1211–1215; Manish `frontend/src/scene/GimbalCamera.jsx` L139–162; prasansha06 `frontend/simulation_engine.js` L902–914; all default | Gimbal slews onto true target coordinates | Truth boundary (`src/sim/engine.ts`) | n/a | — | — | — | Breaks the truth boundary | **REJECT** — truth leakage |

### C2. Smear, blur and detection (BRIEF §3 items 2, 3, 5)

| Source | Capability | Evidence | Actual technical mechanism | OptiTrack equivalent | Missing / duplicate | Relevant failure it addresses | Integration difficulty | Expected measurable benefit | Risk | Recommended status |
|---|---|---|---|---|---|---|---|---|---|---|
| HORIZON (MIT) | Streak acceptance conditioned on blob photometry | I `simulator/perception/candidate.py` L335–337 (aspect up to 10:1), L384–416 (circularity/radial thresholds relaxed only when SNR ≥ 4 and flux ≥ 200), L466–468 (elongated + low SNR + low radial consistency rejected); default | Shape tolerance granted by the blob's own evidence, not by the commanded slew | Derived smear tolerance from the commanded slew (`detector.ts` L44–47, L124–153); the declared 24 px video allowance is unconditional (BRIEF §3.5) | **Missing** (evidence-conditioned variant); duplicate in purpose | #5 video blur (PTZ bypassed, so the slew is unknown and the derived tolerance cannot be computed); #3 if the allowance's PS-max regression came from noise clusters | Medium: add an SNR/integrated-flux condition to the existing smear branch for video mode only; pre-register thresholds before running | Video detection rate at default (3–15 % today) and the PS-max video that the plain 24 px allowance hurt, both on GT-1 truth; false-lock frames | Threshold tuning can overfit the GT-1 set | **STRONG CANDIDATE** — directly targets the reason the 24 px allowance was not promoted (unconditional elongation) on the video path |
| mustafasidd05 (none) | Slew-coupled directional blur in the renderer | I `disturbance/camera_motion_blur.py` L28–103 (kernel ∝ gimbal angular speed, max 9 px); default | Line kernel along the pan/tilt rate vector | Exposure smear 0.6 × per-frame motion in the renderer (BRIEF §1) | Duplicate (OptiTrack's is larger and physically derived) | — | — | None | — | **REJECT** — duplicate |
| mustafasidd05 (none) | "Streak-tolerant" soft confidence | I `tracking/detect.py` (confidence = brightness·(0.4 + 0.6·circularity)); default | Soft shape penalty, no geometric bound | Geometric smear tolerance (`detector.ts` L124–153) | Duplicate, weaker | — | — | None | Admits any bright blob | **REJECT** — weaker than the derived test |
| PseudoStar (MIT) | BYTE-style second-chance rescue inside the gate | I `src/fsoc_tracker/tracking/config.py` L107–117 (floor 0.1, max 5 in a row), `tracking/tracker.py` L47–50; default | When no candidate passes the primary threshold, a low-confidence in-gate candidate may update the track, for at most N frames | One k·σ threshold everywhere; the gate only bounds the ROI (`detector.ts` L207–242); miss tolerance in seconds (`stateMachine.ts` L203) | **Missing** | #3 PS-max detection 47–72 % and loss 25–71 %; #6 miss tolerance | Medium: second threshold k_low applied only inside the prediction gate; accept only if joint NIS ≤ χ²₂ gate; never counts toward lock entry; capped streak; logged reason code | Target loss % and false-lock frames on the PS-max GT-1 videos and real recording 065047, paired | At σ 20 DN plus 10 % S&P, in-gate noise can be "rescued" and drag the track | **STRONG CANDIDATE** — attacks misses inside an already-valid gate without loosening acquisition |
| COSTA (none) | Forced photometry at the predicted track position | R/I README "Beacon identification" step 2; `fsoc/core/pipeline.py` | Flux measured at every track's predicted position even with no detection | None found (grep "photometry") | Missing | #6; #4 (distinguishes "dark" from "missed") | Medium | Overlaps the rescue row | Biased by background structure | **RESEARCH ONLY** — overlaps the rescue mechanism; useful only if rescue proves insufficient |
| ANVESHA, COSTA, Parallax, beacon-sim, HORIZON (none / MIT) | Matched filter (Gaussian or box) before an MAD/CFAR threshold | I ANVESHA `search/belief.py` L157–191 (Pd model), `perception/detectors.py`; Parallax README L18–20; beacon-sim README; default in each | Correlate with a beacon-sized kernel, threshold at k·MAD | σ-clipped background and per-pixel k·σ, then components (`detector.ts` header) | Missing | #3 detection 47–72 % at σ 20 DN (only if misses are SNR-limited) | Low–medium; a smear-shaped kernel along the commanded slew is the variant that matches #2 | Detection rate in PS-max frames where truth places the beacon inside the gate | If PS-max misses are gate-limited (jitter moves the beacon out of the ROI), it adds cost for no gain; cost also matters for #7 | **RESEARCH ONLY** — first split PS-max misses into SNR-limited and gate-limited using GT-1 truth |
| IRODOV (none) | CNN detector trained with motion-blur augmentation | I `include/fsoc/ai_frame_synth.hpp` L99–103; `models/MODEL_CARD.md` L94: detect rate **0.44** on blurred positives (SOURCE-REPORTED) | TinyBeaconNet with 3–11 px blur augmentation | Classical detector; ML verifier in SHADOW | Duplicate stage (REC-A1) | #5 | High | Its own number shows low recall | — | **REJECT** — the source's own evidence shows it does not solve blur |

### C3. Jitter and platform motion (BRIEF §3 item 3)

| Source | Capability | Evidence | Actual technical mechanism | OptiTrack equivalent | Missing / duplicate | Relevant failure it addresses | Integration difficulty | Expected measurable benefit | Risk | Recommended status |
|---|---|---|---|---|---|---|---|---|---|---|
| beacon-sim (MIT), ANVESHA (none) | Simulated IMU/gyro feed-forward of platform motion and LOS jitter | I + **T**: beacon-sim `sim.py` L93–96 (true platform rate + noise), L101–103 (jitter σ shrunk to 15 %), L167 (jitter estimate = **true** jitter + noise); `config.py` L77 `imu_aid = True` (default). ANVESHA `config.py` L85–87, L152; `pat/supervisor.py` L135–146 (default) | The simulator hands the tracker most of the injected disturbance as a "sensor" | None in `src/` (grep "imu\|gyro") | Missing | #3 (would beat the 16.33 px jitter floor by assumption) | Low to fake, meaningless to measure | SOURCE-REPORTED by beacon-sim: SIH-MAX mean error 4.1 px with the "IMU", 27.6 px without | The PS defines jitter as a frame disturbance with no IMU; reporting it would be truth leakage under another name | **REJECT** (simulation) — the gain is the assumption |
| (idea from the same rows, applied to OptiTrack's rig) | Real phone-gyro feed-forward on the hardware path | No competitor has it on hardware | Fuse the phone's measured gyro rate into the pointing loop | Hardware backend: phone camera → ESP32; gyro use not found | Missing | #8 hardware; #3 on the real rig only | High: needs the photon-to-motion latency (not measured, BRIEF §2) and time alignment | Pointing error on the rig under hand-induced motion | Without measured latency it can add phase error | **RESEARCH ONLY** — only after photon-to-motion latency is measured |
| SAT (MIT) | Ego-motion (common-mode) compensation for target designation | I `src/tracking/priority.hpp` L55–95 (median apparent velocity of static sources), `priority.cpp` L45–60; scored as one weighted term | Static clutter shares one apparent velocity; subtracting it recovers each source's own motion | Physical-plausibility gate `REJECT_IMPLAUSIBLE`; no background-feature motion estimate (grep "registration\|ego") | Missing | #3 (image-only platform-rate estimate); REC-B2 designation | Medium | Only when the scene has static sources; the PS scene does not by default | No static features means it is not measurable; a moving decoy is not separated (its own README) | **RESEARCH ONLY** — useless on the default PS scene |
| HORIZON (MIT) | Association gate widened by estimated speed | I `simulator/perception/candidate_matcher.py` L129–130; `consistency_features.py` L45–46 | Gate radius × (1 + v/v_ref) | Joint NIS gate from the Kalman covariance, which already carries velocity uncertainty | Duplicate | — | — | — | — | **REJECT** — duplicate of the covariance gate |

### C4. Reacquisition after a curved occlusion (BRIEF §3 item 4)

| Source | Capability | Evidence | Actual technical mechanism | OptiTrack equivalent | Missing / duplicate | Relevant failure it addresses | Integration difficulty | Expected measurable benefit | Risk | Recommended status |
|---|---|---|---|---|---|---|---|---|---|---|
| SAT (MIT), SanskaarUndale21 (none); also AstraLock-X (MIT, CV/CA), HORIZON (MIT, IMM-EKF) | IMM with a coordinated-turn (CT) model | I SAT `src/tracking/imm.hpp` L1–48 (CV/CA/CT, turn rate ω from the combined state, opt-in); SanskaarUndale21 `perception/imm_tracker.py` L1–31 (CV/CT/random-walk, 5-state with ω) | During an outage the CT mode keeps rotating the velocity vector, so the prediction follows the curve instead of the tangent | CV Kalman + bounded Q (`src/sim/estimator.ts`); IMM kept EXPERIMENTAL "until a manoeuvre stratum fails" (REC-C2) | **Missing** | **#4**: figure-8 reacquisition 1.87 s, failing because the target leaves the warm search window after a curved occlusion | Medium–high: CT model (ω state) or a CV/CT IMM in the estimator; the warm-search ellipse then follows the CT prediction | Reacquisition time and ≤ 1 s share on the figure-8 occlusion stratum, paired | Mode-switch transients; ω is poorly observable before the occlusion; no competitor shows a reacquisition benefit (none found) | **STRONG CANDIDATE** — BRIEF §3.4 is the manoeuvre-stratum failure REC-C2 named as its promotion trigger; test first a cheaper variant that bends the warm ellipse along the estimated turn |
| AstraLock-X (MIT) | 19-point covariance-scaled local pattern in RECOVER | I `search.ts` L253–299; `config.ts` L388 (0.15 s per point); default | Centre, 6 at half radius, 12 at full radius; radius = k·σ clamped | Warm pass over the retained posterior ellipse, ordered by the posterior (`searchSupervisor.ts` L150–175) | Duplicate | #4 (same window problem) | — | None beyond the existing warm search | — | **REJECT** — duplicate |
| PseudoStar (MIT) | Five-phase loss search (local → covariance → velocity-projected → spiral → global) | I `tracking/search.py` L1–16, L79–88 | Fixed phase timeouts | Warm → cold supervisor with planner bounds | Duplicate | #4 | — | — | — | **REJECT** — duplicate |

### C5. Throughput, ground truth, designation, handoff, hardware (BRIEF §3 items 7–9)

| Source | Capability | Evidence | Actual technical mechanism | OptiTrack equivalent | Missing / duplicate | Relevant failure it addresses | Integration difficulty | Expected measurable benefit | Risk | Recommended status |
|---|---|---|---|---|---|---|---|---|---|---|
| SAT (MIT); compare VirtuPAT, ASTRAQ, FSOC Track Lab (none) | Decode decoupled from processing; per-stage profiling found the crop, not the decode, to be the cost | I/R SAT README L140–152, `docs/SAT-DESIGN.md` L287, L439 (decode thread + ring buffer; native C++, 10.8 ms p50 at 2000×2000, SOURCE-REPORTED). The browser competitors all use seek → drawImage → full-frame `getImageData` (VirtuPAT `src/sim/videoSource.js` L233–270; ASTRAQ `web/src/hud/VideoBench.tsx` L171–220; FSOC Track Lab `src/services/videoSource.ts` L164) | Pipelining and measuring each stage | Benchmark Lab per frame: seek with `requestVideoFrameCallback` wait (up to 250 ms), `drawImage` of the full frame, full RGBA `getImageData`, worker call (`src/components/benchmark/BenchmarkRunner.tsx` L185–205) | Missing (no stage profile, no pipelining); no browser competitor does better | **#7** hosted Benchmark Lab 14.2 FPS at 2000×2000 | Medium: profile seek / readback / transfer / detect first. Then sequential decode (WebCodecs `VideoDecoder`, or play-through with frame callbacks instead of a seek per frame); transfer the luminance plane only; ROI readback once locked (keep full frame while acquiring) | Benchmark Lab wall FPS at 2000×2000 on the hosted path (today 14.2 FPS, MEASURED) | Frame-exactness must not regress (the current seek gives frame-exact metadata checks); browser support varies | **STRONG CANDIDATE** — the measured path does a full-frame readback and a seek per frame; profile first. Engineering only; no competitor code involved |
| HORIZON (MIT) | Synthetic square-beacon MP4 with truth CSV + evaluator | I `scripts/generate_square_beacon_video.py`; `scripts/evaluate_isro_video.py` L228–230 (RMSE only on detected, non-occluded frames), **L273–274 (fallback 0.033 s / 0.067 s when no acquisition or reacquisition happened)**; no smear in the generator | Exact-truth rendering, then post-hoc scoring | GT-1 (`benchmarks/gt-ps-v1/`); reference scorer (`src/lib/fsoc-scout/reference-scoring.ts`) | Duplicate | #9 synthetic part | — | None | Its defaults hide failures | **REJECT** — duplicate; it is also a pattern to avoid (never default a missing event to a number) |
| RADIX, kiranaksh, ANVESHA, SAT, HORIZON (none / MIT) | Truth-CSV sidecar scoring for MP4 | I RADIX `fsoc_tracker/pipeline.py` L60–106, `audit_exporter.py` L169–173; kiranaksh `core/simulator.py` L371–442; ANVESHA `anvesha/video/runner.py` L17, L116–183 | `frame,x,y` sidecar; N/A without truth | Benchmark Lab reference loading (REC-M1) | Duplicate | #9 | — | None | — | **REJECT** — duplicate |
| COSTA (none) | "Realistic" synthetic field clips with truth (textured scenes, handheld shake, rolling auto-exposure, H.264, glints) | I `tools/make_demo_video.py` L1–14; presented in its README under "Real footage" | Synthetic clips that mimic phone video, with exact truth | GT-1 (PS geometry), `scripts/make-demo-videos.mjs` (no truth sidecar), `scripts/ml/make-synthetic.mjs` | Partly missing (phone-like artefacts with truth) | #9 (interim stress set; it is not real truth) | Medium | Lets the real-video path be scored on phone-like artefacts with known truth | Can be mistaken for real truth, as COSTA's README presents it | **RESEARCH ONLY** — useful as a labelled stress set; GT-0 human review of real recordings stays the fix for #9 |
| SAT (MIT) | Closed-loop video "screen" mode: a virtual camera crops a 2000×2000 MP4 at the true boresight | R/I `docs/SAT-DESIGN.md` L457 | Search and tracking exercised on recorded video, PTZ in the loop | Benchmark-2 is PTZ-bypassed, per the PS | Missing | #1, #5 on recorded media | Medium | Acquisition and search measurable on recorded screen videos | Not a PS Benchmark-2 mode; easy to confuse with it | **RESEARCH ONLY** — a rehearsal tool, not a PS metric |
| SAT (MIT), Lakshya (WEB), Manishkumar4652 (MIT, **T**) | Several beacons and a designated target | I SAT `src/tracking/priority.cpp` L30–66 (SNR, stability, centrality, age, ego-motion-compensated motion, speed bound); WEB-1002 1–5 beacons, priority Closest/Brightest/Manual; Manish designation by truth match (`backend/app/main.py` L541–590) | Weighted candidate priority; operator choice | `target.count: z.literal(1)` (REC-B2) | Missing | REC-B2 (Functional Objective "designated moving target"; optional PS row 8) | Medium (off by default; operator-designated, kept by the existing gates) | Designation retention with a second beacon present; false switches | SAT's own README reports decoy and clutter failures | **STRONG CANDIDATE** — unchanged from REC-B2 item 4; SAT adds a concrete score design and a measured failure to avoid |
| SAT (MIT); AstraLock-X (MIT); SanskaarUndale21 (none) | Coarse-to-fine handover criterion | I SAT `docs/RESULTS.md` L473–489 (RMS < capture/3 for 30 frames; 20/20 clean, **0/20 at ±20 px/frame**, SOURCE-REPORTED); AstraLock-X `evidence.ts` L373–403 (σ, rate, residual, quality held 1 s, hysteresis); SanskaarUndale21 `control/run_loop.py` L108–115 | Readiness flag against a modelled fine-sensor capture radius | None (REC-F3) | Missing | Handoff (no PS row) | Low as an envelope label: the 16.33 px jitter floor vs capture/3 decides feasibility in closed form | A CALCULATED "handoff infeasible under row 23" statement; no PS metric moves | Parity feature with no PS row | **RESEARCH ONLY** — at most a derived envelope line; SAT's 0/20 confirms the floor argument |
| COSTA, ASTRA-Track, LumiTrack (none) | Serial servo pan/tilt heads | I COSTA `firmware/fsoc_pantilt/fsoc_pantilt.ino`, `fsoc/io/servo.py`, `tools/hw_check.py` L137–160; ASTRA-Track `firmware/arduino_gimbal_controller.ino`, `astra_track/io/ptu_interface.py` L128–165 (the VISCA adapter at L86–94 sends a fixed zero-position template); LumiTrack `backend/app/services/serial_driver.py` (prints when no port) | Open-loop angle commands; no encoder or measured pose | ESP32 rig with measured calibration (tilt 0.78° RMS) and 9,466 closed-loop frames (REC-P1) | Duplicate; OptiTrack has more | #8 | — | None: no competitor reports closed-loop, latency or pointing measurements | — | **REJECT** — nothing measured to learn from |
| SAT (MIT) | Independent derivation of the cold-acquisition bound and the 16.33 px jitter floor | I/R `docs/RESULTS.md` L57–79 | Closed-form bounds | `src/sim/envelope.ts` (jitter floor, coverage bound) | Duplicate | — (bears on the novelty claim) | — | None for performance | It weakens any claim that OptiTrack's envelope is unique | **REJECT** (as integration) — record it as prior art for the envelope framing |
| SanskaarUndale21 (none) | User-algorithm plug-ins, compared on fixed seeds | I/R `algorithms/api.py`, `user_algorithms/` (3 examples), web upload (README) | Swap detector, tracker or controller classes at run time | CGT A/B arms are internal | Missing | None measured | Medium | None on a PS metric | Code upload is an attack surface on a hosted site | **REJECT** — no measured weakness |
| Lakshya (WEB-1002), HORIZON, mustafasidd05, Asteria | Unreferenced or default-filled scorecards: FPS "Pass" before any frame, "Lock retention ≥ 85 %" row, offset-from-centre "error", fallback acquisition times | WEB-1002 (Reports table); HORIZON `evaluate_isro_video.py` L273–274; mustafasidd05 `tracking/state_machine.py` L321–327 | — | Core vs wall FPS, NOT VERIFIED without truth, PS-19 N/A without a loss (REC-K6, K7) | n/a | — | — | — | — | **REJECT** — patterns to avoid, already guarded |
| AstraLock-X (MIT), COSTA (none), Orbi (none) | Coded / blink beacon identity | I AstraLock-X `config.ts` L410 ("Off by default"); COSTA README "Beacon identification" (on by default) | Temporal signature identity | None (REC-B1, F52) | Missing by decision | Designation against decoys only | — | — | The PS beacon is a static spot | **REJECT** — unchanged (F52) |

**Counts:** 35 ledger rows in five groups. **MUST INTEGRATE: 0** — no competitor capability found here is required for PS compliance and missing from OptiTrack. STRONG CANDIDATE: 8. RESEARCH ONLY: 10. REJECT: 17.

---

## (d) What changed since the 2026-10-01 audit

### New repos (not in REC / ACC / GAP / RAW)

| Repo | First seen | Why it matters |
|---|---|---|
| codebyAtharva09/**Anvesha** | created 2026-09-30 | Adaptive FOV search and a detectability-aware belief planner; its ablation attributes ≤ 2 s acquisition to zoom |
| thirumani-vihaan/**beacon-sim** (MIT) | 2026-09-30 → 10-01 | Claims all PS maxima pass, but via a truth-rendered wide-field sensor and a truth-derived "IMU" |
| dhruv-agarwal-cse/**Parallax-PhotonLock** | 2026-09-30 | Truth-derived telemetry cue; says blind ≤ 2 s and PS-max stress are not solved |
| Kaushal2644/**Aurya** | 2026-09-29 → 30 | Scan-and-freeze on first candidate |
| ishwar-prog/**COSTA** | pushed 2026-09-30 | Truth-derived GPS/ephemeris cue by default; blink identity; Arduino head; synthetic "real footage" |
| ka1rav6/**SAT** (MIT) | 2026-09-21/24 (missed by earlier sweeps) | Same envelope bounds as OptiTrack, derived independently; two acquisition metrics; handover 0/20 under jitter |
| geethika-sandireddy/**kiranaksh** | 2026-09-29 | Truth-derived ephemeris prior despite a "zero leakage" claim |
| Ujjwal-Qubit/**SANKET**, SanskaarUndale21/SIH26169, DSingh256/**VirtuPAT**, prasansha06/**LAKSHYA**, Yash12b/**PseudoStar** (MIT), Jeevith-Devs/**ASTRA-Track**, kartikgupta372/LumiTrack | 2026-09-09 → 09-30 | See (b); PseudoStar's in-gate rescue is the useful mechanism |
| MakadiyaHarsh/SIH26169-ASTRAQ | 2026-09-30 | Same source as rangala ASTRAQ under a proprietary "All Rights Reserved" licence |

**Updated:** HORIZON (12 commits 09-26 → 10-02: synthetic-truth video benchmark, GT datasets, exe); Asteria (09-30: truth-slewed reacquisition).

**Gone:** Atulya returns 404.

### New capabilities seen

- Brake-on-first-candidate (Aurya).
- Dynamic FOV for search (ANVESHA).
- In-gate low-confidence rescue (PseudoStar).
- Photometry-conditioned streak acceptance (HORIZON).
- A coordinated-turn IMM (SAT, SanskaarUndale21).
- Two labelled acquisition metrics (SAT).
- Three ways of reaching ≤ 2 s / PS-max results by adding information the PS does not provide: truth-derived cues, a truth-rendered wide-field sensor, a truth-derived "IMU".

### Corrections to the earlier audit

| Earlier row | Earlier statement | Correction (evidence) |
|---|---|---|
| REC-P1; GAP "Physical hardware in the loop" (MK = R) | Manishkumar4652 claims physical HIL in its README | The README claims a **software** "HIL simulation surrogate" that replaces the gimbal with WebGL actuators (README L48–53). There is no physical claim. |
| REC-D4 (Manishkumar4652) | Truth-matched association (`main.py:541`) | Also truth-driven **pointing** whenever the filter is inactive (`GimbalCamera.jsx` L139–162). GAP's "search E" is wrong: the raster config is stored but no search motion exists. |
| REC-D4 (Asteria); ACC Asteria row | Truth cue at start and at TRACK handover | Since 2026-09-30 reacquisition also slews to the current true position (`engine.py` L1826–1838). |
| GAP "Pixel detection feeding the loop" FT = "?"; REC-H1 note on FSOC Track Lab's own 0 % lock at PS-max jitter | Not established | **T:** the default "Conventional" detector centres on the true projected beacon pixel and never reads the image (`beaconDetector.ts` L28–41, L95; `App.tsx` L78). The calibration notes come from a noise model around truth. |
| REC-G3, REC-B1; ACC AstraLock-X rows | Mahalanobis-ordered prior and coded identity listed as implemented (I V) | Both exist but are **off by default** (`config.ts` L379 `prior: null`; L410 "Off by default"). |
| RAW §1.2 / GAP (FreidaBR, "MEDIUM, not inspected deeply"); RAW claim 8 | Python + web prototype | Python uses the **true** error for ACQUIRE→TRACK (`simulation.py` L156–160, `state_machine.py` L59); FOV 60°; no search. The web prototype is a mock (truth + noise, random detections, random recovery times). |
| RAW §1.1 (xarjunpatil listed with prior-research repos) | An SIH26169 implementation | A generated template labelled "Landslide & Slope Stability GIS" with random-number telemetry; not a tracker. |
| REC §1.1, REC-M1, REC §6 last row (Lakshya "Centroid offset" UNRESOLVED) | Basis unknown | **For a user-loaded video it cannot be truth-scored:** Benchmark mode exposes only a video file input (DOM). It is still UNRESOLVED for the four built-in scenarios. New: Reports labels the log "Boresight offset"; FPS shows "Pass" before any frame; a non-PS "Lock retention ≥ 85 %" row. |
| GAP "MP4 scored against independent truth" HZ = "?" | Unknown | Now **I** with synthetic truth, but RMSE excludes missed frames and missing events default to 0.033 s / 0.067 s (`evaluate_isro_video.py` L228–230, L273–274). |
| GAP §4 "Nobody has a physical pan-tilt closed loop" | No hardware code | COSTA, ASTRA-Track and LumiTrack now ship serial servo code. Still nobody reports a measured closed loop, latency or pointing error. |
| REC-C3, C4, D1, D3, G3, K3, N1, S2 (Atulya sources) | Code read 2026-09-23/29 | The repo is no longer public; these citations cannot be re-verified. |
| REC-C2 (IMM "promote only if a manoeuvre stratum fails") | No such failure recorded | BRIEF §3.4 now records one (figure-8 reacquisition 1.87 s after a curved occlusion), so the trigger is met. See C4. |

---

## (e) Candidates that address a measured OptiTrack weakness

Weakness text is quoted from BRIEF §3 (abridged only where marked).

| BRIEF §3 weakness (exact) | Candidate (ledger group) | Status | What would show it works |
|---|---|---|---|
| 1. "Acquisition ≤ 2 s from a random start (simulation): best arm … 14.4 % of runs at 5 °/s … DERIVED ceiling for any blind search within 2 s: 45 % at 5 °/s" | Adaptive FOV search (C1) | STRONG CANDIDATE (opt-in) | Envelope: ceiling vs z (CALCULATED) first, then paired campaign ≤ 2 s share |
| same | Brake-on-cue, confirm on a still camera (C1) | STRONG CANDIDATE | Paired campaign: ≤ 2 s share and restricted-mean acquisition; false-lock frames unchanged |
| same | Report cold and in-FOV acquisition separately (C1) | STRONG CANDIDATE (reporting) | Both numbers in every PS-16 report; cold stays primary |
| same | Step-and-stare search (C1) | RESEARCH ONLY | Envelope comparison of cover time first |
| same | Declared external cue σ sweep (C1) | RESEARCH ONLY | Acquisition vs cue σ curve, labelled, never in PS results |
| 2. "The slew–smear coupling … the camera's own slew smears the beacon until the detector rejects it" | Brake-on-cue (C1); adaptive FOV (pixel smear ∝ 1/z) (C1) | STRONG CANDIDATE | Strict-gate acquisition share with braking on; smear px vs z (CALCULATED) |
| 3. "PS-max on video (±20 px/frame jitter + 20 px/frame platform + σ 20 DN): target loss 25–71 %; tracking error 9–19 px RMS (the jitter floor); detection 47–72 %" | In-gate rescue (C2) | STRONG CANDIDATE | Loss % and false-lock frames on PS-max GT-1 videos, paired |
| same | Matched filter before threshold (C2) | RESEARCH ONLY | First split PS-max misses into SNR-limited vs gate-limited with GT-1 truth |
| same (tracking error = jitter floor) | Simulated IMU from truth (C3) | REJECT | — (beats the floor only by assumption; SAT's 0/20 handover and Parallax's "not yet solved" agree the floor is real) |
| 4. "Reacquisition ≤ 1 s: fails when the target leaves the search window after a curved occlusion (figure-8: 1.87 s)" | Coordinated-turn prediction / CV–CT IMM (C4) | STRONG CANDIDATE | Reacquisition time and ≤ 1 s share on the figure-8 occlusion stratum; test a turn-bent warm ellipse first |
| 5. "Motion blur on video: 3–15 % detection at default settings. A declared 24 px smear allowance raises it to 80–100 % but hurt one PS-max video" | Photometry-conditioned streak acceptance (C2) | STRONG CANDIDATE | Default-setting video detection rate, plus the PS-max video that regressed, on GT-1 truth |
| 6. "Miss tolerance: a 2-frame miss rule is fragile to timestamp jitter (real recording 065047)" | In-gate rescue (C2); forced photometry (C2) | STRONG CANDIDATE / RESEARCH ONLY | Loss events on 065047 with and without, no new false locks |
| 7. "Hosted browser Benchmark Lab: 14.2 FPS at 2000×2000" | Stage profiling + sequential decode + luminance/ROI readback (C5) | STRONG CANDIDATE (profile first) | Hosted wall FPS at 2000×2000; frame-exact checks unchanged |
| 8. "Hardware: no controlled closed-loop, latency or pointing measurements; a whole-degree hobby-servo stage" | Nothing transferable: no competitor reports hardware measurements. Phone-gyro feed-forward only after latency is measured (C3) | RESEARCH ONLY | — |
| 9. "Ground truth: real recordings have no human-reviewed truth (GT-0 pending)" | No competitor has real-recording truth: every truth-scored "real" result found is synthetic (COSTA's "Real footage" included). A phone-artefact synthetic stress set (C5) is an interim aid only | RESEARCH ONLY | GT-0 remains the fix |

**Cross-cutting finding for the decision:** every competitor that reports ≤ 2 s acquisition from a random start, or passing results at PS-max jitter, does so by one of four routes:
- a truth-derived cue (COSTA, Parallax, kiranaksh, Asteria, Manishkumar4652, prasansha06);
- a truth-rendered extra sensor (beacon-sim wide field, beacon-sim/ANVESHA "IMU");
- a wider FOV (ANVESHA);
- a bounded spawn near the boresight (SanskaarUndale21).

The two teams that state the bounds plainly (SAT, Parallax) report that blind ≤ 2 s acquisition and PS-max are not met. This is consistent with OptiTrack's DERIVED ceiling and jitter floor.

**SAT also derives the same two bounds independently**, so they should be presented as shared engineering facts, not as OptiTrack-unique invariants (see BRIEF §4's lesson on derived invariants).


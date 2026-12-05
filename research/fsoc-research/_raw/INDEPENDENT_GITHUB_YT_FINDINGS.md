# Independent GitHub + YouTube sweep — SIH26169 competitors

Date: 2026-09-29. Scope: independent of Gemini/Perplexity; used to verify their claims.
Nothing in the OptiTrack project was modified. Competitor code was only read, never run.

## 0. Method and limits

**GitHub.** `gh search repos` over 30+ queries (SIH26169, "SIH 26169", FSOC tracking/terminals/PAT/beacon, coarse alignment, virtual camera tracking, Gemini's handles, team names). 50 candidate repos were shallow-cloned (`--depth 1`, blobs >1 MB skipped) into the session scratchpad. A keyword matrix was grepped over every source file, then README/docs and core code were read for the repos that matter.

**YouTube.** The Chrome extension was **not connected** ("Browser extension is not connected"), so videos were not watched in Chrome. Instead:
- each public video was downloaded to the scratchpad (720p where available; 360p for 3 videos where only the android client worked);
- frames were extracted **every 10 s across the whole runtime**, timestamp-stamped, and inspected visually (2×2 mosaics, plus full-res crops where panels needed reading);
- YouTube auto-captions were pulled where they existed (none for BeamLock or Drishti-Optik).

So the claims below are **visually verified from sampled frames**, not from continuous playback. Something that happens between two 10 s samples may be missed. Timestamps are ±5 s.

**Evidence strength.** STRONG = seen in video frames or in code. MEDIUM = README/docs only. WEAK = title/description only.

---

## 1. GitHub

### 1.1 Landscape (public repos, verified 2026-09-29)

At least **45 public SIH26169-specific repos** exist. This **contradicts** Perplexity's claim that most repos are "thin stubs or private". About 8 are empty or stub repos: Rocking9/CorePlex (1 file), saanvisablok22-star/AFTERGLOW (1), sivakasikonduru-create/Lumatrace- (2), kirtideshmukh823-KDD (0), eshaanuppal7/FSOC-PAT-LAB (0), lovkiktawale-source (1 file, 67 MB), Rohit-Maiya-M/PseudoStar (252 LOC) and vinaykumar-cloud-in (1 file). At least 10 are substantial.

Prior-research repos: **no new commits** since the SHAs inspected on 23 Sep:
- Atulya b48f65e (2026-09-10)
- Orbi 5a79f8d (09-16)
- Manish 2067378 (09-02)
- Saksham 580a68a (09-16)
- Chintu127, yojitha and xarjunpatil are also unchanged (last pushes 08-31 to 09-09).

### 1.2 Repo table (serious or video-linked repos)

LOC counts source files only (py/ts/tsx/js/cs/cpp/h/gd/html), excluding node_modules and venv.

| Repo | Team / video | Created → last push | LOC | Stack | KF / cov | NIS / gate | Search | Reacq / FSM | PS noise (S&P / Gauss / Poisson) | MP4 bypass | Report / log | Tests | Notes | Strength |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| [Pranavsingh431/AstraLock-X](https://github.com/Pranavsingh431/AstraLock-X) | PhotonLock_iitrpr · VWE3Dq6RUtM | 09-14 → 09-21 | 60.9k | Tauri 2 + React 19 + TS + Rust | IMM (CV/CA) + covariance | **yes**: chi² gate + angular radius, `maxMeanNis` handoff gate | boustrophedon FOV-derived grid; optional Mahalanobis-ordered prior; local search in RECOVER | SEARCH / ACQUIRE / TRACK / RECOVER / HANDOFF | no S&P; shot noise is normal, not true Poisson (says so) | **no MP4 path found** | events.jsonl + telemetry.csv + evaluation.csv, recompute-and-verify | yes, CI on 3 OS | ground-truth isolation enforced five ways (ADRs); coded beacon identity | STRONG |
| [ThatKJ/FSOC](https://github.com/ThatKJ/FSOC) | IRODOV · no video found | 08-30 → 09-12 | 26.6k | C++20 core + OpenCV DNN "TinyBeaconNet" (27k params) + Next.js "FSOC ALIGNMENT" Mission Control | KF | innovation hits | — | 25 FSM hits | S&P 7, Gauss 20 | MP4 *export* only | 42-column CSV, MVP freeze doc | ctest + Playwright, CI | **This is Perplexity's "FSOC ALIGNMENT web cockpit over a frozen C++ engine"** (TopBar string, MVP freeze). Measured ablation: tracker cuts >50 px outliers ~99.5 % but coverage −20 pp | STRONG (code/docs) |
| [Black-Cat-23/HORIZON](https://github.com/Black-Cat-23/HORIZON) | no video found | 09-04 → 09-26 | large (6.5k files incl. deploy) | Python (PySide6), web operator UI, Unity mirrors, installer | IMM-EKF, NIS-adaptive Q | NIS track quality | spiral (35 files) | mode manager | S&P yes | `VideoFrameSource` | PDF performance report, Monte Carlo | pytest (94+) | **ADRC with extended-state observer** (claims 94.2 % disturbance attenuation in its own PDF), robustness-envelope engine, covariance-ellipse screen, "failure replay" (README), link budget, YOLOv8n | STRONG that code exists; MEDIUM for claimed results |
| [AtulyaSRawat18/SIH26169-…-ISRO](https://github.com/AtulyaSRawat18/SIH26169-Virtual-Camera-Tracking-ISRO) | Doomsday Squad · **no video** (DEMO.md: "final public demo video is not yet available") | 08-27 → 09-10 | 9.8k | Python + frontend | KF / EKF / UKF (`AngularUKF`) | `innovation_gate_nis=25`; NIS, NEES and covariance-trace metrics | covariance fed to `SearchInput` | yes | — | none found | yes | yes | Clohessy–Wiltshire propagation, Monte Carlo API, paired benchmark + replay test | STRONG |
| [sakilahmed-git/Orbi](https://github.com/sakilahmed-git/Orbi) | Scintilla · **no video** | 09-14 → 09-16 | 4.0k | Python + web | — | — | — | — | — | — | yes | yes | DVS-style event emulator, FFT blink-frequency lock-on (identity by modulation), GBM `envelope.py`. **`_interpolate_detections(detections, times, true_xy)` falls back to ground truth** (control_loop.py:215) | STRONG |
| [soham-salunkhe/Asteria](https://github.com/soham-salunkhe/Asteria) | 8Bit · PxkZijjgHVI | 09-07 → 09-27 | 22.2k | React + Three.js + Electron front; Python FastAPI engine; Express; SQLite; Windows installer (177 MB) | KF | 1 hit | expanding sweep → raster | READY / SEARCHING / DETECTED / ACQUIRING / TRACKING / LOCKED / LOST / REACQUIRING | S&P, Gauss, Poisson | **yes** (`video_processor.py`) | CSV / JSON / PDF reports | `test_ps169.py`, `test_acceptance.py` | **Sim acquisition is truth-cued:** `start()` does an "initial ephemeris cue" slewing onto the true target position (engine.py ~l.500) and again on TRACK handover. YOLO adapter present but no weights | STRONG |
| [sandhiyarv2-345/fsoc-track-lab](https://github.com/sandhiyarv2-345/fsoc-track-lab) | GitFlix · aiiQbAGqmq4 | 08-28 → 09-20 | 22.4k | React + Vite web (Vercel); onnxruntime-web | KF | — | spiral | yes | S&P, Gauss, Poisson | **yes** (`videoTracker.ts`) | CSV + PDF "engineering test report" | script-style checks | `trackabilityAnalysis.ts` pre-run feasibility heuristic. Its own calibration notes: S&P 0.10 → 4 % lock; Gauss 10 → 1 %; fog 70 % → 0 %; jitter 20 px → 0 %. "Deep Beacon" = 2-stage ONNX CNN (heatmap + patch) | STRONG |
| [sakshamshaurya40-code/sih26169-virtual-camera-tracking](https://github.com/sakshamshaurya40-code/sih26169-virtual-camera-tracking) | Astrionics · LowBH0IFu-c (window title "ISRO FSOC Terminal — Coarse Alignment Ground Tracking Deck" matches the video exactly) | 09-16 | 1.9k | Tkinter + OpenCV | CV-KF | — | `SpiralScanner` | ACQUIRING / TRACKING | yes (presets) | "Load BP-2 MP4" | CSV/JSON export | edge test | detector → KF → PID → spiral, as prior research found | STRONG |
| [sreechakri-dev/FSOC-Virtual-Camera-Tracking-System](https://github.com/sreechakri-dev/FSOC-Virtual-Camera-Tracking-System) | **not BeamLock** (see 4) | 09-13 → 09-21 | 0.7k | CustomTkinter + YOLOv8n ONNX (generic COCO weights) | "constant-velocity estimator" (46 LOC) | — | — | — | Gauss σ15, S&P 0.5 % | `sample.mp4` | CSV | none | README telemetry table is suspiciously uniform (error 0.92–1.48 px every row). Ships `main.exe` | STRONG |
| [rangala-nithin15/SIH26169-ASTRAQ](https://github.com/rangala-nithin15/SIH26169-ASTRAQ) (+ earlier `…-FSOC-` copy) | no video found | **09-26** → 09-28 | 17.7k | TS web (Vercel) 3D: truck-mounted TOGS + LEO sat | KF | **NIS computed** (kalman.ts:127; video analyzer gate) | `SpiralSearch` (tested for coverage) | yes | S&P, Gauss, Poisson | video benchmark, camera bypassed | "PS169 acceptance card" scored against truth | vitest | new after 23 Sep | STRONG (code) |
| [Rish-011/RADIX](https://github.com/Rish-011/RADIX---FSOC-coarse-alignment-simulator) | no video found | **09-28** | 2.8k | PyQt6 + OpenCV + ONNX, PyInstaller exe | EKF | 1 hit | spiral | seven-state FSM | S&P, Gauss, Poisson | yes, with explicit video ground truth | ReportLab PDF, VALIDATION.md | 29 pytest, ruff, mypy | gain-scheduled PID; measured table (straight line: 100 % lock, pointing RMSE 2.68 px after 3 s) | STRONG (docs + tests exist) |
| [Nareshm03/fsoc-pat-simulator](https://github.com/Nareshm03/fsoc-pat-simulator) | — | 09-07 → 09-25 | 17.1k | FastAPI + Next.js | — | — | raster | yes | — | — | yes | yes | classical CV + YOLO11n, synthetic YOLO dataset generation | MEDIUM |
| [sachusorav/astratrack_SIH](https://github.com/sachusorav/astratrack_SIH) | ASTRATRACK | **09-25** → 09-26 | 17.0k | Dear PyGui 2D + OpenCV 3D | KF (36) | — | spiral | FSM | S&P | 1 hit | yes | yes | Windows exe | MEDIUM |
| [dheepikaagovindh/FSOC_Tracking_Sim](https://github.com/dheepikaagovindh/FSOC_Tracking_Sim) | PHARO | 09-15 | 21.1k | Python | KF | — | — | FSM | — | — | — | yes | modules 2–4 complete per README | MEDIUM |
| [ayushhroy77/SIH26169](https://github.com/ayushhroy77/SIH26169) | — | 09-10 → **09-27** | 11.1k | Next.js + optional Python | KF | NIS 4 hits | spiral | yes | S&P, Gauss, Poisson | yes | yes | — | README says "SIH 2024" | MEDIUM |
| [NoorulHamdh1/SIH2026](https://github.com/NoorulHamdh1/SIH2026) | — | 09-01 → 09-22 | 7.4k | Unity 6 C# + TCP telemetry | — | — | — | — | — | — | — | — | Unity scene | MEDIUM |
| [Manishkumar4652/SIH26169-FSOC-AI-Camera-Tracking](https://github.com/Manishkumar4652/SIH26169-FSOC-AI-Camera-Tracking) | — | 09-01 → 09-02 | 7.2k | React/Three front + Python backend | KF (13 files) | 1 | — | yes | — | — | — | — | **truth-assisted association confirmed**: GimbalCamera.jsx:228 sends ground truth with each frame; main.py:541 "Match detected boxes with ground truth beacons" | STRONG |
| [Akhan18/…AI-Vista…](https://github.com/Akhan18/SIH-26169-AI-Vista-Camera-Tracking-System-for-course-alignment-of-mobile-FSOC-terminals) | ByteNova AI-Vista · vfLHF8UfxUY (video is slides only) | 09-13 → 09-14 | 5.1k | Python + YOLO | KF | — | — | — | yes | yes | yes | — | — | MEDIUM |
| [FreidaBR/SIH_FSOC](https://github.com/FreidaBR/SIH_FSOC) | — | 09-10 | 2.2k | Python + web prototype | 1 | — | — | 9 reacq hits | — | — | — | yes | exists (Gemini named the handle correctly) | MEDIUM |

Also found, lower depth (MEDIUM/WEAK), all SIH26169:
- k-ramya-sri-1/FSOC-PAT-26169 (09-24, 10.3k LOC)
- sri-charan-reddy/web-react-3d-combined "Team Raynex" (09-23, 18.5k)
- shruti12719/FSOC-coarse-alignment… (09-28, FastAPI + WebSocket + exe)
- ritishajuneja/AFTERGLOW-FSOC-PAT (09-25, Streamlit)
- riyyaa28 (09-26), sohampaul07 (09-23)
- aarushkumartiwari07 "Greedy Minds" (09-21, PS-exact 2000² / 640×480 / 4°×3°)
- karthikjakka49/lumatrace, reddyabhigna/Ai-vision-lab-, Ayaan-20-11/netra
- Animesh2473 ASTRA-PAT (146 MB), maithripagidi3284-coder/FSOC-PAT
- Chaitanya00Kumar, karthikeyanj021-oss, sriashritha28-svg
- Vedikgannoji/sky-lock (Three.js Earth + satellites only)
- sidnim12/fsoc-ml-cv (Unity ML/CV layer; link to the "Exception in Error" video unconfirmed)
- aarya-tanwade-vesit/geocode (GDScript, 234 LOC)

Non-SIH reference: [ut-issl/free-space-optical-communication-pat-simulator](https://github.com/ut-issl/free-space-optical-communication-pat-simulator). This is Perplexity's "Rust TOML-configured PAT simulator": one TOML input, random attitude jitter, but it models an FSM + quadrant detector + IR camera fine-pointing cascade (RK4, 256² PSF FFT), not camera coarse acquisition.

### 1.3 Cross-repo code facts

- **Disturbance observer (DOB):** grep for "disturbance observer" / `DOB` finds **nothing** in any repo. Two related things do exist:
  - HORIZON has **ADRC with an extended-state observer**, which estimates and cancels a lumped disturbance;
  - Orbi has an FFT-based spectral disturbance estimator.
- **CCSDS / SDA OCT:** zero hits in every repo.
- **Truth leakage (confirmed in code):**
  - Asteria: truth-cued initial slew and TRACK handover;
  - Orbi: truth fallback in detection interpolation;
  - Manish: truth-matched association.
- **Explicit truth isolation:** AstraLock-X enforces it five ways. TelePAT and ASTRAQ separate truth scoring.

---

## 2. Videos (every SIH26169 demo found: 13 IDs, 12 distinct)

**Search note.** `ytsearch` found no video for Atulya/Doomsday Squad, Orbi/Scintilla, HORIZON, IRODOV, ASTRAQ or RADIX. **Atulya and Orbi therefore could not be watched.** CMPAIxy5eBE ("AI Vista-SIH26169", channel Ayaaz Khan) has the same title and duration (370 s) as vfLHF8UfxUY and was treated as a duplicate; it was not watched separately.

### V1. BeamLock — Team Cadets — https://www.youtube.com/watch?v=45fdTxhmuLg

Uploaded 2026-09-17, 4:33, no captions or narration.

- **A. What the user sees.**
  - 0:00–0:20: title and bullet slides (detect → Kalman → AZ/EL → re-acquire → log; "Link Readiness gates a mock Fine (4-QD/FSM) handoff").
  - 0:30–4:00: a dark desktop HUD: camera view with crosshair + beacon, an inset world map with the FOV rectangle, a "Link Readiness" bar, and a text block (Detector, State, Fine on/off, err px (µrad), turb/vib/noise, SNR dB, re-acq count, FOV).
  - 4:10–4:20: results slides.
- **B. System type.** Simulation. Launched as `python main.py --profile ps` (0:20 slide).
- **C. Operator interaction.** Profile switch PS vs Physics (0:20); forced detector blind with key **L** (3:10 caption); detector mode classical vs AI+fusion.
- **D. What changes live.** err px/µrad, SNR, Link Readiness, state, Fine ON/OFF (2:10 ON), re-acq counter (1:10 → 2).
- **E. Loop behaviour.**
  - Acquisition: not shown from cold.
  - Tracking: LOCKED throughout PS mode.
  - Loss: forced blind → State LOST, Link Readiness 0.00 (3:10–3:20).
  - Reacquisition: orange **FOV-tiled raster tiles drawn on the world map** (3:10–3:20), then LOCKED again, err 8.8 px, re-acq 2 (3:30).
  - Disturbance: "Stress" scenario turb 7 / vib 15 / noise 0.35 → State COASTING (1:20–1:30).
- **F. Features present.**
  - YES: calibration NO; target selection NO; multi-target NO; confidence YES (Link Readiness bar); uncertainty NO; search visualization **YES (3:10)**; scan pattern YES (raster tiles); trajectory prediction NO; hardware NO; live telemetry YES; logs YES (slide 4:20: CSV + summary JSON + Streamlit report.py); metrics YES; replay NO; benchmark comparison YES (slide 4:10: 60 s matched-seed classical vs AI+fusion, "UAV: AI lock 100 % vs Classical 84.7 %, Stress 96.6 % vs 76.3 %, re-acq 2 vs 5"; slide 4:20: "Monte Carlo Tacq 40 trials UAV 0.82 s, Stress 0.90 s"; "Benchmark-2 Classical PTZ-bypass lock 81.25 %, avg centroid 0.78 px"); failure explanation NO.
  - MP4 input: claimed on the slide only, not demonstrated.
- **G. Not visible from GitHub.** No public repo was found. The sreechakri-dev repo that Gemini attributed to BeamLock is a different app.
- **H. Useful to a judge.** The PS-mode vs physics-mode split. The forced-blind → visible raster → relock sequence. A matched-seed classical-vs-AI table that reports where each wins.
- **I. Cosmetic.** Glow/bloom on the physics-mode beacon.
- **J. Impressive but low value, and a problem.** In PS mode the HUD says **State: LOCKED while err = 55 px** (0:30–1:00), 49 px (2:00) and 73 px with SNR −80.6 dB (1:50). That is over five times the PS 10 px spec while labelled LOCKED. Physics mode shows LOCKED at 36–42 px. "Fine: ON" is a mock handoff.
- **Evidence:** STRONG (frames).

### V2. AstraLock-X — Team PhotonLock_iitrpr — https://www.youtube.com/watch?v=VWE3Dq6RUtM

Uploaded 2026-09-17, 5:04, narrated. Repo: Pranavsingh431/AstraLock-X. Screenshots and on-screen path `C:\Users\prash\AppData\Roaming\dev.astralock-x` match the repo.

- **A. What the user sees.**
  - Light desktop workbench (Tauri). Left column: scenario picker, Start/Pause, speed ×0.25–4, Export/Import, algorithm "AstraLock-X Reference PAT", Autonomy on, **Manual override** checkbox, **Optical identity** toggle.
  - Centre: dark "Virtual camera — sensor feed" with a violet **"GROUND TRUTH SENSOR OVERLAY — DEBUG ONLY"** tag, and a 3D digital twin labelled "GROUND TRUTH / ENGINEERING OBSERVER".
  - Right column: Detector (candidates, components, score, centroid, misses, LOS filtered az/el); **Estimator — IMM** (CV/CA model probabilities 0.88/0.12, state, rates, accelerations); **Confidence and gating** (angular uncertainty 1σ 0.0051°, **Innovation (NIS) 7.89**, track quality 0.73, candidates, rejected by gate, "MEASUREMENT ACCEPTED"); **Controller — Mount** (commanded vs measured pan/tilt, rate, **command composition feed-forward/feedback, prediction horizon 58 ms**, "RATE SATURATED" badge at 1:00).
  - Bottom: a PAT state **timeline bar** (SEARCH / TRACK / RECOVER-amber / HANDOFF READY-teal).
  - Frame read at 1:55.
- **B. System type.** Simulation (deterministic digital twin).
- **C. Operator interaction.** Scenario selection, pause/resume, speed, manual override, identity on/off with expected code choice ("Code A · 15 symbols · 66.7 ms", 2:20), AstraBench start/cancel, Reports "Recompute & verify".
- **D. What changes live.** Every panel value, the state timeline, and the "HANDOFF READY 10.x s" badge (0:40).
- **E. Loop behaviour.**
  - Acquisition: blind SEARCH, then detection → ACQUIRE → TRACK → HANDOFF READY (0:20–0:50).
  - Loss: brief loss → **RECOVER**, keeps predicting and "as the uncertainty increases, it searches around that predicted region" (1:10–1:30 narration).
  - Reacquisition: back to TRACK without re-init, then HANDOFF (1:40).
  - Disturbances: "combined stress" = vibration, attenuation, angular wander, exposure, sensor noise, frame loss, each configured separately and seeded (1:50–2:10). NIS rises to 2.99; track quality 0.64.
- **F. Features present.**
  - calibration NO (sidebar "Calibration: FUTURE");
  - target selection by optical code YES (2:20–3:00);
  - multi-target: 2 sources, hard decoy;
  - confidence YES; **uncertainty YES (1σ numeric)**;
  - search visualization: state bar only in the frames sampled; the repo screenshot shows a growing uncertainty ring;
  - trajectory prediction: numeric horizon only;
  - hardware NO (description: future work);
  - telemetry YES; logs YES;
  - metrics YES — the 4:20–4:30 report shows sim duration 40 s, sensor 60 fps, **coarse acquisition 13.117 s**, first detection 9.583 s, TRACK 9.670 s, mean pointing error 250 µrad, max 1529 µrad, lock retention 100 %, host 1.109 ms/frame, image error post-acquisition 0.761 px mean;
  - replay NO (sidebar "Replay: FUTURE");
  - **benchmark comparison YES** — AstraBench, 3:20–4:10: 6 cases × 2 arms, seed 9101, success rule declared *before* the run, "runner refuses the comparison if physical fingerprints differ";
  - failure explanation: narration says the benchmark "keeps the failures… AstraLock-X performs worse than baseline against a convincing uncoordinated decoy" (3:45). The saved-runs list at 4:22 shows dist-decoy-hard AstraLock-X retention 23.5 %, error 275 859 µrad;
  - MP4 input NO.
- **G. Not visible from GitHub.** The live NIS / uncertainty / command-composition panels together, and the fact that bench acquisition times are 13–41 s (e.g. short-loss 23.27 s vs baseline 41.37 s). The README headline table does not show those times.
- **H. Useful to a judge.**
  - pre-registered benchmark with seeds and fingerprints;
  - honest failure-keeping;
  - "Recompute & verify" → "Verified: recomputing from events.jsonl, telemetry.csv and evaluation.csv reproduces every field of the stored summary" (4:20);
  - identity ablation: false locks 3 → 0, retention ≈28 % → ≈91 % (3:00 narration; README 0.279 → 0.907).
- **I. Cosmetic.** The 3D twin.
- **J. Impressive but low value.** Very dense panels with very small text are hard to read on a projector. PS geometry and noise types (4°×3°, S&P) are not shown. The bundled FOV is 12°×9° (docs).
- **Evidence:** STRONG.

### V3. Asteria — Team 8Bit — https://www.youtube.com/watch?v=PxkZijjgHVI

Uploaded 2026-09-19, 5:06. Repo: soham-salunkhe/Asteria.

- **A. What the user sees.**
  - 0:30–1:20: GitHub release page and Windows installer (Setup and Portable, 177 MB).
  - 1:30 on: dark "Mission Control": 3D digital twin (satellites, planet, FOV cone, labels TARGET-01 / BEACON-01); right panel Mission / Tracking (confidence 98.8 %, pan, tilt, error px) / Performance (FPS 21–25, latency 52–58 ms, avg error, lock retention 92–97 %); **event log** (ACQUISITION STARTED / TARGET ACQUIRING / LOCK ACQUIRED — ERROR 4.xx px).
  - 1:40: camera control page with manual pan/tilt and **PID sliders** (Kp, Ki, Kd, max velocity, settling threshold, "Apply PID").
  - 3:30: second target added, "select which target to track".
  - 3:50–4:20: **Upload video** (MP4 file dialog); 2D sensor view with "FSOC FOV" box, "OPTICAL CENTER", beacon box.
  - 4:30: Reports list with CSV / JSON / PDF export.
- **B. System type.** Simulation plus recorded-video replay.
- **C. Operator interaction.** Start/end demo, 3D/2D switch, add/delete/focus target, trajectory selection, manual pan/tilt, PID tuning, video upload.
- **D. What changes live.** Status badge (SEARCHING → ACQUIRING → LOCKED → TRACKING → REACQUIRING at 3:10), telemetry, event log.
- **E. Loop behaviour.** Acquisition in about 20 s of wall time (2:00–2:20), but the code shows it is **truth-cued**. REACQUIRING badge at 3:10. No explicit disturbance demo in the sim segment; a "noisy, circular" video at 4:15.
- **F. Features present.**
  - calibration NO; target selection **YES**; multi-target **YES**;
  - confidence YES (0.99 in video mode);
  - uncertainty NO; search visualization NO; trajectory prediction NO; hardware NO;
  - telemetry YES; logs YES (event log); metrics YES;
  - **live PS compliance card in video mode** (4:02, full-res crop): ACQ<2s PASS, ERR<10px PASS, LOSS<5% PASS, REACQ<1s N/A, LOCK>95% 100 %, FPS>20 PASS. Tracking panel: beacon 316,242 px, camera 317,242 px, error 1.1 px, CONF 0.99, TREND STABLE; performance ACQ 0.25 s, avg 1.5 px, max 8.9 px, lock 100 %, 24 fps;
  - replay NO; benchmark comparison NO; failure explanation NO;
  - MP4 **YES**.
- **G. Not visible from GitHub.** The compliance card. From code but not the video: the truth cue.
- **H. Useful to a judge.** A one-glance PS threshold card. An installable exe. Multi-target selection.
- **I. Cosmetic.** Planet and satellite 3D scene, landing page shards, sound effects (repo has chime.mp3).
- **J. Impressive but low value.** The 3D scene does not affect the PS metrics. In video mode "error" is beacon-vs-virtual-camera-centre px, not centroid error against truth. The sim-mode "acquisition" uses a truth cue.
- **Evidence:** STRONG.

### V4. Team Astrionics (Saksham Shaurya) — https://www.youtube.com/watch?v=LowBH0IFu-c

Uploaded 2026-09-19, 5:14. Repo: sakshamshaurya40-code (title string matches). Gemini's "sakshamshaurya6167" is this video.

- **A. What the user sees.** 0:00–3:10 slides. 3:10 on: Tkinter "ISRO FSOC Terminal — Coarse Alignment Ground Tracking Deck":
  - camera view;
  - **2000×2000 arena overview** with a red FOV box and a **green trail of the spiral search path** (3:20–3:40);
  - live metrics with **PASS/FAIL tags**;
  - disturbance and PTZ config; preset buttons (Clear sky, 10 % S&P noise, Heavy fog 75 %, High jitter ±20 px, Pause, Reset, **Load BP-2 MP4**, Export benchmark report CSV/JSON).
- **B. System type.** Simulation.
- **C. Operator interaction.** Motion mode, noise mode (salt_pepper and poisson shown at 4:10–4:20), atmosphere, jitter, drift, pan speed, viewport FOV sliders, presets.
- **D. What changes live.** State ACQUIRING / TRACKING, error, centroid RMSE, retention, acquisition time, FPS.
- **E. Loop behaviour.** Spiral acquisition visible as a trail (3:20–3:40). ACQUIRING with error 233.56 px FAIL (3:20) → TRACKING 1.44 px PASS (3:40). Disturbances toggled live at 4:00–4:30 (S&P noise frame at 4:10). No occlusion demo.
- **F. Features present.** Scan pattern **YES (trail)**; metrics YES with thresholds; MP4 button present but not demonstrated; everything else NO.
- **Honesty.** It shows **FAIL in red**: lock retention 90.3 % FAIL at 4:10; 95.3 % FAIL at 4:00.
- **J. Low value.** "Loop Processing / FPS: **7 FPS** / 25.9 ms (PASS)" (4:10 crop). Displayed FPS is 2–9 against the PS ≥20 FPS, yet it is labelled PASS on ms.
- **Evidence:** STRONG.

### V5. AI-CoarseAlign — Team ERROR404 — https://www.youtube.com/watch?v=sxrl2kqKSUE

Uploaded 2026-09-06, 6:52, 360p. No repo found.

- **A. What the user sees.** Streamlit app (localhost:8501) with sidebar sliders (beacon speed, range 100–3000 m, path Smooth/Figure-8/Mixed, **camera FOV 35°**, correction rate, prediction gain, platform vibration, sensor noise, beacon loss probability); "Virtual FSOC Radar" polar plot (green beacon, amber prediction, blue camera direction); virtual camera view; Live Telemetry row.
- **B. System type.** Simulation.
- **D/E. Live values and behaviour.** FPS **8.3**; tracking error **in degrees** (0.91–3.23°); avg 2.52–2.55°; max 11.69°; lock retention 95.4–95.9 %; re-acq 0.29–0.31 s; processing 120 ms (3:20–3:50). Banner "**BEACON LOST — KALMAN PREDICTION ACTIVE**" (3:50). Vibration and loss probability raised live (5:00–5:30).
- **F. Features present.** Trajectory prediction marker **YES**; confidence 0.98; the rest NO.
- **J.** Not PS geometry (35° FOV, errors in degrees, FPS < 20). Closing narration pitches missile/fighter-jet targeting (6:30).
- **Evidence:** STRONG (360p, numbers legible).

### V6. FSOC Track Lab — Team GitFlix — https://www.youtube.com/watch?v=aiiQbAGqmq4

Uploaded 2026-09-22, 9:22, 360p. Repo: sandhiyarv2-345/fsoc-track-lab.

- **A. What the user sees.** Web app (fsoc-track-lab.vercel.app):
  - "New Simulation" dialog with PS fields (0:40–1:50): swarm of 8 targets + designated beacon, straight line "(PS mandatory)", square "(PS default)", size 10 px, initial az/el, FOV 4°×3°, pan/tilt 5°/s, 2000×2000, S&P/Gaussian/Poisson checkboxes, camera jitter, platform motion, haze;
  - a **trackability pre-check** panel "LIKELY UNTRACKABLE" with reasons (1:40);
  - camera view with LOCKED, confidence, pan/tilt error, **ground-truth az/el shown in the "detection pipeline" panel** (2:40);
  - Algorithm Benchmark (AI centroid vs Kalman predictive vs Deep Beacon, same seed 42) with a "Recommendation: Kalman Predictive" score of 93.8 (3:10);
  - 3D world with 8 targets;
  - Performance Log event feed ("Optical lock secured… Hand-off ready", 5:20);
  - Performance Analysis with **tracking-error-over-time** per algorithm, CSV/PDF export (5:30);
  - External Video Input MP4 at 640×480 (7:30–8:30) → LOCKED, centroid, boresight offset, pointing output az/el, 99.4 % retention, acquisition 0.27 s.
- **B. System type.** Simulation plus recorded video.
- **F. Features present.**
  - multi-target YES; target selection YES (designated);
  - **benchmark comparison YES**;
  - **operator guidance / feasibility YES**;
  - logs, metrics, MP4 YES;
  - uncertainty, search visualization, replay, hardware NO.
- **J.** Errors in degrees. The "score" is a composite. Their own code notes show PS-max disturbances give 0–4 % lock (see 1.2).
- **Evidence:** STRONG.

### V7. TELE-PAT — Team Star Wars — https://www.youtube.com/watch?v=1bx9kgemVHk

Uploaded 2026-09-15, 4:03. App at fsoc-horizon.vercel.app; no repo found.

- **A. What the user sees.**
  - "Holographic constellation": SGP4 satellites, Dijkstra ISL routing, route confidence, **"Inject fault" / restore** (1:20–1:40).
  - "Closed-loop camera simulation": PS parameters 2000×2000, 640×480, 4°×3°, camera 30 Hz / control 30 Hz, pan/tilt limits, figure-8, Gaussian spot 10 px, 40 px/s (2:00–2:30).
  - Disturbances: haze, Gaussian noise, S&P, jitter, turbulence, platform x/y, Poisson toggle; **faults: dropout start/duration, distractors 20, seed 26169** (2:40).
  - Plots: pixel error with a 10 px limit line, AI confidence.
  - "**MP4 beacon evaluation**" with optional **ground-truth CSV (frame,x,y) "Attach scoring coordinates"** (2:50–3:40). Results: measurement recall 100 %, lock retention 98.4 % ("tracker-state proxy"), acquisition 0.10 s, 188.7 fps, loss events 1, mean reacq 0.10 s, **max error "UNSCORED"**.
  - Note shown: "Without a CSV, pixel error is the detector-to-tracker residual. Attach ground truth to plot the exact estimate-versus-truth error" (3:40).
  - Download tracked video, export CSV. Footer: "80-tree ExtraTrees" model.
- **B. System type.** Simulation plus recorded video, in the browser.
- **H. Useful to a judge.** The explicit residual-vs-truth distinction for Benchmark-2 and ground-truth CSV scoring.
- **I/J.** The orbital constellation and routing are off-PS spectacle.
- **Evidence:** STRONG.

### V8. Team Exception in Error — https://www.youtube.com/watch?v=YfBGmg_gpk4

Uploaded **2026-09-26**, 3:33. Unity.

- **A. What the user sees.** Unity editor scene (transmitter, receiver, laser line) and an "FSOC PAT MONITOR" overlay: link status LOCKED, beacon detected, pointing / horizontal / vertical error in **degrees**, receiver FOV 10°, max error 5°.
- Inspector shows "Virtual Tracking Controller" gains; dataset recorder to CSV; Colab validation (2:30).
- **B. System type.** Simulation. Error is computed from scene transforms; image-based detection was not evident.
- **F. Features present.** Logs / dataset YES; the rest NO.
- **J.** Not PS pixel geometry.
- **Evidence:** STRONG for what is shown. The repo link is unknown (sidnim12/fsoc-ml-cv is Unity-based but unconfirmed).

### V9. BEATLES — U5NsPJoKOsk (MVP, 1:27) + mEWrF6SaHhE (keynote, 2:24)

Uploaded 2026-09-20.

- **A. What the user sees.** Matplotlib-style "FSOC / Predictive beacon tracking" with "RECURRENT LSTM ONLINE": a mission map with a 60° FOV wedge and gimbal line, an "AI +5s" predicted crosshair, and a camera box "BEACON VISIBLE". The narrated behaviour: after loss, the LSTM predicts and the gimbal slews there, then the link re-locks (0:30–1:10).
- The keynote is slides: "Kalman for noise, LSTM for prediction."
- **B. System type.** Simulation.
- **F. Features present.** Trajectory prediction **YES**; reacquisition by prediction YES; nothing else.
- **J.** LSTM on a 10-sample history: no comparison against KF coasting was shown.
- **Evidence:** STRONG (short).

### V10. Drishti-Optik — https://www.youtube.com/watch?v=yT_-iKJ8Puo

Uploaded **2026-09-27**, 2:24, no captions.

- **A. What the user sees.** A marketing-style website (drishtioptik.freebuff.app): pages, sign-in with one-time code, "Drishti AI" chatbot, an 8-stage pipeline monitor, a constants table (640×360, 12°×7°, 42 px/°), relative offset ΔX/ΔY and bearing error, pointing-error plot, persisted sessions table, dashboard tiles (confidence 82 %, 29.3 fps, latency 67.7 ms).
- **Every value is tagged SIMULATED**, and the AI model is "deliberately not implemented in v1" (1:20).
- **B. System type.** Simulated web mock.
- **H.** The labelling discipline is the only transferable idea.
- **J.** Mostly UI.
- **Evidence:** STRONG. A possible repo, ashwininair489-hue/Drishti-Optik, was not inspected.

### V11. AI-Vista — ByteNova — https://www.youtube.com/watch?v=vfLHF8UfxUY

Uploaded 2026-09-04, 6:11. **Slides only** (YOLO → bbox centre → pixel error → angle). No software demo. Evidence of capability: WEAK.

---

## 3. Hidden demo-pattern checklist (verified from frames)

| Pattern | Observed in (timestamp) | Notes |
|---|---|---|
| One-click calibration | **not observed** | AstraLock-X marks Calibration "FUTURE" (sidebar). No team showed calibration |
| Live target acquisition | AstraLock-X 0:20–0:50; Saksham 3:20–3:40; Asteria 2:00–2:20 (truth-cued); FSOC Track Lab 2:00 | Only AstraLock-X shows a blind search → acquire in real time with state labels |
| Visible state transitions | AstraLock-X timeline bar (0:30–2:30); BeamLock LOCKED / COASTING / LOST (1:20, 3:10); Asteria badge + event log (2:00–3:10); ERROR404 banner (3:50) | AstraLock-X's timeline built from recorded transitions is the clearest |
| Visible scan / reacquisition | BeamLock raster tiles on world map (3:10–3:20); Saksham spiral trail (3:20–3:40); AstraLock-X RECOVER (1:10–1:30, state only in sampled frames) | Nobody visualized a *covariance-bounded* search region in the sampled frames |
| Hardware demonstration | **not observed (0/12)** | All simulation or recorded video. AstraLock-X states HIL is future work |
| Live webcam | **not observed** | — |
| Manual override | AstraLock-X checkbox (all frames); Asteria manual pan/tilt + PID sliders (1:40); FSOC Track Lab PTZ arrows (2:40); Drishti manual/assisted/auto (1:10) | — |
| Recovery after obstruction | AstraLock-X (1:00–1:40); BeamLock forced blind (3:10–3:30); ERROR404 loss-probability slider (5:10); BEATLES (0:30–1:00) | — |
| Trajectory prediction visualized | ERROR404 predicted marker (2:00–3:00); BEATLES "AI +5s" crosshair (0:40); AstraLock-X numeric horizon 58 ms (1:55) | — |
| Confidence gauges | BeamLock Link Readiness (all); Asteria conf (2:00+); FSOC Track Lab (2:40); TelePAT plot (2:10); Drishti ring (2:00); AstraLock-X track quality (1:55) | Mostly heuristic scores |
| Operator guidance | FSOC Track Lab **trackability pre-check** (1:40); AstraLock-X per-panel captions; Drishti "directional guidance AZ→ EL↓" (2:00) | — |
| Side-by-side baseline comparison | AstraBench (3:20–4:30); FSOC Track Lab 3-algorithm benchmark (3:10, 5:30); BeamLock matched-seed slide (4:10) | Only AstraBench shows the plan before results and keeps losing cases |
| Replay of failure scenarios | **not observed** | AstraLock-X Replay "FUTURE"; HORIZON README claims failure replay (no video) |
| Benchmark mode | AstraBench; FSOC Track Lab; BeamLock Monte Carlo slide | — |
| Real-time metrics | all software demos | — |
| Target history trails | Saksham (3:20–4:30); Asteria 3D trajectory line | — |
| Uncertainty visualization | AstraLock-X numeric 1σ + NIS (1:55) | No ellipse or ring seen in sampled frames (the ring exists in the repo screenshot) |
| Actuator status | AstraLock-X commanded vs measured, command composition, "RATE SATURATED" (1:00–2:10); Asteria "settled YES" (4:02) | — |
| Fault injection | TelePAT "Inject fault", dropout start/duration, 20 distractors, seed (1:20, 2:40); BeamLock key L (3:10); ERROR404 loss probability (5:10) | — |
| Explainable failure reasons | FSOC Track Lab trackability text (1:40); Saksham / Asteria PASS/FAIL cards; AstraLock-X narrated failure → identity feature (3:45) | No run-time "why the lock was lost" explanation was seen |
| Live PS-threshold card | Asteria (4:02); Saksham PASS/FAIL (3:20–4:30); ASTRAQ "PS169 acceptance card" (README only) | Easy judge win; watch the FPS / PASS inconsistencies |
| Truth / simulated labelling | AstraLock-X violet "GROUND TRUTH VISIBLE" / "DEBUG ONLY"; TelePAT residual-vs-truth note (3:40); Drishti "SIMULATED" tags | Strong credibility pattern |

---

## 4. Gemini / Perplexity claim verification

| # | Source | Claim | Verdict | Evidence |
|---|---|---|---|---|
| 1 | Gemini | sreechakri-dev = Team Cadets / BeamLock | **CONTRADICTED** | The repo is a CustomTkinter + YOLOv8n app (694 LOC, 7 files, branches main/Enhanced). The BeamLock video shows a different HUD, `main.py --profile ps`, Link Readiness, a Streamlit report. No "Cadets"/"BeamLock" string in any cloned repo. BeamLock's repo is not public or not found |
| 2 | Gemini | sreechakri-dev integrates YOLOv8 and uses naive synthetic jitter | CONFIRMED (for that repo) | detector.py ONNX YOLOv8; disturbances.py is 38 LOC |
| 3 | Gemini | BeamLock has a 4° FOV compliance mode + narrow-FOV physics mode, square beacon, YOLO | **CONFIRMED** | Video 0:20, 0:30 "PS Compliance (26169 table)", 2:10 "Physics (IZN-1 class FOV)", 1:40 "async YOLO + classical fusion" |
| 4 | Gemini | ASTERIA-v6i7 is Asteria's GitHub | **CONTRADICTED** | `users/ASTERIA-v6i7` returns 404. The repo is soham-salunkhe/Asteria (linked in the video description) |
| 5 | Gemini | Asteria uses ThreeJS / React / Python | CONFIRMED | Plus Electron, FastAPI, Express, SQLite, Windows installer |
| 6 | Gemini | Asteria's web supervisor adds severe async latency; metrics smoothed by React/Three.js | **UNVERIFIABLE** (speculative) | It is an Electron desktop app with a Python engine over WebSocket. Displayed latency 52–58 ms (2:20–3:20). No evidence of "smoothing". The real issue is the truth-cued acquisition, which Gemini missed |
| 7 | Gemini | Manishkumar4652 = foundational centroiding scripts, lacks EKF/UKF, no optical physics | PARTIAL | No EKF/UKF, but 7.2k LOC React/Three + Python backend with KF. The more important fact (truth-matched association, main.py:541) was missed |
| 8 | Gemini | FreidaBR / Black-Cat-23 = basic OpenCV bounding boxes | **CONTRADICTED** for Black-Cat-23 | Black-Cat-23/HORIZON has IMM-EKF, NIS, ADRC-ESO, robustness envelope, Monte Carlo, video source, PDF report. FreidaBR/SIH_FSOC: MEDIUM, not inspected deeply |
| 9 | Gemini | No repo implements a Disturbance Observer | CONFIRMED literally | No "DOB". **But** HORIZON implements an ADRC extended-state observer (lumped-disturbance estimation) — same family |
| 10 | Gemini | No repo uses NIS / covariance consistency | **CONTRADICTED** | AstraLock-X NIS chi² gate + `maxMeanNis` + live NIS panel (video 1:55); Atulya `innovation_gate_nis`, NIS/NEES metrics; HORIZON NIS track quality + NIS-adaptive Q; ASTRAQ NIS gate |
| 11 | Gemini | No competitor has IMM | **CONTRADICTED** | AstraLock-X `imm.ts` (CV/CA probabilities on screen); HORIZON `IMMEKFEstimator` |
| 12 | Gemini | Competitors do naive unbounded raster search | PARTIAL | Saksham / ASTRAQ / RADIX spiral; BeamLock FOV-tiled raster; AstraLock-X FOV-derived coverage + Mahalanobis-ordered prior + local RECOVER search; Atulya covariance-fed search |
| 13 | Gemini | AI-CoarseAlign is purely kinematic, no saturation / latency / failure handling | PARTIAL | Video shows loss probability, "Kalman prediction active" on loss, re-acq 0.29 s, processing 120 ms. No saturation or latency modelling seen |
| 14 | Gemini | AstraLock-X: HIL future, "purely a software UI" | CONFIRMED but understated | It has IMM, NIS gating, coded identity, AstraBench and recompute-verify (STRONG) |
| 15 | Gemini | sakshamshaurya6167 video: no evidence of disturbance injection | **CONTRADICTED** | S&P, Poisson, fog, jitter toggled live (4:00–4:30). Covariance: correctly absent |
| 16 | Gemini | No competitor uses CCSDS / SDA | CONFIRMED | 0 hits across 50 repos |
| 17 | Gemini | YOLO 20–50 ms/frame phase lag in competitors | UNVERIFIABLE | Not measured. BeamLock runs YOLO async; ThatKJ's TinyBeaconNet full-step P95 is 1.21 ms (README) |
| 18 | Perplexity | Most SIH26169 repos are thin stubs or private | **CONTRADICTED** | ≥45 public repos; ≥10 substantial (see 1.1) |
| 19 | Perplexity | Teams store YOLO weights under `models/` | CONFIRMED | sreechakri-dev `models/yolov8n.onnx`; HORIZON `yolov8n.pt`; Nareshm03 YOLO11n |
| 20 | Perplexity | "FSOC ALIGNMENT" browser cockpit over a frozen baseline C++ engine exposing PID and truth/error telemetry | **CONFIRMED** = ThatKJ/FSOC (Team IRODOV) | TopBar.tsx "FSOC ALIGNMENT", C++20 core, SIH_MVP_FREEZE.md |
| 21 | Perplexity | Rust PAT simulator driven by one TOML file with attitude jitter | CONFIRMED = ut-issl/… (non-SIH) | It is fine-pointing (FSM / QD / IR cam), not coarse camera PAT |
| 22 | Perplexity | No competitor exposes covariance-based gating or search (gap matrix) | **CONTRADICTED** | See rows 10 and 12 |
| 23 | Perplexity | Student repos stop at a working tracker without statistical qualification | **CONTRADICTED** for top repos | AstraLock-X (pre-registered bench, fingerprints, recompute), Atulya (NIS/NEES, Monte Carlo, paired), ThatKJ (11×5-seed ablation), HORIZON (Monte Carlo, statistical methods doc) |
| 24 | Prior 23-Sep research | Atulya: KF/EKF/UKF/adaptive KF, covariance-shaped search, CW orbit, paired Monte Carlo | CONFIRMED (grep) | filters.py:357 `AngularUKF`, `SearchInput(... covariance ...)`, `physics/cw.py`, `monte_carlo.py`, paired-benchmark test |
| 25 | Prior 23-Sep research | Orbi: event emulator, GBM, envelope, truth fallback | CONFIRMED | `core/event_emulator.py`, `ai/envelope.py` GradientBoostingClassifier, control_loop.py:215 `true_xy` fallback |

---

## 5. Competitor ideas worth learning from (behaviour / system design only)

Each is paired with the metric that would prove it.

1. **Pre-registered benchmark with fairness fingerprints** (AstraLock-X). Declare cases, seeds, arms and success rule on screen *before* running. Refuse a comparison if the physics fingerprint differs between arms. Keep and show losing cases.
   - Proof: identical scenario hash per arm; the losing case listed.
2. **Recompute-and-verify of every stored summary from raw logs** (AstraLock-X 4:20). A one-click credibility demonstration.
   - Proof: zero field differences.
3. **Ablation of a single feature under identical seed** (AstraLock-X identity on/off; ThatKJ tracker on/off; BeamLock classical vs fusion). Report both the gain and the cost (ThatKJ: outliers −99.5 % but coverage −20 pp).
4. **Live PS-threshold card** (Asteria, Saksham, ASTRAQ). Map each PS row (acq ≤2 s, err ≤10 px, loss <5 %, reacq ≤1 s, ≥20 FPS) to live PASS/FAIL/N-A.
   - Lesson from Saksham/Asteria: FPS must be measured end-to-end, and "N/A" must be shown when there was no loss event.
5. **Residual-vs-truth separation for Benchmark-2** (TelePAT). Without a ground-truth CSV, label the error as detector-tracker residual and leave max error UNSCORED. With a CSV (frame,x,y), score true centroid error.
6. **Pre-run trackability / feasibility check** (FSOC Track Lab). Warn before a run that the configuration exceeds slew or SNR limits. Their version is a heuristic calibrated from benchmarks.
   - Upgrade path: derive it from a measured operating envelope.
7. **Visible search geometry** (BeamLock raster tiles, Saksham spiral trail). Judges immediately understand a drawn search footprint. Nobody drew a covariance-bounded region in the frames sampled.
8. **Forced-fault hotkeys and seeded fault schedules** (BeamLock key L; TelePAT dropout start/duration + distractors + seed). Deterministic occlusion/loss for a live demo.
9. **Command composition and actuator-truth panel** (AstraLock-X feed-forward vs feedback, commanded vs measured, RATE SATURATED). Shows *why* the pointing error exists.
10. **Coded / modulated beacon identity against decoys** (AstraLock-X temporal code; Orbi FFT blink lock-on). Measured by false-lock count and retention with/without identity. Relevant only if the PS target can blink; the PS target is a static "beacon spot", so this is an optional or extended mode.
11. **Ground-truth labelling discipline** (AstraLock-X violet "DEBUG ONLY", engineering vs flight-representative view; Drishti "SIMULATED" tags).
12. **Honest PS-mode vs physics-mode split** (BeamLock) — but avoid its failure: never label LOCKED at 50–70 px when the PS spec is 10 px.

---

## 6. What could not be verified, and why

- **Continuous video playback:** Chrome extension not connected. Frames were sampled every 10 s from downloaded copies plus captions; events shorter than 10 s may be missed.
- **Low resolution:** ERROR404, FSOC Track Lab and AI-Vista were 360p only (android client). Small text was partly unreadable, and numbers were cross-checked with captions.
- **Missing videos:** none found for Atulya, Orbi, HORIZON, IRODOV, ASTRAQ or RADIX. Their behaviour is code/README-level only.
- **Missing repos:** BeamLock, ERROR404, TelePAT (fsoc-horizon), BEATLES and Exception in Error have no public repo found. Drishti-Optik → ashwininair489-hue/Drishti-Optik was not inspected.
- **Not run:** no competitor code was executed. Their measured numbers are *their* reports. Keyword counts in 1.2 are indicators; loop connection is claimed only where code or video was read.
- **CMPAIxy5eBE:** assumed to duplicate vfLHF8UfxUY (same title and duration); not watched.
- **Speculative claims:** Gemini's latency, "metrics smoothed" and YOLO phase-lag claims cannot be tested without running the competitors.

**Local artefacts** (scratchpad, not in the project): `vids/*.mp4`, `vids/mos/*.jpg` (timestamped mosaics), `vids/fr/*.png` (crops), `vids/*.txt` (captions), `gh/*` (clones), `feat.tsv` (keyword matrix).

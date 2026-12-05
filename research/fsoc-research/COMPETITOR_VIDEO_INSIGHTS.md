# Competitor Video Insights (SIH26169)

Date 2026-09-29. No ranking. Raw notes with every timestamp, the 25-row claim check, and repo details: [_raw/INDEPENDENT_GITHUB_YT_FINDINGS.md](_raw/INDEPENDENT_GITHUB_YT_FINDINGS.md).

## How the videos were "watched" — read this first

The Chrome extension was **not connected** in this session, so videos were not played in a browser. Instead every public SIH26169 demo found (13 IDs, 12 distinct) was downloaded, a frame was extracted **every 10 s across the full runtime** and inspected (mosaics plus full-resolution crops of panels), and YouTube auto-captions were read where available. Timestamps are ±5 s; an event shorter than 10 s can be missed. Three videos were only available at 360p. No competitor code was run; numbers below are what their screens or documents show, not our measurements.

Evidence strength: **STRONG** = seen in frames or code · **MEDIUM** = README/docs only · **WEAK** = title/description only. Difficulty = effort for OptiTrack to adopt the *idea* (not their code).

## 1. Video-only insights table (PS §4)

| Competitor | Video | What GitHub shows | What the video reveals | Actually demonstrated | Sim / HW | Idea for OptiTrack | PS relevance | Evidence | Difficulty |
|---|---|---|---|---|---|---|---|---|---|
| **BeamLock** (Team Cadets) | [45fdTxhmuLg](https://www.youtube.com/watch?v=45fdTxhmuLg) 4:33 | **No public repo found.** Gemini's attribution to `sreechakri-dev` is wrong — that is a different CustomTkinter + YOLOv8n app | PS-profile vs physics-profile switch (0:20); forced detector blind on key **L** → LOST → **FOV-tiled raster drawn on the world map** → relock (3:10–3:30); matched-seed classical vs AI+fusion slide (4:10). HUD shows **LOCKED at 49–73 px error** in PS mode (0:30–2:00) | Tracking, coasting under stress, forced loss + visible raster reacquisition, mock fine handoff bar | Simulation | Drawn search footprint; forced-fault hotkey; PS-mode/physics-mode honesty — **and never label LOCKED above the PS error spec** | PS-17/19, FN-08 | STRONG | Low |
| **AstraLock-X** (PhotonLock_iitrpr) | [VWE3Dq6RUtM](https://www.youtube.com/watch?v=VWE3Dq6RUtM) 5:04 | `Pranavsingh431/AstraLock-X`: Tauri + React + Rust, IMM (CV/CA), χ² NIS gate, `maxMeanNis` handoff gate, FOV-derived boustrophedon search, truth isolation enforced five ways, CI | Live **IMM model probabilities, 1σ angular uncertainty, NIS 7.89**, command composition (FF vs feedback), RATE SATURATED badge (1:00–1:55); state timeline bar; RECOVER that "searches around the predicted region as uncertainty increases" (1:10–1:30); **AstraBench** with cases, seed and success rule declared before running; keeps losing cases (decoy-hard retention 23.5 %); **"Recompute & verify"** reproduces the stored summary from raw logs (4:20). Own report: coarse acquisition **13.1 s**, bench acquisitions 13–41 s | Blind search → acquire → track → recover → handoff; pre-registered benchmark; log re-verification | Simulation | Pre-registration on screen; one-click recompute-from-raw-logs; command-composition panel; "debug-only" truth labelling | PS-16…20 evidence, technical evaluation | STRONG | Low–Med |
| **Asteria** (Team 8Bit) | [PxkZijjgHVI](https://www.youtube.com/watch?v=PxkZijjgHVI) 5:06 | `soham-salunkhe/Asteria` (Gemini's `ASTERIA-v6i7` does not exist): Electron + React/Three + FastAPI; **simulator slews onto the true target position at start** ("initial ephemeris cue") | Windows installer (0:30–1:20); PID sliders + manual pan/tilt (1:40); multi-target add/select (3:30); MP4 upload (3:50); **live PS compliance card** ACQ/ERR/LOSS/REACQ(N/A)/LOCK/FPS (4:02); CSV/JSON/PDF reports (4:30) | Sim tracking with state badges and event log; MP4 tracking; reports; packaging | Sim + recorded video | Live PS card (OptiTrack has scoped compliance status already — keep it visible); installer as DEL-01 reference | DEL-01, FN-08, B2 | STRONG | Low |
| **Astrionics** (Saksham Shaurya) | [LowBH0IFu-c](https://www.youtube.com/watch?v=LowBH0IFu-c) 5:14 | `sakshamshaurya40-code/…`: detector → CV-KF → PID → spiral; video bypass (unchanged since 23 Sep) | **2000×2000 arena overview with the spiral search trail** (3:20–3:40); presets for 10 % S&P, fog 75 %, ±20 px jitter; PASS/FAIL tags that do show FAIL (retention 90.3 %); FPS **2–9** yet labelled PASS on ms (4:10) | Spiral acquisition, disturbance toggles, threshold tags | Simulation | Arena-scale view of the search; PS-preset buttons for judges | PS-12, 21–25 | STRONG | Low |
| **AI-CoarseAlign** (ERROR404) | [sxrl2kqKSUE](https://www.youtube.com/watch?v=sxrl2kqKSUE) 6:52 (360p) | No repo found | Streamlit, **35° FOV**, errors in **degrees**, **8.3 FPS**, "BEACON LOST — KALMAN PREDICTION ACTIVE" banner (3:50), prediction marker on polar plot | Prediction during loss, parameter sliders | Simulation | Plain-language loss banner (OptiTrack alerts already do this) | PS-19 | STRONG | Low |
| **FSOC Track Lab** (GitFlix) | [aiiQbAGqmq4](https://www.youtube.com/watch?v=aiiQbAGqmq4) 9:22 (360p) | `sandhiyarv2-345/fsoc-track-lab`: web, KF, spiral, S&P/Gauss/Poisson, MP4, `trackabilityAnalysis.ts`. **Own calibration notes: S&P 0.10 → 4 % lock, jitter 20 px → 0 % lock, fog 70 % → 0 %** | PS-field "New Simulation" dialog (0:40–1:50); **pre-run "LIKELY UNTRACKABLE" check with reasons** (1:40); 3-algorithm same-seed benchmark with a composite score (3:10); error-over-time per algorithm (5:30); MP4 at 640×480 (7:30–8:30) | Sim + MP4 tracking; pre-run heuristic feasibility; algorithm comparison | Sim + recorded video | Pre-run feasibility — OptiTrack's T1-D does it **analytically** and checks itself against the campaign | PS-16/23, FN-01 | STRONG | Low |
| **TELE-PAT** (Star Wars) | [1bx9kgemVHk](https://www.youtube.com/watch?v=1bx9kgemVHk) 4:03 | No repo found | Seeded fault schedule: dropout start/duration, 20 distractors, seed 26169 (2:40); pixel-error plot with 10 px limit line; **MP4 scoring with optional ground-truth CSV; "without a CSV, pixel error is the detector-to-tracker residual"; max error UNSCORED** (2:50–3:40); SGP4 constellation (1:20) is off-PS | Sim + MP4 evaluation with honest unscored fields | Sim + recorded video | OptiTrack already separates residual from truth and returns null without labels — keep saying it on screen | B2-03/04 | STRONG | Already exists |
| **Exception in Error** | [YfBGmg_gpk4](https://www.youtube.com/watch?v=YfBGmg_gpk4) 3:33 | Repo unconfirmed | Unity scene; error in degrees computed from scene transforms; image detection not evident | Scene-level pointing | Simulation | — | Low | STRONG (for what is shown) | — |
| **BEATLES** | [U5NsPJoKOsk](https://www.youtube.com/watch?v=U5NsPJoKOsk) 1:27 + keynote | No repo found | "RECURRENT LSTM ONLINE", "AI +5s" predicted crosshair, slew to prediction after loss (0:30–1:10); no comparison against KF coasting | Prediction-driven reacquisition claim | Simulation | Nothing to adopt; a KF-vs-learned-predictor comparison would be the honest version | Low | STRONG (short) | — |
| **Drishti-Optik** | [yT_-iKJ8Puo](https://www.youtube.com/watch?v=yT_-iKJ8Puo) 2:24 | Possible repo not inspected | Marketing web mock; **every value tagged SIMULATED**; AI "deliberately not implemented in v1" | UI only | Web mock | Labelling discipline only | Low | STRONG | — |
| **AI-Vista** (ByteNova) | [vfLHF8UfxUY](https://www.youtube.com/watch?v=vfLHF8UfxUY) 6:11 | `Akhan18/…AI-Vista…`: Python + YOLO + KF | Slides only | Nothing demonstrated | — | — | — | WEAK | — |

**No video found** for Atulya (Doomsday Squad — its DEMO.md says the video is not ready), Orbi (Scintilla), Black-Cat-23/HORIZON, ThatKJ/FSOC (IRODOV), rangala-nithin15/ASTRAQ or Rish-011/RADIX. These are covered at code/README level in [COMPETITOR_FEATURE_GAP_MATRIX.md](COMPETITOR_FEATURE_GAP_MATRIX.md).

## 2. Hidden demo patterns (PS §5) — verified from frames

| Pattern | Seen in (timestamp) | Not seen | What it means for OptiTrack |
|---|---|---|---|
| One-click calibration | — | all 12 (AstraLock-X marks it "FUTURE") | Unclaimed. Only relevant on OptiTrack-HW (`calibrate.py`) |
| Live target acquisition | AstraLock-X 0:20–0:50 (blind); Saksham 3:20–3:40; FSOC Track Lab 2:00; Asteria 2:00 (**truth-cued in code**) | — | Show a *blind* acquisition and say that it is blind |
| Visible state transitions | AstraLock-X timeline bar; BeamLock; Asteria badge + event log; ERROR404 banner | — | OptiTrack has them; add reason codes (T1-B) |
| Visible scan / reacquisition | BeamLock raster tiles 3:10; Saksham spiral trail 3:20 | covariance-bounded region drawn — **nobody** in sampled frames | T1-C ellipse + path is visibly new on screen (AstraLock-X's repo screenshot has an uncertainty ring, so not new in code) |
| Hardware demonstration | — | **0 / 12** | OptiTrack-HW, if brought up with measured evidence, would be the only one |
| Live webcam | — | **0 / 12** | OptiTrack-web already has a live-camera path and real-laser recordings |
| Manual override | AstraLock-X, Asteria (PID sliders), FSOC Track Lab, Drishti | — | Parity; not a differentiator |
| Recovery after obstruction | AstraLock-X, BeamLock, ERROR404, BEATLES | — | Parity; the difference must be *measured* recovery (T1-C, E4) |
| Trajectory prediction shown | ERROR404, BEATLES, AstraLock-X (numeric) | — | OptiTrack shows the prediction ring; parity |
| Confidence gauges | BeamLock, Asteria, FSOC Track Lab, TelePAT, Drishti, AstraLock-X | — | Mostly heuristic scores. OptiTrack's refusal to show an "AI confidence" is a strength; show NIS consistency instead |
| Operator guidance | FSOC Track Lab pre-check; AstraLock-X captions; Drishti | — | T1-D gives guidance with a derivation |
| Side-by-side baseline comparison | AstraBench 3:20–4:30; FSOC Track Lab 3:10; BeamLock slide 4:10 | live split-screen same-seed A/B | T1-E + demo split view |
| Replay of failure scenarios | — | **0 / 12** (AstraLock-X "FUTURE"; HORIZON README only) | OptiTrack has deterministic replay and run history → make it one click (T2-6) |
| Benchmark mode | AstraBench; FSOC Track Lab; BeamLock Monte Carlo slide | — | OptiTrack's Validation Lab + Phase 0 set; extend to a campaign |
| Real-time metrics | all software demos | — | Parity |
| Target history trails | Saksham, Asteria | — | OptiTrack has trails; parity |
| Uncertainty visualisation | AstraLock-X numeric 1σ + NIS (1:55) | ellipse/ring in frames | T1-A ellipse + NIS band |
| Actuator status | AstraLock-X commanded vs measured, command composition, RATE SATURATED; Asteria "settled" | — | OptiTrack records requested/rate-limited/applied — surface it (T2-7) |
| Fault injection | TelePAT seeded schedule; BeamLock key L; ERROR404 slider | — | OptiTrack's failure-injection console; add seeded schedules to the campaign |
| Explainable failure reasons | FSOC Track Lab pre-check text; PASS/FAIL cards; AstraLock-X narrated failure | run-time "why the lock was lost" | Reason codes on every transition (T1-B) — unclaimed |
| Live PS-threshold card | Asteria 4:02; Saksham; ASTRAQ (README) | — | OptiTrack has scoped GUI compliance status (U-02 PASS). Lessons: measure FPS end-to-end, show N/A when no loss occurred |
| Truth / simulated labelling | AstraLock-X "DEBUG ONLY"; TelePAT residual note; Drishti "SIMULATED" | — | OptiTrack already does this; keep it on every screen |

## 3. What looked impressive but carries little technical value

- 3D Earth/satellite/constellation scenes (Asteria, TelePAT, AstraLock-X twin): none of them changes a PS metric. OptiTrack's own mission scene is in the same category — do not extend it.
- Composite "scores" and confidence percentages without a stated derivation (FSOC Track Lab 93.8, Asteria 98.8 %, BeamLock Link Readiness).
- LSTM / CNN labels without a comparison against the classical baseline (BEATLES, ByteNova).

## 4. Specific traps observed — do not repeat them

| Trap | Where | OptiTrack guard |
|---|---|---|
| "LOCKED" at 49–73 px when the PS spec is 10 px | BeamLock 0:30–2:00 | Lock threshold and PS error threshold shown side by side; truth-verified lock (T1-B) |
| FPS 2–9 labelled PASS | Saksham 4:10 | Report core and wall FPS separately; PASS only against ≥ 20 FPS wall |
| Acquisition that starts from a truth cue | Asteria code | Truth boundary in `engine.ts`; say "blind" on screen |
| Acquisition times of 13–41 s with no feasibility statement | AstraLock-X report | T1-D labels whether ≤ 2 s was reachable from that start |
| PS geometry silently replaced (35° or 12°×9° FOV, degrees instead of px) | ERROR404, AstraLock-X docs, Exception in Error | PS profile default 640×480, 4°×3°, errors in px |
| Failure at PS-max disturbance hidden | FSOC Track Lab own notes: jitter 20 px → 0 % lock | Show the jitter floor and the measured result, whatever it is |

## 5. What this changes in the OptiTrack plan

1. **Uncertainty-driven search, NIS gating, IMM, adaptive Q and handoff gates all exist in competitor code** (AstraLock-X, Atulya, HORIZON, ASTRAQ). None of them is a differentiator on its own. The stack's claim is limited to: the measured before/after on the PS disturbance ranges, the identity/adequacy split, the analytic feasibility label, truth-verified lock and held-out real footage.
2. **Unclaimed in all 12 videos:** failure replay, live webcam, physical hardware, calibration, covariance-bounded search region drawn on screen, run-time explanation of *why* a lock was lost. OptiTrack already has the first two in code, and T1-B/C cover the last two.
3. **Adopt two behaviours** (not code) from AstraLock-X into T1-E: declare cases, seeds and success rule on screen before a benchmark; one-click recompute of every summary field from raw logs.

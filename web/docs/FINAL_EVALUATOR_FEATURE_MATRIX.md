# Final evaluator feature matrix — OptiTrack (SIH26169), 2026-09-30

This matrix lists exactly what an evaluator can experience on https://optitrack-red-demo.vercel.app (and, for hardware, on the Mac running the backend).

**STATUS values:**
- **IMPLEMENTED:** in the product and exercised.
- **EXPERIMENTAL:** available, labelled, not promoted.
- **NOT VERIFIED:** built, but not exercised on the named medium.
- **SOURCE-INSPIRED:** adopted from the competitor/design-space review (`docs/COMPETITOR_FEATURE_ACCOUNTING.md`).

**Evidence columns:** ✔ = exercised on that medium, — = not applicable, ✗ = not done.

## Guidance and presentation

| FEATURE | STATUS | USER ENTRY POINT | BACKEND SOURCE | DEMOABLE | MEASURED | SIMULATED | REAL VIDEO | REAL HARDWARE | EVIDENCE |
|---|---|---|---|---|---|---|---|---|---|
| Evaluator landing (what / problem / how / demo entry points) | IMPLEMENTED | `/` | static | ✔ | — | — | — | — | smoke test 2026-09-30 |
| First-run welcome + "what do you want to do" launcher | IMPLEMENTED | `/` (first visit), GUIDE button | Scout welcome (`src/components/companion/Launcher.tsx`) | ✔ | — | — | — | — | Scout checks on production |
| Evaluator guide: 14-step walkthrough, first-session wizard, glossary, troubleshooting | IMPLEMENTED, SOURCE-INSPIRED | `/guide` | `src/lib/guide/content.ts`, `glossary.ts` | ✔ | — | — | — | — | `/guide` loads on production; commands taken from the backend docs |
| Contextual "?" help on technical fields | IMPLEMENTED | every workspace | `src/components/guide/HelpTip.tsx` | ✔ | — | — | — | — | lint/type clean |
| Scout guide character (original, scripted — not an AI chat) + launcher + 3D feature tour + page tours | IMPLEMENTED | first visit on `/`, GUIDE button, "Ask Scout" dock on every page | `src/components/companion/*`, `src/lib/guide/tours.ts` | ✔ | — | — | — | — | 11/11 Scout checks on production (welcome, launcher, tour, dock, Mission Control tour, 375 px) |
| Methodology (current architecture, A–V, Why Darkhorse, traceability, design-space review) | IMPLEMENTED | `/research` | `src/components/methodology/data.ts` (99 labelled claims) | ✔ | — | — | — | — | claim audit in `docs/METHODOLOGY.md` |
| Mission Control visual system (grouped modes, HUD panels, state chips) | IMPLEMENTED (presentation only) | `/dashboard` | `src/components/ui/fx.tsx` | ✔ | — | — | — | — | `docs/MISSION_CONTROL_SNAPSHOT.md`: controls identical |

## SIH benchmark (Benchmark Performance-2)

| FEATURE | STATUS | USER ENTRY POINT | BACKEND SOURCE | DEMOABLE | MEASURED | SIMULATED | REAL VIDEO | REAL HARDWARE | EVIDENCE |
|---|---|---|---|---|---|---|---|---|---|
| MP4 input, PTZ bypassed (select → validate → run → metrics → compliance → report) | IMPLEMENTED | `/benchmark`, Mission Control → MP4 | `tracking.worker.ts` / `BrowserFrameTracker` (existing path) | ✔ | ✔ | — | ✔ | — | `src/lib/benchmark/real-video-results.json` |
| Real beacon test library (3 real phone recordings, REAL_VIDEO / NO_GROUND_TRUTH) | IMPLEMENTED, SOURCE-INSPIRED | `/benchmark` library | `public/benchmark/manifest.json` (SHA-256, transcode provenance) | ✔ | ✔ | — | ✔ | — | run on production: 827/827 and 668/668 frames, reports generated |
| Baseline vs Dark-Horse on the same real video | IMPLEMENTED | `/benchmark` (Run A/B, stored table) | `policy: 'cgt'` of the existing tracker; wrapper bit-identical to baseline | ✔ | ✔ | — | ✔ | — | lock retention 1.5→94.9 %, 0→81.6 %, 10.7→94.7 % |
| PS requirement panel (REQUIREMENT / MEASURED / STATUS / EVIDENCE) | IMPLEMENTED | `/benchmark` step 5 | `src/lib/benchmark/compliance.ts` (text verbatim from `PS26169_COMPLIANCE_MATRIX.json`) | ✔ | ✔ | — | ✔ | — | 37 PASS cells re-verified (`fsoc-benchmark-check.mjs`); PS-17 NOT VERIFIED (no ground truth) |
| One-click report (human summary + technical, every value tagged) | IMPLEMENTED | `/benchmark` step 6 | `BenchmarkLab.tsx` | ✔ | ✔ | — | ✔ | — | Markdown + JSON downloaded in the production test |
| Replay of a benchmark run (IDENTICAL / CONSISTENT / DIFFERENT) | IMPLEMENTED | `/benchmark` REPLAY | stored per-frame traces | ✔ | ✔ | — | ✔ | — | traces in `public/benchmark/*.trace.json` |
| Ground-truth scoring (evaluation only) | IMPLEMENTED; no ground truth available | `/benchmark` (load reference) | existing `ReferenceScorer` | ✔ | ✗ | — | ✗ | — | truth never reaches the tracker |

## Tracking system

| FEATURE | STATUS | USER ENTRY POINT | BACKEND SOURCE | DEMOABLE | MEASURED | SIMULATED | REAL VIDEO | REAL HARDWARE | EVIDENCE |
|---|---|---|---|---|---|---|---|---|---|
| Dark-Horse CGT tracker (physical gate, NIS gate, adaptive R, bounded Q, NIS monitor) | IMPLEMENTED | CGT A/B, Demo, `/benchmark`, Gimbal | `src/sim/*`, `src/backend/darkhorse-runtime.ts`, hw sidecar | ✔ | ✔ | ✔ | ✔ | ✔ (sidecar on the rig) | 48/48 suite; real-video table |
| Estimate-based lock, dwell, posterior retention, warm/cold reacquisition | IMPLEMENTED | CGT A/B, Demo | `stateMachine`, `searchSupervisor.ts` | ✔ | ✔ | ✔ | ✔ | ✔ | demo check: lock 5.53 s, loss 11.23 s, reacq 15.93 s (SIMULATED) |
| Baseline tracker (bit-identical) | IMPLEMENTED | CGT A/B, `/benchmark`, `--tracker baseline` | original code | ✔ | ✔ | ✔ | ✔ | ✔ | 12/12 digests |
| Search: spiral (default) | IMPLEMENTED | CGT A/B, Gimbal | Tier-1 spiral | ✔ | — | ✔ | — | — | Tier-1 campaigns |
| Search: hybrid / lawnmower / auto | EXPERIMENTAL, NOT PROMOTED | `--search`, scenario form | `searchPlanner.ts` | ✔ | — | ✔ | — | — | one feasibility contradiction |
| PS feasibility envelope | IMPLEMENTED | CGT A/B table, Gimbal, Methodology | `src/sim/envelope.ts` | ✔ | — | CALCULATED | — | — | envelope rows per run |
| 60-second Demo (DEMONSTRATION / SIMULATION, seed 1001) | IMPLEMENTED | `/dashboard?mode=demo` | CGT A/B engine | ✔ | — | ✔ | — | — | `demo-script.check.mjs`: 12/12 steps |
| Evidence: campaigns, failures, per-run failure replay | IMPLEMENTED; hosted uses a static export | Mission Control → Evidence | `public/evidence/` from `scripts/fsoc-evidence-export.mjs` | ✔ | — | ✔ | — | — | UI check on production: confirm-v2 loads, stored verification 0 differences, replay IDENTICAL at frame 131; 42 replayable runs bundled |
| Multiple simultaneous beacons | NOT IMPLEMENTED | — | — | ✗ | — | — | — | — | optional in the PS; stated on the Methodology page |

## Hardware in the loop

| FEATURE | STATUS | USER ENTRY POINT | BACKEND SOURCE | DEMOABLE | MEASURED | SIMULATED | REAL VIDEO | REAL HARDWARE | EVIDENCE |
|---|---|---|---|---|---|---|---|---|---|
| Phone USB camera (scrcpy over adb) | IMPLEMENTED | `demo_phone.py`, Gimbal tab | `camera/scrcpy.py` | ✔ | ✔ | — | — | ✔ | 30 fps at 640×480 / 1280×720 / 1920×1080, about 115 ms, 0 dropped |
| Phone as a browser webcam (UVC) | NOT VERIFIED | Real Camera tab | phone USB "Webcam" mode | ✗ | ✗ | — | — | ✗ | phone never switched to webcam mode |
| Phone browser camera on the website | IMPLEMENTED | Real Camera tab on the phone | `HostedTrackingWorkspace.tsx` (rear camera) | ✔ | ✔ | — | — | ✔ (phone) | rear camera opened by Chrome on the phone (camera 0), tracker ran |
| Web Gimbal console (original + tracked, console panels and buttons) | IMPLEMENTED | Mission Control → Gimbal (ESP32) | `demo_phone.py --web` / `web_bridge.py` | ✔ | ✔ | ✔ (mock) | — | PARTIAL | connect / TRACK / E-STOP verified with the mock; real session started and reported REAL_HARDWARE; **real servos driven from the web: NOT VERIFIED** |
| Startup assistant + system health strip | IMPLEMENTED, SOURCE-INSPIRED | Gimbal tab | `src/lib/guide/hardwareStatus.ts` | ✔ | — | — | — | NOT VERIFIED from the web | `hardwareStatus.check.mjs` |
| Cardboard gimbal control (limits, slew, HOLD on loss, SAFE_STOP, E-STOP) | IMPLEMENTED | console / Gimbal tab | `serial_protocol/cardboard.py`, `pipeline.py` | ✔ | ✔ | — | — | ✔ | `cardboard_test.py`; pan range −19.8…+19.5° (camera-measured) |
| Calibration + compensation (tilt gain 0.876, backlash 2.08, 18.95 px/real °) | IMPLEMENTED | `cardboard_calibrate.py`, `--profile cardboard` | profile `cardboard` | ✔ | ✔ | — | — | ✔ | tilt pointing 1.45 → 0.78° RMS (measured twice) |
| Closed-loop tracking on the real rig | PARTIAL | `demo_phone.py --mode real` | pipeline + Dark-Horse sidecar | ✔ | ✔ | — | — | ✔ | first session: 76 % at end stops, moving-target median 4.8°, 1 lock — not a controlled benchmark |
| 3D-printed gimbal + Codex firmware | NOT VERIFIED (software only) | `--protocol codex` | `serial_protocol/actuators.py` | mock only | — | ✔ (mock firmware core) | — | ✗ | rig not built |

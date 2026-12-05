# FINAL PRODUCTIZATION REPORT

**Product:** OptiTrack — Darkhorse optical coarse-pointing and tracking system (SIH26169). **Date:** 2026-09-30.

## Status summary

| Item | Status |
|---|---|
| **PRODUCTION URL** | https://optitrack-red-demo.vercel.app |
| **DEPLOYMENT** | `optitrack-red-demo-l4pikdw7c-garv-saarthi.vercel.app` (production, web commit `d9048cb`); pre-pass snapshot `iekldumym` / tag `pre-productization-20260930` |
| **BUILD** | PASS: `next build --webpack` with `NEXT_PUBLIC_FSOC_HOSTED=1`, typecheck 0 errors, lint clean on every new/changed file |
| **TESTS** | 48/48 Darkhorse · 18/18 PS · 5/5 benchmark · 9/9 Darkhorse UI (production) · 25/25 smoke (production) · 11/11 Scout (production) · demo 12/12 steps · hardware-status + tour checks pass · Python 212 passed / 2 skipped |
| **REAL PHONE CAMERA** | PASS (measured over USB/scrcpy: 30 fps at 640×480 / 1280×720 / 1920×1080, about 115 ms, 0 dropped; the phone's own browser opened the rear camera on the site) |
| **REAL BEACON VIDEO A** (steady beacon, matte wall) | PASS: 827/827 frames analysed in Chrome on the production site; report generated |
| **REAL BEACON VIDEO B** (intermittent beacon, tiled wall) | PASS: 668/668 frames analysed on production; report generated |
| **DARKHORSE** | PASS: 48/48 suite; on the same real frames lock retention went 1.5→94.9 %, 0→81.6 % and 10.7→94.7 % |
| **SEARCH** | spiral = DEFAULT; hybrid / lawnmower / auto = EXPERIMENTAL, NOT PROMOTED |
| **FEASIBILITY** | PARTIAL: analytic envelope and PS requirement panels are live. PS-17 (tracking error) is NOT VERIFIED on real video (no ground truth). On the hosted site the CGT A/B envelope uses evaluator thresholds, because `envelopeFor` needs node-only modules. |
| **EVIDENCE** | PASS on the hosted site via a static export: 4 campaigns, full summaries and failure tables, 42 replayable failure runs. Recompute needs the local backend; the stored verification is shown. |
| **REPLAY** | PASS: benchmark re-run (IDENTICAL / CONSISTENT / DIFFERENT), campaign failure replay for bundled runs, hardware `replay_tracker.py` |
| **PHONE USB** | PASS (hardware backend) |
| **GIMBAL** | PARTIAL: web console verified with the MOCK ESP32 (connect, TRACK, E-STOP); a REAL session was started and reported REAL_HARDWARE; **real servos driven from the web page: NOT VERIFIED**. Cardboard rig motion is MEASURED from the console and scripts. |

## What changed

**New pages and experiences** (nothing removed):
- **Landing (`/`)**: an evaluator block (what / problem / how / what to demo) with entry points. It also runs Scout's first-visit welcome and a "what do you want to do?" launcher, plus a spotlight tour of the 3D scene.
- **Scout**: an original guide character (not Luffy; no Luffy assets existed, and Luffy is copyrighted).
  - It is a scripted guide, not an AI chat, and says so.
  - An "Ask Scout" dock appears on every page.
  - It offers page tours for Mission, Mission Control, Benchmark, Methodology and the guide, plus glossary search and troubleshooting.
- **`/guide`**: a 14-step evaluator walkthrough (what / why / measured), a first-session wizard for four sources, how to read the screen, the SIH benchmark, evidence, the glossary, and troubleshooting with copyable commands.
- **`/benchmark`** (PS Benchmark Lab, Benchmark Performance-2 flow):
  - The flow: select an MP4 → validate the metadata → run (PTZ bypassed; the existing tracker path) → metrics → PS compliance → report.
  - A library of three real phone recordings, with RUN / REPLAY / COMPARE / JSON / CSV.
  - A Baseline vs Dark-Horse A/B on the same frames.
  - Controls for recording a demo: play, pause, step frame, reset, restart, hide controls.
- **Methodology (`/research`)**: rewritten around the current implementation.
  - One animated, interactive architecture diagram, methods A–V, and a "Why Darkhorse?" section.
  - Research → implementation traceability and a design-space review with no rankings.
  - Limitations, and **99 claims, each labelled** MEASURED / CALCULATED / SIMULATED / SOURCE-REPORTED / UNKNOWN.
- **Mission Control**: features identical (control-by-control snapshot in `docs/MISSION_CONTROL_SNAPSHOT.md`).
  - Visual: HUD panels, animated mode bar and navbar, state chips, instrument tables, HUD frames around camera views.
  - Added: a Darkhorse state card, an evaluator-facing feasibility table (REQUIREMENT / MEASURED / STATUS / EVIDENCE), the **Demo** mode (DEMONSTRATION / SIMULATION, 12 captioned steps), a PS Benchmark link, the Gimbal startup assistant and a system-health strip.
- **Hosted fixes**: the rear camera is chosen by default on phones; Evidence works on Vercel through a static export; the hosted build makes no local-network request except from the Gimbal tab, and only after Connect.

## Truth table

| Category | Capabilities |
|---|---|
| **MEASURED ON REAL HARDWARE** | phone USB camera timing; cardboard gimbal direction, range (−19.8…+19.5° pan), hold/stop, slew; tilt calibration (gain 0.876, backlash 2.08 servo °, 18.95 px/real °) and compensated tilt pointing (1.45 → 0.78° RMS); first closed-loop session (76 % at end stops, moving-target median 4.8°, 1 lock) |
| **MEASURED ON REAL PHONE VIDEO** | three recordings: detection, acquisition, loss events, reacquisition, lock retention, processing rate — Baseline and Dark-Horse on identical frames |
| **VERIFIED ON REAL RECORDED DATA** | benchmark replay traces; PASS cells re-verified by `scripts/fsoc-benchmark-check.mjs` (37 cells) |
| **SIMULATED** | CGT A/B, Demo, Simulation mode, the Tier-1 and search campaigns (Evidence) |
| **CALCULATED** | PS feasibility envelope; the chi-square gates |
| **SOURCE-REPORTED** | PS requirement text (verbatim from the preserved PS source); competitor observations (`docs/COMPETITOR_FEATURE_ACCOUNTING.md`) |
| **EXPERIMENTAL** | hybrid / lawnmower / auto search |
| **NOT VERIFIED** | tracking error against ground truth (no labelled footage); UVC webcam mode; real servos driven from the web Gimbal tab; the 3D-printed gimbal with the Codex firmware (not built); the optional companion reacting to live states (Scout is a guide only); multiple simultaneous beacons (not implemented) |

## Build and tests (final run, 2026-09-30)

| Check | Result | Where |
|---|---|---|
| Production build (`next build --webpack`, hosted flag) | PASS, all 10 routes | local, then Vercel |
| TypeScript (`tsc --noEmit`) | 0 errors | local |
| ESLint, all new/changed files | clean | local |
| Darkhorse suite (`fsoc-darkhorse-check.mjs`) | 48/48 | local |
| PS checks (`fsoc-ps-check.mjs`) | 18/18 | local |
| Benchmark evidence check (`fsoc-benchmark-check.mjs`) | 5/5 (37 PASS cells re-verified) | local |
| Demo script check | 12/12 steps in order | local |
| Hardware status + tour engine checks | pass | local |
| **Darkhorse UI check** (`fsoc-darkhorse-ui-check.mjs`) | **9/9 on production**: A/B, search A/B, Evidence confirm-v2, stored verification (3380 raw logs, 0 differences), failure replay IDENTICAL at frame 131, no page errors | production |
| **Smoke test**: 5 routes, 7 Mission Control modes, every internal link, phone width | **25/25 on production** | production |
| **Scout**: first-visit welcome, launcher, 3D tour, Esc, second visit, dock, Mission Control tour, 375 px | **11/11 on production** | production |
| **Real beacon video A** (steady beacon) | 827/827 frames, Dark-Horse, report downloaded, no errors | production |
| **Real beacon video B** (intermittent beacon) | 668/668 frames, Dark-Horse, report downloaded, no errors | production |
| Python hardware backend suite | 212 passed, 2 skipped (live-camera opt-ins); backend unchanged by this pass | local |

### Defects found and fixed during the smoke tests

1. **Evidence was empty on the hosted site.** It depended on a local backend. Fixed with a static export; the hosted build makes no local-network request.
2. **Two Scout SVG animations wrote `undefined` attributes, logging a console error on every page.** Fixed by using transform and CSS animation instead.
3. **`.vercelignore` kept the bundled replay files off Vercel.** The bare `runs` pattern matched `public/evidence/*/runs`. Fixed by anchoring the patterns to the root.
4. **A corrupted webpack cache broke the build.** Fixed with a clean rebuild.
5. **Production had been promoted without the hosted flag earlier today.** Fixed by deploying with `--build-env NEXT_PUBLIC_FSOC_HOSTED=1`.

### Not changed, by design

- Mission Control features, controls, shortcuts and safety logic (see `docs/MISSION_CONTROL_SNAPSHOT.md`).
- The trackers, the Darkhorse runtime, the ESP32 firmware, CAD, and the sealed held-out recordings.

## Final documents

- `FINAL_PRODUCTIZATION_REPORT.md` (this file)
- `docs/FINAL_EVALUATOR_FEATURE_MATRIX.md`
- `docs/COMPETITOR_FEATURE_ACCOUNTING.md`
- `docs/METHODOLOGY.md` (with the claim audit)
- `docs/HOW_TO_USE_OPTITRACK.md`, `docs/EVALUATOR_WALKTHROUGH.md`, `docs/CAMERA_SETUP.md`, `docs/REAL_HARDWARE.md`, `docs/BENCHMARK_MODE.md`, `docs/EVIDENCE_GUIDE.md`, `docs/TROUBLESHOOTING.md`
- `docs/PRESERVATION_SNAPSHOT.md`, `docs/MISSION_CONTROL_SNAPSHOT.md`

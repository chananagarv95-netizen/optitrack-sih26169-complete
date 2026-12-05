# OptiTrack — current-state engineering handoff (2026-10-01)

**Scope:** SIH 2026, problem statement **SIH26169**: optical coarse alignment / coarse pointing for mobile free-space optical communication.

**State:** this document describes the system as it stands at the end of 2026-09-30. Every number is copied from a stored artefact or a command output, and its source is named.

**What this document is not:**
- Not a marketing summary.
- No functionality, visuals, CAD or firmware were changed to produce it.

**Labels used throughout:**

| Label | Meaning |
|---|---|
| **MEASURED** | Observed on real hardware or a real recording. |
| **SIMULATED** | Produced by the simulation engine. |
| **CALCULATED** | Analytic result. |
| **EXPERIMENTAL** | Available, not promoted. |
| **UNVERIFIED** | Built, but not exercised on the stated medium. |

---

## 1. Git branches, commits and tags

There are two working repositories. Both are copies; the originals were never edited.

### Web app — `~/SIH-Optical-Tracking-Phase1/DARKHORSE-TIER1-IMPL/optitrack-web`

**Branch:** `darkhorse/runtime-bridge`.

**Tag:** `pre-productization-20260930` = commit `b3b371e`, the state before the final productization pass.

**Latest commits, newest first:**

| Commit | Content |
|---|---|
| `c567766` | Final productization report and evaluator matrix |
| `d9048cb` | `.vercelignore`: root-anchor `runs`/`datasets`/`docs` so `public/evidence/*/runs` deploys |
| `5ea2430` | Visual + guide pass (Scout, console presentation, animated Methodology, hosted static evidence) |
| `29f1096` | Productization pass (/guide, /benchmark, Methodology rewrite, Mission Control polish, Demo, Gimbal assistant) |
| `b3b371e` | Gimbal (ESP32) dashboard tab (= the pre-productization tag) |
| `7b7240d` | Live camera prefers the rear camera |
| `d64cd57` | `.vercelignore` excludes docs/ |
| `b110a7d` | Darkhorse runtime `fixed_camera`; suite 48/48 |
| `cdedf3b` | Darkhorse runtime + JSON-lines sidecar for the hardware loop |
| `6f295c3` | SearchSupervisor extracted from TrackingEngine |
| `3f52e0f` | T1-C+ search planner report/results |

**Untracked, on purpose:** `docs/darkhorse-search/campaign/` (378 MB), `docs/darkhorse-search/checks/regression/runs/`, `docs/darkhorse-tier1/campaign/` (196 MB) and `docs/darkhorse-tier1/dev-tuning/`. These are campaign run artefacts.

### Hardware backend (Python) — `~/SIH-Optical-Tracking-Phase1/OPTITRACK-REAL-CAMERA-IMPL/software`

**Branch:** `main`.

**Tag:** `pre-productization-20260930` = `6ccf652` (HEAD; the backend was not changed by the productization pass).

**Latest commits, newest first:**

| Commit | Content |
|---|---|
| `6ccf652` | Work summary doc |
| `35d4941` | `pan_range_test.py`: camera-measured pan range |
| `6c105c9` | `tracking_report.py` + first web-console real-rig session measured |
| `09cd235` | Web gimbal console doc |
| `d01c502` | `demo_phone.py --web` + `web_bridge.py` |
| `90aa95a` | Cardboard rig calibrated against the phone accelerometer |
| `fb0432f` | Gain + backlash compensation in the cardboard adapter, `cardboard_calibrate.py` |
| `5c0805a` | `cardboard_test.py`, `phone_level.py`, pan sign −1, firmware sweep rate, HOLD on dropout |
| `d3d0a3b` | ESP32 port recovery, tilt direction verified, host-rate slew |
| `df249a9` | scrcpy integer-fps fix, `--start-pose` |
| `810166e` | Capture timestamps as exposure times |
| `ccf44fa` | Phone camera subsystem |
| `eaa3f05` | Cardboard actuator adapter |
| `9006902` | `demo_phone.py` |
| `5f927ab` | Baseline: copy of `SOFTWARE-FINAL-SOFTWAREONLY` |

### Other preserved references (not modified)

- `OPTITRACK_DARKHORSE_TIER1_RELEASE.zip`
- `OPTITRACK_DARKHORSE_SEARCH_PLANNER_RELEASE.zip` (planner **NOT PROMOTED**)
- `SOFTWARE-CODEX/ESP32-Control/` (authoritative Codex firmware + protocol)
- `FINAL-DESIGN-2*` (CAD)
- `docs/PRESERVATION_SNAPSHOT.md` in the web repo

## 2. Production

| Item | Value |
|---|---|
| **URL** | https://optitrack-red-demo.vercel.app |
| **Current production deployment** | `optitrack-red-demo-l4pikdw7c-garv-saarthi.vercel.app` (Vercel project `optitrack-red-demo`, team `garv-saarthi`) |
| **Pre-pass production deployment** (restore point) | `optitrack-red-demo-iekldumym-garv-saarthi.vercel.app` |
| **Build flag** | `NEXT_PUBLIC_FSOC_HOSTED=1` must be present at **build** time (see below). |
| **Production env var** (encrypted) | `FSOC_CLOUD_STATE_KEY` (used by `/api/cloud/track`). |

On the build flag: `vercel.json` sets it, but `vercel promote` once rebuilt without it, and the site rendered the local-backend UI. Always deploy with:

```sh
vercel deploy --prod --yes --build-env NEXT_PUBLIC_FSOC_HOSTED=1 --env NEXT_PUBLIC_FSOC_HOSTED=1
```

## 3. Local development and start commands

### Web app

```sh
cd ~/SIH-Optical-Tracking-Phase1/DARKHORSE-TIER1-IMPL/optitrack-web
```

**Hosted-mode dev server** (what Vercel serves):
```sh
NEXT_PUBLIC_FSOC_HOSTED=1 node node_modules/next/dist/bin/next dev --webpack --hostname 127.0.0.1 --port 3017
```

**Production build + local serve:**
```sh
NEXT_PUBLIC_FSOC_HOSTED=1 node node_modules/next/dist/bin/next build --webpack
NEXT_PUBLIC_FSOC_HOSTED=1 node node_modules/next/dist/bin/next start -H 127.0.0.1 -p 3017
```
If the build fails with webpack `WasmHash … reading 'length'`, the cache is corrupt: `rm -rf .next` and rebuild. This was observed on 2026-09-30.

**Non-hosted (local Mission Control with the local Fastify backend):**
```sh
npm run backend      # = tsc -p tsconfig.backend.json && node .backend/backend/server.js   (port 4010)
node node_modules/next/dist/bin/next dev --webpack --hostname 127.0.0.1 --port 3017   # without the hosted flag
```

**Node:** v24.13.1. **Framework:** next 16.2.9 (has breaking changes vs common knowledge; see `AGENTS.md` and `node_modules/next/dist/docs/`), react 19.2.4, three ^0.184.0, framer-motion ^12.

### Hardware backend (Python 3.13 venv)

```sh
cd ~/SIH-Optical-Tracking-Phase1/OPTITRACK-REAL-CAMERA-IMPL/software
.venv/bin/python …        # always use the venv
```

**External tools:** `adb` (Android platform tools), `ffmpeg`, Node, and the scrcpy server jar used by `camera/scrcpy.py`. See `docs/REAL_PHONE_SETUP.md`.

## 4. Architecture

```
            ┌──────────────── WEB (Vercel, Next.js) ────────────────┐
 browser ── │ / landing + Scout · /dashboard Mission Control · /benchmark · /guide · /research · /fsoc-lab │
            │ in-browser trackers (worker) · static evidence (public/evidence) · real videos (public/benchmark) │
            └───────────────┬────────────────────────────────────────┘
                            │ Gimbal tab only: http://127.0.0.1:8765 (local link, per-run key)
 ┌──────────────── MAC: Python hardware backend (demo_phone.py) ─────────────────┐
 │ phone camera (adb/scrcpy) → FramePacket → detector → tracker (baseline | Darkhorse via Node sidecar)       │
 │ → controller → actuator adapter (codex | cardboard | mock) → serial → ESP32 → pan/tilt servos              │
 │ evidence (runs/…) · web_bridge.py (MJPEG + status + actions)                                               │
 └────────────────────────────────────────────────────────────────────────────────────────────────────────────┘
```

### Frontend (`optitrack-web/src`)

- **`app/`:** routes (section 5) and `layout.tsx` (mounts `ScoutDock`).
- **`components/mission/`:** Mission Control workspaces.
  - `HostedTrackingWorkspace` (hosted Real Camera / MP4)
  - `GimbalBridgeWorkspace` (rig console)
  - `DarkHorseABWorkspace` (paired simulation A/B)
  - `DarkHorseEvidenceWorkspace`
  - `DarkhorseStateCard`
  - `LiveBackendConsole`, `LiveCameraWorkspace` (non-hosted)
  - panels
- **`components/benchmark/`:** Benchmark Lab (`BenchmarkLab`, `BenchmarkRunner`, `BenchmarkPanels`).
- **`components/demo/DemoWorkspace.tsx`:** 60-second demo on the A/B engine.
- **`components/companion/`:** Scout guide.
  - `Scout.tsx`
  - `tour.tsx` + `tourMath.ts`
  - `ScoutDock.tsx`
  - `Launcher.tsx`
- **`components/guide/`:** guide UI, including `HelpTip`, `CopyCommand` and `FirstSessionWizard`.
- **`components/methodology/`:** Methodology page.
  - `data.ts`: all content, with 99 labelled claims
  - `ArchitectureDiagram.tsx`
  - `interactive.tsx`
  - `parts.tsx`
  - `gen-md.mjs`: regenerates `docs/METHODOLOGY.md`
- **`components/three/`:** the imperative Three.js engine (`CodexSceneMount` + engine). Never replace it.
- **`components/ui/`:**
  - `controls.tsx`: buttons
  - `fx.tsx`: HUD visual kit
- **`lib/fsoc-scout/`:** video and camera analysis.
  - `video-tracker.ts`, `browser-frame-tracker.ts`, `tracking.worker.ts`
  - `video-decoder.ts`, `frame-source.ts`
  - `metrics.ts`, `reference-scoring.ts`, `ps-compliance.ts`
  - `cloud-tracker.ts`
- **`lib/benchmark/`:**
  - `analysis.ts`, `compliance.ts`
  - `policy-frame-tracker.ts`: wraps the tracker with `policy: 'cgt'`; set to baseline it is checked bit-identical to baseline
  - `cgt.worker.ts`
  - `real-video-results.json`
- **`lib/guide/`:**
  - `glossary.ts`, `content.ts`
  - `tours.ts`
  - `hardwareStatus.ts`

### Backend (TypeScript, `src/backend`, compiled to `.backend/` by `npm run backend:build`)

- **`server.ts`:** Fastify server on 127.0.0.1:4010, used only in non-hosted mode.
- **`darkhorse.ts`:** campaign engine; also run packing, evaluation and `envelopeFor`. It uses `node:crypto` and `node:zlib`, so it cannot run in the browser.
- **`darkhorse-routes.ts`:** `/api/darkhorse/*`:
  - `GET campaigns`
  - `GET :name/summary`
  - `GET :name/failures`
  - `GET :name/runs/:id`
  - `POST :name/verify`
  - `POST envelope`
- **`darkhorse-runtime.ts` + `darkhorse-sidecar.ts`:** the Darkhorse runtime for an external real-time loop (JSON-lines ops: `init` / `step` / `reset` / `ping`). Compiled and vendored into the Python backend.
- **Other modules:** `worker.ts`, `manager.ts`, `sim-run.ts`, `verifier.ts`, `search-feasibility.ts`, `ml-shadow.ts`, `fingerprint.ts`, `reference-contract.ts`.

### Simulation / estimation core (`src/sim`)

- **Pipeline modules:** `engine.ts` (TrackingEngine), `estimator.ts`, `stateMachine.ts`, `searchSupervisor.ts`, `searchPlanner.ts`, `envelope.ts`, `detector.ts`, `perception.ts`, `controller.ts`, `actuator.ts`.
- **Scenario modules:** `scene.ts`, `target.ts`, `disturbances.ts`.
- **Shared:** `reasons.ts`, `config.ts`, `metrics.ts`.

### Python bridge (`web_bridge.py`)

- **Server:** stdlib HTTP server on **127.0.0.1 only**, port 8765 by default.
- **Started by:** `demo_phone.py --web`.
- **Endpoints:**

| Endpoint | Purpose |
|---|---|
| `GET /health` | Unkeyed; lets the page find the link. |
| `GET /status?t=KEY` | Status JSON. |
| `GET /stream/{original,tracked}.mjpg?t=KEY` | MJPEG streams. |
| `GET /frame/{original,tracked}.jpg?t=KEY` | Single frames. |
| `POST /action?t=KEY {"action": …}` | One of the 9 console actions: CALIBRATE, TEST, TRACK, HOLD, ESTOP, TOGGLE_TRACKER, CYCLE_SEARCH, HOME, RESET. |

- **Access rules:**
  - A per-run key is required.
  - A request carrying an `Origin` must come from `https://optitrack-red-demo(-<id>-garv-saarthi)?.vercel.app` or `http://localhost|127.0.0.1(:port)`.
- **Publishing:** at most 15 fps.
- **Watchdog:** with `--web --no-display`, the backend **HOLDs** if the page stops polling for 3 s while TRACKING.

### Tracker

**Two modes.** `--tracker baseline|darkhorse` in `demo_phone.py`; `tracker.mode` in `config/default.json` (default `baseline` for `simulate.py` / the pipeline).

**Baseline:** `tracker/state_machine.py`. Singer-model Kalman filter, physical gate, 7-state machine, hold-on-loss. **Bit-identical** to the original release: 12/12 simulation digests (`tests/test_darkhorse_integration.py`).

**Darkhorse:**
- `tracker/darkhorse.py` drives the Node sidecar, which runs `vendor/darkhorse_runtime/`: the compiled Tier-1 TypeScript, SHA-pinned in `MANIFEST.json`, `runtime_sha256 d337b9a9…`.
- **States:** SEARCH / ACQUIRE / TRACK / DEGRADED / LOST / REACQUIRE / SAFE_STOP.
- **Units:** pixel-equivalent, k = px_per_deg × 0.006253° per axis.
- **Failure handling:** a sidecar failure (reply timeout `darkhorse.reply_timeout_s` 0.25 s, or an error) latches **SAFE_STOP**, and the servos hold.

### CGT (Consistency-Governed Tracking = Darkhorse)

Physical plausibility gate → joint NIS gate (χ²₂ 0.999) → adaptive R̂ (whiteness-gated) → bounded Q → NIS consistency monitor → time-based estimate lock → posterior retention (DEGRADED coast up to 2.6 s) → warm / cold reacquisition.

**Real hardware default:** `darkhorse.coast_motion = false`. During DEGRADED the servos HOLD while the estimate coasts internally. This was added after a hand-held laser drove the coasting prediction into the end stops (run `phone-20260930-034137`).

### Search

| Mode | Status |
|---|---|
| `spiral` | **DEFAULT** (Tier-1) |
| `hybrid` | EXPERIMENTAL / NOT PROMOTED |
| `lawnmower` | EXPERIMENTAL / NOT PROMOTED |
| `auto` | EXPERIMENTAL / NOT PROMOTED |
| `hold` | No search motion |

- **Shared code:** `src/sim/searchSupervisor.ts`, used by both the web engine and the hardware runtime.
- **`auto` rule:** hybrid if the boresight range is larger than one lane pitch on some axis, else spiral.
- **Default in demos and tests:** every real-rig session in this pass used `--search hold`.

### Controller (Python `tracker/controller.py`)

- **Law:** `cmd += kp·(aim − cmd)` plus `kv·velocity·dt`.
- **Limits:** deadband, `max_step_deg`, `max_rate_deg_s`.

| Setting | Default (`config/default.json`) | Profile `cardboard` override |
|---|---|---|
| `kp` | 0.6 | — |
| `kv` | 0.3 | — |
| `deadband_deg` | 0.3 | **0.5** |
| `max_step_deg` | 6.0 | — |
| `max_rate_deg_s` | 120 | — |
| `command_rate_hz` | 15 | — |
| `loop_rate_hz` | 30 | — |

- **Aim-ahead:** `tracker.lead_fraction = 0.0` (disabled).
- **Firmware adoption:** at start the pipeline intersects the host soft limits with the firmware limits and caps the rate (`pipeline._adopt_firmware`).

### ESP32 protocol

See section 16.

### Evidence, benchmark and recordings

See sections 8 and 18.
- **Real recordings:** `public/benchmark/*.mp4`.
- **Sealed held-out recordings:** `datasets/sealed-heldout/real_0009..0011`. **Never opened** by this work.
- **Dataset development files:** `datasets/media/real_0002..0008.mp4` are symlinks to `/Volumes/RecoveryUSB`. That drive is **not mounted**, so they cannot be opened on this Mac.

## 5. Production pages

| Route | What it does |
|---|---|
| `/` | Landing: 3D mission scene (imperative engine), evaluator block (what / problem / how / demo) with entry buttons. First visit: Scout welcome + "What do you want to do?" launcher (7 cards). Spotlight tour of the 3D scene (flies the camera via `setPerspective`). |
| `/dashboard` | Mission Control. Mode bar groups — **LIVE**: Real Camera (hosted: browser camera → on-device or Vercel-server tracker), Gimbal (ESP32) (connects to the local Python link). **RECORDED**: MP4 (hosted: browser decode → worker tracker), PS Benchmark ↗. **SIMULATION**: Simulation (in-tab engine), CGT A/B (paired baseline vs CGT, same seed, occlusion / jitter controls, Darkhorse state card, PS feasibility table), Demo (deterministic 12-step captioned demo, seed 1001). **EVIDENCE**: campaigns, failures, failure replay (hosted: static export). `?mode=<id>` and `#gimbal&bridge=…&key=…` select tabs. |
| `/benchmark` | PS Benchmark Lab (Benchmark Performance-2): select MP4 (library or upload) → validate metadata (fps vs 30, frames, duration, rotation, SHA-256) → run (frame-exact seek, one frame in flight) → metrics → PS compliance → report (Markdown + JSON) + per-frame CSV. Library of 3 real recordings with RUN / REPLAY / COMPARE / JSON / CSV. Run-A/B (Baseline → Dark-Horse). Optional ground-truth reference (evaluation only). Default tracker on this page: Dark-Horse CGT. |
| `/guide` | Evaluator guide: what it does, hardware (live software / real hardware / simulation), modes, first-session wizard, how to read the screen, SIH benchmark, evidence, 14-step walkthrough, glossary, troubleshooting with copyable commands. |
| `/research` | Methodology (nav label "Methodology"): problem, animated interactive architecture diagram, methods A–V, Why Darkhorse, traceability (8 features), design-space review, benchmarking, limitations; 99 labelled claims. |
| `/fsoc-lab` | "FSOC backend demo" page calling `/api/fsoc/scout`. **Not covered by this pass's smoke tests (UNVERIFIED on production)**; the video path requires ffmpeg on the server. |
| `/api/cloud/track` | GET: service description. POST: one frame to the server-side tracker (same-origin only, ≤ 1.4 MB). Used by Real Camera / MP4 "Vercel server" processing. |
| `/api/fsoc/scout` | Existing engine adapter: simulation / video (MP4, needs ffmpeg + ffprobe) / benchmark / references / reports; in-memory runs. |

## 6. Verified, and how

| Item | How it was verified | Medium |
|---|---|---|
| Hosted site renders hosted mode | Rendered HTML contains "Start my camera" and "Rear camera (phone)" and no "Find cameras" (curl + headless Chrome) | production |
| Every route, all 7 Mission Control modes, every internal link, no critical console errors, no 375 px overflow on `/`, `/guide`, `/research` | `smoke.mjs` (playwright-core driving installed Chrome), 25/25 | production |
| Scout | First-visit greeting, launcher, landing tour (modal dialog), Esc closes, no forced welcome on second visit, dock on `/dashboard`, Mission Control page tour, 375 px — `scout.mjs` 11/11 | production |
| Darkhorse UI | `scripts/fsoc-darkhorse-ui-check.mjs` 9/9: A/B canvases, reason codes, derived PS feasibility table, search A/B, Evidence loads `confirm-v2`, stored verification "3380 raw logs, 0 differences", failure replay IDENTICAL at frame 131, no page errors | production |
| Real recordings A and B on the live site | `bench.mjs`: 827/827 and 668/668 frames analysed in Chrome, Dark-Horse, report downloaded, no errors | production (deployment `l4pikdw7c`) |
| Real recordings, measured results | `scripts/fsoc-benchmark-run.mjs` (Node, every frame through `BrowserFrameTracker`); `scripts/fsoc-benchmark-check.mjs` 5/5 | local |
| Baseline wrapper equivalence | Policy wrapper set to baseline reproduces Baseline's trace bit-for-bit (benchmark run script) | local |
| Phone rear camera in the phone's browser | `dumpsys media.camera` showed `com.android.chrome` holding camera 0; phone screenshot showed live image + tracker running | real phone |
| Web Gimbal console | Mock backend: connect, both MJPEG streams (1280×720 / 960×540), TRACK → TRACKING, `x` → E-STOP, no console errors — on localhost and on the public site with local-network permission granted (headless Chrome) | mock ESP32 |
| Web link real session | `demo_phone.py --mode real --web` started; `/status` reported REAL_HARDWARE, REAL_ESP32, PHONE_SCRCPY 1920×1080 30 fps, serial OK | real rig (no TRACK pressed from the web) |
| Hardware measurements | Section 9 | real rig |

## 7. Test counts and results (last executions)

| Suite | Command | Result | When |
|---|---|---|---|
| Darkhorse (web) | `npm run backend:build && node scripts/fsoc-darkhorse-check.mjs` | **48 passed, 0 failed** | 2026-09-30, final integration |
| PS checks (web) | `node scripts/fsoc-ps-check.mjs` | **18/18** | 2026-09-30 |
| Benchmark evidence (web) | `node scripts/fsoc-benchmark-check.mjs` | **5 passed, 0 failed** (37 PASS cells re-verified) | 2026-09-30 |
| Demo script | `node src/components/demo/demo-script.check.mjs` | **12 steps in order**, sim time 18.93 s | 2026-09-30 |
| Hardware status logic | `node src/lib/guide/hardwareStatus.check.mjs` | all checks passed | 2026-09-30 |
| Tour engine | `node src/components/companion/tourMath.check.mjs` | OK | 2026-09-30 |
| Darkhorse UI (browser) | see section 15 | **9/9** on production | 2026-09-30 |
| Smoke (browser) | `smoke.mjs` | **25/25** on production | 2026-09-30 |
| Scout (browser) | `scout.mjs` | **11/11** on production | 2026-09-30 |
| TypeScript | `node node_modules/typescript/lib/tsc.js --noEmit -p .` | 0 errors | 2026-09-30 |
| ESLint | new/changed files of the pass | clean (pre-existing findings remain in older mission files) | 2026-09-30 |
| Python backend | `.venv/bin/python -m pytest -q tests` | **212 passed, 2 skipped** (the 2 are opt-in live-camera tests) | 2026-09-30 |

**Note on the browser scripts.** `smoke.mjs`, `scout.mjs` and `bench.mjs` live in the session scratch directory, not in the repo. They use `playwright-core` with `channel: 'chrome'`. To keep them, copy them into the repo's `scripts/`. The web repo has many other `scripts/fsoc-*-check.mjs` and `fsoc-regression-all.mjs` that were **not re-run** in this pass.

## 8. Real-recording results (MEASURED)

**Source file:** `src/lib/benchmark/real-video-results.json`.
- Schema `optitrack-benchmark-results/1`, generated 2026-09-30T12:49:43Z.
- Produced by `node scripts/fsoc-benchmark-run.mjs` at base commit `b3b371e` with an uncommitted working tree.
- Environment: node v24.13.1, ffmpeg 9.0.1, Apple M2.
- Analysis: profile `green_laser`, analysis size 320×240, every frame.

**About the recordings:**
- Phone originals: HEVC 3840×2160, from `~/Downloads/20260920_*.mp4` (read only). Browser copies: H.264 1920×1080 in `public/benchmark/`; transcode commands and both ffprobe records are in `public/benchmark/manifest.json`.
- Labels on all three: **REAL_VIDEO, NO_GROUND_TRUTH**.
- They are not in the dataset manifest and not in the sealed split; their hashes match no dataset media.

| ID | Condition (from the results file) | Frames | FPS | Duration |
|---|---|---|---|---|
| `rv_20260920_064558` | Plain grey matte wall, ordinary light, beacon visible throughout, slow/medium motion | 827 | 30.000 | 27.57 s |
| `rv_20260920_065047` | Textured grey tile wall; laser switched off/on several times | 668 | 29.998 | 22.27 s |
| `rv_20260920_063934` | Dim magenta-lit wall, beam streak, fast sweeps smear the spot; phone delivered ~24 FPS | 898 | 24.006 | 37.40 s |

**Per arm** (same frames; only the tracker policy differs):

| Recording | Arm | Detection % | Accepted % | Acquisition s | Loss events | Reacq. done | Mean / max reacq. s | Lock retention % | Post-lock loss % | Continuity % | Longest lock s | Core FPS | End-to-end FPS |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 064558 | Baseline | 98.3 | 44.3 | 0.233 | 1 | 0 | — / — | 1.45 | 98.54 | 1.46 | 0.40 | 1305 | 112 |
| 064558 | Dark-Horse | 98.3 | 96.6 | 0.233 | 5 | 5 | 0.233 / 0.500 | **94.92** | 4.27 | 95.73 | 9.87 | 1520 | 109 |
| 065047 | Baseline | 67.5 | 27.5 | never | 0 | 0 | — | 0.00 | — | — | 0.00 | 1585 | 108 |
| 065047 | Dark-Horse | 67.5 | 66.6 | 0.433 | 46 | 45 | 0.080 / 0.267 | **81.59** | 16.79 | 83.21 | 1.60 | 1523 | 104 |
| 063934 | Baseline | 94.4 | 51.9 | 3.332 | 12 | 11 | 2.727 / 15.996 | 10.69 | 88.26 | 11.74 | 1.00 | 1768 | 109 |
| 063934 | Dark-Horse | 94.4 | 94.0 | 0.875 | 12 | 11 | 0.098 / 0.167 | **94.68** | 3.08 | 96.92 | 9.58 | 1844 | 113 |

**Pending losses at the end of the recording:**
- 064558 Baseline: yes (26.90 s).
- 065047 Dark-Horse: yes.
- 063934: yes on both arms.

**What the columns mean:**
- **Core FPS:** detector + tracker only.
- **End-to-end FPS:** decode-inclusive.
- **Tracking error (PS-17):** **NOT VERIFIED** for every row, because there is no ground truth.

**Browser runs on production (deployment `l4pikdw7c`, Dark-Horse):**
- 064558: 827/827 frames in about 31 s.
- 065047: 668/668 frames in about 25 s.

## 9. Hardware measurements already obtained (MEASURED)

**Rig:**
- Phone: realme P3 5G (RMX5070), Android 16.
- Mac: Apple M2.
- Gimbal: cardboard backup gimbal. ESP32 test firmware "SIH OPTITRACK - CARDBOARD GIMBAL TEST", on WCH CH343 USB serial `/dev/cu.usbserial-5A770550981`.
- Servos: tilt servo labelled TowerPro **MG995**; the pan servo was not seen.
- Power: servos powered from the ESP32's USB 5 V.

### Phone camera over USB (scrcpy)

Source: `software/docs/PHONE_USB_CAMERA.md`. Conditions: 20 s per size, back camera id 0, H.264 8 Mb/s, USB 2.0.

| Size | FPS | Frames / dropped | Capture→host latency (median, p95, min) | Clock bound | Decode (median) | Open time |
|---|---|---|---|---|---|---|
| 640×480 | 29.99 | 601 / 0 | 117.3, 126.2, 100.9 ms | ±13.2 ms | 1.5 ms | 4.4 s |
| 1280×720 | 30.04 | 601 / 0 | 111.6, 121.5, 92.3 ms | ±12.1 ms | 1.6 ms | 4.4 s |
| 1920×1080 | 29.94 | 601 / 0 | 118.2, 128.7, 101.6 ms | ±13.5 ms | 4.3 ms | 4.3 s |

Other 1280×720 runs gave medians of 101–110 ms. The Mac FaceTime camera measured 61–67 ms capture-to-host (`docs/CAMERA_ARCHITECTURE.md`).

### Runs and sessions (`software/runs/phone-*/run.json`)

**Phone + mock ESP32**

| Run | Setup | Camera FPS | Backend FPS | Frame age p50 | Dropped | Commands | States |
|---|---|---|---|---|---|---|---|
| `025336` | PHONE_USB + MOCK_ESP32 | 30.07 | 29.58 | 115.4 ms | 11 | 327 MOVE | SEARCH only |
| `030311` | Red laser, mock | 29.85 | 29.23 | 115.6 ms | 23 | 57 MOVE | SEARCH 482, ACQUIRE 17, DEGRADED 100, TRACK 14, LOST 285 (898 frames) |

**Real rig: cardboard ESP32**

| Run | Frames | Commands | Camera / backend FPS | Frame age p50 | Dropped | States | Ended by |
|---|---|---|---|---|---|---|---|
| `034137` | 8094 | 513 BOTH | 30.19 / 26.61 | 133.0 ms | 1034 | TRACK 2, SAFE_STOP 187 | E-STOP |
| `035811` | 16319 | 1191 BOTH | 29.94 / 27.06 | 123.1 ms | 1779 | no TRACK; SAFE_STOP 13050 | E-STOP |
| `123116` | 3253 | 0 moves | 28.39 / 27.89 | — | — | SEARCH only | camera stream stopped (a WhatsApp call took the camera) |
| `123928` (web-console session) | 24461 | 3085 BOTH | 29.54 / 23.79 | 137.7 ms | 6387 | TRACK 21, LOST 16707 | phone stream stopped |

**Run `034137`:** the coast runaway that drove the gimbal into the end stops.
**Run `035811`:** pointing could not get within the 0.64° lock gate.
**Runs `044016`, `114001`, `115821`, `122721`:** run.json without metrics; these runs did not finish cleanly.

**Tracking report for run `123928`**

Source: `docs/real-camera-test/tracking/phone-20260930-123928_tracking_report.json`.

| Quantity | Value |
|---|---|
| Closed loop | 9466 frames / 482.3 s |
| Detection | 47.5 % |
| At an end stop | **75.96 %** of frames |
| Window | pan ±20.0°, tilt ±17.51° |
| Pointing error, reachable target | n 237, median 4.58°, p90 18.81°, RMS 10.44°; within 1° 5.49 %, 2° 23.63 %, 5° 53.16 % |
| Held target (< 2°/s) | n 3, median 1.05° (too few) |
| Moving target (> 5°/s) | n 218, median 4.78° |
| Target speed | median 27.89°/s, p90 101.11°/s |
| Per-axis median error | pan 3.80°, tilt 1.54° |
| Lock | 1 lock, 21 frames, first lock 27.9 s after TRACK |
| Loop | 30.0 fps; serial RTT median 21.2 ms |

### Cardboard firmware behaviour

Sources: `software/docs/real-camera-test/esp32_cardboard_*.txt`, `CARDBOARD_RIG_TEST.md`.
- **Servo window:** 70..110, i.e. ±20 servo degrees.
- **Resolution:** whole degrees only.
- **Port open:** resets the board, which then moves both servos to 90/90 at boot.
- **STOP:** holds.
- **No commands for 1.2 s:** keeps holding (no homing, no power-off).
- **BOTH reply time:** about 22 ms when unchanged, 65–90 ms for 1°, 117–190 ms for 3°. The reply comes after the servo has swept, at about 20–30°/s.
- **USB incident:** a stuck USB session (02:53–03:20) answered every open with EINVAL / "Device error". It was fixed by unplugging and using a different Mac USB port.
- **USB re-enumeration:** happened once (03:24:22), coinciding with a single 20° boot-HOME jump on USB power. The port recovered by itself.

### `cardboard_test.py` runs

Source: `software/runs/cardboard-test-*/report.json`.

**Run `033744`**
- PAN DIR **FAIL**: reversed. Hence `pan_sign = -1`.
- TILT / PAN 1-DEG: WARN.
- ROUND TRIP: WARN (median 117 ms).
- LINK, CAMERA, TILT DIR, HOLD, STOP, SLEW+USB: PASS.

**Run `035543`, after `pan_sign = -1`**
- LINK, CAMERA, TILT DIR (+3° → +19 px, −3° → −40 px), PAN DIR (+3° → −38 px, −3° → +9 px), TILT 1-DEG (11.9 px), PAN 1-DEG (25.5 px), HOLD (0.4 px), STOP (0.1 px): **PASS**.
- SLEW+USB: FAIL. This was a test-tool unit bug, fixed in code afterwards but **not re-run on hardware**.
- ROUND TRIP: WARN (median 119.9 ms, max 193.0 ms).

### Tilt level and calibration

**Before re-seating the phone** (`cardboard_tilt_level_accel.json`): the phone's accelerometer pitch was +43.6° at servo 70, about +61° at servo 90 and +79.2° at servo 110. That is about 0.88° per servo degree.

**After re-seating** (`docs/real-camera-test/calibration/measure_and_verify_114910.json`):

| Quantity | Value |
|---|---|
| Tilt gain | **0.876** real ° per servo ° |
| Tilt backlash | **2.081** servo ° |
| Fit RMS | 0.55° |
| Level | servo **89.498** (pitch at centre 0.44°) |
| Camera scale | **18.952 px per real degree** at 1280×720 |
| Pan fit (image-based) | gain 1.103, backlash 1.041, fit RMS 0.656° — **NOT APPLIED** (inconsistent) |

### Pointing verification

10 targets per pass, relative RMS (constant offset removed).

| | Run 1 (`114910`) uncompensated | Run 1 compensated | Run 2 (`verify-only`) uncompensated | Run 2 profile |
|---|---|---|---|---|
| Tilt RMS (rel) | 1.469° | **0.782°** | 1.449° | **0.781°** |
| Tilt worst | 2.486° | 1.326° | 2.483° | 1.399° |
| Tilt absolute RMS | 1.477° | 0.852° | 1.452° | 0.889° |
| Pan RMS (rel) | 0.943° | 12.291° (artefact: one image-match failure) | 0.832° | 0.682° |
| Pan image failures excluded | — | — | 1 | 1 |

- **Run 1, compensated pan:** used the inconsistent pan fit and had no plausibility filter. Not a valid pan result.
- **Run 2, both passes:** pan uncompensated.

### Pan range

Source: `docs/real-camera-test/pan_range_result.json`, camera-measured, step-to-step.

| Command | −20° | −10° | 0° | +10° | +20° |
|---|---|---|---|---|---|
| Real angle | **−19.8°** | −8.9° | 0.0° | +10.0° | **+19.5°** |

On the return path, −10 read −9.5° and +10 read +10.3°.

### Tilt direction test (03:23, before re-seating)

±5° moved the image −52 / +72 px, about 12.4 px/deg. Camera down = servo below 90.

## 10. Features enabled in the default path

**Hosted website, no configuration:**
- **Landing:** with Scout (first visit).
- **Dashboard default mode:** Real Camera.
  - Browser camera, rear-facing preferred.
  - On-device worker tracker = **baseline VideoTracker**.
  - Default target profile: "Flashlight / bright light".
- **MP4 mode:** same baseline tracker.
- **Benchmark Lab:** **Dark-Horse CGT** by default; Baseline selectable.
- **Evidence:** static export (`public/evidence`).
- **CGT A/B:** feasibility uses evaluator thresholds when hosted, because `envelopeFor` is node-only.
- **No local-network requests:** none, except the Gimbal tab after Connect or a `#gimbal&key=` link.

**Python hardware backend, `demo_phone.py` defaults:**
- `--camera phone` (UVC if present, else scrcpy; never silently the Mac webcam).
- `--mode mock`, `--protocol codex`, `--size 1280x720`, `--fps 30`.
- `--tracker darkhorse`.
- Search = `darkhorse.search_mode` **spiral**.
- Colour = `detector.colour` **green**.
- Web off.
- Starts in **PREVIEW** (no motion until TRACK).
- `coast_motion false` (HOLD on dropout).
- `lead_fraction 0` (no aim-ahead).
- Calibration: default (no profile) unless `--profile` is given.

**`config/default.json` defaults:**
- `tracker.mode baseline` (used by `simulate.py` and pipeline consumers that don't override it).
- Serial: `serial.protocol codex`, `serial.cardboard` with `pan_sign -1`, `tilt_sign 1`, `max_rate_deg_s 20`, `reply_timeout_s 0.35`, `boot_wait_s 6`.

**Safety, always on:**
- PREVIEW until TRACK.
- HOLD on loss (PWM on, never cut).
- SAFE_STOP on serial or sidecar fault.
- E-STOP latches.
- Host soft limits ∩ firmware limits.
- Host-rate slew for `goto` / `home` on the cardboard rig.
- Web watchdog HOLD (`--web --no-display`).

## 11. Experimental features and how to enable them

| Feature | Status | Enable |
|---|---|---|
| Search `hybrid` / `lawnmower` / `auto` | EXPERIMENTAL / NOT PROMOTED (one feasibility contradiction, run `824db370cc7d7af27ba7` per Methodology) | `demo_phone.py --search hybrid` (etc.); web scenario form search selector; CGT A/B "compare" search |
| Coasting motion (servos follow the prediction in DEGRADED) | EXPERIMENTAL (Tier-1 simulation behaviour; harmful with a hand-held laser on the rig) | `config`: `"darkhorse": {"coast_motion": true}` (via `--config file.json`) |
| Aim-ahead / latency lead | Off by design until latency, speed and backlash are measured | `config`: `tracker.lead_fraction` > 0, `tracker.lead_min_speed_deg_s` |
| Pan gain/backlash compensation | Implemented, not applied (measurement inconsistent) | profile keys `serial.cardboard.pan_gain`, `pan_backlash_deg` |
| UVC (phone as USB webcam) source | Implemented, UNVERIFIED | phone USB mode "Webcam"; `--camera uvc` |
| Red-light target profile in the web Real Camera | "Red light — experimental" | Target selector |
| ML shadow / candidate features | Off ("ML off") | `src/backend/ml-shadow.ts` (non-hosted backend) |
| Codex protocol on real hardware | Implemented; no Codex board exists yet | `--protocol codex --mode real --port …` |
| Darkhorse in `simulate.py` | Available | `--config` with `{"tracker": {"mode": "darkhorse"}}` |

## 12. Known limitations

**Cardboard rig**
- ±20° per axis, set by the firmware window (servo 70–110). The firmware source is not on this Mac, so it cannot be widened without rewriting and reflashing.
- Whole-degree commands only (0.876° real tilt per step). About 0.8° RMS tilt pointing is close to the floor. The Darkhorse lock gate is 0.64° at 1920×1080 with the default calibration (run `035811`), so TRACK is rarely declared on this rig.
- Backlash of about 2.1 servo degrees on tilt. Pan backlash and gain are not reliably measured.
- Firmware sweep of about 20–30°/s, with blocking replies. The loop slows while moving: backend 23.8–27.1 fps in real sessions vs 30 fps camera, and 1034–6387 frames dropped per session.
- Servos run from ESP32 USB power. A 20° jump re-enumerated USB once. No separate servo supply.
- The tilt servo is an MG995; the spec assumed MG996R.

**Camera**
- Phone camera capture→host latency is about 101–118 ms (median) via scrcpy.
- Only one app can use the phone camera at a time: a phone call or the browser tab takes it and the backend stops.

**Real-video evaluation**
- No ground truth, so tracking error is not measurable.
- One recording (063934) is 24 FPS, below the B2-01 30 FPS target.
- The dataset dev split is on an unmounted drive.

**Hosted site**
- Evidence recompute needs the local backend; only 42 failure runs (2 per arm × failure class) are replayable.
- The CGT A/B envelope uses evaluator thresholds (no `envelopeFor` in the browser).
- The Gimbal tab requires Chrome/Edge plus the local-network permission. Safari blocks `http://127.0.0.1` from https.
- `/fsoc-lab` video analysis needs ffmpeg on the server (not verified on Vercel).

**Tracker and search**
- Spiral search; warm search (posterior-driven) has **no measured benefit**.
- Multiple simultaneous beacons are **not implemented**.

## 13. NOT verified yet

- **Tracking error vs ground truth** (PS-17, B2-03, B2-05 scoring) on any real recording.
- **Real servos driven from the web Gimbal tab.** Only the mock was driven. A real session was started from the web but TRACK was not pressed from the page.
- **A controlled closed-loop tracking benchmark on the real cardboard rig.** Sessions so far used a hand-held, fast-moving laser and spent 76 % of the time at end stops.
- **Gimbal startup assistant / health strip against the real rig.**
- **`cardboard_test.py` SLEW+USB on hardware** after the tool fix.
- **3D-printed gimbal (FINAL-DESIGN-2) with the Codex firmware:** not built; software and mock only.
- **UVC webcam mode** of the phone.
- **End-to-end latency** (photon → servo motion); only capture→host and serial RTT are measured.
- **Disturbance envelopes** (PS-21..25) on real video or hardware.
- **Sustained performance** (PS-05, PS-15, PS-20 sustained); only short runs.
- **`/fsoc-lab` and `/api/fsoc/scout`** on production.
- **Standalone executable (DEL-01, FAIL in the matrix)** and the **10–15 page technical report (DEL-03, NOT VERIFIED)**.
- **Uncertainty-ellipse coverage** (planned, never produced, per the Methodology claim audit).

## 14. Important file locations

**Web (`optitrack-web/`)**
- Code:
  - `src/app/{page.tsx, dashboard/page.tsx, benchmark/page.tsx, guide/page.tsx, research/page.tsx, layout.tsx}`
  - `src/components/{mission, benchmark, demo, companion, guide, methodology, three, ui}/`
  - `src/lib/{fsoc-scout, benchmark, guide}/`
  - `src/sim/`, `src/backend/`
- Static data:
  - `public/benchmark/` (3 videos, `manifest.json`, traces)
  - `public/evidence/` (static campaign export)
- Scripts: `scripts/fsoc-*.mjs`. Main ones: `fsoc-darkhorse-check`, `fsoc-ps-check`, `fsoc-benchmark-run`, `fsoc-benchmark-check`, `fsoc-darkhorse-ui-check`, `fsoc-darkhorse-replay`, `fsoc-darkhorse-verify`, `fsoc-darkhorse-campaign`, `fsoc-evidence-export`, `fsoc-vendor-darkhorse-runtime`.
- Docs:
  - `docs/PS26169_COMPLIANCE_MATRIX.{md,json}` (PS mapping)
  - `docs/METHODOLOGY.md` (with the claim audit)
  - `docs/FINAL_EVALUATOR_FEATURE_MATRIX.md`, `FINAL_PRODUCTIZATION_REPORT.md` (repo root)
  - `docs/COMPETITOR_FEATURE_ACCOUNTING.md`, `docs/MISSION_CONTROL_SNAPSHOT.md`, `docs/PRESERVATION_SNAPSHOT.md`
  - `docs/{HOW_TO_USE_OPTITRACK, EVALUATOR_WALKTHROUGH, CAMERA_SETUP, REAL_HARDWARE, BENCHMARK_MODE, EVIDENCE_GUIDE, TROUBLESHOOTING}.md`
  - `docs/darkhorse-tier1/**`, `docs/darkhorse-search/**`
- Deployment: `vercel.json`, `.vercelignore` (root-anchored patterns), `.vercel/project.json`.

**Python (`OPTITRACK-REAL-CAMERA-IMPL/software/`)**
- Entry points:
  - `demo_phone.py` (main entry), `pipeline.py`, `web_bridge.py`
  - `cardboard_test.py`, `cardboard_calibrate.py`, `pan_range_test.py`, `phone_level.py`
  - `tracking_report.py`, `replay_tracker.py`
  - `camera_diagnostic.py`, `calibrate.py`, `simulate.py`, `direction_test.py`, `servo_setup.py`, `evidence.py`
- Packages:
  - `camera/` (`packet.py`, `discovery.py`, `sources.py`, `scrcpy.py`, `select.py`)
  - `tracker/` (`state_machine.py`, `darkhorse.py`, `controller.py`)
  - `serial_protocol/` (`actuators.py`, `cardboard.py`, `link.py`, `protocol.py` (legacy), `tap.py`)
  - `vision/` (`console.py` incl. `tracked_view`, `dashboard.py`, `overlay.py`)
  - `calibration/`, `simulation/sim.py`
- Vendored code:
  - `vendor/darkhorse_runtime/` (+ `MANIFEST.json`)
  - `vendor/codex_esp32/` (Codex package incl. `SERIAL_PROTOCOL.md`)
- Config: `config/default.json`, `config/profiles/cardboard.json`, `config/camera_source.json`.
- Evidence and docs:
  - `runs/` (run folders)
  - `docs/real-camera-test/` (all hardware evidence: calibration/, tracking/, pan_range_*, cardboard_*, esp32_*, phone_*)
  - `docs/{PHONE_USB_CAMERA, CAMERA_ARCHITECTURE, REAL_PHONE_SETUP, DARKHORSE_RUNTIME_MODES, CARDBOARD_RIG_TEST, WEB_GIMBAL_CONSOLE, WORK_SUMMARY_2026-09-30}.md`
  - `BACKEND_INTEGRATION_AUDIT.md`
- Tests: `tests/` (212 passed, 2 skipped).

**Firmware (do not modify without permission):** `SOFTWARE-CODEX/ESP32-Control/` (Codex). The cardboard test firmware source was not found on this Mac.

## 15. Commands

### Starting the website

See section 3.

### Running tests

**Web** (`cd optitrack-web`):
```sh
npm run backend:build && node scripts/fsoc-darkhorse-check.mjs      # 48/48
node scripts/fsoc-ps-check.mjs                                        # 18/18
node scripts/fsoc-benchmark-check.mjs                                 # 5/5
node src/components/demo/demo-script.check.mjs
node src/lib/guide/hardwareStatus.check.mjs
node src/components/companion/tourMath.check.mjs
node node_modules/typescript/lib/tsc.js --noEmit -p .
```

**Browser UI check**, against a running site (local `next start` or production). It needs `playwright-core` (e.g. `npm i playwright-core` in a scratch folder) and installed Chrome:
```sh
PLAYWRIGHT_MODULE=/path/to/node_modules/playwright-core \
PW_CHROMIUM="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" \
  node scripts/fsoc-darkhorse-ui-check.mjs https://optitrack-red-demo.vercel.app/dashboard /tmp/uicheck   # 9/9
```

**Python** (`cd software`):
```sh
.venv/bin/python -m pytest -q tests                                   # 212 passed, 2 skipped
OPTITRACK_LIVE_PHONE=1 .venv/bin/python -m pytest -q tests/test_camera_live.py   # opt-in, phone connected
```

### Running the benchmark

- **In the browser:** open `/benchmark`, then RUN on a library card or upload an MP4.
- **Offline:** rebuild the measured library results, then re-check them:
```sh
node scripts/fsoc-benchmark-run.mjs [--transcode]
node scripts/fsoc-benchmark-check.mjs
```

### Replaying evidence

**Hardware run** (re-runs the tracker on `tracker_inputs.jsonl`; prints IDENTICAL or the first diverging frame):
```sh
.venv/bin/python replay_tracker.py runs/phone-YYYYMMDD-HHMMSS
```

**Campaigns (web):**
```sh
node scripts/fsoc-darkhorse-replay.mjs docs/darkhorse-tier1/campaign/confirm-v2 <run_id> [--window 15]
node scripts/fsoc-darkhorse-verify.mjs docs/darkhorse-tier1/campaign/confirm-v2
node scripts/fsoc-evidence-export.mjs [--per-class 2]       # regenerate public/evidence for the hosted site
```

**Measure tracking accuracy of a run:**
```sh
.venv/bin/python tracking_report.py runs/phone-…
```

### Real-phone pipeline

```sh
.venv/bin/python camera_diagnostic.py --list
.venv/bin/python camera_diagnostic.py --test --source phone --size 1920x1080 --seconds 30
.venv/bin/python demo_phone.py --mode mock --colour red --size 1920x1080                 # phone + mock ESP32
.venv/bin/python demo_phone.py --mode real --port /dev/cu.usbserial-5A770550981 --protocol cardboard \
    --profile cardboard --colour red --size 1920x1080 --search hold --start-pose 0 0       # real cardboard rig
.venv/bin/python cardboard_test.py --port /dev/cu.usbserial-5A770550981
.venv/bin/python cardboard_calibrate.py --port /dev/cu.usbserial-5A770550981 [--verify-only]
.venv/bin/python pan_range_test.py --port /dev/cu.usbserial-5A770550981 [--axis tilt]
.venv/bin/python phone_level.py
```

**Console keys:**

| Key | Action |
|---|---|
| `g` | TRACK |
| `space` | HOLD / resume |
| `x` | E-STOP (immediate; a mouse click needs a second click within 2 s) |
| `t` | TEST |
| `c` | CALIBRATE |
| `h` | HOME |
| `r` | RESET |
| `b` / `s` | Print a "restart with --tracker/--search" note |
| `q` | Quit |

### Gimbal mode (web console for the real rig)

```sh
.venv/bin/python demo_phone.py --mode real --port /dev/cu.usbserial-5A770550981 --protocol cardboard \
    --profile cardboard --colour red --size 1920x1080 --search hold --start-pose 0 0 --web [--no-display]
```

1. Open the printed `https://optitrack-red-demo.vercel.app/dashboard#gimbal&bridge=http://127.0.0.1:8765&key=…` in **Chrome**.
2. Allow local-network access when Chrome asks.
3. The key is valid for that run only.

Use `--mode mock` to rehearse without servos.

## 16. ESP32 / mock protocol

### Codex protocol v1 — authoritative, 3D-printed gimbal

Spec: `vendor/codex_esp32/SERIAL_PROTOCOL.md`.

**Link:** ESP32-WROOM-32, 115200 8N1, pins 18 = pan, 19 = tilt.

**Framing:**
- Request: `@1,<sid>,<seq>,<COMMAND>[,<arg>…]*<CRC>\n`.
- Response: `@<JSON>*<CRC>\n`.
- CRC-16/CCITT-FALSE, 4 uppercase hex digits.
- Requests ≤ 160 payload bytes, integers only.

**Session:**
1. `HELLO` with sid 0 returns a new sid and the limits/calibration.
2. `ENABLE` turns PWM on explicitly.
3. `MOVE,p_cd,t_cd` at 10–20 Hz, in **centidegrees** relative to the calibrated neutral. Each valid MOVE or PING renews the **500 ms lease**.
4. `STOP` on tracking loss holds PWM and ends the session.

**Other commands:** PAN, TILT, HOME, DISABLE (PWM off), ESTOP (PWM off, latched), CLEAR, STATUS, PING, TEST, CAL, WATCHDOG, SAVE, LOAD, DEFAULTS.

**States:** DISABLED, ENABLED, STOPPED, TIMED_OUT, ESTOP, FAULT.

**Feedback:** none from the servos (`feedback:false`); the firmware reports commanded angles only.

**Host client:** Codex `sih_control.TrackerLink` is imported, not copied, by `serial_protocol/actuators.py` (`CodexActuator`).

### Cardboard test firmware — backup rig

Adapter: `serial_protocol/cardboard.py` (`CardboardActuator`).

| Command | Reply / behaviour |
|---|---|
| `BOTH p t` | Integer servo degrees. Reply `PAN=p TILT=t`, sent after the sweep. |
| `STOP` | "STOP: HOLDING CURRENT POSITION" |
| `STATUS` | Multi-line: PAN, TILT, ENABLED, ESTOP, limits, servo attached |
| `ENABLE`, `DISABLE`, `HOME`, `ESTOP`, `CLEAR`, `HELP` | As named (also `PAN`, `TILT`, `PAN±`, `TILT±`, `*_TEST`) |

**Adapter mapping:**
- Logical degrees ↔ servo: `servo = centre ± (logical / gain + dir · backlash / 2)`.
- Signs: `pan_sign -1`, `tilt_sign +1`.
- Backlash reversal hysteresis 0.3 servo °.
- Clamped to the firmware window.
- Host slew for `goto` / `home`: 3° steps every 50 ms.

**Port open:** resets the board, which homes to 90/90 at boot. `--start-pose` re-points it after that.

### Mock

- `--mode mock` / port `mock`: the **unmodified Codex `ControlCore.cpp`** compiled with `simulation/fw_harness.cpp`, on the wall clock.
- `sim` port: the same core on a simulated clock.
- In mock mode the camera does not move, so the Darkhorse lock uses association (`fixed_camera`).
- **Wire tap:** `serial_protocol/tap.py` (`WireTap`) logs every frame to `serial_wire.log`.

### Legacy protocol

`serial_protocol/protocol.py`: `$<seq>,<CMD>[,args]*<CRC8>`, single-letter commands. Kept for old tests; **not for the Codex firmware**.

## 17. Real-phone camera path

Phone (back camera id 0)
→ adb pushes the scrcpy server
→ H.264 stream over the adb socket (8 Mb/s)
→ decoded in-process by ffmpeg (`camera/scrcpy.py`)
→ `FramePacket` (`frame_id`, `timestamp`, `capture_timestamp`, `host_receive_timestamp`, `source`, `camera_id`, `width`, `height`, `pixel_format`, `image`, `orientation`, `device_pts`)
→ latest-frame mailbox (newer frames replace older; counted as `dropped`)
→ `pipeline.process`.

**Timestamps:** the device PTS (exposure start, CLOCK_MONOTONIC) is mapped to the Mac `time.monotonic()` clock with a measured uncertainty of ±7–13.5 ms. `demo_phone.py` then uses the capture timestamp as the exposure time, with `arrival_to_exposure_s = 0`.

**Selection** (`camera/select.py`): `phone` = PHONE_UVC if the phone is in webcam mode, else PHONE_SCRCPY. It never falls back to the Mac webcam; `--camera mac` is the only way to use that.

**Supported sizes:** 640×480, 1280×720, 1920×1080 (no 4K).

**Browser path, separately:** the phone's own Chrome on the hosted Real Camera tab, using `getUserMedia` with `facingMode: environment`.

## 18. Evidence and replay architecture

### Hardware runs: `software/runs/phone-YYYYMMDD-HHMMSS/`

| File | Content |
|---|---|
| `run.json` | run_id, kind / label (SIMULATION / RECORDED / PHONE_USB / MAC_WEBCAM / REAL_HARDWARE), software version + git commit/dirty, config_sha256, camera, actuator, tracker / search mode, calibration profile, metrics, decisions_sha256, failure reason |
| `config_used.json` | Effective configuration |
| `telemetry.csv` | Per frame |
| `frames.csv` | Per frame |
| `tracker_inputs.jsonl` | Replay inputs |
| `darkhorse.jsonl` | Darkhorse per-frame telemetry |
| `serial_wire.log` | Every frame on the wire |
| `annotated.mp4` | Console video |
| `summary.json` | Run summary |
| `operator_log.json` | Operator log |
| `tracking_report.json` | When `tracking_report.py` has been run |

**Replay:** `replay_tracker.py` re-runs the decisions from `tracker_inputs.jsonl`, including RESET events and faults.

### Web campaigns: `docs/darkhorse-tier1/campaign/<name>/`

- **Contents:** `plan.json`, `results.json`, `summary.json`, `failures.json`, `verify.json`, `runs/<id>.json.gz` (raw per-frame logs).
- **Recompute & verify:** `fsoc-darkhorse-verify.mjs`.
- **Failure replay:** `fsoc-darkhorse-replay.mjs`, which re-simulates and compares hashes.

### Hosted static export: `public/evidence/`

Built by `fsoc-evidence-export.mjs` (10.7 MB):
- `campaigns.json`
- per campaign: `summary.json`, `failures.json` (byte-identical), `verify.json` (only `confirm-v2` has one)
- `runs/<id>.json`: `{run, evaluation}` for **14 runs per campaign** (2 per arm × failure class; `confirm-v2`, `dev-v1`, `dev-v2`; `confirm-v1` has no failures)
- `manifest.json`: SHA-256 for every file

On the hosted site Recompute is replaced by the stored verification.

### Benchmark: `public/benchmark/`

- `rv_*.trace.json`: per-frame stored traces. REPLAY compares a fresh run with them (IDENTICAL / CONSISTENT / DIFFERENT).
- Reports: Markdown + JSON + CSV downloads.

**Truth isolation:** an optional ground-truth reference is loaded after a run, for evaluation only, through `ReferenceScorer`. It never reaches the tracker.

## 19. PS compliance mapping

### Repository-wide matrix

Source: `docs/PS26169_COMPLIANCE_MATRIX.json`, 47 rows. The statuses below are as recorded in that file.

| Status | Rows |
|---|---|
| **PASS** | PS-01, 02, 03, 04, 06, 07, 08, 09, 11, 12, 13, 14, 21 · FN-01..07 · B2-01, B2-02 · DEL-05 · U-02 |
| **PARTIAL** | PS-05, 10, 15, 16, 17, 18, 19, 20, 22, 23, 24, 25 · FN-08 · B2-03, 04, 05 · DEL-02, DEL-04 · U-01, U-03, U-04 |
| **FAIL** | DEL-01 (standalone executable application) |
| **NOT VERIFIED** | DEL-03 (10–15 page technical report) |

**Key requirements**, verbatim from the matrix:

| Row | Requirement |
|---|---|
| PS-16 | Acquisition ≤ 2 s |
| PS-17 | Tracking error ≤ 10 px |
| PS-18 | Target loss < 5 % |
| PS-19 | Reacquisition ≤ 1 s |
| PS-20 | Processing ≥ 20 FPS |
| B2-01 | Evaluator MP4 input around 30 FPS |
| B2-02 | Bypass PTZ / virtual-camera source |
| B2-03 | Centroiding error and RMSE against evaluator references |

### Benchmark Lab per-recording status

Stored in `real-video-results.json` (`arms.*.ps`), computed by `src/lib/benchmark/compliance.ts`.

| Recording | Arm | B2-01 | B2-02 | PS-16 | PS-17 | PS-18 | PS-19 | PS-20 | B2-03 | B2-04 | B2-05 | DEL-05 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 064558 | Baseline | PASS | PASS | PASS | NOT VERIFIED | FAIL | FAIL | PASS | NOT VERIFIED | PASS | PASS | PENDING |
| 064558 | Dark-Horse | PASS | PASS | PASS | NOT VERIFIED | PASS | PASS | PASS | NOT VERIFIED | PASS | PASS | PENDING |
| 065047 | Baseline | PASS | PASS | FAIL | NOT VERIFIED | NOT VERIFIED | NOT VERIFIED | PASS | NOT VERIFIED | PASS | PASS | PENDING |
| 065047 | Dark-Horse | PASS | PASS | PASS | NOT VERIFIED | **FAIL** (16.79 %) | PASS | PASS | NOT VERIFIED | PASS | PASS | PENDING |
| 063934 | Baseline | **FAIL** (24.006 FPS) | PASS | FAIL | NOT VERIFIED | FAIL | FAIL | PASS | NOT VERIFIED | PASS | PASS | PENDING |
| 063934 | Dark-Horse | **FAIL** (24.006 FPS) | PASS | PASS | NOT VERIFIED | PASS | PASS | PASS | NOT VERIFIED | PASS | PASS | PENDING |

- **PS-20 PASS** uses core FPS (detector + tracker).
- **DEL-05 PENDING** is the Benchmark Lab's own status for that row; the repository matrix marks DEL-05 PASS for report generation.

## 20. Claim classification

**MEASURED**
- Phone camera timing (section 9).
- Cardboard rig: firmware behaviour, direction tests, pan range, tilt calibration, compensated tilt pointing, closed-loop session metrics.
- Real-recording metrics (section 8).
- Phone browser rear camera.
- Production smoke, Scout, UI and benchmark runs.

**SIMULATED**
- CGT A/B, Demo (seed 1001; lock 5.53 s, loss 11.23 s, reacquisition 15.93 s), Simulation mode.
- The Tier-1 and search campaigns (Evidence, `confirm-v2` 3380 runs).
- The mock ESP32 (Codex firmware core on the host).
- Baseline bit-identity (12/12 simulation digests).

**CALCULATED**
- The PS feasibility envelope (`src/sim/envelope.ts`).
- The χ² gates.
- Pixel-equivalent threshold conversions.
- Lock gate 0.64° at 1920×1080 with the default calibration (17.6 px-equivalent; `lock_enter_deg` 0.6409 recorded in run `035811`).

**EXPERIMENTAL**
- Hybrid / lawnmower / auto search.
- `coast_motion true`.
- Aim-ahead lead.
- Pan compensation.
- Red-light web profile.
- ML shadow.

**UNVERIFIED** — see section 13. The main ones:
- Ground-truth tracking error.
- Web-driven real servos.
- A controlled real-rig benchmark.
- The 3D-printed gimbal + Codex firmware.
- UVC.
- End-to-end latency.
- Disturbance envelopes.
- DEL-01 / DEL-03.

---

## NEXT ENGINEERING PRIORITIES

Ranked by technical and evaluation importance, not by ease.

1. **Ground-truth tracking error (PS-17, B2-03, B2-05).** The headline PS accuracy metric is NOT VERIFIED on every real recording.
   - Produce frozen per-frame references for real beacon footage: hand or tool annotation of centroids, or a recording rig with a known beacon position.
   - Score them through the existing `ReferenceScorer` path, evaluation-only.
   - Without this, no accuracy claim is possible.
2. **PS deliverables DEL-01 (standalone executable: FAIL) and DEL-03 (technical report: NOT VERIFIED).** These are evaluation line items that currently do not pass, independent of tracking quality. DEL-04 (consolidated user manual) is PARTIAL.
3. **Physical cardboard end-to-end validation under a controlled protocol.** Current sessions used a hand-held laser moving at a median 28°/s (p90 101°/s) and spent 76 % of frames at an end stop. Measure, inside the reachable window:
   - a fixed beacon (settled error, time to settle);
   - steps of known size;
   - slow sweeps at speeds the servos can follow (≤ 20°/s).
   Report with `tracking_report.py`, and re-run `cardboard_test.py` (SLEW+USB after the tool fix).
4. **Real ESP32 + real servo control from the website (Gimbal tab).** Only the mock has been driven from the page. Verify on the real rig:
   - TRACK / HOLD / E-STOP from the page;
   - the 3 s page-loss HOLD;
   - the local-network permission flow;
   - that the startup assistant and health strip show the true rig state.
5. **Real-world end-to-end latency.** Measure photon → detection → command → servo motion. Only capture→host (about 101–118 ms) and serial RTT (21 ms) are known, and the cardboard firmware blocks for up to 190 ms on a 3° move. This number gates any predictive control and explains the loop slow-down (23.8–27.1 fps backend in real sessions).
6. **Disturbance testing on real data (PS-21..25 PARTIAL).** Run real recordings and the rig under controlled noise, jitter, haze and low light, and platform motion, against the declared envelopes.
7. **3D-printed gimbal (FINAL-DESIGN-2) with the Codex firmware.** Centidegree commands remove the 1° quantization floor that keeps the cardboard rig above the 0.64° lock gate, and widen the range beyond ±20°. Needs: the printed rig, then the Codex calibration (`servo_setup.py` / CAL), `direction_test.py`, a pan/tilt range test and closed-loop validation. No flashing without explicit permission.
8. **Intelligent reacquisition.** On real data, warm (posterior-driven) search has no measured benefit, and hybrid / lawnmower / auto are not promoted (one feasibility contradiction).
   - Evaluate reacquisition on the real rig.
   - On recordings with real disappearances (e.g. 065047: 46 losses, 45 reacquired, max 0.267 s), using the existing campaign tooling.
   - Promote or reject the planner with evidence.
9. **Predictive control (latency lead).** `tracker.lead_fraction` is 0 by design. Only after item 5, and with measured servo speed and backlash, test lead against the held/moving-target error split in `tracking_report.py`.
10. **Temporal / track-before-detect experiments.** For faint, intermittent or blurred beacons, e.g. 065047 (67.5 % detection) and 063934 (blur, 24 FPS). Research-grade; must be gated behind the existing physical / NIS acceptance, and evaluated with ground truth (item 1).

**Supporting items, not ranked as features:**
- Sustained-performance evidence (PS-05, PS-15, PS-20 over long runs).
- Restoring access to the dataset dev split on `/Volumes/RecoveryUSB`.
- A separate 5–6 V servo supply for the cardboard rig (USB re-enumeration observed once).
- Committing the browser smoke, Scout and benchmark scripts into the repo's `scripts/`.

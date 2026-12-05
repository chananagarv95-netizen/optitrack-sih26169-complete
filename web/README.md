# OptiTrack — SIH26169 virtual camera tracking system

**What it is:** OptiTrack is the software for SIH 2026 problem statement **SIH26169**: an AI-based virtual camera tracking system for coarse alignment of mobile free-space optical communication (FSOC) terminals. The official PS text is in `docs/audit/ps26169-20260924T192532Z-f310d486/official.txt`.

**Where it runs:**

| Where | Address | What it offers |
|---|---|---|
| Hosted demo | https://optitrack-red-demo.vercel.app | A subset of the local build (see the table below) |
| Local build | `127.0.0.1:3017` | Dashboard + local backend: the full PS profile, MP4 analysis and automatic reports |

**Status:** the requirement-by-requirement status is in **`docs/SIH26169_FINAL_REQUIREMENTS_STATUS.md`** (Phase 4A). Supporting reports: `docs/PHASE3_SIH_CLOSURE_REPORT.md` and `docs/phase4a/`. Nothing in this README is a performance claim.

## Run it with no installation (macOS portable package)

`node packaging/build-portable.mjs` builds `dist/OptiTrack-macos/`. Double-click `OptiTrack.command` in it. Node and FFmpeg are bundled, and nothing is downloaded or installed.

**Tested 2026-10-02 in a clean environment** (`scripts/phase4a/portable-test.sh` → `docs/phase4a/checks/portable-test.json`, 11/11 checks):
- fresh copy, empty home folder, `PATH=/usr/bin:/bin`;
- all pages load;
- a PS simulation run writes its report;
- MP4 analysis with the bundled FFmpeg is scored against ground truth;
- the Benchmark Lab runs in a real browser;
- shutdown is clean.

Not tested on a second Mac or on Windows.

## Run it locally

Prerequisites:

| Requirement | Notes |
|---|---|
| Node.js ≥ 20 | Tested with 24.13.1 |
| FFmpeg and ffprobe | For MP4 input only |
| Network | Once, for `npm ci` |

```bash
npm ci
node packaging/optitrack-launch.mjs        # checks prerequisites, builds, starts, opens http://127.0.0.1:3017/dashboard
node packaging/optitrack-launch.mjs --check
```

On macOS you can double-click `packaging/OptiTrack.command` instead.

This is a launcher, not a self-contained executable. The standalone package design is in `docs/PHASE3_SIH_CLOSURE_REPORT.md` §7.

To run the parts separately:

```bash
npm run backend          # compile + start the Fastify backend on 127.0.0.1:4010 (FSOC_PORT to change)
npm run dev              # Next.js dashboard (development)
```

## What is where

| Path | Contents |
|---|---|
| `src/sim/` | Simulation core: virtual scene and camera, image synthesis, disturbances, pixel-only beacon detector, Kalman estimator (baseline and Dark-Horse CGT), state machine, search, controller, PS feasibility envelope |
| `src/backend/` | Fastify API and worker threads: PS profile schema, simulation and MP4/live runs, automatic JSON/CSV/NDJSON performance reports, reference (ground-truth) scoring |
| `src/lib/fsoc-scout/` | Video and live-camera path: MP4 decode (ffmpeg), `VideoTracker` (fixed camera, PTZ bypassed) |
| `src/lib/benchmark/` | Benchmark Lab core, and the **PS benchmark path** (`ps-benchmark.ts`): native raster, beacon prior in video pixels, impulse-noise handling, explicit tracker |
| `src/app/`, `src/components/` | Routes: `/` (landing), `/dashboard` (Mission Control), `/benchmark` (Benchmark Lab, Benchmark-2), `/guide`, `/research` |
| `benchmarks/gt-ps-v1/` | Independent ground-truth benchmark: renderer, truth verifier, scorer, protocol, results |
| `packaging/` | Launcher (`optitrack-launch.mjs`), portable package builder (`build-portable.mjs`) |
| `hardware-tests/` | Rig tests (serial fault, web control, closed loop, photon→host latency, pointing error, 3D gimbal) with screen-based truth; no firmware flashing |
| `docs/` | `SIH26169_FINAL_REQUIREMENTS_STATUS.md`, `TECHNICAL_REPORT.md`, `USER_MANUAL.md`, `PERFORMANCE_LOG.md`, protocols and audits; `phase4a/` holds the Phase 4A experiments and their pre-registrations |

## Hosted vs local

| | Hosted | Local |
|---|---|---|
| Configurable PS simulation (Synthetic) | no | yes |
| MP4 benchmark | Benchmark Lab (`/benchmark`, in the browser) | Benchmark Lab and backend MP4 analysis |
| Automatic performance report | Benchmark Lab report (Markdown + JSON) | Every run: `runs/<id>.json` + per-frame CSV/NDJSON |
| Real phone / ESP32 gimbal | no | yes, via the separate hardware software (`OPTITRACK-REAL-CAMERA-IMPL`) |

## Checks

There is no `npm test` yet. These are the suites used for the Phase 3 results; each prints a pass/fail count.

```bash
npm run backend:build
node scripts/fsoc-darkhorse-check.mjs                         # 48 tests: tracker, CGT, search, golden bit-identity
FSOC_PHASE1A_EVIDENCE=<dir> node scripts/fsoc-phase1a-check.mjs # 9 PS-profile contract tests
FSOC_PHASE1B_EVIDENCE=<dir> node scripts/fsoc-phase1b-check.mjs # 13 tests incl. real workers and MP4 upload
node scripts/fsoc-benchmark-check.mjs                         # Benchmark Lab stored results vs traces
node scripts/phase3/median-check.mjs                          # exact median vs the original sort
node benchmarks/gt-ps-v1/score.mjs                            # scorer self-check
```

Ground-truth benchmark:

```bash
python3 benchmarks/gt-ps-v1/render.py --only linear_clean
python3 benchmarks/gt-ps-v1/verify.py benchmarks/gt-ps-v1/out/linear_clean.mp4
node scripts/fsoc-gt-benchmark.mjs --label mine --only linear_clean --paths ps-benchmark-local
```

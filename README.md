<div align="center">

# 🛰️ OptiTrack

### AI-assisted virtual camera tracking for coarse alignment of mobile Free-Space Optical Communication (FSOC) terminals

**Smart India Hackathon 2026 · Problem Statement SIH26169 · ISRO / Department of Space · Software**
**Smart India Hackathon 2026 · SIH26169**

[![Live demo](https://img.shields.io/badge/LIVE%20DEMO-Vercel-000000?style=for-the-badge&logo=vercel)](https://optitrack-red-demo-aiogwjuvq-garv-saarthi.vercel.app)
[![Public site](https://img.shields.io/badge/PUBLIC%20SITE-optitrack--red--demo-0070C0?style=for-the-badge)](https://optitrack-red-demo.vercel.app)

![Next.js](https://img.shields.io/badge/Next.js-16-000000?logo=nextdotjs) ![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black) ![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white) ![Three.js](https://img.shields.io/badge/Three.js-0.184-000000?logo=threedotjs) ![Fastify](https://img.shields.io/badge/Fastify-5-000000?logo=fastify) ![Python](https://img.shields.io/badge/Python-3.13-3776AB?logo=python&logoColor=white) ![OpenCV](https://img.shields.io/badge/OpenCV-4-5C3EE8?logo=opencv&logoColor=white) ![ESP32](https://img.shields.io/badge/ESP32-C%2B%2B-E7352C?logo=espressif&logoColor=white) ![Private](https://img.shields.io/badge/repo-private-critical)

<img src="presentation/assets/gimbal_front.jpg" height="300" alt="3D-printed pan-tilt gimbal with the phone camera"/> <img src="presentation/assets/gimbal_rear.jpg" height="300" alt="Gimbal rear: phone back camera and servos"/> <img src="presentation/assets/gimbal_title.jpg" height="300" alt="Gimbal side view"/>

*The final 3D-printed pan-tilt gimbal: an Android phone camera, two servos and an ESP32, driven live by the same tracker that runs the virtual camera.*

</div>

---

## 📌 Contents

[The problem](#-the-problem) · [Our solution](#-our-solution) · [Architecture](#%EF%B8%8F-architecture) · [Features](#-features) · [Results](#-results) · [Repository layout](#-repository-layout) · [Quick start](#-quick-start) · [Real hardware](#-real-hardware-3d-gimbal) · [Testing](#-testing) · [Documentation](#-documentation) · [Backup notes](#-backup-notes)

## 🎯 The problem

FSOC links between moving platforms (satellites, UAVs, ground terminals) offer gigabit rates on licence-free spectrum, but the beam is extremely narrow: a small pointing error breaks the link. Before fine pointing can take over, a **coarse alignment** stage must **observe** the scene, **acquire and detect** the remote beacon, **estimate** its position and **keep it in view** while everything moves.

SIH26169 asks for this stage in software: a configurable virtual scene, moving beacons, a movable virtual pan-tilt camera, realistic disturbances, and live performance statistics.

| PS parameter | Requirement | How OptiTrack meets it |
|---|---|---|
| Camera | 640×480 @ ≥ 30 Hz, 4°×3° FOV, starts at screen centre | Virtual camera at 30 Hz, configurable FOV/resolution |
| Targets | Beacon 5–20 px, 1 mandatory, multiple optional | One or more beacons, square/circle/Gaussian, designated target selection |
| Motion | Straight, circular, figure-8, random (+ spiral, sinusoidal) | All six |
| Camera limits | Pan / tilt 5–10 °/s, update ≥ 20 Hz | Rate-limited controller, 30 Hz loop |
| Performance | Acquisition ≤ 2 s, error ≤ 10 px, loss < 5 %, reacquisition ≤ 1 s, ≥ 20 FPS | Measured per run and written to the automatic performance log |
| Disturbances | Salt & pepper / Gaussian / Poisson noise, ±20 px jitter, haze · fog · rain · low light, platform motion | All of them, user-selectable |
| Benchmark-2 | MP4 @ 30 fps fed to the coarse pointing system, PTZ bypassed | **PS Benchmark** page: the MP4 is the camera, every frame analysed |

## 💡 Our solution

A **virtual pan-tilt camera** that finds, locks and holds a moving optical beacon through PS-grade noise, jitter and weather, plus a **real phone-camera gimbal** driven by exactly the same tracking pipeline.

```
INPUT ──▶ DETECT ──▶ ESTIMATE ──▶ DECIDE ──▶ ACT ──┐
 ▲  virtual scene /   blur-aware   Adaptive      search ·   rate-limited
 │  MP4 / phone       beacon       Tracker       lock ·     pan-tilt /
 │  camera            detection    (Kalman)      reacquire  ESP32 servos
 └──────────────── camera moves → next frame · 30 Hz closed loop ──────┘
```

**What makes it different**

| | |
|---|---|
| 🧠 **Adaptive Tracker** | A detection is accepted only if it is *physically possible* and *statistically consistent* with the Kalman prediction (plausibility gate + χ²/NIS gate, adaptive measurement noise, bounded process noise). The lock is held on the estimate, so glints, stars and reflections are ignored and short losses are bridged. |
| 🔁 **Fast recovery** | After a 2 s outage the tracker relocks **0.03 s** after the beacon returns (baseline 0.57 s); search restarts warm from the retained estimate, then cold with a lawnmower pattern. |
| 🛰️ **Sim → Real** | The same tracker drives a **3D-printed phone-camera gimbal** (Android phone → Mac → ESP32 → servos) live, with live graphs and a 3D twin on the website. |
| 🧪 **Evidence you can replay** | Experiments are pre-registered; **2,000 / 2,000** held-out runs were re-verified from raw logs with 0 differences. No tracker ever reads the simulator's ground truth. |

## 🏗️ Architecture

```mermaid
flowchart LR
  subgraph IN[Inputs]
    S[Virtual scene generator<br/>beacons · motions · disturbances]
    V[MP4 benchmark<br/>PTZ bypass]
    P[Phone camera<br/>scrcpy over USB]
  end
  D[Beacon detection<br/>blur-aware · ROI + full-frame fallback]
  E[Adaptive Tracker<br/>plausibility gate → NIS gate → Kalman<br/>adaptive R · bounded Q · 99 % ellipse]
  M[State machine + search planner<br/>SEARCH → ACQUIRE → TRACK ⇄ DEGRADED → REACQUIRE]
  C[Rate-limited controller]
  G[Virtual pan-tilt camera]
  H[ESP32 firmware<br/>CRC-framed serial · watchdog · E-STOP]
  UI[Mission Control dashboard<br/>live graphs · 3D gimbal · A/B · guide]
  LOG[(Automatic performance log<br/>JSON · CSV · NDJSON)]
  S --> D
  V --> D
  P --> D
  D --> E --> M --> C
  C --> G --> S
  C --> H --> P
  M --> UI
  M --> LOG
```

**Tracker states:** `SEARCH → ACQUIRE → TRACK ⇄ DEGRADED → REACQUIRE → (LOST → SEARCH)`, every transition with a reason code. A lost target means **hold**, never cut servo power.

## ✨ Features

**Mission Control** (website)
- **Live modes:** Real Camera · **Gimbal (ESP32)** with one-click *Start backend*, live phone camera, live pointing-error graphs, a 3D gimbal that follows the real pan / tilt, and console buttons (TRACK · HOLD · E-STOP)
- **Recorded:** MP4 analysis · **PS Benchmark** (Benchmark Performance-2 path)
- **Virtual engine:** Synthetic PS scenario · Browser simulation · **Adaptive A/B** (baseline vs Adaptive Tracker, same seed, same physics, live jitter / occlusion, **multi-beacon tracking with *Switch target***) · 60-second guided **Demo**
- **Evidence:** campaign results with 95 % intervals, failure replay, *Recompute & verify*
- **Guide:** interactive *Gimbal quick start* checklist that checks the Mac live, walkthrough, glossary, Scout tour

**Gimbal backend** (Python)
- Android phone camera over USB (scrcpy + ffmpeg, clock-synced timestamps), portrait support
- Red / green laser detector, Adaptive Tracker sidecar, search, controller, safety supervisor
- ESP32 serial protocol with CRC-16 frames, watchdog, limits, E-STOP; MOVE commands on a background thread
- Operator console + recorded **annotated MP4 with a live graph**; every run writes `run.json`, telemetry, serial log
- Calibration tools: camera-checked centre & range (`save_centre.py`), backlash, dead zone, latency

## 📊 Results

<p align="center">
  <img src="presentation/assets/chart_jitter.png" width="48%" alt="Accepted true detections under camera jitter"/>
  <img src="presentation/assets/chart_recovery.png" width="40%" alt="Reacquisition"/>
</p>
<p align="center"><img src="presentation/assets/shot_ab_strip.png" width="95%" alt="Adaptive A/B: baseline rejects the beacon, Adaptive Tracker keeps TRACKING"/></p>
<p align="center"><sub>Adaptive A/B, same seed and physics, ±10 px jitter: the baseline rejects the beacon, the Adaptive Tracker keeps it <b>TRACKING</b>.</sub></p>

| Result | Value | Source |
|---|---|---|
| True detections kept under ±10 px camera jitter | **100 %** (baseline 33 %) | `web/docs/darkhorse-tier1/` implementation report, DIST table (virtual engine) |
| Relock after the beacon returns from a 2 s outage | **0.03 s** (baseline 0.57 s) | same report, occlusion table |
| 1 s occlusion reacquired within 1 s | **100 %** of runs (baseline 0 %) | same report |
| Camera update rate | **1,800 / 1,800** frames on time at 30 Hz | `web/docs/PHASE6_FINAL_STATUS.md` |
| Processing speed | **22–52 FPS** across 80 loaded runs (PS ≥ 20) | same |
| Fast centring (held-out test) | **0.52 s** faster, **+4.6 pp** acquisitions within 2 s, 0 added false locks | same |
| Reproducibility | **2,000 / 2,000** runs re-verified from raw logs | same |
| Real gimbal | 30 fps phone camera, ~120 ms capture-to-Mac, still dot held within ~0.2° on pan | `gimbal-backend/docs/FINAL_GIMBAL_TRACKING_TUNING.md` |

Known limits are documented, not hidden: acquisition within 2 s from a random start is coverage-limited by the 4°×3° FOV against a 5 °/s slew (see `web/docs/SIH26169_FINAL_REQUIREMENTS_STATUS.md`), and the real gimbal is capped at 30 °/s by its firmware.

## 📁 Repository layout

| Folder | What it is |
|---|---|
| [`web/`](web) | Next.js website + Fastify backend: virtual engine (`src/sim`), Adaptive Tracker, search, PS profile, MP4 benchmark, Mission Control, guide, methodology, evidence |
| [`gimbal-backend/`](gimbal-backend) | Python hardware backend for the real gimbal: phone camera, detector, tracker, ESP32 protocol, console, calibration tools, tests, evidence, vendored ESP32 firmware (`vendor/codex_esp32`) |
| [`launcher/`](launcher) | `gimbal_launcher.py`: lets the website's *Start backend* button start the gimbal backend on the Mac (127.0.0.1 only) |
| [`cad/`](cad) | 3D-printed gimbal: STEP, STL, 3MF, drawings, BOM, renders, print settings |
| [`presentation/`](presentation) | SIH idea PPT (`.pptx` + `.pdf`), chart and slide build scripts, assets |
| [`research/`](research) | FSOC research notes, architecture study, pre-CAD feasibility |

## 🚀 Quick start

### Website (virtual engine, MP4 benchmark, Mission Control)

```bash
cd web
npm ci
npm run dev                         # http://localhost:3000/dashboard
# full local build with the backend (PS Synthetic mode, MP4 analysis, automatic reports):
node packaging/optitrack-launch.mjs # checks prerequisites, builds, opens http://127.0.0.1:3017/dashboard
```
Needs Node.js ≥ 20, and FFmpeg / ffprobe for MP4 input.

### Gimbal backend (no hardware needed for the tests)

```bash
cd gimbal-backend
python3 -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
python -m pytest -q tests                                      # 215 tests
python demo_phone.py --camera synthetic --mode mock            # synthetic camera + mock ESP32, nothing moves
```

## 🔧 Real hardware (3D gimbal)

| Part | Detail |
|---|---|
| Camera | Android phone (realme RMX5070) back camera over USB via scrcpy, 1280×720 @ 30 fps, portrait |
| Controller | ESP32 (OpticalTracker firmware): CRC-16 framed commands, 500 ms watchdog, E-STOP, limits and slew on the board; centre saved in flash |
| Servos | Pan GPIO18, tilt GPIO19, separate 5 V supply with shared ground |
| Gimbal | 3D-printed pan / tilt (`cad/`): pan ±20°, tilt ±12°, 30 °/s |

```bash
python3 launcher/gimbal_launcher.py      # once, leave the Terminal open
# then open the website → Mission Control → Gimbal (ESP32) → Start backend → TRACK
```
The guide's **Gimbal quick start** checklist checks the launcher, the ESP32 and the backend live.

## 🧪 Testing

| Suite | Command | Result |
|---|---|---|
| Gimbal backend | `cd gimbal-backend && python -m pytest -q tests` | 215 passed |
| Tracker + golden identity | `cd web && node scripts/fsoc-darkhorse-check.mjs` | 48 / 48 |
| PS contract checks | `node scripts/fsoc-phase1a-check.mjs` · `fsoc-phase1b-check.mjs` | 9 / 9 · 13 / 13 |
| Benchmark data | `node scripts/fsoc-benchmark-check.mjs` | 5 / 5 |
| Multi-beacon | `node scripts/phase4d/mb-check.mjs` | 27 / 27 |
| Types | `cd web && npx tsc --noEmit -p .` | clean (`src/`) |

## 📚 Documentation

- **Technical report:** [`web/docs/TECHNICAL_REPORT.md`](web/docs/TECHNICAL_REPORT.md) · **User manual:** [`web/docs/USER_MANUAL.md`](web/docs/USER_MANUAL.md)
- **Methodology:** [`web/docs/METHODOLOGY.md`](web/docs/METHODOLOGY.md) · **Requirement status:** [`web/docs/SIH26169_FINAL_REQUIREMENTS_STATUS.md`](web/docs/SIH26169_FINAL_REQUIREMENTS_STATUS.md)
- **Final status and evidence index:** [`web/docs/PHASE6_FINAL_STATUS.md`](web/docs/PHASE6_FINAL_STATUS.md) · [`web/docs/FINAL_EVIDENCE_INDEX.md`](web/docs/FINAL_EVIDENCE_INDEX.md)
- **Gimbal calibration and tuning:** [`gimbal-backend/docs/FINAL_GIMBAL_CALIBRATION.md`](gimbal-backend/docs/FINAL_GIMBAL_CALIBRATION.md) · [`gimbal-backend/docs/FINAL_GIMBAL_TRACKING_TUNING.md`](gimbal-backend/docs/FINAL_GIMBAL_TRACKING_TUNING.md)
- **SIH presentation:** the SIH slide deck (not published here)

## 💾 Backup notes

This private repository is the backup of the **current version** of every component, refreshed with one command on the development Mac:

```bash
bash ~/SIH-Optical-Tracking-Phase1/GITHUB-BACKUP/backup.sh "what changed"
```

Left out on purpose: installed packages and build output (`node_modules`, `.next`, `dist`, `.venv`), raw campaign logs and benchmark media too large for GitHub, gimbal run videos (run records `run.json` / `summary.json` are kept), secrets (`.env*`, keys, `.vercel`), and the **sealed held-out test set**, which never leaves the development machine.

---

<div align="center">

**OptiTrack authors** · Smart India Hackathon 2026 · SIH26169

© 2026 OptiTrack authors. All rights reserved. Private repository.

</div>

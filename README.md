<div align="center">

<img src="docs/banner.svg" alt="OptiTrack: a reticle with an uncertainty ellipse tracks a wandering laser beacon" width="100%">

<sub>Illustration of the tracking idea, not a recording.</sub>


### AI-assisted virtual camera tracking for coarse alignment of mobile Free-Space Optical Communication (FSOC) terminals

**Smart India Hackathon 2026 · Problem Statement SIH26169 · ISRO / Department of Space · Software**

[![Live site](https://img.shields.io/badge/LIVE%20SITE-optitrack--red--demo.vercel.app-000000?style=for-the-badge&logo=vercel)](https://optitrack-red-demo.vercel.app) [![Demo video](https://img.shields.io/badge/DEMO%20VIDEO-YouTube-FF0000?style=for-the-badge&logo=youtube&logoColor=white)](https://www.youtube.com/watch?v=LubwZ2suXzw)

![Next.js](https://img.shields.io/badge/Next.js-16-000000?logo=nextdotjs) ![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black) ![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white) ![Three.js](https://img.shields.io/badge/Three.js-0.184-000000?logo=threedotjs) ![Fastify](https://img.shields.io/badge/Fastify-5-000000?logo=fastify) ![Python](https://img.shields.io/badge/Python-3.13-3776AB?logo=python&logoColor=white) ![OpenCV](https://img.shields.io/badge/OpenCV-4-5C3EE8?logo=opencv&logoColor=white) ![ESP32](https://img.shields.io/badge/ESP32-C%2B%2B-E7352C?logo=espressif&logoColor=white)

<img src="presentation/assets/gimbal_front.jpg" height="300" alt="3D-printed pan-tilt gimbal with the phone camera"/> <img src="presentation/assets/gimbal_rear.jpg" height="300" alt="Gimbal rear: phone back camera and servos"/> <img src="presentation/assets/gimbal_title.jpg" height="300" alt="Gimbal side view"/>

*The 3D-printed pan-tilt gimbal: an Android phone camera, two servos and an ESP32, driven by the same tracker that runs the virtual camera.*

</div>

> [!IMPORTANT]
> **Status: a hackathon research prototype, not a finished product.**
> The tracker is evaluated **in simulation** and on **three real handheld-laser recordings that have no ground truth**.
> The 3D-printed gimbal has been run on real hardware in many recorded sessions (phone camera, ESP32, servos, hand-held laser). The beacon was detected in up to 98 % of frames and the gimbal moved on command, but **controlled, closed-loop tracking accuracy on the real rig has not been verified**, and no
> hardware-in-the-loop test has been run. Every number below is labelled **SIMULATED**, **MEASURED** or **NOT VERIFIED**: please read the labels. See [Status and known limits](#-status-and-known-limits).

### 👋 New here? Start with this

| Question | Short answer |
|---|---|
| **What is it?** | Software that keeps a moving laser beacon centred in a camera view, so a laser-communication terminal could point itself roughly at its partner (the "coarse alignment" step). |
| **What is FSOC?** | Free-Space Optical Communication: sending data on a laser beam through air or space. The beam is very narrow, so pointing must be accurate. |
| **What can I try with no install?** | The [live site](https://optitrack-red-demo.vercel.app) and the [demo video](https://www.youtube.com/watch?v=LubwZ2suXzw). |
| **What do I need to run it locally?** | Node.js 20 or newer for the website; Python 3 for the gimbal backend and its tests. See [Quick start](#-quick-start). |
| **What do I need for the real gimbal?** | A Mac, an Android phone on USB, the ESP32 and the 3D-printed gimbal. See [Real hardware](#-real-hardware-3d-gimbal). |
| **How do I read the numbers?** | Each is tagged **SIMULATED** (software only), **MEASURED** (real recording or rig) or **NOT VERIFIED**. Simulation is never hardware. |

### ✅ At a glance

| Area | Status | Evidence |
|---|---|---|
| Tracker, search and evidence layer in **simulation** | ✅ **Simulated, reproducible** | 2,000 / 2,000 held-out runs re-verified from raw logs |
| Website (Mission Control, benchmark, A/B, guide) | ✅ **Live and public** | [optitrack-red-demo.vercel.app](https://optitrack-red-demo.vercel.app) |
| Three real handheld-laser recordings | 🟡 **Measured, no ground truth** | Lock retention 94.9 / 81.6 / 94.7 % (baseline 1.5 / 0 / 10.7 %); tracking error not verifiable |
| Real 3D-printed gimbal, one demo run | 🟡 **Measured, uncontrolled** | Still dot 0.15–0.18° pan error; 978 of 4,298 frames dropped |
| Controlled closed-loop tracking on the rig | ❌ **Not verified** | Rig reaches TRACK in only a small share of frames |
| Hardware-in-the-loop tests (H0–H10) | ❌ **Never run** | Software self-checks and mocks only |
| Gimbal CAD | 🟡 **Digital checks only** | Not physically validated; fit-coupon print recommended first |

---

## 📌 Contents

[Live links](#-live-links) · [The problem](#-the-problem) · [Our solution](#-our-solution) · [Architecture](#%EF%B8%8F-architecture) · [Features](#-features) · [Results](#-results) · [Status and known limits](#-status-and-known-limits) · [Repository layout](#-repository-layout) · [Quick start](#-quick-start) · [Real hardware](#-real-hardware-3d-gimbal) · [Testing](#-testing) · [Documentation](#-documentation) · [About this repository](#-about-this-repository)

## 🔗 Live links

| Link | What it is | Open to everyone? |
|---|---|---|
| **https://optitrack-red-demo.vercel.app** | **The public site.** Production deployment `7rv9bciv7` (deployed 5 Oct 2026). Landing page with the 3D mission scene, Mission Control, benchmark, guide, methodology and evidence. | **Yes** |
| [**YouTube demo video**](https://www.youtube.com/watch?v=LubwZ2suXzw) | *OptiTrack: AI-Based Virtual Camera Tracking for Free-Space Optical Communication (SIH26169)*. Video walkthrough of the project. | **Yes** |
| `optitrack-red-demo-aiogwjuvq-garv-saarthi.vercel.app` | A second address of **the same production deployment** (`7rv9bciv7`). Identical build. | No: Vercel's deployment-protection login (the project owner can open it) |
| `optitrack-red-demo-gimbal-garv-saarthi.vercel.app` | An earlier **preview** deployment (`9jsdyCF1E`, 5 Oct 2026). It is the address the local gimbal launcher is allowed to talk to. Superseded by the production deployment (marked *Stale* in Vercel); its dashboard pages carry the same tabs and text as production. | No: deployment-protection login |

Use the first link. The other two are listed so the addresses the code refers to are explained: the gimbal bridge's allowed-origin pattern accepts `optitrack-red-demo[-<id>]-garv-saarthi.vercel.app`.

> [!IMPORTANT]
> The website is a *console*. The hosted site cannot reach USB devices, so the **Gimbal (ESP32)** tab only works after you start the Python backend on a Mac that has the phone and the ESP32 attached (see [Real hardware](#-real-hardware-3d-gimbal)). Without it the tab shows *NO LINK*. The browser modes (Real Camera, MP4, Simulation, Adaptive A/B, Demo, Evidence, PS Benchmark) work on the hosted site by themselves.

<details>
<summary><b>Plain-language glossary</b> (terms used below)</summary>

| Term | Meaning |
|---|---|
| Beacon | The small bright light (here a laser dot) the system looks for and follows. |
| Kalman filter | A filter that blends a prediction of where the beacon should be with each noisy measurement. |
| Gate | A check that decides whether a detection is believable before it is used. |
| NIS | Normalised innovation squared: a score of how surprising a measurement is compared with the prediction. |
| IFOV | The angle covered by one pixel. |
| ROI | Region of interest: a small part of the frame searched first, before the whole frame. |
| Coasting | Carrying on from the filter's estimate while the beacon is briefly not detected. |
| PWM | The pulse signal that makes a servo hold its position; when it is removed the servo goes limp. |
| CRC-16 | A short check code on each serial message that detects corruption. |
| scrcpy | A tool that streams an Android phone's screen/camera to the computer over USB. |
| HOLD / SAFE_STOP / E-STOP | Keep position / latched safe state after a fault / emergency stop. |

</details>

## 🎯 The problem

FSOC links between moving platforms (satellites, UAVs, ground terminals) offer gigabit rates on licence-free spectrum, but the beam is extremely narrow: a small pointing error breaks the link. Before fine pointing can take over, a **coarse alignment** stage must **observe** the scene, **acquire and detect** the remote beacon, **estimate** its position and **keep it in view** while everything moves.

SIH26169 asks for this stage in software: a configurable virtual scene, moving beacons, a movable virtual pan-tilt camera, realistic disturbances, and live performance statistics.

| PS parameter | Requirement | How OptiTrack addresses it |
|---|---|---|
| Camera | 640×480 @ ≥ 30 Hz, 4°×3° FOV, starts at screen centre | Virtual camera at 30 Hz, configurable FOV/resolution |
| Targets | Beacon 5–20 px, 1 mandatory, multiple optional | One or more beacons, square/circle/Gaussian, designated target selection |
| Motion | Straight, circular, figure-8, random (+ spiral, sinusoidal) | All six |
| Camera limits | Pan / tilt 5–10 °/s, update ≥ 20 Hz | Rate-limited controller, 30 Hz loop |
| Performance | Acquisition ≤ 2 s, error ≤ 10 px, loss < 5 %, reacquisition ≤ 1 s, ≥ 20 FPS | Measured per run and written to the automatic performance log (see limits below: not every target is met) |
| Disturbances | Salt & pepper / Gaussian / Poisson noise, ±20 px jitter, haze · fog · rain · low light, platform motion | All of them, user-selectable |
| Benchmark-2 | MP4 @ 30 fps fed to the coarse pointing system, PTZ bypassed | **PS Benchmark** page: the MP4 is the camera, every frame analysed |

## 💡 Our solution

A **virtual pan-tilt camera** that finds, locks and holds a moving optical beacon through PS-grade noise, jitter and weather, plus a **real phone-camera gimbal** driven by the same tracking pipeline.

```mermaid
flowchart LR
  subgraph SENSE["① SENSE"]
    A1(["🎬 <b>Virtual scene</b><br/>beacons · motion · weather"])
    A2(["🎞️ <b>MP4 recording</b><br/>PTZ bypassed"])
    A3(["📱 <b>Phone camera</b><br/>USB · scrcpy · 30 fps"])
  end

  subgraph PERCEIVE["② PERCEIVE"]
    B1{{"🔍 <b>Beacon detection</b><br/>blur-aware<br/>ROI + full-frame fallback"}}
  end

  subgraph THINK["③ ESTIMATE AND DECIDE"]
    C1["📐 <b>Adaptive Tracker</b><br/>2 gates · Kalman filter<br/>99 % uncertainty ellipse"]
    C2["🧭 <b>State machine + search</b><br/>SEARCH → ACQUIRE → TRACK<br/>DEGRADED → REACQUIRE"]
  end

  subgraph ACT["④ ACT"]
    D1["⚙️ <b>Rate-limited controller</b><br/>soft limits · HOLD on loss"]
    D2(["🎥 <b>Virtual pan-tilt camera</b>"])
    D3(["🦾 <b>ESP32 + servos</b><br/>real pan / tilt"])
  end

  A1 --> B1
  A2 --> B1
  A3 --> B1
  B1 --> C1 --> C2 --> D1
  D1 --> D2
  D1 --> D3
  C2 --> UI["🖥️ <b>Mission Control</b><br/>live graphs · 3D gimbal"]
  C2 --> LOG[("📊 <b>Performance log</b><br/>JSON · CSV · NDJSON")]
  LOOP{{"🔁 <b>Closed loop · 30 Hz</b><br/>the camera or gimbal moves,<br/>so the next frame is new"}}
  D2 --> LOOP
  D3 --> LOOP

  classDef src fill:#e8f1ff,stroke:#2f6fed,stroke-width:2px,color:#0b2a66
  classDef perc fill:#fff4e5,stroke:#e08a00,stroke-width:2px,color:#5c3500
  classDef think fill:#eefbf3,stroke:#1f9d55,stroke-width:2px,color:#0a3d1f
  classDef act fill:#f3ecff,stroke:#7c4dff,stroke-width:2px,color:#2c1a66
  classDef out fill:#f5f5f5,stroke:#666,stroke-width:1.5px,color:#222
  classDef loop fill:#fdecf4,stroke:#d6336c,stroke-width:2px,color:#5c0f2e
  class A1,A2,A3 src
  class B1 perc
  class C1,C2 think
  class D1,D2,D3 act
  class UI,LOG out
  class LOOP loop
  style SENSE fill:#f4f8ff,stroke:#2f6fed,stroke-dasharray:4 3
  style PERCEIVE fill:#fffaf0,stroke:#e08a00,stroke-dasharray:4 3
  style THINK fill:#f6fdf9,stroke:#1f9d55,stroke-dasharray:4 3
  style ACT fill:#faf7ff,stroke:#7c4dff,stroke-dasharray:4 3
```

**The tracking method: Consistency-Governed Tracking (CGT, also called "Dark-Horse" in the code and "Adaptive Tracker" in the UI)**

| Stage | What it does (constants from `web/src/sim`) |
|---|---|
| Gate 1: physical plausibility | A detection is rejected if the innovation exceeds what the beacon could physically have moved: `\|ν\| ≤ 12·(coast+dt) + (20+6)·IFOV` per axis. This is the **only** gate that rejects a measurement. |
| Gate 2: statistical consistency | Joint 2-dof NIS against χ²(0.999) = 13.8155. It never rejects; it adapts the filter instead. |
| Adaptive measurement noise R̂ | From covariance matching, capped at 16 px, allowed to rise only when the innovations are white (ρ ≤ 0.4). |
| Bounded process noise Q | Scaled 1..16×, decaying at 0.92; a detected manoeuvre applies fading-memory scaling `P ← (d²/13.8)·P`. |
| Consistency monitor | 60-frame window, NIS band 1.526 – 2.537. |
| State machine | `SEARCH → ACQUIRE → TRACK ⇄ DEGRADED → REACQUIRE → (LOST → SEARCH)`, seconds-based dwell, a reason code on every transition. |
| Retention | The lock is held on the estimate (up to 2.6 s of coasting), so glints, stars and reflections are ignored and short losses are bridged. |
| Search | Spiral (default), plus hybrid / lawnmower / auto (experimental, **not promoted**), warm from the retained estimate then cold. |

A **baseline** tracker (Singer-model Kalman filter, physical gate, 7-state machine) is kept alongside it, so every comparison is paired: same seed, same physics.

**What happens to every detection**

```mermaid
flowchart TD
  Z["📍 Detection at frame t"] --> G1{"Gate 1: physically possible?<br/>innovation ≤ 12·(coast+dt) + (20+6)·IFOV"}
  G1 -- "no" --> REJ["🚫 Reject the measurement<br/>coast on the estimate"]
  G1 -- "yes" --> UPD["Kalman update"]
  UPD --> G2["Gate 2: joint NIS vs χ² (0.999) = 13.8155<br/>never rejects, only adapts"]
  G2 --> ADA["🔧 Adapt<br/>R̂ ≤ 16 px, rises only on white innovations<br/>Q ×1..16, decay 0.92<br/>manoeuvre: fading-memory scaling"]
  ADA --> LOCK["🔒 Lock held on the estimate<br/>coasting up to 2.6 s"]
  REJ --> LOCK

  classDef gate fill:#fff4e5,stroke:#e08a00,stroke-width:2px,color:#5c3500
  classDef good fill:#eefbf3,stroke:#1f9d55,stroke-width:2px,color:#0a3d1f
  classDef bad fill:#fdecec,stroke:#d93025,stroke-width:2px,color:#661111
  class G1,G2 gate
  class UPD,ADA,LOCK good
  class REJ bad
```

**Tracker states**

```mermaid
stateDiagram-v2
  [*] --> SEARCH
  SEARCH --> ACQUIRE
  ACQUIRE --> TRACK
  TRACK --> DEGRADED
  DEGRADED --> TRACK
  DEGRADED --> REACQUIRE
  REACQUIRE --> TRACK
  REACQUIRE --> LOST
  LOST --> SEARCH
  SAFE_STOP: SAFE_STOP (servos hold)
  note right of SAFE_STOP
    Any serial or tracker fault
    latches this state
  end note
```

Every transition carries a reason code and uses seconds-based dwell times (not frame counts).

## 🏗️ Architecture

<p align="center"><img src="docs/pan-tilt-schematic.svg" alt="Animated schematic of the pan-tilt gimbal: side view showing tilt sweep and top view showing pan sweep, with the camera field of view" width="100%"></p>
<p align="center"><sub>Schematic of the pan-tilt idea (illustrative angles, not a measured rig).</sub></p>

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

**Two separate pipelines.** The *browser* pipeline (Real Camera, MP4, Simulation, Adaptive A/B, Benchmark) runs TypeScript in a Web Worker or in the `/api/cloud/track` serverless function. The *hardware* pipeline is Python on a Mac (`gimbal-backend/demo_phone.py`): phone camera → detector → tracker (baseline or the CGT runtime, compiled from the same TypeScript and run as a Node sidecar) → controller → ESP32. The two share the tracking maths, not the process. Browser Real Camera and MP4 modes use the **baseline** tracker by default; the PS Benchmark page defaults to CGT.

**How the website talks to the real gimbal**

```mermaid
sequenceDiagram
  autonumber
  actor Op as Operator
  participant Web as Dashboard (Vercel page)
  participant L as Launcher 127.0.0.1:8764
  participant B as Backend demo_phone.py (Mac)
  participant E as ESP32 + servos

  Op->>Web: Start backend
  Web->>L: /start
  L->>B: start demo_phone.py --web
  Note over B: reads phone frames over USB (scrcpy)
  B-->>Op: prints the dashboard link and a per-run key (in the URL fragment)
  loop about 10 Hz
    Web->>B: GET /status?t=key (127.0.0.1:8765)
    B-->>Web: telemetry, original and tracked MJPEG frames
  end
  Op->>Web: TRACK
  Web->>B: POST /action TRACK
  loop 20 Hz while a target is held
    B->>E: MOVE (centidegrees)
    E-->>B: reply
  end
  Note over B,E: Target lost: HOLD, PWM stays on
  Note over Web,B: Page stops polling: backend holds the servos
```

The bridge listens on 127.0.0.1 only, needs the per-run key, accepts requests only from the OptiTrack dashboard origin, and only the console's nine actions (CALIBRATE, TEST, TRACK, HOLD, ESTOP, TOGGLE_TRACKER, CYCLE_SEARCH, HOME, RESET). If the page stops polling while tracking, the backend **holds** the servos.

## ✨ Features

**Mission Control** (website)
- **Live modes:** Real Camera · **Gimbal (ESP32)** with *Start backend*, live phone camera, live pointing-error graphs, a 3D gimbal that follows the real pan / tilt, and console buttons (TRACK · HOLD · E-STOP)
- **Recorded:** MP4 analysis · **PS Benchmark** (Benchmark Performance-2 path)
- **Virtual engine:** Synthetic PS scenario · Browser simulation · **Adaptive A/B** (baseline vs Adaptive Tracker, same seed, live jitter / occlusion, **multi-beacon tracking with *Switch target***) · 60-second guided **Demo**
- **Evidence:** campaign results with 95 % intervals, failure replay, *Recompute & verify* (hosted: static export of 42 replayable runs)
- **Guide:** interactive *Gimbal quick start* checklist, walkthrough, glossary, Scout tour

**Gimbal backend** (Python)
- Android phone camera over USB (scrcpy + ffmpeg, clock-synced timestamps), portrait support
- Red / green laser detector, tracker sidecar, search, controller, safety supervisor
- ESP32 serial protocol with CRC-16 frames, watchdog, limits, E-STOP; MOVE commands on a background thread
- Operator console + recorded **annotated MP4 with a live graph**; every run writes `run.json`, telemetry and the serial wire log
- Calibration tools: centre and range, backlash, dead zone, repeat-position, command-rate, latency

## 📊 Results

<p align="center">
  <img src="presentation/assets/chart_jitter.png" width="48%" alt="Accepted true detections under camera jitter"/>
  <img src="presentation/assets/chart_recovery.png" width="40%" alt="Reacquisition"/>
</p>
<p align="center"><img src="presentation/assets/shot_ab_strip.png" width="95%" alt="Adaptive A/B: baseline rejects the beacon, Adaptive Tracker keeps TRACKING"/></p>
<p align="center"><sub>Adaptive A/B in the <b>virtual engine</b>, same seed and physics, ±10 px jitter: the baseline rejects the beacon, the Adaptive Tracker keeps it <b>TRACKING</b>. Simulation, not hardware.</sub></p>

| Result | Value | Medium | Source |
|---|---|---|---|
| True detections kept under ±10 px camera jitter | **100 %** (baseline 33 %) | **SIMULATED** | `web/docs/darkhorse-tier1/` implementation report |
| Relock after the beacon returns from a 2 s outage | **0.03 s** (baseline 0.57 s) | **SIMULATED** | same report |
| 1 s occlusion reacquired within 1 s | **100 %** of runs (baseline 0 %) | **SIMULATED** | same report |
| Fast centring (hold + PTOS), held-out test | **−0.52 s** visibility-to-lock, **+4.6 pp** acquisitions within 2 s, 0 added false or wrong locks | **SIMULATED** (inert on the hardware path) | `web/docs/PHASE6_FINAL_STATUS.md` |
| Reproducibility | **2,000 / 2,000** held-out simulation runs re-verified from raw logs | **SIMULATED** | same |
| Processing speed | **22–52 FPS** across 80 loaded runs (PS ≥ 20) | software timing, no hardware | same |
| Real handheld-laser recordings (3 files, no ground truth): lock retention, CGT vs baseline | 94.9 / 81.6 / 94.7 % vs 1.5 / 0 / 10.7 % | **MEASURED** on recordings, **tracking error NOT VERIFIED** | `web/docs/OPTITRACK_CURRENT_STATE_HANDOFF_2026-10-01.md` §8 (30 Sep build) |
| Real gimbal, still dot (first 15 s of one hand-held-laser run) | pan error **0.15–0.18°** median; camera 29.9 fps, capture→Mac 120 ms p50 | **MEASURED**, single run | `gimbal-backend/docs/FINAL_GIMBAL_TRACKING_TUNING.md` |

> [!NOTE]
> **Simulated vs measured.** Rows marked SIMULATED come from software runs only and say nothing about the real rig. The two MEASURED rows come from real recordings or one uncontrolled demo run.

In that same real-gimbal run the backend processed 23.2 fps with **978 of 4,298 frames dropped**, and **67 % of frames were at a travel limit** because the hand moved the dot outside pan ±20° / tilt ±12°. Fast swings fall behind because the firmware slews at most 30°/s. That is a single uncontrolled demo run, not a benchmark.

## 🧭 Status and known limits

Stated plainly, because a public repository should not over-claim.

**What is verified**
- The tracker, search, evidence layer and web app, **in simulation**; the hardware safety logic **against a software ESP32 emulator** (the unmodified firmware core compiled on the host).
- The ESP32 firmware protocol and limits, **in software-only tests** (87 tests, with *assumed* servo-plant parameters).
- Phone camera capture timing and the serial round trip on the real rig (transport ≈ 111–120 ms, serial RTT ≈ 25 ms).

**Real-rig recordings of the 3D-printed gimbal (MEASURED, no ground truth)**

12 recorded sessions (3 on 4 Oct, 9 on 23 Oct 2026), profile `codex3d`, hand-held red laser. Numbers come from each run's own `run.json`.

| Quantity | Measured |
|---|---|
| Camera rate | about 30 fps |
| Capture to host delay | about 120 ms (median) |
| Beacon detected, best complete runs | 98 % (14 s), 92 % (187 s), 89 % (142 s) |
| Backend processing rate | 14–29 fps (one run below the 20 fps target) |
| Tracker in TRACK state | only 1–10 % of frames; most time is ACQUIRE or REACQUIRE |
| Gimbal commands | 1,500 MOVE commands acknowledged by the ESP32 in the 142 s run |

> [!NOTE]
> **Excluded runs.** Three early runs on 23 Oct (22 %, 35 % and 20 % detection) were done with the servo power supply unplugged, so the gimbal could not move. The ESP32 runs from USB and still answered `ok`, so the software could not tell. This is an operator note, not recorded in the logs. These runs are not used for any result here.

> [!NOTE]
> **Observation (operator, not verified).** The gimbal followed the beacon well in the video of the 187 s run. The laser also reflected off the table, and the tracker followed the reflection too. This is a likely reason the tracker rarely reached the TRACK state (1 % in that run). It has not been tested yet. Planned check, after exams: repeat a run with the table covered by matte cloth or paper and compare the TRACK share.

> [!WARNING]
> **What is NOT verified**
>
> - **Closed-loop tracking accuracy on the real rig** under a controlled protocol (fixed beacon, known steps, slow sweeps). The rig reaches the TRACK state in only a small fraction of frames in the recorded sessions (0–2 % in the early sessions); real sessions so far used a hand-held laser.
> - **Tracking error against ground truth** (PS-17) on any real recording: no ground-truth labels exist for the three real videos.
> - **Photon-to-servo latency**, and the effect of the 20 Hz async-MOVE change, on hardware.
> - **Any hardware-in-the-loop test** (the pre-registered H0–H10 checklist has not been run on hardware).
> - PS **DEL-01** (standalone executable) and **DEL-03** (10–15 page report) per the 1 Oct compliance matrix.

> [!CAUTION]
> **Targets from the PS that are not met on current evidence**
>
> - *Acquisition ≤ 2 s from a random start* is **coverage-limited**, not a tuning gap: 4°×3° field of view against a 5–10 °/s slew gives only 14.4 % (5 °/s) and 12.1 % → 7.6 % after the smear correction (10 °/s) of random starts within 2 s.
> - *Target loss < 5 %*: the CGT tracker gets 3–4 % post-lock loss on two of the three real recordings but **16.8 %** on the one where the laser is switched off and on repeatedly.
> - *≥ 20 FPS*: met by the core tracker, but the end-to-end wall rate on one real recording was 18.5 FPS, and the hardware backend ran 23–27 fps while dropping frames.

> [!NOTE]
> **Model limits.** The acquisition-probability model **failed its pre-registered held-out test** (rank correlation ρ = 0.839; tables exist only at σ = 0, 10, 20 px with no interpolation), so its domain is restricted to those values and it makes no prediction for the real rig. This is documented, not hidden: see `web/docs/PHASE6_FINAL_STATUS.md`.

> [!CAUTION]
> **Hardware safety: read before powering a gimbal.** The ESP32 firmware removes servo pulses on several events (diagram and list below), and the phone on the tilt axis can then drop.

```mermaid
flowchart TD
  EV{"What happened?"}
  EV -- "Target lost" --> HOLD["✋ HOLD<br/>PWM stays on, servos keep position"]
  EV -- "Serial or tracker fault" --> SS["🛑 SAFE_STOP<br/>latched, servos hold"]
  EV -- "Dashboard stops polling<br/>(about 3 s, web mode)" --> HOLD
  EV -- "Operator DISABLE or E-STOP" --> OFF["⚠️ Firmware removes PWM<br/>tilt payload can drop"]
  EV -- "Firmware fault, reboot or<br/>scheduler gap over 100 ms" --> OFF

  classDef safe fill:#eefbf3,stroke:#1f9d55,stroke-width:2px,color:#0a3d1f
  classDef warn fill:#fdecec,stroke:#d93025,stroke-width:2px,color:#661111
  class HOLD,SS safe
  class OFF warn
```

- A lost target means **HOLD** (PWM stays on); the host never cuts servo power as normal behaviour. Serial or tracker faults latch SAFE_STOP and hold.
- The ESP32 firmware **does** remove PWM on `DISABLE`, a serial `ESTOP`, any fault, a reboot, or a scheduler gap over 100 ms. **The phone on the tilt axis can then drop.** Support the phone when powering the board, opening the serial port (it resets the board), or pressing E-STOP.
- The firmware's **physical E-stop input is compiled out** by default (`SIH_ESTOP_PIN = -1`). Only the serial E-STOP exists. Fit a physical servo-supply cut-off.
- The servo model (MG996R in the design documents, an MG995 on the earlier cardboard rig) and the servo power arrangement are described inconsistently across the documents and are not yet confirmed.
- Firmware flashing and raising the 30 °/s cap are deliberate, manual operator actions.

<details>
<summary><b>Known issues</b> (found in a full read-through on 2026-12-06; not all fixed here)</summary>

- The deployed site's Gimbal-fork wording removed some simulation/hardware-validity warnings; the labels in this README are authoritative until the site text is restored.
- A few docs are stale (`FINAL_GIMBAL_CONFIGURATION`, `FINAL_GIMBAL_HARDWARE_IDENTITY`, a "no codex3d profile" line in `FINAL_GIMBAL_CURRENT_STATE`); the saved gimbal profile `codex3d` does exist.
- The `web/` Dockerfile expects a standalone Next build that `next.config.ts` only produces when `OPTITRACK_STANDALONE=1`.
- The gimbal launcher on `127.0.0.1:8764` checks the browser Origin but has no key; the web E-STOP has no confirmation step.
- The audit gaps M1–M12 from the 30 Sep backend audit are only partly closed; the integration fixes (REINIT replay event and others) live in a separate working tree and are **not** in this repository.
- `ENGINE_MODULES` does not include `sim-run`, `envelope` or `median`, so edits there do not change the engine fingerprint.

</details>

## 📁 Repository layout

| Folder | What it is |
|---|---|
| [`web/`](web) | Next.js website + Fastify backend: virtual engine (`src/sim`), Adaptive Tracker, search, PS profile, MP4 benchmark, Mission Control, guide, methodology, evidence |
| [`gimbal-backend/`](gimbal-backend) | Python hardware backend for the real gimbal: phone camera, detector, tracker, ESP32 protocol, console, calibration tools, tests, run records, and the vendored ESP32 firmware (`vendor/codex_esp32/firmware/OpticalTracker`) and the earlier cardboard-rig test firmware (`firmware/esp32_pan_tilt`) |
| [`launcher/`](launcher) | `gimbal_launcher.py`: lets the website's *Start backend* button start the gimbal backend on the Mac (127.0.0.1 only) |
| [`cad/`](cad) | 3D-printed gimbal: STEP, STL, 3MF, drawings, BOM, renders, print settings. **Digitally checked only; not physically validated.** |
| [`presentation/`](presentation) | SIH idea PPT (`.pptx` + `.pdf`), chart and slide build scripts, assets |
| [`research/`](research) | FSOC research notes, architecture study, pre-CAD feasibility |
| [`tools/`](tools) | Helper scripts |

## 🚀 Quick start

> [!TIP]
> You do not need to install anything to look around: open the [live site](https://optitrack-red-demo.vercel.app). Install only if you want to run it yourself. Commands below are for a macOS-style terminal.

### Website (virtual engine, MP4 benchmark, Mission Control)

<details open>
<summary><b>Step 1 · Start the website in development mode</b></summary>

This installs the exact locked dependencies, then starts the dev server.

```bash
cd web
npm ci
npm run dev        # http://localhost:3000/dashboard
```

**Check it worked:** http://localhost:3000/dashboard opens in your browser.

</details>

<details open>
<summary><b>Step 2 (optional) · Full local build with the backend</b></summary>

This gives you PS Synthetic mode, MP4 analysis and automatic reports. The launcher checks prerequisites, builds, and opens the page for you.

```bash
node packaging/optitrack-launch.mjs
```

**Check it worked:** http://127.0.0.1:3017/dashboard opens.

</details>

> [!NOTE]
> Needs Node.js 20 or newer (developed on 24), and FFmpeg / ffprobe for MP4 input. This is Next.js 16, which has breaking changes from earlier versions: read `web/node_modules/next/dist/docs/` before changing framework code. For a hosted-mode build set `NEXT_PUBLIC_FSOC_HOSTED=1` at **build** time.

### Gimbal backend (no hardware needed for the tests)

<details open>
<summary><b>Step 3 · Create a Python environment and run the tests</b></summary>

This makes an isolated environment, installs the requirements and runs the test suite.

```bash
cd gimbal-backend
python3 -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
python -m pytest -q tests
```

**Check it worked:** pytest ends with a "passed" summary (last recorded: 215 passed, 2 opt-in live-camera tests skipped).

</details>

<details open>
<summary><b>Step 4 · Run the backend with a synthetic camera</b></summary>

This uses a synthetic camera and a mock ESP32, so nothing moves.

```bash
python demo_phone.py --mode mock --camera synthetic
```

**Check it worked:** the backend starts and prints its dashboard link (see the sequence diagram above).

</details>

## 🔧 Real hardware (3D gimbal)

> [!WARNING]
> Read [Status and known limits](#-status-and-known-limits) (hardware safety) first. The phone on the tilt axis can drop if the servos lose their signal. Hold the phone while powering the board or opening the serial port.

| Part | Detail |
|---|---|
| Camera | Android phone (realme RMX5070) back camera over USB via scrcpy, 1280×720 @ 30 fps, portrait, capture→Mac ≈ 100–120 ms |
| Controller | ESP32-WROOM-32 (OpticalTracker firmware): CRC-16 framed centidegree commands, 500 ms command lease / watchdog, serial E-STOP, limits and slew on the board; calibration saved in flash (NVS) |
| Servos | Pan GPIO18, tilt GPIO19; servo model and supply to be confirmed (see safety above) |
| Gimbal | 3D-printed pan / tilt (`cad/`). Profile `codex3d`: pan ±20°, tilt ±12°, 30 °/s firmware cap, 18.5 / 17.0 px per degree, 20 Hz async MOVE |

<details open>
<summary><b>Step 1 · Start the launcher (once, on the Mac)</b></summary>

The launcher lets the website's *Start backend* button start the gimbal backend on your Mac. Leave this Terminal open. Add `--mock` for a simulated ESP32.

```bash
python3 launcher/gimbal_launcher.py
```

**Check it worked:** the launcher keeps running, and the guide's **Gimbal quick start** checklist sees it.

</details>

<details open>
<summary><b>Step 2 · Connect from the website</b></summary>

Open the website, then Mission Control, then **Gimbal (ESP32)**, press **Start backend**, then **TRACK**.

**Check it worked:** the Gimbal tab stops showing *NO LINK* and shows the live phone camera.

</details>

> [!NOTE]
> The guide's **Gimbal quick start** checklist checks the launcher, the ESP32 and the backend live. **TRACK arms the servos; the system starts in PREVIEW and holds on loss.** Use Chrome or Edge: Safari blocks `http://127.0.0.1` from an https page.

## 🧪 Testing

| Suite | Command | Last recorded result |
|---|---|---|
| Gimbal backend | `cd gimbal-backend && python -m pytest -q tests` | 215 passed (2 opt-in live-camera tests skipped) |
| Tracker + golden identity | `cd web && node scripts/fsoc-darkhorse-check.mjs` | 48 / 48 |
| PS contract checks | `node scripts/fsoc-phase1a-check.mjs` · `fsoc-phase1b-check.mjs` | 9 / 9 · 13 / 13 |
| Benchmark data | `node scripts/fsoc-benchmark-check.mjs` | 5 / 5 |
| Multi-beacon | `node scripts/phase4d/mb-check.mjs` | 27 / 27 |
| Types | `cd web && npx tsc --noEmit -p .` | clean (`src/`) |

> [!NOTE]
> These are the results recorded when the repository was last refreshed; they were not re-run for this README. The `fsoc-ps-check` "18 / 18" is a *feature* check, not numeric PS compliance.

## 📚 Documentation

| Read this | For |
|---|---|
| [`web/docs/OPTITRACK_CURRENT_STATE_HANDOFF_2026-10-01.md`](web/docs/OPTITRACK_CURRENT_STATE_HANDOFF_2026-10-01.md) | **Best single document:** architecture, commands, hardware measurements, what is and is not verified |
| [`web/docs/TECHNICAL_REPORT.md`](web/docs/TECHNICAL_REPORT.md) · [`web/docs/USER_MANUAL.md`](web/docs/USER_MANUAL.md) | Technical report · user manual |
| [`web/docs/METHODOLOGY.md`](web/docs/METHODOLOGY.md) · [`web/docs/SIH26169_FINAL_REQUIREMENTS_STATUS.md`](web/docs/SIH26169_FINAL_REQUIREMENTS_STATUS.md) | Methodology · requirement status |
| [`web/docs/PHASE6_FINAL_STATUS.md`](web/docs/PHASE6_FINAL_STATUS.md) · [`web/docs/FINAL_EVIDENCE_INDEX.md`](web/docs/FINAL_EVIDENCE_INDEX.md) | Final status and evidence index |
| [`gimbal-backend/docs/FINAL_GIMBAL_CALIBRATION.md`](gimbal-backend/docs/FINAL_GIMBAL_CALIBRATION.md) · [`gimbal-backend/docs/FINAL_GIMBAL_TRACKING_TUNING.md`](gimbal-backend/docs/FINAL_GIMBAL_TRACKING_TUNING.md) | Gimbal calibration and tuning |
| [`presentation/`](presentation/) · [YouTube demo video](https://www.youtube.com/watch?v=LubwZ2suXzw) | The slide decks are not published here (the build scripts and assets are); their headline numbers are the simulated ones above |

## 💾 About this repository

> [!NOTE]
> This repository is a curated snapshot of the **current version** of each component, refreshed from the development Mac. Contents reflect the project as of **5 October 2026**; later final-gimbal run evidence and experiment trees are not included.
>
> Left out on purpose: installed packages and build output (`node_modules`, `.next`, `dist`, `.venv`), raw campaign logs and benchmark media too large for GitHub, gimbal run videos (run records `run.json` / `summary.json` are kept), secrets (`.env*`, keys, `.vercel`), the ESP32 flash dumps, and the **sealed held-out test set**, which never leaves the development machine.

> [!IMPORTANT]
> **Two different projects share the name "OptiTrack"**: this one (SIH26169, FSOC pointing) and an unrelated space-debris conjunction-analysis product, **Orbital Safety** (live site: https://optitrack-one-hack.vercel.app). This repository is only the former.

---

<div align="center">

Smart India Hackathon 2026 · SIH26169 · [Demo video](https://www.youtube.com/watch?v=LubwZ2suXzw)

© 2026 OptiTrack authors. All rights reserved. (No open-source licence has been chosen yet.)

</div>

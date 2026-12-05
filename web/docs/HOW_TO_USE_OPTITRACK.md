# How to use OptiTrack

OptiTrack does coarse alignment for mobile free-space optical communication (SIH26169). It finds an optical beacon in camera frames and estimates its direction and how uncertain that estimate is (Darkhorse / CGT). Then it points a pan/tilt gimbal at the beacon and recovers after a loss.

Each number carries one of these labels: **MEASURED**, **CALCULATED**, **SIMULATED**, **SOURCE-REPORTED** or **NOT VERIFIED**.

## Where to start

| You want to | Open |
|---|---|
| A short orientation | `/` (landing): the *Welcome to OptiTrack* card appears once. Reopen it with **GUIDE** in the header. |
| The evaluator guide | `/guide`: modes, the first-session wizard, how to read the screen, the benchmark, evidence, the 14-step walkthrough, the glossary and troubleshooting. |
| A 60-second demo | `/dashboard?mode=demo`: Mission Control opens in the scripted demo mode. That mode is provided by the dashboard. |
| The SIH benchmark video | `/benchmark`, or Mission Control → **MP4**. |
| Mission Control | `/dashboard`, with tabs Real Camera, MP4, Simulation, CGT A/B, Evidence and Gimbal (ESP32). |
| Methodology and results | `/research` |

The landing page's **FOR EVALUATORS** block links to all of these.

## Modes

| Mode | Needs | Label |
|---|---|---|
| Simulation | a browser | SIMULATED |
| Recorded video (MP4 / benchmark) | the MP4 | MEASURED FROM REAL VIDEO only with ground truth, otherwise UNSCORED |
| Phone USB | phone + Mac backend, mock ESP32 | PHONE_USB (nothing moves) |
| Real hardware | phone + ESP32 + gimbal | REAL_HARDWARE (servos move after TRACK) |

For the camera, see [CAMERA_SETUP.md](CAMERA_SETUP.md). For the rig, see [REAL_HARDWARE.md](REAL_HARDWARE.md). For problems, see [TROUBLESHOOTING.md](TROUBLESHOOTING.md). The judge's path is in [EVALUATOR_WALKTHROUGH.md](EVALUATOR_WALKTHROUGH.md).

## Contextual help

A **?** next to a technical field shows its definition. This covers NIS, uncertainty, feasibility, search, lock, HOLD, ARMED, PREVIEW and others. All definitions live in `src/lib/guide/glossary.ts`, which is also the source of the `/guide` glossary.

## Gimbal tab: startup assistant and system health

Both are computed only from the live status that `demo_phone.py --web` publishes. When the link is stale or not connected, every health cell reads UNAVAILABLE.

- **SYSTEM HEALTH.** Ten cells: CAMERA, ESP32, PAN, TILT, TRACKER, DETECTOR, SERIAL, SEARCH, CALIBRATION and EVIDENCE. Each one reads CONNECTED, READY, RUNNING, DEGRADED, LOST, SAFE STOP, UNAVAILABLE or OFF. OFF means the feature is off by design, for example `--search hold`.
  - PAN and TILT read DEGRADED when the firmware angle is within 0.5° of a limit (end stop).
  - A mock ESP32 is always marked MOCK.
- **STARTUP ASSISTANT.** Nine steps, each with EXPECTED, NOW (the current value) and NEXT:
  1. phone camera connected;
  2. ESP32 / serial OK;
  3. pan and tilt limits adopted;
  4. calibration profile loaded;
  5. PREVIEW;
  6. detector sees the target;
  7. tracker healthy;
  8. ARM / TRACK;
  9. if lost, inspect reacquisition.

  It is advice only and never sends an action. Whether TRACK is enabled is still decided by the backend (`buttons_enabled`).

The logic is in `src/lib/guide/hardwareStatus.ts`. Its self-check is `node src/lib/guide/hardwareStatus.check.mjs`.

## Resetting the welcome card

The card is stored under the localStorage key `optitrack.tour.v1`. To see it again, delete that key in the browser dev tools. If storage is blocked, the card simply shows on every visit.

## Optional companion

**OPTIONAL COMPANION NOT ENABLED.** No companion ("Luffy") asset set exists in the project or in the research scratch folder: a search for `luffy` found no files. None was made up. Technical status is shown only by the state labels and panels.

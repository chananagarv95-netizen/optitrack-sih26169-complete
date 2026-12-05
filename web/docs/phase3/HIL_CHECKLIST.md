# Hardware-in-the-loop checklist: real phone → camera pipeline → OptiTrack → real ESP32 → real servos → physical gimbal

**Date:** 2026-10-02.

**Basis:** `docs/HIL_CHAIN_AUDIT.md`, plus run evidence under `OPTITRACK-REAL-CAMERA-IMPL/software/runs/` and `software/docs/real-camera-test/`. Nothing on this list was re-run in Phase 3.

**Scope:** SIH26169 is a Software-category PS. This chain is the hardware demonstration, not a PS requirement.

**Rules:**
- No ESP32 flashing without explicit permission.
- On loss: hold, never cut power.
- Aim-ahead stays off until end-to-end latency is measured.

## Levels

| Level | Meaning |
|---|---|
| **MOCK** | Exercised only against a software stand-in: the mock ESP32 (Codex `ControlCore.cpp` compiled on the Mac), a fake camera or a recorded file. |
| **SIMULATED** | Exercised only in the simulation engine. |
| **PARTIAL HARDWARE** | Exercised on the real device, but not under a controlled protocol with independent truth, or only part of the behaviour. |
| **FULLY VERIFIED HARDWARE** | Exercised on the real device under a written protocol, with independent truth, repeated, with the evidence file named. |

A higher level is never claimed from a lower one. A mock-ESP32 result is never reported as a real-ESP32 result.

## Servo identity: confirm first

The Phase 3 request names **MG996R** servos. The existing evidence records **MG995 on tilt** (`docs/HIL_CHAIN_AUDIT.md` link 8) and USB-powered servos.

- **H0.** Before any test below, record the part number on each axis's servo label, plus the supply (USB or a separate 5–6 V supply, with its current rating), in the run's `run.json`.
- Calibration (tilt gain 0.876, backlash 2.081 servo °) belongs to the servo it was measured on. If a servo is swapped, its calibration status drops to NOT VERIFIED.

## Checklist

**Links 1–7: signal path to the servos**

| # | Link | Level today | Test to reach the next level | Pass criterion (pre-registered) | Evidence to keep |
|---|---|---|---|---|---|
| 1 | Phone camera → Mac (USB, scrcpy H.264) | **FULLY VERIFIED HARDWARE** for rate and drops (601 frames at 3 resolutions, 0 dropped, 29.94–30.04 fps). **PARTIAL** for latency (capture→host 111.6–118.2 ms median uses the device-clock mapping, ±12–13.5 ms). | GT-2: monitor shows a frame counter; photon→host latency = capture timestamp − display time. 3 runs of 60 s. | Median and P95 latency reported with CI; 0 dropped frames over 10 min | `camera_diagnostic.py --record` output, GT-2 analysis JSON |
| 2 | Frame pipeline (FramePacket, timestamps, latest-frame policy) | **FULLY VERIFIED HARDWARE** (real sessions, dropped frames counted) + unit tests | — | — | `runs/*/telemetry.csv` |
| 3 | Detector on real phone frames | **PARTIAL HARDWARE** (detects the real laser; correctness unmeasured) | GT-2: beacon on a monitor with ArUco corner markers; truth from the homography | Centroid RMSE and P95 against homography truth; detection rate on truth-visible frames | GT-2 truth bundle + scored run |
| 4 | Tracker (baseline / Dark-Horse sidecar) on real frames | **PARTIAL HARDWARE** (TRACK reached in 2 sessions: 2 and 21 frames) | GT-3 static and slow sweeps (below) | Lock retention and reacquisition per the gt-ps-v1 definitions | GT-3 runs |
| 5 | Controller | **PARTIAL HARDWARE**: direction, limits and rate verified (pan error +16.5° → 0.1° in ~25 frames after `pan_sign −1`); accuracy unmeasured | GT-3 step response: ±5° and ±10° steps, 3 each | Settle time; overshoot ≤ 1 servo step; no oscillation (≤ 2 error sign changes/s) | `telemetry.csv`, step plots |
| 6 | Actuator adapter → **real ESP32** (cardboard firmware) | **PARTIAL HARDWARE**: commands acknowledged (513 / 1,191 / 3,085 BOTH); reply 22 ms unchanged, 65–90 ms per 1°, 117–190 ms per 3° | Serial-fault test: unplug USB mid-run, then re-plug | Host enters SAFE_STOP / HOLD within one control period; no motion command after the fault; recovery requires operator action | `serial_wire.log`, operator notes, video |
| 7 | ESP32 → servos actually move | **FULLY VERIFIED HARDWARE** for range and direction: pan −19.8 / +19.5° for ∓20° (camera-measured); tilt ±5° → −52 / +72 px; `cardboard_test.py` PASS | — | — | `pan_range_result.json`, run `035543` |

**Links 8–14: accuracy, closed loop, safety and integration**

| # | Link | Level today | Test to reach the next level | Pass criterion (pre-registered) | Evidence to keep |
|---|---|---|---|---|---|
| 8 | Open-loop pointing accuracy | **PARTIAL HARDWARE**: tilt 0.781–0.782° RMS compensated (2 runs, 10 targets); pan 0.68–0.94° uncompensated; bias about 0.34–0.42° (derived) | Pan calibration with `cardboard_calibrate.py` (pan); repeat tilt after any servo or supply change | RMS and bias per axis with CI, 2 independent runs agreeing within 0.1° | Calibration JSON |
| 9 | **Closed loop on the rig** | **PARTIAL HARDWARE**: one session (482 s), 76 % at end stops, median 4.58°, 1 lock | GT-3: monitor beacon inside ±15°; static / step / slow sweep ≤ 5 °/s; 3 repetitions each | Pointing error from homography truth vs image centre: RMSE, P95; lock retention; reacquisition after scripted blinks | GT-3 truth + runs |
| 10 | Safety on real hardware | **PARTIAL HARDWARE**: PREVIEW-until-TRACK, operator E-STOP latched (runs `034137`, `035811`), HOLD on loss in telemetry. Serial-fault SAFE_STOP and web page-loss HOLD: **MOCK** only. Separate servo supply: not present. | Link 6 fault test; close the web page during TRACK (link 11); add a separate servo supply | Hold within one period, no command after loss, E-STOP latches until reset | Logs + video |
| 11 | Web Gimbal tab → local link → real rig | **MOCK** for control (connect, MJPEG, TRACK, E-STOP verified with the mock). **PARTIAL HARDWARE** for status only (`/status` reported REAL_HARDWARE / REAL_ESP32 / PHONE_SCRCPY). | Press TRACK from the page on the real rig, then E-STOP from the page, then close the page | Servos move only after TRACK; E-STOP stops within one period; page close → HOLD | Browser recording + `serial_wire.log` |
| 12 | Calibration | **FULLY VERIFIED HARDWARE (tilt)**: gain 0.876, backlash 2.081, 18.952 px per real ° at 1280×720. **PARTIAL (pan)**. | As link 8. Re-measure px/° at each resolution used. | — | Calibration JSON |
| 13 | End-to-end latency, photon → servo motion | **UNVERIFIED**: components only | GT-3 step: monitor square steps; time to the first camera-observed gimbal motion (fiducial shift) − capture time of the step frame; 20 steps | Median and P95 with CI. This is the prerequisite for any lead or aim-ahead (experiment B). | Analysis JSON |
| 14 | 3D-printed gimbal + Codex firmware | **MOCK** (Codex core on the Mac); hardware **not built** | Build → flash, **only with permission** → repeat links 6–13 | As above | — |

## Order (smallest risk first)

1. **H0:** servo identity and supply recorded.
2. **Link 6:** serial-fault test, with the gimbal at rest and an operator at E-STOP.
3. **Link 11:** web TRACK, E-STOP and page-close on the real rig.
4. **GT-2 (links 1 and 3):** latency and detector truth. This needs only the phone and a monitor; no motion.
5. **GT-3 (links 4, 5, 9, 13):** closed loop against the monitor beacon.
6. **Link 8 / 12:** pan calibration, then a second tilt confirmation.
7. **Link 14:** only after 1–6 on the cardboard rig, and only with flashing permission.

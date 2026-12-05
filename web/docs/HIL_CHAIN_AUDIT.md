# Hardware-in-the-loop chain audit (Phase 2, Phase 3 of the strategic audit) — 2026-10-01

**Scope:** every link from the real phone camera to the physical gimbal.

**Context:** SIH26169 is a **Software**-category problem. Hardware is not a PS requirement. This chain is OptiTrack's hardware demonstration and validation path.

**Evidence sources:**
- `OPTITRACK-REAL-CAMERA-IMPL/software/runs/*/run.json`
- `software/docs/real-camera-test/**`
- `software/tests/`
- `docs/OPTITRACK_CURRENT_STATE_HANDOFF_2026-10-01.md` (sections 7–9)

**Status values:**

| Status | Meaning |
|---|---|
| VERIFIED | Exercised on the real device, with the evidence named. |
| PARTIAL | Exercised, but not under a controlled protocol, or only part of the behaviour. |
| UNVERIFIED | Not exercised on real hardware; mock or simulated results only. |

Mock-ESP32 results are **never** counted as real-ESP32 results. The mock is the Codex `ControlCore.cpp` firmware core compiled on the Mac.

```
REAL PHONE CAMERA → (USB/adb/scrcpy) → MAC FRAME PIPELINE → DETECTOR → TRACKER (baseline | Darkhorse sidecar)
  → CONTROLLER → ACTUATOR ADAPTER → (USB serial) → ESP32 → REAL SERVOS → PHYSICAL GIMBAL → (camera sees the result)
```

| # | Link | Status | Evidence | What is missing |
|---|---|---|---|---|
| 1 | Phone camera → Mac over USB (scrcpy protocol, H.264) | **VERIFIED** | 640×480 / 1280×720 / 1920×1080 at 29.99 / 30.04 / 29.94 fps, 601 frames each, 0 dropped; capture→host median 117.3 / 111.6 / 118.2 ms (`software/docs/PHONE_USB_CAMERA.md`); sessions of up to 24,461 frames (`runs/phone-20260930-123928`) | Photon→host latency independent of the device clock mapping (the mapping has ±12–13.5 ms bound); sustained runs > 10 min; UVC path (UNVERIFIED) |
| 2 | Mac frame pipeline (FramePacket, timestamps, latest-frame policy) | **VERIFIED** | Camera tests in `software/tests/test_camera_*.py` (part of 212 passed); real runs record `frame_age_ms` p50 115–138 ms; dropped frames counted (11 in mock run `025336`; 1,034 / 1,779 / 6,387 in real-rig runs because the loop slowed) | — |
| 3 | Detector on real phone frames | **PARTIAL** | Detects the real laser: run `030311` (red laser, mock), real-rig session `123928` detection 47.5 % of closed-loop frames (`tracking_report.json`) | **Detection correctness** is unmeasured: there is no ground truth on real frames, and 47.5 % includes frames where the laser was outside the view |
| 4 | Tracker on real frames (baseline and Darkhorse via the Node sidecar) | **PARTIAL** | Real-rig sessions progress SEARCH → ACQUIRE → TRACK / DEGRADED / LOST / REACQUIRE; TRACK reached in `034137` (2 frames) and `123928` (21 frames, 1 lock); sidecar ran without SAFE_STOP faults in those runs; replay determinism tested (`replay_tracker.py`, `tests/test_phone_demo.py`) | Lock is rarely reached because pointing resolution (1 servo step ≈ 0.88° real tilt) is coarser than the 0.64° lock gate (default calibration, 1920×1080); no controlled-trajectory measurement |
| 5 | Controller (commands from the estimate) | **VERIFIED** (direction, limits, rate) / **PARTIAL** (accuracy) | After `pan_sign = −1`, pan error went from +16.5° to 0.1° within about 25 frames (`runs/phone-20260930-035811/telemetry.csv`); HOLD during dropouts verified in telemetry (commands constant in DEGRADED, `coast_motion=false`); host soft limits ∩ firmware limits applied | Closed-loop error under a known trajectory; tuning (kp, kv) never done on the real rig |
| 6 | Actuator adapter → real ESP32 (cardboard firmware, USB serial) | **VERIFIED** | Real board acknowledged 513 / 1,191 / 3,085 BOTH commands in real sessions (`serial_wire.log`); reply time measured at 22 ms unchanged / 65–90 ms for 1° / 117–190 ms for 3°; STATUS, STOP and ESTOP behaviour measured (`docs/real-camera-test/esp32_cardboard_*.txt`) | The SAFE_STOP path on a **real** mid-run serial fault was never exercised (only at start-up and in mock tests); USB robustness: one stuck USB session (02:53–03:20) and one re-enumeration on a 20° jump |
| 7 | ESP32 → real servos (motion actually happens) | **VERIFIED** | Camera-measured: pan reaches −19.8° / +19.5° for commands ∓20° (`pan_range_result.json`); tilt direction ±5° → −52 / +72 px; `cardboard_test.py` PAN/TILT DIR PASS (run `035543`); phone-accelerometer tilt sweep 0.876° per servo degree | — |
| 8 | Servos → physical gimbal pointing accuracy (open loop) | **PARTIAL** | Compensated tilt 0.781–0.782° relative RMS over 10 targets (2 runs); pan uncompensated 0.68–0.94° relative RMS; tilt backlash 2.081 servo °; pan range ±20° | Pan gain/backlash not reliably measured (image method inconsistent); whole-degree firmware quantization; MG995 on tilt, USB-powered servos |
| 9 | Closed loop on the physical rig (end to end) | **PARTIAL** | Session `123928`: 482 s closed loop, 75.96 % of frames at an end stop (laser beyond ±20°), reachable-target pointing error median 4.58° (n 237), moving-target median 4.78° (n 218, target speed median 27.9°/s, p90 101.1°/s), held-target n 3 (too few), 1 lock | A **controlled** protocol: fixed and slow known trajectories inside the window, repeated, with independent truth (see `docs/GROUND_TRUTH_BENCHMARK_DESIGN.md`) |
| 10 | Safety on real hardware | **PARTIAL** | PREVIEW-until-TRACK used in every real session; operator E-STOP latched on real hardware (runs `034137`, `035811`); HOLD on loss in telemetry; boot-HOME behaviour measured | Serial-fault SAFE_STOP on real hardware; web page-loss HOLD on real hardware (mock only: `tests/test_web_bridge.py`); a separate servo supply |
| 11 | Web Gimbal tab → local link → real rig | **PARTIAL** | Link verified with the mock (connect, MJPEG, TRACK, E-STOP — localhost and public site); a real session was started with `--web` and `/status` reported REAL_HARDWARE / REAL_ESP32 / PHONE_SCRCPY | **Real servos driven from the web page: UNVERIFIED** (TRACK never pressed from the page on the real rig) |
| 12 | Calibration on the real rig | **VERIFIED** (tilt) / **PARTIAL** (pan) | `cardboard_calibrate.py`: tilt gain 0.876, backlash 2.081 servo °, level at servo 89.498, 18.952 px per real degree; profile `cardboard` | Pan calibration; px-per-degree measured at 1280×720 only (rescaled for other sizes, not re-measured) |
| 13 | End-to-end latency (photon → servo motion) | **UNVERIFIED** | Only components: capture→host median 101–118 ms, serial RTT median 21.2 ms (session `123928`), firmware sweep blocking up to 190 ms | A single photon→motion measurement |
| 14 | 3D-printed gimbal + Codex firmware (authoritative path) | **UNVERIFIED** | Software and mock only (`--protocol codex`, Codex core compiled on the Mac); `tests/test_darkhorse_integration.py` through the firmware core | Hardware not built; Codex calibration, direction, range and closed-loop tests all pending; no flashing without permission |

## Summary

| Status | Count | Links |
|---|---|---|
| **VERIFIED** | 5 | 1, 2, 6, 7, 12 (tilt only) |
| **PARTIAL** | 7 | 3, 4, 8, 9, 10, 11, 12 (pan) |
| **UNVERIFIED** | 2 | 13, 14 |

Link 5 is split: **VERIFIED** for direction, limits and rate, **PARTIAL** for accuracy.

**Weakest links for a hardware demonstration:**
1. Controlled closed-loop accuracy (9).
2. Web-driven real control (11).
3. End-to-end latency (13).
4. Pointing resolution vs the lock gate (4/8).

# Software-only qualification report

**Release** `1.0.0-softwareonly`. Qualification source SHA-256 `899adbf1999f2605…`; the post-report edit and release checks are in [FINAL_SOFTWARE_STATUS.md](FINAL_SOFTWARE_STATUS.md). Codex firmware core `ControlCore.cpp` SHA-256 `8c112e680c25963a…` (unmodified). Date 2026-09-29. Platform: macOS, Apple M2, Python 3.13.3, OpenCV 5.0.0.

**No hardware was connected or flashed. Nothing here is a physical tracking-accuracy claim.**

| Label | Meaning |
|---|---|
| **MEASURED FROM REAL VIDEO** | the software run on real phone recordings (no ground truth, so detection/continuity only) |
| **SIMULATED** | closed-loop runs with a synthetic camera, a modelled MG996R and the real Codex firmware logic compiled on this computer |
| **SOFTWARE-ONLY** | measured properties of the software itself on this computer (tests, timing, determinism) |
| **NOT VERIFIED ON HARDWARE** | everything that needs the ESP32, servos or assembled gimbal |

## 1. Test suite — SOFTWARE-ONLY

- **Suite:** `python -m pytest -q tests` → **126 passed** in the development environment. Also **126 passed in a clean virtual environment** (no system packages) created from `requirements.txt` on a fresh copy.
- **Breakdown:**

| File | Tests |
|---|---|
| detector | 12 |
| tracker / calibration / controller | 16 |
| legacy protocol | 32 |
| firmware parser (C++ vs Python, ~3,000 fuzzed frames) | 1 |
| Codex integration | 24 |
| legacy-path simulation | 10 |
| **new software-only** | **31** |

- **Codex's own ESP32 suite** (sanitized native firmware-core tests, 19 Python tests, 4 GPIO guards) passed in the integration phase. The firmware core is unchanged since (hash-checked by a test).

## 2. Offline end-to-end simulation — SIMULATED (`runs/qualification/`)

Chain:
- synthetic camera (640×360, 70° FOV, 60 ± 10 ms transport latency, 4 ms exposure streak, sensor noise);
- laser detector → tracker/predictor → controller;
- **Codex serial protocol → simulated ESP32** (the Codex firmware core on a simulated clock; CAL profile ±45°/±30°, 30°/s slew);
- simulated MG996R: 200°/s, 60 ms lag, 30 ms dead time, **0.5° backlash, 0.5° deadband**. These are deliberately different from the tracker's own servo model.

All parameters are in `config/default.json` → `simulation`. **Every scenario reproduced byte-identical logs on a second run** (`simulate.py --repeat 2`, `all_deterministic: true`).

| # | Scenario | Detection | Tracking continuity | False-lock events | Image error while locked, mean / max (px) | (Re)acquisition (s) | Result |
|---|---|---|---|---|---|---|---|
| 1 | stationary (6.7° off-axis start) | 100 % | 99.7 % | 0 | 4.1 / 53.7 (max = the initial slew) | 0.03 | PASS |
| 2 | slow horizontal (≤ 4.7°/s) | 100 % | 99.8 % | 0 | 4.6 / 11.0 | 0.03 | PASS |
| 3 | slow vertical (≤ 3.1°/s) | 100 % | 99.8 % | 0 | 3.6 / 9.1 | 0.03 | PASS |
| 4 | diagonal (≤ 4.5°/s) | 100 % | 99.8 % | 0 | 5.2 / 12.9 | 0.03 | PASS |
| 5 | moderate (≤ 19°/s) | 100 % | 99.8 % | 0 | 15.9 / 33.4 | 0.03 | PASS (lag grows with speed) |
| 6 | temporary disappearance (0.25 s, 0.8 s) | 100 % | 99.5 % | 0 | 5.8 / 17.5 | 0.03 / 0.00 / 0.03 | PASS: PREDICT bridged 0.25 s; 0.8 s → LOST → REACQUIRE → TRACK |
| 7 | random false candidates (lamp, green object, glints, 3 decoy lasers) | 100 % | 99.8 % | **0** | 5.8 / 17.5 | 0.03 | PASS |
| 8 | complete target loss | 100 % | 99.3 % | 0 | 4.4 / 43.1 | 0.03 | PASS: PREDICT → LOST → SEARCH; **firmware STOPPED, holding (PWM on)** |
| 9 | reacquisition (off 3 s, back 16° away) | 99.7 % | 99.2 % | 0 | 7.9 / 134.2 (during the re-acquisition slew) | 0.03, **0.07** | PASS |
| 10 | command saturation (target walks to pan 60° > 45° limit) | 100 % | 99.8 % | 0 | 71.5 / 126.7 (target beyond reach) | 0.03 | PASS: 253 frames held at the limit, **0 LIMIT errors, no fault** |
| 11 | serial timeout (USB cut at 5 s) | 100 % | 50.0 % | 0 | 4.9 / 11.7 | 0.03 | PASS: SAFE_STOP at 5.2 s; **firmware watchdog → TIMED_OUT, holding** |
| 12 | noisy frames (noise σ 14 DN + glints) | 100 % | 99.8 % | 0 | 6.0 / 24.8 | 0.03 | PASS |

Detection = detected within 10 px of the true laser position on visible frames. Continuity = locked (TRACK/PREDICT) share of visible frames. False-lock event = a run of frames locked onto something that is not the laser.

| Quantity (SIMULATED) | Value |
|---|---|
| Detector centroid error vs truth (synthetic spot) | 0.26–0.56 px mean per scenario |
| Missed detections on visible frames | 0 in all 12 scenarios. Behaviour on missing frames (occlusion/loss) is shown by the state sequences in rows 6, 8 and 9. Invalid or corrupt frames are counted and treated as misses (tested) |
| Simulated servo lag (firmware command vs physical output) | mean 0.55–1.41°, max 3.83° (during the re-acquisition slew) |
| World-estimate error while locked (p95) | 0.65–2.45° |
| Command rate (MOVE frames) | 13.2 Hz while tracking (cap 15 Hz); lower when not tracking (by design: no MOVE on loss) |

## 3. Recorded phone video — MEASURED FROM REAL VIDEO (`runs/video-*/`)

These are own 4K HEVC green-laser recordings (2026-09-20), processed at **1280×720**. Commands are advisory (a recording cannot be steered), sent through the Codex protocol to the simulated ESP32. **No ground truth, so no accuracy is claimed.**

| Recording | Frames | Detection rate | Tracking continuity | Reacquisition (s) | Hold / arm events | Pipeline ms/frame p50 / p95 |
|---|---|---|---|---|---|---|
| 20260920_063934 | 898 | 98.6 % | 99.8 % | 0.21 | 1 / 2 | 2.6 / 8.8 |
| 20260920_064558 | 827 | 98.4 % | 99.9 % | — | 0 / 1 | 4.2 / 17.2 |
| 20260920_065047 | 668 | 70.7 % | 87.9 % | 0.33, 2.07, 0.23, 0.77 | 11 / 12 | 3.8 / 12.1 |

- **065047:** the laser **blinks** in this recording. The misses inspected earlier were frames with the laser off. The tracker stops and holds on each loss and re-arms after re-confirmation. That behaviour is correct; the 70.7 % is not a detector failure rate, but it was only spot-checked.
- **Replay:** `replay.py --run runs/video-065047` reproduced the run **identically** (`REPLAY IDENTICAL`, log SHA-256 `db78c392…`).

## 4. Processing and timing — SOFTWARE-ONLY (this Mac; varies with load)

| Measurement | Value |
|---|---|
| Pipeline (detect + track + control + protocol), 640×360 synthetic | 380–1,870 frames/s (p = 1/mean over each scenario) |
| Pipeline on real 720p video | 159–243 frames/s in the final runs; 493 frames/s in an earlier, less loaded run |
| Live laptop camera, mock ESP32, 1280×720 (`demo.py --mode mock`) | 25.8 fps delivered by the camera; frame age p50 6.5 ms, p95 27.8 ms |
| Serial round trip | **NOT MEASURED**: only a pipe to the simulated ESP32 was available (sub-millisecond). CALCULATED for 115200 baud: ~23 ms per MOVE + reply |

## 5. Failure handling — SOFTWARE-ONLY (tested)

| Failure | Behaviour | Test |
|---|---|---|
| Camera disconnect / missing camera | demo exits before any command ("Nothing was moved"); during a run, `camera.max_read_failures` consecutive misses end it safely (STOP = hold) | `test_one_command_demos…`, `test_video_end_and_missing_camera` |
| Video end | runner closes the outputs cleanly | replay tests |
| Invalid frame (None, grayscale, wrong size, float, junk) | counted and treated as a missed frame; no crash; PREDICT/LOST as for a miss | `test_invalid_frames_never_crash…` |
| Serial disconnect | SAFE_STOP; firmware watchdog holds | `test_cable_pull…`, scenario 11 |
| Malformed command | rejected by the firmware; nothing moves | `test_malformed_frames_never_move` |
| Target loss | STOP (hold, PWM on) → LOST → SEARCH | scenario 8, `test_target_loss_sends_stop…` |
| Vision stall past the 500 ms lease | `LEASE_EXPIRED` → explicit re-arm on the next tracked frame; no fault | `test_stall_past_lease…` |
| Detector instability (flicker to a far spot) | outliers rejected, estimate stays on the laser, never LOST | `test_detector_instability…` |
| Tracker reset | `r` → SEARCH; refused after e-stop or a serial fault | `test_tracker_reset_and_refusal_after_estop` |
| E-stop | PWM off, latched; re-arm refused | `test_estop…` |

## 6. NOT VERIFIED ON HARDWARE

- ESP32 flashing and USB-serial behaviour.
- Real serial round trip.
- MG996R motion, direction, travel, speed, backlash, deadband, settling, supply sag.
- Camera calibration on the assembled gimbal.
- End-to-end latency (phone ISP + transport + serial + servo).
- Physical pointing accuracy.
- Real closed-loop tracking of a laser.
- Payload behaviour when PWM is removed.

The simulation's servo and latency values are **ASSUMED** and must be replaced by bench measurements (`servo_setup.py characterize`, `calibrate.py t`).

## 7. Reproduce

```sh
python -m pytest -q tests
python simulate.py --repeat 2 --out runs/qualification
python demo_video.py --video <phone.mp4> --width 1280 --height 720
python replay.py --run runs/video-<...>
```

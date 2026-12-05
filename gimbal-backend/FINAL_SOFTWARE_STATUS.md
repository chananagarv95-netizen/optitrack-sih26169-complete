# Final software status — release `1.0.0-softwareonly`

Date 2026-09-29. **SOFTWARE COMPLETE + SOFTWARE QUALIFIED + SOFTWARE DEMO READY + HARDWARE WAITING.**
No ESP32 was flashed, no servo connected, no physical calibration performed, no CAD touched.

```
CORE TRACKER:        PASS
OFFLINE SIMULATION:  PASS   (12/12 scenarios through the simulated ESP32; deterministic on repeat)
RECORDED VIDEO:      PASS   (3 phone recordings processed; dashboard video, CSV, trajectory, summary)
CALIBRATION TOOL:    PASS   (interactive + profiles save/load/activate/reset; hardware values not fabricated)
DEMO UI:             PASS   (OpenCV operator dashboard in demo.py and demo_video.py)
REPLAY:              PASS   (replay.py reproduced a recorded run byte-identically)
CONFIGURATION:       PASS   (one validated config/default.json + profiles)
TELEMETRY:           PASS   (CSV with the required columns; run JSON with config, calibration, metrics, version)
ERROR HANDLING:      PASS   (camera/video/frame/serial/command/loss/instability/reset - tested)
TEST SUITE:          PASS   (126/126; also 126/126 in a clean virtualenv on a fresh copy)
INSTALLATION:        PASS   (macOS verified from requirements.txt; Linux instructions provided, NOT tested)
SOFTWARE PACKAGE:    YES    (../SIH_SOFTWARE_FINAL_SOFTWAREONLY.zip)
```

Qualification numbers: [SOFTWARE_ONLY_QUALIFICATION_REPORT.md](SOFTWARE_ONLY_QUALIFICATION_REPORT.md). Install: [INSTALL.md](INSTALL.md).

## One-command demos

| | Command |
|---|---|
| A. Simulation | `python simulate.py` |
| B. Recorded video | `python demo_video.py --video <file>` |
| C. Mock end-to-end | `python demo.py --mode mock` |
| D. Real hardware (later) | `python demo.py --mode real --port <PORT>` (needs no hardware to start; refuses safely without it) |
| Replay | `python replay.py --run runs/video-<...>` |

## What changed in this phase (in `SOFTWARE-FINAL-SOFTWAREONLY/`; `SOFTWARE/` untouched)

- **Offline simulation:**
  - physical servo model gains **backlash** and **deadband**;
  - **12 qualification scenarios**, including serial timeout (cable cut), command saturation and noisy frames;
  - all simulation parameters moved to `config/default.json`;
  - qualification metrics added: image error from truth, simulated servo lag, command rate, processing rate, false-lock events, missed-detection behaviour, saturation;
  - determinism check.
- **Determinism fix:** the serial round-trip was timed on the wall clock even in simulation, which made logs non-reproducible. It is now timed on the pipeline clock.
- **Command-rate fix:** the 15 Hz cap was effectively 11.5 Hz because of frame jitter; a 10 % tolerance now gives 13.2 Hz.
- **Recorded video:**
  - `video_runner.py`, `demo_video.py` (file or webcam, resize, frame skip, `--show`);
  - deterministic media clock;
  - commands through the Codex protocol to a simulated ESP32;
  - trajectory CSV/PNG;
  - `qualify_video.py` is now an alias.
- **Replay:** `replay.py` (`--run` verify, `--video --config`).
- **Dashboard:** `vision/dashboard.py`.
- **Calibration:**
  - camera, resolution, aim point, pan/tilt zero, FOV entry, host limits;
  - profiles with provenance (`calibration/profile.py`);
  - `--list/--show/--load/--reset/--write-only`;
  - bug found and fixed: two resets in the same second overwrote the first backup.
- **Configuration:** `config.validate()` on every load; `python -m config`; new keys `simulation.*`, `calibration.aim_x/aim_y/pan_zero_deg/tilt_zero_deg`, `camera.max_read_failures`.
- **Telemetry:** CSV begins with the required columns (`timestamp, frame, laser_x, laser_y, confidence, state, error_x, error_y, predicted_x, predicted_y, pan_command, tilt_command, fps, latency_ms`); `run.json` / `summary.json` carry the configuration, calibration, metrics and `software_version` (version + source SHA-256).
- **Failure handling:**
  - invalid frames are counted and treated as misses;
  - camera read failures end the demo safely;
  - missing camera or port refuses to start;
  - operator tracker reset (`r`), refused after an e-stop or fault.
- **Self-contained release:** Codex ESP32 package vendored under `vendor/codex_esp32/` (read-only copy; firmware source hash-checked).

## Remaining work: hardware only

1. Flash the Codex firmware to the ESP32-WROOM-32 ([HARDWARE_BRINGUP.md](HARDWARE_BRINGUP.md) step 0).
2. Bench bring-up steps 1–5 (protocol, one servo, the other, both, slow combined).
3. Servo calibration in firmware (`servo_setup.py jog`, `direction_test.py`) and camera-measured servo characterisation (`servo_setup.py characterize`).
4. Camera calibration on the assembled gimbal (`calibrate.py … s t w`).
5. Real closed-loop tracking of a stationary, then slow, then moderate laser ([DEMO_PROCEDURE.md](DEMO_PROCEDURE.md)); measure serial RTT and end-to-end latency. Only then consider enabling aim-ahead.

# End-to-end setup

```
laptop camera / phone stream ─► vision (laser detector) ─► tracker (7 states, Kalman) ─► controller (angles, limits)
─► actuator (Codex protocol) ─► USB serial ─► ESP32 (Codex firmware) ─► GPIO18 PAN / GPIO19 TILT ─► 2× MG996R
```

| Piece | Where | Owner |
|---|---|---|
| Vision, tracker, controller, pipeline, demo, calibration, simulation | `SIH-Optical-Tracking-Phase1/SOFTWARE/` | Claude |
| ESP32 firmware, wire protocol, Python client, bench tool | `SIH-Optical-Tracking-Phase1/SOFTWARE-CODEX/ESP32-Control/` | Codex (not modified by the integration) |
| Integration layer | `SOFTWARE/serial_protocol/actuators.py`, `SOFTWARE/simulation/fw_harness.cpp` | this work |

## 1. Install (laptop)

```sh
cd ~/SIH-Optical-Tracking-Phase1/SOFTWARE
python3 -m venv --system-site-packages .venv && source .venv/bin/activate
pip install -r requirements.txt           # numpy, opencv-python, pyserial, matplotlib, pytest
python -m pytest -q tests                 # all must pass (needs clang++ or g++ for the firmware-core harness)
```

The Codex package is found automatically at `../SOFTWARE-CODEX/ESP32-Control`. If it lives elsewhere, set `serial.codex_path` in a config override.

## 2. Flash the ESP32 (servo supply OFF)

Follow [HARDWARE_BRINGUP.md](HARDWARE_BRINGUP.md) step 0. It uses Codex's pinned arduino-cli and the prebuilt `firmware/releases/` binaries.

## 3. Bring-up and calibration

[HARDWARE_BRINGUP.md](HARDWARE_BRINGUP.md) steps 1–5, then [REAL_HARDWARE_CALIBRATION.md](REAL_HARDWARE_CALIBRATION.md) A → D.

## 4. End-to-end test mode

Every `demo.py` run is an end-to-end test. It displays live and logs per frame to `runs/demo-<time>/telemetry.csv`:

| Column | Meaning |
|---|---|
| `t_frame` | frame arrival (laptop monotonic clock) |
| `x`, `y`, `confidence`, `n_candidates` | laser centre (saturated-core centroid) and detector confidence |
| `state`, `event` | tracker state; `START`, `ARM` (re-armed after acquisition), `HOLD` (STOP on loss), `LEASE_EXPIRED`, `SAFE_STOP` |
| `err_x_px`, `err_y_px`, `err_pan_deg`, `err_tilt_deg` | target error from the image centre |
| `pan_cmd_deg`, `tilt_cmd_deg` | tracker command (logical degrees) |
| `fw_pan_deg`, `fw_tilt_deg` | firmware's commanded (slewed) angle from the MOVE reply. **Commanded, not measured** |
| `serial_rtt_ms` | request → reply time of the MOVE (**measured** on real hardware) |
| `frame_age_ms` | frame arrival → detection done |
| `command_latency_ms` | frame arrival → MOVE sent |

At the end it writes `summary.json`:
- delivered fps;
- p50/p95/max of frame age, detection time, command latency and serial RTT;
- state fractions;
- event counts;
- the firmware limits and slew in use.

Staged end-to-end test:

```sh
python demo.py --camera N --mode mock --duration 20          # 1. firmware logic on the laptop, real camera
python demo.py --camera N --mode real --port PORT --duration 20   # 2. real ESP32 + servos, stationary dot
```

What cannot be observed from the laptop: exposure time inside the phone, ISP and USB/Wi-Fi transport delay. `calibrate.py` `t` (and `servo_setup.py characterize`) measure the **total** command → visible-motion delay instead.

## 5. Real laser test

In order; never start with fast hand movement:
1. Stationary dot.
2. Very slow movement (≤ 2–3°/s).
3. Moderate movement (≤ firmware slew).
4. Cover the laser for ~0.5 s (occlusion recovery).
5. Switch the laser off (loss: must STOP and hold, then SEARCH).
6. Switch it back on (re-acquisition).

Procedure and checklist: [DEMO_PROCEDURE.md](DEMO_PROCEDURE.md).

**Tracking speed limit:** the Codex firmware slews at ≤ 10°/s by default and 30°/s at most (its ceiling). Targets moving faster than that cannot be followed: they will lag and eventually leave the view. This is a deliberate conservative firmware choice. Raising it would mean a firmware change, and was not done.

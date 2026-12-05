# OptiTrack hardware tests (Phase 4A)

**What this is:** exact, runnable tests for the hardware-in-the-loop chain:

  real phone → camera pipeline → OptiTrack → real ESP32 → real servos → physical gimbal

**Rules:**
- **No firmware is flashed by anything here.**
- The rig software in `OPTITRACK-REAL-CAMERA-IMPL/software` is used unchanged. `rig_run.py` imports it and only swaps the recorded video for raw frames.
- Truth comes from the screen (ArUco homography + frame counter + the page's own log), never from OptiTrack.

## Evidence levels (as in `docs/phase3/HIL_CHECKLIST.md`)

| Level | Meaning |
|---|---|
| **MOCK** | Software stand-in only |
| **SIMULATED** | Simulation engine |
| **PARTIAL HARDWARE** | Real device, without a controlled protocol or independent truth |
| **FULLY VERIFIED HARDWARE** | Real device, these protocols, independent truth, repeated |

A MOCK result is never reported as hardware.

## What has been run here (2026-10-02)

| Item | Result | Level |
|---|---|---|
| `hwlib.py selfcheck` | 6/6 synthetic camera views: 4 markers, counter decoded, beacon truth within 0.26 px of the exact projection | analysis only |
| `t1_serial_fault.py selfcheck` | 4/4 synthetic runs. On the real session `phone-20260930-123928`: `NO_FAULT_OBSERVED` (correct; that session had no fault) | analysis only |
| `t2_web_gimbal.py` against `demo_phone.py --mode mock --camera synthetic --web --no-display` | W1–W4 met; W0 (real ESP32) not met → `MOCK_PASS` (`docs/phase4a/hardware/t2-mock/`) | **MOCK** |
| `t3_closed_loop.py selfcheck` | Pointing 5.00 px (truth 5.06); detector RMSE 1.01 px (truth 1.00); reacquisition 0.133 s (exact) | analysis only |
| `t4_photon_host_latency.py selfcheck` | Recovered 120.0 ms (truth 120) and 10.0 ms (truth 10) | analysis only |
| `t5_pointing_error.py selfcheck` | Recovered gains 0.899 / 0.998 (truth 0.9 / 1.0) | analysis only |

**No real-hardware test was run in Phase 4A.** Each test below says exactly what the operator does.

## H0 — before any test

- Record in `notes.json`:
  - the servo part number on each axis (the request names MG996R; the earlier evidence records **MG995 on tilt**);
  - the supply (USB or a separate 5–6 V supply, with its current rating);
  - the phone and the firmware banner.
- If a servo was swapped since `cardboard_calibrate.py` ran, the calibration is NOT VERIFIED until T5 has been repeated.

## Setup for T3–T5 (screen truth)

1. Open `hardware-tests/screen_beacon.html` in a browser on a monitor of **this Mac** (same clock as the recorder).
   - Run `python3 hardware-tests/hwlib.py markers` once (the page loads `markers/`).
   - Choose the trajectory, the colour (green for the rig's laser detector; white for the PS grayscale beacon), blinks and size.
   - START goes full-screen. Esc stops it. "download log" saves the per-frame display log.
2. Measure the monitor's width in mm and its horizontal resolution in device px. Pitch = mm / px.
3. Measure the distance from the phone lens to the screen.
4. **All 4 markers must stay in view over the whole run.** T5's self-check fails with markers out of view.

## Tests

| Test | HIL link | Run | Pass criteria (pre-registered, in the script header) |
|---|---|---|---|
| **T1 serial fault** (`t1_serial_fault.py`) | 6, 10 | `procedure` prints the steps: run `demo_phone.py --mode real --protocol cardboard … --track`, unplug the ESP32 USB at t ≈ 30 s, re-plug after 10 s; then `analyze RUN_DIR --notes notes.json` | C1 SAFE_STOP on the first faulted frame; C2 no motion command transmitted after it (`serial_wire.log`); C3 no automatic resume; C4 operator: held, no droop |
| **T2 web Gimbal control** (`t2_web_gimbal.py`) | 11 | Start `demo_phone.py --mode real … --web --no-display`, then `t2_web_gimbal.py run --url <link> --key <key> --out DIR` | W0 actuator REAL_ESP32; W1 no motion in PREVIEW; W2 TRACKING ≤ 1 s after TRACK; W3 page stops polling 5 s → HOLDING, no motion; W4 E-STOP ≤ 1 s, then no motion |
| **T3 real servo closed loop** (`t3_closed_loop.py` + `rig_run.py`) | 4, 5, 9, 13 | Header steps 1–4: static (with scripted blinks), step (300 px every 4 s) and slow linear (60 px/s) runs, 3 repetitions each, recorded with `rig_run.py … --track`; then `analyze RUN_DIR PAGE_LOG --px-per-deg 18.952 [--sync X.sync.json]` | Reported, not pass/fail: pointing error (px, °) vs truth; detector error; lock retention; reacquisition after each blink; step settle (< 1° held 0.5 s); **photon → motion latency** |
| **T4 photon → host latency** (`t4_photon_host_latency.py`) | 1, 13 | Page static, beacon off or on; `record OUT --seconds 60` (wraps `camera_diagnostic.py --record` + clock sync), download the page log, `analyze OUT PAGE_LOG` | Valid run: ≥ 90 % frames with a decoded counter, clock-sync drift < 2 ms. Reported: median / P95 / max latency (host arrival; mapped device capture). Display scan-out (~1 refresh) is included. |
| **T5 pointing error, open loop** (`t5_pointing_error.py`) | 8, 12 | `sweep --port <PORT> --grid -10,-5,0,5,10` (real servo motion, one held pose per run); `analyze RUN_DIR… --page PAGE_LOG --pitch-mm P --distance-mm D` | Per-axis gain, offset, residual RMS and max. The Phase 3 calibration claim (tilt 0.78° RMS; pan 0.68–0.94°) is **confirmed** only if two independent sweeps give a residual RMS ≤ claim + 0.1°. |
| **T6 3D-printed gimbal + Codex firmware** | 14 | Below | All of T1–T5 with `--protocol codex` |

## T6 — 3D-printed gimbal validation (Codex firmware)

**Order:** nothing moves until steps 1–3 are done.

1. **Build check:** the mechanical build matches the released CAD (no CAD changes here). Servo horns are centred. Cables have strain relief.
2. **Firmware:** the Codex firmware is flashed **only with the user's explicit permission, by the user or in their presence**. Not by any script here. Record the firmware version / banner.
3. **Bench, no camera:** `direction_test.py --port <PORT>`. It drives `CodexActuator`, moves 3° at firmware slew and ends in HOLD. It prints, and never writes, any CAL direction fix. Record the limits and directions. `pan_range_test.py` drives the **cardboard** firmware only, so for the Codex gimbal the range check is the T5 sweep, run with `rig_run.py --protocol codex`.
4. `calibrate.py --protocol codex --profile codex3d`, the Codex calibration tool, for the new mechanics. Then **T5** twice: `t5_pointing_error.py sweep --port <PORT> --protocol codex --profile codex3d`.
5. **T1** (serial fault, Codex link), **T2** (web), **T4**, then **T3** (closed loop), all with `--protocol codex --profile codex3d`.
6. Compare with the cardboard results in the same table. The 3D gimbal is FULLY VERIFIED HARDWARE only when T1–T5 all have real-hardware results.

## Phase 4C, Phase 8 additions (2026-10-02; preparation only, nothing run on hardware)

The H0–H6 checklists are in `docs/phase4c/hil/HIL_CHECKLISTS.md`.

| Script | Status | Purpose |
|---|---|---|
| `h0_servo_power.py` | New | Servo identity / power readings vs declared limits; never moves anything |
| `h6_beacon_truth.py` | New | GT-2 per-frame truth from a screen-beacon recording + tracker scorer |
| `hil_verdict.py` | New | Pre-registered PASS / FAIL for H2 (wire + browser), H3, H4 and H5 |
| `hwlib.py` | Extended | Optional `stats=` (backward compatible) |
| `t1_serial_fault.py` | Fixed | Now counts Codex `MOVE` frames |

Self-check outputs: `docs/phase4c/hil/selfchecks/`.

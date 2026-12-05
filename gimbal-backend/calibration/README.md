# Calibration

**Release additions (software-only):**
- camera and resolution selection (`--camera`, `--width/--height`);
- camera-only mode (`--no-servo`);
- aim point (`o`), pan/tilt zero trims (`z`, or `--pan-zero/--tilt-zero`);
- FOV entry when no step test is possible (`--fov-h/--fov-v`, marked ENTERED);
- host soft limits (`--pan-limits/--tilt-limits`);
- named profiles (`--profile`, `--load`, `--list`, `--show`, `--reset`);
- `--write-only` for entered values.

Every profile value carries provenance MEASURED / ENTERED / DEFAULT (`calibration/profile.py`). Hardware values are never fabricated: without a step test, px/deg stays DEFAULT or ENTERED.


`python calibrate.py --camera N --mode real --port PORT` writes `config/calibration.json`. The demo loads it automatically. Rehearse with `--mode mock`.

**What you need (no lab equipment):**
- the assembled gimbal on a table, 1.5–3 m from a plain wall;
- a laser pointer **resting on a book**, not on the gimbal, so its dot stays still on the wall.

| Step | Key | Measures / sets | How |
|---|---|---|---|
| 1. Camera | automatic | resolution, delivered fps (MEASURED); image centre = ((W−1)/2, (H−1)/2) | 60 frames at start |
| 2. Neutral | `j l i k`, `[ ]`, then `n` | `servo.<axis>.neutral_us` | jog until the phone faces straight ahead and level |
| 3. Scale and direction | `s` | `px_per_deg_pan/tilt` (MEASURED), and each axis's `sign` (flipped automatically if reversed) | step test: ±4°, ±8° steps per axis; median dot shift per commanded degree over 9 frames |
| 4. Soft limits | jog + `1 2 3 4` | `servo.<axis>.min_deg/max_deg` | jog to the safe extremes (cables!). Clamped to pan ±45 / tilt ±30 unless `--allow-wide` (then ±95 / ±65 = CAD stops − 5°) |
| 5. Latency | `t` | command → first visible dot motion, median of 5 (MEASURED); `camera.arrival_to_exposure_s` = that − `servo.actuation_latency_s` (ESTIMATED) | same dot |
| 6. Save | `w` | writes `config/calibration.json` with provenance per value; also stores the limits in the ESP32 flash (`C` + `W`) | — |

## Why pixels per *commanded* degree

MG996Rs have no feedback, and their µs-per-degree varies unit to unit (nominal 11.1 µs/°, ASSUMED). The step test measures the image shift per **commanded** degree. Any servo-scale error is therefore folded into the one number the tracker needs: image offset → command. The effective focal length is `f = px_per_deg · 180/π` (pinhole). The soft limits in degrees are still nominal-scale degrees: check the real travel with a protractor or phone level app (FINAL-DESIGN-2: map each MG996R's real travel on the bench).

`tests/test_simulation.py::test_step_test_calibration_recovers_px_per_deg` runs the same `step_test` against the simulator with a slower, laggier "real" servo and recovers the true px/deg within 3 %.

## Model

`model.py`:
- `CameraModel`: pixel ↔ angle; rescales for other capture resolutions.
- `ServoMap` / `ServoAxis`: degrees ↔ µs, clipped to the soft limits.
- `step_gain`: the single-step sign/scale formula.

`procedure.py`: `step_test`, `latency_test`, written against plain callables so they run on hardware and in simulation.

Not measured by this tool: lens distortion (the phone main lens is treated as a pinhole; fine near the centre, where tracking happens) and the camera principal-point offset (assumed at the image centre).

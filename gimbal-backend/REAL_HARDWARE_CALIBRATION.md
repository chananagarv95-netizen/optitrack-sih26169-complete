# Real-hardware calibration

**Status: NOT YET PERFORMED.** Do [HARDWARE_BRINGUP.md](HARDWARE_BRINGUP.md) first.

Nothing is assumed about MG996R travel (not ±90°, not ±120°). Start inside the firmware defaults (±10°, 10°/s) and widen only after seeing the mechanism move freely.

## A. Servo calibration — stored IN THE ESP32 (`servo_setup.py`)

| Quantity | How | Tool |
|---|---|---|
| Neutral pulse | jog until the camera faces straight ahead and level, then `neutral` | `servo_setup.py --port PORT jog` |
| Safe min / max | jog toward each end in 0.5–1° steps, watching cables and clearance; stop well before any contact; `min` / `max` | same |
| Usable travel | if the ±10° window is not enough: `servo_setup.py --port PORT widen --axis PAN --min -20 --max 20`, jog again, repeat in steps | `widen` (not saved to flash) |
| Direction | + pan = camera right, + tilt = up | `direction_test.py --port PORT` |
| Write | `write` shows the exact `CAL` lines; **support the payload**, type `WRITE` (PWM goes off while writing), answer `y` to save to flash | `jog` → `write` |

**Rules:**
- Change one axis at a time.
- The FINAL-DESIGN-2 plan is commissioning at pan ±45° / tilt ±30° and never beyond the CAD hard stops (pan ±100°, tilt ±70.4°).
- The firmware ceilings (pan ±70°, tilt ±50°, 1000–2000 µs) are *electrical* limits, not safe travel.
- The slope stays nominal (10 µs/°) unless you measure it (below). A wrong slope does not break tracking: the camera step test measures pixels per *commanded* degree.

## B. Speed, delay, settling, backlash — camera-measured (`servo_setup.py characterize`)

Put a laser pointer on a book so its dot stays still on a wall, near the image centre. Then:

```sh
python servo_setup.py --port PORT characterize --camera N --step 3
```

Per axis it reports:

| Quantity | Measured as |
|---|---|
| Command → first visible motion | time from MOVE to the first frame where the dot moved > 2 px (end to end: serial + firmware + servo + camera) |
| Apparent speed | dot speed between 10 % and 90 % of the step (px/s, and °/s once `calibrate.py` has run) |
| Settling time | time until the dot stays within 1 px of its final position |
| Overshoot | peak excursion beyond the final position (px) |
| Backlash / reversal | returning to 0 from +step and from −step; the difference is the lost motion (px, °) |
| Actual slope (optional) | `px_per_commanded_deg` ÷ camera px/deg ≈ real °/commanded °; correct CAL slope if far from 1 |

Output: `config/servo_characterization.json`, labelled MEASURED.

The firmware slews at ≤ 30°/s (≤ 10°/s by default), so the "speed" measured is normally the **firmware slew**. The MG996R itself is much faster (TowerPro lists ~0.17 s/60° at 4.8 V, not verified here). What matters for tracking is that the servo keeps up with the slew, with small settling and backlash.

## C. Camera calibration — existing Claude tool (`calibrate.py`)

```sh
python calibrate.py --camera N --port PORT
```

Keys:

| Key | Does | Measures / sets |
|---|---|---|
| `c` | centres the gimbal | — |
| `s` | step test ±2°, ±4° per axis | px per commanded degree (MEASURED); image sign |
| `t` | latency test | command → first visible dot motion |
| `w` | writes `config/calibration.json` | — |

If the step test finds a "reversed" image **after** `direction_test.py` passed, the camera image is mirrored or rotated, and the image sign is flipped automatically. If `direction_test.py` did not pass, fix the servo direction first.

Camera physical position is a calibration parameter: no camera coordinates are invented. The image centre is taken as the optical centre (no lens-distortion calibration). Turn phone video **stabilisation off**, and lock exposure, focus and white balance.

## D. Only then: tracking gains (`config/default.json`)

Tune on a **stationary**, then very slow, laser dot. Change one parameter at a time, and log each run (`runs/demo-*/summary.json`).

| Parameter | Start | Raise if | Lower if |
|---|---|---|---|
| `control.kp` | 0.6 | sluggish | oscillates |
| `control.kv` | 0.3 | lags a steady slow move | overshoots |
| `control.deadband_deg` | 0.3 | buzzing / hunting at rest | visible offset at rest |
| `control.max_step_deg` | 6 | — | jerky acquisition |
| `tracker.confidence_threshold` | 0.5 | false detections | misses a dim spot |
| `tracker.lead_fraction` | **0 (OFF)** | only after B shows small, consistent delay and backlash, and a stationary dot is rock steady | any oscillation |

Keep aim-ahead off until the measured delay justifies it. In simulation, a lead with a mismatched servo model caused a limit cycle (`tracker/README.md`).

## Record

| Axis | neutral_us | min / max (°) | direction | slope µs/° | delay s | speed °/s | settle s | backlash ° | px/deg |
|---|---|---|---|---|---|---|---|---|---|
| PAN | | | | | | | | | |
| TILT | | | | | | | | | |

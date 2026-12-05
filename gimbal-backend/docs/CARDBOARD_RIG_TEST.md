# Cardboard rig test

This guide covers the cardboard backup gimbal:

- **Board:** ESP32 running its test firmware, `SIH OPTITRACK - CARDBOARD GIMBAL TEST`.
- **Servos:** TowerPro MG995 on tilt (read off the label in the photo of the rig); the pan servo is not visible.
- **Camera:** the phone on the gimbal, streaming over USB.

The 3D-printed gimbal runs the Codex firmware instead, and is tested with `direction_test.py` and `calibrate.py`.

## 1. Hardware acceptance: `cardboard_test.py`

The test checks every motion with the **phone camera**, by measuring how far the image shifts. It never relies on the firmware's reply alone: a reversed axis, or a camera that never moves, fails even when every reply says OK (`tests/test_cardboard_test_tool.py`).

```sh
.venv/bin/python cardboard_test.py --port /dev/cu.usbserial-XXXX              # full test, moves up to 8 deg from centre
.venv/bin/python cardboard_test.py --port /dev/cu.usbserial-XXXX --link-only  # port + firmware + STATUS, no commanded motion
.venv/bin/python cardboard_test.py --port /dev/cu.usbserial-XXXX --estop      # also E-STOP + CLEAR (hold the phone: it may go limp)
```

Start with the gimbal near centre. Opening the port resets the board, and its firmware then jumps both servos to 90/90. The test ends at centre, holding (STOP, PWM on).

The report is written to `runs/cardboard-test-*/report.json`, together with `wire.log` and snapshots. The exit status is 0 only if nothing failed.

| Check | Pass when |
|---|---|
| LINK | Cardboard firmware answers STATUS, both servos are ATTACHED, and it is not in ESTOP. |
| CAMERA | Phone frames arrive. |
| TILT DIR / PAN DIR | ±3° moves the scene the way the tracker assumes: +tilt moves it DOWN, +pan moves it LEFT (`calibration/model.py`). If an axis is reversed, set `serial.cardboard.<axis>_sign` = −1, or run CALIBRATE. |
| TILT / PAN 1-DEG | A 1° command (the firmware's smallest step) moves the image by at least 40 % of the 3° scale. WARN otherwise. |
| HOLD | With no command for 1.2 s, past the firmware's 500 ms timeout, the servo angle and the image stay put: no homing, no going limp. |
| STOP | STOP keeps the pose with the servos ATTACHED. |
| SLEW + USB | 8° is covered in host steps of at most 3°, and the macOS USB session does not change (no re-enumeration). |
| ROUND TRIP | The median BOTH reply is under 33 ms, i.e. one command per frame at 30 fps. WARN otherwise. |

### First result: 2026-09-30 03:37 (`runs/cardboard-test-20260930-033744`)

**Overall:** 6 PASS, 3 WARN, 1 FAIL.

**Passed**

| Check | Result |
|---|---|
| LINK | PASS |
| CAMERA | 30.5 fps at 1280×720 |
| TILT DIR | +3° → +20 px, −3° → −41 px |
| HOLD | Image moved 1.4 px |
| STOP | PASS |
| SLEW + USB | Largest step 3°; USB session unchanged |

**PAN DIR: FAIL, reversed.** +3° → +7 px and −3° → −42 px. The snapshot comparison confirms it: on −pan the scene moves left. Since then, `serial.cardboard.pan_sign` = −1 in `config/default.json`.

**TILT / PAN 1-DEG: WARN.** A 1° step moved the image 0 px on tilt and 1.5 px on pan. The ±3° shifts are also lopsided, depending on the direction the servo approaches from. Both point to servo deadband plus backlash in the cardboard mount. **On this rig a 1° command does not reliably move the camera.** This limits pointing precision more than the detector does.

**ROUND TRIP: WARN.** The median was 117 ms, because the firmware replies only after it has swept the servo:

| Command | Reply time |
|---|---|
| No change | 22 ms |
| 1° move | 65–90 ms |
| 3° move | 117–190 ms |

That is roughly 20–30°/s, so `serial.cardboard.max_rate_deg_s` is now 20. While the gimbal moves, the control loop runs slower than the camera.

**Camera view blocked.** At servo 90 the cardboard covers about 70 % of the view. At the tilt limit (−20°, servo 70) it still covers about 35 % (`docs/real-camera-test/cardboard_tilt_sweep_grid.jpg`). Until the phone mount is fixed, track from `--start-pose 0 -20`. There the image centre is clear, but only about 5° of upward tilt remains.

## 2. Accuracy calibration: `cardboard_calibrate.py`

```sh
.venv/bin/python cardboard_calibrate.py --port /dev/cu.usbserial-XXXX                # measure + verify, saves profile 'cardboard'
.venv/bin/python cardboard_calibrate.py --port /dev/cu.usbserial-XXXX --verify-only  # pointing test only, with the saved profile
```

Before running it:
- Close the website or camera app on the phone; the calibration needs the camera.
- Keep the phone unlocked, with some app using its motion sensors.

It measures what a servo degree really does.

**Tilt** uses the phone's own accelerometer as the ground truth:
1. The servo steps up, then down.
2. A least-squares fit of pitch against servo angle and approach direction gives the **gain**, the **backlash** and the **level position**.
3. Pairing the image shift with the real angle gives the camera's **px per real degree**, which was previously assumed.

**Pan** uses the image shift ÷ that scale, with an outlier-proof strip median.

The adapter then inverts the model: a logical degree becomes a real degree, and a real reversal (with hysteresis) takes up the gear slack.

### Result: 2026-09-30 (`docs/real-camera-test/calibration/`)

Measured with the phone level (level at servo 89.5):

| Quantity | Tilt | Pan |
|---|---|---|
| Gain (real ° per servo °) | 0.876 | fit 1.10, NOT applied* |
| Backlash (servo °) | 2.08 | 1.0, NOT applied* |
| Camera scale | 18.95 px per real degree at 1280×720 (assumed 18.3) | same lens |

\* The first pan measurement was inconsistent: one image-match failure, and the gain disagreed between runs. Uncompensated pan already points at about 0.7–0.9° RMS.

Pointing test on the same 10 targets, with real angles measured (relative RMS, a constant offset removed):

| | Before | After (profile `cardboard`) |
|---|---|---|
| Tilt RMS, run 1 | 1.47° | 0.78° |
| Tilt RMS, run 2 | 1.45° | 0.78° |
| Tilt worst | 2.48° | 1.40° |
| Tilt absolute RMS | 1.45° | 0.89° |
| Pan RMS (neutral in both) | 0.83° | 0.68° |

The profile also sets `control.deadband_deg` = 0.5, half a servo step: a smaller error cannot be improved by moving a whole degree.

**Remaining limit:** the firmware moves in whole degrees (0.88° of tilt), so about 0.8° RMS is close to what this rig can do. The Darkhorse lock gate is 0.64° at 1920×1080, finer than one servo step. Sub-degree pointing needs sub-degree commands: the Codex firmware on the 3D-printed gimbal uses centidegrees.

## 3. Closed loop with the red laser

```sh
.venv/bin/python demo_phone.py --mode real --port /dev/cu.usbserial-XXXX --protocol cardboard --colour red \
    --size 1920x1080 --search hold --profile cardboard --start-pose 0 0
```

The run starts in PREVIEW, with no motion.

| Key | Action |
|---|---|
| `g` | TRACK |
| `space` | HOLD / resume |
| `x` | E-STOP, immediate |
| `q` | Quit |

`--search hold` means the gimbal moves only while it has a track, never in a sweep. When the target is lost, the gimbal holds; it never cuts power.

The evidence goes to `runs/phone-*`:

- `run.json` (kind `REAL_HARDWARE`)
- `telemetry.csv`
- `frames.csv`
- `darkhorse.jsonl`
- `serial_wire.log`
- `annotated.mp4`

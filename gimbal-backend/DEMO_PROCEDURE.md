# Demo procedure

**The demo command:**

```sh
cd ~/SIH-Optical-Tracking-Phase1/SOFTWARE && source .venv/bin/activate
python demo.py --camera 0 --mode real --port /dev/cu.usbserial-XXXX
```

(Windows: `--port COM5`. Phone camera via USB webcam or DroidCam: `--camera 1` or a stream URL.)

It:
- opens the camera;
- opens the ESP32 session and reads its limits and slew;
- enables, slews to neutral and holds;
- detects the laser and shows centre, state, confidence and commands;
- moves only while tracking, inside the firmware limits;
- STOPs and holds on target loss;
- logs telemetry and fails safe on any serial error (SAFE_STOP = hold);
- exits with the servos **holding**.

| Key | Action |
|---|---|
| `x` | EMERGENCY STOP: PWM off, latched. **Tilt payload can drop.** |
| `h` | home (slew to neutral, hold) |
| `space` | pause motion (hold) / resume |
| `q` / Esc | quit (STOP, servos hold) |

Prerequisite: [HARDWARE_BRINGUP.md](HARDWARE_BRINGUP.md) and [REAL_HARDWARE_CALIBRATION.md](REAL_HARDWARE_CALIBRATION.md) done on this assembly.

---

## ONE-PAGE DEMO CHECKLIST

| # | Step | Command / check | ✓ |
|---|---|---|---|
| 1 | **Power servo supply** (5–6 V, ≥ 3 A), switch within reach; phone and laser mounted, cables clear | supply voltage reads OK | ☐ |
| 2 | **Common ground** between the servo supply and ESP32 GND | visual check | ☐ |
| 3 | **Connect ESP32 USB** to the laptop | — | ☐ |
| 4 | **Verify serial port** | `ls /dev/cu.*`, then `python servo_setup.py --port PORT show` → `DISABLED`, the expected limits and direction | ☐ |
| 5 | **Neutral** (hand near the phone: enabling may step the servos) | `python servo_setup.py --port PORT jog` → it goes to 0 → `quit` | ☐ |
| 6 | **Test pan** | in `jog`: `+`, `-` → camera turns right, then left | ☐ |
| 7 | **Test tilt** | `axis tilt`, `+`, `-` → up, then down (or `python direction_test.py --port PORT`) | ☐ |
| 8 | **Camera calibration** (skip if `config/calibration.json` is current for this camera/mount) | `python calibrate.py --camera N --port PORT` → `c`, `s`, `t`, `w` | ☐ |
| 9 | **Place laser target**: stationary dot on a matte wall 1.5–3 m away, inside the view. Never at eyes or into a lens | dot visible | ☐ |
| 10 | **Start tracker** | `python demo.py --camera N --mode real --port PORT` | ☐ |
| 11 | **Verify acquisition** | state ACQUIRE → TRACK; the camera centres on the dot; no oscillation | ☐ |
| 12 | **Verify slow tracking** | move the dot slowly (≤ 3°/s), then moderately: the camera follows smoothly | ☐ |
| 13 | **Verify recovery** | block the laser ~0.5 s → PREDICT → TRACK; switch it off → HOLD (servos stop), then LOST → SEARCH; switch it on → ARM → TRACK | ☐ |
| 14 | **Stop safely** | `q` → servos hold; support the phone; switch the servo supply off; unplug USB | ☐ |

Afterwards, keep `runs/demo-<time>/summary.json` (serial RTT, frame age, events) as the run record.

---

## Troubleshooting

| Problem | Check / fix |
|---|---|
| **ESP32 not detected** | Data-capable USB cable (not charge-only)? USB-serial driver (CP210x / CH34x) installed? Does a new `/dev/cu.*` appear when plugging in? Try another port or cable. |
| **Wrong serial port** | `ls /dev/cu.*` before and after plugging in; use the new one. Bluetooth ports (`/dev/cu.*Buds*`, `Bluetooth-Incoming-Port`) are never the ESP32. Close the Arduino Serial Monitor (only one program may own the port). |
| **Serial timeout** | Firmware flashed? `servo_setup.py --port PORT show` must answer. The board resets when the port opens (the tool waits 2 s). A timeout during the demo → SAFE_STOP (hold); restart the demo. |
| **No servo movement** | Servo supply on? **Common ground?** Signal on GPIO18/19, not header pin numbers? `show` says `pwm True` after `jog` starts? E-stop latched (`state ESTOP`) → inspect, then `CLEAR` + `HELLO` in the bench REPL. |
| **Reversed pan** | `python direction_test.py --port PORT` prints the exact `CAL PAN ... -1` line; apply it in the Codex bench REPL (DISABLE, HELLO, CAL…, SAVE) with the payload supported. |
| **Reversed tilt** | Same, for `CAL TILT`. |
| **Image moves the "wrong way" but the direction test passed** | Camera image mirrored or rotated: re-run `calibrate.py` `s`, which flips `calibration.*_image_sign`. |
| **Excessive oscillation** | Lower `control.kp` (0.6 → 0.4); keep `tracker.lead_fraction` 0; raise `control.deadband_deg` slightly; check that the horn screw is tight (backlash). |
| **Target lost** | Dot outside the view or too fast (firmware slew ≤ 10–30°/s); exposure too high, so the whole spot saturates into a large blob (lower the exposure). Watch `n_candidates` and `confidence` on screen. |
| **False laser detection** | Lamps and windows are rejected unless coloured; lower phone exposure; raise `detector.min_halo_support` or `tracker.confidence_threshold`; remove shiny green objects. |
| **Servo jitter / buzzing at rest** | Supply too weak or ground not common (most common); add a capacitor across the servo supply; raise `control.deadband_deg`; check for a noisy signal lead. |
| **Power problems (ESP32 resets, servo stalls)** | Servos must not share the ESP32/USB supply. Check supply voltage under load; use shorter, thicker leads; star ground at the supply. |
| **Camera unavailable** | Try `--camera 1`/`2`; macOS: grant camera access to the terminal; phone webcam app running? Stream URL reachable? |
| **LIMIT errors in the log** | Should not happen (the host stays inside the firmware limits). If seen, re-run `servo_setup.py show` and report the telemetry. |
| **State stuck in ACQUIRE** | Detections inconsistent (reflections?) or confidence below the threshold; lower the laser power or change the background. |

# Real hardware: phone + ESP32 cardboard gimbal

Source: the backend docs `WEB_GIMBAL_CONSOLE.md`, `CARDBOARD_RIG_TEST.md`, `WORK_SUMMARY_2026-09-30.md` and `BACKEND_INTEGRATION_AUDIT.md`.

## The rig

| Part | Details |
|---|---|
| Phone | realme P3 5G, back camera, over USB (scrcpy) |
| Mac | Runs `demo_phone.py`: camera, detector, Darkhorse, controller, serial, safety and evidence |
| ESP32 | Cardboard gimbal test firmware |
| Servo range | Window 70..110, i.e. **±20°** on each axis |
| Servo motion | Whole-degree steps, 20–30 °/s sweep |
| Pan | Direction was MEASURED reversed and fixed with `serial.cardboard.pan_sign = −1`. MEASURED reach: −19.8° to +19.5°. |
| Tilt | Profile `cardboard` gives MEASURED tilt RMS 1.45° → 0.78° |

## Pipeline

```
phone camera (USB) → detector → physical gate → NIS gate → Kalman → uncertainty → Darkhorse state machine
  → search planner → controller → serial → ESP32 → pan/tilt servos
```

## Commands

```sh
cd ~/SIH-Optical-Tracking-Phase1/OPTITRACK-REAL-CAMERA-IMPL/software
ls /dev/cu.usbserial-*                                                          # find the ESP32 port
.venv/bin/python cardboard_test.py --port /dev/cu.usbserial-XXXX --link-only     # link check, no motion
.venv/bin/python cardboard_test.py --port /dev/cu.usbserial-XXXX                 # camera-verified rig test (moves up to 8 deg)
.venv/bin/python cardboard_calibrate.py --port /dev/cu.usbserial-XXXX --verify-only
.venv/bin/python demo_phone.py --mode real --port /dev/cu.usbserial-5A770550981 --protocol cardboard --profile cardboard \
    --colour red --size 1920x1080 --search hold --start-pose 0 0 --web
.venv/bin/python demo_phone.py --mode mock --colour red --size 1920x1080 --web   # same console, mock ESP32, nothing moves
.venv/bin/python tracking_report.py runs/phone-YYYYMMDD-HHMMSS
.venv/bin/python replay_tracker.py runs/phone-YYYYMMDD-HHMMSS
```

`--web` prints a link to `/dashboard#gimbal&bridge=…&key=…`.

1. Open it in **Chrome or Edge**.
2. Allow local-network access when Chrome asks.
3. Follow the **Startup assistant** and the **SYSTEM HEALTH** strip in the Gimbal tab.

## Safety (unchanged, enforced by the backend)

- **Starting:** every run starts in **PREVIEW**, with no motion. **TRACK** `g` arms the servos. `--start-pose` moves once, at the host rate.
- **HOLD and loss:** HOLD (`space`), a lost target and a dropout all **hold with PWM on**. They never cut power.
- **Faults:** a serial fault or a runtime fault causes **SAFE_STOP**.
- **E-STOP:** **E-STOP** `x` latches. It is cleared only after inspection (re-open the port, or send CLEAR).
- **The web link:** it listens on 127.0.0.1 only, needs a per-run key, and uses an origin allow-list. With `--no-display`, the servos hold when the page stops polling for 3 s.
- **In the Gimbal tab:** TRACK stays disabled whenever the backend's `buttons_enabled` says so.

## Status

| What | Status |
|---|---|
| Real phone → backend (mock ESP32) | **VERIFIED**: 30.07 fps camera, 115 ms median frame age |
| Servo direction and reach | **VERIFIED** by the phone camera |
| Web tab against the mock backend | **VERIFIED** in Chrome |
| Long closed-loop REAL_HARDWARE tracking | **NOT VERIFIED** |
| Real servos driven from the web tab | **NOT VERIFIED** |
| 3D-printed gimbal (Codex firmware) | Software only |

## Known limits

| Limit | Effect |
|---|---|
| Range: ±20° | One session spent 76 % of its time at an end stop |
| Resolution: whole degrees | About 0.8° is the best pointing this rig achieves; the Darkhorse lock gate is 0.64° |
| Servo speed: 20–30 °/s | A faster laser lags |
| Mount | The cardboard mount blocks part of the view |

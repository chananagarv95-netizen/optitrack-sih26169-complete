# OptiTrack: real phone camera, ESP32 gimbal and web console — work summary (2026-09-29 → 30)

## Where everything is

| What | Path / link |
|---|---|
| Python hardware backend (working copy, git) | `~/SIH-Optical-Tracking-Phase1/OPTITRACK-REAL-CAMERA-IMPL/software` |
| Web dashboard (working copy, git) | `~/SIH-Optical-Tracking-Phase1/DARKHORSE-TIER1-IMPL/optitrack-web`, branch `darkhorse/runtime-bridge` |
| Live website | https://optitrack-red-demo.vercel.app/dashboard (deployment `iekldumym`) |
| Earlier Darkhorse releases | `OPTITRACK_DARKHORSE_TIER1_RELEASE.zip`, `OPTITRACK_DARKHORSE_SEARCH_PLANNER_RELEASE.zip` (search planner **not promoted**) |

The originals were not edited; all work was done in copies.

## The pipeline

```
phone camera (USB) → detector → physical gate → NIS gate → Kalman → uncertainty → Darkhorse state machine
  → search planner → controller → serial → ESP32 → pan/tilt servos
```

## 1. Darkhorse in the real backend

- **Tracker switch:** `--tracker baseline | darkhorse`.
  - Baseline is unchanged: all 12 simulation scenarios are **bit-identical** to the original.
  - Darkhorse is the Tier-1 TypeScript runtime itself, vendored and SHA-pinned, running through a sidecar. It brings the physical and NIS gates, adaptive R, bounded Q, the NIS monitor, the estimate lock, reason codes, posterior retention, warm/cold reacquisition, the 99 % ellipse and the feasibility envelope.
- **Search modes:** `--search spiral` (default) / `hybrid` / `lawnmower` / `auto` / `hold`.
- **Evidence for every run** (`runs/phone-*`): run.json, telemetry.csv, frames.csv, darkhorse.jsonl, serial_wire.log, annotated.mp4.
- **Decision replay:** `replay_tracker.py`.

## 2. Phone camera over USB

The phone is a realme P3 5G (Android 16). The camera is streamed by scrcpy over adb.

| Resolution | Frame rate | Capture-to-Mac latency | Frames dropped |
|---|---|---|---|
| 640×480 | 30 fps | about 115 ms | 0 |
| 1280×720 | 30 fps | about 115 ms | 0 |
| 1920×1080 | 30 fps | about 115 ms | 0 |

- **Selection:** the backend uses the phone's webcam (UVC) mode when available, falls back to scrcpy, and never silently switches to the Mac's webcam.
- **Diagnostics:** `camera_diagnostic.py --list --phone --test --record`.

## 3. Cardboard gimbal (ESP32 test firmware)

- **Adapter** for the board's firmware (`BOTH p t`, `STOP`, `STATUS`), via `--protocol cardboard`. The Codex protocol stays authoritative for the 3D-printed gimbal.
- **Measured and fixed on the real board:**
  - Pan direction was reversed, so `pan_sign = -1`.
  - The firmware sweeps at 20–30°/s and replies only once the servo arrives, so the host rate is 20°/s.
  - The firmware's own moves (boot HOME) jump in one step. A 20° jump on USB power once dropped the USB link, so `goto()` and `home()` now step at the host rate instead.
  - The stuck USB port was fixed by unplugging and using a different Mac port.
- **Phone level:** read with the phone's own accelerometer (`phone_level.py`). It was about 60° up. You re-seated it, and it's now level at servo 89.5.
- **Safety:**
  - A run starts in PREVIEW, with no motion until TRACK.
  - A lost target or a dropout HOLDS the servos (PWM on); following the coasting prediction had driven the gimbal into its end stops.
  - E-STOP latches.
  - Serial faults cause a SAFE_STOP.

## 4. Accuracy: calibration and compensation (`cardboard_calibrate.py`, profile `cardboard`)

| Measured | Value |
|---|---|
| Tilt gain | 0.876 real ° per servo ° (accelerometer) |
| Tilt backlash | 2.1 servo ° |
| Camera scale | 18.95 px per real ° at 1280×720 (the guess was 18.3) |
| Pan | compensation not applied: the measurement was inconsistent, and pan is already about 0.7–0.9° RMS |

**Tilt pointing error: 1.45° → 0.78° RMS** (worst case 2.48° → 1.40°), reproduced twice.

The controller also ignores errors smaller than half a step (0.5°): the firmware moves in whole degrees, so correcting less than that only makes it hunt.

## 5. Tests on the real rig

| Test | Result |
|---|---|
| `cardboard_test.py` (camera-verified: link, direction, 1°, hold, stop, slew/USB, round trip) | Pan and tilt directions **PASS** |
| `pan_range_test.py` | The camera really reaches **−19.8° left / +19.5° right** (limit ±20°) |
| `tracking_report.py` (first web-console session) | 76 % of the time at an end stop (laser beyond ±20°). Laser moved at a median 28°/s, while the servos sweep at 20–30°/s. Moving-target error median 4.8°. One Darkhorse lock (21 frames). |

## 6. Vercel website

**Real Camera tab (rear-camera fix)** — open the site on the phone, or put the phone in USB Webcam mode for the Mac.

**Production fix** — a promote had rebuilt the site without the hosted setting, which broke it with "Failed to fetch". It is now deployed with `NEXT_PUBLIC_FSOC_HOSTED=1`, and the rendered page was verified.

**New Gimbal (ESP32) tab** — the rig's operator console in the browser:
- two panels: ORIGINAL and TRACKED;
- every console panel;
- the buttons and keys (TRACK `g`, HOLD `space`, E-STOP `x`, HOME `h`, …).

Nothing existing was removed.

**How it works:** a website can't reach USB, so the Mac runs `demo_phone.py --web`, and the page connects to its local link (`web_bridge.py`).

**Link safety:**
- it listens on 127.0.0.1 only;
- every request needs the per-run key;
- it answers only the OptiTrack site, its previews and localhost;
- the servos HOLD if the page stops polling (with `--no-display`).

**Verified in Chrome (mock backend):** connect, both streams, TRACK and E-STOP work from localhost and from the public site. The public site needs Chrome's **"Allow local network access"** the first time.

## How to run

```sh
cd ~/SIH-Optical-Tracking-Phase1/OPTITRACK-REAL-CAMERA-IMPL/software

# live tracking on the cardboard gimbal + web console (open the link it prints, click Allow in Chrome)
.venv/bin/python demo_phone.py --mode real --port /dev/cu.usbserial-5A770550981 --protocol cardboard --profile cardboard \
    --colour red --size 1920x1080 --search hold --start-pose 0 0 --web

.venv/bin/python demo_phone.py --mode mock --colour red --size 1920x1080 --web       # same, simulated ESP32 (no motion)
.venv/bin/python cardboard_test.py --port /dev/cu.usbserial-5A770550981              # rig check (camera-verified)
.venv/bin/python cardboard_calibrate.py --port /dev/cu.usbserial-5A770550981 --verify-only   # accuracy check
.venv/bin/python pan_range_test.py --port /dev/cu.usbserial-5A770550981              # how far it really turns
.venv/bin/python tracking_report.py runs/phone-YYYYMMDD-HHMMSS                       # accuracy of a run
.venv/bin/python phone_level.py                                                      # live phone tilt angle
```

Before running:
- **Close the phone's camera app and the site's Real Camera tab,** because only one app can use the camera.
- **Turn on Do Not Disturb.** A WhatsApp call took the camera and stopped one run.

## Tests

- **Python:** 212 passed, 2 skipped. The 2 skipped are the opt-in live-camera tests.
- **Baseline:** bit-identical, 12/12.
- **Web Darkhorse suite:** 48/48 at its last run, before the UI-only changes.

## Limits and not yet verified

- **Range:** ±20° on both axes, set by the cardboard firmware (servo 70–110). Its source isn't on the Mac, so it can't be widened without rewriting and flashing it.
- **Resolution:** whole degrees only, so about 0.8° is the best pointing this rig can do. The Darkhorse lock needs 0.64°, so full lock is rare. The 3D-printed rig's Codex firmware uses centidegrees.
- **Servo speed:** 20–30°/s, so a laser moving faster than that will be lagged.
- **Not verified yet:**
  - the real servos driven from the web Gimbal tab (only the mock was driven);
  - a long, steady tracking run with the laser inside the ±20° window;
  - the 3D-printed gimbal with the Codex firmware, which is software-only so far.

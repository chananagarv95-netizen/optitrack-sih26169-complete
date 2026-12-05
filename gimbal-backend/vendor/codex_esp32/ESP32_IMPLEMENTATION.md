# ESP32 implementation

Implemented in `SOFTWARE-CODEX/ESP32-Control/`. Target: **classic ESP32-WROOM-32 / NodeMCU ESP32 DevKit**, Arduino-ESP32 **3.3.1**, board FQBN `esp32:esp32:esp32`. ESP32-S3 is rejected at compile time. No CAD, manufacturing release, existing tracker or virtual actuator was changed.

## Existing software reviewed

The available OptiTrack current and Phase 2 source trees contained a TypeScript virtual actuator (`src/sim/actuator.ts`) with rate/acceleration limits and simulated encoder telemetry. The available implementation-gap/test reports identified physical ESP32/serial integration as missing. The initial search found no physical servo firmware in those locations. A subsequent check during this parallel implementation found Claude’s new `SOFTWARE/` Python tracker, its CRC-8 pulse protocol and an ESP32Servo sketch. Those files are preserved. This package supplies its own compiled control core and an explicit Python adapter for that tracker; the two wire protocols are not interchangeable. Its `commanded_cd` values must not be substituted for the virtual actuator's `encoder_*` feedback.

Claude's tracker compatibility adapter and conservative profile are documented in `integration/CLAUDE_TRACKER_HANDOFF.md`. The native tracker integration contract is [SERIAL_PROTOCOL.md](SERIAL_PROTOCOL.md); the Python API is `python/sih_control/client.py`. This implementation has no CV dependency.

## Wiring assumptions

| Connection | Assignment |
|---|---|
| PAN signal | ESP32 **GPIO18** → pan MG996R signal |
| TILT signal | ESP32 **GPIO19** → tilt MG996R signal |
| Servo positive supply | Both servo positive leads → regulated external **5–6 V** supply positive |
| Common ground | Both servo grounds + external supply negative + ESP32 GND |
| ESP32 logic power | USB/board's normal logic power input; keep servo current out of ESP32/USB power wiring |
| Emergency power cutoff | Physical switch in servo supply positive, accessible during bench work |
| Optional stop sense | Set `SIH_ESTOP_PIN` to an unused allowed pin; normally closed contact to GND; open/high trips ESTOP. Disabled by default (-1) |

Identify servo lead functions from your actual servo labels, not assumed colors. Do not connect an external 6 V supply to the ESP32's 3V3/USB rail. Do not power both MG996Rs through a weak laptop USB/DevKit regulator or thin breadboard rails. Use short adequate power wiring, fused/current-limited supply, and a star/common ground near the supply. A regulated 5 V supply with at least 5 A available is a **bench sizing starting assumption**, not a measured stall-current requirement; verify sag and current limits on the real pair. Start unloaded and avoid deliberate stalls. Add local supply decoupling as needed after observing voltage transients.

GPIO outputs are 3.3 V; verify the actual servo accepts that logic level. If it does not, use a suitable unidirectional logic buffer. Optional 10 kΩ pulldowns on the servo signal lines keep them low during reset; the firmware drives them low while disabled. The physical power cutoff works independently of serial/firmware. A software ESTOP removes PWM only; it cannot disconnect servo power or guarantee torque removal on every servo variant. Support the payload before disabling power/PWM.

Edit `firmware/OpticalTracker/BoardConfig.h`, or use compile flags `-DSIH_PAN_PIN=18 -DSIH_TILT_PIN=19`. Guards reject GPIO0,2,12,15, duplicate pins, flash pins, input-only pins, and other excluded pins. The whitelist is for the classic WROOM board, not WROVER/other modules. Actual board silkscreen GPIO numbers matter; do not confuse header position with GPIO number.

## Controller behavior

- PWM is disabled at boot, even with saved calibration. No automatic HOME or ENABLE.
- 50 Hz LEDC PWM, 16-bit duty resolution on the classic ESP32. Both channel attach/write results are checked. Hardware-output failure disables both signals and latches FAULT.
- Portable C++ core handles framing, state machine, calibrated pulse mapping, limits and slew. The same source is compiled into the desktop mock.
- Defaults: both axes ±10° commanded range, 10°/s maximum commanded slew, 1500 μs nominal neutral, nominal 10 μs/degree mapping; 1400–1600 μs at the default limits. These are provisional electrical/command defaults, not measured shaft travel.
- Controller advances about every 10 ms, with at most 20 ms of integration per update. No catch-up jump after a delayed loop. A >100 ms enabled scheduling gap latches FAULT unless the watchdog already expired. No acceleration or backlash compensation is claimed.
- Default 500 ms communication timeout freezes the last issued setpoint, cancels targets/tests and invalidates the session. PWM continues holding to reduce gravity-drop risk. Expired sessions never automatically resume.
- STOP also freezes and invalidates. DISABLE removes PWM. ESTOP removes PWM and latches until explicit CLEAR; FAULT requires reboot. The shaft can still approach the last commanded setpoint after STOP because there is no feedback.
- Calibration and watchdog changes require DISABLED. SAVE is explicit, versioned and CRC protected in ESP32 NVS. No NVS writes during movement. Missing/corrupt calibration falls back to defaults, still disabled.
- Serial RX work per loop and TX queue are bounded. TX queue or excessive RX backlog stops the trajectory and invalidates the session. Malformed/old traffic cannot renew the lease. There is no background host heartbeat in the client.

**Startup limitation:** enabling PWM may move a shaft that was manually displaced or moved under gravity while disabled. Software cannot slew from an unknown physical angle. First enable with horns/load disconnected and support the mechanism during re-enable. MG996R travel, sign, neutral, speed, backlash and load response require measurement. No laboratory pointing, arbitrary high-speed tracking, absolute feedback or exact commanded-angle accuracy is claimed.

## Build and upload

Local isolated tooling lives in `.tools/`; it does not alter the user's Arduino installation. Pinned core installation:

```sh
cd /Users/garvchanana/SIH-Optical-Tracking-Phase1/SOFTWARE-CODEX/ESP32-Control
.tools/arduino-cli core update-index --config-file .tools/arduino-cli.yaml
.tools/arduino-cli core install esp32:esp32@3.3.1 --config-file .tools/arduino-cli.yaml
sh tools/build_firmware.sh
```

For a fresh machine, install Arduino CLI, add `https://espressif.github.io/arduino-esp32/package_esp32_index.json` to its board manager URLs, and install that same core/version. `tools/build_firmware.sh` falls back to `arduino-cli` in PATH. In Arduino IDE choose **ESP32 Dev Module**, classic ESP32, and open `firmware/OpticalTracker/OpticalTracker.ino`; all accompanying headers/CPP files are required. No ESP32Servo dependency is needed.

Upload is an operator step; this implementation does not auto-flash a connected board. With servo supply OFF and the correct port selected:

```sh
.tools/arduino-cli upload --config-file .tools/arduino-cli.yaml --fqbn esp32:esp32:esp32 --port /dev/cu.usbserial-YOUR_BOARD firmware/OpticalTracker --input-dir firmware/releases
```

Use the actual `/dev/cu.*` port on macOS, `/dev/ttyUSB*` on Linux or COM number on Windows. Board flash/USB bridge details remain to be confirmed on the physical unit. Build output binaries are in `firmware/releases/`; build evidence is in `validation/`.

## Bench and tracker client

Python 3.10+ (tested with local Python 3.13). The direct mock needs a C++17 compiler and uses only Python's standard library. Real USB serial needs pyserial 3.5:

```sh
python3 -m venv .venv
.venv/bin/python -m pip install -r requirements.txt
PYTHONPATH=python .venv/bin/python -m sih_control.bench --port /dev/cu.usbserial-YOUR_BOARD status
PYTHONPATH=python .venv/bin/python -m sih_control.bench --port /dev/cu.usbserial-YOUR_BOARD test-pan
PYTHONPATH=python .venv/bin/python -m sih_control.bench --port /dev/cu.usbserial-YOUR_BOARD test-tilt
PYTHONPATH=python .venv/bin/python -m sih_control.bench --port /dev/cu.usbserial-YOUR_BOARD test-stop
PYTHONPATH=python .venv/bin/python -m sih_control.bench --port /dev/cu.usbserial-YOUR_BOARD test-timeout
PYTHONPATH=python .venv/bin/python -m sih_control.bench --port /dev/cu.usbserial-YOUR_BOARD repl
```

`test-pan`/`test-tilt` default to ±2° at 2°/s with deliberate bench keepalives until the finite sweep finishes. `pan`/`tilt --degrees` command a small absolute target. Motion commands explicitly enable; STATUS/STOP/DISABLE/ESTOP never auto-enable. Completed tests/normal client context exit use STOP to hold, not a gravity-releasing automatic DISABLE. Support the mechanism, then issue `disable` before removing power. `repl` has no keepalive; timeout while an operator pauses is expected. Ctrl-C sends STOP best-effort, and hardware watchdog remains the fallback.

Hardware-free checks:

```sh
python3 tools/run_tests.py
PYTHONPATH=python python3 -m sih_control.bench --port mock test-pan
PYTHONPATH=python python3 -m sih_control.bench --port mock test-timeout
PYTHONPATH=python python3 -m sih_control.mock_server --port 8765
# In another terminal in this folder:
PYTHONPATH=python python3 -m sih_control.bench --port socket://127.0.0.1:8765 test-stop
```

TCP mock binds only localhost and accepts one client. It retains the native controller across disconnects so its actual watchdog path can be checked. SAVE is RAM-only in the mock and lasts only for the mock process. Native mock subprocess transport/TCP bridge are for macOS/Linux; the real pyserial client also supports Windows COM ports. A stalled/terminated host mock process is not a hardware timing guarantee.

For Claude's tracker (run with `PYTHONPATH` pointing to this package's `python/`):

```python
from sih_control import TrackerLink

with TrackerLink.open("mock") as head:  # Substitute actual USB port after bench checks.
    calibration = head.hello()          # Inspect limits/direction first.
    head.enable()                      # Explicit operator/controller authorization.
    head.move_degrees(1.0, -1.0)       # Absolute commanded angles relative to neutral.
    # While valid tracking continues: fresh MOVE at 10–20 Hz.
    # On lost target / control fault:
    head.stop()
```

Do not implement an unconditional background PING in the tracker: it could hide a stalled vision loop. A deliberate stationary hold can use PING while the controlling task remains healthy. Use STOP on target loss. Reconnect never implies enable. Camera coordinates and optics/calibration belong to the vision system; no guessed camera coordinates are used here.

## Source references

The HAL uses the official Arduino-ESP32 [LEDC API](https://docs.espressif.com/projects/arduino-esp32/en/latest/api/ledc.html) (`ledcAttach`, `ledcWrite`, `ledcDetach`) and [Preferences API](https://docs.espressif.com/projects/arduino-esp32/en/latest/api/preferences.html) for versioned NVS bytes. Isolated tool paths follow [Arduino CLI configuration](https://docs.arduino.cc/arduino-cli/configuration/). The pinned target build, rather than compatibility with all core versions, is the supported software baseline.

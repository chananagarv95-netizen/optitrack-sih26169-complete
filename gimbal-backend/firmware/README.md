# ESP32 firmware — `esp32_pan_tilt`

- `esp32_pan_tilt.ino`: servo control, limits, slew, watchdog, e-stop, NVS-stored calibration.
- `protocol.h`: frame parser shared with the host test (`tests/test_firmware_parser.py` compiles it with clang++/g++ and checks it against the Python parser on ~3,000 valid and fuzzed frames).

## Build and flash

1. Arduino IDE 2 → Boards Manager → **esp32 by Espressif Systems**. Library Manager → **ESP32Servo** (Kevin Harrington).
2. Open `esp32_pan_tilt/esp32_pan_tilt.ino`, board **ESP32 Dev Module**, choose the port, Upload.
3. Serial Monitor at 115200, line ending "Newline": after a reset you should see `$0,V,1,1*..`. Close the monitor before running the Python tools.

## Wiring (defaults; ASSUMED, change the constants to match your board)

| Signal | ESP32 | Note |
|---|---|---|
| Pan servo signal (orange) | GPIO 18 | `PAN_PIN` |
| Tilt servo signal (orange) | GPIO 19 | `TILT_PIN` |
| Servo + (red) | external 5–6 V, ≥ 3 A (5 A recommended) | **never** from the ESP32 3.3 V / 5 V / USB |
| Servo − (brown) | supply − **and** ESP32 GND | common ground is required |

MG996R stall current is well above what USB can supply. A 470–1000 µF capacitor across the servo supply near the servos reduces brown-outs.

## Behaviour

Protocol and safety rules: [../serial_protocol/README.md](../serial_protocol/README.md).
- Boots disabled.
- Clamps every target to the stored limits.
- Slews at ≤ `rate` µs/s.
- Holds on watchdog after 300 ms of silence.
- `X` latches until `R`.
- Limits persist in flash after `W`.

**Status: NOT VERIFIED on hardware.** No ESP32 toolchain or board was available, so the sketch was not compiled for ESP32 and has not run. The parser it uses (`protocol.h`) is compiled and tested on the host, and the firmware behaviour is mirrored and tested in `serial_protocol/link.py::FirmwareEmulator`. First bring-up checklist:
1. Flash the board, then run `python -c "import config;from serial_protocol.link import open_link as o;c=config.load();c['serial']['port']='PORT';l=o('real',c);print(l.version(), l.status())"`.
2. With the servo horns **off**, check that `enable` gives 1500 µs pulses and that `P` moves in the right direction.
3. Only then fit the horns (FINAL-DESIGN-2 assembly step "centre the servo electrically, 1500 µs").

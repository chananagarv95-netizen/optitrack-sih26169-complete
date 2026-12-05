# ESP32 control — SIH optical tracker

Classic **ESP32-WROOM-32 / NodeMCU ESP32 DevKit**, **GPIO18 pan / GPIO19 tilt**, 2×MG996R. Pins are configurable; prohibited boot/strapping pins are rejected. CAD and existing tracker files are untouched.

- [Implementation, wiring, build and client](ESP32_IMPLEMENTATION.md)
- [Serial protocol / tracker handoff](SERIAL_PROTOCOL.md)
- [Claude tracker compatibility adapter](integration/CLAUDE_TRACKER_HANDOFF.md)
- [Hardware bench procedure](HARDWARE_TEST_PROCEDURE.md)
- [Software validation](validation/VALIDATION_REPORT.md)

Hardware-free bench command from this folder:

```sh
PYTHONPATH=python python3 -m sih_control.bench --port mock test-pan
```

Run all software tests: `python3 tools/run_tests.py`. Build firmware: `sh tools/build_firmware.sh` (pinned Arduino-ESP32 3.3.1 required).

Defaults: disabled at boot, ±10° commanded limits, 10°/s slew, 500 ms communication watchdog. STOP/timeout hold the last issued setpoint; DISABLE/ESTOP remove PWM. Explicit HELLO+ENABLE is required after stopping. No real servo angle feedback exists. Real hardware testing/calibration remains required before a loaded phone/laser run.

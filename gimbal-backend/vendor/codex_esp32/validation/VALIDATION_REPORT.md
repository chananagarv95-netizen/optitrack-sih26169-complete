# Software validation — ESP32 control

Date: 2026-09-29 (Asia/Kolkata). Scope: `SOFTWARE-CODEX/ESP32-Control/` only. **No physical servo/board validation claimed.** No connected hardware was flashed or moved.

| Gate | Result | Evidence / limit |
|---|---|---|
| Classic ESP32 target compile | PASS | Arduino-ESP32 3.3.1, FQBN `esp32:esp32:esp32`, Arduino CLI 1.5.2-rc.1; `firmware-build.log` |
| Firmware binary artifacts | PASS | App, bootloader, partitions, merged image, ELF and map exported to `firmware/releases/`; sizes/SHA-256 in `build-artifacts.json` |
| ESP32 image integrity | PASS | `esptool --chip esp32 image-info` reports chip ID 0 (classic ESP32), valid checksum and valid validation hash; `firmware-image-info.log` |
| Target resources | PASS | 330,323 bytes program storage (25% of default app partition); 29,344 bytes global data (8% RAM), as reported by target compiler |
| Controller/parser/state tests | PASS | 27 deterministic C++ tests under AddressSanitizer + UndefinedBehaviorSanitizer; `tests.log` |
| Python protocol/client integration | PASS | 19 tests: codec/client, TCP disconnect and four Claude adapter cases; `tests.log` |
| GPIO safeguards | PASS | Compile-time rejection tested separately for GPIO0,2,12,15; normal default GPIO18/19 tested |
| Actual pyserial transport | PASS | pyserial 3.5 at 115200 over a local PTY backed by the same C++ controller; `serial_pty.log`; this is not a USB-board test |
| Bench CLI | PASS | `test-pan`, `test-tilt`, `test-stop`, `test-timeout`, `home`, `status` against native mock; `bench_cli.log` |
| Claude tracker interface | PASS | Existing `ServoMap` and disable/configure/enable/position API sequence tested through compatibility adapter against C++ mock; full CV pipeline not asserted |
| Boot safe state / STOP / timeout | PASS | Simulated output observes disabled startup, rate-limited commands, hold-on-stop/timeout, old-session rejection and explicit rearm |
| Calibration persistence format | PASS | Version/CRC/range validation and SAVE/LOAD/default handling tested with mock storage; physical NVS power-cycle behavior not tested |
| Physical PWM timing/levels | NOT VERIFIED | Requires scope/logic analyzer on actual board, GPIO18/19 |
| Real servo travel/neutral/load | NOT VERIFIED | Requires unloaded then loaded bench calibration; no position feedback exists |
| Power supply / real disconnect / power cutoff | NOT VERIFIED | Requires actual wiring and hardware procedure |
| Real phone/laser tracking | NOT VERIFIED | Optical calibration, CV behavior and loaded mechanics remain physical integration work |

## Tests exercised

Core tests cover strict integer/argument parsing, CRC reference vector, noise/oversized/non-ASCII/partial frames, CRLF and resynchronization, bounded random-byte fuzz (100,000 bytes), startup, slew and atomic limits, HOME, STOP, replay/sequence handling, lease expiry and PING, invalid traffic/STATUS not feeding watchdog, calibration range and output pulse bounds, storage corruption/version, ESTOP/CLEAR/physical sense logic, FAULT latching, scheduler/PWM failures, transport overflow, finite sweep completion/cancellation and millis rollover.

Python tests cover framed round trips, error propagation, finite angle conversion, no implicit enable, passive status, limits, timeout and STOP/rearm, saved mock configuration, E-stop, corrupted requests, finite sweeps and reconnect behavior. TCP tests close a client **without STOP**, retain the controller process, and observe TIMED_OUT on a new passive connection. Adapter tests check pulse-to-angle conversion, no silent limit expansion, mismatched mapping rejection, and correct LinkError behavior after STOP.

A first mock launch could exceed the normal transaction deadline immediately after compiling; a startup-ready handshake now completes before host transactions begin. The real ESP32 target compile exposed Arduino's `DISABLED` macro colliding with an enum name; internal state identifiers were renamed without changing the wire protocol. Final controller/integration tests and target build pass after these fixes.

## Reproduction

From the package directory:

```sh
python3 tools/run_tests.py
.venv/bin/python tools/test_serial_pty.py
sh tools/build_firmware.sh
PYTHONPATH=python .venv/bin/python -m sih_control.bench --port mock test-pan
PYTHONPATH=python .venv/bin/python -m sih_control.bench --port mock test-timeout
```

The TCP test requires permission to bind localhost; the execution sandbox initially denied it. It passed after running with localhost access. The compile toolchain is isolated in `.tools/`; direct downloads were checked against the official package-index SHA-256 values after Arduino CLI's upstream HEAD requests timed out. No downloaded source was edited. The actual compiled core is pinned at 3.3.1 even if a newer core exists. `image-info` includes the prebuilt Arduino library application descriptor (including its older build date); the current sketch build timestamp and exported artifact hashes are recorded separately in `build-artifacts.json`.

The `test_claude_adapter.py` integration test reads the concurrently developed sibling `SOFTWARE/` Python API. It requires that package to remain available. Bytecode writing is disabled for the integration suite so tests do not write into Claude's source tree. Camera processing and full visual tracking were outside this firmware validation.

## Scope and remaining hardware work

All implementation, tests, local dependencies and build artifacts were written under this new software package. Earlier CAD/manufacturing packages, the existing virtual actuator and Claude's source files were not modified.

Follow `HARDWARE_TEST_PROCEDURE.md`: upload with servo supply off, verify PWM-off startup, measure unloaded neutral/pulses/direction, validate supply behavior, perform small sweeps, test STOP/timeout/physical cutoff and calibration persistence, then establish real mechanical limits before adding the phone/laser. Code limits and commanded telemetry do not prove physical angle, clearance, torque margin or emergency-stop behavior.

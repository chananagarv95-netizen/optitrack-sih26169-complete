# Protocol integration — Claude tracker × Codex ESP32 firmware

**Decision: the Codex firmware and its wire protocol are authoritative.** The firmware was chosen because it:
- is compiled for the target (Arduino-ESP32 3.3.1, `esp32:esp32:esp32`; rebuilt independently here: 330 KB, 25 % flash);
- has sanitized native unit tests plus 19 Python tests, all passing here;
- has the stricter safety design: sessions, lease watchdog, hold-on-timeout, latched e-stop, conservative defaults.

The Claude tracker was adapted to it through a compatibility layer. **The firmware was not forked or modified**; `tests/test_integration.py` checks that `ControlCore.cpp/.h` still match Codex's recorded SHA-256.

```
camera ─► vision/detector ─► tracker/state_machine ─► tracker/controller ──(logical degrees)──►
serial_protocol/actuators.py  CodexActuator ─► sih_control.TrackerLink (Codex client, imported, not copied)
─► USB serial 115200 ─► ESP32 firmware (Codex) ─► LEDC 50 Hz ─► GPIO18 PAN / GPIO19 TILT ─► 2× MG996R
```

Vision and tracker code contain no protocol code. The actuator interface (`arm / move / hold / goto / home_blocking / estop / disable / status / close`) is the only boundary. The earlier Claude `$…*CRC8` protocol stays available as `--protocol legacy`, for the existing tests only.

## Incompatibilities found and how each was resolved

| Aspect | Claude (legacy) | Codex (authoritative) | Resolution |
|---|---|---|---|
| Framing | `$seq,CMD,args*CC\n` | `@1,sid,seq,CMD,args*CCCC\n` request, `@{json}*CCCC\n` reply | Codex client does all framing |
| Checksum | CRC-8 (0x07) | CRC-16/CCITT-FALSE | Codex |
| Session | none | HELLO → session id; every command carries sid; STOP/timeout/DISABLE invalidate it | `CodexActuator.arm()` = HELLO + ENABLE; re-armed explicitly after a hold |
| Sequence | echoed, wraps at 65535 | strictly increasing uint32; duplicates return a cached reply | Codex client |
| Units | servo pulse µs | **centidegrees relative to the firmware's calibrated neutral** | tracker sends logical **degrees**; `round(deg×100)` on the wire (0.01° resolution, finer than the µs path) |
| Mapping µs↔deg, direction | host config (`servo.*`) | firmware CAL (neutral_us, slope, direction) | **firmware owns it**; host servo mapping unused with Codex. Camera mounting sign is a separate host setting (`calibration.pan/tilt_image_sign`) |
| Limits | host pushed limits into firmware (`C` command) | firmware CAL limits; MOVE outside them is **rejected** (`LIMIT`), not clamped | host **reads** the limits at HELLO and intersects its own soft limits with them (0.02° margin). The tracker never widens firmware limits |
| Default limits | ±45° / ±30° | **±10° both axes** | firmware defaults adopted; widen only with `servo_setup.py widen` after bench checks |
| Slew | 2200 µs/s (~200°/s) | **10°/s default, 30°/s ceiling** | host `control.max_rate_deg_s` and the pose-model speed are capped at the firmware slew |
| Command rate | every frame (30 Hz) | recommended 10–20 Hz; ~270 bytes per MOVE+reply (~23 ms at 115200 baud, CALCULATED) | `control.command_rate_hz` = 15 |
| Watchdog | 300 ms → hold | **500 ms lease** → TIMED_OUT: freeze and hold, session invalidated | MOVE at 15 Hz renews it; a lease expiry mid-track is logged `LEASE_EXPIRED` and re-armed explicitly on the next tracked frame |
| Target loss | kept sending held position | "on tracking loss send STOP" | pipeline sends **STOP** when leaving TRACK/PREDICT (event `HOLD`): freezes at the current commanded angle, **PWM stays on** |
| Resume | automatic | explicit HELLO + ENABLE; ENABLE continues from the held angle (no jump) | on a confirmed re-acquisition the pipeline re-arms (event `ARM`); never after an error |
| Startup | disable → configure → enable at neutral | boots DISABLED; ENABLE at cold boot pulses neutral; no auto-enable | `pipeline.start()` = HELLO → ENABLE → HOME (supervised slew to 0) → STOP (hold) |
| Stop | `S` hold | `STOP` freeze + hold, session ends | `hold()` |
| E-stop | `X` pulses off, latched | `ESTOP` PWM off, latched until `CLEAR` + HELLO | `x` key → `estop()`; the tracker can never clear it (explicit bench action) |
| Disable | `D` | `DISABLE` (PWM off) | only explicit operator/bench actions; never on loss or fault (payload would drop) |
| Status | `T` CSV | JSON: state, commanded_cd, target_cd, pulse_us, pwm, lease_ms, `feedback:false` | used for logging and for the firmware-commanded angle (`fw_pan/tilt_deg` columns) |
| Feedback | none | none (`feedback:false`) | pose is still ESTIMATED; the firmware-commanded angle is logged, never presented as measured |
| Pins | GPIO18/19 (assumed) | GPIO18 PAN, GPIO19 TILT, compile-time configurable, strapping pins rejected | Codex |
| Mock | Python emulator of the legacy firmware | native mock of the Codex C++ core | new `simulation/fw_harness.cpp` compiles the **same** Codex core with a simulated clock (closed-loop sim) or the wall clock (`--mode mock`) |

## Angle convention (verify on hardware with `direction_test.py`)

| Quantity | Convention |
|---|---|
| Zero / reference | logical 0° = the firmware's calibrated neutral (`CAL neutral_us`), set with `servo_setup.py jog` |
| + pan | camera turns to **its right**, seen from behind the phone |
| − pan | camera turns to its left |
| + tilt | camera tilts **up** |
| − tilt | camera tilts down |
| Electrical direction | firmware CAL `direction` (+1/−1) per axis; `direction_test.py` checks it and prints the fix |
| Image | +x right, +y down; with `image_sign = +1`, a +pan turn moves a fixed dot left and a +tilt turn moves it down (`calibrate.py` step test checks this) |
| Software limits | firmware CAL min/max (default ±10°) ∩ host `servo.<axis>.min/max_deg` (±45° / ±30°) |
| Firmware ceilings | pan ±70°, tilt ±50°, pulses inside 1000–2000 µs. **Not validated travel** |
| Mechanical limits (CAD, FINAL-DESIGN-2) | hard stops pan ±100°, tilt ±70.4°; commissioning plan pan ±45° / tilt ±30°. **Real MG996R travel not measured** |

## What was not used

Codex's `ClaudeTrackerLink` adapter bridged the old µs interface. It works, but it rounds microseconds to centidegrees (≈ 0.1° steps) and requires the host mapping to duplicate the firmware's. The angle-native `CodexActuator` removes both, and uses the same Codex client underneath.

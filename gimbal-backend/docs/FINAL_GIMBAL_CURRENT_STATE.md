# Final gimbal — current state of the hardware software (Phase 0 audit, 2026-10-04)

**Method:** read-only audit of the code; nothing was moved, flashed or written to the board. No serial port was opened by this audit.

**Photographs:** none were received in this session, so **nothing here is taken from photographs**.

**Values marked "code"** are what the software does or defaults to, **not physical facts**.

## 1. Where everything lives

| Component | Location | State |
|---|---|---|
| ESP32 firmware (authoritative, Codex) | `~/SIH-Optical-Tracking-Phase1/SOFTWARE-CODEX/ESP32-Control/firmware/OpticalTracker/` | **Read only; not edited.** SHA-256: `ControlCore.cpp` `8c112e680c25963a…`, `BoardConfig.h` `5a2a2f6154326c15…`, `OpticalTracker.ino` `871ff0ff1a47e2da…`. Release binaries in `firmware/releases/`. |
| Codex host client and bench tool | `SOFTWARE-CODEX/ESP32-Control/python/sih_control/` (`client.py`, `bench.py`, `mock_server.py`), vendored in the rig tree as `vendor/codex_esp32/` | Unchanged |
| Rig software (camera → detector → tracker → controller → serial) | `OPTITRACK-REAL-CAMERA-IMPL/software`, git `6ccf652`, clean | **The original; not edited** |
| **Final-gimbal working copy** | `~/SIH-Optical-Tracking-Phase1/OPTITRACK-FINAL-GIMBAL/software` (APFS clone of the above) | All Phase-0 changes are here (§8) |
| Web Gimbal console | Dashboard Gimbal tab → `web_bridge.py` (127.0.0.1, per-run key) → `demo_phone.py --web` actions | No calibration constants in the frontend |
| HIL tests and pre-registered checklists | `DARKHORSE-TIER1-IMPL/optitrack-web-PHASE6-20261004/hardware-tests/`, `docs/phase4c/hil/HIL_CHECKLISTS.md` (H0–H6; **H5 = 3D-gimbal calibration**) | Fingerprints 15 / 15 OK; self-checks 8 / 8 (Phase 6) |
| Cardboard test path | `CardboardActuator`, cardboard test firmware | **Not for the final gimbal** (§6) |

## 2. Firmware (code)

| Item | Value | Source |
|---|---|---|
| Target | Classic ESP32-WROOM-32 / NodeMCU ESP32 DevKit, FQBN `esp32:esp32:esp32`, Arduino-ESP32 3.3.1; ESP32-S3 rejected at compile time | `OpticalTracker.ino`, `FIRMWARE_RELEASE.md` |
| **GPIO** | **PAN = GPIO18, TILT = GPIO19** (compile-time `SIH_PAN_PIN` / `SIH_TILT_PIN`). GPIO0 / 2 / 12 / 15, flash and input-only pins are rejected at compile time. | `BoardConfig.h` |
| E-stop input | `SIH_ESTOP_PIN = -1` (**disabled**). Optional normally-closed loop. "A physical servo-supply cut-off is still required." | `BoardConfig.h` |
| Servo drive | No servo library: ESP32 LEDC, 50 Hz, 16-bit; a pulse is written only inside **1000–2000 µs** | `ServoOutput` |
| Serial | 115200 baud; frames `@<body>*<CRC16>\n` (ASCII, CRC-16 0x1021, init 0xFFFF); body `1,sid,seq,CMD,args…`; replies `@{json}*CRC` | `ControlCore.cpp` |
| Commands | HELLO, STATUS, ENABLE, PING, PAN, TILT, MOVE, HOME, TEST, STOP, DISABLE, ESTOP, CLEAR, CAL, WATCHDOG, SAVE, LOAD, DEFAULTS | `dispatch` |
| **Units** | **centidegrees (cd) relative to the calibrated neutral**; pulse = neutral_us + cd × slope_x100 × direction / 10000 | `mapped()` |
| **Per-axis calibration record** | neutral_us [1200, 1800], slope_x100 (µs/deg × 100) [100, 2000], min_cd ≤ 0 ≤ max_cd (hard ceiling pan ±70°, tilt ±50°), rate_cd_s [1, 3000] (≤ 30 °/s), direction ±1; plus watchdog_ms [250, 2000] | `validConfig` |
| **Defaults** (no saved record) | 1500 µs, 10.00 µs/deg, ±10°, 10 °/s, direction +1, watchdog 500 ms (→ 1400–1600 µs) | `defaults()` |
| Persistence | NVS key `sih-control/calibration`, versioned, CRC-checked; invalid records never reach PWM | `PersistentConfig.h` |
| Writing calibration | CAL / WATCHDOG / SAVE / LOAD / DEFAULTS only while **DISABLED with PWM off** (`DISABLE_REQUIRED`) | `dispatch` |

## 3. Safety behaviour (code)

| Event | Behaviour |
|---|---|
| Boot | **DISABLED**, PWM off, no automatic HOME or ENABLE |
| ENABLE | Explicit; drives PWM at the *current commanded* position (0 = neutral after boot) |
| Command outside min / max | **Rejected** (`LIMIT`), never clamped |
| Motion | Slewed per axis at rate_cd_s; never jumps forward after a late loop |
| Watchdog (no live command for watchdog_ms) | **TIMED_OUT: holds the last issued setpoint, PWM on**; session invalidated |
| STOP | Hold the last issued setpoint (PWM on) |
| DISABLE | PWM off |
| **ESTOP** (serial) | **PWM off, latched**; needs CLEAR + a new HELLO. The tilt payload can drop: support it. |
| Transport overflow | STOPPED (hold) |
| Loop overrun > 100 ms | FAULT, PWM off |
| Frame timeout | A partial frame is discarded after 100 ms |

## 4. Host adapter for the Codex firmware (`serial_protocol/actuators.py`, `CodexActuator`)

- **The firmware owns the mapping, direction, limits, slew and watchdog.** The host reads them at HELLO and never silently changes them. `limits_deg` and `rate_deg_s` come from the firmware record.
- `move()` is **synchronous**: every MOVE waits for its reply (`codex_reply_timeout_s` 0.4 s). After 3 consecutive failures (`max_consecutive_failures`) the tracker goes to SAFE_STOP.
- `goto()` (calibration tools): arm, MOVE, PING keepalive until the target is reached, then STOP (hold).
- **The tracker's sign convention** (`direction_test.py`, `calibration/procedure.py`):

  | Command | Camera | Dot in the image |
  |---|---|---|
  | **+PAN** | Turns to ITS RIGHT (seen from behind the phone) | Moves LEFT |
  | **+TILT** | Turns UP | Moves DOWN |

## 5. Host configuration (code)

| File | Holds | Role for the Codex path |
|---|---|---|
| `config/default.json` → `calibration` | cx, cy; px/deg (DEFAULT 18.3, from an ASSUMED 70° FOV at 1280 px); aim point; host zero trims `pan_zero_deg` / `tilt_zero_deg` (0); `pan_image_sign` / `tilt_image_sign` (+1) | Camera geometry defaults, overridden by `config/calibration.json` |
| `config/default.json` → `servo` | neutral / µs-per-deg / sign / limits, ASSUMED MG996R values | **Legacy protocol only; not used with the Codex firmware** |
| `config/calibration.json` (active) | Written by `calibrate.py` | **Absent** today |
| `config/profiles/` | `cardboard.json` only (MEASURED 2026-09-30 on the cardboard rig) | **No `codex3d` profile exists** |
| `config/camera_source.json` | Source `phone`, 1280 × 720 @ 30, **orientation rotation 0, no flips** (landscape identity) | Applied to every frame by the tracking pipeline |

## 6. The cardboard path (historical; not the final gimbal)

- **Firmware:** text protocol `BOTH p t`, whole servo degrees 70–110. **Opening the port resets the board, which moves both servos to HOME (90 / 90).**
- **Board:** the 2026-10-04 operator sessions (00:31–01:04 IST) used `--protocol cardboard` on `/dev/cu.usbserial-5A770550981`, so **that board was running the cardboard test firmware then.** Whether it runs the Codex firmware now is UNVERIFIED (§9 item 1).
- **Calibration values:** gain 0.8757, backlash 2.08°, 0.78° RMS. These are cardboard values: **historical evidence, not final-gimbal evidence**.

## 7. Calibration tools available (code)

| Tool | Measures / writes | Notes |
|---|---|---|
| `servo_setup.py show` | Reads the firmware state and CAL record | No ENABLE; safe with the servo supply off |
| `servo_setup.py jog` / `widen` | Neutral and safe min / max; writes CAL + SAVE after the operator types `WRITE` (PWM goes off first) | ±1° jog steps inside the current limits |
| `direction_test.py` | Asks a human per axis and direction; prints (never writes) a CAL fix | 3° moves |
| `calibrate.py` | Aim point / boresight (`o`), zero (`z`), px/deg and image sign (`s`), command → first visible motion (`t`); writes `config/calibration.json` + `profiles/NAME.json` | See §8 for the phone / orientation fix |
| `servo_setup.py characterize` | Speed, settle, overshoot, one backlash return per axis | Laser dot on a wall |
| `camera_diagnostic.py --test --rotate R --save` | Shows the phone stream with an orientation; saves it to `camera_source.json` | Never moves servos |
| `hardware-tests/` (web tree) | H0 identity / power, T1 serial fault, T2 web control, T3 closed loop, T4 photon → host, T5 pointing vs screen truth, H6 beacon truth, `hil_verdict.py` | Pre-registered 2026-10-02 |

## 8. Gaps found, and the changes made in the working copy

Diff against `6ccf652`: 4 files, +220 / −6.

| # | Gap | Change (copy only) | Check |
|---|---|---|---|
| 1 | `calibrate.py` and `servo_setup.py characterize` opened cameras through OpenCV only, so they **could not use the phone over scrcpy** (no UVC webcam is exposed: Android 16 phone, macOS sees only the FaceTime camera). They also **ignored `camera_source.json` orientation**, so a portrait phone would calibrate with swapped axes. | `vision/camera.py`: `open_camera('phone' \| 'uvc' \| 'scrcpy')` uses the tracker's own source selection and the saved orientation; both tools call it | Test suite below |
| 2 | The step test recorded the cross-axis motion but **never rejected it**, so a wrong rotation could yield a wrong px/deg and sign | `calibration/procedure.py`: refuses with `CROSS_AXIS_DOMINANT` when the dot moves mainly along the other image axis | Self-check (rotated camera refused; upright accepted) |
| 3 | No repeated return-to-zero test, no directional backlash statistics, no deadzone test | `servo_setup.py repeat` (N × 0 → ±A → 0 at two amplitudes: mean / std / max per approach; signed backlash) and `servo_setup.py deadzone` (same-direction dead band vs after-reversal loss) | Self-check against the compiled Codex core with a simulated 0.5° backlash: recovered |
| 4 | No safe-command-rate test | `servo_setup.py command-rate`: MOVE to the held position at 10 / 20 / 30 / 50 Hz and back-to-back; RTT p50 / p95 / max, failures, firmware state. **Refuses unless the operator types `OFF` (servo supply off).** | Run against the compiled core (port `mock`) |
| 5 | Mock output could carry a "MEASURED" label | Every new output is labelled `MOCK` when the port is `mock` / `sim` | Self-check |

**Tests:**
- `python -m pytest -q tests`: **212 passed, 2 skipped** (the two need a live camera).
- `tests/test_final_gimbal_tools.py`: **4 / 4 PASS**.
- No firmware file, protocol, safety rule or default was changed.

## 9. Discrepancies to resolve physically (§ `FINAL_GIMBAL_HARDWARE_IDENTITY.md`)

1. **Firmware actually on the board:** the cardboard firmware was in use at 01:04 IST. The Codex firmware would need flashing, **BLOCKED until you give explicit permission.**
2. **Servo model:**
   - The design documents and earlier notes say MG996R.
   - `docs/CARDBOARD_RIG_TEST.md` read "TowerPro MG995" off the cardboard rig's *tilt* label in a photo; its pan label was not visible.
   - **Neither is confirmed for the 3D gimbal.**
3. **Phone orientation:**
   - The brief says the photographs show the phone in portrait.
   - The software is configured for landscape (rotation 0).
   - **Unresolved until observed.**
4. **E-stop:**
   - The firmware's physical E-stop input is disabled (pin −1).
   - The serial ESTOP turns PWM off, so the tilt payload can drop.
   - A physical servo-supply cut-off is required by the firmware's own notes.
   - Its presence is UNVERIFIED.
5. **T5 sweep:** it passes `--size 1280x720` and assumes the image centre is the optical axis. With portrait it relies on the saved rotation, so the camera orientation must be fixed before T5 runs.

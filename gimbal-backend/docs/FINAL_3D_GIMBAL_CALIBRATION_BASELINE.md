# Final 3D gimbal — calibration baseline: what can be inherited from the cardboard rig, what must be measured again

**Date:** 2026-10-04.

**Sources read** (no port opened, nothing moved):
- the Codex firmware (`SOFTWARE-CODEX/ESP32-Control/firmware/OpticalTracker/`);
- the cardboard host adapter (`serial_protocol/cardboard.py`, `config/default.json` → `serial.cardboard`);
- `docs/CARDBOARD_RIG_TEST.md`, `HARDWARE_BRINGUP.md`, `config/profiles/cardboard.json`;
- `servo_setup.py`, `direction_test.py`, `calibrate.py`, the HIL scripts and checklist (H0–H6), the web Gimbal bridge, the mock (compiled Codex core);
- `FINAL_GIMBAL_CURRENT_STATE.md`, `FINAL_GIMBAL_CALIBRATION.md`, `FINAL_GIMBAL_CONFIGURATION.md`.

**Operator facts given on 2026-10-04:**
- GPIO18 = PAN, GPIO19 = TILT.
- The same servos, the same ESP32 board and the same external servo supply as the cardboard rig.
- The wiring architecture is unchanged.
- The phone is mounted in the final 3D cradle.

## 1. The most important difference: the cardboard rig ran a DIFFERENT firmware

| | Cardboard rig (validated) | Final 3D gimbal (intended) |
|---|---|---|
| Firmware | Cardboard **test** firmware, banner `SIH OPTITRACK - CARDBOARD GIMBAL TEST`. **Its source is not in the workspace**; only the host adapter is. | **Codex `OpticalTracker`** (authoritative since 2026-09-29), release binaries in `SOFTWARE-CODEX/ESP32-Control/firmware/releases/` |
| Protocol | Text: `BOTH p t`, `STOP`, `STATUS`; whole servo degrees 70–110 (centre 90) | CRC-framed `@1,sid,seq,CMD…*CRC`; centidegrees from a calibrated neutral |
| On opening the port | **Board resets and both servos jump to 90 / 90** | Board resets and boots **DISABLED**; nothing moves until ENABLE |
| Timeout | Holds on its 500 ms timeout (MEASURED 2026-09-30) | Watchdog 500 ms: holds the last setpoint, session invalidated |
| Limits / slew | 70–110 servo ° in firmware; host cap 20 °/s | Per-axis CAL record in NVS (default ±10°, 10 °/s); outside → rejected |
| Calibration storage | Host profile `cardboard.json` (gain, backlash) | Firmware NVS (neutral, µs/deg, limits, slew, direction) + host profile `codex3d.json` |

**Consequences:**
- The cardboard rig's *protocol and firmware* are **not** the final baseline.
- Its *electrical* architecture (board, GPIO, servos, supply, ground) is.
- If the board still runs the cardboard firmware, the existing Codex release must be flashed. That is permitted by the operator only when necessary, with no control-logic change, servo power OFF, and a backup of the current flash first.

## 2. Inherited vs re-measured

| Item | Cardboard value | Status for the 3D gimbal | Why |
|---|---|---|---|
| Signal GPIO | PAN 18, TILT 19 (operator) | **INHERIT**, after verification | Matches the Codex `BoardConfig.h` compile-time pins. Wiring confirmed by the operator. |
| Servo hardware | Same physical servos (operator). Only label evidence: tilt "TowerPro MG995" (`CARDBOARD_RIG_TEST.md`; photo of the cardboard rig); pan label not read | **INHERIT the units.** Model recorded as label evidence, not inferred (`HARDWARE_IDENTITY.json`) | "MG996R" appears only in design notes, never on a label |
| ESP32 board | Same board (operator); USB bridge WCH CH9102 (MEASURED) | **INHERIT**; chip identity to be read with `esptool` (servo power OFF) | — |
| Servo supply | Same supply (operator); **its voltage / current were never recorded** | **INHERIT the unit; its ratings must be read off its label** | Design requirement 5–6 V, ≥ 3 A (`HARDWARE_BRINGUP.md`), not a measurement |
| Common ground / star ground | Design (`HARDWARE_BRINGUP.md`) | **VERIFY** (continuity) | — |
| Safety design | Hold on timeout; STOP = hold; E-STOP | **INHERIT (Codex has the same and more)** | Codex: watchdog hold, LIMIT rejection, slew, ESTOP latch |
| Neutral / zero | Servo 90° | **RE-MEASURE** (Codex neutral_us) | New horn indexing and linkage |
| Limits | ±20° (70–110) | **RE-MEASURE**; start from ±10° | New mechanism, new stops |
| Pan / tilt sign | pan −1, tilt +1 (MEASURED on cardboard) | **RE-MEASURE** | Mounting and linkage differ; firmware `direction` |
| Gain (servo → camera) | Tilt 0.8757 | **RE-MEASURE** (T5) | Linkage-specific |
| Backlash | Tilt 2.08 servo ° | **RE-MEASURE** | Mechanism-specific |
| px per real degree | 18.952 at 1280 × 720 (cardboard profile) | **RE-MEASURE**; the old value is a plausibility reference only | Depends on the phone camera and resolution, and on orientation (portrait swaps axes) |
| Camera orientation | Rotation 0 (landscape) in `camera_source.json` | **RE-OBSERVE** | The phone is in the new cradle |
| Pointing error | Tilt 0.78° RMS, pan 0.94° RMS | **RE-MEASURE** | HISTORICAL only |
| Latency | ≈ 130–140 ms frame → command (cardboard sessions) | **RE-MEASURE** | HISTORICAL only; a different firmware and protocol |
| Slew | Cardboard firmware ≈ 20–30 °/s | **RE-MEASURE** | Different firmware slew logic |
| Lock performance | 0–2 % TRACK | **RE-MEASURE** | HISTORICAL only |

## 3. Software already safe for this calibration (verified in the Phase 0 audit)

| Requirement | How it is met |
|---|---|
| Software travel limits | Codex rejects any target outside min / max (LIMIT); `servo_setup.py jog` / `widen` widen step by step only |
| Slew limit | Firmware per-axis rate_cd_s (default 10 °/s); `widen --rate` lowers it |
| Command / serial timeout | 500 ms watchdog → hold; host 0.4 s reply timeout, 3 failures → SAFE_STOP |
| E-STOP | Serial ESTOP (latched, PWM off); a physical supply cut-off is still required |
| No command backlog | Every MOVE waits for its reply (synchronous); firmware transport overflow → STOPPED |
| No uncontrolled continuous motion | Moves are bounded `goto`s that end in STOP; the firmware TEST is finite (0 → +A → −A → 0) |

The Phase 0 changes in the working copy (phone camera adapter, orientation guard, repeat / deadzone / command-rate) are in `FINAL_GIMBAL_CURRENT_STATE.md` §8. Tests: 212 passed, 2 skipped, and the self-check 4 / 4.

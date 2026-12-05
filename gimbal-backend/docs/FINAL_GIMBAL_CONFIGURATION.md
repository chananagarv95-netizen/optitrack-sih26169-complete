# Final gimbal — configuration: coordinate contract, source of truth, final values

**Status:** contract fixed; **values PENDING calibration.** No value below has been measured yet. Each blank is filled from its stage's evidence (`FINAL_GIMBAL_CALIBRATION.md`), with the evidence path.

## 1. Physical coordinate contract (one convention for every layer)

This is the convention the code already uses (`direction_test.py`, `calibration/procedure.py`).

| Layer | +PAN | −PAN | +TILT | −TILT |
|---|---|---|---|---|
| **What the operator sees** (standing behind the phone, looking where the camera looks) | Camera turns to ITS RIGHT | Camera turns LEFT | Camera tilts UP | Camera tilts DOWN |
| Image (x right, y down, *after* orientation is applied) | A fixed dot moves LEFT (−x) | Dot moves RIGHT | Dot moves DOWN (+y) | Dot moves UP |
| OptiTrack angular error | Target right of the aim point → positive pan error → +PAN command | — | Target above the aim point → positive tilt error → +TILT command | — |
| Host command | Logical degrees relative to the calibrated zero | | | |
| ESP32 | cd = logical deg × 100; pulse = neutral_us + cd × slope × **direction** / 10000 | | | |

**Where sign and orientation are allowed to live** (exactly one place each):

| Layer | The one place | Must stay |
|---|---|---|
| Servo side | Firmware CAL `direction` (S6) | — |
| Camera side | `config/camera_source.json` `orientation` (rotation, flip_h, flip_v) (S7) | — |
| Host `pan_image_sign` / `tilt_image_sign` | — | **+1.** If the step test reports the wrong sign with a correct orientation and direction, the image is mirrored: fix it with flip_h / flip_v, not with image signs. |
| Host `pan_zero_deg` / `tilt_zero_deg` | — | **0.** Zero is the firmware neutral (S4). |

## 2. One source of truth per quantity

| Quantity | Authoritative store | Read by | Never duplicated in |
|---|---|---|---|
| Neutral, µs/deg, limits, slew, direction, watchdog | **ESP32 NVS CAL record** (enforced at the edge; commands outside the limits are rejected) | `CodexActuator` at HELLO; `demo_phone` → Darkhorse runtime limits; the web console through the backend | Frontend, backend constants, Python config (the `servo` section of `default.json` is legacy-only) |
| px/deg, image centre, aim point (boresight) | `config/profiles/codex3d.json` (made active by `--profile codex3d`) | Detector → tracker → controller | Firmware, frontend |
| Camera orientation | `config/camera_source.json` | Every camera source (tracking and, since Phase 0, calibration) | Anywhere else |

**This file is a snapshot of those stores.** It is filled from `servo_setup.py show` and the profile JSON, with their SHA-256. It is not a third copy that anyone edits.

## 3. Final values (PENDING)

| Name | Value | Unit | Stage | Evidence |
|---|---|---|---|---|
| ESP32 board / firmware | PENDING | — | S1 / S2 | |
| Servo models (pan / tilt) | PENDING | — | S1 | |
| GPIO (pan / tilt) | PENDING (firmware: 18 / 19) | — | S1 | |
| Supply | PENDING | V, A | S1 | |
| PAN_ZERO (neutral_us) | PENDING | µs | S4 | |
| TILT_ZERO (neutral_us) | PENDING | µs | S4 | |
| PAN_SAFE_MIN / MAX | PENDING | deg | S5 | |
| TILT_SAFE_MIN / MAX | PENDING | deg | S5 | |
| PAN_SIGN / TILT_SIGN (firmware direction) | PENDING | ±1 | S6 | |
| camera_orientation (rotation, flips) | PENDING | — | S7 | |
| PAN / TILT_BORESIGHT_OFFSET | PENDING | deg | S8 | |
| px/deg (pan / tilt) | PENDING | px/deg | S8 | |
| PAN / TILT gain, offset, residual RMS | PENDING | — / deg | S9 | |
| PAN / TILT_BACKLASH (directional) | PENDING | deg | S10 | |
| PAN / TILT_DEADZONE (same direction / after reversal) | PENDING | deg | S10 | |
| Repeatability (mean / std / max per axis) | PENDING | deg | S10 | |
| τ_camera / τ_processing / τ_serial / τ_servo | PENDING | ms | S11 | |
| Production slew (rate_cd_s) | PENDING | °/s | S12 | |
| Safe command rate | PENDING | Hz | S3R / S12 | |
| Watchdog | PENDING (default 500) | ms | S13 | |

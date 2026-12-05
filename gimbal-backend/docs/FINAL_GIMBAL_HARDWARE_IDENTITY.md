# Final gimbal — physical hardware identity

**Rule:** only physically confirmed values.
- Anything not yet confirmed is **UNKNOWN**.
- Nothing here comes from photographs (none were received) or from design documents.

**Status labels:**

| Label | Meaning |
|---|---|
| MEASURED | Read from the device itself (USB descriptor, adb, firmware reply) |
| OPERATOR | Read by the operator off the hardware, with the evidence path |
| UNKNOWN | Not yet confirmed |

| Item | Value | Status | Source / how to confirm |
|---|---|---|---|
| Phone | realme P3 5G, model **RMX5070**, Android **16** (SDK 36), adb serial `PHONE-SERIAL-REDACTED` | MEASURED (adb `getprop`, 2026-10-04 03:46 IST) | — |
| Phone as a USB webcam (UVC) | Not exposed: macOS lists only the FaceTime camera; the 2026-10-04 sessions used scrcpy | MEASURED (system_profiler) | — |
| Phone camera stream through the calibration tools (Phase-0 adapter) | 30 / 30 frames, 1280 × 720, scrcpy path, orientation identity (rotation 0), 2026-10-04 | MEASURED (`open_camera('phone')`, no serial port opened) | The stream is landscape whatever the mounting; the upright check is S7 |
| ESP32 board's USB-serial bridge | **WCH CH9102** (VID 0x1A86, PID 0x55D4, "USB Single Serial", serial `5A77055098`), port `/dev/cu.usbserial-5A770550981` | MEASURED (USB descriptor) | Identifies the bridge chip, **not** the ESP32 module |
| ESP32 module / board model | **UNKNOWN** (the firmware *targets* WROOM-32) | UNKNOWN | Module shield marking (OPERATOR) |
| Firmware on the board now | **UNKNOWN** (the cardboard test firmware was in use at 01:04 IST) | UNKNOWN | `servo_setup.py show` with the servo supply OFF (stage S2) |
| PAN servo manufacturer / model | **UNKNOWN** | UNKNOWN | Label on the pan servo (OPERATOR, photo into evidence) |
| TILT servo manufacturer / model | **UNKNOWN** | UNKNOWN | Label on the active tilt servo (OPERATOR, photo) |
| **MG996R vs MG995** | **Unresolved.** Design documents assume MG996R. The cardboard rig's tilt label read "TowerPro MG995" (`docs/CARDBOARD_RIG_TEST.md`). The 3D gimbal's servos may be different units. | UNKNOWN | Both labels (OPERATOR). Record exactly what is printed; never infer. |
| Servo supply | **UNKNOWN** (voltage, current rating, type) | UNKNOWN | Supply label + meter (H0) |
| Supply under load | **UNKNOWN** | UNKNOWN | H0 meter readings with peak hold |
| Servo wiring (signal / + / −) | **UNKNOWN** | UNKNOWN | OPERATOR trace + photo |
| Signal GPIO at the board | **UNKNOWN** (firmware expects PAN = GPIO18, TILT = GPIO19) | UNKNOWN | OPERATOR: which ESP32 pin each servo signal wire lands on |
| Common ground (servo supply − ↔ ESP32 GND) | **UNKNOWN** | UNKNOWN | OPERATOR continuity check (H0 S3) |
| Servos powered from the ESP32 regulator? | **Must be NO** | UNKNOWN | OPERATOR: servo + must come from the separate supply |
| Physical servo-supply cut-off (E-STOP) | **UNKNOWN** | UNKNOWN | OPERATOR: switch present and within reach |
| Camera orientation in the cradle | **UNKNOWN** (the brief describes portrait; the software is set for landscape) | UNKNOWN | Stage S7 |
| Passive tilt pivot / cradle geometry | Not measured; no dimension is taken from photographs or CAD | UNKNOWN | Only what a calibration stage measures |

**When the stage S1 entries arrive:** each is copied here with OPERATOR status and its evidence file, `evidence/final-gimbal/S1/identity.json` plus the photos.

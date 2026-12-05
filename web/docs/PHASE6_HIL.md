# Phase 6 §3 — hardware-in-the-loop: test sequence, what was measured, what was not

**Rules:**
- **Every number in §3 is MEASURED** by the rig software on real hardware: the realme P3 5G phone over scrcpy, the ESP32 on `/dev/cu.usbserial-5A770550981`, and MG996R servos on the **cardboard** gimbal running the existing test firmware. No simulation number appears in this document.
- No firmware was flashed. No CAD was touched.
- Under the pre-registered HIL rules (`docs/phase4c/hil/HIL_CHECKLISTS.md` §0, "Who does what"), anything that opens a serial port, moves a servo or flashes firmware is done **by the user (operator), in person, at the E-STOP / supply switch, never by an agent**. Agents analyse recorded files.

**Hardware state during this Phase 6 session** (checked 2026-10-04 ≈ 01:35 local and again at the end; see `docs/PHASE6_FINAL_STATUS.md` D):
- no `/dev/cu.usbserial*`;
- `adb devices` empty;
- no USB device enumerated.

**So none of H0–H10 below was executed in Phase 6.**

## 1. Preparation status (verified in Phase 6)

| Item | Result |
|---|---|
| Pre-registered HIL scripts unchanged since 2026-10-02 | `shasum -c docs/phase4c/hil/selfchecks/SHA256SUMS.txt`: **15 / 15 OK** |
| Synthetic self-checks (no device opened) | All 8 exit 0 (`docs/phase6/hil/selfchecks/RUN_LOG.txt`): h0 8 / 8, h6 11 / 11, hil_verdict 22 / 22, t1 5 / 5, hwlib, t3, t4, t5 PASS |
| Gimbal launcher for operator sessions | `GIMBAL-LAUNCHER/gimbal_launcher.py`, tested in MOCK only |

## 2. The H0–H10 sequence mapped to the pre-registered tests

The cardboard rig comes first, smallest risk first. Commands and pass rules are in `HIL_CHECKLISTS.md`.

| Brief step | Pre-registered test | Script | Pass rule (pre-registered) | Produces | Phase 6 |
|---|---|---|---|---|---|
| H0 servo identity | H0 | `h0_servo_power.py record` (never moves; refuses motion arguments) | H0 S-criteria | Servo labels per axis | NOT RUN |
| H1 servo power and common ground | H0 (same session) | Same, with a meter with peak hold | S1 / S2 supply; **S3 common ground present** | Supply under load | NOT RUN |
| H2 serial link | Console TEST + T1 setup | `demo_phone.py` TEST (layers + 2° move); `serial_wire.log` | Link OK, replies read | Serial RTT | Not run as a test; **measured in operator sessions** (§3) |
| H3 serial fault / disconnect safety | H1-HIL | `t1_serial_fault.py` | C1–C4 | Safe stop on fault | NOT RUN as a test; **one real serial timeout → SAFE_STOP observed** (§3) |
| H4 web Gimbal control → real ESP32 | H2-HIL | `t2_web_gimbal.py`; `hil_verdict.py h2` | W0–W4, B0–B3 | Wire-level HOLD / E-STOP | NOT RUN (the MOCK pass is not evidence) |
| H5 real phone → OptiTrack | H3-HIL | `t4_photon_host_latency.py record / analyze` with `screen_beacon.html` | `hil_verdict.py h3` | Photon → host latency, FPS, drops | Photon → host NOT RUN; capture → host, FPS and drops **measured in operator sessions** (§3) |
| H6 real beacon visibility | H6-HIL | `h6_beacon_truth.py` | H6 rules | Beacon DN peak, background σ | NOT RUN |
| H7 closed loop, static target | H4-HIL (T3, static page) | `t3_closed_loop.py` | `hil_verdict.py h4` | Pointing error vs screen truth, lock retention | NOT RUN |
| H8 step movement | H4-HIL (T3 steps) | `t3_closed_loop.py` | T1: every step settles (\|e\| < 1° held 0.5 s) within ≤ 2.0 s; step shape | Servo response, settle time, overshoot | NOT RUN |
| H9 controlled sweep | H4-HIL (T5) | `t5_pointing_error.py sweep --grid -10,-5,0,5,10 --seconds 6`, two sweeps | O_tilt: residual RMS ≤ 0.88° and the sweeps agree within 0.1° | Static pointing error, backlash, slew | NOT RUN |
| H10 3D gimbal calibration | H5-HIL (Codex firmware) | `calibrate.py`, Codex bench | H5 rules | `codex3d` profile | **BLOCKED:** gimbal not assembled; Codex firmware flashing needs explicit permission |

## 3. MEASURED values from recorded operator sessions (not pre-registered tests)

**Source:**
- the rig software's own `run.json` for every REAL_HARDWARE run in `OPTITRACK-REAL-CAMERA-IMPL/software/runs/`;
- extracted read-only by `scripts/phase6/rig-measured.py` into `docs/phase6/hil/rig-sessions-measured.{json,md}`.

**Sessions:** 14 REAL_HARDWARE runs: 7 on 2026-09-30, and 7 on 2026-10-04 (00:31–01:04 local, the demo-video sessions). All on the cardboard rig, `--protocol cardboard --profile cardboard`, tracker `darkhorse`, search `hold`. Three runs from 2026-09-30 recorded no metrics.

**Labels:**
- **MEASURED on this Mac.** Phone-side exposure / ISP time is not visible to the Mac. "capture → host" uses the stream's own timestamps, so it is **not** photon → host.
- Tracker states are what the tracker reported. **There is no ground truth** in these sessions, so lock and pointing values are not truth-verified.

| Quantity | Measured range over the sessions with metrics | Notes |
|---|---|---|
| Camera frame rate | 24.8–30.2 fps (median of sessions ≈ 30.0) | Requested 1920 × 1080 @ 30 |
| Frames dropped by the host | 7–49 % of camera frames (e.g. 816 / 1,670 = 49 %; 104 / 888 = 12 %) | The host processes the newest frame and drops the backlog |
| Backend (processing loop) rate | **14.6–27.9 fps; below 20 fps in 3 of 11 sessions** (14.6, 15.4, 18.8; a fourth at 20.0) | PS-20 threshold 20 FPS: **not met on the rig in those sessions** |
| Capture → host latency | Median 109–126 ms; p95 125–141 ms | scrcpy path |
| Host detection time | p50 1.4–14.3 ms; p95 7.0–17.7 ms | |
| Command latency (frame → command sent) | p50 129–140 ms; p95 153–174 ms | |
| Serial round trip (host → ESP32 → reply) | p50 21–63 ms; p95 63–189 ms; max 294 ms | |
| Detection rate (tracker-reported) | 59–97 % in sessions with a beacon in view; 0 % in two short sessions | No ground truth |
| Time in TRACK (tracker-reported lock) | **0–2 % of frames** | e.g. 2026-10-04 00:40: 97 % detected, but ACQUIRE 3,087 frames, TRACK 105, REACQUIRE 862 |
| Serial fault handling | 1 real fault: `BOTH 110 101: TimeoutError: cardboard ESP32 response timed out` → **SAFE_STOP** (servos held), 2026-10-04 00:34 | Behaved as designed; it is not a substitute for the T1 test |
| Session ends | 4 sessions ended "camera stopped delivering frames" (phone stream ended); 2 ended by operator E-STOP (2026-09-30) | |

**Earlier MEASURED values** (2026-09-30, `config/profiles/cardboard.json`, `cardboard_calibrate.py`):
- **Tilt:** gain 0.8757; backlash 2.08 servo °; pointing RMS 1.47 → **0.78°** after calibration (against the accelerometer).
- **Pan:** 0.94° RMS uncompensated. The pan calibration was not applied: the image-based measurement was inconsistent.

## 4. Not measured (needed for the model; §5 of `docs/PHASE6_HARDWARE_MODEL_CALIBRATION.md`)

| Quantity | Needed test |
|---|---|
| Photon → host latency | H5 / T4 |
| Servo response latency, rise, overshoot, settle time | H8 / T3 |
| Actual slew rate and acceleration per axis | H8 / H9 / T3 |
| Backlash on pan; backlash on tilt re-verified | H9 / T5 |
| Pointing error against independent truth | H7 / H9 |
| Truth-verified lock retention | H7 / T3 |
| Beacon brightness and background noise | H6 |
| Supply under load and common ground | H0 / H1 |
| The 3D-printed gimbal | H10 / H5-HIL |

## 5. What the operator sessions already show (MEASURED facts, no causal claim)

- **The camera side meets 30 fps.** The host processing loop on this Mac **fell below 20 fps in 3 of 11 sessions**, so PS-20 is not shown on the real rig.
- **Loop latency** before the servo moves is ≈ 130–140 ms (command latency p50), plus the servo's own response (not measured).
- **The rig's tracker rarely reaches TRACK** (≤ 2 % of frames) even with the beacon detected in 97 % of frames. The cause is **not established**: the sessions have no ground truth.

  Candidate contributors, each to be tested:
  - the whole-degree cardboard firmware;
  - the 2.08° tilt backlash;
  - the measured latency;
  - the hardware runtime not using the promoted hold / PTOS hooks.

  This is the first thing H7 / H8 must explain.

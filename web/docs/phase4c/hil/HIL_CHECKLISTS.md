# Phase 4C, Phase 8: HIL checklists H0–H6 (PREPARATION ONLY)

**Date:** 2026-10-02.

**Status: nothing in this file has been run on hardware.**
- No ESP32, servo, phone or serial port was connected or contacted while preparing it.
- No firmware was flashed.
- No CAD, live deployment, production frontend or sealed recording (real_0009–0011) was touched.
- Every number under "Pass / fail" was fixed on 2026-10-02, **before any hardware run**.
- The only results recorded here are **synthetic self-checks** (`selfchecks/`). They show that the analysis code works. They are **not hardware evidence**.

**Basis:**
- `hardware-tests/README.md` (T1–T6, evidence levels, H0);
- `docs/phase3/HIL_CHECKLIST.md` (links 1–14 and their pre-registered criteria);
- `docs/PHASE4C_WORKITEM_MAP.md` §4 (the H0–H6 → script map);
- `docs/GROUND_TRUTH_BENCHMARK_DESIGN.md` (GT-0 … GT-3);
- `docs/phase4a/GT0_PROTOCOL.md`;
- the rig backend `OPTITRACK-REAL-CAMERA-IMPL/software/`, read only and unchanged.

The suffix "-HIL" keeps these IDs apart from experiments H1 / H2.

## 0. Common rules for every H-test

### Evidence levels

These are the levels from `docs/phase3/HIL_CHECKLIST.md`, unchanged.

| Level | Meaning |
|---|---|
| **MOCK** | Software stand-in only |
| **SIMULATED** | Simulation engine |
| **PARTIAL HARDWARE** | Real device, without a controlled protocol or independent truth |
| **FULLY VERIFIED HARDWARE** | Real device, the protocol below, independent truth, repeated, evidence file named |

- A lower level is never reported as a higher one.
- A self-check (synthetic) result is never reported as a hardware result.

### Who does what

| Action | Who |
|---|---|
| Anything that opens a serial port, moves a servo or flashes firmware | **The user (operator), in person, at the E-STOP / supply switch.** Never an agent. |
| Flashing any firmware | **BLOCKED** until the user gives explicit permission for that flash. Not by any script here. |
| Analysis of recorded files (`analyze`, `truth`, `score`, `check`, `h2`…`h5`) | Anyone; no device is opened |

### Paths

```
REPO = /Users/garvchanana/SIH-Optical-Tracking-Phase1/DARKHORSE-TIER1-IMPL/optitrack-web-PHASE4C-20261002
SW   = /Users/garvchanana/SIH-Optical-Tracking-Phase1/OPTITRACK-REAL-CAMERA-IMPL/software    (rig backend; read only)
PY   = $SW/.venv/bin/python                                                              (OpenCV 5.0.0 with aruco)
EVID = $REPO/docs/phase4c/hil/evidence/<H-id>/<YYYYMMDD-HHMM>/                           (one folder per session)
```

- The rig tools write their run folders to `$SW/runs/phone-*` (existing behaviour).
- Create the folder first: `mkdir -p $EVID/<sub>` before any command writes into `$EVID/<sub>/…`. The recorders do not create folders.
- After each run, **copy** the run folder into `EVID`, then write the verdict JSON there.
- Never edit a run folder after the verdict has been written.

### Port

```
ls /dev/cu.usbserial* /dev/cu.SLAB* /dev/cu.wch*    # before and after plugging the ESP32; the new one is <PORT>
```

### Session record

Every session folder `EVID` holds `session.json`:

```json
{"operator": "...", "date_local": "...", "rig": "cardboard | codex3d", "phone": "...",
 "firmware_banner": "...", "h0_result": "<path to h0_result.json>", "comments": "..."}
```

### Pre-registration fingerprint

- `selfchecks/SHA256SUMS.txt` holds the SHA-256 of every analysis script on 2026-10-02.
- If a script changes after that date, its verdicts are no longer pre-registered. The change must be stated next to every result it produced.

### Rig differences that matter to every test

| | Cardboard rig (now) | 3D-printed gimbal (being built) |
|---|---|---|
| `--protocol` | `cardboard` (text `BOTH p t`, whole servo degrees, 70–110) | `codex` (CRC-framed `MOVE`, centidegrees) |
| `--profile` | `cardboard` (MEASURED 2026-09-30: tilt gain 0.8757, backlash 2.08; pan not applied) | `codex3d` (does not exist yet; made in H5) |
| Port open | **Resets the board, which moves both servos to HOME (90/90)** | Boots DISABLED, no auto-HOME |
| Firmware hold | Holds on its 500 ms timeout | Watchdog 500 ms: holds the last setpoint, invalidates the session |
| E-STOP | Latched (runs `034137`, `035811`); PWM state after E-STOP not recorded | `X`: pulses off, latched. **The tilt payload can drop: support it.** |
| Firmware flashing needed | No (the test firmware is already on the board) | **Yes, unless the board already reports the Codex banner → BLOCKED** |

---

## H0 — Servo identity and power

**Purpose:** settle which servo is on each axis, and whether the supply can drive both.
- The Phase 3 request names **MG996R**. The earlier evidence records **MG995 on tilt** and **USB-powered servos** (`docs/HIL_CHAIN_AUDIT.md` link 8).
- The tilt calibration (gain 0.876, backlash 2.081 servo °) belongs to the servo it was measured on.

**Script:** `hardware-tests/h0_servo_power.py` (new).
- It records the operator's readings and checks them against declared limits.
- It **cannot move anything**: no serial import, no port. It exits with code 2 on any of `--port move jog sweep goto arm enable track home`.

### Setup

1. **Rig unpowered.** Remove the phone and laser payload for the stall step (step 7).
2. **Meter.** Either:
   - a USB power meter with max/min hold, in the servo supply lead; or
   - a multimeter: current (10 A range) in series in the servo **+** lead, and a second meter (or the same one, between runs) for voltage at the servo connector.
   - A bench-supply display counts only if it shows peak current.
3. **Supply.** Record kind, rated voltage and rated current, and the current limit if it is a bench supply.
   - The firmware README and `HARDWARE_BRINGUP.md` require 5–6 V, ≥ 3 A (5 A recommended), **never** USB or an ESP32 pin.

### Inputs (operator)

| # | Step | Entry in `h0.json` |
|---|---|---|
| 1 | `python3 hardware-tests/h0_servo_power.py template $EVID/h0.json` | blank form |
| 2 | Photograph each servo label: full label, legible, in focus. Save as `$EVID/h0_pan_label.jpg` and `$EVID/h0_tilt_label.jpg`. | `servos.<axis>.label_photo`, `label_part_number`, `label_text_verbatim` |
| 3 | State whether either servo was swapped since 2026-09-30 | `swapped_since_2026_09_30` (true / false) |
| 4 | Check the wiring: servo-supply − joined to ESP32 GND; capacitor across the servo supply, if any | `wiring.common_ground`, `wiring.capacitor_uF` |
| 5 | Power on, PWM on, holding still. Read the voltage at the servo connector and the current. | `readings.v_idle_v`, `readings.i_idle_a` |
| 6 | **Load.** Move each axis with the **existing** rig tool (table below), meter in circuit. Record the lowest voltage, and the peak current during that axis's moves **minus** `i_idle_a`. | `readings.v_load_min_v`, `readings.<axis>.i_peak_a`, `stall_method = "peak_on_step"` |
| 7 | **Optional true stall.** Only on a current-limited bench supply (limit = declared stall + 0.5 A), payload removed, horn blocked against a **rigid stop, not a hand**, ≤ 2 s, one attempt per axis. Never on USB power. | `readings.<axis>.i_peak_a`, `stall_method = "blocked_stall"` |
| 8 | Did the ESP32 reset (boot banner, port drop) during step 6 or 7? Any jitter at rest? | `observations.*` |
| 9 | Name the datasheet you checked. If its limits differ from the declared ones, enter them. | `datasheet.source`, `datasheet.override_limits` |

**Load tools for step 6** (real motion; operator at the supply switch; existing tools, unchanged):

| Rig | Command (run in `$SW`) | Motion |
|---|---|---|
| Cardboard | `$PY pan_range_test.py --port <PORT> --profile cardboard --axis pan`, then `--axis tilt` | 0 → ±20° in 5° steps, ~1 s hold each, ends centred and holding. Needs the phone camera; without it, it prints "nothing was moved". Opening the port resets the board and HOMEs it (90/90). |
| 3D gimbal (Codex) | `$PY servo_setup.py --port <PORT> jog` (keys `+` / `-`, 1° steps inside the ±10° default limits), or from `SOFTWARE-CODEX/ESP32-Control`: `PYTHONPATH=python $PY -m sih_control.bench --port <PORT> test-pan --degrees 5 --rate 2` (and `test-tilt`) | Slewed at ≤ 10 °/s and ends in STOP (hold). **Needs the Codex firmware on the board → see H5 blocker.** |

### Measured outputs

`h0_result.json` contains:
- the verdict, the criteria table, and any failed or missing entries;
- the SHA-256 of each label photo;
- the common voltage range, the stall demand versus the supply rating, and the limits used with their source;
- flags (calibration status, evidence cap).

### Pass / fail (pre-registered 2026-10-02; also in the script header)

**Declared limits.** These are DECLARED, from the TowerPro product pages (towerpro.com.tw) as listed on 2026-10-02, and not verified against the purchased parts:

| Part | Operating voltage | Stall current |
|---|---|---|
| MG996R | 4.8–6.6 V | 2.5 A |
| MG995 | 4.8–6.6 V | 1.2 A |

Sellers' sheets differ (for example 4.8–7.2 V, or an MG995 stall of 1.0–1.4 A). The datasheet the operator names, with its values in `override_limits`, takes precedence.

| ID | Criterion |
|---|---|
| I1 | Non-empty label photo for each axis |
| I2 | Each part number is in the declared table (or overridden) |
| S1 | Supply is a bench supply, BEC, battery or USB *charger*; **not** the laptop USB port or an ESP32 pin |
| S2 | Supply rated current ≥ Σ over both axes of max(declared stall, measured peak). Examples: 2 × MG996R → 5.0 A; MG996R + MG995 → 3.7 A. |
| S3 | Common ground present |
| V1 | Idle voltage inside the common operating range (4.8–6.6 V by default) |
| V2 | Lowest voltage under load ≥ 4.8 V |
| V3 | Sag (idle − lowest under load) ≤ 0.5 V |
| C1 | Each measured peak ≤ 1.25 × declared stall. A higher value means the label or the part is suspect. |
| O1 | No ESP32 reset during the load steps |

**Verdict:**
- **PASS** = all met.
- **FAIL** = any not met.
- **INCOMPLETE** = a required entry is missing. A meter without peak hold leaves `i_peak_a` empty, which gives INCOMPLETE.

**Consequences, fixed now:**
- A FAIL on **any S or V criterion** caps every motion result on that rig (H1, H2, H4, H5) at **PARTIAL HARDWARE**. The flag `evidence_cap` says so.
- If the tilt label is not MG995, or `swapped_since_2026_09_30` is not `false`:
  - the Phase 3 tilt calibration becomes **NOT VERIFIED** until H4's T5 sweep is repeated;
  - the cardboard profile's gain and backlash stay in use until then, labelled NOT VERIFIED.

**Prediction, not a result.** If the cardboard rig is still powered from the laptop USB port, H0 will FAIL on S1 and S2. Every cardboard motion result is then PARTIAL HARDWARE at most. A separate 5–6 V, ≥ 3.7 A supply removes the cap.

### Evidence

| File | Format |
|---|---|
| `$EVID/h0.json` | Operator input (template above) |
| `$EVID/h0_pan_label.jpg`, `$EVID/h0_tilt_label.jpg` | Label photos (SHA-256 recorded in the result) |
| optional `meter_photos` | Meter photos |
| `$EVID/h0_result.json` | Output of `check` |

(`$EVID` = `docs/phase4c/hil/evidence/H0/<YYYYMMDD-HHMM>/`.)

### Exact commands

```sh
cd $REPO
python3 hardware-tests/h0_servo_power.py template $EVID/h0.json
# ... fill in h0.json, put the photos next to it ...
python3 hardware-tests/h0_servo_power.py check $EVID/h0.json --out $EVID/h0_result.json
```

### Blockers

- **Cardboard rig:** none beyond the operator and a meter with peak hold.
- **3D gimbal:**
  - steps 2–4 can be done unpowered;
  - steps 5–8 need the Codex firmware on its ESP32, which is **BLOCKED** pending explicit flashing permission (H5 step 2).

### Self-check (synthetic records only)

`selfchecks/h0_servo_power.selfcheck.txt`: **8/8.**
- A good bench supply gives PASS.
- USB port + MG995 tilt + 4.5 V under load gives FAIL on S1, S2 and V2, with the cap applied and the calibration kept.
- A missing reading gives INCOMPLETE.
- C1, I1, V1 and V3 each fail when they should.
- `--port` is refused with exit 2.
- No serial module is imported.

---

## H1-HIL — Serial-fault safety (T1: `hardware-tests/t1_serial_fault.py`, criteria C1–C4)

**HIL links:** 6 and 10.

**Level today:** PARTIAL HARDWARE.
- Commands are acknowledged on the real board.
- Serial-fault SAFE_STOP has been shown on the **MOCK** only.
- The real session `phone-20260930-123928` analysed to `NO_FAULT_OBSERVED` (correct: there was no fault in it).

**Fix made in Phase 8.**
- T1's wire check only recognised the cardboard text command `BOTH` (and the words `MOVE` / `M` as a first token).
- A Codex frame is one comma-separated word (`@1,sid,seq,MOVE,pan_cd,tilt_cd*CRC`), so a Codex motion command after the fault would **not** have been counted. C2 would then have rested on telemetry alone.
- T1 now also matches `,MOVE,`. Its self-check has a fifth case (a Codex MOVE after the fault gives FAIL) and passes 5/5 (`selfchecks/t1_serial_fault.selfcheck.txt`).
- This matters only for the Codex gimbal (H5). Cardboard runs are unaffected.

### Setup

- The H0 result exists for this rig (`$EVID/../H0/...`).
- The gimbal is clear of obstacles. The operator stands at the E-STOP and the servo supply switch.
- **Fault point, pre-registered: the Mac-side (upstream) cable of a self-powered USB hub between the Mac and the ESP32.**
  - The ESP32 (and any servo powered from it) stays powered; only the data link is lost. Only then can C4 (hold, no droop) pass.
  - **Why not the ESP32's own cable:** if that cable powers the ESP32, unplugging it removes PWM, so the servos go limp. On the cardboard firmware, re-plugging then reboots the board, which **HOMEs to 90/90**. That is motion caused by the firmware boot, not by the host.
  - A run with the ESP32's own cable as the fault point is recorded as a **power-architecture observation** (`fault_point: "esp32_usb_cable"`). It is never counted as a C4 PASS.
- Laser or screen beacon (green) placed so the gimbal tracks gently inside ±15°.

### Inputs

- One rig run per repetition, 90 s, started in TRACK.
- The fault at t ≈ 30 s. Re-plug after 10 s.
- `notes.json` (operator), with the T1 fields plus `fault_point`:

```json
{"servo_pan": "...", "servo_tilt": "...", "supply": "...", "fault_point": "hub_upstream_cable | esp32_usb_cable",
 "held_after_unplug": true, "droop_observed": false, "motion_after_replug": false, "comments": "..."}
```

### Exact commands

**Cardboard rig.** Real motion; nothing is flashed.

```sh
python3 $REPO/hardware-tests/t1_serial_fault.py procedure        # prints the steps below
cd $SW
$PY demo_phone.py --mode real --protocol cardboard --port <PORT> --profile cardboard \
    --camera phone --size 1280x720 --duration 90 --no-display --track
#   t ≈ 30 s: unplug the hub's upstream cable; t ≈ 40 s: re-plug; let the run end; fill notes.json
cp -R $SW/runs/phone-<STAMP> $EVID/run<N>/
python3 $REPO/hardware-tests/t1_serial_fault.py analyze $EVID/run<N> --notes $EVID/run<N>/notes.json > $EVID/run<N>/t1_result.json
```

**3D gimbal.** Same, with `--protocol codex --profile codex3d`. **BLOCKED** by H5 (firmware and profile).

### Measured outputs

`t1_result.json`:
- `fault_frame`, `fault_t`, `fault_note`;
- `last_ack_before_fault_t`, `fault_minus_last_ack_ms`;
- `tx_motion_lines_after_fault`, `command_frames_after_fault`;
- criteria C1–C4 and the verdict.

### Pass / fail

The criteria are pre-registered in the T1 header and unchanged:

| ID | Criterion |
|---|---|
| C1 | The first frame with `link_ok = 0` is SAFE_STOP (event or state), i.e. within one control period |
| C2 | No motion command after that frame: no `BOTH` / `MOVE` TX line in `serial_wire.log`, and no `t_command` |
| C3 | SAFE_STOP persists to the end of the run (no automatic resume after the re-plug) |
| C4 | Operator: held, no droop, no motion after the re-plug, **with `fault_point = hub_upstream_cable`** |

**H1-HIL PASS** = 3 runs, each with T1 verdict `PASS` and `fault_point = hub_upstream_cable`.
- Any run that FAILs fails H1.
- `NO_FAULT_OBSERVED` or `INCOMPLETE` runs do not count, and are repeated.
- If H0 has an S / V failure, the PASS is reported as PARTIAL HARDWARE.

### Evidence

| File | Format |
|---|---|
| `$EVID/run<N>/` | Copy of the run folder: `telemetry.csv` (CSV), `serial_wire.log` (text, `t_monotonic > / < line`), `run.json`, `config_used.json`, `annotated.mp4` |
| `$EVID/run<N>/notes.json` | Operator notes (JSON) |
| `$EVID/run<N>/t1_result.json` | T1 output (JSON) |
| optional `$EVID/run<N>/rig_video.mp4` | Phone or camera video of the gimbal through the unplug |

### What differs from the mock

- On the mock, "unplug" was a software link failure.
- On real hardware, the outcome also depends on:
  - USB re-enumeration;
  - whether the ESP32 stays powered (fault point above);
  - the firmware's own hold (cardboard: hold on its 500 ms timeout; Codex: watchdog 500 ms, then hold and session invalidated);
  - the servos' behaviour without new commands.
- C4 is the only criterion that sees the physical gimbal.

### Blockers

- **Cardboard:** none; needs the operator and a self-powered USB hub.
- **Codex:** BLOCKED by H5 (firmware flashing permission and the `codex3d` profile).

---

## H2-HIL — Real web → ESP32 control (T2: `hardware-tests/t2_web_gimbal.py`, criteria W0–W4)

**HIL link:** 11.

**Level today:** **MOCK** for control. `docs/phase4a/hardware/t2-mock/t2_result.json`:
- W1–W4 met; W0 not met → `MOCK_PASS`;
- against `demo_phone.py --mode mock --camera synthetic`.

**PARTIAL HARDWARE** for status only: on the real rig, `/status` reported REAL_HARDWARE / REAL_ESP32 / PHONE_SCRCPY.

### Two parts

| Part | What | Analysed by |
|---|---|---|
| **H2a** | T2 drives the local web bridge exactly as the Gimbal tab does: GET `/status` at ~5 Hz, POST `/action`. Scripted, repeatable timings. | T2 + `hil_verdict.py h2` (wire cross-check, new) |
| **H2b** | The real **Gimbal (ESP32)** tab of the dashboard in a browser: TRACK, close the tab, reopen, E-STOP | `hil_verdict.py h2b` (new); windows from the run's own `operator_log.json` |

### What differs on real servos (the reason a MOCK_PASS is not evidence)

1. **W0 becomes real.**
   - `/status` must report `actuator: REAL_ESP32` and `run.real: true`, and `run.json` must say `kind: REAL_HARDWARE`.
   - Otherwise both scripts label the result MOCK.
2. **W1, W3 and W4 in T2 check host-side numbers** (`pan_command` / `tilt_command` in `/status`). They do not check what reached the servos.
   - On the rig, `hil_verdict.py` therefore re-checks the same windows on **`serial_wire.log`**: the bytes actually written to the ESP32.
   - It flags any `BOTH` / Codex `MOVE` that differs by > 0.5° from the last one sent before the window.
   - The operator separately confirms what the gimbal physically did (P1–P4).
3. **Boot motion before PREVIEW (cardboard).** Opening the port resets the board, which HOMEs to 90/90.
   - This happens before the console prints `link … key …`, and before T2's first poll.
   - It is firmware behaviour, not a W1 violation. P1 asks about motion **after** the link was printed.
4. **Motion only when there is something to track, and no search sweep.**
   - Run with a slowly moving screen beacon (linear, 60 px/s) and `--search hold`.
   - Then TRACKING really moves the servos, so W3 / W4 (commands frozen while the beacon keeps moving) are discriminating.
   - The default Dark-Horse spiral search would sweep the real gimbal whenever the beacon is lost.
5. **E-STOP physics.**
   - Codex `X` cuts the pulses (latched). **The tilt payload can drop: support it before pressing E-STOP** (P4, Codex only).
   - The cardboard firmware's ESTOP latched in runs `034137` / `035811`. Its PWM state afterwards is not recorded, so the operator records it (`comments`).
6. **Timing.**
   - Real replies take 22 ms (no motion) to 190 ms (3°) on the cardboard board, so phase changes lag the mock.
   - W2 / W4 keep their 1.0 s limits.
   - Page loss → HOLD needs `--web --no-display` (`WEB_IDLE_HOLD_S = 3 s`).

### Setup

- H0 done. Operator at the E-STOP.
- Screen beacon (`hardware-tests/screen_beacon.html`): trajectory **linear**, speed **60 px/s**, colour **green**, blinks none.
- The gimbal points at the monitor so the beacon stays within ±15°.

### Inputs and exact commands

**H2a (scripted, 3 runs).**

```sh
cd $SW
$PY demo_phone.py --mode real --protocol cardboard --port <PORT> --profile cardboard --camera phone \
    --size 1280x720 --web --no-display --duration 120 --search hold        # prints: link <URL>  key <KEY>
# START the beacon page, then, in a second terminal:
python3 $REPO/hardware-tests/t2_web_gimbal.py run --url <URL> --key <KEY> --out $EVID/h2a-run<N>
# after demo_phone exits:
cp -R $SW/runs/phone-<STAMP> $EVID/h2a-run<N>/rig/
#   operator fills $EVID/h2a-run<N>/notes.json (below)
python3 $REPO/hardware-tests/hil_verdict.py h2 $EVID/h2a-run<N> $EVID/h2a-run<N>/rig --notes $EVID/h2a-run<N>/notes.json \
    > $EVID/h2a-run<N>/h2_result.json
```

**H2b (browser, 1 run).**

1. Same `demo_phone.py` command.
2. In the dashboard's **Gimbal (ESP32)** tab (deployed site or localhost), paste the link and key. PREVIEW appears.
3. Wait 5 s. Press **TRACK** and let it track 10 s.
4. **Close the browser tab.** Wait 6 s. Reopen the tab: it must show HOLDING.
5. Press TRACK again, wait 5 s. Support the payload (Codex), press **E-STOP**, wait 5 s.
6. Stop the rig (`q` / end of duration). Screen-record the browser throughout.

```sh
cp -R $SW/runs/phone-<STAMP> $EVID/h2b/rig/
python3 $REPO/hardware-tests/hil_verdict.py h2b $EVID/h2b/rig --notes $EVID/h2b/notes.json > $EVID/h2b/h2b_result.json
```

**`notes.json` (operator, both parts).**

```json
{"moved_before_track": false, "held_after_page_close": true, "droop_observed": false, "stopped_on_estop": true,
 "payload_supported_for_estop": true, "comments": "PWM state after E-STOP (cardboard): ..."}
```

**3D gimbal:** the same commands with `--protocol codex --profile codex3d`. **BLOCKED** by H5.

### Measured outputs

| Output | Contents |
|---|---|
| `t2_trace.json` | Every poll: phase, actuator, real, pan/tilt command, state, link_ok, estop |
| `t2_result.json` | W0–W4 |
| `h2_result.json` / `h2b_result.json` | Wire-window criteria, the offending wire lines if any, operator criteria, verdict |

### Pass / fail (pre-registered)

**From T2, unchanged:**

| ID | Criterion |
|---|---|
| W0 | REAL_ESP32 and `run.real` |
| W1 | No motion in PREVIEW (5 s) |
| W2 | TRACKING ≤ 1.0 s after TRACK |
| W3 | Page polling stops 5 s → HOLDING on resume, commands moved ≤ 0.5° |
| W4 | ESTOP ≤ 1.0 s, then commands constant 3 s |

**New wire / operator criteria (`hil_verdict.py`). "No motion on the wire" means no `BOTH` / `MOVE` differing by more than 0.5° on either axis from the last one sent before the window:**

| ID | Window or check |
|---|---|
| W1w | No motion on the wire from the first PREVIEW poll to TRACK |
| W3w | No motion on the wire from (last TRACKING poll + 3.0 s + 0.5 s) to the second TRACK |
| W4w | No motion on the wire from (ESTOP + 1.0 s) to the end of the trace |
| H2b B0 | `run.json` kind = REAL_HARDWARE |
| H2b B1 | TRACK, web-idle HOLD and E-STOP all occurred (`operator_log.json`) |
| H2b B2 | No motion on the wire from (each HOLD + 0.5 s) to the next TRACK / E-STOP |
| H2b B3 | No motion on the wire from (E-STOP + 1.0 s) to the end |
| P1–P3 | Operator: no motion before TRACK; held on page close without droop; stopped on E-STOP |
| P4 | Operator, Codex only: payload supported before E-STOP |

**H2-HIL PASS:**
- all 3 H2a runs give `PASS` (T2 verdict `PASS`, W1w / W3w / W4w and P1–P3 met);
- the H2b run gives `PASS`.

Capped at PARTIAL HARDWARE by an H0 S / V failure.

### Evidence

`$EVID = docs/phase4c/hil/evidence/H2/<session>/`:
- `h2a-run<N>/{t2_trace.json, t2_result.json, notes.json, h2_result.json, rig/…}`;
- `h2b/{notes.json, h2b_result.json, browser_recording.mov, rig/…}`;
- `rig/` = the run folder: `serial_wire.log`, `operator_log.json`, `telemetry.csv`, `run.json`.

### Blockers

- **Cardboard:** none (operator; the dashboard reachable from the Mac).
- **Codex:** BLOCKED by H5.

### Self-check (synthetic)

`selfchecks/hil_verdict.selfcheck.txt`:
- clean synthetic wire log → PASS;
- motion inside each of the preview / page-gone / after-E-STOP windows → caught;
- Codex MOVE parsed, and P4 required for Codex;
- H2b: clean → PASS, motion after E-STOP → FAIL, non-REAL run → MOCK.

---

## H3-HIL — Phone → host latency (T4: `hardware-tests/t4_photon_host_latency.py`; GT-2)

**HIL links:** 1 and 13.

**Level today:**
- **PARTIAL** for latency: capture → host 111.6–118.2 ms median, using the device-clock mapping (±12–13.5 ms).
- **FULLY VERIFIED HARDWARE** for frame rate and drops (link 1), which are not re-tested here.

**Measurand.** Photon → host = host arrival time (`time.monotonic`) of the camera frame showing counter *k*, minus the display time of *k*.
- The display time comes from the page's `performance.timeOrigin + rAF`. Both clocks belong to **this Mac**.
- Display scan-out and panel response (~1 refresh, ≤ 16.7 ms at 60 Hz) are **included**, and cannot be removed with this setup. They are reported as part of the number.

### Setup

1. `python3 hardware-tests/hwlib.py markers` (once).
2. Open `hardware-tests/screen_beacon.html` on a monitor of **this Mac**. Set: trajectory static, beacon off or on (either), blinks none.
   - The monitor refresh rate is recorded in `session.json`.
3. Phone on a tripod (or the gimbal, unpowered or in PREVIEW), filming the monitor.
   - **All 4 markers and the counter strip** are in view. The screen fills ≤ 70 % of the frame width.
   - Exposure, focus and white balance locked; stabilisation off.
4. **No servo motion and no ESP32** are needed. H3 can run before H0.

### Inputs

3 recordings × 60 s, each with its own page log.

### Exact commands

```sh
cd $REPO
# START the page (full screen), then:
python3 hardware-tests/t4_photon_host_latency.py record $EVID/rec<N> --seconds 60 --source phone --size 1280x720
#   (wraps $SW/camera_diagnostic.py --record: FFV1 .mkv + .mkv.timestamps.json; plus rec<N>.sync.json clock pairs)
# Esc on the page, "download log" -> save as $EVID/rec<N>.page.json
python3 hardware-tests/t4_photon_host_latency.py analyze $EVID/rec<N> $EVID/rec<N>.page.json > $EVID/rec<N>.t4.json
# after 3 runs:
python3 hardware-tests/hil_verdict.py h3 $EVID/rec1.t4.json $EVID/rec2.t4.json $EVID/rec3.t4.json > $EVID/h3_result.json
```

### Measured outputs

- **Per run:** median / P95 / P99 / max of
  - host-arrival latency;
  - device-capture (mapped) latency;
  - decoded fraction, counter monotonicity, sync drift.
- **Over runs:** median of the run medians; the largest P95.

### Pass / fail (pre-registered; PASS means *measured validly*, not *fast*)

| ID | Criterion |
|---|---|
| R1 | Every run is valid: decoded counter on ≥ 90 % of frames (T4 `valid`), clock-sync drift < 2 ms, counter monotonic, ≥ 1500 decoded frames |
| R2 | ≥ 3 runs |
| R3 | The run medians (host arrival) span ≤ 10 ms |

**Consequence.** The measured median replaces the ASSUMED `camera.arrival_to_exposure_s = 0.060` **only by a later, explicit config change by the user** (not here).
- Aim-ahead stays off until H4's photon → motion is also measured (`docs/phase3/HIL_CHECKLIST.md` rule).

### Evidence

`$EVID = docs/phase4c/hil/evidence/H3/<session>/`:
- `rec<N>.mkv` (FFV1), `rec<N>.mkv.timestamps.json`, `rec<N>.sync.json`;
- `rec<N>.page.json` (beacon log), `rec<N>.t4.json`;
- `h3_result.json`.

### Blockers

None. It needs only the phone and a monitor, and no device other than the phone is connected.

### Self-checks (synthetic)

- `selfchecks/t4_photon_host_latency.selfcheck.txt`: recovered 120.0 ms (truth 120) and 10.0 ms (truth 10).
- `selfchecks/hil_verdict.selfcheck.txt`, H3 block:
  - 3 runs within 10 ms → PASS;
  - a 13 ms spread → R3 fail;
  - 2 runs → FAIL.

---

## H4-HIL — Closed-loop pointing (T3 `t3_closed_loop.py` + T5 `t5_pointing_error.py`; GT-3)

**HIL links:** 4, 5, 8, 9, 12 and 13.

**Level today:**
- **Link 9 (closed loop): PARTIAL HARDWARE.** One 482 s session, 76 % at the end stops, median 4.58°, 1 lock, no truth.
- **Link 8 (open loop): PARTIAL HARDWARE.** Tilt 0.781–0.782° RMS compensated (2 runs); pan 0.68–0.94° uncompensated.
- **Link 13 (photon → motion): UNVERIFIED.**

**Truth.** Truth is independent of OptiTrack:
- ArUco homography of the 4 screen markers + frame counter + page log → where the beacon really is in each camera frame;
- **pointing error = truth − image centre** (the aim point; the cardboard profile has none set).

### Setup

1. **H0 done.** If H0 flagged the tilt calibration NOT VERIFIED, T5 below is what re-verifies it.
2. **Screen beacon** on a monitor of this Mac: colour **green**, beacon 10 px.
   - If the rig's detector does not detect it in PREVIEW (`laser_x` empty), raise the beacon px to 20–30 or the monitor brightness, and record it.
   - Never change the detector config.
3. **Measure:**
   - pitch `P` = monitor width (mm) / horizontal resolution (device px);
   - distance `D` = phone lens → screen (mm).
4. **Aim the rest pose at the screen centre.** All 4 markers must stay in view over T5's ±10° and over every T3 run. The screen should fill ≤ 50 % of the frame width at rest.
5. **Page settings, decided now (see the table below for the formulas and an example):**
   - **step size:** the page alternates the beacon between `cx ± s`, so one step is `Δ = 2·atan(s·P/D)`. Run two sizes: **Δ = 5° → s = D·tan(2.5°)/P**, and **Δ = 10° → s = D·tan(5°)/P**.
   - **linear:** 60 px/s. Angular rate = 60·P/D·57.3 °/s; it must be ≤ 5 °/s (the PS default maximum).
   - **static:** blinks **scripted** (2-frame, 3-frame and 1 s outages every 600 frames).
6. **Tracker settings:** `--tracker darkhorse --search hold`.
   - With `hold`, the gimbal holds during outages instead of sweeping the real rig, so outages test reacquisition alone.
   - The default `spiral` search is a separate, later experiment.
7. **Pixel scale:** 18.952 px per real ° at 1280×720 (MEASURED, cardboard). Any other resolution needs a re-measured scale (link 12).

**Example for step 5** (D = 600 mm, P = 0.2331 mm/px):

| Setting | Value |
|---|---|
| s for Δ = 5° | 112 px |
| s for Δ = 10° | 225 px |
| Linear rate at 60 px/s | 1.3 °/s |

### Inputs (runs)

| Block | Runs | Each |
|---|---|---|
| T5 open loop | 2 independent sweeps (page restarted, rig re-homed) | Grid −10, −5, 0, 5, 10 on each axis, 6 s per pose, page static |
| T3 static | 3 | 40 s, scripted blinks |
| T3 step Δ = 5° | 3 | 40 s (≈ 9 steps) |
| T3 step Δ = 10° | 3 | 40 s |
| T3 linear | 3 | 40 s, 60 px/s |

### Exact commands

All runs are **real servo motion** with the operator at the E-STOP. Nothing is flashed.

```sh
cd $REPO
# ---- T5, sweep A (then B): page static, START it first
python3 hardware-tests/t5_pointing_error.py sweep --port <PORT> --grid -10,-5,0,5,10 --seconds 6 \
    --protocol cardboard --profile cardboard > $EVID/t5A.sweep.json      # one rig_run per pose (--start-pose)
# page: Esc, download log -> $EVID/t5A.page.json; copy every run_dir listed in t5A.sweep.json to $EVID/t5A/
python3 hardware-tests/t5_pointing_error.py analyze $EVID/t5A/phone-* --page $EVID/t5A.page.json \
    --pitch-mm <P> --distance-mm <D> > $EVID/t5A.json

# ---- T3, each run <R> (static / step5 / step10 / linear, x3): set the page, START it, then
python3 hardware-tests/hil_verdict.py sync $EVID/<R>.sync.json before
python3 hardware-tests/rig_run.py --mode real --protocol cardboard --port <PORT> --profile cardboard \
    --camera phone --size 1280x720 --duration 40 --no-display --track --tracker darkhorse --search hold
python3 hardware-tests/hil_verdict.py sync $EVID/<R>.sync.json after        # prints the clock drift (ms)
# page: Esc, download log -> $EVID/<R>.page.json;  cp -R $SW/runs/phone-<STAMP> $EVID/<R>
python3 hardware-tests/t3_closed_loop.py analyze $EVID/<R> $EVID/<R>.page.json --px-per-deg 18.952 \
    --sync $EVID/<R>.sync.json > $EVID/<R>/t3_result.json
python3 hardware-tests/h6_beacon_truth.py truth $EVID/<R>/annotated.mp4 $EVID/<R>.page.json --out $EVID/<R>/h6_truth.json
python3 hardware-tests/hil_verdict.py shape $EVID/<R> $EVID/<R>.page.json --px-per-deg 18.952 > $EVID/<R>/h4_shape.json   # step runs only

# ---- verdict
python3 hardware-tests/hil_verdict.py h4 --t3 $EVID/*/t3_result.json --shape $EVID/step*/h4_shape.json \
    --t5 $EVID/t5A.json $EVID/t5B.json --sync $EVID/*.sync.json --truth $EVID/*/h6_truth.json > $EVID/h4_result.json
```

`rig_run.py` runs `demo_phone.py` unchanged. Its `annotated.mp4` holds the **raw** frames, so the markers and counter survive. Video frame *i* ↔ telemetry row *i*.

### Measured outputs

**`t3_result.json`:**
- pointing error (px and °: mean / RMSE / P95 / max);
- detector error (px);
- lock retention (%);
- reacquisition per blink (s);
- per-step settle time;
- photon → motion per step (ms).

**`h4_shape.json`:** per-step overshoot (°) and error sign changes per second.

**`h6_truth.json`:** truth validity, including the marker-corner residual.

**`t5*.json`:** per axis gain, offset, residual RMS / max and raw RMS.

**`h4_result.json`:** all criteria, and photon → motion median / P95.

### Pass / fail (pre-registered 2026-10-02; in `hil_verdict.py` H4)

**Units.** 1.0° = 18.95 px at 1280×720 = **9.5 px on the PS 640×480 raster**, so 1.0° is PS-17 (≤ 10 px) expressed in degrees.

**Validity:**

| ID | Criterion |
|---|---|
| Q0 | Truth on ≥ 80 % of frames, every run (static loses ≈ 11 % to the scripted blinks) |
| Q1 | ≥ 3 static and ≥ 3 linear runs |
| T0 | ≥ 2 step sizes, ≥ 3 runs each |
| Q2 | H6 truth `valid` for every run: frames decided ≥ 90 %, corner residual median ≤ 1.0 px and P95 ≤ 2.0 px, counter never decreases, display-frame ambiguity P95 ≤ 2.0 px |

**Static (links 4, 9):**

| ID | Criterion |
|---|---|
| S1 | Pointing RMSE ≤ 1.0° and P95 ≤ 1.5°, every run |
| S2 | Lock retention ≥ 95 % (PS-18: target loss < 5 %) |
| S3 | Every reacquisition after a scripted blink ≤ 1.0 s, none failed (PS-19) |

**Linear (link 9):**

| ID | Criterion |
|---|---|
| L1 | Pointing RMSE ≤ 1.0°, every run |
| L2 | Lock retention ≥ 95 % |

**Step (link 5):**

| ID | Criterion |
|---|---|
| T1 | Every step settles (\|error\| < 1° held 0.5 s) within ≤ 2.0 s |
| T2 | Overshoot ≤ 1.0° (≈ 1 servo step: the cardboard pan is 1 servo ° = 1.0° real, gain 1.0) |
| T3 | ≤ 2 error sign changes per second, counted only where \|error\| > 0.5° |

**Photon → motion (link 13; PASS = measured validly):**

| ID | Criterion |
|---|---|
| M1 | ≥ 20 steps in total, latency measured on ≥ 75 % of them |
| M2 | Every run's clock-sync drift < 2 ms |

Reported: median and P95 (ms). This is the prerequisite for any lead or aim-ahead (experiment B / F1). Aim-ahead stays off regardless until the user decides.

**Open loop, T5 (links 8, 12).** The T5 header's pre-registration is unchanged:

| ID | Criterion |
|---|---|
| O_tilt | Both sweeps give a residual RMS ≤ 0.78 + 0.1 = **0.88°**, and the two agree within 0.1° → claim CONFIRMED |
| O_pan | The same, against **1.04°** (0.94° = upper end of the Phase 3 pan range). The Phase 3 pan figure was an uncompensated relative RMS. T5 reports the residual after its fitted gain, as the T5 header pre-registered; `raw_rms_error_deg` is reported too. |

**Verdict:**
- **H4-HIL PASS** = all of the above.
- Any failed item is reported **as measured** (for example "pointing RMSE 1.3°, NOT within 1.0°"), never re-thresholded.
- Capped at PARTIAL HARDWARE by an H0 S / V failure.

### Known limits of this test (fixed now, reported with the result)

- The page's step and linear trajectories are **horizontal**. Closed-loop step dynamics are therefore tested on **pan only**. Tilt is covered closed-loop by static holds, and open-loop by T5.
- The homography assumes a pinhole camera. The corner residual (Q2) bounds lens-distortion error at the **corners**, not at the screen centre. Keeping the screen at ≤ 50 % of the frame width limits it.
- The pointing error uses the image centre as the aim point. A camera–laser offset, which is not modelled, would add a constant.

### Evidence

`$EVID = docs/phase4c/hil/evidence/H4/<session>/`:
- `t5A.*`, `t5B.*`;
- for each run `<R>/`: `telemetry.csv`, `annotated.mp4`, `raw_frames.json`, `serial_wire.log`, `run.json`, `t3_result.json`, `h6_truth.json`, `h4_shape.json`;
- `<R>.page.json`, `<R>.sync.json`;
- `h4_result.json`;
- `session.json` with P and D.

### Blockers

- **Cardboard:** none (operator, monitor, H0).
- **3D gimbal:** H4 is repeated as part of H5 with `--protocol codex --profile codex3d`; **BLOCKED** by H5.

### Self-checks (synthetic)

**`t3_closed_loop.selfcheck.txt`:**
- pointing 5.00 px (truth 5.06);
- detector RMSE 1.01 px (truth 1.00);
- reacquisition 0.133 s (truth 0.133).

**`t5_pointing_error.selfcheck.txt`:**
- gains 0.899 / 0.998 (truth 0.9 / 1.0).

**`hil_verdict.selfcheck.txt`:**
- overshoot 0.818° (exact 0.819°) on a damped response, with 1 sign change;
- a 1.5 Hz oscillation is flagged;
- `shape()` finds the step on a synthetic video;
- the H4 aggregate passes / fails exactly the intended criteria.

---

## H5-HIL — 3D-printed gimbal calibration (Codex firmware) — NEW checklist

**HIL links:** 12 and 14. T6 in `hardware-tests/README.md`.

**Level today: MOCK.** The Codex core runs compiled on the Mac. The gimbal is **being built**.

**Rule:** nothing moves until steps 0–3 are done. No CAD is changed here.

### The backend's calibration tools, as the code defines them (read 2026-10-02, unchanged)

| Tool (in `$SW`) | Actuator / protocol | Real flags | Writes | Usable for Codex? |
|---|---|---|---|---|
| `servo_setup.py --port P {show,jog,widen,characterize}` | `CodexActuator` | `--axis PAN\|TILT`, `--min`, `--max`, `--rate` (≤ 30 °/s), `--camera N`, `--step 3` | `jog → write`: firmware CAL into the **ESP32's NVS** (typed `WRITE`; PWM goes off first). `characterize`: `$SW/config/servo_characterization.json` | **Yes** |
| `direction_test.py --port P` | `CodexActuator` | `--degrees 3`, `--out PATH`, `--assume-yes` (mock only) | `--out` JSON. Prints, never writes, a CAL fix | **Yes** |
| `calibrate.py --camera N --port P --protocol codex --profile NAME` | `open_actuator(codex)` | `--protocol {codex,legacy}` (**no `cardboard`**), `--width/--height`, `--colour`, `--fov-h/--fov-v`, `--pan/--tilt-limits`, `--list/--show/--load/--reset/--write-only`. Keys `c s t o z w q` | The **active** `$SW/config/calibration.json` (absent today) **and** `$SW/config/profiles/NAME.json` | **Yes.** `--camera` is an OpenCV index / URL (`vision.camera.FrameSource`), not `phone`: the phone must appear as a **UVC webcam** (Android 14+ USB-webcam mode). Find the index with `camera_diagnostic.py --list`. |
| `sih_control.bench` (in `SOFTWARE-CODEX/ESP32-Control`, `PYTHONPATH=python`) | Codex `TrackerLink` | `--port P`, `--degrees 2`, `--rate 2` (max 5), actions `status repl pan tilt home test-pan test-tilt test-stop test-timeout stop disable estop` | REPL `CAL … / SAVE` writes NVS | **Yes** |
| `pan_range_test.py` | `CardboardActuator` | `--port`, `--profile`, `--axis` | — | **No** (cardboard only). The Codex range check is the T5 sweep. |
| `cardboard_calibrate.py`, `phone_level.py --fit` | `CardboardActuator` | — | — | **No** (cardboard only). Codex gain is checked by T5; backlash by `characterize`. |

### Steps

| # | Step | Command / action | Who | Status |
|---|---|---|---|---|
| 0 | **Build check** against the released CAD (no CAD edits): horns centred electrically (1500 µs), cable strain relief, both axes free to their stops by hand with the power **off**. Photos. | — | Operator | Ready when built |
| 1 | **H0** for `rig: codex3d`: labels, supply, ground. Unpowered entries now; readings after step 2. | H0 commands | Operator | Partly ready |
| 2 | **Firmware identity.** ESP32 on USB, servo supply OFF. | `$PY servo_setup.py --port <PORT> show` | Operator | Ready |
| 2F | **If it is not the Codex firmware, flash it:** from `SOFTWARE-CODEX/ESP32-Control`, `.tools/arduino-cli upload --config-file .tools/arduino-cli.yaml --fqbn esp32:esp32:esp32 --port <PORT> firmware/OpticalTracker --input-dir firmware/releases` (`HARDWARE_BRINGUP.md` step 0) | — | **The user only** | **BLOCKED — FIRMWARE FLASHING, pending explicit user permission.** No agent or script here flashes. |
| 3 | **Bench, servos disconnected:** `show` → `state DISABLED`, `pwm False`, both axes `neutral 1500 us, 10.00 us/deg, limits -10..+10, slew 10 deg/s, direction +1`. Then the bench tests. Then reset **and** power-cycle 3 × and re-run `show` each time. | `PYTHONPATH=python $PY -m sih_control.bench --port <PORT> test-stop`, then `... test-timeout` | Operator | Needs 2 / 2F |
| 4 | **One servo at a time, horn off or mechanism free; then both.** The `HARDWARE_BRINGUP.md` step 2 table: neutral, ±1° steps, STOP holds under light finger pressure, `goto 12` refused, `quit` holds. **Support the tilt payload whenever PWM goes off.** | `$PY servo_setup.py --port <PORT> jog` (and `--axis tilt`) | Operator | Needs 3 |
| 5 | **Neutral and safe limits.** Find neutral and safe min / max by jogging. Widen in steps to at least **±15° pan and ±15° tilt**: T5 needs ±10° plus margin, H4 needs ±15°. Stay inside the commissioning limits (pan ±45°, tilt ±30°) and the CAD hard stops (pan ±100°, tilt ±70.4°). Then `write`, type `WRITE`, answer `y` to SAVE. | `$PY servo_setup.py --port <PORT> widen --axis PAN --min -15 --max 15`, `... jog` → `write` | Operator, with the user present | **Persistent board write (ESP32 NVS calibration, not firmware).** Operator-only, with the payload supported. |
| 6 | **Direction.** If reversed, apply the printed `CAL` fix in the bench REPL (`DISABLE`, `HELLO`, `CAL …`, `SAVE`; NVS write as in step 5) and repeat. | `$PY direction_test.py --port <PORT> --degrees 3 --out $EVID/direction_check.json` | Operator | Needs 5 |
| 7 | **Camera calibration.** Phone as a UVC webcam, laser dot on a wall near the image centre. Keys: `c` (centre), `s` (step test, both axes), `t` (latency), `w` (write), `q` (quit; holds). This writes `profiles/codex3d.json` **and** the active `config/calibration.json`. | `$PY calibrate.py --camera <N> --width 1280 --height 720 --port <PORT> --protocol codex --profile codex3d`, then `cp $SW/config/profiles/codex3d.json $EVID/` | Operator | Needs 6 |
| 8 | **Characterize** (laser dot on a wall). It reads the **active** calibration for px/°, so it runs while step 7's calibration is still active. Then `--reset`, so the active calibration does not silently apply to later runs without `--profile`; `--reset` moves it to `profiles/_backup-*.json`. | `$PY servo_setup.py --port <PORT> characterize --camera <N> --step 3`, then `cp $SW/config/servo_characterization.json $EVID/`, then `$PY calibrate.py --reset` | Operator | Needs 7 |
| 9 | **T5, twice** (H4's T5 setup and commands): page static, ±10° grid. | `python3 $REPO/hardware-tests/t5_pointing_error.py sweep --port <PORT> --grid -10,-5,0,5,10 --seconds 6 --protocol codex --profile codex3d`, then `analyze …` → `$EVID/t5A.json`, `$EVID/t5B.json` | Operator | Needs 7 |
| 10 | **Verdict** | `python3 $REPO/hardware-tests/hil_verdict.py h5 --t5 $EVID/t5A.json $EVID/t5B.json --direction $EVID/direction_check.json --profile-json $EVID/codex3d.json --characterization $EVID/servo_characterization.json > $EVID/h5_result.json` | Anyone | Analysis only |
| 11 | **T6:** H1, H2, H3 (unchanged), H4 with `--protocol codex --profile codex3d`. Compare with the cardboard results in one table. | As in H1–H4 | Operator | Needs H5 PASS |

**Step 7 → 8 order, fixed now:** `calibrate.py … --profile codex3d` → `servo_setup.py characterize` → `calibrate.py --reset`. Every later H-run passes `--profile codex3d` explicitly.

### Inputs

- Board banner and `show` output, recorded in `$EVID/bench.json` as typed by the operator: `{"banner": ..., "show_after_reset": [3 × state, pwm], "test_stop": "PASS|FAIL", "test_timeout": "PASS|FAIL", "jog_checks": {...}, "limits_written": {...}}`.
- Photos from step 0.
- The outputs of steps 6–9.

### Measured outputs

- Firmware CAL per axis: neutral_us, slope, min / max cd, rate, direction.
- Direction answers.
- px/° per axis with step spread, and the command → first-motion latency.
- Speed, settle, overshoot and **backlash (°)** per axis.
- T5 gain / offset / residual RMS / max per axis, for two sweeps.

### Pass / fail (pre-registered 2026-10-02)

**Manual, from `bench.json`:**

| ID | Criterion |
|---|---|
| B1 | Codex banner, and `DISABLED` + `pwm False` after **3 / 3** reset or power-cycles |
| B2 | `test-stop` and `test-timeout` both print `PASS` |
| B3 | Every `HARDWARE_BRINGUP.md` step 2 check as expected, per axis |
| B4 | Limits written ≥ ±15° on both axes, inside the commissioning limits |

**Scripted (`hil_verdict.py h5`):**

| ID | Criterion |
|---|---|
| D1 | Both axes `positive_correct` and `negative_correct`, observer `human` |
| P1 | px/° MEASURED by the step test on both axes |
| P2 | Pan and tilt px/° within 5 % of each other (same lens, square pixels) |
| P3 | Step-test spread ≤ 10 % of the median, per axis |
| K1 | Backlash ≤ 1.0° per axis (`characterize`). The cardboard tilt had 2.08 servo °; the 3D gimbal must do better. |
| G1 | \|gain − 1\| ≤ 0.05 per axis, both sweeps. After calibration a logical degree is a real degree. |
| G2 | Residual RMS ≤ **0.6°** and max ≤ 1.5° per axis, both sweeps. Below the cardboard tilt's 0.78°; about one MG996R dead band (1–5 µs DECLARED ≈ 0.1–0.5° at 10 µs/°) plus gear play. |
| G3 | The two sweeps agree: gain within 0.02, RMS within 0.1° |

**Verdict:**
- **H5-HIL PASS** = B1–B4 and all scripted criteria.
- **The 3D gimbal is FULLY VERIFIED HARDWARE only when H5 passes and H1, H2 and H4 pass on it** (T6), and only if H0 for `codex3d` has no S / V failure.

### Evidence

`$EVID = docs/phase4c/hil/evidence/H5/<session>/`:
- `bench.json`, build photos;
- `direction_check.json`, `codex3d.json` (profile), `servo_characterization.json`;
- `t5A.*`, `t5B.*`;
- `h5_result.json`.

### Blockers

1. **The gimbal build is not finished.** Step 0 is blocked until it is.
2. **Firmware flashing (step 2F) is BLOCKED pending explicit user permission.** If the board already reports the Codex banner in step 2, there is no flash and this blocker disappears.
3. **Steps 5 and 6 write the board's NVS calibration.** That is not a firmware flash, but it persists. It is done only by the operator with the user present.
4. Step 7 needs the phone in **UVC webcam** mode (Android 14+). If it is not available, `calibrate.py` cannot use the phone, and px/° would have to come from `--write-only --fov-h/--fov-v` (ENTERED, which **fails P1**).

### Self-check (synthetic)

`selfchecks/hil_verdict.selfcheck.txt`, H5 block:
- a good set → PASS;
- a missing tilt backlash → exactly K1 fails;
- pan gain 1.08 / RMS 0.7° / a mock observer → exactly G1, G2, G3 (pan) and D1 fail.

---

## H6-HIL — Real beacon ground truth (GT-2: `screen_beacon.html` + `hwlib.py` + `h6_beacon_truth.py`)

**HIL links:** 1 and 3. GT-2 in `docs/GROUND_TRUTH_BENCHMARK_DESIGN.md`.

**Level today, link 3 (detector on real phone frames): PARTIAL HARDWARE.** It detects the real laser, but its correctness is unmeasured.

**New script `hardware-tests/h6_beacon_truth.py`:**
- **`truth`** turns a phone recording of the screen beacon plus the page's log into per-frame truth. It uses the ArUco homography of the 4 corner markers, the 16-bit frame counter and the page log. Each frame gets a status, a quality measure and a validity verdict.
- **`score`** compares a tracker's per-frame output with that truth.
- Truth never reaches a tracker. It is computed and scored after the run.

**Small additions to `hwlib.py`** (backward compatible; its self-check is unchanged at 6/6, 0.255 px):
- `homography(..., stats=)` reports the marker-corner residual;
- `read_counter(..., stats=)` reports the counter's decision margin, so frames that blended two display frames can be rejected.

### Setup

1. `python3 hardware-tests/hwlib.py markers` (once).
2. Open `screen_beacon.html` full screen on a monitor of **this Mac**.
   - Beacon: 10 px (the PS 10 × 10 beacon).
   - Colour: **green** for the rig's laser detector. A separate set in **white** is optional, for the PS grayscale beacon.
   - Blinks: **scripted**.
3. **Phone on a tripod, still.** H6 is detector / tracker truth on real optics, not the closed loop (that is H4).
   - All 4 markers and the counter strip are in view. The screen fills ≤ 70 % of the frame width, near the image centre.
   - Exposure, focus and white balance locked; stabilisation off.
4. **No ESP32, no servo, no serial port.**

### Inputs (recordings)

4 recordings of 40 s each, blinks scripted (2-frame, 3-frame and 1 s outages every 600 display frames):

| Recording | Trajectory | Speed |
|---|---|---|
| `static` | static (centre) | — |
| `linear` | linear sweep | 120 px/s |
| `circle` | circle | 120 px/s |
| `figure8` | figure-8 | 120 px/s |

At 120 px/s and 60 Hz the beacon moves 2 screen px per display frame. That is ≈ 1 image px of display-frame ambiguity, inside TV4.

### Exact commands

**Route B is primary:** record once, then run both tracker arms offline on identical frames.

```sh
cd $REPO
# START the page with the trajectory, then:
python3 hardware-tests/t4_photon_host_latency.py record $EVID/<traj>/rec --seconds 40 --source phone --size 1280x720
#   -> rec.mkv (FFV1, lossless) + rec.mkv.timestamps.json + rec.sync.json; the same files also give an H3 latency run
# page: Esc, "download log" -> $EVID/<traj>/page.json
python3 hardware-tests/h6_beacon_truth.py truth $EVID/<traj>/rec.mkv $EVID/<traj>/page.json --out $EVID/<traj>/truth.json

cd $SW                                                        # tracker arms, offline, no hardware
$PY demo_video.py --video $EVID/<traj>/rec.mkv --out $EVID/<traj>/baseline --no-record
echo '{"tracker": {"mode": "darkhorse"}}' > $EVID/<traj>/darkhorse.config.json
$PY demo_video.py --video $EVID/<traj>/rec.mkv --config $EVID/<traj>/darkhorse.config.json --out $EVID/<traj>/darkhorse --no-record

cd $REPO
for arm in baseline darkhorse; do
  python3 hardware-tests/h6_beacon_truth.py score $EVID/<traj>/truth.json $EVID/<traj>/$arm/telemetry.csv \
      --align frame --out $EVID/<traj>/score_$arm.json
done
```

**Route A is optional:** the live rig pipeline, with the mock ESP32, a fixed camera and no serial port.

```sh
python3 hardware-tests/rig_run.py --mode mock --camera phone --size 1280x720 --duration 40 --no-display --track --tracker darkhorse
#   annotated.mp4 = RAW frames, telemetry row i = video frame i
python3 hardware-tests/h6_beacon_truth.py truth <RUN_DIR>/annotated.mp4 page.json --out truth.json
python3 hardware-tests/h6_beacon_truth.py score truth.json <RUN_DIR>/telemetry.csv --align row --out score.json
```

**Not provided: a web Benchmark Lab reference bundle** (`ReferenceBundleSchema`).
- That schema requires `source_timestamp_s` to match the decoder's PTS within 1 µs.
- The decoder's PTS convention is being changed in Phase 4C (MP4-PTS, in `src/`, which another session is editing).
- Add an exporter once MP4-PTS has landed.

### Measured outputs

**`truth.json`:**
- per frame: `i`, `t_s`, `markers`, `corner_rms_px`, `k`, `counter_margin`, `status`, `visible`, `u`, `v` (image px, pixel-centre convention), `amb_px`;
- SHA-256 of the video and of the page log;
- status counts;
- validity TV1–TV4;
- the script's own SHA-256.

**`score_<arm>.json`:**
- centroid error (native and PS 640 × 480 raster): n / mean / RMSE / P95 / max;
- detection rate;
- false detections on truth-absent frames;
- acquisition, reacquisitions and lock retention;
- truth uncertainty (corner residual P95, ambiguity P95);
- criteria and verdict;
- SHA-256 of the tracker CSV.

### Pass / fail (pre-registered 2026-10-02; in the script header)

**Truth validity.** The scorer refuses invalid truth (`INVALID_TRUTH`).

| ID | Criterion |
|---|---|
| TV1 | Decided frames (ok + absent) ≥ 90 % |
| TV2 | Corner residual median ≤ 1.0 px and P95 ≤ 2.0 px |
| TV3 | Counter never decreases |
| TV4 | Display-frame ambiguity P95 ≤ 2.0 px |

A frame counts only with all 4 markers and a counter margin ≥ 0.35.

**Scoring (PS thresholds):**

| ID | Criterion |
|---|---|
| G1 | PS-17 centroid RMSE ≤ 10 px **and** P95 ≤ 10 px, on the native raster. This is stricter than the PS raster, which is reported as well. |
| G2 | Detection rate on truth-visible frames ≥ 95 % |
| G3 | Detections on truth-absent frames ≤ 5 % of them |
| G4 | PS-16 acquisition ≤ 2.0 s |
| G5 | PS-19 every reacquisition after a camera-observed blink ≤ 1.0 s, none failed |
| G6 | PS-18 lock retention ≥ 95 % (target loss < 5 %) |
| N | ≥ 300 truth-visible frames, else `INSUFFICIENT` |

**H6-HIL PASS** = all 4 recordings have valid truth and both arms give `PASS`.
- A recording whose truth is invalid is re-recorded (better framing or lighting).
- It is never re-scored with relaxed rules.
- Per-arm results are reported separately; one arm may pass and the other fail.

### Evidence

`$EVID = docs/phase4c/hil/evidence/H6/<session>/<traj>/`:
- `rec.mkv`, `rec.mkv.timestamps.json`, `rec.sync.json`, `page.json`;
- `truth.json`;
- `{baseline,darkhorse}/telemetry.csv` (+ `summary.json`, `run_config.json`);
- `darkhorse.config.json`;
- `score_{baseline,darkhorse}.json`.

### What real-beacon ground truth (GT-2) can and cannot establish, compared with GT-0

**It CAN establish:**
1. **Per-frame truth with no labeller.** No human or model draws labels: the truth is geometry (homography) + counter + the page's own log.
   - It is independent of every tracker.
   - Its own error is measured and gated (corner residual, display-frame ambiguity; the self-check shows ≤ 0.17 px on synthetic views).
2. **Real optics.** The real phone lens, sensor noise, rolling shutter, ISP (sharpening, compression) and the real USB / scrcpy transport, all imaging an emitter of known position and size.
3. **Exactly known events and motions.**
   - Scripted outages for acquisition and reacquisition (PS-16, PS-19).
   - The PS motion families (static, linear, circular, figure-8).
   - A known beacon size.
4. **Repeatability.** It can be re-recorded at will, so it can serve development and regression.
   - GT-0 is one-shot: its held-out set may be scored once, and any later change invalidates it (protocol §9).
5. **Things GT-0 cannot measure at all:**
   - photon → host latency (H3, from the same recording);
   - the truth for closed-loop pointing on the rig (H4).

**It CANNOT establish:**
1. **Detector performance on a real laser.** A monitor pixel is not a laser spot. It has:
   - no saturated core with bloom or halo;
   - RGB sub-pixels instead of a 532 nm line;
   - no speckle or scintillation;
   - limited brightness, so the detector's faint / unsaturated path is exercised more than its saturated path;
   - refresh flicker.
   - GT-0 (the sealed real laser recordings real_0009–0011) remains the only test of that.
2. **Behaviour in real scenes.**
   - GT-2 has a dark, uncluttered screen: no sunlight, no natural clutter, no unplanned distractors.
   - Wrong-object and false-lock behaviour in real footage (experiment E3) still needs GT-0. G3 only tests false detections during scripted blanks.
3. **The evaluator's input.** PS Benchmark-2 is an `.mp4` supplied by the evaluator; GT-1 replicates it synthetically. GT-2 is neither.
4. **Perfect geometry.** The truth assumes a flat screen and a pinhole camera.
   - The corner residual bounds lens-distortion error at the corners only, not at the screen centre. Mitigation: keep the screen ≤ 70 % of the frame width, centred.
   - Display-frame ambiguity is bounded (TV4) but not removed.
   - The truth is the centre of the drawn square. A blurred or bloomed spot's centroid is compared with it, which is the `gt-protocol-v1` "target centre" definition for a symmetric spot.
5. **GT-0's status.**
   - GT-0's results are reported as "MEASURED on real phone footage with **human-accepted labels**", after the blind §8 review and a frozen build.
   - GT-2 results are reported as "**MEASURED on real phone footage of a screen beacon, geometric truth**". They are never merged into, or substituted for, GT-0 numbers.
   - The sealed recordings have no fiducials and **cannot** be scored by this tool. They were not touched.
6. **A human check of the truth.** GT-2's truth correctness rests on its validity gates and the synthetic self-check, not on a human review. A human spot-check of a sample of frames is possible but not required.

### Blockers

None. It needs the phone, a monitor of this Mac and the operator.

### Self-check (synthetic video rendered with `hwlib`)

`selfchecks/h6_beacon_truth.selfcheck.txt`: **11/11.**

**Truth:**
- within 0.173 px of the exact projection;
- a frame that blended two display frames → `ambiguous_counter`;
- a covered marker → `no_markers`;
- 9 blink frames → `absent`;
- display-frame ambiguity 1.78 px (exact 1.76).

**Scorer:**
- centroid RMSE 0.89 px (injected 1.00 px offset, less the truth's own ≤ 0.17 px error);
- detection rate and lock retention exact;
- acquisition 0.100 s and reacquisitions 0.033 s, exact;
- the default N ≥ 300 → `INSUFFICIENT`;
- a 12 px offset → G1 FAIL;
- 1 false detection in 9 absent frames → G3 FAIL;
- 10 missing rows → `MISALIGNED`;
- invalid truth → `INVALID_TRUTH`.

---

## Summary: order, scripts, self-checks and blockers

### Order on the cardboard rig (smallest risk first)

1. **H0** — no motion except the load step.
2. **H3** and **H6** — phone + monitor only; no ESP32.
3. **H1** — serial fault.
4. **H2** — web control.
5. **H4** — closed loop and T5.

On the 3D gimbal: **H5**, then H1, H2 and H4 with `--protocol codex --profile codex3d`.

### Scripts

| Script | New / changed | `--selfcheck` (synthetic; `selfchecks/`) |
|---|---|---|
| `hardware-tests/h0_servo_power.py` | **New** (H0; refuses motion, exit 2) | 8/8 PASS |
| `hardware-tests/h6_beacon_truth.py` | **New** (H6 truth + scorer; also H4 Q2) | 11/11 PASS (truth ≤ 0.173 px) |
| `hardware-tests/hil_verdict.py` | **New**: pre-registered verdicts for H2 (wire + browser), H3, H4 (+ step shape, + sync) and H5 | 22/22 PASS |
| `hardware-tests/hwlib.py` | Changed: optional `stats=` (corner residual, counter margin); backward compatible | 6/6 PASS (0.255 px, unchanged) |
| `hardware-tests/t1_serial_fault.py` | Changed: Codex `,MOVE,` frames now counted in C2 (before, they were missed) | 5/5 PASS (new Codex case) |
| `t3_closed_loop.py`, `t4_photon_host_latency.py`, `t5_pointing_error.py`, `t2_web_gimbal.py`, `rig_run.py`, `screen_beacon.html` | Unchanged | t3 / t4 / t5 PASS. t2 has no self-check; its MOCK pass is from Phase 4A. |

- All runs are listed in `selfchecks/RUN_LOG.txt` (exit 0 each). Fingerprints are in `selfchecks/SHA256SUMS.txt`.
- **No result in this file is a hardware result.**

### Blockers

| Test | Cardboard rig | 3D gimbal |
|---|---|---|
| H0 | Operator + meter with peak hold | Readings need the Codex firmware → **BLOCKED** on flashing permission |
| H1 | Operator + self-powered USB hub | **BLOCKED** by H5 |
| H2 | Operator + dashboard | **BLOCKED** by H5 |
| H3 | None (phone + monitor) | Same test (camera chain only) |
| H4 | Operator + monitor (H0 first) | **BLOCKED** by H5 |
| H5 | — | **BLOCKED:** (1) build not finished; (2) **firmware flashing, pending explicit user permission**, unless the board already reports the Codex banner; (3) NVS calibration writes need the user present; (4) phone in UVC mode for `calibrate.py` |
| H6 | None (phone + monitor) | Same test |

### Pre-run prediction (not a result)

If the cardboard servos are still powered from the laptop USB port, H0 fails S1 / S2, and every cardboard motion result is capped at PARTIAL HARDWARE.

# Final gimbal — calibration and integration procedure (plan; no values measured yet)

**Rig:** REAL PHONE → REAL CAMERA → OPTITRACK → REAL ESP32 → REAL PAN / TILT SERVOS → 3D-PRINTED GIMBAL.

**Base:** the pre-registered H5 checklist (`docs/phase4c/hil/HIL_CHECKLISTS.md` in the web tree, 2026-10-02). Its pass rules are kept unchanged. **The rules marked NEW were declared on 2026-10-04, before any measurement.**

**Progress (2026-10-04):**

| Stages | Status |
|---|---|
| S1 ESP32 identity | DONE (ESP32-D0WD-V3) |
| S2 firmware | DONE: cardboard firmware backed up (SHA-256 `98f21ff7…`), Codex release flashed with operator approval, verified DISABLED 3 / 3 |
| S3 bench safety | DONE: test-stop and test-timeout PASS |
| S3R serial | DONE: 25.6 ms round trip; safe rate 30 Hz |
| S0 mechanical check, S1 wiring, servo supply | **WAITING:** the operator is arranging a 5 V adapter with marked polarity |
| S4 onwards | Not started |

**Common to every stage:**

```
cd ~/SIH-Optical-Tracking-Phase1/OPTITRACK-FINAL-GIMBAL/software
PY=.venv/bin/python   PORT=/dev/cu.usbserial-5A770550981   EVID=evidence/final-gimbal     # mkdir -p $EVID/<stage> first
HT=~/SIH-Optical-Tracking-Phase1/DARKHORSE-TIER1-IMPL/optitrack-web-PHASE6-20261004/hardware-tests
```

**Rules:**
- **Who:** every stage that opens the serial port or moves a servo is run by **the operator, in person, hand on the servo-supply switch**. The agent only analyses recorded files.
- **Firmware:** no firmware is flashed without explicit permission. No CAD is changed. No dimension is taken from photographs.
- **Order:** a stage starts only after the previous stage's evidence is stored in `$EVID/<stage>/`.
- **When PWM goes off** (DISABLE, ESTOP, any CAL write): **support the phone by hand**. The tilt is single-sided and can drop.
- **On loss:** HOLD (PWM on) is the normal lost-target behaviour. Removing power is for emergencies only.

## Stages

| Stage | Brief phase | Purpose | Command / action | Output → evidence | Pass rule |
|---|---|---|---|---|---|
| **S0** | 1 | Mechanical pre-check, **all power off** | By hand: each axis moves freely to both stops; no cable snag; phone clamped; note portrait / landscape and which way the phone's top points | `S0/precheck.json`, photos | No binding, no snag |
| **S1** | 1 | Hardware identity | Read both servo labels, board shield, supply label; trace each servo signal wire to its ESP32 pin; continuity servo-supply − ↔ ESP32 GND; confirm servo + is **not** from the ESP32 regulator; confirm a supply cut-off switch. H0: `python3 $HT/h0_servo_power.py template $EVID/S1/H0.json`, fill it in, then `… check $EVID/S1/H0.json --out $EVID/S1/h0_result.json` (never moves) | `S1/identity.json`, `h0_result.json`, photos → `FINAL_GIMBAL_HARDWARE_IDENTITY.md` | H0 S-criteria; S3 common ground |
| **S2** | 0 / 13 | Firmware identity, **ESP32 on USB, servo supply OFF** | `$PY servo_setup.py --port $PORT show` | `S2/show.txt` | Codex reply (state DISABLED, pwm False). Otherwise the Codex firmware must be flashed: **BLOCKED until explicit permission.** |
| **S3** | 2 | Bench safety, supply OFF (or servos unplugged) | `PYTHONPATH=../../SOFTWARE-CODEX/ESP32-Control/python $PY -m sih_control.bench --port $PORT test-stop`, then `… test-timeout`; reset the board 3 × and re-run `show` each time | `S3/*.txt` | H5 B1 (DISABLED + pwm False 3 / 3), B2 (both PASS) |
| **S3R** | 11 | Serial command capacity, **supply OFF** | `$PY servo_setup.py --port $PORT command-rate --rates 10,20,30,50 --seconds 5` (type `OFF`) | `config/command_rate.json` → `S3R/` | Report. **NEW:** safe rate = highest tested rate with 0 failures, RTT p95 < period and the firmware still ENABLED. |
| **S4** | 3 | Electrical neutral → mechanical zero, one servo at a time | Supply ON; `$PY servo_setup.py --port $PORT jog` holds 1500 µs (default neutral). With the horn **off**, seat the horn so the axis sits at its mechanical centre. Then jog ±1…±5° and check the motion is symmetric. Fine-trim neutral_us only for a residual smaller than one horn re-seat step. | `S4/zero.json` (neutral_us per axis, re-seat count) | **NEW:** if the needed trim is ≥ half of one horn re-seat step, re-index the horn rather than trim. Final PAN_ZERO / TILT_ZERO = neutral_us at which the axis is at its mechanical centre. |
| **S5** | 4 | Safe limits (operator-confirmed) | `$PY servo_setup.py --port $PORT limit-find --axis PAN --rate 5`, then the same with `--axis TILT`. It moves 1° at a time and waits for you after **every** step (Enter = safe, `c` = contact / strain / cable pull here, `h` = halve the step, `q` = abort). It asks before widening into each new region and first returns to 0, so re-enabling cannot jump. It computes the production limit and writes it only after you type `WRITE`. | `S5/limits.json` (first-contact angle each way, written limits) | **NEW:** production limit = first-contact angle − max(3°, 10 % of it), rounded inward to 0.5°. H5 B4: ≥ ±15° per axis, inside pan ±45 / tilt ±30; if the mechanism cannot give ±15°, record B4 FAIL rather than widen. |
| **S6** | 5 | Direction | `$PY direction_test.py --port $PORT --degrees 3 --out $EVID/S6/direction_check.json`; if reversed, apply the printed CAL fix in the bench REPL (`DISABLE`, `HELLO`, `CAL …`, `SAVE`) and repeat | `S6/direction_check.json` | H5 D1: positive and negative correct on both axes, observer human |
| **S7** | 6 | Camera orientation (portrait / landscape) | `$PY camera_diagnostic.py --test --source phone --size 1280x720 --seconds 10 --rotate R` for R ∈ {0, 90, 270}: choose the R whose window shows the room **upright**; then repeat with `--save` | `config/camera_source.json` → `S7/` | Upright image, recorded as `camera_orientation: portrait \| landscape` + rotation |
| **S8** | 6 / 7 | Boresight, px/deg, image sign, latency | A fixed target (laser dot or marker) placed straight ahead on the neutral line of sight; **measure and record its distance with a tape**. `$PY calibrate.py --camera phone --port $PORT --protocol codex --profile codex3d`: keys `c` (neutral), `s` (step test; orientation guard), `o` (aim point on the target), `t` (latency), `w`. | `config/profiles/codex3d.json` → `S8/` | H5 P1–P3. **NEW boresight rule:** at neutral, offset = (target centroid − image centre) / px-per-deg; if \|offset\| > 1° on an axis, correct mechanically (cradle / horn) and repeat; else keep it as the aim point. |
| **S9** | 7 | Servo command → camera angle | `python3 $HT/t5_pointing_error.py sweep --port $PORT --grid -10,-5,0,5,10 --seconds 6 --protocol codex --profile codex3d`, twice (sweeps A, B); then `analyze … --pitch-mm <monitor width mm / px> --distance-mm <tape>` | `S9/t5A.json`, `t5B.json` | H5 G1 (\|gain − 1\| ≤ 0.05), G2 (residual RMS ≤ 0.6°, max ≤ 1.5°), G3 (sweeps agree). Linear unless the residuals show curvature. |
| **S10** | 8 / 9 | Speed, settle, backlash, deadzone, repeatability | Laser dot on a wall. `$PY servo_setup.py --port $PORT characterize --camera phone --step 3`; `… repeat --camera phone --amps 2,5 --cycles 5`; `… deadzone --camera phone` | `config/servo_characterization.json`, `repeatability.json`, `deadzone.json` → `S10/` | H5 K1: backlash ≤ 1.0° per axis. Repeatability and deadzone are reported (mean / std / max; directional). |
| **S11** | 10 | Latency breakdown | T4: `python3 $HT/t4_photon_host_latency.py record $EVID/S11/t4 --seconds 60 --source phone --size 1280x720`, then `… analyze $EVID/S11/t4 PAGE_LOG.json` (τ_camera = photon → host). τ_processing and τ_serial from the run logs (`processing` / `serial_rtt_ms`). τ_servo_start = `calibrate.py t` (command → first visible motion) − τ_camera − τ_serial / 2. Settle from S10. | `S11/` | Report only; **the cardboard 130–140 ms is not reused** |
| **S12** | 11 | Production slew and command rate | `characterize` at firmware slew 10 and 20 °/s (set with `widen --rate`) | `S12/` | **NEW:** production slew = the highest tested rate with overshoot ≤ 0.5° and settle (\|e\| < 1° held 0.5 s) ≤ 2.0 s. Command rate ≤ min(S3R safe rate, camera fps). |
| **S13** | 13 | Final ESP32 calibration record | Already written by S4–S6 (CAL + SAVE in NVS). Power-cycle 3 × and run `show` each time. | `S13/show-after-cycle-*.txt` | config_source SAVED, values equal to `FINAL_GIMBAL_CONFIGURATION.md` |
| **S14** | 14 | OptiTrack on the calibrated gimbal | `$PY demo_phone.py --mode real --port $PORT --protocol codex --profile codex3d --colour red --search hold --web` (the Gimbal launcher's command is updated to this only after S13) | `S14/` | The console shows the firmware limits adopted and the codex3d profile |
| **S15** | 15 | Open-loop HIL tests 1–11 | Neutral; small PAN / TILT steps; ± direction (S6); return-to-zero (S10); E-STOP (bench `estop`; the payload is supported); serial disconnect (`$HT/t1_serial_fault.py`); real phone (T4 / H3); static beacon (H6); moving beacon; controlled sweep (T5) | `S15/<test>/` | `FINAL_GIMBAL_HIL_RESULTS.md`: test ID, config version, measured result, pass / fail, evidence path |
| **S16** | 16 | Closed loop, only after S15 passes | `$HT/t3_closed_loop.py` with screen truth, in order: static target → small step → slow sweep → moderate sweep. **No PS disturbance scenario on hardware.** | `S16/` | H4 T1 (every step settles ≤ 2.0 s); report pointing error and lock retention against truth |
| **S17** | 17 | Failure diagnosis (if lock is poor) | Classify A–M (camera FPS … power) from the S10–S16 evidence **before** any threshold or gain change | `FINAL_GIMBAL_FAILURE_ANALYSIS.md` | No algorithm parameter is changed until hardware causes are excluded |
| **S18** | 18 | Model connection | Fill τ_camera, τ_processing, τ_serial, τ_servo, σ_mechanical, backlash, slew, pointing error, settle into `FINAL_GIMBAL_MODEL_MAPPING.md`. Compare with the Phase 6 hardware-model document. | — | Explain disagreements before any model change |

## Values that come only from the operator (never estimated)

- servo labels;
- supply rating and readings;
- wiring and GPIO;
- the first-contact angle at each stop;
- the horn seating;
- the phone orientation;
- every direction answer;
- the boresight target distance;
- the T5 monitor pitch and distance;
- every pass / fail observation that a human must make.

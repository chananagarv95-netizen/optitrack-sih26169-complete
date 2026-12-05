# Software implementation report — SIH optical/laser tracking pan-tilt

> **Superseded in part (2026-09-29, hardware-integration phase).** Two corrections:
> 1. **Serial protocol and firmware:** the Codex ESP32 firmware (`SOFTWARE-CODEX/ESP32-Control`) is now authoritative. The `$…*CRC8` protocol and sketch described below remain as `--protocol legacy`, for tests only. See [PROTOCOL_INTEGRATION.md](PROTOCOL_INTEGRATION.md) and [FINAL_SOFTWARE_STATUS.md](FINAL_SOFTWARE_STATUS.md).
> 2. **Simulation numbers:** those in §5 and §8 came from a simulator that let commands act up to ~27 ms too early (frames were processed before the next capture's physics). The causal re-run is in [FINAL_SOFTWARE_STATUS.md](FINAL_SOFTWARE_STATUS.md) and `tracker/README.md`. Its conclusions hold (lead off by default); the false-lock metric was also renamed to what it measured (`wrong_target_lock_frames`, plus a separate estimate error).

**Date:** 2026-09-29. **Location:** `~/SIH-Optical-Tracking-Phase1/SOFTWARE/`, new; nothing outside it was modified.

**Evidence classes used below:**
- **MEASURED:** executed and observed here.
- **CALCULATED:** computed, including closed-loop *simulation* results, which are calculations with a synthetic camera and a modelled servo.
- **ESTIMATED:** derived from assumptions.
- **NOT VERIFIED:** not executed or not observable here.

## 1. Existing implementation reviewed

| Source | What was there | Used how |
|---|---|---|
| `SIH-Optical-Tracking-Phase1-Claude-Independent-Review/Phase3-PreCAD-Feasibility-Claude/calculations/tracker.py` | Singer-model Kalman filter + TRACK/PREDICT/REACQUIRE/SEARCH/HOME state machine, self-checks; designed for ST3215 bus servos **with** position readback | `class Axis` **copied unchanged** into `tracker/filter.py` (original untouched, SHA-256 `a46bcee1…` re-verified). State machine **adapted**: its physical gate, covariance inflation, 2-frame confirmation and constant-velocity coast are kept; states remapped to the 7 required; its blind raster search dropped (a hobby-servo demo holds when lost) |
| same folder: `detection_benchmark.py`, `CONTROL_ARCHITECTURE.md`, `latency_and_limits.py`, `reacq_sim.py` | red-laser reference detector; latency budget (ASSUMED stages); engineering targets | detector structure (colour dominance + saturated core + components + scoring), latency lead concept, engineering targets |
| `FINAL-DESIGN-2-PRODUCTION-CLAUDE` (**read only**) | MG996R ×2, ESP32 dev board, external 5–6 V ≥ 3 A supply, Realme P3 via USB-C, laser parallel to the camera; hard stops pan ±100°, tilt ±70.4°; commissioning pan ±45° / tilt ±30° | servo/limit defaults, wiring and power rules |
| OptiTrack Phase 2 / 2.5 (other repo) | ground-truth audit: dev labels mark the green halo; the correct centre is the saturated-core centroid | laser-centre definition; **no labels used** for tuning or accuracy |
| Serial/ESP32 code | none in this project before this work (see §11 for a parallel Codex effort that appeared during it) | — |

No `calculations/tracker.py` existed inside `SIH-Optical-Tracking-Phase1` itself (its Phase 3 `calculations/` folder is empty); the one referenced is in the Independent-Review folder.

## 2. Changes made

| Path | Purpose |
|---|---|
| `vision/detector.py`, `camera.py`, `overlay.py` | laser detector; camera/URL/file source with latest-frame policy and timestamps; display |
| `calibration/model.py`, `procedure.py` | pixel↔angle, servo µs mapping and limits; step test and latency test |
| `tracker/filter.py` (copied), `state_machine.py`, `pose.py`, `controller.py` | Kalman filter, 7-state machine, pose estimator (no feedback), command law and limits |
| `serial_protocol/protocol.py`, `link.py` | protocol v1; mock link with firmware emulator; real pyserial link |
| `firmware/esp32_pan_tilt/esp32_pan_tilt.ino`, `protocol.h` | ESP32 sketch; parser shared with the host test |
| `pipeline.py` | the closed loop + CSV telemetry |
| `simulation/sim.py`, `robustness_sweep.py` | synthetic camera + physical servo model; robustness sweep |
| `config/default.json`, `config/__init__.py` | every tunable parameter; calibration override |
| `demo.py`, `calibrate.py`, `qualify_video.py`, `simulate.py` | entry points |
| `tests/` (5 files, 71 tests) + `firmware_harness.cpp` | automated tests |
| READMEs in each folder, `requirements.txt` | documentation |

A project-local `.venv` was created with `--system-site-packages` so that pyserial could be installed without changing the system Python.

## 3. Detector design ([vision/README.md](vision/README.md))

**Laser centre = saturated-core centroid.** This is the unweighted centroid of the connected clipped core (all channels ≥ 230, or laser channel ≥ 235 with the others ≥ 150), in native pixels with integer values at pixel centres. It is the same definition as the Phase 2.5 protocol (B) and the OptiTrack production detector.

Pixels clipped only in the laser colour are halo, not core. An early version admitted them, and the edge-of-frame test caught a 2 px bias from it. The brightest-green region is explicitly not used to place the centre. Colour serves only as evidence (halo support) that a clipped core is a laser.

**Faint, unsaturated spots:** the fallback is an intensity-weighted centroid, flagged `saturated=False`, with peakedness replacing halo support. That test was added when the first version wrongly rejected a faint spot.

**Rejections, all logged per candidate:** `too_large`, `no_colour_halo` (lamps, windows, glints), `low_contrast`, `aspect`, `fill`, `flat`, and `satellite`. Satellite suppression, for speckles inside a larger spot's halo, was added after it was **observed on real footage**: 4–5 px speckles scored 0.84–0.86.

Confidence is a 0–1 score from halo/peak evidence, contrast, fill, saturation and closeness to the prediction. A missing target returns `None`. Outlier rejection happens over time in the tracker (a physical-speed gate and 2-frame confirmation).

## 4. Calibration method ([calibration/README.md](calibration/README.md))

It needs no lab equipment: a laser pointer resting on a book makes a stationary dot on a wall. `calibrate.py`:
1. measures the camera's resolution and delivered fps;
2. has the student jog to **neutral** (`n`);
3. runs a **step test** (`s`: ±4°, ±8° per axis, median of 9 frames), giving px per *commanded* degree and each axis's **sign**. The sign is flipped automatically if an axis is reversed, and any MG996R µs/degree error is absorbed into the gain the tracker uses;
4. records **soft limits** by jogging (`1–4`), clamped to commissioning ±45°/±30° unless `--allow-wide` (CAD stops − 5°);
5. runs a **latency test** (`t`: command → first visible dot motion);
6. writes `config/calibration.json` with per-value provenance and stores the limits in ESP32 flash.

The step-test code recovered the simulator's true px/deg within 3 % (CALCULATED; test).

## 5. Tracker state machine and predictor ([tracker/README.md](tracker/README.md))

**States:**
- **SEARCH** → **ACQUIRE**: 2 consistent confident detections, then **TRACK**.
- **TRACK** ↔ **PREDICT**: brief misses, ≤ 0.30 s and σ ≤ 6°.
- **PREDICT** → **LOST**: hold; nothing is extrapolated.
- **LOST** → **REACQUIRE**: a detection within 15° of the loss point, confirmed over 2 frames, then TRACK.
- LOST for more than 2 s → **SEARCH**.
- **SAFE_STOP**: serial failure or e-stop; latched; a single hold command, then nothing is sent.

The world-frame target direction = estimated pose at exposure + pixel angle. The pose is **ESTIMATED** from commands (MG996R has no feedback).

**Predictor:** a Singer Kalman filter (velocity and short-horizon prediction), used for occlusion bridging and outlier gating. It is not used indefinitely: it expires to LOST.

**Command law:**

```
cmd += clamp(kp·(aim−cmd) + kv·v·dt, ±max_step, ±max_rate·dt)
```

with a deadband and soft limits applied. Defaults (CALCULATED in simulation, not hardware-tuned): kp 0.6, kv 0.3, deadband 0.3°, max step 6°, max rate 120°/s, σ_a 50°/s².

**Latency lead — design change found in simulation (CALCULATED).** The initial design led the aim by the loop latency. Closed-loop simulation against three physical-servo variants (140–320°/s, 30–100 ms lag, 10–50 ms dead time) showed oscillation of up to 7.9° RMS on a *stationary* target. One-variable-at-a-time tests isolated the cause as extrapolating a spurious velocity (from pose-model error) over the latency; an exactly matched pose model made it *worse*.

The default is therefore **no lead**. Worst case over the variants: stationary 0.21°, slow (≤ 13°/s) 1.39°, fast (≤ 78°/s) 8.85° settled RMS. The fast figure is lag, and lock is kept. The lead remains configurable (`tracker.lead_fraction`), to raise only after measuring the real servo. The table is reproduced by `python -m simulation.robustness_sweep` and guarded by a test.

## 6. Serial protocol ([serial_protocol/README.md](serial_protocol/README.md))

Frames are ASCII `$seq,CMD,args*CRC8\n`, 115200 baud, ≤ 64 bytes, with strict parsing. Commands:
- `P` pan/tilt µs;
- `S` stop/hold;
- `H` home;
- `E` enable;
- `D` disable;
- `X` e-stop (latched);
- `R` reset;
- `Q` status;
- `C` calibrate an axis (limits, neutral, slew rate; only while disabled);
- `W` save;
- `V` version.

Replies are ACK / NAK(code) / status / version. Invalid, malformed or out-of-range frames are NAKed and **never change state**.

**Firmware safety:**
- boots disabled;
- clamps to the stored limits;
- slew rate limit (≤ 2200 µs/s default);
- 300 ms watchdog → hold;
- latched e-stop.

**Laptop safety:**
- soft limits, step and rate limits;
- the 500–2500 µs window is checked before sending;
- 80 ms reply timeout;
- 3 failures → SAFE_STOP.

The laptop never disables the servos by itself: a limp MG996R would drop the tilt payload. Hold is used instead; power removal is the operator's `x`. This correction came from reviewing the parallel Codex handoff (§11).

## 7. Testing — **71/71 PASS** (MEASURED: `python -m pytest -q tests`, 36.6 s)

| Area | Tests |
|---|---|
| Detector / centroid / outliers | 12: core-centroid exactness incl. edge, streak, red, faint, noise, lamp and green-object rejection, glints, satellites, ROI |
| Calibration transform | 4: round trip/signs, rescale, servo mapping and clipping, step-gain sign |
| Predictor / state machine | 7: CV prediction, full 12-step state sequence, prediction expiry, outlier jump, low confidence, single false detection, SAFE_STOP latch |
| Command limiting | 5: max step/rate, deadband, soft limits, hold, pose model |
| Serial packet parser / firmware behaviour | 33: CRC check value, round trip, 6 malformed + 16 invalid frames, emulator (disabled at boot, clamp, slew, watchdog, e-stop, calibration lock, bad frames inert), link timeout, window check; **firmware `protocol.h` compiled with clang++ and fuzzed against the Python parser, ~3,000 frames, identical** |
| Synthetic tracking | 10: stationary, slow, fast, occlusion, random false candidates, complete loss, recovery, stability across servo dynamics (2), serial failure → SAFE_STOP (held, nothing more sent), step-test calibration |

No test uses the questionable development labels.

## 8. Results

### CALCULATED — closed-loop simulation (`runs/sim-report/`)

Setup: full software stack + mock firmware, synthetic 640×360 camera, 60 ± 10 ms latency, and a modelled servo that differs from the tracker's pose model.

| Scenario | Detection | Continuity | False-lock frames | Pointing RMS settled | (Re)acquisition |
|---|---|---|---|---|---|
| stationary | 100 % | 99.6 % | 0 | 0.12° | 0.03 s |
| slow (≤ 13°/s) | 100 % | 99.8 % | 0 | 1.39° | 0.03 s |
| fast (≤ 78°/s) | 100 % | 99.8 % | 0 | 8.0° | 0.03 s |
| occlusion 0.3 s / 0.6 s | 100 % | 99.5 % | 0 | 1.12° | ≤ 0.03 s after reappearance |
| false candidates (lamp, green object, glints, 2 decoys) | 100 % (0 false detections) | 99.8 % | 0 | 1.02° | 0.03 s |
| loss 5 s → reappears elsewhere | 99.7 % | 99.1 % | 0 | 0.24° | 0.07 s |

### MEASURED — real phone recordings (`runs/qual-*`)

These are own 4K HEVC green-laser videos from 2026-09-20, unassigned to any dataset split and not held-out. Commands are advisory (fixed camera). There is **no ground truth, so no accuracy is claimed.**

| Recording | Frames | Detection rate | Tracking continuity | Reacquisition (s) | Pipeline ms/frame p50 / p95 at 4K |
|---|---|---|---|---|---|
| 20260920_063934 | 898 | 98.6 % | 99.6 % | 0.29 | 8.2 / 45.7 |
| 20260920_064558 | 827 | 98.5 % | 99.2 % | 0.23 | 18.1 / 78.0 |
| 20260920_065047 | 668 | 70.8 % | 76.9 % | 2.07, 0.33, 2.10, 2.13 | 22.3 / 74.5 |

Notes:
- **065047:** the laser **blinks** in this recording. The misses spot-checked (frames 17–18) show no laser at all, so the detector correctly reported nothing and PREDICT bridged the gaps. Only a spot check was done; there is no per-frame truth.
- **Visual check:** detections sit on the white core, not the halo.
- **4K throughput:** full-frame 4K exceeds a 33 ms/frame budget at P95. Live use should capture at 720p/1080p. Each clip's first frame includes a one-off ~0.3–3 s initialisation.

### MEASURED — live camera loop (laptop FaceTime camera, mock firmware, 1280×720, no laser present)

- 29.5 fps delivered; 5 of 236 stale frames dropped by the latest-frame policy.
- Frame arrival → command sent: p50 4.6 ms, p95 20.2 ms, max 65 ms.
- State stayed SEARCH, servos held at 1500 µs.
- This is **host-side only**. Camera exposure, ISP and transport latency cannot be observed through OpenCV; `calibrate.py t` measures the end-to-end figure on hardware.

### ESTIMATED

- `camera.arrival_to_exposure_s` 60 ms (Phase 3 assumption).
- Pose model 250°/s, 40 ms lag, 20 ms actuation latency.
- MG996R 11.1 µs/°.
- Default px/deg from an assumed 70° FOV.

All of these are replaced by calibration where the tool measures them.

### NOT VERIFIED

- ESP32 firmware compile, flash and run: no toolchain or board here.
- Any physical servo motion, torque, speed, accuracy or backlash.
- Calibration on hardware.
- End-to-end latency.
- The phone-to-laptop camera path.
- Detector centroid accuracy on real footage.
- Tracking performance on the physical gimbal.

## 9. Known limitations

- **No servo feedback:** the pose is a model, so its error limits accuracy and stability. The latency lead stays off until the servo is measured.
- **Fast targets lag:** about v × latency, ~9° at 78°/s in simulation.
- **Pinhole model:** no lens-distortion calibration; the principal point is assumed at the image centre. Stabilisation must be off.
- **Weaknesses of these tests:**
  - the synthetic spot is cleaner than reality;
  - the real-video metrics have no truth;
  - held-out OptiTrack clips were deliberately not used.
- **Firmware:** the pin choice (GPIO 18/19) is ASSUMED; the sketch is not compiled here.
- **Search mode:** `hold` by default. The optional `sweep` is simple and untested on hardware.

## 10. Demo command

```sh
cd ~/SIH-Optical-Tracking-Phase1/SOFTWARE
source .venv/bin/activate
python calibrate.py --camera 0 --mode real --port /dev/cu.usbserial-XXXX     # once
python demo.py --camera 0 --mode real --port /dev/cu.usbserial-XXXX
```

Without hardware: `python demo.py --camera 0 --mode mock`.

## 11. Parallel work found — decision needed

During this work a separate agent (Codex) created `SIH-Optical-Tracking-Phase1/SOFTWARE-CODEX/ESP32-Control/` (last modified 2026-09-29 00:25). It contains a second ESP32 firmware and protocol (`@1,sid,seq,MOVE,pan_cd,tilt_cd*CRC16`), **compiled for ESP32 with a pinned arduino-cli**, which this firmware is not. It also contains an adapter, `sih_control.claude_adapter.ClaudeTrackerLink`, that plugs this `pipeline.py` into that firmware through the same method interface.

The two wire protocols are incompatible. Do not connect this `SerialLink` to the Codex firmware, or the Codex client to this firmware. Nothing in `SOFTWARE-CODEX/` was modified, and nothing here depends on it.

Choose one firmware before hardware bring-up. The vision/tracker stack works with either:
- **this sketch** with `--mode real`; or
- **the Codex sketch** via its adapter. Its commissioning defaults are much more conservative: ±10°, 10°/s.

## Status

```
VISION IMPLEMENTATION: YES
CALIBRATION: YES  (procedure + tool; not yet run on hardware)
TRACKER: YES
PREDICTOR: YES
SERIAL PROTOCOL: YES
MOCK MODE: YES
REAL HARDWARE MODE: YES (implemented; NOT VERIFIED - no ESP32/servos available, firmware not compiled here)
TESTS: PASS (71/71)
DEMO COMMAND: python demo.py --camera 0 --mode real --port /dev/cu.usbserial-XXXX
```

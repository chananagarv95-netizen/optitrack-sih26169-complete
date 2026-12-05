# OptiTrack Methodology (SIH26169)

Mirror of the web page **/research** (nav label "Methodology"). Page source: `src/app/research/page.tsx`; content and every labelled claim: `src/components/methodology/data.ts` (this file is generated from it by `node src/components/methodology/gen-md.mjs`). Related pages: /guide, /benchmark, /dashboard.

**Claim labels.** MEASURED = observed on this software or on the physical rig · CALCULATED = derived by a stated formula · SIMULATED = closed-loop runs of the virtual system · SOURCE-REPORTED = read from the named source (PS text, code constant or report) · UNKNOWN = not yet measured or verified.

**Source roots.** `web:` = DARKHORSE-TIER1-IMPL/optitrack-web · `hw:` = OPTITRACK-REAL-CAMERA-IMPL/software · `research:` = DARKHORSE-RESEARCH-2026-09-29 (all under ~/SIH-Optical-Tracking-Phase1).

Tracker performance numbers are SIMULATED on the PS profile unless labelled MEASURED. Physical results come from the cardboard backup gimbal with a phone camera; the 3D-printed gimbal and its Codex firmware are software-only so far. **PS compliance is not claimed.**

## 01 Problem

A free-space optical link is carried by a very narrow beam, so before fine pointing can take over, a coarse stage must keep the remote terminal inside the camera field of view. SIH26169 asks for that stage in software: observe the scene, acquire and detect the beacon, estimate its position, and continuously re-point a virtual pan-tilt camera, under noise, jitter, atmosphere and platform motion.

The software must also run as a standalone application, generate its own performance log, and for **Benchmark Performance-2** bypass its PTZ camera and take the evaluators' MP4 files as input to the same coarse pointing system. OptiTrack keeps both paths on one loop: the virtual camera and MP4 files for the PS benchmarks, and a real phone camera driving an ESP32 pan/tilt rig to show the same tracker on hardware.

**What the PS requires**

- **SOURCE-REPORTED** — Scene (screen) at least 2000 x 2000 px; camera 640 x 480 px; FOV default 4 deg x 3 deg; camera update >= 30 Hz; camera starts at the screen centre _(web:docs/audit/ps26169-20260924T192532Z-f310d486/official.txt)_
- **SOURCE-REPORTED** — Max pan and tilt speed 5-10 deg/s (default 5 deg/s); control update >= 20 Hz _(web:docs/audit/ps26169-20260924T192532Z-f310d486/official.txt)_
- **SOURCE-REPORTED** — Acquisition <= 2 s; tracking error <= 10 px; target loss < 5 %; re-acquisition <= 1 s; processing >= 20 FPS _(web:docs/audit/ps26169-20260924T192532Z-f310d486/official.txt)_
- **SOURCE-REPORTED** — Disturbances: salt & pepper (~10 % of image), Gaussian, Poisson noise; noise sd up to 20 px; camera jitter up to +-20 px/frame; haze/fog/rain/low light; platform motion up to +-20 px/frame _(web:docs/audit/ps26169-20260924T192532Z-f310d486/official.txt)_
- **SOURCE-REPORTED** — Evaluation: Functional verification 20 %, Benchmark Performance-1 (given scenarios, centroiding-error log, automatic performance logs) 30 %, Benchmark Performance-2 (.mp4 files at 30 fps; the software must bypass its PTZ camera and take the video as input) 30 %, Technical evaluation 20 % _(web:docs/audit/ps26169-20260924T192532Z-f310d486/official.txt)_

## 02 Architecture

```
INPUT: PHONE USB (UVC / scrcpy)  |  BENCHMARK VIDEO / MP4 (PTZ bypassed, PTS kept)
  -> FRAME INGESTION        (FramePacket / MP4 PTS, one stream)            PARALLEL SERVICES
  -> DETECTION              (sigma-clip, components, centroid)             - FEASIBILITY  (envelope.ts)
  -> PHYSICAL PLAUSIBILITY  (rate x dt + jitter bound)                     - EVIDENCE     (raw logs, verify)
  -> NIS / GATE             (joint chi2(2), pre-decision)                  - REPLAY       (deterministic)
  -> CGT / KF               (CV Kalman, R-hat, bounded Q)                  - CALIBRATION  (px/deg, gain, backlash)
  -> UNCERTAINTY            (99 % ellipse, NIS band)                       - TELEMETRY    (state, NIS, sigma)
  -> TRACK / PREDICT / LOST (estimate lock, reason codes)
  -> SEARCH / REACQ         (hold, warm / cold, spiral)
  -> CONTROL                (PID + feed-forward, limits)
  -> ESP32                  (serial, HOLD / SAFE_STOP)
  -> PAN / TILT             (servos)  --- camera moves with the gimbal ---> back to INPUT (phone path)
```

One loop runs per frame. Frames arrive from the phone over USB or from a benchmark MP4 (the simulation renders into the same boundary), pass the detector, then two gates before the Kalman update: is the candidate physically possible, and is it statistically consistent with the prediction? The state machine decides lock on the estimate, the search supervisor handles loss, and the controller turns the error into pan/tilt commands that the ESP32 executes. With the phone on the gimbal the loop is closed physically; on an MP4 the camera cannot move, so commands are advisory and lock is persistent measurement association. The parallel services read the loop without being part of the decision chain, except calibration, which converts between pixels, real degrees and servo degrees.

Three explicit switches, recorded in every run: **tracker** baseline (default, unchanged) or darkhorse; **search** spiral (default), hybrid / lawnmower / auto (experimental), hold; **run mode** SIMULATION, RECORDED, PHONE_USB, MAC_WEBCAM (explicit only), REAL_HARDWARE (only with a serial port that answered HELLO).

## 03 Why Darkhorse?

- **Baseline:** Detect -> Kalman filter (per-axis NIS gate) -> Frame-count lock -> Control
- **Darkhorse (CGT):** Detect (src/sim/detector.ts) -> Physical plausibility (estimator.ts: REJECT_IMPLAUSIBLE) -> Statistical consistency (joint pre-decision NIS) -> Adaptive uncertainty (R-hat (whiteness-gated), bounded Q) -> Estimate-based lock (stateMachine.ts: |e|+k*sigma, seconds) -> Posterior retention (DEGRADED hold to the coast limit) -> Reacquisition (searchSupervisor.ts: warm / cold) -> Feasibility envelope (src/sim/envelope.ts) -> Evidence / replay (backend/darkhorse.ts, replay scripts)

The baseline trusts every detection that passes one per-axis gate and declares lock after a frame count. Darkhorse separates *could this be the beacon?* from *does it agree with the estimate?*, lets the measurement noise follow observed jitter, locks on the estimate with its uncertainty, keeps the posterior through short losses, labels which PS thresholds are reachable, and leaves a replayable record. The baseline stays selectable and unchanged.

- **MEASURED** — Baseline policy preserved: web engine bit-identical on 5 golden configurations; Python backend baseline bit-identical on 12/12 closed-loop scenarios _(web:docs/darkhorse-tier1/DARKHORSE_IMPLEMENTATION_REPORT.md §12; hw:docs/WORK_SUMMARY_2026-09-30.md)_

## 04 Method A-V

### A. Problem formulation

The tracker estimates the beacon bearing (az, el) from pixels only. The measurement is the encoder pose plus the detected pixel offset converted to an angle; the error the controller removes is estimate minus boresight.

Truth stays outside the loop: the detector receives the rendered frame and the gate, never the target position (TRUTH BOUNDARY in engine.ts and detector.ts). Scorer truth is read only by the evaluator.

The PS thresholds are the pre-registered success rules of every campaign, scored by the evaluator from raw logs; a run that never acquires fails PS-16, PS-17 and PS-18.

- **SOURCE-REPORTED** — Success rules: PS-16 first TRACKING <= 2 s; PS-17 max truth error while TRACKING <= 10 px; PS-18 non-TRACKING time after acquisition < 5 %; PS-19 every loss-to-relock <= 1 s (N/A without a loss); PS-20 core processing >= 20 FPS _(web:docs/darkhorse-tier1/DARKHORSE_IMPLEMENTATION_REPORT.md §3-10)_
- **CALCULATED** — PS profile focal length 320 / tan(2 deg) = 9163.6 px; 1 px = 0.006253 deg; 10 px = 0.0625 deg _(web:docs/darkhorse-tier1/DARKHORSE_IMPLEMENTATION_REPORT.md §6; web:src/backend/darkhorse-runtime.ts)_

Code: `src/sim/engine.ts`, `src/sim/detector.ts`, `src/backend/darkhorse.ts (success rules)`

### B. Optical detection

Classical and deterministic: sigma-clipped background statistics, threshold at background mean + k * sd, 8-connected components with an explicit stack, candidate rejection by area, aspect ratio and a PSF-consistency radius, then a background-subtracted intensity-weighted sub-pixel centroid.

Once a track exists only a window around the prediction is segmented. Step-1 hardening added a smear-aware geometry test (a square target smeared by the slewing camera was otherwise never detected) and an ROI median filter for impulse noise.

On the hardware backend the detector is a colour (red/green) laser-spot detector over the phone frames (demo_phone.py --colour).

- **SOURCE-REPORTED** — Threshold k = 5 sd; one 3 sd clipping pass; blob area 3-900 px; PSF RMS radius 0.5-4.6 px _(web:src/sim/config.ts)_
- **SIMULATED** — Strict (pre-hardening) detector never detected the moving square (0 % on every row); hardening: loss < 5 % +63 points [48, 78] over 40 pairs _(web:docs/darkhorse-tier1/DARKHORSE_IMPLEMENTATION_REPORT.md §8)_
- **SIMULATED** — Salt & pepper 10 %: raw frames 0 % pass on the error and loss rows; ROI median 65 % at ~34 FPS core vs full-frame median 65 % at ~17 FPS (7 parallel campaign workers) _(web:docs/darkhorse-tier1/DARKHORSE_IMPLEMENTATION_REPORT.md §8)_

Code: `src/sim/detector.ts`, `src/sim/imageSynth.ts (preprocess median3_roi)`, `hw: vision/detector.py`

### C. Physical plausibility gate

Gate 1 asks whether the candidate could physically be the beacon: its innovation must not exceed the declared maximum target rate times the time since the last accepted update, plus the declared jitter bound and a margin. A candidate beyond it is REJECT_IMPLAUSIBLE (not the beacon), independent of the statistics.

The jitter bound is an operator-declared operating limit, never the injected truth.

- **SOURCE-REPORTED** — Bound = 12 deg/s x dt + (20 px + 6 px) x IFOV per axis (12 deg/s is above the fastest PS scene motion, ~1.1 deg/s) _(web:src/sim/config.ts)_
- **SIMULATED** — Glint distractor unit check: 0 false locks _(web:docs/darkhorse-tier1/DARKHORSE_IMPLEMENTATION_REPORT.md §3)_

Code: `src/sim/estimator.ts`, `src/sim/config.ts (CGT.maxTargetRateDegS, jitterBoundPx, gateMarginPx)`

### D. NIS gate (statistical adequacy)

Gate 2 computes the joint 2-DOF normalised innovation squared nu^T S^-1 nu before any accept/reject decision, so the logged statistic is not contracted by the gate itself. Both axes are accepted or rejected together.

A physically plausible candidate above the chi-square threshold is treated as a manoeuvre (ACCEPT_MANEUVER: covariance opened, Q raised within bounds), not rejected. The baseline policy keeps its per-axis gate.

- **CALCULATED** — Accept threshold chi2(2 dof, 0.999) = 13.8155 _(web:src/sim/config.ts)_
- **SOURCE-REPORTED** — Baseline per-axis NIS gate 25 _(web:src/sim/config.ts)_
- **MEASURED** — Unit check: logged pre-decision NIS equals nu^T S^-1 nu _(web:docs/darkhorse-tier1/DARKHORSE_IMPLEMENTATION_REPORT.md §3 (scripts/fsoc-darkhorse-check.mjs))_

Code: `src/sim/estimator.ts`, `src/sim/reasons.ts (MEASUREMENT_DECISIONS)`

### E. Adaptive measurement noise (R-hat)

R from detection SNR alone ignores camera jitter, so true detections were rejected by the gate. CGT estimates R by windowed covariance matching over the physically plausible innovations, and lets it grow only while the innovations stay white (lag-1 autocorrelation below a bound): white scatter is noise, correlated lag is a manoeuvre and is handled by Q instead.

- **SOURCE-REPORTED** — Window 60 frames (2 s at 30 Hz); whiteness bound rho <= 0.4; R-hat capped at 16 px _(web:src/sim/config.ts)_
- **SIMULATED** — R-hat converges on +-10 px jitter: 5.6 px vs the uniform sd 5.77 px _(web:docs/darkhorse-tier1/DARKHORSE_IMPLEMENTATION_REPORT.md §3)_
- **SIMULATED** — Jitter stratum: accepted true detections 100 % (CGT) vs 28-61 % (baseline) at +-5..+-20 px _(web:docs/darkhorse-tier1/DARKHORSE_IMPLEMENTATION_REPORT.md §3)_

Code: `src/sim/estimator.ts`, `src/sim/config.ts (CGT.window, whitenessMax, rMaxSigmaPx)`

### F. Bounded process noise (Q)

Process-noise scaling rises by a fixed step per flagged manoeuvre or over-confident frame and decays back otherwise, inside fixed bounds. Shrinking Q below its nominal value was tested and rejected on dev seeds.

- **SOURCE-REPORTED** — Q scale bounded to [1, 16]; step x2 per manoeuvre; decay factor 0.92 back towards 1 _(web:src/sim/config.ts)_
- **SIMULATED** — Lagged sway (rho 0.99): R-hat stays ~0 and Q rises, bounded at 16x _(web:docs/darkhorse-tier1/DARKHORSE_IMPLEMENTATION_REPORT.md §3)_
- **SIMULATED** — Q floors 1/64..1/4 (rejected): 8 false locks under platform motion and nominal <= 10 px passes 53 % -> 47 % _(web:src/sim/config.ts)_

Code: `src/sim/estimator.ts`, `src/sim/config.ts (CGT.qScaleMin/Max/Step/Decay)`

### G. Kalman estimation

A constant-velocity Kalman filter per axis estimates the absolute bearing and rate [theta, theta-dot], not the tracking error, because the target motion is close to constant-velocity while the error is not (the gimbal slews underneath it). With no accepted measurement the filter predicts only.

The Python hardware baseline uses its own Singer-model Kalman filter; in darkhorse mode the Tier-1 TypeScript estimator runs unchanged through a sidecar.

- **SOURCE-REPORTED** — Process noise q = 2.4 deg^2/s^3 _(web:src/sim/config.ts)_

Code: `src/sim/estimator.ts`, `hw: tracker/state_machine.py (baseline), tracker/darkhorse.py (sidecar)`

### H. Covariance, uncertainty ellipse and consistency monitor

The 99 % ellipse of the position covariance is drawn on the dashboard (CGT A/B, Evidence) and on the gimbal console. A consistency monitor compares the window mean of the joint NIS with its 95 % band and reports CONSISTENT, OVERCONFIDENT or UNDERCONFIDENT. Consecutive frames are correlated, so the band is a health indicator, not a hypothesis test.

- **CALCULATED** — Ellipse chi2(2 dof, 0.99) = 9.2103; monitor band [1.5262, 2.5369] = chi2(120) 2.5 % / 97.5 % over 60 _(web:src/sim/config.ts)_
- **SIMULATED** — Monitor: 81 % CONSISTENT windows on model-matched synthetic truth _(web:docs/darkhorse-tier1/DARKHORSE_IMPLEMENTATION_REPORT.md §3)_
- **UNKNOWN** — Ellipse coverage calibration (observed frequency inside the 50/90/99 % ellipses) _(research:DARKHORSE_EVIDENCE_PLAN.md (planned, not yet produced))_

Code: `src/sim/estimator.ts`, `src/components/mission/DarkHorseABWorkspace.tsx`, `src/components/mission/GimbalBridgeWorkspace.tsx`

### I. Estimate-based lock

Lock is declared on the filtered estimate, not on one bright pixel: |e-hat| + k * sigma must be below the lock-enter threshold, with hysteresis to a wider lock-exit threshold and an over-confidence guard. Wrong-target locks (detections on something else) are counted separately from pointing locks (right beacon, line of sight beyond lock-exit).

- **SOURCE-REPORTED** — Lock enter 0.11 deg (17.6 px on the PS camera), lock exit 0.30 deg, k = 1 _(web:src/sim/config.ts; web:src/backend/darkhorse-runtime.ts)_
- **SIMULATED** — Wrong-target locks: 0 in 3,380 confirmation runs, every stratum and arm _(web:docs/darkhorse-tier1/DARKHORSE_IMPLEMENTATION_REPORT.md §4)_

Code: `src/sim/stateMachine.ts`, `src/sim/config.ts (TRACK.lockEnter/lockExit, CGT.lockSigmaK)`

### J. Time-based dwell and retention

Dwell and miss tolerance are in seconds, so lock behaviour does not change with frame rate. Every transition carries a reason code from one shared vocabulary (state machine, telemetry, reports, UI, replay).

- **SOURCE-REPORTED** — Dwell: acquire 0.100 s, lock 0.267 s, unlock 0.400 s, reacquire 0.067 s; miss tolerance 2 frames at 30 Hz (0.067 s) _(web:src/sim/config.ts)_
- **SIMULATED** — Lock time identical at 30 Hz and 60 Hz: 0.367 s vs 0.367 s _(web:docs/darkhorse-tier1/DARKHORSE_IMPLEMENTATION_REPORT.md §4)_

Code: `src/sim/stateMachine.ts`, `src/sim/reasons.ts (TRANSITION_REASONS)`

### K. Posterior retention during short losses

On a dropout the estimator is not reset: DEGRADED coasts on the prediction to the coast limit and keeps the covariance, so a returning beacon is accepted against the retained posterior. An early warm search was tested and rejected because it moved the camera off a still-good prediction.

- **SOURCE-REPORTED** — Coast limit 2.6 s; warm trigger P(in FOV) = 0 (hold to the coast limit) _(web:src/sim/config.ts)_
- **SIMULATED** — 2 s outage: median relock 0.03 s after the beacon returns (CGT) vs 0.57 s (baseline) _(web:docs/darkhorse-tier1/DARKHORSE_IMPLEMENTATION_REPORT.md §5)_
- **SIMULATED** — Reacq <= 1 s pass +17 points [12, 22] (197 pairs); partly definitional: the 2-frame miss tolerance starts the loss clock later _(web:docs/darkhorse-tier1/DARKHORSE_IMPLEMENTATION_REPORT.md §5)_

Code: `src/sim/stateMachine.ts`, `src/sim/searchSupervisor.ts`, `src/sim/config.ts (TRACK.maxCoast, CGT.warmTriggerPInFov)`

### L. Warm and cold reacquisition

After the coast limit the supervisor searches warm around the retained posterior if its 99 % ellipse fits the screen, otherwise cold. Warm search ends after a bounded number of passes, a timeout or an invalid posterior, then falls back to cold (WARM_EXPIRED).

On the PS profile the process noise alone makes the posterior outgrow the screen by the coast limit, so long losses go cold: the measured benefit of this stage is the hold, not the search.

- **CALCULATED** — After a 2.6 s coast sigma = sqrt(q t^3 / 3) = 3.75 deg; 99 % semi-axis 11.4 deg > screen half-diagonal 8.77 deg _(web:docs/darkhorse-search/DARKHORSE_SEARCH_PLANNER_REPORT.md §1)_
- **SIMULATED** — Covariance-bounded vs predicted-centre warm search identical on all 480 occlusion runs; simpler predicted-centre is the default (stop rule) _(web:docs/darkhorse-tier1/DARKHORSE_IMPLEMENTATION_REPORT.md §5)_

Code: `src/sim/searchSupervisor.ts`, `src/sim/controller.ts (CoverageSearch, SpiralSearch)`

### M. Search planner — SPIRAL = DEFAULT; HYBRID / LAWNMOWER / AUTO = EXPERIMENTAL, NOT PROMOTED

The default cold search is the existing expanding spiral. The T1-C+ study added an FOV-aware planner (boustrophedon lawnmower lanes, concentric rings, mass-rate greedy) and a hybrid: lawnmower at cold start, the existing spiral around the loss point for one spiral cycle after a loss.

The hybrid improved cold acquisition on fresh seeds but is NOT PROMOTED: the pre-registered promotion rule requires zero feasibility contradictions and the confirmation produced one (a late lock scored over 2 TRACKING frames where the envelope assumed the whole run; an envelope assumption gap, left open). Pointing locks were also higher, most of them in pairs where the spiral never acquired.

The hardware runtime exposes spiral (default), hybrid, lawnmower, auto (hybrid when the boresight range exceeds one lane pitch on some axis, else spiral; the resolved mode is recorded) and hold (no search motion).

- **SOURCE-REPORTED** — Planner lanes at 0.8 x FOV pitch (20 % overlap), flown at 0.9 x slew limit; hybrid local phase 6.95 s (one spiral cycle) _(web:docs/darkhorse-search/DARKHORSE_SEARCH_PLANNER_REPORT.md §2; web:src/backend/darkhorse-runtime.ts)_
- **SIMULATED** — Existing spiral covers at most 48 % of the screen in 15 s; 58 % of its search frames request more than the 5 deg/s slew _(web:docs/darkhorse-search/DARKHORSE_SEARCH_PLANNER_REPORT.md §1)_
- **SIMULATED** — Hybrid vs spiral (confirmation, 3,960 runs, fresh seeds): restricted-mean acquisition -3.33 s [-3.66, -2.99]; acquired within the run 99.2 % vs 66.4 %; PS-16 16.4 % vs 2.5 %; recovery after return -0.006 s [-0.029, +0.016] (unchanged) _(web:docs/darkhorse-search/DARKHORSE_SEARCH_PLANNER_REPORT.md)_
- **SIMULATED** — Lawnmower alone (dev-v1): recovery after the target reappears 1.6-1.8 s slower _(web:src/sim/config.ts)_
- **SIMULATED** — Feasibility contradictions: 1 (confirmation run 824db370cc7d7af27ba7: lock at 14.967 s, 2 TRACKING frames, both within 10 px) _(web:docs/darkhorse-search/DARKHORSE_SEARCH_PLANNER_REPORT.md)_
- **SIMULATED** — Pointing-lock events (right beacon, LOS beyond lock-exit): 16 hybrid vs 4 spiral over 1,320 runs per arm; 12 of the 16 in pairs where the spiral never acquired; wrong-target locks 0 vs 0 _(web:docs/darkhorse-search/DARKHORSE_SEARCH_PLANNER_REPORT.md)_

Code: `src/sim/searchPlanner.ts`, `src/sim/searchSupervisor.ts`, `src/backend/darkhorse-runtime.ts (SEARCH_MODES)`, `hw: demo_phone.py --search`

### N. PS feasibility envelope

Pure analytic functions label each PS row FEASIBLE, INFEASIBLE_UNDER_ASSUMPTIONS or UNKNOWN from the FOV, slew, dwell, jitter, q and the occlusion schedule, with units and assumptions stated. A measured PASS in an INFEASIBLE cell is an ENVELOPE_CONTRADICTION and blocks publication until reviewed. Occlusion bounds are conditional on lock before the outage.

- **CALCULATED** — Ideal sweep from a cold start covers <= 45 % of the screen in 2 s at 5 deg/s with a 4 x 3 deg FOV _(web:docs/darkhorse-tier1/DARKHORSE_IMPLEMENTATION_REPORT.md §6, §10)_
- **CALCULATED** — Jitter floor at +-20 px: 16.33 px RMS / 28.28 px peak; "max <= 10 px" unreachable above ~7 px independent jitter (RMS form above ~12 px) _(web:docs/darkhorse-tier1/DARKHORSE_IMPLEMENTATION_REPORT.md §6, §10)_
- **SIMULATED** — Envelope contradictions: 0 in 3,380 Tier-1 confirmation runs (after the conditional-bound fix; dev found 45) _(web:docs/darkhorse-tier1/DARKHORSE_IMPLEMENTATION_REPORT.md §6)_
- **MEASURED** — Envelope evaluation cost ~7 us per call (Apple M2, Node 24) _(web:docs/darkhorse-tier1/DARKHORSE_IMPLEMENTATION_REPORT.md §11)_

Code: `src/sim/envelope.ts`, `src/backend/search-feasibility.ts`, `dashboard Evidence mode`

### O. Controller

PID on the estimated error plus feed-forward of the estimated target rate; the derivative term uses (estimated target rate - gimbal rate) instead of differentiating a noisy error; conditional-integration anti-windup; per-axis rate and acceleration limits in the actuator model.

On the cardboard rig the controller ignores errors below half a servo step, because the firmware moves in whole degrees and chasing a smaller error only hunts between neighbouring steps.

- **SOURCE-REPORTED** — kp / ki / kd = 4.6 / 0.55 / 0.42; feed-forward 0.96 _(web:src/sim/config.ts)_
- **SOURCE-REPORTED** — Rig deadband 0.5 deg (half a whole-degree step) _(hw:docs/real-camera-test/calibration/profile_cardboard.json + verify_profile.txt)_

Code: `src/sim/controller.ts`, `src/sim/actuator.ts`, `hw: config (control.deadband_deg)`

### P. USB phone-camera pipeline

PHONE -> USB -> MAC -> FRAME PIPELINE -> DETECTOR -> DARKHORSE -> CONTROLLER -> ESP32 -> PAN/TILT. One authoritative FramePacket stream feeds tracker, display and recorder; nothing opens the camera twice. PHONE_UVC (phone as USB webcam) is preferred, PHONE_SCRCPY (camera over adb) is the fallback, and the phone source never falls back to the Mac webcam.

Darkhorse runs in the Python loop through a Node sidecar that executes the vendored, SHA-pinned Tier-1 runtime. It works in pixel-equivalent angles so every Tier-1 threshold keeps its pixel size on the phone camera. No answer within the reply timeout latches SAFE_STOP.

- **MEASURED** — realme P3 5G over scrcpy: 30 fps at 640x480, 1280x720 and 1920x1080; ~115 ms capture-to-host; 0 frames dropped _(hw:docs/WORK_SUMMARY_2026-09-30.md)_
- **SOURCE-REPORTED** — scrcpy capture timestamps mapped to the Mac clock within a +-7-14 ms bound; PHONE_UVC latency not measured _(hw:docs/PHONE_USB_CAMERA.md)_
- **SOURCE-REPORTED** — Sidecar reply timeout 250 ms -> SAFE_STOP (tested by killing the sidecar mid-run) _(hw:docs/DARKHORSE_RUNTIME_MODES.md)_

Code: `hw: camera/select.py, camera/scrcpy.py, camera/packet.py`, `hw: tracker/darkhorse.py + vendor/darkhorse_runtime`, `src/backend/darkhorse-runtime.ts`

### Q. ESP32 and servo control

The cardboard backup gimbal runs its ESP32 test firmware (BOTH p t / STOP / STATUS) through --protocol cardboard; the Codex protocol stays authoritative for the 3D-printed gimbal, which is software-only so far. The host steps large moves at its own rate because a single large firmware jump once dropped the USB link.

The browser Gimbal (ESP32) tab reaches the rig through a local bridge: 127.0.0.1 only, a per-run key, an origin check, and servos HOLD if the page stops polling.

- **MEASURED** — Firmware window +-20 deg (servo 70-110), whole-degree steps, 20-30 deg/s sweep; host rate 20 deg/s _(hw:docs/WORK_SUMMARY_2026-09-30.md)_
- **MEASURED** — First rig test: pan direction reversed (fixed with pan_sign = -1); median command round trip 117 ms because the firmware replies after the servo arrives _(hw:docs/CARDBOARD_RIG_TEST.md)_
- **MEASURED** — A 20 deg one-step firmware move on USB power once dropped the USB link; goto() and home() now step at the host rate _(hw:docs/WORK_SUMMARY_2026-09-30.md)_
- **SOURCE-REPORTED** — Bridge holds the servos if the page stops polling for 3 s (with --no-display) _(hw:docs/WEB_GIMBAL_CONSOLE.md)_

Code: `hw: serial_protocol/cardboard.py, cardboard_test.py, pan_range_test.py`, `hw: web_bridge.py`, `src/components/mission/GimbalBridgeWorkspace.tsx`

### R. Evidence and recording

Simulation campaigns write a pre-registered plan (cells, seeds, arms, success rules) before the first run, keep every raw log, and compute verdicts from the logs only, with Clopper-Pearson intervals for pass rates and paired bootstrap intervals for A/B deltas. A pairing guard refuses a comparison when physics, engine or seed differ. Recompute & verify rebuilds every summary field from the raw logs.

Every hardware run writes run.json, telemetry.csv, frames.csv, darkhorse.jsonl, serial_wire.log and annotated.mp4.

- **MEASURED** — Tier-1 confirmation: 99 cells, 3,380 runs, confirmation seeds never used for tuning; recompute & verify 0 differences; a tampered verdict is detected (unit test) _(web:docs/darkhorse-tier1/DARKHORSE_IMPLEMENTATION_REPORT.md §3-10)_
- **CALCULATED** — Clopper-Pearson check values: 0/10 -> [0, 0.3085]; 5/10 -> [0.1871, 0.8129] _(web:docs/darkhorse-tier1/DARKHORSE_IMPLEMENTATION_REPORT.md §7)_

Code: `src/backend/darkhorse.ts`, `scripts/fsoc-darkhorse-campaign.mjs, -verify.mjs, -report.mjs`, `src/backend/darkhorse-routes.ts`, `hw: evidence.py, runs/phone-*`

### S. Deterministic replay

The engine is deterministic for a given configuration and seed, and arms share identical exogenous streams (truth path, jitter, occlusion). A campaign failure can be replayed to its first failing frame from the CLI, or re-simulated in the dashboard Evidence mode. On hardware, replay_tracker.py re-runs the tracker over a recorded run and checks every decision.

- **MEASURED** — Three sampled confirmation failures replay IDENTICAL to their first failing frame and envelope reason _(web:docs/darkhorse-tier1/DARKHORSE_IMPLEMENTATION_REPORT.md §7 (docs/darkhorse-tier1/checks/replay-*.txt))_
- **MEASURED** — Release engine reproduces 57/57 stratified confirmation runs bit-for-bit _(web:docs/darkhorse-tier1/DARKHORSE_IMPLEMENTATION_REPORT.md §3 (checks/engine-equivalence.json))_

Code: `scripts/fsoc-darkhorse-replay.mjs`, `src/components/mission/DarkHorseEvidenceWorkspace.tsx`, `hw: replay_tracker.py`

### T. Calibration (camera, pan, tilt, backlash, actuator limits)

cardboard_calibrate.py measures the real tilt against the phone accelerometer and the camera scale from image shift, then verifies the compensated profile on a fixed target set. Pan compensation is NOT APPLIED: the pan measurement was inconsistent (one image-match failure), and uncompensated pan is already below 1 deg RMS.

- **MEASURED** — Camera 18.95 px per real deg at 1280x720 (the prior guess was 18.3) _(hw:docs/real-camera-test/calibration/profile_cardboard.json + verify_profile.txt; hw:docs/WORK_SUMMARY_2026-09-30.md)_
- **MEASURED** — Tilt gain 0.876 real deg per servo deg; tilt backlash 2.08 servo deg; level at servo 89.5 _(hw:docs/real-camera-test/calibration/profile_cardboard.json + verify_profile.txt)_
- **MEASURED** — Compensated tilt pointing RMS 1.45 -> 0.78 deg (worst 2.48 -> 1.40 deg), reproduced twice _(hw:docs/real-camera-test/calibration/profile_cardboard.json + verify_profile.txt; hw:docs/WORK_SUMMARY_2026-09-30.md)_
- **MEASURED** — Uncompensated pan RMS 0.83-0.94 deg (two passes) _(hw:docs/real-camera-test/calibration/profile_cardboard.json + verify_profile.txt)_
- **MEASURED** — Pan reach -19.8 deg / +19.5 deg real against the +-20 deg firmware limit _(hw:docs/WORK_SUMMARY_2026-09-30.md)_

Code: `hw: cardboard_calibrate.py, phone_level.py, pan_range_test.py`, `hw: docs/real-camera-test/calibration/profile_cardboard.json`

### U. Failure classification

Every frame records a measurement decision (e.g. REJECT_IMPLAUSIBLE, ACCEPT_NOISE_ADAPT) and every transition a reason (e.g. DROPOUT, REACQUIRED_WARM). The evaluator classifies each PS row as PASS, N/A, FEASIBILITY_FAIL (envelope says unreachable), IN_ENVELOPE_FAILURE (a tracker defect to investigate) or ENVELOPE_CONTRADICTION. A search failure is classified in a fixed order: FALSE_LOCK, INFEASIBLE_PHYSICS, COMMAND_LIMIT, SEARCH_TIMEOUT, DETECTOR_FAILURE, FILTER_FAILURE, UNKNOWN.

- **SIMULATED** — Spiral confirmation: 255 of 760 cold runs never acquired within 15 s; 198 of them classified COMMAND_LIMIT _(web:docs/darkhorse-search/DARKHORSE_SEARCH_PLANNER_REPORT.md §Final status)_
- **SIMULATED** — Tier-1 first-failure causes: 1,684 never acquired within 15 s; 1,601 acquired after 2 s; 51 loss > 5 %; 15 error > 10 px _(web:docs/darkhorse-tier1/DARKHORSE_IMPLEMENTATION_REPORT.md §9)_

Code: `src/sim/reasons.ts`, `src/backend/darkhorse.ts (classification)`

### V. Safety state machine (hardware)

PREVIEW: camera and tracker run, no motion. ARM -> TRACK: only on the operator's TRACK command with a healthy link. HOLD on loss or dropout: the servos keep their pose with PWM on (following the coasting prediction had driven the gimbal into its end stops). SAFE_STOP: latched on a serial fault or a runtime failure/timeout. E-STOP: latched, immediate (key x).

REAL_HARDWARE cannot be selected without a serial port that answered HELLO; a mock actuator is never labelled real and a Mac webcam is never labelled phone.

- **MEASURED** — Python test suite: 212 passed, 2 skipped (the opt-in live-camera tests) _(hw:docs/WORK_SUMMARY_2026-09-30.md)_

Code: `hw: pipeline.py, demo_phone.py`, `hw: docs/DARKHORSE_RUNTIME_MODES.md (run modes)`, `hw: tests/test_web_bridge.py`

## 05 Why these features exist

Each feature traces from a preserved research observation to the engineering problem, the code, the measured effect and its verification status. A feature with no measured benefit is reported as such.

| Feature | Research observation | Engineering problem | OptiTrack implementation | Measurable benefit | Verification status |
|---|---|---|---|---|---|
| CGT (two gates + adaptive R/Q) | OptiTrack diagnostics: at +-5 px jitter the detector found the beacon in 100 % of frames but the NIS gate accepted 59.6 %, and the loop never held lock at +-10 px and above (experiments/jitter-*.json). A public implementation reports 0 % lock at 20 px jitter in its own notes. **[SIMULATED]** | Fixed SNR-based R ignores jitter, so true detections were rejected; the NIS gate was the only identity test. | src/sim/estimator.ts: physical gate, joint NIS, whiteness-gated R-hat, bounded Q (CGT params in config.ts); the same code runs on hardware via the sidecar. | Jitter stratum loss < 5 % +42 points [37, 47]; truth-verified lock +21.2 points; accepted true detections 100 % **[SIMULATED]** | Pre-registered confirmation on fresh seeds, recompute & verify 0 differences. PS-17 remains infeasible above ~7 px jitter for either arm. Not yet measured on real footage. |
| NIS (pre-decision, joint) + consistency monitor | Post-gate NIS is contracted by the gate itself (Barak Or, arXiv 2512.18508, VERIFIED preprint); covariance consistency is textbook practice (Bar-Shalom et al. 2001). NIS gates are also present in several public SIH26169 implementations, so this is not a novelty claim. **[SOURCE-REPORTED]** | A contracted, per-axis post-gate statistic hides over-confidence and can reject a real manoeuvre. | src/sim/estimator.ts: joint nu^T S^-1 nu logged before the decision; ACCEPT_MANEUVER above chi2(0.999) when physically plausible; window monitor with a derived band. | Monitor 81 % CONSISTENT windows on model-matched truth; UNDERCONFIDENT detected for a zero-acceleration target **[SIMULATED]** | Unit-tested (scripts/fsoc-darkhorse-check.mjs). The band is a health indicator, not a hypothesis test. |
| Uncertainty (99 % ellipse, sigma in the lock test) | Public demos show uncertainty numerically (1-sigma + NIS) or as an image ellipse in code; no covariance-bounded region was seen in the sampled frames of 12 demo videos. Research: the coarse stage should hand over a bearing and its uncertainty (Kaymak et al. 2018, CITED-ONLY). **[SOURCE-REPORTED]** | An operator cannot see how sure the tracker is, and a lock on a single bright pixel can be premature. | Ellipse from the filter covariance on the dashboard and gimbal console; lock requires \|e-hat\| + sigma < lock-enter (stateMachine.ts). | Wrong-target locks 0 in 3,380 confirmation runs **[SIMULATED]** | Ellipse coverage calibration (50/90/99 %) is planned, not yet produced: UNKNOWN. |
| Posterior-driven search | Search effort should follow the uncertainty distribution (Hechenblaikner, Applied Optics 2021; Bashir & Alouini, arXiv 2001.04010; both VERIFIED) - but both model a narrow beam footprint, so the pitch here comes from the camera FOV. Covariance-shaped search is present in public implementations. **[SOURCE-REPORTED]** | Resetting the estimator at a loss discarded the best information about where the target went. | src/sim/searchSupervisor.ts: warm search around the retained posterior (CoverageSearch), cold fallback; planner warm pass ordered by the posterior. | No measured benefit on the PS profile: covariance vs predicted-centre identical on 480 runs; the posterior outgrows the screen by the coast limit **[SIMULATED]** | Implemented and tested; the stop rule kept the simpler predicted-centre default. Reported as no gain. |
| Reacquisition (hold + warm/cold) | Baseline: a 1 s dropout took 1.033 s to reacquire (dropout-1s.json), just outside PS-19. Warm/cold start vocabulary from the SDA OCT standard (VERIFIED by search; its <= 100 s bound is far looser than the PS). **[SIMULATED]** | PS-19 asks for <= 1 s re-acquisition; resetting and restarting the spiral wastes the retained estimate. | stateMachine.ts + searchSupervisor.ts: DEGRADED hold to the coast limit, 2-frame miss tolerance, REACQUIRED_WARM / RELOCKED / REACQUIRED_COLD reasons. | 2 s outages: relock 0.03 s after the beacon returns vs 0.57 s (medians) **[SIMULATED]** | Confirmation campaign; the 1 s "0 % -> 100 %" gain is partly definitional and is reported beside recovery-after-reappearance. On hardware HOLD-on-loss is implemented, not benchmarked. |
| PS feasibility envelope | A public implementation shows a pre-run "likely untrackable" heuristic; others describe robustness envelopes. OptiTrack's own mentor study derived a coverage bound for acquisition in 2 s. **[SOURCE-REPORTED]** | Separate thresholds that are physically unreachable under the declared assumptions from tracker defects. | src/sim/envelope.ts: analytic label per PS row on every campaign run, checked against the measured outcome. | Explains the dominant failure: an ideal cold sweep covers <= 45 % of the screen in 2 s; 520 runs labelled PS-17 INFEASIBLE by the jitter floor **[CALCULATED]** | Hand-checked values; 0 contradictions in 3,380 Tier-1 runs; 1 in the T1-C+ confirmation (assumption gap, open). |
| Deterministic replay | Failure replay was not seen in any of the 12 public demo videos (one marks it FUTURE, one claims it in a README). **[SOURCE-REPORTED]** | Evaluators ask to see a failure; it must be reproducible frame by frame, not re-described. | scripts/fsoc-darkhorse-replay.mjs, dashboard Evidence mode, hw replay_tracker.py. | 3 sampled failures replay IDENTICAL to the first failing frame; 57/57 runs bit-for-bit on the release engine **[MEASURED]** | Automated check logs in docs/darkhorse-tier1/checks/. |
| Evidence (pre-registration + recompute & verify) | One public implementation declares cases, seeds and the success rule on screen before a benchmark and recomputes every summary field from raw logs (video 3:20-4:30). The behaviour was adopted; no code was used. **[SOURCE-REPORTED]** | A summary number must be traceable to raw logs and to a rule fixed before the result was known. | src/backend/darkhorse.ts (plan.json, verdicts from logs, pairing guard), scripts/fsoc-darkhorse-verify.mjs, darkhorse-routes.ts. | 3,380 raw logs rebuilt, 0 differences; tampered verdict detected **[MEASURED]** | Clean-install re-verification of confirm-v2: 0 differences. |

## 06 Design-space review

What public SIH26169 implementations were observed to do, next to the approach OptiTrack took. Not a ranking; no scores are compared (metric definitions and geometry differ). Observations are SOURCE-REPORTED from research:COMPETITOR_VIDEO_INSIGHTS.md, research:_raw/INDEPENDENT_GITHUB_YT_FINDINGS.md and research:COMPETITOR_FEATURE_GAP_MATRIX.md (frames sampled every 10 s, shallow code reads), plus one visit to a public site on 2026-09-30. Per-source accounting: [COMPETITOR_FEATURE_ACCOUNTING.md](COMPETITOR_FEATURE_ACCOUNTING.md).

| Feature | Observed in public implementations | OptiTrack approach |
|---|---|---|
| Uncertainty display | Numeric 1-sigma and live NIS on screen; an image-plane ellipse in code; a covariance-ellipse screen described in a README. | 99 % ellipse from the filter covariance plus a NIS consistency band; sigma also enters the lock test. |
| Explicit recovery state | RECOVER / REACQUIRING states, a 7-state FSM, a "beacon lost - prediction active" banner. | DEGRADED / LOST / REACQUIRE with a reason code on every transition, shared by UI, logs and replay. |
| FOV-aware / raster search | FOV-derived boustrophedon grid; FOV-tiled raster drawn on a map; spiral trails. | Spiral default; FOV-aware lawnmower and hybrid evaluated in a pre-registered study and NOT PROMOTED (one feasibility contradiction). |
| Benchmark matrices | Pre-registered case/seed benches; same-seed multi-algorithm comparisons; multi-seed ablations; a motion x noise-tier matrix runner. | Pre-registered paired campaigns with a physics-fingerprint guard, Clopper-Pearson / bootstrap intervals and failures kept. |
| Multi-beacon scenarios | Multi-target add/select, a designated beacon in a swarm, decoys with coded identity, 1-5 beacons with a priority rule. | One designated target (PS mandatory); star field and glint as distractors; multi-beacon not implemented in the engine. |
| Disturbance controls | Seeded fault schedules, forced-blind hotkeys, PS preset buttons. | Full PS disturbance set, seeded and identical across arms, plus a live failure-injection console. |
| Automated reports | CSV / JSON / PDF exports are common. | Per-run JSON / CSV / NDJSON reports, campaign raw logs with recompute & verify, per-run hardware evidence folders. |
| Failure replay | Not seen in the sampled demo videos; marked FUTURE or claimed in a README. | Deterministic replay to the first failing frame (CLI, dashboard, hardware runs). |
| Explicit feasibility | A pre-run trackability heuristic; envelope engines or surrogates. | Analytic per-row label with stated assumptions, checked against measured outcomes for contradictions. |
| HIL / live camera | No hardware or live camera in 12 sampled demo videos; a webcam mode on one public site (observed 2026-09-30). | Phone USB camera and ESP32 cardboard gimbal with measured calibration; web gimbal console; 3D-printed gimbal software-only. |

## 07 Benchmarking

### Benchmark Performance-2: MP4 input — IMPLEMENTED

The MP4 path bypasses the virtual PTZ camera: decoded frames keep their source PTS and native coordinates and enter the same detector and tracker. Centroid error is scored only against an imported reference; without one the residual is reported as a residual, never as error against truth. CGT runs on the video path with the time-based association lock.

- **SOURCE-REPORTED** — Compliance matrix: B2-01 MP4 input and B2-02 PTZ bypass PASS; B2-03..05 (scoring against evaluator references, full evidence) PARTIAL: no evaluator Benchmark-2 files exist yet _(web:docs/PS26169_COMPLIANCE_MATRIX.md; web:docs/darkhorse-tier1/DARKHORSE_IMPLEMENTATION_REPORT.md §14)_
- **SIMULATED** — Synthetic +-12 px jittered recording: 0 % lock (baseline) vs 98 % (CGT); not yet run on real footage _(web:docs/darkhorse-tier1/DARKHORSE_IMPLEMENTATION_REPORT.md §3, §14)_

### Real-video library — SEE /benchmark

Real recordings are presented on the Benchmark page with their provenance. This page makes no performance claim for them. See /benchmark.

### Simulation campaigns (Benchmark Performance-1 style) — IMPLEMENTED

PS profile defaults (section 1), 15 s runs from a random start, paired baseline vs CGT arms on identical exogenous streams, pre-registered success rules, intervals on every row.

- **SIMULATED** — Jitter stratum (440 pairs): loss < 5 % +42 points [37, 47]; truth-verified lock +21.2 points [18.5, 24.0]; wrong-target locks unchanged (0) _(web:docs/darkhorse-tier1/DARKHORSE_IMPLEMENTATION_REPORT.md §3)_
- **SIMULATED** — Nominal, rectangle, noise and atmosphere strata: CGT = baseline (paired delta 0 on every row) _(web:docs/darkhorse-tier1/DARKHORSE_IMPLEMENTATION_REPORT.md §4, §8)_
- **SIMULATED** — Overall PASS of all five PS rows: 0-1 % in every stratum for both arms, driven by acquisition <= 2 s from a random start _(web:docs/darkhorse-tier1/DARKHORSE_IMPLEMENTATION_REPORT.md §9-10)_
- **MEASURED** — Core processing: median 129 FPS per campaign run under 7 parallel workers; 108 of 3,380 runs below 20 FPS (full-frame-median S&P and combined-max cells) _(web:docs/darkhorse-tier1/DARKHORSE_IMPLEMENTATION_REPORT.md §11)_

### Disturbances and fault injection — IMPLEMENTED

Salt & pepper, Gaussian and Poisson noise, camera jitter (excursion or bounded-step semantics), haze/fog contrast loss, platform motion and scheduled occlusions, all seeded; the dashboard failure-injection console injects faults live.

### Multiple beacons — NOT IMPLEMENTED IN THE ENGINE

One designated target (PS mandatory; multiple targets are optional in the PS). Distractors in simulation are the world-fixed star field and an extended glint, which the PSF-consistency test rejects.

- **SOURCE-REPORTED** — PS row 8 (multiple targets, optional): PARTIAL, single target only _(web:docs/SIH26169_TRACEABILITY.md)_

## 08 Limitations

- **MEASURED** — Cardboard rig reach is +-20 deg per axis, set by firmware whose source is not on the Mac; in the first web-console session 76 % of the time was spent at an end stop because the laser moved beyond reach _(hw:docs/WORK_SUMMARY_2026-09-30.md)_
- **CALCULATED** — Whole-degree firmware steps limit this rig to ~0.8 deg best pointing (0.88 deg real tilt per step), so full Darkhorse lock is rare on it; the Codex firmware for the 3D-printed rig uses centidegrees _(hw:docs/WORK_SUMMARY_2026-09-30.md; hw:docs/real-camera-test/calibration/profile_cardboard.json + verify_profile.txt)_
- **MEASURED** — Servo sweep 20-30 deg/s: a laser moving faster is lagged (first session: laser median 28 deg/s) _(hw:docs/WORK_SUMMARY_2026-09-30.md)_
- **MEASURED** — Tilt backlash 2.08 servo deg; a 1 deg command does not reliably move the camera on this rig _(hw:docs/real-camera-test/calibration/profile_cardboard.json + verify_profile.txt; hw:docs/CARDBOARD_RIG_TEST.md)_
- **MEASURED** — Phone camera latency ~115 ms capture-to-host; latency lead (aim-ahead) is not enabled (lead_fraction 0.0) _(hw:docs/WORK_SUMMARY_2026-09-30.md; hw:config/default.json)_
- **MEASURED** — First web-console closed-loop session: moving-target error median 4.8 deg, one Darkhorse lock (21 frames); not a controlled benchmark _(hw:docs/WORK_SUMMARY_2026-09-30.md)_
- **UNKNOWN** — Not verified yet: real servos driven from the web Gimbal tab (only the mock was driven), a long steady run inside the +-20 deg window, the 3D-printed gimbal + Codex firmware (software-only) _(hw:docs/WORK_SUMMARY_2026-09-30.md)_
- **SOURCE-REPORTED** — All tracker performance numbers on this page other than the rig rows are SIMULATED on the PS profile in 15 s runs; the PS default run is 60 s, so absolute rates do not transfer _(web:docs/darkhorse-tier1/DARKHORSE_IMPLEMENTATION_REPORT.md §14)_
- **SOURCE-REPORTED** — CGT on the video path is verified on synthetic jittered recordings only; the sealed real clips were not re-run _(web:docs/darkhorse-tier1/DARKHORSE_IMPLEMENTATION_REPORT.md §14)_
- **SOURCE-REPORTED** — Standalone executable (DEL-01): a one-command launcher that needs Node.js, tested on macOS; Linux/Windows not tested _(web:docs/darkhorse-tier1/DARKHORSE_IMPLEMENTATION_REPORT.md §13)_

## Claim audit

Every quantitative statement on the page is a labelled claim with its source; the page body text carries no unlabelled numbers except confidence levels (99 %, 95 %) that are defined by a labelled claim. Each claim below was checked against its source on 2026-09-30.

**Totals:** 99 claims — SOURCE-REPORTED 32 · MEASURED 24 · CALCULATED 9 · SIMULATED 32 · UNKNOWN 2.

**Corrections made during the audit:** numbers moved out of body text into labelled claims (success rules, planner pitch/speed, pointing-lock counts, the USB-drop observation); "16 vs 4" restated as pointing-lock *events* (the source counts events in 7 runs); the baseline NIS gate split from the CALCULATED chi-square quantile (it is a configured constant); the Q decay restated as a factor toward 1 (its per-frame schedule is not asserted); multi-beacon support stated as not implemented (PS row 8 PARTIAL); ellipse coverage calibration labelled UNKNOWN (planned, not produced); warm/posterior search reported with no measured benefit.

| # | Section | Claim | Source | Label |
|---|---|---|---|---|
| 1 | 01 Problem | Scene (screen) at least 2000 x 2000 px; camera 640 x 480 px; FOV default 4 deg x 3 deg; camera update >= 30 Hz; camera starts at the screen centre | web:docs/audit/ps26169-20260924T192532Z-f310d486/official.txt | SOURCE-REPORTED |
| 2 | 01 Problem | Max pan and tilt speed 5-10 deg/s (default 5 deg/s); control update >= 20 Hz | web:docs/audit/ps26169-20260924T192532Z-f310d486/official.txt | SOURCE-REPORTED |
| 3 | 01 Problem | Acquisition <= 2 s; tracking error <= 10 px; target loss < 5 %; re-acquisition <= 1 s; processing >= 20 FPS | web:docs/audit/ps26169-20260924T192532Z-f310d486/official.txt | SOURCE-REPORTED |
| 4 | 01 Problem | Disturbances: salt & pepper (~10 % of image), Gaussian, Poisson noise; noise sd up to 20 px; camera jitter up to +-20 px/frame; haze/fog/rain/low light; platform motion up to +-20 px/frame | web:docs/audit/ps26169-20260924T192532Z-f310d486/official.txt | SOURCE-REPORTED |
| 5 | 01 Problem | Evaluation: Functional verification 20 %, Benchmark Performance-1 (given scenarios, centroiding-error log, automatic performance logs) 30 %, Benchmark Performance-2 (.mp4 files at 30 fps; the software must bypass its PTZ camera and take the video as input) 30 %, Technical evaluation 20 % | web:docs/audit/ps26169-20260924T192532Z-f310d486/official.txt | SOURCE-REPORTED |
| 6 | 03 Why Darkhorse? | Baseline policy preserved: web engine bit-identical on 5 golden configurations; Python backend baseline bit-identical on 12/12 closed-loop scenarios | web:docs/darkhorse-tier1/DARKHORSE_IMPLEMENTATION_REPORT.md §12; hw:docs/WORK_SUMMARY_2026-09-30.md | MEASURED |
| 7 | 04 A. Problem formulation | Success rules: PS-16 first TRACKING <= 2 s; PS-17 max truth error while TRACKING <= 10 px; PS-18 non-TRACKING time after acquisition < 5 %; PS-19 every loss-to-relock <= 1 s (N/A without a loss); PS-20 core processing >= 20 FPS | web:docs/darkhorse-tier1/DARKHORSE_IMPLEMENTATION_REPORT.md §3-10 | SOURCE-REPORTED |
| 8 | 04 A. Problem formulation | PS profile focal length 320 / tan(2 deg) = 9163.6 px; 1 px = 0.006253 deg; 10 px = 0.0625 deg | web:docs/darkhorse-tier1/DARKHORSE_IMPLEMENTATION_REPORT.md §6; web:src/backend/darkhorse-runtime.ts | CALCULATED |
| 9 | 04 B. Optical detection | Threshold k = 5 sd; one 3 sd clipping pass; blob area 3-900 px; PSF RMS radius 0.5-4.6 px | web:src/sim/config.ts | SOURCE-REPORTED |
| 10 | 04 B. Optical detection | Strict (pre-hardening) detector never detected the moving square (0 % on every row); hardening: loss < 5 % +63 points [48, 78] over 40 pairs | web:docs/darkhorse-tier1/DARKHORSE_IMPLEMENTATION_REPORT.md §8 | SIMULATED |
| 11 | 04 B. Optical detection | Salt & pepper 10 %: raw frames 0 % pass on the error and loss rows; ROI median 65 % at ~34 FPS core vs full-frame median 65 % at ~17 FPS (7 parallel campaign workers) | web:docs/darkhorse-tier1/DARKHORSE_IMPLEMENTATION_REPORT.md §8 | SIMULATED |
| 12 | 04 C. Physical plausibility gate | Bound = 12 deg/s x dt + (20 px + 6 px) x IFOV per axis (12 deg/s is above the fastest PS scene motion, ~1.1 deg/s) | web:src/sim/config.ts | SOURCE-REPORTED |
| 13 | 04 C. Physical plausibility gate | Glint distractor unit check: 0 false locks | web:docs/darkhorse-tier1/DARKHORSE_IMPLEMENTATION_REPORT.md §3 | SIMULATED |
| 14 | 04 D. NIS gate (statistical adequacy) | Accept threshold chi2(2 dof, 0.999) = 13.8155 | web:src/sim/config.ts | CALCULATED |
| 15 | 04 D. NIS gate (statistical adequacy) | Baseline per-axis NIS gate 25 | web:src/sim/config.ts | SOURCE-REPORTED |
| 16 | 04 D. NIS gate (statistical adequacy) | Unit check: logged pre-decision NIS equals nu^T S^-1 nu | web:docs/darkhorse-tier1/DARKHORSE_IMPLEMENTATION_REPORT.md §3 (scripts/fsoc-darkhorse-check.mjs) | MEASURED |
| 17 | 04 E. Adaptive measurement noise (R-hat) | Window 60 frames (2 s at 30 Hz); whiteness bound rho <= 0.4; R-hat capped at 16 px | web:src/sim/config.ts | SOURCE-REPORTED |
| 18 | 04 E. Adaptive measurement noise (R-hat) | R-hat converges on +-10 px jitter: 5.6 px vs the uniform sd 5.77 px | web:docs/darkhorse-tier1/DARKHORSE_IMPLEMENTATION_REPORT.md §3 | SIMULATED |
| 19 | 04 E. Adaptive measurement noise (R-hat) | Jitter stratum: accepted true detections 100 % (CGT) vs 28-61 % (baseline) at +-5..+-20 px | web:docs/darkhorse-tier1/DARKHORSE_IMPLEMENTATION_REPORT.md §3 | SIMULATED |
| 20 | 04 F. Bounded process noise (Q) | Q scale bounded to [1, 16]; step x2 per manoeuvre; decay factor 0.92 back towards 1 | web:src/sim/config.ts | SOURCE-REPORTED |
| 21 | 04 F. Bounded process noise (Q) | Lagged sway (rho 0.99): R-hat stays ~0 and Q rises, bounded at 16x | web:docs/darkhorse-tier1/DARKHORSE_IMPLEMENTATION_REPORT.md §3 | SIMULATED |
| 22 | 04 F. Bounded process noise (Q) | Q floors 1/64..1/4 (rejected): 8 false locks under platform motion and nominal <= 10 px passes 53 % -> 47 % | web:src/sim/config.ts | SIMULATED |
| 23 | 04 G. Kalman estimation | Process noise q = 2.4 deg^2/s^3 | web:src/sim/config.ts | SOURCE-REPORTED |
| 24 | 04 H. Covariance, uncertainty ellipse and consistency monitor | Ellipse chi2(2 dof, 0.99) = 9.2103; monitor band [1.5262, 2.5369] = chi2(120) 2.5 % / 97.5 % over 60 | web:src/sim/config.ts | CALCULATED |
| 25 | 04 H. Covariance, uncertainty ellipse and consistency monitor | Monitor: 81 % CONSISTENT windows on model-matched synthetic truth | web:docs/darkhorse-tier1/DARKHORSE_IMPLEMENTATION_REPORT.md §3 | SIMULATED |
| 26 | 04 H. Covariance, uncertainty ellipse and consistency monitor | Ellipse coverage calibration (observed frequency inside the 50/90/99 % ellipses) | research:DARKHORSE_EVIDENCE_PLAN.md (planned, not yet produced) | UNKNOWN |
| 27 | 04 I. Estimate-based lock | Lock enter 0.11 deg (17.6 px on the PS camera), lock exit 0.30 deg, k = 1 | web:src/sim/config.ts; web:src/backend/darkhorse-runtime.ts | SOURCE-REPORTED |
| 28 | 04 I. Estimate-based lock | Wrong-target locks: 0 in 3,380 confirmation runs, every stratum and arm | web:docs/darkhorse-tier1/DARKHORSE_IMPLEMENTATION_REPORT.md §4 | SIMULATED |
| 29 | 04 J. Time-based dwell and retention | Dwell: acquire 0.100 s, lock 0.267 s, unlock 0.400 s, reacquire 0.067 s; miss tolerance 2 frames at 30 Hz (0.067 s) | web:src/sim/config.ts | SOURCE-REPORTED |
| 30 | 04 J. Time-based dwell and retention | Lock time identical at 30 Hz and 60 Hz: 0.367 s vs 0.367 s | web:docs/darkhorse-tier1/DARKHORSE_IMPLEMENTATION_REPORT.md §4 | SIMULATED |
| 31 | 04 K. Posterior retention during short losses | Coast limit 2.6 s; warm trigger P(in FOV) = 0 (hold to the coast limit) | web:src/sim/config.ts | SOURCE-REPORTED |
| 32 | 04 K. Posterior retention during short losses | 2 s outage: median relock 0.03 s after the beacon returns (CGT) vs 0.57 s (baseline) | web:docs/darkhorse-tier1/DARKHORSE_IMPLEMENTATION_REPORT.md §5 | SIMULATED |
| 33 | 04 K. Posterior retention during short losses | Reacq <= 1 s pass +17 points [12, 22] (197 pairs); partly definitional: the 2-frame miss tolerance starts the loss clock later | web:docs/darkhorse-tier1/DARKHORSE_IMPLEMENTATION_REPORT.md §5 | SIMULATED |
| 34 | 04 L. Warm and cold reacquisition | After a 2.6 s coast sigma = sqrt(q t^3 / 3) = 3.75 deg; 99 % semi-axis 11.4 deg > screen half-diagonal 8.77 deg | web:docs/darkhorse-search/DARKHORSE_SEARCH_PLANNER_REPORT.md §1 | CALCULATED |
| 35 | 04 L. Warm and cold reacquisition | Covariance-bounded vs predicted-centre warm search identical on all 480 occlusion runs; simpler predicted-centre is the default (stop rule) | web:docs/darkhorse-tier1/DARKHORSE_IMPLEMENTATION_REPORT.md §5 | SIMULATED |
| 36 | 04 M. Search planner | Planner lanes at 0.8 x FOV pitch (20 % overlap), flown at 0.9 x slew limit; hybrid local phase 6.95 s (one spiral cycle) | web:docs/darkhorse-search/DARKHORSE_SEARCH_PLANNER_REPORT.md §2; web:src/backend/darkhorse-runtime.ts | SOURCE-REPORTED |
| 37 | 04 M. Search planner | Existing spiral covers at most 48 % of the screen in 15 s; 58 % of its search frames request more than the 5 deg/s slew | web:docs/darkhorse-search/DARKHORSE_SEARCH_PLANNER_REPORT.md §1 | SIMULATED |
| 38 | 04 M. Search planner | Hybrid vs spiral (confirmation, 3,960 runs, fresh seeds): restricted-mean acquisition -3.33 s [-3.66, -2.99]; acquired within the run 99.2 % vs 66.4 %; PS-16 16.4 % vs 2.5 %; recovery after return -0.006 s [-0.029, +0.016] (unchanged) | web:docs/darkhorse-search/DARKHORSE_SEARCH_PLANNER_REPORT.md | SIMULATED |
| 39 | 04 M. Search planner | Lawnmower alone (dev-v1): recovery after the target reappears 1.6-1.8 s slower | web:src/sim/config.ts | SIMULATED |
| 40 | 04 M. Search planner | Feasibility contradictions: 1 (confirmation run 824db370cc7d7af27ba7: lock at 14.967 s, 2 TRACKING frames, both within 10 px) | web:docs/darkhorse-search/DARKHORSE_SEARCH_PLANNER_REPORT.md | SIMULATED |
| 41 | 04 M. Search planner | Pointing-lock events (right beacon, LOS beyond lock-exit): 16 hybrid vs 4 spiral over 1,320 runs per arm; 12 of the 16 in pairs where the spiral never acquired; wrong-target locks 0 vs 0 | web:docs/darkhorse-search/DARKHORSE_SEARCH_PLANNER_REPORT.md | SIMULATED |
| 42 | 04 N. PS feasibility envelope | Ideal sweep from a cold start covers <= 45 % of the screen in 2 s at 5 deg/s with a 4 x 3 deg FOV | web:docs/darkhorse-tier1/DARKHORSE_IMPLEMENTATION_REPORT.md §6, §10 | CALCULATED |
| 43 | 04 N. PS feasibility envelope | Jitter floor at +-20 px: 16.33 px RMS / 28.28 px peak; "max <= 10 px" unreachable above ~7 px independent jitter (RMS form above ~12 px) | web:docs/darkhorse-tier1/DARKHORSE_IMPLEMENTATION_REPORT.md §6, §10 | CALCULATED |
| 44 | 04 N. PS feasibility envelope | Envelope contradictions: 0 in 3,380 Tier-1 confirmation runs (after the conditional-bound fix; dev found 45) | web:docs/darkhorse-tier1/DARKHORSE_IMPLEMENTATION_REPORT.md §6 | SIMULATED |
| 45 | 04 N. PS feasibility envelope | Envelope evaluation cost ~7 us per call (Apple M2, Node 24) | web:docs/darkhorse-tier1/DARKHORSE_IMPLEMENTATION_REPORT.md §11 | MEASURED |
| 46 | 04 O. Controller | kp / ki / kd = 4.6 / 0.55 / 0.42; feed-forward 0.96 | web:src/sim/config.ts | SOURCE-REPORTED |
| 47 | 04 O. Controller | Rig deadband 0.5 deg (half a whole-degree step) | hw:docs/real-camera-test/calibration/profile_cardboard.json + verify_profile.txt | SOURCE-REPORTED |
| 48 | 04 P. USB phone-camera pipeline | realme P3 5G over scrcpy: 30 fps at 640x480, 1280x720 and 1920x1080; ~115 ms capture-to-host; 0 frames dropped | hw:docs/WORK_SUMMARY_2026-09-30.md | MEASURED |
| 49 | 04 P. USB phone-camera pipeline | scrcpy capture timestamps mapped to the Mac clock within a +-7-14 ms bound; PHONE_UVC latency not measured | hw:docs/PHONE_USB_CAMERA.md | SOURCE-REPORTED |
| 50 | 04 P. USB phone-camera pipeline | Sidecar reply timeout 250 ms -> SAFE_STOP (tested by killing the sidecar mid-run) | hw:docs/DARKHORSE_RUNTIME_MODES.md | SOURCE-REPORTED |
| 51 | 04 Q. ESP32 and servo control | Firmware window +-20 deg (servo 70-110), whole-degree steps, 20-30 deg/s sweep; host rate 20 deg/s | hw:docs/WORK_SUMMARY_2026-09-30.md | MEASURED |
| 52 | 04 Q. ESP32 and servo control | First rig test: pan direction reversed (fixed with pan_sign = -1); median command round trip 117 ms because the firmware replies after the servo arrives | hw:docs/CARDBOARD_RIG_TEST.md | MEASURED |
| 53 | 04 Q. ESP32 and servo control | A 20 deg one-step firmware move on USB power once dropped the USB link; goto() and home() now step at the host rate | hw:docs/WORK_SUMMARY_2026-09-30.md | MEASURED |
| 54 | 04 Q. ESP32 and servo control | Bridge holds the servos if the page stops polling for 3 s (with --no-display) | hw:docs/WEB_GIMBAL_CONSOLE.md | SOURCE-REPORTED |
| 55 | 04 R. Evidence and recording | Tier-1 confirmation: 99 cells, 3,380 runs, confirmation seeds never used for tuning; recompute & verify 0 differences; a tampered verdict is detected (unit test) | web:docs/darkhorse-tier1/DARKHORSE_IMPLEMENTATION_REPORT.md §3-10 | MEASURED |
| 56 | 04 R. Evidence and recording | Clopper-Pearson check values: 0/10 -> [0, 0.3085]; 5/10 -> [0.1871, 0.8129] | web:docs/darkhorse-tier1/DARKHORSE_IMPLEMENTATION_REPORT.md §7 | CALCULATED |
| 57 | 04 S. Deterministic replay | Three sampled confirmation failures replay IDENTICAL to their first failing frame and envelope reason | web:docs/darkhorse-tier1/DARKHORSE_IMPLEMENTATION_REPORT.md §7 (docs/darkhorse-tier1/checks/replay-*.txt) | MEASURED |
| 58 | 04 S. Deterministic replay | Release engine reproduces 57/57 stratified confirmation runs bit-for-bit | web:docs/darkhorse-tier1/DARKHORSE_IMPLEMENTATION_REPORT.md §3 (checks/engine-equivalence.json) | MEASURED |
| 59 | 04 T. Calibration (camera, pan, tilt, backlash, actuator limits) | Camera 18.95 px per real deg at 1280x720 (the prior guess was 18.3) | hw:docs/real-camera-test/calibration/profile_cardboard.json + verify_profile.txt; hw:docs/WORK_SUMMARY_2026-09-30.md | MEASURED |
| 60 | 04 T. Calibration (camera, pan, tilt, backlash, actuator limits) | Tilt gain 0.876 real deg per servo deg; tilt backlash 2.08 servo deg; level at servo 89.5 | hw:docs/real-camera-test/calibration/profile_cardboard.json + verify_profile.txt | MEASURED |
| 61 | 04 T. Calibration (camera, pan, tilt, backlash, actuator limits) | Compensated tilt pointing RMS 1.45 -> 0.78 deg (worst 2.48 -> 1.40 deg), reproduced twice | hw:docs/real-camera-test/calibration/profile_cardboard.json + verify_profile.txt; hw:docs/WORK_SUMMARY_2026-09-30.md | MEASURED |
| 62 | 04 T. Calibration (camera, pan, tilt, backlash, actuator limits) | Uncompensated pan RMS 0.83-0.94 deg (two passes) | hw:docs/real-camera-test/calibration/profile_cardboard.json + verify_profile.txt | MEASURED |
| 63 | 04 T. Calibration (camera, pan, tilt, backlash, actuator limits) | Pan reach -19.8 deg / +19.5 deg real against the +-20 deg firmware limit | hw:docs/WORK_SUMMARY_2026-09-30.md | MEASURED |
| 64 | 04 U. Failure classification | Spiral confirmation: 255 of 760 cold runs never acquired within 15 s; 198 of them classified COMMAND_LIMIT | web:docs/darkhorse-search/DARKHORSE_SEARCH_PLANNER_REPORT.md §Final status | SIMULATED |
| 65 | 04 U. Failure classification | Tier-1 first-failure causes: 1,684 never acquired within 15 s; 1,601 acquired after 2 s; 51 loss > 5 %; 15 error > 10 px | web:docs/darkhorse-tier1/DARKHORSE_IMPLEMENTATION_REPORT.md §9 | SIMULATED |
| 66 | 04 V. Safety state machine (hardware) | Python test suite: 212 passed, 2 skipped (the opt-in live-camera tests) | hw:docs/WORK_SUMMARY_2026-09-30.md | MEASURED |
| 67 | 05 CGT (two gates + adaptive R/Q) | OptiTrack diagnostics: at +-5 px jitter the detector found the beacon in 100 % of frames but the NIS gate accepted 59.6 %, and the loop never held lock at +-10 px and above (experiments/jitter-*.json). A public implementation reports 0 % lock at 20 px jitter in its own notes. | research:DARKHORSE_EVIDENCE_PLAN.md §2; research:COMPETITOR_FEATURE_GAP_MATRIX.md | SIMULATED |
| 68 | 05 CGT (two gates + adaptive R/Q) | Jitter stratum loss < 5 % +42 points [37, 47]; truth-verified lock +21.2 points; accepted true detections 100 % | web:docs/darkhorse-tier1/DARKHORSE_IMPLEMENTATION_REPORT.md §3 | SIMULATED |
| 69 | 05 NIS (pre-decision, joint) + consistency monitor | Post-gate NIS is contracted by the gate itself (Barak Or, arXiv 2512.18508, VERIFIED preprint); covariance consistency is textbook practice (Bar-Shalom et al. 2001). NIS gates are also present in several public SIH26169 implementations, so this is not a novelty claim. | research:RESEARCH_TO_FEATURE_MAPPING.md §3; research:COMPETITOR_FEATURE_GAP_MATRIX.md | SOURCE-REPORTED |
| 70 | 05 NIS (pre-decision, joint) + consistency monitor | Monitor 81 % CONSISTENT windows on model-matched truth; UNDERCONFIDENT detected for a zero-acceleration target | web:docs/darkhorse-tier1/DARKHORSE_IMPLEMENTATION_REPORT.md §3 | SIMULATED |
| 71 | 05 Uncertainty (99 % ellipse, sigma in the lock test) | Public demos show uncertainty numerically (1-sigma + NIS) or as an image ellipse in code; no covariance-bounded region was seen in the sampled frames of 12 demo videos. Research: the coarse stage should hand over a bearing and its uncertainty (Kaymak et al. 2018, CITED-ONLY). | research:COMPETITOR_VIDEO_INSIGHTS.md §2; research:RESEARCH_TO_FEATURE_MAPPING.md §3 | SOURCE-REPORTED |
| 72 | 05 Uncertainty (99 % ellipse, sigma in the lock test) | Wrong-target locks 0 in 3,380 confirmation runs | web:docs/darkhorse-tier1/DARKHORSE_IMPLEMENTATION_REPORT.md §4 | SIMULATED |
| 73 | 05 Posterior-driven search | Search effort should follow the uncertainty distribution (Hechenblaikner, Applied Optics 2021; Bashir & Alouini, arXiv 2001.04010; both VERIFIED) - but both model a narrow beam footprint, so the pitch here comes from the camera FOV. Covariance-shaped search is present in public implementations. | research:RESEARCH_TO_FEATURE_MAPPING.md §3, §6 | SOURCE-REPORTED |
| 74 | 05 Posterior-driven search | No measured benefit on the PS profile: covariance vs predicted-centre identical on 480 runs; the posterior outgrows the screen by the coast limit | web:docs/darkhorse-tier1/DARKHORSE_IMPLEMENTATION_REPORT.md §5 | SIMULATED |
| 75 | 05 Reacquisition (hold + warm/cold) | Baseline: a 1 s dropout took 1.033 s to reacquire (dropout-1s.json), just outside PS-19. Warm/cold start vocabulary from the SDA OCT standard (VERIFIED by search; its <= 100 s bound is far looser than the PS). | research:DARKHORSE_EVIDENCE_PLAN.md §2; research:RESEARCH_TO_FEATURE_MAPPING.md §3 | SIMULATED |
| 76 | 05 Reacquisition (hold + warm/cold) | 2 s outages: relock 0.03 s after the beacon returns vs 0.57 s (medians) | web:docs/darkhorse-tier1/DARKHORSE_IMPLEMENTATION_REPORT.md §5 | SIMULATED |
| 77 | 05 PS feasibility envelope | A public implementation shows a pre-run "likely untrackable" heuristic; others describe robustness envelopes. OptiTrack's own mentor study derived a coverage bound for acquisition in 2 s. | research:COMPETITOR_VIDEO_INSIGHTS.md §1; research:RESEARCH_TO_FEATURE_MAPPING.md §3 | SOURCE-REPORTED |
| 78 | 05 PS feasibility envelope | Explains the dominant failure: an ideal cold sweep covers <= 45 % of the screen in 2 s; 520 runs labelled PS-17 INFEASIBLE by the jitter floor | web:docs/darkhorse-tier1/DARKHORSE_IMPLEMENTATION_REPORT.md §6 | CALCULATED |
| 79 | 05 Deterministic replay | Failure replay was not seen in any of the 12 public demo videos (one marks it FUTURE, one claims it in a README). | research:COMPETITOR_VIDEO_INSIGHTS.md §2 | SOURCE-REPORTED |
| 80 | 05 Deterministic replay | 3 sampled failures replay IDENTICAL to the first failing frame; 57/57 runs bit-for-bit on the release engine | web:docs/darkhorse-tier1/DARKHORSE_IMPLEMENTATION_REPORT.md §3, §7 | MEASURED |
| 81 | 05 Evidence (pre-registration + recompute & verify) | One public implementation declares cases, seeds and the success rule on screen before a benchmark and recomputes every summary field from raw logs (video 3:20-4:30). The behaviour was adopted; no code was used. | research:COMPETITOR_VIDEO_INSIGHTS.md §1, §5; research:_raw/INDEPENDENT_GITHUB_YT_FINDINGS.md §5 | SOURCE-REPORTED |
| 82 | 05 Evidence (pre-registration + recompute & verify) | 3,380 raw logs rebuilt, 0 differences; tampered verdict detected | web:docs/darkhorse-tier1/DARKHORSE_IMPLEMENTATION_REPORT.md §7 | MEASURED |
| 83 | 07 Benchmark Performance-2: MP4 input | Compliance matrix: B2-01 MP4 input and B2-02 PTZ bypass PASS; B2-03..05 (scoring against evaluator references, full evidence) PARTIAL: no evaluator Benchmark-2 files exist yet | web:docs/PS26169_COMPLIANCE_MATRIX.md; web:docs/darkhorse-tier1/DARKHORSE_IMPLEMENTATION_REPORT.md §14 | SOURCE-REPORTED |
| 84 | 07 Benchmark Performance-2: MP4 input | Synthetic +-12 px jittered recording: 0 % lock (baseline) vs 98 % (CGT); not yet run on real footage | web:docs/darkhorse-tier1/DARKHORSE_IMPLEMENTATION_REPORT.md §3, §14 | SIMULATED |
| 85 | 07 Simulation campaigns (Benchmark Performance-1 style) | Jitter stratum (440 pairs): loss < 5 % +42 points [37, 47]; truth-verified lock +21.2 points [18.5, 24.0]; wrong-target locks unchanged (0) | web:docs/darkhorse-tier1/DARKHORSE_IMPLEMENTATION_REPORT.md §3 | SIMULATED |
| 86 | 07 Simulation campaigns (Benchmark Performance-1 style) | Nominal, rectangle, noise and atmosphere strata: CGT = baseline (paired delta 0 on every row) | web:docs/darkhorse-tier1/DARKHORSE_IMPLEMENTATION_REPORT.md §4, §8 | SIMULATED |
| 87 | 07 Simulation campaigns (Benchmark Performance-1 style) | Overall PASS of all five PS rows: 0-1 % in every stratum for both arms, driven by acquisition <= 2 s from a random start | web:docs/darkhorse-tier1/DARKHORSE_IMPLEMENTATION_REPORT.md §9-10 | SIMULATED |
| 88 | 07 Simulation campaigns (Benchmark Performance-1 style) | Core processing: median 129 FPS per campaign run under 7 parallel workers; 108 of 3,380 runs below 20 FPS (full-frame-median S&P and combined-max cells) | web:docs/darkhorse-tier1/DARKHORSE_IMPLEMENTATION_REPORT.md §11 | MEASURED |
| 89 | 07 Multiple beacons | PS row 8 (multiple targets, optional): PARTIAL, single target only | web:docs/SIH26169_TRACEABILITY.md | SOURCE-REPORTED |
| 90 | 08 Limitations | Cardboard rig reach is +-20 deg per axis, set by firmware whose source is not on the Mac; in the first web-console session 76 % of the time was spent at an end stop because the laser moved beyond reach | hw:docs/WORK_SUMMARY_2026-09-30.md | MEASURED |
| 91 | 08 Limitations | Whole-degree firmware steps limit this rig to ~0.8 deg best pointing (0.88 deg real tilt per step), so full Darkhorse lock is rare on it; the Codex firmware for the 3D-printed rig uses centidegrees | hw:docs/WORK_SUMMARY_2026-09-30.md; hw:docs/real-camera-test/calibration/profile_cardboard.json + verify_profile.txt | CALCULATED |
| 92 | 08 Limitations | Servo sweep 20-30 deg/s: a laser moving faster is lagged (first session: laser median 28 deg/s) | hw:docs/WORK_SUMMARY_2026-09-30.md | MEASURED |
| 93 | 08 Limitations | Tilt backlash 2.08 servo deg; a 1 deg command does not reliably move the camera on this rig | hw:docs/real-camera-test/calibration/profile_cardboard.json + verify_profile.txt; hw:docs/CARDBOARD_RIG_TEST.md | MEASURED |
| 94 | 08 Limitations | Phone camera latency ~115 ms capture-to-host; latency lead (aim-ahead) is not enabled (lead_fraction 0.0) | hw:docs/WORK_SUMMARY_2026-09-30.md; hw:config/default.json | MEASURED |
| 95 | 08 Limitations | First web-console closed-loop session: moving-target error median 4.8 deg, one Darkhorse lock (21 frames); not a controlled benchmark | hw:docs/WORK_SUMMARY_2026-09-30.md | MEASURED |
| 96 | 08 Limitations | Not verified yet: real servos driven from the web Gimbal tab (only the mock was driven), a long steady run inside the +-20 deg window, the 3D-printed gimbal + Codex firmware (software-only) | hw:docs/WORK_SUMMARY_2026-09-30.md | UNKNOWN |
| 97 | 08 Limitations | All tracker performance numbers on this page other than the rig rows are SIMULATED on the PS profile in 15 s runs; the PS default run is 60 s, so absolute rates do not transfer | web:docs/darkhorse-tier1/DARKHORSE_IMPLEMENTATION_REPORT.md §14 | SOURCE-REPORTED |
| 98 | 08 Limitations | CGT on the video path is verified on synthetic jittered recordings only; the sealed real clips were not re-run | web:docs/darkhorse-tier1/DARKHORSE_IMPLEMENTATION_REPORT.md §14 | SOURCE-REPORTED |
| 99 | 08 Limitations | Standalone executable (DEL-01): a one-command launcher that needs Node.js, tested on macOS; Linux/Windows not tested | web:docs/darkhorse-tier1/DARKHORSE_IMPLEMENTATION_REPORT.md §13 | SOURCE-REPORTED |

# Backend integration audit

**Scope:** the real hardware loop, from the Android phone camera over USB, through this Mac's backend, to the ESP32 and the pan/tilt servos, together with the Darkhorse features that were previously only in the web simulation.

**Date:** 2026-09-30.

**Status legend:**

| Status | Meaning |
|---|---|
| INTEGRATED | In the production path and exercised by tests or real runs. |
| PARTIAL | In the path, with a named gap. |
| NOT | Not integrated. |
| NOT VERIFIED | Integrated in code, but not exercised on the real device. |

This audit does not use "end-to-end hardware tracking works". That claim needs the phone camera, the backend, a real ESP32 and **physically observed** servo motion in one closed-loop run. Its status is at the bottom, under **Hardware status**.

**Pipeline:**

```
phone USB -> camera source manager -> detector -> physical gate -> NIS gate -> Kalman -> uncertainty -> supervisor
  -> prediction -> TRACK / LOST / REACQUIRE -> search planner -> pan/tilt command -> serial -> ESP32 -> 2x MG996R
```

**Where each part lives:**

| Stage | Code | Covered in |
|---|---|---|
| Camera | `camera/` | `docs/CAMERA_ARCHITECTURE.md`, `docs/PHONE_USB_CAMERA.md` |
| Detector, baseline tracker and control | `pipeline.py` | — |
| Darkhorse | `tracker/darkhorse.py`, which drives the Node sidecar, which runs `vendor/darkhorse_runtime`, the Tier-1 TypeScript code compiled unchanged | `docs/DARKHORSE_RUNTIME_MODES.md` |
| Serial | `serial_protocol/` | — |
| Evidence | `evidence.py`, `replay_tracker.py` | — |

## Feature status

### Camera

| Feature | Status | Evidence |
|---|---|---|
| Phone detected over USB (macOS USB tree + ADB) | INTEGRATED | realme P3 5G (RMX5070, Android 16) detected. ADB state and UVC state are reported separately. See `docs/real-camera-test/discovery_list.json`. |
| UVC discovery (phone in "Webcam" USB mode) | INTEGRATED | Discovery works and correctly reports **UVC = NO**: the DeviceAsWebcam package is present, but the USB mode was not switched. |
| UVC capture | NOT VERIFIED | Tested only with fixtures and a fake ffmpeg; the phone was never in webcam mode. UVC support is not claimed. |
| scrcpy fallback (server jar pushed over ADB; H.264 decoded in-process) | INTEGRATED | Real phone, 20 s at each size, 0 frames dropped. See `docs/PHONE_USB_CAMERA.md`. It uses no `--v4l2-sink` (Linux only), no MP4 file bridge and no screen capture. |
| Mac webcam only with `--camera mac` | INTEGRATED | Never a silent fallback. `PHONE_USB` refuses to start without phone frames. Tested in `tests/test_camera_select.py`. |
| FILE and SYNTHETIC sources | INTEGRATED | Both labelled as such. A file can never be labelled a hardware run (`run_kind` raises). |
| FramePacket contract, one authoritative stream | INTEGRATED | `demo_phone.py` passes the **same** `pkt.image` to `pipeline.process()` and to `compose()`, so the console shows exactly what the detector processed. |
| Latest-frame policy, dropped-frame accounting | INTEGRATED | `frames == delivered + dropped + queue_depth`, tested. `device_skipped` is counted separately. |
| Resolutions 640×480, 1280×720 and 1920×1080 (4K refused) | INTEGRATED | All three measured on the real phone. |
| Orientation (rotation, then flips, applied once in the source) | INTEGRATED | Validated config. The detector and the display share one array. |
| Capture timestamps on the Mac clock | INTEGRATED | scrcpy PTS is mapped with a measured ±7–13.5 ms uncertainty. There is no double latency subtraction (commit 810166e). |

### Tracking backend

| Feature | Status | Evidence |
|---|---|---|
| Baseline tracker preserved | INTEGRATED | `tracker.mode = baseline` is the default. All 12 simulation scenarios are **bit-identical** to the original release (`tests/test_darkhorse_integration.py`, fixtures `baseline_sim_digests.json`). |
| Tier-1 preserved | INTEGRATED | The Tier-1 suite re-executes identically. The vendored runtime is compiled from `optitrack-web` and pinned by SHA-256 in `vendor/darkhorse_runtime/MANIFEST.json`. |
| Mode switch BASELINE / DARKHORSE / REAL_HARDWARE | INTEGRATED | See `--tracker`, `--mode`, `run.json` fields `tracker_mode` and `kind`, and the console header. |
| Physical plausibility gate | INTEGRATED | Tier-1 BeaconEstimator CGT, running through the sidecar. |
| Joint NIS gate (χ²₂ 0.999) | INTEGRATED | `nis` is written for every frame in `darkhorse.jsonl`. |
| Adaptive R̂ (whiteness-gated) | INTEGRATED | `r_hat_sigma_deg` and `whiteness` are logged per frame. |
| Bounded Q adaptation | INTEGRATED | `q_scale` is logged per frame. |
| NIS consistency monitor | INTEGRATED | `nis_window` and `consistency` are logged per frame. |
| Joint acceptance | INTEGRATED | `decision` and `accepted` are logged per frame. |
| Time-based estimate lock | INTEGRATED | The lock uses the estimate relative to the pointing. With the mock ESP32 or a recording, the camera does not move, so the lock falls back to association and is labelled `lock_basis` in `run.json`. |
| Reason codes | INTEGRATED | Shown in the console and logged per frame. |
| Posterior retention during a loss (DEGRADED coast) | INTEGRATED | `coast_s` is logged. The gimbal follows the prediction and holds when the coast limit is reached. |
| Warm / cold reacquisition | INTEGRATED | Uses the shared `SearchSupervisor`, extracted from the simulation engine, not copied. The web suite covers it (48/48). |
| Uncertainty ellipse (99 %) | INTEGRATED | `ellipse99_deg` and `covariance_deg2` are logged, and the ellipse is drawn in the console. |
| PS feasibility envelope | INTEGRATED | Uses the same `evaluateEnvelope` as the campaigns and is shown in the console's feasibility panel. |
| Evidence hooks | INTEGRATED | See **Evidence per run** below. |
| Sidecar failure → SAFE_STOP (hold) | INTEGRATED | Tested by killing the sidecar mid-run: PWM stays on and nothing is commanded on a missing answer. |

### Search

| Feature | Status | Evidence |
|---|---|---|
| `search_mode = spiral` (default) | INTEGRATED | Tier-1 spiral. |
| `hybrid`, `lawnmower`, `auto`, `hold` | INTEGRATED | The `auto` rule is deterministic and documented: hybrid if the boresight range exceeds one lane pitch on some axis, otherwise spiral. The resolved mode is recorded. |
| T1-C+ search planner **promoted** | **NO** | Hybrid is offered as a candidate only, labelled not promoted (one feasibility contradiction under the registered rule). |
| Search path drawn from the planner's own output | INTEGRATED | The UI never draws a pattern of its own. |

### Control and serial

| Feature | Status | Evidence |
|---|---|---|
| Codex-authoritative protocol (3D-printed gimbal) | INTEGRATED, software only | Mock ESP32 = the Codex `ControlCore.cpp` firmware core in a harness. The wire tap logs every frame. **No real board runs this firmware yet**, because the 3D-printed rig is still being printed. |
| Startup disabled | INTEGRATED | Every run starts in PREVIEW: no HELLO, ENABLE or MOVE until TRACK. Tested (`test_preview_sends_no_motion_until_track`). |
| Software limits and rate limits | INTEGRATED | Host soft limits and the limits the firmware reports are both applied, the tighter one winning. The rate is limited on the host. |
| 500 ms command timeout | INTEGRATED | Codex firmware core: tested in the mock. Cardboard firmware: **measured** on the board — it keeps holding after 1.2 s of silence. |
| Hold on target loss (never cut power) | INTEGRATED | STOP / hold, PWM on. No power-cut command is ever sent on ordinary loss. |
| E-stop | INTEGRATED | The console key `x` acts immediately. The console button needs a second click within 2 s, which guards against a stray click. On the cardboard board, a latched ESTOP refuses to arm; it is only cleared by an explicit operator CLEAR. |
| Disconnect handling | INTEGRATED | The link-failure counter latches SAFE_STOP. A serial open failure aborts with "Nothing was moved" (tested). |
| Cardboard backup gimbal adapter (its existing test firmware, same angle interface) | INTEGRATED | This is not a new protocol: it drives the firmware already on that board. The whole-degree command resolution is the firmware's. Because that firmware jumps to each command, `goto` and `home` step there at the host rate (added after a 20° jump dropped the USB link). See **Hardware status** for what the real board has confirmed. |
| Calibration integration + quality check | PARTIAL | `calibration/quality.py` returns PASS / WARN / FAIL. CALIBRATE is wired into `demo_phone.py`. **The live calibration on the real gimbal has not been run yet**, because the ESP32 port failed. |

### UI and evidence

| Feature | Status | Evidence |
|---|---|---|
| Operator console (Python, OpenCV) | INTEGRATED | Shows the camera and run-mode labels, the Darkhorse state and reasons, the ellipse, the search mode and mini-map, the feasibility panel, and the CALIBRATE / TEST / TRACK / HOLD / E-STOP controls. Screenshot from a real PHONE_USB run: `docs/real-camera-test/console_real_phone_mock_esp32.png`. |
| Web dashboard live camera (`optitrack-web`, HostedTrackingWorkspace) | PARTIAL | Browser `getUserMedia` at 640×480, **analysis only**. It has no ESP32 link and no search, and it does not label PHONE vs MAC. It is not the hardware loop: use `demo_phone.py`. |
| Evidence per run | INTEGRATED | `run.json` records `run_id`, `kind`/`label`, software version, git commit/dirty, `config_sha256`, camera source and id, calibration profile, `search_mode`, seed, metrics, failure reason and `decisions_sha256`. It sits alongside `frames.csv`, `tracker_inputs.jsonl`, `darkhorse.jsonl` and `serial_wire.log`. |
| Replay | INTEGRATED | `replay_tracker.py <run>` re-runs the tracker on `tracker_inputs.jsonl` and prints IDENTICAL, or the first diverging frame. Tested for both tracker modes. |
| Run modes SIMULATION / RECORDED / PHONE_USB / MAC_WEBCAM / REAL_HARDWARE | INTEGRATED | `REAL_HARDWARE` needs a real port that answered. A mock is never labelled real. |

## Hardware status

**Real phone → backend (with the mock ESP32): VERIFIED**

| Measurement | Value |
|---|---|
| Camera | 30.07 fps |
| Backend | 29.58 fps |
| Frame age (median) | 115 ms |
| Frames dropped | 11 |
| MOVE frames received by the mock | 327 |

Red laser run: the tracker reached SEARCH → ACQUIRE → TRACK → DEGRADED → LOST. Run: `runs/phone-20260930-030311`.

**Cardboard ESP32, link level: VERIFIED earlier**

- The board answered STATUS, BOTH, STOP and HOME, and its replies acknowledged the moves.
- The MOVE round trip was 23.6 ms (median).
- Pan +2° was acknowledged by the firmware. Acknowledgement is the firmware's reply, **not** observed servo motion.

**Cardboard ESP32, port failure 02:53–03:20: RESOLVED**

- A stuck USB session refused every open (EINVAL; "Device error").
- Unplugging the board and plugging it into a different Mac port fixed it.
- Details: `docs/real-camera-test/esp32_port_failure_0306.txt`.

**Cardboard rig, physical servo motion: VERIFIED by the phone camera** (tilt axis, 03:23)

- Tilt −5° moved the image by −52 px, and +5° by +72 px. So the camera looks **down** below servo 90, which matches the default sign.
- The rough scale is 12–15 px/deg at 1280×720, below the ~19 px/deg the camera's field of view predicts. The likely cause is the cardboard mount flexing or backlash.
- The board holds its pose when the port closes; it does not reset.
- Evidence:
  - `docs/real-camera-test/cardboard_tilt_direction_test.txt`
  - `cardboard_tilt_direction.json`
  - `cardboard_tilt_sweep_grid.jpg`

**Cardboard rig, camera view: BLOCKED**

- The frame's cardboard fills about 70 % of the view at servo 90.
- It still fills about 35 % at the firmware limit (tilt −20°, servo 70).
- Tilt cannot clear it within ±20°, so the mount needs a physical fix.

**Cardboard rig, USB power**

- One USB re-enumeration happened at 03:24:22. It coincided with a single 20° tilt jump (the firmware's boot HOME from servo 70).
- The port recovered by itself.
- Both servos run from the ESP32's USB 5 V.

**Closed-loop REAL_HARDWARE tracking: NOT VERIFIED**

**3D-printed gimbal with Codex firmware: software only**

- The rig does not exist yet.
- No flashing was done.

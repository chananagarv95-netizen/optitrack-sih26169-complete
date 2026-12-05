# SIH optical tracking — software

Phone/laptop camera → laser detection → tracker → **Codex ESP32 firmware** (serial) → 2 × MG996R pan/tilt (FINAL-DESIGN-2).

**Release `1.0.0-softwareonly`** (software complete and qualified without hardware; hardware bring-up pending).
**Start here:** [INSTALL.md](INSTALL.md) · [SOFTWARE_ONLY_QUALIFICATION_REPORT.md](SOFTWARE_ONLY_QUALIFICATION_REPORT.md) · [FINAL_SOFTWARE_STATUS.md](FINAL_SOFTWARE_STATUS.md) (what is verified and what is not) · [DEMO_PROCEDURE.md](DEMO_PROCEDURE.md) (checklist, troubleshooting) · [HARDWARE_BRINGUP.md](HARDWARE_BRINGUP.md) · [REAL_HARDWARE_CALIBRATION.md](REAL_HARDWARE_CALIBRATION.md) · [END_TO_END_SETUP.md](END_TO_END_SETUP.md) · [PROTOCOL_INTEGRATION.md](PROTOCOL_INTEGRATION.md)

| Folder | What | Docs |
|---|---|---|
| `vision/` | laser detector, camera/video sources, display overlay | [vision/README.md](vision/README.md) |
| `tracker/` | Kalman filter, 7-state machine, pose estimator, command law | [tracker/README.md](tracker/README.md) |
| `calibration/` | pixel↔angle and servo models, step/latency tests | [calibration/README.md](calibration/README.md) |
| `serial_protocol/` | **`actuators.py`: angle interface; Codex protocol (authoritative)**, legacy protocol, mock | [PROTOCOL_INTEGRATION.md](PROTOCOL_INTEGRATION.md) |
| `firmware/esp32_pan_tilt/` | *legacy* sketch (superseded by `../SOFTWARE-CODEX/ESP32-Control/firmware`) | [firmware/README.md](firmware/README.md) |
| `simulation/` | synthetic camera + servo model + `fw_harness.cpp` (Codex firmware core on a simulated clock) | [simulation/README.md](simulation/README.md) |
| `config/` | **every tunable parameter** (`default.json`), calibration output | [config/README.md](config/README.md) |
| `tests/` | automated tests | [tests/README.md](tests/README.md) |

| Entry point | Purpose |
|---|---|
| `demo.py` | live demonstration with the operator dashboard (`--mode mock`, or `--mode real --port PORT` later) |
| `demo_video.py` | recorded phone video / webcam → dashboard video, CSV, trajectory, summary (no hardware) |
| `replay.py` | deterministic re-run of a recorded-video run, verified by log digest |
| `servo_setup.py` | firmware-side servo calibration: show, jog (neutral/limits), widen, characterize (speed/settle/backlash) |
| `direction_test.py` | checks + pan = right, + tilt = up on the real servos |
| `calibrate.py` | camera calibration on the assembled gimbal (px/deg, image sign, latency) |
| `qualify_video.py` | alias of `demo_video.py` (kept for old commands) |
| `simulate.py` | 12-scenario closed-loop simulation through the simulated ESP32 (`--repeat 2` = determinism check) |
| `python -m config` | validate the configuration |

## Install

Python 3.10+ (tested 3.13, macOS). From this folder:

```sh
python3 -m venv .venv && source .venv/bin/activate      # Windows: .venv\Scripts\activate
pip install -r requirements.txt
python -m pytest -q tests                              # needs clang++/g++ for the firmware-core harness
```

Firmware: the **Codex** ESP32 firmware, prebuilt in `../SOFTWARE-CODEX/ESP32-Control/firmware/releases/`. Flash it as in [HARDWARE_BRINGUP.md](HARDWARE_BRINGUP.md) step 0. The old `firmware/esp32_pan_tilt` sketch is legacy.

Getting the phone image into the laptop: anything OpenCV can open works:
- the phone as a USB webcam (Android 14+ "USB webcam" mode, UVC);
- a virtual camera (DroidCam, Camo, scrcpy v2 `--video-source=camera` with a v4l2/virtual-camera sink);
- an IP-camera app URL such as `http://PHONE_IP:8080/video`.

Latency differs a lot between these; measure it with `calibrate.py` (key `t`).
In the phone camera app, lock **exposure (short), focus and white balance**, and **turn stabilisation off**.

## Run

```sh
python simulate.py                                                   # full stack + Codex firmware core, no hardware (SIMULATED)
python demo.py --camera 0 --mode mock                                 # live camera, firmware logic on the laptop
python servo_setup.py --port /dev/cu.usbserial-XXXX show              # talk to the real ESP32
python direction_test.py --port /dev/cu.usbserial-XXXX
python calibrate.py --camera 0 --port /dev/cu.usbserial-XXXX
python demo.py --camera 0 --mode real --port /dev/cu.usbserial-XXXX   # THE DEMO
python qualify_video.py recording.mp4
```

## Demo procedure and troubleshooting

See [DEMO_PROCEDURE.md](DEMO_PROCEDURE.md): the one-page checklist and troubleshooting table for the Codex firmware setup.

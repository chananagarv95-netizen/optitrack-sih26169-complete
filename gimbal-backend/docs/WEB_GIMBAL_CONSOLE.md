# Web gimbal console (dashboard → Gimbal (ESP32) tab)

The dashboard at https://optitrack-red-demo.vercel.app/dashboard has a **Gimbal (ESP32)** tab. It is the operator console of the real rig: the phone on the gimbal, the ESP32 and the servos. All other tabs are unchanged.

A website cannot reach USB devices. The Mac therefore runs the hardware backend (`demo_phone.py`) with `--web`, and the page connects to that backend's local link (`web_bridge.py`).

## Start

Connect the phone and the ESP32 over USB, and close the camera app and the website's Real Camera tab on the phone. Then run:

```sh
cd ~/SIH-Optical-Tracking-Phase1/OPTITRACK-REAL-CAMERA-IMPL/software
.venv/bin/python demo_phone.py --mode real --port /dev/cu.usbserial-5A770550981 --protocol cardboard --profile cardboard \
    --colour red --size 1920x1080 --search hold --start-pose 0 0 --web
```

It prints `WEB CONSOLE: open https://optitrack-red-demo.vercel.app/dashboard#gimbal&bridge=…&key=…`.

1. Open that link in **Chrome** or Edge. It opens the Gimbal tab and connects by itself.
2. The first time, Chrome asks to let the site access devices on your local network. Click **Allow**.

Options:
- `--no-display`: only the web page, no console window on the Mac.
- `--mode mock`: the same console with a simulated ESP32; the servos never move.
- `local` link: the second link printed, for the dashboard served on `localhost:3017`.

## What the page shows

- **ORIGINAL:** the frames the detector processes.
- **TRACKED:** the same frames with the console's overlays (aim, laser, prediction, 99 % ellipse, gate, search path).
- **Panels:** TARGET, COMMAND, LINK, TIMING, CAMERA, DARKHORSE, LAYERS, FEASIBILITY, SEARCH, RUN, and the backend's operator log.
- **Buttons and keys:**

| Button | Key |
|---|---|
| CALIBRATE | `c` |
| TEST | `t` |
| TRACK | `g` |
| HOLD / resume | `space` |
| **E-STOP** (immediate) | `x` |
| TRACKER | `b` |
| SEARCH | `s` |
| HOME | `h` |
| RESET | `r` |

A button goes through the same action handling as the console window.

## Safety

- The link listens on **127.0.0.1 only**.
- Every request needs the **per-run key** printed in the terminal.
- A request coming from a web page is refused unless it comes from the OptiTrack dashboard, its previews or localhost.
- Only the console's actions are accepted.
- With `--no-display`, if the page stops polling for 3 s while tracking, the backend **holds** the servos (PWM on).
- Starting a run never moves anything until TRACK is pressed. The one exception is `--start-pose`, which moves once, stepping at the host rate.

## Verified (2026-09-30)

Tested in headless Chrome, driven by playwright-core, against `demo_phone.py --mode mock --camera synthetic --web`. With the dashboard served on localhost **and** on the public Vercel site, the tab:
- auto-connected;
- showed both live streams (1280×720 original, 960×540 tracked);
- switched the backend to TRACKING on a click of TRACK;
- latched E-STOP on the key `x`;
- produced no console errors.

From the public site this needs Chrome's local-network permission: denied, the error reads *"Permission was denied for this request to a local address"*; granted, it works.

`tests/test_web_bridge.py` covers:
- the key, origin and action rules;
- the MJPEG stream;
- a web TRACK driving the loop;
- the hold when the page stops polling.

**Not verified yet:** a session with the real phone camera and the real ESP32 driven from this page.

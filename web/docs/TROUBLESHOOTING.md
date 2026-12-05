# Troubleshooting

The same entries, with COPY COMMAND buttons, are on `/guide#troubleshooting`. Commands run on the Mac in the backend folder, except those that start with `node` or `npm`, which run in the web app folder.

```sh
cd ~/SIH-Optical-Tracking-Phase1/OPTITRACK-REAL-CAMERA-IMPL/software
```

## Phone not detected

- **What happened:** camera_diagnostic.py --phone reports USB = NO, ADB = NO, UNAUTHORIZED or OFFLINE.
- **Why:** Charge-only cable, USB debugging off, the authorisation prompt not accepted, or a stale adb server.
- **What to do:** Use a data cable and another port, unlock the phone, pick “File transfer”, accept “Allow USB debugging” (tick Always allow). UNAUTHORIZED with no prompt: Developer options → Revoke USB debugging authorisations, replug. OFFLINE: restart adb.

```sh
adb devices -l
.venv/bin/python camera_diagnostic.py --phone
adb kill-server && adb devices -l
```

## Camera unavailable or busy (incl. a phone call)

- **What happened:** CAMERA_IN_USE … Higher-priority client using camera, or BACK CAMERA = NO (scrcpy lists NO cameras).
- **Why:** Only one app can use the camera: the phone camera app, the website’s Real Camera tab on the phone, USB Webcam mode, or an incoming video call (a WhatsApp call once took the camera and stopped a run).
- **What to do:** Close the camera app and the site’s Real Camera tab on the phone, turn off USB Webcam mode, turn on Do Not Disturb, then restart the run.

```sh
.venv/bin/python camera_diagnostic.py --list
```

## scrcpy unavailable

- **What happened:** The phone source cannot start the scrcpy path.
- **Why:** scrcpy, ffmpeg or adb not installed, or the scrcpy server version differs from the client version.
- **What to do:** Install the tools and check the versions; the server jar must match scrcpy --version.

```sh
brew install ffmpeg scrcpy android-platform-tools
ffmpeg -version | head -1; scrcpy --version | head -1; adb version | head -1
```

## Low FPS

- **What happened:** TIMING shows loop FPS well under the camera FPS.
- **Why:** While the cardboard gimbal moves, the firmware replies only after the sweep (117–190 ms for 3°), so the loop runs slower than the camera. Heavy display at 1920×1080 also costs time.
- **What to do:** Expected during large moves on this rig. Try --size 1280x720 and --no-display (web page only). Check camera FPS separately with the 20 s test.

```sh
.venv/bin/python camera_diagnostic.py --test --source phone --size 1280x720 --fps 30 --seconds 20
```

## High latency

- **What happened:** Frame age well above ~115 ms.
- **Why:** The scrcpy path measures ~101–118 ms capture-to-Mac; more means the host is overloaded or the session is old (clock offset measured once per session, ~1 ms/min drift).
- **What to do:** Close other heavy apps, re-open the source for long sessions (restart the run), prefer 1280×720.

## Laser not detected

- **What happened:** TARGET says “not detected” with the laser in view; candidates 0.
- **Why:** Wrong --colour, the spot saturates to white under automatic exposure (scrcpy offers no exposure control), or the spot is outside the view.
- **What to do:** Match --colour red|green to the laser, dim the room, move the spot into the clear part of the image (the cardboard frame blocks part of the view).

## Filter rejection

- **What happened:** DARKHORSE shows decision REJECT / candidate REJECTED with a reason code.
- **Why:** The candidate failed the physical rate gate or the NIS gate: a reflection, a glint, or a jump faster than a real beacon can move.
- **What to do:** Read the reason code, remove reflective surfaces, move the laser more slowly (servos sweep at 20–30 °/s). RESET [r] returns the tracker to SEARCH.

## Target lost

- **What happened:** State DEGRADED, then LOST after the 2.6 s coast limit.
- **Why:** The beacon left the view or the ±20° window (one session spent 76 % of the time at an end stop).
- **What to do:** Bring the laser back inside the ±20° window. With --search hold the gimbal holds (PWM on) and waits; with spiral it searches.

## Search timeout

- **What happened:** SEARCH reaches its last pass without a target.
- **Why:** The target is outside the searchable region or too dim to detect.
- **What to do:** Check the SEARCH panel (mode, coverage, pass); place the beacon inside the window; RESET [r] to start a fresh search.

## ESP32 unavailable / stuck USB port

- **What happened:** Opening the serial port fails (EINVAL, “Device error”) or no /dev/cu.usbserial-* device.
- **Why:** A stuck macOS USB session, or a power dip (a 20° jump on USB power once re-enumerated the port).
- **What to do:** Unplug the ESP32 and plug it into a different Mac port (this fixed it on 2026-09-30), then check the link without motion.

```sh
ls /dev/cu.usbserial-*
.venv/bin/python cardboard_test.py --port /dev/cu.usbserial-XXXX --link-only
```

## Serial timeout

- **What happened:** LINK serial FAIL; state SAFE_STOP.
- **Why:** The link-failure counter latched SAFE_STOP; nothing is commanded on a missing answer.
- **What to do:** Servos hold. Inspect the cable and power, restart the run (re-opening the port also clears a cardboard E-STOP).

```sh
.venv/bin/python cardboard_test.py --port /dev/cu.usbserial-XXXX --link-only
```

## Servo direction incorrect

- **What happened:** The gimbal moves away from the laser.
- **Why:** An axis sign does not match the tracker’s convention (+tilt moves the scene DOWN, +pan moves it LEFT). Pan was MEASURED reversed on the cardboard rig.
- **What to do:** Run the camera-verified rig test; set serial.cardboard.<axis>_sign = −1 in config/default.json, or run CALIBRATE.

```sh
.venv/bin/python cardboard_test.py --port /dev/cu.usbserial-XXXX
```

## Calibration invalid

- **What happened:** CALIBRATE quality FAIL; profile NOT saved.
- **Why:** On the mock ESP32 the phone does not move, so FAIL is expected. On the rig: the camera was busy, or the phone was locked (tilt uses its accelerometer).
- **What to do:** Close the camera app, keep the phone unlocked, run the calibration tool, then verify.

```sh
.venv/bin/python cardboard_calibrate.py --port /dev/cu.usbserial-XXXX
.venv/bin/python cardboard_calibrate.py --port /dev/cu.usbserial-XXXX --verify-only
```

## Replay mismatch

- **What happened:** replay_tracker.py exits 1 (DIFFERENT) and prints the first diverging frame; exit 2 means bad input.
- **Why:** A different tracker mode, configuration or code version from the one recorded (run.json holds the git commit and config_sha256), or a missing tracker_inputs.jsonl.
- **What to do:** Replay with the recorded commit and configuration; check the run folder is complete.

```sh
.venv/bin/python replay_tracker.py runs/phone-YYYYMMDD-HHMMSS
```

## Evidence unavailable

- **What happened:** The Evidence tab shows an error or no campaigns.
- **Why:** It reads campaign folders through the local web backend (127.0.0.1:4010), which the hosted site does not provide; campaigns live in docs/darkhorse-tier1/campaign/ (override FSOC_DARKHORSE_DIR).
- **What to do:** Run the dashboard locally with its backend (one command), or start the backend and the dashboard separately.

```sh
node packaging/optitrack-launch.mjs
npm run backend
npx next dev -p 3017
node scripts/fsoc-darkhorse-verify.mjs DIR
```

## Chrome local-network permission (Gimbal tab)

- **What happened:** “Link not reachable” or “Permission was denied for this request to a local address”.
- **Why:** The public https site must ask Chrome for permission to reach the backend on 127.0.0.1. Safari blocks http://127.0.0.1 from an https page.
- **What to do:** Use Chrome or Edge and click Allow when asked. If you blocked it, re-allow it in the site settings (icon left of the address bar) and reload. Or open the second, local link printed by demo_phone.py (dashboard on localhost:3017).

```sh
.venv/bin/python demo_phone.py --mode mock --colour red --size 1920x1080 --web
```

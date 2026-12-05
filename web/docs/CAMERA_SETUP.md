# Camera setup: Android phone to the Mac over USB

Source: `OPTITRACK-REAL-CAMERA-IMPL/software/docs/REAL_PHONE_SETUP.md` and `PHONE_USB_CAMERA.md`. Run all commands from the backend folder:

```sh
cd ~/SIH-Optical-Tracking-Phase1/OPTITRACK-REAL-CAMERA-IMPL/software
```

## Once

```sh
brew install ffmpeg scrcpy android-platform-tools
ffmpeg -version | head -1; scrcpy --version | head -1; adb version | head -1
```

On the phone:

1. Tap **Build number** 7 times. On realme it is under Settings > About device > Version.
2. In Developer options, enable **USB debugging**.
3. Plug the phone into the Mac with a **data** cable and unlock it.
4. Accept **Allow USB debugging**, with **Always allow** ticked.

## Every session

```sh
adb devices -l
.venv/bin/python camera_diagnostic.py --phone
.venv/bin/python camera_diagnostic.py --test --source phone --size 1280x720 --fps 30 --seconds 20
```

Before you start:

- Close the phone's camera app, and the website's Real Camera tab on the phone. Only one app can hold the camera.
- Turn on **Do Not Disturb**. A WhatsApp call once took the camera and stopped a run.

## Paths

- **PHONE_SCRCPY** (used). The camera is streamed over adb.
  - MEASURED on the realme P3 5G: 30 fps at 640×480, 1280×720 and 1920×1080, with 0 frames dropped.
  - Capture-to-Mac latency: about 101–118 ms median.
  - Needs no Camera permission on the Mac.
- **PHONE_UVC** (Android "Webcam" USB mode). Supported in code, **NOT VERIFIED** on this phone.
- The backend never falls back to the Mac webcam without saying so. `--source mac` must be asked for explicitly, and it is labelled MAC WEBCAM.

Camera exposure is automatic on the scrcpy path. For the laser, dim the room.

## Browser camera (Real Camera tab)

The browser camera is for analysis only. It has no ESP32 link and does no steering. For the hardware loop, use `demo_phone.py`: see [REAL_HARDWARE.md](REAL_HARDWARE.md).

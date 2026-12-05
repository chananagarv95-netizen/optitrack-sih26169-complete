# Real phone setup (Android phone -> Mac over USB)

All commands run from `software/`. The phone used and measured here is a **realme P3 5G** (model RMX5070, Android 16, SDK 36), serial `PHONE-SERIAL-REDACTED`, USB id 22d9:2769, on a MacBook Air running macOS 26.3.1 (Apple Silicon). Nothing here moves a servo.

## 1. Tools on the Mac (once)

```sh
brew install ffmpeg scrcpy android-platform-tools     # adb may also live in ~/Library/Android/sdk/platform-tools
ffmpeg -version | head -1; scrcpy --version | head -1; adb version | head -1
```

The tools find adb through `$ADB`, PATH, `$ANDROID_HOME`, `$ANDROID_SDK_ROOT` or `~/Library/Android/sdk/platform-tools`. scrcpy 4.1 and its server jar `/opt/homebrew/share/scrcpy/scrcpy-server` are used as installed; the server version must equal the client version.

## 2. Phone: developer options and USB debugging (once)

1. Settings > About phone: tap **Build number** 7 times and enter the PIN. On realme UI it is usually under Settings > About device > Version.
2. Open **Developer options** (realme: under Settings > System settings or Additional settings; the menu names vary by version) and enable **USB debugging**.
3. Plug the phone into the Mac with a **data** cable and unlock it. Accept **"Allow USB debugging?"** and tick **Always allow from this computer**.
4. Check:

```sh
adb devices -l            # PHONE-SERIAL-REDACTED   device usb:0-1 product:RMX5070IN model:RMX5070 ...
.venv/bin/python camera_diagnostic.py --phone
```

| `--phone` says | do |
|---|---|
| `USB = NO` | Use another cable or port (charge-only cables carry no data), unlock the phone, pick "File transfer" in the USB notification |
| `ADB = NO` | USB debugging is off, or the prompt was never shown: toggle USB debugging, replug |
| `ADB = UNAUTHORIZED` | Unlock the phone and accept the prompt. If no prompt appears: Developer options > Revoke USB debugging authorisations, then replug |
| `ADB = OFFLINE` / `NO_PERMISSIONS` | `adb kill-server && adb devices -l`, replug |
| `BACK CAMERA = NO (scrcpy lists NO cameras ...)` | **Close the phone's camera app** (it takes the camera from the stream), or turn off USB Webcam mode |

## 3. Use the phone's back camera

```sh
.venv/bin/python camera_diagnostic.py --list                                            # every layer
.venv/bin/python camera_diagnostic.py --test --source phone --size 1280x720 --fps 30 --seconds 20   # live window
.venv/bin/python camera_diagnostic.py --test --source phone --size 1280x720 --seconds 20 --no-window
.venv/bin/python camera_diagnostic.py --record runs/phone.mkv --source phone --seconds 10  # FFV1 + timestamps JSON
.venv/bin/python camera_diagnostic.py --test --source file runs/phone.mkv --no-window     # replay the recording
.venv/bin/python camera_diagnostic.py --test --source phone --rotate 90 --save          # store the settings
```

`--source phone` uses the USB webcam (UVC) path if macOS sees the phone as a camera. Otherwise it uses the scrcpy protocol path with back camera **id 0** (the main camera; ids 2 and 3 are the other back cameras). It never uses the Mac webcam; `--source mac` is only for testing the Mac webcam explicitly.

The measured result on this phone (the first step of the demo): PHONE_SCRCPY at 1280x720 delivered **30.0 fps with 0 dropped frames** and a capture-to-host latency of **101-112 ms median** (±12 ms clock bound). The 640x480 and 1920x1080 modes also ran at 30 fps. Details are in [PHONE_USB_CAMERA.md](PHONE_USB_CAMERA.md).

Camera settings: in the scrcpy path the phone runs its camera with **automatic** exposure, focus and white balance. The phone camera app's locks do not apply, because the app must be closed. scrcpy 4.1 offers no exposure control (only size, fps, zoom, torch and high-speed options). For the laser, dim the room or use the UVC path if its app allows locking exposure. The camera's reaction to a bright spot has not been measured yet.

## 4. Optional: the phone as a USB webcam (UVC, Android 14+)

This phone has the AOSP webcam service (`adb shell pm list packages` lists `com.android.DeviceAsWebcam`). Its USB mode was `adb` (`getprop sys.usb.state`) the whole time; webcam mode was **not** switched on during this work, so none of the following is verified on this phone:

1. Pull down the notification shade, tap the **USB** notification ("Charging via USB" / "USB file transfer") and choose **Webcam**.
2. A "Webcam" notification appears. Tapping it opens a preview in which the camera (front/back) and the zoom can be changed. **Check that the BACK camera is selected**: the demo needs it, and which camera is the default is not verified here.
3. On the Mac:

```sh
system_profiler SPCameraDataType          # a new camera, model id "UVC Camera VendorID_8921 ProductID_..."
.venv/bin/python camera_diagnostic.py --uvc
.venv/bin/python camera_diagnostic.py --test --source uvc --size 1280x720 --seconds 20 --no-window
adb shell getprop sys.usb.state           # does adb stay available in webcam mode? (expected "uvc,adb" or "uvc")
```

While webcam mode holds the camera, the scrcpy path cannot open it (the same "camera busy" error as with the camera app). Switch back to "File transfer" / "No data transfer" to use scrcpy.

## 5. Permissions on the Mac

```sh
.venv/bin/python camera_diagnostic.py --permissions
```

- **PHONE_UVC and MAC_WEBCAM** go through AVFoundation, which needs Camera access for the app running Python (Terminal, iTerm, VS Code): System Settings > Privacy & Security > **Camera** > enable it, then quit and reopen that app. A denied camera shows as "No frame from camera ... within N s" together with this hint. The live check on this Mac: `GRANTED (frames received from "FaceTime HD Camera")`.
- **PHONE_SCRCPY** does not use AVFoundation: it needs **neither Camera nor Screen Recording** permission on the Mac. Only the phone's USB debugging authorisation matters.

## 6. Evidence

Raw outputs from this setup are in `docs/real-camera-test/`:
- discovery: `sw_vers`, `system_profiler` JSON, `ioreg`, `adb devices -l`, relevant `getprop`, packages, scrcpy camera lists;
- the phone tests at the 3 sizes, the Mac webcam tests at the 3 sizes;
- record/replay;
- frame-content statistics (they show a live, changing image, not a blank feed);
- the timestamp-clock evidence;
- the camera-busy error;
- the mid-stream server loss;
- permissions.

Recordings stay in the git-ignored `.build/`.

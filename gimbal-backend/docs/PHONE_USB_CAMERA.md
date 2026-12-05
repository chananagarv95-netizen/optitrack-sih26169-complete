# Phone camera over USB: UVC path and scrcpy path

The demo needs the phone's **back** camera on the Mac. There are two USB paths. `select_source('phone')` (and `camera_diagnostic.py --test --source phone`) tries them in this order and **never** falls back to the Mac webcam.

| | PHONE_UVC (preferred) | PHONE_SCRCPY (fallback) |
|---|---|---|
| What | The phone acts as a standard USB webcam (Android 14+ "Webcam" USB mode, `com.android.DeviceAsWebcam`) | The phone's camera is streamed by the scrcpy server over adb |
| Mac side | AVFoundation via ffmpeg, like any webcam | `adb` + scrcpy-server protocol + ffmpeg H.264 decoder |
| Needs | USB mode "Webcam" on the phone; Mac Camera permission for the terminal app | USB debugging authorised; `brew install scrcpy ffmpeg`; no Mac permission |
| Capture timestamp | AVFoundation pts (host clock) | Camera sensor PTS mapped to the Mac clock (±7-14 ms bound) |
| Measured on the realme P3 5G (RMX5070) | **not measured** (webcam mode was not switched on during this work) | 1280x720 at 30.0 fps, capture-to-host median 101-112 ms (see below) |

The Mac webcam (`--source mac`) is only for explicitly testing the Mac-side pipeline. It is always labelled `MAC WEBCAM`.

## Detection states (`python camera_diagnostic.py --list`)

```
ANDROID:
  USB = YES (realme P3 5G, 22d9:2769)
  ADB = YES (PHONE-SERIAL-REDACTED, RMX5070, Android 16, SDK 36, USB mode 'adb')
  UVC = NO
  BACK CAMERA = YES (id 0 4096x3072, id 2 1600x1200, id 3 4096x3072)
PHONE SOURCE: PHONE_SCRCPY - scrcpy camera protocol over adb (PHONE-SERIAL-REDACTED, back camera id 0)
```

| line | how it is decided | values |
|---|---|---|
| USB | `system_profiler -json SPUSBHostDataType` (fallback `SPUSBDataType`, which is empty on macOS 26, then `ioreg -p IOUSB -l -w0`). The vendor id is matched against a **heuristic** list of Android phone makers (Google 18d1, Samsung 04e8, OPPO/realme/OnePlus 22d9, OnePlus 2a70, Xiaomi 2717, Motorola 22b8, LG 1004, HTC 0bb4, Huawei 12d1, Sony 0fce, vivo 2d95, Nothing 2b0e, Lenovo 17ef, ZTE 19d2, Asus 0b05). | YES/NO |
| ADB | `adb devices -l`. adb is found via `$ADB`, PATH, `$ANDROID_HOME`, `$ANDROID_SDK_ROOT` or `~/Library/Android/sdk/platform-tools`. Model, Android version, SDK and USB mode come from `getprop`. | YES / NO / UNAUTHORIZED / OFFLINE / NO_PERMISSIONS |
| UVC | A camera from AVFoundation + `SPCameraDataType` whose model id carries `VendorID_<android vendor>`, or which is named after the phone's USB device | YES/NO |
| BACK CAMERA | `scrcpy -s SERIAL --list-camera-sizes` (only when ADB = YES) | YES / NO / UNKNOWN (needs ADB) |

AVFoundation devices are mapped index <-> name <-> macOS unique ID. Screen-capture devices ("Capture screen 0") are listed as excluded and are never offered as cameras. The USB **product id changes with the phone's USB mode**: it was 0x2769 with adb, and 0x2764 was seen before adb was enabled. For this reason, linking is done by vendor id, not product id. The USB serial equals the adb serial (`PHONE-SERIAL-REDACTED`), which links the USB device to the adb device.

When the phone cannot be used, the output says which layer failed and what to do (`--phone`, exit code 1). The texts are in `camera/select.py:phone_instructions`.

## PHONE_SCRCPY in detail (`camera/scrcpy.py`)

It does not use `--v4l2-sink` (Linux only), a recorded MP4, or a capture of the scrcpy window. It speaks scrcpy's own server protocol, as documented in scrcpy 4.1 `doc/develop.md` and checked against the 4.1 server sources:

```sh
adb -s PHONE-SERIAL-REDACTED push /opt/homebrew/share/scrcpy/scrcpy-server /data/local/tmp/scrcpy-server.jar
adb -s PHONE-SERIAL-REDACTED forward tcp:0 localabstract:scrcpy_<scid>          # prints the local port
adb -s PHONE-SERIAL-REDACTED shell CLASSPATH=/data/local/tmp/scrcpy-server.jar app_process / com.genymobile.scrcpy.Server 4.1 \
    scid=<scid> log_level=info video=true audio=false control=false tunnel_forward=true cleanup=true power_on=false \
    video_source=camera camera_id=0 camera_size=1280x720 camera_fps=30 video_codec=h264 video_bit_rate=8000000 \
    send_device_meta=true send_frame_meta=true send_dummy_byte=true send_stream_meta=true
```

Stream: 1 dummy byte, then a 64-byte device name, then a u32 codec id (`h264` = 0x68323634; 0 or 1 means disabled or config error), then 12-byte headers. A **session** packet (MSB set) carries u32 width and height. A **media** packet is `[0][config][key][61-bit PTS µs]` + u32 size + payload. The H.264 Annex-B payloads are piped into `ffmpeg -flags low_delay -probesize 32 -analyzeduration 0 -threads 1 -f h264 -i pipe:0 ... -f rawvideo -pix_fmt bgr24 pipe:1`. Decoded frames are paired in order with the packet PTS; config packets carry no frame.

Two measured latency details:

- An **Access Unit Delimiter** is appended after every frame. Without it, ffmpeg's h264 parser holds each frame until the next one starts (one frame, 33 ms). The test `test_scrcpy_stream_decodes_each_frame_without_waiting_for_the_next` fails when the AUD is removed.
- `-fflags nobuffer` must **not** be used: with it, this ffmpeg (8.x) outputs no frames at all.

The scrcpy server version must equal the installed client version (`scrcpy --version`, 4.1 here). The installed jar is used.

### Measured on the real phone (2026-09-30, realme P3 5G / RMX5070, Android 16, USB 2.0 480 Mb/s, back camera id 0, H.264 8 Mb/s, 20 s per size)

| size | measured fps | frames / dropped | capture->host latency (median, p95, min) | clock bound | decode latency (median) | open time |
|---|---|---|---|---|---|---|
| 640x480 | 29.99 | 601 / 0 | 117.3, 126.2, 100.9 ms | ±13.2 ms | 1.5 ms | 4.4 s |
| 1280x720 | 30.04 | 601 / 0 | 111.6, 121.5, 92.3 ms | ±12.1 ms | 1.6 ms | 4.4 s |
| 1920x1080 | 29.94 | 601 / 0 | 118.2, 128.7, 101.6 ms | ±13.5 ms | 4.3 ms | 4.3 s |

Other 1280x720 runs gave medians of 101-110 ms. Setting MediaCodec `latency=1`, `priority=0` or `i-frame-interval=1` (`codec_options=`) made no difference beyond the clock bound. Raw logs are in `docs/real-camera-test/`.

How latency was measured: the scrcpy PTS is the camera sensor timestamp. Android defines it as the start of exposure, so the number includes exposure, readout, ISP, encoding, USB/adb and decoding. The camera service converts it to CLOCK_MONOTONIC for the encoder surface. The Mac mapping is PTS + phone (boottime − monotonic) − (phone boottime − Mac monotonic):
- phone (boottime − monotonic) comes from one `dumpsys meminfo -c --checkin` line;
- the (phone boottime − Mac monotonic) offset is bounded by 80 `cat /proc/uptime` round trips over one adb shell (best round trip 12-22 ms).

Decode latency runs from the last byte of a packet received to the complete BGR frame read from ffmpeg. Evidence: `docs/real-camera-test/phone_timestamp_clock_evidence.txt`.

"Dropped" is the host latest-frame policy: 0 when the consumer keeps up. `device_skipped` counts frames missing upstream: in one 5 s recording a single 66.6 ms gap appeared between otherwise 33.3 ms frames.

### Limits and failure modes (observed)

- **Camera busy.** When the phone's camera app is open, the server fails with `CAMERA_IN_USE ... Higher-priority client using camera`, and `scrcpy --list-cameras` lists no cameras. Both are reported as "camera busy: close the camera app / turn off USB Webcam mode" (`docs/real-camera-test/phone_camera_busy_error.txt`). USB Webcam mode presumably holds the camera the same way (not tested).
- **Server or stream loss mid-session** (server killed on the phone): detected 0.17 s later. `read()` returns `None`, `info()['connected']` becomes False, and `last_error` explains why (`docs/real-camera-test/phone_midstream_server_kill.txt`).
- **Startup takes about 4.4 s**: push, clock probe (about 2 s), server start and first frame.
- **Clock drift.** The offset is measured once per session. Phone and Mac crystals drift (about 1 ms/min at 20 ppm), so re-open the source for long sessions.
- **Not tested:** phone screen off or locked while streaming, USB 3 cable, other phones. The UVC path is tested only with fixtures and a fake ffmpeg, never on this phone.

## PHONE_UVC

When the phone is in "Webcam" USB mode, it appears to macOS as a camera. Linking is by the USB vendor id in its `SPCameraDataType` model id (`UVC Camera VendorID_8921 ProductID_...`, decimal) or by its name. It is then opened exactly like the Mac webcam, but labelled `PHONE CAMERA`. Check it with:

```sh
.venv/bin/python camera_diagnostic.py --uvc
.venv/bin/python camera_diagnostic.py --test --source uvc --size 1280x720 --seconds 20 --no-window
```

Which physical camera DeviceAsWebcam streams (back or front) and how to switch it: see [REAL_PHONE_SETUP.md](REAL_PHONE_SETUP.md). Not verified on this phone.

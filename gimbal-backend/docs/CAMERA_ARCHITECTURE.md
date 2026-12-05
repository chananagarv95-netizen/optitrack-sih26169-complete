# Camera architecture

One authoritative frame stream feeds everything: tracker, display and recorder all consume the same `FramePacket` objects from one source. Nothing opens the camera a second time. Nothing re-orients or re-stamps a frame downstream.

```
             +-------------------- camera/select.py ---------------------+
 discovery ->| select_source('phone') -> spec -> open_source(spec)       |
             +-----------------------------------------------------------+
                              |
   AvfoundationSource (PHONE_UVC / MAC_WEBCAM)     ScrcpyCameraSource (PHONE_SCRCPY)
   FileSource (FILE)                               SyntheticSource (SIMULATION)
                              |
      reader thread(s) -> orientation -> FramePacket -> 1-slot mailbox (latest frame)
                              |
                     source.read(timeout) -> tracker / display / recorder
```

## API the pipeline calls

```python
from camera import select_source, open_source, load_config

cfg  = load_config()                                   # config/camera_source.json
spec = select_source(cfg['source'], None, cfg['width'], cfg['height'], cfg['fps'], cfg['orientation'],
                     path=cfg['file'])                 # raises SelectionError with instructions
src  = open_source(spec)                               # raises CameraError (permission, busy, bad mode...)
pkt  = src.read(timeout=1.0)                           # FramePacket, or None on timeout / end of stream
src.info()                                             # fps, frames, dropped, latency, connected, last_error
src.close()
```

`read()` returns `None` on a timeout or at the end of the stream. When `info()['connected']` is False, the source is gone for good. The reason is in `info()['last_error']` (USB unplugged, server stopped, camera taken by another app). The demo's existing `camera.max_read_failures` rule (consecutive `None` means stop safely) applies unchanged.

## FramePacket (`camera/packet.py`)

| field | meaning |
|---|---|
| `frame_id` | 0, 1, 2 ... per source session, strictly increasing, assigned when the frame is produced. A gap means dropped frames. |
| `timestamp` | The frame time the tracker should use: the best estimate of the capture time (s). |
| `capture_timestamp` | Device capture time mapped onto `time.monotonic()`, or `None` if no mapping exists. |
| `host_receive_timestamp` | `time.monotonic()` when the decoded BGR frame became available on the Mac. |
| `source` | `PHONE_UVC`, `PHONE_SCRCPY`, `MAC_WEBCAM`, `FILE` or `SYNTHETIC`. |
| `camera_id` | Stable id: the macOS unique ID, `adb-serial:camera-id`, or the file path. |
| `width`, `height` | Frame size after orientation. |
| `pixel_format` | `'bgr24'` |
| `image` | HxWx3 uint8 BGR, after orientation. |
| `orientation` | `{'rotation': 0/90/180/270, 'flip_h', 'flip_v'}` |
| `device_pts` | Raw device presentation timestamp (s), when the transport provides one. |

`packet.label` / `label(source)` give `PHONE CAMERA` (both phone paths), `MAC WEBCAM`, `RECORDED VIDEO` or `SIMULATION`. A Mac webcam is never labelled phone. `select_source('phone')` can never return one, and discovery never classifies the FaceTime camera as the phone (see the tests).

## Timestamps

All live timestamps are on the host `time.monotonic()` clock. On this Mac, `time.get_clock_info('monotonic')` reports `mach_absolute_time()`.

| source | `capture_timestamp` | how, and how it was verified |
|---|---|---|
| MAC_WEBCAM / PHONE_UVC | AVFoundation `pts_time` (ffmpeg `-copyts`, `-vf showinfo`) | **Measured:** the pts is on `mach_absolute_time`, the same clock as `time.monotonic()`. With the FaceTime camera, pts was 48-90 ms before receipt, on every frame. This is also checked at runtime: a pts more than 5 s from the receive time sets `pts_clock='unrelated'` and `capture_timestamp=None`. |
| PHONE_SCRCPY | scrcpy PTS mapped to the Mac clock | The camera stamps frames with CLOCK_BOOTTIME (`timestampSource REALTIME`), but the camera service gives the encoder surface CLOCK_MONOTONIC. That is boottime minus the time the phone spent suspended. **Measured:** see `docs/real-camera-test/phone_timestamp_clock_evidence.txt`. The mapping is PTS + (`elapsedRealtime` − `uptimeMillis`, both from one `dumpsys meminfo -c --checkin` line) − (phone boottime − Mac monotonic). The last term is bounded by 80 `cat /proc/uptime` round trips over one `adb shell`. The result is reported with its uncertainty, `clock_offset_uncertainty_ms` (measured ±7 to ±13.5 ms). |
| FILE | `None` | `timestamp` is the **media time** from the file start, so replays are deterministic. The recorder's sidecar JSON keeps the original live timestamps. |
| SYNTHETIC | the exact generation time | |

`timestamp` is `capture_timestamp` when that exists, otherwise `host_receive_timestamp` (FILE: media time). It is forced to be strictly increasing; any correction is counted in `info()['non_monotonic_timestamps']`, which was 0 in every run.

**Integration (done in `demo_phone.py`):** `pipeline.py` computes `t_exp = t_frame - camera.arrival_to_exposure_s`, where that constant is an ASSUMED 0.060 s. When the source provides capture timestamps, `demo_phone.py` passes the packet `timestamp` (already the exposure time) as `t_frame` and sets `arrival_to_exposure_s = 0`, so the latency is never subtracted twice (commit 810166e). Measured capture-to-host medians: phone over scrcpy 101-118 ms, FaceTime 61-67 ms.

## Latest-frame policy

Each live source runs its own reader thread(s). Every decoded frame goes into a single-slot mailbox. If a frame is still in the slot when the next one arrives, it is replaced and counted in `dropped`. The consumer therefore always gets the newest frame: a slow tracker skips frames, it never works through a backlog. `frames == delivered + dropped + queue_depth` holds and is tested. Frames skipped upstream of the Mac (a device pts gap of more than 1.5 nominal periods) are counted separately as `device_skipped`. `FileSource` is sequential and never drops.

Internal pairing buffers are bounded. The AVFoundation source pairs stdout frames with stderr pts by index and fails after 128 unmatched timestamps. The scrcpy source keeps a FIFO of packet PTS values in decode order.

## Orientation

Orientation is applied once, inside the source, before the `FramePacket` is created: rotate **clockwise** by `rotation`, then `flip_h` (mirror left-right), then `flip_v`. `width`/`height` are post-orientation. The displayed image and the detector image are the same array; the diagnostic overlay draws on a copy. Orientation is validated: rotation must be one of 0/90/180/270 and the flips must be booleans. It is set in `config/camera_source.json` or with `--rotate/--flip-h/--flip-v`.

## Sources

- **AvfoundationSource** (`camera/sources.py`): `ffmpeg -f avfoundation -framerate F -video_size WxH -i "<NAME>:none" -vf showinfo -f rawvideo -pix_fmt bgr24 pipe:1`, with `-threads 1 -filter_threads 1` (measured: median latency 86 → 62 ms at 1280x720). The device is selected by **name**. ffmpeg does not accept the macOS unique ID (tried), so the unique ID is resolved to a name through `SPCameraDataType` at selection time. Errors are actionable: no frame or a permission-like message gives "allow Camera access for the terminal app in System Settings > Privacy & Security > Camera". An unsupported mode lists the device's supported modes.
- **ScrcpyCameraSource** (`camera/scrcpy.py`): see [PHONE_USB_CAMERA.md](PHONE_USB_CAMERA.md).
- **FileSource**: OpenCV `VideoCapture`, sequential.
- **SyntheticSource**: paced frames with a white-core green dot on a Lissajous path. The content depends only on `frame_id`.

## Config (`config/camera_source.json`)

```json
{"source": "phone", "resolved_source": null, "camera_id": null, "camera_name": null,
 "width": 1280, "height": 720, "fps": 30, "orientation": {"rotation": 0, "flip_h": false, "flip_v": false},
 "file": null}
```

`source` is one of `phone|uvc|scrcpy|mac|file|synthetic`. Sizes are limited to 640x480, 1280x720 and 1920x1080 (never 4K), and fps to 1..60. `load_config()`, `save_config()` and `validate_config()` live in `camera/select.py`. `camera_diagnostic.py --test ... --save` stores the settings that just passed a test.

## Tests

- `tests/test_camera_discovery.py`, `test_camera_select.py` and `test_camera_sources.py` need no hardware. They use real outputs captured from this Mac plus variants in `tests/fixtures/camera/`. A fake ffmpeg exercises the AVFoundation pairing and error paths. libx264 produces a synthetic scrcpy stream, which runs through the real socket-reader, decoder and pairing threads. That test fails if the AUD low-delay trick is removed (checked).
- `tests/test_camera_live.py` is opt-in: `OPTITRACK_LIVE_CAMERA=1` (Mac camera), `OPTITRACK_LIVE_PHONE=1` (the phone).

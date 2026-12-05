"""Stand-in for `ffmpeg -f avfoundation ... -vf showinfo ... -f rawvideo pipe:1` (tests only, no camera).

FAKE_MODE=ok (default): FAKE_FRAMES frames of the requested -video_size, frame n filled with byte n % 251, each
preceded on stderr by a real-format showinfo line whose pts_time is time.monotonic() - 0.040 (40 ms "latency").
FAKE_MODE=denied: permission-style failure, no frames. FAKE_MODE=unsupported: unsupported-mode failure.
FAKE_FPS paces the frames.
"""
import os
import sys
import time

args = sys.argv[1:]
w, h = map(int, args[args.index('-video_size') + 1].split('x'))
mode = os.environ.get('FAKE_MODE', 'ok')
err = sys.stderr
if mode == 'denied':
    err.write('[AVFoundation indev @ 0x1] Failed to create AV capture input device: Not authorized to capture video\n')
    sys.exit(1)
if mode == 'unsupported':
    err.write(f'[AVFoundation indev @ 0x1] Selected video size ({w}x{h}) is not supported by the device.\n'
              '[AVFoundation indev @ 0x1] Supported modes:\n'
              '[AVFoundation indev @ 0x1]   640x480@[1.000000 30.000000]fps\n'
              '[AVFoundation indev @ 0x1]   1280x720@[1.000000 30.000000]fps\n')
    sys.exit(1)
n_frames, fps = int(os.environ.get('FAKE_FRAMES', '20')), float(os.environ.get('FAKE_FPS', '100'))
out = sys.stdout.buffer
for n in range(n_frames):
    pts = time.monotonic() - 0.040
    err.write(f'[Parsed_showinfo_0 @ 0x2] n:{n:4d} pts:{int(pts * 1e6)} pts_time:{pts:.6f} duration:      0 '
              f'duration_time:0       fmt:uyvy422 cl:unspecified sar:0/1 s:{w}x{h} i:P iskey:1 type:I checksum:0\n')
    err.flush()
    out.write(bytes([n % 251]) * (w * h * 3))
    out.flush()
    time.sleep(1 / fps)

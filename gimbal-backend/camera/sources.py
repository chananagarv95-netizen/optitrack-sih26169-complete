"""Frame sources. Every source yields FramePacket through the same interface:

  read(timeout=1.0) -> FramePacket | None      None = timeout or end of stream (see info()['connected'])
  info() -> dict                                source, label, camera id, sizes, fps, frames, dropped, latency ...
  close()

Latest-frame policy (live sources): a reader thread decodes every frame and puts it into a ONE-slot mailbox; a
frame that is replaced before the consumer takes it is counted in `dropped`. A slow consumer therefore always
gets the newest frame and never works through a stale backlog. Frame ids are assigned at production, so the
consumer sees a gap for every dropped frame. FileSource is the exception: replay is sequential, nothing is dropped.

Orientation is applied once, in _packet(), before the FramePacket exists.
"""
import collections
import re
import subprocess
import threading
import time

import cv2
import numpy as np

from .discovery import find_tool
from .packet import FramePacket, apply_orientation, label, validate_orientation

PERMISSION_HINT = ('allow Camera access for the terminal app in System Settings > Privacy & Security > Camera '
                   '(then quit and reopen the terminal), and close other apps that use the camera')
_PERMISSION_RE = re.compile(r'not authori[sz]ed|permission|denied|TCC|Failed to create AV capture input device', re.I)


class CameraError(RuntimeError):
    """Open/stream failure with an actionable message."""


def _stats(xs):
    if not xs:
        return None
    s = sorted(xs)
    q = lambda f: s[min(len(s) - 1, int(f * len(s)))]
    return {'n': len(s), 'min': s[0] * 1e3, 'median': q(0.5) * 1e3, 'p95': q(0.95) * 1e3, 'max': s[-1] * 1e3}


class LatestFrameSource:
    """Mailbox, counters and info() shared by every source."""

    def __init__(self, source, camera_id, device, width, height, fps, orientation=None):
        self.source, self.camera_id, self.device = source, str(camera_id), device
        self.requested = {'width': width, 'height': height, 'fps': fps}
        self.orientation = validate_orientation(orientation)
        self.stream_size = None                   # (w, h) as delivered by the device, before orientation
        self.nominal_fps = fps
        self._cv = threading.Condition()
        self._slot = None
        self._ended = False
        self.error = None
        self.frames = self.delivered = self.dropped = self.non_monotonic = 0
        self.device_skipped = 0                   # frames missing upstream (device pts gap > 1.5 periods)
        self._next_id = 0
        self._last_ts = self._last_pts = None
        self._recv = collections.deque(maxlen=90)  # host receive times, for measured fps
        self._lat = collections.deque(maxlen=900)  # host_receive - capture_timestamp (s)

    # -- producer side
    def _packet(self, image, host_t, capture_t=None, device_pts=None, timestamp=None):
        img = apply_orientation(image, self.orientation)
        ts = timestamp if timestamp is not None else (capture_t if capture_t is not None else host_t)
        if self._last_ts is not None and ts <= self._last_ts:
            self.non_monotonic += 1               # contract: timestamps strictly increase
            ts = self._last_ts + 1e-6
        self._last_ts = ts
        if device_pts is not None and self._last_pts is not None and self.nominal_fps:
            gap = (device_pts - self._last_pts) * self.nominal_fps
            if gap > 1.5:
                self.device_skipped += int(round(gap)) - 1
        self._last_pts = device_pts
        pkt = FramePacket(self._next_id, ts, capture_t, host_t, self.source, self.camera_id, img.shape[1],
                          img.shape[0], 'bgr24', img, dict(self.orientation), device_pts)
        self._next_id += 1
        self.frames += 1
        self._recv.append(host_t)
        if capture_t is not None:
            self._lat.append(host_t - capture_t)
        return pkt

    def _publish(self, pkt):
        with self._cv:
            if self._slot is not None:
                self.dropped += 1                 # replaced before the consumer took it
            self._slot = pkt
            self._cv.notify_all()

    def _end(self, error=None):
        with self._cv:
            if error and not self.error and not self._ended:   # errors after close() are not errors
                self.error = error
            self._ended = True
            self._cv.notify_all()

    def _wait_first_frame(self, timeout, what):
        with self._cv:
            self._cv.wait_for(lambda: self.frames or self._ended, timeout)
        if not self.frames:
            self.close()
            raise CameraError(self.error or f'No frame from {what} within {timeout:g} s')

    # -- consumer side
    def read(self, timeout=1.0):
        with self._cv:
            if not self._cv.wait_for(lambda: self._slot is not None or self._ended, timeout) or self._slot is None:
                return None
            pkt, self._slot = self._slot, None
            self.delivered += 1
            return pkt

    def measured_fps(self):
        r = self._recv
        return (len(r) - 1) / (r[-1] - r[0]) if len(r) > 1 and r[-1] > r[0] else 0.0

    def info(self):
        w, h = self.stream_size or (None, None)
        if w and self.orientation['rotation'] in (90, 270):
            w, h = h, w
        last = self._recv[-1] if self._recv else None
        return {'source': self.source, 'label': label(self.source), 'camera_id': self.camera_id,
                'device': self.device, 'requested': dict(self.requested),
                'actual': {'width': w, 'height': h, 'fps': self.nominal_fps},
                'orientation': dict(self.orientation), 'measured_fps': round(self.measured_fps(), 2),
                'frames': self.frames, 'delivered': self.delivered, 'dropped': self.dropped,
                'device_skipped': self.device_skipped,
                'non_monotonic_timestamps': self.non_monotonic,
                'queue_depth': int(self._slot is not None),
                'last_frame_age_ms': None if last is None else round((time.monotonic() - last) * 1e3, 1),
                'connected': not self._ended, 'last_error': self.error,
                'capture_to_host_ms': _stats(list(self._lat))}

    def close(self):
        self._end()

    def __enter__(self):
        return self

    def __exit__(self, *exc):
        self.close()


def _read_exact(stream, n):
    buf = bytearray(n)
    view, got = memoryview(buf), 0
    while got < n:
        k = stream.readinto(view[got:])
        if not k:
            return None
        got += k
    return buf


def _stop_process(p, grace=1.5):
    if p is None or p.poll() is not None:
        return
    p.terminate()
    try:
        p.wait(grace)
    except subprocess.TimeoutExpired:
        p.kill()
        p.wait(2)


# ------------------------------------------------------------------ AVFoundation (Mac webcam, phone as UVC webcam)
_SHOWINFO_RE = re.compile(r'\bn:\s*(\d+)\s.*?\bpts_time:\s*([-\d.eE+]+).*?\bs:(\d+)x(\d+)')


class AvfoundationSource(LatestFrameSource):
    """ffmpeg -f avfoundation -> rawvideo bgr24 on stdout; `-vf showinfo` on stderr gives each frame's pts_time.

    Frames and timestamps travel on different pipes; they are paired by order (showinfo n == stdout frame index)
    with bounded buffers. AVFoundation stamps frames with the host clock (mach_absolute_time), which on macOS IS
    time.monotonic(): pts_time becomes capture_timestamp, checked per frame (a pts more than 5 s away from the
    receive time means some other clock -> capture_timestamp None).
    `device` is the AVFoundation device NAME (preferred) or index; resolve names from unique ids with select.py.
    """

    def __init__(self, device, source='MAC_WEBCAM', width=1280, height=720, fps=30, orientation=None, camera_id=None,
                 ffmpeg=None, startup_timeout=10.0):
        if source not in ('MAC_WEBCAM', 'PHONE_UVC'):
            raise ValueError(f'AvfoundationSource cannot be {source}')
        super().__init__(source, camera_id or device, str(device), width, height, fps, orientation)
        self.ffmpeg = ffmpeg or find_tool('ffmpeg')
        if not self.ffmpeg:
            raise CameraError('ffmpeg not found: brew install ffmpeg')
        self.stream_size = (width, height)
        self._pts = collections.deque()
        self._pts_cv = threading.Condition()
        self._log = collections.deque(maxlen=60)
        self.pts_clock = None                     # 'host-monotonic' | 'unrelated' once the first frame arrives
        self.cmd = [self.ffmpeg, '-nostdin', '-hide_banner', '-nostats', '-loglevel', 'info', '-copyts',
                    '-f', 'avfoundation', '-framerate', str(fps), '-video_size', f'{width}x{height}',
                    '-i', f'{device}:none', '-an', '-threads', '1', '-filter_threads', '1',   # measured: -25 ms latency
                    '-vf', 'showinfo', '-fps_mode', 'passthrough',
                    '-pix_fmt', 'bgr24', '-f', 'rawvideo', 'pipe:1']
        self.proc = subprocess.Popen(self.cmd, stdin=subprocess.DEVNULL, stdout=subprocess.PIPE,
                                     stderr=subprocess.PIPE, bufsize=0)
        self._threads = [threading.Thread(target=f, daemon=True) for f in (self._stderr_loop, self._stdout_loop)]
        for t in self._threads:
            t.start()
        try:
            self._wait_first_frame(startup_timeout, f'camera "{device}"')
        except CameraError as e:
            raise CameraError(self._explain(str(e))) from None

    def _explain(self, msg):
        log = '\n'.join(self._log)
        if 'is not supported by the device' in log:
            modes = re.findall(r'(\d+x\d+@\[[^\]]*\]fps)', log)
            return (f'{self.device}: {self.requested["width"]}x{self.requested["height"]}@{self.requested["fps"]} '
                    f'is not supported. Supported modes: {", ".join(modes) or "see ffmpeg log"}')
        if _PERMISSION_RE.search(log) or 'No frame' in msg:
            return f'{msg}. Camera access may be denied: {PERMISSION_HINT}. ffmpeg said: {log[-600:] or "(nothing)"}'
        return f'{msg}. ffmpeg said: {log[-600:]}'

    def _stderr_loop(self):
        for raw in iter(self.proc.stderr.readline, b''):
            line = raw.decode(errors='replace').rstrip()
            m = _SHOWINFO_RE.search(line)
            if m:
                if (int(m.group(3)), int(m.group(4))) != self.stream_size:
                    self._end(f'camera delivered {m.group(3)}x{m.group(4)}, expected {self.stream_size}')
                with self._pts_cv:
                    self._pts.append((int(m.group(1)), float(m.group(2))))
                    if len(self._pts) > 128:
                        self._end('timestamp/frame pairing lost (128 timestamps without frames)')
                    self._pts_cv.notify_all()
            elif 'Parsed_showinfo' not in line and line:
                self._log.append(line)

    def _stdout_loop(self):
        w, h = self.stream_size
        n = 0
        while not self._ended:
            buf = _read_exact(self.proc.stdout, w * h * 3)
            host_t = time.monotonic()
            if buf is None:
                code = self.proc.wait()
                self._end(None if code in (0, -15, 255) and self.frames else
                          self._explain(f'ffmpeg exited (code {code}) after {self.frames} frames'))
                return
            with self._pts_cv:
                if not self._pts_cv.wait_for(lambda: self._pts, 1.0):
                    self._end('frame without showinfo timestamp for 1 s (pairing lost)')
                    return
                k, pts = self._pts.popleft()
            if k != n:
                self._end(f'timestamp/frame pairing mismatch (frame {n}, timestamp for {k})')
                return
            n += 1
            if self.pts_clock is None:
                self.pts_clock = 'host-monotonic' if abs(host_t - pts) < 5.0 else 'unrelated'
            cap = pts if self.pts_clock == 'host-monotonic' else None
            img = np.frombuffer(buf, np.uint8).reshape(h, w, 3)
            self._publish(self._packet(img, host_t, cap, pts))

    def info(self):
        return dict(super().info(), pts_clock=self.pts_clock, command=' '.join(self.cmd))

    def close(self):
        self._end()
        _stop_process(self.proc)
        for t in self._threads:
            t.join(2)


# ------------------------------------------------------------------ recorded video
class FileSource(LatestFrameSource):
    """Recorded video, sequential (every frame, nothing dropped). timestamp = MEDIA time (s from file start), so a
    replay is deterministic; capture_timestamp is None. Never used when PHONE is requested (select.py)."""

    def __init__(self, path, orientation=None):
        self.cap = cv2.VideoCapture(str(path))
        if not self.cap.isOpened():
            raise CameraError(f'Cannot open video file {path!r}')
        fps = self.cap.get(cv2.CAP_PROP_FPS) or 0.0
        w, h = int(self.cap.get(cv2.CAP_PROP_FRAME_WIDTH)), int(self.cap.get(cv2.CAP_PROP_FRAME_HEIGHT))
        super().__init__('FILE', str(path), str(path), w, h, fps, orientation)
        self.stream_size = (w, h)
        self.frame_count = int(self.cap.get(cv2.CAP_PROP_FRAME_COUNT))

    def read(self, timeout=1.0):
        ok, frame = self.cap.read()
        if not ok:
            self._end()
            return None
        media_t = self.cap.get(cv2.CAP_PROP_POS_MSEC) / 1000.0
        self.delivered += 1
        return self._packet(frame, time.monotonic(), None, media_t, timestamp=media_t)

    def close(self):
        self._end()
        self.cap.release()


# ------------------------------------------------------------------ simulation
def synthetic_dot(frame_id, fps, width, height):
    """Deterministic position of the synthetic laser dot (Lissajous path)."""
    t = frame_id / fps
    return (width / 2 + 0.35 * width * np.sin(2 * np.pi * 0.21 * t),
            height / 2 + 0.30 * height * np.sin(2 * np.pi * 0.13 * t + 0.7))


class SyntheticSource(LatestFrameSource):
    """SIMULATION: generated frames paced at `fps`, a bright green laser-like dot (white clipped core, green halo)
    on a dark gradient. Content depends only on frame_id; capture_timestamp is the exact generation time."""

    def __init__(self, width=640, height=480, fps=30.0, orientation=None, max_frames=None):
        super().__init__('SYNTHETIC', f'synthetic:{width}x{height}@{fps:g}', 'synthetic', width, height, fps,
                         orientation)
        self.stream_size = (width, height)
        self.max_frames = max_frames
        yy = np.linspace(20, 50, height, dtype=np.float32)[:, None]
        self._bg = np.repeat(np.repeat(yy, width, 1)[:, :, None], 3, 2).astype(np.uint8)
        self._stop = False
        self._thread = threading.Thread(target=self._loop, daemon=True)
        self._thread.start()

    def render(self, frame_id):
        w, h = self.stream_size
        img = self._bg.copy()
        x, y = synthetic_dot(frame_id, self.nominal_fps, w, h)
        c = (int(round(x)), int(round(y)))
        cv2.circle(img, c, 9, (40, 255, 40), -1, cv2.LINE_AA)       # green halo
        cv2.circle(img, c, 3, (255, 255, 255), -1, cv2.LINE_AA)     # clipped core
        return img

    def _loop(self):
        t0 = time.monotonic()
        i = 0
        while not self._stop and (self.max_frames is None or i < self.max_frames):
            t_cap = t0 + i / self.nominal_fps
            delay = t_cap - time.monotonic()
            if delay > 0:
                time.sleep(delay)
            self._publish(self._packet(self.render(i), time.monotonic(), t_cap, i / self.nominal_fps))
            i += 1
        self._end()

    def close(self):
        self._stop = True
        self._end()
        self._thread.join(2)

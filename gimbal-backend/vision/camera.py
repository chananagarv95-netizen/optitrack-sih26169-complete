"""Frame sources with timestamps.

Live camera (index or URL, e.g. a phone exposed as a USB/UVC webcam, scrcpy v4l2/virtual camera, DroidCam or an
IP-camera URL): a reader thread keeps only the newest frame so the tracker never processes a stale buffered
frame. The timestamp is the ARRIVAL time on the laptop clock (time.monotonic); true exposure time is not
available from OpenCV and is modelled as arrival - camera.arrival_to_exposure_s (see CALIBRATION.md).

Video file: frames are returned in order with their media timestamp (CAP_PROP_POS_MSEC) as the frame clock.
"""
import threading
import time

import cv2


class FrameSource:
    def __init__(self, source, width=None, height=None, fps=None, latest_only=True):
        self.is_file = isinstance(source, str) and not source.isdigit() and '://' not in source
        src = int(source) if isinstance(source, str) and source.isdigit() else source
        self.cap = cv2.VideoCapture(src)
        if not self.cap.isOpened():
            raise RuntimeError(f'Cannot open camera/video source {source!r}')
        if not self.is_file:
            if width: self.cap.set(cv2.CAP_PROP_FRAME_WIDTH, width)
            if height: self.cap.set(cv2.CAP_PROP_FRAME_HEIGHT, height)
            if fps: self.cap.set(cv2.CAP_PROP_FPS, fps)
        self.width = int(self.cap.get(cv2.CAP_PROP_FRAME_WIDTH))
        self.height = int(self.cap.get(cv2.CAP_PROP_FRAME_HEIGHT))
        self.fps = self.cap.get(cv2.CAP_PROP_FPS) or 0.0
        self.frame_count = int(self.cap.get(cv2.CAP_PROP_FRAME_COUNT)) if self.is_file else None
        self.index = -1
        self.dropped = 0
        self._latest = None
        self._stop = False
        self._lock = threading.Condition()
        self._thread = None
        if not self.is_file and latest_only:
            self._thread = threading.Thread(target=self._reader, daemon=True)
            self._thread.start()

    def _reader(self):
        n = 0
        while not self._stop:
            ok, frame = self.cap.read()
            t = time.monotonic()
            with self._lock:
                if not ok:
                    self._latest = ('EOF', None, None)
                    self._lock.notify_all()
                    return
                if self._latest is not None and self._latest[0] is not None and self._latest[0] != 'EOF':
                    self.dropped += 1                   # previous frame was never consumed
                self._latest = (n, frame, t)
                n += 1
                self._lock.notify_all()

    def read(self, timeout=1.0):
        """Returns (frame_index, bgr, t_arrival_s) or None at end of stream / timeout."""
        if self._thread is None:
            ok, frame = self.cap.read()
            if not ok:
                return None
            self.index += 1
            t = self.cap.get(cv2.CAP_PROP_POS_MSEC) / 1000.0 if self.is_file else time.monotonic()
            return self.index, frame, t
        with self._lock:
            if self._latest is None or self._latest[0] is None:
                self._lock.wait(timeout)
            item, self._latest = self._latest, (None, None, None)
        if item is None or item[0] is None or item[0] == 'EOF':
            return None
        return item

    def close(self):
        self._stop = True
        if self._thread:
            self._thread.join(timeout=1.0)
        self.cap.release()


class PhoneFrames:
    """The tracker's own phone camera (camera/select.py: UVC if macOS sees one, else scrcpy) behind the FrameSource
    interface, with the SAME saved orientation (config/camera_source.json), so calibration sees the frames tracking sees."""

    def __init__(self, request, width, height, fps):
        from camera import select as sel
        o = sel.load_config().get('orientation')
        self.src = sel.open_source(sel.select_source(request, None, width, height, fps, o))
        self.orientation = dict(o or {})
        info = self.src.info()['actual']
        self.width, self.height, self.fps, self.dropped = info['width'], info['height'], info['fps'] or 0.0, 0

    def read(self, timeout=1.0):
        p = self.src.read(timeout)
        if p is None:
            return None
        self.width, self.height = p.width, p.height
        return p.frame_id, p.image, p.timestamp

    def close(self):
        self.src.close()


def open_camera(source, width=None, height=None, fps=None, latest_only=True):
    """'phone' / 'uvc' / 'scrcpy' -> PhoneFrames; anything else (index, URL, file) -> FrameSource as before."""
    if str(source) in ('phone', 'uvc', 'scrcpy'):
        return PhoneFrames(str(source), width or 1280, height or 720, fps or 30)
    return FrameSource(source, width, height, fps, latest_only)

"""FramePacket: the ONE frame contract every consumer (tracker, display, recorder) uses.

Clock: every timestamp except FILE media time is on the host time.monotonic() clock (on macOS this is
mach_absolute_time, the same clock AVFoundation stamps camera frames with - measured, see
docs/CAMERA_ARCHITECTURE.md). Orientation is applied ONCE, inside the source, before the packet is built, so the
displayed image and the detector image are the same array and width/height are post-orientation.
"""
from dataclasses import dataclass

import cv2
import numpy as np

SOURCES = ('PHONE_UVC', 'PHONE_SCRCPY', 'MAC_WEBCAM', 'FILE', 'SYNTHETIC')
LABELS = {'PHONE_UVC': 'PHONE CAMERA', 'PHONE_SCRCPY': 'PHONE CAMERA', 'MAC_WEBCAM': 'MAC WEBCAM',
          'FILE': 'RECORDED VIDEO', 'SYNTHETIC': 'SIMULATION'}
IDENTITY = {'rotation': 0, 'flip_h': False, 'flip_v': False}


def label(source):
    """User-facing name of a source type. Only PHONE_* sources are ever called 'PHONE CAMERA'."""
    return LABELS[source]


@dataclass(frozen=True)
class FramePacket:
    frame_id: int                  # 0,1,2... per source session, strictly increasing (gaps = dropped frames)
    timestamp: float               # frame time the tracker uses: best estimate of capture time (s)
    capture_timestamp: object      # float | None: device capture time mapped to time.monotonic(), None if no mapping
    host_receive_timestamp: float  # time.monotonic() when the decoded frame was available on the Mac
    source: str                    # one of SOURCES
    camera_id: str                 # stable id: macOS unique ID, adb serial:camera id, file path
    width: int                     # after orientation
    height: int
    pixel_format: str              # 'bgr24'
    image: np.ndarray              # HxWx3 uint8 BGR, after orientation
    orientation: dict              # {'rotation': 0|90|180|270, 'flip_h': bool, 'flip_v': bool}
    device_pts: object             # float | None: raw device presentation timestamp (s) if the transport has one

    @property
    def label(self):
        return label(self.source)


def validate_orientation(o):
    """Returns a clean orientation dict or raises ValueError. None -> identity."""
    o = dict(IDENTITY, **(o or {}))
    if set(o) != set(IDENTITY):
        raise ValueError(f'orientation has unknown keys: {sorted(set(o) - set(IDENTITY))}')
    if o['rotation'] not in (0, 90, 180, 270):
        raise ValueError(f"orientation.rotation must be 0/90/180/270, got {o['rotation']!r}")
    for k in ('flip_h', 'flip_v'):
        if not isinstance(o[k], bool):
            raise ValueError(f'orientation.{k} must be true/false, got {o[k]!r}')
    return o


_ROT = {90: cv2.ROTATE_90_CLOCKWISE, 180: cv2.ROTATE_180, 270: cv2.ROTATE_90_COUNTERCLOCKWISE}


def apply_orientation(img, o):
    """Rotate CLOCKWISE by o['rotation'], then mirror left-right (flip_h), then top-bottom (flip_v)."""
    if o['rotation']:
        img = cv2.rotate(img, _ROT[o['rotation']])
    if o['flip_h'] and o['flip_v']:
        return cv2.flip(img, -1)
    if o['flip_h']:
        return cv2.flip(img, 1)
    if o['flip_v']:
        return cv2.flip(img, 0)
    return img


def oriented_size(w, h, o):
    return (h, w) if o['rotation'] in (90, 270) else (w, h)

"""Annotated display frame: image centre, detected laser centre, prediction, state, commands and latency."""
import math
import re

import cv2

_TRK = r'(?:Dark-?[Hh]orse|darkhorse)(?: \(CGT\)| CGT)?'
_BRAND = ((re.compile(r'CGT \((?i:dark-?horse)\)|(?:DARK-?HORSE)(?: \(CGT\)| CGT)?|\bCGT\b'), 'ADAPTIVE'),
          (re.compile(_TRK), 'Adaptive'), (re.compile(r'\bcgt\b'), 'adaptive'),
          (re.compile(r'\bcodex3d\b'), 'gimbal3d'), (re.compile(r'\bcodex\b'), 'esp32'), (re.compile(r'\bCodex\b'), 'ESP32'))


def brand(t):
    """Display names only: internal codenames (tracker 'Darkhorse' / CGT = the Adaptive Tracker; the 'Codex'
    ESP32 firmware) never reach the console, the web frames or the recorded MP4. Status keys stay as they are."""
    t = str(t)
    for rx, name in _BRAND:
        t = rx.sub(name, t)
    return t

STATE_COLOUR = {'SEARCH': (180, 180, 180), 'ACQUIRE': (0, 200, 255), 'TRACK': (0, 220, 0), 'PREDICT': (255, 200, 0),
                'LOST': (0, 120, 255), 'REACQUIRE': (255, 0, 255), 'SAFE_STOP': (0, 0, 255),
                'DEGRADED': (0, 190, 150)}          # DEGRADED: Darkhorse tracker (track kept, measurement quality low)


def _ok(v):
    return v is not None and not (isinstance(v, float) and math.isnan(v))


def draw(frame, row, truth_px=None, banner=None):
    img = frame.copy()
    h, w = img.shape[:2]
    cx, cy = int(round((w - 1) / 2)), int(round((h - 1) / 2))
    cv2.line(img, (cx - 15, cy), (cx + 15, cy), (255, 255, 255), 1)
    cv2.line(img, (cx, cy - 15), (cx, cy + 15), (255, 255, 255), 1)
    col = STATE_COLOUR.get(row.state, (255, 255, 255))
    if truth_px:
        cv2.circle(img, (int(truth_px[0]), int(truth_px[1])), 14, (255, 255, 0), 1)
    if row.detected:
        p = (int(round(row.x)), int(round(row.y)))
        cv2.drawMarker(img, p, (0, 0, 255), cv2.MARKER_CROSS, 22, 2)
        cv2.circle(img, p, 18, col, 2)
    if _ok(row.pred_x) and _ok(row.pred_y):
        cv2.drawMarker(img, (int(row.pred_x), int(row.pred_y)), (255, 200, 0), cv2.MARKER_TILTED_CROSS, 14, 1)
    s = max(0.45, w / 1400)
    lines = [f'{row.state}  conf {row.confidence:.2f}  cand {row.n_candidates}',
             f'cmd pan {row.pan_cmd_deg:+6.1f}  tilt {row.tilt_cmd_deg:+6.1f} deg  ({row.pan_us},{row.tilt_us} us)',
             f'err {row.err_x_px:+.0f},{row.err_y_px:+.0f} px' if row.detected else 'no detection',
             f'detect {row.detect_ms:.1f} ms  frame age {row.frame_age_ms:.0f} ms' + (f'  rtt {row.serial_rtt_ms:.1f} ms' if _ok(row.serial_rtt_ms) else '')]
    lh = int(20 * s / 0.45)
    panel = img[0:lh * len(lines) + 8, 0:int(w * 0.72)]
    panel[:] = (panel * 0.35).astype(panel.dtype)                  # dark panel behind the text
    for i, t in enumerate(lines):
        cv2.putText(img, brand(t), (8, lh * (i + 1)), cv2.FONT_HERSHEY_SIMPLEX, s, col if i == 0 else (240, 240, 240), 1, cv2.LINE_AA)
    if banner or row.state == 'SAFE_STOP':
        cv2.putText(img, brand(banner or f'SAFE STOP: {row.note}'), (8, h - 14), cv2.FONT_HERSHEY_SIMPLEX, s * 1.1, (0, 0, 255), 2, cv2.LINE_AA)
    return img

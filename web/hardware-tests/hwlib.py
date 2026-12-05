#!/usr/bin/env python3
"""
Shared analysis for the OptiTrack hardware tests (hardware-tests/README.md). Independent of the tracker:
truth comes from the screen (ArUco homography + frame counter + the page's own log), never from OptiTrack.

    python3 hardware-tests/hwlib.py markers     # write markers/aruco4x4_{0..3}.png (used by screen_beacon.html)
    python3 hardware-tests/hwlib.py selfcheck   # synthetic camera view of the screen -> recover homography, counter, beacon

Requires numpy + OpenCV with aruco (opencv-python >= 4.8; checked on 5.0.0).
"""
import csv
import json
import math
import os
import sys

import numpy as np
import cv2

HERE = os.path.dirname(os.path.abspath(__file__))
DICT = cv2.aruco.getPredefinedDictionary(cv2.aruco.DICT_4X4_50)
CELLS = 18                     # counter strip: white start, 16 bits MSB first, white stop


def write_markers(px=400):
    os.makedirs(os.path.join(HERE, 'markers'), exist_ok=True)
    for i in range(4):
        cv2.imwrite(os.path.join(HERE, 'markers', f'aruco4x4_{i}.png'), cv2.aruco.generateImageMarker(DICT, i, px))


def screen_layout(W, H):
    """Geometry of screen_beacon.html for a W x H canvas (device px): marker squares and counter strip."""
    M = round(min(W, H) * 0.12)
    pad = round(M * 0.25)
    tl = [(pad, pad), (W - pad - M, pad), (W - pad - M, H - pad - M), (pad, H - pad - M)]
    cw = (W - 2 * (M + 2 * pad)) // CELLS
    return {'M': M, 'pad': pad, 'markers': tl, 'strip': (M + 2 * pad, pad, cw, round(M * 0.35))}


def marker_corners_screen(W, H):
    """Screen coordinates of each marker's 4 outer corners (TL, TR, BR, BL order, as OpenCV reports them), in
    pixel-centre coordinates: a marker filling pixels x..x+M-1 has its outer edge at x-0.5 and x+M-0.5."""
    L = screen_layout(W, H)
    e = -0.5
    return {i: np.array([[x + e, y + e], [x + L['M'] + e, y + e], [x + L['M'] + e, y + L['M'] + e], [x + e, y + L['M'] + e]], np.float64) for i, (x, y) in enumerate(L['markers'])}


def homography(gray, W, H, stats=None):
    """Camera image -> screen homography from the 4 markers. Returns (Hcs, n_markers) or (None, n).
    stats (a dict, optional) receives corner_rms_px: RMS distance (image px) between the detected marker corners and
    the fitted homography's projection of their screen positions (lens distortion / bad corners show up here)."""
    prm = cv2.aruco.DetectorParameters()
    prm.cornerRefinementMethod = cv2.aruco.CORNER_REFINE_SUBPIX     # sub-pixel corners (default NONE is ~1 px)
    det = cv2.aruco.ArucoDetector(DICT, prm)
    corners, ids, _ = det.detectMarkers(gray)
    if ids is None:
        return None, 0
    ref = marker_corners_screen(W, H)
    src, dst = [], []
    for c, i in zip(corners, ids.ravel()):
        if int(i) in ref:
            src.extend(c.reshape(4, 2)); dst.extend(ref[int(i)])
    if len(src) < 8:
        return None, len(src) // 4
    Hcs, _ = cv2.findHomography(np.array(src), np.array(dst), cv2.RANSAC, 3.0)
    if stats is not None and Hcs is not None:
        err = to_image(Hcs, dst) - np.array(src, np.float64)
        stats['corner_rms_px'] = float(np.sqrt(np.mean(np.sum(err ** 2, axis=1))))
    return Hcs, len(src) // 4


def to_screen(Hcs, pts):
    p = cv2.perspectiveTransform(np.asarray(pts, np.float64).reshape(-1, 1, 2), Hcs)
    return p.reshape(-1, 2)


def to_image(Hcs, pts):
    return to_screen(np.linalg.inv(Hcs), pts)


def read_counter(gray, Hcs, W, H, stats=None):
    """Decode the frame counter by sampling each cell centre through the homography. None if start/stop fail.
    stats (a dict, optional) receives margin: min over cells of |value - threshold| / ((hi - lo) / 2), 1 = clean,
    ~0 = a cell between black and white (the camera saw two display frames blended)."""
    x0, y0, cw, ch = screen_layout(W, H)['strip']
    centres = [(x0 + b * cw + (cw - 2) / 2, y0 + ch / 2) for b in range(CELLS)]
    img = to_image(Hcs, centres)
    vals = []
    for (u, v) in img:
        ui, vi = int(round(u)), int(round(v))
        if not (1 <= ui < gray.shape[1] - 1 and 1 <= vi < gray.shape[0] - 1):
            return None
        vals.append(float(gray[vi - 1:vi + 2, ui - 1:ui + 2].mean()))
    hi, lo = max(vals), min(vals)
    if hi - lo < 40:
        return None
    if stats is not None:
        stats['margin'] = min(abs(v - (hi + lo) / 2) for v in vals) / ((hi - lo) / 2)
    bits = [v > (hi + lo) / 2 for v in vals]
    if not (bits[0] and bits[-1]):
        return None
    return int(''.join('1' if b else '0' for b in bits[1:-1]), 2)


def load_page_log(path):
    d = json.load(open(path))
    return d, {f['k']: f for f in d['frames']}


def load_telemetry(run_dir):
    with open(os.path.join(run_dir, 'telemetry.csv')) as f:
        return list(csv.DictReader(f))


def fnum(x):
    try:
        return float(x)
    except (TypeError, ValueError):
        return None


def quantiles(xs, ps=(0.5, 0.95, 0.99)):
    s = sorted(xs)
    return {f'p{int(p * 100)}': s[min(len(s) - 1, math.ceil(p * len(s)) - 1)] for p in ps} if s else {}


# ---------------------------------------------------------------------------------------------- self-check
def render_screen(W, H, k, beacon):
    """Rasterise what screen_beacon.html draws (markers, counter, beacon) for frame k."""
    s = np.zeros((H, W), np.uint8)
    L = screen_layout(W, H)
    M, pad = L['M'], L['pad']
    for i, (x, y) in enumerate(L['markers']):
        s[y - pad // 2:y + M + pad - pad // 2, x - pad // 2:x + M + pad - pad // 2] = 255
        s[y:y + M, x:x + M] = cv2.resize(cv2.aruco.generateImageMarker(DICT, i, 200), (M, M), interpolation=cv2.INTER_NEAREST)
    x0, y0, cw, ch = L['strip']
    for b in range(CELLS):
        on = 1 if b in (0, CELLS - 1) else (k >> (CELLS - 2 - b)) & 1
        s[y0:y0 + ch, x0 + b * cw:x0 + (b + 1) * cw - 2] = 255 if on else 0
    if beacon is not None:
        bx, by = beacon
        s[int(round(by - 5)):int(round(by + 5)), int(round(bx - 5)):int(round(bx + 5))] = 255
    return s


def selfcheck():
    W, H = 1920, 1080
    cam_w, cam_h = 1280, 720
    rng = np.random.default_rng(26169)
    worst = 0.0
    for trial in range(6):
        # A camera looking at the screen from slightly off-axis: random projective warp.
        src = np.float32([[0, 0], [W, 0], [W, H], [0, H]])
        jitter = rng.uniform(-60, 60, (4, 2)).astype(np.float32)
        dst = np.float32([[150, 90], [1130, 70], [1160, 650], [120, 640]]) + jitter
        Hsc = cv2.getPerspectiveTransform(src, dst)            # screen -> camera
        k = int(rng.integers(0, 65535))
        beacon = (rng.uniform(400, 1500), rng.uniform(300, 800))
        img = cv2.warpPerspective(render_screen(W, H, k, beacon), Hsc, (cam_w, cam_h))
        img = np.clip(cv2.GaussianBlur(img, (3, 3), 0.8) + rng.normal(0, 4, img.shape), 0, 255).astype(np.uint8)
        Hcs, n = homography(img, W, H)
        assert Hcs is not None and n == 4, f'trial {trial}: markers found {n}'
        assert read_counter(img, Hcs, W, H) == k, f'trial {trial}: counter'
        # Beacon truth in the camera image vs the true projection.
        truth_img = to_image(Hcs, [beacon])[0]
        exact = cv2.perspectiveTransform(np.float64([[beacon]]), Hsc.astype(np.float64))[0, 0]
        worst = max(worst, float(np.hypot(*(truth_img - exact))))
    assert worst < 0.5, f'homography truth error {worst:.3f} px'
    print(f'hwlib self-check: 6/6 synthetic views — 4 markers, counter decoded, beacon truth within {worst:.3f} px of the exact projection')


if __name__ == '__main__':
    cmd = sys.argv[1] if len(sys.argv) > 1 else 'selfcheck'
    if cmd == 'markers':
        write_markers(); print('markers written to', os.path.join(HERE, 'markers'))
    else:
        selfcheck()

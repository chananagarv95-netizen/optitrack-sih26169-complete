#!/usr/bin/env python3
"""
T5 — open-loop pointing error against screen truth (HIL links 8/12). For each commanded logical pose the gimbal
holds still while the phone films screen_beacon.html (static, any colour); the camera's real pointing direction is
the screen point under the image centre (ArUco homography), converted to an angle with the measured screen pitch
and camera-to-screen distance. Compared with the commanded angle: per-axis gain, offset, residual RMS and max.

    python3 hardware-tests/t5_pointing_error.py sweep --port <PORT> [--grid -10,-5,0,5,10] [--seconds 6] [--protocol cardboard|codex] [--profile NAME]
        (runs rig_run.py --mode real --start-pose P T for every grid point: REAL SERVO MOTION, operator at E-STOP;
         each port open resets the cardboard board, which boots to HOME and then slews to the pose)
    python3 hardware-tests/t5_pointing_error.py analyze RUN_DIR... --page PAGE_LOG.json --pitch-mm 0.2331 --distance-mm 600
    python3 hardware-tests/t5_pointing_error.py selfcheck

Pre-registered: the calibration claim (tilt 0.78 deg RMS, pan 0.68-0.94 deg) is CONFIRMED only if the residual RMS
after the fitted gain is <= the claimed value + 0.1 deg on two independent sweeps; otherwise it is reported as measured.
Screen pitch = monitor width (mm) / horizontal resolution (device px); distance from the phone lens to the screen.
"""
import json
import math
import os
import subprocess
import sys

import cv2
import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import hwlib  # noqa: E402


def screen_point_under_centre(video, W, H, last_s=2.0, fps=30):
    cap = cv2.VideoCapture(video)
    pts = []
    while True:
        ok, img = cap.read()
        if not ok:
            break
        Hcs, n = hwlib.homography(cv2.cvtColor(img, cv2.COLOR_BGR2GRAY), W, H)
        if Hcs is not None:
            pts.append(hwlib.to_screen(Hcs, [[(img.shape[1] - 1) / 2, (img.shape[0] - 1) / 2]])[0])
    pts = pts[-int(last_s * fps):]
    return (np.mean(pts, axis=0), np.std(pts, axis=0), len(pts)) if pts else (None, None, 0)


def fit(cmd, meas):
    A = np.vstack([cmd, np.ones_like(cmd)]).T
    (g, o), *_ = np.linalg.lstsq(A, meas, rcond=None)
    res = meas - (g * cmd + o)
    return {'gain_real_per_commanded': float(g), 'offset_deg': float(o), 'residual_rms_deg': float(np.sqrt(np.mean(res ** 2))),
            'residual_max_deg': float(np.max(np.abs(res))), 'raw_rms_error_deg': float(np.sqrt(np.mean((meas - cmd) ** 2))), 'n': int(len(cmd))}


def analyze(points, W, H, pitch_mm, distance_mm):
    """points: list of (cmd_pan, cmd_tilt, screen_xy). Angles relative to the (0, 0) pose (or the grid mean)."""
    ref = next((p[2] for p in points if p[0] == 0 and p[1] == 0), np.mean([p[2] for p in points], axis=0))
    ang = lambda d: math.degrees(math.atan(d * pitch_mm / distance_mm))
    cp = np.array([p[0] for p in points]); ct = np.array([p[1] for p in points])
    mp = np.array([ang(p[2][0] - ref[0]) for p in points]); mt = np.array([-ang(p[2][1] - ref[1]) for p in points])   # screen y down = tilt down
    out = {}
    if len(set(cp)) > 1:
        out['pan'] = fit(cp, mp)
    if len(set(ct)) > 1:
        out['tilt'] = fit(ct, mt)
    return out


def sweep(port, grid, seconds, protocol='cardboard', profile='cardboard'):
    here = os.path.dirname(os.path.abspath(__file__))
    runs = []
    for p in grid:
        for t in ([0] if p != 0 else grid):              # pan line at tilt 0, tilt line at pan 0
            r = subprocess.run([sys.executable, os.path.join(here, 'rig_run.py'), '--mode', 'real', '--protocol', protocol, '--port', port,
                                '--profile', profile, '--camera', 'phone', '--size', '1280x720', '--duration', str(seconds), '--no-display',
                                '--start-pose', str(p), str(t)], capture_output=True, text=True)
            d = next((l.split('run dir:', 1)[1].strip() for l in r.stdout.splitlines() if 'run dir:' in l), None)
            runs.append({'pan': p, 'tilt': t, 'run_dir': d, 'rc': r.returncode})
            print(json.dumps(runs[-1]))
    return runs


def selfcheck():
    """Synthetic camera rotating about its centre in front of the screen: known gain 0.9 pan, 1.0 tilt."""
    W, H, cw, ch = 1920, 1080, 1280, 720
    pitch, dist, f = 0.25, 800.0, 900.0      # all 4 markers stay in view over +-10 deg (as the real setup must)
    K = np.array([[f, 0, (cw - 1) / 2], [0, f, (ch - 1) / 2], [0, 0, 1]])
    pts = []
    for p in (-10, -5, 0, 5, 10):
        for t in ([0] if p != 0 else (-10, -5, 0, 5, 10)):
            a, b = math.radians(0.9 * p), math.radians(1.0 * t)
            R = cv2.Rodrigues(np.array([0, a, 0]))[0] @ cv2.Rodrigues(np.array([b, 0, 0]))[0]   # +b: optical axis toward screen-up (image y is down)
            # screen point (x, y px) -> world (mm) on plane z = dist, centred on the optical axis at rest
            S = np.array([[pitch, 0, -pitch * (W - 1) / 2], [0, pitch, -pitch * (H - 1) / 2], [0, 0, dist]])
            Hsc = K @ R.T @ S
            img = cv2.warpPerspective(hwlib.render_screen(W, H, 7, None), Hsc / Hsc[2, 2], (cw, ch))
            Hcs, n = hwlib.homography(img, W, H)
            assert n == 4, f'pose {p},{t}: only {n} markers in view'
            pts.append((p, t, hwlib.to_screen(Hcs, [[(cw - 1) / 2, (ch - 1) / 2]])[0]))
    r = analyze(pts, W, H, pitch, dist)
    assert abs(r['pan']['gain_real_per_commanded'] - 0.9) < 0.02 and abs(r['tilt']['gain_real_per_commanded'] - 1.0) < 0.02, r
    print(f"t5 self-check: recovered gains pan {r['pan']['gain_real_per_commanded']:.3f} (truth 0.900), tilt {r['tilt']['gain_real_per_commanded']:.3f} (truth 1.000); residual RMS {r['pan']['residual_rms_deg']:.3f} / {r['tilt']['residual_rms_deg']:.3f} deg")


if __name__ == '__main__':
    a = sys.argv[1:] or ['selfcheck']
    opt = lambda k, d=None: a[a.index(k) + 1] if k in a else d
    if a[0] == 'sweep':
        print(json.dumps(sweep(opt('--port'), [float(x) for x in opt('--grid', '-10,-5,0,5,10').split(',')], float(opt('--seconds', 6)), opt('--protocol', 'cardboard'), opt('--profile', 'cardboard')), indent=1))
    elif a[0] == 'analyze':
        meta, _ = hwlib.load_page_log(opt('--page'))
        W, H = meta['screen_px']
        pts = []
        for d in [x for x in a[1:] if os.path.isdir(x)]:
            cfg = json.load(open(os.path.join(d, 'raw_frames.json')))['argv']
            i = cfg.index('--start-pose'); p, t = float(cfg[i + 1]), float(cfg[i + 2])
            m, s, n = screen_point_under_centre(os.path.join(d, 'annotated.mp4'), W, H)
            if m is not None:
                pts.append((p, t, m))
        print(json.dumps(analyze(pts, W, H, float(opt('--pitch-mm')), float(opt('--distance-mm'))), indent=1))
    else:
        selfcheck()

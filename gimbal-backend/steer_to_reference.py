#!/usr/bin/env python3
"""Steer the gimbal until the FIXED laser dot sits at a reference pixel (the operator's hand-set centre), one serial
session. Separable per-axis gains MEASURED on this rig (portrait: pan moves raw y, tilt moves raw x). Every final
approach is made from the same side (pre-load) so backlash is taken up the same way each time.
  .venv/bin/python steer_to_reference.py --target-px=X,Y --guess=PAN,TILT --pan-gain=-16.2 --tilt-gain=15 --out FILE"""
import argparse, json, statistics, time
import numpy as np
import config
from serial_protocol.actuators import CodexActuator
from vision.camera import open_camera
from vision.detector import LaserDetector
ap = argparse.ArgumentParser()
ap.add_argument('--target-px', required=True); ap.add_argument('--guess', required=True)
ap.add_argument('--pan-gain', type=float, required=True, help='raw y px per pan deg'); ap.add_argument('--tilt-gain', type=float, required=True, help='raw x px per tilt deg')
ap.add_argument('--pan-window', default='-30,20'); ap.add_argument('--tilt-window', default='-30,12'); ap.add_argument('--rate', type=float, default=5.0)
ap.add_argument('--preload', type=float, default=3.0); ap.add_argument('--tol', type=float, default=2.0); ap.add_argument('--out', required=True)
ap.add_argument('--port', default='/dev/cu.usbserial-5A770550981')
a = ap.parse_args()
tgt = np.array([float(v) for v in a.target_px.split(',')])
cfg = config.load(); cfg['detector']['colour'] = 'red'
cam = open_camera('phone', 1280, 720, 30); det = LaserDetector(cfg['detector'])
act = CodexActuator(a.port, cfg)                   # resets the board: DISABLED
win = {'PAN': [float(v) for v in a.pan_window.split(',')], 'TILT': [float(v) for v in a.tilt_window.split(',')]}
last = {'xy': None}
rec = {'utc': time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime()), 'label': 'MEASURED (fixed laser dot, phone camera)', 'target_raw_px': tgt.tolist(),
       'gains_raw_px_per_deg': {'pan_y': a.pan_gain, 'tilt_x': a.tilt_gain}, 'steps': []}


def dot(n=15):
    pts = []
    for _ in range(n):
        it = cam.read(2.0)
        if it is None: continue
        prior = tuple(last['xy']) if last['xy'] is not None else None
        d = det.detect(it[1], prior=prior, roi_radius=250 if prior else None)[0]
        if d: pts.append((d.x, d.y))
    if len(pts) < n // 2: return None
    best = max(([q for q in pts if np.hypot(q[0] - c[0], q[1] - c[1]) <= 8] for c in pts), key=len)
    if len(best) < n // 2: return None
    last['xy'] = np.array([statistics.median(q[i] for q in best) for i in (0, 1)])
    return last['xy'].copy()


def clampw(p, t):
    return min(max(p, win['PAN'][0]), win['PAN'][1]), min(max(t, win['TILT'][0]), win['TILT'][1])


def go(p, t, note):
    p, t = clampw(round(p, 2), round(t, 2))
    # pre-load: pan from below, tilt from ABOVE (through range already travelled), the same side every time
    act.goto(*clampw(p - a.preload, t + a.preload)); act.goto(p, t); time.sleep(0.8)
    d = dot()
    rec['steps'].append({'cmd_deg': [p, t], 'note': note, 'dot_raw_px': None if d is None else d.round(2).tolist(),
                         'err_px': None if d is None else (tgt - d).round(2).tolist()})
    print(json.dumps(rec['steps'][-1]), flush=True)
    return (p, t), d


try:
    r = act.hello()
    for ax in ('PAN', 'TILT'):
        c = list(r['cal_' + ax.lower()]); act.calibrate_axis(ax, c[0], c[1], round(win[ax][0] * 100), round(win[ax][1] * 100), round(a.rate * 100), c[5])
    act.arm()
    cur, d = go(*(float(v) for v in a.guess.split(',')), 'guess')
    for i in range(8):
        if d is None:
            rec['stopped'] = 'lost the dot'; break
        err = tgt - d                               # want dot -> target: d_pan = err_y / pan_gain, d_tilt = err_x / tilt_gain
        if np.hypot(*err) <= a.tol:
            break
        dp, dt = np.clip(err[1] / a.pan_gain, -2, 2), np.clip(err[0] / a.tilt_gain, -2, 2)
        cur, d = go(cur[0] + dp, cur[1] + dt, f'refine {i}')
    rec['zero_cmd_deg'] = list(cur)
    rec['final_err_px'] = None if d is None else round(float(np.hypot(*(tgt - d))), 2)
finally:
    act.close(hold=True); cam.close()
json.dump(rec, open(a.out, 'w'), indent=1)
print('ZERO (commanded deg at default 10 us/deg):', rec.get('zero_cmd_deg'), 'final error px:', rec.get('final_err_px'))

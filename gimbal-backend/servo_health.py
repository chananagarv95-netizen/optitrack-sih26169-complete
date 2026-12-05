#!/usr/bin/env python3
"""Servo health check against the resting laser dot (one serial session): at a base pose where the dot is visible,
move each axis +A, back, -A, back (firmware-slewed, inside volatile windows) and measure the dot shift with the
camera. Healthy: |shift| similar for + and - and consistent on return; a stripped / slipping axis barely moves.
  .venv/bin/python servo_health.py --base=-25,-8 --amp 3 --out evidence/final-gimbal/S4/servo_health.json"""
import argparse, json, statistics, time
import numpy as np
import config
from serial_protocol.actuators import CodexActuator
from vision.camera import open_camera
from vision.detector import LaserDetector
ap = argparse.ArgumentParser(); ap.add_argument('--base', default='-25,-8'); ap.add_argument('--amp', type=float, default=3.0)
ap.add_argument('--out', required=True); ap.add_argument('--port', default='/dev/cu.usbserial-5A770550981')
a = ap.parse_args()
cfg = config.load(); cfg['detector']['colour'] = 'red'
cam = open_camera('phone', 1280, 720, 30); det = LaserDetector(cfg['detector'])
act = CodexActuator(a.port, cfg)                      # board resets: DISABLED
last = {'xy': None}

def dot(n=15):
    pts = []
    for _ in range(n):
        it = cam.read(2.0)
        if it is None: continue
        d = det.detect(it[1], prior=tuple(last['xy']) if last['xy'] is not None else None, roi_radius=250 if last['xy'] is not None else None)[0]
        if d: pts.append((d.x, d.y))
    if len(pts) < n // 2: return None
    best = max(([q for q in pts if np.hypot(q[0] - c[0], q[1] - c[1]) <= 12] for c in pts), key=len)
    if len(best) < n // 2: return None
    last['xy'] = np.array([statistics.median(q[i] for q in best) for i in (0, 1)])
    return last['xy'].copy()

rec = {'utc': time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime()), 'label': 'MEASURED (resting laser dot, phone camera)', 'moves': []}
try:
    r = act.hello()
    for ax, (lo, hi) in (('PAN', (-40, 10)), ('TILT', (-15, 10))):
        c = list(r['cal_' + ax.lower()]); act.calibrate_axis(ax, c[0], c[1], lo * 100, hi * 100, 500, c[5])
    act.arm()
    bp, bt = (float(v) for v in a.base.split(','))
    act.goto(bp, bt); time.sleep(1.0); d0 = dot()
    rec['base_dot_raw_px'] = None if d0 is None else d0.round(2).tolist()
    if d0 is None:
        raise SystemExit('no dot at the base pose')
    for ax in ('pan', 'tilt'):
        for sgn in (1, -1):
            tgt = (bp + sgn * a.amp, bt) if ax == 'pan' else (bp, bt + sgn * a.amp)
            act.goto(*tgt); time.sleep(1.0); dm = dot()
            act.goto(bp, bt); time.sleep(1.0); dr = dot()
            mv = {'axis': ax, 'cmd_delta_deg': sgn * a.amp, 'dot_at_target': None if dm is None else dm.round(1).tolist(),
                  'shift_px': None if dm is None else round(float(np.hypot(*(dm - d0))), 1),
                  'shift_vec_px': None if dm is None else (dm - d0).round(1).tolist(),
                  'return_error_px': None if dr is None else round(float(np.hypot(*(dr - d0))), 1)}
            rec['moves'].append(mv); print(json.dumps(mv), flush=True)
finally:
    act.close(hold=True); cam.close()
json.dump(rec, open(a.out, 'w'), indent=1)

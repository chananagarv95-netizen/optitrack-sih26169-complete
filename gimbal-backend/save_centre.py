#!/usr/bin/env python3
"""Write the operator-confirmed centre into the ESP32 (one serial session), check the travel with the camera, then SAVE.
CAL is accepted only while DISABLED (PWM off: support the phone). Portrait frame (rotation 90): with pan direction -1,
+pan turns the camera RIGHT (dot moves left) and +tilt UP (dot moves down) - the tracker's convention.
Each range step must move the fixed laser dot by >= 40 % of the expected shift, otherwise that side stops there
(stall / hard stop / lost dot). Saved limits = the verified range.
  .venv/bin/python save_centre.py --pan-us 1800 --tilt-us 1568 --out evidence/final-gimbal/S4/save_centre.json"""
import argparse, json, statistics, time
import numpy as np
import config
from serial_protocol.actuators import CodexActuator
from vision.camera import open_camera
from vision.detector import LaserDetector
ap = argparse.ArgumentParser()
ap.add_argument('--pan-us', type=int, required=True); ap.add_argument('--tilt-us', type=int, required=True)
ap.add_argument('--pan-dir', type=int, default=-1); ap.add_argument('--tilt-dir', type=int, default=1)
ap.add_argument('--pan-range', type=float, default=20.0); ap.add_argument('--tilt-range', type=float, default=15.0)
ap.add_argument('--step', type=float, default=4.0); ap.add_argument('--rate', type=float, default=30.0)
ap.add_argument('--gain', type=float, default=15.5, help='expected px per deg (both axes, approx)')
ap.add_argument('--port', default='/dev/cu.usbserial-5A770550981'); ap.add_argument('--out', required=True)
a = ap.parse_args()
cfg = config.load(); cfg['detector']['colour'] = 'red'
cam = open_camera('phone', 1280, 720, 30); det = LaserDetector(cfg['detector'])
last = {'xy': None}
rec = {'utc': time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime()), 'label': 'MEASURED (fixed laser dot, portrait frame rotation 90)',
       'neutral_us': {'pan': a.pan_us, 'tilt': a.tilt_us}, 'direction': {'pan': a.pan_dir, 'tilt': a.tilt_dir}, 'steps': []}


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


def cal(act, lim, save=False):
    act.disable(); act.hello()
    for ax, us, d in (('PAN', a.pan_us, a.pan_dir), ('TILT', a.tilt_us, a.tilt_dir)):
        lo, hi = lim[ax]
        act.calibrate_axis(ax, us, 1000, round(lo * 100), round(hi * 100), round(a.rate * 100), d)
    r = act.save() if save else None                 # SAVE is accepted only while DISABLED
    act.arm(); act.goto(0.0, 0.0)
    return r


act = CodexActuator(a.port, cfg)                     # resets the board: DISABLED, PWM off
try:
    act.hello()
    cal(act, {'PAN': (-a.pan_range, a.pan_range), 'TILT': (-a.tilt_range, a.tilt_range)})   # volatile, for the check
    time.sleep(1.0)
    d0 = dot(); rec['dot_at_centre_px'] = None if d0 is None else d0.round(2).tolist()
    if d0 is None:
        raise SystemExit('no laser dot at the centre: point the resting laser into view and run again')
    verified = {}
    for ax, k, sign, rng in (('PAN', 0, -1, a.pan_range), ('TILT', 1, 1, a.tilt_range)):
        # expected dot shift per +1 deg: pan -> x decreases, tilt -> y increases (image y down)
        for side in (1, -1):
            ok, prev, last['xy'] = 0.0, d0.copy(), d0.copy()
            for v in np.arange(a.step, rng + 1e-6, a.step):
                tgt = side * v
                act.goto(*((tgt, 0.0) if ax == 'PAN' else (0.0, tgt))); time.sleep(0.7)
                d = dot()
                moved = None if d is None else float((d - prev)[k] * sign * side)
                good = moved is not None and moved >= 0.4 * a.gain * a.step
                rec['steps'].append({'axis': ax, 'cmd_deg': round(float(tgt), 2), 'dot_px': None if d is None else d.round(2).tolist(),
                                     'shift_px': None if moved is None else round(moved, 1), 'ok': good})
                print(json.dumps(rec['steps'][-1]), flush=True)
                if not good: break
                ok, prev = float(v), d
            verified[(ax, side)] = ok
            act.goto(0.0, 0.0); time.sleep(0.7); last['xy'] = d0.copy()
    lim = {ax: (-verified[(ax, -1)], verified[(ax, 1)]) for ax in ('PAN', 'TILT')}
    if any(lo >= hi for lo, hi in lim.values()):     # firmware needs min <= 0 <= max, min < max; never save unverified travel
        raise SystemExit(f'no verified travel on an axis {lim}: nothing saved')
    rec['verified_limits_deg'] = lim
    # px/deg (portrait frame) from the verified steps, least squares through the centre
    for ax, k in (('PAN', 0), ('TILT', 1)):
        s = [(st['cmd_deg'], st['dot_px'][k] - d0[k]) for st in rec['steps'] if st['axis'] == ax and st['ok']]
        if s:
            x, y = np.array(s).T; rec[f'px_per_deg_{ax.lower()}'] = round(float(abs((x @ y) / (x @ x))), 3)
    rec['save_reply'] = cal(act, lim, save=True)
    st = act.status(); rec['status_after_save'] = {k: st.get(k) for k in ('state', 'config_source', 'config_revision', 'cal_pan', 'cal_tilt', 'pulse_us')}
finally:
    act.close(hold=True); cam.close()
    json.dump(rec, open(a.out, 'w'), indent=1, default=str)
print('SAVED:', rec.get('status_after_save'), 'px/deg', rec.get('px_per_deg_pan'), rec.get('px_per_deg_tilt'))

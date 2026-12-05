#!/usr/bin/env python3
"""Automatic camera calibration against a FIXED laser dot placed straight ahead of the gimbal (one serial session;
opening the port resets this board, so everything happens in this process).

1. Volatile firmware windows (pan [-25, +10], tilt [-10, +10] deg, 5 deg/s) are set while the board is DISABLED.
2. From the start pose the dot is located in the RAW camera frame (orientation-free).
3. Jacobian: symmetric +/-STEP moves per axis -> raw image px per commanded degree (2x2). This measures which
   image axis each servo moves (portrait / landscape) and its sign, instead of assuming them.
4. Centring: Newton steps dcmd = -J^-1 (dot - image centre), each clamped to MAX_STEP deg and kept inside the
   windows, until the dot is within TOL px of the image centre. The final command is the boresight zero.
5. Hold there. Nothing is saved to flash; the JSON holds every frame measurement.
  .venv/bin/python camera_boresight_auto.py --start -14,0 --out evidence/final-gimbal/S8/boresight_auto.json"""
import argparse, json, statistics, time
import numpy as np
import config
from serial_protocol.actuators import CodexActuator
from vision.camera import open_camera
from vision.detector import LaserDetector

ap = argparse.ArgumentParser()
ap.add_argument('--out', required=True); ap.add_argument('--start', default='-14,0'); ap.add_argument('--step', type=float, default=1.5)
ap.add_argument('--max-step', type=float, default=2.0); ap.add_argument('--tol', type=float, default=3.0)
ap.add_argument('--pan-window', default='-25,10'); ap.add_argument('--tilt-window', default='-10,10'); ap.add_argument('--rate', type=float, default=5.0)
ap.add_argument('--target-px', default=None, help='raw x,y to steer the dot to (default: image centre)')
ap.add_argument('--colour', default='red'); ap.add_argument('--port', default='/dev/cu.usbserial-5A770550981')
a = ap.parse_args()
cfg = config.load(); cfg['detector']['colour'] = a.colour
cam = open_camera('phone', 1280, 720, 30)
det = LaserDetector(cfg['detector'])
act = CodexActuator(a.port, cfg)                 # board resets here: DISABLED, PWM off
rec = {'utc': time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime()), 'label': 'MEASURED (fixed red laser dot, phone camera, raw frames)',
       'frame_orientation': cam.orientation, 'measurements': []}
win = {'PAN': [float(v) for v in a.pan_window.split(',')], 'TILT': [float(v) for v in a.tilt_window.split(',')]}


LAST = {'xy': None}                              # the dot is FOLLOWED: search an ROI around its last position


def dot(n=15, note='', roi=180, keep=12.0):
    """Robust dot centre (raw px): detections inside an ROI around the last dot (full frame only when there is none),
    then only those within `keep` px of their median. Returns ((xy, spread, n_used), shape) or (None, shape)."""
    pts, shape = [], None
    for _ in range(n):
        it = cam.read(2.0)
        if it is None:
            continue
        shape = it[1].shape
        prior = tuple(LAST['xy']) if LAST['xy'] is not None else None
        d = det.detect(it[1], prior=prior, roi_radius=roi if prior else None)[0]
        if d:
            pts.append((d.x, d.y))
    if len(pts) < n // 2:
        return None, shape
    # largest group of mutually consistent detections (a fixed laser dot repeats; a flickering false candidate does not)
    best = max(([q for q in pts if np.hypot(q[0] - c[0], q[1] - c[1]) <= keep] for c in pts), key=len)
    m = [statistics.median(q[i] for q in best) for i in (0, 1)]
    good = [q for q in pts if np.hypot(q[0] - m[0], q[1] - m[1]) <= keep]
    if len(good) < n // 2:
        return None, shape                       # inconsistent: never feed a jumping detection into the fit
    xy = np.array([statistics.median(q[i] for q in good) for i in (0, 1)])
    LAST['xy'] = xy
    return (xy, [statistics.pstdev(q[i] for q in good) for i in (0, 1)], len(good)), shape


def visit(p, t, note):
    act.goto(p, t); time.sleep(0.8)
    r, shape = dot(note=note)
    rec['measurements'].append({'cmd_deg': [p, t], 'note': note, 'dot_raw_px': None if r is None else [round(float(v), 2) for v in r[0]],
                                'dot_spread_px': None if r is None else [round(v, 2) for v in r[1]], 'frames_with_dot': None if r is None else r[2]})
    print(json.dumps(rec['measurements'][-1]), flush=True)
    return (None if r is None else r[0]), shape


inside = lambda p, t: win['PAN'][0] <= p <= win['PAN'][1] and win['TILT'][0] <= t <= win['TILT'][1]
try:
    r = act.hello()
    for ax in ('PAN', 'TILT'):
        c = list(r['cal_' + ax.lower()])
        act.calibrate_axis(ax, c[0], c[1], round(win[ax][0] * 100), round(win[ax][1] * 100), round(a.rate * 100), c[5])
    act.arm()                                     # PWM on at neutral
    d0 = None
    for cand in a.start.split(';'):               # try start poses in order until the dot is seen
        p, t = (float(v) for v in cand.split(','))
        if not inside(p, t):
            continue
        d0, shape = visit(p, t, f'start {p},{t}')
        if d0 is not None:
            break
    if d0 is None:
        raise SystemExit('NO DOT at the start pose: put the laser dot in the camera view (straight ahead) and run again')
    H, W = shape[:2]
    centre = np.array([float(v) for v in a.target_px.split(',')]) if a.target_px else np.array([(W - 1) / 2, (H - 1) / 2])
    rec['target_raw_px'] = centre.tolist(); rec['target_source'] = 'operator hand-set centre reference' if a.target_px else 'image centre'
    rec['frame_size_raw'] = [W, H]
    J = np.zeros((2, 2))
    for col, (dp, dt) in enumerate(((a.step, 0.0), (0.0, a.step))):
        plus, _ = visit(p + dp, t + dt, f'jacobian +{"pan" if col == 0 else "tilt"}')
        minus, _ = visit(p - dp, t - dt, f'jacobian -{"pan" if col == 0 else "tilt"}')
        if plus is None or minus is None:
            raise SystemExit('lost the dot during the Jacobian steps: move the dot nearer the image centre')
        J[:, col] = (plus - minus) / (2 * a.step)
    rec['jacobian_raw_px_per_deg'] = J.round(3).tolist()
    cosang = abs(np.dot(J[:, 0], J[:, 1])) / (np.linalg.norm(J[:, 0]) * np.linalg.norm(J[:, 1]))
    rec['jacobian_axis_cosine'] = round(float(cosang), 3)
    if cosang > 0.5:                              # pan and tilt must move the dot along clearly different image axes
        raise SystemExit(f'Jacobian columns nearly parallel (cos {cosang:.2f}): measurements unreliable, stopping')
    print('J (raw px per commanded deg; columns pan, tilt):', J.round(2).tolist(), flush=True)
    cur, d = (p, t), d0
    for it in range(15):
        d, _ = visit(*cur, f'centring {it}') if it else visit(*cur, 'centring 0')
        if d is None:
            raise SystemExit('lost the dot while centring')
        err = d - centre
        if np.hypot(*err) <= a.tol:
            break
        step = -np.linalg.solve(J, err)
        n = np.hypot(*step)
        if n > a.max_step:
            step *= a.max_step / n
        nxt = (round(cur[0] + step[0], 2), round(cur[1] + step[1], 2))
        if not inside(*nxt):
            rec['stopped'] = f'next step {nxt} is outside the windows {win}: widen with the operator first'
            print(rec['stopped']); break
        cur = nxt
    rec['boresight_zero_cmd_deg'] = list(cur)
    rec['final_dot_raw_px'] = None if d is None else [round(float(v), 2) for v in d]
    rec['final_error_px'] = None if d is None else round(float(np.hypot(*(d - centre))), 2)
    rec['image_centre_raw_px'] = centre.tolist()
finally:
    act.close(hold=True)
    cam.close()
json.dump(rec, open(a.out, 'w'), indent=1)
print('BORESIGHT ZERO (commanded deg, default 10 us/deg):', rec.get('boresight_zero_cmd_deg'), 'final error px:', rec.get('final_error_px'))

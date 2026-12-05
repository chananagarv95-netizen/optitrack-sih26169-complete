#!/usr/bin/env python3
"""Automatic pan zero from an operator-set reference, in ONE serial session (opening the port resets this board).
1. Servos are free (board DISABLED after the reset): the operator has turned the pan by hand to straight ahead.
2. Reference frame (hands off).  3. Volatile pan window [-25, +10] deg at 5 deg/s (board still DISABLED: no extra drop).
4. ENABLE: both servos go to electrical neutral.  5. Visit pan commands, phase-correlate each view with the reference
   along the pan image axis; the command where that shift crosses 0 is the pan zero (linear interpolation).
6. Hold there. Nothing is saved to flash. Output JSON with every measurement.
  .venv/bin/python zero_by_reference.py --axis-px dy --out evidence/final-gimbal/S4/pan_zero.json"""
import argparse, json, time
import cv2, numpy as np
import config
from serial_protocol.actuators import CodexActuator
from vision.camera import open_camera
ap = argparse.ArgumentParser(); ap.add_argument('--out', required=True); ap.add_argument('--axis-px', choices=['dx', 'dy'], default='dy')
ap.add_argument('--coarse', default='0,-4,-8,-10,-12,-14,-16,-18,-20,-22'); ap.add_argument('--port', default='/dev/cu.usbserial-5A770550981')
a = ap.parse_args()
cam = open_camera('phone', 1280, 720, 30)
act = CodexActuator(a.port, config.load())          # resets the board: DISABLED, PWM off (servos stay free)
k = 1 if a.axis_px == 'dy' else 0

def grab(n=12):
    imgs = []
    while len(imgs) < n:
        it = cam.read(2.0)
        if it is not None:
            imgs.append(cv2.cvtColor(it[1], cv2.COLOR_BGR2GRAY).astype(np.float32))
    return np.mean(imgs[-6:], axis=0)

rec = {'utc': time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime()), 'label': 'MEASURED (operator-set straight-ahead reference; phone camera phase correlation)', 'points': []}
try:
    time.sleep(1.0)
    ref = grab(); win = cv2.createHanningWindow(ref.shape[::-1], cv2.CV_32F)
    cv2.imwrite(a.out.replace('.json', '_reference.jpg'), cv2.resize(ref.astype(np.uint8), (640, 360)))
    r = act.hello(); pan = list(r['cal_pan'])
    act.calibrate_axis('PAN', pan[0], pan[1], -2500, pan[3], 500, pan[5])
    act.arm()                                         # both servos -> electrical neutral
    def measure(p):
        act.goto(p, 0.0); time.sleep(1.0)
        (dx, dy), resp = cv2.phaseCorrelate(ref, grab(), win)
        pt = {'pan_cmd_deg': p, 'dx_px': round(dx, 1), 'dy_px': round(dy, 1), 'response': round(resp, 3)}
        rec['points'].append(pt); print(json.dumps(pt), flush=True)
        return (dx, dy)[k], resp
    coarse = [(p, *measure(p)) for p in (float(v) for v in a.coarse.split(','))]
    zero = None
    for (p0, s0, r0), (p1, s1, r1) in zip(coarse, coarse[1:]):
        if r0 > 0.05 and r1 > 0.05 and s0 * s1 <= 0:     # sign change between two trustworthy points
            fine = [(p, *measure(p)) for p in np.arange(min(p0, p1), max(p0, p1) + 0.01, 0.5)]
            good = [f for f in fine if f[2] > 0.05]
            for (q0, t0, _), (q1, t1, _) in zip(good, good[1:]):
                if t0 * t1 <= 0:
                    zero = q0 + (q1 - q0) * (0 - t0) / (t1 - t0) if t1 != t0 else q0
                    break
            break
    rec['pan_zero_cmd_deg'] = None if zero is None else round(zero, 2)
    if zero is not None:
        act.goto(round(zero * 4) / 4, 0.0)               # hold at the found zero (0.25 deg grid)
    rec['cal_pan_volatile'] = act.status()['cal_pan']
finally:
    act.close(hold=True); cam.close()
json.dump(rec, open(a.out, 'w'), indent=1)
print('PAN ZERO (commanded deg, default 10 us/deg):', rec.get('pan_zero_cmd_deg'))

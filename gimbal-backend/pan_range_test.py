#!/usr/bin/env python3
"""Does the camera PHYSICALLY turn where the pan command says, all the way to the end stops? Measured by the phone
camera (image shift of a still scene), not by the firmware's echo.

  python pan_range_test.py --port /dev/cu.usbserial-XXXX [--profile cardboard] [--axis pan|tilt]

Steps the axis 0 -> -5 -> -10 -> -15 -> -20 (LEFT / DOWN) -> back through 0 -> +5 .. +20 (RIGHT / UP) -> 0, holding
~1 s at each, and prints the REAL angle reached at every step (image shift / measured px per real degree). Keep the
scene still and the laser off. Moves inside the approved +-20 deg window; ends at centre, holding.
"""
import argparse
import json
import sys
import time
from pathlib import Path

import config
from cardboard_calibrate import robust_dx
from cardboard_test import image_shift
from serial_protocol.cardboard import CardboardActuator

STEPS = [0, -5, -10, -15, -20, -15, -10, -5, 0, 5, 10, 15, 20, 15, 10, 5, 0]


def frame(cam, settle=1.0):
    end, img = time.monotonic() + settle, None
    while time.monotonic() < end or img is None:
        p = cam.read(timeout=1.0)
        img = p.image if p is not None else img
    return img


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('--port', required=True)
    ap.add_argument('--profile', default='cardboard')
    ap.add_argument('--axis', choices=['pan', 'tilt'], default='pan')
    a = ap.parse_args()
    from camera import select as sel
    cfg = config.load(profile=a.profile)
    f = cfg['calibration']['px_per_deg_pan'] * 1280 / cfg['calibration']['image_width']     # px per real deg at 1280
    k = 0 if a.axis == 'pan' else 1
    try:
        cam = sel.open_source(sel.select_source('phone', None, 1280, 720, 30))
    except Exception as e:
        sys.exit(f'PHONE CAMERA NOT AVAILABLE (close the other session / camera app) - nothing was moved.\n{e}')
    act = CardboardActuator(a.port, cfg)
    rows = []
    snaps = Path(f"runs/{a.axis}-range-{time.strftime('%Y%m%d-%H%M%S')}"); snaps.mkdir(parents=True)
    try:
        act.arm()
        act.goto(0.0, 0.0, hold=False)
        ref = frame(cam)
        prev, prev_real = ref, 0.0          # step-to-step shifts (5 deg, large overlap) summed: robust at the ends
        print(f'{a.axis.upper()} range test, {f:.2f} px per real degree at 1280x720 (profile {a.profile}); '
              f'{"LEFT" if k == 0 else "DOWN"} = negative')
        for s in STEPS:
            tgt = (float(s), 0.0) if k == 0 else (0.0, float(s))
            act.goto(*tgt, hold=False)
            img = frame(cam)
            import cv2
            cv2.imwrite(str(snaps / f'cmd_{s:+03d}.jpg'), img)
            if k == 0:
                d = robust_dx(prev, img)
                step = -d / f if d is not None else float('nan')                  # camera LEFT -> scene moves RIGHT
            else:
                (dx, dy), _ = image_shift(prev, img)
                step = dy / f                                                     # camera DOWN -> scene moves UP (dy<0)
            real = prev_real + step
            _, strips = image_shift(prev, img)
            resp = max(r for _, _, r in strips)
            prev, prev_real = (img, real) if real == real else (prev, prev_real)
            servo = act.last_reply['servo_deg'][k]
            rows.append({'command_deg': s, 'servo_deg': servo, 'real_deg': real, 'step_deg': step, 'match': resp})
            print(f'  command {s:+4d} deg -> servo {servo:3d} -> camera REALLY at {real:+6.1f} deg (this step {step:+5.1f}, '
                  f'match {resp:.2f}) ' + ('ok' if abs(real - s) < 3 else 'OFF BY ' + format(real - s, '+.1f')), flush=True)
        act.goto(0.0, 0.0, hold=False)
    finally:
        act.close(hold=True)
        cam.close()
    neg = [r['real_deg'] for r in rows if r['command_deg'] == -20] or [float('nan')]
    pos = [r['real_deg'] for r in rows if r['command_deg'] == 20] or [float('nan')]
    print(f'\nREACHED: {"left" if k == 0 else "down"} {min(neg):+.1f} deg at command -20, {"right" if k == 0 else "up"} '
          f'{max(pos):+.1f} deg at command +20')
    out = snaps / 'result.json'
    out.write_text(json.dumps(rows, indent=1))
    print(f'-> {out}')


if __name__ == '__main__':
    main()

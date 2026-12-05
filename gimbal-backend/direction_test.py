#!/usr/bin/env python3
"""Direction test: does a POSITIVE logical command turn each axis the way the tracker assumes?

Tracker convention (logical angles, degrees, relative to the firmware's calibrated neutral):
  pan  +  = camera turns to ITS RIGHT   (seen from behind the phone, looking where the camera looks)
  tilt +  = camera turns UP
The firmware's CAL 'direction' (+1/-1) maps logical to electrical; this tool checks it on the real servo and, if an
axis is reversed, prints the exact CAL line to fix it (it never writes calibration by itself).

  python direction_test.py --port /dev/cu.usbserial-XXXX            # interactive, real hardware
  python direction_test.py --port mock --assume-yes                  # software rehearsal
Moves are small (default 3 deg, inside the firmware limits), slow (firmware slew), and end in STOP (hold).
Records the answers in config/direction_check.json.
"""
import argparse
import json
import time

import config
from serial_protocol.actuators import CodexActuator
from serial_protocol.link import LinkError

QUESTION = {('PAN', 1): 'Did the camera turn to ITS RIGHT?', ('PAN', -1): 'Did the camera turn to ITS LEFT?',
            ('TILT', 1): 'Did the camera tilt UP?', ('TILT', -1): 'Did the camera tilt DOWN?'}


def ask(q, assume):
    if assume:
        print(q, '[assumed yes]')
        return True
    while True:
        a = input(q + ' [y/n/q] ').strip().lower()
        if a in ('y', 'n'):
            return a == 'y'
        if a == 'q':
            raise KeyboardInterrupt


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('--port', required=True)
    ap.add_argument('--degrees', type=float, default=3.0)
    ap.add_argument('--assume-yes', action='store_true', help='answer yes to every question (mock rehearsal only)')
    ap.add_argument('--out', default=str(config.HERE / 'direction_check.json'))
    a = ap.parse_args()
    cfg = config.load()
    act = CodexActuator(a.port, cfg)
    results = {}
    try:
        r = act.hello()
        print(f"firmware state {r['state']}  cal_pan {r['cal_pan']}  cal_tilt {r['cal_tilt']}  (neutral_us, slope_x100, min_cd, max_cd, rate_cd_s, direction)")
        if not a.assume_yes:
            input('Servo supply ON, horns free or mechanism clear of obstacles, hand near the power switch. Enter to start... ')
        print('Enabling at the held/neutral position...')
        act.arm()
        act.goto(0.0, 0.0)
        for axis, k in (('PAN', 0), ('TILT', 1)):
            lo, hi = act.limits_deg[k]
            d = min(a.degrees, hi - 0.1, -lo - 0.1)
            ok = []
            for sgn in (1, -1):
                target = [0.0, 0.0]
                target[k] = sgn * d
                print(f'{axis} -> {target[k]:+.1f} deg')
                act.goto(*target)
                ok.append(ask(QUESTION[(axis, sgn)], a.assume_yes))
                act.goto(0.0, 0.0)
            cal = act.cal[k]
            results[axis] = {'positive_correct': ok[0], 'negative_correct': ok[1], 'firmware_direction': cal[5],
                             'tested_degrees': d}
            if not ok[0] and not ok[1]:
                flipped = list(cal)
                flipped[5] = -cal[5]
                print(f'  {axis} is REVERSED. Support the payload, then in the Codex bench REPL:\n'
                      f'    DISABLE\n    HELLO\n    CAL {axis} {" ".join(map(str, flipped))}\n    SAVE\n  and run this test again.')
                results[axis]['fix'] = f'CAL {axis} ' + ' '.join(map(str, flipped))
            elif ok[0] != ok[1]:
                print(f'  {axis}: inconsistent answers - check the mechanism (slipping horn? binding?) and repeat.')
        act.hold()
    except KeyboardInterrupt:
        print('aborted')
    except LinkError as e:
        print('SERIAL ERROR:', e)
    finally:
        act.close(hold=True)
    out = {'utc': time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime()), 'port': a.port,
           'observer': 'assumed (mock)' if a.assume_yes else 'human', 'results': results}
    open(a.out, 'w').write(json.dumps(out, indent=1))
    print(json.dumps(out, indent=1))
    print('Servos are HOLDING. Support the payload before switching off the servo supply.')


if __name__ == '__main__':
    main()

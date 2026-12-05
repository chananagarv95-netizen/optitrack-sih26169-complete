#!/usr/bin/env python3
"""Phone level meter: the phone's OWN accelerometer over adb says where its back camera really points.

  python phone_level.py                          # live: camera elevation + horizon roll, twice a second (Ctrl-C to stop)
  python phone_level.py --port /dev/cu.usbserial-XXXX --fit   # cardboard rig: sweep the tilt servo over the firmware window,
                                                              # fit elevation vs servo angle, report the servo angle for LEVEL
elevation 0 = camera axis horizontal ("phone straight"), + = camera looking UP. roll 0 = image horizon level.
The camera looks along the phone's -z axis, so elevation = atan2(-z, hypot(x, y)); valid in any landscape/portrait mount.
Needs a live accelerometer stream (dumpsys shows the last 50 events of a sensor some app is using).
"""
import argparse
import json
import math
import re
import subprocess
import sys
import time

MARK = 'Accelerometer Non-wakeup: last 50 events'


def parse(dumpsys, since=None):
    """-> (x, y, z, n) mean of the accelerometer's last-50 buffer, samples newer than `since` (HH:MM:SS) when given."""
    if MARK not in dumpsys:
        raise RuntimeError('no accelerometer event buffer in dumpsys sensorservice')
    blk = dumpsys.split(MARK, 1)[1].split('\n\n', 1)[0]
    xs = [(m.group(1), float(m.group(2)), float(m.group(3)), float(m.group(4)))
          for m in re.finditer(r'wall=([\d:.]+)\)\s*(-?[\d.]+),\s*(-?[\d.]+),\s*(-?[\d.]+)', blk)]
    if since:
        xs = [v for v in xs if v[0] >= since]
    if not xs:
        raise RuntimeError('no fresh accelerometer samples: open an app that uses motion sensors (e.g. a level/compass app)')
    return tuple(sum(v[k] for v in xs) / len(xs) for k in (1, 2, 3)) + (len(xs),)


def angles(x, y, z):
    """-> (elevation, roll) in degrees."""
    return math.degrees(math.atan2(-z, math.hypot(x, y))), math.degrees(math.atan2(y, abs(x)))


def read(since=None):
    out = subprocess.run(['adb', 'shell', 'dumpsys', 'sensorservice'], capture_output=True, text=True, timeout=20).stdout
    x, y, z, n = parse(out, since)
    return angles(x, y, z) + (n,)


def live(seconds):
    end = time.monotonic() + seconds if seconds else float('inf')
    while time.monotonic() < end:
        el, roll, _ = read(time.strftime('%H:%M:%S', time.localtime(time.time() - 1)))
        hint = 'LEVEL' if abs(el) < 0.5 else f"rotate the camera {'DOWN' if el > 0 else 'UP'} by {abs(el):.1f} deg"
        print(f'{time.strftime("%H:%M:%S")}  elevation {el:+6.1f} deg  roll {roll:+5.1f} deg   {hint}', flush=True)
        time.sleep(0.5)


def fit(port):
    import numpy as np
    import config
    from serial_protocol.cardboard import CardboardActuator
    a = CardboardActuator(port, config.load(use_calibration=False))
    a.arm()
    lo, hi = a.srv_limits[1]
    pan, rows = a.current[0], []
    try:
        for srv in list(range(90, lo - 1, -5)) + list(range(lo + 5, hi + 1, 5)) + list(range(hi - 5, 89, -5)):
            a.goto(pan, a._logical(srv, 1), hold=False)
            time.sleep(1.0)
            since = time.strftime('%H:%M:%S')
            time.sleep(0.7)
            el, roll, n = read(since)
            rows.append({'servo_tilt': srv, 'elevation_deg': el, 'roll_deg': roll})
            print(f'tilt servo {srv:3d}: elevation {el:+6.1f} deg, roll {roll:+5.1f} deg', flush=True)
    finally:
        a.close(hold=True)
    s, e = np.array([r['servo_tilt'] for r in rows], float), np.array([r['elevation_deg'] for r in rows])
    k, b = np.polyfit(s, e, 1)
    level = -b / k
    inside = lo <= level <= hi
    print(f'\nelevation = {k:+.3f} deg per servo degree; LEVEL at tilt servo {level:.1f} '
          + ('(inside the firmware window: set serial.cardboard.tilt_centre_deg to it)' if inside else
             f'(OUTSIDE the firmware window {lo}..{hi}: re-seat the phone on the tilt horn by {(90 - level) * k:.0f} deg of '
             'camera-down at servo 90 first; one MG995 spline tooth is 14.4 deg)'))
    return {'fit_deg_per_servo_deg': k, 'level_servo': level, 'inside_window': inside, 'rows': rows}


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('--port')
    ap.add_argument('--fit', action='store_true', help='sweep the tilt servo (needs --port; moves tilt within the firmware window)')
    ap.add_argument('--seconds', type=float, default=0, help='live mode duration (0 = until Ctrl-C)')
    ap.add_argument('--out', default=None, help='--fit: save the result JSON here')
    a = ap.parse_args()
    try:
        if a.fit:
            if not a.port:
                sys.exit('--fit needs --port')
            res = fit(a.port)
            if a.out:
                open(a.out, 'w').write(json.dumps(res, indent=1))
        else:
            live(a.seconds)
    except KeyboardInterrupt:
        pass
    except RuntimeError as e:
        sys.exit(str(e))


if __name__ == '__main__':
    main()

#!/usr/bin/env python3
"""Hardware test for the CARDBOARD backup gimbal: ESP32 firmware "SIH OPTITRACK - CARDBOARD GIMBAL TEST" with the
phone camera on it. Every motion check is verified by the CAMERA (measured image shift), never by the firmware's reply.

  python cardboard_test.py --port /dev/cu.usbserial-XXXX              # full test: moves up to 8 deg from centre
  python cardboard_test.py --port /dev/cu.usbserial-XXXX --link-only  # no commanded motion: port, firmware, STATUS
  python cardboard_test.py --port /dev/cu.usbserial-XXXX --estop      # also E-STOP + CLEAR (support the phone by hand)

Opening the port resets the board and its firmware moves both servos to 90/90 at boot: start with the gimbal near
centre (a large jump on USB power re-enumerated the link once). Ends at centre, holding (STOP, PWM on).

Checks: LINK, CAMERA, TILT / PAN direction (image sign the tracker assumes: +pan moves the scene LEFT, +tilt DOWN),
1-DEG STEP (the firmware's smallest), HOLD (no command for 1.2 s: no homing, no drift), STOP, SLEW + USB (8 deg in
host steps, link does not re-enumerate), ROUND TRIP. Output: runs/cardboard-test-YYYYMMDD-HHMMSS/ (report.json,
wire.log, snapshots). Exit status 0 only if nothing FAILED.
"""
import argparse
import json
import re
import statistics
import subprocess
import sys
import time
from pathlib import Path

import cv2
import numpy as np

import config
from serial_protocol.cardboard import CardboardActuator
from serial_protocol.link import LinkError
from serial_protocol.tap import WireTap

STEP = 3.0                  # direction-test step (deg)
SLEW_TO = 8.0               # slew-test target (deg)


def usb_session(port):
    """macOS: USB sessionID of the adapter behind `port`; it changes if the link re-enumerates. None = unknown."""
    suffix = port.rsplit('-', 1)[-1]
    try:
        out = subprocess.run(['ioreg', '-p', 'IOUSB', '-l', '-w0'], capture_output=True, text=True, timeout=10).stdout
    except Exception:
        return None
    for blk in out.split('+-o ')[1:]:
        sn, sid = re.search(r'"USB Serial Number" = "([^"]+)"', blk), re.search(r'"sessionID" = (\d+)', blk)
        if sn and sid and suffix.startswith(sn.group(1)):
            return int(sid.group(1))
    return None


def image_shift(a, b):
    """Scene shift b - a in full-resolution px, as (dx, dy). Phase correlation per horizontal strip; the strip that
    moved most (with a usable response) wins, so a part of the rig that pans WITH the camera (static in the image)
    cannot hide the scene's motion."""
    h, w = a.shape[:2]
    s = 640 / w
    ga, gb = (cv2.cvtColor(cv2.resize(x, (640, round(h * s))), cv2.COLOR_BGR2GRAY).astype(np.float32) for x in (a, b))
    best, strips = (0.0, 0.0), []
    for k in range(4):
        r0, r1 = k * ga.shape[0] // 4, (k + 1) * ga.shape[0] // 4
        win = cv2.createHanningWindow((640, r1 - r0), cv2.CV_32F)
        (dx, dy), resp = cv2.phaseCorrelate(ga[r0:r1], gb[r0:r1], win)
        strips.append((dx / s, dy / s, resp))
        if resp >= 0.1 and np.hypot(dx, dy) / s > np.hypot(*best):
            best = (dx / s, dy / s)
    return best, strips


class Test:
    def __init__(self, act, cam, out, settle=0.8, hold_wait=1.2):
        self.a, self.cam, self.out, self.settle, self.hold_wait = act, cam, Path(out), settle, hold_wait
        self.results, self.rtts = [], []

    def check(self, name, status, detail, **data):
        self.results.append({'check': name, 'status': status, 'detail': detail, **data})
        print(f'{status:5s} {name:12s} {detail}', flush=True)
        return status

    def frame(self, name=None):
        end, img = time.monotonic() + self.settle, None
        while time.monotonic() < end or img is None:
            pkt = self.cam.read(timeout=1.0)
            img = pkt.image if pkt is not None else img
            if img is None and time.monotonic() > end + 5:
                raise RuntimeError('no camera frame for 5 s')
        if name:
            cv2.imwrite(str(self.out / f'{name}.jpg'), img)
        return img

    def move(self, pan, tilt):
        if not self.a.armed:
            self.a.arm()
        got = self.a.move(pan, tilt)
        self.rtts.append(self.a.last_rtt)
        return got

    def link(self):
        st = self.a.status()
        ok = st['firmware'].startswith('SIH OPTITRACK - CARDBOARD') and st['pan_servo'] == st['tilt_servo'] == 'ATTACHED'
        self.check('LINK', 'PASS' if ok and st['state'] != 'ESTOP' else 'FAIL',
                   f"{st['firmware']}, {st['state']}, servo {st['servo_deg']}, limits {st['limits_servo_deg']}, "
                   f"pan {st['pan_servo']}, tilt {st['tilt_servo']}", firmware_status=st)
        return ok

    def camera(self):
        info = self.cam.info()
        img = self.frame('view_centre')
        self.check('CAMERA', 'PASS' if img is not None else 'FAIL',
                   f"{info.get('label') or info.get('source')} {img.shape[1]}x{img.shape[0]}, "
                   f"{info.get('measured_fps', 0):.1f} fps (snapshot view_centre.jpg)")

    def direction(self, axis):
        """+STEP and -STEP from centre; the scene must move the way calibration/model.py assumes."""
        k = 0 if axis == 'PAN' else 1
        self.move(0, 0)
        ref = self.frame()
        shift = {}
        for sgn in (+1, -1):
            self.move(*[sgn * STEP if i == k else 0.0 for i in (0, 1)])
            (dx, dy), strips = image_shift(ref, self.frame(f'{axis.lower()}_{sgn * STEP:+.0f}'))
            shift[sgn] = dx if k == 0 else dy
            self.move(0, 0)
        want = -1 if k == 0 else +1                       # +pan -> scene LEFT (dx<0); +tilt -> scene DOWN (dy>0)
        ppd = (shift[+1] - shift[-1]) / (2 * STEP) * want
        moved = abs(shift[+1] - shift[-1]) / (2 * STEP) >= 3.0
        right = moved and ppd > 0
        what = 'LEFT' if k == 0 else 'DOWN'
        detail = (f"+{STEP:.0f} deg -> {shift[+1]:+.0f} px, -{STEP:.0f} deg -> {shift[-1]:+.0f} px: "
                  + (f"{abs(ppd):.1f} px/deg, " + ('correct (scene moves ' + what + ' on +' + axis.lower() + ')' if right else
                     'REVERSED: run CALIBRATE (records the image sign) or set serial.cardboard.'
                     f'{axis.lower()}_sign = -1') if moved else 'NO IMAGE MOTION (servo not moving, or the view is fully blocked)'))
        self.check(f'{axis} DIR', 'PASS' if right else 'FAIL', detail, px_per_deg=abs(ppd) if moved else None,
                   shift_px={'plus': shift[+1], 'minus': shift[-1]})
        return abs(ppd) if moved else None

    def one_degree(self, axis, ppd):
        k = 0 if axis == 'PAN' else 1
        self.move(0, 0)
        ref = self.frame()
        self.move(*[1.0 if i == k else 0.0 for i in (0, 1)])
        (dx, dy), _ = image_shift(ref, self.frame())
        self.move(0, 0)
        got = abs(dx if k == 0 else dy)
        ok = ppd is not None and got >= 0.4 * ppd
        self.check(f'{axis} 1-DEG', 'PASS' if ok else 'WARN',
                   f'1 deg step -> {got:.1f} px ' + (f'(expected ~{ppd:.0f} from the 3 deg test)' if ppd else '') +
                   '; 1 deg is this firmware\'s smallest step', px=got)

    def hold(self):
        self.move(STEP, 0)
        t0 = self.frame()
        before = self.a.status()['servo_deg']
        time.sleep(self.hold_wait)                         # no command at all: firmware 500 ms timeout passes
        after = self.a.status()['servo_deg']
        (dx, dy), _ = image_shift(t0, self.frame())
        ok = before == after and np.hypot(dx, dy) < 4
        self.check('HOLD', 'PASS' if ok else 'FAIL',
                   f'{self.hold_wait:.1f} s without commands: servo {before} -> {after}, image moved {np.hypot(dx, dy):.1f} px '
                   '(must hold, never home or go limp)')
        img = self.frame()
        held = self.a.hold()
        st = self.a.status()
        (dx, dy), _ = image_shift(img, self.frame())
        ok = st['servo_deg'] == before and st['pan_servo'] == st['tilt_servo'] == 'ATTACHED' and np.hypot(dx, dy) < 4
        self.check('STOP', 'PASS' if ok else 'FAIL',
                   f"STOP -> servo {st['servo_deg']}, servos {st['pan_servo']}/{st['tilt_servo']}, image moved "
                   f'{np.hypot(dx, dy):.1f} px (hold with PWM on)', held=held)

    def slew(self, port, tap):
        s0, n0, start = usb_session(port), len(tap_moves(tap)), round(self.a.current[0])
        self.a.goto(SLEW_TO, 0.0)
        self.a.goto(0.0, 0.0)
        s1 = usb_session(port)
        pans = [start] + [round(self.a._logical(p, 0)) for p, _ in tap_moves(tap)[n0:]]      # servo deg -> logical
        steps = [abs(b - a) for a, b in zip(pans, pans[1:])]
        ok = steps and max(steps) <= 3 and pans[-1] == 0
        same = s0 is not None and s0 == s1
        self.check('SLEW + USB', 'PASS' if ok and same else ('WARN' if ok and s0 is None else 'FAIL'),
                   f'{start} -> {SLEW_TO:.0f} -> 0 deg in {len(steps)} steps (largest {max(steps) if steps else 0} deg); USB session '
                   + ('unchanged' if same else 'NOT MEASURED' if s0 is None else f'CHANGED {s0} -> {s1}: the link re-enumerated '
                      '(power dip? give the servos their own 5-6 V supply, common ground)'))

    def estop(self):
        print('E-STOP: the firmware may release the servos - support the phone by hand.', flush=True)
        time.sleep(2.0)
        self.a.estop()
        st = self.a.status()
        try:
            self.a.arm()
            refused = False
        except LinkError:
            refused = True
        self.check('E-STOP', 'PASS' if st['state'] == 'ESTOP' and refused else 'FAIL',
                   f"ESTOP -> {st['state']}, servos {st['pan_servo']}/{st['tilt_servo']}, re-arm "
                   + ('refused (latched)' if refused else 'ALLOWED'))
        self.a._call('CLEAR', r'.')                        # explicit operator test step, never from the tracker
        self.a.arm()
        self.a.goto(0.0, 0.0)

    def round_trip(self):
        ms = [r * 1000 for r in self.rtts if r is not None]
        med = statistics.median(ms) if ms else float('nan')
        self.check('ROUND TRIP', 'PASS' if med < 33 else 'WARN',
                   f'BOTH command -> reply: median {med:.1f} ms, max {max(ms, default=float("nan")):.1f} ms over {len(ms)} '
                   '(one per frame at 30 fps needs < 33 ms)', median_ms=med)


def tap_moves(tap):
    return [tuple(int(v) for v in l.split()[3:5]) for l in Path(tap.f.name).read_text().splitlines() if ' > BOTH ' in l]


def run(port, cfg, cam, out, link_only=False, estop=False, transport=None, **kw):
    out = Path(out)
    out.mkdir(parents=True, exist_ok=True)
    a = CardboardActuator(port, cfg, transport=transport)
    tap = WireTap.install(a, out / 'wire.log')
    t = Test(a, cam, out, **kw)
    try:
        if t.link() and not link_only:
            t.camera()
            ppd = {ax: t.direction(ax) for ax in ('TILT', 'PAN')}
            for ax in ('TILT', 'PAN'):
                t.one_degree(ax, ppd[ax])
            t.hold()
            t.slew(port, tap)
            if estop:
                t.estop()
            t.round_trip()
            a.goto(0.0, 0.0)
    except (LinkError, RuntimeError) as e:
        t.check('ABORTED', 'FAIL', f'{type(e).__name__}: {e}')
    finally:
        a.close(hold=True)
        tap.close()
    ok = not any(r['status'] == 'FAIL' for r in t.results)
    rep = {'test': 'cardboard gimbal hardware test', 'port': port, 'time': time.strftime('%Y-%m-%d %H:%M:%S'),
           'result': 'PASS' if ok else 'FAIL', 'motion_verified_by': 'phone camera image shift', 'checks': t.results}
    (out / 'report.json').write_text(json.dumps(rep, indent=1, default=str))
    return ok, rep


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('--port', required=True)
    ap.add_argument('--link-only', action='store_true', help='no commanded motion (the boot HOME still happens)')
    ap.add_argument('--estop', action='store_true', help='also test E-STOP + CLEAR')
    ap.add_argument('--size', default='1280x720', choices=['640x480', '1280x720', '1920x1080'])
    ap.add_argument('--out', default=None)
    a = ap.parse_args()
    from camera import select as sel
    out = a.out or f"runs/cardboard-test-{time.strftime('%Y%m%d-%H%M%S')}"
    cam = None
    if not a.link_only:
        w, h = (int(v) for v in a.size.split('x'))
        try:
            cam = sel.open_source(sel.select_source('phone', None, w, h, 30))
        except Exception as e:
            sys.exit(f'PHONE CAMERA NOT AVAILABLE - nothing was moved.\n{e}')
    try:
        ok, rep = run(a.port, config.load(use_calibration=False), cam, out, a.link_only, a.estop)
    except LinkError as e:
        sys.exit(f'Serial link failed: {e}\nNothing was moved.')
    finally:
        if cam:
            cam.close()
    print(f"\nRESULT: {rep['result']}  ({sum(r['status'] == 'PASS' for r in rep['checks'])} PASS, "
          f"{sum(r['status'] == 'WARN' for r in rep['checks'])} WARN, {sum(r['status'] == 'FAIL' for r in rep['checks'])} FAIL)"
          f'  -> {out}/report.json')
    sys.exit(0 if ok else 1)


if __name__ == '__main__':
    main()

#!/usr/bin/env python3
"""Calibration tool (camera + gimbal). Writes the ACTIVE profile config/calibration.json and, with --profile, a named
profile in config/profiles/. Every value is labelled MEASURED / ENTERED / DEFAULT - nothing is invented.

Profile management (no camera or hardware needed):
  python calibrate.py --list                         # named profiles
  python calibrate.py --show                         # active calibration + provenance
  python calibrate.py --load bench1                  # make profile 'bench1' active (old active one is backed up)
  python calibrate.py --reset                        # back to defaults (active one moved to profiles/_backup-*.json)
  python calibrate.py --write-only --fov-h 66 --fov-v 50 --pan-limits -30 30 --tilt-limits -20 20 --profile spec
                                                     # entered values only (e.g. FOV from a phone spec sheet)
Interactive (camera window):
  python calibrate.py --camera 0 --width 1280 --height 720 --no-servo      # camera only: aim point, FOV entry
  python calibrate.py --camera 0 --port mock                               # rehearse with the simulated ESP32
  python calibrate.py --camera 0 --port /dev/cu.usbserial-XXXX --profile bench1   # real hardware (later phase)

Window keys (click the video window first):
  j / l   pan -/+     i / k  tilt +/-     [ / ]  jog step 0.5 / 2 deg     c  centre (logical 0,0)
  z       ZERO: current jog position becomes pan/tilt zero (point the camera straight ahead first)
  o       AIM POINT: the dot's current image position becomes the aim point (default = image centre)
  s       STEP TEST: px/deg + image sign per axis (stationary dot near the centre; needs the servo)
  t       LATENCY TEST: command -> first visible dot motion (needs the servo)
  w       write the profile            q  quit (servos STOP and HOLD)
Neutral / firmware limits / direction live in the ESP32: use servo_setup.py and direction_test.py for those.
"""
import argparse
import json
import time

import config
from calibration.procedure import step_test, latency_test
from calibration.profile import make_profile


def write(cfg, w, h, results, entered, profile, meta):
    prof = make_profile(cfg, w, h, results, entered, meta)
    config.CALIBRATION_FILE.write_text(json.dumps(prof, indent=1))
    msg = f'wrote active profile {config.CALIBRATION_FILE}'
    if profile:
        msg += f' and {config.save_profile(profile, prof)}'
    config.validate(config.load())
    print(msg)
    print(json.dumps(prof['_calibration_meta']['provenance'], indent=1))
    return prof


def entered_from(a):
    e = {}
    if a.fov_h: e['fov_h_deg'] = a.fov_h
    if a.fov_v: e['fov_v_deg'] = a.fov_v
    if a.pan_zero is not None: e['pan_zero_deg'] = a.pan_zero
    if a.tilt_zero is not None: e['tilt_zero_deg'] = a.tilt_zero
    if a.pan_limits: e['pan_limits'] = a.pan_limits
    if a.tilt_limits: e['tilt_limits'] = a.tilt_limits
    if a.cx is not None: e['cx'], e['cy'] = a.cx, a.cy
    return e


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('--camera', default=None)
    ap.add_argument('--width', type=int, default=None, help='capture width (resolution selection)')
    ap.add_argument('--height', type=int, default=None)
    ap.add_argument('--port', default=None, help='mock, or /dev/cu.usbserial-XXXX / COM5 (real hardware, later phase)')
    ap.add_argument('--no-servo', action='store_true', help='camera-only calibration (no ESP32)')
    ap.add_argument('--protocol', choices=['codex', 'legacy'], default=None)
    ap.add_argument('--colour', choices=['green', 'red'], default=None)
    ap.add_argument('--profile', default=None, help='also save as config/profiles/NAME.json')
    ap.add_argument('--fov-h', type=float, help='horizontal FOV in deg (ENTERED, e.g. from a spec) if no step test')
    ap.add_argument('--fov-v', type=float)
    ap.add_argument('--cx', type=float, help='principal point x (ENTERED); default = image centre')
    ap.add_argument('--cy', type=float)
    ap.add_argument('--pan-zero', type=float); ap.add_argument('--tilt-zero', type=float)
    ap.add_argument('--pan-limits', type=float, nargs=2); ap.add_argument('--tilt-limits', type=float, nargs=2)
    g = ap.add_mutually_exclusive_group()
    g.add_argument('--list', action='store_true'); g.add_argument('--show', action='store_true')
    g.add_argument('--load', metavar='NAME'); g.add_argument('--reset', action='store_true')
    g.add_argument('--write-only', action='store_true', help='write entered values without a camera')
    a = ap.parse_args()

    if a.list:
        print('profiles:', config.list_profiles() or 'none'); return
    if a.show:
        if not config.CALIBRATION_FILE.exists():
            print('no active calibration: defaults from config/default.json are used'); return
        d = json.loads(config.CALIBRATION_FILE.read_text())
        print(json.dumps({k: v for k, v in d.items() if k != '_calibration_meta'}, indent=1))
        print('provenance:', json.dumps(d.get('_calibration_meta', {}).get('provenance'), indent=1)); return
    if a.load:
        b = config.activate_profile(a.load)
        print(f'profile {a.load} is now active' + (f' (previous active saved as {b})' if b else '')); return
    if a.reset:
        b = config.reset_calibration()
        print(f'reset to defaults; previous active calibration saved as {b}' if b else 'already at defaults'); return
    base = config.load(use_calibration=False)
    if a.write_only:
        write(base, base['calibration']['image_width'], base['calibration']['image_height'], {}, entered_from(a), a.profile,
              {'mode': 'entered only'})
        return

    import cv2
    from serial_protocol.actuators import open_actuator
    from serial_protocol.link import LinkError
    from vision.camera import open_camera
    from vision.detector import LaserDetector
    cfg = config.load()
    if a.colour: cfg['detector']['colour'] = a.colour
    cc = cfg['camera']
    src = str(a.camera if a.camera is not None else cc['source'])
    cam = open_camera(src, a.width or cc["width"], a.height or cc["height"], cc["fps"], latest_only=True)
    det = LaserDetector(cfg['detector'])
    t0, n = time.monotonic(), 0
    while n < 60:
        if cam.read() is not None:
            n += 1
    fps_measured = n / (time.monotonic() - t0)
    print(f'camera {src}: {cam.width}x{cam.height}, delivered {fps_measured:.1f} fps (MEASURED)')
    act = None
    if not a.no_servo:
        if not a.port:
            raise SystemExit('give --port mock (simulated ESP32), a real port (later phase), or --no-servo')
        act = open_actuator(a.protocol or cfg['serial']['protocol'], a.port, cfg)
        info = act.arm()
        print('firmware limits (deg):', info['limits_deg'], ' slew (deg/s):', info['rate_deg_s'])
    pos, step, results, entered = [0.0, 0.0], 2.0, {}, entered_from(a)
    last_dot = [None]

    def settle(s):
        end = time.monotonic() + s
        while time.monotonic() < end:
            item = cam.read(timeout=0.05)
            if item is not None:
                cv2.imshow('calibrate', item[1]); cv2.waitKey(1)

    def goto(p):
        if act is None:
            return
        lim = act.limits_deg
        p = [min(max(p[k], lim[k][0] + 0.05), lim[k][1] - 0.05) for k in (0, 1)]
        try:
            held = act.goto(*p, sleep=settle) if hasattr(act, 'goto') else (act.move(*p) and p)
            pos[:] = list(held if held else p)
        except LinkError as e:
            print('serial error:', e)

    def command_nowait(p):
        try:
            if not act.armed:
                act.arm()
            act.move(*p)
        except LinkError as e:
            print('serial error:', e)

    def get_spot():
        item = cam.read()
        if item is None:
            return None
        d, _ = det.detect(item[1])
        return (d.x, d.y) if d else None

    def get_spot_timed():
        item = cam.read()
        if item is None:
            return None, time.monotonic()
        d, _ = det.detect(item[1])
        return ((d.x, d.y) if d else None), item[2]

    goto([0.0, 0.0])
    print(__doc__.split('Window keys')[1])
    try:
        while True:
            item = cam.read()
            if item is None:
                print('camera stream ended / disconnected'); break
            frame = item[1].copy()
            d, _ = det.detect(item[1])
            last_dot[0] = (d.x, d.y) if d else None
            h, w = frame.shape[:2]
            cv2.drawMarker(frame, (w // 2, h // 2), (255, 255, 255), cv2.MARKER_CROSS, 30, 1)
            if results.get('aim'):
                cv2.drawMarker(frame, tuple(int(v) for v in results['aim']), (0, 255, 255), cv2.MARKER_SQUARE, 18, 1)
            if d:
                cv2.drawMarker(frame, (int(d.x), int(d.y)), (0, 0, 255), cv2.MARKER_CROSS, 20, 2)
            txt = (f'{"no servo" if act is None else f"pan {pos[0]:+.2f} tilt {pos[1]:+.2f} deg step {step}"}  '
                   f'dot {"%.1f,%.1f" % (d.x, d.y) if d else "none"}  {cam.width}x{cam.height}')
            cv2.putText(frame, txt, (8, 24), cv2.FONT_HERSHEY_SIMPLEX, 0.6, (0, 255, 255), 2)
            cv2.imshow('calibrate', frame)
            k = cv2.waitKey(1) & 0xFF
            if k in (ord('q'), 27):
                break
            jog = {ord('j'): (0, -1), ord('l'): (0, 1), ord('i'): (1, 1), ord('k'): (1, -1)}
            if k in jog and act is not None:
                ax, sgn = jog[k]
                p = list(pos); p[ax] += sgn * step
                goto(p)
            elif k == ord('['): step = 0.5
            elif k == ord(']'): step = 2.0
            elif k == ord('c'): goto([0.0, 0.0])
            elif k == ord('z'):
                entered['pan_zero_deg'], entered['tilt_zero_deg'] = pos
                print(f'zero trims set: pan {pos[0]:+.2f}  tilt {pos[1]:+.2f} deg')
            elif k == ord('o'):
                if last_dot[0]:                          # stored in capture pixels; the profile records this size
                    results['aim'] = [last_dot[0][0], last_dot[0][1]]
                    print('aim point set to the dot:', results['aim'])
                else:
                    print('no dot detected - cannot set the aim point')
            elif k in (ord('s'), ord('t')) and act is None:
                print('step/latency tests need the servo (use --port mock to rehearse); use --fov-h/--fov-v meanwhile')
            elif k == ord('s'):
                for axis in ('pan', 'tilt'):
                    r = step_test(get_spot, goto, settle, axis, steps=(2.0, -2.0, 4.0, -4.0))
                    results[f'step_{axis}'] = r
                    print(axis, 'step test:', {x: r[x] for x in r if x != 'samples'})
            elif k == ord('t'):
                r = latency_test(get_spot_timed, command_nowait, settle, delta=(3.0, 0.0))
                results['latency'] = r
                print('latency test:', r)
                goto([0.0, 0.0])
            elif k == ord('w'):
                write(cfg, cam.width, cam.height, results, entered, a.profile,
                      {'camera': src, 'camera_delivered_fps_measured': fps_measured, 'port': a.port,
                       'firmware_cal_at_calibration': getattr(act, 'cal', None)})
    finally:
        if act is not None:
            act.close(hold=True)
            print('Servos are HOLDING. Support the phone/laser, then switch off the servo supply.')
        cam.close()
        cv2.destroyAllWindows()


if __name__ == '__main__':
    main()

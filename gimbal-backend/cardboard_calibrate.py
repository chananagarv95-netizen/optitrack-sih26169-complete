#!/usr/bin/env python3
"""Cardboard gimbal: MEASURE what a servo degree really does, then prove the compensation with a pointing test.

  python cardboard_calibrate.py --port /dev/cu.usbserial-XXXX          # measure + verify, saves profile 'cardboard'
  python demo_phone.py --mode real --protocol cardboard --profile cardboard ...   # track with the measured rig

Ground truth: TILT = the phone's own accelerometer (phone_level.py); PAN = image shift / the camera scale that the tilt
run measured (pixels per REAL degree, same lens both ways). Model per axis, from both approach directions:
    real angle = gain * (servo - centre) - dir * gain * backlash / 2          (dir = +1 approached upward, -1 downward)
The adapter inverts it (serial_protocol/cardboard.py), so a logical degree becomes a real degree and reversals take up
the gear slack. VERIFY points at the same 10 targets uncompensated and compensated and reports the measured error.
Moves: tilt servo 78..102, pan servo 82..98 (inside the approved +-20 deg). Ends at centre, holding. Needs the phone
camera free (close the website / camera app) and a live accelerometer stream.
"""
import argparse
import json
import sys
import time
from pathlib import Path

import numpy as np

import config
from cardboard_test import image_shift
from phone_level import read as read_accel
from serial_protocol.cardboard import CardboardActuator

TILT_PATH = [78, 82, 86, 90, 94, 98, 102, 98, 94, 90, 86, 82, 78]      # servo degrees; up leg, then down leg
PAN_PATH = [82, 86, 90, 94, 98, 94, 90, 86, 82]
TARGETS = [(-6, 5), (4, -7), (-2, 8), (7, -3), (0, 0), (-8, -6), (3, 4), (6, 9), (-4, -2), (0, 0)]   # logical (pan, tilt)


def robust_dx(a, b):
    """Horizontal scene shift (px) that several image strips agree on. A single strip can lock onto a wrong peak (an
    image-match failure read -31.9 deg for a 6 deg command), so: the median of the usable strips that moved, else of the
    usable ones; None if no strip is usable."""
    _, strips = image_shift(a, b)
    ok = [dx for dx, dy, r in strips if r >= 0.15]
    moving = [dx for dx in ok if abs(dx) > 3]
    use = moving if len(moving) >= 2 else ok
    return float(np.median(use)) if use else None


def fit(servo, real, dirs):
    """real = g*servo + c + k*dir  ->  (gain |g|, backlash_servo_deg, g, c, rms residual)."""
    A = np.column_stack([servo, np.ones(len(servo)), dirs])
    (g, c, k), *_ = np.linalg.lstsq(A, real, rcond=None)
    rms = float(np.sqrt(np.mean((A @ [g, c, k] - real) ** 2)))
    return abs(g), float(-2 * k / g), float(g), float(c), rms


class Rig:
    def __init__(self, port, cam, out, settle=1.0):
        self.port, self.cam, self.out, self.settle, self.log = port, cam, Path(out), settle, []

    def say(self, s):
        print(s, flush=True)
        self.log.append(s)

    def actuator(self, cfg):
        a = CardboardActuator(self.port, cfg)
        a.arm()
        return a

    def frame(self):
        end, img = time.monotonic() + 0.4, None
        while time.monotonic() < end or img is None:
            p = self.cam.read(timeout=1.0)
            img = p.image if p is not None else img
        return img

    def pitch(self):
        time.sleep(self.settle)
        since = time.strftime('%H:%M:%S')
        time.sleep(0.7)
        return read_accel(since)[0]

    def servo_to(self, a, axis, srv):
        """Put one axis at an exact servo angle (compensation off in this actuator), via host-rate steps."""
        other = a.current[1 - axis]
        target = [0.0, 0.0]
        target[axis], target[1 - axis] = a._logical(srv, axis), other
        a.goto(*target, hold=False)
        return a.last_reply['servo_deg'][axis]


def measure(rig, raw_cfg):
    a = rig.actuator(raw_cfg)
    try:
        # ---- tilt: accelerometer truth + image shift -> gain, backlash, px per real degree, level
        rig.servo_to(a, 1, TILT_PATH[0] - 4)                          # load the gears upward first
        s, real, dirs, imgs = [], [], [], []
        for i, srv in enumerate(TILT_PATH):
            got = rig.servo_to(a, 1, srv)
            p = rig.pitch()
            img = rig.frame()
            d = +1 if i == 0 or srv > TILT_PATH[i - 1] else -1
            s.append(got); real.append(p); dirs.append(d); imgs.append(img)
            rig.say(f'tilt servo {got:3d} ({"up" if d > 0 else "down"}): pitch {p:+6.2f} deg')
        g_t, b_t, gs_t, c_t, rms_t = fit(np.array(s, float), np.array(real), np.array(dirs, float))
        ppd = []
        for i in range(1, len(imgs)):
            dp = real[i] - real[i - 1]
            if abs(dp) > 2:
                (dx, dy), _ = image_shift(imgs[i - 1], imgs[i])
                ppd.append(abs(dy) / abs(dp))
        f = float(np.median(ppd)) if ppd else None
        level = -c_t / gs_t
        rig.say(f'TILT: gain {g_t:.3f} real deg/servo deg, backlash {b_t:.2f} servo deg, fit rms {rms_t:.2f} deg, '
                f'level at servo {level:.1f}; camera {f:.2f} px per real degree at {imgs[0].shape[1]}x{imgs[0].shape[0]}')
        rig.servo_to(a, 1, 90)
        # ---- pan: image shift / f -> real angle
        rig.servo_to(a, 0, PAN_PATH[0] - 4)
        pos, prev, s, real, dirs = 0.0, None, [], [], []
        for i, srv in enumerate(PAN_PATH):
            got = rig.servo_to(a, 0, srv)
            time.sleep(rig.settle)
            img = rig.frame()
            if prev is not None:
                dx = robust_dx(prev, img)
                pos += -(dx if dx is not None else 0.0) / f        # +pan (camera right) moves the scene LEFT
            prev = img
            d = +1 if i == 0 or srv > PAN_PATH[i - 1] else -1
            s.append(got); real.append(pos); dirs.append(d)
            rig.say(f'pan servo {got:3d} ({"up" if d > 0 else "down"}): real pan {pos:+6.2f} deg (image)')
        g_p, b_p, gs_p, c_p, rms_p = fit(np.array(s, float), np.array(real), np.array(dirs, float))
        rig.say(f'PAN: gain {g_p:.3f} real deg/servo deg, backlash {b_p:.2f} servo deg, fit rms {rms_p:.2f} deg')
        rig.servo_to(a, 0, 90)
    finally:
        a.close(hold=True)
    return {'tilt': {'gain': g_t, 'backlash_servo_deg': b_t, 'fit_rms_deg': rms_t, 'level_servo': level,
                     'pitch_at_centre_deg': gs_t * 90 + c_t},
            'pan': {'gain': g_p, 'backlash_servo_deg': b_p, 'fit_rms_deg': rms_p},
            'camera': {'px_per_real_deg': f, 'width': int(imgs[0].shape[1]), 'height': int(imgs[0].shape[0])}}


def verify(rig, cfg, name, f, pitch0):
    """Point at TARGETS; real tilt from the accelerometer (minus the model's pitch at centre), real pan from the image
    against the frame taken at the pass's first (0, 0)."""
    a = rig.actuator(cfg)
    rows = []
    try:
        a.goto(-4.0, -4.0, hold=False)                  # approach the reference from below: a defined gear side
        a.goto(0.0, 0.0, hold=False)
        time.sleep(rig.settle)
        ref = rig.frame()
        for tp, tt in TARGETS:
            a.goto(float(tp), float(tt), hold=False)
            p = rig.pitch()
            dx = robust_dx(ref, rig.frame())
            rp, rt = (-dx / f if dx is not None else float('nan')), p - pitch0
            if not abs(rp) <= 1.5 * abs(tp) + 3:            # physically impossible for this command: image-match failure
                rp = float('nan')
            rows.append({'target': [tp, tt], 'real': [rp, rt], 'servo': a.last_reply['servo_deg'], 'error': [rp - tp, rt - tt]})
            rig.say(f'  {name:13s} target ({tp:+3d},{tt:+3d}) -> servo {a.last_reply["servo_deg"]} -> real ({rp:+6.2f},{rt:+6.2f})'
                    f'  error ({rp - tp:+5.2f},{rt - tt:+5.2f}) deg')
        a.goto(0.0, 0.0, hold=False)
    finally:
        a.close(hold=True)
    e = np.array([r['error'] for r in rows], float)
    rel = e - np.nanmean(e, axis=0)     # a constant offset does not matter for centring; gain / backlash errors remain
    return {'rows': rows, 'rms_deg': [float(np.sqrt(np.nanmean(e[:, k] ** 2))) for k in (0, 1)],
            'rms_rel_deg': [float(np.sqrt(np.nanmean(rel[:, k] ** 2))) for k in (0, 1)],
            'max_rel_deg': [float(np.nanmax(np.abs(rel[:, k]))) for k in (0, 1)],
            'pan_image_failures': int(np.isnan(e[:, 0]).sum())}


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('--port', required=True)
    ap.add_argument('--profile', default='cardboard')
    ap.add_argument('--no-verify', action='store_true')
    ap.add_argument('--verify-only', action='store_true', help='no measurement: pointing test, uncompensated vs the saved profile')
    a = ap.parse_args()
    from camera import select as sel
    out = Path(f"runs/cardboard-cal-{time.strftime('%Y%m%d-%H%M%S')}"); out.mkdir(parents=True)
    try:
        read_accel(time.strftime('%H:%M:%S', time.localtime(time.time() - 3)))      # fresh samples, not a stale buffer
    except Exception as e:
        sys.exit(f'accelerometer not readable over adb - nothing was moved: {e}')
    try:
        cam = sel.open_source(sel.select_source('phone', None, 1280, 720, 30))
    except Exception as e:
        sys.exit(f'PHONE CAMERA NOT AVAILABLE (close the website / camera app on the phone) - nothing was moved.\n{e}')
    base = config.load(use_calibration=False)
    raw = config.with_overrides(base, {'serial': {'cardboard': {'pan_gain': 1.0, 'tilt_gain': 1.0, 'pan_backlash_deg': 0.0,
                                                                 'tilt_backlash_deg': 0.0}}})
    rig = Rig(a.port, cam, out)
    if a.verify_only:
        try:
            prof = json.loads(config.profile_path(a.profile).read_text())
            m = prof['_calibration_meta']['results']
            f, pitch0 = prof['calibration']['px_per_deg_pan'], m['tilt']['pitch_at_centre_deg']
            res = {'profile': prof['serial']['cardboard']}
            res['uncompensated'] = verify(rig, raw, 'uncompensated', f, pitch0)
            res['compensated'] = verify(rig, config.with_overrides(base, {'serial': {'cardboard': prof['serial']['cardboard']}}),
                                        'profile', f, pitch0)
            for k in ('uncompensated', 'compensated'):
                rig.say(f"{k:13s}: pointing error (relative) RMS pan {res[k]['rms_rel_deg'][0]:.2f} deg, tilt "
                        f"{res[k]['rms_rel_deg'][1]:.2f} deg; worst pan {res[k]['max_rel_deg'][0]:.2f}, tilt "
                        f"{res[k]['max_rel_deg'][1]:.2f}; tilt absolute RMS {res[k]['rms_deg'][1]:.2f} deg; "
                        f"pan image failures {res[k]['pan_image_failures']}")
            (out / 'report.json').write_text(json.dumps(res, indent=1, default=float))
            (out / 'log.txt').write_text('\n'.join(rig.log))
        finally:
            cam.close()
        return
    try:
        m = measure(rig, raw)
        c = m['camera']
        comp = {'tilt_gain': round(m['tilt']['gain'], 4), 'pan_gain': round(m['pan']['gain'], 4),
                'tilt_backlash_deg': round(max(0.0, m['tilt']['backlash_servo_deg']), 2),
                'pan_backlash_deg': round(max(0.0, m['pan']['backlash_servo_deg']), 2)}
        sane = (0.5 < comp['tilt_gain'] < 1.5 and 0.5 < comp['pan_gain'] < 1.5 and comp['tilt_backlash_deg'] < 5
                and comp['pan_backlash_deg'] < 5 and m['tilt']['fit_rms_deg'] < 1.5 and c['px_per_real_deg'])
        res = {'measured': m, 'compensation': comp, 'sane': bool(sane)}
        if not a.no_verify and sane:
            rig.say('VERIFY (same targets, real angles measured):')
            cfg_c = config.with_overrides(base, {'serial': {'cardboard': comp}})
            res['uncompensated'] = verify(rig, raw, 'uncompensated', c['px_per_real_deg'], m['tilt']['pitch_at_centre_deg'])
            res['compensated'] = verify(rig, cfg_c, 'compensated', c['px_per_real_deg'], m['tilt']['pitch_at_centre_deg'])
            for k in ('uncompensated', 'compensated'):
                rig.say(f"{k:13s}: pointing error (relative) RMS pan {res[k]['rms_rel_deg'][0]:.2f} deg, tilt "
                        f"{res[k]['rms_rel_deg'][1]:.2f} deg; worst pan {res[k]['max_rel_deg'][0]:.2f}, tilt "
                        f"{res[k]['max_rel_deg'][1]:.2f}; tilt absolute RMS {res[k]['rms_deg'][1]:.2f} deg")
        if sane:
            prof = {'_about': f'MEASURED by cardboard_calibrate.py {time.strftime("%Y-%m-%d %H:%M")} ({out})',
                    'serial': {'cardboard': comp},
                    'calibration': {'image_width': c['width'], 'image_height': c['height'], 'cx': (c['width'] - 1) / 2,
                                    'cy': (c['height'] - 1) / 2, 'px_per_deg_pan': round(c['px_per_real_deg'], 3),
                                    'px_per_deg_tilt': round(c['px_per_real_deg'], 3)},
                    '_calibration_meta': {'provenance': {'px_per_deg': 'MEASURED (image shift / accelerometer tilt)',
                                                         'servo_gain_backlash': 'MEASURED (accelerometer tilt, image pan)'},
                                          'results': m}}
            path = config.profile_path(a.profile)
            path.parent.mkdir(exist_ok=True)
            path.write_text(json.dumps(prof, indent=1))
            rig.say(f'saved profile {a.profile!r} -> {path}  (use: demo_phone.py ... --profile {a.profile})')
        else:
            rig.say(f'measurement not plausible - profile NOT saved: {comp}')
        (out / 'report.json').write_text(json.dumps(res, indent=1, default=float))
        (out / 'log.txt').write_text('\n'.join(rig.log))
    finally:
        cam.close()


if __name__ == '__main__':
    main()

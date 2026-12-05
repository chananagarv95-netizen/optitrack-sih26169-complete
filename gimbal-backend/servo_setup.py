#!/usr/bin/env python3
"""Real-servo calibration for the Codex ESP32 firmware (neutral, safe limits, direction, speed, settling, backlash).
Nothing is assumed about MG996R travel: start at the firmware defaults (+/-10 deg, 10 deg/s) and widen step by step.

  python servo_setup.py --port PORT show
  python servo_setup.py --port PORT jog                      # find neutral / safe min / safe max, write firmware CAL
  python servo_setup.py --port PORT widen --axis PAN --min -20 --max 20 [--rate 1000]
  python servo_setup.py --port PORT characterize --camera 0 [--axis PAN] [--step 3]
  python servo_setup.py --port PORT repeat --camera phone [--axis PAN] [--amps 2,5] [--cycles 5]      # repeatability + backlash
  python servo_setup.py --port PORT deadzone --camera phone [--axis PAN]                              # smallest moving step
  python servo_setup.py --port PORT command-rate [--rates 10,20,30,50] [--seconds 5]                  # serial only, no motion
  python servo_setup.py --port PORT limit-find --axis PAN [--step 1] [--rate 5]                       # operator-confirmed limits

All moves are firmware-slewed, end in STOP (hold) and stay inside the CURRENT firmware limits. Calibration writes need
PWM OFF (firmware rule): the tool asks you to support the payload and to type WRITE before it disables.
Units on the wire: centidegrees (cd) and microseconds; CAL = neutral_us, slope_x100 (us/deg x100), min_cd, max_cd,
rate_cd_s, direction.
"""
import argparse
import json
import math
import statistics
import time

import config
from serial_protocol.actuators import CodexActuator
from serial_protocol.link import LinkError

AXES = ('PAN', 'TILT')
CEILING_CD = {'PAN': 7000, 'TILT': 5000}                # firmware ceilings - NOT validated usable travel


def show(act):
    r = act.status()
    print(f"state {r['state']} ({r['reason']})  pwm {r['pwm']}  commanded_deg {[c / 100 for c in r['commanded_cd']]}"
          f"  pulse_us {r['pulse_us']}  watchdog {r['watchdog_ms']} ms  source {r['config_source']}")
    for ax, cal in zip(AXES, (r['cal_pan'], r['cal_tilt'])):
        n, slope, lo, hi, rate, d = cal
        print(f"  {ax:4s} neutral {n} us  {slope / 100:.2f} us/deg  limits {lo / 100:+.2f}..{hi / 100:+.2f} deg"
              f"  slew {rate / 100:.1f} deg/s  direction {d:+d}  -> pulses {n + d * slope * lo // 10000}..{n + d * slope * hi // 10000} us")
    return r


def confirm_write(lines):
    print('\nWill write to the firmware:')
    for l in lines:
        print('   ', l)
    print('This DISABLES PWM first (firmware rule): the servos go limp and the tilt payload can drop.')
    return input('Support the phone/laser by hand, then type WRITE to apply (anything else cancels): ').strip() == 'WRITE'


def apply_cal(act, cal_by_axis, save):
    act.disable()
    act.hello()
    for ax, vals in cal_by_axis.items():
        act.calibrate_axis(ax, *vals)
    if save:
        act.save()
        print('saved to ESP32 flash (NVS)')
    show(act)
    print('Re-enabling at the (new) neutral - the servo may step to it now.')
    act.arm()
    act.hold()


def jog(act):
    r = act.hello()
    cal = {'PAN': list(r['cal_pan']), 'TILT': list(r['cal_tilt'])}
    pos, step, axis = [0.0, 0.0], 1.0, 'PAN'
    marks = {'PAN': {}, 'TILT': {}}
    act.arm()
    pos = list(act.goto(0.0, 0.0))
    print('Commands:  + / -  jog one step | step 0.5 | goto 2.5 | axis tilt | neutral | min | max | show | write | quit')
    while True:
        k = AXES.index(axis)
        cmd = input(f'{axis} at {pos[k]:+.2f} deg (step {step}) > ').strip().lower().split()
        if not cmd:
            continue
        try:
            if cmd[0] in ('+', '-'):
                t = list(pos)
                t[k] += step if cmd[0] == '+' else -step
                lo, hi = act.limits_deg[k]
                if not lo <= t[k] <= hi:
                    print(f'  outside the current firmware limits {lo:+.2f}..{hi:+.2f}; use "widen" to explore further')
                    continue
                pos = list(act.goto(*t))
            elif cmd[0] == 'step':
                step = max(0.1, min(5.0, float(cmd[1])))
            elif cmd[0] == 'goto':
                t = list(pos)
                t[k] = float(cmd[1])
                pos = list(act.goto(*t))
            elif cmd[0] == 'axis':
                axis = cmd[1].upper()
            elif cmd[0] in ('neutral', 'min', 'max'):
                marks[axis][cmd[0]] = pos[k]
                print('  marked', axis, cmd[0], f'{pos[k]:+.2f} deg', marks[axis])
            elif cmd[0] == 'show':
                show(act)
                print('  marks', marks)
            elif cmd[0] == 'write':
                new = {}
                for ax in AXES:
                    m = marks[ax]
                    if not m:
                        continue
                    n, slope, lo, hi, rate, d = cal[ax]
                    z = m.get('neutral', 0.0)
                    lo_deg, hi_deg = m.get('min', lo / 100), m.get('max', hi / 100)
                    vals = [n + round(d * slope * z / 100), slope, round((lo_deg - z) * 100), round((hi_deg - z) * 100), rate, d]
                    if not (vals[2] < 0 < vals[3]) or vals[2] < -CEILING_CD[ax] or vals[3] > CEILING_CD[ax]:
                        print(f'  {ax}: limits must straddle the neutral and stay within +/-{CEILING_CD[ax] / 100} deg'); break
                    new[ax] = vals
                else:
                    if new and confirm_write([f'CAL {ax} ' + ' '.join(map(str, v)) for ax, v in new.items()]):
                        apply_cal(act, new, save=input('Save to flash so it survives a reboot? [y/n] ').strip().lower() == 'y')
                        return
            elif cmd[0] == 'quit':
                return
        except (LinkError, ValueError, IndexError) as e:
            print('  error:', e)


def widen(act, axis, lo_deg, hi_deg, rate_deg_s):
    r = act.hello()
    cal = list(r['cal_' + axis.lower()])
    lo, hi = round(lo_deg * 100), round(hi_deg * 100)
    if not (-CEILING_CD[axis] <= lo < 0 < hi <= CEILING_CD[axis]):
        raise SystemExit(f'limits must straddle 0 and stay within +/-{CEILING_CD[axis] / 100} deg (firmware ceiling)')
    cal[2], cal[3] = lo, hi
    if rate_deg_s:
        cal[4] = round(rate_deg_s * 100)
    print('Widening only the command window. It is NOT a statement that the mechanism can reach it: jog in small steps,'
          ' watch cables/clearance, and keep a hand on the power switch.')
    if confirm_write([f'CAL {axis} ' + ' '.join(map(str, cal)) + '   (not saved to flash)']):
        apply_cal(act, {axis: cal}, save=False)


def characterize(act, cfg, camera, axes, step):
    """Stationary laser dot on a wall; camera on the gimbal. Measures, per axis, from the image only:
    command->first visible motion (end-to-end), apparent speed, settling time, overshoot and backlash."""
    from vision.camera import open_camera
    from vision.detector import LaserDetector
    cc = cfg['camera']
    cam = open_camera(str(camera), cc["width"], cc["height"], cc["fps"], latest_only=True)
    det = LaserDetector(cfg['detector'])
    ppd = (cfg['calibration']['px_per_deg_pan'] * cam.width / cfg['calibration']['image_width'],
           cfg['calibration']['px_per_deg_tilt'] * cam.height / cfg['calibration']['image_height'])
    measured_ppd = config.CALIBRATION_FILE.exists()

    def spot():
        item = cam.read()
        if item is None:
            return None, time.monotonic()
        d, _ = det.detect(item[1])
        return ((d.x, d.y) if d else None), item[2]

    def still(n=10):
        pts = [p for p in (spot()[0] for _ in range(n)) if p]
        return (statistics.median(p[0] for p in pts), statistics.median(p[1] for p in pts)) if len(pts) >= n // 2 else None

    out = {}
    act.arm()
    act.goto(0.0, 0.0)
    for axis in axes:
        k = AXES.index(axis)
        c = 0 if axis == 'PAN' else 1
        res = {}
        act.goto(0.0, 0.0)
        time.sleep(0.5)
        p0 = still()
        if p0 is None:
            print('no stable dot - put the laser dot near the image centre'); break
        tgt = [0.0, 0.0]
        tgt[k] = step
        act.arm()
        t_cmd = time.monotonic()
        act.move(*tgt)
        track, t_first, t_ping = [], None, t_cmd
        while time.monotonic() - t_cmd < step / min(act.rate_deg_s) + 2.0:
            p, t = spot()
            if p:
                track.append((t - t_cmd, p[c]))
                if t_first is None and abs(p[c] - p0[c]) > 2:
                    t_first = t - t_cmd
            if time.monotonic() - t_ping > 0.1:          # supervised keepalive while measuring
                act.ping()
                t_ping = time.monotonic()
        act.hold()
        final = still()
        if final is None or not track:
            print('lost the dot during the step'); break
        total = final[c] - p0[c]
        moving = [(t, v) for t, v in track if abs(v - p0[c]) > 0.1 * abs(total) and abs(v - p0[c]) < 0.9 * abs(total)]
        speed = abs((moving[-1][1] - moving[0][1]) / (moving[-1][0] - moving[0][0])) if len(moving) >= 2 and moving[-1][0] > moving[0][0] else None
        settle = next((t for i, (t, v) in enumerate(track) if all(abs(w - final[c]) <= 1.0 for _, w in track[i:])), None)
        peak = max((abs(v - p0[c]) for _, v in track), default=0)
        res.update({'step_deg': step, 'shift_px': total, 'px_per_commanded_deg': abs(total) / step,
                    'cmd_to_first_motion_s': t_first, 'apparent_speed_px_s': speed,
                    'apparent_speed_deg_s': speed / ppd[c] if speed else None,
                    'settle_to_1px_s': settle, 'overshoot_px': peak - abs(total)})
        # backlash: return to 0 from +step and from -step; the difference is lost motion (reversal error)
        act.goto(*tgt)
        act.goto(0.0, 0.0)
        a = still()
        neg = [0.0, 0.0]
        neg[k] = -step
        act.goto(*neg)
        act.goto(0.0, 0.0)
        b = still()
        if a and b:
            res['backlash_px'] = abs(a[c] - b[c])
            res['backlash_deg'] = abs(a[c] - b[c]) / ppd[c]
        res['px_per_deg_source'] = 'MEASURED (calibration.json)' if measured_ppd else 'DEFAULT - run calibrate.py first for degrees'
        out[axis] = res
        print(axis, json.dumps(res, indent=1))
    act.hold()
    cam.close()
    rec = {'utc': time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime()), 'firmware_cal': act.cal,
           'label': 'MEASURED on hardware via the camera (end-to-end: serial + firmware slew + servo + camera latency)',
           'results': out}
    (config.HERE / 'servo_characterization.json').write_text(json.dumps(rec, indent=1))
    print('wrote config/servo_characterization.json')


def _dot(cfg, camera):
    """Laser-dot reader for repeat / deadzone: the same camera path and px/deg scaling as characterize."""
    from vision.camera import open_camera
    from vision.detector import LaserDetector
    cc, cal = cfg['camera'], cfg['calibration']
    cam = open_camera(str(camera), cc['width'], cc['height'], cc['fps'], latest_only=True)
    det = LaserDetector(cfg['detector'])
    ppd = (cal['px_per_deg_pan'] * cam.width / cal['image_width'], cal['px_per_deg_tilt'] * cam.height / cal['image_height'])

    def still(n=15):
        """Median dot position and its frame-to-frame spread (px) over n frames, or None if the dot was not seen."""
        pts = []
        for _ in range(n):
            item = cam.read()
            d = det.detect(item[1])[0] if item is not None else None
            if d:
                pts.append((d.x, d.y))
        if len(pts) < n // 2:
            return None
        return ([statistics.median(p[i] for p in pts) for i in (0, 1)], [statistics.pstdev(p[i] for p in pts) for i in (0, 1)])
    src = 'MEASURED (calibration.json)' if config.CALIBRATION_FILE.exists() else 'DEFAULT - run calibrate.py first for degrees'
    return cam, ppd, still, src


def evidence_label(act, what):
    """Never label a mock / simulated run as hardware evidence."""
    return 'MOCK (compiled Codex core, no hardware)' if act.port in ('mock', 'sim') else what


def return_stats(plus, minus):
    """Positions (deg) after returning to 0 from +A and from -A -> repeatability per approach and signed backlash."""
    allp = plus + minus
    grand = statistics.fmean(allp)
    one = lambda xs: {'n': len(xs), 'mean_deg': statistics.fmean(xs) - grand, 'std_deg': statistics.pstdev(xs),
                      'max_dev_deg': max(abs(x - statistics.fmean(xs)) for x in xs)}
    return {'after_positive': one(plus), 'after_negative': one(minus), 'all': {'std_deg': statistics.pstdev(allp),
            'max_dev_deg': max(abs(x - grand) for x in allp)},
            'backlash_deg': statistics.fmean(plus) - statistics.fmean(minus)}


def repeat(act, cfg, camera, axes, amps, cycles):
    """Stationary laser dot near the image centre, camera on the gimbal, operator at the E-STOP. Per axis and
    amplitude: cycles x (0 -> +A -> 0, 0 -> -A -> 0), firmware-slewed inside the current limits; the dot is measured
    after every return to 0. Repeatability = spread within one approach direction; backlash = the difference between
    the two approach directions (signed: + means 'returning from +A stops short on the + side')."""
    cam, ppd, still, src = _dot(cfg, camera)
    out = {}
    try:
        act.goto(0.0, 0.0)
        for axis in axes:
            k, out[axis] = AXES.index(axis), {}
            for amp in amps:
                pos = {1: [], -1: []}
                for _ in range(cycles):
                    for sgn in (1, -1):
                        tgt = [0.0, 0.0]
                        tgt[k] = sgn * amp
                        act.goto(*tgt)
                        act.goto(0.0, 0.0)
                        time.sleep(0.5)
                        m = still()
                        if m is None:
                            raise RuntimeError('lost the dot - put it near the image centre and repeat')
                        pos[sgn].append(m[0][k] / ppd[k] * (-1 if axis == 'PAN' else 1))   # image -> camera angle sign
                out[axis][f'{amp:g}'] = return_stats(pos[1], pos[-1]) | {'raw_deg': {'plus': pos[1], 'minus': pos[-1]}}
                print(axis, amp, json.dumps(out[axis][f'{amp:g}'], indent=1))
    finally:
        act.hold()
        cam.close()
    rec = {'utc': time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime()), 'firmware_cal': act.cal, 'px_per_deg': ppd,
           'px_per_deg_source': src, 'cycles': cycles, 'label': evidence_label(act, 'MEASURED via the camera (laser dot, relative image position)'),
           'results': out}
    (config.HERE / 'repeatability.json').write_text(json.dumps(rec, indent=1))
    print('wrote config/repeatability.json')


def deadzone(act, cfg, camera, axes, incs=(0.05, 0.1, 0.15, 0.2, 0.3, 0.5, 0.75, 1.0), preload=1.0, reps=3):
    """Smallest commanded change that visibly moves the camera, per axis and direction, measured twice:
    'same_direction' (approach 0 moving the same way, then step on: the servo dead band) and 'after_reversal'
    (approach 0 from the other side, then step back: dead band + gear backlash). Threshold: max(1 px, 3 x dot noise)."""
    cam, ppd, still, src = _dot(cfg, camera)
    out = {}
    try:
        for axis in axes:
            k, out[axis] = AXES.index(axis), {}
            for d in (1, -1):
                for mode, start in (('same_direction', -d * preload), ('after_reversal', d * preload)):
                    firsts = []
                    for _ in range(reps):
                        tgt = [0.0, 0.0]
                        tgt[k] = start
                        act.goto(*tgt)
                        act.goto(0.0, 0.0)
                        time.sleep(0.5)
                        m0 = still()
                        if m0 is None:
                            raise RuntimeError('lost the dot - put it near the image centre and repeat')
                        first = None
                        for inc in incs:
                            tgt[k] = d * inc
                            act.goto(*tgt)
                            time.sleep(0.3)
                            m = still()
                            if m and abs(m[0][k] - m0[0][k]) > max(1.0, 3 * max(m0[1][k], m[1][k])):
                                first = inc
                                break
                        firsts.append(first)
                    seen = [f for f in firsts if f is not None]
                    out[axis][f"{'+' if d > 0 else '-'}{mode}"] = {'first_motion_cmd_deg': firsts,
                        'median_deg': statistics.median(seen) if seen else None, 'never_moved': len(firsts) - len(seen)}
            print(axis, json.dumps(out[axis], indent=1))
    finally:
        act.hold()
        cam.close()
    rec = {'utc': time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime()), 'firmware_cal': act.cal, 'increments_deg': list(incs),
           'preload_deg': preload, 'label': evidence_label(act, 'MEASURED via the camera (laser dot)'), 'px_per_deg_source': src, 'results': out}
    (config.HERE / 'deadzone.json').write_text(json.dumps(rec, indent=1))
    print('wrote config/deadzone.json')


def command_rate(act, rates, seconds):
    """Serial capacity WITHOUT motion: MOVE to the held position at fixed rates (and back-to-back). Every MOVE waits
    for its reply, as the tracker's does, so too high a rate shows as replies slower than the period, not as a queue.
    Run with the SERVO SUPPLY OFF: ENABLE drives PWM at the held position."""
    if input('Servo supply OFF (ESP32 on USB only)? Type OFF to continue: ').strip() != 'OFF':
        print('cancelled - nothing was sent')
        return
    act.arm()
    held = act._deg(act.last_reply)
    res = []
    for hz in list(rates) + [None]:
        period, rtts, fails, late, n = (1.0 / hz if hz else 0.0), [], 0, 0, 0
        t0 = time.monotonic()
        nxt = t0
        while time.monotonic() - t0 < seconds:
            n += 1
            try:
                act.move(*held)
                rtts.append(act.last_rtt)
                late += bool(hz) and act.last_rtt > period
            except LinkError:
                fails += 1
                act.arm()
            if hz:
                nxt += period
                time.sleep(max(0.0, nxt - time.monotonic()))
        st = act.status()
        q = sorted(rtts)
        pct = lambda p: round(q[min(len(q) - 1, int(p * len(q)))] * 1e3, 2) if q else None
        res.append({'rate_hz': hz or 'back-to-back', 'sent': n, 'replies': len(rtts), 'failures': fails, 'late': late,
                    'achieved_hz': round(n / seconds, 1), 'rtt_ms': {'p50': pct(.5), 'p95': pct(.95), 'max': pct(1.0)},
                    'firmware_state_after': f"{st['state']} ({st['reason']})"})
        print(json.dumps(res[-1]))
        if st['state'] != 'ENABLED':
            act.arm()
    act.hold()
    ok = [r for r in res if r['rate_hz'] != 'back-to-back' and not r['failures'] and r['rtt_ms']['p95'] is not None
          and r['rtt_ms']['p95'] < 1e3 / r['rate_hz'] and r['firmware_state_after'].startswith('ENABLED')]
    rec = {'utc': time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime()), 'port': act.port, 'seconds_per_rate': seconds,
           'label': evidence_label(act, 'MEASURED serial link only (no motion; servo supply off)'), 'results': res,
           'highest_rate_hz_with_p95_rtt_below_period_and_no_failures': max((r['rate_hz'] for r in ok), default=None)}
    (config.HERE / 'command_rate.json').write_text(json.dumps(rec, indent=1))
    print('wrote config/command_rate.json')


REGIONS = {'PAN': (10, 15, 20, 30, 45), 'TILT': (10, 15, 20, 25, 30)}   # commissioning caps: pan +/-45, tilt +/-30


def production_limit(contact_deg):
    """Declared 2026-10-04 before any measurement: inner margin max(3 deg, 10 %) from the first-contact angle,
    rounded inward to 0.5 deg. contact_deg is signed."""
    a = abs(contact_deg) - max(3.0, 0.10 * abs(contact_deg))
    return math.copysign(math.floor(max(0.0, a) * 2) / 2, contact_deg)


def limit_find(act, axis, step=1.0, rate=5.0, ask=input):
    """Operator-confirmed safe-limit finder, one axis, both directions. From 0 it moves outward one `step` at a time
    (firmware-slewed at `rate`) and waits for the operator after EVERY step:
      Enter = still safe, next step | c = contact / strain / cable pull AT THIS POSITION | h = halve the step | q = abort
    It never commands outside the current firmware window. At the window edge it asks before widening to the next
    region (pan 10/15/20/30/45, tilt 10/15/20/25/30 deg); it first returns to 0, so re-enabling after the CAL write
    cannot jump. Every CAL write turns PWM off: support the payload. Nothing is saved until the final confirmation."""
    k = AXES.index(axis)
    r = act.hello()
    cal = list(r['cal_' + axis.lower()])
    if cal[4] > round(rate * 100):                  # slow the axis first (board is DISABLED after boot)
        cal[4] = round(rate * 100)
        if not confirm_write([f'CAL {axis} ' + ' '.join(map(str, cal)) + f'   (slew {rate} deg/s for exploration)']):
            return None
        apply_cal(act, {axis: cal}, save=False)
    act.goto(0.0, 0.0)
    found = {}
    for d in (1, -1):
        pos, st, contact = 0.0, step, None
        print(f'\n{axis} {"+" if d > 0 else "-"} direction. Hand on the servo-supply switch.')
        while True:
            lo, hi = (c / 100 for c in act.cal[k][2:4])
            edge = hi if d > 0 else lo
            nxt = round(pos + d * st, 2)
            if abs(nxt) > abs(edge) + 1e-9:
                bigger = [g for g in REGIONS[axis] if g > abs(edge) + 1e-9]
                if not bigger:
                    print(f'  reached the commissioning cap {edge:+.1f} deg without contact')
                    break
                if ask(f'  window edge {edge:+.1f} deg reached safely. Widen to {d * bigger[0]:+.0f}? [y/N] ').strip().lower() != 'y':
                    break
                act.goto(0.0, 0.0)
                cal = list(act.cal[k])
                cal[3 if d > 0 else 2] = d * round(bigger[0] * 100)
                if not confirm_write([f'CAL {axis} ' + ' '.join(map(str, cal)) + '   (window only, not saved)']):
                    break
                apply_cal(act, {axis: cal}, save=False)
                tgt = [0.0, 0.0]
                tgt[k] = pos
                act.goto(*tgt)
                continue
            tgt = [0.0, 0.0]
            tgt[k] = nxt
            act.goto(*tgt)
            a = ask(f'  {axis} at {nxt:+.2f} deg: Enter = safe, c = contact here, h = half step, q = abort > ').strip().lower()
            if a == 'q':
                act.hold()
                return None
            if a == 'c':
                contact = nxt
                tgt[k] = pos                        # back off to the last safe position, then centre
                act.goto(*tgt)
                act.goto(0.0, 0.0)
                break
            if a == 'h':
                st = max(0.25, st / 2)
            pos = nxt
        found['+' if d > 0 else '-'] = {'first_contact_deg': contact, 'last_safe_deg': pos,
                                        'production_limit_deg': production_limit(contact) if contact is not None else pos}
        act.goto(0.0, 0.0)
    lo_p, hi_p = found['-']['production_limit_deg'], found['+']['production_limit_deg']
    rec = {'utc': time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime()), 'axis': axis, 'step_deg': step, 'rate_deg_s': rate,
           'rule': 'production = first contact - max(3 deg, 10 %), rounded inward to 0.5 deg; no contact = last safe point',
           'label': evidence_label(act, 'MEASURED: operator-confirmed on the real gimbal'), 'directions': found,
           'production_limits_deg': [lo_p, hi_p], 'firmware_cal_before_write': list(act.cal[k])}
    (config.HERE / f'limit_find_{axis.lower()}.json').write_text(json.dumps(rec, indent=1))
    print(json.dumps(rec, indent=1))
    cal = list(act.cal[k])
    cal[2], cal[3] = round(lo_p * 100), round(hi_p * 100)
    if lo_p < 0 < hi_p and confirm_write([f'CAL {axis} ' + ' '.join(map(str, cal)) + '   (production limits)']):
        apply_cal(act, {axis: cal}, save=ask('Save to flash so it survives a reboot? [y/n] ').strip().lower() == 'y')
    return rec


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('--port', required=True)
    ap.add_argument('action', choices=['show', 'jog', 'widen', 'characterize', 'repeat', 'deadzone', 'command-rate', 'limit-find'])
    ap.add_argument('--axis', choices=['PAN', 'TILT', 'pan', 'tilt'])
    ap.add_argument('--min', type=float)
    ap.add_argument('--max', type=float)
    ap.add_argument('--rate', type=float, help='slew deg/s (firmware ceiling 30)')
    ap.add_argument('--camera', default=0)
    ap.add_argument('--step', type=float, default=3.0)
    ap.add_argument('--amps', default='2,5', help='repeat: amplitudes, deg (inside the firmware limits)')
    ap.add_argument('--cycles', type=int, default=5)
    ap.add_argument('--rates', default='10,20,30,50', help='command-rate: Hz')
    ap.add_argument('--seconds', type=float, default=5.0)
    a = ap.parse_args()
    cfg = config.load()
    act = CodexActuator(a.port, cfg)
    try:
        if a.action == 'show':
            act.hello()
            show(act)
        elif a.action == 'jog':
            jog(act)
        elif a.action == 'widen':
            widen(act, a.axis.upper(), a.min, a.max, a.rate)
        elif a.action == 'characterize':
            characterize(act, cfg, a.camera, [a.axis.upper()] if a.axis else list(AXES), a.step)
        elif a.action == 'repeat':
            repeat(act, cfg, a.camera, [a.axis.upper()] if a.axis else list(AXES), [float(x) for x in a.amps.split(',')], a.cycles)
        elif a.action == 'deadzone':
            deadzone(act, cfg, a.camera, [a.axis.upper()] if a.axis else list(AXES))
        elif a.action == 'limit-find':
            limit_find(act, a.axis.upper(), a.step if a.step != 3.0 else 1.0, a.rate or 5.0)
        else:
            command_rate(act, [float(x) for x in a.rates.split(',')], a.seconds)
    except KeyboardInterrupt:
        print('interrupted')
    except LinkError as e:
        print('SERIAL ERROR:', e)
    finally:
        act.close(hold=True)
        print('Servos are HOLDING (STOP). Support the payload before switching off the servo supply.')


if __name__ == '__main__':
    main()

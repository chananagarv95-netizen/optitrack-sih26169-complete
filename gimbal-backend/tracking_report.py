#!/usr/bin/env python3
"""Closed-loop tracking accuracy of a demo_phone.py run (works on a run that is still going).

  python tracking_report.py runs/phone-YYYYMMDD-HHMMSS          # prints the report, writes <run>/tracking_report.json

Pointing error = the detected laser's angle from the aim point (image centre), in REAL degrees (the run's calibration:
px per real degree). Measured only after TRACK (first ARM) and only while the target was REACHABLE: its angle
(actual pointing + error) at least MARGIN inside the gimbal's window; frames at an end stop are counted separately.
Held vs moving target: the target's angular speed from consecutive detections (< 2 deg/s held, > 5 deg/s moving).
"""
import csv
import json
import math
import sys
from pathlib import Path

import numpy as np

MARGIN_DEG = 2.0


def num(v):
    try:
        x = float(v)
        return x if math.isfinite(x) else None
    except (TypeError, ValueError):
        return None


def window(run):
    """Logical limits the run could reach: firmware window (servo 70..110 -> +-20 servo deg) x the profile gain."""
    cfg = json.loads((run / 'config_used.json').read_text()) if (run / 'config_used.json').exists() else {}
    c = cfg.get('serial', {}).get('cardboard', {})
    return 20.0 * c.get('pan_gain', 1.0), 20.0 * c.get('tilt_gain', 1.0)


def stats(e):
    e = np.asarray(e, float)
    if not len(e):
        return None
    return {'n': int(len(e)), 'median_deg': float(np.median(e)), 'p75_deg': float(np.percentile(e, 75)),
            'p90_deg': float(np.percentile(e, 90)), 'rms_deg': float(np.sqrt(np.mean(e ** 2))),
            'within_1deg_pct': float(100 * np.mean(e < 1)), 'within_2deg_pct': float(100 * np.mean(e < 2)),
            'within_5deg_pct': float(100 * np.mean(e < 5))}


def report(run):
    run = Path(run)
    rows = list(csv.DictReader(open(run / 'telemetry.csv')))
    arm = next((i for i, r in enumerate(rows) if r['event'] == 'ARM'), None)
    if arm is None:
        return {'run': str(run), 'error': 'TRACK was never pressed (no ARM event): nothing to measure'}
    seg = rows[arm:]
    wp, wt = window(run)
    t = [num(r['timestamp']) for r in seg]
    det, stop, held, moving = [], 0, [], []
    per_axis = {'pan': [], 'tilt': []}
    prev = None                                          # (time, target pan, target tilt) of the last detection
    speeds = []
    for i, r in enumerate(seg):
        pc, tc = num(r['pan_command']) or 0.0, num(r['tilt_command']) or 0.0
        if abs(pc) > wp - 0.5 or abs(tc) > wt - 0.5:
            stop += 1
        if r['detected'] != '1':
            continue
        ep, et = num(r['err_pan_deg']), num(r['err_tilt_deg'])
        fp, ft = num(r['fw_pan_deg']), num(r['fw_tilt_deg'])
        if None in (ep, et, fp, ft) or t[i] is None:
            continue
        tp, tt = fp + ep, ft + et                         # where the target is (gimbal frame, real degrees)
        v = None
        if prev and 0 < t[i] - prev[0] < 0.5:
            v = math.hypot(tp - prev[1], tt - prev[2]) / (t[i] - prev[0])
        prev = (t[i], tp, tt)
        if abs(tp) > wp - MARGIN_DEG or abs(tt) > wt - MARGIN_DEG:
            continue                                      # out of reach: the gimbal cannot centre it
        e = math.hypot(ep, et)
        det.append(e); per_axis['pan'].append(abs(ep)); per_axis['tilt'].append(abs(et))
        if v is not None:
            speeds.append(v)
            (held if v < 2 else moving if v > 5 else []).append(e)
    states = [r['state'] for r in seg]
    locks, run_len, longest = 0, 0, 0
    for s in states:
        if s == 'TRACK':
            run_len += 1
            locks += run_len == 1
            longest = max(longest, run_len)
        else:
            run_len = 0
    first_lock = next((num(r['timestamp']) - t[0] for r in seg if r['state'] == 'TRACK' and t[0] is not None), None)
    dur = (t[-1] - t[0]) if t[0] is not None and t[-1] is not None else None
    fps = [num(r['fps']) for r in seg if num(r['fps'])]
    rtt = [num(r['serial_rtt_ms']) for r in seg if num(r['serial_rtt_ms'])]
    out = {
        'run': str(run), 'closed_loop_frames': len(seg), 'closed_loop_s': dur,
        'window_deg': {'pan': wp, 'tilt': wt}, 'margin_deg': MARGIN_DEG,
        'detection_pct': 100 * sum(r['detected'] == '1' for r in seg) / len(seg),
        'frames_at_end_stop_pct': 100 * stop / len(seg),
        'pointing_error_reachable': stats(det),
        'per_axis_median_deg': {k: float(np.median(v)) if v else None for k, v in per_axis.items()},
        'held_target': stats(held), 'moving_target': stats(moving),
        'target_speed_deg_s': {'median': float(np.median(speeds)) if speeds else None,
                               'p90': float(np.percentile(speeds, 90)) if speeds else None},
        'lock': {'track_frames': states.count('TRACK'), 'locks': locks, 'longest_lock_frames': longest,
                 'first_lock_after_track_s': first_lock},
        'loop_fps_median': float(np.median(fps)) if fps else None, 'serial_rtt_ms_median': float(np.median(rtt)) if rtt else None,
        'states_pct': {s: 100 * states.count(s) / len(states) for s in sorted(set(states))},
    }
    (run / 'tracking_report.json').write_text(json.dumps(out, indent=1))
    return out


def show(r):
    if 'error' in r:
        return print(r['error'])
    f = lambda v, d=2: '—' if v is None else f'{v:.{d}f}'
    print(f"run {r['run']}: {r['closed_loop_frames']} closed-loop frames ({f(r['closed_loop_s'], 0)} s), window pan "
          f"+-{r['window_deg']['pan']:.1f} / tilt +-{r['window_deg']['tilt']:.1f} deg")
    print(f"detection {r['detection_pct']:.0f} % | at an end stop {r['frames_at_end_stop_pct']:.0f} % of frames")
    for k, label in (('pointing_error_reachable', 'POINTING ERROR (target reachable)'), ('held_target', '  held target (<2 deg/s)'),
                     ('moving_target', '  moving target (>5 deg/s)')):
        s = r[k]
        print(f'{label:36s} ' + ('no frames' if not s else
              f"n {s['n']:5d}  median {f(s['median_deg'])}  p90 {f(s['p90_deg'])}  RMS {f(s['rms_deg'])} deg | "
              f"<1 deg {s['within_1deg_pct']:.0f} %  <2 deg {s['within_2deg_pct']:.0f} %  <5 deg {s['within_5deg_pct']:.0f} %"))
    pa = r['per_axis_median_deg']
    print(f"per axis median |error|: pan {f(pa['pan'])} deg, tilt {f(pa['tilt'])} deg | target speed median "
          f"{f(r['target_speed_deg_s']['median'], 1)} deg/s, p90 {f(r['target_speed_deg_s']['p90'], 1)}")
    L = r['lock']
    print(f"lock: {L['track_frames']} TRACK frames in {L['locks']} locks (longest {L['longest_lock_frames']}), first lock "
          f"{f(L['first_lock_after_track_s'], 1)} s after TRACK | loop {f(r['loop_fps_median'], 1)} fps, serial rtt "
          f"{f(r['serial_rtt_ms_median'], 0)} ms")
    print('states: ' + ', '.join(f'{k} {v:.0f} %' for k, v in r['states_pct'].items()))


if __name__ == '__main__':
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    show(report(sys.argv[1]))

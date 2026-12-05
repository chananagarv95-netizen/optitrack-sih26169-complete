"""Calibration measurements that need no lab equipment: a laser pointer resting on a book so its dot
stays still on a wall, the gimbal, and the camera.

step_test  : command small pan/tilt steps, measure how far the stationary dot moves in the image
             -> px per commanded degree and the servo direction sign, per axis (MEASURED).
latency_test: command a step and time the first frame where the dot visibly moves
             -> command-to-visible-motion latency (MEASURED end to end: serial + servo dead time +
                servo motion onset + camera exposure/ISP/transport).
Both take plain callables so the same code runs on hardware (calibrate.py) and in simulation (tests).
"""
import statistics
import time


def median_spot(get_spot, n=9, min_ok=5):
    pts = [p for p in (get_spot() for _ in range(n)) if p is not None]
    if len(pts) < min_ok:
        return None
    return statistics.median(p[0] for p in pts), statistics.median(p[1] for p in pts)


def step_test(get_spot, command, settle, axis, steps=(4.0, -4.0, 8.0, -8.0), base=(0.0, 0.0)):
    """get_spot() -> (x, y) | None; command((pan_deg, tilt_deg)); settle(seconds).
    Returns dict with px_per_deg (median), sign_ok (bool, majority) and the raw samples."""
    k = 0 if axis == 'pan' else 1
    samples = []
    for d in steps:
        command(base)
        settle(1.0)
        p0 = median_spot(get_spot)
        tgt = list(base)
        tgt[k] += d
        command(tuple(tgt))
        settle(1.0)
        p1 = median_spot(get_spot)
        if p0 is None or p1 is None:
            samples.append({'delta_deg': d, 'ok': False})
            continue
        shift = p1[k] - p0[k]
        expected = -1 if axis == 'pan' else 1                  # +pan: dot moves left; +tilt: dot moves down
        samples.append({'delta_deg': d, 'ok': True, 'shift_px': shift, 'px_per_deg': abs(shift) / abs(d),
                        'sign_ok': shift * d * expected > 0, 'cross_axis_px': (p1[1 - k] - p0[1 - k])})
    command(base)
    # Orientation guard: the dot must move mainly along this axis's image direction. If it moves mostly along the
    # other one, config/camera_source.json rotation (portrait vs landscape) is wrong; never fit a scale to that.
    moved = [s for s in samples if s['ok'] and max(abs(s['shift_px']), abs(s['cross_axis_px'])) > 2]
    if moved and sum(abs(s['cross_axis_px']) > abs(s['shift_px']) for s in moved) > len(moved) / 2:
        return {'axis': axis, 'ok': False, 'reason': 'CROSS_AXIS_DOMINANT: check camera_source.json orientation.rotation',
                'samples': samples}
    good = [s for s in samples if s['ok'] and abs(s['shift_px']) > 2]
    if len(good) < 2:
        return {'axis': axis, 'ok': False, 'samples': samples}
    signs = [s['sign_ok'] for s in good]
    return {'axis': axis, 'ok': True, 'px_per_deg': statistics.median(s['px_per_deg'] for s in good),
            'px_per_deg_spread': (min(s['px_per_deg'] for s in good), max(s['px_per_deg'] for s in good)),
            'sign_ok': sum(signs) > len(signs) / 2, 'samples': samples}


def latency_test(get_spot_timed, command, settle, clock=time.monotonic, delta=(6.0, 0.0), trials=5, threshold_px=3.0, timeout=1.5):
    """get_spot_timed() -> ((x, y) | None, t_arrival). Returns median/min/max seconds from command to first
    frame whose dot has moved > threshold_px."""
    out = []
    for i in range(trials):
        target = delta if i % 2 == 0 else (0.0, 0.0)
        settle(1.0)
        ref = median_spot(lambda: get_spot_timed()[0])
        if ref is None:
            continue
        t0 = clock()
        command(target)
        while clock() - t0 < timeout:
            p, t = get_spot_timed()
            if p is not None and abs(p[0] - ref[0]) + abs(p[1] - ref[1]) > threshold_px:
                out.append(t - t0)
                break
    if not out:
        return {'ok': False}
    return {'ok': True, 'median_s': statistics.median(out), 'min_s': min(out), 'max_s': max(out), 'trials': len(out)}

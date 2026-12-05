"""Calibration profile: the single record written by calibrate.py and read by every tool.

A profile overrides config/default.json sections 'calibration', 'camera' (latency) and 'servo' (host soft limits
only). Every value carries its provenance, so nothing looks measured when it was not:
  MEASURED  - from a test on this camera/gimbal (step test, latency test, dot position)
  ENTERED   - typed by the operator (FOV from a spec sheet, limits, trims)
  DEFAULT   - left at config/default.json (an assumption)
"""
import math
import time


def make_profile(cfg, width, height, results=None, entered=None, meta=None):
    """cfg: the configuration active during calibration. results: {'step_pan', 'step_tilt', 'latency', 'aim'}.
    entered: {'fov_h_deg', 'fov_v_deg', 'pan_zero_deg', 'tilt_zero_deg', 'pan_limits', 'tilt_limits', 'cx', 'cy'}."""
    results, entered = results or {}, entered or {}
    c0 = cfg['calibration']
    sx, sy = width / c0['image_width'], height / c0['image_height']
    cal = {'image_width': width, 'image_height': height, 'cx': (width - 1) / 2, 'cy': (height - 1) / 2,
           'px_per_deg_pan': c0['px_per_deg_pan'] * sx, 'px_per_deg_tilt': c0['px_per_deg_tilt'] * sy,
           'pan_image_sign': c0.get('pan_image_sign', 1), 'tilt_image_sign': c0.get('tilt_image_sign', 1),
           'aim_x': None, 'aim_y': None, 'pan_zero_deg': c0.get('pan_zero_deg', 0.0), 'tilt_zero_deg': c0.get('tilt_zero_deg', 0.0)}
    prov = {k: 'DEFAULT' for k in ('px_per_deg_pan', 'px_per_deg_tilt', 'aim', 'pan_zero_deg', 'tilt_zero_deg', 'limits',
                                   'arrival_to_exposure_s')}
    prov['image_size'] = 'MEASURED (camera reported)'
    prov['image_centre'] = 'DEFAULT (geometric centre; lens principal point not measured)'
    if entered.get('cx') is not None:
        cal['cx'], cal['cy'] = entered['cx'], entered['cy']
        prov['image_centre'] = 'ENTERED'
    # image -> angle mapping: a measured step test wins over an entered FOV
    for axis, fov_key, size in (('pan', 'fov_h_deg', width), ('tilt', 'fov_v_deg', height)):
        r = results.get(f'step_{axis}')
        if r and r.get('ok'):
            cal[f'px_per_deg_{axis}'] = r['px_per_deg']
            prov[f'px_per_deg_{axis}'] = 'MEASURED (step test)'
            if not r['sign_ok']:
                cal[f'{axis}_image_sign'] = -cal[f'{axis}_image_sign']
                prov[f'{axis}_image_sign'] = 'MEASURED (step test found the image reversed; sign flipped)'
        elif entered.get(fov_key):
            f = (size / 2) / math.tan(math.radians(entered[fov_key] / 2))
            cal[f'px_per_deg_{axis}'] = f * math.pi / 180
            prov[f'px_per_deg_{axis}'] = f'ENTERED (FOV {entered[fov_key]} deg, pinhole)'
    if results.get('aim'):
        cal['aim_x'], cal['aim_y'] = results['aim']
        prov['aim'] = 'MEASURED (dot position marked with key o)'
    for k in ('pan_zero_deg', 'tilt_zero_deg'):
        if entered.get(k) is not None:
            cal[k] = float(entered[k])
            prov[k] = 'ENTERED/MEASURED (key z at the straight-ahead pose, or --' + k.replace('_deg', '').replace('_', '-') + ')'
    out = {'calibration': cal}
    servo = {}
    for axis in ('pan', 'tilt'):
        lim = entered.get(f'{axis}_limits')
        if lim:
            lo, hi = sorted(lim)
            if not lo < 0 < hi:
                raise ValueError(f'{axis} limits must straddle 0, got {lim}')
            servo[axis] = {'min_deg': lo, 'max_deg': hi}
            prov['limits'] = 'ENTERED (host soft limits; the firmware limits still apply on top)'
    if servo:
        out['servo'] = servo
    lat = results.get('latency')
    if lat and lat.get('ok'):
        out['camera'] = {'arrival_to_exposure_s': max(0.0, lat['median_s'] - cfg['servo']['actuation_latency_s'])}
        prov['arrival_to_exposure_s'] = 'ESTIMATED from the MEASURED command-to-visible-motion latency minus the assumed actuation latency'
    out['_calibration_meta'] = {'written_utc': time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime()), 'provenance': prov,
                                'results': results, 'entered': entered, **(meta or {})}
    return out

#!/usr/bin/env python3
"""Build the ONE final gimbal configuration (docs/FINAL_GIMBAL_CONFIGURATION.json) from the stage evidence, never by
hand. Every physical value carries value / unit / source / date / method / uncertainty / status; anything not yet
measured is null with status PENDING. Then run the consistency checks. Reads only; writes the JSON.

  .venv/bin/python make_final_config.py [--evid evidence/final-gimbal] [--out docs/FINAL_GIMBAL_CONFIGURATION.json]

Sources (the authoritative stores; this file is their snapshot, see FINAL_GIMBAL_CONFIGURATION.md section 2):
  firmware CAL record   S13/firmware_identity.json, else the newest S2/firmware_identity_after_flash_*.json
  camera                config/camera_source.json (orientation), config/profiles/codex3d.json (px/deg, aim point)
  stages                S5/limit_find_{pan,tilt}.json, S6/direction_check.json, S9/t5{A,B}.json,
                        S10/{servo_characterization,repeatability,deadzone}.json, S11/latency.json, S12/slew.json,
                        S3R/command_rate.json, S18/pointing.json
"""
import argparse
import glob
import json
import os
import statistics
import time

HERE = os.path.dirname(os.path.abspath(__file__))


def load(path):
    try:
        with open(path) as f:
            return json.load(f)
    except (OSError, ValueError):
        return None


def mtime(path):
    return time.strftime('%Y-%m-%d', time.localtime(os.path.getmtime(path))) if os.path.exists(path) else None


def val(value, unit, src, method, unc=None, status=None):
    return {'value': value, 'unit': unit, 'source': src if value is not None else None,
            'date': mtime(os.path.join(HERE, src)) if value is not None and src else None, 'method': method,
            'uncertainty': unc, 'status': status or ('MEASURED' if value is not None else 'PENDING')}


def build(E):
    j = lambda rel: load(os.path.join(HERE, E, rel))
    rel = lambda name: os.path.join(E, name)
    fw_src = rel('S13/firmware_identity.json') if j('S13/firmware_identity.json') else \
        (sorted(glob.glob(os.path.join(HERE, E, 'S2/firmware_identity_after_flash_*.json')))[-1:] or [None])[0]
    fw_src = os.path.relpath(fw_src, HERE) if fw_src and os.path.isabs(fw_src) else fw_src
    fw = load(os.path.join(HERE, fw_src)) if fw_src else None
    hw = j('HARDWARE_IDENTITY.json') or {}
    cam_src, prof_src = 'config/camera_source.json', 'config/profiles/codex3d.json'
    cs, prof = load(os.path.join(HERE, cam_src)) or {}, (load(os.path.join(HERE, prof_src)) or {}).get('calibration', {})
    t5 = {s: j(f'S9/t5{s}.json') for s in 'AB'}
    char, rep, dz = (j('S10/servo_characterization.json') or {}).get('results', {}), (j('S10/repeatability.json') or {}).get('results', {}), (j('S10/deadzone.json') or {}).get('results', {})
    direction = (j('S6/direction_check.json') or {}).get('results', {})
    lat, slew, pnt, cr = j('S11/latency.json') or {}, j('S12/slew.json') or {}, j('S18/pointing.json') or {}, j('S3R/command_rate.json') or {}
    out = {'kind': 'optitrack-final-gimbal-configuration/1', 'generated_utc': time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime()),
           'generator': 'make_final_config.py (snapshot of the authoritative stores; do not edit by hand)',
           'hardware': {k: hw.get(k2) for k, k2 in (('esp32', 'esp32'), ('pan_servo', 'pan_servo'), ('tilt_servo', 'tilt_servo'),
                                                    ('servo_supply', 'candidate_servo_supply'), ('servo_power_source', 'servo_power_source'))},
           'firmware': {'identity': fw.get('firmware') if fw else None, 'protocol_version': fw.get('protocol_version') if fw else None,
                        'config_source': fw.get('config_source') if fw else None, 'watchdog_ms': val(fw.get('watchdog_ms') if fw else None, 'ms', fw_src, 'firmware STATUS'),
                        'source': fw_src},
           'gpio': {'pan': 18, 'tilt': 19, 'source': 'operator 2026-10-04 + Codex BoardConfig.h (compile-time)'},
           'camera': {}, 'pan': {}, 'tilt': {}, 'timing': {}, 'pointing': {}, 'serial': {}}
    o = cs.get('orientation')
    out['camera'] = {
        'orientation': val(o, None, cam_src, 'camera_diagnostic.py --rotate R --save (operator: upright image)',
                           status='MEASURED' if j('S7/orientation.json') else ('CONFIGURED - not yet observed (S7)' if o else None)),
        'camera_orientation_label': (j('S7/orientation.json') or {}).get('camera_orientation'),
        'image_width': val(prof.get('image_width'), 'px', prof_src, 'calibrate.py (camera reported)'),
        'image_height': val(prof.get('image_height'), 'px', prof_src, 'calibrate.py (camera reported)'),
        'px_per_deg_pan': val(prof.get('px_per_deg_pan'), 'px/deg', prof_src, 'calibrate.py step test'),
        'px_per_deg_tilt': val(prof.get('px_per_deg_tilt'), 'px/deg', prof_src, 'calibrate.py step test'),
        'bore_centre_px': val([prof['aim_x'], prof['aim_y']] if prof.get('aim_x') is not None else None, 'px', prof_src, 'calibrate.py key o on the boresight target')}
    for k, ax in ((0, 'pan'), (1, 'tilt')):
        cal = (fw or {}).get(f'cal_{ax}')
        ppd = prof.get(f'px_per_deg_{ax}')
        bore = None
        if prof.get('aim_x') is not None and ppd:
            bore = (prof['aim_x'] - prof['cx']) / ppd if ax == 'pan' else (prof['cy'] - prof['aim_y']) / ppd
        lf = j(f'S5/limit_find_{ax}.json') or {}
        fits = [t5[s][ax] for s in 'AB' if t5[s] and ax in t5[s]]
        r = rep.get(ax.upper(), {})
        r_all = [x for a in r.values() for x in a['raw_deg']['plus'] + a['raw_deg']['minus']] if r else []
        c = char.get(ax.upper(), {})
        d = direction.get(ax.upper(), {})
        out[ax] = {
            'zero_neutral_us': val(cal[0] if cal else None, 'us', fw_src, 'firmware CAL record (neutral_us)', status=None if not cal else ('MEASURED' if (fw or {}).get('config_source') == 'SAVED' else 'DEFAULT (not calibrated)')),
            'us_per_deg': val(cal[1] / 100 if cal else None, 'us/deg', fw_src, 'firmware CAL record', status=None if not cal else ('MEASURED' if (fw or {}).get('config_source') == 'SAVED' else 'DEFAULT')),
            'safe_min': val(lf.get('production_limits_deg', [None])[0], 'deg', rel(f'S5/limit_find_{ax}.json'), 'servo_setup.py limit-find (operator-confirmed contact - max(3 deg, 10 %))'),
            'safe_max': val((lf.get('production_limits_deg') or [None, None])[1], 'deg', rel(f'S5/limit_find_{ax}.json'), 'servo_setup.py limit-find'),
            'firmware_window_deg': [cal[2] / 100, cal[3] / 100] if cal else None,
            'sign_firmware_direction': val(cal[5] if cal and d.get('positive_correct') and d.get('negative_correct') else None, None, rel('S6/direction_check.json'), 'direction_test.py, observer human'),
            'scale_real_per_commanded': val(statistics.fmean(f['gain_real_per_commanded'] for f in fits) if fits else None, 'deg/deg', rel('S9/t5A.json'), 'T5 screen-truth sweeps A+B, linear fit',
                                            unc=(max(f['gain_real_per_commanded'] for f in fits) - min(f['gain_real_per_commanded'] for f in fits)) if len(fits) == 2 else None),
            'offset_deg': val(statistics.fmean(f['offset_deg'] for f in fits) if fits else None, 'deg', rel('S9/t5A.json'), 'T5 linear fit offset'),
            'boresight_offset_deg': val(bore, 'deg', prof_src, 'aim point vs image centre / px-per-deg (+ = target right / up of centre)'),
            'backlash_deg': val(c.get('backlash_deg'), 'deg', rel('S10/servo_characterization.json'), 'characterize: return to 0 from +step vs -step'),
            'backlash_directional_deg': val({a: v['backlash_deg'] for a, v in r.items()} if r else None, 'deg', rel('S10/repeatability.json'), 'repeat: mean after +A minus mean after -A, per amplitude'),
            'deadzone_deg': val(dz.get(ax.upper()), 'deg', rel('S10/deadzone.json'), 'deadzone: first visible motion, same direction vs after reversal'),
            'repeatability_deg': val({'std': statistics.pstdev(r_all), 'rms': statistics.pstdev(r_all), 'max_dev': max(abs(x - statistics.fmean(r_all)) for x in r_all), 'n': len(r_all)} if len(r_all) > 1 else None,
                                     'deg', rel('S10/repeatability.json'), 'repeat: returns to 0 from +/-A (relative image position)'),
            'response_time_s': val(c.get('cmd_to_first_motion_s'), 's', rel('S10/servo_characterization.json'), 'characterize: command -> first visible motion (includes camera latency)'),
            'settle_time_s': val(c.get('settle_to_1px_s'), 's', rel('S10/servo_characterization.json'), 'characterize: settle to 1 px'),
            'safe_slew_deg_s': val((slew.get(ax.upper()) or {}).get('safe_slew_deg_s'), 'deg/s', rel('S12/slew.json'), 'highest tested rate: overshoot <= 0.5 deg and settle <= 2.0 s'),
            'pointing_residual_rms_deg': val(statistics.fmean(f['residual_rms_deg'] for f in fits) if fits else None, 'deg', rel('S9/t5A.json'), 'T5 residual after linear fit'),
            'pointing_residual_max_deg': val(max(f['residual_max_deg'] for f in fits) if fits else None, 'deg', rel('S9/t5A.json'), 'T5 max residual')}
    for k in ('tau_camera_ms', 'tau_transport_ms', 'tau_processing_ms', 'tau_command_ms', 'tau_servo_ms', 'total_ms'):
        out['timing'][k] = val(lat.get(k), 'ms', rel('S11/latency.json'), lat.get('method', {}).get(k) if isinstance(lat.get('method'), dict) else None)
    for k in ('rms_deg', 'p95_deg', 'max_deg'):
        out['pointing'][k] = val(pnt.get(k), 'deg', rel('S18/pointing.json'), 'fixed target at safe poses: expected vs actual image centre (POINTING error, not tracking error)')
    out['serial'] = {'rtt_ms_p50_at_30hz': val(next((r['rtt_ms']['p50'] for r in cr.get('results', []) if r['rate_hz'] == 30.0), None), 'ms', rel('S3R/command_rate.json'), 'command-rate, servos unplugged'),
                     'safe_command_rate_hz': val(cr.get('highest_rate_hz_with_p95_rtt_below_period_and_no_failures'), 'Hz', rel('S3R/command_rate.json'), 'highest rate with p95 RTT < period, 0 failures')}
    return out


def checks(c):
    """Consistency checks over the generated configuration -> list of (name, PASS | FAIL | PENDING, detail)."""
    res = []
    add = lambda n, ok, det='': res.append((n, 'PENDING' if ok is None else ('PASS' if ok else 'FAIL'), det))
    for ax, cap in (('pan', 45.0), ('tilt', 30.0)):
        a = c[ax]
        lo, hi = a['safe_min']['value'], a['safe_max']['value']
        add(f'{ax} limits straddle 0 and stay inside the commissioning cap', None if lo is None else (lo < 0 < hi and abs(lo) <= cap and hi <= cap), f'{lo}..{hi}')
        w = a['firmware_window_deg']
        add(f'{ax} firmware window equals the calibrated limits', None if lo is None or not w else (abs(w[0] - lo) < 1e-6 and abs(w[1] - hi) < 1e-6), f'window {w}')
        add(f'{ax} limits >= +/-15 deg (H5 B4)', None if lo is None else (lo <= -15 and hi >= 15))
        g = a['scale_real_per_commanded']['value']
        add(f'{ax} |gain - 1| <= 0.05 (H5 G1)', None if g is None else abs(g - 1) <= 0.05, f'{g}')
        rms = a['pointing_residual_rms_deg']['value']
        add(f'{ax} residual RMS <= 0.6 deg (H5 G2)', None if rms is None else rms <= 0.6, f'{rms}')
        b = a['backlash_deg']['value']
        add(f'{ax} backlash <= 1.0 deg (H5 K1)', None if b is None else b <= 1.0, f'{b}')
        add(f'{ax} sign verified by a human', None if a['sign_firmware_direction']['value'] is None else True)
    pp, pt = c['camera']['px_per_deg_pan']['value'], c['camera']['px_per_deg_tilt']['value']
    add('px/deg pan vs tilt within 5 % (H5 P2)', None if pp is None or pt is None else abs(pp - pt) / max(pp, pt) <= 0.05, f'{pp} / {pt}')
    add('camera orientation observed (not just configured)', None if c['camera']['camera_orientation_label'] is None else True, str(c['camera']['camera_orientation_label']))
    add('firmware calibration saved to NVS', None if c['firmware']['config_source'] is None else c['firmware']['config_source'] == 'SAVED', str(c['firmware']['config_source']))
    add('firmware identity is Codex', None if c['firmware']['identity'] is None else c['firmware']['identity'].startswith('CODEX'), str(c['firmware']['identity']))
    return res


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('--evid', default='evidence/final-gimbal')
    ap.add_argument('--out', default='docs/FINAL_GIMBAL_CONFIGURATION.json')
    a = ap.parse_args()
    c = build(a.evid)
    c['consistency_checks'] = [{'check': n, 'result': r, 'detail': d} for n, r, d in checks(c)]
    with open(os.path.join(HERE, a.out), 'w') as f:
        json.dump(c, f, indent=1)
    n = {k: sum(1 for x in c['consistency_checks'] if x['result'] == k) for k in ('PASS', 'FAIL', 'PENDING')}
    print(f"wrote {a.out}: checks PASS {n['PASS']}  FAIL {n['FAIL']}  PENDING {n['PENDING']}")
    for x in c['consistency_checks']:
        print(f"  {x['result']:8s} {x['check']}  {x['detail']}")


if __name__ == '__main__':
    main()

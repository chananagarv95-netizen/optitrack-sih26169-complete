"""Calibration quality check for the live camera + gimbal (phone on the pan/tilt): is this profile good enough to
track with? Each check is PASS / WARN / FAIL with the reason; the overall status is the worst one. Nothing is
inferred: a value that was not measured is reported as not measured.

  assess(profile, live={'width', 'height', 'source', 'camera_id', 'orientation'}) -> {'status', 'checks'}
"""


def _worst(checks):
    order = {'PASS': 0, 'WARN': 1, 'FAIL': 2}
    return max((c['status'] for c in checks), key=order.get, default='FAIL')


def assess(profile, live=None):
    live = live or {}
    cal = profile.get('calibration', {})
    meta = profile.get('_calibration_meta', {})
    prov, res = meta.get('provenance', {}), meta.get('results', {})
    checks = []

    def add(name, status, why):
        checks.append({'check': name, 'status': status, 'reason': why})

    if live.get('width'):
        same = (cal.get('image_width'), cal.get('image_height')) == (live['width'], live['height'])
        add('resolution', 'PASS' if same else 'WARN',
            'calibrated at the live resolution' if same else
            f'calibrated at {cal.get("image_width")}x{cal.get("image_height")}, live {live["width"]}x{live["height"]}: px/deg is rescaled (same optics assumed)')
    for axis in ('pan', 'tilt'):
        r = res.get(f'step_{axis}') or {}
        src = prov.get(f'px_per_deg_{axis}', 'DEFAULT')
        if not r.get('ok'):
            samples = [s for s in r.get('samples', []) if s.get('ok')]
            moved = [abs(s.get('shift_px', 0)) for s in samples]
            why = ('step test ran but the dot did not move in the image (max shift %.1f px): the camera is not on a moving '
                   'gimbal (mock actuator?) or the dot is not stationary' % max(moved)) if samples and max(moved) <= 2 else \
                  f'no successful step test ({src})'
            add(f'{axis} px/deg', 'FAIL' if samples else 'WARN', why)
            continue
        lo, hi = r['px_per_deg_spread']
        spread = (hi - lo) / r['px_per_deg']
        add(f'{axis} px/deg', 'PASS' if spread <= 0.15 else 'WARN' if spread <= 0.30 else 'FAIL',
            f'MEASURED {r["px_per_deg"]:.2f} px/deg, spread {100 * spread:.0f} % over {len([s for s in r["samples"] if s.get("ok")])} steps')
        add(f'{axis} direction', 'PASS' if r['sign_ok'] else 'WARN',
            'image moves the expected way' if r['sign_ok'] else 'image reversed: the profile flipped the sign (check camera orientation)')
        cross = [abs(s['cross_axis_px']) / max(1e-9, abs(s['shift_px'])) for s in r['samples'] if s.get('ok') and abs(s.get('shift_px', 0)) > 2]
        if cross:
            c = sorted(cross)[len(cross) // 2]
            add(f'{axis} cross-axis coupling', 'PASS' if c <= 0.10 else 'WARN',
                f'{100 * c:.0f} % of the step appears on the other axis' + ('' if c <= 0.10 else ': camera rotated relative to the gimbal? set orientation'))
    lat = res.get('latency') or {}
    add('latency', 'PASS' if lat.get('ok') else 'WARN',
        f'MEASURED command->visible motion median {1000 * lat["median_s"]:.0f} ms ({lat["trials"]} trials)' if lat.get('ok') else 'not measured (default arrival_to_exposure_s used)')
    add('image centre', 'PASS' if 'ENTERED' in prov.get('image_centre', '') or 'MEASURED' in prov.get('image_centre', '') else 'WARN',
        prov.get('image_centre', 'DEFAULT (geometric centre)'))
    cam = meta.get('camera') or {}
    add('camera identity', 'PASS' if cam.get('camera_id') else 'WARN',
        f'{cam.get("source")} {cam.get("camera_id")} orientation {cam.get("orientation")}' if cam.get('camera_id') else 'profile does not record which camera it belongs to')
    if cam.get('camera_id') and live.get('camera_id'):
        same = cam['camera_id'] == live['camera_id'] and cam.get('orientation') == live.get('orientation')
        add('same camera as now', 'PASS' if same else 'FAIL',
            'profile belongs to the live camera' if same else f'profile is for {cam.get("camera_id")} {cam.get("orientation")}, live is {live["camera_id"]} {live.get("orientation")}')
    return {'status': _worst(checks), 'checks': checks}

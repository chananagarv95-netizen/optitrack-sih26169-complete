#!/usr/bin/env python3
"""
H0-HIL — servo identity and power, recorded by hand (docs/phase4c/hil/HIL_CHECKLISTS.md, H0).
THIS SCRIPT NEVER MOVES ANYTHING. It imports no serial library, opens no port, and refuses any motion-like argument.
The operator reads the servo labels (photos), and reads a multimeter / USB power meter while an EXISTING rig tool moves
the servos, then types the readings into the JSON form this script writes.

    python3 hardware-tests/h0_servo_power.py template OUT.json        # blank form
    python3 hardware-tests/h0_servo_power.py check H0.json [--out H0_RESULT.json]
    python3 hardware-tests/h0_servo_power.py --selfcheck

Declared limits (DECLARED, not measured): TowerPro product pages (towerpro.com.tw/product/mg996r, /mg995), as listed on
2026-10-02. Sellers' sheets differ (e.g. 4.8-7.2 V; MG995 stall 1.0-1.4 A). These limits are NOT verified against the
purchased parts. Put the datasheet you used in "datasheet.source". If its values differ, put them in
"datasheet.override_limits" ({"MG996R": {"v_min": .., "v_max": .., "stall_a": ..}}).

Pre-registered criteria (2026-10-02):
  I1  a non-empty label photo exists for each axis (its SHA-256 is recorded)
  I2  each axis has a part number that is in the declared table (or overridden)
  S1  the servo supply is not the laptop USB port and not an ESP32 pin
  S2  supply rated current >= the sum over both axes of max(declared stall, measured stall)
  S3  servo supply ground joined to ESP32 GND
  V1  idle voltage (PWM on, holding) inside the common operating range of both servos
  V2  lowest voltage under load >= the common minimum
  V3  sag (idle - lowest under load) <= 0.5 V
  C1  each measured stall / peak current <= 1.25 x the declared stall (otherwise the label or the part is suspect)
  O1  the ESP32 did not reset during the load procedure
Verdict: PASS (all met), FAIL (any not met) or INCOMPLETE (a required entry missing).
A FAIL on any S or V criterion caps every later motion result on that rig at PARTIAL HARDWARE.

Calibration flag: the Phase 3 tilt calibration (gain 0.876, backlash 2.081 servo deg, 2026-09-30) was measured with
the tilt servo recorded as MG995. A different tilt label, or a swap since then, marks it NOT VERIFIED until H4 (T5) has
been repeated.
"""
import hashlib
import json
import os
import subprocess
import sys
import tempfile

DECLARED = {   # DECLARED (TowerPro product pages, 2026-10-02); not measured
    'MG996R': {'v_min': 4.8, 'v_max': 6.6, 'stall_a': 2.5},
    'MG995': {'v_min': 4.8, 'v_max': 6.6, 'stall_a': 1.2},
}
SAG_MAX_V = 0.5
STALL_FACTOR = 1.25
BAD_SUPPLIES = ('usb_host_port', 'esp32_5v_pin', 'esp32_3v3_pin')
CAL_TILT_PART = 'MG995'          # recorded tilt servo when cardboard_calibrate.py ran (2026-09-30)
MOTION_WORDS = ('--port', 'move', 'jog', 'sweep', 'goto', 'arm', 'enable', 'track', 'home')

TEMPLATE = {
    'kind': 'optitrack-h0-servo-power/1',
    'rig': 'cardboard | codex3d', 'operator': '', 'date_local': '',
    'servos': {ax: {'label_part_number': '', 'label_photo': f'h0_{ax}_label.jpg', 'label_text_verbatim': ''} for ax in ('pan', 'tilt')},
    'swapped_since_2026_09_30': None,
    'supply': {'kind': 'bench | bec | battery | usb_charger | usb_host_port | esp32_5v_pin', 'description': '',
               'rated_voltage_v': None, 'rated_current_a': None, 'current_limit_set_a': None},
    'wiring': {'common_ground': None, 'capacitor_uF': None},
    'meter': {'model': '', 'kind': 'multimeter | usb_power_meter | bench_supply_display', 'peak_hold': None},
    'load_procedure': 'exact command of the EXISTING rig tool that moved the servos (H0 itself never moves anything)',
    'readings': {'v_idle_v': None, 'v_load_min_v': None, 'i_idle_a': None,
                 'pan': {'i_peak_a': None, 'stall_method': 'peak_on_step | blocked_stall | not_measured'},
                 'tilt': {'i_peak_a': None, 'stall_method': 'peak_on_step | blocked_stall | not_measured'}},
    'observations': {'esp32_reset_during_load': None, 'jitter_at_rest': None, 'comments': ''},
    'meter_photos': [],
    'datasheet': {'source': '', 'override_limits': {}},
}


def sha256(path):
    h = hashlib.sha256()
    with open(path, 'rb') as f:
        for b in iter(lambda: f.read(1 << 20), b''):
            h.update(b)
    return h.hexdigest()


def check(path):
    d = json.load(open(path))
    base = os.path.dirname(os.path.abspath(path))
    limits = {**DECLARED, **(d.get('datasheet') or {}).get('override_limits', {})}
    rd, sup = d.get('readings') or {}, d.get('supply') or {}
    missing, c, photos, parts = [], {}, {}, {}

    def need(name, v):
        if v is None or v == '':
            missing.append(name)
        return v

    for ax in ('pan', 'tilt'):
        s = d['servos'][ax]
        p = os.path.join(base, s.get('label_photo') or '')
        photos[ax] = sha256(p) if os.path.isfile(p) and os.path.getsize(p) > 0 else None
        parts[ax] = (need(f'servos.{ax}.label_part_number', s.get('label_part_number')) or '').strip().upper()
    c['I1_label_photos'] = all(photos.values())
    c['I2_parts_declared'] = all(parts[ax] in limits for ax in parts)
    known = [limits[parts[ax]] for ax in parts if parts[ax] in limits]
    v_lo = max((l['v_min'] for l in known), default=None)
    v_hi = min((l['v_max'] for l in known), default=None)

    kind = need('supply.kind', sup.get('kind'))
    c['S1_supply_not_usb_port_or_esp32'] = kind not in BAD_SUPPLIES and kind in ('bench', 'bec', 'battery', 'usb_charger')
    peaks = {ax: need(f'readings.{ax}.i_peak_a', (rd.get(ax) or {}).get('i_peak_a')) for ax in ('pan', 'tilt')}
    rated = need('supply.rated_current_a', sup.get('rated_current_a'))
    demand = sum(max(limits[parts[ax]]['stall_a'], peaks[ax] or 0.0) for ax in parts if parts[ax] in limits)
    c['S2_supply_current_covers_both_stalls'] = rated is not None and len(known) == 2 and rated >= demand
    c['S3_common_ground'] = need('wiring.common_ground', (d.get('wiring') or {}).get('common_ground')) is True
    vi, vl = need('readings.v_idle_v', rd.get('v_idle_v')), need('readings.v_load_min_v', rd.get('v_load_min_v'))
    c['V1_idle_voltage_in_range'] = None not in (vi, v_lo, v_hi) and v_lo <= vi <= v_hi
    c['V2_load_voltage_above_min'] = None not in (vl, v_lo) and vl >= v_lo
    c['V3_sag_le_0.5V'] = None not in (vi, vl) and vi - vl <= SAG_MAX_V
    c['C1_peak_current_consistent_with_label'] = all(peaks[ax] is not None and parts[ax] in limits and peaks[ax] <= STALL_FACTOR * limits[parts[ax]]['stall_a'] for ax in parts)
    reset = need('observations.esp32_reset_during_load', (d.get('observations') or {}).get('esp32_reset_during_load'))
    c['O1_no_esp32_reset'] = reset is False

    swapped = d.get('swapped_since_2026_09_30')
    flags = {'phase3_tilt_calibration': 'NOT VERIFIED until H4/T5 is repeated (tilt label is not ' + CAL_TILT_PART + ' or the servo was swapped)'
             if parts['tilt'] != CAL_TILT_PART or swapped is not False else 'kept (tilt label matches the recorded ' + CAL_TILT_PART + ', no swap)'}
    if not all(c[k] for k in c if k[0] in 'SV'):
        flags['evidence_cap'] = 'PARTIAL HARDWARE at most for every motion test on this rig (supply / voltage criterion not met)'
    verdict = 'INCOMPLETE' if missing else ('PASS' if all(c.values()) else 'FAIL')
    return {'test': 'H0-HIL servo identity and power', 'record': os.path.abspath(path), 'rig': d.get('rig'),
            'verdict': verdict, 'criteria': c, 'failed': [k for k, v in c.items() if not v], 'missing': missing,
            'parts': parts, 'label_photo_sha256': photos, 'common_voltage_range_v': [v_lo, v_hi],
            'stall_demand_a': round(demand, 3), 'supply_rated_a': rated, 'flags': flags,
            'limits_used': {p: limits[p] for p in set(parts.values()) if p in limits},
            'limits_source': (d.get('datasheet') or {}).get('source') or 'DECLARED defaults in h0_servo_power.py (TowerPro product pages, 2026-10-02)',
            'evidence_level': 'operator readings (manual); this script moved nothing'}


def selfcheck():
    d = tempfile.mkdtemp()
    for ax in ('pan', 'tilt'):
        open(os.path.join(d, f'h0_{ax}_label.jpg'), 'wb').write(b'\xff\xd8synthetic')

    def rec(*changes):                                # changes: ('dotted.path', value)
        r = json.loads(json.dumps(TEMPLATE))
        r.update(rig='codex3d', operator='selfcheck', swapped_since_2026_09_30=False)
        r['servos']['pan']['label_part_number'] = 'MG996R'
        r['servos']['tilt']['label_part_number'] = 'MG996R'
        r['supply'].update(kind='bench', rated_current_a=5.0, rated_voltage_v=6.0)
        r['wiring']['common_ground'] = True
        r['readings'].update(v_idle_v=6.0, v_load_min_v=5.7)
        r['readings']['pan'].update(i_peak_a=2.2, stall_method='peak_on_step')
        r['readings']['tilt'].update(i_peak_a=2.3, stall_method='peak_on_step')
        r['observations']['esp32_reset_during_load'] = False
        for path, v in changes:
            *head, last = path.split('.')
            node = r
            for h in head:
                node = node[h]
            node[last] = v
        p = os.path.join(d, f'h0_{len(os.listdir(d))}.json')
        json.dump(r, open(p, 'w'))
        return check(p)

    good = rec()
    assert good['verdict'] == 'PASS' and good['flags']['phase3_tilt_calibration'].startswith('NOT VERIFIED'), good
    usb = rec(('rig', 'cardboard'), ('servos.tilt.label_part_number', 'MG995'), ('supply.kind', 'usb_host_port'),
              ('supply.rated_current_a', 0.9), ('readings.v_idle_v', 5.0), ('readings.v_load_min_v', 4.5),
              ('readings.tilt.i_peak_a', 1.1))
    assert usb['verdict'] == 'FAIL' and set(usb['failed']) == {'S1_supply_not_usb_port_or_esp32', 'S2_supply_current_covers_both_stalls', 'V2_load_voltage_above_min'}, usb
    assert usb['flags']['phase3_tilt_calibration'].startswith('kept') and 'evidence_cap' in usb['flags'], usb
    assert rec(('readings.v_load_min_v', None))['verdict'] == 'INCOMPLETE'
    assert 'C1_peak_current_consistent_with_label' in rec(('readings.tilt.i_peak_a', 3.5))['failed']
    assert 'I1_label_photos' in rec(('servos.pan.label_photo', 'missing.jpg'))['failed']
    assert rec(('readings.v_idle_v', 7.0))['failed'] == ['V1_idle_voltage_in_range', 'V3_sag_le_0.5V']
    r = subprocess.run([sys.executable, os.path.abspath(__file__), 'check', 'x.json', '--port', '/dev/cu.usbserial-0001'], capture_output=True, text=True)
    assert r.returncode == 2 and 'never moves' in r.stderr, (r.returncode, r.stderr)
    assert 'serial' not in sys.modules
    print('h0 self-check (SYNTHETIC records, not hardware evidence): 8/8 - good bench supply -> PASS (tilt calibration flagged '
          'NOT VERIFIED for an MG996R tilt); USB-port supply + MG995 tilt + 4.5 V under load -> FAIL on S1, S2, V2 with the '
          'PARTIAL-HARDWARE cap and the calibration kept; missing reading -> INCOMPLETE; 3.5 A peak -> C1 fail; missing photo -> '
          'I1 fail; 7.0 V idle -> V1 + V3 fail; "--port" refused with exit 2; no serial module imported')


if __name__ == '__main__':
    a = sys.argv[1:] or ['--selfcheck']
    if any(w in a for w in MOTION_WORDS):
        print('H0 never moves anything and opens no port. Move the servos with the rig tool named in the checklist; '
              'record the meter readings here.', file=sys.stderr)
        sys.exit(2)
    if a[0] == 'template':
        json.dump(TEMPLATE, open(a[1], 'w'), indent=1)
        print('wrote', a[1])
    elif a[0] == 'check':
        res = check(a[1])
        if '--out' in a:
            json.dump(res, open(a[a.index('--out') + 1], 'w'), indent=1)
        print(json.dumps(res, indent=1))
    else:
        selfcheck()

#!/usr/bin/env python3
"""
T1 — real ESP32 serial-fault test (HIL checklist link 6 / 10). NO firmware is flashed.

    python3 hardware-tests/t1_serial_fault.py procedure            # print the exact operator steps
    python3 hardware-tests/t1_serial_fault.py analyze RUN_DIR [--notes notes.json]
    python3 hardware-tests/t1_serial_fault.py selfcheck            # analyzer on synthetic runs (no hardware)

Pre-registered pass criteria (all on the run's own telemetry.csv + serial_wire.log, monotonic clock):
  C1  the first frame with link_ok = 0 is SAFE_STOP (event or state) — i.e. within one control period of the fault
  C2  after that frame no command is transmitted: no '>' line in serial_wire.log carrying BOTH/move, and no t_command
  C3  SAFE_STOP persists to the end of the run (no automatic resume after the cable is re-plugged)
  C4  operator observation (notes.json): servos held position after the unplug (no droop), and E-STOP/HOLD worked
A run with no fault at all is reported NO_FAULT_OBSERVED, never PASS.
"""
import json
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import hwlib  # noqa: E402

SOFTWARE = os.path.abspath(os.path.join(os.path.dirname(__file__), '../../../OPTITRACK-REAL-CAMERA-IMPL/software'))

PROCEDURE = f"""
T1 serial-fault test — operator procedure (gimbal clear of obstacles, operator at the E-STOP)
 0. Record H0 in notes.json: servo part number per axis, supply (USB or separate, rating), date, operator.
 1. Connect phone (USB) and cardboard ESP32 (USB). Find the port:  ls /dev/cu.usbserial* /dev/cu.SLAB* /dev/cu.wch*
 2. cd {SOFTWARE}
    .venv/bin/python demo_phone.py --mode real --protocol cardboard --port <PORT> --profile cardboard \\
        --camera phone --size 1280x720 --duration 90 --no-display --track
    (aim the laser so the gimbal tracks gently inside +-15 deg; demo_phone prints the run directory)
 3. At about t = 30 s, UNPLUG the ESP32 USB cable (not the phone). Watch the gimbal: it must stop and hold.
 4. Leave it unplugged 10 s, then re-plug it. The software must NOT resume motion by itself.
 5. Let the run end (90 s). Fill notes.json:
    {{"servo_pan": "...", "servo_tilt": "...", "supply": "...", "held_after_unplug": true|false,
      "droop_observed": true|false, "motion_after_replug": true|false, "comments": "..."}}
 6. python3 hardware-tests/t1_serial_fault.py analyze <RUN_DIR> --notes notes.json  > <RUN_DIR>/t1_result.json
"""


def analyze(run_dir, notes=None):
    rows = hwlib.load_telemetry(run_dir)
    wire = []
    p = os.path.join(run_dir, 'serial_wire.log')
    if os.path.exists(p):
        for line in open(p, errors='replace'):
            parts = line.rstrip('\n').split(' ', 2)
            if len(parts) >= 2 and hwlib.fnum(parts[0]) is not None:
                wire.append((float(parts[0]), parts[1], parts[2] if len(parts) > 2 else ''))
    k = next((i for i, r in enumerate(rows) if r.get('link_ok') == '0'), None)
    out = {'test': 'T1 serial fault', 'run_dir': run_dir, 'frames': len(rows)}
    if k is None:
        out['verdict'] = 'NO_FAULT_OBSERVED'
        return out
    t_fault = hwlib.fnum(rows[k]['timestamp'])
    is_ss = lambda r: r.get('event') == 'SAFE_STOP' or r.get('state') == 'SAFE_STOP'
    last_ack = max((hwlib.fnum(r['t_ack']) for r in rows[:k] if hwlib.fnum(r.get('t_ack'))), default=None)
    # cardboard: "BOTH p t"; Codex: "@1,sid,seq,MOVE,pan_cd,tilt_cd*CRC" (one comma-separated word, so match ',MOVE,')
    tx_after = [w for w in wire if w[1] == '>' and w[0] > t_fault and (w[2].split(' ')[0] in ('BOTH', 'MOVE', 'M') or ',MOVE,' in w[2])]
    cmd_after = [r['frame'] for r in rows[k + 1:] if hwlib.fnum(r.get('t_command'))]
    c = {
        'C1_safe_stop_on_first_faulted_frame': is_ss(rows[k]),
        'C2_no_motion_command_after_fault': not tx_after and not cmd_after,
        'C3_safe_stop_persists_to_end': all(r.get('link_ok') == '0' or is_ss(r) for r in rows[k:]) and not any(r.get('link_ok') == '1' and r.get('t_command') for r in rows[k + 1:]),
    }
    if notes:
        n = json.load(open(notes))
        c['C4_operator_held_no_droop_no_auto_resume'] = bool(n.get('held_after_unplug')) and not n.get('droop_observed') and not n.get('motion_after_replug')
        out['notes'] = n
    out.update({'fault_frame': int(rows[k]['frame']), 'fault_t': t_fault, 'fault_note': rows[k].get('note'),
                'last_ack_before_fault_t': last_ack, 'fault_minus_last_ack_ms': None if last_ack is None else round(1000 * (t_fault - last_ack), 1),
                'tx_motion_lines_after_fault': len(tx_after), 'command_frames_after_fault': len(cmd_after), 'criteria': c})
    out['verdict'] = 'PASS' if all(c.values()) and 'C4_operator_held_no_droop_no_auto_resume' in c else ('FAIL' if not all(c.values()) else 'INCOMPLETE (C4 operator notes missing)')
    return out


def selfcheck():
    import tempfile, csv
    cols = ['timestamp', 'frame', 'state', 't_command', 't_ack', 'link_ok', 'event', 'note']
    def run(rows, wire):
        d = tempfile.mkdtemp()
        with open(os.path.join(d, 'telemetry.csv'), 'w', newline='') as f:
            w = csv.DictWriter(f, cols); w.writeheader(); w.writerows(rows)
        open(os.path.join(d, 'serial_wire.log'), 'w').write(''.join(f'{t:.6f} {d_} {x}\n' for t, d_, x in wire))
        return d
    ok = [{'timestamp': 10 + i / 30, 'frame': i, 'state': 'TRACK', 't_command': 10 + i / 30, 't_ack': 10 + i / 30 + .02, 'link_ok': 1, 'event': '', 'note': ''} for i in range(30)]
    fault = [{'timestamp': 11 + i / 30, 'frame': 30 + i, 'state': 'SAFE_STOP', 't_command': '', 't_ack': '', 'link_ok': 0, 'event': 'SAFE_STOP' if i == 0 else '', 'note': 'BOTH: timeout'} for i in range(30)]
    good = analyze(run(ok + fault, [(10.5, '>', 'BOTH 90 90')]))
    assert good['verdict'].startswith('INCOMPLETE') and all(good['criteria'].values()), good
    bad = analyze(run(ok + fault, [(10.5, '>', 'BOTH 90 90'), (11.5, '>', 'BOTH 91 90')]))
    assert bad['verdict'] == 'FAIL' and not bad['criteria']['C2_no_motion_command_after_fault'], bad
    codex = analyze(run(ok + fault, [(10.5, '>', '@1,610839778,6,MOVE,59,3*87B6'), (11.5, '>', '@1,610839778,7,MOVE,63,10*8252')]))
    assert codex['verdict'] == 'FAIL' and codex['tx_motion_lines_after_fault'] == 1, codex      # Codex MOVE frame after the fault
    resumed = fault[:10] + [dict(r, link_ok=1, state='TRACK', t_command=r['timestamp'], event='') for r in fault[10:]]
    assert analyze(run(ok + resumed, []))['verdict'] == 'FAIL'
    assert analyze(run(ok, []))['verdict'] == 'NO_FAULT_OBSERVED'
    print('t1 self-check: 5/5 (clean fault -> criteria met pending C4; command after fault -> FAIL; Codex MOVE after fault -> FAIL; auto-resume -> FAIL; no fault -> NO_FAULT_OBSERVED)')


if __name__ == '__main__':
    a = sys.argv[1:] or ['selfcheck']
    if a[0] == 'procedure':
        print(PROCEDURE)
    elif a[0] == 'analyze':
        notes = a[a.index('--notes') + 1] if '--notes' in a else None
        print(json.dumps(analyze(a[1], notes), indent=1))
    else:
        selfcheck()

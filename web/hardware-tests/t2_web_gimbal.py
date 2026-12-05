#!/usr/bin/env python3
"""
T2 — web Gimbal control on the rig (HIL checklist link 11). Drives the local web bridge exactly as the Gimbal tab
does (GET /status ~5 Hz, POST /action), records every status, and checks the pre-registered criteria.

    python3 hardware-tests/t2_web_gimbal.py run --url http://127.0.0.1:8765 --key KEY --out DIR
    python3 hardware-tests/t2_web_gimbal.py procedure

Start the rig first (no firmware flashing):
  .venv/bin/python demo_phone.py --mode real --protocol cardboard --port <PORT> --profile cardboard \
      --camera phone --web --no-display --duration 120          # prints: link <URL>  key <KEY>
(the same script with --mode mock --camera synthetic exercises it without hardware: that result is MOCK evidence only)

Sequence and pre-registered criteria (phase = demo_phone's console phase, commands = row pan/tilt_command):
  W0  /status reports actuator REAL_ESP32 and run.real true (otherwise the result is labelled MOCK, never hardware)
  W1  PREVIEW, 5 s: commands constant (no motion before TRACK)
  W2  TRACK pressed: phase TRACKING within 1.0 s
  W3  page loss: polling stops 5 s (> WEB_IDLE_HOLD_S = 3 s) -> on resume phase is HOLDING and commands did not move
      between the last poll before the gap and the first poll after it (within 0.5 deg)
  W4  TRACK again, 5 s, then ESTOP: phase ESTOP within 1.0 s and commands constant for the next 3 s
Evidence: DIR/t2_trace.json (every status poll) + DIR/t2_result.json; cross-check TX lines in the run's serial_wire.log.
"""
import json
import os
import sys
import time
import urllib.request


def get(url):
    with urllib.request.urlopen(url, timeout=2) as r:
        return json.loads(r.read())


def post(url, action):
    req = urllib.request.Request(url, data=json.dumps({'action': action}).encode(), headers={'Content-Type': 'application/json'}, method='POST')
    with urllib.request.urlopen(req, timeout=2) as r:
        return json.loads(r.read())


def run(base, key, out):
    os.makedirs(out, exist_ok=True)
    trace = []

    def poll(seconds, hz=5.0, tag=''):
        end = time.monotonic() + seconds
        while time.monotonic() < end:
            t = time.monotonic()
            try:
                s = get(f'{base}/status?t={key}')
                row = s.get('row') or {}
                trace.append({'t': t, 'tag': tag, 'phase': s.get('phase'), 'actuator': s.get('actuator'), 'real': (s.get('run') or {}).get('real'),
                              'pan_cmd': row.get('pan_command'), 'tilt_cmd': row.get('tilt_command'), 'state': row.get('state'),
                              'link_ok': s.get('link_ok'), 'estop': s.get('estop'), 'server_time': s.get('server_time')})
            except Exception as e:
                trace.append({'t': t, 'tag': tag, 'error': str(e)})
            time.sleep(max(0.0, 1.0 / hz - (time.monotonic() - t)))

    def act(a):
        trace.append({'t': time.monotonic(), 'action': a, 'reply': post(f'{base}/action?t={key}', a)})
        return trace[-1]['t']

    get(f'{base}/health')
    poll(5, tag='preview')
    t_track = act('TRACK'); poll(10, tag='tracking')
    t_gap = time.monotonic(); time.sleep(5.0)                    # the page "closes": no polling
    poll(3, tag='after_gap')
    t_track2 = act('TRACK'); poll(5, tag='tracking2')
    t_estop = act('ESTOP'); poll(4, tag='estop')
    json.dump(trace, open(os.path.join(out, 't2_trace.json'), 'w'), indent=0)

    ok = [r for r in trace if 'phase' in r]
    seg = lambda tag: [r for r in ok if r['tag'] == tag]
    const = lambda rs, tol=0.0: len({(round(r['pan_cmd'] or 0, 3), round(r['tilt_cmd'] or 0, 3)) for r in rs}) <= 1 if tol == 0 else \
        max(abs((r['pan_cmd'] or 0) - (rs[0]['pan_cmd'] or 0)) + abs((r['tilt_cmd'] or 0) - (rs[0]['tilt_cmd'] or 0)) for r in rs) <= tol
    first = lambda tag, phase, after: next((r['t'] - after for r in ok if r['tag'] in tag and r['phase'] == phase and r['t'] >= after), None)
    before_gap = [r for r in seg('tracking') if r['t'] <= t_gap][-1:]
    after_gap = seg('after_gap')[:1]
    est = [r for r in seg('estop') if r['t'] >= t_estop]
    est_settled = [r for r in est if r['t'] >= t_estop + 1.0]
    c = {
        'W0_real_esp32': bool(ok) and all(r['actuator'] == 'REAL_ESP32' and r['real'] for r in ok),
        'W1_no_motion_in_preview': bool(seg('preview')) and const(seg('preview')),
        'W2_tracking_within_1s': (first(('tracking',), 'TRACKING', t_track) or 99) <= 1.0,
        'W3_page_loss_hold': bool(after_gap) and after_gap[0]['phase'] == 'HOLDING' and bool(before_gap) and const(before_gap + after_gap, tol=0.5),
        'W4_estop_within_1s_then_constant': (first(('estop',), 'ESTOP', t_estop) or 99) <= 1.0 and bool(est_settled) and const(est_settled),
    }
    level = 'HARDWARE' if c['W0_real_esp32'] else 'MOCK (W0 failed: not a real ESP32; this is not hardware evidence)'
    res = {'test': 'T2 web gimbal', 'evidence_level': level, 'criteria': c, 'polls': len(ok), 'errors': sum('error' in r for r in trace),
           'verdict': ('PASS' if all(c.values()) else 'FAIL') if c['W0_real_esp32'] else ('MOCK_PASS' if all(v for k, v in c.items() if k != 'W0_real_esp32') else 'MOCK_FAIL')}
    json.dump(res, open(os.path.join(out, 't2_result.json'), 'w'), indent=1)
    return res


if __name__ == '__main__':
    a = sys.argv[1:]
    if not a or a[0] == 'procedure':
        print(__doc__)
    else:
        g = lambda k: a[a.index(k) + 1]
        print(json.dumps(run(g('--url').rstrip('/'), g('--key'), g('--out')), indent=1))

"""Final-gimbal calibration tools against the compiled Codex core (port 'mock') and a simulated laser dot whose camera
follows the commanded angle through a known backlash b: repeat must recover b, deadzone must separate the dead band
from the reversal loss, the step test must refuse a 90-degree-rotated camera, and mock output is never 'MEASURED'.
    .venv/bin/python tests/test_final_gimbal_tools.py
"""
import builtins, json, os, sys
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import config, servo_setup
from calibration.procedure import step_test
from serial_protocol.actuators import CodexActuator

B, PPD = 0.5, 18.3           # simulated backlash (deg) and px/deg


def fake_dot(act):
    phys = [0.0, 0.0]
    goto = act.goto

    def follow(*a, **kw):    # the camera follows every commanded move through a backlash element of width B
        r = goto(*a, **kw)
        for k in (0, 1):
            c = act.last_reply['commanded_cd'][k] / 100
            phys[k] = c - B / 2 if c - phys[k] > B / 2 else c + B / 2 if phys[k] - c > B / 2 else phys[k]
        return r
    act.goto = follow

    def still(n=15):
        return [640 - phys[0] * PPD, 360 + phys[1] * PPD], [0.0, 0.0]
    return lambda cfg, camera: (type('C', (), {'close': lambda s: None})(), (PPD, PPD), still, 'TEST')


def main():
    sleep, ask_input = servo_setup.time.sleep, builtins.input   # servo_setup.time IS the global time module: restore both
    try:
        _main()
    finally:
        servo_setup.time.sleep, builtins.input = sleep, ask_input


def _main():
    cfg = config.load()
    act = CodexActuator('mock', cfg)
    servo_setup._dot = fake_dot(act)
    servo_setup.time.sleep = lambda s: None
    try:
        servo_setup.repeat(act, cfg, 'x', ['PAN'], [2.0], 3)
        r = json.loads((config.HERE / 'repeatability.json').read_text())
        assert r['label'].startswith('MOCK'), r['label']
        res = r['results']['PAN']['2']
        assert abs(res['backlash_deg'] - B) < 0.02 and res['all']['std_deg'] < 0.3 and res['after_positive']['std_deg'] < 1e-9, res
        servo_setup.deadzone(act, cfg, 'x', ['TILT'], reps=1)
        d = json.loads((config.HERE / 'deadzone.json').read_text())['results']['TILT']
        assert d['+same_direction']['median_deg'] == 0.1 and d['+after_reversal']['median_deg'] == 0.75, d
    finally:
        act.close()
        for f in ('repeatability.json', 'deadzone.json'):
            (config.HERE / f).unlink(missing_ok=True)
    # orientation guard: a camera rotated 90 deg moves the dot along the OTHER image axis
    pos = {'p': (0.0, 0.0)}
    rotated = lambda: (640.0, 360.0 - pos['p'][0] * PPD)
    r = step_test(rotated, lambda t: pos.update(p=t), lambda s: None, 'pan')
    assert not r['ok'] and r['reason'].startswith('CROSS_AXIS_DOMINANT'), r
    upright = lambda: (640.0 - pos['p'][0] * PPD, 360.0)
    r = step_test(upright, lambda t: pos.update(p=t), lambda s: None, 'pan')
    assert r['ok'] and r['sign_ok'] and abs(r['px_per_deg'] - PPD) < 1e-6, r
    # operator-confirmed limit finder: contact reported at +17 and -12 deg -> production -9.0 / +14.0 (rule: max(3, 10 %))
    act = CodexActuator('mock', cfg)
    builtins.input = lambda prompt='': 'WRITE' if 'type WRITE' in prompt else 'n'
    contact = {17.0: 'c', -12.0: 'c'}
    seen = []

    def ask(prompt):
        if 'Widen' in prompt:
            return 'y'
        if 'Save' in prompt:
            return 'n'
        at = float(prompt.split(' at ')[1].split(' deg')[0])
        seen.append(at)
        return contact.get(at, '')
    try:
        rec = servo_setup.limit_find(act, 'PAN', 1.0, 5.0, ask=ask)
        assert rec['production_limits_deg'] == [-9.0, 14.0], rec
        assert max(seen) == 17.0 and min(seen) == -12.0 and act.cal[0][2:4] == [-900, 1400], (seen, act.cal)
        assert act.cal[0][4] == 500 and rec['label'].startswith('MOCK'), act.cal
    finally:
        act.close()
        (config.HERE / 'limit_find_pan.json').unlink(missing_ok=True)
    print('test_final_gimbal_tools: 5/5 PASS (repeat backlash, deadzone split, mock label, orientation guard, limit finder)')


def test_async_mover_sends_only_while_armed():
    """AsyncMover (codex mock core): a MOVE lands while armed; after hold() a pending MOVE is dropped, never re-arming."""
    import time as _t
    import config
    from serial_protocol.actuators import AsyncMover, CodexActuator
    act = CodexActuator('mock', config.load())
    m = AsyncMover(act)
    try:
        act.arm()
        m.submit(2.0, -1.0)
        for _ in range(100):
            r = m.take()
            if r is not None:
                break
            _t.sleep(0.01)
        assert isinstance(r, tuple) and act.last_reply['target_cd'] == [200, -100]
        act.hold()
        m.submit(5.0, 5.0)
        _t.sleep(0.2)
        assert m.take() is None and not act.armed and act.last_reply['cmd'] == 'STOP'
    finally:
        m.close(); act.close()


def test_main():
    main()


if __name__ == '__main__':
    main()
    test_async_mover_sends_only_while_armed()

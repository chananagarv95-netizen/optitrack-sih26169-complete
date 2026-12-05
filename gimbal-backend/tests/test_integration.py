"""Integration: Claude tracker <-> Codex ESP32 protocol, against the UNMODIFIED Codex firmware core compiled on the
host (simulation/fw_harness.cpp on a simulated clock, or on the wall clock for the live mock).
Hardware is not involved: these tests verify software behaviour only."""
import hashlib
import math
import time

import numpy as np
import pytest

import config
from pipeline import TrackingPipeline
from serial_protocol.actuators import CodexActuator, codex_root, open_actuator
from serial_protocol.link import LinkError
from simulation import sim

STATE = {0: 'DISABLED', 1: 'ENABLED', 2: 'STOPPED', 3: 'TIMED_OUT', 4: 'ESTOP', 5: 'FAULT'}   # sih::State order


def cfg():
    return sim.sim_config()


@pytest.fixture
def fw():
    clock = sim.SimClock()
    a = open_actuator('codex', 'sim', cfg(), clock=clock)
    yield a, clock
    a.close(hold=False)


def q(a):
    s = a.query()
    return {'state': STATE[s[0]], 'pwm': bool(s[1]), 'cmd_cd': (s[2], s[3]), 'pulse': (s[4], s[5])}


def raw_reply(a, data):
    """Write raw bytes and decode the firmware's reply (for malformed-frame tests)."""
    a.transport.write(data)
    return a.proto_mod.decode_response(a.transport.readline(time.monotonic() + 1))


# ---------------------------------------------------------------- firmware identity
def test_firmware_core_matches_codex_recorded_source():
    rec = (codex_root(config.load()) / 'validation' / 'source-sha256.txt').read_text()
    for name in ('ControlCore.cpp', 'ControlCore.h'):
        p = codex_root(config.load()) / 'firmware' / 'OpticalTracker' / name
        assert hashlib.sha256(p.read_bytes()).hexdigest() in rec, f'{name} differs from the Codex validated source'


# ---------------------------------------------------------------- startup
def test_boot_is_disabled_and_start_homes_then_holds():
    clock = sim.SimClock()
    a = open_actuator('codex', 'sim', cfg(), clock=clock)
    assert q(a) == {'state': 'DISABLED', 'pwm': False, 'cmd_cd': (0, 0), 'pulse': (0, 0)}
    pipe = TrackingPipeline(cfg(), a, (sim.W, sim.H), clock=clock, sleep=lambda s: setattr(clock, 't', clock.t + s))
    pipe.start(home=True)
    s = q(a)
    assert s['state'] == 'STOPPED' and s['pwm'] and s['cmd_cd'] == (0, 0) and s['pulse'] == (1500, 1500)
    assert pipe.fw_info['limits_deg'] == ((-10.0, 10.0), (-10.0, 10.0))     # firmware defaults adopted, not widened
    assert pipe.map.pan.max_deg <= 10.0 and pipe.control['max_rate_deg_s'] <= 10.0
    a.close(hold=False)


# ---------------------------------------------------------------- python -> protocol
def test_move_goes_on_wire_as_centidegrees_and_slews(fw):
    a, clock = fw
    a.arm()
    a.move(2.5, -1.25)
    st = a.status()
    assert st['target_cd'] == [250, -125] and st['state'] == 'ENABLED'
    clock.t = 0.1
    s = q(a)
    assert s['cmd_cd'] == (100, -100)                    # 10 deg/s default slew: 1 deg after 0.1 s
    assert s['pulse'] == (1510, 1490)                    # nominal 10 us/deg around 1500 us


def test_direction_mapping_is_owned_by_firmware(fw):
    a, clock = fw
    a.hello()
    a.calibrate_axis('PAN', 1500, 1000, -1000, 1000, 1000, -1)   # reversed pan servo
    a.arm()
    a.move(5.0, 5.0)
    clock.t = 0.45                                      # inside the 500 ms lease, 10 deg/s slew -> 4.5 deg
    s = q(a)
    assert s['cmd_cd'] == (450, 450)                     # logical angles identical for the tracker
    assert s['pulse'][0] == 1455 and s['pulse'][1] == 1545   # electrical direction flipped only on pan


# ---------------------------------------------------------------- malformed packets
@pytest.mark.parametrize('data,err', [
    (b'@1,0,1,HELLO*0000\n', 'CRC'),
    (b'@1,0,1,HELLO\n', 'FRAMING'),
    (b'@1,0,1,MOVE,1.5,0*ABCD\n', None),                  # float argument: CRC or NUMBER, never motion
])
def test_malformed_frames_never_move(fw, data, err):
    a, clock = fw
    a.arm()
    a.move(1.0, 1.0)
    before = a.status()['target_cd']
    r = raw_reply(a, data)
    assert r['ok'] is False and (err is None or r['error'] == err)
    assert a.status()['target_cd'] == before


def test_valid_frame_with_bad_arguments_is_rejected(fw):
    a, clock = fw
    a.arm()
    for args in (('MOVE', 5000, 0), ('MOVE', 0), ('PAN',)):
        with pytest.raises(LinkError):
            a._call(a.link.command, *args)
    assert a.status()['target_cd'] == [0, 0]


# ---------------------------------------------------------------- limits
def test_pipeline_never_exceeds_firmware_limits():
    clock = sim.SimClock()
    a = open_actuator('codex', 'sim', cfg(), clock=clock)
    pipe = TrackingPipeline(cfg(), a, (sim.W, sim.H), clock=clock, sleep=lambda s: setattr(clock, 't', clock.t + s))
    pipe.start(home=False)
    pipe.trk.update(0.0, (40.0, -40.0), 0.9)             # a target far outside the firmware window
    pipe.trk.update(0.03, (40.0, -40.0), 0.9)
    assert pipe.trk.state == 'TRACK'
    rend = sim.Renderer(0)
    for k in range(60):
        clock.t = 0.05 + k / 30
        pipe.trk.update(clock.t - 0.02, (40.0, -40.0), 0.9)
        row = pipe.process(k, rend.render(None), clock.t)
        assert row.state != 'SAFE_STOP', row.note
    st = a.status()
    assert st['error'] == '' and -1000 <= st['target_cd'][0] <= 1000 and -1000 <= st['target_cd'][1] <= 1000
    assert abs(st['target_cd'][0]) >= 990                  # pushed to the limit, not beyond
    a.close(hold=False)


# ---------------------------------------------------------------- timeout / stop / estop / cable
def test_timeout_freezes_and_keeps_pwm(fw):
    a, clock = fw
    a.arm()
    a.move(8.0, 0.0)
    clock.t = 0.3
    mid = q(a)['cmd_cd']
    clock.t = 0.8                                       # > 500 ms lease without a fresh command
    s = q(a)
    assert s['state'] == 'TIMED_OUT' and s['pwm']       # holds, does not drop the payload
    clock.t = 3.0
    assert q(a)['cmd_cd'] == s['cmd_cd'] and mid[0] < s['cmd_cd'][0] < 800   # frozen, never reached 8 deg


def test_stop_holds_and_rearm_continues_without_jump(fw):
    a, clock = fw
    a.arm()
    a.move(5.0, 0.0)
    clock.t = 0.2
    held = a.hold()
    s = q(a)
    assert s['state'] == 'STOPPED' and s['pwm'] and abs(held[0] - 2.0) < 0.2
    with pytest.raises(LinkError):
        a.move(0.0, 0.0)                                # no motion without an explicit re-arm
    clock.t = 5.0
    a.arm()
    assert a._deg(a.last_reply) == held                  # ENABLE continues from the held angle
    a.move(held[0], 0.0)
    clock.t = 5.5
    assert q(a)['cmd_cd'][0] == round(held[0] * 100)


def test_estop_removes_pwm_and_blocks_rearm(fw):
    a, clock = fw
    a.arm()
    a.estop()
    s = q(a)
    assert s['state'] == 'ESTOP' and not s['pwm']
    with pytest.raises(LinkError):
        a.arm()


def test_cable_pull_gives_safe_stop_and_firmware_holds():
    clock = sim.SimClock()
    a = open_actuator('codex', 'sim', cfg(), clock=clock)
    pipe = TrackingPipeline(cfg(), a, (sim.W, sim.H), clock=clock, sleep=lambda s: setattr(clock, 't', clock.t + s))
    pipe.start(home=False)
    rend = sim.Renderer(1)
    states = []
    for k in range(40):
        clock.t = k / 30
        if k == 20:
            a.transport.cut()                           # USB unplugged
        states.append(pipe.process(k, rend.render([(330.0, 175.0)]), clock.t).state)
    assert states[-1] == 'SAFE_STOP' and 'TRACK' in states
    a.transport.dead = False                            # observe the firmware side (the host can no longer write)
    clock.t = 3.0
    s = q(a)
    assert s['state'] == 'TIMED_OUT' and s['pwm']       # watchdog froze it; no uncontrolled movement
    a.close(hold=False)


# ---------------------------------------------------------------- closed loop on the firmware core (simulated clock)
@pytest.fixture(scope='module')
def codex_results():
    return {n: sim.metrics(*sim.run(s, protocol='codex')) for n, s in ((s.name, s) for s in sim.scenarios())}


@pytest.mark.parametrize('name,rms', [('stationary', 0.6), ('slow', 2.0), ('occlusion', 2.0), ('false_candidates', 2.0)])
def test_codex_closed_loop_tracks_slow_targets(codex_results, name, rms):
    m = codex_results[name]
    assert m['wrong_target_lock_frames'] == 0 and m['tracking_continuity_pct'] >= 99 and not m['safe_stop']
    assert m['pointing_error_deg_settled']['rms'] < rms


def test_codex_closed_loop_loss_holds_then_recovers(codex_results):
    m = codex_results['loss_recovery']
    states = [s for _, s in m['state_transitions']]
    assert 'LOST' in states and 'SEARCH' in states and states[-1] == 'TRACK' and not m['safe_stop']


def test_codex_fast_target_exceeds_firmware_slew_but_stays_safe(codex_results):
    """78 deg/s target vs the firmware's 30 deg/s slew ceiling: it lags (documented limit) but never faults/false-locks."""
    m = codex_results['fast']
    assert m['wrong_target_lock_frames'] == 0 and not m['safe_stop']
    assert m['pointing_error_deg_settled']['rms'] > 5     # the limitation is real and visible, not hidden


# ---------------------------------------------------------------- live mock, wall clock (the demo's --mode mock path)
def test_mock_end_to_end_realtime():
    c = cfg()
    a = CodexActuator('mock', c)
    pipe = TrackingPipeline(c, a, (sim.W, sim.H))
    pipe.start(home=True)
    rend = sim.Renderer(3)
    rows = []
    t_end = time.monotonic() + 2.5
    k = 0
    while time.monotonic() < t_end:
        rows.append(pipe.process(k, rend.render([(390.0, 150.0)]), time.monotonic()))   # stationary dot off-centre
        k += 1
        time.sleep(1 / 30)
    pipe.shutdown()
    assert any(r.event == 'ARM' for r in rows) and rows[-1].state == 'TRACK' and all(r.link_ok for r in rows)
    sent = [r for r in rows if not math.isnan(r.serial_rtt_ms)]
    assert len(sent) >= 15 and np.nanmax([r.serial_rtt_ms for r in sent]) < 400
    assert rows[-1].fw_pan_deg > 1.0                      # the firmware actually moved toward the dot (commanded)


# ---------------------------------------------------------------- bench tools (subprocess, firmware mock)
ROOT = __import__('pathlib').Path(__file__).resolve().parents[1]


def run_tool(args, stdin=''):
    import subprocess, sys
    return subprocess.run([sys.executable, *args], cwd=ROOT, input=stdin, capture_output=True, text=True, timeout=120)


def test_direction_test_tool_on_mock(tmp_path):
    out = tmp_path / 'dir.json'
    r = run_tool(['direction_test.py', '--port', 'mock', '--assume-yes', '--out', str(out)])
    assert r.returncode == 0, r.stderr
    res = __import__('json').loads(out.read_text())['results']
    assert res['PAN']['positive_correct'] and res['TILT']['negative_correct'] and 'HOLDING' in r.stdout


def test_servo_setup_show_and_jog_write_on_mock():
    r = run_tool(['servo_setup.py', '--port', 'mock', 'show'])
    assert r.returncode == 0 and 'limits -10.00..+10.00 deg' in r.stdout
    r = run_tool(['servo_setup.py', '--port', 'mock', 'jog'], stdin='+\n+\nneutral\nwrite\nWRITE\nn\n')
    assert r.returncode == 0 and 'CAL PAN 1520 1000 -1200 800 1000 1' in r.stdout and 'neutral 1520 us' in r.stdout


def test_servo_setup_refuses_write_without_confirmation():
    r = run_tool(['servo_setup.py', '--port', 'mock', 'jog'], stdin='+\nneutral\nwrite\nno\nquit\n')
    assert r.returncode == 0 and 'source VOLATILE' not in r.stdout and 'neutral 1510 us' not in r.stdout


def test_demo_refuses_real_mode_without_port():
    r = run_tool(['demo.py', '--mode', 'real', '--no-display', '--duration', '1'])
    assert r.returncode != 0 and 'Nothing was moved' in (r.stdout + r.stderr)

"""Cardboard backup gimbal adapter against a fake board that replays the replies MEASURED on the real ESP32
(docs/real-camera-test/esp32_cardboard_semantics_test.txt). No hardware."""
import re
import time

import pytest

import config
from serial_protocol.cardboard import CardboardActuator
from serial_protocol.link import LinkError
from serial_protocol.tap import WireTap

STATUS = """----------- STATUS -----------
PAN: {p}
TILT: {t}
ENABLED: {en}
ESTOP: {es}
PAN LIMIT: 70 .. 110
TILT LIMIT: 70 .. 110
PAN SERVO: ATTACHED
TILT SERVO: ATTACHED
------------------------------
"""


class FakeBoard:
    """Line protocol of 'SIH OPTITRACK - CARDBOARD GIMBAL TEST' as observed."""
    def __init__(self, enabled=True, estop=False, silent=False):
        self.p, self.t, self.en, self.es, self.silent = 90, 90, enabled, estop, silent
        self.out, self.sent = bytearray(), []

    def write(self, data):
        cmd = data.decode().strip()
        self.sent.append(cmd)
        if self.silent:
            return
        if cmd == 'STATUS':
            r = STATUS.format(p=self.p, t=self.t, en='YES' if self.en else 'NO', es='YES' if self.es else 'NO')
        elif m := re.fullmatch(r'BOTH (\d+) (\d+)', cmd):
            self.p, self.t = int(m.group(1)), int(m.group(2))
            r = f'PAN={self.p} TILT={self.t}\n'
        elif cmd == 'STOP':
            r = 'STOP: HOLDING CURRENT POSITION\n'
        elif cmd == 'ENABLE':
            self.en = True; r = 'ENABLED\n'
        elif cmd == 'HOME':
            self.p = self.t = 90; r = 'HOME\n'
        elif cmd == 'ESTOP':
            self.es = True; r = 'ESTOP\n'
        else:
            r = f'ERR: UNKNOWN COMMAND: {cmd}\n'
        self.out.extend(r.encode())

    def readline(self, deadline):
        i = self.out.find(b'\n')
        if i < 0:
            if time.monotonic() >= deadline:
                raise TimeoutError('timed out')
            time.sleep(min(0.01, max(0, deadline - time.monotonic())))
            return self.readline(deadline)
        line = bytes(self.out[:i + 1]); del self.out[:i + 1]
        return line

    def close(self):
        pass


def act(pan_sign=1, **rig):
    """Mapping mechanics with both signs +1; the rig's MEASURED pan sign (-1, config default) is checked separately.
    rig: pan_gain / tilt_gain / *_backlash_deg overrides; anything else goes to the FakeBoard."""
    over = {k: rig.pop(k) for k in list(rig) if k.endswith(('_gain', '_backlash_deg'))}
    kw = rig
    cfg = config.with_overrides(config.load(use_calibration=False), {'serial': {'cardboard': {'pan_sign': pan_sign, **over}}})
    board = FakeBoard(**kw)
    return CardboardActuator('/dev/fake', cfg, transport=board), board


def test_default_config_carries_the_measured_reversed_pan():
    assert config.load(use_calibration=False)['serial']['cardboard']['pan_sign'] == -1
    a, b = act(pan_sign=-1)
    a.arm()
    assert a.move(3, 2) == (3, 2) and b.sent[-1] == 'BOTH 87 92', 'logical +pan -> servo below 90 on this rig'
    assert a.limits_deg == ((-20, 20), (-20, 20))


def test_arm_reads_status_limits_and_state():
    a, b = act(enabled=False)
    info = a.arm()
    assert info['limits_deg'] == ((-20, 20), (-20, 20)) and a.armed and 'ENABLE' in b.sent
    assert a.hello()['firmware'].startswith('SIH OPTITRACK - CARDBOARD')


def test_move_is_whole_degrees_clamped_to_firmware_limits():
    a, b = act()
    a.arm()
    assert a.move(2.4, -1.6) == (2, -2) and b.sent[-1] == 'BOTH 92 88'
    assert a.move(35.0, -99.0) == (20, -20) and b.sent[-1] == 'BOTH 110 70', 'never beyond the firmware window'
    with pytest.raises(LinkError):
        a.move(float('nan'), 0.0)


def test_hold_is_stop_not_power_off_and_disarms():
    a, b = act()
    a.arm(); a.move(3, 0)
    assert a.hold() == (3, 0) and b.sent[-1] == 'STOP' and not a.armed
    with pytest.raises(LinkError):
        a.move(1, 1)                                      # re-arm required, as with the Codex firmware


def test_estop_latched_refuses_to_arm_and_errors_raise():
    a, _ = act(estop=True)
    with pytest.raises(LinkError, match='ESTOP'):
        a.arm()
    a, b = act()
    with pytest.raises(LinkError, match='UNKNOWN'):
        a._call('BOGUS', r'OK')


def test_silent_board_is_a_link_failure():
    a, _ = act(silent=True)
    with pytest.raises(LinkError):
        a.status()
    assert a.failures == 1


def test_wire_tap_counts_cardboard_moves(tmp_path):
    a, _ = act()
    tap = WireTap.install(a, tmp_path / 'wire.log')
    a.arm(); a.move(1, 1); a.move(2, 1); a.hold()
    s = tap.summary()
    assert s['moves'] == 2 and s['last_move_servo_deg'] == (92, 91) and s['by_command']['STOP'] == 1
    assert '> BOTH 92 91' in (tmp_path / 'wire.log').read_text()


def test_goto_and_home_step_at_the_host_rate_never_one_jump():
    a, b = act()
    a.arm()
    a.goto(0, -20, sleep=lambda s: None)                  # 20 deg: the jump that dropped the USB link once
    tilts = [int(c.split()[2]) for c in b.sent if c.startswith('BOTH')]
    assert tilts[-1] == 70 and len(tilts) > 3 and all(abs(x - y) <= 3 for x, y in zip([90] + tilts, tilts)), tilts
    assert b.sent[-1] == 'STOP'
    n = len(b.sent)
    a.home_blocking(sleep=lambda s: None)
    back = [c for c in b.sent[n:] if c.startswith('BOTH')]
    assert back[-1] == 'BOTH 90 90' and len(back) > 3 and 'HOME' not in b.sent, 'never the firmware HOME (it jumps)'
    a.goto(99, 0, sleep=lambda s: None)                   # beyond the window: clamped, and it terminates
    assert b.sent[-2] == 'BOTH 110 90'


def test_gain_compensation_makes_a_logical_degree_a_real_degree():
    a, b = act(tilt_gain=0.88)                             # MEASURED: 0.88 phone degrees per tilt servo degree
    a.arm()
    got = a.move(0, 8.8)
    assert b.sent[-1] == 'BOTH 90 100' and got[1] == pytest.approx(8.8), 'servo 10 deg -> real 8.8 deg'


def test_backlash_compensation_takes_up_the_slack_only_on_real_reversals():
    a, b = act(tilt_backlash_deg=1.5)
    a.arm()
    a.move(0, 0); a.move(0, 5)
    assert b.sent[-1] == 'BOTH 90 96', 'moving up: command +b/2 beyond the target'
    a.move(0, 4.9)
    assert b.sent[-1] == 'BOTH 90 96', 'settling 0.1 deg back is not a reversal (hysteresis)'
    got = a.move(0, 3)
    assert b.sent[-1] == 'BOTH 90 92' and got[1] == pytest.approx(2.75), 'reversal: -b/2, and the real angle is reported'
    assert a.limits_deg[1][0] < -19 and a.limits_deg[1][1] > 19

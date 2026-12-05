"""Serial protocol, firmware emulator safety behaviour and link failure handling."""
import pytest

from serial_protocol.link import FirmwareEmulator, MockLink, LinkError
from serial_protocol.protocol import encode, parse, crc8, ProtocolError


class Clock:
    t = 0.0
    def __call__(self):
        return self.t


def test_crc8_known_value():
    assert crc8(b'123456789') == 0xF4                    # CRC-8/SMBUS check value (poly 0x07, init 0)


def test_encode_parse_round_trip():
    f = parse(encode(42, 'P', 1500, 1320))
    assert (f.seq, f.cmd, f.args) == (42, 'P', (1500, 1320))
    f = parse(encode(7, 'N', 'CRC'), 'to_host')
    assert f.args == ('CRC',)


@pytest.mark.parametrize('line,code', [
    (b'$1,P,1500,1500*00\n', 'CRC'),                     # wrong checksum
    (b'1,P,1500,1500*00\n', 'FORMAT'),                   # no start byte
    (b'$1,P,1500,1500*zz\n', 'FORMAT'),                  # bad checksum digits
    (b'$1,P,1500,1500\n', 'FORMAT'),                     # no checksum
    (b'$' + b'1' * 70 + b'*00\n', 'LEN'),                # overlong
    (b'$\xff\xfe*00\n', 'FORMAT'),                       # binary garbage
])
def test_malformed_frames_rejected(line, code):
    with pytest.raises(ProtocolError) as e:
        parse(line)
    assert e.value.code == code


def frame(payload):
    return f'${payload}*{crc8(payload.encode()):02X}\n'.encode()


@pytest.mark.parametrize('payload,code', [
    ('1,Z', 'CMD'), ('1,P,1500', 'ARGS'), ('1,P,1500,1500,1500', 'ARGS'), ('1,P,A,1500', 'ARGS'),
    ('1,P,3000,1500', 'RANGE'), ('1,P,-1500,1500', 'RANGE'), ('1,P,1500,499', 'RANGE'),
    ('1,C,2,1000,2000,1500,2000', 'RANGE'), ('1,C,0,2000,1000,1500,2000', 'RANGE'), ('1,C,0,1000,2000,1500,50', 'RANGE'),
    ('01,P,1500,1500', 'FORMAT'), ('70000,S', 'FORMAT'), ('1,p,1500,1500', 'FORMAT'), ('1,P,,1500', 'FORMAT'),
    ('1,P,1500,1500,', 'FORMAT'), ('1,P,15.5,1500', 'FORMAT'),
])
def test_semantically_invalid_commands_rejected(payload, code):
    with pytest.raises(ProtocolError) as e:
        parse(frame(payload))
    assert e.value.code == code


def test_emulator_starts_disabled_and_refuses_motion():
    fw = FirmwareEmulator(Clock())
    r = parse(fw.handle_line(encode(1, 'P', 1600, 1600))[0], 'to_host')
    assert r.cmd == 'N' and r.args == ('STATE',)
    assert fw.output_us() is None


def test_limits_clamp_and_slew_rate():
    c = Clock()
    fw = FirmwareEmulator(c)
    fw.handle_line(encode(1, 'E'))
    r = parse(fw.handle_line(encode(2, 'P', 2500, 500))[0], 'to_host')
    assert r.args == ('P', 2000, 1167)                   # clamped to configured limits
    c.t = 0.1
    pan, tilt = fw.output_us()
    assert pan <= 1500 + 2200 * 0.1 + 1e-6 and tilt >= 1500 - 2200 * 0.1 - 1e-6      # slewed, not jumped


def test_watchdog_holds_when_host_goes_silent():
    c = Clock()
    fw = FirmwareEmulator(c)
    fw.handle_line(encode(0, 'C', 0, 1000, 2000, 1500, 500))   # slow slew: 500 us needs 1 s
    fw.handle_line(encode(1, 'E'))
    fw.handle_line(encode(2, 'P', 2000, 1500))
    c.t = 0.4                                            # > 300 ms with no command
    held = fw.output_us()
    c.t = 2.0
    assert fw.output_us() == held and held[0] < 2000 and fw.wd


def test_estop_latches_until_reset():
    fw = FirmwareEmulator(Clock())
    fw.handle_line(encode(1, 'E'))
    fw.handle_line(encode(2, 'X'))
    assert fw.output_us() is None
    assert parse(fw.handle_line(encode(3, 'E'))[0], 'to_host').args == ('ESTOP',)
    fw.handle_line(encode(4, 'R'))
    assert parse(fw.handle_line(encode(5, 'E'))[0], 'to_host').cmd == 'A'


def test_calibration_only_while_disabled():
    fw = FirmwareEmulator(Clock())
    fw.handle_line(encode(1, 'E'))
    assert parse(fw.handle_line(encode(2, 'C', 0, 900, 2100, 1500, 2000))[0], 'to_host').args == ('STATE',)
    fw.handle_line(encode(3, 'D'))
    assert parse(fw.handle_line(encode(4, 'C', 0, 900, 2100, 1500, 2000))[0], 'to_host').cmd == 'A'


def test_bad_frame_never_changes_state():
    fw = FirmwareEmulator(Clock())
    fw.handle_line(encode(1, 'E'))
    before = (list(fw.tgt), fw.enabled)
    for junk in (b'$1,P,2000,2000*00\n', b'garbage\n', b'$9,P,9999,9999*' + b'%02X\n' % crc8(b'9,P,9999,9999')):
        assert parse(fw.handle_line(junk)[0], 'to_host').cmd == 'N'
    assert (list(fw.tgt), fw.enabled) == before


def test_link_status_and_timeout():
    link = MockLink(clock=Clock())
    link.enable()
    link.position(1600, 1400)
    s = link.status()
    assert s['state'] == 1 and s['pan_target_us'] == 1600
    link.fail_after = link.sent                          # cable pulled: nothing reaches the firmware
    with pytest.raises(LinkError):
        link.position(1700, 1400)
    assert link.failures == 1


def test_pulse_outside_absolute_window_is_never_sent():
    link = MockLink(clock=Clock())
    n = link.sent
    with pytest.raises(LinkError):
        link.position(3000, 1500)
    assert link.sent == n

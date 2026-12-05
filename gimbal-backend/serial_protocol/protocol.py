"""Laptop <-> ESP32 serial protocol, version 1 (see serial_protocol/README.md for the full specification).

Frame:   $<payload>*<CRC>\\n
payload: <seq>,<CMD>[,<int>...]      seq 0..65535, CMD one uppercase letter, up to 9 signed integer args
CRC:     CRC-8 (poly 0x07, init 0x00, no reflection) of the payload bytes, 2 uppercase hex digits
Max line length 64 bytes excluding '\\n'. Anything else is rejected without side effects.

The firmware (firmware/esp32_pan_tilt/protocol.h) implements the same rules; tests/test_firmware_parser.py
compiles that header on the host and checks both agree on valid and malformed frames.
"""
import re
from dataclasses import dataclass

PROTOCOL_VERSION = 1
MAX_LINE = 64
MAX_ARGS = 9
PULSE_ABS_MIN, PULSE_ABS_MAX = 500, 2500          # absolute servo pulse window; configured limits sit inside

# host -> ESP32 commands and their argument counts
COMMANDS = {'P': 2, 'S': 0, 'H': 0, 'E': 0, 'D': 0, 'X': 0, 'R': 0, 'Q': 0, 'C': 5, 'W': 0, 'V': 0}
# ESP32 -> host replies: A (ack), N (nak), T (status), V (version) -- variable length
REPLIES = {'A', 'N', 'T', 'V'}
NAK_CODES = ('CRC', 'FORMAT', 'LEN', 'CMD', 'ARGS', 'RANGE', 'STATE', 'ESTOP')

_PAYLOAD = re.compile(r'^(0|[1-9][0-9]{0,4}),([A-Z])((?:,(?:-?[0-9]{1,5}|[A-Z]{1,6}))*)$')


class ProtocolError(ValueError):
    def __init__(self, code, detail=''):
        super().__init__(f'{code}: {detail}' if detail else code)
        self.code = code


@dataclass
class Frame:
    seq: int
    cmd: str
    args: tuple


def crc8(data: bytes) -> int:
    crc = 0
    for b in data:
        crc ^= b
        for _ in range(8):
            crc = ((crc << 1) ^ 0x07) & 0xFF if crc & 0x80 else (crc << 1) & 0xFF
    return crc


def encode(seq, cmd, *args):
    payload = ','.join([str(int(seq) & 0xFFFF), cmd] + [str(a) if isinstance(a, str) else str(int(a)) for a in args])
    line = f'${payload}*{crc8(payload.encode()):02X}\n'
    if len(line) - 1 > MAX_LINE:
        raise ProtocolError('LEN', line)
    return line.encode('ascii')


def parse(line, direction='to_device'):
    """Parse one line (bytes or str, with or without the trailing newline). Raises ProtocolError.
    direction='to_device' validates host commands and their argument counts/ranges; 'to_host' validates replies."""
    if isinstance(line, bytes):
        try:
            line = line.decode('ascii')
        except UnicodeDecodeError:
            raise ProtocolError('FORMAT', 'non-ascii')
    line = line.rstrip('\r\n')
    if len(line) > MAX_LINE:
        raise ProtocolError('LEN')
    if len(line) < 6 or line[0] != '$' or line[-3] != '*':
        raise ProtocolError('FORMAT')
    payload, crc_txt = line[1:-3], line[-2:]
    if not re.fullmatch(r'[0-9A-F]{2}', crc_txt):
        raise ProtocolError('FORMAT', 'crc digits')
    if crc8(payload.encode()) != int(crc_txt, 16):
        raise ProtocolError('CRC')
    m = _PAYLOAD.match(payload)
    if not m:
        raise ProtocolError('FORMAT', payload)
    seq, cmd = int(m.group(1)), m.group(2)
    if seq > 65535:
        raise ProtocolError('FORMAT', 'seq')
    raw = [a for a in m.group(3).split(',') if a]
    if len(raw) > MAX_ARGS:
        raise ProtocolError('ARGS')
    if direction == 'to_device':
        if cmd not in COMMANDS:
            raise ProtocolError('CMD', cmd)
        if len(raw) != COMMANDS[cmd] or not all(re.fullmatch(r'-?[0-9]{1,5}', a) for a in raw):
            raise ProtocolError('ARGS', cmd)
        args = tuple(int(a) for a in raw)
        if cmd == 'P' and not all(PULSE_ABS_MIN <= a <= PULSE_ABS_MAX for a in args):
            raise ProtocolError('RANGE')
        if cmd == 'C':
            axis, lo, hi, neutral, rate = args
            if axis not in (0, 1) or not (PULSE_ABS_MIN <= lo < neutral < hi <= PULSE_ABS_MAX) or not (100 <= rate <= 5000):
                raise ProtocolError('RANGE')
    else:
        if cmd not in REPLIES:
            raise ProtocolError('CMD', cmd)
        args = tuple(a if re.fullmatch(r'[A-Z]+', a) else int(a) for a in raw)
    return Frame(seq, cmd, args)

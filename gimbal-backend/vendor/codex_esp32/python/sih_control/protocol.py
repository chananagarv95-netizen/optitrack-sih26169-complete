"""Strict ASCII frame codec shared by the bench tool and tracker integration."""
import binascii
import json
import re
MAX_REQUEST = 160
MAX_RESPONSE = 767

class ProtocolError(ValueError):
    pass

def crc16(payload: bytes) -> int:
    return binascii.crc_hqx(payload, 0xFFFF)

def frame(payload: str) -> bytes:
    try:
        data = payload.encode('ascii')
    except UnicodeError as e:
        raise ProtocolError('ASCII payload required') from e
    if not data or len(data) > MAX_REQUEST or any(x < 32 or x > 126 for x in data) or b'@' in data or b'*' in data:
        raise ProtocolError('Invalid payload or request length')
    return b'@' + data + f'*{crc16(data):04X}\n'.encode('ascii')

def request(sid: int, seq: int, command: str, *args) -> bytes:
    if type(sid) is not int or not 0 <= sid <= 0xFFFFFFFF or type(seq) is not int or not 1 <= seq <= 0xFFFFFFFF:
        raise ProtocolError('sid/seq must be uint32 (seq nonzero)')
    if not re.fullmatch('[A-Z]{1,16}', command):
        raise ProtocolError('Uppercase command required')
    fields = [str(x) for x in args]
    if any(not re.fullmatch(r'(?:-?[0-9]+|PAN|TILT)', x) for x in fields):
        raise ProtocolError('Arguments must be integer tokens or PAN/TILT')
    return frame(','.join(['1', str(sid), str(seq), command, *fields]))

def decode_response(line: bytes) -> dict:
    if line.endswith(b'\r\n'):
        line = line[:-2]
    elif line.endswith(b'\n'):
        line = line[:-1]
    else:
        raise ProtocolError('Missing terminator')
    if not line.startswith(b'@') or len(line) > MAX_RESPONSE + 6:
        raise ProtocolError('Invalid response frame')
    payload, sep, checksum = line[1:].rpartition(b'*')
    if not sep or not re.fullmatch(b'[0-9A-F]{4}', checksum) or crc16(payload) != int(checksum, 16):
        raise ProtocolError('Response CRC/framing failure')
    try:
        obj = json.loads(payload.decode('ascii'))
    except (ValueError, UnicodeError) as e:
        raise ProtocolError('Invalid response JSON') from e
    if not isinstance(obj, dict) or obj.get('v') != 1 or type(obj.get('ok')) is not bool:
        raise ProtocolError('Unsupported response schema')
    if any(type(obj.get(k)) is not int or not 0 <= obj[k] <= 0xFFFFFFFF for k in ('sid', 'seq')):
        raise ProtocolError('Invalid response identifier')
    if not isinstance(obj.get('cmd'), str) or obj.get('feedback') is not False:
        raise ProtocolError('Expected commanded-only telemetry')
    return obj

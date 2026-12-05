"""Compile the ESP32 firmware's protocol.h on the host and check it agrees with the Python parser
on valid frames and on every class of malformed frame (fuzzed)."""
import random
import shutil
import subprocess
from pathlib import Path

import pytest

from serial_protocol.protocol import crc8, encode, parse, ProtocolError

HERE = Path(__file__).resolve().parent


@pytest.fixture(scope='module')
def harness(tmp_path_factory):
    cxx = shutil.which('clang++') or shutil.which('g++')
    if not cxx:
        pytest.skip('no C++ compiler')
    exe = tmp_path_factory.mktemp('fw') / 'harness'
    subprocess.run([cxx, '-std=c++11', '-Wall', '-Werror', '-O1', str(HERE / 'firmware_harness.cpp'), '-o', str(exe)], check=True)
    return exe


def python_view(line):
    try:
        f = parse(line)
    except ProtocolError as e:
        return e.code
    return f'OK {f.seq} {f.cmd}' + (' ' + ','.join(str(a) for a in f.args) if f.args else '')


def corpus():
    rng = random.Random(26169)
    lines = [encode(1, 'P', 1500, 1500), encode(65535, 'Q'), encode(0, 'C', 1, 1167, 1833, 1500, 2200), encode(9, 'X'),
             encode(3, 'P', 500, 2500), encode(4, 'P', 499, 1500), encode(5, 'C', 0, 2000, 1000, 1500, 2000)]
    payloads = ['1,Z', '1,P,1500', '1,P,A,1500', '01,P,1500,1500', '70000,S', '1,p,1', '1,P,,1500', '1,P,1500,1500,',
                '1,P,-0,1500', '1,P,1500,1500,1,1,1,1,1,1,1,1', '1,P,15.5,1500', '65536,S', '1,P,123456,1']
    lines += [f'${p}*{crc8(p.encode()):02X}\n'.encode() for p in payloads]
    lines += [b'$1,P,1500,1500*00\n', b'garbage\n', b'$*00\n', b'$1,P,1500,1500*zz\n', b'$1,P,1500,1500*0a\n',
              b'$' + b'9' * 70 + b'*00\n', b'$1,S*' + b'%02X' % crc8(b'1,S') + b'\r\n']
    alphabet = b'$*,0123456789PQSXCEHABZ-'
    for _ in range(3000):                               # mutate valid frames and random strings
        if rng.random() < 0.5:
            b = bytearray(encode(rng.randint(0, 70000) & 0xFFFF, rng.choice('PQSCXZ'), *[rng.randint(-100, 3000) for _ in range(rng.choice([0, 2, 5]))]))
            for _ in range(rng.randint(1, 3)):
                op, i = rng.random(), rng.randrange(len(b) - 1)
                if op < 0.4: b[i] = rng.choice(alphabet)
                elif op < 0.7: del b[i]
                else: b.insert(i, rng.choice(alphabet))
        else:
            p = ''.join(rng.choice('0123456789,PQSCX-') for _ in range(rng.randint(1, 20)))
            b = bytearray(f'${p}*{crc8(p.encode()):02X}\n'.encode())
        if b'\n' in b[:-1]:
            continue
        lines.append(bytes(b if b.endswith(b'\n') else b + b'\n'))
    return lines


def test_firmware_parser_matches_python(harness):
    lines = corpus()
    res = subprocess.run([str(harness)], input=b''.join(lines), capture_output=True, check=True)
    out = res.stdout.decode().splitlines()
    assert len(out) == len(lines)
    mism = [(l, c, python_view(l)) for l, c in zip(lines, out) if c != python_view(l)]
    assert not mism, mism[:10]
    assert sum(o.startswith('OK') for o in out) >= 5 and sum(not o.startswith('OK') for o in out) > 1000

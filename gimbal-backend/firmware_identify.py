#!/usr/bin/env python3
"""Read-only firmware identification for the gimbal ESP32: listens to the boot output (opening the port resets the
board), then sends only STATUS queries - the Codex framed STATUS (no session, never enables) and, if that gets no
reply, the cardboard test firmware's text STATUS. It NEVER sends a motion, enable, calibration or E-STOP command.
Run with the servos unplugged or their supply OFF: the cardboard firmware homes both servos to 90/90 at boot.

  .venv/bin/python firmware_identify.py --port /dev/cu.usbserial-XXXX --out evidence/final-gimbal/S2/firmware_identity.json
"""
import argparse
import json
import re
import time

import serial


def crc16(data: bytes) -> int:            # same CRC as the Codex firmware (poly 0x1021, init 0xFFFF)
    c = 0xFFFF
    for b in data:
        c ^= b << 8
        for _ in range(8):
            c = ((c << 1) ^ 0x1021) & 0xFFFF if c & 0x8000 else (c << 1) & 0xFFFF
    return c


def codex_frame(body: str) -> bytes:
    return f'@{body}*{crc16(body.encode()):04X}\n'.encode()


def listen(s, seconds, log, tag):
    end, buf = time.monotonic() + seconds, b''
    while time.monotonic() < end:
        chunk = s.read(512)
        if chunk:
            buf += chunk
            log.append({'t': round(time.monotonic(), 3), 'dir': 'rx', 'tag': tag, 'data': chunk.decode(errors='replace')})
    return buf


def identify(port, boot_s=7.0):
    log, out = [], {'port': port, 'utc': time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime()), 'sent': []}
    with serial.Serial(port, 115200, timeout=0.1) as s:
        boot = listen(s, boot_s, log, 'boot')
        out['boot_text'] = boot.decode(errors='replace')
        q = codex_frame('1,0,1,STATUS')
        s.write(q); out['sent'].append(q.decode().strip())
        log.append({'t': round(time.monotonic(), 3), 'dir': 'tx', 'data': q.decode()})
        rx = listen(s, 1.5, log, 'codex-status').decode(errors='replace')
        m = re.search(r'@(\{.*?\})\*([0-9A-F]{4})', rx)
        if m and crc16(m.group(1).encode()) == int(m.group(2), 16):
            r = json.loads(m.group(1))
            out.update(firmware='CODEX OpticalTracker', protocol_version=r.get('v'), state=r.get('state'),
                       reason=r.get('reason'), pwm=r.get('pwm'), config_source=r.get('config_source'),
                       config_revision=r.get('config_revision'), watchdog_ms=r.get('watchdog_ms'),
                       cal_pan=r.get('cal_pan'), cal_tilt=r.get('cal_tilt'), physical_estop=r.get('physical_estop'),
                       status_reply=r)
        else:
            s.write(b'STATUS\n'); out['sent'].append('STATUS')
            log.append({'t': round(time.monotonic(), 3), 'dir': 'tx', 'data': 'STATUS\n'})
            rx2 = listen(s, 2.5, log, 'text-status').decode(errors='replace')
            out['text_status_reply'] = rx2
            text = out['boot_text'] + rx2
            out['firmware'] = ('CARDBOARD test firmware' if 'CARDBOARD GIMBAL TEST' in text or 'TILT SERVO:' in rx2
                               else 'UNKNOWN (no Codex reply, no cardboard reply)')
    out['raw_log'] = log
    return out


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('--port', required=True)
    ap.add_argument('--out', required=True)
    a = ap.parse_args()
    r = identify(a.port)
    with open(a.out, 'w') as f:
        json.dump(r, f, indent=1)
    print(json.dumps({k: v for k, v in r.items() if k not in ('raw_log', 'status_reply')}, indent=1))


if __name__ == '__main__':
    main()

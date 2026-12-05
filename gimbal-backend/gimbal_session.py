#!/usr/bin/env python3
"""ONE persistent serial session for operator-paced calibration (opening the port resets this board, so a new process
per step would drop PWM every time). Reads commands from a FIFO, one per line, and appends JSON replies to a log:
  goto PAN TILT | window AXIS LO HI RATE (volatile CAL; PWM briefly OFF - support the payload) | status | hold | quit
Every motion is a firmware-slewed goto inside the firmware window, ending in STOP (hold, PWM on).
  .venv/bin/python gimbal_session.py --fifo /tmp/gimbal.fifo --log evidence/final-gimbal/S4/session.jsonl"""
import argparse, json, os, time
import config
from serial_protocol.actuators import CodexActuator
ap = argparse.ArgumentParser(); ap.add_argument('--fifo', required=True); ap.add_argument('--log', required=True)
ap.add_argument('--port', default='/dev/cu.usbserial-5A770550981'); a = ap.parse_args()
if not os.path.exists(a.fifo):
    os.mkfifo(a.fifo)
act = CodexActuator(a.port, config.load())          # one reset here, then never again in this session

def log(**kw):
    kw['utc'] = time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime())
    open(a.log, 'a').write(json.dumps(kw) + '\n')

st = act.status(); log(event='session_open', state=st['state'], reason=st['reason'], cal_pan=st['cal_pan'], cal_tilt=st['cal_tilt'])
try:
    while True:
        with open(a.fifo) as f:
            for line in f:
                c = line.split()
                if not c:
                    continue
                try:
                    if c[0] == 'goto':
                        held = act.goto(float(c[1]), float(c[2])); s = act.status()
                        log(cmd=line.strip(), held_deg=list(held), state=s['state'], pwm=s['pwm'], pulse_us=s['pulse_us'])
                    elif c[0] == 'window':
                        ax, lo, hi, rate = c[1].upper(), float(c[2]), float(c[3]), float(c[4])
                        cur = list(act.status()['cal_' + ax.lower()])
                        act.goto(0.0, 0.0)                     # neutral first: re-enable cannot jump
                        act.disable(); act.hello()
                        act.calibrate_axis(ax, cur[0], cur[1], round(lo * 100), round(hi * 100), round(rate * 100), cur[5])
                        act.arm(); act.hold(); s = act.status()
                        log(cmd=line.strip(), cal=s['cal_' + ax.lower()], config_source=s['config_source'], state=s['state'], pwm=s['pwm'])
                    elif c[0] == 'status':
                        s = act.status(); log(cmd='status', **{k: s.get(k) for k in ('state', 'reason', 'pwm', 'commanded_cd', 'pulse_us', 'cal_pan', 'cal_tilt', 'config_source')})
                    elif c[0] == 'hold':
                        act.hold(); log(cmd='hold')
                    elif c[0] == 'quit':
                        log(cmd='quit'); raise SystemExit
                except Exception as e:                         # refused commands (e.g. LIMIT) are logged, never retried
                    log(cmd=line.strip(), error=f'{type(e).__name__}: {e}')
finally:
    act.close(hold=True)

#!/usr/bin/env python3
"""One supervised pose for the zero / direction search: goto(pan, tilt) at the firmware slew, inside the firmware
limits, then STOP (hold, PWM on). Appends the reply to an evidence log. Never resets the board (Codex transport).
  .venv/bin/python jog_pose.py PAN_DEG TILT_DEG --log evidence/final-gimbal/S4/zero_search.jsonl --note TEXT"""
import argparse, json, time
import config
from serial_protocol.actuators import CodexActuator
ap = argparse.ArgumentParser(); ap.add_argument('pan', type=float); ap.add_argument('tilt', type=float)
ap.add_argument('--log', required=True); ap.add_argument('--note', default=''); ap.add_argument('--port', default='/dev/cu.usbserial-5A770550981')
a = ap.parse_args()
act = CodexActuator(a.port, config.load())
try:
    held = act.goto(a.pan, a.tilt)
    st = act.status()
finally:
    act.close(hold=True)
rec = {'utc': time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime()), 'commanded_deg': [a.pan, a.tilt], 'held_deg': list(held),
       'state': st['state'], 'pwm': st['pwm'], 'pulse_us': st['pulse_us'], 'cal_pan': st['cal_pan'], 'cal_tilt': st['cal_tilt'], 'note': a.note}
open(a.log, 'a').write(json.dumps(rec) + '\n')
print(json.dumps(rec))

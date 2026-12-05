#!/usr/bin/env python3
"""Exercise the actual pyserial transport over a local PTY; no hardware ports opened."""
import os
from pathlib import Path
import select
import subprocess
import sys
import time
import tty
ROOT=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT/'python'))
from sih_control import TrackerLink
master,slave=os.openpty();tty.setraw(slave)
port=os.ttyname(slave)
controller=subprocess.Popen([str(ROOT/'.build/sih_mock')],stdin=master,stdout=master,stderr=subprocess.PIPE,close_fds=True)
try:
    ready,_,_=select.select([controller.stderr],[],[],5)
    assert ready and controller.stderr.readline()==b'SIH_MOCK_READY\n'
    with TrackerLink.open(port) as link:
        assert link.status()['state']=='DISABLED'
        link.hello();link.enable();link.move_degrees(1,-1)
        time.sleep(.15)
        assert link.status()['commanded_cd']==[100,-100]
        link.stop();assert link.status()['state']=='STOPPED'
        link.hello();link.enable();link.move_degrees(10,0)
        time.sleep(.65)
        assert link.status()['state']=='TIMED_OUT'
        link.disable();assert not link.status()['pwm']
    text='PASS: pyserial 115200/8N1 PTY startup, framed movement, STOP, watchdog, DISABLE. No physical hardware tested.\n'
    print(text,end='');(ROOT/'validation/serial_pty.log').write_text(text)
finally:
    controller.terminate();controller.wait(timeout=3);controller.stderr.close()
    os.close(master);os.close(slave)

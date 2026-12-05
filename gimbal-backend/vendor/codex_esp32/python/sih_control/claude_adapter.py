"""Python API adapter for SOFTWARE/pipeline.py; only the Codex CRC-16 protocol goes on wire.

Import with both this package's python/ and the existing SOFTWARE/ on PYTHONPATH.
No legacy wire parsing, automatic limit expansion, or automatic post-STOP rearming.
"""
import math
import time
from serial_protocol.link import LinkError
from .client import TrackerLink

class ClaudeTrackerLink:
    mode = 'codex'
    def __init__(self, port, servo_config, reply_timeout=.4, max_failures=1):
        self.link = TrackerLink.open(port, timeout=reply_timeout)
        self.servo = [servo_config['pan'], servo_config['tilt']]
        self.max_failures = max_failures; self.failures = 0
        self.last_rtt = None; self.last_reply = None; self.cal = None
    def _call(self, operation):
        started = time.monotonic()
        try:
            result = operation()
        except Exception as error:
            self.failures += 1
            raise LinkError(str(error)) from error
        self.failures = 0; self.last_rtt = time.monotonic() - started; self.last_reply = result
        return result
    def _sync(self):
        response = self._call(self.link.hello if not self.link.sid else self.link.status)
        self.cal = [response['cal_pan'], response['cal_tilt']]
        for host, firmware in zip(self.servo, self.cal):
            if host['neutral_us'] != firmware[0] or abs(host['us_per_deg'] * 100 - firmware[1]) > .001 or host['sign'] != firmware[5]:
                self.failures += 1
                raise LinkError('Host servo mapping differs from firmware calibration. Align measured mappings explicitly; adapter will not overwrite them.')
        return response
    def enable(self):
        self._sync()  # Explicit enable may establish a new session; position() never does.
        return self._call(self.link.enable)
    def position(self, pan_us, tilt_us):
        if self.cal is None or not self.link.sid:
            self.failures += 1
            raise LinkError('Explicit configure/enable required after startup or STOP/timeout')
        commands=[]
        for pulse, firmware in zip((pan_us, tilt_us), self.cal):
            if type(pulse) not in (int,float) or not math.isfinite(pulse) or pulse != int(pulse):
                self.failures += 1; raise LinkError('Integer finite pulse required')
            neutral,slope,lo,hi,rate,sign = firmware
            cd = round((pulse-neutral)*10000/(slope*sign))
            if not lo <= cd <= hi:
                self.failures += 1; raise LinkError('Pulse outside current firmware software limits')
            commands.append(cd)
        return self._call(lambda: self.link.command('MOVE',*commands))
    def configure_axis(self, axis, lo, hi, neutral, rate):
        response = self._sync()
        if axis not in (0,1) or response['state']!='DISABLED':
            raise LinkError('Axis must be 0/1; DISABLED required')
        current = self.cal[axis]
        n,slope,min_cd,max_cd,max_rate,sign = current
        if neutral != n or not lo < neutral < hi or rate <= 0:
            raise LinkError('Invalid requested pulse calibration')
        converted=sorted([(p-n)*10000/(slope*sign) for p in (lo,hi)])
        new_min,new_max=math.ceil(converted[0]),math.floor(converted[1])
        new_rate=math.floor(rate*10000/slope)
        if new_min<min_cd or new_max>max_cd or new_rate>max_rate:
            raise LinkError('Tracker attempts to widen firmware limits/rate. Use the conservative handoff profile or calibrate explicitly at the bench.')
        result=self._call(lambda:self.link.command('CAL',('PAN','TILT')[axis],n,slope,new_min,new_max,new_rate,sign))
        self.cal[axis]=[n,slope,new_min,new_max,new_rate,sign]
        return result
    def stop(self): return self._call(self.link.stop)
    def home(self): return self._call(self.link.home)
    def disable(self): return self._call(self.link.disable)
    def estop(self): return self._call(self.link.estop)
    def reset_estop(self):
        self._sync(); return self._call(lambda:self.link.command('CLEAR'))
    def save(self):
        self._sync(); return self._call(lambda:self.link.command('SAVE'))
    def version(self):
        return self._call(self.link.status)  # Explicit JSON response, not a fabricated legacy frame.
    def status(self):
        response=self._call(self.link.status)
        cal=[response['cal_pan'],response['cal_tilt']]
        def mapped(i,cd):return round(cal[i][0]+cd*cal[i][1]*cal[i][5]/10000)
        return dict(state=2 if response['state'] in ('ESTOP','FAULT') else int(response['pwm']),
                    pan_us=response['pulse_us'][0],tilt_us=response['pulse_us'][1],
                    pan_target_us=mapped(0,response['target_cd'][0]),tilt_target_us=mapped(1,response['target_cd'][1]),
                    watchdog=int(response['state']=='TIMED_OUT'),feedback=False,
                    control_state=response['state'],raw=response)
    def close(self): self.link.close()

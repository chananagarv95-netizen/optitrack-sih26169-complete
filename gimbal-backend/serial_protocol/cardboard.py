"""CARDBOARD backup gimbal: the ESP32 test firmware "SIH OPTITRACK - CARDBOARD GIMBAL TEST" (text commands,
PAN GPIO18 / TILT GPIO19, servo degrees 70..110, 500 ms timeout). Used while the 3D-printed FINAL-DESIGN-2 gimbal
(Codex firmware, AUTHORITATIVE protocol: serial_protocol/actuators.py CodexActuator) is not available. This is NOT a
new protocol: it drives the firmware already on the cardboard rig, behind the same angle interface as CodexActuator.

Firmware behaviour MEASURED on the board (docs/real-camera-test/esp32_cardboard_*.txt):
  BOTH p t     -> "PAN=p TILT=t"   sent only AFTER the firmware has swept the servo there (about 20-30 deg/s: reply
                                  22 ms unchanged, 65-90 ms for 1 deg, 117-190 ms for 3 deg); the host also rate-limits,
                                  and goto/home_blocking step there at that rate
  HOME         -> jumps to 90/90 (not used: home_blocking slews to 0/0 instead)
  STOP         -> "STOP: HOLDING CURRENT POSITION" (hold, PWM on)
  STATUS       -> block with PAN/TILT/ENABLED/ESTOP/limits/servo attached
  no command for > 500 ms -> keeps holding (no homing, no power-off)
  opening the USB serial port RESETS the board, and at boot this firmware moves both servos to HOME (90/90)
Logical degrees (pan + right, tilt + up as everywhere in this software) = sign * (servo degrees - centre). Signs default
to +1 and are checked by the calibration step test (a reversed axis flips the image sign in the profile).
Resolution: whole degrees (the firmware parses integers).
"""
import re
import time

import serial

from .link import LinkError

READY = b'System ready'
BACKLASH_HYST_DEG = 0.3                           # servo degrees
SLEW_DT_S = 0.05                                  # host slew: one step per 50 ms (3 deg at 60 deg/s)


class _Transport:
    """Line transport on the real port (the WireTap wraps this, as for Codex)."""
    def __init__(self, port, baud):
        self.s = serial.Serial()
        self.s.port, self.s.baudrate, self.s.timeout = port, baud, 0.02
        self.s.dtr = False
        self.s.rts = False
        self.s.open()
        self.buf = bytearray()

    def write(self, data):
        self.s.write(data)
        self.s.flush()

    def readline(self, deadline):
        while True:
            i = self.buf.find(b'\n')
            if i >= 0:
                line = bytes(self.buf[:i + 1]); del self.buf[:i + 1]
                return line
            if time.monotonic() >= deadline:
                raise TimeoutError('cardboard ESP32 response timed out')
            self.buf.extend(self.s.read(256))

    def close(self):
        self.s.close()


class _Link:
    def __init__(self, transport):
        self.transport = transport
        self.sid = 1                                  # truthy: close(hold=True) sends STOP like the Codex adapter


class CardboardActuator:
    protocol = 'cardboard'

    def __init__(self, port, cfg, transport=None):
        c = cfg['serial'].get('cardboard', {})
        # logical 0 per axis, in servo degrees: tilt_centre_deg trims the tilt so logical 0 = phone level (phone_level.py)
        self.centre = (c.get('pan_centre_deg', c.get('centre_deg', 90)), c.get('tilt_centre_deg', c.get('centre_deg', 90)))
        self.sign = (c.get('pan_sign', 1), c.get('tilt_sign', 1))
        # MEASURED by cardboard_calibrate.py (profile 'cardboard'); 1 / 0 = uncompensated. gain = real phone degrees per
        # servo degree; backlash = servo degrees lost on every reversal. Compensated, a logical degree is a real degree.
        self.gain = (c.get('pan_gain', 1.0), c.get('tilt_gain', 1.0))
        self.backlash = (c.get('pan_backlash_deg', 0.0), c.get('tilt_backlash_deg', 0.0))
        self.dir = [0, 0]                              # servo-space side the gears are loaded on (+1 / -1, 0 unknown)
        self.peak = [None, None]                       # extreme servo-space request in the current direction
        self.rate = c.get('max_rate_deg_s', 60.0)
        self.timeout = c.get('reply_timeout_s', 0.35)
        self.max_failures = cfg['serial']['max_consecutive_failures']
        self.port = port
        self.failures = 0
        self.last_rtt = None
        self.last_reply = None
        self.armed = False
        self.srv_limits = ((70, 110), (70, 110))       # replaced by STATUS
        self.enabled = self.estopped = None
        try:
            tr = transport or _Transport(port, c.get('baud', 115200))
        except Exception as e:
            raise LinkError(f'cannot open {port}: {e}') from e
        self.link = _Link(tr)
        self.boot_seen = self._wait_boot(c.get('boot_wait_s', 6.0)) if transport is None else True
        self.current = (0.0, 0.0)

    # ------------------------------------------------------------------ plumbing
    def _wait_boot(self, wait):
        """The port open resets the board: wait for its banner (or give up quietly if it did not reset)."""
        end, seen = time.monotonic() + wait, b''
        while time.monotonic() < end and READY not in seen:
            try:
                seen += self.link.transport.readline(min(end, time.monotonic() + 0.3))
            except TimeoutError:
                pass
        return READY in seen

    def _call(self, text, expect, lines=1):
        """Send one command, collect reply lines until `expect` (regex) matches. Returns the matching text."""
        t0 = time.monotonic()
        try:
            self.link.transport.write((text + '\n').encode())
            got, end = [], t0 + self.timeout
            while True:
                line = self.link.transport.readline(end).decode(errors='replace').strip()
                if not line:
                    continue
                got.append(line)
                if line.startswith('ERR'):
                    raise LinkError(f'{text}: {line}')
                if re.search(expect, '\n'.join(got)):
                    break
        except (TimeoutError, OSError, serial.SerialException) as e:
            self.failures += 1
            raise LinkError(f'{text}: {type(e).__name__}: {e}') from e
        self.failures = 0
        self.last_rtt = time.monotonic() - t0
        return '\n'.join(got)

    def _servo(self, logical, axis):
        lo, hi = self.srv_limits[axis]
        s = self.centre[axis] + self.sign[axis] * logical / self.gain[axis] + self.dir[axis] * self.backlash[axis] / 2
        return int(round(min(max(s, lo), hi)))

    def _logical(self, servo_deg, axis):
        """Servo degrees -> the REAL angle it gives (gain, and the backlash side the gears are on)."""
        return self.sign[axis] * self.gain[axis] * (servo_deg - self.centre[axis] - self.dir[axis] * self.backlash[axis] / 2)

    def _track_direction(self, axis, logical):
        """Backlash side: flips only when a request comes back more than BACKLASH_HYST_DEG from the extreme reached,
        so a controller settling around its target does not toggle the compensation (that would hunt by a full step)."""
        v = self.sign[axis] * logical / self.gain[axis]
        d, pk = self.dir[axis], self.peak[axis]
        if pk is None:
            self.peak[axis] = v
        elif d == 0:
            if abs(v - pk) > BACKLASH_HYST_DEG:
                self.dir[axis], self.peak[axis] = (1 if v > pk else -1), v
        elif (v - pk) * d > 0:                          # further along the current direction
            self.peak[axis] = v
        elif (pk - v) * d > BACKLASH_HYST_DEG:          # came back far enough: reversal
            self.dir[axis], self.peak[axis] = -d, v

    @property
    def limits_deg(self):
        out = []
        for k in (0, 1):
            a, b = self._logical(self.srv_limits[k][0], k), self._logical(self.srv_limits[k][1], k)
            out.append((min(a, b), max(a, b)))
        return tuple(out)

    @property
    def rate_deg_s(self):
        return (self.rate, self.rate)

    # ------------------------------------------------------------------ interface
    def status(self):
        txt = self._call('STATUS', r'TILT SERVO: \w+')
        g = lambda k: re.search(rf'^{k}:\s*(.+)$', txt, re.M)
        pan, tilt = int(g('PAN').group(1)), int(g('TILT').group(1))
        pl = [int(v) for v in re.findall(r'-?\d+', g('PAN LIMIT').group(1))]
        tl = [int(v) for v in re.findall(r'-?\d+', g('TILT LIMIT').group(1))]
        self.srv_limits = ((pl[0], pl[1]), (tl[0], tl[1]))
        self.enabled = g('ENABLED').group(1).strip() == 'YES'
        self.estopped = g('ESTOP').group(1).strip() == 'YES'
        self.current = (self._logical(pan, 0), self._logical(tilt, 1))
        self.last_reply = {'state': 'ESTOP' if self.estopped else 'ENABLED' if self.enabled else 'DISABLED',
                           'servo_deg': [pan, tilt], 'commanded_deg': list(self.current), 'limits_servo_deg': self.srv_limits,
                           'pan_servo': g('PAN SERVO').group(1).strip(), 'tilt_servo': g('TILT SERVO').group(1).strip(),
                           'firmware': 'SIH OPTITRACK - CARDBOARD GIMBAL TEST'}
        return self.last_reply

    hello = status                                    # the tools' "is the firmware there" check

    def arm(self):
        st = self.status()
        if self.estopped:
            raise LinkError('cardboard firmware ESTOP latched: send CLEAR explicitly after inspection, not from the tracker')
        if not self.enabled:
            self._call('ENABLE', r'.')
        self.armed = True
        return {'limits_deg': self.limits_deg, 'rate_deg_s': self.rate_deg_s, 'commanded_deg': self.current,
                'watchdog_ms': 500, 'firmware': st['firmware']}

    def move(self, pan, tilt):
        if not self.armed:
            raise LinkError('not armed')
        if not all(isinstance(v, (int, float)) and v == v and abs(v) != float('inf') for v in (pan, tilt)):
            raise LinkError('non-finite angle never sent')
        if any(self.backlash):
            self._track_direction(0, pan); self._track_direction(1, tilt)
        p, t = self._servo(pan, 0), self._servo(tilt, 1)
        txt = self._call(f'BOTH {p} {t}', r'PAN=-?\d+ TILT=-?\d+')
        m = re.search(r'PAN=(-?\d+) TILT=(-?\d+)', txt)
        self.current = (self._logical(int(m.group(1)), 0), self._logical(int(m.group(2)), 1))
        self.last_reply = {'state': 'ENABLED', 'servo_deg': [int(m.group(1)), int(m.group(2))], 'commanded_deg': list(self.current)}
        return self.current

    def hold(self):
        self.armed = False
        self._call('STOP', r'HOLDING')
        return self.current

    def _slew(self, pan, tilt, sleep):
        """Step there in whole degrees at the host rate instead of one big BOTH (the firmware blocks until it arrives,
        and its boot HOME is a jump). A single 20 deg
        tilt jump with both servos on USB power re-enumerated the USB link once (esp32_port_failure_0306.txt)."""
        (plo, phi), (tlo, thi) = self.limits_deg
        pan, tilt = min(max(pan, plo), phi), min(max(tilt, tlo), thi)       # else a clamped target is never reached
        step = max(1.0, self.rate * SLEW_DT_S)
        while True:
            dp, dt = pan - self.current[0], tilt - self.current[1]
            n = max(abs(dp), abs(dt)) / step
            if n <= 1:
                return self.move(pan, tilt)
            self.move(self.current[0] + dp / n, self.current[1] + dt / n)
            sleep(SLEW_DT_S)

    def home_blocking(self, sleep=time.sleep, **_):
        """Neutral (0, 0) at the host rate. Not the firmware HOME: that one jumps."""
        if not self.armed:
            self.arm()
        self._slew(0.0, 0.0, sleep)
        return self.hold()

    def goto(self, pan, tilt, sleep=time.sleep, hold=True, **_):
        if not self.armed:
            self.arm()
        self._slew(pan, tilt, sleep)
        sleep(0.3)                                    # let the servo arrive before holding
        return self.hold() if hold else self.current

    def estop(self):
        self.armed = False
        return self._call('ESTOP', r'.')

    def disable(self):
        self.armed = False
        return self._call('DISABLE', r'.')

    def ping(self):
        return self.status()

    def close(self, hold=True):
        try:
            if hold:
                self._call('STOP', r'HOLDING')
        except Exception:
            pass
        try:
            self.link.transport.close()
        except Exception:
            pass

"""Actuator interface between the tracker and the servo controller: the tracker commands ANGLES; the transport
decides how they go on the wire. Vision/tracker code never sees a protocol.

  protocol 'codex'  (AUTHORITATIVE): Codex ESP32 firmware, SOFTWARE-CODEX/ESP32-Control, CRC-16 framed
                    `@1,sid,seq,CMD,...` with centidegrees relative to the firmware's calibrated neutral. The
                    firmware owns the servo mapping, direction, limits, slew rate and watchdog; they are READ at
                    HELLO and never silently changed by the tracker. Uses Codex's own Python client (imported,
                    not copied).
  protocol 'legacy' : the earlier Claude `$seq,CMD*CRC8` pulse protocol and its ESP32Servo sketch. Kept for the
                    existing tests; NOT for use with the Codex firmware.

Transports ('port'):
  'sim'             Codex firmware core compiled on this machine, driven by a simulated clock (closed-loop sim)
  'mock'            same core on the wall clock (live mock, no hardware)
  'socket://h:p'    Codex TCP mock server
  '/dev/...' / COMx real ESP32 over USB serial

Interface (both protocols):
  arm()                 open a session and enable PWM at the held/neutral position; returns firmware limits
  move(pan, tilt)       absolute target in logical degrees; returns the firmware's commanded (slewed) angles
  hold()                STOP: freeze at the current commanded position, PWM stays ON (no payload drop);
                        disarms - arm() is required to move again
  home_blocking()       slew to logical zero (neutral) and hold
  estop() / disable()   remove PWM (payload may drop) - explicit operator actions only
  status(), close()     close() holds (STOP) best effort
  limits_deg, rate_deg_s, armed, failures, max_failures, last_rtt
Every failure raises serial_protocol.link.LinkError.
"""
import math
import os
import select
import subprocess
import sys
import threading
import time
from pathlib import Path

from .link import LinkError, MockLink, SerialLink

HERE = Path(__file__).resolve().parent
SOFTWARE = HERE.parent
# Codex ESP32 package: explicit config path, else the copy vendored in this release, else the sibling project folder.
CODEX_CANDIDATES = (SOFTWARE / 'vendor' / 'codex_esp32', SOFTWARE.parent / 'SOFTWARE-CODEX' / 'ESP32-Control')


def codex_root(cfg):
    p = cfg.get('serial', {}).get('codex_path')
    if p:
        return Path(p).expanduser().resolve()
    return next((c for c in CODEX_CANDIDATES if (c / 'python' / 'sih_control' / 'client.py').exists()), CODEX_CANDIDATES[0])


def import_codex(cfg):
    """Import sih_control from the Codex tree without writing __pycache__ into it."""
    root = codex_root(cfg)
    if not (root / 'python' / 'sih_control' / 'client.py').exists():
        raise LinkError(f'Codex ESP32 package not found at {root} (set serial.codex_path)')
    if str(root / 'python') not in sys.path:
        sys.path.insert(0, str(root / 'python'))
    old = sys.dont_write_bytecode
    sys.dont_write_bytecode = True
    try:
        import sih_control.client as client
        import sih_control.protocol as protocol
        import sih_control.transport as transport
    finally:
        sys.dont_write_bytecode = old
    return client, protocol, transport


def build_harness(cfg):
    """Compile simulation/fw_harness.cpp against the UNMODIFIED Codex ControlCore.cpp (output in SOFTWARE/.build)."""
    root = codex_root(cfg) / 'firmware' / 'OpticalTracker'
    out = SOFTWARE / '.build' / 'fw_harness'
    srcs = [SOFTWARE / 'simulation' / 'fw_harness.cpp', root / 'ControlCore.cpp', root / 'ControlCore.h']
    if not out.exists() or any(s.stat().st_mtime > out.stat().st_mtime for s in srcs):
        out.parent.mkdir(exist_ok=True)
        cxx = 'clang++' if subprocess.run(['which', 'clang++'], capture_output=True).returncode == 0 else 'g++'
        subprocess.run([cxx, '-std=c++17', '-O1', '-Wall', '-I', str(root), str(srcs[1]), str(srcs[0]), '-o', str(out)], check=True)
    return out


class _HarnessTransport:
    """Codex StreamTransport-compatible pipe to fw_harness; sim_clock=None runs on the wall clock."""
    def __init__(self, binary, sim_clock=None):
        self.clock = sim_clock
        self.p = subprocess.Popen([str(binary)] + ([] if sim_clock else ['--realtime']),
                                  stdin=subprocess.PIPE, stdout=subprocess.PIPE, stderr=subprocess.PIPE)
        ready, _, _ = select.select([self.p.stderr], [], [], 5)
        if not ready or self.p.stderr.readline() != b'FW_HARNESS_READY\n':
            self.close()
            raise LinkError('firmware harness failed to start')
        self.buf = bytearray()
        self.dead = False

    def _send(self, data, observe=False):
        if self.dead and not observe:                 # cable pulled: the host can no longer talk to the firmware
            raise OSError('harness link cut')
        self.p.stdin.write(data)
        self.p.stdin.flush()

    def advance(self, observe=False):
        if self.clock is not None:
            self._send(f'#T {int(self.clock() * 1000)}\n'.encode(), observe)

    def write(self, data):
        self.advance()
        self._send(data)

    def readline(self, deadline):
        while True:
            i = self.buf.find(b'\n')
            if i >= 0:
                line = bytes(self.buf[:i + 1]); del self.buf[:i + 1]
                if line.startswith(b'#'):
                    continue
                return line
            left = deadline - time.monotonic()
            if left <= 0:
                raise TimeoutError('ESP32 response timed out')
            r, _, _ = select.select([self.p.stdout], [], [], min(left, 0.05))
            if r:
                d = os.read(self.p.stdout.fileno(), 4096)
                if not d:
                    raise OSError('harness closed')
                self.buf.extend(d)

    def query(self):
        """(state, pwm, commanded_cd_pan, commanded_cd_tilt, pulse_pan, pulse_tilt) at the current (sim) time."""
        self.advance(observe=True)                    # simulation-side observation, works after a cable cut
        self._send(b'#Q\n', observe=True)
        end = time.monotonic() + 2
        while True:
            i = self.buf.find(b'#S ')
            j = self.buf.find(b'\n', i) if i >= 0 else -1
            if j >= 0:
                vals = [int(v) for v in self.buf[i + 3:j].split()]
                del self.buf[i:j + 1]
                return vals
            r, _, _ = select.select([self.p.stdout], [], [], 0.05)
            if r:
                self.buf.extend(os.read(self.p.stdout.fileno(), 4096))
            if time.monotonic() > end:
                raise OSError('harness query timeout')

    def cut(self):
        """Test hook: the USB cable is pulled (the firmware keeps running, the host can no longer talk)."""
        self.dead = True

    def close(self):
        try:
            self.p.stdin.close()
        except Exception:
            pass
        try:
            self.p.wait(timeout=1)
        except Exception:
            self.p.kill()


class CodexActuator:
    protocol = 'codex'

    def __init__(self, port, cfg, sim_clock=None):
        s = cfg['serial']
        self.client_mod, self.proto_mod, self.transport_mod = import_codex(cfg)
        self.timeout = s.get('codex_reply_timeout_s', 0.4)
        self.max_failures = s['max_consecutive_failures']
        self.failures = 0
        self.last_rtt = None
        self.last_reply = None
        self.armed = False
        self.port = port
        self._now = sim_clock or time.monotonic       # RTT on the pipeline clock: simulated time in simulation
        try:
            if port in ('sim', 'mock'):
                self.transport = _HarnessTransport(build_harness(cfg), sim_clock if port == 'sim' else None)
            else:
                self.transport = self.transport_mod.open_transport(port)
        except LinkError:
            raise
        except Exception as e:
            raise LinkError(f'cannot open {port}: {e}') from e
        self.link = self.client_mod.TrackerLink(self.transport, self.timeout)
        self.cal = None
        self.lock = threading.RLock()                 # one frame on the wire at a time (AsyncMover thread + loop)

    # ------------------------------------------------------------------ plumbing
    def _call(self, fn, *a):
        with self.lock:
            return self._call_locked(fn, *a)

    def _call_locked(self, fn, *a):
        t0 = self._now()
        try:
            r = fn(*a)
        except Exception as e:
            self.failures += 1
            if getattr(e, 'response', None):
                self.last_reply = e.response
            raise LinkError(f'{type(e).__name__}: {e}') from e
        self.failures = 0
        self.last_rtt = self._now() - t0
        self.last_reply = r
        if 'cal_pan' in r:
            self.cal = [r['cal_pan'], r['cal_tilt']]
        return r

    @staticmethod
    def _deg(r):
        return (r['commanded_cd'][0] / 100.0, r['commanded_cd'][1] / 100.0)

    @property
    def limits_deg(self):
        if not self.cal:
            raise LinkError('no firmware calibration read yet (HELLO first)')
        return ((self.cal[0][2] / 100.0, self.cal[0][3] / 100.0), (self.cal[1][2] / 100.0, self.cal[1][3] / 100.0))

    @property
    def rate_deg_s(self):
        return (self.cal[0][4] / 100.0, self.cal[1][4] / 100.0)

    # ------------------------------------------------------------------ interface
    def hello(self):
        return self._call(self.link.hello)

    def arm(self):
        r = self.hello()
        if r['state'] in ('ESTOP', 'FAULT'):
            raise LinkError(f'firmware {r["state"]} ({r["reason"]}): clear/reboot explicitly, not from the tracker')
        self._call(self.link.enable)
        self.armed = True
        return {'limits_deg': self.limits_deg, 'rate_deg_s': self.rate_deg_s, 'commanded_deg': self._deg(self.last_reply),
                'watchdog_ms': r.get('watchdog_ms'), 'cal': self.cal}

    def move(self, pan, tilt):
        if not self.armed:
            raise LinkError('not armed')
        if not (math.isfinite(pan) and math.isfinite(tilt)):
            raise LinkError('non-finite angle never sent')
        return self._deg(self._call(self.link.move_degrees, pan, tilt))

    def ping(self):
        return self._call(self.link.ping)

    def hold(self):
        with self.lock:                               # an AsyncMover MOVE can never land after this STOP
            self.armed = False
            return self._deg(self._call(self.link.stop))

    def home_blocking(self, timeout=15.0, poll=0.1, sleep=time.sleep):
        """Explicit startup homing: HOME, then PING (deliberate supervised keepalive) until the commanded angle is 0."""
        if not self.armed:
            self.arm()
        self._call(self.link.home)
        end = time.monotonic() + timeout
        while time.monotonic() < end:
            sleep(poll)
            r = self.ping()
            if r['commanded_cd'] == [0, 0]:
                return self.hold()
        self.hold()
        raise LinkError('homing did not finish in time')

    def calibrate_axis(self, axis, neutral_us, slope_x100, min_cd, max_cd, rate_cd_s, direction):
        """Firmware CAL for one axis ('PAN'/'TILT'). The firmware accepts it only while DISABLED - PWM is off,
        so the payload must be supported by hand. Resets the logical position to 0 (neutral)."""
        self.armed = False
        return self._call(self.link.command, 'CAL', axis, int(neutral_us), int(slope_x100), int(min_cd), int(max_cd),
                          int(rate_cd_s), int(direction))

    def save(self):
        return self._call(self.link.command, 'SAVE')

    def test_sweep(self, axis, amplitude_deg, rate_deg_s):
        """Firmware TEST: finite slow sweep 0 -> +a -> -a -> 0 on one axis."""
        return self._call(self.link.command, 'TEST', axis, round(amplitude_deg * 100), round(rate_deg_s * 100))

    def goto(self, pan, tilt, timeout=15.0, poll=0.1, sleep=time.sleep, hold=True):
        """Supervised move for bench/calibration tools: arm if needed, MOVE, PING (deliberate keepalive while the
        operator-controlled move is in progress) until the commanded angle reaches the target, then STOP (hold).
        Returns the held commanded angles."""
        if not self.armed:
            self.arm()
        target = [round(pan * 100), round(tilt * 100)]
        self.move(pan, tilt)
        end = time.monotonic() + timeout
        while time.monotonic() < end:
            if self.last_reply['commanded_cd'] == target:
                break
            sleep(poll)
            self.ping()
        return self.hold() if hold else self._deg(self.last_reply)

    def estop(self):
        with self.lock:
            self.armed = False
            return self._call(self.link.estop)

    def disable(self):
        with self.lock:
            self.armed = False
            return self._call(self.link.disable)

    def status(self):
        return self._call(self.link.status)

    def query(self):
        return self.transport.query()

    def close(self, hold=True):
        try:
            if hold and self.link.sid:
                self.link.stop()
        except Exception:
            pass
        try:
            self.transport.close()
        except Exception:
            pass


class AsyncMover:
    """MOVE frames from a background thread, so the camera loop never waits for the serial round trip (~27 ms on
    the real ESP32: the Codex reply is ~260 bytes at 115200 baud). Latest command wins; a MOVE is sent only while the
    actuator is armed, checked under its lock, so hold()/estop() from the loop always win. Results (or the LinkError)
    are picked up by the loop with take()."""

    def __init__(self, act):
        self.act, self.cv = act, threading.Condition()
        self.pending, self.result, self.stopped = None, None, False
        threading.Thread(target=self._run, daemon=True).start()

    def submit(self, pan, tilt):
        with self.cv:
            self.pending = (pan, tilt)
            self.cv.notify()

    def cancel(self):
        with self.cv:
            self.pending = None

    def take(self):
        with self.cv:
            r, self.result = self.result, None
            return r

    def close(self):
        with self.cv:
            self.pending, self.stopped = None, True
            self.cv.notify()

    def _run(self):
        while True:
            with self.cv:
                while self.pending is None and not self.stopped:
                    self.cv.wait()
                if self.stopped:
                    return
                cmd, self.pending = self.pending, None
            with self.act.lock:
                if not self.act.armed:                # held / e-stopped meanwhile: drop it, never re-arm here
                    continue
                t0 = time.monotonic()
                try:
                    r = (t0, self.act.move(*cmd), time.monotonic(), (self.act.last_rtt or 0.0) * 1000)
                except LinkError as e:
                    r = e
            with self.cv:
                self.result = r


class LegacyActuator:
    """The earlier `$...*CRC8` pulse protocol behind the same angle interface (legacy firmware only)."""
    protocol = 'legacy'

    def __init__(self, port, cfg, clock=time.monotonic):
        from calibration.model import ServoMap
        s = cfg['serial']
        kw = dict(reply_timeout=s['reply_timeout_s'], max_failures=s['max_consecutive_failures'])
        self.link = MockLink(clock=clock, **kw) if port in ('mock', 'sim') else SerialLink(port, s['baud'], **kw)
        self.map = ServoMap(cfg['servo'])
        self.rate = int(s['firmware_max_rate_us_s'])
        self.armed = False

    failures = property(lambda self: self.link.failures)
    max_failures = property(lambda self: self.link.max_failures)
    last_rtt = property(lambda self: self.link.last_rtt)
    last_reply = property(lambda self: self.link.last_reply)

    @property
    def limits_deg(self):
        return ((self.map.pan.min_deg, self.map.pan.max_deg), (self.map.tilt.min_deg, self.map.tilt.max_deg))

    @property
    def rate_deg_s(self):
        return (self.rate / self.map.pan.us_per_deg, self.rate / self.map.tilt.us_per_deg)

    def arm(self):
        self.link.disable()
        for k, ax in enumerate((self.map.pan, self.map.tilt)):
            lo, hi = ax.us_limits()
            self.link.configure_axis(k, lo, hi, ax.neutral_us, self.rate)
        self.link.enable()
        self.armed = True
        return {'limits_deg': self.limits_deg, 'rate_deg_s': self.rate_deg_s, 'commanded_deg': (0.0, 0.0)}

    def move(self, pan, tilt):
        if not self.armed:
            raise LinkError('not armed')
        f = self.link.position(*self.map.to_us((pan, tilt)))
        return (self.map.pan.to_deg(f.args[1]), self.map.tilt.to_deg(f.args[2]))

    def hold(self):
        self.link.stop()        # legacy firmware stays enabled after S; re-arming would jump to neutral, so stay armed
        return None

    def home_blocking(self, **_):
        if not self.armed:
            self.arm()
        self.link.home()
        return self.hold()

    def estop(self):
        self.armed = False
        return self.link.estop()

    def disable(self):
        self.armed = False
        return self.link.disable()

    def status(self):
        return self.link.status()

    def close(self, hold=True):
        try:
            if hold:
                self.link.stop()
        except Exception:
            pass
        self.link.close()


def open_actuator(protocol, port, cfg, clock=time.monotonic):
    if protocol == 'codex':
        return CodexActuator(port, cfg, sim_clock=clock if port == 'sim' else None)
    if protocol == 'legacy':
        return LegacyActuator(port, cfg, clock)
    if protocol == 'cardboard':
        if port in ('mock', 'sim'):
            raise LinkError('the cardboard backup firmware has no mock: use --mode real with its port, or protocol codex for the mock')
        from .cardboard import CardboardActuator
        return CardboardActuator(port, cfg)
    raise ValueError(f'unknown protocol {protocol}')

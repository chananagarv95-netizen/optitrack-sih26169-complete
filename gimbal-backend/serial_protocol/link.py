"""Servo links: MOCK (in-process firmware emulator) and REAL_SERIAL (ESP32 over USB serial).

Both speak protocol v1 frames through the same encoder/parser, so MOCK exercises the full command path.
Any failure (timeout, NAK, CRC error, missing port) raises LinkError; the pipeline converts that into
SAFE_STOP. A missing serial connection therefore never produces motion: nothing is sent, and the firmware's
own watchdog holds the servos if the laptop goes silent.
"""
import collections
import time

from .protocol import encode, parse, ProtocolError, PULSE_ABS_MIN, PULSE_ABS_MAX


class LinkError(RuntimeError):
    pass


class FirmwareEmulator:
    """Python mirror of firmware/esp32_pan_tilt/esp32_pan_tilt.ino behaviour (limits, slew, watchdog, e-stop)."""
    WATCHDOG_S = 0.300
    TICK_S = 0.020

    def __init__(self, clock=time.monotonic, cfg=None):
        self.clock = clock
        self.cfg = cfg or [[1000, 2000, 1500, 2200], [1167, 1833, 1500, 2200]]   # lo, hi, neutral, rate
        self.cur = [1500.0, 1500.0]
        self.tgt = [1500, 1500]
        self.enabled = self.estop = self.wd = False
        self.last_motion = self.last_tick = clock()
        self.rx_ok = self.rx_bad = 0

    def _clamp(self, a, v):
        lo, hi = self.cfg[a][0], self.cfg[a][1]
        return min(max(v, lo), hi)

    def tick(self):
        now = self.clock()
        while now - self.last_tick >= self.TICK_S:
            self.last_tick += self.TICK_S
            if not self.enabled:
                continue
            if self.last_tick - self.last_motion > self.WATCHDOG_S and not self.wd:
                self.tgt = [int(self.cur[0]), int(self.cur[1])]
                self.wd = True
            for a in (0, 1):
                step = self.cfg[a][3] * self.TICK_S
                d = self.tgt[a] - self.cur[a]
                self.cur[a] += max(-step, min(step, d))

    def handle_line(self, line):
        self.tick()
        try:
            f = parse(line, 'to_device')
        except ProtocolError as e:
            self.rx_bad += 1
            return [encode(0, 'N', e.code)]
        self.rx_ok += 1
        s, c, a = f.seq, f.cmd, f.args
        now = self.clock()
        if c == 'P':
            if self.estop: return [encode(s, 'N', 'ESTOP')]
            if not self.enabled: return [encode(s, 'N', 'STATE')]
            self.tgt = [self._clamp(0, a[0]), self._clamp(1, a[1])]
            self.last_motion, self.wd = now, False
            return [encode(s, 'A', 'P', *self.tgt)]
        if c == 'S':
            self.tgt = [int(self.cur[0]), int(self.cur[1])]
            self.last_motion = now
            return [encode(s, 'A', 'S')]
        if c == 'H':
            if self.estop: return [encode(s, 'N', 'ESTOP')]
            if not self.enabled: return [encode(s, 'N', 'STATE')]
            self.tgt = [self.cfg[0][2], self.cfg[1][2]]
            self.last_motion, self.wd = now, False
            return [encode(s, 'A', 'H')]
        if c == 'E':
            if self.estop: return [encode(s, 'N', 'ESTOP')]
            if not self.enabled:
                self.cur = [float(self.cfg[0][2]), float(self.cfg[1][2])]
                self.tgt = [self.cfg[0][2], self.cfg[1][2]]
                self.enabled = True
            self.last_motion, self.wd = now, False
            return [encode(s, 'A', 'E')]
        if c == 'D':
            self.enabled = False
            return [encode(s, 'A', 'D')]
        if c == 'X':
            self.enabled, self.estop = False, True
            return [encode(s, 'A', 'X')]
        if c == 'R':
            self.estop = False
            return [encode(s, 'A', 'R')]
        if c == 'Q':
            st = 2 if self.estop else int(self.enabled)
            return [encode(s, 'T', st, int(self.cur[0]), int(self.cur[1]), self.tgt[0], self.tgt[1], int(self.wd),
                           self.rx_ok % 100000, self.rx_bad % 100000)]
        if c == 'C':
            if self.enabled: return [encode(s, 'N', 'STATE')]
            self.cfg[a[0]] = [a[1], a[2], a[3], a[4]]
            return [encode(s, 'A', 'C')]
        if c == 'W':
            if self.enabled: return [encode(s, 'N', 'STATE')]
            return [encode(s, 'A', 'W')]
        if c == 'V':
            return [encode(s, 'V', 1, 1)]
        return [encode(0, 'N', 'CMD')]

    def output_us(self):
        self.tick()
        return (self.cur[0], self.cur[1]) if self.enabled else None


class ServoLink:
    """Request/reply over a line transport. Subclasses provide _write(bytes) and _readline(timeout)."""
    mode = 'base'

    def __init__(self, reply_timeout=0.08, max_failures=3):
        self.seq = 0
        self.timeout = reply_timeout
        self.max_failures = max_failures
        self.failures = 0
        self.last_rtt = None
        self.last_reply = None

    def request(self, cmd, *args):
        self.seq = (self.seq + 1) % 65536
        line = encode(self.seq, cmd, *args)
        t0 = time.monotonic()
        try:
            self._write(line)
            deadline = t0 + self.timeout
            while True:
                left = deadline - time.monotonic()
                raw = self._readline(max(left, 0.0))
                if raw is None:
                    raise LinkError(f'timeout waiting for reply to {cmd}')
                try:
                    f = parse(raw, 'to_host')
                except ProtocolError:
                    continue                          # garbage on the line: ignore, keep waiting
                if f.cmd == 'N':
                    raise LinkError(f'NAK {f.args[0] if f.args else "?"} for {cmd}')
                if f.seq == self.seq:
                    break
        except LinkError:
            self.failures += 1
            raise
        except Exception as e:                        # transport exception (port unplugged, ...)
            self.failures += 1
            raise LinkError(str(e)) from e
        self.failures = 0
        self.last_rtt = time.monotonic() - t0
        self.last_reply = f
        return f

    # convenience wrappers ------------------------------------------------------------------------
    def position(self, pan_us, tilt_us):
        if not (PULSE_ABS_MIN <= pan_us <= PULSE_ABS_MAX and PULSE_ABS_MIN <= tilt_us <= PULSE_ABS_MAX):
            raise LinkError('pulse outside the absolute window')   # never sent
        return self.request('P', int(pan_us), int(tilt_us))

    def stop(self): return self.request('S')
    def home(self): return self.request('H')
    def enable(self): return self.request('E')
    def disable(self): return self.request('D')
    def estop(self): return self.request('X')
    def reset_estop(self): return self.request('R')
    def version(self): return self.request('V')

    def status(self):
        f = self.request('Q')
        keys = ('state', 'pan_us', 'tilt_us', 'pan_target_us', 'tilt_target_us', 'watchdog', 'rx_ok', 'rx_bad')
        return dict(zip(keys, f.args))

    def configure_axis(self, axis, lo, hi, neutral, rate):
        return self.request('C', axis, lo, hi, neutral, rate)

    def save(self): return self.request('W')
    def close(self): pass


class MockLink(ServoLink):
    mode = 'mock'

    def __init__(self, clock=time.monotonic, **kw):
        super().__init__(**kw)
        self.fw = FirmwareEmulator(clock)
        self._rx = collections.deque()
        self.fail_after = None                     # test hook: simulate a dead link after N requests
        self.sent = 0

    def _write(self, line):
        self.sent += 1
        if self.fail_after is not None and self.sent > self.fail_after:
            return                                  # bytes vanish: the reply will time out
        self._rx.extend(self.fw.handle_line(line))

    def _readline(self, timeout):
        return self._rx.popleft() if self._rx else None


class SerialLink(ServoLink):
    mode = 'real'

    def __init__(self, port, baud=115200, boot_wait_s=2.0, **kw):
        super().__init__(**kw)
        try:
            import serial
        except ImportError as e:
            raise LinkError('pyserial not installed: pip install pyserial') from e
        if not port:
            raise LinkError('no serial port given (use --port, e.g. /dev/cu.usbserial-XXXX or COM5)')
        try:
            self.ser = serial.Serial(port, baud, timeout=0.01, write_timeout=0.2)
        except Exception as e:
            raise LinkError(f'cannot open {port}: {e}') from e
        time.sleep(boot_wait_s)                     # opening the port resets most ESP32 dev boards
        self.ser.reset_input_buffer()
        self._buf = b''

    def _write(self, line):
        self.ser.write(line)

    def _readline(self, timeout):
        end = time.monotonic() + timeout
        while True:
            i = self._buf.find(b'\n')
            if i >= 0:
                line, self._buf = self._buf[:i + 1], self._buf[i + 1:]
                return line
            if time.monotonic() >= end:
                return None
            chunk = self.ser.read(self.ser.in_waiting or 1)
            if chunk:
                self._buf += chunk
                if len(self._buf) > 4096:
                    self._buf = self._buf[-256:]

    def close(self):
        try:
            self.ser.close()
        except Exception:
            pass


def open_link(mode, cfg, clock=time.monotonic):
    s = cfg['serial']
    kw = dict(reply_timeout=s['reply_timeout_s'], max_failures=s['max_consecutive_failures'])
    if mode == 'mock':
        return MockLink(clock=clock, **kw)
    if mode == 'real':
        return SerialLink(s['port'], s['baud'], **kw)
    raise ValueError(f'unknown mode {mode}')

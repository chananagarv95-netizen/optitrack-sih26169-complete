"""Single-owner, synchronous API. No implicit ENABLE, retries, or background heartbeat."""
import math
import time
from .protocol import ProtocolError, decode_response, request
from .transport import open_transport

class CommandError(RuntimeError):
    def __init__(self, response):
        self.response = response
        super().__init__(f"{response['cmd']}: {response.get('error')} (state={response.get('state')})")

def centidegrees(value):
    if isinstance(value, bool) or not isinstance(value, (int, float)) or not math.isfinite(value):
        raise ValueError('Finite numeric degrees required')
    result = round(value * 100)
    if not -(2**31) <= result < 2**31:
        raise ValueError('Angle overflows protocol range')
    return result

class TrackerLink:
    def __init__(self, transport, timeout=.4):
        self.transport = transport; self.timeout = timeout
        self.sid = 0; self.seq = 0; self.armed = False; self.closed = False
    @classmethod
    def open(cls, port='mock', timeout=.4):
        return cls(open_transport(port), timeout)
    def command(self, command, *args):
        if self.closed:
            raise RuntimeError('Connection closed')
        if self.seq >= 0xFFFFFFFF:
            raise RuntimeError('Sequence exhausted; reconnect and HELLO explicitly')
        self.seq += 1
        sid = 0 if command == 'HELLO' else self.sid
        self.transport.write(request(sid, self.seq, command, *args))
        deadline = time.monotonic() + self.timeout
        while True:
            line = self.transport.readline(deadline)
            try:
                response = decode_response(line)
            except ProtocolError:
                # Ignore boot text/noise/corrupt replies; never infer a successful command.
                continue
            if response['seq'] != self.seq or response['cmd'] != command:
                continue
            if response['sid'] == 0:
                self.sid = 0
            if not response['ok']:
                raise CommandError(response)
            if command == 'HELLO':
                if response['sid'] == 0:
                    raise ProtocolError('HELLO did not establish a session')
                self.sid = response['sid']
            elif command not in ('STATUS', 'STOP', 'DISABLE', 'ESTOP', 'CLEAR') and response['sid'] != sid:
                raise ProtocolError('Response session changed')
            if command == 'ENABLE':
                self.armed = True
            elif command in ('STOP', 'DISABLE', 'ESTOP', 'CLEAR'):
                self.armed = False
            return response
    def hello(self): return self.command('HELLO')
    def enable(self): return self.command('ENABLE')
    def status(self): return self.command('STATUS')
    def ping(self): return self.command('PING')
    def stop(self): return self.command('STOP')
    def disable(self): return self.command('DISABLE')
    def estop(self): return self.command('ESTOP')
    def home(self): return self.command('HOME')
    def move_degrees(self, pan, tilt):
        return self.command('MOVE', centidegrees(pan), centidegrees(tilt))
    def close(self, stop=True):
        if self.closed:
            return
        try:
            if stop and self.armed:
                try: self.stop()
                except (OSError, TimeoutError, RuntimeError, ProtocolError): pass
        finally:
            self.transport.close(); self.closed = True
    def __enter__(self): return self
    def __exit__(self, *_): self.close()

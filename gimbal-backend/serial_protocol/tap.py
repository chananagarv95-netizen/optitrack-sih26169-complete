"""Wire tap: records every Codex protocol frame the host writes and every reply it reads, on the transport
that actually carries them (the mock ESP32's firmware core, or the real USB serial port). Evidence that the
ESP32 side receives exactly the generated pan/tilt commands. Wraps the Codex TrackerLink's public
`transport` attribute; the Codex code is not modified.

  tap = WireTap.install(actuator, 'runs/<run>/serial_wire.log')
  tap.moves  -> number of MOVE frames written;  tap.last_move_cd -> (pan_cd, tilt_cd) of the last one
"""
import time


class WireTap:
    def __init__(self, inner, path, clock=time.monotonic):
        self.inner, self.clock = inner, clock
        self.f = open(path, 'w', buffering=1)
        self.moves = 0
        self.writes = 0
        self.replies = 0
        self.last_move_cd = None
        self.last_move_servo_deg = None                  # cardboard firmware
        self.commands = {}

    @classmethod
    def install(cls, actuator, path):
        link = getattr(actuator, 'link', None)
        if link is None or not hasattr(link, 'transport'):
            raise ValueError('actuator has no Codex link transport to tap')
        tap = cls(link.transport, path)
        link.transport = tap
        return tap

    def write(self, data):
        text = data.decode(errors='replace').rstrip()
        self.writes += 1
        parts = text.split(',')
        if not text.startswith('@'):                  # cardboard backup firmware: plain text "BOTH p t", "STOP", ...
            words = text.split()
            cmd = words[0] if words else ''
            self.commands[cmd] = self.commands.get(cmd, 0) + 1
            if cmd == 'BOTH' and len(words) == 3:
                self.moves += 1
                self.last_move_servo_deg = (int(words[1]), int(words[2]))
        elif len(parts) > 3:
            cmd = parts[3].split('*')[0]
            self.commands[cmd] = self.commands.get(cmd, 0) + 1
            if cmd == 'MOVE' and len(parts) >= 6:
                self.moves += 1
                try:
                    self.last_move_cd = (int(parts[4]), int(parts[5].split('*')[0]))
                except ValueError:
                    pass
        self.f.write(f'{self.clock():.6f} > {text}\n')
        return self.inner.write(data)

    def readline(self, deadline):
        line = self.inner.readline(deadline)
        self.replies += 1
        self.f.write(f'{self.clock():.6f} < {line.decode(errors="replace").rstrip()}\n')
        return line

    def summary(self):
        return {'frames_written': self.writes, 'replies_read': self.replies, 'moves': self.moves,
                'by_command': dict(self.commands), 'last_move_centideg': self.last_move_cd,
                **({'last_move_servo_deg': self.last_move_servo_deg} if self.last_move_servo_deg else {})}

    def close(self):
        self.f.close()

    def __getattr__(self, name):                   # query(), cut(), close() of the inner transport, etc.
        return getattr(self.inner, name)

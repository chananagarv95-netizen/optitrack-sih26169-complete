"""PHONE_SCRCPY: the phone's own camera streamed over USB/adb with scrcpy's server protocol (no scrcpy window, no
screen capture, no file, no v4l2 - macOS-safe).

  1. adb push <installed scrcpy-server> /data/local/tmp/scrcpy-server.jar  (its version must equal `scrcpy --version`)
  2. adb forward tcp:<free port> localabstract:scrcpy_<scid>
  3. adb shell CLASSPATH=... app_process / com.genymobile.scrcpy.Server <version> scid=.. tunnel_forward=true
         video_source=camera camera_facing=back|camera_id=N camera_size=WxH camera_fps=F audio=false control=false
  4. connect; read (scrcpy 4.x protocol, doc/develop.md): dummy byte, 64-byte device name, u32 codec id, then
     12-byte headers: session packet (MSB set: width, height) or media packet ([0][config][key][61-bit PTS us],
     u32 size) + payload
  5. H.264 Annex-B payloads -> `ffmpeg -f h264 -i pipe:0 ... -f rawvideo -pix_fmt bgr24 pipe:1`, decoded frames
     paired in order with their packet PTS (config packets carry no frame).

Latency: an Access Unit Delimiter is appended after every frame so ffmpeg's h264 parser emits the frame at once
instead of waiting for the next one; the decoder runs single-threaded (frame threads add frames of delay).

Timestamps (measured on the realme RMX5070, Android 16): the camera stamps frames with CLOCK_BOOTTIME
(android.sensor.info.timestampSource = REALTIME; `dumpsys media.camera` shows "last timestamp" ~ /proc/uptime), but
the camera service hands the ENCODER surface CLOCK_MONOTONIC timestamps (Timestamp base 0 = default), so the
scrcpy PTS is monotonic = boottime - total suspended time. Mapping to the Mac clock:
  * boottime - Mac monotonic: repeated `cat /proc/uptime` (BOOTTIME, 10 ms steps) round trips over ONE adb shell
    bound the offset to an interval [lo, hi] (width ~ best adb round trip, intersected over samples);
  * boottime - monotonic on the phone: `dumpsys meminfo -c --checkin` prints "time,<uptimeMillis>,<elapsedRealtime>"
    from one instant (1 ms steps).
capture_timestamp = pts [+ suspended] - (lo+hi)/2, the hypothesis (boottime or monotonic PTS) chosen by which
gives a plausible first-frame latency (0..2 s); the capture->host latency is known to +-((hi-lo)/2 + 1 ms).
"""
import collections
import random
import re
import socket
import struct
import subprocess
import threading
import time

import numpy as np

from .discovery import find_scrcpy_server, find_tool, parse_scrcpy_version, run
from .sources import CameraError, LatestFrameSource, _read_exact, _stats, _stop_process

REMOTE_JAR = '/data/local/tmp/scrcpy-server.jar'
CODECS = {0x68323634: 'h264', 0x68323635: 'h265', 0x00617631: 'av1', 0x00767038: 'vp8', 0x00767039: 'vp9'}
DEVICE_NAME_LEN = 64
AUD = b'\x00\x00\x00\x01\x09\xf0'                # H.264 access unit delimiter NAL
_PTS_MASK = (1 << 61) - 1


# ------------------------------------------------------------------ pure protocol parsing
def parse_header(b):
    """12-byte scrcpy video header -> session {'type','width','height','client_resized'} or
    media {'type','config','key_frame','pts_us','size'}."""
    if len(b) != 12:
        raise ValueError(f'header must be 12 bytes, got {len(b)}')
    first, size = struct.unpack('>QI', b)
    if first >> 63:
        flags, w, h = struct.unpack('>III', b)
        return {'type': 'session', 'width': w, 'height': h, 'client_resized': bool(flags & 1)}
    config = bool(first >> 62 & 1)
    return {'type': 'media', 'config': config, 'key_frame': bool(first >> 61 & 1),
            'pts_us': None if config else first & _PTS_MASK, 'size': size}


def read_preamble(read_exact, dummy_byte=True, device_meta=True):
    """Start of the video socket -> (device_name, codec). read_exact(n) returns n bytes or None at EOF."""
    if dummy_byte:
        b = read_exact(1)
        if b is None:
            raise EOFError('connection closed before the dummy byte')
    name = ''
    if device_meta:
        b = read_exact(DEVICE_NAME_LEN)
        if b is None:
            raise EOFError('connection closed in device meta')
        name = bytes(b).split(b'\0', 1)[0].decode(errors='replace')
    b = read_exact(4)
    if b is None:
        raise EOFError('connection closed before the codec id')
    cid = struct.unpack('>I', b)[0]
    if cid in (0, 1):
        raise CameraError('scrcpy server disabled the video stream' if cid == 0 else
                          'scrcpy server reported a configuration error (see its log)')
    if cid not in CODECS:
        raise ValueError(f'unknown codec id 0x{cid:08x}')
    return name, CODECS[cid]


def iter_packets(read_exact):
    """Yields header dicts; media packets carry 'data'. Stops at EOF."""
    while True:
        b = read_exact(12)
        if b is None:
            return
        h = parse_header(bytes(b))
        if h['type'] == 'media':
            data = read_exact(h['size'])
            if data is None:
                return
            h['data'] = bytes(data)
        yield h


def offset_window(samples, resolution=0.01):
    """Clock offset (device - host) interval from round trips [(t_send, t_recv, device_value)], where the device
    value is floored to `resolution` (/proc/uptime: 10 ms). Returns (lo, hi) or None if inconsistent."""
    lo, hi = -float('inf'), float('inf')
    for t0, t1, u in samples:
        lo, hi = max(lo, u - t1), min(hi, u + resolution - t0)
    return (lo, hi) if samples and lo <= hi else None


# ------------------------------------------------------------------ live helpers
def probe_clock_offset(adb, serial, samples=80, timeout=15.0):
    """Round-trips `cat /proc/uptime` over ONE adb shell. Returns {'lo','hi','rtt_min_ms','n'} or {'error'}."""
    p = subprocess.Popen([adb, '-s', serial, 'shell', '-T'], stdin=subprocess.PIPE, stdout=subprocess.PIPE,
                         stderr=subprocess.DEVNULL, bufsize=0)
    got, rtts, deadline = [], [], time.monotonic() + timeout
    try:
        for i in range(samples):
            if time.monotonic() > deadline:
                break
            t0 = time.monotonic()
            p.stdin.write(b'cat /proc/uptime\n')
            line = b''
            while not line.endswith(b'\n'):
                c = p.stdout.read(1)
                if not c:
                    return {'error': 'adb shell closed during clock probe'}
                line += c
            t1 = time.monotonic()
            try:
                got.append((t0, t1, float(line.split()[0])))
                rtts.append(t1 - t0)
            except (ValueError, IndexError):
                pass
            time.sleep(0.0017 * (i % 7))           # spread the sample phase across the 10 ms quantum
    except OSError as e:
        return {'error': str(e)}
    finally:
        p.kill()
        p.wait(2)
    w = offset_window(got)
    if not w:
        return {'error': f'inconsistent clock samples ({len(got)})'}
    r = run([adb, '-s', serial, 'shell', 'dumpsys meminfo -c --checkin | head -2'], 15)
    m = re.search(r'^time,(\d+),(\d+)', r['out'], re.M)
    return {'lo': w[0], 'hi': w[1], 'rtt_min_ms': min(rtts) * 1e3, 'n': len(got),
            'suspended_s': (int(m.group(2)) - int(m.group(1))) / 1e3 if m else None}


def decoder_cmd(ffmpeg):
    """Low-delay H.264 Annex-B -> bgr24 decoder. NOT -fflags nobuffer: with it this ffmpeg (8.x) emits no frames."""
    return [ffmpeg, '-nostdin', '-hide_banner', '-loglevel', 'error', '-flags', 'low_delay', '-probesize', '32',
            '-analyzeduration', '0', '-threads', '1', '-f', 'h264', '-i', 'pipe:0', '-threads', '1',
            '-fps_mode', 'passthrough', '-pix_fmt', 'bgr24', '-f', 'rawvideo', 'pipe:1']


def _free_forward(adb, serial, name):
    r = run([adb, '-s', serial, 'forward', 'tcp:0', f'localabstract:{name}'], 10)
    if r['error'] or r['rc'] != 0 or not r['out'].strip().isdigit():
        raise CameraError(f'adb forward failed: {r["error"] or r["err"].strip() or r["out"].strip()}')
    return int(r['out'].strip())


class ScrcpyCameraSource(LatestFrameSource):
    def __init__(self, serial=None, phone_camera_id=None, facing='back', width=1280, height=720, fps=30,
                 orientation=None, bit_rate=8_000_000, adb=None, ffmpeg=None, scrcpy=None, server=None,
                 startup_timeout=20.0, clock_sync=True, codec_options=None):
        self.codec_options = codec_options
        self.adb = adb or find_tool('adb')
        self.ffmpeg = ffmpeg or find_tool('ffmpeg')
        scrcpy = scrcpy or find_tool('scrcpy')
        if not self.adb:
            raise CameraError('adb not found: install Android platform-tools (brew install android-platform-tools)')
        if not self.ffmpeg:
            raise CameraError('ffmpeg not found: brew install ffmpeg')
        self.version = parse_scrcpy_version(run([scrcpy, '--version'], 10)['out']) if scrcpy else None
        self.server = server or find_scrcpy_server(scrcpy)
        if not (self.version and self.server):
            raise CameraError('scrcpy (client + matching server jar) not found: brew install scrcpy')
        if serial is None:
            from .discovery import parse_adb_devices
            devs = [d for d in parse_adb_devices(run([self.adb, 'devices', '-l'], 10)['out']) if d['state'] == 'device']
            if not devs:
                raise CameraError('no authorised adb device (see: python camera_diagnostic.py --phone)')
            serial = devs[0]['serial']
        self.serial = serial
        self.phone_camera_id, self.facing = phone_camera_id, facing
        cam = f'camera_id={phone_camera_id}' if phone_camera_id is not None else f'camera_facing={facing}'
        which = phone_camera_id if phone_camera_id is not None else facing
        self._init_state(f'{serial}:{which}', f'adb {serial} camera {which}', width, height, fps, orientation)
        try:
            self._start(cam, width, height, fps, bit_rate, startup_timeout, clock_sync)
        except BaseException:
            self.close()
            raise

    def _init_state(self, camera_id, device, width, height, fps, orientation):
        super().__init__('PHONE_SCRCPY', camera_id, device, width, height, fps, orientation)
        self._log = collections.deque(maxlen=80)
        self._fifo = collections.deque()          # (pts_us, t_packet_received) per fed frame, decode order
        self._fifo_cv = threading.Condition()
        self._dec = collections.deque(maxlen=900)  # decode latency samples (s)
        self.device_name = self.codec = None
        self.clock, self.sock, self.dec_proc, self.srv_proc, self.port = None, None, None, None, None
        self._threads = []
        self.pts_clock, self._shift = 'unmapped', None

    @classmethod
    def from_stream(cls, rfile, ffmpeg=None, fps=30, orientation=None, clock=None, dummy_byte=True,
                    startup_timeout=10.0):
        """Decode an already-open scrcpy video stream (file-like with readinto). Tests feed synthetic streams
        through the SAME reader/decoder/pairing code as the live phone path."""
        self = cls.__new__(cls)
        self._init_state('stream:0', 'scrcpy stream', None, None, fps, orientation)
        self.ffmpeg, self.clock, self._rfile = ffmpeg or find_tool('ffmpeg'), clock, rfile
        self.adb = self.serial = self.version = None
        try:
            self._read_stream_start(dummy_byte)
            self._start_decoding(startup_timeout)
        except BaseException:
            self.close()
            raise
        return self

    def _read_stream_start(self, dummy_byte):
        rx = lambda n: _read_exact(self._rfile, n)
        try:
            self.device_name, self.codec = read_preamble(rx, dummy_byte=dummy_byte)
        except (EOFError, ValueError, CameraError) as e:
            raise CameraError(self._explain(str(e))) from None
        h = parse_header(bytes(rx(12) or b'\0' * 12))  # the first video packet is the session packet
        if h['type'] != 'session':
            raise CameraError('expected a session packet first')
        self.stream_size = (h['width'], h['height'])

    def _start_decoding(self, startup_timeout):
        self.dec_cmd = decoder_cmd(self.ffmpeg)
        self.dec_proc = subprocess.Popen(self.dec_cmd, stdin=subprocess.PIPE, stdout=subprocess.PIPE,
                                         stderr=subprocess.PIPE, bufsize=0)
        for f in (self._socket_loop, self._decode_loop, self._dec_err_loop):
            self._spawn(f)
        self._wait_first_frame(startup_timeout, f'phone camera ({self.device_name})')

    def _start(self, cam, width, height, fps, bit_rate, startup_timeout, clock_sync):
        adb, s = self.adb, self.serial
        r = run([adb, '-s', s, 'push', self.server, REMOTE_JAR], 30)
        if r['error'] or r['rc'] != 0:
            raise CameraError(f'adb push of scrcpy-server failed: {r["error"] or r["err"].strip()}')
        if clock_sync:
            # ponytail: offset measured once per session; phone/Mac crystals drift (~20 ppm = ~1 ms/min), so for
            # sessions longer than ~10 min re-open the source or add a periodic re-probe.
            self.clock = probe_clock_offset(adb, s)
        scid = random.getrandbits(31)
        self.port = _free_forward(adb, s, f'scrcpy_{scid:08x}')
        args = [f'scid={scid:08x}', 'log_level=info', 'video=true', 'audio=false', 'control=false',
                'tunnel_forward=true', 'cleanup=true', 'power_on=false', 'video_source=camera', cam,
                f'camera_size={width}x{height}', f'camera_fps={int(round(fps))}', 'video_codec=h264',   # server parses an integer
                f'video_bit_rate={bit_rate}', 'send_device_meta=true', 'send_frame_meta=true',
                'send_dummy_byte=true', 'send_stream_meta=true']
        if self.codec_options:                    # MediaCodec keys, e.g. 'latency=1,priority=0'
            args.append(f'video_codec_options={self.codec_options}')
        self.server_cmd = f'CLASSPATH={REMOTE_JAR} app_process / com.genymobile.scrcpy.Server {self.version} ' + ' '.join(args)
        self.srv_proc = subprocess.Popen([adb, '-s', s, 'shell', self.server_cmd], stdin=subprocess.DEVNULL,
                                         stdout=subprocess.PIPE, stderr=subprocess.STDOUT, bufsize=0)
        self._spawn(self._server_log_loop)
        deadline = time.monotonic() + startup_timeout
        while True:                               # the forward accepts before the server listens: wait for the dummy byte
            if self.srv_proc.poll() is not None:
                raise CameraError(self._explain(f'scrcpy server exited (code {self.srv_proc.returncode})'))
            if time.monotonic() > deadline:
                raise CameraError(self._explain('scrcpy server did not answer'))
            sock = None
            try:
                sock = socket.create_connection(('127.0.0.1', self.port), timeout=2)
                sock.settimeout(5)
                if sock.recv(1):
                    break
            except OSError:
                pass
            if sock:
                sock.close()
            time.sleep(0.1)
        sock.settimeout(None)
        self.sock = sock
        self._rfile = sock.makefile('rb', buffering=0)
        self._read_stream_start(dummy_byte=False)  # the dummy byte was consumed by the connect loop
        self._start_decoding(startup_timeout)

    def _spawn(self, f):
        t = threading.Thread(target=f, daemon=True)
        t.start()
        self._threads.append(t)

    def _explain(self, msg):
        log = '\n'.join(self._log)
        hint = ''
        if re.search(r'camera.*(in use|disconnected|busy)|CameraAccessException|ERROR_CAMERA_IN_USE', log, re.I):
            hint = ' The phone camera is busy: close the camera app / turn off USB Webcam mode.'
        elif 'Camera id not found' in log or 'No camera' in log:
            hint = ' That camera does not exist: list them with scrcpy --list-cameras.'
        return f'{msg}.{hint} Server log: {log[-800:] or "(empty)"}'

    def _server_log_loop(self):
        for raw in iter(self.srv_proc.stdout.readline, b''):
            line = raw.decode(errors='replace').rstrip()
            if line:
                self._log.append(line)            # surfaced through _explain() when the stream fails

    def _dec_err_loop(self):
        for raw in iter(self.dec_proc.stderr.readline, b''):
            if raw.strip():
                self._log.append('[decoder] ' + raw.decode(errors='replace').rstrip())

    def _socket_loop(self):
        try:
            for h in iter_packets(lambda n: _read_exact(self._rfile, n)):
                if h['type'] == 'session':
                    if (h['width'], h['height']) != self.stream_size:
                        self._end(f'stream size changed to {h["width"]}x{h["height"]} (not supported)')
                        return
                    continue
                if h['config']:
                    self.dec_proc.stdin.write(h['data'])
                    continue
                with self._fifo_cv:
                    self._fifo.append((h['pts_us'], time.monotonic()))
                self.dec_proc.stdin.write(h['data'] + AUD)
            reason = 'phone stream ended (USB unplugged, phone locked or server stopped)'
        except (OSError, ValueError) as e:
            reason = f'phone stream error: {e}'
        self._eof_reason = self._explain(reason)
        try:
            self.dec_proc.stdin.close()           # let the decoder flush its last frames, then _decode_loop ends
        except OSError:
            pass

    def _decode_loop(self):
        w, h = self.stream_size
        c = self.clock or {}
        mid = (c['lo'] + c['hi']) / 2 if 'lo' in c else None
        while not self._ended:
            buf = _read_exact(self.dec_proc.stdout, w * h * 3)
            host_t = time.monotonic()
            if buf is None:
                self._end(getattr(self, '_eof_reason', None) or self._explain('decoder exited'))
                return
            with self._fifo_cv:
                if not self._fifo:
                    self._end('decoded frame without a packet (pairing lost)')
                    return
                pts_us, t_pkt = self._fifo.popleft()
            self._dec.append(host_t - t_pkt)
            pts = pts_us / 1e6
            cap = None
            if mid is not None:
                if self.pts_clock == 'unmapped':  # pick the PTS clock that gives a plausible first latency
                    shifts = {'device-boottime': 0.0}
                    if c.get('suspended_s') is not None:
                        shifts['device-monotonic'] = c['suspended_s']
                    tol = 0.5 * (c['hi'] - c['lo']) + 0.005
                    self.pts_clock = next((k for k, v in shifts.items() if -tol < host_t - (pts + v - mid) < 2.0),
                                          'unrelated')
                    self._shift = shifts.get(self.pts_clock)
                cap = pts + self._shift - mid if self._shift is not None else None
            self._publish(self._packet(np.frombuffer(buf, np.uint8).reshape(h, w, 3), host_t, cap, pts))

    def info(self):
        c = self.clock or {}
        return dict(super().info(), serial=self.serial, device_name=self.device_name, codec=self.codec,
                    scrcpy_version=self.version, pts_clock=self.pts_clock,
                    clock_offset_uncertainty_ms=round((c['hi'] - c['lo']) * 500 + 1, 1) if 'lo' in c else None,
                    clock_probe=c, decode_ms=_stats(list(self._dec)), decoder_queue=len(self._fifo))

    def close(self):
        self._end()
        if self.sock:
            try:
                self.sock.shutdown(socket.SHUT_RDWR)
            except OSError:
                pass
            self.sock.close()
        if self.dec_proc:
            try:
                self.dec_proc.stdin.close()
            except OSError:
                pass
        _stop_process(self.dec_proc)
        _stop_process(self.srv_proc)
        if self.port:
            run([self.adb, '-s', self.serial, 'forward', '--remove', f'tcp:{self.port}'], 5)
            self.port = None
        for t in self._threads:
            t.join(2)

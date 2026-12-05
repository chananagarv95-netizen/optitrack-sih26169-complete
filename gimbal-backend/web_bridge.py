"""Local link between demo_phone.py (phone camera + ESP32 + tracker, on this Mac) and the dashboard's GIMBAL tab (the
Vercel site or localhost). A website cannot reach USB devices, so the proven backend keeps the hardware and this link
only carries what the operator console shows and the buttons it offers:

  GET  /health                         -> {"bridge": "optitrack-gimbal"}              (no key: lets the page find the link)
  GET  /status?t=KEY                   -> the console's status + telemetry row + operator log, JSON
  GET  /stream/original.mjpg?t=KEY     -> the frames the detector processes (MJPEG)
  GET  /stream/tracked.mjpg?t=KEY      -> the same frames with the console's tracking overlays (MJPEG)
  GET  /frame/{original,tracked}.jpg?t=KEY
  POST /action?t=KEY  {"action": "TRACK"}   -> queued into demo_phone's own action handling (same rules as the console)

Safety: binds 127.0.0.1 only; every request except /health needs the per-run KEY printed in the terminal; a request
that carries an Origin must come from the OptiTrack dashboard (a random website cannot drive the servos); only the
console's actions are accepted. demo_phone.py holds the servos when the web console stops polling (see there).
"""
import json
import re
import secrets
import threading
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import parse_qs, urlparse

import cv2

ACTIONS = ('CALIBRATE', 'TEST', 'TRACK', 'HOLD', 'ESTOP', 'TOGGLE_TRACKER', 'CYCLE_SEARCH', 'HOME', 'RESET')
DASHBOARD = 'https://optitrack-red-demo.vercel.app'
ORIGIN_OK = re.compile(r'^(https://optitrack-red-demo(-[a-z0-9]+-garv-saarthi)?\.vercel\.app'
                       r'|http://(localhost|127\.0\.0\.1)(:\d+)?)$')


class WebBridge:
    def __init__(self, port=8765, token=None, extra_origins=(), jpeg_quality=80, max_width=1280):
        self.token = token or secrets.token_urlsafe(16)
        self.extra = set(extra_origins)
        self.quality, self.max_width = jpeg_quality, max_width
        self._cv = threading.Condition()
        self._jpeg = {'original': None, 'tracked': None}
        self._seq = 0
        self._status = b'{}'
        self._actions = []
        self.last_poll = None                                # monotonic time of the last authorised /status
        self.clients = 0
        bridge = self

        class Handler(BaseHTTPRequestHandler):
            def log_message(self, *a):                        # quiet: the terminal belongs to demo_phone
                pass

            def do_OPTIONS(self):
                o = self.headers.get('Origin')
                if not bridge.origin_ok(o):
                    return self._send(403, b'{"error": "origin not allowed"}')
                self.send_response(204)
                self._cors(o)
                self.send_header('Access-Control-Allow-Methods', 'GET, POST, OPTIONS')
                self.send_header('Access-Control-Allow-Headers', 'Content-Type')
                self.send_header('Access-Control-Max-Age', '600')
                self.end_headers()

            def do_GET(self):
                u = urlparse(self.path)
                if u.path == '/health':
                    return self._send(200, json.dumps({'bridge': 'optitrack-gimbal', 'dashboard': DASHBOARD}).encode())
                if not self._auth(u):
                    return
                if u.path == '/status':
                    bridge.last_poll = time.monotonic()
                    with bridge._cv:
                        body = bridge._status
                    return self._send(200, body)
                m = re.fullmatch(r'/(frame|stream)/(original|tracked)\.(jpg|mjpg)', u.path)
                if not m:
                    return self._send(404, b'{"error": "not found"}')
                kind, which = m.group(1), m.group(2)
                if kind == 'frame':
                    with bridge._cv:
                        jpg = bridge._jpeg[which]
                    if jpg is None:
                        return self._send(503, b'{"error": "no frame yet"}')
                    return self._send(200, jpg, 'image/jpeg')
                self._stream(which)

            def do_POST(self):
                u = urlparse(self.path)
                if u.path != '/action':
                    return self._send(404, b'{"error": "not found"}')
                if not self._auth(u):
                    return
                try:
                    n = min(int(self.headers.get('Content-Length') or 0), 4096)
                    action = json.loads(self.rfile.read(n) or b'{}').get('action')
                except (ValueError, AttributeError):
                    action = None
                if action not in ACTIONS:
                    return self._send(400, json.dumps({'error': f'unknown action {action!r}', 'actions': ACTIONS}).encode())
                with bridge._cv:
                    bridge._actions.append(action)
                self._send(200, json.dumps({'queued': action}).encode())

            # -------------------------------------------------------------- helpers
            def _auth(self, u):
                o = self.headers.get('Origin')
                if o is not None and not bridge.origin_ok(o):
                    self._send(403, b'{"error": "origin not allowed"}')
                    return False
                key = (parse_qs(u.query).get('t') or [''])[0]
                if not secrets.compare_digest(key.encode(), bridge.token.encode()):
                    self._send(403, b'{"error": "missing or wrong key (printed by demo_phone.py --web)"}')
                    return False
                return True

            def _cors(self, origin):
                if origin and bridge.origin_ok(origin):
                    self.send_header('Access-Control-Allow-Origin', origin)
                    self.send_header('Vary', 'Origin')
                    self.send_header('Access-Control-Allow-Private-Network', 'true')

            def _send(self, code, body, ctype='application/json'):
                self.send_response(code)
                self._cors(self.headers.get('Origin'))
                self.send_header('Content-Type', ctype)
                self.send_header('Content-Length', str(len(body)))
                self.send_header('Cache-Control', 'no-store')
                self.end_headers()
                self.wfile.write(body)

            def _stream(self, which):
                self.send_response(200)
                self._cors(self.headers.get('Origin'))
                self.send_header('Content-Type', 'multipart/x-mixed-replace; boundary=frame')
                self.send_header('Cache-Control', 'no-store')
                self.end_headers()
                seen = -1
                bridge.clients += 1
                try:
                    while not bridge.closed:
                        with bridge._cv:
                            bridge._cv.wait_for(lambda: bridge._seq != seen or bridge.closed, timeout=1.0)
                            jpg, seen = bridge._jpeg[which], bridge._seq
                        if jpg is None:
                            continue
                        self.wfile.write(b'--frame\r\nContent-Type: image/jpeg\r\nContent-Length: %d\r\n\r\n' % len(jpg))
                        self.wfile.write(jpg + b'\r\n')
                except (BrokenPipeError, ConnectionResetError):
                    pass
                finally:
                    bridge.clients -= 1

        self.closed = False
        self.server = ThreadingHTTPServer(('127.0.0.1', port), Handler)
        self.server.daemon_threads = True
        self.port = self.server.server_address[1]
        threading.Thread(target=self.server.serve_forever, daemon=True, name='web-bridge').start()

    def origin_ok(self, origin):
        return bool(origin) and (origin in self.extra or bool(ORIGIN_OK.match(origin)))

    @property
    def url(self):
        return f'http://127.0.0.1:{self.port}'

    def dashboard_link(self, dashboard=DASHBOARD):
        """Open this: the page reads the link address and the key from the #fragment (never sent to Vercel)."""
        return f'{dashboard}/dashboard#gimbal&bridge={self.url}&key={self.token}'

    def _encode(self, img):
        h, w = img.shape[:2]
        if w > self.max_width:
            img = cv2.resize(img, (self.max_width, int(round(h * self.max_width / w))), interpolation=cv2.INTER_AREA)
        ok, buf = cv2.imencode('.jpg', img, [cv2.IMWRITE_JPEG_QUALITY, self.quality])
        return buf.tobytes() if ok else None

    def publish(self, original, tracked, status):
        """original / tracked: BGR images (or None to keep the last); status: JSON-serialisable dict."""
        o = self._encode(original) if original is not None else None
        t = self._encode(tracked) if tracked is not None else None
        body = json.dumps(status, default=str, allow_nan=False).encode()
        with self._cv:
            if o is not None:
                self._jpeg['original'] = o
            if t is not None:
                self._jpeg['tracked'] = t
            self._status = body
            self._seq += 1
            self._cv.notify_all()

    def take_actions(self):
        with self._cv:
            out, self._actions = self._actions, []
        return out

    def idle_s(self, now=None):
        """Seconds since the web console last polled /status (None: it never connected)."""
        return None if self.last_poll is None else (now or time.monotonic()) - self.last_poll

    def close(self):
        self.closed = True
        with self._cv:
            self._cv.notify_all()
        self.server.shutdown()
        self.server.server_close()

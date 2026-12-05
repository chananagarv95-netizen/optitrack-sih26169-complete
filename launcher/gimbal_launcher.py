#!/usr/bin/env python3
"""Lets the dashboard's GIMBAL tab start and stop the gimbal backend (a web page cannot start programs on this Mac).

Run this ONCE in Terminal and leave the window open:
    python3 ~/SIH-Optical-Tracking-Phase1/GIMBAL-LAUNCHER/gimbal_launcher.py             # FINAL 3D gimbal, REAL servos
    python3 ~/SIH-Optical-Tracking-Phase1/GIMBAL-LAUNCHER/gimbal_launcher.py --mock      # MOCK ESP32: nothing moves
    python3 ~/SIH-Optical-Tracking-Phase1/GIMBAL-LAUNCHER/gimbal_launcher.py --cardboard # old cardboard backup gimbal
    ... gimbal_launcher.py -- --no-display                                                  # after --: extra demo_phone args
The page's START BACKEND then runs the fixed command below in OPTITRACK-FINAL-GIMBAL/software (cardboard:
OPTITRACK-REAL-CAMERA-IMPL/software). Its output prints in
this window, and the page gets that run's link and key and connects. STOP BACKEND is Ctrl-C to demo_phone.py: the
servos hold, the port closes and the run evidence is written. Ctrl-C here stops both.

Safety: binds 127.0.0.1 only, with the same dashboard-origin rule as web_bridge.py. Start and stop must come from the
dashboard, and the page cannot choose the command or its arguments. demo_phone.py starts in PREVIEW, so nothing moves
until TRACK. Its own --start-pose 0 0 move still runs when it starts, and the cardboard board HOMEs when its port opens.
  GET  /health -> {"launcher": "optitrack-gimbal", "running", "esp32", "mode", "gimbal", "link", "key"}
  POST /start  -> starts demo_phone.py --web; waits for its link + key
  POST /stop   -> SIGINT to demo_phone.py
"""
import json
import os
import re
import signal
import subprocess
import sys
import threading
import time
from collections import deque
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

SOFTWARE = os.environ.get('OPTITRACK_SOFTWARE') or os.path.expanduser('~/SIH-Optical-Tracking-Phase1/OPTITRACK-REAL-CAMERA-IMPL/software')
PORT = '/dev/cu.usbserial-5A770550981'
REAL = ['.venv/bin/python', 'demo_phone.py', '--mode', 'real', '--port', PORT, '--protocol', 'cardboard',
        '--profile', 'cardboard', '--colour', 'red', '--size', '1920x1080', '--search', 'hold', '--start-pose', '0', '0', '--web']
MOCK = ['.venv/bin/python', 'demo_phone.py', '--mode', 'mock', '--colour', 'red', '--size', '1920x1080', '--search', 'hold', '--web']
ORIGIN_OK = re.compile(r'^(https://optitrack-red-demo(-[a-z0-9]+-garv-saarthi)?\.vercel\.app'   # = web_bridge.ORIGIN_OK
                       r'|http://(localhost|127\.0\.0\.1)(:\d+)?)$')
LINK = re.compile(r'link (http://127\.0\.0\.1:\d+)\s+key (\S+)')
LISTEN = 8764
START_WAIT_S = 30

# DEFAULT (since 2026-10-04): the 3D-printed gimbal on the Codex firmware with its centre SAVED in the ESP32 (NVS) and
# profile codex3d (portrait camera, measured px/deg, background MOVE sender, 20 Hz). 1280x720 = the calibrated size and
# lower stream delay. --start-pose 0 0 arms at the saved centre at once, so the tilt never hangs limp in PREVIEW.
FINAL = ['.venv/bin/python', 'demo_phone.py', '--mode', 'real', '--port', PORT, '--protocol', 'codex', '--profile', 'codex3d',
         '--colour', 'red', '--size', '1280x720', '--search', 'hold', '--start-pose', '0', '0', '--web']
FINAL_MOCK = ['.venv/bin/python', 'demo_phone.py', '--mode', 'mock', '--profile', 'codex3d', '--colour', 'red', '--size', '1280x720',
              '--search', 'hold', '--web']
own, extra = (sys.argv[1:sys.argv.index('--')], sys.argv[sys.argv.index('--') + 1:]) if '--' in sys.argv else (sys.argv[1:], [])
mock, cardboard = '--mock' in own, '--cardboard' in own
final = not cardboard
if final and not os.environ.get('OPTITRACK_SOFTWARE'):
    SOFTWARE = os.path.expanduser('~/SIH-Optical-Tracking-Phase1/OPTITRACK-FINAL-GIMBAL/software')
cmd = ((FINAL_MOCK if final else MOCK) if mock else FINAL if final else REAL) + extra
lock = threading.Lock()
proc = None
run = {'link': None, 'key': None, 'tail': deque(maxlen=30)}


def pump(p, r):
    """Copy the backend's output into this terminal and pick out its link + key."""
    for line in p.stdout:
        sys.stdout.write(line)
        sys.stdout.flush()
        r['tail'].append(line.rstrip())
        m = LINK.search(line)
        if m:
            r['link'], r['key'] = m.group(1), m.group(2)


def running():
    return proc is not None and proc.poll() is None


def start():
    global proc, run
    with lock:
        if running():
            return 200, {'started': False, 'note': 'already running', 'link': run['link'], 'key': run['key']}
        if not mock and not os.path.exists(PORT):
            return 409, {'error': f'ESP32 not on USB ({PORT} missing): plug it in and press START again. Nothing was started.'}
        run = {'link': None, 'key': None, 'tail': deque(maxlen=30)}
        print(f'\n[launcher] starting: {" ".join(cmd)}\n', flush=True)
        proc = subprocess.Popen(cmd, cwd=SOFTWARE, stdin=subprocess.DEVNULL, stdout=subprocess.PIPE,
                                stderr=subprocess.STDOUT, text=True, bufsize=1, env={**os.environ, 'PYTHONUNBUFFERED': '1'},
                                start_new_session=True)       # Ctrl-C here reaches the backend once, via stop()
        p, r = proc, run
    threading.Thread(target=pump, args=(p, r), daemon=True).start()
    t0 = time.monotonic()
    while time.monotonic() - t0 < START_WAIT_S:
        if r['key']:
            return 200, {'started': True, 'link': r['link'], 'key': r['key']}
        if p.poll() is not None:
            time.sleep(0.2)                                   # let pump() read the last lines
            return 500, {'error': f'demo_phone.py exited (code {p.returncode}) before printing its link',
                         'output': list(r['tail'])[-12:]}
        time.sleep(0.1)
    return 504, {'error': f'no link from demo_phone.py after {START_WAIT_S} s; it is still running, see the launcher terminal',
                 'output': list(r['tail'])[-12:]}


def stop():
    with lock:
        if not running():
            return 200, {'stopped': False, 'note': 'not running'}
        p = proc
        p.send_signal(signal.SIGINT)                          # demo_phone: KeyboardInterrupt -> hold, close, write evidence
    try:
        p.wait(timeout=15)
    except subprocess.TimeoutExpired:
        return 202, {'stopped': False, 'note': 'Ctrl-C sent; still shutting down, see the launcher terminal'}
    return 200, {'stopped': True, 'code': p.returncode}


class Handler(BaseHTTPRequestHandler):
    def log_message(self, *a):
        pass

    def _send(self, code, obj):
        body = json.dumps(obj).encode()
        self.send_response(code)
        o = self.headers.get('Origin')
        if o and ORIGIN_OK.match(o):
            self.send_header('Access-Control-Allow-Origin', o)
            self.send_header('Vary', 'Origin')
            self.send_header('Access-Control-Allow-Private-Network', 'true')
        self.send_header('Content-Type', 'application/json')
        self.send_header('Content-Length', str(len(body)))
        self.send_header('Cache-Control', 'no-store')
        self.end_headers()
        self.wfile.write(body)

    def do_OPTIONS(self):
        o = self.headers.get('Origin')
        if not (o and ORIGIN_OK.match(o)):
            return self._send(403, {'error': 'origin not allowed'})
        self.send_response(204)
        self.send_header('Access-Control-Allow-Origin', o)
        self.send_header('Vary', 'Origin')
        self.send_header('Access-Control-Allow-Private-Network', 'true')
        self.send_header('Access-Control-Allow-Methods', 'GET, POST, OPTIONS')
        self.send_header('Access-Control-Allow-Headers', 'Content-Type')
        self.send_header('Access-Control-Max-Age', '600')
        self.end_headers()

    def do_GET(self):
        o = self.headers.get('Origin')
        if o and not ORIGIN_OK.match(o):
            return self._send(403, {'error': 'origin not allowed'})
        if self.path != '/health':
            return self._send(404, {'error': 'not found'})
        self._send(200, {'launcher': 'optitrack-gimbal', 'running': running(), 'esp32': os.path.exists(PORT),
                         'mode': 'mock' if mock else 'real', 'gimbal': 'final-3d' if final else 'cardboard', 'link': run['link'] if running() else None,
                         'key': run['key'] if running() else None})

    def do_POST(self):
        o = self.headers.get('Origin')
        if not (o and ORIGIN_OK.match(o)):                    # a browser always sends Origin on POST: only the dashboard
            return self._send(403, {'error': 'origin not allowed'})
        if self.path == '/start':
            return self._send(*start())
        if self.path == '/stop':
            return self._send(*stop())
        self._send(404, {'error': 'not found'})


if __name__ == '__main__':
    srv = ThreadingHTTPServer(('127.0.0.1', LISTEN), Handler)
    srv.daemon_threads = True
    print(f'GIMBAL LAUNCHER on http://127.0.0.1:{LISTEN} ({"MOCK ESP32: nothing moves" if mock else "REAL final 3D gimbal (Codex)" if final else "REAL cardboard gimbal"}). '
          f'Leave this open; press START BACKEND on the dashboard GIMBAL tab. Ctrl-C quits (and stops the backend).', flush=True)
    if final:
        print('  FINAL 3D gimbal: Codex firmware, profile codex3d, from', SOFTWARE, flush=True)
    try:
        srv.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        if running():
            stop()

"""web_bridge.py (the dashboard GIMBAL tab's local link) and demo_phone.py --web, without hardware: the synthetic camera
and the mock ESP32. Checks the safety rules (key, origin, action list) and that a web TRACK really drives the loop."""
import json
import re
import subprocess
import sys
import time
import urllib.error
import urllib.request
from pathlib import Path

import numpy as np
import pytest

from web_bridge import WebBridge

ROOT = Path(__file__).resolve().parents[1]
VERCEL = 'https://optitrack-red-demo.vercel.app'


def req(url, data=None, origin=None, timeout=5):
    r = urllib.request.Request(url, data=json.dumps(data).encode() if data is not None else None,
                               headers={'Content-Type': 'application/json', **({'Origin': origin} if origin else {})})
    try:
        with urllib.request.urlopen(r, timeout=timeout) as f:
            return f.status, f.read(), dict(f.headers)
    except urllib.error.HTTPError as e:
        return e.code, e.read(), dict(e.headers)


@pytest.fixture
def bridge():
    b = WebBridge(port=0)
    yield b
    b.close()


def test_key_origin_and_action_rules(bridge):
    u, k = bridge.url, bridge.token
    assert req(f'{u}/health')[0] == 200
    assert req(f'{u}/status')[0] == 403 and req(f'{u}/status?t=wrong')[0] == 403, 'no key, no data'
    code, _, h = req(f'{u}/status?t={k}', origin=VERCEL)
    assert code == 200 and h['Access-Control-Allow-Origin'] == VERCEL
    assert req(f'{u}/action?t={k}', {'action': 'TRACK'}, origin='https://evil.example')[0] == 403, 'other sites cannot move servos'
    assert req(f'{u}/action?t={k}', {'action': 'QUIT'}, origin=VERCEL)[0] == 400, 'only the console actions'
    assert req(f'{u}/action?t={k}', {'action': 'ESTOP'}, origin=VERCEL)[0] == 200
    assert req(f'{u}/action?t={k}', {'action': 'TRACK'}, origin='http://localhost:3017')[0] == 200
    assert bridge.take_actions() == ['ESTOP', 'TRACK'] and bridge.take_actions() == []
    assert bridge.origin_ok('https://optitrack-red-demo-qitdlh9dg-garv-saarthi.vercel.app')
    assert not bridge.origin_ok('https://optitrack-red-demo.vercel.app.evil.example')


def test_frames_status_and_mjpeg(bridge):
    u, k = bridge.url, bridge.token
    assert req(f'{u}/frame/original.jpg?t={k}')[0] == 503
    img = np.zeros((720, 1280, 3), np.uint8)
    bridge.publish(img, img[:360, :640], {'phase': 'PREVIEW', 'row': {'state': 'SEARCH'}})
    code, body, h = req(f'{u}/frame/tracked.jpg?t={k}')
    assert code == 200 and body[:2] == b'\xff\xd8' and h['Content-Type'] == 'image/jpeg'
    assert json.loads(req(f'{u}/status?t={k}')[1])['phase'] == 'PREVIEW' and bridge.idle_s() < 5
    with urllib.request.urlopen(f'{u}/stream/original.mjpg?t={k}', timeout=5) as f:
        assert f.headers['Content-Type'].startswith('multipart/x-mixed-replace')
        assert b'\xff\xd8' in f.read(4096)


def test_demo_phone_web_console_drives_the_loop(tmp_path):
    cfg = tmp_path / 'logs.json'
    cfg.write_text(json.dumps({'logging': {'directory': str(tmp_path / 'runs'), 'annotate_video': False}}))
    p = subprocess.Popen([sys.executable, '-u', 'demo_phone.py', '--camera', 'synthetic', '--size', '640x480', '--duration', '14',
                          '--no-display', '--no-record', '--config', str(cfg), '--web', '--web-port', '0'],
                         cwd=ROOT, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True)
    try:
        url = key = None
        for line in p.stdout:
            m = re.search(r'link (http://127\.0\.0\.1:\d+)\s+key (\S+)', line)
            if m:
                url, key = m.groups()
                break
        assert url, 'demo_phone --web prints the link and key'
        st = None
        for _ in range(80):                                   # wait for the first published frame
            code, body, _ = req(f'{url}/status?t={key}', origin=VERCEL)
            st = json.loads(body) if code == 200 else None
            if st and st.get('row'):
                break
            time.sleep(0.1)
        assert st['phase'] == 'PREVIEW' and st['run_mode'] == 'SIMULATION' and st['actuator'] == 'MOCK_ESP32'
        assert {'camera', 'darkhorse', 'layers', 'buttons_enabled', 'row', 'notes', 'run'} <= set(st)
        assert req(f'{url}/action?t={key}', {'action': 'TRACK'}, origin=VERCEL)[0] == 200
        for _ in range(60):
            st = json.loads(req(f'{url}/status?t={key}', origin=VERCEL)[1])
            if st['phase'] == 'TRACKING':
                break
            time.sleep(0.1)
        assert st['phase'] == 'TRACKING', 'the web TRACK went through the console action handling'
        assert req(f'{url}/frame/tracked.jpg?t={key}')[1][:2] == b'\xff\xd8'
        time.sleep(3.6)                                       # stop polling: nobody is watching -> HOLD
        st = json.loads(req(f'{url}/status?t={key}', origin=VERCEL)[1])
        assert st['phase'] == 'HOLDING' and any('web console stopped polling' in n[1] for n in st['notes'])
    finally:
        p.wait(timeout=60)
    assert p.returncode == 0

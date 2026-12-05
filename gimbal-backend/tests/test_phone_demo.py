"""demo_phone.py end to end on the SYNTHETIC source (no phone, no hardware): tracker modes, mock ESP32 commands,
evidence record, replay, and the REAL_HARDWARE / Mac-webcam labelling rules. Real-phone runs are recorded in
docs/REAL_CAMERA_TEST_REPORT.md, not here."""
import json
import subprocess
import sys
from pathlib import Path

import pytest

from evidence import KINDS, run_kind

ROOT = Path(__file__).resolve().parents[1]


def demo(tmp_path, *args):
    cfg = tmp_path / 'logs.json'
    cfg.write_text(json.dumps({'logging': {'directory': str(tmp_path / 'runs'), 'annotate_video': False}}))
    r = subprocess.run([sys.executable, 'demo_phone.py', '--camera', 'synthetic', '--size', '640x480', '--duration', '4',
                        '--no-display', '--no-record', '--config', str(cfg), *args], cwd=ROOT, capture_output=True, text=True, timeout=180)
    runs = sorted((tmp_path / 'runs').glob('phone-*')) if (tmp_path / 'runs').exists() else []
    return r, runs[-1] if runs else None


@pytest.mark.parametrize('tracker', ['darkhorse', 'baseline'])
def test_demo_runs_tracker_mode_records_evidence_and_replays(tmp_path, tracker):
    r, run = demo(tmp_path, '--track', '--tracker', tracker)
    assert r.returncode == 0, r.stdout + r.stderr
    rec = json.loads((run / 'run.json').read_text())
    assert rec['kind'] == 'SIMULATION' and rec['label'] == KINDS['SIMULATION'] and rec['tracker_mode'] == tracker
    assert rec['actuator']['kind'] == 'MOCK_ESP32' and rec['camera']['label'] == 'SIMULATION'
    for k in ('run_id', 'config_sha256', 'software', 'search_mode', 'calibration_profile', 'metrics', 'decisions_sha256', 'artifacts'):
        assert k in rec, k
    assert rec['software']['darkhorse_runtime']['runtime_sha256']
    m = rec['metrics']
    assert m['frames'] > 60 and m['mock_esp32']['moves'] > 10 and m['mock_esp32']['by_command']['HELLO'] >= 1
    assert 'TRACK' in m['states'], m['states']
    wire = (run / 'serial_wire.log').read_text()
    assert ',MOVE,' in wire and '"cmd":"MOVE"' in wire
    rp = subprocess.run([sys.executable, 'replay_tracker.py', str(run)], cwd=ROOT, capture_output=True, text=True, timeout=120)
    assert rp.returncode == 0 and 'IDENTICAL' in rp.stdout, rp.stdout + rp.stderr
    if tracker == 'darkhorse':
        rows = [json.loads(l) for l in (run / 'darkhorse.jsonl').read_text().splitlines()]
        tracked = [x for x in rows if x['state'] == 'TRACK']
        assert tracked and all(x['sigma_deg'] and x['ellipse99_deg'] and x['covariance_deg2'] for x in tracked)
        assert rec['darkhorse']['describe']['lock_basis'].startswith('association'), 'mock ESP32 = fixed camera'


def test_preview_sends_no_motion_until_track(tmp_path):
    r, run = demo(tmp_path)                                 # no --track: PREVIEW for the whole run
    assert r.returncode == 0, r.stdout + r.stderr
    m = json.loads((run / 'run.json').read_text())['metrics']['mock_esp32']
    # Startup disabled: no HELLO/ENABLE/MOVE ever; the only frame is the pipeline's shutdown STOP (hold, never power-on).
    assert m['moves'] == 0 and set(m['by_command']) <= {'STOP'} and m['frames_written'] <= 1, m
    wire = (run / 'serial_wire.log').read_text()
    assert ',ENABLE' not in wire and ',MOVE' not in wire and '"pwm":false' in wire


def test_real_mode_requires_a_real_serial_port(tmp_path):
    r = subprocess.run([sys.executable, 'demo_phone.py', '--camera', 'synthetic', '--mode', 'real', '--no-display', '--duration', '1'],
                       cwd=ROOT, capture_output=True, text=True, timeout=60)
    assert r.returncode != 0 and 'needs --port' in (r.stdout + r.stderr)
    r = subprocess.run([sys.executable, 'demo_phone.py', '--camera', 'synthetic', '--mode', 'real', '--port', '/dev/cu.optitrack-none',
                        '--no-display', '--duration', '1'], cwd=ROOT, capture_output=True, text=True, timeout=60)
    assert r.returncode != 0 and 'Serial link failed' in (r.stdout + r.stderr) and 'Nothing was moved' in (r.stdout + r.stderr)


def test_run_kind_labels():
    assert run_kind('PHONE_SCRCPY', False) == 'PHONE_USB' and run_kind('PHONE_UVC', False) == 'PHONE_USB'
    assert run_kind('MAC_WEBCAM', False) == 'MAC_WEBCAM' and run_kind('FILE', False) == 'RECORDED'
    assert run_kind('SYNTHETIC', False) == 'SIMULATION' and run_kind('PHONE_UVC', True) == 'REAL_HARDWARE'
    with pytest.raises(ValueError):
        run_kind('FILE', True)                              # a recording can never be a hardware run
    assert 'MOCK' in KINDS['PHONE_USB'] and 'REAL' in KINDS['REAL_HARDWARE'] and 'no phone' in KINDS['MAC_WEBCAM']

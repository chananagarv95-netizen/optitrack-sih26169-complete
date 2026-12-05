"""tracking_report.py on a hand-made telemetry file: reachable filter, end stops, held vs moving split, lock count."""
import csv
import json

import pytest

from tracking_report import report

COLS = ['timestamp', 'frame', 'detected', 'err_pan_deg', 'err_tilt_deg', 'pan_command', 'tilt_command', 'fw_pan_deg',
        'fw_tilt_deg', 'state', 'event', 'fps', 'serial_rtt_ms']


def test_report(tmp_path):
    rows = [dict(timestamp=0.0, frame=0, detected=0, state='SEARCH', event='')]
    t = 0.0
    for i in range(20):                                  # held target 1 deg right of centre, gimbal at 0: 1 deg error
        t += 0.033
        rows.append(dict(timestamp=t, frame=i + 1, detected=1, err_pan_deg=1.0, err_tilt_deg=0.0, pan_command=0, tilt_command=0,
                         fw_pan_deg=0, fw_tilt_deg=0, state='TRACK' if i >= 10 else 'ACQUIRE', event='ARM' if i == 0 else '', fps=30))
    for i in range(10):                                  # moving target (+0.33 deg per frame = 10 deg/s), 3 deg error
        t += 0.033
        rows.append(dict(timestamp=t, frame=30 + i, detected=1, err_pan_deg=3.0, err_tilt_deg=0.0, pan_command=i * 0.33,
                         tilt_command=0, fw_pan_deg=i * 0.33, fw_tilt_deg=0, state='ACQUIRE', event='', fps=30))
    t += 0.033                                           # out of reach: at the left stop with the dot 10 deg further left
    rows.append(dict(timestamp=t, frame=50, detected=1, err_pan_deg=-10.0, err_tilt_deg=0.0, pan_command=-20, tilt_command=0,
                     fw_pan_deg=-20, fw_tilt_deg=0, state='REACQUIRE', event='', fps=30))
    with open(tmp_path / 'telemetry.csv', 'w', newline='') as f:
        w = csv.DictWriter(f, COLS, restval='')
        w.writeheader(); w.writerows(rows)
    (tmp_path / 'config_used.json').write_text(json.dumps({'serial': {'cardboard': {'pan_gain': 1.0, 'tilt_gain': 0.876}}}))
    r = report(tmp_path)
    assert r['pointing_error_reachable']['n'] == 30, 'the unreachable frame is excluded'
    assert r['held_target']['median_deg'] == pytest.approx(1.0) and r['moving_target']['median_deg'] == pytest.approx(3.0)
    assert r['lock'] == {'track_frames': 10, 'locks': 1, 'longest_lock_frames': 10, 'first_lock_after_track_s': pytest.approx(0.33, abs=0.01)}
    assert r['frames_at_end_stop_pct'] == pytest.approx(100 / 31) and r['window_deg']['tilt'] == pytest.approx(17.52)

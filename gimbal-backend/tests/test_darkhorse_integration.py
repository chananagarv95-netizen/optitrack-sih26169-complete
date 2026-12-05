"""DARKHORSE tracker mode: the vendored Tier-1 runtime really executes inside the hardware pipeline.
SIMULATED / SOFTWARE-ONLY: synthetic camera, modelled servo, the Codex firmware core as the ESP32."""
import hashlib
import json
import math
from pathlib import Path

import pytest

import config
from calibration.model import CameraModel, ServoMap
from pipeline import TrackingPipeline
from serial_protocol.actuators import open_actuator
from serial_protocol.tap import WireTap
from simulation import sim
from tracker.darkhorse import RUNTIME, DarkhorseTracker, runtime_manifest

ROOT = Path(__file__).resolve().parents[1]
SC = {s.name: s for s in sim.qualification_scenarios()}


def dh_cfg(search_mode='spiral', **extra):
    base = config.load(use_calibration=False)
    return config.with_overrides(sim.sim_config(base), {'tracker': {'mode': 'darkhorse'}, 'darkhorse': {'search_mode': search_mode, **extra}})


def tracker(search_mode='spiral'):
    cfg = dh_cfg(search_mode)
    return DarkhorseTracker(cfg, CameraModel(cfg['calibration']), ServoMap(cfg['servo']), 30.0)


def test_vendored_runtime_matches_its_manifest():
    m = runtime_manifest()
    assert m and m['entry'] == 'backend/darkhorse-sidecar.js' and not m['source_dirty']
    for f in m['files']:
        assert hashlib.sha256((RUNTIME / f['path']).read_bytes()).hexdigest() == f['sha256'], f['path']


def test_state_sequence_reasons_and_uncertainty():
    trk = tracker('spiral')
    try:
        assert trk.describe['search_mode'] == 'spiral' and trk.describe['promoted'] is False
        assert {r['row'] for r in trk.envelope['rows']} >= {'PS-16 acquisition', 'PS-17 tracking error'}
        seen, t = [], 50.0
        target = (10.0, 5.0)
        for k in range(30 * 12):
            t += 1 / 30
            visible = not (3.0 < k / 30 < 7.0)
            trk.set_pose((0.0, 0.0) if not trk.has_track() else trk.estimate())   # ideal servo: points at the estimate
            s = trk.update(t, target if visible else None, 1.0)
            seen.append((s, trk.telemetry()))
        states = [s for s, _ in seen]
        for a, b in (('ACQUIRE', 'TRACK'), ('TRACK', 'DEGRADED'), ('DEGRADED', 'LOST'), ('LOST', 'REACQUIRE')):
            assert a in states and b in states[states.index(a):], (a, b)
        reasons = {d['reason'] for _, d in seen}
        assert {'CANDIDATE', 'ACQUIRED', 'DROPOUT', 'SEARCH_COLD'} <= reasons
        tracked = [d for s, d in seen if s == 'TRACK']
        assert all(d['sigma_deg'] and d['ellipse99_deg'] and d['covariance_deg2'] for d in tracked)
        assert any(d['nis'] is not None for d in tracked) and tracked[-1]['consistency'] in ('INSUFFICIENT', 'CONSISTENT', 'OVERCONFIDENT', 'UNDERCONFIDENT')
        lost = [d for s, d in seen if s == 'LOST']
        assert lost and all(d['search'] and d['search']['setpoint_deg'] for d in lost), 'spiral search setpoints while LOST'
    finally:
        trk.close()


def test_hold_mode_never_issues_search_setpoints():
    trk = tracker('hold')
    try:
        for k in range(90):
            trk.set_pose((0.0, 0.0))
            trk.update(10 + k / 30, None, 0.0)
            assert trk.search_setpoint() is None
        assert trk.state == 'SEARCH'
    finally:
        trk.close()


@pytest.fixture(scope='module')
def dh_runs():
    cfg = dh_cfg('spiral')
    out = {}
    for name in ('temporary_disappearance', 'complete_loss'):
        runs = [sim.run(SC[name], cfg, protocol='codex') for _ in range(2)]
        out[name] = (runs, sim.run.last)
    return out


def test_pipeline_darkhorse_closed_loop_through_firmware_core(dh_runs):
    (rows, truth), _ = dh_runs['temporary_disappearance'][0][0], None
    m = sim.qualification_metrics(rows, truth, dh_runs['temporary_disappearance'][1], 30.0)
    assert m['detection_rate_pct'] > 95 and m['false_lock_events'] == 0 and not m['safe_stop']
    assert m['tracking_continuity_pct'] > 90 and m['command_rate_hz'] > 10
    assert {'TRACK', 'DEGRADED'} <= {r.state for r in rows}


def test_darkhorse_closed_loop_is_deterministic(dh_runs):
    digest = lambda rows: hashlib.sha256(repr([[None if isinstance(v, float) and math.isnan(v) else v for v in r.__dict__.values()] for r in rows]).encode()).hexdigest()
    for name, (runs, _) in dh_runs.items():
        assert digest(runs[0][0]) == digest(runs[1][0]), name


def moves_during_dropout(rows):
    return sum(r.state == q.state == 'DEGRADED' and (r.pan_cmd_deg, r.tilt_cmd_deg) != (q.pan_cmd_deg, q.tilt_cmd_deg)
               for q, r in zip(rows, rows[1:]))


def test_dropout_holds_the_servos_unless_coast_motion(dh_runs):
    rows = dh_runs['temporary_disappearance'][0][0][0]
    assert 'DEGRADED' in {r.state for r in rows} and moves_during_dropout(rows) == 0, 'default: HOLD on dropout'
    coast = sim.run(SC['temporary_disappearance'], dh_cfg('spiral', coast_motion=True), protocol='codex')[0]
    assert moves_during_dropout(coast) > 0, 'coast_motion=true: the servos follow the coasting prediction (Tier-1 sim)'


def test_complete_loss_searches_then_holds_safely(dh_runs):
    rows = dh_runs['complete_loss'][0][0][0]
    states = [r.state for r in rows]
    assert 'LOST' in states and 'SAFE_STOP' not in states


def test_runtime_death_latches_safe_stop_and_holds():
    cfg = dh_cfg('spiral')
    clock = sim.SimClock()
    act = open_actuator('codex', 'sim', cfg, clock=clock)
    pipe = TrackingPipeline(cfg, act, (sim.W, sim.H), clock=clock, sleep=lambda s: setattr(clock, 't', clock.t + s))
    pipe.start()
    import numpy as np
    frame = np.zeros((sim.H, sim.W, 3), np.uint8)
    pipe.process(0, frame, clock.t)
    pipe.trk.proc.kill(); pipe.trk.proc.wait()
    clock.t += 1 / 30
    row = pipe.process(1, frame, clock.t)
    assert row.state == 'SAFE_STOP' and 'darkhorse runtime' in pipe.note and not pipe.link_ok
    st = act.query()
    assert st[1] == 1, 'PWM stays on (HOLD), the payload is not dropped'
    pipe.shutdown()


def test_mock_esp32_receives_the_generated_commands(tmp_path):
    cfg = config.load(use_calibration=False)
    act = open_actuator('codex', 'mock', cfg)
    tap = WireTap.install(act, tmp_path / 'wire.log')
    try:
        act.arm()
        fw = act.move(1.5, -2.25)
        assert tap.moves == 1 and tap.last_move_cd == (150, -225)
        text = (tmp_path / 'wire.log').read_text()
        assert ',MOVE,150,-225*' in text                          # the frame on the wire
        move_reply = [l for l in text.splitlines() if l.split(' ', 2)[1] == '<' and '"cmd":"MOVE"' in l]
        assert move_reply and '"target_cd":[150,-225]' in move_reply[0] and '"ok":true' in move_reply[0]   # firmware accepted it
        assert fw is not None
        s = tap.summary()
        assert s['by_command'].get('HELLO') and s['by_command'].get('ENABLE') and s['moves'] == 1
    finally:
        act.close(); tap.close()


def test_baseline_mode_is_bit_identical_to_the_original_release():
    ref = json.loads((ROOT / 'tests' / 'fixtures' / 'baseline_sim_digests.json').read_text())['scenarios']
    import simulate
    base = sim.sim_config(config.load(use_calibration=False))
    assert base['tracker']['mode'] == 'baseline'
    for name in ('stationary', 'temporary_disappearance', 'serial_timeout'):
        rows, _ = sim.run(SC[name], base, protocol='codex')
        assert simulate.row_digest(rows) == ref[name], name

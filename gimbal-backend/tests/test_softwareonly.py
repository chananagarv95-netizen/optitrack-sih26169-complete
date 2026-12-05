"""Software-only qualification tests: component chain, calibration profiles, configuration validation, replay
determinism, failure handling, dashboard and CLI tools. No hardware; the ESP32 is the Codex firmware core compiled
on this machine (simulated clock) or its wall-clock mock."""
import csv
import json
import math
import subprocess
import sys
from pathlib import Path

import cv2
import numpy as np
import pytest

import config
from calibration.profile import make_profile
from pipeline import TrackingPipeline, CSV_REQUIRED
from serial_protocol.actuators import open_actuator, CodexActuator
from simulation import sim
from tracker.controller import CommandController
from tracker.state_machine import TargetTracker
from calibration.model import CameraModel, ServoMap
from vision.detector import LaserDetector

ROOT = Path(__file__).resolve().parents[1]


def frame_with_dot(x, y, seed=0):
    return sim.Renderer(seed).render([(x, y)])


def codex_pipe(cfg=None, home=False, profile=True):
    cfg = cfg or sim.sim_config()
    clock = sim.SimClock()
    act = open_actuator('codex', 'sim', cfg, clock=clock)
    if profile:
        act.hello()
        for ax, v in sim.SIM_FIRMWARE_PROFILE.items():
            act.calibrate_axis(ax, *v)
    pipe = TrackingPipeline(cfg, act, (sim.W, sim.H), clock=clock, sleep=lambda s: setattr(clock, 't', clock.t + s))
    pipe.start(home=home)
    return pipe, act, clock


# ------------------------------------------------------------------ component chain
def test_detector_to_tracker():
    cfg = sim.sim_config()
    det, trk, cam = LaserDetector(cfg['detector']), TargetTracker(cfg['tracker']), CameraModel(cfg['calibration'])
    for k in range(10):
        d, _ = det.detect(frame_with_dot(400.0, 120.0, k))
        a = cam.pixel_to_angle(d.x, d.y)
        trk.update(k / 30, a, d.confidence)
    truth = cam.pixel_to_angle(400.0, 120.0)
    assert trk.state == 'TRACK' and math.dist(trk.estimate(), truth) < 0.1


def test_tracker_to_controller():
    cfg = sim.sim_config()
    trk = TargetTracker(cfg['tracker'])
    for k in range(10):
        trk.update(k / 30, (10.0, -4.0), 0.9)
    ctl = CommandController(cfg['control'], ServoMap(cfg['servo']))
    cmds = [ctl.step(trk.predicted(0.0), 1 / 30, trk.velocity()) for _ in range(90)]
    steps = [math.dist(a, b) for a, b in zip([(0, 0)] + cmds, cmds)]
    assert max(steps) <= cfg['control']['max_rate_deg_s'] / 30 * math.sqrt(2) + 1e-9     # rate-limited per axis
    assert math.dist(cmds[-1], (10.0, -4.0)) < 0.5                                         # converges on the target


def test_controller_to_serial_with_zero_trims():
    cfg = config.with_overrides(sim.sim_config(), {'calibration': {'pan_zero_deg': 2.0, 'tilt_zero_deg': -1.0}})
    pipe, act, clock = codex_pipe(cfg)
    assert pipe.map.pan.max_deg == pytest.approx(45 - 2.0 - 0.02) and pipe.map.tilt.min_deg == pytest.approx(-30 + 1.0 + 0.02)
    for k in range(30):
        clock.t = 0.1 + k / 30
        row = pipe.process(k, frame_with_dot(420.0, 140.0), clock.t)
    st = act.status()
    logical = (row.pan_cmd_deg, row.tilt_cmd_deg)
    assert st['target_cd'] == [round((logical[0] + 2.0) * 100), round((logical[1] - 1.0) * 100)]   # trim added on the wire
    assert abs(row.fw_pan_deg - (st['commanded_cd'][0] / 100 - 2.0)) < 0.2                          # reply mapped back to logical


def test_serial_to_mock_esp32_realtime():
    a = CodexActuator('mock', sim.sim_config())
    info = a.arm()
    assert info['limits_deg'] == ((-10.0, 10.0), (-10.0, 10.0))
    a.move(1.0, -1.0)
    st = a.status()
    assert st['state'] == 'ENABLED' and st['target_cd'] == [100, -100] and st['feedback'] is False
    a.close(hold=True)


def test_stall_past_lease_rearms_without_fault():
    pipe, act, clock = codex_pipe()
    for k in range(20):
        clock.t = 0.1 + k / 30
        pipe.process(k, frame_with_dot(360.0, 170.0), clock.t)
    clock.t += 1.0                                          # the vision loop stalls for 1 s (> 500 ms lease)
    events = [pipe.process(20 + k, frame_with_dot(360.0, 170.0), clock.t + k / 30).event for k in range(6)]
    assert 'LEASE_EXPIRED' in events or 'ARM' in events
    assert pipe.link_ok and pipe.trk.state == 'TRACK'


def test_target_loss_sends_stop_and_firmware_holds():
    pipe, act, clock = codex_pipe()
    rend = sim.Renderer(1)
    rows = []
    for k in range(90):
        clock.t = 0.1 + k / 30
        rows.append(pipe.process(k, rend.render([(360.0, 170.0)] if k < 30 else None), clock.t))
    assert 'HOLD' in [r.event for r in rows]
    s = act.query()
    assert s[0] == 2 and s[1] == 1                          # STOPPED, PWM on


def test_host_limits_tighter_than_firmware_are_enforced():
    cfg = config.with_overrides(sim.sim_config(), {'servo': {'pan': {'min_deg': -5.0, 'max_deg': 5.0}}})
    pipe, act, clock = codex_pipe(cfg)
    pipe.trk.update(0.0, (30.0, 0.0), 0.9); pipe.trk.update(0.03, (30.0, 0.0), 0.9)
    for k in range(60):
        clock.t = 0.1 + k / 30
        pipe.trk.update(clock.t - 0.02, (30.0, 0.0), 0.9)
        row = pipe.process(k, sim.Renderer(0).render(None), clock.t)
    assert row.pan_cmd_deg <= 5.0 and act.status()['target_cd'][0] <= 500 and row.state != 'SAFE_STOP'


# ------------------------------------------------------------------ calibration profiles
@pytest.fixture
def cfgdir(tmp_path, monkeypatch):
    monkeypatch.setattr(config, 'CALIBRATION_FILE', tmp_path / 'calibration.json')
    monkeypatch.setattr(config, 'PROFILES', tmp_path / 'profiles')
    return tmp_path


def test_profile_provenance_and_precedence():
    base = config.load(use_calibration=False)
    p = make_profile(base, 1280, 720, {}, {'fov_h_deg': 66, 'fov_v_deg': 50})
    assert p['_calibration_meta']['provenance']['px_per_deg_pan'].startswith('ENTERED')
    step = {'ok': True, 'px_per_deg': 21.0, 'sign_ok': False}
    p = make_profile(base, 1280, 720, {'step_pan': step}, {'fov_h_deg': 66})
    assert p['calibration']['px_per_deg_pan'] == 21.0 and p['calibration']['pan_image_sign'] == -1
    assert p['_calibration_meta']['provenance']['px_per_deg_pan'] == 'MEASURED (step test)'
    assert p['_calibration_meta']['provenance']['px_per_deg_tilt'] == 'DEFAULT'
    with pytest.raises(ValueError):
        make_profile(base, 1280, 720, {}, {'pan_limits': [5, 20]})           # limits must straddle zero


def test_profile_save_load_activate_reset(cfgdir):
    base = config.load(use_calibration=False)
    prof = make_profile(base, 1280, 720, {}, {'fov_h_deg': 66, 'pan_limits': [-20, 20]})
    config.save_profile('bench', prof)
    assert config.list_profiles() == ['bench']
    config.activate_profile('bench')
    c = config.load()
    assert c['servo']['pan']['max_deg'] == 20 and c['calibration']['px_per_deg_pan'] == pytest.approx(prof['calibration']['px_per_deg_pan'])
    assert config.load(profile='bench')['servo']['pan']['min_deg'] == -20
    b1 = config.reset_calibration()
    config.activate_profile('bench')
    b2 = config.reset_calibration()
    assert b1 != b2 and b1.exists() and b2.exists()                          # backups never overwrite each other
    assert config.load()['servo']['pan']['max_deg'] == 45.0                  # back to defaults
    with pytest.raises(config.ConfigError):
        config.load(profile='missing')


def test_aim_point_offset_moves_the_zero_error():
    cfg = config.with_overrides(sim.sim_config(), {'calibration': {'aim_x': 400.0, 'aim_y': 120.0}})
    pipe, act, clock = codex_pipe(cfg)
    for k in range(15):
        clock.t = 0.1 + k / 30
        row = pipe.process(k, frame_with_dot(400.0, 120.0), clock.t)
    assert abs(row.err_x_px) < 0.5 and abs(row.err_y_px) < 0.5 and abs(row.err_pan_deg) < 0.05
    assert abs(row.pan_cmd_deg) < 0.2                        # dot already on the aim point: no motion demanded


# ------------------------------------------------------------------ configuration validation
def test_default_configuration_is_valid():
    config.validate(config.load(use_calibration=False))


@pytest.mark.parametrize('override,msg', [
    ({'control': {'kp': -1}}, 'control.kp'),
    ({'detector': {'colour': 'purple'}}, 'colour'),
    ({'servo': {'pan': {'min_deg': 10.0}}}, 'servo.pan.min_deg'),
    ({'serial': {'protocol': 'xyz'}}, 'protocol'),
    ({'tracker': {'confirm_frames': 'two'}}, 'confirm_frames'),
    ({'camera': {'width': 2.5}}, 'camera.width'),
    ({'simulation': {'firmware_profile': {'PAN': [1500, 1000]}}}, 'firmware_profile'),
])
def test_invalid_configuration_is_rejected(override, msg):
    with pytest.raises(config.ConfigError, match=msg):
        config.validate(config.with_overrides(config.load(use_calibration=False), override))


def test_missing_section_is_rejected():
    c = config.load(use_calibration=False)
    del c['tracker']
    with pytest.raises(config.ConfigError, match='tracker'):
        config.validate(c)


# ------------------------------------------------------------------ replay determinism (recorded video)
@pytest.fixture(scope='module')
def synthetic_video(tmp_path_factory):
    p = tmp_path_factory.mktemp('vid') / 'moving_dot.mp4'
    vw = cv2.VideoWriter(str(p), cv2.VideoWriter_fourcc(*'mp4v'), 30, (sim.W, sim.H))
    rend = sim.Renderer(5)
    for k in range(90):
        visible = not (40 <= k < 52)                        # 0.4 s gap
        vw.write(rend.render([(320 + 90 * math.sin(k / 15), 180 + 40 * math.cos(k / 20))] if visible else None))
    vw.release()
    return p


def test_video_replay_is_deterministic(synthetic_video, tmp_path):
    from video_runner import run_video
    cfg = sim.sim_config()
    s1 = run_video(synthetic_video, cfg, tmp_path / 'a', record=False, progress=False)
    s2 = run_video(synthetic_video, cfg, tmp_path / 'b', record=False, progress=False)
    assert s1['log_sha256'] == s2['log_sha256'] and s1['frames'] == 90
    assert (tmp_path / 'a' / 'telemetry.csv').read_text() .splitlines()[0].split(',')[:len(CSV_REQUIRED)] == [c for c, _ in CSV_REQUIRED]
    s3 = run_video(synthetic_video, config.with_overrides(cfg, {'control': {'kp': 0.3}}), tmp_path / 'c', record=False, progress=False)
    assert s3['log_sha256'] != s1['log_sha256']             # a real config change is visible in the digest


def test_replay_cli_verifies_a_recorded_run(synthetic_video, tmp_path):
    out = tmp_path / 'run'
    r = subprocess.run([sys.executable, 'demo_video.py', '--video', str(synthetic_video), '--out', str(out)], cwd=ROOT,
                       capture_output=True, text=True, timeout=300)
    assert r.returncode == 0, r.stderr
    for f in ('annotated.mp4', 'telemetry.csv', 'trajectory.csv', 'trajectory.png', 'summary.json', 'run_config.json'):
        assert (out / f).exists(), f
    s = json.loads((out / 'summary.json').read_text())
    assert s['software']['version'] and s['input']['sha256'] and s['calibration']
    r = subprocess.run([sys.executable, 'replay.py', '--run', str(out), '--out', str(tmp_path / 'rp')], cwd=ROOT,
                       capture_output=True, text=True, timeout=300)
    assert r.returncode == 0 and 'REPLAY IDENTICAL' in r.stdout, r.stdout + r.stderr


def test_video_skip_and_resolution(synthetic_video, tmp_path):
    from video_runner import run_video
    s = run_video(synthetic_video, sim.sim_config(), tmp_path / 's', width=320, height=180, skip=1, record=False, progress=False)
    assert s['frames'] == 45 and s['input']['processed_resolution'] == [320, 180]


# ------------------------------------------------------------------ failure handling
def test_invalid_frames_never_crash_and_count_as_misses():
    pipe, act, clock = codex_pipe()
    good = frame_with_dot(360.0, 170.0)
    bad = [None, np.zeros((sim.H, sim.W), np.uint8), np.zeros((10, 10, 3), np.uint8), good.astype(np.float32), 'junk']
    rows = []
    for k in range(20):
        clock.t = 0.1 + k / 30
        rows.append(pipe.process(k, good, clock.t))
    for j, b in enumerate(bad):
        clock.t += 1 / 30
        rows.append(pipe.process(20 + j, b, clock.t))
    assert pipe.invalid_frames == len(bad) and rows[-1].note == 'invalid frame' and rows[-1].detected == 0
    assert rows[-1].state in ('PREDICT', 'LOST') and pipe.link_ok


def test_video_end_and_missing_camera():
    from vision.camera import FrameSource
    with pytest.raises(RuntimeError):
        FrameSource('/nonexistent/video.mp4')


def test_detector_instability_does_not_make_the_tracker_jump():
    trk = TargetTracker(sim.sim_config()['tracker'])
    for k in range(15):
        trk.update(k / 30, (5.0, 2.0), 0.9)
    states = []
    for k in range(15, 45):                                  # flicker between the laser and a far-away spurious spot
        z = (5.0, 2.0) if k % 2 else (40.0, -25.0)
        states.append(trk.update(k / 30, z, 0.9))
    # every spurious frame is rejected as an outlier (-> PREDICT for that frame), every real one keeps TRACK
    assert set(states) <= {'TRACK', 'PREDICT'} and math.dist(trk.estimate(), (5.0, 2.0)) < 0.5 and trk.outliers >= 10


def test_tracker_reset_and_refusal_after_estop():
    pipe, act, clock = codex_pipe()
    for k in range(15):
        clock.t = 0.1 + k / 30
        pipe.process(k, frame_with_dot(360.0, 170.0), clock.t)
    assert pipe.trk.state == 'TRACK' and pipe.reset_tracker() and pipe.trk.state == 'SEARCH'
    pipe.emergency_stop()
    assert pipe.estopped and not pipe.reset_tracker() and pipe.trk.state == 'SAFE_STOP'
    assert act.query()[1] == 0                               # PWM off after e-stop


# ------------------------------------------------------------------ dashboard, simulation determinism, CLI
def test_dashboard_renders_all_states():
    from vision.dashboard import compose, FEED_W, PANEL_W
    pipe, act, clock = codex_pipe()
    row = pipe.process(0, frame_with_dot(300.0, 200.0), 0.1)
    for status in ({'estop': False}, {'estop': True, 'paused': True, 'fw_limits': ((-45, 45), (-30, 30)), 'fps_avg': float('nan')}):
        img = compose(frame_with_dot(300.0, 200.0), row, status)
        assert img.shape[1] == FEED_W + PANEL_W and img.dtype == np.uint8


def test_simulation_scenario_is_deterministic():
    from simulate import row_digest
    sc = {s.name: s for s in sim.qualification_scenarios()}['serial_timeout']
    a, _ = sim.run(sc, protocol='codex')
    b, _ = sim.run(sc, protocol='codex')
    assert row_digest(a) == row_digest(b)
    assert sim.run.last['final_firmware']['state'] == 'TIMED_OUT' and sim.run.last['final_firmware']['pwm']


def test_qualification_scenario_list_is_complete():
    names = [s.name for s in sim.qualification_scenarios()]
    assert names == ['stationary', 'slow_horizontal', 'slow_vertical', 'diagonal', 'moderate', 'temporary_disappearance',
                     'false_candidates', 'complete_loss', 'reacquisition', 'command_saturation', 'serial_timeout', 'noisy_frames']


def test_calibrate_cli_profile_commands(tmp_path):
    env_cfg = ROOT / 'config'
    before = sorted(p.name for p in env_cfg.glob('*'))
    r = subprocess.run([sys.executable, 'calibrate.py', '--list'], cwd=ROOT, capture_output=True, text=True, timeout=60)
    assert r.returncode == 0 and 'profiles' in r.stdout
    r = subprocess.run([sys.executable, 'calibrate.py', '--show'], cwd=ROOT, capture_output=True, text=True, timeout=60)
    assert r.returncode == 0
    assert sorted(p.name for p in env_cfg.glob('*')) == before              # read-only commands change nothing


def test_one_command_demos_exist_and_real_mode_needs_no_hardware():
    for script in ('simulate.py', 'demo_video.py', 'demo.py', 'replay.py', 'calibrate.py'):
        r = subprocess.run([sys.executable, script, '--help'], cwd=ROOT, capture_output=True, text=True, timeout=60)
        assert r.returncode == 0, script
    r = subprocess.run([sys.executable, 'demo.py', '--mode', 'real', '--port', '/dev/nonexistent-port', '--camera', '/nonexistent.mp4',
                        '--no-display'], cwd=ROOT, capture_output=True, text=True, timeout=60)
    assert r.returncode != 0 and 'Nothing was moved' in r.stdout + r.stderr

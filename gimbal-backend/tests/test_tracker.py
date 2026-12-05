"""Calibration transform, predictor, state machine, outlier rejection and command limiting."""
import math

import pytest

import config
from calibration.model import CameraModel, ServoMap, step_gain
from tracker.controller import CommandController
from tracker.pose import PoseEstimator
from tracker.state_machine import TargetTracker

CFG = config.load(use_calibration=False)


# ---------------------------------------------------------------- calibration transform
def test_pixel_angle_round_trip_and_sign_convention():
    cam = CameraModel(CFG['calibration'])
    assert cam.pixel_to_angle(cam.cx, cam.cy) == (0.0, 0.0)
    pan, tilt = cam.pixel_to_angle(cam.cx + 100, cam.cy - 50)      # right and up of centre
    assert pan > 0 and tilt > 0
    x, y = cam.angle_to_pixel(pan, tilt)
    assert abs(x - cam.cx - 100) < 1e-9 and abs(y - cam.cy + 50) < 1e-9
    assert abs(cam.pixel_to_angle(cam.cx + CFG['calibration']['px_per_deg_pan'], cam.cy)[0] - 1.0) < 1e-3


def test_rescaled_camera_keeps_angles():
    cam = CameraModel(CFG['calibration'])
    half = cam.rescaled(cam.w // 2, cam.h // 2)
    a = cam.pixel_to_angle(cam.cx + 200.5, cam.cy + 80.5)
    b = half.pixel_to_angle(half.cx + 100.25, half.cy + 40.25)
    assert abs(a[0] - b[0]) < 1e-9 and abs(a[1] - b[1]) < 1e-9


def test_servo_map_limits_and_sign():
    m = ServoMap(CFG['servo'])
    assert m.pan.to_us(0) == CFG['servo']['pan']['neutral_us']
    assert m.pan.to_us(1000) == m.pan.to_us(CFG['servo']['pan']['max_deg'])          # clipped to soft limit
    assert m.tilt.to_us(-1000) == m.tilt.to_us(CFG['servo']['tilt']['min_deg'])
    rev = ServoMap(config.with_overrides(CFG, {'servo': {'pan': {'sign': -1}}})['servo'])
    assert rev.pan.to_us(10) < rev.pan.neutral_us < rev.pan.to_us(-10)
    assert abs(m.pan.to_deg(m.pan.to_us(12.0)) - 12.0) < 0.1


def test_step_gain_detects_reversed_axis():
    assert step_gain((320, 180), (280, 180), 4.0, 'pan') == (10.0, True)             # +pan moves the dot left
    assert step_gain((320, 180), (360, 180), 4.0, 'pan')[1] is False                  # reversed servo
    assert step_gain((320, 180), (320, 220), 4.0, 'tilt') == (10.0, True)             # +tilt moves the dot down


# ---------------------------------------------------------------- predictor / state machine
def run(tracker, fn, t0, t1, fps=30.0, conf=0.9):
    states = []
    k = int(round(t0 * fps))
    while k / fps < t1:
        t = k / fps
        z = fn(t)
        states.append(tracker.update(t, z, conf if z is not None else 0.0))
        k += 1
    return states


def test_constant_velocity_prediction_error_small():
    tr = TargetTracker(CFG['tracker'])
    v = 30.0
    run(tr, lambda t: (v * t, -0.5 * v * t), 0, 3)
    assert tr.state == 'TRACK'
    p = tr.predicted(0.1)
    assert abs(p[0] - v * (3 - 1 / 30 + 0.1)) < 0.5 and abs(p[1] + 0.5 * v * (3 - 1 / 30 + 0.1)) < 0.5


def test_full_state_sequence():
    tr = TargetTracker(CFG['tracker'])
    seen = []
    def note(states):
        for s in states:
            if not seen or seen[-1] != s:
                seen.append(s)
    note(run(tr, lambda t: None, 0, 0.5))                                  # nothing
    note(run(tr, lambda t: (5.0, 1.0), 0.5, 1.5))                          # appears -> confirm -> track
    note(run(tr, lambda t: None, 1.5, 1.7))                                # brief miss -> predict
    note(run(tr, lambda t: (5.0, 1.0), 1.7, 2.0))                          # back -> track (no re-confirm)
    note(run(tr, lambda t: None, 2.0, 3.0))                                # gone -> lost
    note(run(tr, lambda t: (6.0, 1.5), 3.0, 3.5))                          # near the loss point -> reacquire -> track
    note(run(tr, lambda t: None, 3.5, 7.0))                                # gone for good -> lost -> search
    assert seen == ['SEARCH', 'ACQUIRE', 'TRACK', 'PREDICT', 'TRACK', 'PREDICT', 'LOST', 'REACQUIRE', 'TRACK',
                    'PREDICT', 'LOST', 'SEARCH'], seen


def test_prediction_is_not_used_indefinitely():
    tr = TargetTracker(CFG['tracker'])
    run(tr, lambda t: (20 * t, 0.0), 0, 2)
    states = run(tr, lambda t: None, 2, 2 + CFG['tracker']['predict_timeout_s'] + 0.1)
    assert states[-1] == 'LOST' and 'PREDICT' in states
    assert tr.velocity() == (0.0, 0.0)                                     # no extrapolation while lost


def test_outlier_jump_is_rejected_while_tracking():
    tr = TargetTracker(CFG['tracker'])
    run(tr, lambda t: (2.0, 2.0), 0, 1)
    before = tr.estimate()
    st = tr.update(1.0, (60.0, -40.0), 0.95)                               # physically impossible jump in 33 ms
    assert st == 'PREDICT' and tr.outliers == 1
    assert math.dist(tr.estimate(), before) < 0.5


def test_low_confidence_is_treated_as_miss():
    tr = TargetTracker(CFG['tracker'])
    run(tr, lambda t: (1.0, 1.0), 0, 1)
    assert tr.update(1.0, (1.0, 1.0), CFG['tracker']['confidence_threshold'] - 0.01) == 'PREDICT'


def test_single_false_detection_does_not_acquire():
    tr = TargetTracker(CFG['tracker'])
    assert tr.update(0.0, (10.0, 0.0), 0.9) == 'ACQUIRE'
    assert tr.update(0.033, (-20.0, 5.0), 0.9) == 'ACQUIRE'                # inconsistent -> restart confirmation
    run(tr, lambda t: None, 0.066, 0.6)
    assert tr.state == 'SEARCH'


def test_safe_stop_latches_until_reset():
    tr = TargetTracker(CFG['tracker'])
    run(tr, lambda t: (1.0, 1.0), 0, 1)
    tr.safe_stop('serial', 1.0)
    assert tr.update(1.03, (1.0, 1.0), 0.9) == 'SAFE_STOP'
    tr.reset(2.0)
    assert tr.state == 'SEARCH'


# ---------------------------------------------------------------- command limiting
def ctl(**over):
    c = config.with_overrides(CFG, {'control': over})
    return CommandController(c['control'], ServoMap(c['servo']))


def test_max_step_and_rate_limit():
    c = ctl(kp=1.0, kv=0.0, max_step_deg=2.0, max_rate_deg_s=30.0)
    cmd = c.step((40.0, -25.0), dt=1 / 30)
    assert abs(cmd[0] - 1.0) < 1e-9 and abs(cmd[1] + 1.0) < 1e-9          # rate limit 30 deg/s * 1/30 s = 1 deg
    c = ctl(kp=1.0, kv=0.0, max_step_deg=0.5, max_rate_deg_s=300.0)
    assert abs(c.step((40.0, 0.0), dt=1 / 30)[0] - 0.5) < 1e-9


def test_deadband_holds_small_errors():
    c = ctl(deadband_deg=0.5)
    assert c.step((0.3, -0.4), dt=1 / 30) == (0.0, 0.0)


def test_soft_limits_are_never_exceeded():
    c = ctl(kp=1.0, max_step_deg=100.0, max_rate_deg_s=1e6)
    for _ in range(50):
        cmd = c.step((500.0, -500.0), dt=1.0)
    assert cmd == (CFG['servo']['pan']['max_deg'], CFG['servo']['tilt']['min_deg'])


def test_no_aim_holds_position():
    c = ctl()
    c.set((5.0, 3.0))
    assert c.step(None, dt=1 / 30) == (5.0, 3.0)


def test_pose_estimator_follows_commands_with_rate_limit():
    p = PoseEstimator(CFG['servo'], 0.0)
    p.command(0.0, (30.0, 0.0))
    v = CFG['servo']['model_speed_deg_s']
    assert p.at(0.05)[0] <= v * (0.05 - CFG['servo']['actuation_latency_s']) + 1e-6
    assert abs(p.at(2.0)[0] - 30.0) < 0.1
    assert p.at(0.05)[0] == pytest.approx(p.at(0.05)[0])                    # past lookups are stable

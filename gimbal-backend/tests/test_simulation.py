"""Closed-loop synthetic tracking tests (full stack + mock firmware + modelled servo) and calibration in sim.
Thresholds are acceptance criteria for the SOFTWARE in simulation; they say nothing about hardware."""
import math

import pytest

import config
from calibration.procedure import step_test
from pipeline import TrackingPipeline
from serial_protocol.link import MockLink
from simulation import sim

SC = {s.name: s for s in sim.scenarios()}


@pytest.fixture(scope='module')
def results():
    return {name: sim.metrics(*sim.run(sc)) for name, sc in SC.items()}


def test_stationary(results):
    m = results['stationary']
    assert m['detection_rate_pct'] >= 99 and m['wrong_target_lock_frames'] == 0
    assert m['pointing_error_deg_settled']['rms'] < 0.5
    assert m['acquisition_and_reacquisition_s'][0] <= 0.2


def test_slow_moving(results):
    m = results['slow']                                   # <= 13 deg/s: Phase 3 engineering target is <= 2 deg RMS
    assert m['tracking_continuity_pct'] >= 99 and m['pointing_error_deg_settled']['rms'] < 2.0


def test_fast_moving_keeps_lock(results):
    m = results['fast']                                   # ~78 deg/s peak; no latency lead by default -> lags
    assert m['tracking_continuity_pct'] >= 98 and m['wrong_target_lock_frames'] == 0
    assert m['pointing_error_deg_settled']['p95'] < 17.5  # target kept inside the central half of the +/-35 deg half FOV


@pytest.mark.parametrize('servo', [dict(speed=140, lag=0.10, dead=0.05), dict(speed=320, lag=0.03, dead=0.01)])
def test_stable_across_servo_dynamics(servo):
    """The pose is ESTIMATED (no MG996R feedback): the loop must stay stable when the real servo is much slower or
    faster than the model. This caught a limit cycle caused by latency lead on a mismatched pose model."""
    for name, limit in (('stationary', 0.5), ('slow', 2.0)):
        m = sim.metrics(*sim.run(SC[name], servo=servo))
        assert m['pointing_error_deg_settled']['rms'] < limit, (name, servo, m['pointing_error_deg_settled'])


def test_temporary_occlusion(results):
    m = results['occlusion']
    states = [s for _, s in m['state_transitions']]
    assert 'PREDICT' in states and states[-1] == 'TRACK'
    assert all(r is not None and r < 0.5 for r in m['acquisition_and_reacquisition_s'])


def test_random_false_candidates(results):
    m = results['false_candidates']
    assert m['false_detection_frames'] == 0 and m['wrong_target_lock_frames'] == 0
    assert m['tracking_continuity_pct'] >= 99


def test_complete_loss_then_recovery(results):
    m = results['loss_recovery']
    states = [s for _, s in m['state_transitions']]
    i = states.index('LOST')
    assert states[i:i + 2] == ['LOST', 'SEARCH']          # gave up after the reacquire timeout, did not chase
    assert states[-1] == 'TRACK'
    assert m['acquisition_and_reacquisition_s'][-1] is not None and m['acquisition_and_reacquisition_s'][-1] < 0.5


def test_serial_failure_goes_to_safe_stop():
    from serial_protocol.actuators import open_actuator
    clock = sim.SimClock()
    act = open_actuator('legacy', 'sim', sim.sim_config(), clock=clock)
    pipe = TrackingPipeline(sim.sim_config(), act, (sim.W, sim.H), clock=clock)
    pipe.start()
    rend = sim.Renderer(1)
    link = act.link
    link.fail_after = link.sent + 5                       # the cable is pulled after a few frames
    states = []
    for k in range(20):
        clock.t = k / 30
        img = rend.render([(320.0, 180.0)])
        states.append(pipe.process(k, img, clock.t).state)
    assert states[-1] == 'SAFE_STOP' and not pipe.link_ok
    assert link.fw.enabled                                # held, not disabled: the tilt payload must not drop
    sent = link.sent
    pipe.process(21, rend.render([(320.0, 180.0)]), 0.8)
    assert link.sent == sent                              # nothing more is sent after SAFE_STOP


def test_step_test_calibration_recovers_px_per_deg():
    """calibration.procedure.step_test against the simulator, whose true px/deg at the centre is known."""
    clock = sim.SimClock()
    cfg = sim.sim_config()
    link = MockLink(clock=clock)
    link.enable()
    smap = __import__('calibration.model', fromlist=['ServoMap']).ServoMap(cfg['servo'])
    servo = sim.PhysicalServo()
    rend = sim.Renderer(2)
    from vision.detector import LaserDetector
    det = LaserDetector(cfg['detector'])
    world_dot = (1.0, -1.0)                                # stationary dot near the centre

    def advance(s):
        end = clock.t + s
        while clock.t < end:
            clock.t += 0.005
            out = link.fw.output_us()
            servo.step(clock.t, (smap.pan.to_deg(out[0]), smap.tilt.to_deg(out[1])), 0.005)

    def get_spot():
        advance(1 / 30)
        p = sim.project(world_dot, tuple(servo.pos))
        d, _ = det.detect(rend.render([p]))
        return (d.x, d.y) if d else None

    command = lambda p: link.position(*smap.to_us(p))
    truth = sim.F * math.pi / 180
    for axis in ('pan', 'tilt'):
        r = step_test(get_spot, command, advance, axis)
        assert r['ok'] and r['sign_ok']
        assert abs(r['px_per_deg'] - truth) / truth < 0.03, (axis, r['px_per_deg'], truth)

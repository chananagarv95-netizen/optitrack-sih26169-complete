"""Operator console (vision/console.py via vision.dashboard.compose): legacy status unchanged, every panel renders
for every state value and for None/NaN/empty inputs, buttons map clicks and keys to actions, E-STOP needs the
confirm click, live graph, drawing time. `python tests/test_dashboard_console.py` re-renders docs/ui-screenshots/*.png."""
import math
import sys
import time
from dataclasses import fields
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))   # also runnable as a script (screenshots)

import cv2
import numpy as np
import pytest

from pipeline import Row
from vision.console import (ACTIONS, BUTTONS, CONSOLE_H, CONSOLE_W, FEED_H, GRAPH_H, GRAPH_S, GRAPH_W, GRAPH_X, GRAPH_Y,
                            ConsoleControls, ConsoleState, _live_graph, next_search_mode)
from vision.dashboard import FEED_W, PANEL_W, compose

NAN = float('nan')
ROOT = Path(__file__).resolve().parents[1]
DH_STATES = ('SEARCH', 'ACQUIRE', 'TRACK', 'DEGRADED', 'PREDICT', 'LOST', 'REACQUIRE', 'SAFE_STOP')
DECISIONS = ('ACCEPT_STATISTICAL', 'ACCEPT_NOISE_ADAPT', 'ACCEPT_MANEUVER', 'REJECT_IMPLAUSIBLE', 'NO_DETECTION', None)
PHASES = ('PREVIEW', 'CALIBRATING', 'TESTING', 'TRACKING', 'HOLDING', 'ESTOP')


def dot_frame(x=700, y=330, w=1280, h=720):
    """Dark frame with a green laser dot (white core), like the synthetic detector tests."""
    img = cv2.resize(np.random.default_rng(0).integers(10, 40, (9, 16, 3), dtype=np.uint8), (w, h), interpolation=cv2.INTER_CUBIC)
    if x is not None:
        cv2.circle(img, (int(x), int(y)), 9, (40, 255, 60), -1, cv2.LINE_AA)
        cv2.circle(img, (int(x), int(y)), 4, (255, 255, 255), -1, cv2.LINE_AA)
    return img


def make_row(state='TRACK', detected=True, x=700.0, y=330.0, **kw):
    d = {f.name: (0 if f.type in (int, 'int') else '' if f.type in (str, 'str') else 0.0) for f in fields(Row)}
    d.update(frame=1234, t_frame=41.133, frame_age_ms=38.0, detect_ms=2.1, serial_rtt_ms=4.2, detected=int(detected),
             x=x if detected else NAN, y=y if detected else NAN, confidence=0.93 if detected else 0.0, n_candidates=2,
             pred_x=704.0, pred_y=326.0, err_x_px=60.5, err_y_px=-29.5, err_pan_deg=1.51, err_tilt_deg=0.74,
             pan_cmd_deg=12.4, tilt_cmd_deg=-3.1, pan_us=1638, tilt_us=1466, fw_pan_deg=12.3, fw_tilt_deg=-3.0,
             state=state, link_ok=1, fps=29.8, latency_ms=45.0)
    if not detected:
        d.update(err_x_px=NAN, err_y_px=NAN, err_pan_deg=NAN, err_tilt_deg=NAN, pred_x=NAN, pred_y=NAN, n_candidates=0)
    d.update(kw)
    return Row(**d)


OLD_STATUS = {'mode': 'mock', 'protocol': 'codex', 'port': 'mock', 'armed': True, 'estop': False,
              'fw_limits': ((-60, 60), (-35, 35)), 'fps_avg': 29.7, 'paused': False, 'aim_px': (639.5, 359.5)}


def lawnmower(p0=-40, p1=40, t0=-20, t1=20, step=8.0):
    """A synthetic planner output (test data standing in for the real planner)."""
    pts, t, d = [], t1, 1
    while t >= t0 - 1e-9:
        pts += [(p0, t), (p1, t)] if d > 0 else [(p1, t), (p0, t)]
        t, d = t - step, -d
    return pts


def full_status(phase='TRACKING', run_mode='PHONE_USB', actuator='MOCK_ESP32', label='PHONE CAMERA', dh_state='TRACK',
                decision='ACCEPT_STATISTICAL', search=None, estop=False):
    return {**OLD_STATUS, 'estop': estop,
            'camera': {'label': label, 'source': 'PHONE_UVC', 'camera_id': '0x1d6b:0104', 'device': 'Pixel 7 (UVC webcam mode)',
                       'width': 1280, 'height': 720, 'fps_measured': 29.8, 'frame_id': 1234, 'timestamp': 41.133,
                       'capture_timestamp': 41.101, 'frame_age_ms': 38.0, 'dropped': 3, 'connected': True, 'stalled': False},
            'run_mode': run_mode, 'actuator': actuator, 'phase': phase,
            'layers': [('CAMERA', 'OK', 'PHONE_UVC 1280x720 29.8 fps'), ('DETECTOR', 'OK', 'green'),
                       ('TRACKER', 'OK', 'DARKHORSE'), ('DARKHORSE', 'OK', 'sidecar 0.4 ms'),
                       ('SEARCH', 'OFF' if search is None else 'OK', '' if search is None else 'lawnmower pass 1/2'),
                       ('SERIAL', 'OK', 'mock'), ('ESP32', 'OK', 'MOCK firmware core')],
            'darkhorse': {'tracker_mode': 'DARKHORSE', 'state': dh_state, 'cgt_state': 'LOCKED', 'reason': 'NIS_IN_GATE',
                          'decision': decision, 'accepted': decision is not None and decision.startswith('ACCEPT'),
                          'confidence': 0.91, 'nis': 1.84, 'nis_window': 2.07, 'consistency': 'CONSISTENT',
                          'r_hat_sigma_deg': 0.041, 'q_scale': 1.35, 'whiteness': 0.18,
                          'covariance_deg2': {'pan': 0.0042, 'tilt': 0.0031}, 'sigma_deg': (0.065, 0.056),
                          'predicted_px': (704.0, 326.0), 'ellipse99_px': (48.0, 36.0), 'phys_gate_px': 120.0,
                          'estimate_deg': (13.9, -2.4), 'p_in_fov': 0.97,
                          'candidates_px': [(700.0, 330.0, True), (1010.0, 150.0, False)]},
            'search': search,
            'feasibility': [
                {'row': 'PS-16 acquisition', 'label': 'UNKNOWN', 'reason': 'no ground-truth range test yet; acquisition time only measured on bench at 3 m'},
                {'row': 'Tracking 5 deg/s', 'label': 'FEASIBLE', 'reason': 'measured on recorded video: 99.2 % frames within gate, p95 error 0.21 deg'},
                {'row': 'Tracking 30 deg/s', 'label': 'INFEASIBLE_UNDER_ASSUMPTIONS', 'reason': 'MG996R slew 60 deg/s minus 45 ms latency lead leaves no margin at 30 fps'},
                {'row': 'Latency < 50 ms', 'label': 'UNKNOWN', 'reason': 'camera exposure/ISP delay not observable from the laptop clock'},
                {'row': 'SEARCH first hit', 'label': 'FEASIBLE', 'reason': 'planner covers the region in 38 s at 15 deg/s with 20 % FOV overlap'}],
            'buttons_enabled': {'CALIBRATE': phase in ('PREVIEW', 'HOLDING'), 'TEST': phase in ('PREVIEW', 'HOLDING'),
                                'TRACK': phase in ('PREVIEW', 'HOLDING'), 'HOLD': phase == 'TRACKING',
                                'TOGGLE_TRACKER': phase != 'ESTOP', 'CYCLE_SEARCH': phase != 'ESTOP',
                                'HOME': phase != 'ESTOP', 'RESET': phase != 'ESTOP'}}


def search_status(pose, elapsed, path=None, active=True):
    return {'mode': 'lawnmower', 'active': active, 'planner_mode': 'LAWNMOWER', 'reason': 'COLD start: no prior, sweep the region row by row',
            'kind': 'COLD', 'region_deg': (-40, 40, -20, 20), 'limits_deg': (-60, 60, -35, 35),
            'path_deg': lawnmower() if path is None else path, 'setpoint_deg': (pose[0] + 3.0, pose[1]), 'pose_deg': pose,
            'fov_deg': (24.0, 13.5), 'px_per_deg': (53.3, 53.3), 'elapsed_s': elapsed, 'time_to_cover_s': 31.5,
            'coverage_percent': 27.4, 'acquisition_timer_s': elapsed, 'pass': 1, 'max_passes': 2}


def run_search(state, n=60):
    """Walk a pose along the lawnmower path for n frames with one ConsoleState (trajectory + searched region)."""
    path = np.array(lawnmower(), float)
    seg = np.r_[0, np.cumsum(np.hypot(*np.diff(path, axis=0).T))]
    img = None
    for i in range(n):
        d = seg[-1] * 0.4 * i / (n - 1)
        pose = (float(np.interp(d, seg, path[:, 0])), float(np.interp(d, seg, path[:, 1])))
        st = full_status(phase='TRACKING', dh_state='SEARCH', decision='NO_DETECTION', search=search_status(pose, 0.2 * i))
        st['darkhorse'].update(predicted_px=None, candidates_px=[], accepted=None, estimate_deg=(22.0, 6.0), sigma_deg=(2.5, 1.8))
        img = compose(dot_frame(None), make_row('SEARCH', detected=False), st, state)
    return img


# ------------------------------------------------------------------ tests
def test_old_status_keeps_legacy_layout():
    for st in (OLD_STATUS, {'estop': False}, {'estop': True, 'paused': True, 'fps_avg': NAN}):
        img = compose(dot_frame(), make_row(), st)
        assert img.shape == (max(round(720 * FEED_W / 1280), 560), FEED_W + PANEL_W, 3) and img.dtype == np.uint8
    assert compose(dot_frame(w=640, h=480), make_row(), OLD_STATUS).shape == (675, FEED_W + PANEL_W, 3)


def test_console_size_is_constant():
    shapes = {compose(dot_frame(w=w, h=h), make_row(), st).shape
              for w, h in ((1280, 720), (640, 480), (1920, 1080), (720, 1280))
              for st in (full_status(), {'phase': 'PREVIEW'}, {**OLD_STATUS, 'search': None})}
    assert shapes == {(CONSOLE_H, CONSOLE_W, 3)}
    assert compose(dot_frame(), make_row(), OLD_STATUS, ConsoleState()).shape == (CONSOLE_H, CONSOLE_W, 3)


@pytest.mark.parametrize('dh_state', DH_STATES + ('UNKNOWN_STATE', None))
def test_every_state_and_decision_renders(dh_state):
    modes = (('SIMULATION', 'NONE', 'SIMULATION'), ('RECORDED', 'NONE', 'RECORDED VIDEO'), ('PHONE_USB', 'MOCK_ESP32', 'PHONE CAMERA'),
             ('MAC_WEBCAM', 'MOCK_ESP32', 'MAC WEBCAM'), ('REAL_HARDWARE', 'REAL_ESP32', 'PHONE CAMERA'), (None, None, None))
    feas = ('FEASIBLE', 'UNKNOWN', 'INFEASIBLE_UNDER_ASSUMPTIONS')
    for i, phase in enumerate(PHASES + (None,)):                          # every value is hit across the parametrisation
        rm, act, lab = modes[i % len(modes)]
        st = full_status(phase, rm, act, lab, dh_state, DECISIONS[i % len(DECISIONS)], search_status((5.0, 2.0), 3.0), estop=phase == 'ESTOP')
        st['darkhorse']['consistency'] = ('CONSISTENT', 'OVERCONFIDENT', 'UNDERCONFIDENT', 'INSUFFICIENT', None)[i % 5]
        st['darkhorse']['tracker_mode'] = ('DARKHORSE', 'BASELINE')[i % 2]
        st['layers'] = [(n, ('OK', 'WAIT', 'FAIL', 'OFF')[(i + j) % 4], 'd') for j, n in enumerate(('CAMERA', 'DETECTOR', 'TRACKER', 'DARKHORSE', 'SEARCH', 'SERIAL', 'ESP32'))]
        st['camera'].update(connected=i % 3 != 0, stalled=i % 2 == 0)
        for j, r in enumerate(st['feasibility']):
            r['label'] = feas[(i + j) % 3]
        assert compose(dot_frame(), make_row(dh_state or 'SEARCH'), st).shape == (CONSOLE_H, CONSOLE_W, 3)


def test_none_nan_empty_and_garbage_fields():
    st = full_status(search=search_status((NAN, NAN), None, path=[]))
    st['camera'] = {k: None for k in st['camera']}
    st['darkhorse'] = {k: None for k in st['darkhorse']}
    st['darkhorse'].update(nis=NAN, sigma_deg=(NAN, 1.0), ellipse99_px=(NAN, NAN), phys_gate_px=NAN, candidates_px=[(NAN, 1.0, True), (1, 2)])
    st['search'].update(time_to_cover_s=NAN, coverage_percent=None, fov_deg=None, px_per_deg=None, limits_deg=None,
                        region_deg=(NAN, 1, 2, 3), setpoint_deg=None, max_passes=None, **{'pass': None})
    st['feasibility'] = [{'row': 'x' * 200, 'label': 'SOMETHING_ELSE', 'reason': 'y' * 500}, {}, {'label': None}]
    st['layers'] = [('ONLY',), ('A', 'WAIT', None)]
    st['buttons_enabled'] = None
    state = ConsoleState()
    for s in (st, {**st, 'search': None, 'layers': [], 'feasibility': [], 'darkhorse': None, 'camera': None},
              {**st, 'feasibility': [{'row': f'r{i}', 'label': 'FEASIBLE', 'reason': 'ok'} for i in range(20)]},
              {'search': {'active': True, 'pose_deg': (1.0, 2.0)}}, {'search': {}}, {'layers': None, 'feasibility': None}):
        assert compose(dot_frame(None), make_row('SEARCH', detected=False), s, state).shape == (CONSOLE_H, CONSOLE_W, 3)


def test_search_history_accumulates_and_resets():
    state = ConsoleState()
    run_search(state, 30)
    assert len(state.poses) == 30 and state._mask is not None and state._mask.any()
    st = full_status(search=search_status((0.0, 0.0), 0.1))          # elapsed went backwards: new search episode
    compose(dot_frame(), make_row(), st, state)
    assert len(state.poses) == 1
    compose(dot_frame(), make_row(), full_status(search=None), state)   # search gone: history kept, nothing appended
    assert len(state.poses) == 1


def click(controls, action):
    x0, y0, x1, y1 = controls.rects[action]
    controls.on_mouse(cv2.EVENT_LBUTTONDOWN, (x0 + x1) // 2, (y0 + y1) // 2, 0, None)


def test_buttons_recorded_and_clicks_map_to_actions():
    t = [100.0]
    state = ConsoleState(ConsoleControls(clock=lambda: t[0]))
    img = compose(dot_frame(), make_row(), full_status('PREVIEW', search=search_status((0.0, 0.0), 1.0)), state)
    c = state.controls
    assert set(c.rects) == {a for a, _, _ in BUTTONS} and set(c.rects) <= set(ACTIONS)
    for a, (x0, y0, x1, y1) in c.rects.items():                        # inside the image, no overlaps
        assert 0 <= x0 < x1 <= img.shape[1] and 0 <= y0 < y1 <= img.shape[0]
        for b, r in c.rects.items():
            assert a == b or r[2] <= x0 or x1 <= r[0] or r[3] <= y0 or y1 <= r[1]
    for a in ('CALIBRATE', 'TEST', 'TRACK', 'TOGGLE_TRACKER', 'CYCLE_SEARCH', 'HOME', 'RESET'):
        click(c, a)
        assert c.poll(-1) == [a]
    click(c, 'HOLD')                                                    # disabled in PREVIEW: ignored
    c.on_mouse(cv2.EVENT_LBUTTONDOWN, 5, 5, 0, None)                    # not on a button
    c.on_mouse(cv2.EVENT_MOUSEMOVE, *c.rects['TRACK'][:2], 0, None)     # not a click
    assert c.poll(-1) == []


def test_estop_click_needs_confirm_within_2s():
    t = [100.0]
    state = ConsoleState(ConsoleControls(clock=lambda: t[0]))
    compose(dot_frame(), make_row(), full_status(), state)
    c = state.controls
    click(c, 'ESTOP')
    assert c.poll(-1) == [] and c.estop_pending
    t[0] += 2.5                                                         # too late: the first click expired
    assert not c.estop_pending
    click(c, 'ESTOP')
    assert c.poll(-1) == []
    t[0] += 1.0
    click(c, 'ESTOP')
    assert c.poll(-1) == ['ESTOP'] and not c.estop_pending
    compose(dot_frame(), make_row(), {**full_status('ESTOP', estop=True), 'buttons_enabled': {'ESTOP': False}}, state)
    click(c, 'ESTOP'); click(c, 'ESTOP')                                # E-STOP can never be disabled
    assert c.poll(-1) == ['ESTOP']


def test_keys_map_to_actions():
    c = ConsoleControls()
    k = {ord('c'): 'CALIBRATE', ord('t'): 'TEST', ord('g'): 'TRACK', ord('x'): 'ESTOP', ord('b'): 'TOGGLE_TRACKER',
         ord('s'): 'CYCLE_SEARCH', ord('h'): 'HOME', ord('r'): 'RESET', ord('q'): 'QUIT', 27: 'QUIT'}
    for key, a in k.items():
        assert c.poll(key) == [a] and c.poll(key | 0x100000) == [a]        # modifier bits from waitKey are masked
    assert c.poll(-1) == [] and c.poll(255) == [] and c.poll(ord('z')) == []
    state = ConsoleState(c)                                             # space = pause/resume = HOLD/TRACK toggle
    compose(dot_frame(), make_row(), OLD_STATUS, state)
    assert c.poll(ord(' ')) == ['HOLD']
    compose(dot_frame(), make_row(), {**OLD_STATUS, 'paused': True}, state)
    assert c.poll(ord(' ')) == ['TRACK']
    compose(dot_frame(), make_row(), full_status('HOLDING'), state)
    assert c.poll(ord(' ')) == ['TRACK']
    compose(dot_frame(), make_row(), full_status('TRACKING'), state)
    assert c.poll(ord(' ')) == ['HOLD'] and c.poll(ord('g')) == []      # TRACK disabled while tracking
    assert c.poll(ord('x')) == ['ESTOP']                                # key x is immediate (as in demo.py)
    assert [next_search_mode(m) for m in ('hold', 'spiral', 'hybrid', 'lawnmower', 'auto', None, 'LAWNMOWER')] == \
        ['spiral', 'hybrid', 'lawnmower', 'auto', 'hold', 'hold', 'auto']


def test_live_graph_portrait_and_landscape():
    """LIVE GRAPH: 11 s of rows (every 4th not detected) -> the last GRAPH_S s kept, error NaN when not detected, both
    traces drawn in the graph box (beside a portrait feed, over a landscape one), < 2 ms, cleared when the clock
    goes back. Most rows go straight to the history; the last few are composed."""
    for w, h in ((720, 1280), (1280, 720)):
        state, frame = ConsoleState(), dot_frame(w=w, h=h)
        for i in range(330):
            t = i / 30
            row = make_row(detected=i % 4 != 0, t_frame=t, err_pan_deg=math.sin(t), err_tilt_deg=0.5 * math.cos(t),
                           pan_cmd_deg=10 + 5 * math.sin(t / 3), tilt_cmd_deg=-3.0)
            if i < 325:
                state.record(row)
            else:
                img = compose(frame, row, full_status(), state)
        assert img.shape == (CONSOLE_H, CONSOLE_W, 3) and state._gn == 330
        win = state.graph_window()
        assert 299 <= len(win) <= 301 and win[-1, 0] - win[0, 0] <= GRAPH_S
        assert 70 <= np.isnan(win[:, 1]).sum() <= 80 and np.isfinite(win[:, 3:]).all()
        if h > w:                                                       # portrait feed ends left of the graph box
            assert (FEED_W + round(w * FEED_H / h)) // 2 <= GRAPH_X
        box = img[GRAPH_Y:GRAPH_Y + GRAPH_H, GRAPH_X:GRAPH_X + GRAPH_W].astype(int)
        for plot in (box[:GRAPH_H // 2], box[GRAPH_H // 2:]):           # error / command: pan (cyan) and tilt (orange)
            b_r = plot[..., 0] - plot[..., 2]                           # traces ~300 px each, the labels alone < 90
            assert (b_r > 100).sum() > 150 and (b_r < -100).sum() > 150
        ts = []
        for _ in range(50):
            t0 = time.perf_counter()
            _live_graph(img, state)
            ts.append((time.perf_counter() - t0) * 1000)
        print(f'live graph {w}x{h}: median {np.median(ts):.3f} ms')
        assert np.median(ts) < 2
        compose(frame, make_row(t_frame=0.5), full_status(), state)    # clock went back: new run
        assert len(state.graph_window()) == 1


def test_drawing_time():
    state = ConsoleState()
    run_search(state, 40)
    frame, row = dot_frame(), make_row()
    st = full_status(search=search_status((10.0, 4.0), 8.0))
    for _ in range(5):
        compose(frame, row, st, state)
    ts = []
    for _ in range(40):
        t0 = time.perf_counter()
        compose(frame, row, st, state)
        ts.append((time.perf_counter() - t0) * 1000)
    ms = float(np.median(ts))
    print(f'console compose 1280x720: median {ms:.2f} ms, p95 {np.percentile(ts, 95):.2f} ms')
    assert ms < 25                                                      # generous: shared CI; measured value is printed


# ------------------------------------------------------------------ screenshots
def write_screenshots(out=ROOT / 'docs' / 'ui-screenshots'):
    out.mkdir(parents=True, exist_ok=True)
    shots = {'a_old_status.png': compose(dot_frame(), make_row(), OLD_STATUS),
             'b_phone_usb_mock_tracking.png': compose(dot_frame(), make_row(), full_status())}
    shots['c_search_lawnmower.png'] = run_search(ConsoleState(), 60)
    st = full_status(run_mode='REAL_HARDWARE', actuator='REAL_ESP32', dh_state='DEGRADED', decision='ACCEPT_NOISE_ADAPT')
    st['layers'][5:] = [('SERIAL', 'OK', '/dev/cu.usbserial-0001'), ('ESP32', 'OK', 'fw 1.4 armed')]
    st['darkhorse'].update(consistency='UNDERCONFIDENT', nis_window=0.61, q_scale=2.4)
    shots['d_real_hardware.png'] = compose(dot_frame(), make_row(), st)
    st = full_status('ESTOP', dh_state='SAFE_STOP', decision=None, estop=True)
    st['layers'][5:] = [('SERIAL', 'FAIL', 'e-stop latched'), ('ESP32', 'FAIL', 'PWM off')]
    st['darkhorse'].update(reason='EXTERNAL_SAFE_STOP', accepted=None, candidates_px=[])
    st['camera'].update(stalled=True, frame_age_ms=812.0)
    shots['e_estop_safe_stop.png'] = compose(dot_frame(), make_row('SAFE_STOP', note='emergency stop', event='SAFE_STOP', link_ok=0), st)
    for name, img in shots.items():
        cv2.imwrite(str(out / name), img)
        print(out / name, img.shape)


if __name__ == '__main__':
    write_screenshots()


def test_display_names_hide_codenames():
    """Console, web frames and MP4 show 'Adaptive' / 'ESP32', never the internal codenames; status keys are untouched."""
    from vision.overlay import brand
    cases = {'DARKHORSE': 'ADAPTIVE', 'DARKHORSE (CGT)': 'ADAPTIVE', 'CGT (Dark-Horse)': 'ADAPTIVE', 'no Darkhorse status': 'no Adaptive status',
             'cgt TRACKING': 'adaptive TRACKING', 'mock / codex / mock': 'mock / esp32 / mock', 'profile codex3d': 'profile gimbal3d',
             'TRACK 0.89': 'TRACK 0.89'}
    for text, want in cases.items():
        assert brand(text) == want, (text, brand(text))

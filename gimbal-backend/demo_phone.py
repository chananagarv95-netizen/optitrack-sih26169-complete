#!/usr/bin/env python3
"""ONE-COMMAND PHONE DEMO: Android phone camera over USB -> this Mac -> the OptiTrack laser-tracking backend
(laser detector -> Darkhorse tracker: plausibility + NIS gates, adaptive R, bounded Q, uncertainty, supervisor,
prediction, TRACK/LOST/REACQUIRE, search planner -> command law) -> Codex protocol -> ESP32 (MOCK unless asked).

  python demo_phone.py --mode mock                                  # PHONE_USB + MOCK ESP32: nothing physical moves
  python demo_phone.py --mode real --port /dev/cu.usbserial-XXXX    # REAL_HARDWARE: servos move after TRACK
  python demo_phone.py --camera mac --mode mock                     # Mac webcam, only because you asked for it
Options: --camera phone|uvc|scrcpy|mac|FILE.mp4  --size 1280x720  --fps 30  --tracker darkhorse|baseline
         --search spiral|hybrid|lawnmower|auto|hold  --profile NAME  --colour green|red  --duration S  --no-display

Camera: 'phone' (default) = the phone as a USB (UVC) camera if macOS sees one, else the phone's back camera through
scrcpy's own protocol (adb), else an error that says which layer is missing. Never the Mac webcam unless --camera mac.
The frames shown in the console are the frames the detector processed (one FramePacket stream).

Startup is disabled: the camera, detector and tracker run live, but nothing is sent to the servos until TRACK.
Console buttons (keys): CALIBRATE (c)  TEST (t)  TRACK (g, space)  HOLD (space)  E-STOP (x; mouse: click twice)
TRACKER (b)  SEARCH (s)  HOME (h)  RESET (r)  QUIT (q/Esc).  Lost target = HOLD (PWM on), never power-off.
Every run writes runs/phone-<time>/: run.json (evidence), telemetry.csv, frames.csv, tracker_inputs.jsonl
(replay_tracker.py), darkhorse.jsonl, serial_wire.log (every frame the ESP32 received), annotated.mp4.
"""
import argparse
import dataclasses
import json
import math
import sys
import time
from collections import Counter
from pathlib import Path

import cv2
import numpy as np

import config
from calibration.model import CameraModel
from calibration.procedure import latency_test, step_test
from calibration.profile import make_profile
from calibration.quality import assess
from evidence import RunRecorder, clean, run_kind
from pipeline import CsvLog, TrackingPipeline
from serial_protocol.actuators import open_actuator
from serial_protocol.link import LinkError
from serial_protocol.tap import WireTap
from vision.console import ConsoleState, next_search_mode, tracked_view
from vision.dashboard import compose

WIN = 'OptiTrack - phone camera'
SEARCH_MODES = ('hold', 'spiral', 'hybrid', 'lawnmower', 'auto')


def num(v):
    return v is not None and isinstance(v, (int, float)) and math.isfinite(v)


# ---------------------------------------------------------------------------------------------- camera
def open_camera(a):
    """Returns (source, phone_state). Policy (camera/select.py): phone = PHONE_UVC -> PHONE_SCRCPY -> error with the
    missing layer; the Mac webcam only for --camera mac; a file only by path. Raises SystemExit (nothing moved)."""
    from camera import select as sel
    from camera.discovery import discover
    from camera.sources import CameraError
    w, h = (int(v) for v in a.size.lower().split('x'))
    disc = discover()
    st = disc['phone']
    u = st.get('usb') or {}
    print('ANDROID:')
    print(f"  USB = {'YES (' + str(u.get('name')) + ')' if st['usb_visible'] else 'NO'}")
    print(f"  ADB = {st['adb']}" + (f" ({st.get('model')}, Android {st.get('android')})" if st['adb'] == 'YES' else ''))
    print(f"  UVC = {'YES (' + st['uvc_camera']['name'] + ')' if st['uvc'] else 'NO'}")
    print(f"  BACK CAMERA = {st['back_camera']} ({st['back_camera_detail']})")
    saved = sel.load_config()
    req = a.camera if a.camera in sel.REQUESTS else 'file'
    try:
        spec = sel.select_source(req, disc, w, h, a.fps, saved.get('orientation'), a.camera if req == 'file' else None,
                                 prefer_camera_id=saved.get('camera_id'))
        print(f"source: {spec['source']} ({spec.get('camera_name')}) requested '{req}'")
        return sel.open_source(spec), clean(st)
    except (sel.SelectionError, CameraError, ValueError) as e:
        raise SystemExit(f'CAMERA NOT AVAILABLE - nothing was moved.\n{e}')


# ---------------------------------------------------------------------------------------------- status
def darkhorse_status(pipe, row, px_per_deg):
    trk = pipe.trk
    if not pipe.dh:
        s = trk.sigma() if trk.has_track() else None
        return {'tracker_mode': 'BASELINE', 'state': row.state, 'reason': None, 'decision': None,
                'accepted': bool(row.detected) if row.detected else None, 'confidence': row.confidence if row.detected else None,
                'sigma_deg': tuple(s) if s else None, 'estimate_deg': trk.estimate() if trk.has_track() else None,
                'predicted_px': (row.pred_x, row.pred_y) if num(row.pred_x) else None,
                'candidates_px': [(row.x, row.y, True)] if row.detected else None}
    t = trk.telemetry()
    sx, sy = px_per_deg
    ell = t.get('ellipse99_deg')
    cov = t.get('covariance_deg2')
    rh = t.get('r_hat_sigma_deg')
    return {'tracker_mode': 'DARKHORSE', 'state': t['state'], 'cgt_state': t.get('cgt_state'), 'reason': t.get('reason'),
            'decision': t.get('decision'), 'accepted': t.get('accepted') if t.get('detected') else None,
            'confidence': row.confidence if row.detected else None, 'nis': t.get('nis'), 'nis_window': t.get('nis_window'),
            'consistency': t.get('consistency'), 'r_hat_sigma_deg': max(rh) if rh else None, 'q_scale': t.get('q_scale'),
            'whiteness': t.get('whiteness'), 'covariance_deg2': {'pan': cov[0], 'tilt': cov[1]} if cov else None,
            'sigma_deg': tuple(t['sigma_deg']) if t.get('sigma_deg') else None,
            'predicted_px': (row.pred_x, row.pred_y) if num(row.pred_x) else None,
            'ellipse99_px': (ell[0] * sx, ell[1] * sy) if ell else None,
            'phys_gate_px': t['phys_gate_deg'] * sx if num(t.get('phys_gate_deg')) else None,
            'estimate_deg': tuple(t['estimate_deg']) if t.get('estimate_deg') else None, 'p_in_fov': t.get('p_in_fov'),
            'candidates_px': [(row.x, row.y, bool(t.get('accepted')))] if row.detected else None}


def search_status(pipe, pose, fov_deg, px_per_deg, search_mode):
    if not pipe.dh:
        return None
    t = pipe.trk.telemetry()
    s = t.get('search')
    if not s:
        return None
    first = t.get('first_lock_s')
    return {'mode': search_mode, 'active': bool(s.get('active')) and bool(s.get('setpoint_deg')), 'planner_mode': s.get('planner_mode'),
            'reason': s.get('reason'), 'kind': s.get('kind'), 'region_deg': tuple(s['region_deg']), 'limits_deg': tuple(s['limits_deg']),
            'path_deg': [tuple(p) for p in s.get('path_deg') or []], 'setpoint_deg': tuple(s['setpoint_deg']) if s.get('setpoint_deg') else None,
            'pose_deg': tuple(pose), 'fov_deg': tuple(fov_deg), 'px_per_deg': tuple(px_per_deg), 'elapsed_s': s.get('elapsed_s'),
            'time_to_cover_s': s.get('time_to_cover_s'), 'coverage_percent': s.get('coverage_percent'),
            'acquisition_timer_s': t.get('since_start_s') if first is None else first, 'pass': s.get('pass'), 'max_passes': s.get('max_passes')}


def layers(src_info, row, pipe, act, started, real, frames_ok):
    L = [('CAMERA', 'OK' if frames_ok else 'FAIL', f"{src_info['source']} {src_info['actual']['width']}x{src_info['actual']['height']} {src_info['measured_fps']:.1f} fps"),
         ('DETECTOR', 'OK' if row else 'WAIT', f"{pipe.cfg['detector']['colour']} laser, {row.detect_ms:.1f} ms" if row else '')]
    L.append(('TRACKER', 'FAIL' if row and row.state == 'SAFE_STOP' else 'OK', ('DARKHORSE' if pipe.dh else 'BASELINE') + (f' {row.state}' if row else '')))
    if pipe.dh:
        rtt = pipe.trk.rtt_ms
        L.append(('DARKHORSE', 'FAIL' if pipe.trk.fault.startswith('darkhorse') or 'darkhorse runtime' in pipe.note else 'OK',
                  f'sidecar {rtt:.2f} ms' if num(rtt) else 'sidecar'))
        sp = pipe.trk.search_setpoint()
        L.append(('SEARCH', 'OK' if sp and started and not pipe.hold_motion else ('WAIT' if sp else 'OFF'), pipe.cfg['darkhorse']['search_mode']))
    else:
        L += [('DARKHORSE', 'OFF', 'baseline tracker'), ('SEARCH', 'OFF', pipe.cfg['tracker']['search_mode'])]
    fw = (act.last_reply or {}).get('state') if isinstance(act.last_reply, dict) else None
    L.append(('SERIAL', 'OK' if pipe.link_ok else 'FAIL', ('port ' + str(act.port)) if real else 'mock (firmware core)'))
    L.append(('ESP32', 'FAIL' if not pipe.link_ok else ('OK' if started else 'WAIT'), f"{'REAL' if real else 'MOCK'} {fw or ('not armed' if not started else '')}"))
    return L


# ---------------------------------------------------------------------------------------------- operator actions
def calibrate(src, pipe, act, cfg, rec_dir, live, log):
    """Step test (pan, tilt) + latency test on the live phone frames, then the quality check. Saves a NAMED profile
    (never silently the active one). On a mock ESP32 the phone does not move: the step test fails honestly."""
    det = pipe.det

    def spot():
        pkt = src.read(timeout=1.0)
        if pkt is None:
            return None
        d, _ = det.detect(pkt.image, None, None)
        return (d.x, d.y) if d else None

    def spot_timed():
        pkt = src.read(timeout=1.0)
        if pkt is None:
            return None, time.monotonic()
        d, _ = det.detect(pkt.image, None, None)
        return ((d.x, d.y) if d else None), pkt.timestamp

    command = lambda a: act.goto(a[0], a[1])
    results = {}
    try:
        for axis in ('pan', 'tilt'):
            log(f'CALIBRATE: step test {axis}')
            results[f'step_{axis}'] = step_test(spot, command, time.sleep, axis, steps=(3.0, -3.0, 6.0, -6.0))
        log('CALIBRATE: latency test')
        results['latency'] = latency_test(spot_timed, command, time.sleep, delta=(4.0, 0.0), trials=3)
        act.goto(0.0, 0.0)
    except LinkError as e:
        return {'status': 'FAIL', 'checks': [{'check': 'serial', 'status': 'FAIL', 'reason': str(e)}]}, None
    meta = {'camera': {'source': live['source'], 'camera_id': live['camera_id'], 'orientation': live['orientation'],
                       'width': live['width'], 'height': live['height'], 'device': live.get('device')}}
    prof = make_profile(cfg, live['width'], live['height'], results=results, meta=meta)
    q = assess(prof, live)
    prof['_calibration_meta']['quality'] = q
    path = rec_dir / 'calibration_profile.json'
    path.write_text(json.dumps(clean(prof), indent=1, default=str))
    if q['status'] != 'FAIL':
        name = f"phone-{time.strftime('%Y%m%d-%H%M%S')}"
        config.save_profile(name, prof)
        log(f'CALIBRATE: quality {q["status"]}; saved as profile {name!r} (activate with: python calibrate.py --load {name})')
    else:
        log(f'CALIBRATE: quality FAIL - profile NOT saved as a usable profile (kept for inspection in {path})')
    return q, path


def self_test(src, pipe, act, started, log):
    """Layer-by-layer check + a small guarded move (+2 deg pan and back). Moves the servos in real mode."""
    out = []
    info = src.info()
    out.append(('camera', info['measured_fps'] > 1 and info['connected'], f"{info['source']} {info['measured_fps']:.1f} fps, dropped {info['dropped']}"))
    if pipe.dh:
        try:
            t0 = time.monotonic(); pipe.trk._call({'op': 'ping'}); out.append(('darkhorse runtime', True, f'{(time.monotonic() - t0) * 1000:.2f} ms ping'))
        except Exception as e:
            out.append(('darkhorse runtime', False, str(e)))
    try:
        r = act.hello()
        out.append(('serial + firmware', r.get('state') not in ('ESTOP', 'FAULT'), f"firmware {r.get('state')}, limits {act.limits_deg}"))
        # 2 deg pan nudge from where the gimbal holds (e.g. --start-pose), then back THERE, not to (0, 0)
        p0 = (tuple(r['commanded_deg']) if 'commanded_deg' in r else
              (r['commanded_cd'][0] / 100.0, r['commanded_cd'][1] / 100.0) if 'commanded_cd' in r else (0.0, 0.0))
        d = -2.0 if p0[0] > 0 else 2.0
        a = act.goto(p0[0] + d, p0[1])
        b = act.goto(*p0)
        tol = 0.6 if act.protocol == 'cardboard' else 0.05     # whole-degree firmware (+ gain/backlash model): half a step
        out.append(('guarded move', abs(a[0] - p0[0] - d) < tol and abs(b[0] - p0[0]) < tol and abs(b[1] - p0[1]) < tol,
                    f'commanded pan {p0[0] + d:.2f} -> firmware {a[0]:.2f}, back {b[0]:.2f}, {b[1]:.2f} (from {p0[0]:.2f}, {p0[1]:.2f})'))
    except LinkError as e:
        out.append(('serial + firmware', False, str(e)))
    for name, ok, why in out:
        log(f"TEST {'PASS' if ok else 'FAIL'} {name}: {why}")
    return out


# ---------------------------------------------------------------------------------------------- main
def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('--camera', default='phone', help='phone (default) | uvc | scrcpy | mac | synthetic | path to a video file')
    ap.add_argument('--mode', choices=['mock', 'real'], default='mock')
    ap.add_argument('--port', default=None, help='serial port for --mode real, e.g. /dev/cu.usbserial-0001')
    ap.add_argument('--protocol', choices=['codex', 'cardboard'], default='codex',
                    help='codex = 3D-printed gimbal, Codex firmware (authoritative); cardboard = backup gimbal test firmware')
    ap.add_argument('--size', default='1280x720', help='640x480 | 1280x720 | 1920x1080')
    ap.add_argument('--fps', type=float, default=30.0)
    ap.add_argument('--tracker', choices=['darkhorse', 'baseline'], default='darkhorse')
    ap.add_argument('--search', choices=SEARCH_MODES, default=None, help='default: config darkhorse.search_mode (spiral)')
    ap.add_argument('--profile', default=None, help='calibration profile name (config/profiles/NAME.json)')
    ap.add_argument('--config', default=None, help='extra JSON config overriding default + calibration')
    ap.add_argument('--colour', choices=['green', 'red'], default=None)
    ap.add_argument('--duration', type=float, default=None)
    ap.add_argument('--no-display', action='store_true')
    ap.add_argument('--no-record', action='store_true', help='no annotated.mp4')
    ap.add_argument('--track', action='store_true', help='start in TRACK (default: PREVIEW, no motion until TRACK)')
    ap.add_argument('--web', action='store_true',
                    help='also serve this console to the dashboard GIMBAL tab (Vercel or localhost) over a local link '
                         '(web_bridge.py: 127.0.0.1 only, per-run key, OptiTrack origins only)')
    ap.add_argument('--web-port', type=int, default=8765)
    ap.add_argument('--web-origin', action='append', default=[], help='extra dashboard origin allowed to connect')
    ap.add_argument('--start-pose', nargs=2, type=float, metavar=('PAN', 'TILT'), default=None,
                    help='real mode: after connecting, move to this logical pose (deg) and hold (e.g. to point the camera past '
                         'an obstruction). Needed on boards that reset and HOME when the port opens (cardboard firmware).')
    a = ap.parse_args()
    if a.mode == 'real' and not a.port:
        raise SystemExit('--mode real needs --port (the ESP32 serial port). Nothing was moved.')

    src, phone = open_camera(a)
    first = src.read(timeout=5.0)
    if first is None:
        src.close()
        raise SystemExit(f'Camera opened but delivered no frame: {src.info().get("last_error")}. Nothing was moved.')
    w, h = first.width, first.height
    info = src.info()
    print(f'camera: {first.label} [{first.source}] {info["device"]} id {first.camera_id} {w}x{h} orientation {first.orientation}')

    cfg = config.load(a.config, profile=a.profile)
    over = {'tracker': {'mode': a.tracker}, 'camera': {'width': w, 'height': h, 'fps': a.fps}}
    if a.search:
        over['darkhorse'] = {'search_mode': a.search}
    if a.colour:
        over['detector'] = {'colour': a.colour}
    if first.capture_timestamp is not None:
        # The source gives each frame's capture (exposure-start) time on this Mac's clock: use it as is, instead of
        # subtracting the ASSUMED arrival_to_exposure_s from it a second time.
        over['camera']['arrival_to_exposure_s'] = 0.0
    cfg = config.with_overrides(cfg, over)
    config.validate(cfg)
    cal_active = config.CALIBRATION_FILE.exists() or a.profile
    if not cal_active:
        print('WARNING: no calibration profile - px/deg is the DEFAULT assumption (press CALIBRATE on the real gimbal).')

    real = a.mode == 'real'
    try:
        if a.protocol == 'cardboard' and not real:
            raise SystemExit('--protocol cardboard is the real backup gimbal: use --mode real --port PORT (the mock is the Codex core).')
        act = open_actuator(a.protocol, a.port if real else 'mock', cfg)
        if real:
            hello = act.hello()                     # REAL_HARDWARE only with a board that answers
            print(f'ESP32 on {a.port} ({a.protocol}): firmware {hello.get("firmware", "Codex")} state {hello.get("state")}')
    except LinkError as e:
        src.close()
        raise SystemExit(f'Serial link failed ({"REAL " + a.port if real else "mock"}): {e}. Nothing was moved.')
    if a.start_pose and not real:
        raise SystemExit('--start-pose moves real servos: use it with --mode real.')
    if a.start_pose:
        held = act.goto(*a.start_pose)                # explicit operator request: move once, then HOLD
        print(f'start pose {a.start_pose} -> firmware holds {held}')
    kind = run_kind(first.source, real)
    out = Path(cfg['logging']['directory']) / f'phone-{time.strftime("%Y%m%d-%H%M%S")}'
    out.mkdir(parents=True, exist_ok=True)
    tap = WireTap.install(act, out / 'serial_wire.log')
    # MOCK ESP32: the servos do not move the camera -> fixed camera, the ESP32 commands are advisory (still generated,
    # sent and logged). REAL: the camera rides on the gimbal and the pose follows the commands.
    pipe = TrackingPipeline(cfg, act, (w, h), fixed_camera=not real)
    if a.start_pose:                                  # the camera already points there: start the pose model there too
        from tracker.pose import PoseEstimator
        pipe.ctl.set(tuple(a.start_pose))
        pipe.pose = PoseEstimator(pipe.servo_model, pipe.clock(), pose0=tuple(pipe.ctl.cmd))
    search_mode = cfg['darkhorse']['search_mode'] if pipe.dh else cfg['tracker']['search_mode']
    cam_rec = {k: info.get(k) for k in ('source', 'label', 'camera_id', 'device', 'orientation', 'requested', 'actual')}
    rec = RunRecorder(out, kind, cfg, camera=cam_rec,
                      actuator={'protocol': a.protocol, 'port': a.port if real else 'mock', 'kind': 'REAL_ESP32' if real else 'MOCK_ESP32',
                                'gimbal': 'CARDBOARD backup (test firmware)' if a.protocol == 'cardboard' else ('FINAL-DESIGN-2 (Codex firmware)' if real else 'none (mock)'),
                                'mock_is': None if real else 'Codex ControlCore.cpp compiled on this Mac (wall clock)',
                                'camera_moves_with_commands': real},
                      tracker_mode=a.tracker, search_mode=search_mode, calibration_profile=a.profile or ('active' if cal_active else 'DEFAULT'),
                      extra={'phone': clean(phone)})
    if pipe.dh:
        rec.set(darkhorse={'runtime_cfg': pipe.trk.runtime_cfg, 'describe': pipe.trk.describe, 'envelope': pipe.trk.envelope,
                           'manifest': {k: pipe.trk.manifest.get(k) for k in ('runtime_sha256', 'source_commit', 'source_branch')}})
    feas = (pipe.trk.envelope['rows'] if pipe.dh else [])
    cam = CameraModel(cfg['calibration']).rescaled(w, h)
    px_per_deg = (cam.fx * math.pi / 180, cam.fy * math.pi / 180)
    fov_deg = tuple(2 * v for v in cam.half_fov())
    log = CsvLog(out / 'telemetry.csv')
    notes = []
    say = lambda m: (print(m), notes.append((round(time.monotonic(), 3), m)))

    bridge = None
    if a.web:
        from web_bridge import WebBridge
        bridge = WebBridge(a.web_port, extra_origins=a.web_origin)
        print(f'WEB CONSOLE: open  {bridge.dashboard_link()}')
        print(f'             local  {bridge.dashboard_link("http://localhost:3017")}')
        print(f'             link {bridge.url}  key {bridge.token}  (valid for this run only)')
    web_last = 0.0

    state = ConsoleState()
    if not a.no_display:
        cv2.namedWindow(WIN, cv2.WINDOW_AUTOSIZE)
        cv2.setMouseCallback(WIN, state.controls.on_mouse)
    started, phase = False, 'PREVIEW'
    pipe.hold_motion = True                         # startup disabled: nothing is commanded before TRACK
    vw, rows, fails, fps_hist = None, [], 0, []
    t_end = time.monotonic() + a.duration if a.duration else None
    failure = None
    tests, cal_q = None, None

    def start_tracking():
        nonlocal started, phase
        if pipe.estopped or not pipe.link_ok:
            say('TRACK refused: e-stop or serial fault latched (restart after inspection)')
            return
        if not started:
            pipe.start(home=False)                  # HELLO -> adopt firmware limits -> ENABLE -> hold where it is
            started = pipe.link_ok
            if pipe.dh:
                rec.set(darkhorse={**rec.record['darkhorse'], 'runtime_cfg': pipe.trk.runtime_cfg, 'describe': pipe.trk.describe})
        if started:
            pipe.hold_motion, phase = False, 'TRACKING'
            say(f'TRACK: closed loop on ({"REAL servos" if real else "MOCK ESP32"})')

    if a.track:
        start_tracking()
    pkt = first
    try:
        while True:
            if pkt is None:
                pkt = src.read(timeout=1.0)
            if pkt is None:
                fails += 1
                if fails >= cfg['camera']['max_read_failures'] or not src.info()['connected']:
                    failure = f'camera stopped delivering frames ({src.info().get("last_error")})'
                    say(f'{failure} - stopping safely (servos hold)')
                    break
                continue
            fails = 0
            row = pipe.process(pkt.frame_id, pkt.image, pkt.timestamp)
            done_t = time.monotonic()
            rec.frame(pkt, done_t, src.dropped, pipe)
            rows.append(row)
            log.write(row)
            if row.state == 'SAFE_STOP' and not failure:
                failure = pipe.note or 'SAFE_STOP'
                phase = 'ESTOP' if pipe.estopped else phase
            fps_hist = (fps_hist + [pkt.timestamp])[-30:]
            fps = (len(fps_hist) - 1) / (fps_hist[-1] - fps_hist[0]) if len(fps_hist) > 1 and fps_hist[-1] > fps_hist[0] else float('nan')
            info = src.info()
            cap = pkt.capture_timestamp
            pose = pipe.pose.at(done_t)
            status = {
                'mode': a.mode, 'protocol': a.protocol, 'port': a.port if real else 'mock', 'link_ok': pipe.link_ok, 'armed': act.armed,
                'estop': pipe.estopped, 'fw_limits': pipe.fw_info['limits_deg'] if pipe.fw_info else None, 'fps_avg': fps,
                'paused': pipe.hold_motion, 'aim_px': pipe.aim_px,
                'camera': {'label': pkt.label, 'source': pkt.source, 'camera_id': pkt.camera_id, 'device': info['device'],
                           'width': pkt.width, 'height': pkt.height, 'fps_measured': info['measured_fps'], 'frame_id': pkt.frame_id,
                           'timestamp': pkt.timestamp, 'capture_timestamp': cap,
                           'frame_age_ms': (done_t - (cap if cap is not None else pkt.host_receive_timestamp)) * 1000,
                           'dropped': info['dropped'], 'connected': info['connected'], 'stalled': (info['last_frame_age_ms'] or 0) > 500},
                'run_mode': kind, 'actuator': 'REAL_ESP32' if real else 'MOCK_ESP32',
                'layers': layers(info, row, pipe, act, started, real, info['connected']),
                'darkhorse': darkhorse_status(pipe, row, px_per_deg),
                'search': search_status(pipe, pose, fov_deg, px_per_deg, search_mode),
                'feasibility': feas, 'phase': phase,
                'buttons_enabled': {'CALIBRATE': not pipe.estopped, 'TEST': not pipe.estopped, 'TRACK': not pipe.estopped and pipe.link_ok,
                                    'HOLD': started, 'TOGGLE_TRACKER': phase in ('PREVIEW', 'HOLDING'), 'CYCLE_SEARCH': phase in ('PREVIEW', 'HOLDING') and pipe.dh,
                                    'HOME': started and pipe.link_ok, 'RESET': pipe.link_ok},
            }
            vis = compose(pkt.image, row, status, state)
            if not a.no_record and cfg['logging']['annotate_video']:
                if vw is None:
                    vw = cv2.VideoWriter(str(out / 'annotated.mp4'), cv2.VideoWriter_fourcc(*'mp4v'), a.fps, (vis.shape[1], vis.shape[0]))
                vw.write(vis)
            actions = []
            if not a.no_display:
                cv2.imshow(WIN, vis)
                actions = state.controls.poll(cv2.waitKey(1))
            if bridge is not None:
                actions += bridge.take_actions()
                now = time.monotonic()
                if now - web_last >= 1.0 / WEB_FPS:
                    web_last = now
                    bridge.publish(pkt.image, tracked_view(pkt.image, row, status), clean({
                        **status, 'row': dataclasses.asdict(row), 'notes': notes[-14:], 'tests': tests, 'calibration_quality': cal_q,
                        'run': {'id': rec.run_id, 'dir': str(out), 'label': rec.record['label'], 'tracker_mode': a.tracker,
                                'search_mode': search_mode, 'profile': a.profile, 'real': real}, 'server_time': now}))
                idle = bridge.idle_s(now)
                if a.no_display and phase == 'TRACKING' and idle is not None and idle > WEB_IDLE_HOLD_S:
                    pipe.hold_motion, phase = True, 'HOLDING'
                    say(f'HOLD: the web console stopped polling for {idle:.1f} s (servos hold, PWM on); press TRACK to resume')
            pkt = None
            for act_name in actions:
                if act_name == 'QUIT':
                    raise KeyboardInterrupt
                if act_name == 'ESTOP':
                    pipe.emergency_stop(); phase = 'ESTOP'
                    say('EMERGENCY STOP latched. Clear it after inspection: ' + ('re-open the port (the cardboard board resets) '
                        'or send CLEAR' if a.protocol == 'cardboard' else 'the Codex bench tool (CLEAR)') + '.')
                elif act_name == 'TRACK':
                    start_tracking()
                elif act_name == 'HOLD' and started:
                    pipe.hold_motion, phase = True, 'HOLDING'
                    say('HOLD: no new motion, servos hold (PWM on)')
                elif act_name == 'RESET':
                    if pipe.reset_tracker():
                        rec.event('RESET', pipe.clock())
                        say('tracker reset -> SEARCH')
                elif act_name == 'HOME' and started and pipe.link_ok:
                    try:
                        held = act.home_blocking(); pipe.ctl.set(held or (0.0, 0.0)); say('HOME: neutral, holding')
                    except LinkError as e:
                        pipe._fault(f'home failed: {e}')
                elif act_name == 'CALIBRATE':
                    phase = 'CALIBRATING'
                    say(f'CALIBRATE on {"REAL servos (they move)" if real else "the MOCK ESP32 (the phone does not move: expect FAIL)"}')
                    live = {'width': w, 'height': h, 'source': pkt_src(src), 'camera_id': first.camera_id, 'orientation': first.orientation, 'device': info['device']}
                    cal_q, cal_path = calibrate(src, pipe, act, cfg, out, live, say)
                    rec.set(calibration_check={'quality': cal_q, 'profile_file': str(cal_path) if cal_path else None})
                    act.hold(); started = started and pipe.link_ok; pipe.hold_motion = True; phase = 'HOLDING' if started else 'PREVIEW'
                elif act_name == 'TEST':
                    phase = 'TESTING'
                    say(f'TEST: layer check + guarded move ({"REAL servos move 2 deg" if real else "MOCK ESP32"})')
                    tests = self_test(src, pipe, act, started, say)
                    rec.set(self_test=[{'check': n, 'ok': ok, 'detail': d} for n, ok, d in tests])
                    act.hold(); pipe.hold_motion = True; phase = 'HOLDING' if started else 'PREVIEW'
                elif act_name in ('TOGGLE_TRACKER', 'CYCLE_SEARCH'):
                    say(f'{act_name}: restart the demo with --tracker / --search (a run keeps one mode so it stays replayable)')
            if t_end and time.monotonic() >= t_end:
                break
    except KeyboardInterrupt:
        pass
    finally:
        pipe.shutdown()
        if bridge is not None:
            bridge.close()
        src.close()
        log.close()
        if vw:
            vw.release()
        if not a.no_display:
            cv2.destroyAllWindows()
        info = src.info()
        summary = metrics(rows, info, pipe, tap)
        tap.close()
        (out / 'summary.json').write_text(json.dumps(clean(summary), indent=1, default=str))
        rec.finish(summary, failure, ['telemetry.csv', 'serial_wire.log', 'summary.json'] + (['annotated.mp4'] if vw else []))
        (out / 'operator_log.json').write_text(json.dumps(notes, indent=1))
        print(json.dumps(clean({k: summary[k] for k in ('frames', 'camera_fps', 'backend_fps', 'frame_age_ms', 'dropped_frames', wire_key(pipe), 'states')}), default=str))
        print(f'run {rec.run_id} ({kind}: {rec.record["label"]}) -> {out}')
        if real:
            print('Servos are HOLDING their last position (STOP). Support the phone, then switch off the servo supply.')


def pkt_src(src):
    return src.source


WEB_FPS = 15.0                  # frames/s published to the web console (the tracker still runs at the camera rate)
WEB_IDLE_HOLD_S = 3.0           # --web --no-display: if the page stops polling while TRACKING, HOLD (nobody is watching)


def wire_key(pipe):
    """The wire summary is labelled by what was on the wire: never 'mock' for a real ESP32."""
    return 'mock_esp32' if pipe.fixed_camera else 'real_esp32_wire'


def metrics(rows, info, pipe, tap):
    q = lambda v, p: float(np.percentile(v, p)) if v else None
    stat = lambda v: {'n': len(v), 'p50': q(v, 50), 'p95': q(v, 95), 'max': max(v) if v else None}
    f = lambda k: [getattr(r, k) for r in rows if num(getattr(r, k))]
    t = [r.t_frame for r in rows]
    proc = f('detect_ms')
    return {
        'label': 'MEASURED on this Mac. Phone-side exposure/ISP time is not visible to the Mac unless the source maps the capture clock.',
        'frames': len(rows), 'camera_fps': info['measured_fps'],
        'backend_fps': (len(t) - 1) / (t[-1] - t[0]) if len(t) > 1 and t[-1] > t[0] else None,
        'dropped_frames': info['dropped'], 'camera_frames_total': info['frames'],
        'capture_to_host_ms': info.get('capture_to_host_ms'),
        'frame_age_ms': stat(f('frame_age_ms')), 'detect_ms': stat(proc), 'command_latency_ms': stat(f('command_latency_ms')),
        'serial_rtt_ms': stat(f('serial_rtt_ms')),
        'darkhorse_rtt_ms_last': pipe.trk.rtt_ms if pipe.dh else None,
        'detection_rate_pct': 100 * sum(r.detected for r in rows) / len(rows) if rows else None,
        'states': dict(Counter(r.state for r in rows)), 'events': dict(Counter(r.event for r in rows if r.event)),
        'safe_stop': any(r.state == 'SAFE_STOP' for r in rows), wire_key(pipe): tap.summary(),
    }


if __name__ == '__main__':
    main()

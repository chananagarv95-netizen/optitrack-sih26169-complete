#!/usr/bin/env python3
"""Live demonstration: camera -> laser detection -> tracker -> Codex ESP32 protocol -> ESP32 -> 2x MG996R.

  python demo.py --camera 0 --mode real --port /dev/cu.usbserial-XXXX      # THE DEMO (real ESP32)
  python demo.py --camera 0 --mode mock                                     # no hardware: firmware logic on the laptop

Keys:  x = EMERGENCY STOP (PWM off, latched - the tilt payload can drop: keep a hand near it)
       h = home (slew to neutral, hold)   space = pause/resume motion (hold)   r = reset tracker (-> SEARCH)
       q/Esc = quit (STOP: servos HOLD)
A camera that disconnects or stops delivering frames ends the run safely (STOP/hold) after camera.max_read_failures.
Startup: HELLO -> read the firmware's limits/slew -> ENABLE -> HOME (slew to neutral) -> hold. The servos move only
while a target is tracked; on target loss the firmware is told to STOP (holds the angle, PWM stays on); motion resumes
only after a confirmed re-acquisition. Any serial failure latches SAFE_STOP (hold; the firmware's own 500 ms
watchdog freezes and holds if the laptop is gone).
Every run writes runs/demo-<time>/telemetry.csv, summary.json, config_used.json (+ annotated.mp4 unless --no-record).
"""
import argparse
import json
import math
import time
from collections import Counter
from pathlib import Path

import cv2
import numpy as np

import config
from pipeline import TrackingPipeline, CsvLog
from serial_protocol.actuators import open_actuator
from serial_protocol.link import LinkError
from software_version import version_info
from vision.camera import FrameSource
from vision.dashboard import compose


def summarise(rows, mode, protocol, port, cam, pipe):
    q = lambda v, p: float(np.percentile(v, p)) if v else None
    f = lambda k: [getattr(r, k) for r in rows if not math.isnan(getattr(r, k))]
    t = [r.t_frame for r in rows]
    stats = lambda v: {'n': len(v), 'p50': q(v, 50), 'p95': q(v, 95), 'max': max(v) if v else None}
    states = Counter(r.state for r in rows)
    return {
        'label': ('MEASURED on this run (laptop side). Frame arrival is the laptop clock; camera exposure/ISP/transport '
                  'delay is not visible here - see calibrate.py latency test.'),
        'mode': mode, 'protocol': protocol, 'port': port, 'frames': len(rows),
        'delivered_fps': (len(t) - 1) / (t[-1] - t[0]) if len(t) > 1 and t[-1] > t[0] else None,
        'camera_frames_dropped_stale': cam.dropped,
        'frame_age_ms': stats(f('frame_age_ms')), 'detect_ms': stats(f('detect_ms')),
        'command_latency_ms': stats(f('command_latency_ms')), 'serial_rtt_ms': stats(f('serial_rtt_ms')),
        'detection_rate_pct': 100 * sum(r.detected for r in rows) / len(rows) if rows else None,
        'state_fraction': {k: v / len(rows) for k, v in states.items()},
        'events': dict(Counter(r.event for r in rows if r.event)),
        'safe_stop': any(r.state == 'SAFE_STOP' for r in rows), 'last_note': rows[-1].note if rows else '',
        'firmware_limits_deg': pipe.fw_info['limits_deg'] if pipe.fw_info else None,
        'firmware_slew_deg_s': pipe.fw_info['rate_deg_s'] if pipe.fw_info else None,
    }


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('--camera', default=None, help='camera index, stream URL or video file (default: config camera.source)')
    ap.add_argument('--mode', choices=['mock', 'real'], default='mock')
    ap.add_argument('--port', default=None, help='serial port for --mode real, e.g. /dev/cu.usbserial-0001 or COM5')
    ap.add_argument('--protocol', choices=['codex', 'legacy'], default=None, help='default: config serial.protocol (codex)')
    ap.add_argument('--config', default=None, help='extra JSON config overriding default + calibration')
    ap.add_argument('--profile', default=None, help='calibration profile name (config/profiles/NAME.json)')
    ap.add_argument('--width', type=int, default=None); ap.add_argument('--height', type=int, default=None)
    ap.add_argument('--colour', choices=['green', 'red'], default=None)
    ap.add_argument('--no-home', action='store_true', help='do not slew to neutral at startup (hold where it is)')
    ap.add_argument('--duration', type=float, default=None, help='stop after N seconds')
    ap.add_argument('--no-display', action='store_true')
    ap.add_argument('--no-record', action='store_true')
    a = ap.parse_args()

    cfg = config.load(a.config, profile=a.profile)
    if a.colour:
        cfg['detector']['colour'] = a.colour
    protocol = a.protocol or cfg['serial']['protocol']
    port = 'mock' if a.mode == 'mock' else (a.port or cfg['serial']['port'])
    if a.mode == 'real' and not port:
        raise SystemExit('--mode real needs --port (e.g. /dev/cu.usbserial-XXXX or COM5). Nothing was moved.')
    cam_cfg = cfg['camera']
    src = str(a.camera if a.camera is not None else cam_cfg['source'])
    try:
        cam = FrameSource(src, a.width or cam_cfg['width'], a.height or cam_cfg['height'], cam_cfg['fps'], cam_cfg['latest_frame_only'])
    except RuntimeError as e:
        raise SystemExit(f'Camera unavailable: {e}. Nothing was moved.')
    print(f'camera {src}: {cam.width}x{cam.height} @ {cam.fps:.1f} fps (reported)')
    if not config.CALIBRATION_FILE.exists():
        print('WARNING: no config/calibration.json - camera px/deg is the DEFAULT assumption. Run calibrate.py first.')

    try:
        act = open_actuator(protocol, port, cfg)
    except LinkError as e:
        cam.close()
        raise SystemExit(f'Serial link failed, not starting (no motion was commanded): {e}')

    pipe = TrackingPipeline(cfg, act, (cam.width, cam.height))
    if a.mode == 'real':
        print('Starting: servos will ENABLE and slew to neutral. Keep a hand near the phone/laser.')
    pipe.start(home=not a.no_home)
    if not pipe.link_ok:
        print('START FAILED:', pipe.note)
    else:
        print(f'firmware limits {pipe.fw_info["limits_deg"]} deg, slew {pipe.fw_info["rate_deg_s"]} deg/s')
    out = Path(cfg['logging']['directory']) / f'demo-{time.strftime("%Y%m%d-%H%M%S")}'
    out.mkdir(parents=True, exist_ok=True)
    (out / 'config_used.json').write_text(json.dumps({**cfg, '_mode': a.mode, '_protocol': protocol, '_port': port, '_camera': src}, indent=1))
    run_record = {'software': version_info(), 'mode': a.mode, 'protocol': protocol, 'port': port, 'camera': src,
                  'profile': a.profile, 'calibration': cfg['calibration'], 'config': cfg,
                  'calibration_provenance': (json.loads(config.CALIBRATION_FILE.read_text()).get('_calibration_meta', {}).get('provenance')
                                             if config.CALIBRATION_FILE.exists() and not a.profile else None)}
    log = CsvLog(out / 'telemetry.csv')
    vw = None
    paused = False
    rows = []
    t_end = time.monotonic() + a.duration if a.duration else None
    fails, fps_hist = 0, []
    print(f'running - telemetry in {out}')
    try:
        while True:
            item = cam.read()
            if item is None:
                fails += 1
                if fails >= cam_cfg['max_read_failures']:
                    print('camera disconnected / stream ended - stopping safely (servos hold)')
                    break
                continue
            fails = 0
            idx, frame, t_frame = item
            pipe.hold_motion = paused
            row = pipe.process(idx, frame, t_frame)
            rows.append(row)
            log.write(row)
            fps_hist.append(t_frame)
            fps_hist = fps_hist[-30:]
            fps_avg = (len(fps_hist) - 1) / (fps_hist[-1] - fps_hist[0]) if len(fps_hist) > 1 and fps_hist[-1] > fps_hist[0] else float('nan')
            vis = compose(frame, row, {'mode': a.mode, 'protocol': protocol, 'port': port, 'armed': act.armed,
                                       'estop': pipe.estopped, 'fw_limits': pipe.fw_info['limits_deg'] if pipe.fw_info else None,
                                       'fps_avg': fps_avg, 'paused': paused, 'aim_px': pipe.aim_px})
            if not a.no_record and cfg['logging']['annotate_video']:
                if vw is None:
                    vw = cv2.VideoWriter(str(out / 'annotated.mp4'), cv2.VideoWriter_fourcc(*'mp4v'), cam.fps or 30, (vis.shape[1], vis.shape[0]))
                vw.write(vis)
            if not a.no_display:
                cv2.imshow('SIH laser tracker', vis)
                k = cv2.waitKey(1) & 0xFF
                if k in (ord('q'), 27):
                    break
                if k == ord('x'):
                    pipe.emergency_stop()
                    print('EMERGENCY STOP latched (PWM off). Clear it with the Codex bench tool (CLEAR) after inspection.')
                if k == ord('h') and pipe.link_ok:
                    try:
                        held = act.home_blocking()
                        pipe.ctl.set(held or (0.0, 0.0))
                    except LinkError as e:
                        pipe._fault(f'home failed: {e}')
                if k == ord(' '):
                    paused = not paused
                if k == ord('r'):
                    print('tracker reset' if pipe.reset_tracker() else 'reset refused (e-stop or serial fault: restart the demo)')
            if t_end and time.monotonic() >= t_end:
                break
    except KeyboardInterrupt:
        pass
    finally:
        pipe.shutdown()
        cam.close()
        log.close()
        if vw:
            vw.release()
        cv2.destroyAllWindows()
        summary = summarise(rows, a.mode, protocol, port, cam, pipe)
        (out / 'summary.json').write_text(json.dumps(summary, indent=1, default=str))
        (out / 'run.json').write_text(json.dumps({**run_record, 'summary': summary, 'invalid_frames': pipe.invalid_frames}, indent=1, default=str))
        print(json.dumps({k: summary[k] for k in ('frames', 'delivered_fps', 'frame_age_ms', 'serial_rtt_ms', 'events', 'safe_stop')}, default=str))
        print(f'logs in {out}')
        if a.mode == 'real':
            print('Servos are HOLDING their last position (STOP). Support the phone/laser, then switch off the servo supply.')


if __name__ == '__main__':
    main()

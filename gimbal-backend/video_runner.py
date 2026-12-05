"""Run the full tracker on a recorded video (or a webcam) with no hardware.

The camera is fixed in a recording, so the gimbal cannot change the image: commands are ADVISORY, but they still go
through the real chain - Codex serial protocol -> simulated ESP32 (the Codex firmware core compiled on this machine) -
so the logged commands are what the firmware would have accepted, clamped and slewed.

Deterministic for files: the pipeline clock is the video's own timestamps and the simulated ESP32 runs on that clock,
so the same video + config + software give byte-identical telemetry (checked with a SHA-256 of the log). Wall-clock
timing (processing speed) is measured separately and kept out of the digest.
"""
import hashlib
import json
import math
import time
from pathlib import Path

import cv2
import numpy as np

import config
from pipeline import TrackingPipeline, CsvLog, CSV_REQUIRED
from serial_protocol.actuators import CodexActuator
from software_version import version_info
from vision.camera import FrameSource
from vision.dashboard import compose

DETERMINISTIC_EXCLUDE = ('detect_ms',)          # wall-clock based even on a media clock


class MediaClock:
    def __init__(self):
        self.t = 0.0

    def __call__(self):
        return self.t


def sha256_file(path, chunk=1 << 22):
    h = hashlib.sha256()
    with open(path, 'rb') as f:
        for b in iter(lambda: f.read(chunk), b''):
            h.update(b)
    return h.hexdigest()


def log_digest(rows):
    h = hashlib.sha256()
    for r in rows:
        d = {k: v for k, v in r.__dict__.items() if k not in DETERMINISTIC_EXCLUDE}
        h.update(repr([v if not isinstance(v, float) or not math.isnan(v) else None for v in d.values()]).encode())
    return h.hexdigest()


def run_video(source, cfg, out, width=None, height=None, skip=0, max_frames=None, show=False, record=True,
              firmware_profile=True, progress=True):
    """Returns the summary dict. source: video path, or a camera index/URL (then the wall clock is used)."""
    out = Path(out)
    out.mkdir(parents=True, exist_ok=True)
    is_file = Path(str(source)).is_file()
    src = FrameSource(str(source), latest_only=not is_file)
    W = int(width or src.width)
    H = int(height or src.height)
    clock = MediaClock() if is_file else time.monotonic
    act = CodexActuator('sim' if is_file else 'mock', cfg, sim_clock=clock if is_file else None)
    if firmware_profile:                        # the commissioning-like CAL used in simulation (limits, slew)
        act.hello()
        for axis, vals in cfg['simulation']['firmware_profile'].items():
            act.calibrate_axis(axis, *vals)
    pipe = TrackingPipeline(cfg, act, (W, H), clock=clock, fixed_camera=True,
                            sleep=(lambda s: setattr(clock, 't', clock.t + s)) if is_file else time.sleep)
    pipe.start(home=False)
    log = CsvLog(out / 'telemetry.csv')
    vw = None
    rows, wall_ms, n_read = [], [], 0
    fps_hist = []
    t_start = time.perf_counter()
    try:
        while True:
            item = src.read()
            if item is None:
                break
            idx, frame, t = item
            n_read += 1
            if skip and idx % (skip + 1):
                continue
            if max_frames and len(rows) >= max_frames:
                break
            if (frame.shape[1], frame.shape[0]) != (W, H):
                frame = cv2.resize(frame, (W, H), interpolation=cv2.INTER_AREA)
            if is_file:
                clock.t = t
            w0 = time.perf_counter()
            row = pipe.process(idx, frame, t)
            wall_ms.append((time.perf_counter() - w0) * 1000)
            rows.append(row)
            log.write(row)
            fps_hist.append(time.perf_counter())
            fps_avg = (len(fps_hist[-30:]) - 1) / (fps_hist[-1] - fps_hist[-30:][0]) if len(fps_hist) > 1 else float('nan')
            if record or show:
                vis = compose(frame, row, {'mode': 'video' if is_file else 'webcam', 'protocol': 'codex (simulated ESP32)',
                                           'port': 'sim' if is_file else 'mock', 'armed': act.armed, 'estop': pipe.estopped,
                                           'fw_limits': pipe.fw_info['limits_deg'] if pipe.fw_info else None,
                                           'fps_avg': fps_avg, 'aim_px': pipe.aim_px, 'keys': 'q quit   (commands advisory)',
                                           'proc_ms': wall_ms[-1] if is_file else None})
                if record:
                    if vw is None:
                        vw = cv2.VideoWriter(str(out / 'annotated.mp4'), cv2.VideoWriter_fourcc(*'mp4v'),
                                             (src.fps or 30) / (skip + 1), (vis.shape[1], vis.shape[0]))
                    vw.write(vis)
                if show:
                    cv2.imshow('SIH tracker - recorded video', vis)
                    if (cv2.waitKey(1) & 0xFF) in (ord('q'), 27):
                        break
            if progress and len(rows) % 150 == 0:
                print(f'  {len(rows)} frames', flush=True)
    finally:
        log.close()
        if vw:
            vw.release()
        if show:
            cv2.destroyAllWindows()
        pipe.shutdown()
        src.close()
    elapsed = time.perf_counter() - t_start
    summary = summarise(rows, wall_ms, elapsed)
    summary.update({
        'label': ('MEASURED FROM REAL VIDEO (detector/tracker behaviour on this recording; commands advisory through a '
                  'SIMULATED ESP32). NOT an accuracy result (no ground truth) and NOT verified on hardware.'
                  if is_file else 'SOFTWARE-ONLY webcam run; commands to a simulated ESP32 (mock).'),
        'input': {'source': str(source), 'is_file': is_file, 'sha256': sha256_file(source) if is_file else None,
                  'native_resolution': [src.width, src.height], 'processed_resolution': [W, H], 'source_fps': src.fps,
                  'frames_read': n_read, 'frames_processed': len(rows), 'skip': skip, 'max_frames': max_frames},
        'log_sha256': log_digest(rows), 'deterministic': is_file,
        'digest_excludes': list(DETERMINISTIC_EXCLUDE), 'invalid_frames': pipe.invalid_frames,
        'software': version_info(), 'calibration': cfg['calibration'], 'csv_columns_required': [c for c, _ in CSV_REQUIRED],
    })
    (out / 'run_config.json').write_text(json.dumps({'config': cfg, 'source': str(source), 'width': W, 'height': H,
                                                     'skip': skip, 'max_frames': max_frames,
                                                     'firmware_profile': firmware_profile}, indent=1))
    (out / 'summary.json').write_text(json.dumps(summary, indent=1, default=str))
    trajectory(rows, out)
    return summary


def summarise(rows, wall_ms, elapsed):
    n = len(rows)
    q = lambda v, p: float(np.percentile(v, p)) if v else None
    det = [r for r in rows if r.detected]
    engaged = [r for r in rows if r.detected or r.state in ('TRACK', 'PREDICT')]
    trk = [r for r in rows if r.state in ('TRACK', 'PREDICT')]
    reacq, gap_start, prev = [], None, None
    for r in rows:
        if r.state != 'TRACK' and prev is not None and prev.state in ('TRACK', 'PREDICT') and r.state != 'PREDICT':
            gap_start = r.t_frame
        if r.state == 'TRACK' and gap_start is not None:
            if r.t_frame - gap_start >= 0.2:
                reacq.append(round(r.t_frame - gap_start, 3))
            gap_start = None
        prev = r
    err = [math.hypot(r.err_x_px, r.err_y_px) for r in det]
    trans = []
    for r in rows:
        if not trans or trans[-1][1] != r.state:
            trans.append((round(r.t_frame, 3), r.state))
    sent = [r for r in rows if not math.isnan(r.t_command)]
    dur = rows[-1].t_frame - rows[0].t_frame if n > 1 else 0
    return {
        'frames': n, 'detection_rate_pct': 100 * len(det) / n if n else None,
        'tracking_continuity_pct': 100 * len(trk) / len(engaged) if engaged else None,
        'reacquisition_times_s': reacq,
        'offset_from_aim_point_px': {'mean': float(np.mean(err)) if err else None, 'p95': q(err, 95), 'max': max(err) if err else None,
                                     'note': 'where the spot sat relative to the aim point in a FIXED recording; not tracking accuracy'},
        'mean_confidence': float(np.mean([r.confidence for r in det])) if det else None,
        'advisory_commands': {'sent': len(sent), 'rate_hz': len(sent) / dur if dur else None,
                              'events': {e: sum(1 for r in rows if r.event == e) for e in sorted({r.event for r in rows if r.event})}},
        'processing_ms_per_frame': {'p50': q(wall_ms, 50), 'p95': q(wall_ms, 95), 'max': max(wall_ms) if wall_ms else None,
                                    'note': 'MEASURED wall time of pipeline.process on this computer (decode excluded)'},
        'processing_rate_fps': 1000.0 / float(np.mean(wall_ms)) if wall_ms else None,
        'wall_clock_s': elapsed,
        'state_transitions': trans,
    }


def trajectory(rows, out):
    import csv
    with open(out / 'trajectory.csv', 'w', newline='') as f:
        w = csv.writer(f)
        w.writerow(['timestamp', 'laser_x', 'laser_y', 'predicted_x', 'predicted_y', 'pan_command', 'tilt_command',
                    'fw_pan', 'fw_tilt', 'state'])
        for r in rows:
            w.writerow([f'{r.t_frame:.6f}'] + [('' if isinstance(v, float) and math.isnan(v) else f'{v:.3f}')
                        for v in (r.x, r.y, r.pred_x, r.pred_y, r.pan_cmd_deg, r.tilt_cmd_deg, r.fw_pan_deg, r.fw_tilt_deg)] + [r.state])
    import matplotlib
    matplotlib.use('Agg')
    import matplotlib.pyplot as plt
    t = [r.t_frame for r in rows]
    fig, ax = plt.subplots(3, 1, figsize=(10, 7), sharex=True)
    ax[0].plot(t, [r.x for r in rows], '.', ms=2, label='laser x')
    ax[0].plot(t, [r.y for r in rows], '.', ms=2, label='laser y')
    ax[0].plot(t, [r.pred_x for r in rows], '-', lw=0.8, label='predicted x')
    ax[0].plot(t, [r.pred_y for r in rows], '-', lw=0.8, label='predicted y')
    ax[0].set_ylabel('px'); ax[0].legend(fontsize=7)
    ax[1].plot(t, [r.pan_cmd_deg for r in rows], label='pan cmd')
    ax[1].plot(t, [r.tilt_cmd_deg for r in rows], label='tilt cmd')
    ax[1].plot(t, [r.fw_pan_deg for r in rows], '--', lw=0.8, label='pan fw (simulated ESP32)')
    ax[1].plot(t, [r.fw_tilt_deg for r in rows], '--', lw=0.8, label='tilt fw (simulated ESP32)')
    ax[1].set_ylabel('advisory deg'); ax[1].legend(fontsize=7)
    states = ['SEARCH', 'ACQUIRE', 'TRACK', 'PREDICT', 'LOST', 'REACQUIRE', 'SAFE_STOP']
    ax[2].plot(t, [states.index(r.state) for r in rows], drawstyle='steps-post')
    ax[2].set_yticks(range(len(states)), states); ax[2].set_xlabel('time s')
    fig.tight_layout()
    fig.savefig(out / 'trajectory.png', dpi=110)
    plt.close(fig)

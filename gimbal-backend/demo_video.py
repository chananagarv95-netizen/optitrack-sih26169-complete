#!/usr/bin/env python3
"""Recorded-video demo (no hardware): laser detection + tracking on a phone recording, or a live webcam.

  python demo_video.py --video recording.mp4                 # annotated video, CSV, summary JSON, trajectory
  python demo_video.py --video recording.mp4 --show          # also display the dashboard while it runs
  python demo_video.py --video rec.mp4 --width 1280 --height 720 --skip 1   # resize; process every 2nd frame
  python demo_video.py --webcam 0 --show --max-frames 300    # webcam (wall clock; not deterministic)
Outputs in runs/video-<name>-<time>/: annotated.mp4, telemetry.csv, trajectory.csv/.png, summary.json,
run_config.json (feed that to replay.py to reproduce the run exactly).
Commands are ADVISORY (a recording cannot be steered) and go through the Codex protocol to a SIMULATED ESP32.
"""
import argparse
import json
import time
from pathlib import Path

import config
from video_runner import run_video


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    g = ap.add_mutually_exclusive_group(required=True)
    g.add_argument('--video', help='video file')
    g.add_argument('--webcam', help='camera index or stream URL')
    ap.add_argument('--config', default=None, help='extra JSON config override')
    ap.add_argument('--profile', default=None, help='calibration profile name (config/profiles/NAME.json)')
    ap.add_argument('--colour', choices=['green', 'red'], default=None)
    ap.add_argument('--width', type=int, default=None)
    ap.add_argument('--height', type=int, default=None)
    ap.add_argument('--skip', type=int, default=0, help='skip N frames between processed frames')
    ap.add_argument('--max-frames', type=int, default=None)
    ap.add_argument('--show', action='store_true')
    ap.add_argument('--no-record', action='store_true', help='do not write annotated.mp4')
    ap.add_argument('--out', default=None)
    a = ap.parse_args()
    cfg = config.load(a.config, profile=a.profile)
    if a.colour:
        cfg['detector']['colour'] = a.colour
    source = a.video or a.webcam
    name = Path(a.video).stem if a.video else f'webcam{a.webcam}'
    out = a.out or f'runs/video-{name}-{time.strftime("%Y%m%d-%H%M%S")}'
    s = run_video(source, cfg, out, a.width, a.height, a.skip, a.max_frames, a.show, not a.no_record)
    keys = ('frames', 'detection_rate_pct', 'tracking_continuity_pct', 'reacquisition_times_s', 'processing_rate_fps', 'log_sha256')
    print(json.dumps({k: s[k] for k in keys}, indent=1, default=str))
    print('wrote', out)


if __name__ == '__main__':
    main()

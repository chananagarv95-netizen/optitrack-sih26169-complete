#!/usr/bin/env python3
"""Deterministic replay: reproduce a recorded-video run and check that the analysis/logs are identical.

  python replay.py --video recording.mp4 --config my_config.json         # run with a given full/override config
  python replay.py --run runs/video-rec-20260929-120000                   # re-run exactly as recorded and VERIFY
  python replay.py --run runs/video-... --verify-only                     # just print the recorded digest
Same video (checked by SHA-256) + same config + same software => byte-identical telemetry (log_sha256).
Exit code 0 = identical, 1 = different (the differing summary keys are printed), 2 = input changed.
"""
import argparse
import json
import sys
import time
from pathlib import Path

import config
from video_runner import run_video, sha256_file


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('--video')
    ap.add_argument('--config', help='JSON: a full config (run_config.json "config") or an override of default.json')
    ap.add_argument('--run', help='a previous run directory (uses its run_config.json and verifies its summary)')
    ap.add_argument('--out', default=None)
    ap.add_argument('--verify-only', action='store_true')
    a = ap.parse_args()
    ref = None
    if a.run:
        rc = json.loads((Path(a.run) / 'run_config.json').read_text())
        ref = json.loads((Path(a.run) / 'summary.json').read_text())
        if a.verify_only:
            print(ref['log_sha256']); return 0
        cfg, video = rc['config'], a.video or rc['source']
        width, height, skip, maxf = rc['width'], rc['height'], rc['skip'], rc['max_frames']
        if ref['input']['sha256'] and sha256_file(video) != ref['input']['sha256']:
            print('INPUT CHANGED: video SHA-256 differs from the recorded run'); return 2
    else:
        if not a.video:
            ap.error('--video or --run is required')
        video = a.video
        cfg = config.load()
        if a.config:
            data = json.loads(Path(a.config).read_text())
            cfg = data['config'] if 'config' in data else config.with_overrides(cfg, data)
        width = height = maxf = None
        skip = 0
    config.validate(cfg)
    out = a.out or f'runs/replay-{Path(video).stem}-{time.strftime("%Y%m%d-%H%M%S")}'
    s = run_video(video, cfg, out, width, height, skip, maxf, show=False, record=False, progress=False)
    print('log_sha256', s['log_sha256'])
    if ref is None:
        print('wrote', out); return 0
    same = s['log_sha256'] == ref['log_sha256']
    print('REPLAY IDENTICAL' if same else 'REPLAY DIFFERS', '| recorded', ref['log_sha256'][:16], '| replay', s['log_sha256'][:16])
    if not same:
        for k in ('frames', 'detection_rate_pct', 'tracking_continuity_pct', 'reacquisition_times_s'):
            if s.get(k) != ref.get(k):
                print(f'  {k}: recorded {ref.get(k)}  replay {s.get(k)}')
        if s['software']['source_sha256'] != ref['software']['source_sha256']:
            print('  software source changed since the recorded run')
    return 0 if same else 1


if __name__ == '__main__':
    sys.exit(main())

#!/usr/bin/env python3
"""Replay the TRACKER DECISIONS of any recorded run (live phone, Mac webcam, recorded video or simulation) and verify
them: feeds tracker_inputs.jsonl (exactly what the tracker was given each frame: exposure time, measured direction,
confidence, pose) into a fresh tracker of the same mode and configuration, and compares every per-frame decision
(state, reason code, measurement decision, estimate, search setpoint) with what was recorded.

  python replay_tracker.py runs/phone-20260930-120000            # exit 0 = IDENTICAL, 1 = DIFFERENT, 2 = bad input

A live camera cannot be re-shot, so this is the deterministic replay of a live run: the camera/detector outputs are
the recorded inputs; the tracker/Darkhorse supervisor/search planner are re-executed. Faults imposed from outside the
tracker (serial failure, e-stop) are re-applied at the recorded frame.
"""
import argparse
import hashlib
import json
import sys
from pathlib import Path

from calibration.model import CameraModel, ServoMap
from evidence import canonical, decision_digest_fields
from tracker.darkhorse import DarkhorseTracker
from tracker.state_machine import TargetTracker


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('run')
    a = ap.parse_args()
    d = Path(a.run)
    try:
        rec = json.loads((d / 'run.json').read_text())
        cfg = json.loads((d / 'config_used.json').read_text())
        lines = [json.loads(l) for l in (d / 'tracker_inputs.jsonl').read_text().splitlines() if l.strip()]
    except (OSError, ValueError) as e:
        print(f'bad run folder: {e}'); return 2
    mode = rec['tracker_mode']
    if mode == 'darkhorse':
        rc = (rec.get('darkhorse') or {}).get('runtime_cfg')
        if not rc:
            print('run.json has no darkhorse.runtime_cfg'); return 2
        cal = cfg['calibration']
        trk = DarkhorseTracker(cfg, CameraModel(cal), ServoMap(cfg['servo']), cfg['camera']['fps'], runtime_cfg=rc)
    else:
        trk = TargetTracker(cfg['tracker'])
    h, first = hashlib.sha256(), None
    try:
        for k, ln in enumerate(lines):
            if 'event' in ln:
                if ln['event'] == 'RESET':
                    trk.reset(ln['t'])
                continue
            if mode == 'darkhorse':
                trk.set_pose(ln['pose'])
            trk.update(ln['t_exp'], None if ln['z'] is None else tuple(ln['z']), ln['conf'])
            if ln['out']['state'] == 'SAFE_STOP' and trk.state != 'SAFE_STOP':
                trk.safe_stop('replayed external fault')
            out = decision_digest_fields(trk)
            h.update(canonical(out).encode())
            if first is None and canonical(out) != canonical(ln['out']):
                first = (k, ln['frame_id'], ln['out'], out)
    finally:
        if mode == 'darkhorse':
            trk.close()
    same = first is None and h.hexdigest() == rec.get('decisions_sha256', h.hexdigest())
    print(f'{rec["run_id"]}  {rec["kind"]}  tracker {mode}  frames {len(lines)}  replay {"IDENTICAL" if same else "DIFFERENT"}')
    if first:
        print(f'first difference at frame {first[1]} (line {first[0]}): recorded {first[2]} replayed {first[3]}')
    print(f'decisions_sha256 recorded {rec.get("decisions_sha256")} replayed {h.hexdigest()}')
    return 0 if same else 1


if __name__ == '__main__':
    sys.exit(main())

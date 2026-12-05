#!/usr/bin/env python3
"""Hardware-free end-to-end simulation (SIMULATED - not a hardware measurement).

frame source (synthetic camera) -> laser detector -> tracker/predictor -> controller -> Codex serial protocol
-> simulated ESP32 (the real Codex firmware core, compiled on this machine, simulated clock) -> simulated MG996R
(delay, speed limit, lag, backlash, deadband) -> next frame.

  python simulate.py                                   # 12 qualification scenarios -> runs/sim-<time>/
  python simulate.py --repeat 2                        # + determinism check (identical logs on every repeat)
  python simulate.py --scenario moderate --video moderate
  python simulate.py --suite legacy --protocol legacy  # the original 6 scenarios on the earlier protocol
All parameters: config/default.json 'simulation' (plus the normal tracker/control sections). Deterministic.
"""
import argparse
import hashlib
import json
import math
import time
from pathlib import Path

import cv2

import config
from pipeline import CsvLog
from simulation import sim
from software_version import version_info
from vision.overlay import draw


def row_digest(rows):
    """Hash of every logged field (all sim-clock based -> deterministic)."""
    h = hashlib.sha256()
    for r in rows:
        h.update(repr([v if not isinstance(v, float) or not math.isnan(v) else None for v in r.__dict__.values()]).encode())
    return h.hexdigest()


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('--suite', choices=['qualification', 'legacy'], default='qualification')
    ap.add_argument('--scenario', action='append', help='run only these scenarios')
    ap.add_argument('--protocol', choices=['codex', 'legacy'], default=None, help='default: config simulation.protocol')
    ap.add_argument('--config', default=None, help='extra JSON config override')
    ap.add_argument('--video', action='append', default=[], help='write an annotated MP4 for these scenarios')
    ap.add_argument('--repeat', type=int, default=1, help='run each scenario N times and check the logs are identical')
    ap.add_argument('--out', default=None)
    a = ap.parse_args()
    base = config.load(a.config, use_calibration=False)
    cfg = sim.sim_config(base)
    protocol = a.protocol or base['simulation']['protocol']
    scen = sim.qualification_scenarios() if a.suite == 'qualification' else sim.scenarios()
    out = Path(a.out or f'runs/sim-{time.strftime("%Y%m%d-%H%M%S")}')
    out.mkdir(parents=True, exist_ok=True)
    summary = {'label': 'SIMULATED / SOFTWARE-ONLY - synthetic camera, modelled MG996R, Codex firmware logic on this '
                        'computer. NOT verified on hardware; not a physical tracking-accuracy claim.',
               'suite': a.suite, 'protocol': protocol, 'software': version_info(),
               'simulation_config': cfg['simulation'], 'scenarios': {}}
    all_det = True
    for sc in scen:
        if a.scenario and sc.name not in a.scenario:
            continue
        digests = []
        for rep in range(a.repeat):
            rec = [] if (sc.name in a.video and rep == 0) else None
            rows, truth = sim.run(sc, cfg, record=rec, protocol=protocol)
            digests.append(row_digest(rows))
            if rep == 0:
                m = sim.qualification_metrics(rows, truth, sim.run.last, cfg['simulation']['fps'])
                log = CsvLog(out / f'{sc.name}.csv')
                for r in rows:
                    log.write(r)
                log.close()
                if rec:
                    vw = cv2.VideoWriter(str(out / f'{sc.name}.mp4'), cv2.VideoWriter_fourcc(*'mp4v'), 30, (sim.W, sim.H))
                    for frame, row, tpx in rec:
                        vw.write(draw(frame, row, truth_px=tpx))
                    vw.release()
        det = len(set(digests)) == 1
        all_det &= det
        m['note'] = sc.note
        m['log_sha256'] = digests[0]
        m['deterministic_over_repeats'] = det if a.repeat > 1 else None
        summary['scenarios'][sc.name] = m
        il = m['image_error_px_while_locked']
        print(f"{sc.name:24s} detect {m['detection_rate_pct']:5.1f}%  continuity {m['tracking_continuity_pct']:5.1f}%  "
              f"false-lock events {m['false_lock_events']}  image error locked mean {il['mean'] or 0:5.1f} px max {il['max'] or 0:6.1f} px  "
              f"reacq {[round(x, 2) if x is not None else None for x in m['acquisition_and_reacquisition_s']]}  "
              f"servo lag {m['simulated_servo_lag_deg']['mean'] or 0:.2f} deg  cmd {m['command_rate_hz']:.1f} Hz  "
              f"safe_stop {m['safe_stop']}  fw {(m['final_firmware'] or {}).get('state')}"
              + (f"  deterministic {det}" if a.repeat > 1 else ''), flush=True)
    summary['all_deterministic'] = all_det if a.repeat > 1 else None
    (out / 'summary.json').write_text(json.dumps(summary, indent=1, default=str))
    print('wrote', out / 'summary.json', '' if a.repeat == 1 else f'(all deterministic: {all_det})')


if __name__ == '__main__':
    main()

#!/usr/bin/env python3
"""
Run the rig software (OPTITRACK-REAL-CAMERA-IMPL/software/demo_phone.py) UNCHANGED, except that its recorded video
holds the RAW camera frames instead of the annotated console view, so the screen's ArUco markers and frame counter
are intact for the truth analysis (t3/t5). The hardware tree is not modified: demo_phone is imported and its
module-level `compose` is replaced before main() runs. One video frame is written per processed frame, in the same
loop iteration that writes the telemetry row, so video frame i <-> telemetry row i. No firmware is flashed.

    python3 hardware-tests/rig_run.py --mode real --protocol cardboard --port <PORT> --profile cardboard \
        --camera phone --size 1280x720 --duration 60 --no-display [--track] [--web]
Writes the normal run directory; its annotated.mp4 = RAW frames, and raw_frames.json marks it so.
"""
import json
import os
import sys

SOFTWARE = os.path.abspath(os.path.join(os.path.dirname(__file__), '../../../OPTITRACK-REAL-CAMERA-IMPL/software'))
sys.path.insert(0, SOFTWARE)
os.chdir(SOFTWARE)
import demo_phone  # noqa: E402

demo_phone.compose = lambda image, *a, **k: image.copy()
sys.argv = ['demo_phone.py'] + sys.argv[1:]
try:
    demo_phone.main()
finally:
    runs = sorted((d for d in os.listdir('runs') if d.startswith('phone-')), key=lambda d: os.path.getmtime(os.path.join('runs', d)))
    if runs:
        json.dump({'annotated_mp4_contains': 'RAW camera frames (hardware-tests/rig_run.py)', 'argv': sys.argv},
                  open(os.path.join('runs', runs[-1], 'raw_frames.json'), 'w'), indent=1)
        print('run dir:', os.path.join(SOFTWARE, 'runs', runs[-1]))

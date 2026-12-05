#!/usr/bin/env python3
"""Direction / magnitude probe from the phone camera itself: hold a reference frame at (0, 0), visit each pose
(firmware-slewed, inside the firmware limits), and measure the scene shift with phase correlation on the RAW
camera frames (orientation as saved). Positive dx = scene moved right in the image; dy = moved down.
Convention: +PAN (camera turns to ITS right) -> scene moves LEFT; +TILT (camera up) -> scene moves DOWN.
  .venv/bin/python image_shift_probe.py --poses "6,0;-6,0" --out evidence/final-gimbal/S6/pan_shift.json"""
import argparse, json, time
import cv2, numpy as np
import config
from serial_protocol.actuators import CodexActuator
from vision.camera import open_camera
ap = argparse.ArgumentParser(); ap.add_argument('--poses', required=True); ap.add_argument('--out', required=True)
ap.add_argument('--port', default='/dev/cu.usbserial-5A770550981'); ap.add_argument('--settle', type=float, default=1.0)
a = ap.parse_args()
poses = [tuple(float(v) for v in p.split(',')) for p in a.poses.split(';')]
cam = open_camera('phone', 1280, 720, 30)
act = CodexActuator(a.port, config.load())

def grab(n=10):
    imgs = []
    while len(imgs) < n:
        it = cam.read(2.0)
        if it is not None:
            imgs.append(cv2.cvtColor(it[1], cv2.COLOR_BGR2GRAY).astype(np.float32))
    return np.mean(imgs[-5:], axis=0)

out = []
try:
    act.goto(0.0, 0.0); time.sleep(a.settle); ref = grab()
    win = cv2.createHanningWindow(ref.shape[::-1], cv2.CV_32F)
    for p in poses:
        act.goto(*p); time.sleep(a.settle)
        (dx, dy), resp = cv2.phaseCorrelate(ref, grab(), win)
        out.append({'pose_deg': list(p), 'dx_px': round(dx, 1), 'dy_px': round(dy, 1), 'response': round(resp, 3)})
        print(json.dumps(out[-1]))
        act.goto(0.0, 0.0); time.sleep(a.settle)
finally:
    act.close(hold=True); cam.close()
json.dump({'utc': time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime()), 'frame_size': list(ref.shape[::-1]), 'orientation': cam.orientation,
           'label': 'MEASURED (phone camera, phase correlation; raw frames)', 'results': out}, open(a.out, 'w'), indent=1)

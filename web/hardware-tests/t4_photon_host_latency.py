#!/usr/bin/env python3
"""
T4 — photon -> host latency (GT-2, HIL link 1/13). The phone films screen_beacon.html on a monitor of THIS Mac.
latency(k) = host arrival time of the camera frame showing counter k  -  display time of counter k (page log).
Both clocks are this Mac: the page logs wall time (performance.timeOrigin + rAF), the recorder logs time.monotonic();
`record` samples (time.time(), time.monotonic()) pairs before and after the recording to map one onto the other.
The rAF time is when the frame was submitted; panel scan-out + response (~1 refresh) is INCLUDED in the result.

    python3 hardware-tests/t4_photon_host_latency.py record OUT_PREFIX [--seconds 60] [--source phone] [--size 1280x720]
    python3 hardware-tests/t4_photon_host_latency.py analyze OUT_PREFIX PAGE_LOG.json
    python3 hardware-tests/t4_photon_host_latency.py selfcheck

Pre-registered result (not a pass/fail): median, P95 and max latency (host arrival and mapped device capture),
frames with a decoded counter (>= 90 % required for a valid run), counter monotonicity, sync drift between the
before/after clock pairs (must be < 2 ms for a valid run).
"""
import json
import os
import subprocess
import sys
import time

import cv2
import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import hwlib  # noqa: E402

SOFTWARE = os.path.abspath(os.path.join(os.path.dirname(__file__), '../../../OPTITRACK-REAL-CAMERA-IMPL/software'))


def sync_pairs(n=20):
    out = []
    for _ in range(n):
        a = time.time(); m = time.monotonic(); b = time.time()
        out.append({'wall_s': (a + b) / 2, 'mono_s': m, 'spread_s': b - a})
        time.sleep(0.005)
    return out


def record(prefix, seconds, source, size):
    before = sync_pairs()
    py = os.path.join(SOFTWARE, '.venv/bin/python')
    subprocess.run([py if os.path.exists(py) else sys.executable, 'camera_diagnostic.py', '--record', os.path.abspath(prefix + '.mkv'),
                    '--source', source, '--size', size, '--seconds', str(seconds), '--no-window'], cwd=SOFTWARE, check=True)
    after = sync_pairs()
    json.dump({'before': before, 'after': after}, open(prefix + '.sync.json', 'w'), indent=1)


def mono_minus_wall(sync):
    return float(np.median([p['mono_s'] - p['wall_s'] for p in sync]))


def analyze(prefix, page_log, video=None, stamps=None):
    sync = json.load(open(prefix + '.sync.json'))
    off_b, off_a = mono_minus_wall(sync['before']), mono_minus_wall(sync['after'])
    off = (off_b + off_a) / 2
    meta, pages = hwlib.load_page_log(page_log)
    W, H = meta['screen_px']
    ts = json.load(open(stamps or (prefix + '.mkv.timestamps.json')))
    frames = ts.get('frames') or ts.get('timestamps') or ts
    cap = cv2.VideoCapture(video or (prefix + '.mkv'))
    lat_host, lat_cap, ks, decoded, i = [], [], [], 0, 0
    while True:
        ok, img = cap.read()
        if not ok or i >= len(frames):
            break
        gray = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)
        Hcs, n = hwlib.homography(gray, W, H)
        k = hwlib.read_counter(gray, Hcs, W, H) if Hcs is not None else None
        f = frames[i]
        if k is not None and k in pages:
            decoded += 1
            disp_mono = pages[k]['wall_ms'] / 1000 + off
            lat_host.append(1000 * (f['host_receive_timestamp'] - disp_mono))
            if f.get('capture_timestamp') is not None:
                lat_cap.append(1000 * (f['capture_timestamp'] - disp_mono))
            ks.append(k)
        i += 1
    q = lambda xs: {**{kk: round(v, 2) for kk, v in hwlib.quantiles(xs).items()}, 'max': round(max(xs), 2), 'n': len(xs)} if xs else None
    return {'test': 'T4 photon->host latency', 'frames': i, 'decoded_counter_frames': decoded, 'decoded_fraction': decoded / max(1, i),
            'counter_monotonic': all(b >= a for a, b in zip(ks, ks[1:])), 'sync_drift_ms': round(1000 * abs(off_a - off_b), 3),
            'latency_host_arrival_ms': q(lat_host), 'latency_device_capture_mapped_ms': q(lat_cap),
            'valid': decoded / max(1, i) >= 0.9 and abs(off_a - off_b) < 0.002,
            'includes': 'display scan-out and panel response (~1 refresh) — not removable from a photon measurement with this setup'}


def selfcheck():
    """Synthetic recording: screen frames k displayed every 1/60 s, camera at 30 fps, known 120 ms photon->host."""
    import tempfile
    d = tempfile.mkdtemp(); prefix = os.path.join(d, 'rec')
    W, H, cw, ch = 1920, 1080, 960, 540
    wall0 = time.time()
    pages = [{'k': k, 'raf_ms': k * 1000 / 60, 'wall_ms': (wall0 + k / 60) * 1000, 'beacon_px': [900 + k, 500], 'blink': False} for k in range(200)]
    json.dump({'screen_px': [W, H], 'frames': pages}, open(prefix + '.page.json', 'w'))
    sync = sync_pairs(5)
    json.dump({'before': sync, 'after': sync}, open(prefix + '.sync.json', 'w'))
    off = mono_minus_wall(sync)
    Hsc = cv2.getPerspectiveTransform(np.float32([[0, 0], [W, 0], [W, H], [0, H]]), np.float32([[60, 40], [900, 30], [920, 500], [40, 510]]))
    vw = cv2.VideoWriter(prefix + '.avi', cv2.VideoWriter_fourcc(*'MJPG'), 30, (cw, ch))
    stamps = []
    for j in range(90):
        k = 2 * j + 1                                    # camera sees every other displayed frame
        img = cv2.warpPerspective(hwlib.render_screen(W, H, k, pages[k]['beacon_px']), Hsc, (cw, ch))
        vw.write(cv2.cvtColor(img, cv2.COLOR_GRAY2BGR))
        disp_mono = pages[k]['wall_ms'] / 1000 + off
        stamps.append({'host_receive_timestamp': disp_mono + 0.120, 'capture_timestamp': disp_mono + 0.010})
    vw.release()
    json.dump({'frames': stamps}, open(prefix + '.ts.json', 'w'))
    r = analyze(prefix, prefix + '.page.json', video=prefix + '.avi', stamps=prefix + '.ts.json')
    assert r['decoded_fraction'] > 0.95 and r['counter_monotonic'], r
    assert abs(r['latency_host_arrival_ms']['p50'] - 120) < 0.5 and abs(r['latency_device_capture_mapped_ms']['p50'] - 10) < 0.5, r
    print(f"t4 self-check: decoded {r['decoded_counter_frames']}/{r['frames']} counters, recovered latency {r['latency_host_arrival_ms']['p50']} ms (truth 120) and {r['latency_device_capture_mapped_ms']['p50']} ms (truth 10)")


if __name__ == '__main__':
    a = sys.argv[1:] or ['selfcheck']
    opt = lambda k, d: a[a.index(k) + 1] if k in a else d
    if a[0] == 'record':
        record(a[1], float(opt('--seconds', 60)), opt('--source', 'phone'), opt('--size', '1280x720'))
    elif a[0] == 'analyze':
        print(json.dumps(analyze(a[1], a[2]), indent=1))
    else:
        selfcheck()

#!/usr/bin/env python3
"""
T3 — real servo closed loop against screen truth (GT-3, HIL links 4/5/9/13). Truth is independent of OptiTrack:
per camera frame, the ArUco homography + frame counter + page log give where the beacon really is in the image.

Procedure (operator at the E-STOP; no firmware flashing):
  1. Open hardware-tests/screen_beacon.html full-screen on a monitor of this Mac; colour green; trajectory per run.
  2. Point the cardboard gimbal (phone) at the monitor so all 4 markers are in view at the rest pose and the
     beacon's path stays within +-15 deg of rest.
  3. For each run below (3 repetitions each): START the page, then
       python3 hardware-tests/rig_run.py --mode real --protocol cardboard --port <PORT> --profile cardboard \
           --camera phone --size 1280x720 --duration 40 --no-display --track
     stop the page (Esc), download its log, and analyze:
       python3 hardware-tests/t3_closed_loop.py analyze RUN_DIR PAGE_LOG.json --px-per-deg 18.952 > RUN_DIR/t3_result.json
     runs: static (blinks scripted) | step (300 px, every 4 s) | linear (60 px/s, i.e. well under 5 deg/s)
  4. Repeat 3 with --mode mock (no motion) for the open-loop detector-only baseline (labelled MOCK).

Reported (pre-registered; PS thresholds unchanged, pointing in real degrees via --px-per-deg):
  pointing error  |truth image position - image centre| on truth-visible frames: mean, RMSE, P95, max (px and deg)
  detector error  |telemetry laser_x,y - truth| on frames with a detection: RMSE, P95 (px)
  lock retention  TRACK frames / truth-visible frames after the first TRACK (%)
  reacquisition   first TRACK after each scripted blink ends (s); failed if none before the next blink
  step response   per step: settle time to |pointing error| < 1 deg held 0.5 s; overshoot (deg)
  photon->motion  per step: display time of the step frame -> capture time of the first frame where a fixed screen
                  point (screen centre) moves > 2 px in the image (the gimbal has started to move)
    python3 hardware-tests/t3_closed_loop.py selfcheck      # synthetic run with known truth (no hardware)
"""
import json
import math
import os
import sys

import cv2
import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import hwlib  # noqa: E402


def frame_truth(video, page_log):
    """Per video frame: counter k, beacon truth in the image (or None), image position of the screen centre."""
    meta, pages = hwlib.load_page_log(page_log)
    W, H = meta['screen_px']
    cap = cv2.VideoCapture(video)
    out = []
    while True:
        ok, img = cap.read()
        if not ok:
            break
        gray = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)
        Hcs, n = hwlib.homography(gray, W, H)
        rec = {'k': None, 'truth': None, 'screen_centre_img': None, 'markers': n, 'size': (img.shape[1], img.shape[0])}
        if Hcs is not None:
            k = hwlib.read_counter(gray, Hcs, W, H)
            rec['k'] = k
            rec['screen_centre_img'] = hwlib.to_image(Hcs, [[W / 2, H / 2]])[0].tolist()
            if k is not None and k in pages and pages[k]['beacon_px'] is not None:
                u, v = hwlib.to_image(Hcs, [pages[k]['beacon_px']])[0]
                if 0 <= u < img.shape[1] and 0 <= v < img.shape[0]:
                    rec['truth'] = [float(u), float(v)]
        out.append(rec)
    return meta, pages, out


def analyze(run_dir, page_log, px_per_deg, video=None, rows=None, sync_off=None):
    meta, pages, ft = frame_truth(video or os.path.join(run_dir, 'annotated.mp4'), page_log)
    rows = rows if rows is not None else hwlib.load_telemetry(run_dir)
    n = min(len(rows), len(ft))
    w, h = ft[0]['size'] if ft else (0, 0)
    c = ((w - 1) / 2, (h - 1) / 2)
    pe, de, vis, trk, first = [], [], 0, 0, None
    for i in range(n):
        r, f = rows[i], ft[i]
        st = r.get('state')
        if first is None and st == 'TRACK':
            first = i
        if f['truth'] is None:
            continue
        e = math.hypot(f['truth'][0] - c[0], f['truth'][1] - c[1]); pe.append(e)
        lx, ly = hwlib.fnum(r.get('laser_x')), hwlib.fnum(r.get('laser_y'))
        if lx is not None and ly is not None:
            de.append(math.hypot(lx - f['truth'][0], ly - f['truth'][1]))
        if first is not None and i >= first:
            vis += 1; trk += st == 'TRACK'
    stats = lambda xs: {'n': len(xs), 'mean': float(np.mean(xs)), 'rmse': float(np.sqrt(np.mean(np.square(xs)))), 'p95': hwlib.quantiles(xs, (0.95,))['p95'], 'max': float(max(xs))} if xs else None
    deg = lambda s: {k: (v / px_per_deg if k != 'n' else v) for k, v in s.items()} if s else None
    # Reacquisition after scripted blinks: blink end = first page frame after a blink run; first TRACK after it.
    tsec = [hwlib.fnum(r.get('timestamp')) for r in rows[:n]]
    reacq, ks = [], [f['k'] for f in ft[:n]]
    blink_ends = sorted({k for k in pages if pages[k]['blink'] is False and pages.get(k - 1, {}).get('blink') is True})
    for be in blink_ends:
        i0 = next((i for i in range(n) if ks[i] is not None and ks[i] >= be), None)
        if i0 is None:
            continue
        i1 = next((i for i in range(i0, n) if rows[i].get('state') == 'TRACK'), None)
        reacq.append(None if i1 is None else tsec[i1] - tsec[i0])
    # Step response and photon->motion latency (step trajectory only).
    steps, lat = [], []
    if meta.get('trajectory') == 'step':
        jumps = [k for k in sorted(pages) if pages.get(k - 1) and pages[k]['beacon_px'] and pages[k - 1]['beacon_px'] and abs(pages[k]['beacon_px'][0] - pages[k - 1]['beacon_px'][0]) > 50]
        off = sync_off if sync_off is not None else 0.0
        for jk in jumps:
            i0 = next((i for i in range(n) if ks[i] is not None and ks[i] >= jk), None)
            if i0 is None or i0 < 5:
                continue
            ref = np.mean([ft[i]['screen_centre_img'] for i in range(max(0, i0 - 5), i0) if ft[i]['screen_centre_img']], axis=0)
            mv = next((i for i in range(i0, n) if ft[i]['screen_centre_img'] and np.hypot(*(np.array(ft[i]['screen_centre_img']) - ref)) > 2), None)
            if mv is not None and sync_off is not None:
                lat.append(1000 * (tsec[mv] - (pages[jk]['wall_ms'] / 1000 + off)))
            errs = [(tsec[i] - tsec[i0], math.hypot(ft[i]['truth'][0] - c[0], ft[i]['truth'][1] - c[1]) / px_per_deg) for i in range(i0, n) if ft[i]['truth']]
            settle = next((t for j, (t, e) in enumerate(errs) if e < 1 and all(e2 < 1 for t2, e2 in errs[j:] if t2 - t <= 0.5)), None)
            steps.append({'k': jk, 'settle_s': settle})
    return {'test': 'T3 closed loop', 'trajectory': meta.get('trajectory'), 'frames': n, 'truth_frames': len(pe),
            'pointing_error_px': stats(pe), 'pointing_error_deg': deg(stats(pe)), 'detector_error_px': stats(de),
            'lock_retention_percent': 100 * trk / vis if vis else None, 'reacquisition_s': reacq, 'steps': steps,
            'photon_to_motion_ms': lat or None, 'px_per_deg': px_per_deg,
            'note': 'photon_to_motion needs --sync from t4 (wall<->monotonic); pointing error assumes the aim point is the image centre'}


def selfcheck():
    """Synthetic: camera fixed (mock), beacon static at a known screen point -> known pointing/detector errors."""
    import tempfile
    d = tempfile.mkdtemp()
    W, H, cw, ch = 1920, 1080, 1280, 720
    Hsc = cv2.getPerspectiveTransform(np.float32([[0, 0], [W, 0], [W, H], [0, H]]), np.float32([[100, 60], [1180, 50], [1200, 660], [80, 670]]))
    bx, by = 960, 540
    pages = [{'k': k, 'raf_ms': k * 16.7, 'wall_ms': 1e12 + k * 16.7, 'beacon_px': None if 30 <= k < 40 else [bx, by], 'blink': 30 <= k < 40} for k in range(80)]
    json.dump({'screen_px': [W, H], 'trajectory': 'static', 'frames': pages}, open(os.path.join(d, 'page.json'), 'w'))
    vw = cv2.VideoWriter(os.path.join(d, 'v.avi'), cv2.VideoWriter_fourcc(*'MJPG'), 30, (cw, ch))
    exact = cv2.perspectiveTransform(np.float64([[[bx, by]]]), Hsc.astype(np.float64))[0, 0]
    rows = []
    for k in range(80):
        vw.write(cv2.cvtColor(cv2.warpPerspective(hwlib.render_screen(W, H, k, pages[k]['beacon_px']), Hsc, (cw, ch)), cv2.COLOR_GRAY2BGR))
        vis = pages[k]['beacon_px'] is not None
        rows.append({'timestamp': str(100 + k / 30), 'state': 'TRACK' if vis and k > 5 and not (40 <= k < 44) else 'SEARCH',
                     'laser_x': str(exact[0] + 1.0) if vis else '', 'laser_y': str(exact[1]) if vis else ''})
    vw.release()
    r = analyze(d, os.path.join(d, 'page.json'), 18.952, video=os.path.join(d, 'v.avi'), rows=rows)
    e_true = math.hypot(exact[0] - (cw - 1) / 2, exact[1] - (ch - 1) / 2)
    assert abs(r['pointing_error_px']['mean'] - e_true) < 0.5, (r['pointing_error_px'], e_true)
    assert abs(r['detector_error_px']['rmse'] - 1.0) < 0.5, r['detector_error_px']
    assert len(r['reacquisition_s']) == 1 and abs(r['reacquisition_s'][0] - 4 / 30) < 1e-6, r['reacquisition_s']
    print(f"t3 self-check: pointing error {r['pointing_error_px']['mean']:.2f} px (truth {e_true:.2f}), detector RMSE {r['detector_error_px']['rmse']:.2f} px (truth 1.00), reacquisition {r['reacquisition_s'][0]:.3f} s (truth 0.133)")


if __name__ == '__main__':
    a = sys.argv[1:] or ['selfcheck']
    if a[0] == 'analyze':
        ppd = float(a[a.index('--px-per-deg') + 1]) if '--px-per-deg' in a else 18.952
        off = None
        if '--sync' in a:
            s = json.load(open(a[a.index('--sync') + 1])); off = float(np.median([p['mono_s'] - p['wall_s'] for p in s['before'] + s['after']]))
        print(json.dumps(analyze(a[1], a[2], ppd, sync_off=off), indent=1))
    else:
        selfcheck()

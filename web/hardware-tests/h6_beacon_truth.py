#!/usr/bin/env python3
"""
H6-HIL — real beacon ground truth (GT-2) from the screen beacon, and a scorer for tracker output against it
(docs/phase4c/hil/HIL_CHECKLISTS.md, H6). Truth is independent of every tracker. It comes from the 4 ArUco corner
markers (homography), the frame counter and the page's own log (screen_beacon.html, hwlib.py). Nothing is driven.

    python3 hardware-tests/h6_beacon_truth.py truth VIDEO PAGE_LOG.json --out TRUTH.json
    python3 hardware-tests/h6_beacon_truth.py score TRUTH.json TELEMETRY.csv [--align row|frame] --out SCORE.json
    python3 hardware-tests/h6_beacon_truth.py --selfcheck

Per video frame i, the status (pre-registered rules):
  ok                 4 markers -> homography; counter decoded with margin >= 0.35; k is in the page log; the beacon
                     was drawn and projects inside the image (2 px border) -> truth u, v (image px, pixel centres)
  absent             as ok, but the page drew no beacon (scripted blink) -> visible false (scored for false detections)
  outside            beacon projects outside the image -> not scored
  no_markers | no_counter | ambiguous_counter | not_in_log -> undecided, not scored
  amb_px             max |proj(beacon k) - proj(beacon k+-1)|: the truth error if the camera actually saw a
                     neighbouring display frame (display/exposure timing)
Truth validity (all required, otherwise the scorer returns INVALID_TRUTH):
  TV1  decided (ok + absent) >= 90 % of frames
  TV2  marker-corner residual median <= 1.0 px and P95 <= 2.0 px
  TV3  the counter never decreases over decided frames
  TV4  amb_px P95 <= 2.0 px over visible frames
Scoring. The tracker row is aligned to video frame i by --align:
  row    row i = frame i (rig_run.py / demo_phone.py telemetry: one raw frame per row; DEFAULT)
  frame  'frame' column = decoded video frame index (demo_video.py telemetry)
Detections are laser_x/laser_y (or x/y); lock is state == TRACK (or locked = 1). Times are the tracker's timestamp
column (else the video time). Criteria:
  G1  PS-17 centroid error on truth-visible detected frames: RMSE <= 10 px and P95 <= 10 px (native raster);
      the PS 640x480 raster is also reported, per axis scaled by 640/width and 480/height
  G2  detection rate on truth-visible frames >= 95 %
  G3  detections on truth-absent frames <= 5 % of them (wrong-object guard)
  G4  PS-16 acquisition: first lock - first truth-visible frame <= 2.0 s            (NOT_EVALUATED without a lock column)
  G5  PS-19 every reacquisition after a camera-observed blink <= 1.0 s, none failed (NOT_EVALUATED without a lock column)
  G6  PS-18 lock retention (locked / truth-visible frames after the first lock) >= 95 % (NOT_EVALUATED without a lock column)
  N   >= 300 truth-visible scored frames, otherwise INSUFFICIENT
"""
import csv
import hashlib
import json
import math
import os
import sys

import cv2
import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import hwlib  # noqa: E402

MIN_MARGIN = 0.35
TV = {'decided_frac': 0.90, 'corner_rms_median_px': 1.0, 'corner_rms_p95_px': 2.0, 'amb_p95_px': 2.0}
G = {'rmse_px': 10.0, 'p95_px': 10.0, 'detect_rate': 0.95, 'false_rate': 0.05, 'acq_s': 2.0, 'reacq_s': 1.0, 'lock_rate': 0.95, 'min_visible': 300}


def sha256(path):
    h = hashlib.sha256()
    with open(path, 'rb') as f:
        for b in iter(lambda: f.read(1 << 20), b''):
            h.update(b)
    return h.hexdigest()


def q(xs, p):
    return hwlib.quantiles(xs, (p,))[f'p{int(p * 100)}'] if xs else None


def truth(video, page_log):
    meta, pages = hwlib.load_page_log(page_log)
    W, H = meta['screen_px']
    cap = cv2.VideoCapture(video)
    frames, size = [], None

    def proj(Hcs, k):
        b = pages.get(k, {}).get('beacon_px')
        return hwlib.to_image(Hcs, [b])[0] if b else None

    while True:
        ok, img = cap.read()
        if not ok:
            break
        t_s = cap.get(cv2.CAP_PROP_POS_MSEC) / 1000
        gray = img if img.ndim == 2 else cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)
        h, w = gray.shape
        size = [w, h]
        st, cs = {}, {}
        Hcs, n = hwlib.homography(gray, W, H, stats=st)
        r = {'i': len(frames), 't_s': t_s, 'markers': n, 'corner_rms_px': st.get('corner_rms_px'), 'k': None,
             'counter_margin': None, 'visible': None, 'u': None, 'v': None, 'amb_px': None}
        k = hwlib.read_counter(gray, Hcs, W, H, stats=cs) if Hcs is not None and n == 4 else None
        r['counter_margin'] = cs.get('margin')
        if Hcs is None or n < 4:
            r['status'] = 'no_markers'
        elif k is None:
            r['status'] = 'no_counter'
        elif cs['margin'] < MIN_MARGIN:
            r['status'] = 'ambiguous_counter'
        elif k not in pages:
            r['status'] = 'not_in_log'
        else:
            r['k'] = k
            p = proj(Hcs, k)
            if p is None:
                r.update(status='absent', visible=False)
            elif not (2 <= p[0] <= w - 3 and 2 <= p[1] <= h - 3):
                r['status'] = 'outside'
            else:
                amb = [float(np.hypot(*(o - p))) for o in (proj(Hcs, k - 1), proj(Hcs, k + 1)) if o is not None]
                r.update(status='ok', visible=True, u=float(p[0]), v=float(p[1]), amb_px=max(amb) if amb else 0.0)
        frames.append(r)
    dec = [f for f in frames if f['status'] in ('ok', 'absent')]
    rms = [f['corner_rms_px'] for f in dec]
    amb = [f['amb_px'] for f in dec if f['status'] == 'ok']
    ks = [f['k'] for f in dec]
    v = {'TV1_decided_fraction': len(dec) / max(1, len(frames)), 'TV2_corner_rms_median_px': q(rms, 0.5),
         'TV2_corner_rms_p95_px': q(rms, 0.95), 'TV3_counter_decreases': sum(b < a for a, b in zip(ks, ks[1:])), 'TV4_amb_p95_px': q(amb, 0.95)}
    valid = (v['TV1_decided_fraction'] >= TV['decided_frac'] and rms and v['TV2_corner_rms_median_px'] <= TV['corner_rms_median_px']
             and v['TV2_corner_rms_p95_px'] <= TV['corner_rms_p95_px'] and v['TV3_counter_decreases'] == 0
             and amb and v['TV4_amb_p95_px'] <= TV['amb_p95_px'])
    counts = {}
    for f in frames:
        counts[f['status']] = counts.get(f['status'], 0) + 1
    return {'kind': 'optitrack-gt2-screen-truth/1', 'video': os.path.abspath(video), 'video_sha256': sha256(video),
            'page_log': os.path.abspath(page_log), 'page_log_sha256': sha256(page_log), 'screen_px': [W, H], 'image_px': size,
            'trajectory': meta.get('trajectory'), 'beacon_colour': meta.get('beacon_colour'), 'beacon_size_screen_px': meta.get('beacon_px'),
            'coordinate_convention': 'image pixels, pixel-centre origin (as OpenCV / the rig detector)', 'status_counts': counts,
            'validity': v, 'valid': bool(valid), 'rules': {'min_counter_margin': MIN_MARGIN, **TV},
            'script_sha256': sha256(os.path.abspath(__file__)), 'frames': frames}


def load_tracker(path, align, n_frames):
    with open(path) as f:
        rows = list(csv.DictReader(f))
    cols = set(rows[0]) if rows else set()
    xs, ys = ('laser_x', 'laser_y') if 'laser_x' in cols else ('x', 'y')
    if align == 'row' and abs(len(rows) - n_frames) > 1:
        raise ValueError(f'MISALIGNED: {len(rows)} tracker rows vs {n_frames} video frames (--align row needs one row per frame)')
    out = {}
    for j, r in enumerate(rows):
        i = j if align == 'row' else int(float(r['frame']))
        if not 0 <= i < n_frames:
            raise ValueError(f'MISALIGNED: tracker frame {i} outside the video (0..{n_frames - 1})')
        x, y = hwlib.fnum(r.get(xs)), hwlib.fnum(r.get(ys))
        lock = (r.get('state') == 'TRACK') if 'state' in cols else (r.get('locked') in ('1', 'true', 'True') if 'locked' in cols else None)
        out[i] = {'det': (x, y) if x is not None and y is not None else None, 'lock': lock, 't': hwlib.fnum(r.get('timestamp'))}
    return out, 'state' in cols or 'locked' in cols


def score(T, tracker_csv, align='row', min_visible=G['min_visible']):
    if not T.get('valid'):
        return {'test': 'H6-HIL GT-2 scoring', 'verdict': 'INVALID_TRUTH', 'validity': T.get('validity')}
    fr = T['frames']
    trk, has_lock = load_tracker(tracker_csv, align, len(fr))
    w, h = T['image_px']
    tt = lambda f: trk[f['i']]['t'] if trk[f['i']]['t'] is not None else f['t_s']
    scored = [f for f in fr if f['status'] in ('ok', 'absent') and f['i'] in trk]
    vis = [f for f in scored if f['status'] == 'ok']
    absent = [f for f in scored if f['status'] == 'absent']
    e, e_ps = [], []
    for f in vis:
        d = trk[f['i']]['det']
        if d:
            dx, dy = d[0] - f['u'], d[1] - f['v']
            e.append(math.hypot(dx, dy))
            e_ps.append(math.hypot(dx * 640 / w, dy * 480 / h))
    stats = lambda xs: {'n': len(xs), 'mean': float(np.mean(xs)), 'rmse': float(np.sqrt(np.mean(np.square(xs)))), 'p95': q(xs, 0.95), 'max': float(max(xs))} if xs else None
    false = sum(trk[f['i']]['det'] is not None for f in absent)
    c = {'G1_centroid_rmse_le_10_and_p95_le_10_native': bool(e) and stats(e)['rmse'] <= G['rmse_px'] and stats(e)['p95'] <= G['p95_px'],
         'G2_detection_rate_ge_95pct': bool(vis) and len(e) / len(vis) >= G['detect_rate'],
         'G3_false_detections_le_5pct_of_absent': (false / len(absent) <= G['false_rate']) if absent else True}
    acq = reacq = retention = None
    if has_lock:
        first_vis = vis[0] if vis else None
        first_lock = next((f for f in scored if trk[f['i']]['lock'] and first_vis and f['i'] >= first_vis['i']), None)
        acq = tt(first_lock) - tt(first_vis) if first_lock else None
        reacq = []
        for j, f in enumerate(scored):                      # blink end = first visible frame after an absent frame
            if f['status'] == 'ok' and j and scored[j - 1]['status'] == 'absent':
                nxt = next((g for g in scored[j:] if g['status'] == 'absent'), None)
                lk = next((g for g in scored[j:] if trk[g['i']]['lock'] and (nxt is None or g['i'] < nxt['i'])), None)
                reacq.append(tt(lk) - tt(f) if lk else None)
        after = [f for f in vis if first_lock and f['i'] >= first_lock['i']]
        retention = sum(bool(trk[f['i']]['lock']) for f in after) / len(after) if after else None
        c['G4_acquisition_le_2s'] = acq is not None and acq <= G['acq_s']
        c['G5_every_reacquisition_le_1s'] = all(x is not None and x <= G['reacq_s'] for x in reacq)
        c['G6_lock_retention_ge_95pct'] = retention is not None and retention >= G['lock_rate']
    enough = len(vis) >= min_visible
    verdict = 'INSUFFICIENT' if not enough else ('PASS' if all(c.values()) else 'FAIL')
    return {'test': 'H6-HIL GT-2 scoring', 'truth_video_sha256': T['video_sha256'], 'tracker_csv': os.path.abspath(tracker_csv),
            'tracker_csv_sha256': sha256(tracker_csv), 'align': align, 'image_px': [w, h],
            'frames_scored': len(scored), 'truth_visible': len(vis), 'truth_absent': len(absent),
            'centroid_error_native_px': stats(e), 'centroid_error_ps640x480_px': stats(e_ps),
            'detection_rate': len(e) / len(vis) if vis else None, 'false_detections_on_absent': false,
            'acquisition_s': acq, 'reacquisition_s': reacq, 'lock_retention': retention,
            'truth_uncertainty_px': {'corner_rms_p95': T['validity']['TV2_corner_rms_p95_px'], 'amb_p95': T['validity']['TV4_amb_p95_px']},
            'criteria': c, 'not_evaluated': [] if has_lock else ['G4', 'G5', 'G6 (no lock column)'], 'verdict': verdict,
            'script_sha256': sha256(os.path.abspath(__file__))}


def selfcheck():
    import tempfile
    d = tempfile.mkdtemp()
    W, H, cw, ch = 1920, 1080, 1280, 720
    Hsc = cv2.getPerspectiveTransform(np.float32([[0, 0], [W, 0], [W, H], [0, H]]), np.float32([[110, 70], [1170, 55], [1190, 650], [90, 665]]))
    blink = lambda k: 60 <= k < 72 or 130 <= k < 136
    pages = [{'k': k, 'raf_ms': k * 1000 / 60, 'wall_ms': 1e12 + k * 1000 / 60, 'beacon_px': None if blink(k) else [700 + 3.0 * k, 500 + 1.0 * k], 'blink': blink(k)} for k in range(200)]
    json.dump({'screen_px': [W, H], 'trajectory': 'linear', 'beacon_px': 10, 'frames': pages}, open(os.path.join(d, 'page.json'), 'w'))
    rng = np.random.default_rng(26169)
    vw = cv2.VideoWriter(os.path.join(d, 'v.avi'), cv2.VideoWriter_fourcc(*'MJPG'), 30, (cw, ch))
    exact = {}
    J = 90
    for j in range(J):                                  # camera at 30 fps sees every other 60 Hz display frame
        k = 2 * j + 1
        scr = hwlib.render_screen(W, H, k, pages[k]['beacon_px'])
        if j == 40:                                     # exposure across two display frames -> blended counter
            scr = ((scr.astype(np.uint16) + hwlib.render_screen(W, H, k + 1, pages[k + 1]['beacon_px'])) // 2).astype(np.uint8)
        img = cv2.warpPerspective(scr, Hsc, (cw, ch))
        if j == 50:                                     # one marker covered
            img[:200, :320] = 0
        img = np.clip(cv2.GaussianBlur(img, (3, 3), 0.8) + rng.normal(0, 3, img.shape), 0, 255).astype(np.uint8)
        vw.write(cv2.cvtColor(img, cv2.COLOR_GRAY2BGR))
        if pages[k]['beacon_px']:
            exact[j] = cv2.perspectiveTransform(np.float64([[pages[k]['beacon_px']]]), Hsc.astype(np.float64))[0, 0]
    vw.release()
    T = truth(os.path.join(d, 'v.avi'), os.path.join(d, 'page.json'))
    st = {f['i']: f['status'] for f in T['frames']}
    assert st[40] == 'ambiguous_counter' and st[50] == 'no_markers', (st[40], st[50])
    worst = max(math.hypot(f['u'] - exact[f['i']][0], f['v'] - exact[f['i']][1]) for f in T['frames'] if f['status'] == 'ok')
    assert T['valid'] and worst < 0.5 and T['status_counts'].get('absent') == 9, (T['validity'], worst, T['status_counts'])
    amb_true = math.hypot(*(cv2.perspectiveTransform(np.float64([[[703, 501]]]), Hsc.astype(np.float64))[0, 0]
                            - cv2.perspectiveTransform(np.float64([[[700, 500]]]), Hsc.astype(np.float64))[0, 0]))
    assert abs(T['validity']['TV4_amb_p95_px'] - amb_true) < 0.3, (T['validity'], amb_true)

    def tracker(offset, drop_every=25, false_at=(), lock_from=3, relock_after=1, rows=J):
        p = os.path.join(d, f'trk{len(os.listdir(d))}.csv')
        with open(p, 'w', newline='') as f:
            w = csv.writer(f); w.writerow(['timestamp', 'frame', 'laser_x', 'laser_y', 'state'])
            vis_n, last_absent = 0, -99
            for j in range(rows):
                k = 2 * j + 1
                det = ''
                if j in exact:
                    vis_n += 1
                    if vis_n % drop_every:
                        det = (exact[j][0] + offset, exact[j][1])
                else:
                    last_absent = j
                    if j in false_at:
                        det = (300.0, 300.0)
                lock = j >= lock_from and j in exact and j - last_absent > relock_after
                w.writerow([f'{100 + j / 30:.6f}', 1000 + j, *(det if det else ('', '')), 'TRACK' if lock else 'SEARCH'])
        return p
    r = score(T, tracker(1.0), min_visible=50)
    n_vis = r['truth_visible']
    assert r['verdict'] == 'PASS' and abs(r['centroid_error_native_px']['rmse'] - 1.0) < 0.3, r
    assert r['false_detections_on_absent'] == 0 and abs(r['detection_rate'] - (n_vis - n_vis // 25) / n_vis) < 1e-9, r
    assert abs(r['acquisition_s'] - 3 / 30) < 1e-6 and len(r['reacquisition_s']) == 2 and all(abs(x - 1 / 30) < 1e-6 for x in r['reacquisition_s']), r
    assert abs(r['lock_retention'] - (n_vis - 3 - 2) / (n_vis - 3)) < 1e-9, r      # 3 frames before first lock, 1 per blink end
    fd = score(T, tracker(1.0, false_at=(32,)), min_visible=50)
    assert fd['false_detections_on_absent'] == 1 and fd['criteria']['G3_false_detections_le_5pct_of_absent'] is False and fd['verdict'] == 'FAIL', fd
    assert score(T, tracker(1.0))['verdict'] == 'INSUFFICIENT'
    bad = score(T, tracker(12.0), min_visible=50)
    assert bad['verdict'] == 'FAIL' and not bad['criteria']['G1_centroid_rmse_le_10_and_p95_le_10_native'], bad
    try:
        score(T, tracker(1.0, rows=J - 10))
        raise AssertionError('misaligned tracker accepted')
    except ValueError as e:
        assert 'MISALIGNED' in str(e)
    assert score(dict(T, valid=False), tracker(1.0))['verdict'] == 'INVALID_TRUTH'
    print(f"h6 self-check (SYNTHETIC video rendered with hwlib, not hardware evidence): 11/11 - truth within {worst:.3f} px of the exact "
          f"projection; blended-counter frame -> ambiguous_counter; covered marker -> no_markers; 9 blink frames -> absent; "
          f"display-frame ambiguity {T['validity']['TV4_amb_p95_px']:.2f} px (exact {amb_true:.2f}); scorer: centroid RMSE "
          f"{r['centroid_error_native_px']['rmse']:.2f} px (truth 1.00), detection rate {r['detection_rate']:.3f} (exact), lock retention "
          f"{r['lock_retention']:.3f} (exact), acquisition {r['acquisition_s']:.3f} s (truth 0.100), reacquisitions "
          f"{[round(x, 3) for x in r['reacquisition_s']]} s (truth 0.033) -> PASS; 1 false detection in 9 absent frames -> G3 FAIL; "
          f"default N>=300 -> INSUFFICIENT; 12 px offset -> G1 FAIL; 10 missing rows -> MISALIGNED; invalid truth -> INVALID_TRUTH. "
          f"sha256(h6_beacon_truth.py) = {sha256(os.path.abspath(__file__))}")


if __name__ == '__main__':
    a = sys.argv[1:] or ['--selfcheck']
    opt = lambda k, dflt=None: a[a.index(k) + 1] if k in a else dflt
    if a[0] == 'truth':
        res = truth(a[1], a[2])
        json.dump(res, open(opt('--out'), 'w'))
        print(json.dumps({k: v for k, v in res.items() if k != 'frames'}, indent=1))
    elif a[0] == 'score':
        res = score(json.load(open(a[1])), a[2], opt('--align', 'row'))
        if opt('--out'):
            json.dump(res, open(opt('--out'), 'w'), indent=1)
        print(json.dumps(res, indent=1))
    else:
        selfcheck()

"""Phase 2.5 ground-truth integrity audit. Diagnostic only: reads media, labels and
recorded tracker outputs; never modifies labels or tracker code.

  dev <recording_id> <out.json> [detector_frames.ndjson]
      Tests every label-offset hypothesis at each development keyframe.
"""
import json, subprocess, sys, hashlib, importlib.util
from pathlib import Path
import numpy as np
from scipy import ndimage

ROOT = Path(__file__).resolve().parents[2]
spec = importlib.util.spec_from_file_location('aa', ROOT / 'scripts/phase2/annotate-assist.py')
aa = importlib.util.module_from_spec(spec); spec.loader.exec_module(aa)
W, H = 1920, 1080
SPRINT = Path('/private/tmp/optitrack-sprint')   # original annotation workspace (read-only)


def media(rid):
    s = json.load(open(ROOT / 'datasets/sessions.json'))
    r = next(x for x in s['recordings'] if x['recording_id'] == rid)
    return ROOT / r['media_path'], ROOT / r['truth_path'], r['media_sha256']


def old_proposer_frames(path):
    """Exact decode used by the original proposer (sprint propose.mjs): default vsync, area scale to 480x270."""
    p = subprocess.Popen(['ffmpeg', '-v', 'error', '-i', str(path), '-vf', 'scale=480:270:flags=area', '-pix_fmt', 'rgb24',
                          '-f', 'rawvideo', 'pipe:1'], stdout=subprocess.PIPE)
    n = 480 * 270 * 3
    while True:
        b = p.stdout.read(n)
        if len(b) < n: break
        yield np.frombuffer(b, np.uint8).reshape(270, 480, 3)
    p.wait()


def old_proposer(small):
    """Port of propose.mjs: argmax of 5x5 box-blurred max(0, G-max(R,B)) at 480x270, local weighted refine, x4."""
    f = small.astype(np.int32)
    dom = np.maximum(0, f[..., 1] - np.maximum(f[..., 0], f[..., 2])).astype(np.float64)
    h, w = dom.shape
    blur = np.zeros((h, w), np.float32)
    c = ndimage.uniform_filter(dom, 5, mode='constant') * 25  # exact integer sums inside the valid region
    blur[2:h - 2, 2:w - 2] = (np.rint(c[2:h - 2, 2:w - 2]) / 25).astype(np.float32)
    bi = int(np.argmax(blur)); best = float(blur.flat[bi]); bx, by = bi % w, bi // w
    ys, xs = slice(max(0, by - 6), min(h, by + 7)), slice(max(0, bx - 6), min(w, bx + 7))
    v = np.maximum(0, blur[ys, xs].astype(np.float64) - best * 0.3)
    yy, xx = np.mgrid[ys, xs]
    sw = v.sum()
    x, y = ((xx * v).sum() / sw, (yy * v).sum() / sw) if sw else (bx, by)
    return round(x * 4, 1), round(y * 4, 1), best


def spot_definitions(im, near):
    """Candidate 'true centre' definitions for the spot nearest `near` (native pixel-centre coords)."""
    r, g, b = (im[..., k].astype(np.int16) for k in range(3))
    dom = np.maximum(0, g - np.maximum(r, b)).astype(np.float32)
    luma = .299 * r + .587 * g + .114 * b
    core = ((g >= 235) & (np.minimum(r, b) >= 150)) | (np.minimum(np.minimum(r, g), b) >= 230)
    lab, n = ndimage.label(core, structure=np.ones((3, 3)))
    if n == 0: return None
    cents = ndimage.center_of_mass(core, lab, range(1, n + 1))
    areas = ndimage.sum(core, lab, range(1, n + 1))
    # the substantial core closest to the reference point
    cand = [(np.hypot(cx - near[0], cy - near[1]), k) for k, (cy, cx) in enumerate(cents) if areas[k] >= 6]
    if not cand: return None
    d, k = min(cand)
    cy, cx = cents[k]; m = lab == k + 1
    ys, xs = np.nonzero(m)
    req = np.sqrt(areas[k] / np.pi)
    # optical-energy centroid: luma above local background, within 3 core radii (min 20 px)
    R = max(20.0, 3 * req)
    y0, y1, x0, x1 = int(max(0, cy - R - 30)), int(min(H, cy + R + 31)), int(max(0, cx - R - 30)), int(min(W, cx + R + 31))
    yy, xx = np.mgrid[y0:y1, x0:x1]
    rr = np.hypot(xx - cx, yy - cy)
    L = luma[y0:y1, x0:x1]
    bg = float(np.median(L[(rr > R) & (rr <= R + 30)])) if ((rr > R) & (rr <= R + 30)).any() else float(L.min())
    wgt = np.where(rr <= R, np.maximum(0, L - bg), 0)
    ex, ey = (float((xx * wgt).sum() / wgt.sum()), float((yy * wgt).sum() / wgt.sum())) if wgt.sum() else (cx, cy)
    # full-resolution green-dominance (halo) peak within 150 px, 5x5 box blur
    bd = ndimage.uniform_filter(dom, 5)
    Y0, Y1, X0, X1 = int(max(0, cy - 150)), int(min(H, cy + 151)), int(max(0, cx - 150)), int(min(W, cx + 151))
    sub = bd[Y0:Y1, X0:X1]; j = int(np.argmax(sub))
    return {'core_centroid': [float(cx), float(cy)], 'core_area_px': int(areas[k]), 'core_radius_px': float(req),
            'core_bbox_centre': [float((xs.min() + xs.max()) / 2), float((ys.min() + ys.max()) / 2)],
            'energy_centroid': [ex, ey], 'energy_radius_px': R,
            'dominance_peak': [float(X0 + j % sub.shape[1]), float(Y0 + j // sub.shape[1])],
            'core_to_reference_px': float(d)}


def at(im, x, y):
    xi, yi = int(round(min(max(x, 0), W - 1))), int(round(min(max(y, 0), H - 1)))
    r, g, b = (int(v) for v in im[yi, xi])
    return {'rgb': [r, g, b], 'dominance': max(0, g - max(r, b)), 'saturated': min(r, g, b) >= 230}


def cmd_dev(rid, out, det_path=None):
    path, truth_path, sha = media(rid)
    truth = json.load(open(truth_path))
    ts = aa.probe(str(path))
    raw = json.load(open(SPRINT / f'{rid}.annotations.json'))
    tsfile = {'real_0002': '063752', 'real_0003': '064020', 'real_0004': '064112', 'real_0005': '064201',
              'real_0006': '064259', 'real_0007': '064424', 'real_0008': '064506'}[rid]
    p5 = {p['frame_id']: p for p in json.load(open(SPRINT / f'p5_20260920_{tsfile}.json'))['proposals']}
    det = {}
    if det_path:
        for l in open(det_path):
            o = json.loads(l)
            s = o.get('sample', o)
            i = o.get('index', o.get('i'))
            det[i] = (s.get('u'), s.get('v'))
    keys = [f for f in truth['frames'] if f['source'] == 'annotated']
    kset = {f['frame_id'] for f in keys}

    # --- H: frame/timestamp mapping --------------------------------------------------------
    fr_t = [(f['frame_id'], f['t']) for f in truth['frames']]
    t_err = max(abs(t - ts[i]) for i, t in fr_t)
    ann_t = [a['t'] for a in raw['annotations']]
    ann_frames = [round(t * 30) for t in ann_t]
    ann_map_err = max(abs(t - ts[round(t * 30)]) for t in ann_t)
    # --- H: label == original proposer output (provenance) ---------------------------------
    label_vs_p5 = [np.hypot(f['x'] - p5[f['frame_id']]['x'], f['y'] - p5[f['frame_id']]['y'])
                   for f in keys if f['visible'] and f['frame_id'] in p5]

    # --- decode passes: original-proposer decode (default vsync, 480x270) and pipeline decode (passthrough) ----
    old = {}
    for i, small in enumerate(old_proposer_frames(path)):
        if i in kset: old[i] = old_proposer(small) + (hashlib.sha256(small.tobytes()).hexdigest(),)
        n_old = i + 1
    check_small = {}
    q = subprocess.run(['ffmpeg', '-v', 'error', '-noautorotate', '-i', str(path), '-vf', 'scale=480:270:flags=area', '-fps_mode', 'passthrough',
                        '-pix_fmt', 'rgb24', '-f', 'rawvideo', 'pipe:1'], capture_output=True).stdout
    n_pass = len(q) // (480 * 270 * 3)
    for i in kset:
        check_small[i] = hashlib.sha256(q[i * 388800:(i + 1) * 388800]).hexdigest()
    rows = []
    for i, im in aa.frames(str(path), kset):
        f = next(x for x in keys if x['frame_id'] == i)
        row = {'frame': i, 't': f['t'], 'visible': f['visible']}
        o = old[i]
        row['old_proposer_reproduced'] = [o[0], o[1]]
        row['old_decode_equals_passthrough_decode'] = o[3] == check_small[i]
        if f['visible']:
            L = [f['x'], f['y']]
            row['label'] = L
            row['label_minus_reproduced_px'] = float(np.hypot(L[0] - o[0], L[1] - o[1]))
            ref = det.get(i) if det.get(i, (None,))[0] is not None else L
            d = spot_definitions(im, ref)
            if d:
                row.update(d)
                Lc = [L[0] - .5, L[1] - .5]   # label in pixel-centre convention (canonical)
                for k in ('core_centroid', 'core_bbox_centre', 'energy_centroid', 'dominance_peak'):
                    row[f'label_to_{k}_px'] = float(np.hypot(Lc[0] - d[k][0], Lc[1] - d[k][1]))
                row['pixel_at_label'] = at(im, *Lc)
                row['pixel_at_core'] = at(im, *d['core_centroid'])
            if det.get(i, (None,))[0] is not None:
                row['detector'] = list(det[i])
                row['detector_to_core_centroid_px'] = float(np.hypot(det[i][0] - d['core_centroid'][0], det[i][1] - d['core_centroid'][1])) if d else None
                row['label_to_detector_px'] = float(np.hypot(L[0] - .5 - det[i][0], L[1] - .5 - det[i][1]))
        rows.append(row)

    # --- H: temporal shift: best shift of labels against the core-centroid track -------------
    core_track = {}
    for i, im in aa.frames(str(path), None):
        c = aa.propose_frame(im)
        if c and c['score'] > 0: core_track[i] = (c['x'], c['y'])
    shifts = []
    for f in keys:
        if not f['visible']: continue
        best = min(((np.hypot(f['x'] - .5 - core_track[f['frame_id'] + k][0], f['y'] - .5 - core_track[f['frame_id'] + k][1]), k)
                    for k in range(-15, 16) if f['frame_id'] + k in core_track), default=None)
        if best: shifts.append((best[1], best[0]))
    # --- H: global affine / scale fit label -> core centroid ----------------------------------
    pairs = [(r['label'], r['core_centroid']) for r in rows if 'core_centroid' in r]
    A = np.array([[x, y, 1] for (x, y), _ in pairs]); B = np.array([c for _, c in pairs])
    M, *_ = np.linalg.lstsq(A, B, rcond=None); res = B - A @ M

    def pct(v): v = np.asarray(v, float); return {'n': int(v.size), 'p10': float(np.percentile(v, 10)), 'median': float(np.median(v)), 'p90': float(np.percentile(v, 90)), 'max': float(v.max())} if v.size else None
    vis = [r for r in rows if 'core_centroid' in r]
    summary = {
        'recording_id': rid, 'media_sha256': sha, 'truth_media_sha256': truth['media_sha256'],
        'keyframes': len(keys), 'visible_keyframes': sum(f['visible'] for f in keys),
        'H_frame_index': {'source_frames_ffprobe': len(ts), 'frames_decoded_original_proposer_cmd': n_old, 'frames_decoded_passthrough': n_pass,
                          'keyframe_decodes_identical_between_the_two': all(r['old_decode_equals_passthrough_decode'] for r in rows),
                          'annotation_t_equals_frame_over_30_max_err_s': ann_map_err, 'truth_t_vs_probed_pts_max_err_s': t_err},
        'H_provenance': {'label_equals_original_proposer_file_px': pct(label_vs_p5),
                         'label_equals_reproduced_proposer_px': pct([r['label_minus_reproduced_px'] for r in rows if 'label_minus_reproduced_px' in r])},
        'H_temporal_shift': {'best_shift_frames_histogram': {str(k): sum(1 for s, _ in shifts if s == k) for k in range(-15, 16) if any(s == k for s, _ in shifts)},
                             'residual_at_best_shift_px': pct([d for _, d in shifts])},
        'H_affine': {'matrix_label_to_core': M.tolist(), 'residual_rms_px': float(np.sqrt((res ** 2).sum(1).mean()))},
        'distances_px': {k: pct([r[f'label_to_{k}_px'] for r in vis]) for k in ('core_centroid', 'core_bbox_centre', 'energy_centroid', 'dominance_peak')},
        'label_location': {'saturated_fraction': float(np.mean([r['pixel_at_label']['saturated'] for r in vis])), 'dominance': pct([r['pixel_at_label']['dominance'] for r in vis])},
        'core_location': {'saturated_fraction': float(np.mean([r['pixel_at_core']['saturated'] for r in vis])), 'dominance': pct([r['pixel_at_core']['dominance'] for r in vis])},
        'core_radius_px': pct([r['core_radius_px'] for r in vis]),
        'label_to_core_over_core_radius': pct([r['label_to_core_centroid_px'] / r['core_radius_px'] for r in vis]),
        'detector': {'label_to_detector_px': pct([r['label_to_detector_px'] for r in rows if 'label_to_detector_px' in r]),
                     'detector_to_core_centroid_px': pct([r['detector_to_core_centroid_px'] for r in rows if r.get('detector_to_core_centroid_px') is not None])},
    }
    json.dump({'summary': summary, 'keyframes': rows}, open(out, 'w'), indent=1)
    print(json.dumps(summary, indent=1))


CLIPS = {  # recording -> (media, truth, detector frames from the recorded Phase 2 runs)
    'real_0006': ('datasets/media/real_0006.mp4', 'datasets/media/real_0006.truth.json', 'docs/implementation/phase2-20260926/2a/real_0006/frames.ndjson'),
    'real_0007': ('datasets/media/real_0007.mp4', 'datasets/media/real_0007.truth.json', 'docs/implementation/phase2-20260926/eval-dev-shakedown/real_0007.frames.ndjson'),
    **{r: (f'datasets/sealed-heldout/{r}.mp4', f'datasets/sealed-heldout/{r}.truth.json', f'docs/implementation/phase2-20260926/heldout-baseline/{r}.frames.ndjson')
       for r in ('real_0009', 'real_0010', 'real_0011')},
}


def load_clip(rid):
    m, t, d = CLIPS[rid]
    truth = {f['frame_id']: f for f in json.load(open(ROOT / t))['frames']}
    det = {}
    for l in open(ROOT / d):
        o = json.loads(l); s = o.get('sample', o)
        det[o.get('index', o.get('i'))] = (s['u'], s['v']) if s.get('u') is not None else None
    return ROOT / m, truth, det


def cmd_select(out, per_clip='8', seed='26169'):
    """Stratified review set: easy, fast, large core, ambiguous/boundary, 2x truth-detector disagreement, absent, random."""
    rnd = np.random.default_rng(int(seed)); items = []
    for rid in CLIPS:
        _, truth, det = load_clip(rid)
        dev = rid in ('real_0006', 'real_0007')
        pool = {i: f for i, f in truth.items() if (f['source'] == 'annotated' if dev else True)}
        vis = {i: f for i, f in pool.items() if f['visible']}
        spd = {i: np.hypot(truth[i + 1]['x'] - truth[i - 1]['x'], truth[i + 1]['y'] - truth[i - 1]['y']) / 2
               for i in vis if truth.get(i - 1, {}).get('visible') and truth.get(i + 1, {}).get('visible')}
        dis = {i: np.hypot(f['x'] - .5 - det[i][0], f['y'] - .5 - det[i][1]) if det.get(i) else 1e9 for i, f in vis.items()}
        picked = []
        def take(stratum, cands):
            cands = [c for c in cands if c not in [p for p, _ in picked]]
            if cands: picked.append((int(cands[0] if stratum.startswith('disagree') or stratum in ('fast', 'large_core') else rnd.choice(cands)), stratum))
        agree = [i for i in vis if dis[i] < 3 and spd.get(i, 99) < 10]
        take('easy', agree or list(vis))
        take('fast', sorted(spd, key=lambda i: -spd[i]))
        area = {}
        prop, devj = ROOT / f'datasets/sealed-heldout/work/{rid}.proposals.json', ROOT / f'docs/implementation/phase2_5-20260926/dev-labels/{rid}.json'
        if prop.exists(): area = {p['frame']: p.get('core_area', 0) for p in json.load(open(prop))['frames'] if p['found']}
        elif devj.exists(): area = {r['frame']: r['core_area_px'] for r in json.load(open(devj))['keyframes'] if 'core_area_px' in r}
        take('large_core', sorted((i for i in vis if i in area), key=lambda i: -area[i]))
        amb = [i for i, f in truth.items() if f.get('exclude') or f.get('boundary')]
        take('ambiguous_or_boundary', amb)
        take('disagree_1', sorted(dis, key=lambda i: -dis[i]))
        take('disagree_2', sorted(dis, key=lambda i: -dis[i]))
        take('absent', [i for i, f in pool.items() if not f['visible'] and not f.get('exclude')])
        while len(picked) < int(per_clip): take('random', list(vis))
        items += [{'recording_id': rid, 'frame': i, 'stratum': s} for i, s in picked]
    json.dump(items, open(out, 'w'), indent=1)
    print(len(items), 'items')


def cmd_package(selection, audit_dir, review_dir, extra_large='1'):
    """Task 3 marked audit sheet + Task 4 blind review package. Both contain sealed frames: write under datasets/sealed-heldout/."""
    from PIL import Image, ImageDraw
    items = json.load(open(selection)); Path(audit_dir).mkdir(parents=True, exist_ok=True); Path(review_dir, 'img').mkdir(parents=True, exist_ok=True)
    rows = []
    for rid in CLIPS:
        mine = [x for x in items if x['recording_id'] == rid]
        if not mine: continue
        path, truth, det = load_clip(rid)
        for i, im in aa.frames(str(path), {x['frame'] for x in mine}):
            f = truth.get(i, {}); pr = aa.propose_frame(im)
            pts = {'truth': [f['x'] - .5, f['y'] - .5] if f.get('visible') else None, 'detector': list(det[i]) if det.get(i) else None,
                   'proposer': [pr['x'], pr['y']] if pr and pr['score'] > 0 else None}
            ref = next((p for p in (pts['truth'], pts['detector'], pts['proposer']) if p), None)
            defs = spot_definitions(im, ref) if ref else None
            dist = {f'{a}-{b}': float(np.hypot(pts[a][0] - pts[b][0], pts[a][1] - pts[b][1])) if pts[a] and pts[b] else None
                    for a, b in (('truth', 'detector'), ('truth', 'proposer'), ('detector', 'proposer'))}
            for x in (x for x in mine if x['frame'] == i):
                key = hashlib.sha256(f'{rid}:{i}:26169'.encode()).hexdigest()[:10]
                # marked audit crop (Task 3)
                c = ref or [W / 2, H / 2]
                span = max([120] + [abs(p[k] - c[k]) + 60 for p in pts.values() if p for k in (0, 1)])
                x0, y0 = int(min(max(0, c[0] - span), W - 2 * span)) if 2 * span < W else 0, int(min(max(0, c[1] - span), H - 2 * span)) if 2 * span < H else 0
                crop = Image.fromarray(im[y0:y0 + int(2 * span), x0:x0 + int(2 * span)].copy()); z = 480 / max(crop.size)
                crop = crop.resize((int(crop.size[0] * z), int(crop.size[1] * z)), Image.NEAREST); d = ImageDraw.Draw(crop)
                for name, col in (('truth', (0, 200, 255)), ('detector', (255, 0, 255)), ('proposer', (255, 220, 0))):
                    p = pts[name]
                    if p:
                        X, Y = (p[0] - x0 + .5) * z, (p[1] - y0 + .5) * z
                        d.line([(X - 12, Y), (X + 12, Y)], fill=col, width=2); d.line([(X, Y - 12), (X, Y + 12)], fill=col, width=2)
                if defs:
                    X, Y = (defs['core_centroid'][0] - x0 + .5) * z, (defs['core_centroid'][1] - y0 + .5) * z; d.ellipse([X - 4, Y - 4, X + 4, Y + 4], outline=(255, 255, 255))
                crop.save(Path(audit_dir, f'{rid}_{i:04d}.png'))
                # blind review image (Task 4): full frame, no marks, anonymous name
                Image.fromarray(im).save(Path(review_dir, 'img', f'{key}.jpg'), quality=95)
                rows.append({**x, 'key': key, 'points': pts, 'distances_px': dist, 'core': defs, 'visibility_label': 'visible' if f.get('visible') else ('ambiguous' if f.get('exclude') else 'absent' if f else 'unlabelled'),
                             'audit_png': f'{rid}_{i:04d}.png', 'crop_origin': [x0, y0], 'crop_zoom': z})
    json.dump(rows, open(Path(audit_dir, 'audit.json'), 'w'), indent=1)
    # audit HTML
    tr = ''.join(f"<tr><td>{r['recording_id']}</td><td>{r['frame']}</td><td>{r['stratum']}</td><td>{r['visibility_label']}</td>"
                 + ''.join(f"<td>{'' if v is None else f'{v:.1f}'}</td>" for v in r['distances_px'].values())
                 + f"<td>{'' if not r['core'] else round(r['core']['core_radius_px'], 1)}</td><td><img src='{r['audit_png']}' width=320></td></tr>" for r in rows)
    Path(audit_dir, 'index.html').write_text(f"""<!doctype html><meta charset=utf-8><title>Ground-truth audit</title>
<style>body{{font:13px system-ui;background:#111;color:#ddd;margin:16px}}td,th{{border-bottom:1px solid #333;padding:4px;vertical-align:middle}}table{{border-collapse:collapse}}</style>
<h1>Phase 2.5 ground-truth audit (diagnostic, no tuning)</h1><p>Crosses: <b style=color:#00c8ff>truth label</b>, <b style=color:#f0f>detector</b>, <b style=color:#fd0>independent core proposer</b>; white ring: saturated-core centroid. Distances in native px.</p>
<table><tr><th>clip</th><th>frame</th><th>stratum</th><th>label</th><th>truth–det</th><th>truth–prop</th><th>det–prop</th><th>core r</th><th>crop</th></tr>{tr}</table>""")
    # blind review key + page
    order = sorted(rows, key=lambda r: r['key'])
    json.dump([{k: r[k] for k in ('key', 'recording_id', 'frame', 'stratum')} for r in order], open(Path(review_dir, 'KEY-do-not-open-before-review.json'), 'w'), indent=1)
    Path(review_dir, 'review.html').write_text(REVIEW_HTML.replace('__ITEMS__', json.dumps([r['key'] for r in order])))
    print(len(rows), 'frames packaged')


def cmd_compare(review_json, audit_json, out):
    """Compare a completed human review against labels/detector/proposer. Never modifies labels."""
    rev = {x['key']: x for x in json.load(open(review_json))['items']}
    rows = json.load(open(audit_json)); res = []
    for r in rows:
        h = rev.get(r['key'])
        if not h: continue
        e = {'recording_id': r['recording_id'], 'frame': r['frame'], 'stratum': r['stratum'], 'human': h['class'], 'label': r['visibility_label']}
        for k, p in r['points'].items():
            e[f'human_minus_{k}'] = [h['u'] - p[0], h['v'] - p[1]] if h['class'] == 'visible' and p else None
        res.append(e)
    def agg(k):
        v = np.array([e[k] for e in res if e[k]]);
        if not len(v): return None
        d = np.hypot(v[:, 0], v[:, 1]); se = v.std(0, ddof=1) / np.sqrt(len(v)) if len(v) > 1 else [np.nan, np.nan]
        return {'n': len(v), 'median_px': float(np.median(d)), 'p95_px': float(np.percentile(d, 95)), 'max_px': float(d.max()),
                'bias_px': v.mean(0).tolist(), 'bias_ci95_px': [[float(v[:, a].mean() - 1.96 * se[a]), float(v[:, a].mean() + 1.96 * se[a])] for a in (0, 1)]}
    summary = {'reviewed': len(res), 'visibility_agreement': float(np.mean([e['human'] == e['label'] for e in res])) if res else None,
               **{k: agg(k) for k in ('human_minus_truth', 'human_minus_detector', 'human_minus_proposer')}, 'items': res}
    json.dump(summary, open(out, 'w'), indent=1); print(json.dumps({k: v for k, v in summary.items() if k != 'items'}, indent=1))


REVIEW_HTML = r"""<!doctype html><meta charset=utf-8><title>Blind spot review</title>
<style>body{margin:0;background:#0b0f14;color:#dbe4ee;font:14px system-ui}header{padding:8px 12px;display:flex;gap:12px;align-items:center;flex-wrap:wrap}
main{display:grid;grid-template-columns:1fr 480px;gap:10px;padding:0 12px}canvas{width:100%;display:block;cursor:crosshair}#zoom{width:480px;height:480px}
button{background:#16202c;color:#dbe4ee;border:1px solid #2b3a4d;border-radius:4px;padding:6px 10px;cursor:pointer}.k{background:#16202c;border:1px solid #2b3a4d;border-radius:3px;padding:0 5px}</style>
<header><b>Blind review</b><span id=pos></span><label>Reviewer <input id=who placeholder="your name"></label>
<button id=prev>◀ Prev (P)</button><button id=next>Next (N) ▶</button><button id=save>Export JSON</button><span id=state></span></header>
<main><div><canvas id=full></canvas><p>1) Click near the laser spot to zoom. 2) Click the <b>centre of the saturated (white) core</b> in the zoom. <span class=k>A</span> no spot anywhere &nbsp;<span class=k>U</span> ambiguous (glow only / core cut off / unsure). Nothing else is shown to you on purpose.</p></div>
<div><canvas id=zoom width=480 height=480></canvas><p id=coord></p></div></main>
<script>
const ITEMS=__ITEMS__, ans={}, full=document.getElementById('full'), fc=full.getContext('2d'), zoom=document.getElementById('zoom'), zc=zoom.getContext('2d');
let k=0, img=new Image(), zx0=0, zy0=0; const Z=4, S=120;
function load(){ img=new Image(); img.onload=draw; img.src='img/'+ITEMS[k]+'.jpg'; document.getElementById('pos').textContent=`${k+1}/${ITEMS.length}`; }
function draw(){ full.width=img.width; full.height=img.height; fc.drawImage(img,0,0); const a=ans[ITEMS[k]];
  if(a&&a.class==='visible'){fc.strokeStyle='#39d98a';fc.lineWidth=3;fc.beginPath();fc.arc(a.u+.5,a.v+.5,14,0,7);fc.stroke();}
  document.getElementById('state').textContent=a?a.class+(a.u!=null?` (${a.u.toFixed(1)}, ${a.v.toFixed(1)})`:''):'—'; drawZoom(); }
function drawZoom(){ zc.imageSmoothingEnabled=false; zc.fillStyle='#000'; zc.fillRect(0,0,480,480); zc.drawImage(img,zx0,zy0,S,S,0,0,480,480);
  zc.strokeStyle='rgba(255,255,0,.25)'; for(let i=0;i<=S;i+=8){zc.beginPath();zc.moveTo(i*Z,0);zc.lineTo(i*Z,480);zc.moveTo(0,i*Z);zc.lineTo(480,i*Z);zc.stroke();}
  const a=ans[ITEMS[k]]; if(a&&a.class==='visible'){const X=(a.u+.5-zx0)*Z,Y=(a.v+.5-zy0)*Z;zc.strokeStyle='#39d98a';zc.lineWidth=2;zc.beginPath();zc.moveTo(X-14,Y);zc.lineTo(X+14,Y);zc.moveTo(X,Y-14);zc.lineTo(X,Y+14);zc.stroke();} }
full.onclick=e=>{const r=full.getBoundingClientRect(),x=(e.clientX-r.left)*img.width/r.width,y=(e.clientY-r.top)*img.height/r.height;
  zx0=Math.round(Math.min(Math.max(0,x-S/2),img.width-S)); zy0=Math.round(Math.min(Math.max(0,y-S/2),img.height-S)); drawZoom();};
zoom.onclick=e=>{const r=zoom.getBoundingClientRect(),u=zx0+(e.clientX-r.left)*480/r.width/Z-.5,v=zy0+(e.clientY-r.top)*480/r.height/Z-.5;
  ans[ITEMS[k]]={key:ITEMS[k],class:'visible',u,v,t:new Date().toISOString()}; draw();};
function mark(c){ans[ITEMS[k]]={key:ITEMS[k],class:c,u:null,v:null,t:new Date().toISOString()};draw();}
function go(d){k=Math.min(ITEMS.length-1,Math.max(0,k+d));load();}
document.getElementById('prev').onclick=()=>go(-1); document.getElementById('next').onclick=()=>go(1);
addEventListener('keydown',e=>{if(e.target.tagName==='INPUT')return;const c=e.key.toLowerCase();if(c==='n')go(1);else if(c==='p')go(-1);else if(c==='a')mark('absent');else if(c==='u')mark('ambiguous');});
document.getElementById('save').onclick=()=>{const who=document.getElementById('who').value.trim();if(!who){alert('Enter your name first');return;}
  const out={schema:'human_review_v1',reviewer:who,reviewer_kind:'human',coordinate_convention:'native unrotated pixels, integer = pixel centre',created_utc:new Date().toISOString(),items:Object.values(ans)};
  const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(out,null,1)],{type:'application/json'}));a.download='human-review.json';a.click();};
load();
</script>"""


if __name__ == '__main__':
    {'dev': cmd_dev, 'select': cmd_select, 'package': cmd_package, 'compare': cmd_compare}[sys.argv[1]](*sys.argv[2:])

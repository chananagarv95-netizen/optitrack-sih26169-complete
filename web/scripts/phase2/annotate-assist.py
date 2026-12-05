"""Phase 2 annotation assistant for the existing annotation_v1 workflow.

Independent of the system under test: imports nothing from src/ and never runs the
tracker. It (1) proposes a laser-spot centre per frame, (2) renders review sheets for
the annotator, (3) writes the annotator's decisions as an annotation_v1 export that
scripts/ml/import-annotations.mjs consumes unchanged.

  propose <media.mp4> <proposals.json>
  sheet   <media.mp4> <proposals.json> <out.png> <mode: crop|small|tiny|full|grid|blind> <frame,frame,...> [seed]
  densify <proposals.json> <keyframes,...> [max_dev_px=10]   -> frames where keyframe interpolation departs from the proposal
  export  <recording_id> <annotator_id> <media_sha256> <proposals.json> <decisions.json> <out.annotations.json>

Coordinates: proposals and decisions use pixel-centre convention (integer = pixel centre);
the export adds +0.5 to match the annotate tool's canvas (edge-origin) convention, which
truth-canonical.mjs removes again.
"""
import json, subprocess, sys, random, datetime
import numpy as np
from scipy import ndimage
from PIL import Image, ImageDraw

W, H = 1920, 1080


def probe(media):
    out = json.loads(subprocess.run(['ffprobe', '-v', 'error', '-select_streams', 'v:0', '-show_entries',
        'stream=width,height:frame=best_effort_timestamp_time', '-of', 'json', media], capture_output=True, check=True).stdout)
    s = out['streams'][0]
    assert (s['width'], s['height']) == (W, H), 'expected 1920x1080 derived media'
    ts = [float(f['best_effort_timestamp_time']) for f in out['frames']]
    return [t - ts[0] for t in ts]


def frames(media, only=None):
    p = subprocess.Popen(['ffmpeg', '-v', 'error', '-nostdin', '-noautorotate', '-i', media, '-map', '0:v:0',
        '-fps_mode', 'passthrough', '-pix_fmt', 'rgb24', '-f', 'rawvideo', 'pipe:1'], stdout=subprocess.PIPE)
    n, size = 0, W * H * 3
    while True:
        buf = p.stdout.read(size)
        if len(buf) < size:
            break
        if only is None or n in only:
            yield n, np.frombuffer(buf, np.uint8).reshape(H, W, 3)
        n += 1
    p.wait()


def propose_frame(im):
    r, g, b = (im[..., k].astype(np.int16) for k in range(3))
    dom = g - np.maximum(r, b)
    # saturated white/cyan-white core (G clipped, R/B high) or a pure bright green core
    core = ((g >= 235) & (np.minimum(r, b) >= 150)) | (np.minimum(np.minimum(r, g), b) >= 230) | ((g >= 230) & (dom >= 60))
    lab, n = ndimage.label(core, structure=np.ones((3, 3)))
    if n == 0:
        return None
    best = []
    for k, sl in enumerate(ndimage.find_objects(lab), start=1):
        m = lab[sl] == k
        area = int(m.sum())
        if area < 6:
            continue
        y0, y1 = max(0, sl[0].start - 16), min(H, sl[0].stop + 16)
        x0, x1 = max(0, sl[1].start - 16), min(W, sl[1].stop + 16)
        mm = lab[y0:y1, x0:x1] == k
        ring = ndimage.binary_dilation(mm, iterations=12) & ~ndimage.binary_dilation(mm, iterations=3)
        halo = float(dom[y0:y1, x0:x1][ring].mean()) if ring.any() else 0.0
        ys, xs = np.nonzero(m)
        best.append({'x': float(xs.mean() + sl[1].start), 'y': float(ys.mean() + sl[0].start), 'core_area': area,
                     'halo_dominance': halo, 'score': area * max(0.0, halo)})
    if not best:
        return None
    best.sort(key=lambda c: -c['score'])
    top = best[0]
    top['runner_up_score_ratio'] = best[1]['score'] / top['score'] if len(best) > 1 and top['score'] > 0 else 0.0
    top['components'] = len(best)
    return top


def cmd_propose(media, out):
    ts = probe(media)
    props = []
    for n, im in frames(media):
        p = propose_frame(im)
        props.append({'frame': n, 't': ts[n], **({'found': True, **p} if p and p['score'] > 0 else {'found': False})})
    assert len(props) == len(ts), 'decoded frame count differs from probed timestamps'
    json.dump({'media': media, 'frames': props, 'method': 'largest saturated/green core weighted by green-halo dominance; pixel-centre convention',
               'created_utc': datetime.datetime.now(datetime.timezone.utc).isoformat()}, open(out, 'w'))
    print(json.dumps({'frames': len(props), 'found': sum(p['found'] for p in props)}))


def cmd_sheet(media, proposals, out, mode, frame_list, seed='26169'):
    props = {p['frame']: p for p in json.load(open(proposals))['frames']}
    want = [int(x) for x in frame_list.split(',')]
    ims = dict(frames(media, set(want)))
    rnd = random.Random(int(seed))
    tiles, meta = [], []
    for f in want:
        im, p = ims[f], props[f]
        if mode == 'blind' and not p['found']:  # nothing proposed: whole frame, visibility judgement only
            t = Image.new('RGB', (480, 480), (20, 20, 20))
            t.paste(Image.fromarray(im).resize((480, 270), Image.BILINEAR), (0, 105))
            ImageDraw.Draw(t).text((3, 3), f"f{f} full frame", fill=(255, 255, 0))
            meta.append({'frame': f, 'full_frame': True})
        elif mode == 'full':
            t = Image.fromarray(im).resize((384, 216), Image.BILINEAR)
            d = ImageDraw.Draw(t)
            if p['found']:
                X, Y = (p['x'] + .5) / 5, (p['y'] + .5) / 5
                d.ellipse([X - 9, Y - 9, X + 9, Y + 9], outline=(255, 0, 255), width=2)
            d.text((3, 3), f"f{f}", fill=(255, 255, 0))
        else:
            if mode == 'blind':  # no proposal shown; crop centre randomly offset so it does not reveal the proposal
                cx = (p['x'] if p['found'] else W / 2) + rnd.randint(-40, 40)
                cy = (p['y'] if p['found'] else H / 2) + rnd.randint(-40, 40)
            else:
                cx, cy = (p['x'], p['y']) if p['found'] else (W / 2, H / 2)
            half = 64 if mode == 'grid' else (80 if mode in ('tiny', 'blind') else 100)
            x0, y0 = int(min(max(0, round(cx) - half), W - 2 * half)), int(min(max(0, round(cy) - half), H - 2 * half))
            z = 3 if mode in ('grid', 'blind') else (1 if mode in ('small', 'tiny') else 2)
            t = Image.fromarray(im[y0:y0 + 2 * half, x0:x0 + 2 * half].copy()).resize((2 * half * z, 2 * half * z), Image.NEAREST)
            d = ImageDraw.Draw(t)
            if mode in ('grid', 'blind'):
                for k in range(0, 2 * half + 1, 8):
                    c = (255, 255, 0) if k % 32 == 0 else (90, 90, 90)
                    d.line([(k * z, 0), (k * z, 2 * half * z)], fill=c, width=1)
                    d.line([(0, k * z), (2 * half * z, k * z)], fill=c, width=1)
                    if k % 32 == 0:
                        d.text((k * z + 2, 2), str(x0 + k), fill=(255, 255, 0))
                        d.text((2, k * z + 2), str(y0 + k), fill=(255, 255, 0))
            if mode in ('crop', 'small', 'tiny', 'grid') and p['found']:
                X, Y = (p['x'] - x0 + .5) * z, (p['y'] - y0 + .5) * z
                d.line([(X - 12, Y), (X + 12, Y)], fill=(255, 0, 255), width=2)
                d.line([(X, Y - 12), (X, Y + 12)], fill=(255, 0, 255), width=2)
            d.text((3, 2 * half * z - 14), f"f{f}" + ('' if mode == 'blind' else f" a{p.get('core_area', 0)}"), fill=(255, 255, 0))
            meta.append({'frame': f, 'x0': x0, 'y0': y0, 'zoom': z})
        tiles.append(t)
    tw, th = tiles[0].size
    cols = {'crop': 4, 'small': 8, 'tiny': 10, 'full': 5}.get(mode, 3)
    sheet = Image.new('RGB', (cols * tw, -(-len(tiles) // cols) * th), (20, 20, 20))
    for k, t in enumerate(tiles):
        sheet.paste(t, ((k % cols) * tw, (k // cols) * th))
    sheet.save(out)
    if meta:
        json.dump(meta, open(out + '.json', 'w'))
    print(out, sheet.size)


def cmd_export(rid, annotator, media_sha, proposals, decisions, out):
    """decisions: {frame: 'accept' | 'absent' | 'ambiguous' | 'occluded' | [x, y]} (+ optional 'boundary': [frames])."""
    props = {p['frame']: p for p in json.load(open(proposals))['frames']}
    dec = json.load(open(decisions))
    boundary = set(dec.pop('boundary', []))
    notes = dec.pop('_notes', None)
    ann = []
    for key, d in sorted(dec.items(), key=lambda kv: int(kv[0])):
        f = int(key); p = props[f]
        a = {'t': p['t'], 'visible': False, 'x': None, 'y': None, 'ambiguous': False, 'occluded': False, 'boundary': f in boundary}
        if d == 'accept':
            assert p['found'], f'frame {f}: cannot accept a missing proposal'
            a.update(visible=True, x=p['x'] + .5, y=p['y'] + .5, decision='accept_proposal')
        elif isinstance(d, list):
            a.update(visible=True, x=float(d[0]) + .5, y=float(d[1]) + .5, decision='manual_centre')
        elif d in ('ambiguous', 'occluded'):
            a.update({d: True, 'decision': d})
        else:
            assert d == 'absent', f'frame {f}: unknown decision {d}'
            a['decision'] = 'absent'
        ann.append(a)
    json.dump({'schema': 'annotation_v1', 'recording_id': rid, 'annotator_id': annotator, 'media_sha256': media_sha,
               'created_utc': datetime.datetime.now(datetime.timezone.utc).isoformat(),
               'video': {'width': W, 'height': H}, 'stride_hint': 1, 'decision_notes': notes, 'annotations': ann}, open(out, 'w'), indent=1)
    print(json.dumps({'out': out, 'annotations': len(ann), 'visible': sum(a['visible'] for a in ann), 'boundary': len(boundary)}))


def cmd_densify(proposals, keyframes, max_dev='10'):
    """Tool rule: add marks at abrupt moves. Flags frames between two found keyframes whose
    linear interpolation misses the proposal by > max_dev px; flagged frames are then reviewed."""
    props = {p['frame']: p for p in json.load(open(proposals))['frames']}
    keys = sorted(int(k) for k in keyframes.split(','))
    add = []
    for a, b in zip(keys, keys[1:]):
        pa, pb = props[a], props[b]
        if not (pa['found'] and pb['found']):
            continue
        for f in range(a + 1, b):
            p = props[f]
            if not p['found']:
                add.append(f); continue
            w = (f - a) / (b - a)
            if np.hypot(pa['x'] + (pb['x'] - pa['x']) * w - p['x'], pa['y'] + (pb['y'] - pa['y']) * w - p['y']) > float(max_dev):
                add.append(f)
    print(','.join(map(str, add)))


if __name__ == '__main__':
    {'propose': cmd_propose, 'sheet': cmd_sheet, 'densify': cmd_densify, 'export': cmd_export}[sys.argv[1]](*sys.argv[2:])

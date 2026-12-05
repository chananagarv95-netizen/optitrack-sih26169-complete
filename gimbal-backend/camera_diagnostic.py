"""Camera diagnostic: discover, select, test and record the real camera (phone first; never moves servos).

  python camera_diagnostic.py --list                                  # everything discovered (default)
  python camera_diagnostic.py --phone | --uvc | --scrcpy              # one layer, with what to do
  python camera_diagnostic.py --test --source phone --size 1280x720 --fps 30 --seconds 10 [--no-window]
  python camera_diagnostic.py --test --source file runs/x.mkv
  python camera_diagnostic.py --record runs/phone.mkv --source phone --seconds 10   # FFV1 + .timestamps.json
  python camera_diagnostic.py --permissions
  add --json for machine-readable output; --save stores the tested settings in config/camera_source.json

Exit code 0 = OK, 1 = the requested camera/layer is not usable (message says why), 2 = bad arguments.
"""
import argparse
import json
import subprocess
import sys
import time
from pathlib import Path

from camera import discovery
from camera.select import (SIZES, SelectionError, load_config, open_source, phone_instructions, save_config,
                           select_source)
from camera.sources import PERMISSION_HINT, CameraError, _stats


def hexid(v):
    return f'{v:04x}' if isinstance(v, int) else '?'


def android_lines(st):
    u = st['usb']
    adb_detail = {'YES': f"{st['adb_serial']}, {st.get('model')}, Android {st.get('android')}, SDK {st.get('sdk')}"
                         f", USB mode '{st.get('usb_config')}'",
                  'UNAUTHORIZED': f"{st['adb_serial']} - accept the prompt on the phone"}.get(st['adb'], st.get('adb_detail'))
    lines = ['ANDROID:',
             f"  USB = {'YES' if st['usb_visible'] else 'NO'}" + (f" ({u['name']}, {hexid(u['vendor_id'])}:{hexid(u['product_id'])})" if u else ''),
             f"  ADB = {st['adb']}" + (f' ({adb_detail})' if adb_detail else ''),
             f"  UVC = {'YES' if st['uvc'] else 'NO'}" + (f" ({st['uvc_camera']['name']}: {st['uvc_camera']['reason']})" if st['uvc'] else ''),
             f"  BACK CAMERA = {st['back_camera']}" + (f" ({st['back_camera_detail']})" if st['back_camera_detail'] else '')]
    return lines


def selection_lines(disc):
    try:
        spec = select_source('phone', disc)
        how = (f"USB webcam (UVC) '{spec['device']}'" if spec['source'] == 'PHONE_UVC' else
               f"scrcpy camera protocol over adb ({spec['serial']}, back camera id {spec['phone_camera_id']})")
        lines = [f"PHONE SOURCE: {spec['source']} - {how}"]
        if spec['source'] == 'PHONE_SCRCPY':
            lines.append('  (UVC is the preferred path when available; scrcpy is the fallback in use)')
            lines += ['OPTIONAL:'] + ['  ' + l for l in phone_instructions(disc['phone']).splitlines()]
        return lines, spec
    except SelectionError as e:
        return ['PHONE SOURCE: NONE - the phone camera cannot be used yet. The Mac webcam is NOT substituted.',
                'WHAT TO DO:'] + ['  ' + l for l in str(e).splitlines()[1:]], None


def print_list(disc):
    m = disc['macos']
    print(f"MACOS:\n  {m['product']} {m['version']} ({m['build']})" + (f"  error: {m['error']}" if m['error'] else ''))
    t, s = disc['tools'], disc['scrcpy']
    print('TOOLS:')
    for k in ('ffmpeg', 'adb', 'scrcpy'):
        print(f'  {k:7s}= {t[k] or "NOT FOUND"}')
    print(f"  scrcpy version = {s['version']}, server jar = {s['server']}")
    print('CAMERAS (AVFoundation index <-> name <-> macOS unique id):')
    for c in disc['cameras']:
        idx = '-' if c['index'] is None else c['index']
        vp = f" usb {hexid(c['vendor_id'])}:{hexid(c['product_id'])}" if c['vendor_id'] is not None else ''
        print(f"  [{idx}] {c['name']}  id={c['unique_id']}  model={c['model_id']}{vp}")
    if not disc['cameras']:
        print('  (none)')
    for sc in disc['avfoundation']['excluded_screens']:
        print(f"  excluded (screen capture, never a camera): [{sc['index']}] {sc['name']}")
    if disc['avfoundation']['error']:
        print(f"  AVFoundation error: {disc['avfoundation']['error']}")
    print(f"USB ({disc['usb']['source']}):")
    for d in disc['usb']['devices']:
        tag = f"  <- Android phone? ({discovery.android_vendor(d['vendor_id'])}, heuristic)" if discovery.android_vendor(d['vendor_id']) else ''
        print(f"  {d['name']}  {hexid(d['vendor_id'])}:{hexid(d['product_id'])}  serial={d['serial']}  {d['speed'] or ''}{tag}")
    if not disc['usb']['devices']:
        print('  (no USB devices)')
    print('ADB:')
    for d in disc['adb']['devices']:
        print(f"  {d['serial']}  {d['state']}  {' '.join(f'{k}:{v}' for k, v in d['props'].items())}")
    if not disc['adb']['devices']:
        print('  (no adb devices)' if disc['adb']['path'] else '  adb NOT FOUND')
    print('\n'.join(android_lines(disc['phone'])))
    print('\n'.join(selection_lines(disc)[0]))
    for e in disc['errors']:
        print(f'  discovery error: {e}')


# ------------------------------------------------------------------ test / record
def overlay(img, pkt, src_info, age_ms):
    import cv2
    lines = [f'{pkt.label}  [{pkt.source}]  {pkt.camera_id}',
             f'{pkt.width}x{pkt.height}  {src_info["measured_fps"]:.1f} fps  frame {pkt.frame_id}  dropped {src_info["dropped"]}',
             f'frame age {age_ms:.0f} ms' + (f'  capture->host {(pkt.host_receive_timestamp - pkt.capture_timestamp) * 1e3:.0f} ms'
                                             if pkt.capture_timestamp is not None else '')]
    out = img.copy()                               # the packet image itself is never drawn on
    for i, t in enumerate(lines):
        cv2.putText(out, t, (10, 28 + 26 * i), cv2.FONT_HERSHEY_SIMPLEX, 0.7, (0, 0, 0), 4, cv2.LINE_AA)
        cv2.putText(out, t, (10, 28 + 26 * i), cv2.FONT_HERSHEY_SIMPLEX, 0.7, (0, 255, 255), 2, cv2.LINE_AA)
    return out


def run_source(spec, seconds, window, record=None):
    """Opens spec, consumes for `seconds`, optionally shows / records. Returns a result dict."""
    t_open = time.monotonic()
    src = open_source(spec)
    open_s = time.monotonic() - t_open
    rec = sidecar = None
    if record:
        w, h = src.info()['actual']['width'], src.info()['actual']['height']
        Path(record).parent.mkdir(parents=True, exist_ok=True)
        rec = subprocess.Popen([discovery.find_tool('ffmpeg'), '-nostdin', '-hide_banner', '-loglevel', 'error', '-y',
                                '-f', 'rawvideo', '-pix_fmt', 'bgr24', '-video_size', f'{w}x{h}',
                                '-framerate', str(spec['fps']), '-i', 'pipe:0', '-c:v', 'ffv1', '-level', '3',
                                '-pix_fmt', 'bgr0', str(record)], stdin=subprocess.PIPE)
        sidecar = []
    ages, ids, t0, first = [], [], time.monotonic(), None
    if window:
        import cv2
    try:
        while time.monotonic() - t0 < seconds:
            pkt = src.read(1.0)
            if pkt is None:
                if not src.info()['connected']:
                    break
                continue
            now = time.monotonic()
            first = first or pkt
            ages.append(now - pkt.host_receive_timestamp)
            ids.append(pkt.frame_id)
            if rec:
                rec.stdin.write(pkt.image.tobytes())
                sidecar.append({'frame_id': pkt.frame_id, 'timestamp': pkt.timestamp,
                                'capture_timestamp': pkt.capture_timestamp,
                                'host_receive_timestamp': pkt.host_receive_timestamp, 'device_pts': pkt.device_pts})
            if window:
                cv2.imshow('camera_diagnostic (q = quit)', overlay(pkt.image, pkt, src.info(), (now - pkt.host_receive_timestamp) * 1e3))
                if cv2.waitKey(1) & 0xFF in (ord('q'), 27):
                    break
    finally:
        info = src.info()
        src.close()
        if window:
            cv2.destroyAllWindows()
        if rec:
            rec.stdin.close()
            rec.wait(30)
    res = {'spec': spec, 'open_s': round(open_s, 2), 'seconds': round(time.monotonic() - t0, 2), 'info': info,
           'consumer_frame_age_ms': _stats(ages),
           'frame_ids_strictly_increasing': all(b > a for a, b in zip(ids, ids[1:])), 'frames_consumed': len(ids)}
    if record:
        meta = {'video': str(record), 'codec': 'ffv1 (lossless, bgr0)', 'source': info['source'],
                'label': info['label'], 'camera_id': info['camera_id'], 'width': info['actual']['width'],
                'height': info['actual']['height'], 'nominal_fps': spec['fps'], 'orientation': info['orientation'],
                'dropped_before_recording': info['dropped'], 'clock': 'time.monotonic() of the recording Mac',
                'frames': sidecar}
        side = Path(str(record) + '.timestamps.json')
        side.write_text(json.dumps(meta, indent=1))
        res['recorded'] = {'video': str(record), 'timestamps': str(side), 'frames': len(sidecar),
                           'ffmpeg_rc': rec.returncode}
    return res


def print_result(r):
    i = r['info']
    print(f"SOURCE: {i['source']} ({i['label']})  camera_id={i['camera_id']}  device={i['device']}")
    print(f"RESOLUTION: {i['actual']['width']}x{i['actual']['height']} (requested {i['requested']['width']}x"
          f"{i['requested']['height']} @ {i['requested']['fps']} fps), orientation {i['orientation']}")
    print(f"MEASURED FPS: {i['measured_fps']}   frames produced {i['frames']}, consumed {r['frames_consumed']}, "
          f"dropped (latest-frame policy) {i['dropped']}, skipped upstream (device pts gaps) {i['device_skipped']}, run {r['seconds']} s, open {r['open_s']} s")
    lat = i['capture_to_host_ms']
    if lat:
        unc = f" +-{i['clock_offset_uncertainty_ms']} ms (clock mapping)" if i.get('clock_offset_uncertainty_ms') else ''
        print(f"CAPTURE->HOST LATENCY: median {lat['median']:.1f} ms, p95 {lat['p95']:.1f}, min {lat['min']:.1f}, "
              f"max {lat['max']:.1f}{unc}" + (f"  [pts clock: {i['pts_clock']}]" if i.get('pts_clock') else ''))
    else:
        print('CAPTURE->HOST LATENCY: unknown (no device capture clock mapping for this source)')
    if i.get('decode_ms'):
        d = i['decode_ms']
        print(f"DECODE LATENCY (packet received -> BGR frame): median {d['median']:.1f} ms, p95 {d['p95']:.1f}")
    a = r['consumer_frame_age_ms']
    if a:
        print(f"FRAME AGE AT CONSUMER: median {a['median']:.1f} ms, p95 {a['p95']:.1f}")
    print(f"FRAME IDS STRICTLY INCREASING: {r['frame_ids_strictly_increasing']}   "
          f"non-monotonic timestamps fixed: {i['non_monotonic_timestamps']}   connected at end: {i['connected']}"
          + (f"   last error: {i['last_error']}" if i['last_error'] else ''))
    if 'recorded' in r:
        print(f"RECORDED: {r['recorded']['video']} + {r['recorded']['timestamps']} ({r['recorded']['frames']} frames)")


def permissions(json_out):
    lines = ['CAMERA PERMISSION (macOS):',
             '  PHONE_UVC and MAC_WEBCAM go through AVFoundation, which needs Camera access for the app that runs',
             '  Python (Terminal, iTerm, VS Code...): System Settings > Privacy & Security > Camera > enable it,',
             '  then quit and reopen that app. A denied camera shows as "no frame within N s".',
             '  PHONE_SCRCPY (scrcpy protocol over adb) does NOT use AVFoundation: it needs neither Camera nor',
             '  Screen Recording permission on the Mac. On the phone, USB debugging must be authorised and the',
             '  phone camera app must be closed (it takes priority over the stream).']
    disc_avf = discovery.parse_avfoundation_devices(discovery.run([discovery.find_tool('ffmpeg') or 'ffmpeg', '-hide_banner', '-f',
                                                                  'avfoundation', '-list_devices', 'true', '-i', ''], 10)['err'])[0]
    status = 'no AVFoundation camera to probe'
    if disc_avf:
        dev = disc_avf[0]['name']
        try:
            from camera.sources import AvfoundationSource
            s = AvfoundationSource(dev, 'MAC_WEBCAM', 640, 480, 30, startup_timeout=8)
            s.close()
            status = f'GRANTED (frames received from "{dev}")'
        except CameraError as e:
            status = f'NOT WORKING for "{dev}": {str(e)[:300]}'
    lines.append(f'  LIVE CHECK: {status}')
    if json_out:
        print(json.dumps({'text': lines, 'camera_access': status, 'hint': PERMISSION_HINT}, indent=1))
    else:
        print('\n'.join(lines))
    return 0 if status.startswith('GRANTED') else 1


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    g = ap.add_mutually_exclusive_group()
    for f in ('list', 'phone', 'uvc', 'scrcpy', 'test', 'permissions'):
        g.add_argument(f'--{f}', action='store_true')
    g.add_argument('--record', metavar='PATH', help='record the chosen source (FFV1 .mkv + PATH.timestamps.json)')
    ap.add_argument('--source', nargs='+', metavar='KIND', help='phone|uvc|scrcpy|mac|synthetic|file PATH (default: config)')
    ap.add_argument('--size', help='640x480 | 1280x720 | 1920x1080 (default: config)')
    ap.add_argument('--fps', type=float)
    ap.add_argument('--seconds', type=float, default=10.0)
    ap.add_argument('--rotate', type=int, choices=(0, 90, 180, 270))
    ap.add_argument('--flip-h', action='store_true')
    ap.add_argument('--flip-v', action='store_true')
    ap.add_argument('--no-window', action='store_true')
    ap.add_argument('--save', action='store_true', help='after a successful --test, store the settings in config/camera_source.json')
    ap.add_argument('--json', action='store_true')
    a = ap.parse_args(argv)
    try:
        cfg = load_config()
    except ValueError as e:
        print(f'config/camera_source.json invalid: {e}', file=sys.stderr)
        return 2
    if a.permissions:
        return permissions(a.json)

    if a.test or a.record:
        kind = (a.source or [cfg['source']])[0]
        path = a.source[1] if a.source and len(a.source) > 1 else cfg['file']
        w, h = (tuple(map(int, a.size.lower().split('x'))) if a.size else (cfg['width'], cfg['height']))
        if (w, h) not in SIZES:
            print(f'--size must be one of {", ".join(f"{x}x{y}" for x, y in SIZES)}', file=sys.stderr)
            return 2
        o = dict(cfg['orientation'])
        if a.rotate is not None: o['rotation'] = a.rotate
        if a.flip_h: o['flip_h'] = True
        if a.flip_v: o['flip_v'] = True
        fps = a.fps or cfg['fps']
        fps = int(fps) if float(fps).is_integer() else fps
        try:
            spec = select_source(kind, None, w, h, fps, o, path,
                                 cfg['camera_id'] if cfg['resolved_source'] and kind == cfg['source'] else None)
            res = run_source(spec, a.seconds, not a.no_window and not a.json and not a.record, a.record)
        except (SelectionError, CameraError, ValueError) as e:
            print(json.dumps({'ok': False, 'error': str(e)}) if a.json else f'FAILED: {e}')
            return 1
        ok = res['frames_consumed'] > 0 and res['frame_ids_strictly_increasing']
        if a.json:
            res['ok'] = ok
            print(json.dumps(res, indent=1, default=str))
        else:
            print_result(res)
        if ok and a.save:
            save_config(dict(cfg, source=kind, resolved_source=spec['source'], camera_id=spec['camera_id'],
                             camera_name=spec['camera_name'], width=w, height=h, fps=fps, orientation=o,
                             file=path if kind == 'file' else cfg['file']))
            print('saved config/camera_source.json')
        return 0 if ok else 1

    disc = discovery.discover()
    st = disc['phone']
    if a.phone:
        lines, spec = selection_lines(disc)
        out = android_lines(st) + lines
        rc = 0 if spec else 1
    elif a.uvc:
        out = android_lines(st)[:4] + ([f"PHONE_UVC available: '{st['uvc_camera']['name']}' ({st['uvc_camera']['reason']})"]
                                       if st['uvc'] else ['PHONE_UVC not available:'] + phone_instructions(dict(st, back_camera='YES')).splitlines())
        rc = 0 if st['uvc'] else 1
    elif a.scrcpy:
        s = disc['scrcpy']
        out = [f"scrcpy {s['version']} at {s['path']}, server jar {s['server']}"] + android_lines(st)
        for c in st['cameras']:
            std = [f'{w}x{h}' for w, h in SIZES if [w, h] in c['sizes']]
            out.append(f"  camera id {c['id']} {c['facing']:5s} max {c['max_size'][0]}x{c['max_size'][1]} fps {c['fps']}"
                       f" standard sizes: {', '.join(std) or '?'}")
        usable = st['adb'] == 'YES' and st['back_camera'] == 'YES' and s['server']
        out.append('PHONE_SCRCPY: ' + ('AVAILABLE' if usable else 'NOT AVAILABLE'))
        if not usable:
            out += phone_instructions(st).splitlines()
        rc = 0 if usable else 1
    else:
        if a.json:
            print(json.dumps(disc, indent=1, default=str))
        else:
            print_list(disc)
        return 0
    if a.json:
        print(json.dumps({'ok': rc == 0, 'lines': out, 'phone': st}, indent=1, default=str))
    else:
        print('\n'.join(out))
    return rc


if __name__ == '__main__':
    sys.exit(main())

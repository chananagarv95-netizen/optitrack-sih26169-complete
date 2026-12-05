"""Source selection policy, persistent camera config and the source factory.

Policy for requested 'phone' (default):
  1. PHONE_UVC     - a camera linked to the phone (USB vendor id in its model id, or named after the phone);
  2. PHONE_SCRCPY  - adb authorised AND a back camera listed by scrcpy;
  3. otherwise SelectionError naming exactly which layer failed (USB / ADB / unauthorised / camera) and what to do.
The Mac webcam is NEVER substituted: MAC_WEBCAM only for requested 'mac'. FILE only with a path. SYNTHETIC only
when asked. A spec is a plain dict; open_source(spec) turns it into a running source.
"""
import json
from pathlib import Path

from .discovery import discover, phone_camera_reason
from .packet import IDENTITY, validate_orientation
from .sources import AvfoundationSource, CameraError, FileSource, SyntheticSource

CONFIG_PATH = Path(__file__).resolve().parents[1] / 'config' / 'camera_source.json'
REQUESTS = ('phone', 'uvc', 'scrcpy', 'mac', 'file', 'synthetic')
SIZES = ((640, 480), (1280, 720), (1920, 1080))
DEFAULTS = {'source': 'phone', 'resolved_source': None, 'camera_id': None, 'camera_name': None,
            'width': 1280, 'height': 720, 'fps': 30, 'orientation': dict(IDENTITY), 'file': None}


class SelectionError(CameraError):
    """No acceptable source for the request; the message says which layer failed and what to do."""


# ------------------------------------------------------------------ config
def validate_config(cfg):
    c = dict(DEFAULTS, **{k: v for k, v in (cfg or {}).items() if not k.startswith('_')})
    unknown = set(c) - set(DEFAULTS)
    if unknown:
        raise ValueError(f'camera config: unknown keys {sorted(unknown)}')
    if c['source'] not in REQUESTS:
        raise ValueError(f"camera config: source must be one of {REQUESTS}, got {c['source']!r}")
    if (c['width'], c['height']) not in SIZES:
        raise ValueError(f"camera config: {c['width']}x{c['height']} not supported; use one of "
                         + ', '.join(f'{w}x{h}' for w, h in SIZES))
    if not (isinstance(c['fps'], (int, float)) and 1 <= c['fps'] <= 60):
        raise ValueError(f"camera config: fps must be 1..60, got {c['fps']!r}")
    c['orientation'] = validate_orientation(c['orientation'])
    return c


def load_config(path=CONFIG_PATH):
    p = Path(path)
    return validate_config(json.loads(p.read_text()) if p.exists() else {})


def save_config(cfg, path=CONFIG_PATH):
    c = validate_config(cfg)
    Path(path).write_text(json.dumps(c, indent=2) + '\n')
    return c


# ------------------------------------------------------------------ policy
def phone_instructions(st):
    """Actionable text for a phone that cannot be used, layer by layer."""
    lines = []
    if not st['usb_visible']:
        lines += ['USB: no Android phone is visible on USB.',
                  '  -> plug the phone in with a DATA cable (not charge-only), unlock it, and choose "File transfer"'
                  ' or "Webcam" in the USB notification.']
    if st['adb'] == 'NO':
        lines += ['ADB: no adb device.' + (f" ({st['adb_detail']})" if st.get('adb_detail') else ''),
                  '  -> on the phone: Settings > About phone > tap "Build number" 7x; Settings > Developer options >'
                  ' USB debugging ON; replug; accept "Allow USB debugging" (tick "Always allow").']
    elif st['adb'] == 'UNAUTHORIZED':
        lines += ['ADB: device is UNAUTHORIZED.',
                  '  -> unlock the phone and accept the "Allow USB debugging?" prompt (tick "Always allow");'
                  ' if no prompt: Developer options > Revoke USB debugging authorisations, replug.']
    elif st['adb'] in ('OFFLINE', 'NO_PERMISSIONS'):
        lines += [f"ADB: device is {st['adb']}.", '  -> replug the cable; run: adb kill-server && adb devices -l']
    elif st['adb'] == 'YES' and st['back_camera'] != 'YES':
        lines += [f"BACK CAMERA: {st['back_camera']} ({st['back_camera_detail']}).",
                  '  -> needs scrcpy >= 2 (brew install scrcpy) and Android 12+; close the phone camera app;'
                  ' check: scrcpy --list-cameras']
    if not st['uvc']:
        hint = ' (this phone has the Android USB webcam service)' if st.get('webcam_app') else ''
        lines += [f'UVC: the phone is not exposed as a USB webcam{hint}.',
                  '  -> optional: Android 14+: USB notification > "Webcam"; it then appears in --list as a camera.']
    return '\n'.join(lines)


def _avf_camera(cam):
    if cam.get('index') is None:
        raise SelectionError(f"camera {cam['name']!r} is listed by macOS but not by AVFoundation/ffmpeg")
    return {'device': cam['name'], 'camera_id': cam.get('unique_id') or cam['name'], 'camera_name': cam['name']}


def select_source(request='phone', disc=None, width=1280, height=720, fps=30, orientation=None, path=None,
                  prefer_camera_id=None):
    """-> spec dict for open_source(). `disc` = discovery.discover() result (run here when None)."""
    if request not in REQUESTS:
        raise ValueError(f'unknown source request {request!r}; one of {REQUESTS}')
    base = {'width': width, 'height': height, 'fps': fps, 'orientation': validate_orientation(orientation),
            'request': request}
    if request == 'file':
        if not path or not Path(path).is_file():
            raise SelectionError(f'FILE needs an existing video path, got {path!r}')
        return dict(base, source='FILE', path=str(path), camera_id=str(path), camera_name=Path(path).name)
    if request == 'synthetic':
        return dict(base, source='SYNTHETIC', camera_id='synthetic', camera_name='synthetic')
    disc = disc or discover()
    st = disc['phone']
    if request == 'mac':
        cams = [c for c in disc['cameras']
                if c.get('index') is not None and not phone_camera_reason(c, st['usb_all'])]
        if prefer_camera_id:
            cams.sort(key=lambda c: c.get('unique_id') != prefer_camera_id and c['name'] != prefer_camera_id)
        if not cams:
            raise SelectionError('MAC WEBCAM: no Mac camera found by AVFoundation (only phone/screen devices).')
        return dict(base, source='MAC_WEBCAM', **_avf_camera(cams[0]))
    if request in ('phone', 'uvc') and st['uvc']:
        return dict(base, source='PHONE_UVC', **_avf_camera(st['uvc_camera']))
    if request == 'uvc':
        raise SelectionError('PHONE UVC not available.\n' + phone_instructions(st))
    if st['adb'] == 'YES' and st['back_camera'] == 'YES':
        backs = [c for c in st['cameras'] if c['facing'] == 'back']
        pref = str(prefer_camera_id).split(':')[-1] if prefer_camera_id else None
        cam = next((c for c in backs if c['id'] == pref), backs[0])
        if cam['sizes'] and [width, height] not in cam['sizes']:
            ok = [f'{w}x{h}' for w, h in SIZES if [w, h] in cam['sizes']]
            raise SelectionError(f"phone camera {cam['id']} has no {width}x{height} mode; supported: {', '.join(ok)}")
        return dict(base, source='PHONE_SCRCPY', serial=st['adb_serial'], phone_camera_id=cam['id'],
                    camera_id=f"{st['adb_serial']}:{cam['id']}", camera_name=f"{st.get('model') or 'phone'} back camera {cam['id']}")
    what = 'PHONE SCRCPY' if request == 'scrcpy' else 'PHONE CAMERA'
    raise SelectionError(f'{what} not available (the Mac webcam is NOT used as a substitute; '
                         f'use --source mac to test it explicitly).\n' + phone_instructions(st))


def open_source(spec, **kw):
    """spec (from select_source) -> running source (read/info/close). kw go to the source constructor."""
    s, o = spec['source'], spec.get('orientation')
    if s in ('PHONE_UVC', 'MAC_WEBCAM'):
        return AvfoundationSource(spec['device'], s, spec['width'], spec['height'], spec['fps'], o,
                                  spec.get('camera_id'), **kw)
    if s == 'PHONE_SCRCPY':
        from .scrcpy import ScrcpyCameraSource
        return ScrcpyCameraSource(spec.get('serial'), spec.get('phone_camera_id'), 'back', spec['width'],
                                  spec['height'], spec['fps'], o, **kw)
    if s == 'FILE':
        return FileSource(spec['path'], o)
    if s == 'SYNTHETIC':
        return SyntheticSource(spec['width'], spec['height'], spec['fps'], o, **kw)
    raise ValueError(f'unknown source {s!r}')

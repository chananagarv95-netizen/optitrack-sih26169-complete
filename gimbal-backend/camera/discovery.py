"""macOS camera / USB / Android phone discovery. Every fact is reported separately; nothing is guessed silently.

Layers, each with its own error field:
  macOS version (sw_vers) · AVFoundation video devices (ffmpeg -list_devices; screen-capture devices excluded) ·
  SPCameraDataType cameras (name, unique id, model id - a UVC model id carries VendorID_x ProductID_y, which links a
  camera to a USB device) · USB devices (SPUSBHostDataType, fallback SPUSBDataType, then ioreg) · adb devices and
  their properties · the phone's cameras via `scrcpy --list-cameras` (only when adb is authorised).

Parsers are pure (text/JSON in, dicts out) so tests run them on canned outputs; `discover()` runs the commands,
each with a timeout, and records failures instead of raising.
"""
import json
import os
import re
import shutil
import subprocess
from pathlib import Path

# HEURISTIC: USB vendor ids of Android phone makers. A match means "probably an Android phone", nothing more
# (some of these vendors also make other USB devices, e.g. Lenovo/Asus/LG/Sony peripherals).
ANDROID_USB_VENDORS = {
    0x18d1: 'Google', 0x04e8: 'Samsung', 0x22d9: 'OPPO/realme/OnePlus', 0x2a70: 'OnePlus', 0x2717: 'Xiaomi',
    0x22b8: 'Motorola', 0x1004: 'LG', 0x0bb4: 'HTC', 0x12d1: 'Huawei', 0x0fce: 'Sony', 0x2d95: 'vivo',
    0x2b0e: 'Nothing', 0x17ef: 'Lenovo', 0x19d2: 'ZTE', 0x0b05: 'Asus',
}
SCREEN_RE = re.compile(r'capture screen|screen capture', re.I)


# ------------------------------------------------------------------ subprocess + tool lookup
def run(cmd, timeout=10.0, env=None):
    """Runs cmd; never raises. Returns {'rc', 'out', 'err', 'error'} (error = None, 'timeout' or the OSError text)."""
    try:
        p = subprocess.run(cmd, capture_output=True, text=True, timeout=timeout, env=env, stdin=subprocess.DEVNULL)
        return {'rc': p.returncode, 'out': p.stdout, 'err': p.stderr, 'error': None}
    except subprocess.TimeoutExpired as e:
        return {'rc': None, 'out': _s(e.stdout), 'err': _s(e.stderr), 'error': f'timeout after {timeout:g} s'}
    except OSError as e:
        return {'rc': None, 'out': '', 'err': '', 'error': str(e)}


def _s(b):
    return b.decode(errors='replace') if isinstance(b, bytes) else (b or '')


def find_tool(name):
    """ffmpeg / ffprobe / scrcpy / adb. adb is often not on PATH for subprocesses: check the SDK locations too."""
    cands = [os.environ.get(name.upper()), shutil.which(name)]
    if name == 'adb':
        for root in (os.environ.get('ANDROID_HOME'), os.environ.get('ANDROID_SDK_ROOT'),
                     str(Path.home() / 'Library/Android/sdk')):
            if root:
                cands.append(str(Path(root) / 'platform-tools' / 'adb'))
    cands.append(f'/opt/homebrew/bin/{name}')
    cands.append(f'/usr/local/bin/{name}')
    return next((c for c in cands if c and os.path.isfile(c) and os.access(c, os.X_OK)), None)


def find_scrcpy_server(scrcpy_path=None):
    """The scrcpy-server jar shipped with the installed scrcpy client (its version must match the client)."""
    cands = [os.environ.get('SCRCPY_SERVER_PATH'), '/opt/homebrew/share/scrcpy/scrcpy-server',
             '/usr/local/share/scrcpy/scrcpy-server']
    if scrcpy_path:
        cands.append(str(Path(os.path.realpath(scrcpy_path)).parents[1] / 'share/scrcpy/scrcpy-server'))
    return next((c for c in cands if c and os.path.isfile(c)), None)


def scrcpy_env(adb):
    env = dict(os.environ)
    if adb:
        env['ADB'] = adb                          # scrcpy uses $ADB, so it does not depend on PATH
    return env


# ------------------------------------------------------------------ pure parsers
def parse_sw_vers(text):
    kv = dict(re.findall(r'^(\w+):\s*(.+?)\s*$', text, re.M))
    return {'product': kv.get('ProductName'), 'version': kv.get('ProductVersion'), 'build': kv.get('BuildVersion')}


def parse_avfoundation_devices(text):
    """ffmpeg -f avfoundation -list_devices true -i "" stderr -> ([{'index','name'}], [screen devices])."""
    video = text.split('AVFoundation video devices:')[1] if 'AVFoundation video devices:' in text else ''
    video = video.split('AVFoundation audio devices:')[0]
    devs = [{'index': int(i), 'name': n.strip()} for i, n in re.findall(r'\[(\d+)\]\s+([^\r\n]+)', video)]
    return [d for d in devs if not SCREEN_RE.search(d['name'])], [d for d in devs if SCREEN_RE.search(d['name'])]


def _int_id(v):
    if v is None or v == '':
        return None
    if isinstance(v, int):
        return v
    v = str(v).strip().split()[0]
    return int(v, 16) if v.lower().startswith('0x') else int(v)


def parse_model_ids(model_id):
    """'UVC Camera VendorID_8921 ProductID_10085' (decimal, as macOS prints it; 0x.. hex also accepted)."""
    m = re.search(r'VendorID_(0x[0-9a-fA-F]+|\d+)\s+ProductID_(0x[0-9a-fA-F]+|\d+)', model_id or '')
    return (_int_id(m.group(1)), _int_id(m.group(2))) if m else (None, None)


def parse_sp_cameras(text):
    cams = []
    for c in json.loads(text or '{}').get('SPCameraDataType', []):
        vid, pid = parse_model_ids(c.get('spcamera_model-id'))
        cams.append({'name': c.get('_name'), 'unique_id': c.get('spcamera_unique-id'),
                     'model_id': c.get('spcamera_model-id'), 'vendor_id': vid, 'product_id': pid})
    return cams


def parse_sp_usb(text, key=None):
    """system_profiler -json SPUSBHostDataType (or SPUSBDataType) -> flat list of devices (buses skipped)."""
    data = json.loads(text or '{}')
    out = []

    def walk(items):
        for it in items:
            vid = it.get('USBDeviceKeyVendorID', it.get('vendor_id'))
            if vid is not None:
                out.append({'name': it.get('_name'),
                            'vendor_id': _int_id(vid),
                            'product_id': _int_id(it.get('USBDeviceKeyProductID', it.get('product_id'))),
                            'serial': it.get('USBDeviceKeySerialNumber', it.get('serial_num')),
                            'vendor_name': it.get('USBDeviceKeyVendorName', it.get('manufacturer')),
                            'speed': it.get('USBDeviceKeyLinkSpeed', it.get('device_speed')),
                            'location': it.get('USBKeyLocationID', it.get('location_id'))})
            walk(it.get('_items', []))
    for k in ([key] if key else data.keys()):
        walk(data.get(k, []))
    return out


def parse_ioreg_usb(text):
    """ioreg -p IOUSB -l -w0: one '+-o Name@loc <class IOUSBHostDevice ...>' block per device."""
    out, cur = [], None
    for line in text.splitlines():
        m = re.search(r'\+-o (.+?)@([0-9a-fA-F]+)\s+<class (\w+)', line)
        if m:
            cur = {'name': m.group(1), 'vendor_id': None, 'product_id': None, 'serial': None, 'vendor_name': None,
                   'speed': None, 'location': '0x' + m.group(2)} if m.group(3) in ('IOUSBHostDevice', 'IOUSBDevice') else None
            if cur:
                out.append(cur)
            continue
        m = re.search(r'"(idVendor|idProduct|USB Serial Number|USB Vendor Name|USB Product Name)" = (.+)$', line)
        if cur and m:
            k, v = m.group(1), m.group(2).strip().strip('"')
            if k == 'idVendor': cur['vendor_id'] = int(v)
            elif k == 'idProduct': cur['product_id'] = int(v)
            elif k == 'USB Serial Number': cur['serial'] = v
            elif k == 'USB Vendor Name': cur['vendor_name'] = v
            else: cur['name'] = v
    return [d for d in out if d['vendor_id'] is not None]


def parse_adb_devices(text):
    """adb devices -l -> [{'serial','state','props'}]; state: device | unauthorized | offline | no permissions | ..."""
    devs = []
    for line in text.splitlines():
        line = line.strip()
        if not line or line.startswith(('List of devices', '*', 'adb server', 'daemon')):
            continue
        m = re.match(r'(\S+)\s+(no permissions.*?|unauthorized|offline|device|recovery|sideload|bootloader|host|authorizing|connecting)(?:\s+(.*))?$', line)
        if not m:
            continue
        rest = m.group(3) or ''
        props = dict(re.findall(r'(\w+):(\S+)', rest))
        state = 'no permissions' if m.group(2).startswith('no permissions') else m.group(2)
        devs.append({'serial': m.group(1), 'state': state, 'props': props})
    return devs


def parse_scrcpy_cameras(text):
    """scrcpy --list-cameras / --list-camera-sizes output -> [{'id','facing','max_size','fps','sizes','high_speed'}]."""
    cams, cur, hs = [], None, False
    for line in text.splitlines():
        m = re.search(r'--camera-id=(\S+)\s+\((\w+),\s*(\d+)x(\d+)(?:,\s*fps=\{([^}]*)\})?', line)
        if m:
            cur = {'id': m.group(1), 'facing': m.group(2), 'max_size': [int(m.group(3)), int(m.group(4))],
                   'fps': [int(x) for x in re.findall(r'\d+', m.group(5) or '')], 'sizes': [], 'high_speed': []}
            cams.append(cur)
            hs = False
            continue
        if cur is None:
            continue
        if 'High speed capture' in line:
            hs = True
            continue
        m = re.match(r'\s*-\s*(\d+)x(\d+)', line)
        if m:
            (cur['high_speed'] if hs else cur['sizes']).append([int(m.group(1)), int(m.group(2))])
    return cams


def parse_scrcpy_version(text):
    m = re.search(r'scrcpy\s+(\d+(?:\.\d+)+)', text or '')
    return m.group(1) if m else None


# ------------------------------------------------------------------ pure linking / phone state
def android_vendor(vid):
    return ANDROID_USB_VENDORS.get(vid)


def merge_cameras(avf, sp):
    """AVFoundation index<->name joined with SPCameraDataType name<->unique id (same-name devices paired in order)."""
    pool = list(sp)
    out = []
    for d in avf:
        match = next((c for c in pool if c['name'] == d['name']), None)
        if match:
            pool.remove(match)
        m = match or {}
        out.append({'index': d['index'], 'name': d['name'], 'unique_id': m.get('unique_id'),
                    'model_id': m.get('model_id'), 'vendor_id': m.get('vendor_id'), 'product_id': m.get('product_id')})
    for c in pool:                                # listed by system_profiler but not by AVFoundation/ffmpeg
        out.append({'index': None, **{k: c[k] for k in ('name', 'unique_id', 'model_id', 'vendor_id', 'product_id')}})
    return out


def phone_camera_reason(cam, phone_usb):
    """Why a camera is the PHONE (or None). A Mac/built-in camera never matches."""
    if cam.get('vendor_id') is not None and android_vendor(cam['vendor_id']):
        return f"USB vendor 0x{cam['vendor_id']:04x} ({android_vendor(cam['vendor_id'])})"
    name = (cam.get('name') or '').lower()
    for u in phone_usb:
        for token in (u.get('name'), u.get('vendor_name')):
            if token and len(token) >= 3 and token.lower() in name:
                return f"name matches USB device '{token}'"
    if re.search(r'android|pixel|galaxy|realme|oneplus|xiaomi|redmi|oppo|vivo', name):
        return 'name looks like an Android phone'
    return None


def phone_state(usb, adb_devices, cameras, adb_found=True, scrcpy_cams=None, scrcpy_error=None, adb_info=None):
    """The four layers of the phone link, each separately: USB visible, ADB, UVC, BACK CAMERA."""
    phone_usb = [d for d in usb if android_vendor(d['vendor_id'])]
    st = {'usb_visible': bool(phone_usb), 'usb': phone_usb[0] if phone_usb else None, 'usb_all': phone_usb,
          'adb': 'NO', 'adb_detail': None if adb_found else 'adb not found', 'adb_serial': None,
          'model': None, 'android': None, 'sdk': None, 'usb_config': None, 'webcam_app': None,
          'uvc': False, 'uvc_camera': None, 'back_camera': 'UNKNOWN', 'back_camera_detail': 'needs ADB',
          'cameras': scrcpy_cams or []}
    serials = {d.get('serial') for d in phone_usb}
    order = {'device': 0, 'unauthorized': 1, 'no permissions': 2, 'offline': 3}
    devs = sorted(adb_devices, key=lambda d: (d['serial'] not in serials, order.get(d['state'], 9)))
    if devs:
        d = devs[0]
        st['adb_serial'] = d['serial']
        st['adb'] = {'device': 'YES', 'unauthorized': 'UNAUTHORIZED', 'offline': 'OFFLINE',
                     'no permissions': 'NO_PERMISSIONS'}.get(d['state'], d['state'].upper())
        st['model'] = d['props'].get('model')
    if adb_info:
        st.update({k: v for k, v in adb_info.items() if v})
    for c in cameras:
        reason = phone_camera_reason(c, phone_usb)
        if reason:
            st['uvc'], st['uvc_camera'] = True, dict(c, reason=reason)
            break
    if st['adb'] == 'YES':
        backs = [c for c in (scrcpy_cams or []) if c['facing'] == 'back']
        if scrcpy_error:
            st['back_camera'], st['back_camera_detail'] = 'UNKNOWN', f'scrcpy --list-cameras failed: {scrcpy_error}'
        elif backs:
            st['back_camera'] = 'YES'
            st['back_camera_detail'] = ', '.join(f"id {c['id']} {c['max_size'][0]}x{c['max_size'][1]}" for c in backs)
        else:
            st['back_camera'], st['back_camera_detail'] = 'NO', (
                'no back-facing camera listed by scrcpy' if scrcpy_cams else
                'scrcpy lists NO cameras: the phone camera app or USB Webcam mode is probably holding them')
    return st


# ------------------------------------------------------------------ live discovery
def adb_props(adb, serial, timeout=5.0):
    """model / Android version / SDK / USB mode / webcam support of one authorised device."""
    q = ('getprop ro.product.model; getprop ro.build.version.release; getprop ro.build.version.sdk; '
         'getprop sys.usb.state; pm list packages com.android.DeviceAsWebcam')
    r = run([adb, '-s', serial, 'shell', q], timeout)
    if r['error'] or r['rc'] != 0:
        return {'error': r['error'] or r['err'].strip()}
    lines = r['out'].replace('\r', '').split('\n') + [''] * 5
    return {'model': lines[0].strip(), 'android': lines[1].strip(), 'sdk': lines[2].strip(),
            'usb_config': lines[3].strip(), 'webcam_app': 'com.android.DeviceAsWebcam' in r['out']}


def discover(probe_phone_cameras=True, timeout=10.0):
    tools = {k: find_tool(k) for k in ('ffmpeg', 'adb', 'scrcpy')}
    rep = {'tools': tools, 'errors': []}
    r = run(['sw_vers'], timeout)
    rep['macos'] = dict(parse_sw_vers(r['out']), error=r['error'])

    avf, screens, avf_err = [], [], None
    if tools['ffmpeg']:
        r = run([tools['ffmpeg'], '-hide_banner', '-f', 'avfoundation', '-list_devices', 'true', '-i', ''], timeout)
        avf, screens = parse_avfoundation_devices(r['err'])
        avf_err = r['error'] or (None if 'AVFoundation video devices' in r['err'] else r['err'].strip()[-300:])
    else:
        avf_err = 'ffmpeg not found (brew install ffmpeg)'
    rep['avfoundation'] = {'devices': avf, 'excluded_screens': screens, 'error': avf_err}

    r = run(['system_profiler', '-json', 'SPCameraDataType'], timeout * 2)
    sp = _try(parse_sp_cameras, r['out'], rep['errors'], 'SPCameraDataType') if not r['error'] else []
    rep['sp_cameras'] = {'cameras': sp, 'error': r['error']}
    rep['cameras'] = merge_cameras(avf, sp)

    usb, usb_src = [], None
    for key in ('SPUSBHostDataType', 'SPUSBDataType'):
        r = run(['system_profiler', '-json', key], timeout * 2)
        usb = _try(lambda t: parse_sp_usb(t, key), r['out'], rep['errors'], key) if not r['error'] else []
        if usb:
            usb_src = key
            break
    if not usb:
        r = run(['ioreg', '-p', 'IOUSB', '-l', '-w0'], timeout)
        usb, usb_src = parse_ioreg_usb(r['out']), 'ioreg'
    rep['usb'] = {'devices': usb, 'source': usb_src}

    adb_devs, adb_info, adb_err = [], {}, None
    if tools['adb']:
        r = run([tools['adb'], 'devices', '-l'], timeout)
        adb_err = r['error'] or (r['err'].strip() if r['rc'] else None)
        adb_devs = parse_adb_devices(r['out'])
        for d in adb_devs:
            if d['state'] == 'device':
                d['info'] = adb_props(tools['adb'], d['serial'])
    rep['adb'] = {'path': tools['adb'], 'devices': adb_devs, 'error': adb_err}

    scrcpy_cams, scrcpy_err = [], None
    ver = parse_scrcpy_version(run([tools['scrcpy'], '--version'], timeout)['out']) if tools['scrcpy'] else None
    rep['scrcpy'] = {'path': tools['scrcpy'], 'version': ver, 'server': find_scrcpy_server(tools['scrcpy'])}
    st = phone_state(usb, adb_devs, rep['cameras'], bool(tools['adb']))
    if st['adb'] == 'YES':
        adb_info = next((d.get('info', {}) for d in adb_devs if d['serial'] == st['adb_serial']), {})
        if probe_phone_cameras:
            if not tools['scrcpy']:
                scrcpy_err = 'scrcpy not found (brew install scrcpy)'
            else:
                r = run([tools['scrcpy'], '-s', st['adb_serial'], '--list-camera-sizes'], 25.0, scrcpy_env(tools['adb']))
                scrcpy_cams = parse_scrcpy_cameras(r['out'] + r['err'])
                if not scrcpy_cams and 'List of cameras' not in r['out'] + r['err']:
                    scrcpy_err = r['error'] or (r['out'] + r['err']).strip()[-300:] or 'no output'
        else:
            scrcpy_err = 'not probed'
    rep['phone'] = phone_state(usb, adb_devs, rep['cameras'], bool(tools['adb']), scrcpy_cams, scrcpy_err,
                               {k: v for k, v in adb_info.items() if k != 'error'})
    return rep


def _try(fn, text, errors, what):
    try:
        return fn(text)
    except (ValueError, KeyError, TypeError) as e:
        errors.append(f'{what}: cannot parse ({e})')
        return []

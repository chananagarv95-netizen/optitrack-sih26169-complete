"""Discovery parsers and phone identification on canned outputs (real ones captured on the dev Mac + variants)."""
from pathlib import Path

from camera import discovery as d

FIX = Path(__file__).parent / 'fixtures' / 'camera'
txt = lambda name: (FIX / name).read_text()


def test_avfoundation_list_excludes_screens():
    cams, screens = d.parse_avfoundation_devices(txt('ffmpeg_list_devices.txt'))
    assert cams == [{'index': 0, 'name': 'FaceTime HD Camera'}]
    assert screens == [{'index': 1, 'name': 'Capture screen 0'}]
    cams, screens = d.parse_avfoundation_devices(txt('ffmpeg_list_devices_uvc_phone.txt'))
    assert [c['name'] for c in cams] == ['FaceTime HD Camera', 'realme P3 5G'] and screens[0]['index'] == 2
    assert d.parse_avfoundation_devices('garbage') == ([], [])


def test_sp_cameras_and_uvc_model_ids():
    cams = d.parse_sp_cameras(txt('sp_camera_facetime.json'))
    assert cams == [{'name': 'FaceTime HD Camera', 'unique_id': 'FDF90FEB-59E5-4FCF-AABD-DA03C4E19BFB',
                     'model_id': 'FaceTime HD Camera', 'vendor_id': None, 'product_id': None}]
    uvc = d.parse_sp_cameras(txt('sp_camera_uvc_phone.json'))[1]
    assert (uvc['vendor_id'], uvc['product_id']) == (0x22d9, 0x2764)
    assert d.parse_model_ids('UVC Camera VendorID_0x046d ProductID_0x085b') == (0x046d, 0x085b)
    assert d.parse_model_ids('FaceTime HD Camera') == (None, None)


def test_usb_host_json_ioreg_and_empty_fallback():
    usb = d.parse_sp_usb(txt('sp_usbhost_realme.json'))
    assert usb == [{'name': 'realme P3 5G', 'vendor_id': 0x22d9, 'product_id': 0x2769, 'serial': 'PHONE-SERIAL-REDACTED',
                    'vendor_name': 'realme', 'speed': '480 Mb/s', 'location': '0x00100000'}]
    assert d.parse_sp_usb(txt('sp_usb_empty.json')) == []      # SPUSBDataType is empty on macOS 26
    io = d.parse_ioreg_usb(txt('ioreg_usb_realme.txt'))
    assert [(x['name'], x['vendor_id'], x['product_id'], x['serial']) for x in io] == [('realme P3 5G', 8921, 10089, 'PHONE-SERIAL-REDACTED')]


def test_android_vendor_heuristic():
    for vid in (0x18d1, 0x04e8, 0x22d9, 0x2a70, 0x2717, 0x22b8, 0x1004, 0x0bb4, 0x12d1, 0x0fce, 0x2d95, 0x2b0e,
                0x17ef, 0x19d2, 0x0b05):
        assert d.android_vendor(vid)
    assert d.android_vendor(0x05ac) is None and d.android_vendor(0x046d) is None     # Apple, Logitech


def test_adb_device_states():
    assert d.parse_adb_devices(txt('adb_devices_none.txt')) == []
    dev = d.parse_adb_devices(txt('adb_devices_device.txt'))
    assert dev == [{'serial': 'PHONE-SERIAL-REDACTED', 'state': 'device', 'props': {'usb': '0-1', 'product': 'RMX5070IN',
                    'model': 'RMX5070', 'device': 'RE608EL1', 'transport_id': '3'}}]
    un = d.parse_adb_devices(txt('adb_devices_unauthorized.txt'))
    assert [(x['serial'], x['state']) for x in un] == [('PHONE-SERIAL-REDACTED', 'unauthorized')]
    mixed = d.parse_adb_devices(txt('adb_devices_mixed.txt'))
    assert [x['state'] for x in mixed] == ['offline', 'no permissions', 'device']


def test_scrcpy_camera_lists():
    cams = d.parse_scrcpy_cameras(txt('scrcpy_list_cameras.txt'))
    assert [(c['id'], c['facing'], c['max_size']) for c in cams] == [
        ('0', 'back', [4096, 3072]), ('1', 'front', [2304, 1728]), ('2', 'back', [1600, 1200]), ('3', 'back', [4096, 3072])]
    assert cams[0]['fps'] == [10, 15, 24, 30] and cams[0]['sizes'] == []
    sized = d.parse_scrcpy_cameras(txt('scrcpy_list_camera_sizes.txt'))
    assert [1280, 720] in sized[0]['sizes'] and [1920, 1080] in sized[0]['sizes'] and [640, 480] in sized[0]['sizes']
    assert [1920, 1080] not in sized[2]['sizes']                        # camera 2 tops out at 1600x1200
    assert sized[0]['high_speed'][0] == [1280, 720] and [1280, 720] not in sized[1]['high_speed']
    assert d.parse_scrcpy_version('scrcpy 4.1 <https://github.com/Genymobile/scrcpy>') == '4.1'


def _state(usb_fix, adb_fix, avf_fix, sp_fix, scrcpy_fix=None, **kw):
    usb = d.parse_sp_usb(txt(usb_fix)) if usb_fix else []
    cams = d.merge_cameras(d.parse_avfoundation_devices(txt(avf_fix))[0], d.parse_sp_cameras(txt(sp_fix)))
    sc = d.parse_scrcpy_cameras(txt(scrcpy_fix)) if scrcpy_fix else None
    return d.phone_state(usb, d.parse_adb_devices(txt(adb_fix)), cams, True, sc, **kw), cams


def test_merge_maps_index_name_unique_id():
    _, cams = _state(None, 'adb_devices_none.txt', 'ffmpeg_list_devices_uvc_phone.txt', 'sp_camera_uvc_phone.json')
    assert [(c['index'], c['name'], c['unique_id']) for c in cams] == [
        (0, 'FaceTime HD Camera', 'FDF90FEB-59E5-4FCF-AABD-DA03C4E19BFB'), (1, 'realme P3 5G', '0x1100000022d92764')]


def test_phone_states_layer_by_layer():
    st, _ = _state(None, 'adb_devices_none.txt', 'ffmpeg_list_devices.txt', 'sp_camera_facetime.json')
    assert (st['usb_visible'], st['adb'], st['uvc'], st['back_camera']) == (False, 'NO', False, 'UNKNOWN')
    st, _ = _state('sp_usbhost_realme.json', 'adb_devices_none.txt', 'ffmpeg_list_devices.txt', 'sp_camera_facetime.json')
    assert (st['usb_visible'], st['adb'], st['uvc']) == (True, 'NO', False)       # the situation before USB debugging
    assert st['usb']['name'] == 'realme P3 5G' and st['back_camera_detail'] == 'needs ADB'
    st, _ = _state('sp_usbhost_realme.json', 'adb_devices_unauthorized.txt', 'ffmpeg_list_devices.txt', 'sp_camera_facetime.json')
    assert st['adb'] == 'UNAUTHORIZED' and st['back_camera'] == 'UNKNOWN'
    st, _ = _state('sp_usbhost_realme.json', 'adb_devices_mixed.txt', 'ffmpeg_list_devices.txt',
                   'sp_camera_facetime.json', 'scrcpy_list_cameras.txt')
    assert st['adb'] == 'YES' and st['adb_serial'] == 'PHONE-SERIAL-REDACTED'                 # the USB-linked, authorised one
    assert st['back_camera'] == 'YES' and 'id 0 4096x3072' in st['back_camera_detail']
    st, _ = _state('sp_usbhost_realme.json', 'adb_devices_device.txt', 'ffmpeg_list_devices.txt',
                   'sp_camera_facetime.json', scrcpy_error='timeout')
    assert st['back_camera'] == 'UNKNOWN' and 'timeout' in st['back_camera_detail']


def test_uvc_phone_detected_facetime_never_phone():
    st, cams = _state('sp_usbhost_realme_webcam.json', 'adb_devices_none.txt', 'ffmpeg_list_devices_uvc_phone.txt',
                      'sp_camera_uvc_phone.json')
    assert st['uvc'] and st['uvc_camera']['name'] == 'realme P3 5G' and '0x22d9' in st['uvc_camera']['reason']
    assert d.phone_camera_reason(cams[0], st['usb_all']) is None                 # FaceTime is not the phone
    # a UVC camera named after the phone but without a model id is still linked by name
    nameonly = {'index': 1, 'name': 'realme P3 5G', 'vendor_id': None}
    assert 'name matches' in d.phone_camera_reason(nameonly, st['usb_all'])


def test_run_never_raises():
    assert d.run(['/nonexistent/tool'])['error']
    assert d.run(['sleep', '5'], timeout=0.2)['error'].startswith('timeout')

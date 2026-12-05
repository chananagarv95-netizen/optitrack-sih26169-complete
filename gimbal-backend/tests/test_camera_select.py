"""Source selection policy (UVC > scrcpy > actionable error, never the Mac webcam) and camera config."""
import json

import pytest

from camera import discovery as d
from camera.select import SelectionError, load_config, save_config, select_source, validate_config
from test_camera_discovery import txt


def disc(usb=None, adb='adb_devices_none.txt', avf='ffmpeg_list_devices.txt', sp='sp_camera_facetime.json',
         scrcpy=None):
    u = d.parse_sp_usb(txt(usb)) if usb else []
    cams = d.merge_cameras(d.parse_avfoundation_devices(txt(avf))[0], d.parse_sp_cameras(txt(sp)))
    sc = d.parse_scrcpy_cameras(txt(scrcpy)) if scrcpy else None
    return {'cameras': cams, 'phone': d.phone_state(u, d.parse_adb_devices(txt(adb)), cams, True, sc)}


NO_PHONE = dict()
USB_ONLY = dict(usb='sp_usbhost_realme.json')
UNAUTH = dict(usb='sp_usbhost_realme.json', adb='adb_devices_unauthorized.txt')
SCRCPY = dict(usb='sp_usbhost_realme.json', adb='adb_devices_device.txt', scrcpy='scrcpy_list_camera_sizes.txt')
UVC = dict(usb='sp_usbhost_realme_webcam.json', avf='ffmpeg_list_devices_uvc_phone.txt', sp='sp_camera_uvc_phone.json')
BOTH = dict(UVC, adb='adb_devices_device.txt', scrcpy='scrcpy_list_camera_sizes.txt')


def test_phone_prefers_uvc_then_scrcpy():
    s = select_source('phone', disc(**BOTH))
    assert s['source'] == 'PHONE_UVC' and s['device'] == 'realme P3 5G' and s['camera_id'] == '0x1100000022d92764'
    s = select_source('phone', disc(**SCRCPY))
    assert s['source'] == 'PHONE_SCRCPY' and s['serial'] == 'PHONE-SERIAL-REDACTED' and s['phone_camera_id'] == '0'
    assert s['camera_id'] == 'PHONE-SERIAL-REDACTED:0'
    assert select_source('scrcpy', disc(**BOTH))['source'] == 'PHONE_SCRCPY'
    assert select_source('uvc', disc(**BOTH))['source'] == 'PHONE_UVC'


@pytest.mark.parametrize('case,layer', [(NO_PHONE, 'USB: no Android phone'), (USB_ONLY, 'ADB: no adb device'),
                                        (UNAUTH, 'UNAUTHORIZED')])
def test_phone_never_falls_back_to_mac_webcam(case, layer):
    with pytest.raises(SelectionError) as e:
        select_source('phone', disc(**case))
    msg = str(e.value)
    assert layer in msg and 'NOT used as a substitute' in msg and 'UVC:' in msg


def test_explicit_uvc_request_fails_without_uvc():
    with pytest.raises(SelectionError, match='PHONE UVC not available'):
        select_source('uvc', disc(**SCRCPY))


def test_mac_only_when_asked_and_never_the_phone():
    s = select_source('mac', disc(**BOTH))
    assert s['source'] == 'MAC_WEBCAM' and s['device'] == 'FaceTime HD Camera'
    assert s['camera_id'] == 'FDF90FEB-59E5-4FCF-AABD-DA03C4E19BFB'
    only_phone = disc(**BOTH)
    only_phone['cameras'] = [c for c in only_phone['cameras'] if c['name'] != 'FaceTime HD Camera']
    with pytest.raises(SelectionError, match='no Mac camera'):
        select_source('mac', only_phone)


def test_scrcpy_size_checked_against_camera_modes():
    s = select_source('phone', disc(**SCRCPY), 1920, 1080)
    assert (s['width'], s['height']) == (1920, 1080)
    with pytest.raises(SelectionError, match='no 1920x1080 mode'):
        select_source('phone', disc(**SCRCPY), 1920, 1080, prefer_camera_id='PHONE-SERIAL-REDACTED:2')


def test_file_and_synthetic(tmp_path):
    with pytest.raises(SelectionError):
        select_source('file', {}, path=None)
    f = tmp_path / 'v.mkv'
    f.write_bytes(b'x')
    assert select_source('file', None, path=f)['source'] == 'FILE'
    assert select_source('synthetic')['source'] == 'SYNTHETIC'


def test_config_round_trip_and_validation(tmp_path):
    p = tmp_path / 'camera_source.json'
    assert load_config(p)['source'] == 'phone' and load_config(p)['width'] == 1280       # defaults, no 4K
    c = save_config({'source': 'scrcpy', 'camera_id': 'PHONE-SERIAL-REDACTED:0', 'width': 640, 'height': 480, 'fps': 24,
                     'orientation': {'rotation': 270, 'flip_h': True}}, p)
    assert load_config(p) == c and json.loads(p.read_text())['orientation'] == {'rotation': 270, 'flip_h': True, 'flip_v': False}
    for bad in ({'width': 3840, 'height': 2160}, {'source': 'webcam'}, {'orientation': {'rotation': 45}},
                {'orientation': {'flip_h': 'yes'}}, {'fps': 0}, {'colour': 'x'}):
        with pytest.raises(ValueError):
            validate_config(bad)


def test_repo_config_file_is_valid():
    from camera.select import CONFIG_PATH
    assert load_config(CONFIG_PATH)['source'] == 'phone'

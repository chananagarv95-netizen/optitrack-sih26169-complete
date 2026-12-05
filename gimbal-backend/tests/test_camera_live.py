"""Opt-in hardware tests (skipped by default):
  OPTITRACK_LIVE_CAMERA=1  the Mac's own camera through AVFoundation (MAC_WEBCAM)
  OPTITRACK_LIVE_PHONE=1   the USB phone: PHONE_UVC if in webcam mode, else PHONE_SCRCPY (needs adb authorised)
"""
import os
import time

import pytest

from camera import discover, open_source, select_source

live_cam = pytest.mark.skipif(os.environ.get('OPTITRACK_LIVE_CAMERA') != '1', reason='set OPTITRACK_LIVE_CAMERA=1')
live_phone = pytest.mark.skipif(os.environ.get('OPTITRACK_LIVE_PHONE') != '1', reason='set OPTITRACK_LIVE_PHONE=1')


def _run(spec, seconds=3.0):
    src = open_source(spec)
    pk, t0 = [], time.monotonic()
    while time.monotonic() - t0 < seconds:
        p = src.read(1.0)
        if p:
            pk.append(p)
    info = src.info()
    src.close()
    assert len(pk) > 10, info
    assert all(b.frame_id > a.frame_id and b.timestamp > a.timestamp for a, b in zip(pk, pk[1:]))
    assert all((p.width, p.height) == (spec['width'], spec['height']) and p.image.shape == (p.height, p.width, 3) for p in pk)
    assert info['measured_fps'] > 10 and info['connected']
    return pk, info


@live_cam
def test_live_mac_webcam():
    pk, info = _run(select_source('mac', width=1280, height=720, fps=30))
    assert pk[0].source == 'MAC_WEBCAM' and pk[0].label == 'MAC WEBCAM'
    assert info['pts_clock'] == 'host-monotonic'                         # AVFoundation pts == time.monotonic()
    assert 10 < info['capture_to_host_ms']['median'] < 500


@live_phone
def test_live_phone_back_camera():
    d = discover()
    spec = select_source('phone', d, 1280, 720, 30)
    pk, info = _run(spec, 5.0)
    assert pk[0].source in ('PHONE_UVC', 'PHONE_SCRCPY') and pk[0].label == 'PHONE CAMERA'
    assert pk[0].image.std() > 1.0                                      # a real image, not a blank feed
    if pk[0].source == 'PHONE_SCRCPY':
        assert info['pts_clock'] in ('device-monotonic', 'device-boottime')
        assert 0 < info['capture_to_host_ms']['median'] < 1000

"""FramePacket contract, orientation, latest-frame policy, file/synthetic/AVFoundation sources and the scrcpy
stream path - all without hardware (a fake ffmpeg stands in for AVFoundation; libx264 makes a synthetic stream)."""
import dataclasses
import os
import re
import struct
import subprocess
import sys
import time
from pathlib import Path

import numpy as np
import pytest

from camera.discovery import find_tool
from camera.packet import FramePacket, apply_orientation, label, validate_orientation
from camera.scrcpy import AUD, ScrcpyCameraSource, iter_packets, offset_window, parse_header, read_preamble
from camera.sources import AvfoundationSource, CameraError, FileSource, SyntheticSource

FIX = Path(__file__).parent / 'fixtures' / 'camera'
FFMPEG = find_tool('ffmpeg')
needs_ffmpeg = pytest.mark.skipif(not FFMPEG, reason='ffmpeg not installed')


# ------------------------------------------------------------------ contract
def test_packet_fields_and_labels():
    names = [f.name for f in dataclasses.fields(FramePacket)]
    assert names == ['frame_id', 'timestamp', 'capture_timestamp', 'host_receive_timestamp', 'source', 'camera_id',
                     'width', 'height', 'pixel_format', 'image', 'orientation', 'device_pts']
    assert label('PHONE_UVC') == label('PHONE_SCRCPY') == 'PHONE CAMERA'
    assert label('MAC_WEBCAM') == 'MAC WEBCAM' and 'PHONE' not in label('MAC_WEBCAM')
    assert label('FILE') == 'RECORDED VIDEO' and label('SYNTHETIC') == 'SIMULATION'
    s = SyntheticSource(64, 48, 200, max_frames=3)
    p = s.read(1)
    s.close()
    assert p.label == 'SIMULATION' and p.pixel_format == 'bgr24' and p.image.dtype == np.uint8
    with pytest.raises(dataclasses.FrozenInstanceError):
        p.frame_id = 5


def test_orientation_math():
    img = np.arange(2 * 3 * 3, dtype=np.uint8).reshape(2, 3, 3)          # H=2, W=3
    o = lambda **k: validate_orientation(k)
    assert np.array_equal(apply_orientation(img, o(rotation=90)), np.rot90(img, -1))    # clockwise
    assert np.array_equal(apply_orientation(img, o(rotation=180)), img[::-1, ::-1])
    assert np.array_equal(apply_orientation(img, o(rotation=270)), np.rot90(img, 1))
    assert np.array_equal(apply_orientation(img, o(flip_h=True)), img[:, ::-1])
    assert np.array_equal(apply_orientation(img, o(flip_v=True)), img[::-1])
    assert np.array_equal(apply_orientation(img, o(rotation=90, flip_h=True)), np.rot90(img, -1)[:, ::-1])
    assert apply_orientation(img, o()) is img
    for bad in ({'rotation': 45}, {'flip_h': 1}, {'mirror': True}):
        with pytest.raises(ValueError):
            validate_orientation(bad)


def test_orientation_applied_once_in_source():
    s = SyntheticSource(64, 48, 200, orientation={'rotation': 90, 'flip_v': True}, max_frames=2)
    p = s.read(1)
    s.close()
    assert (p.width, p.height) == (48, 64) and p.image.shape == (64, 48, 3)
    ref = apply_orientation(s.render(p.frame_id), validate_orientation({'rotation': 90, 'flip_v': True}))
    assert np.array_equal(p.image, ref)
    assert s.info()['actual'] == {'width': 48, 'height': 64, 'fps': 200}


def test_timestamps_monotonic_and_ids_increase():
    s = SyntheticSource(64, 48, 300, max_frames=60)
    pk = []
    while (p := s.read(1)) is not None:
        pk.append(p)
    s.close()
    assert len(pk) >= 2
    for a, b in zip(pk, pk[1:]):
        assert b.frame_id > a.frame_id and b.timestamp > a.timestamp
        assert b.host_receive_timestamp >= a.host_receive_timestamp
    assert all(p.timestamp == p.capture_timestamp <= p.host_receive_timestamp + 1e-3 for p in pk)
    assert s.info()['non_monotonic_timestamps'] == 0


def test_slow_consumer_gets_newest_frame_and_drops_are_counted():
    s = SyntheticSource(64, 48, 250)
    got = []
    t0 = time.monotonic()
    while time.monotonic() - t0 < 0.6:
        p = s.read(1)
        got.append((p, time.monotonic()))
        time.sleep(0.05)                                                   # consumer 12x slower than the camera
    i = s.info()
    s.close()
    ids = [p.frame_id for p, _ in got]
    assert all(b > a + 1 for a, b in zip(ids, ids[1:]))                   # gaps: the backlog was skipped
    assert i['dropped'] > 3 * len(got)
    assert i['frames'] == i['delivered'] + i['dropped'] + i['queue_depth']
    ages = [t - p.host_receive_timestamp for p, t in got[1:]]
    assert max(ages) < 0.03                                                # never a stale frame (> 7 periods old)


# ------------------------------------------------------------------ AVFoundation path with a fake ffmpeg
def fake_ffmpeg(tmp_path, **env):
    w = tmp_path / 'ffmpeg'
    exports = ''.join(f'export {k}={v}\n' for k, v in env.items())
    w.write_text(f'#!/bin/sh\n{exports}exec "{sys.executable}" "{FIX / "fake_ffmpeg_avf.py"}" "$@"\n')
    w.chmod(0o755)
    return str(w)


def test_avfoundation_pairs_showinfo_pts_with_frames(tmp_path):
    s = AvfoundationSource('FaceTime HD Camera', 'MAC_WEBCAM', 64, 48, 30, {'rotation': 270},
                           camera_id='FDF90FEB', ffmpeg=fake_ffmpeg(tmp_path, FAKE_FRAMES=30, FAKE_FPS=60))
    pk = []
    while (p := s.read(2)) is not None:
        pk.append(p)
    i = s.info()
    s.close()
    assert len(pk) > 5 and i['last_error'] is None, i
    for p in pk:
        assert p.source == 'MAC_WEBCAM' and p.label == 'MAC WEBCAM' and p.camera_id == 'FDF90FEB'
        assert (p.width, p.height) == (48, 64)                            # rotated inside the source
        assert int(p.image[0, 0, 0]) == p.frame_id % 251                  # frame n paired with timestamp n
        assert p.capture_timestamp == p.device_pts == p.timestamp
        assert 0.035 < p.host_receive_timestamp - p.capture_timestamp < 1.0
    assert i['pts_clock'] == 'host-monotonic' and i['capture_to_host_ms']['min'] >= 35


def test_avfoundation_permission_and_mode_errors(tmp_path):
    with pytest.raises(CameraError, match='Privacy & Security > Camera'):
        AvfoundationSource('X', 'MAC_WEBCAM', 64, 48, 30, ffmpeg=fake_ffmpeg(tmp_path, FAKE_MODE='denied'),
                           startup_timeout=5)
    with pytest.raises(CameraError, match=r'not supported\. Supported modes: 640x480@'):
        AvfoundationSource('X', 'PHONE_UVC', 1920, 1080, 30, ffmpeg=fake_ffmpeg(tmp_path, FAKE_MODE='unsupported'),
                           startup_timeout=5)
    with pytest.raises(ValueError):
        AvfoundationSource('X', 'PHONE_SCRCPY', 64, 48, 30)


# ------------------------------------------------------------------ record -> FILE replay (lossless)
@needs_ffmpeg
def test_record_then_replay_is_lossless(tmp_path):
    import json
    import camera_diagnostic
    out = tmp_path / 'syn.mkv'
    spec = {'source': 'SYNTHETIC', 'width': 64, 'height': 48, 'fps': 100, 'orientation': None}
    r = camera_diagnostic.run_source(spec, 0.4, False, out)
    side = json.loads(Path(str(out) + '.timestamps.json').read_text())
    assert r['recorded']['ffmpeg_rc'] == 0 and side['source'] == 'SYNTHETIC' and side['label'] == 'SIMULATION'
    ids = [f['frame_id'] for f in side['frames']]
    ref = SyntheticSource(64, 48, 100, max_frames=0)
    f = FileSource(out)
    n = 0
    while (p := f.read()) is not None:
        assert p.source == 'FILE' and p.capture_timestamp is None and p.label == 'RECORDED VIDEO'
        assert np.array_equal(p.image, ref.render(ids[n])), n
        n += 1
    f.close()
    ref.close()
    assert n == len(ids) > 10


# ------------------------------------------------------------------ scrcpy protocol
def media(pts_us, data, config=False, key=False):
    first = (1 << 62) if config else (pts_us | ((1 << 61) if key else 0))
    return struct.pack('>QI', first, len(data)) + data


def session(w, h):
    return struct.pack('>III', 0x80000000, w, h)


def preamble(name=b'RMX5070', codec=0x68323634):
    return b'\0' + name.ljust(64, b'\0') + struct.pack('>I', codec)


def test_scrcpy_headers():
    assert parse_header(session(1280, 720)) == {'type': 'session', 'width': 1280, 'height': 720, 'client_resized': False}
    assert parse_header(struct.pack('>III', 0x80000001, 8, 6))['client_resized']
    h = parse_header(media(89934666422, b'xx', key=True)[:12])
    assert h == {'type': 'media', 'config': False, 'key_frame': True, 'pts_us': 89934666422, 'size': 2}
    h = parse_header(media(0, b'abc', config=True)[:12])
    assert h['config'] and h['pts_us'] is None and h['size'] == 3
    with pytest.raises(ValueError):
        parse_header(b'short')


def reader(b):
    import io
    f = io.BytesIO(b)
    return lambda n: (lambda d: d if len(d) == n else None)(f.read(n))


def test_scrcpy_preamble_and_packet_stream():
    rx = reader(preamble() + session(64, 48) + media(0, b'SPS', config=True) + media(100, b'IDR', key=True)
                + media(33433, b'P') + b'\0\0')                     # truncated trailing header = EOF
    assert read_preamble(rx) == ('RMX5070', 'h264')
    pk = list(iter_packets(rx))
    assert [p['type'] for p in pk] == ['session', 'media', 'media', 'media']
    assert [(p.get('pts_us'), p.get('data')) for p in pk[1:]] == [(None, b'SPS'), (100, b'IDR'), (33433, b'P')]
    for code, msg in ((0, 'disabled'), (1, 'configuration error')):
        with pytest.raises(CameraError, match=msg):
            read_preamble(reader(preamble(codec=code)))


def test_clock_offset_window():
    # device clock = host + 1000.0123 s, /proc/uptime floored to 10 ms, 4 ms round trips at varied phases
    samples = []
    for k in range(60):
        t0 = 5.0 + k * 0.0137
        u = np.floor((t0 + 0.002 + 1000.0123) * 100) / 100
        samples.append((t0, t0 + 0.004, u))
    lo, hi = offset_window(samples)
    assert lo <= 1000.0123 <= hi and hi - lo < 0.006
    assert offset_window([(0, 1, 10.0), (0, 1, 20.0)]) is None             # inconsistent samples
    assert offset_window([]) is None


def x264_access_units(n, w=64, h=48):
    """n frames of brightness 20+8k encoded by libx264 (AUD per frame), split into access units without AUDs."""
    frames = b''.join(bytes([20 + 8 * k]) * (w * h * 3) for k in range(n))
    r = subprocess.run([FFMPEG, '-hide_banner', '-loglevel', 'error', '-f', 'rawvideo', '-pix_fmt', 'bgr24',
                        '-video_size', f'{w}x{h}', '-framerate', '30', '-i', 'pipe:0', '-c:v', 'libx264',
                        '-preset', 'ultrafast', '-tune', 'zerolatency', '-bf', '0', '-x264-params', 'aud=1',
                        '-f', 'h264', 'pipe:1'], input=frames, capture_output=True, timeout=30)
    if r.returncode:
        pytest.skip(f'libx264 unavailable: {r.stderr[-200:]}')
    b = r.stdout
    starts = [m.end() for m in re.finditer(b'\x00\x00\x01', b)]
    aus = []
    for i, st in enumerate(starts):
        nal = b[st:starts[i + 1] - 3 if i + 1 < len(starts) else len(b)].rstrip(b'\x00')
        if nal[0] & 0x1f == 9:                                            # AUD: a new access unit starts
            aus.append([])
        elif aus:
            aus[-1].append(b'\x00\x00\x00\x01' + nal)
    return [b''.join(a) for a in aus if a]


@needs_ffmpeg
def test_scrcpy_stream_decodes_each_frame_without_waiting_for_the_next():
    aus = x264_access_units(8)
    assert len(aus) == 8
    r, w = os.pipe()
    wf = os.fdopen(w, 'wb', buffering=0)
    wf.write(preamble() + session(64, 48))
    base = 89_934_666_422
    wf.write(media(base, aus[0], key=True))
    src = ScrcpyCameraSource.from_stream(os.fdopen(r, 'rb', buffering=0), FFMPEG, 30)
    got = [src.read(2)]
    for k in range(1, 8):
        wf.write(media(base + k * 33_333, aus[k]))                     # one packet, then its frame must come out
        got.append(src.read(2))
    wf.close()
    info = src.info()
    src.close()
    assert all(got), f'a frame waited for the next packet: {[g is not None for g in got]}'
    for k, p in enumerate(got):
        assert p.frame_id == k and p.source == 'PHONE_SCRCPY' and p.label == 'PHONE CAMERA'
        assert p.device_pts == pytest.approx((base + k * 33_333) / 1e6)
        assert abs(float(p.image.mean()) - (20 + 8 * k)) < 4            # frame k paired with packet k
        assert p.capture_timestamp is None                             # no clock mapping in this test
    assert info['decode_ms']['n'] == 8 and info['dropped'] == 0
    assert AUD == b'\x00\x00\x00\x01\x09\xf0'

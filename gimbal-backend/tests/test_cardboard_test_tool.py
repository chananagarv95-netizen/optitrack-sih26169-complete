"""cardboard_test.py without hardware: the fake board from test_cardboard_actuator plus a fake camera whose image
moves with the board's servo angles. Motion checks must come from the IMAGE: a reversed axis or a camera that never
moves must FAIL even though every firmware reply says OK."""
import cv2
import numpy as np
import pytest

import config
import cardboard_test as ct
from test_cardboard_actuator import FakeBoard

rng = np.random.default_rng(1)
TEXTURE = cv2.GaussianBlur(rng.integers(0, 255, (720, 1280, 3), dtype=np.uint8), (0, 0), 3)


class Pkt:
    def __init__(self, image):
        self.image = image


class FakeCam:
    """+pan (camera right) -> scene LEFT; +tilt (camera up) -> scene DOWN; k px per degree. pan_sign=-1 = reversed."""
    def __init__(self, board, k=12.0, pan_sign=1, frozen=False):
        self.b, self.k, self.ps, self.frozen = board, k, pan_sign, frozen

    def read(self, timeout=1.0):
        # camera angle from the servo degrees, like the real cardboard rig: pan servo > 90 turns it LEFT (MEASURED, hence
        # serial.cardboard.pan_sign = -1), tilt servo > 90 turns it UP
        pan, tilt = (0, 0) if self.frozen else (-(self.b.p - 90), self.b.t - 90)
        return Pkt(np.roll(TEXTURE, (round(self.k * tilt), round(-self.ps * self.k * pan)), axis=(0, 1)))

    def info(self):
        return {'source': 'FAKE', 'measured_fps': 30.0}


def go(tmp_path, **cam):
    b = FakeBoard()
    ok, rep = ct.run('/dev/fake', config.load(use_calibration=False), FakeCam(b, **cam), tmp_path, transport=b,
                     settle=0.01, hold_wait=0.05)
    return ok, {r['check']: r for r in rep['checks']}, b


def test_correct_rig_passes_with_camera_measured_scale(tmp_path):
    ok, r, b = go(tmp_path)
    assert ok, r
    assert r['PAN DIR']['status'] == r['TILT DIR']['status'] == 'PASS'
    assert r['PAN DIR']['px_per_deg'] == pytest.approx(12, abs=1) and r['TILT 1-DEG']['px'] == pytest.approx(12, abs=1.5)
    assert r['HOLD']['status'] == r['STOP']['status'] == 'PASS'
    assert r['SLEW + USB']['status'] == 'WARN', 'no macOS USB session for a fake port: not measured, never PASS'
    assert b.sent[-1] == 'STOP' and (b.p, b.t) == (90, 90), 'ends at centre, holding'
    assert (tmp_path / 'report.json').exists() and ' > BOTH ' in (tmp_path / 'wire.log').read_text()


def test_reversed_axis_fails(tmp_path):
    ok, r, _ = go(tmp_path, pan_sign=-1)
    assert not ok and r['PAN DIR']['status'] == 'FAIL' and 'REVERSED' in r['PAN DIR']['detail']
    assert r['TILT DIR']['status'] == 'PASS'


def test_frozen_camera_fails_although_the_firmware_acknowledges(tmp_path):
    ok, r, _ = go(tmp_path, frozen=True)
    assert not ok and r['TILT DIR']['status'] == r['PAN DIR']['status'] == 'FAIL'
    assert 'NO IMAGE MOTION' in r['TILT DIR']['detail']

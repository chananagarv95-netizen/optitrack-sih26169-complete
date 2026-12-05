"""Detector + centroid + false-candidate rejection on synthetic frames with known truth."""
import cv2
import numpy as np
import pytest

import config
from vision.detector import LaserDetector

CFG = config.load(use_calibration=False)['detector']


def frame(w=640, h=360, seed=0):
    rng = np.random.default_rng(seed)
    img = np.full((h, w, 3), 110, np.int16) + rng.normal(0, 3, (h, w, 3))
    return img


def laser(img, x, y, r=4, colour='green', streak_to=None, halo=170):
    h, w = img.shape[:2]
    halo_m = np.zeros((h, w), np.float32)
    core = np.zeros((h, w), np.uint8)
    a = (int(round(x)), int(round(y)))
    b = a if streak_to is None else (int(round(streak_to[0])), int(round(streak_to[1])))
    cv2.line(core, a, b, 255, 2 * r + 1)
    cv2.line(halo_m, a, b, 1.0, 6 * r)
    halo_m = cv2.GaussianBlur(halo_m, (0, 0), 7)
    ch = {'green': 1, 'red': 2}[colour]
    img[..., ch] += (halo_m * halo).astype(np.int16)
    for k in (0, 1, 2):
        if k != ch:
            img[..., k] -= (halo_m * 30).astype(np.int16)
    out = np.clip(img, 0, 255).astype(np.uint8)
    out[core > 0] = (245, 255, 238) if colour == 'green' else (238, 245, 255)
    return out, core


def truth_centroid(core):
    ys, xs = np.nonzero(core)
    return xs.mean(), ys.mean()


@pytest.mark.parametrize('x,y', [(320.0, 180.0), (101.3, 57.8), (600.6, 300.2), (12.0, 340.0)])
def test_centroid_is_saturated_core_centroid(x, y):
    img, core = laser(frame(), x, y)
    d, _ = LaserDetector(CFG).detect(img)
    tx, ty = truth_centroid(core)
    assert d is not None and d.saturated
    assert abs(d.x - tx) < 0.05 and abs(d.y - ty) < 0.05          # exactly the definition, not the halo peak
    assert d.confidence >= CFG['min_confidence']


def test_motion_streak_centre_is_mid_exposure():
    img, core = laser(frame(), 200, 150, streak_to=(260, 170))
    d, _ = LaserDetector(CFG).detect(img)
    assert d is not None and abs(d.x - 230) < 1.0 and abs(d.y - 160) < 1.0


def test_red_laser_configurable():
    img, core = laser(frame(), 300, 100, colour='red')
    d, _ = LaserDetector({**CFG, 'colour': 'red'}).detect(img)
    tx, ty = truth_centroid(core)
    assert d is not None and abs(d.x - tx) < 0.05 and abs(d.y - ty) < 0.05


def test_noise_only_frame_gives_no_detection():
    img = np.clip(frame(seed=3), 0, 255).astype(np.uint8)
    assert LaserDetector(CFG).detect(img)[0] is None


def test_white_lamp_and_green_object_are_rejected():
    img = frame()
    cv2.circle(img, (100, 100), 9, (255, 255, 255), -1)             # clipped white lamp, no colour halo
    cv2.circle(img, (500, 250), 14, (40, 170, 40), -1)              # green object, never clipped
    img = np.clip(img, 0, 255).astype(np.uint8)
    d, cands = LaserDetector(CFG).detect(img)
    assert d is None
    assert any(c.rejected == 'no_colour_halo' for c in cands)


def test_laser_wins_over_lamp_and_glints():
    img = frame()
    cv2.circle(img, (100, 100), 9, (255, 255, 255), -1)
    for p in [(50, 300), (400, 40), (610, 20)]:
        cv2.circle(img, p, 1, (255, 255, 255), -1)
    img, core = laser(img, 450, 220)
    d, _ = LaserDetector(CFG).detect(img)
    tx, ty = truth_centroid(core)
    assert d is not None and abs(d.x - tx) < 0.1 and abs(d.y - ty) < 0.1


def test_faint_unsaturated_spot_uses_fallback():
    img = frame()
    blob = np.zeros(img.shape[:2], np.float32)
    cv2.circle(blob, (300, 200), 6, 1.0, -1)
    blob = cv2.GaussianBlur(blob, (0, 0), 3)
    img[..., 1] += (blob * 120).astype(np.int16)
    img = np.clip(img, 0, 255).astype(np.uint8)
    d, _ = LaserDetector(CFG).detect(img)
    assert d is not None and not d.saturated and abs(d.x - 300) < 1.0 and abs(d.y - 200) < 1.0


def test_roi_restricts_search_and_reports_full_frame_coordinates():
    img, core = laser(frame(), 500, 300)
    det = LaserDetector(CFG)
    tx, ty = truth_centroid(core)
    d, _ = det.detect(img, prior=(490, 295), roi_radius=60)
    assert d is not None and abs(d.x - tx) < 0.05 and abs(d.y - ty) < 0.05
    assert det.detect(img, prior=(100, 100), roi_radius=60)[0] is None


def test_speckle_satellites_inside_a_halo_are_suppressed():
    img, core = laser(frame(), 300, 180, r=10)
    for p in [(322, 170), (285, 205)]:                              # small clipped speckles within the halo
        cv2.circle(img, p, 1, (245, 255, 238), -1)
    d, cands = LaserDetector(CFG).detect(img)
    tx, ty = truth_centroid(core)
    assert d is not None and abs(d.x - tx) < 0.5 and abs(d.y - ty) < 0.5
    assert sum(c.rejected == 'satellite' for c in cands) >= 1
    assert [c for c in cands if not c.rejected] == [c for c in cands if c.area == max(k.area for k in cands)]

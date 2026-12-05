"""cardboard_calibrate.py maths without hardware: the hysteresis fit recovers gain + backlash; the robust image shift."""
import cv2
import numpy as np
import pytest

from cardboard_calibrate import TILT_PATH, fit, robust_dx


def test_fit_recovers_gain_and_backlash_from_both_approach_directions():
    s = np.array(TILT_PATH, float)
    dirs = np.array([1] + [1 if b > a else -1 for a, b in zip(TILT_PATH, TILT_PATH[1:])], float)
    real = 0.876 * (s - 90 - dirs * 2.1 / 2) + 0.3            # gears lag the command by b/2 in the approach direction
    g, b, _, _, rms = fit(s, real, dirs)
    assert g == pytest.approx(0.876) and b == pytest.approx(2.1) and rms < 1e-9


def test_robust_dx_reads_a_known_shift():
    rng = np.random.default_rng(3)
    img = cv2.GaussianBlur(rng.integers(0, 255, (720, 1280, 3), dtype=np.uint8), (0, 0), 3)
    assert robust_dx(img, np.roll(img, -57, axis=1)) == pytest.approx(-57, abs=1.5)

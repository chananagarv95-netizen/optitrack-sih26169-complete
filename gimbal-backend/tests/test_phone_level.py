"""phone_level.py: parsing a real `dumpsys sensorservice` block (realme P3, 2026-09-30) and the angle maths."""
import pytest

from phone_level import angles, parse

DUMP = """icm4x6xa Accelerometer Non-wakeup: last 50 events
	 1 (ts=177629.419124581, wall=04:04:52.428) 4.96, -1.28, -8.59, 
	 2 (ts=177629.429192133, wall=04:04:52.428) 4.43, -1.28, -8.67, 
	 3 (ts=177629.439259633, wall=04:04:53.101) 4.30, -0.66, -8.61, 

icm4x6xa Gyroscope Non-wakeup: last 50 events
	 1 (ts=177629.4, wall=04:04:53.200) 9.0, 9.0, 9.0, 
"""


def test_parse_uses_only_the_accelerometer_block_and_freshness():
    x, y, z, n = parse(DUMP)
    assert n == 3 and x == pytest.approx((4.96 + 4.43 + 4.30) / 3) and z == pytest.approx((-8.59 - 8.67 - 8.61) / 3)
    assert parse(DUMP, since='04:04:53')[3] == 1
    with pytest.raises(RuntimeError):
        parse(DUMP, since='04:05:00')                   # stale buffer = no live accelerometer: say so, never guess


def test_angles():
    assert angles(9.81, 0, 0) == pytest.approx((0, 0))            # upright landscape: camera horizontal
    assert angles(0, 0, -9.81)[0] == pytest.approx(90)            # screen facing down: back camera looks straight up
    assert angles(-9.81, 0, 0)[0] == pytest.approx(0)             # the other landscape: still level
    el, _ = angles(4.71, -0.76, -8.55)                            # the cardboard rig at tilt servo 90 (measured)
    assert el == pytest.approx(60.6, abs=0.3)

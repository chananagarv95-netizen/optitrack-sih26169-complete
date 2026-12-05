"""Camera and servo calibration model.

Angles are LOGICAL gimbal degrees relative to the calibrated neutral: pan + = camera turns right,
tilt + = camera turns up. Image: x right, y down, integer = pixel centre.

Camera: pinhole with an effective focal length per axis derived from the measured px-per-degree
(step test in calibrate.py). f = px_per_deg * 180/pi, so pixel -> angle uses atan((x-cx)/f); for small
offsets this is exactly (x-cx)/px_per_deg, i.e. the measured step gain.

Servo: pulse = neutral_us + sign * us_per_deg * deg, clipped to [min_deg, max_deg]. With no servo
feedback, us_per_deg is nominal; the step test measures px_per_deg directly against COMMANDED degrees,
so any error in us_per_deg is absorbed into the loop gain (what matters for tracking).
"""
import math


class CameraModel:
    def __init__(self, cal):
        self.w, self.h = cal['image_width'], cal['image_height']
        self.cx, self.cy = cal['cx'], cal['cy']
        self.fx = cal['px_per_deg_pan'] * 180.0 / math.pi
        self.fy = cal['px_per_deg_tilt'] * 180.0 / math.pi
        # camera mounting: -1 if the image is mirrored/rotated so that a +pan turn moves the dot RIGHT (or +tilt UP)
        self.sx, self.sy = cal.get('pan_image_sign', 1), cal.get('tilt_image_sign', 1)

    def rescaled(self, width, height):
        """Same optics at another capture resolution (px scale with width/height)."""
        sx, sy = width / self.w, height / self.h
        return CameraModel({'image_width': width, 'image_height': height,
                            'cx': (self.cx + 0.5) * sx - 0.5, 'cy': (self.cy + 0.5) * sy - 0.5,
                            'px_per_deg_pan': self.fx * sx * math.pi / 180, 'px_per_deg_tilt': self.fy * sy * math.pi / 180,
                            'pan_image_sign': self.sx, 'tilt_image_sign': self.sy})

    def pixel_to_angle(self, x, y):
        """Offset of pixel (x, y) from the optical axis, as (pan_deg, tilt_deg)."""
        return (self.sx * math.degrees(math.atan((x - self.cx) / self.fx)), self.sy * math.degrees(math.atan((self.cy - y) / self.fy)))

    def angle_to_pixel(self, pan, tilt):
        return (self.cx + self.fx * math.tan(math.radians(self.sx * pan)), self.cy - self.fy * math.tan(math.radians(self.sy * tilt)))

    def half_fov(self):
        return (math.degrees(math.atan((self.w / 2) / self.fx)), math.degrees(math.atan((self.h / 2) / self.fy)))


class ServoAxis:
    def __init__(self, a):
        self.neutral_us, self.us_per_deg, self.sign = a['neutral_us'], a['us_per_deg'], a['sign']
        self.min_deg, self.max_deg = a['min_deg'], a['max_deg']

    def clip(self, deg):
        return min(max(deg, self.min_deg), self.max_deg)

    def to_us(self, deg):
        return int(round(self.neutral_us + self.sign * self.us_per_deg * self.clip(deg)))

    def to_deg(self, us):
        return (us - self.neutral_us) / (self.sign * self.us_per_deg)

    def us_limits(self):
        a, b = self.to_us(self.min_deg), self.to_us(self.max_deg)
        return min(a, b), max(a, b)


class ServoMap:
    def __init__(self, servo_cfg):
        self.pan, self.tilt = ServoAxis(servo_cfg['pan']), ServoAxis(servo_cfg['tilt'])

    def clip(self, cmd):
        return (self.pan.clip(cmd[0]), self.tilt.clip(cmd[1]))

    def to_us(self, cmd):
        return self.pan.to_us(cmd[0]), self.tilt.to_us(cmd[1])


def step_gain(pixels_before, pixels_after, delta_deg, axis):
    """Step-test estimator: image shift of a STATIONARY spot when the camera turns by delta_deg on one axis.
    Returns (px_per_deg, sign_ok). A +pan turn moves the spot LEFT (x decreases); a +tilt turn moves it DOWN
    (y increases). sign_ok False means the servo direction is reversed and 'sign' must be flipped."""
    k = 0 if axis == 'pan' else 1
    shift = pixels_after[k] - pixels_before[k]
    expected = -1 if axis == 'pan' else 1
    return abs(shift) / abs(delta_deg), (shift * delta_deg * expected) > 0

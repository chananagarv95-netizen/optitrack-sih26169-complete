/**
 * The analysis frame size, per target profile — one source of truth shared by
 * the UI overlay, the on-device worker and the hosted tracker, so an overlay can
 * never be mapped through different dimensions than the detector measured.
 *
 * This module deliberately imports nothing: the dashboard needs the size at
 * render time, and pulling it from the worker module would drag the whole
 * detector into the page bundle.
 *
 * Why red is different: a physical red laser dot is only a pixel or two across
 * on a 640x480 sensor. Box-averaging that into a 320x240 analysis frame divides
 * its excess over the background by up to four — and peak, dominance and
 * contrast are exactly the measurements the evidence score is built from, so
 * the dot survived the downsample only as a candidate the detector then
 * rejected on `evidence`. Measured over a sweep of 84 small-spot scenes,
 * downsampled 320x240 detected 21.4% and native 640x480 detected 92.9% of the
 * same scenes, with sub-pixel centroid error unchanged. The detector costs
 * ~4 ms per 640x480 frame, against a 30 fps camera, so the extra pixels are
 * affordable.
 */
export type TargetProfile = 'green_laser' | 'green_live' | 'red_live' | 'flashlight' | 'legacy';

export const analysisSize = (profile: TargetProfile): readonly [number, number] =>
  profile === 'red_live' ? [640, 480] : [320, 240];

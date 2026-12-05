import { VideoTracker } from './video-tracker';
import { FLASHLIGHT, GREEN_DEFAULTS, GREEN_LIVE, RED_LIVE } from '../../sim/green-laser';
import { analysisSize, type TargetProfile } from './analysis-size';

export { analysisSize };
export type { TargetProfile };

/** Detector options per profile; `legacy` is absent, which selects the grayscale detector. */
const GREEN: Partial<Record<TargetProfile, typeof GREEN_DEFAULTS>> = { green_laser: GREEN_DEFAULTS, green_live: GREEN_LIVE, red_live: RED_LIVE, flashlight: FLASHLIGHT };

/** The same real-pixel tracker, retained in one browser worker per session. */
export class BrowserFrameTracker {
  private tracker: VideoTracker | null = null;
  private previous: number | null = null;
  private profile: string | null = null;
  private seq = 0;

  process(rgb: Uint8ClampedArray, timestamp: number, profile: TargetProfile) {
    const [w, h] = analysisSize(profile);
    if (rgb.length !== w * h * 3) throw Error(`Expected a ${w}×${h} RGB frame`);
    if (!Number.isFinite(timestamp) || timestamp < 0) throw Error('Invalid capture timestamp');
    if (this.profile !== null && this.profile !== profile) throw Error('Restart capture to change profile');
    let dt = this.previous === null ? 1 / 30 : timestamp - this.previous;
    if (dt <= 0) throw Error('Capture timestamp must increase');
    const reset = dt > 2;
    if (!this.tracker || reset) {
      this.tracker = new VideoTracker(w, h, {}, GREEN[profile]);
      dt = 1 / 30;
    }
    this.profile = profile;
    this.previous = timestamp;
    const gray = new Uint8ClampedArray(w * h);
    for (let i = 0; i < gray.length; i++) gray[i] = Math.round(.299 * rgb[3*i] + .587 * rgb[3*i+1] + .114 * rgb[3*i+2]);
    const sample = this.tracker.process(gray, ++this.seq, timestamp, dt, undefined, GREEN[profile] ? rgb : undefined);
    return {sample, observation: this.tracker.observation, reset, execution: 'Browser worker'};
  }
}

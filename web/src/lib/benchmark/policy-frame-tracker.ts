import { VideoTracker } from '../fsoc-scout/video-tracker';
import { FLASHLIGHT, GREEN_DEFAULTS, GREEN_LIVE, RED_LIVE } from '../../sim/green-laser';
import { analysisSize, type TargetProfile } from '../fsoc-scout/analysis-size';

const GREEN: Partial<Record<TargetProfile, typeof GREEN_DEFAULTS>> = { green_laser: GREEN_DEFAULTS, green_live: GREEN_LIVE, red_live: RED_LIVE, flashlight: FLASHLIGHT };

/**
 * BrowserFrameTracker's exact frame handling (gray conversion, dt, >2 s reset)
 * with the EXISTING VideoTracker `policy` option exposed, so the Benchmark Lab
 * can run the Dark-Horse CGT arm on the same real frames. No tracking logic of
 * its own. scripts/fsoc-benchmark-run.mjs asserts that policy 'baseline' here
 * reproduces BrowserFrameTracker's trace hash bit-for-bit.
 * ponytail: mirrors src/lib/fsoc-scout/browser-frame-tracker.ts; fold in as an
 * optional `policy` argument there and delete this file.
 */
export class PolicyFrameTracker {
  private tracker: VideoTracker | null = null;
  private previous: number | null = null;
  private profile: string | null = null;
  private seq = 0;
  constructor(readonly policy: 'baseline' | 'cgt') {}

  process(rgb: Uint8ClampedArray, timestamp: number, profile: TargetProfile) {
    const [w, h] = analysisSize(profile);
    if (rgb.length !== w * h * 3) throw Error(`Expected a ${w}×${h} RGB frame`);
    if (!Number.isFinite(timestamp) || timestamp < 0) throw Error('Invalid capture timestamp');
    if (this.profile !== null && this.profile !== profile) throw Error('Restart capture to change profile');
    let dt = this.previous === null ? 1 / 30 : timestamp - this.previous;
    if (dt <= 0) throw Error('Capture timestamp must increase');
    const reset = dt > 2;
    if (!this.tracker || reset) {
      this.tracker = new VideoTracker(w, h, this.policy === 'cgt' ? { policy: 'cgt' } : {}, GREEN[profile]);
      dt = 1 / 30;
    }
    this.profile = profile;
    this.previous = timestamp;
    const gray = new Uint8ClampedArray(w * h);
    for (let i = 0; i < gray.length; i++) gray[i] = Math.round(.299 * rgb[3*i] + .587 * rgb[3*i+1] + .114 * rgb[3*i+2]);
    const sample = this.tracker.process(gray, ++this.seq, timestamp, dt, undefined, GREEN[profile] ? rgb : undefined);
    return { sample, observation: this.tracker.observation, reset, execution: `Browser worker (policy ${this.policy})` };
  }
}

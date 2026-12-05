import { PolicyFrameTracker } from './policy-frame-tracker';
import type { TargetProfile } from '../fsoc-scout/analysis-size';

/** Dark-Horse CGT arm. Same message contract as src/lib/fsoc-scout/tracking.worker.ts (the baseline arm). */
const tracker = new PolicyFrameTracker('cgt');
self.onmessage = (event: MessageEvent<{ rgb: ArrayBuffer; timestamp: number; profile: TargetProfile }>) => {
  try {
    const { rgb, timestamp, profile } = event.data;
    self.postMessage({ result: tracker.process(new Uint8ClampedArray(rgb), timestamp, profile) });
  } catch (error) {
    self.postMessage({ error: error instanceof Error ? error.message : 'Tracking failed' });
  }
};

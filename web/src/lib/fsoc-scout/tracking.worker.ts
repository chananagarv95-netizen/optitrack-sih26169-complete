import { BrowserFrameTracker, type TargetProfile } from './browser-frame-tracker';

const tracker = new BrowserFrameTracker();
self.onmessage = (event: MessageEvent<{rgb: ArrayBuffer; timestamp: number; profile: TargetProfile}>) => {
  try {
    const {rgb, timestamp, profile} = event.data;
    self.postMessage({result: tracker.process(new Uint8ClampedArray(rgb), timestamp, profile)});
  } catch (error) {
    self.postMessage({error: error instanceof Error ? error.message : 'Tracking failed'});
  }
};

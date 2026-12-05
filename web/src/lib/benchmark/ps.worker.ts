import { analysisRaster, PsBenchmarkTracker, toAnalysisGray, type BeaconSpec, type Policy } from './ps-benchmark';

/**
 * PS BENCHMARK arm of the Benchmark Lab (grayscale PS beacon profile): the shared
 * src/lib/benchmark/ps-benchmark.ts path, at the native video raster. Receives the
 * decoded RGBA frame, converts it here (off the page thread), and returns the tracker
 * result plus an FNV-1a fingerprint of the exact gray frame the tracker saw, so an A/B
 * pair can show that both arms analysed identical input.
 */
let tracker: PsBenchmarkTracker | null = null, key = '';
const fnv = (b: Uint8ClampedArray) => { let h = 0x811c9dc5; for (let i = 0; i < b.length; i++) h = Math.imul(h ^ b[i], 0x01000193); return h >>> 0; };
self.onmessage = (event: MessageEvent<{ rgba: ArrayBuffer; width: number; height: number; timestamp: number; policy: Policy; beacon: BeaconSpec }>) => {
  try {
    const { rgba, width, height, timestamp, policy, beacon } = event.data;
    const k = `${width}x${height}:${policy}:${beacon.shape}:${beacon.sizePx}`;
    if (!tracker || k !== key) { tracker = new PsBenchmarkTracker(analysisRaster(width, height), beacon, policy); key = k; }
    const gray = toAnalysisGray(new Uint8ClampedArray(rgba), width, height, 4, tracker.raster);
    self.postMessage({ result: tracker.process(gray, timestamp), fingerprint: fnv(gray), raster: [tracker.raster.width, tracker.raster.height] });
  } catch (error) {
    self.postMessage({ error: error instanceof Error ? error.message : 'Tracking failed' });
  }
};

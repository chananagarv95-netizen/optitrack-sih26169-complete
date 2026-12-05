# Frame source boundary

`src/lib/fsoc-scout/frame-source.ts` supplies a small, source-independent asynchronous consumption contract and a working `Mp4FrameSource` adapter. It delegates all probe and decode work to the existing decoder. It adds no CV, filtering, timing invention, physical camera command, or tracking implementation.

The final worker consumes this adapter. The call-site replacement preserves the existing grayscale conversion, optional preprocessing, `VideoTracker`, timing/accounting and telemetry. `RunManager` includes the adapter in its engine fingerprint. No live-camera adapter is implemented.

```ts
const source = await Mp4FrameSource.open(videoPath, 'rgb24', abort.signal);
const info = source.info; // Existing VideoInfo, useful for the current tracker and source telemetry.
await source.consume(abort.signal, async frame => {
  // Existing grayscale conversion/preprocessing goes here, unchanged.
  // VideoTracker.process(gray, frame.seq, frame.timestampSec, frame.predictionDtSec, undefined, frame.pixels)
  // Existing accounting then sets sample.dt = frame.durationSec.
  // Existing source telemetry uses frame.sourceTimestampSec.
});
```

The callback is awaited before the next frame is delivered. Each frame owns its pixel buffer, permitting the current optional in-place preprocessing without changing other frames. Consumer failures propagate; abort delegates to the decoder's existing FFmpeg shutdown. A pre-aborted consume returns zero frames. Opening/probing honors its optional abort signal separately.

The metadata preserves source and analysis dimensions, scale, rotation/display matrix, source start PTS, FPS, expected frame count and duration. Pixels remain in the decoder's unrotated raster; browser orientation does not silently change detection coordinates. `timestampSec` is source-relative PTS; `sourceTimestampSec` restores the original PTS. Sequence IDs are one-based; decoder indexes are zero-based. `predictionDtSec` and `durationSec` are distinct on variable-rate video: prediction uses the preceding PTS difference, whereas metric accounting uses the current sample interval. The first prediction step uses the first interval, matching the existing worker exactly.

## Live camera remains unimplemented

`FrameSourceMetadata.kind` allows a future `live_camera` implementation, but no camera adapter, capture, devices API, or hardware validation is claimed. Unknown live frame count and duration use null. A future producer must preserve capture timestamps, declare pixel layout, await consumption, and bound its capture queue/drop stale frames rather than accumulate latency. It must distinguish capture/drop sequence IDs and capture interval from processing wall time; no artificial MP4 playback clock should be applied to an indefinite live source.

The existing `VideoTracker` remains the sole deterministic processor. AVFoundation/FFmpeg capture can implement this boundary later without duplicating detection/Kalman/state/control. Browser frame upload is not added.

## Verification

Until a backend entry point imports the adapter, build this standalone module with `node node_modules/typescript/lib/tsc.js --target ES2022 --lib ES2022,DOM --module CommonJS --moduleResolution Node --outDir .backend --rootDir src --strict --esModuleInterop --skipLibCheck src/lib/fsoc-scout/frame-source.ts`, then run `node scripts/fsoc-frame-source-check.mjs <synthetic.mp4> [more synthetic fixtures]`. The test is read-only: it decodes each fixture using both the original API and adapter in gray and RGB, compares every frame's SHA-256 bytes, sequence and timing, checks source/analysis/orientation metadata, verifies asynchronous backpressure, and exercises abort before and during consumption. It never contacts a backend or opens recordings implicitly. Pass only known synthetic/development fixtures, never sealed recordings.

### Sprint verification result

2026-09-20: standalone strict TypeScript compilation PASS. The parity command passed all six combinations: gray and RGB for `SYNTHETIC-green-wall-vfr-offset.mp4` (270 frames), `SYNTHETIC-green-wall-rotated.mp4` (270 frames), and `phone-4k-regression.mp4` (3 frames), using existing fixtures under `/tmp/optitrack-finalization/tests/p0/`. Every frame hash, PTS, prediction step, duration, scaling/orientation metadata, sequence, backpressure, and pre/mid-consumption abort assertion passed. This verifies the adapter only, not live camera capture or production worker integration.

Exact command:

```sh
node scripts/fsoc-frame-source-check.mjs /tmp/optitrack-finalization/tests/p0/green-regression/SYNTHETIC-green-wall-vfr-offset.mp4 /tmp/optitrack-finalization/tests/p0/green-regression/SYNTHETIC-green-wall-rotated.mp4 /tmp/optitrack-finalization/tests/p0/phone-4k-regression.mp4
```

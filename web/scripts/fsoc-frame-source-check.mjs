/** Read-only parity check over caller-supplied synthetic MP4 fixtures; no server or files written. */
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
const require = createRequire(import.meta.url), root = resolve(import.meta.dirname, '..');
const { Mp4FrameSource } = require(root + '/.backend/lib/fsoc-scout/frame-source.js');
const { probeVideo, decodeVideo, decodeColorVideo } = require(root + '/.backend/lib/fsoc-scout/video-decoder.js');
const paths = process.argv.slice(2);
assert.ok(paths.length, 'Pass synthetic MP4 fixture paths; do not pass sealed recordings.');
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
const results = [];
for (const path of paths) {
  const info = await probeVideo(path);
  for (const format of ['gray', 'rgb24']) {
    const decode = format === 'rgb24' ? decodeColorVideo : decodeVideo;
    const expected = [];
    await decode(path, info, new AbortController().signal, async (pixels, index) => expected.push({ index, hash: hash(pixels) }));
    const source = await Mp4FrameSource.open(path, format);
    assert.deepEqual(source.info, info);
    assert.equal(source.metadata.rotationDeg, info.rotationDeg);
    assert.equal(source.metadata.displayMatrix, info.displayMatrix);
    assert.equal(source.metadata.width, info.width);
    assert.equal(source.metadata.height, info.height);
    assert.equal(source.metadata.sourceWidth, info.sourceWidth);
    assert.equal(source.metadata.sourceHeight, info.sourceHeight);
    assert.equal(source.metadata.scaleX, info.scaleX);
    assert.equal(source.metadata.scaleY, info.scaleY);
    let calls = 0, busy = false, previousPixels;
    const count = await source.consume(new AbortController().signal, async frame => {
      assert.equal(busy, false, 'Consumer callbacks must not overlap');
      busy = true;
      assert.equal(frame.index, calls);
      assert.equal(frame.seq, calls + 1);
      assert.equal(frame.pixelFormat, format);
      assert.equal(hash(frame.pixels), expected[calls].hash, 'Adapter changed decoded bytes');
      assert.notEqual(frame.pixels, previousPixels, 'Pixel buffer reused while consumer owns it');
      assert.equal(frame.timestampSec, info.timestamps[calls]);
      assert.equal(frame.sourceTimestampSec, info.startTimeSec + info.timestamps[calls]);
      assert.equal(frame.durationSec, info.intervals[calls]);
      assert.equal(frame.predictionDtSec, calls ? info.timestamps[calls] - info.timestamps[calls - 1] : info.intervals[0]);
      previousPixels = frame.pixels;
      await new Promise(resolve => setImmediate(resolve));
      busy = false;
      calls++;
    });
    assert.equal(count, expected.length);
    assert.equal(calls, expected.length);
    const preAborted = new AbortController(); preAborted.abort();
    assert.equal(await source.consume(preAborted.signal, async () => assert.fail('Pre-aborted source emitted a frame')), 0);
    const midAbort = new AbortController(); let abortCalls = 0;
    const abortedCount = await source.consume(midAbort.signal, async () => { abortCalls++; midAbort.abort(); });
    assert.equal(abortedCount, 1); assert.equal(abortCalls, 1);
    results.push({ path, format, frames: count, byte_timestamp_metadata_parity: true, backpressure: true, pre_abort: true, mid_abort: true });
  }
}
console.log(JSON.stringify({ result: 'PASS', results }, null, 2));

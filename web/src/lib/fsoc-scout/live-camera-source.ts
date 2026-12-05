import { spawn, execFile } from 'node:child_process';
import { promisify } from 'node:util';
import type { FrameSource, FrameSourceMetadata, SourceFrame } from './frame-source';

export interface CameraDevice { index: number; name: string }
export async function cameraDevices(): Promise<CameraDevice[]> {
  if (process.platform !== 'darwin') throw new Error('Native live capture currently requires macOS AVFoundation.');
  let stderr = '';
  try { stderr = (await promisify(execFile)(process.env.FSOC_FFMPEG || 'ffmpeg', ['-hide_banner', '-f', 'avfoundation', '-list_devices', 'true', '-i', ''], { timeout: 10_000, maxBuffer: 128 * 1024 })).stderr; }
  catch (error) { stderr = String((error as { stderr?: string }).stderr || ''); }
  const videoSection = stderr.split('AVFoundation video devices:')[1]?.split('AVFoundation audio devices:')[0] || '';
  return [...videoSection.matchAll(/\[(\d+)\]\s+([^\r\n]+)/g)]
    .map(m => ({ index: Number(m[1]), name: m[2].trim() }))
    .filter(d => !/capture screen|screen capture/i.test(d.name));
}

/** One in-flight consumer plus one replaceable pending frame; slow consumers never build a video backlog. */
export class LatestFrameQueue {
  dropped = 0;
  queueAgeMs = 0;
  private pending?: { frame: SourceFrame; received: number };
  private running?: Promise<void>;
  private error?: Error;
  constructor(private readonly consume: (frame: SourceFrame) => Promise<void>) {}
  push(frame: SourceFrame) {
    if (this.error) throw this.error;
    if (this.pending) this.dropped++;
    this.pending = { frame, received: performance.now() };
    if (!this.running) this.running = this.drain();
  }
  private async drain() {
    // Begin on a microtask so running is assigned even with a synchronous consumer.
    await Promise.resolve();
    try {
      while (this.pending) {
        const item = this.pending; this.pending = undefined;
        this.queueAgeMs = performance.now() - item.received;
        await this.consume(item.frame);
      }
    } catch (e) { this.error = e instanceof Error ? e : new Error(String(e)); this.pending = undefined; }
    finally { this.running = undefined; }
  }
  async finish() { await this.running; if (this.error) throw this.error; }
}

export class LiveCameraSource implements FrameSource {
  readonly metadata: FrameSourceMetadata;
  capturedFrames = 0;
  droppedFrames = 0;
  queueAgeMs = 0;
  constructor(readonly device: number, readonly width: number, readonly height: number, readonly fps: number, readonly durationSec: number) {
    this.metadata = { kind: 'live_camera', pixelFormat: 'rgb24', width, height, sourceWidth: width, sourceHeight: height,
      scaleX: 1, scaleY: 1, fps, expectedFrames: null, durationSec: null, startTimeSec: 0, rotationDeg: 0, displayMatrix: null };
  }
  async consume(signal: AbortSignal, consumer: (frame: SourceFrame) => Promise<void>): Promise<number> {
    if (signal.aborted) return 0;
    if (process.platform !== 'darwin') throw new Error('Live camera requires macOS AVFoundation');
    const child = spawn(process.env.FSOC_FFMPEG || 'ffmpeg', ['-nostdin', '-hide_banner', '-loglevel', 'info',
      '-copyts', '-f', 'avfoundation', '-drop_late_frames', '1', '-framerate', String(this.fps),
      '-video_size', `${this.width}x${this.height}`, '-i', `${this.device}:none`,
      '-an', '-vf', 'format=rgb24,showinfo', '-fps_mode', 'passthrough',
      '-threads', '1', '-pix_fmt', 'rgb24', '-f', 'rawvideo', 'pipe:1'], { stdio: ['ignore', 'pipe', 'pipe'] });
    let stderr = '', lines = '', error: Error | undefined, killTimer: ReturnType<typeof setTimeout> | undefined;
    const stop = () => { child.kill('SIGTERM'); killTimer ??= setTimeout(() => child.kill('SIGKILL'), 2000); };
    const fail = (e: unknown) => { error ??= e instanceof Error ? e : new Error(String(e)); stop(); };
    signal.addEventListener('abort', stop, { once: true });
    const startupTimer = setTimeout(() => fail(new Error('No camera frame received. Allow camera access for the terminal running the backend, close other camera apps, then retry.')), 15_000);
    const limitTimer = setTimeout(stop, (this.durationSec + 20) * 1000);
    const pts: number[] = [], buffers: Uint8ClampedArray[] = [];
    let firstPts: number | undefined, previousPts: number | undefined, delivered = 0, reachedLimit = false;
    const queue = new LatestFrameQueue(async frame => {
      if (signal.aborted || error) return;
      const dt = previousPts === undefined ? 1 / this.fps : frame.sourceTimestampSec - previousPts;
      if (!(dt > 0)) throw new Error('Non-monotonic camera capture timestamps');
      previousPts = frame.sourceTimestampSec;
      // Actual capture PTS gaps include frames dropped by AVFoundation or the queue.
      frame.predictionDtSec = dt; frame.durationSec = dt;
      this.droppedFrames = queue.dropped; this.queueAgeMs = queue.queueAgeMs;
      await consumer(frame); delivered++;
    });
    const pair = () => {
      while (pts.length && buffers.length) {
        const timestamp = pts.shift()!, pixels = buffers.shift()!;
        if (firstPts === undefined) { firstPts = timestamp; this.metadata.startTimeSec = timestamp; }
        if (timestamp - firstPts >= this.durationSec) { reachedLimit = true; stop(); continue; }
        const index = this.capturedFrames++;
        queue.push({ index, seq: index + 1, pixels, pixelFormat: 'rgb24', timestampSec: timestamp - firstPts,
          width: this.width, height: this.height, source: this.metadata, sourceTimestampSec: timestamp, durationSec: 1 / this.fps, predictionDtSec: 1 / this.fps });
      }
      if (pts.length > 128 || buffers.length > 8) throw new Error(`Capture timestamp/pixel pairing exceeded its bounded buffer (${pts.length} timestamps / ${buffers.length} frames)`);
    };
    child.stderr.on('data', (chunk: Buffer) => {
      stderr = (stderr + chunk.toString()).slice(-6000); lines += chunk.toString();
      const complete = lines.split(/\r?\n/); lines = complete.pop() || '';
      try {
        for (const line of complete) {
          const match = line.match(/\bn:\s*\d+.*\bpts_time:\s*([\d.eE+-]+).*\bs:(\d+)x(\d+)/);
          if (!match) continue;
          if (+match[2] !== this.width || +match[3] !== this.height) throw new Error('Camera returned unexpected dimensions');
          const timestamp = +match[1];
          if (!Number.isFinite(timestamp)) throw new Error('Invalid camera timestamp');
          pts.push(timestamp); pair();
        }
      } catch (e) { fail(e); }
    });
    const size = this.width * this.height * 3;
    let frame = new Uint8ClampedArray(size), filled = 0;
    child.stdout.on('data', (chunk: Buffer) => {
      try {
        let offset = 0;
        while (offset < chunk.length) {
          const count = Math.min(size - filled, chunk.length - offset);
          frame.set(chunk.subarray(offset, offset + count), filled); offset += count; filled += count;
          if (filled === size) { clearTimeout(startupTimer); buffers.push(frame); frame = new Uint8ClampedArray(size); filled = 0; pair(); }
        }
      } catch (e) { fail(e); }
    });
    try {
      const code = await new Promise<number | null>(resolve => { child.on('error', e => { error = e; }); child.on('close', resolve); });
      await queue.finish(); this.droppedFrames = queue.dropped;
      if (!signal.aborted && error) throw error;
      if (!signal.aborted && !reachedLimit && code !== 0) throw new Error(`Camera capture failed: ${stderr.slice(-1800)}`);
      if (!signal.aborted && !reachedLimit && (!delivered || pts.length || buffers.length || filled)) throw new Error('Camera ended with missing or unmatched frames');
      return delivered;
    } finally {
      clearTimeout(startupTimer); clearTimeout(limitTimer); if (killTimer) clearTimeout(killTimer);
      signal.removeEventListener('abort', stop);
      if (child.exitCode === null && child.signalCode === null) child.kill('SIGKILL');
    }
  }
}

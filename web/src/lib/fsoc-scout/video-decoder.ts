import { spawn, execFile } from 'node:child_process';
import { promisify } from 'node:util';

const execute = promisify(execFile);
const ffmpeg = () => process.env.FSOC_FFMPEG || 'ffmpeg';
const ffprobe = () => process.env.FSOC_FFPROBE || 'ffprobe';

/**
 * Analysis-resolution cap, in pixels. The decoder scales the source down to at
 * most this many pixels before the detector sees it; the ORIGINAL file is left
 * untouched and is what the browser plays in the Original Video panel.
 * Measured on 4K HEVC: scaling itself is nearly free, so this knob buys
 * detector time, not decode time.
 */
export const analysisMaxPixels = () => {
  const raw = Number(process.env.FSOC_ANALYSIS_MAX_PIXELS);
  return Number.isFinite(raw) && raw >= 65_536 && raw <= 33_177_600 ? Math.floor(raw) : 2_073_600;
};

/**
 * ffmpeg worker threads. Decoding 4K HEVC single-threaded runs at ~25 fps and
 * caps the whole pipeline; 'auto' measures ~100 fps on this machine. The
 * decoded bytes are identical either way — verified by sha256 over 200 decoded
 * frames at both 2730x1536 and 1920x1080 — so this is a pure throughput knob.
 */
const decoderThreads = () => process.env.FSOC_FFMPEG_THREADS || '0';

export interface VideoInfo {
  sourceWidth: number;
  sourceHeight: number;
  scaleX: number;
  scaleY: number;
  width: number;
  height: number;
  fps: number;
  durationSec: number;
  timestamps: number[];
  intervals: number[];
  startTimeSec: number;
  rotationDeg: number;
  displayMatrix: string | null;
}

/**
 * `ps`: the PS benchmark raster (src/lib/benchmark/ps-benchmark.ts analysisRaster): native
 * pixels, or the smallest INTEGER box factor that fits `maxPixels`, so beacon size and
 * error stay exact multiples of video pixels. Absent: the FSOC_ANALYSIS_MAX_PIXELS cap.
 */
export interface RasterRequest { maxPixels: number; integerFactor: true }

export async function probeVideo(path: string, signal?: AbortSignal, raster?: RasterRequest): Promise<VideoInfo> {
  const { stdout } = await execute(ffprobe(), [
    // Timestamp extraction decodes frames too; use the same explicit threading
    // policy as raw-frame decoding. This does not synthesize or resample PTS.
    '-v', 'error', '-threads', decoderThreads(), '-protocol_whitelist', 'file,pipe', '-select_streams', 'v:0',
    '-show_entries', 'stream=width,height,avg_frame_rate,duration,time_base:stream_tags=rotate:stream_side_data=rotation,displaymatrix:format=duration:frame=best_effort_timestamp,best_effort_timestamp_time,pkt_duration_time',
    '-of', 'json', path,
  ], { timeout: 60_000, maxBuffer: 12 * 1024 * 1024, signal });
  const data = JSON.parse(stdout) as {
    streams?: { width: number; height: number; avg_frame_rate: string; duration?: string; time_base?: string; tags?: { rotate?: string }; side_data_list?: { rotation?: number; displaymatrix?: string }[] }[];
    format?: { duration?: string };
    frames?: { best_effort_timestamp?: number; best_effort_timestamp_time?: string; pkt_duration_time?: string }[];
  };
  const stream = data.streams?.[0];
  if (!stream) throw new Error('No video stream in file');
  const { width: sourceWidth, height: sourceHeight } = stream;
  let width: number, height: number;
  if (raster) {
    let k = 1;
    while (Math.floor(sourceWidth / k) * Math.floor(sourceHeight / k) > raster.maxPixels) k++;
    width = Math.floor(sourceWidth / k); height = Math.floor(sourceHeight / k);
  } else {
    const scale = Math.min(1, Math.sqrt(analysisMaxPixels() / (sourceWidth * sourceHeight)));
    width = Math.floor(sourceWidth * scale); height = Math.floor(sourceHeight * scale);
  }
  const [num, den] = stream.avg_frame_rate.split('/').map(Number);
  const fps = num / den;
  const durationSec = Number(stream.duration ?? data.format?.duration);
  if (!Number.isInteger(width) || !Number.isInteger(height) || width < 16 || height < 16 || sourceWidth * sourceHeight > 33_177_600) throw new Error('Source video must have 16px+ dimensions and at most 8K pixels; analysis is scaled to the FSOC_ANALYSIS_MAX_PIXELS cap');
  if (!Number.isFinite(fps) || fps < 1 || fps > 120 || !Number.isFinite(durationSec) || durationSec <= 0 || durationSec > 600) throw new Error('Video must be 1–120 FPS and at most 600 seconds');
  const frames = data.frames ?? [];
  if (!frames.length || frames.length > 36_000) throw new Error('Video must contain 1–36000 timestamped frames');
  // Phase 4C MP4-PTS: exact rational timestamps (integer PTS x stream time_base). ffprobe's
  // *_time text has 6 decimals, which made a CFR 30 fps file alternate 33.333 / 33.334 ms and
  // broke the 2-frame miss tolerance (Phase 4A blink-01). Falls back to the text form only when
  // the integer timestamp or time base is missing.
  const [tbNum, tbDen] = (stream.time_base ?? '').split('/').map(Number);
  const exact = Number.isInteger(tbNum) && Number.isInteger(tbDen) && tbNum > 0 && tbDen > 0 && frames.every(f => Number.isInteger(f.best_effort_timestamp));
  const ticks0 = exact ? frames[0].best_effort_timestamp! : 0;
  const first = exact ? ticks0 * tbNum / tbDen : Number(frames[0].best_effort_timestamp_time);
  const timestamps = exact ? frames.map(frame => (frame.best_effort_timestamp! - ticks0) * tbNum / tbDen) : frames.map(frame => Number(frame.best_effort_timestamp_time) - first);
  if (timestamps.some((t, i) => !Number.isFinite(t) || (i > 0 && t <= timestamps[i - 1]))) throw new Error('Video timestamps are absent or non-monotonic');
  const intervals = timestamps.map((t, i) => i + 1 < timestamps.length ? timestamps[i + 1] - t : Number(frames[i].pkt_duration_time) || 1 / fps);
  if (intervals.some(dt => dt <= 0 || dt > 2)) throw new Error('Unsupported video timestamp gaps (>2s)');
  const side = stream.side_data_list?.find(s => s.rotation !== undefined);
  const rotationDeg = Number(side?.rotation ?? stream.tags?.rotate ?? 0);
  return { sourceWidth, sourceHeight, scaleX:width/sourceWidth, scaleY:height/sourceHeight, width, height, fps, durationSec, timestamps, intervals, startTimeSec: first, rotationDeg, displayMatrix: side?.displaymatrix ?? null };
}

/** Decode every source frame, native resolution, no browser playback/frame skipping. */
async function decodeFrames(
  path: string,
  info: VideoInfo,
  signal: AbortSignal,
  consume: (pixels: Uint8ClampedArray, index: number) => Promise<void>,
  format: 'gray' | 'rgb24',
): Promise<number> {
  if (signal.aborted) return 0;
  const child = spawn(ffmpeg(), [
    '-nostdin', '-v', 'error', '-protocol_whitelist', 'file,pipe', '-threads', decoderThreads(),
    '-noautorotate', '-i', path, '-map', '0:v:0', '-an', '-sn', '-dn',
    ...(info.width !== info.sourceWidth || info.height !== info.sourceHeight ? ['-vf', `scale=${info.width}:${info.height}:flags=area`] : []),
    '-threads', decoderThreads(), '-fps_mode', 'passthrough', '-pix_fmt', format, '-f', 'rawvideo', 'pipe:1',
  ], { stdio: ['ignore', 'pipe', 'pipe'] });
  let errorOutput = '';
  let spawnError: Error | null = null;
  child.stderr.on('data', chunk => { errorOutput = (errorOutput + String(chunk)).slice(-4000); });
  const closed = new Promise<number | null>(resolve => {
    child.on('error', error => { spawnError = error; });
    child.on('close', code => resolve(code));
  });
  const stop = () => { child.kill('SIGKILL'); };
  signal.addEventListener('abort', stop, { once: true });
  const timeout = setTimeout(stop, 15 * 60_000);
  const size = info.width * info.height * (format === 'rgb24' ? 3 : 1);
  let frame = new Uint8ClampedArray(size);
  let filled = 0, index = 0;
  try {
    for await (const chunk of child.stdout) {
      if (signal.aborted) break;
      const bytes = chunk as Buffer;
      let offset = 0;
      while (offset < bytes.length && !signal.aborted) {
        const count = Math.min(size - filled, bytes.length - offset);
        frame.set(bytes.subarray(offset, offset + count), filled);
        offset += count;
        filled += count;
        if (filled === size) {
          if (index >= info.timestamps.length) throw new Error('Decoder produced more frames than probed timestamps');
          await consume(frame, index++);
          frame = new Uint8ClampedArray(size);
          filled = 0;
        }
      }
    }
    const code = await closed;
    if (!signal.aborted && (spawnError || code !== 0)) throw spawnError ?? new Error(`Video decode failed: ${errorOutput}`);
    if (!signal.aborted && (filled !== 0 || index !== info.timestamps.length)) throw new Error(`Incomplete decode: ${index}/${info.timestamps.length} frames`);
    return index;
  } finally {
    clearTimeout(timeout);
    signal.removeEventListener('abort', stop);
    if (child.exitCode === null) stop();
    await closed;
  }
}

/** Legacy byte-for-byte grayscale decoding API. */
export function decodeVideo(path: string, info: VideoInfo, signal: AbortSignal, consume: (gray: Uint8ClampedArray, index: number) => Promise<void>) {
  return decodeFrames(path, info, signal, consume, 'gray');
}
/** Native RGB, same source frame order/PTS and no implicit rotation. */
export function decodeColorVideo(path: string, info: VideoInfo, signal: AbortSignal, consume: (rgb: Uint8ClampedArray, index: number) => Promise<void>) {
  return decodeFrames(path, info, signal, consume, 'rgb24');
}

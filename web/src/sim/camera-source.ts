/** Source-neutral, browser-safe frame contract. No tracking or truth fields. */
export type FramePixelFormat = 'gray' | 'rgb24';
export interface FrameSourceMetadata {
  kind: 'synthetic' | 'mp4' | 'live_camera';
  pixelFormat: FramePixelFormat;
  width: number; height: number;
  sourceWidth: number; sourceHeight: number;
  scaleX: number; scaleY: number;
  fps: number; expectedFrames: number | null; durationSec: number | null;
  startTimeSec: number; rotationDeg: number; displayMatrix: string | null;
}
export interface SourceFrame {
  index: number; seq: number;
  pixels: Uint8ClampedArray; pixelFormat: FramePixelFormat;
  width: number; height: number;
  timestampSec: number; sourceTimestampSec: number;
  durationSec: number; predictionDtSec: number;
  source: FrameSourceMetadata;
}
/** Sequential production with backpressure. Pixels are borrowed until the
 * consumer returns; retain a copy if a consumer needs them for longer. */
export interface CameraSource {
  readonly metadata: FrameSourceMetadata;
  consume(signal: AbortSignal, consumer: (frame: SourceFrame) => Promise<void>): Promise<number>;
}
export function validateFrame(frame: SourceFrame) {
  if(frame.pixelFormat!=='gray'&&frame.pixelFormat!=='rgb24') throw new Error('Unsupported frame pixel format');
  if (!Number.isInteger(frame.width) || !Number.isInteger(frame.height) || frame.width < 1 || frame.height < 1 ||
      frame.pixels.length !== frame.width * frame.height * (frame.pixelFormat === 'rgb24' ? 3 : 1)) throw new Error('Frame dimensions/pixel buffer mismatch');
  if (!Number.isInteger(frame.seq) || frame.seq < 1 || !Number.isInteger(frame.index) || frame.index < 0 ||
      !Number.isFinite(frame.timestampSec) || !Number.isFinite(frame.sourceTimestampSec) ||
      !Number.isFinite(frame.durationSec) || frame.durationSec <= 0 ||
      !Number.isFinite(frame.predictionDtSec) || frame.predictionDtSec <= 0) throw new Error('Invalid frame identity or clock');
}
export function grayPixels(frame: SourceFrame): Uint8ClampedArray {
  validateFrame(frame);
  if (frame.pixelFormat === 'gray') return frame.pixels;
  const gray = new Uint8ClampedArray(frame.width * frame.height);
  for (let i = 0; i < gray.length; i++) gray[i] = Math.round(.299 * frame.pixels[i*3] + .587 * frame.pixels[i*3+1] + .114 * frame.pixels[i*3+2]);
  return gray;
}
/** Synthetic image adapter. capture preserves synchronous closed-loop/rAF
 * scheduling; consume offers the same async contract as decoded/captured input.
 * Rendering runs before consumption, then the consumer may update the actuator
 * before the next frame. No estimator/controller lives in the source. */
export class SyntheticSource implements CameraSource {
  readonly metadata: FrameSourceMetadata;
  constructor(width: number, height: number, fps = 30, readonly frames = 0,
    private readonly render?: (index: number, timestampSec: number, dt: number) => Uint8ClampedArray) {
    this.metadata = {kind:'synthetic',pixelFormat:'gray',width,height,sourceWidth:width,sourceHeight:height,scaleX:1,scaleY:1,fps,expectedFrames:frames || null,durationSec:frames ? frames/fps : null,startTimeSec:0,rotationDeg:0,displayMatrix:null};
  }
  capture(pixels: Uint8ClampedArray, seq: number, timestampSec: number, dt: number): SourceFrame {
    this.metadata.fps = 1 / dt;
    const frame: SourceFrame = { pixels, seq, index:seq-1, timestampSec, sourceTimestampSec:timestampSec,
      width:this.metadata.width,height:this.metadata.height,pixelFormat:'gray',durationSec:dt,predictionDtSec:dt,source:this.metadata };
    validateFrame(frame); return frame;
  }
  async consume(signal: AbortSignal, consumer: (frame: SourceFrame) => Promise<void>) {
    if (!this.render) throw new Error('Synthetic consume requires a renderer');
    let count = 0; const dt = 1 / this.metadata.fps;
    for (let i = 0; i < this.frames && !signal.aborted; i++) {
      await consumer(this.capture(this.render(i,(i+1)*dt,dt),i+1,(i+1)*dt,dt)); count++;
    }
    return count;
  }
}

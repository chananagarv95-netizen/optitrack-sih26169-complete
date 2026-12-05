import { decodeColorVideo, decodeVideo, probeVideo, type RasterRequest, type VideoInfo } from './video-decoder';

import type { CameraSource as FrameSource, FrameSourceMetadata, FramePixelFormat, SourceFrame } from '../../sim/camera-source';
export type { CameraSource as FrameSource, FrameSourceMetadata, FramePixelFormat, SourceFrame } from '../../sim/camera-source';

/** Thin adapter around the authoritative MP4 probe/decoder; no image transform is added. */
export class Mp4FrameSource implements FrameSource {
  readonly metadata: FrameSourceMetadata;

  private constructor(
    private readonly path: string,
    readonly info: VideoInfo,
    readonly pixelFormat: FramePixelFormat,
  ) {
    this.metadata = {
      kind: 'mp4', pixelFormat,
      width: info.width, height: info.height,
      sourceWidth: info.sourceWidth, sourceHeight: info.sourceHeight,
      scaleX: info.scaleX, scaleY: info.scaleY,
      fps: info.fps, expectedFrames: info.timestamps.length, durationSec: info.durationSec,
      startTimeSec: info.startTimeSec, rotationDeg: info.rotationDeg, displayMatrix: info.displayMatrix,
    };
  }

  static async open(path: string, pixelFormat: FramePixelFormat, signal?: AbortSignal, raster?: RasterRequest): Promise<Mp4FrameSource> {
    return new Mp4FrameSource(path, await probeVideo(path, signal, raster), pixelFormat);
  }

  consume(signal: AbortSignal, consume: (frame: SourceFrame) => Promise<void>): Promise<number> {
    const decode = this.pixelFormat === 'rgb24' ? decodeColorVideo : decodeVideo;
    return decode(this.path, this.info, signal, async (pixels, index) => {
      const timestampSec = this.info.timestamps[index];
      await consume({
        index, seq: index + 1, pixels, pixelFormat: this.pixelFormat,
        width: this.metadata.width, height: this.metadata.height, source: this.metadata,
        timestampSec, sourceTimestampSec: this.info.startTimeSec + timestampSec,
        durationSec: this.info.intervals[index],
        predictionDtSec: index ? timestampSec - this.info.timestamps[index - 1] : this.info.intervals[0],
      });
    });
  }
}

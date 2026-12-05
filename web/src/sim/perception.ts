import type { VirtualCamera } from './camera';
import type { BeaconEstimator } from './estimator';
import type { Detection, Gate } from './types';
import { grayPixels, validateFrame, type SourceFrame } from './camera-source';

/** Shared pixel detection/centroid -> calibrated bearing -> estimator boundary.
 * No source-kind branches, target truth, renderer or actuator dependencies.
 * Lock policy remains an explicit caller choice: pointing lock vs fixed-image
 * association. Both consume the same perception components. */
export class FramePerception {
  constructor(readonly camera: VirtualCamera, readonly estimator: BeaconEstimator,
    readonly width: number, readonly height: number,
    private readonly detectPixels: (gray: Uint8ClampedArray, gate: Gate | null, frame: SourceFrame) => Detection | null) {}
  detect(frame: SourceFrame, gate: Gate | null, gray?: Uint8ClampedArray) {
    validateFrame(frame);
    if (frame.width !== this.width || frame.height !== this.height) throw new Error('Perception resolution changed within a run');
    return this.detectPixels(gray ?? grayPixels(frame), gate, frame);
  }
  update(detection: Detection | null, dt: number, enabled = true, eligible = true): boolean {
    if (detection && eligible) {
      if (!enabled) return this.estimator.initialized;
      const bearing = this.camera.unproject(this.width === this.camera.width ? detection.u : (detection.u+.5)*this.camera.width/this.width-.5, this.height === this.camera.height ? detection.v : (detection.v+.5)*this.camera.height/this.height-.5);
      if (!this.estimator.initialized) { this.estimator.init(bearing.az,bearing.el); return true; }
      return this.estimator.update(bearing.az,bearing.el,detection.snrDb,dt);
    }
    if (enabled) this.estimator.noUpdate(dt);
    // Label only; the numerical behaviour above is unchanged.
    this.estimator.lastDecision = !enabled ? 'NOT_TRACKING' : detection ? 'REJECT_LOW_SNR' : 'NO_DETECTION';
    return false;
  }
}

import { VirtualGimbal, type Actuator, type Actuation } from '../../sim/actuator';
import { FramePerception } from '../../sim/perception';
import { grayPixels, type SourceFrame } from '../../sim/camera-source';
import { GreenLaserProfile, type GreenOptions } from '../../sim/green-laser';
import type { VideoObservation } from './video-observation';
import { BeaconDetector, type BeaconGeometry } from '../../sim/detector';
import { BeaconEstimator } from '../../sim/estimator';
import { GimbalController } from '../../sim/controller';
import { VirtualCamera, makeProjection, CameraOptions } from '../../sim/camera';
import { CGT, KALMAN, TRACK, type CgtParams } from '../../sim/config';
import { clamp } from '../../sim/mathx';
import type { Gate, TrackState } from '../../sim/types';
import type { Sample } from './metrics';

/** Recorded pixels are never moved by the advisory gimbal commands. */
export class VideoTracker {
  readonly detector: BeaconDetector;
  readonly perception: FramePerception;
  readonly estimator: BeaconEstimator;
  readonly controller: GimbalController;
  /** Dark-Horse: 'cgt' = two-gate association + time-based lock with miss tolerance. */
  readonly policy: 'baseline' | 'cgt';
  readonly cgt: CgtParams | null;
  /** Angle of one VIDEO pixel in the tracker's angular model, deg. */
  private readonly ifovVideoDeg: number;
  private goodTime = 0;
  private missTime = 0;
  readonly actuator: Actuator;
  lastActuation: Actuation | null = null;
  readonly fixedCamera: VirtualCamera;
  readonly advisoryGimbal: VirtualCamera;
  private projection = makeProjection();
  private state: TrackState = 'SCANNING';
  private consecutive = 0;
  private hadLock = false;
  private everLocked = false;
  private lostAt: number | null = null;
  private lastReacquisition: number | null = null;
  private wasLocked = false;
  readonly greenProfile?: GreenLaserProfile;
  /** EXPERIMENTAL, NOT PROMOTED (Phase 3): 'full_frame' searches the whole recording once the
   *  estimate has coasted past the miss tolerance. Default 'gate' = unchanged behaviour.
   *  Phase 4C: 'full_frame' is KILLED for the PS path (eval-03, third failure of rule 2). 'coverage' (E1)
   *  stays EXPERIMENTAL: PS-max loss 1.5-6.6 %, but false-lock frames up in 3 of 12 videos (limit 2). */
  readonly coastSearch: 'gate' | 'full_frame' | 'coverage';
  /** Phase 4C H1 (EXPERIMENTAL): 'innovation' sizes the detection ROI from sqrt(P- + R), with R floored at the
   *  declared jitter bound J^2/3 (CGT jitterBoundPx), instead of the state sigma only. Default 'state' = unchanged.
   *  Phase 4C outcome: EXPERIMENTAL, not promoted. PS-max loss -23 pp on eval-03, but it failed its guards
   *  (accepted error 1.742 px > 1.5; noise-video detection -1.65 pp). docs/phase4c/results/EXP_A_EVAL03.md. */
  readonly roiMode: 'state' | 'innovation';
  observation: Omit<VideoObservation, 'source_timestamp_s' | 'processing_fps'> | null = null;

  constructor(readonly width: number, readonly height: number, options: CameraOptions & {beaconGeometry?:BeaconGeometry; policy?: 'baseline' | 'cgt'; cgt?: Partial<CgtParams>; impulseFilter?: 'roi_median'; coastSearch?: 'gate' | 'full_frame' | 'coverage'; roiMode?: 'state' | 'innovation'} = {}, green?: GreenOptions, actuator?: Actuator) {
    this.fixedCamera = new VirtualCamera(0, 0, options);
    this.policy = options.policy ?? 'baseline';
    this.coastSearch = options.coastSearch ?? 'gate';
    this.roiMode = options.roiMode ?? 'state';
    this.cgt = this.policy === 'cgt' ? { ...(CGT as unknown as CgtParams), ...options.cgt } : null;
    this.ifovVideoDeg = (Math.atan(1 / this.fixedCamera.focal) * 180 / Math.PI) * this.fixedCamera.width / width;
    this.estimator = new BeaconEstimator(this.cgt ? { params: this.cgt, ifovDeg: this.ifovVideoDeg } : null);
    this.advisoryGimbal = new VirtualCamera(0, 0, options);
    this.actuator = actuator ?? new VirtualGimbal(this.advisoryGimbal);
    this.controller = new GimbalController(this.advisoryGimbal.maxRate, this.actuator.limits.pan_rate_deg_s, this.actuator.limits.tilt_rate_deg_s);
    if (!Number.isInteger(width) || !Number.isInteger(height) || width < 16 || height < 16 || width * height > 4_194_304) throw new Error('Unsupported video dimensions');
    // impulseFilter: the detector's existing ROI median (PS benchmark path); absent = unchanged behaviour.
    this.detector = new BeaconDetector(width, height, options.beaconGeometry, options.impulseFilter);
    if (green) this.greenProfile = new GreenLaserProfile(width, height, green);
    this.perception = new FramePerception(this.fixedCamera, this.estimator, width, height, (gray, gate, frame) =>
      this.greenProfile ? this.greenProfile.detect(frame.pixels, gate, frame.timestampSec) : this.detector.detect(gray, gate));
  }

  private pixel(az: number, el: number): { x: number; y: number } | null {
    const p = makeProjection();
    this.fixedCamera.project(az, el, p, true);
    return p.inFront && Number.isFinite(p.u) && Number.isFinite(p.v) ? { x: (p.u+.5)*this.width/this.fixedCamera.width-.5, y: (p.v+.5)*this.height/this.fixedCamera.height-.5 } : null;
  }

  processFrame(frame: SourceFrame, reference?: { u: number; v: number }, gray = grayPixels(frame)): Sample {
    return this.process(gray, frame.seq, frame.timestampSec, frame.predictionDtSec, reference, frame.pixelFormat === 'rgb24' ? frame.pixels : undefined, frame);
  }

  process(gray: Uint8ClampedArray, seq: number, t: number, dt: number, reference?: { u: number; v: number }, rgb?: Uint8ClampedArray, input?: SourceFrame): Sample {
    if (gray.length !== this.width * this.height) throw new Error('Grayscale frame size mismatch');
    if (!Number.isFinite(dt) || dt <= 0 || dt > 2) throw new Error('Invalid video frame interval');
    const started = performance.now();
    this.estimator.predict(dt);
    let gate: Gate | null = null;
    if (this.estimator.initialized) {
      this.fixedCamera.project(this.estimator.az.angle, this.estimator.el.angle, this.projection);
      if (this.projection.inFront) {
        const ifovCam = Math.atan(1 / this.fixedCamera.focal) * 180 / Math.PI, scale = Math.max(this.width / this.fixedCamera.width, this.height / this.fixedCamera.height);
        const stateVar = Math.max(this.estimator.az.p00, this.estimator.el.p00);
        // H1: innovation covariance P- + R (R = max(SNR floor, R-hat, declared-jitter floor)), deg^2.
        const rJ = this.cgt ? (this.cgt.jitterBoundPx * this.ifovVideoDeg) ** 2 / 3 : 0;
        const sigmaDeg = this.roiMode === 'innovation' ? Math.sqrt(Math.max(0, stateVar) + Math.max(KALMAN.rBase, this.estimator.rHatAz, this.estimator.rHatEl, rJ)) : Math.max(this.estimator.az.sigma, this.estimator.el.sigma);
        const rRaw = sigmaDeg / ifovCam * scale * TRACK.gateSigmaK + 10, rMax = TRACK.gateMax * Math.max(1, this.width / this.fixedCamera.width);
        gate = {
          u: (this.projection.u + 0.5) * this.width / this.fixedCamera.width - 0.5,
          v: (this.projection.v + 0.5) * this.height / this.fixedCamera.height - 0.5,
          r: clamp(rRaw, TRACK.gateMin, rMax),
        };
        // E1 (EXPERIMENTAL): coverage trigger. While coasting, once the uncertainty gate no longer fits the
        // clamped ROI, search the whole frame instead of waiting for the coast timer.
        if (this.coastSearch === 'coverage' && this.estimator.coastTime > 0 && rRaw > rMax) gate = { ...gate, r: Math.max(this.width, this.height) };
      }
    }
    if (gate && this.coastSearch === 'full_frame' && this.estimator.coastTime > (this.cgt?.missToleranceS ?? 2 / 30) + 1e-9)
      gate = { ...gate, r: Math.max(this.width, this.height) };
    const predicted = this.estimator.initialized ? this.pixel(this.estimator.az.angle, this.estimator.el.angle) : null;
    if (this.greenProfile && !rgb) throw new Error('Green laser profile requires RGB');
    const inputFrame: SourceFrame = input ?? { pixels: rgb ?? gray, pixelFormat: rgb ? 'rgb24' : 'gray', width: this.width, height: this.height, seq, index: seq-1, timestampSec: t, sourceTimestampSec: t, durationSec: dt, predictionDtSec: dt, source: {kind:'mp4',pixelFormat:rgb?'rgb24':'gray',width:this.width,height:this.height,sourceWidth:this.width,sourceHeight:this.height,scaleX:1,scaleY:1,fps:1/dt,expectedFrames:null,durationSec:null,startTimeSec:0,rotationDeg:0,displayMatrix:null} };
    const detection = this.perception.detect(inputFrame, gate, gray);
    let accepted = false, recoveryReset = false;
    const snrThreshold = this.greenProfile
      ? (this.hadLock ? this.greenProfile.options.track_snr_db : this.greenProfile.options.acquire_snr_db)
      : (this.hadLock ? TRACK.minTrackSnrDb : TRACK.minAcquireSnrDb);
    if (detection && (!this.greenProfile || detection.snrDb >= snrThreshold)) {
      // A repeated strong candidate rejected by the old estimate can request
      // reacquisition. Reset, then use the existing acquisition dwell; never
      // force an outlier through the innovation gate or jump straight to lock.
      if (this.greenProfile?.recoveryReady && this.estimator.initialized) {
        this.estimator.reset(); this.controller.reset(); this.consecutive=0;
        this.hadLock=false; recoveryReset=true;
      }
    }
    accepted = this.perception.update(detection, dt, true, !this.greenProfile || (detection?.snrDb ?? -Infinity) >= snrThreshold);

    this.greenProfile?.feedback(accepted);
    if (accepted && detection) this.detector.noteAccepted(detection.fluxSum);
    const good = accepted && (detection?.snrDb ?? -99) >= snrThreshold;
    this.consecutive = good ? this.consecutive + 1 : 0;
    // Video lock is persistent measurement association, independent of image centre.
    // Reuse core dwell constants, but do not impose a PTZ pointing lock on a fixed recording.
    if (this.cgt) {
      // T1-B for recordings: dwell in seconds; a TRACKING association survives
      // misses up to missToleranceS (2 frames at 30 Hz) instead of dropping on one.
      const eps = 1e-9;
      if (good) {
        this.goodTime += dt; this.missTime = 0;
        const needed = this.hadLock ? this.cgt.reacquireDwellS : this.cgt.lockDwellS;
        this.state = this.state === 'TRACKING' || this.goodTime >= needed - eps ? 'TRACKING' : 'ACQUIRING';
        if (this.state === 'TRACKING') this.hadLock = true;
      } else {
        this.goodTime = 0; this.missTime += dt;
        if (!(this.state === 'TRACKING' && this.missTime <= this.cgt.missToleranceS + this.cgt.missToleranceSlackFrames * dt + eps)) this.state = this.estimator.initialized ? 'DEGRADED' : 'SCANNING';
      }
    } else if (good) {
      const needed = this.hadLock ? TRACK.reacquireDwell : TRACK.lockDwell;
      this.state = this.consecutive >= needed ? 'TRACKING' : 'ACQUIRING';
      if (this.state === 'TRACKING') this.hadLock = true;
    } else this.state = this.estimator.initialized ? 'DEGRADED' : 'SCANNING';
    if (this.estimator.coastTime > TRACK.maxCoast) {
      this.estimator.reset();
      this.controller.reset();
      this.state = 'SCANNING';
      this.hadLock = false;
    }

    let azCmd = 0, elCmd = 0, requestedAz = 0, requestedEl = 0;
    const feedback = this.actuator.read();
    if (this.estimator.initialized) {
      const command = this.controller.compute(dt, this.estimator.az.angle - feedback.encoder_pan_deg, this.estimator.el.angle - feedback.encoder_tilt_deg, this.estimator.az.rate, this.estimator.el.rate, feedback.pan_rate_deg_s, feedback.tilt_rate_deg_s, this.state === 'TRACKING' && accepted);
      azCmd = command.azCmd;
      elCmd = command.elCmd; requestedAz = command.requestedAz; requestedEl = command.requestedEl;
    }
    this.lastActuation = this.actuator.apply(dt, {pan_deg_s:requestedAz,tilt_deg_s:requestedEl});
    const locked = this.state === 'TRACKING';
    if (this.wasLocked && !locked) this.lostAt = t;
    if (locked) {
      if (this.lostAt !== null) { this.lastReacquisition = t - this.lostAt; this.lostAt = null; }
      this.everLocked = true;
    }
    this.wasLocked = locked;
    const valid = this.estimator.initialized;
    const estimate = valid ? this.pixel(this.estimator.az.angle, this.estimator.el.angle) : null;
    const ahead = valid ? this.pixel(this.estimator.az.angle + this.estimator.az.rate * .001, this.estimator.el.angle + this.estimator.el.rate * .001) : null;
    const appliedPosition = this.actuator.read();
    const gimbal = this.pixel(appliedPosition.pan_deg, appliedPosition.tilt_deg);
    const selected = this.greenProfile?.candidates.find(c => c.id === this.greenProfile?.selectedId);
    this.observation = {
      recovery_reset: recoveryReset,
      candidates: this.greenProfile?.candidates ?? this.detector.candidateBoxes.reduce<import('./video-observation').VideoCandidate[]>((all, _, i, boxes) => {
        if (i % 4 === 0) all.push({ id: i / 4, box: [boxes[i], boxes[i+1], boxes[i+2], boxes[i+3]], x: boxes[i]+boxes[i+2]/2, y: boxes[i+1]+boxes[i+3]/2, area: null, halo: null, contrast: null, gradient: null, compactness: null, quality: null });
        return all;
      }, []),
      selected_id: this.greenProfile?.selectedId ?? null,
      confidence: selected?.quality ?? null,
      confidence_kind: selected ? 'heuristic_evidence_score' : 'unavailable',
      predicted_x: predicted?.x ?? null, predicted_y: predicted?.y ?? null,
      velocity_x_px_s: estimate && ahead ? (ahead.x-estimate.x)/.001 : null,
      velocity_y_px_s: estimate && ahead ? (ahead.y-estimate.y)/.001 : null,
      innovation_x_px: detection && predicted ? detection.u-predicted.x : null,
      innovation_y_px: detection && predicted ? detection.v-predicted.y : null,
      nis_x: detection && predicted ? this.estimator.az.nis : null,
      nis_y: detection && predicted ? this.estimator.el.nis : null,
      boresight_x_px: detection ? detection.u-(this.width-1)/2 : null,
      boresight_y_px: detection ? detection.v-(this.height-1)/2 : null,
      display_state: this.state === 'SCANNING' && this.everLocked ? 'LOST' : this.state === 'ACQUIRING' && this.everLocked ? 'REACQUIRING' : this.state,
      last_reacquisition_s: this.lastReacquisition,
      calibration_status: 'UNCALIBRATED',
      virtual_target_x: estimate ? (estimate.x-(this.width-1)/2)/(this.width/2) : null,
      virtual_target_y: estimate ? ((this.height-1)/2-estimate.y)/(this.height/2) : null,
      virtual_gimbal_x: gimbal ? (gimbal.x-(this.width-1)/2)/(this.width/2) : 0,
      virtual_gimbal_y: gimbal ? ((this.height-1)/2-gimbal.y)/(this.height/2) : 0,
      tracker_policy: this.policy, decision: this.estimator.lastDecision,
      nis_pregate: this.cgt && Number.isFinite(this.estimator.nisJoint) ? this.estimator.nisJoint : null,
      r_hat_sigma_px: this.cgt ? Math.sqrt(Math.max(this.estimator.rHatAz, this.estimator.rHatEl)) / this.ifovVideoDeg : null,
      consistency: this.estimator.consistency,
    };
    return {
      seq, t, dt, state: this.state, detected: detection !== null, accepted,
      u: detection?.u ?? null, v: detection?.v ?? null,
      centroidErrorPx: reference && detection ? Math.hypot(detection.u - reference.u, detection.v - reference.v) : null,
      boresightOffsetPx: detection ? Math.hypot(detection.u - (this.width - 1) / 2, detection.v - (this.height - 1) / 2) : null,
      truthPointingErrorPx: null,
      processingMs: performance.now() - started, snrDb: detection?.snrDb ?? null,
      azCmdDegS: azCmd, elCmdDegS: elCmd,
    };
  }
}

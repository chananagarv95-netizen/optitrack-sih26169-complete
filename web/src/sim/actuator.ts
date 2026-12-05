import {clamp} from './mathx';
import type {VirtualCamera} from './camera';
export interface RateCommand { pan_deg_s: number; tilt_deg_s: number }
export interface ActuatorLimits {
  pan_rate_deg_s: number; tilt_rate_deg_s: number;
  pan_acceleration_deg_s2: number; tilt_acceleration_deg_s2: number;
}
export interface ActuatorFeedback {
  pan_deg: number; tilt_deg: number; encoder_pan_deg: number; encoder_tilt_deg: number;
  pan_rate_deg_s: number; tilt_rate_deg_s: number;
}
export interface Actuation {
  requested: RateCommand; rate_limited: RateCommand; applied: RateCommand;
  acceleration_deg_s2: {pan_deg_s2: number; tilt_deg_s2: number};
  pan_saturated: boolean; tilt_saturated: boolean;
}
/** Adapter contract only; no physical actuator implementation or dependencies.
 * apply must enforce limits and return command/feedback evidence. A future
 * adapter can use limitRates with its own measured feedback and transport. */
export interface Actuator {
  readonly kind: 'virtual' | 'physical';
  readonly limits: ActuatorLimits;
  read(): ActuatorFeedback;
  apply(dt: number, command: RateCommand): Actuation;
  reset(): void;
}
/** Existing rate saturation -> first-order lag -> acceleration saturation ->
 * integrated rate. Ordering/math is retained, now explicit and independently
 * testable. applied is rate after dynamics, not a claim of measured hardware. */
export function limitRates(command: RateCommand, previous: RateCommand, dt: number, limits: ActuatorLimits, tau: number): Actuation {
  if (!Number.isFinite(dt) || dt <= 0 || !Number.isFinite(tau) || tau <= 0 ||
      Object.values(limits).some(v=>!Number.isFinite(v)||v<=0) ||
      [...Object.values(command),...Object.values(previous)].some(v=>!Number.isFinite(v))) throw new Error('Invalid actuator command, interval or limits');
  const axis=(requested:number,rate:number,maxRate:number,maxAcceleration:number)=>{
    const limited=clamp(requested,-maxRate,maxRate);
    let accel=(limited-rate)/tau, saturated=Math.abs(requested)>maxRate*.995;
    if(Math.abs(accel)>maxAcceleration){accel=Math.sign(accel)*maxAcceleration;saturated=true;}
    const applied=clamp(rate+accel*dt,-maxRate,maxRate);
    return {limited,applied,acceleration:(applied-rate)/dt,saturated};
  };
  const pan=axis(command.pan_deg_s,previous.pan_deg_s,limits.pan_rate_deg_s,limits.pan_acceleration_deg_s2);
  const tilt=axis(command.tilt_deg_s,previous.tilt_deg_s,limits.tilt_rate_deg_s,limits.tilt_acceleration_deg_s2);
  return {requested:{...command},rate_limited:{pan_deg_s:pan.limited,tilt_deg_s:tilt.limited},applied:{pan_deg_s:pan.applied,tilt_deg_s:tilt.applied},acceleration_deg_s2:{pan_deg_s2:pan.acceleration,tilt_deg_s2:tilt.acceleration},pan_saturated:pan.saturated,tilt_saturated:tilt.saturated};
}
/** Wraps the existing virtual camera dynamics; does not replace the camera. */
export class VirtualGimbal implements Actuator {
  readonly kind='virtual' as const;
  constructor(readonly camera: VirtualCamera) {}
  get limits(): ActuatorLimits {return {pan_rate_deg_s:this.camera.maxAzRate,tilt_rate_deg_s:this.camera.maxElRate,pan_acceleration_deg_s2:this.camera.maxAzAccel,tilt_acceleration_deg_s2:this.camera.maxElAccel};}
  read():ActuatorFeedback{return {pan_deg:this.camera.az,tilt_deg:this.camera.el,encoder_pan_deg:this.camera.encoderAz,encoder_tilt_deg:this.camera.encoderEl,pan_rate_deg_s:this.camera.azRate,tilt_rate_deg_s:this.camera.elRate};}
  apply(dt:number,command:RateCommand){this.camera.integrate(dt,command.pan_deg_s,command.tilt_deg_s);return this.camera.lastActuation!;}
  reset(){this.camera.reset();}
}

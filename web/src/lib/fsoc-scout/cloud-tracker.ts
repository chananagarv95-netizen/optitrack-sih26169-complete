import { createHmac, timingSafeEqual } from 'node:crypto';
import { z } from 'zod';
import { VideoTracker } from './video-tracker';
import { analysisSize } from './browser-frame-tracker';
import { FLASHLIGHT, GREEN_DEFAULTS, GREEN_LIVE, RED_LIVE } from '../../sim/green-laser';

/** Same profile set the on-device worker offers, so switching execution keeps the target. */
const GREEN = { green_laser: GREEN_DEFAULTS, green_live: GREEN_LIVE, red_live: RED_LIVE, flashlight: FLASHLIGHT, legacy: undefined } as const;

// Stateless server continuation: signed state moves between invocations, so a
// different Vercel instance can continue the exact same estimator and controller.
type Json = null | boolean | number | string | Json[] | { [key: string]: Json };
const fields = ['state','consecutive','hadLock','everLocked','lostAt','lastReacquisition','wasLocked','estimator','controller','advisoryGimbal','greenProfile'] as const;
function snapshot(value: unknown, field?: string): Json | undefined {
  if (value === null || typeof value === 'boolean' || typeof value === 'string') return value;
  if (typeof value === 'number') { if (!Number.isFinite(value)) throw Error('Non-finite tracking state'); return value; }
  if (ArrayBuffer.isView(value)) return value.byteLength <= 256 ? Array.from(value as unknown as ArrayLike<number>) : undefined;
  if (Array.isArray(value)) return value.map(v=>snapshot(v) ?? null);
  if (typeof value !== 'object') return undefined;
  const result: { [key: string]: Json } = {};
  for (const [key,v] of Object.entries(value)) {
    if (['candidates','verifyCandidates','mlRejectedIds'].includes(key)) continue;
    if (field === 'greenProfile' && key === 'previous' && Array.isArray(v)) {
      // Association reads only these six values from the previous evidence.
      // Rejected components can have aspect=Infinity (no bright core); their
      // diagnostic geometry is not tracking state and must not be persisted.
      result[key] = v.map(({x,y,track_id,age,vx,vy}) => snapshot({x,y,track_id,age,vx,vy})!);
      continue;
    }
    const saved = snapshot(v); if (saved !== undefined) result[key] = saved;
  }
  return result;
}
function restore(target: Record<string, unknown>, state: Record<string, Json>) {
  for (const [key,value] of Object.entries(state)) {
    if (!Object.hasOwn(target,key) || ['__proto__','constructor','prototype'].includes(key)) continue;
    const current=target[key];
    if (ArrayBuffer.isView(current) && Array.isArray(value)) (current as unknown as {set(v: number[]): void}).set(value as number[]);
    else if (value && !Array.isArray(value) && typeof value==='object' && current && typeof current==='object') restore(current as Record<string,unknown>,value);
    else target[key]=value;
  }
}
export const CloudFrameSchema = z.object({
  rgb: z.string().max(640*480*4),
  timestamp: z.number().finite().nonnegative().max(86400),
  profile: z.enum(['green_laser','green_live','red_live','flashlight','legacy']).default('green_laser'),
  continuation: z.string().max(1_000_000).nullable().optional(),
}).strict();
function key() {
  const secret=process.env.FSOC_CLOUD_STATE_KEY;
  if (!secret && process.env.VERCEL) throw Error('Cloud tracker signing key is not configured');
  return secret || 'local-development-only-not-for-public-use';
}
const sign=(body:string)=>createHmac('sha256',key()).update(body).digest('base64url');
export function trackCloudFrame(input: z.infer<typeof CloudFrameSchema>) {
  // The analysis size is a property of the profile, so the hosted tracker and
  // the on-device worker always measure the same pixels.
  const [w,h]=analysisSize(input.profile);
  const bytes=Buffer.from(input.rgb,'base64');
  if(bytes.length!==w*h*3) throw Error(`Expected one ${w}×${h} RGB frame`);
  const tracker=new VideoTracker(w,h,{},GREEN[input.profile]);
  let seq=1,dt=1/30,reset=false;
  if(input.continuation) {
    const [body,signature,...extra]=input.continuation.split('.');
    const expected=Buffer.from(sign(body));const supplied=Buffer.from(signature||'');
    if(extra.length||expected.length!==supplied.length||!timingSafeEqual(expected,supplied))throw Error('Invalid tracking continuation');
    const saved=JSON.parse(Buffer.from(body,'base64url').toString()) as {version:number;expires:number;profile:string;seq:number;t:number;state:Record<string,Json>};
    if(saved.version!==1||saved.expires<Date.now()||saved.profile!==input.profile) throw Error('Tracking session expired or profile changed; restart capture');
    dt=input.timestamp-saved.t;
    if(dt<=0) throw Error('Capture timestamp must increase');
    seq=saved.seq+1;
    // Long camera/network pauses start a new association; never invent missing frames.
    if(dt>2){reset=true;dt=1/30;}else restore(tracker as unknown as Record<string,unknown>,saved.state);
  }
  const rgb=new Uint8ClampedArray(bytes),gray=new Uint8ClampedArray(w*h);
  for(let i=0;i<gray.length;i++)gray[i]=Math.round(.299*rgb[3*i]+.587*rgb[3*i+1]+.114*rgb[3*i+2]);
  const sample=tracker.process(gray,seq,input.timestamp,dt,undefined,GREEN[input.profile]?rgb:undefined);
  const state:Record<string,Json>={};
  for(const field of fields){const saved=snapshot((tracker as unknown as Record<string,unknown>)[field],field);if(saved!==undefined)state[field]=saved;}
  const body=Buffer.from(JSON.stringify({version:1,expires:Date.now()+15*60_000,profile:input.profile,seq,t:input.timestamp,state})).toString('base64url');
  if(body.length>900_000)throw Error('Scene has too many candidates for hosted continuation; use the local full-resolution backend');
  return { sample, observation:tracker.observation, reset, continuation:body+'.'+sign(body), execution:'Vercel server tracking',width:w,height:h };
}

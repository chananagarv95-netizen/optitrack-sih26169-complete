import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
const require=createRequire(import.meta.url);
const root=resolve(process.argv[2]||'/private/tmp/optitrack-cloud-check');
const {trackCloudFrame}=require(root+'/lib/fsoc-scout/cloud-tracker.js');
const {VideoTracker}=require(root+'/lib/fsoc-scout/video-tracker.js');
const {BrowserFrameTracker}=require(root+'/lib/fsoc-scout/browser-frame-tracker.js');
const {GREEN_DEFAULTS}=require(root+'/sim/green-laser.js');
const normalize=value=>JSON.parse(JSON.stringify(value, (k,v)=>k==='processingMs'||k==='detectorMs'?undefined:v));
// A dim green patch next to a white highlight has no eligible bright core.
// Its diagnostic aspect is Infinity; it must not break camera continuation.
{
 const direct=new VideoTracker(320,240,{},GREEN_DEFAULTS);
 const browser=new BrowserFrameTracker();
 let continuation;
 for(let f=0;f<30;f++) {
  const rgb=new Uint8ClampedArray(320*240*3).fill(10);
  for(let x=100;x<103;x++)rgb.set([0,60,0],(100*320+x)*3);
  rgb.set([240,240,240],(100*320+103)*3);
  if(f>=10)for(let y=150;y<159;y++)for(let x=160;x<169;x++)rgb.set([10,240,10],(y*320+x)*3);
  const gray=new Uint8ClampedArray(320*240);
  for(let i=0;i<gray.length;i++)gray[i]=Math.round(.299*rgb[3*i]+.587*rgb[3*i+1]+.114*rgb[3*i+2]);
  const sample=direct.process(gray,f+1,f/30,f?f/30-(f-1)/30:1/30,undefined,rgb);
  assert.ok(direct.observation.candidates.some(c=>c.aspect===Infinity&&c.rejection.includes('core_area')));
  const result=trackCloudFrame({rgb:Buffer.from(rgb).toString('base64'),timestamp:f/30,profile:'green_laser',continuation});
  const local=browser.process(rgb,f/30,'green_laser');
  assert.deepEqual(normalize(local.sample),normalize(sample));
  assert.deepEqual(normalize(local.observation),normalize(direct.observation));
  assert.deepEqual(normalize(result.sample),normalize(sample));
  assert.deepEqual(normalize(result.observation),normalize(direct.observation));
  continuation=result.continuation;
 }
 console.log(JSON.stringify({test:'rejected-core-camera-continuation',result:'PASS',frames:30,exact_non_timing_parity:true}));
}
for(const profile of ['green_laser','legacy']){
 const direct=new VideoTracker(320,240,{},profile==='green_laser'?GREEN_DEFAULTS:undefined);
 const browser=new BrowserFrameTracker();
 let continuation, last;
 for(let f=0;f<90;f++){
  const rgb=new Uint8ClampedArray(320*240*3),gray=new Uint8ClampedArray(320*240);
  for(let y=0;y<240;y++)for(let x=0;x<320;x++){
   const lit=!(f>30&&f<45)&&Math.abs(x-(70+f))<5&&Math.abs(y-110)<5;
   const i=y*320+x;rgb[i*3]=lit?profile==='legacy'?240:10:10;rgb[i*3+1]=lit?240:10;rgb[i*3+2]=lit?profile==='legacy'?240:10:10;
   gray[i]=Math.round(.299*rgb[i*3]+.587*rgb[i*3+1]+.114*rgb[i*3+2]);
  }
  last=trackCloudFrame({rgb:Buffer.from(rgb).toString('base64'),timestamp:f/30,profile,continuation});
  const sample=direct.process(gray,f+1,f/30,f?f/30-(f-1)/30:1/30,undefined,profile==='green_laser'?rgb:undefined);
  const local=browser.process(rgb,f/30,profile);
  assert.deepEqual(normalize(local.sample),normalize(sample),`${profile} browser frame ${f}`);
  assert.deepEqual(normalize(local.observation),normalize(direct.observation));
  assert.deepEqual(normalize(last.sample),normalize(sample),`${profile} frame ${f}`);
  assert.deepEqual(normalize(last.observation),normalize(direct.observation),`${profile} observation ${f}`);
  continuation=last.continuation;
 }
 const blank=Buffer.alloc(320*240*3).toString('base64');
 assert.throws(()=>trackCloudFrame({rgb:blank,timestamp:4,profile,continuation:continuation.slice(0,-2)+'xx'}),/Invalid/);
 assert.throws(()=>trackCloudFrame({rgb:blank,timestamp:0,profile,continuation}),/increase/);
 const reset=trackCloudFrame({rgb:blank,timestamp:10,profile,continuation});assert.equal(reset.reset,true);
 assert.throws(()=>browser.process(new Uint8ClampedArray(320*240*3),0,profile),/increase/);
 assert.equal(browser.process(new Uint8ClampedArray(320*240*3),10,profile).reset,true);
 console.log(JSON.stringify({profile,result:'PASS',frames:90,continuation_bytes:continuation.length,exact_non_timing_parity:true,tamper_rejected:true,pause_reset:true}));
}

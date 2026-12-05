import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {spawnSync} from 'node:child_process';
import {mkdirSync,writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
const require=createRequire(import.meta.url),root=resolve(import.meta.dirname,'..');
const {GreenLaserProfile,GREEN_DEFAULTS}=require(root+'/.backend/sim/green-laser.js');
const {VideoTracker}=require(root+'/.backend/lib/fsoc-scout/video-tracker.js');
const evidenceDir=process.env.FSOC_P0_EVIDENCE||'/private/tmp/optitrack-p0-20260920';mkdirSync(evidenceDir,{recursive:true});
export function fixture(w,h,bg=125,kind='small',x=w*.4,y=h*.45){
 const rgb=new Uint8ClampedArray(w*h*3);
 for(let yy=0;yy<h;yy++)for(let xx=0;xx<w;xx++) {
  const i=(yy*w+xx)*3,base=Math.min(255,bg+3*Math.sin(xx/7)*Math.cos(yy/9)),bloom=kind==='bloom',blur=kind==='blur';
  const d=(xx-x)**2/(blur?400:1)+(yy-y)**2;
  const halo=Math.exp(-d/(bloom?12000:32)),core=Math.exp(-d/(bloom?95:10));
  rgb[i]=Math.min(255,base*(1-halo*.35)+core*190);rgb[i+1]=Math.min(255,base+halo*(255-base));rgb[i+2]=Math.min(255,base*(1-halo*.35)+core*190);
  if(kind==='reflection'){rgb[i]=rgb[i+1]=rgb[i+2]=Math.min(255,base+halo*220);}
  // More intense white reflection never defines the target.
  if(Math.hypot(xx-w*.8,yy-h*.7)<8)rgb[i]=rgb[i+1]=rgb[i+2]=255;
 }
 return rgb;
}
const results={cases:[],walls:[],real_frames:[]};
for(const kind of ['small','bloom','reflection','blur']){
 const w=640,h=360,rgb=fixture(w,h,125,kind),p=new GreenLaserProfile(w,h),d=p.detect(rgb,null,0);
 if(kind==='reflection')assert.equal(d,null);else{assert.ok(d,JSON.stringify({kind,candidates:p.candidates}));assert.ok(Math.hypot(d.u-w*.4,d.v-h*.45)<4,JSON.stringify(d));}
 if(kind==='bloom'){const core=p.candidates.find(c=>c.id===p.selectedId);assert.ok(core.component_area>50000);assert.ok(core.core_area<core.component_area/10);}
 results.cases.push({kind,detection:d,selected:p.candidates.find(c=>c.id===p.selectedId)});
}
let Old;
if(process.env.FSOC_P0_BASELINE)Old=require(resolve(process.env.FSOC_P0_BASELINE,'sim/green-laser.js')).GreenLaserProfile;
for(const [wall,bg] of [['dark',25],['mid-grey',125],['white',210],['bright-white',245]]) {
 const w=1920,h=1080,rgb=fixture(w,h,bg,'bloom');
 const measure=C=>{const p=new C(w,h),times=[];let d;for(let i=0;i<12;i++){const t=performance.now();d=p.detect(rgb,null,i/30);if(i>=2)times.push(performance.now()-t);}const mean=times.reduce((a,b)=>a+b,0)/times.length;return{mean_ms:mean,fps:1000/mean,detected:!!d,candidates:p.candidates.length};};
 results.walls.push({wall,before:Old?measure(Old):null,after:measure(GreenLaserProfile)});
}
// Exact observed development frame: ROI is a coarse manual identity region,
// not a point-accurate centroid ground truth or an independent held-out test.
if(process.env.FSOC_REAL_FRAME){const path=process.env.FSOC_REAL_FRAME;const raw=spawnSync('ffmpeg',['-v','error','-i',path,'-f','rawvideo','-pix_fmt','rgb24','pipe:1'],{maxBuffer:20*1024**2});assert.equal(raw.status,0);const p=new GreenLaserProfile(1920,1080),d=p.detect(new Uint8ClampedArray(raw.stdout),null,7);assert.ok(d&&d.u>700&&d.u<820&&d.v>410&&d.v<520,JSON.stringify({d,c:p.candidates}));const reflection=p.candidates.find(c=>Math.abs(c.x-1154)<30&&Math.abs(c.y-622)<30);assert.ok(reflection.snr_db>d.snrDb);assert.ok(reflection.quality<p.candidates.find(c=>c.id===p.selectedId).quality);results.real_frames.push({path,selected:d,candidates:p.candidates});}
// Fast jump: existing estimator must reject initially, then explicit recovery
// and normal dwell must restore lock, with no change to the legacy estimator.
const tracker=new VideoTracker(640,360,{},GREEN_DEFAULTS),gray=new Uint8ClampedArray(640*360);let resets=0;const states=[];
for(let i=0;i<100;i++){const rgb=fixture(640,360,100,'small',i<35?170:440,170);const s=tracker.process(gray,i+1,i/30,1/30,undefined,rgb);states.push(s.state);resets+=Number(tracker.observation.recovery_reset);}
assert.ok(states.slice(20,35).includes('TRACKING'));assert.equal(states.at(-1),'TRACKING');assert.ok(resets>=1);results.large_jump={resets,final_state:states.at(-1)};
// Explicit metric separation, without an oracle visibility stream.
const {PerformanceLog}=require(root+'/.backend/lib/fsoc-scout/metrics.js');
const metrics=new PerformanceLog();for(let i=0;i<7;i++)metrics.add({seq:i+1,t:i,dt:1,state:i===1||i===6?'TRACKING':'DEGRADED',detected:i<2||i>=5,accepted:i<2||i>=5,u:null,v:null,centroidErrorPx:null,boresightOffsetPx:null,truthPointingErrorPx:null,processingMs:1,snrDb:null,azCmdDegS:0,elCmdDegS:0});
const event=metrics.summary(1).recoveryEvents[0];assert.equal(event.observed_outage_s,3);assert.equal(event.recovery_after_detection_s,1);assert.equal(event.total_reacquisition_s,4);results.recovery_metric=event;
writeFileSync(evidenceDir+'/green-p0.json',JSON.stringify(results,null,2));console.log(JSON.stringify({result:'PASS',...results},null,2));

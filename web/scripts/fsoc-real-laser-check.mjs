// SYNTHETIC regression evidence only. This does not validate a physical laser.
import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { once } from 'node:events';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { join } from 'node:path';
const base=process.env.FSOC_TEST_URL||'http://127.0.0.1:14010';
const directory=process.env.FSOC_DEMO_TEST_DIR||'/private/tmp/optitrack-real-laser-milestone/evidence';
await mkdir(directory,{recursive:true});
const path=join(directory,'SYNTHETIC-green-wall-occlusion.mp4');
const w=640,h=360,fps=30,frames=270;
const child=spawn('ffmpeg',['-y','-v','error','-f','rawvideo','-pix_fmt','rgb24','-s',`${w}x${h}`,'-r',String(fps),'-i','pipe:0','-an','-c:v','libx264','-crf','16','-pix_fmt','yuv420p',path],{stdio:['pipe','ignore','pipe']});
let fferr='';child.stderr.on('data',b=>fferr+=b);
const finished=once(child,'close');
const truth=[];
for(let i=0;i<frames;i++){
 const t=i/fps, visible=!(t>=2.5&&t<5.5),x=160+35*Math.sin(t*1.1),y=170+20*Math.cos(t*.8);
 const image=Buffer.alloc(w*h*3);
 for(let yy=0;yy<h;yy++)for(let xx=0;xx<w;xx++){
  const j=(yy*w+xx)*3,bg=125+35*xx/w+4*Math.sin(xx/11)*Math.cos(yy/9);
  const spot=visible?Math.exp(-((xx-x)**2+(yy-y)**2)/18):0;
  const glare=150*Math.exp(-((xx-490)**2+(yy-140)**2)/90);
  image[j]=Math.min(255,bg+glare+spot*15);image[j+1]=Math.min(255,bg+glare+spot*180);image[j+2]=Math.min(255,bg+glare+spot*8);
 }
 truth.push({seq:i+1,t,visible,x,y});
 if(!child.stdin.write(image))await once(child.stdin,'drain');
}
child.stdin.end();assert.equal((await finished)[0],0,fferr);
const rotated=join(directory,'SYNTHETIC-green-wall-rotated.mp4');
const rotation=spawnSync('ffmpeg',['-y','-v','error','-display_rotation','90','-i',path,'-c','copy',rotated],{encoding:'utf8'});assert.equal(rotation.status,0,rotation.stderr);
const irregular=join(directory,'SYNTHETIC-green-wall-vfr-offset.mp4');
const vfr=spawnSync('ffmpeg',['-y','-v','error','-i',path,'-vf','setpts=PTS+0.5*gte(N\\,60)/TB','-fps_mode','passthrough','-output_ts_offset','5','-c:v','libx264','-crf','16',irregular],{encoding:'utf8'});assert.equal(vfr.status,0,vfr.stderr);
async function api(path){const r=await fetch(base+path);assert.ok(r.ok,await r.clone().text());return r.json();}
async function upload(file,profile='green_laser'){
 const body=new FormData();body.append('config',JSON.stringify({mode:'video',realtime:false,target_profile:profile}));body.append('file',new Blob([await readFile(file)]),file.split('/').at(-1));
 const r=await fetch(base+'/api/video/analyze',{method:'POST',body});assert.equal(r.status,202,await r.clone().text());return r.json();
}
async function wait(id){for(let i=0;i<600;i++){const r=await api('/api/runs/'+id);if(['COMPLETED','FAILED','STOPPED'].includes(r.status)){assert.equal(r.status,'COMPLETED',JSON.stringify(r.error));return r;}await new Promise(r=>setTimeout(r,50));}throw Error('Run timeout');}
const run=await wait((await upload(path)).run_id);
const rows=(await api(`/api/runs/${run.run_id}/observations`)).rows;
assert.equal(rows.length,frames);assert.equal(run.source.pixel_format,'rgb24');assert.equal(run.metrics.centroidErrorPx.rmse,null);
assert.equal(run.source.media_sha256,createHash('sha256').update(await readFile(path)).digest('hex'));
const media=await fetch(base+`/api/runs/${run.run_id}/media`);assert.deepEqual(Buffer.from(await media.arrayBuffer()),await readFile(path));
const range=await fetch(base+`/api/runs/${run.run_id}/media`,{headers:{Range:'bytes=0-99'}});assert.equal(range.status,206);assert.equal((await range.arrayBuffer()).byteLength,100);
const badRange=await fetch(base+`/api/runs/${run.run_id}/media`,{headers:{Range:'bytes=999999999-'}});assert.equal(badRange.status,416);
assert.deepEqual(rows.map(r=>r.seq),truth.map(r=>r.seq));
const hidden=rows.filter(r=>r.t>=2.5&&r.t<5.5);assert.ok(hidden.every(r=>!r.detected));
const visible=rows.filter(r=>r.t<2.5||r.t>=5.5);assert.ok(visible.filter(r=>r.detected).length/visible.length>.95);
assert.ok(rows.some(r=>r.state==='TRACKING'));assert.ok(rows.some(r=>r.state==='DEGRADED'));assert.ok(rows.some(r=>r.video.display_state==='LOST'));assert.ok(rows.some(r=>r.video.display_state==='REACQUIRING'));
assert.ok(run.metrics.reacquisitionTimesSec.length>=1);
assert.ok(rows.every(r=>r.video.source_timestamp_s===r.t&&r.video.calibration_status==='UNCALIBRATED'));
assert.ok(rows.some(r=>r.video.innovation_x_px!==null));
const rr=await wait((await upload(rotated)).run_id);assert.equal(Math.abs(rr.source.rotation_deg),90);assert.equal(rr.source.width,w);assert.equal(rr.metrics.frames,frames);
const vr=await wait((await upload(irregular)).run_id),vs=(await api(`/api/runs/${vr.run_id}/observations`)).rows;
assert.equal(vr.metrics.frames,frames);assert.ok(vr.source.start_time_s>=4.9);assert.equal(vs[0].t,0);assert.ok(vs.some(r=>r.dt>.5));assert.equal(vs[0].video.source_timestamp_s,vr.source.start_time_s);
const errors=rows.filter(r=>r.detected&&truth[r.seq-1].visible).map(r=>Math.hypot(r.u-truth[r.seq-1].x,r.v-truth[r.seq-1].y));
const result={result:'PASS',kind:'SYNTHETIC ONLY; physical recording still required',run_id:run.run_id,rotated_run_id:rr.run_id,vfr_run_id:vr.run_id,fixture:path,frames,metrics:run.metrics,synthetic_reference_rmse_px:Math.sqrt(errors.reduce((s,e)=>s+e*e,0)/errors.length),states:[...new Set(rows.map(r=>r.video.display_state))],source:run.source};
await writeFile(join(directory,'regression-results.json'),JSON.stringify(result,null,2));await writeFile(join(directory,'truth.json'),JSON.stringify(truth));console.log(JSON.stringify(result,null,2));

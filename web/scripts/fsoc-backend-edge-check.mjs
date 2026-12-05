import assert from 'node:assert/strict';
import {readFile,writeFile} from 'node:fs/promises';
const base=process.env.FSOC_TEST_URL||'http://127.0.0.1:4010';
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function api(path,body){const r=await fetch(base+path,{method:body?'POST':'GET',headers:body?{'Content-Type':'application/json'}:undefined,body:body?JSON.stringify(body):undefined});assert.ok(r.ok,await r.clone().text());return r.json();}
async function wait(id,status='COMPLETED'){for(let i=0;i<400;i++){const r=await api('/api/runs/'+id);if(['COMPLETED','FAILED','STOPPED'].includes(r.status)){assert.equal(r.status,status,JSON.stringify(r.error));return r;}await sleep(50);}throw Error('Run timeout');}
async function upload(name,realtime){const form=new FormData();form.append('config',JSON.stringify({mode:'video',realtime}));form.append('file',new Blob([await readFile('scout-output/'+name)],{type:'video/mp4'}),name);const r=await fetch(base+'/api/video/analyze',{method:'POST',body:form});assert.equal(r.status,202);return r.json();}
const limits = (await api('/api/config')).limits;
const expectedSide = Math.floor(2000 * Math.min(1, Math.sqrt(limits.analysis_max_pixels / 4_000_000)));
const large = await wait((await upload('beacon-2000x2000-30fps.mp4', false)).run_id);
assert.equal(large.metrics.frames, 3);
assert.equal(large.source.source_width, 2000);
assert.equal(large.source.source_height, 2000);
assert.equal(large.source.width, expectedSide, 'Analysis dimensions match the advertised cap');
assert.equal(large.source.height, expectedSide);
assert.equal(large.source.scale_x, expectedSide / 2000);
assert.equal(large.source.scale_y, expectedSide / 2000);
assert.equal(large.metrics.detectionRatePercent, 100);
assert.ok(Math.abs((large.latest.centroid_x + 0.5) / large.source.scale_x - 0.5 - 700.8) < .3, 'Source centroid survives scaling');
const stop=await upload('beacon-640x480-30fps.mp4',true);for(let i=0;i<100;i++){const r=await api('/api/runs/'+stop.run_id);if(r.latest?.frame>=10)break;await sleep(20);}await api('/api/runs/'+stop.run_id+'/stop',{});const stopped=await wait(stop.run_id,'STOPPED');assert.ok(stopped.metrics.frames>=10&&stopped.metrics.frames<90);const csv=await (await fetch(base+'/api/runs/'+stop.run_id+'/report?format=csv')).text();assert.equal(csv.trim().split('\n').length,stopped.metrics.frames+1);
const r=await api('/api/runs',{mode:'simulation',motion:'figure8',duration_s:10,realtime:false,noise:{type:'gaussian',sigma:2},jitter_px_per_frame:1,fov_deg:{x:4,y:3},gimbal_rate_deg_s:5,seed:42});await api('/api/runs/'+r.run_id+'/start',{});const noisy=await wait(r.run_id);assert.equal(noisy.metrics.frames,300);assert.ok(noisy.metrics.acquisitionTimeSec!==null);assert.ok(noisy.metrics.centroidErrorPx.rmse<.3);const history=await api('/api/runs/'+r.run_id+'/telemetry?limit=600');assert.ok(history.rows.every(t=>Math.abs(t.azCmdDegS)<=5&&Math.abs(t.elCmdDegS)<=5&&Math.abs(t.pan_rate_deg_s)<=5&&Math.abs(t.tilt_rate_deg_s)<=5));
const output={result:'PASS',scaled_video:large,stopped_video:stopped,gaussian_jitter:noisy};await writeFile('scout-output/backend-edge-validation.json',JSON.stringify(output,null,2));console.log(JSON.stringify({result:'PASS',video_frames:large.metrics.frames,source_width:large.source.source_width,analysis_width:large.source.width,stop_frames:stopped.metrics.frames,gaussian_jitter_metrics:noisy.metrics},null,2));

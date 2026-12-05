import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { performance } from 'node:perf_hooks';
const require=createRequire(import.meta.url);
const root=resolve(import.meta.dirname,'..');
const {VirtualCamera,makeProjection}=require(root+'/.backend/sim/camera.js');
const {TrackingEngine}=require(root+'/.backend/sim/engine.js');
const {Target}=require(root+'/.backend/sim/target.js');
const {makeRng}=require(root+'/.backend/sim/mathx.js');
const {SimulationSchema}=require(root+'/.backend/backend/schema.js');
const {PixelPipeline,poissonTable,samplePoisson}=require(root+'/.backend/backend/pixels.js');
const base=process.env.FSOC_TEST_URL||'http://127.0.0.1:4010';
const evidence={};
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function request(path,method='GET',body){const r=await fetch(base+path,{method,headers:body?{'Content-Type':'application/json'}:undefined,body:body?JSON.stringify(body):undefined});const text=await r.text();let data;try{data=JSON.parse(text)}catch{data=text}return {status:r.status,data,headers:r.headers};}
async function okay(path,method='GET',body){const r=await request(path,method,body);assert.ok(r.status<300,JSON.stringify(r));return r.data;}
async function finish(id){for(let i=0;i<600;i++){const r=await okay('/api/runs/'+id);if(['COMPLETED','FAILED','STOPPED'].includes(r.status)){assert.equal(r.status,'COMPLETED',JSON.stringify(r.error));return r;}await sleep(100);}throw Error('timeout '+id);}
async function run(config){const r=await okay('/api/runs','POST',{mode:'simulation',realtime:false,...config});assert.equal(r.status,'CREATED');await okay('/api/runs/'+r.run_id+'/start','POST',{});return r.run_id;}
// Scientific boundary: unprojection cannot read disturbed pointing.
const cam=new VirtualCamera(1,2,{width:640,height:480,fovX:4,fovY:3,maxRate:5});
const before=cam.unproject(120,140);cam.distAz=4;cam.distEl=-3;
assert.deepEqual(cam.unproject(120,140),before);
const a=cam.project(2,2,makeProjection(),true);cam.distAz=-10;
assert.deepEqual(cam.project(2,2,makeProjection(),true),a);
const imageProjection=cam.project(2,2,makeProjection());assert.notEqual(imageProjection.u,a.u);
for(let i=0;i<600;i++)cam.integrate(1/60,100,-100);
assert.ok(Math.abs(cam.azRate)<=5&&Math.abs(cam.elRate)<=5);
for(const trajectory of ['circular','figure8']){const t=new Target();t.reset(trajectory,0,0,42);const p=t.step(2);const next=t.step(0.00001);assert.ok(Math.abs((next.az-p.az)/0.00001-p.azRate)<0.00001);assert.ok(Math.abs((next.el-p.el)/0.00001-p.elRate)<0.00001);}
const rng=makeRng(42),table=poissonTable(30);let sum=0,sq=0;for(let i=0;i<100000;i++){const x=samplePoisson(table,rng());sum+=x;sq+=x*x;}assert.ok(Math.abs(sum/100000-30)<.15);assert.ok(Math.abs(sq/100000-(sum/100000)**2-30)<.6);
evidence.poisson={mean:sum/100000,variance:sq/100000-(sum/100000)**2};
function image(config){const c=SimulationSchema.parse(config),p=new PixelPipeline(c);const gray=new Uint8ClampedArray(c.resolution.width*c.resolution.height).fill(100);p.process(gray,c.resolution.width,c.resolution.height);return gray;}
const salt=image({noise:{type:'salt_pepper',probability:.1}});const corrupted=salt.filter(x=>x===0||x===255).length/salt.length;assert.ok(corrupted>.095&&corrupted<.105);assert.deepEqual(salt,image({noise:{type:'salt_pepper',probability:.1}}));assert.notDeepEqual(salt,image({seed:43,noise:{type:'salt_pepper',probability:.1}}));
for(const config of [{noise:{type:'gaussian',sigma:2}},{noise:{type:'poisson',photons_per_dn:2}},{atmosphere:'haze'},{atmosphere:'fog'},{atmosphere:'rain'},{atmosphere:'low_light'}])assert.notDeepEqual(image(config),image({}));
const health=await okay('/api/health');assert.equal(health.status,'ok');assert.ok(health.decoder.ffmpeg&&health.decoder.ffprobe);evidence.health=health;
for(const config of [{duration_s:-1},{noise:{type:'gaussian',sigma:40}},{magic:1},{fov_deg:{x:0,y:3}},{gimbal_rate_deg_s:0},{occlusion:{start_s:9,duration_s:5},duration_s:10}])assert.equal((await request('/api/config/validate','POST',config)).status,400);
assert.equal((await request('/api/runs/00000000-0000-4000-8000-000000000000')).status,404);
const id=await run({duration_s:10,motion:'figure8'});const done=await finish(id);assert.equal(done.metrics.frames,300);assert.ok(done.metrics.centroidErrorPx.samples>200);assert.ok(done.metrics.acquisitionTimeSec!==null);assert.ok(done.latest.estimated_x!==null);assert.ok(Math.abs(done.latest.azCmdDegS)<=5);evidence.simulation=done;
assert.equal((await request('/api/runs/'+id+'/start','POST',{})).status,409);
const csv=await request('/api/runs/'+id+'/report?format=csv');assert.equal(csv.status,200);assert.equal(csv.data.trim().split('\n').length,301);assert.match(csv.data,/estimated_x/);assert.match(csv.headers.get('content-disposition'),/attachment/);
const report=await okay('/api/runs/'+id+'/report');assert.equal(report.config_hash,done.config_hash);assert.equal(report.metrics.frames,300);assert.ok(report.engine_version);
const repeat=await finish(await run({duration_s:10,motion:'figure8'}));assert.equal(repeat.metrics.centroidErrorPx.rmse,done.metrics.centroidErrorPx.rmse);assert.equal(repeat.metrics.lockRetentionPercent,done.metrics.lockRetentionPercent);
// A larger second worker must not starve HTTP health or stop controls.
const live=await run({duration_s:8,realtime:true,motion:'circular',noise:{type:'poisson',photons_per_dn:1}});
const second=await run({duration_s:8,realtime:true,motion:'figure8',noise:{type:'salt_pepper',probability:.1},preprocess:'median3'});
const queued=await run({duration_s:2,realtime:false});assert.equal((await okay('/api/runs/'+queued)).status,'QUEUED');
const latencies=[];for(let i=0;i<20;i++){const start=performance.now();await okay('/api/health');latencies.push(performance.now()-start);await sleep(20);}evidence.health_under_load_ms={max:Math.max(...latencies),mean:latencies.reduce((a,b)=>a+b,0)/latencies.length};assert.ok(Math.max(...latencies)<500);
assert.equal((await request('/api/runs/'+live,'DELETE')).status,409);
const stream=await fetch(base+'/api/runs/'+live+'/stream');assert.match(stream.headers.get('content-type'),/text\/event-stream/);
const reader=stream.body.getReader();const first=await reader.read();assert.match(new TextDecoder().decode(first.value),/event: telemetry/);await reader.cancel();
await okay('/api/runs/'+live+'/stop','POST',{});await okay('/api/runs/'+second+'/stop','POST',{});
for(const runid of [live,second]){for(let i=0;i<30;i++){const state=await okay('/api/runs/'+runid);if(state.status==='STOPPED')break;await sleep(50);}const stopped=await okay('/api/runs/'+runid);assert.equal(stopped.status,'STOPPED');const partial=await request('/api/runs/'+runid+'/report?format=csv');assert.equal(partial.data.trim().split('\n').length,stopped.metrics.frames+1);}
await finish(queued);
const suite=await okay('/api/benchmarks/run','POST',{duration_s:8,seed:42});assert.equal(suite.runs.length,7);evidence.benchmarks=[];for(const entry of suite.runs){const result=await finish(entry.run_id);evidence.benchmarks.push({scenario:entry.scenario_id,...result});assert.equal(result.metrics.frames,240);}
const impulse=evidence.benchmarks.find(r=>r.scenario==='salt-pepper');assert.ok(impulse.metrics.centroidErrorPx.rmse<.3);assert.equal(impulse.metrics.detectionRatePercent,100);
const reacq=evidence.benchmarks.find(r=>r.scenario==='reacquisition');assert.ok(reacq.metrics.reacquisitionTimesSec.length>0,JSON.stringify(reacq.metrics));
const file=readFileSync(root+'/scout-output/beacon-640x480-30fps.mp4');const form=new FormData();form.append('config',JSON.stringify({mode:'video',realtime:false}));form.append('file',new Blob([file],{type:'video/mp4'}),'real-beacon.mp4');
const upload=await fetch(base+'/api/video/analyze',{method:'POST',body:form});assert.equal(upload.status,202);const video=await finish((await upload.json()).run_id);assert.equal(video.metrics.frames,90);assert.equal(video.metrics.centroidErrorPx.rmse,null);assert.equal(video.source.ptz_bypassed,true);assert.ok(video.metrics.acquisitionTimeSec<1);assert.ok(video.metrics.reacquisitionTimesSec.length>0);evidence.video=video;
const videoCsv=await request('/api/runs/'+video.run_id+'/report?format=csv');assert.equal(videoCsv.data.trim().split('\n').length,91);
const bad=new FormData();bad.append('file',new Blob(['not an mp4']),'broken.mp4');const badResponse=await fetch(base+'/api/video/analyze',{method:'POST',body:bad});assert.equal(badResponse.status,202);const badId=(await badResponse.json()).run_id;for(let i=0;i<100;i++){const s=await okay('/api/runs/'+badId);if(s.status==='FAILED'){assert.ok(s.error.message);break;}await sleep(50);}assert.equal((await okay('/api/runs/'+badId)).status,'FAILED');
const disposable=await okay('/api/runs','POST',{duration_s:1});assert.equal((await request('/api/runs/'+disposable.run_id,'DELETE')).status,204);assert.equal((await request('/api/runs/'+disposable.run_id)).status,404);
// Bound in-memory telemetry while the disk report keeps every frame.
const long=await finish(await run({duration_s:25,realtime:false}));const history=await okay('/api/runs/'+long.run_id+'/telemetry?limit=600');assert.equal(history.rows.length,600);assert.equal(history.truncated,true);assert.equal(long.metrics.frames,750);const full=await request('/api/runs/'+long.run_id+'/report?format=csv');assert.equal(full.data.trim().split('\n').length,751);
const schema=await okay('/api/config');assert.ok(schema.schema);const spec=await okay('/api/openapi.json');assert.ok(spec.paths['/api/runs'].post);assert.ok(spec.paths['/api/runs/{id}'].delete);
mkdirSync(root+'/scout-output',{recursive:true});writeFileSync(root+'/scout-output/backend-validation.json',JSON.stringify(evidence,null,2));
console.log(JSON.stringify({result:'PASS',health_under_load_ms:evidence.health_under_load_ms,simulation:done.metrics,video:video.metrics,benchmarks:evidence.benchmarks.map(r=>({scenario:r.scenario,frames:r.metrics.frames,lock:r.metrics.lockRetentionPercent,centroid_rmse_px:r.metrics.centroidErrorPx.rmse,processing_fps:r.metrics.processingFps})),poisson:evidence.poisson},null,2));

import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {mkdirSync,writeFileSync,readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {spawnSync} from 'node:child_process';
import {resolve,join} from 'node:path';
const root=resolve(import.meta.dirname,'..'),require=createRequire(import.meta.url);
const load=p=>require(root+'/.backend/'+p+'.js');
const {SimulationSchema}=load('backend/schema');
const {VirtualCamera,makeProjection}=load('sim/camera');
const {VirtualScene}=load('sim/scene');
const {TrackingEngine}=load('sim/engine');
const {SyntheticSource,validateFrame}=load('sim/camera-source');
const {Mp4FrameSource}=load('lib/fsoc-scout/frame-source');
const {VideoTracker}=load('lib/fsoc-scout/video-tracker');
const evidence=resolve(process.env.FSOC_PHASE1B_EVIDENCE||'/private/tmp/optitrack-phase1b-check');mkdirSync(evidence,{recursive:true});
const results=[];
const test=async(name,fn)=>{try{const detail=await fn();results.push({name,status:'PASS',detail});console.log('PASS',name);}catch(e){results.push({name,status:'FAIL',error:e.stack});console.error('FAIL',name,e.message);}};
const near=(a,b,eps=1e-7)=>assert.ok(Math.abs(a-b)<eps,`${a} != ${b}`);
await test('independent rectangular scene, sensor and horizontal/vertical FOV',()=>{
 for(const [sw,sh,w,h,fx,fy] of [[3000,2200,800,300,8,2],[2200,3500,320,720,2,9],[2400,2100,1280,240,12,1]]){
  const config=SimulationSchema.parse({profile:'PS26169_COMPLIANCE',scene:{width_px:sw,height_px:sh},resolution:{width:w,height:h},fov_deg:{x:fx,y:fy}});
  const camera=new VirtualCamera(0,0,{width:w,height:h,fovX:fx,fovY:fy});const scene=new VirtualScene(config.scene,camera.focal,camera.focalY);
  near(camera.project(fx/2,0,makeProjection()).u,w-.5);near(camera.project(0,fy/2,makeProjection()).v,-.5);
  for(const p of [{x_px:scene.cx,y_px:scene.cy},{x_px:12,y_px:sh-30},{x_px:sw-40,y_px:60}]){
   const bearing=scene.toBearing(p),back=scene.fromBearing(bearing),image=camera.project(bearing.az,bearing.el,makeProjection());
   near(back.x_px,p.x_px);near(back.y_px,p.y_px);near(image.u,p.x_px-scene.cx+camera.cx);near(image.v,p.y_px-scene.cy+camera.cy);
  }
  const e=new TrackingEngine({width:w,height:h,fovX:fx,fovY:fy,scene:config.scene,targetShape:'square',targetSizePx:10,sceneInitialLocation:{mode:'position',x_px:scene.cx,y_px:scene.cy}});
  const f=e.step(1/30);assert.equal(e.synth.gray.length,w*h);near(f.truth.u,(w-1)/2);near(f.truth.v,(h-1)/2);assert.ok(f.detection);
 }
});
await test('CameraSource synthetic normalized frames, backpressure, abort and validation',async()=>{
 let completed=0;const controller=new AbortController();
 const source=new SyntheticSource(80,40,30,8,index=>{assert.equal(index,completed);return new Uint8ClampedArray(80*40).fill(index);});
 const rows=[];
 const n=await source.consume(controller.signal,async f=>{validateFrame(f);assert.equal(f.width,80);assert.equal(f.height,40);assert.equal(f.pixels[0],f.index);near(f.timestampSec,(f.index+1)/30);await Promise.resolve();rows.push(f.seq);completed++;if(completed===3)controller.abort();});
 assert.equal(n,3);assert.deepEqual(rows,[1,2,3]);
 assert.throws(()=>source.capture(new Uint8ClampedArray(3),1,0,1/30));assert.throws(()=>source.capture(new Uint8ClampedArray(3200),1,0,0));
});
await test('MP4 normalized frame ingestion preserves decoder PTS and intervals',async()=>{
 const source=await Mp4FrameSource.open(join(root,'scout-output/beacon-640x480-30fps.mp4'),'gray');const rows=[];
 await source.consume(new AbortController().signal,async f=>{validateFrame(f);assert.equal(f.width,source.metadata.width);assert.equal(f.height,source.metadata.height);near(f.timestampSec,source.info.timestamps[f.index]);near(f.sourceTimestampSec,source.info.startTimeSec+source.info.timestamps[f.index]);near(f.durationSec,source.info.intervals[f.index]);rows.push({id:f.seq,t:f.timestampSec,pts:f.sourceTimestampSec,dt:f.durationSec});});
 assert.equal(rows.length,90);near(source.metadata.fps,30);return {metadata:source.metadata,frames:rows};
});
await test('source kind cannot alter shared perception, estimation or advisory control',()=>{
 const a=new VideoTracker(320,180,{fovX:7,fovY:2}),b=new VideoTracker(320,180,{fovX:7,fovY:2});
 const source=new SyntheticSource(320,180);const clean=o=>JSON.parse(JSON.stringify(o,(k,v)=>k==='processingMs'?undefined:v));
 for(let i=0;i<30;i++){
  const px=new Uint8ClampedArray(320*180).fill(16);
  for(let y=75;y<85;y++)for(let x=130;x<140;x++)px[y*320+x]=220;
  const f=source.capture(px,i+1,i/30,1/30),g={...f,source:{...f.source,kind:'mp4'}};
  assert.deepEqual(clean(a.processFrame(f)),clean(b.processFrame(g)));
 }
});
await test('per-axis rate/acceleration limiting, reversals and invalid boundaries',()=>{
 const {limitRates,VirtualGimbal}=load('sim/actuator'),{GimbalController}=load('sim/controller');
 const limits={pan_rate_deg_s:5,tilt_rate_deg_s:10,pan_acceleration_deg_s2:2,tilt_acceleration_deg_s2:4};
 let previous={pan_deg_s:0,tilt_deg_s:0};
 for(let i=0;i<2000;i++){
  const cmd={pan_deg_s:i<1000?100:-100,tilt_deg_s:i<1000?-100:100};const out=limitRates(cmd,previous,.01,limits,.055);
  assert.ok(Math.abs(out.applied.pan_deg_s)<=5);assert.ok(Math.abs(out.applied.tilt_deg_s)<=10);
  assert.ok(Math.abs(out.applied.pan_deg_s-previous.pan_deg_s)<=.020000001);assert.ok(Math.abs(out.applied.tilt_deg_s-previous.tilt_deg_s)<=.040000001);
  assert.deepEqual(out.requested,cmd);near(Math.abs(out.rate_limited.pan_deg_s),5);near(Math.abs(out.rate_limited.tilt_deg_s),10);previous=out.applied;
 }
 near(previous.pan_deg_s,-5,.001);near(previous.tilt_deg_s,10,.001);
 for(const dt of [0,-1,NaN,Infinity])assert.throws(()=>limitRates(previous,previous,dt,limits,.055));
 assert.throws(()=>limitRates({pan_deg_s:NaN,tilt_deg_s:0},previous,.1,limits,.055));
 const control=new GimbalController(5,5,10);const out=control.compute(1/30,100,100,0,0,0,0,false);assert.equal(out.azCmd,5);assert.equal(out.elCmd,10);assert.ok(out.requestedEl>10);
 const camera=new VirtualCamera(0,0,{maxRate:5,maxAzRate:5,maxElRate:10,maxAzAccel:2,maxElAccel:4});const actuator=new VirtualGimbal(camera);
 for(let i=0;i<500;i++)actuator.apply(.01,{pan_deg_s:out.requestedAz,tilt_deg_s:out.requestedEl});
 assert.ok(actuator.read().tilt_rate_deg_s>5);assert.equal(actuator.limits.tilt_acceleration_deg_s2,4);
 for(const patch of [{pan_rate_deg_s:4},{tilt_rate_deg_s:11},{pan_acceleration_deg_s2:0},{tilt_acceleration_deg_s2:-1}])assert.throws(()=>SimulationSchema.parse({profile:'PS26169_COMPLIANCE',...patch}));
});
await test('actuator injection uses the interface without hardware implementation',()=>{
 const {limitRates}=load('sim/actuator');let calls=0;
 let feedback={pan_deg:0,tilt_deg:0,encoder_pan_deg:0,encoder_tilt_deg:0,pan_rate_deg_s:0,tilt_rate_deg_s:0};
 const adapter={kind:'virtual',limits:{pan_rate_deg_s:5,tilt_rate_deg_s:8,pan_acceleration_deg_s2:110,tilt_acceleration_deg_s2:55},read:()=>feedback,reset:()=>{},apply(dt,cmd){calls++;const o=limitRates(cmd,{pan_deg_s:feedback.pan_rate_deg_s,tilt_deg_s:feedback.tilt_rate_deg_s},dt,this.limits,.055);feedback={...feedback,pan_rate_deg_s:o.applied.pan_deg_s,tilt_rate_deg_s:o.applied.tilt_deg_s};return o;}};
 const tracker=new VideoTracker(320,180,{fovX:7,fovY:2},undefined,adapter),source=new SyntheticSource(320,180);
 for(let i=0;i<12;i++){const pixels=new Uint8ClampedArray(320*180).fill(16);for(let y=75;y<85;y++)for(let x=130;x<140;x++)pixels[y*320+x]=220;tracker.processFrame(source.capture(pixels,i+1,i/30,1/30));}
 assert.equal(calls,12);assert.equal(tracker.actuator,adapter);assert.ok(tracker.lastActuation);
});
await test('disturbance seams: pointing, pixels, occlusion, glint and transient decay',()=>{
 const {PixelPipeline}=load('backend/pixels'),{DisturbanceModel}=load('sim/disturbances'),{ImageSynth}=load('sim/imageSynth');
 const {platformOffset,DISTURBANCE_SEMANTICS}=load('backend/disturbance-contract'),{makeRng}=load('sim/mathx');
 for(const pattern of ['linear','circular','figure8','random']){
  const rng=makeRng(42),walk={u:0,v:0};let previous;
  for(let i=0;i<900;i++){const p=platformOffset(pattern,20,30,i,rng,walk);if(previous){assert.ok(Math.abs(p.u-previous.u)<=20.000001);assert.ok(Math.abs(p.v-previous.v)<=20.000001);}previous=p;}
 }
 const opts={width:640,height:480,fovX:4,fovY:3,seed:42};
 const plain=new TrackingEngine(opts),moved=new TrackingEngine({...opts,cameraJitter:()=>({az:.2,el:-.1})});
 for(const e of [plain,moved]){e.reset('figure8',42);e.controlEnabled=false;e.start();}
 const a=plain.step(1/30),b=moved.step(1/30);assert.equal(a.truth.az_mdeg,b.truth.az_mdeg);assert.notEqual(a.truth.u,b.truth.u);assert.equal(moved.camera.encoderAz,0);assert.deepEqual(b.disturbance.applied_base_deg,{az:.2,el:-.1});
 for(const [atmosphere,value] of [['clear',100],['haze',90],['fog',75],['low_light',30]]){
  const c=SimulationSchema.parse({atmosphere,resolution:{width:128,height:96}}),pixels=new Uint8ClampedArray(128*96).fill(100);new PixelPipeline(c).process(pixels,128,96);assert.ok(pixels.every(x=>x===value));
 }
 const cam=new VirtualCamera(0,0,opts),params={az:0,el:0,rangeKm:12,turbulence:0,scintillation:1,occluded:false,glint:false,smearU:0,smearV:0,sensorNoise:0,shape:'square',sizePx:10};
 const render=p=>new ImageSynth(42,640,480).render(cam,p);
 const visible=render(params),hidden=render({...params,occluded:true}),glint=render({...params,occluded:true,glint:true});
 assert.equal(visible.reduce((n,x,i)=>n+(x!==hidden[i]?1:0),0),100);assert.notDeepEqual(hidden,glint);
 const d=new DisturbanceModel(42);d.triggerGust(1);const first=d.step(.1),v=first.gustAz;near(d.step(.1).gustAz,v*Math.exp(-.1/.75));
 const t=new DisturbanceModel(42);t.settings.turbulence=1;const o={...t.step(1/30)};assert.notEqual(o.aoaAz,0);assert.notEqual(o.scintillation,1);
 return DISTURBANCE_SEMANTICS;
});
await test('reference arithmetic, percentiles, missing truth, partial coverage and loss statistics',()=>{
 const {ReferenceScorer}=load('lib/fsoc-scout/reference-scoring');
 const empty=new ReferenceScorer();empty.add({detected:true,u:0,v:0});const no=empty.summary();assert.equal(no.status,'NOT VERIFIED');assert.equal(no.centroid_error_px.rmse,null);assert.equal(no.detection_rate_percent,null);assert.equal(no.loss_events,null);
 const scorer=new ReferenceScorer(),ref={visible:true,u:0,v:0};
 for(const [u,v] of [[0,0],[3,4],[6,8],[0,0]])scorer.add({detected:true,u,v},ref);
 scorer.add({detected:false,u:null,v:null},ref);scorer.add({detected:false,u:null,v:null},ref);
 scorer.add({detected:true,u:2,v:2},{visible:false,u:null,v:null});
 const score=scorer.summary();assert.equal(score.status,'PASS');assert.equal(score.performance_status,'NOT VERIFIED');near(score.centroid_error_px.mean,3.75);near(score.centroid_error_px.rmse,Math.sqrt(125/4));assert.equal(score.centroid_error_px.p95,10);assert.equal(score.centroid_error_px.max,10);assert.equal(score.loss_events,1);assert.equal(score.missed_visible_frames,2);assert.equal(score.false_detections_on_invisible_frames,1);near(score.detection_rate_percent,100*4/6);
 scorer.add({detected:false,u:null,v:null});assert.equal(scorer.summary().status,'PARTIAL');return score;
});
await test('reference mapping uses independent X/Y scales and rejects invalid provenance/time',async()=>{
 const {scoreReferences,ReferenceBundleSchema}=load('backend/reference-contract');
 const run={source:{media_sha256:'a'.repeat(64),source_width:640,source_height:480,scale_x:.5,scale_y:.25}};
 const bundle=ReferenceBundleSchema.parse({schema_version:1,filename:'known.json',input_sha256:run.source.media_sha256,coordinate_space:'native_unrotated_pixels',source_width:640,source_height:480,frames:[{frame_index:0,source_timestamp_s:7,visible:true,u:100,v:200}]});
 async function* rows(){yield{seq:1,detected:true,u:49.75,v:49.625,frame_input:{source_timestamp_s:7}};}
 assert.equal((await scoreReferences(run,bundle,rows())).centroid_error_px.rmse,0);
 for(const patch of [{input_sha256:'b'.repeat(64)},{source_width:641},{frames:[bundle.frames[0],bundle.frames[0]]},{frames:[{...bundle.frames[0],source_timestamp_s:7.1}]},{frames:[{...bundle.frames[0],frame_index:1}]},{frames:[{...bundle.frames[0],u:640}]}])await assert.rejects(()=>scoreReferences(run,{...bundle,...patch},rows()));
});
await test('MP4 variable frame timing and nonzero source PTS survive normalized ingestion',async()=>{
 const fixture=join(evidence,'timing-vfr.mp4');
 const args=['-hide_banner','-loglevel','error','-f','lavfi','-i','color=c=black:s=128x96:r=30:d=1','-vf',"select='not(eq(mod(n,3),1))',setpts=PTS+2/TB",'-fps_mode','vfr','-c:v','libx264','-pix_fmt','yuv420p','-y',fixture];
 const ff=spawnSync('ffmpeg',args,{encoding:'utf8'});assert.equal(ff.status,0,ff.stderr);
 writeFileSync(join(evidence,'timing-fixture-command.json'),JSON.stringify({command:['ffmpeg',...args],purpose:'timing only; no accuracy claim'},null,2));
 const source=await Mp4FrameSource.open(fixture,'gray'),times=[];
 await source.consume(new AbortController().signal,async f=>{near(f.sourceTimestampSec,2+f.index*.05+(f.index%2?.016667:0),.00001);near(f.timestampSec,f.sourceTimestampSec-2);times.push(f.durationSec);});
 near(source.metadata.startTimeSec,2);assert.equal(times.length,20);assert.ok(Math.max(...times)-Math.min(...times)>.02);return {metadata:source.metadata,intervals:times};
});
if(!process.argv.includes('--unit-only')) await test('real workers: rectangular PS, MP4 upload, durable scoring, report provenance and restart',async()=>{
 process.env.FSOC_RUNS_DIR=join(evidence,'runs');process.env.LOG_LEVEL='error';
 const {buildServer}=load('backend/server');let {app}=await buildServer();
 const json=async(method,url,payload)=>{const r=await app.inject({method,url,payload});assert.ok(r.statusCode<300,`${url}: ${r.body}`);return r.json();};
 const finish=async(id)=>{for(let i=0;i<3000;i++){const r=await json('GET',`/api/runs/${id}`);if(['COMPLETED','FAILED','STOPPED'].includes(r.status)){assert.equal(r.status,'COMPLETED',JSON.stringify(r.error));return json('GET',`/api/runs/${id}/report`);}await new Promise(r=>setTimeout(r,10));}throw Error('worker timeout');};
 try {
  const c=await json('POST','/api/runs',{profile:'PS26169_COMPLIANCE',realtime:false,duration_s:1,scene:{width_px:3000,height_px:2200},resolution:{width:800,height:300},fov_deg:{x:8,y:2},target:{initial_location:{mode:'position',x_px:1499.5,y_px:1099.5}},pan_rate_deg_s:5,tilt_rate_deg_s:10,pan_acceleration_deg_s2:2,tilt_acceleration_deg_s2:4,jitter_px_per_frame:2,platform_motion:{pattern:'linear',amplitude_px_per_frame:3}});
  await json('POST',`/api/runs/${c.run_id}/start`,{});const sim=await finish(c.run_id);
  assert.equal(sim.reference_scoring.status,'PASS');assert.equal(sim.reference_scoring.reference_frames,30);assert.equal(sim.performance_status,'NOT VERIFIED');assert.ok(sim.software_build.compiled_sha256);assert.equal(sim.provenance.seed,42);assert.equal(sim.source.actuator.limits.tilt_rate_deg_s,10);
  const telemetry=(await app.inject(`/api/runs/${c.run_id}/report?format=ndjson`)).body.trim().split('\n').map(JSON.parse);assert.ok(telemetry.every(r=>r.actuation&&r.disturbance_input&&r.frame_input&&r.reference));assert.deepEqual(sim.source.camera_initial_scene_px,{x_px:1499.5,y_px:1099.5});
  const mp4=readFileSync(join(root,'scout-output/beacon-640x480-30fps.mp4')),boundary='phase1b-boundary';
  const data=Buffer.concat([Buffer.from(`--${boundary}\r\nContent-Disposition: form-data; name="config"\r\n\r\n${JSON.stringify({mode:'video',realtime:false})}\r\n--${boundary}\r\nContent-Disposition: form-data; name="file"; filename="beacon-640x480-30fps.mp4"\r\nContent-Type: video/mp4\r\n\r\n`),mp4,Buffer.from(`\r\n--${boundary}--\r\n`)]);
  const upload=await app.inject({method:'POST',url:'/api/video/analyze',headers:{'content-type':`multipart/form-data; boundary=${boundary}`},payload:data});assert.equal(upload.statusCode,202,upload.body);const id=upload.json().run_id;
  const video=await finish(id);assert.equal(video.metrics.frames,90);assert.equal(video.source.ptz_bypassed,true);assert.equal(video.reference_scoring.status,'NOT VERIFIED');assert.equal(video.reference_scoring.centroid_error_px.rmse,null);assert.equal(video.source.fps,30);assert.equal(video.provenance.input_sha256,createHash('sha256').update(mp4).digest('hex'));
  const raw=(await app.inject(`/api/runs/${id}/report?format=ndjson`)).body,rows=raw.trim().split('\n').map(JSON.parse);
  near(rows.at(-1).t,89/30,.00001);assert.equal(rows[0].frame_input.source_timestamp_s,0);near(video.metrics.durationSec,3,.0001);
  // This fixture was rendered analytically by fsoc-scout-check.mjs. Labels are
  // taken from its analytic generator, never from detected centroids. This
  // fixture is not official SIH benchmark footage.
  const bundle={schema_version:1,filename:'analytic-scout-fixture-labels.json',input_sha256:video.source.media_sha256,coordinate_space:'native_unrotated_pixels',source_width:640,source_height:480,frames:rows.map(r=>{const i=r.seq-1,visible=!(i>=40&&i<49);return{frame_index:i,source_timestamp_s:r.frame_input.source_timestamp_s,visible,u:visible?224+i*.4:null,v:visible?192:null};})};
  const score=await json('POST',`/api/runs/${id}/references`,bundle);assert.equal(score.status,'PASS');assert.equal(score.reference_frames,90);assert.ok(score.centroid_error_px.samples>0);assert.equal(score.performance_status,'NOT VERIFIED');
  const expected=rows.filter(r=>r.detected&&!(r.seq-1>=40&&r.seq-1<49)).map(r=>Math.hypot(r.u-(224+(r.seq-1)*.4),r.v-192)).sort((a,b)=>a-b);near(score.centroid_error_px.rmse,Math.sqrt(expected.reduce((a,b)=>a+b*b,0)/expected.length));assert.equal(score.centroid_error_px.p95,expected[Math.ceil(.95*expected.length)-1]);
  assert.equal(createHash('sha256').update(readFileSync(join(process.env.FSOC_RUNS_DIR,score.provenance.reference_sidecar))).digest('hex'),score.provenance.reference_sha256);
  const bad=await app.inject({method:'POST',url:`/api/runs/${id}/references`,payload:{...bundle,input_sha256:'0'.repeat(64)}});assert.equal(bad.statusCode,400);assert.equal((await app.inject(`/api/runs/${id}/report?format=ndjson`)).body,raw);
  const report=await json('GET',`/api/runs/${id}/report`);assert.deepEqual(report.reference_scoring,score);assert.equal(report.performance_report.status,'NOT VERIFIED');assert.equal(report.provenance.software_identifier,video.engine_version);
  writeFileSync(join(evidence,'runtime-summary.json'),JSON.stringify({simulation:sim,mp4_before_reference:video,mp4_after_reference:report},null,2));
  await app.close();({app}=await buildServer());const restored=await json('GET',`/api/runs/${id}/report`);assert.deepEqual(restored.reference_scoring,score);return {simulation_run_id:c.run_id,mp4_run_id:id,performance_status:'NOT VERIFIED'};
 } finally {await app.close();}
});
await test('GUI PS/legacy configuration adapter preserves independent geometry and limits',()=>{
 const ts=require('typescript');const js=ts.transpileModule(readFileSync(join(root,'src/lib/fsoc-scout/scenario-form.ts'),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText;
 const exports={};new Function('exports',js)(exports);const {CLEAN,PS_FORM,toConfig}=exports;
 const base=SimulationSchema.parse(toConfig(PS_FORM));assert.equal(base.profile,'PS26169_COMPLIANCE');assert.equal(base.target.shape,'square');assert.equal(base.fps,30);assert.deepEqual(base.scene,{width_px:2000,height_px:2000});
 const rect=SimulationSchema.parse(toConfig({...PS_FORM,sceneW:3000,sceneH:2200,resW:800,resH:300,fovX:8,fovY:2,targetInit:'custom',targetX:1499.5,targetY:1099.5,panRate:5,tiltRate:10,panAccel:2,tiltAccel:4}));
 assert.deepEqual(rect.scene,{width_px:3000,height_px:2200});assert.deepEqual(rect.resolution,{width:800,height:300});assert.deepEqual(rect.fov_deg,{x:8,y:2});assert.equal(rect.tilt_acceleration_deg_s2,4);assert.equal(rect.target.initial_location.y_px,1099.5);
 const legacy=SimulationSchema.parse(toConfig(CLEAN));assert.equal('profile' in legacy,false);assert.equal(legacy.target.shape,'gaussian');return {ps:base,rectangular:rect,legacy};
});
await test('configured square MP4 perception uses the same 5..20 geometry gate',()=>{
 const {VideoSchema}=load('backend/schema');
 for(const size of [5,10,15,20]){
  const config=VideoSchema.parse({mode:'video',beacon_geometry:{shape:'square',size_px:size}});
  const tracker=new VideoTracker(640,480,{beaconGeometry:{shape:config.beacon_geometry.shape,sizePx:size}});
  const src=new SyntheticSource(640,480),pixels=new Uint8ClampedArray(640*480).fill(16);
  for(let y=220;y<220+size;y++)for(let x=300;x<300+size;x++)pixels[y*640+x]=226;
  const f=src.capture(pixels,1,0,1/30);const sample=tracker.processFrame({...f,source:{...f.source,kind:'mp4'}});assert.equal(sample.detected,true);near(sample.u,300+(size-1)/2);near(sample.v,220+(size-1)/2);
 }
});
// Additional batches extend this suite below.
const summary={phase:'1B',timestamp:new Date().toISOString(),passed:results.filter(r=>r.status==='PASS').length,failed:results.filter(r=>r.status==='FAIL').length,results,performance_status:'NOT VERIFIED'};
writeFileSync(join(evidence,'results.json'),JSON.stringify(summary,null,2)+'\n');console.log(JSON.stringify({passed:summary.passed,failed:summary.failed,evidence}));if(summary.failed)process.exitCode=1;

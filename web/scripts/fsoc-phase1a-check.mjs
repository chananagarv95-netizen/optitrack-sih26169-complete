/** Phase 1A contract tests. No acquisition/tracking performance certification. */
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { createHash } from 'node:crypto';
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve, join } from 'node:path';
const root = resolve(import.meta.dirname, '..'), require = createRequire(import.meta.url);
const { SimulationSchema, PS26169_ID } = require(root + '/.backend/backend/schema.js');
const { VirtualScene, SceneTarget } = require(root + '/.backend/sim/scene.js');
const { VirtualCamera, makeProjection } = require(root + '/.backend/sim/camera.js');
const { BeaconDetector } = require(root + '/.backend/sim/detector.js');
const { ImageSynth } = require(root + '/.backend/sim/imageSynth.js');
const { TrackingEngine } = require(root + '/.backend/sim/engine.js');
const { PixelPipeline } = require(root + '/.backend/backend/pixels.js');
const evidence = resolve(process.env.FSOC_PHASE1A_EVIDENCE || '/private/tmp/optitrack-phase1a-check');
mkdirSync(evidence, { recursive: true });
const results = [], fixtures = [], runtime = [];
const hash = data => createHash('sha256').update(JSON.stringify(data)).digest('hex');
const near = (a,b,t=1e-7) => assert.ok(Math.abs(a-b)<=t, `${a} != ${b} (+/-${t})`);
const test = async (name, fn) => { try { const detail = await fn(); results.push({name,status:'PASS',detail}); console.log('PASS',name); } catch(e) { results.push({name,status:'FAIL',error:e.stack}); console.error('FAIL',name,e.message); } };
const profile = patch => SimulationSchema.parse({profile:PS26169_ID,...patch});
const config = profile({});
const camera = new VirtualCamera(0,0,{width:640,height:480,fovX:4,fovY:3});
const scene = new VirtualScene(config.scene,camera.focal,camera.focalY);
await test('versioned profile, defaults and strict invalid-input rejection', () => {
  assert.deepEqual(config.scene,{width_px:2000,height_px:2000});
  assert.deepEqual(config.resolution,{width:640,height:480});
  assert.deepEqual(config.fov_deg,{x:4,y:3});
  assert.equal(config.fps,30); assert.equal(config.target.count,1); assert.equal(config.target.shape,'square'); assert.equal(config.target.size_px,10);
  assert.equal(config.camera_initial_position,'scene_centre'); assert.equal(config.camera_type,'monochrome_fpa');
  assert.equal(config.target.initial_location.mode,'random'); assert.equal(config.motion,'linear');
  assert.equal(config.profile_version,1); assert.equal(config.ml_mode,'off');
  for (const patch of [{scene:{width_px:1999}},{scene:{height_px:1999}},{fps:29},{target:{size_px:4}},{target:{size_px:21}},{target:{size_px:10.5}},{target:{count:2}},{target:{initial_deg:{az:1,el:1}}},{target:{initial_location:{mode:'position',x_px:0,y_px:0}}},{target:{initial_location:{mode:'position',x_px:2000,y_px:999}}},{camera_initial_position:'elsewhere'},{profile_version:2},{motion:'serpentine'},{resolution:{width:2048,height:480}}]) assert.throws(()=>profile(patch),JSON.stringify(patch));
  assert.equal(profile({scene:{width_px:3000},fps:60,target:{size_px:20}}).scene.width_px,3000);
  const legacy=SimulationSchema.parse({}); assert.equal(legacy.target.shape,'gaussian'); assert.equal(legacy.motion,'figure8'); assert.equal('profile' in legacy,false);
  return config;
});
await test('independent scene and sensor geometry; actual pinhole FOV and centred camera', () => {
  near(scene.cx,999.5); near(scene.cy,999.5);
  for (const [x,y] of [[999.5,999.5],[680,760],[1319,1239],[0,0],[1999,1999],[10,1400]]) {
    const p={x_px:x,y_px:y}, bearing=scene.toBearing(p), back=scene.fromBearing(bearing), projected=camera.project(bearing.az,bearing.el,makeProjection());
    near(back.x_px,x);near(back.y_px,y);near(projected.u,x-680);near(projected.v,y-760);
  }
  near(camera.project(2,0,makeProjection()).u,639.5);
  near(camera.project(0,1.5,makeProjection()).v,-.5);
  assert.equal(camera.project(scene.toBearing({x_px:1900,y_px:1000}).az,0,makeProjection()).inFov,false);
  camera.az=scene.toBearing({x_px:1400,y_px:999.5}).az;
  near(scene.fromBearing(camera).x_px,1400);
  near(camera.project(camera.az,0,makeProjection()).u,319.5);
  camera.reset();
  const centrePixels=new Uint8ClampedArray(640*480).fill(100);scene.clipToScene(centrePixels,camera);assert.ok(centrePixels.every(x=>x===100));
  camera.az=scene.toBearing({x_px:1999,y_px:999.5}).az;
  const edgePixels=new Uint8ClampedArray(640*480).fill(100);scene.clipToScene(edgePixels,camera);assert.equal(edgePixels[240*640+639],0);assert.equal(edgePixels[240*640],100);
  camera.az=40;scene.constrainCamera(camera);near(scene.fromBearing(camera).x_px,1999);camera.reset();
  const engine=new TrackingEngine({width:640,height:480,fovX:4,fovY:3,scene:config.scene,targetShape:'square',targetSizePx:10,sceneInitialLocation:{mode:'position',x_px:999.5,y_px:999.5}});
  const f=engine.step(1/30); assert.deepEqual(f.scene.camera_at_exposure,{x_px:999.5,y_px:999.5}); near(f.truth.u,319.5);near(f.truth.v,239.5);
  assert.equal(engine.synth.gray.length,640*480);assert.ok(f.detection);
});
await test('four scene trajectories: analytic geometry, random replay and reflecting bounds', () => {
  const summaries=[];
  for (const motion of ['linear','circular','figure8','random']) {
    const target=new SceneTarget(scene,motion,10,{mode:'position',x_px:999.5,y_px:999.5}); target.reset(42);
    const rows=[];
    for(let i=0;i<9000;i++) { const t=(i+1)/30;target.step(1/30);const p=target.position;
      assert.ok(p.x_px>=4.5&&p.x_px<=1994.5&&p.y_px>=4.5&&p.y_px<=1994.5);
      if(i<90) {
        if(motion==='linear') {near(p.x_px,999.5+80*t);near(p.y_px,999.5+24*t);}
        if(motion==='circular') near(Math.hypot(p.x_px-879.5,p.y_px-999.5),120);
        if(motion==='figure8') {near(p.x_px,999.5+140*Math.sin(.4*t));near(p.y_px,999.5+80*Math.sin(.8*t));}
      }
      if(i<120) rows.push(p);
    }
    const again=new SceneTarget(scene,motion,10,{mode:'position',x_px:999.5,y_px:999.5});again.reset(42);
    const replay=Array.from({length:120},()=>{again.step(1/30);return again.position;});assert.deepEqual(replay,rows);
    assert.notDeepEqual(rows[0],rows.at(-1));summaries.push({motion,samples:9000,trace_sha256:hash(rows)});
  }
  const starts=[];
  for(let seed=0;seed<100;seed++){const t=new SceneTarget(scene,'random',20,{mode:'random'});t.reset(seed);starts.push(t.initial);}
  assert.ok(starts.some(p=>p.x_px<500)&&starts.some(p=>p.x_px>1500)&&starts.some(p=>p.y_px<500)&&starts.some(p=>p.y_px>1500));
  assert.equal(new Set(starts.map(hash)).size,100);
  return {trajectories:summaries,random_start_sha256:hash(starts)};
});
function square(size,u,v) {
  const pixels=new Uint8ClampedArray(640*480).fill(16),x0=Math.ceil(u-size/2),y0=Math.ceil(v-size/2);
  for(let y=y0;y<y0+size;y++)for(let x=x0;x<x0+size;x++)pixels[y*640+x]=226;
  return {pixels,u:x0+(size-1)/2,v:y0+(size-1)/2};
}
const positions=[[319.5,239.5],[330.2,247.8],[101.25,370.7]];
await test('detector all integer sizes 5..20, three locations, three seeds, Gaussian sigma 0..20', () => {
  for(let size=5;size<=20;size++)for(const [u,v] of positions)for(const seed of [1,42,4242])for(const sigma of [0,5,10,15,20]){
    const f=square(size,u,v); const c=profile({seed,noise:{type:'gaussian',sigma},target:{size_px:size}});
    new PixelPipeline(c).process(f.pixels,640,480);
    const d=new BeaconDetector(640,480,{shape:'square',sizePx:size}).detect(f.pixels,null);
    assert.ok(d,JSON.stringify({size,u,v,seed,sigma}));const error=Math.hypot(d.u-f.u,d.v-f.v); assert.ok(error<.5,`centroid ${error}`);
    fixtures.push({size,u,v,seed,noise:'gaussian',sigma,centroid_error_px:error,area:d.areaPx});
  }
  return {fixtures:fixtures.length,max_centroid_error_px:Math.max(...fixtures.map(f=>f.centroid_error_px)),sha256:hash(fixtures)};
});
await test('required sizes with impulse + median and Poisson noise', () => {
  const samples=[];
  for(const size of [5,10,15,20])for(const [u,v] of positions)for(const seed of [1,42,4242])for(const noise of [{type:'salt_pepper',probability:.1},{type:'poisson',photons_per_dn:1}]){
    const f=square(size,u,v),c=profile({seed,noise,preprocess:noise.type==='salt_pepper'?'median3':'none'});new PixelPipeline(c).process(f.pixels,640,480);
    const d=new BeaconDetector(640,480,{shape:'square',sizePx:size}).detect(f.pixels,null);assert.ok(d,JSON.stringify({size,u,v,seed,noise}));
    const error=Math.hypot(d.u-f.u,d.v-f.v);assert.ok(error<1,`error=${error}`);samples.push({size,u,v,seed,noise,error});
  }
  fixtures.push(...samples);return {fixtures:samples.length,max_centroid_error_px:Math.max(...samples.map(s=>s.error)),sha256:hash(samples)};
});
await test('real renderer all sizes 5..20: exact support, detection and Gaussian sigma20', () => {
  for(let size=5;size<=20;size++)for(const [u,v] of positions){
    const b=camera.unproject(u,v),p={...b,rangeKm:12,turbulence:0,scintillation:1,occluded:false,glint:false,smearU:0,smearV:0,sensorNoise:0,shape:'square',sizePx:size};
    const image=new ImageSynth(42,640,480).render(camera,p),bg=new ImageSynth(42,640,480).render(camera,{...p,occluded:true});
    assert.equal(image.reduce((n,x,i)=>n+(x-bg[i]>100?1:0),0),size*size);
    const d=new BeaconDetector(640,480,{shape:'square',sizePx:size}).detect(image,null);assert.ok(d);assert.ok(Math.hypot(d.u-u,d.v-v)<.8);
    new PixelPipeline(profile({noise:{type:'gaussian',sigma:20}})).process(image,640,480);
    const noisy=new BeaconDetector(640,480,{shape:'square',sizePx:size}).detect(image,null);assert.ok(noisy,`rendered size=${size} sigma=20`);assert.ok(Math.hypot(noisy.u-u,noisy.v-v)<1);
  }
  const f=square(20,319.5,239.5);
  assert.equal(new BeaconDetector(640,480).detect(f.pixels,null),null,'legacy PSF failure must remain demonstrable');
  const d=new BeaconDetector(640,480,{shape:'square',sizePx:20}).detect(f.pixels,null);near(d.blobSigmaPx,Math.sqrt(399/12));
  return {root_cause:'uniform square sigma=sqrt((N*N-1)/12); N=20 => 5.766 > legacy 4.6',legacy_gate_preserved:true};
});
await test('optional circle remains selectable and detectable across required sizes', () => {
  for(const size of [5,10,15,20])for(const [u,v] of positions){
    assert.equal(profile({target:{shape:'circle',size_px:size}}).target.shape,'circle');
    const b=camera.unproject(u,v),p={...b,rangeKm:12,turbulence:0,scintillation:1,occluded:false,glint:false,smearU:0,smearV:0,sensorNoise:0,shape:'circle',sizePx:size};
    const image=new ImageSynth(42,640,480).render(camera,p);
    const d=new BeaconDetector(640,480,{shape:'circle',sizePx:size}).detect(image,null);assert.ok(d,`circle size=${size}`);assert.ok(Math.hypot(d.u-u,d.v-v)<1);
  }
});
await test('reject hot pixels, wrong size, thin streak, broad Gaussian/glint and noise-only images', () => {
  const samples=[];
  for(const size of [5,10,15,20]) {
    for(const kind of ['hot','oversize','streak','gaussian','noise']) {
      const px=new Uint8ClampedArray(640*480).fill(16);
      if(kind==='hot')px[240*640+320]=255;
      if(kind==='oversize')for(let y=220;y<260;y++)for(let x=300;x<340;x++)px[y*640+x]=226;
      if(kind==='streak')for(let x=305;x<335;x++)px[240*640+x]=226;
      if(kind==='gaussian')for(let y=200;y<280;y++)for(let x=280;x<360;x++)px[y*640+x]+=200*Math.exp(-((x-320)**2+(y-240)**2)/(2*7.6**2));
      if(kind==='noise')new PixelPipeline(profile({noise:{type:'gaussian',sigma:20}})).process(px,640,480);
      assert.equal(new BeaconDetector(640,480,{shape:'square',sizePx:size}).detect(px,null),null,`${size}:${kind}`);samples.push({size,kind});
    }
  }
  return {negative_fixtures:samples.length};
});
if(!process.argv.includes('--unit-only')) {
  process.env.FSOC_RUNS_DIR=join(evidence,'runs'); process.env.LOG_LEVEL='error';
  const {buildServer}=require(root+'/.backend/backend/server.js');const {app}=await buildServer();
  const request=async(method,url,payload)=>{const r=await app.inject({method,url,payload});assert.ok(r.statusCode<300,`${url}: ${r.body}`);return r.json();};
  async function run(patch) {
    const created=await request('POST','/api/runs',{profile:PS26169_ID,duration_s:1,realtime:false,...patch});
    await request('POST',`/api/runs/${created.run_id}/start`,{});
    for(let i=0;i<1200;i++){
      const record=await request('GET',`/api/runs/${created.run_id}`);
      if(['COMPLETED','FAILED','STOPPED'].includes(record.status)){
        assert.equal(record.status,'COMPLETED',JSON.stringify(record.error));
        const report=await request('GET',`/api/runs/${created.run_id}/report`);
        const response=await app.inject({method:'GET',url:`/api/runs/${created.run_id}/report?format=ndjson`});
        assert.equal(response.statusCode,200);const rows=response.body.trim().split('\n').map(JSON.parse);
        assert.equal(record.config_hash,hash(record.configuration)); assert.equal(report.config_hash,record.config_hash);
        assert.equal(rows.length,record.configuration.fps);assert.equal(report.source.profile,PS26169_ID);
        assert.deepEqual(report.source.camera_initial_scene_px,{x_px:999.5,y_px:999.5});
        assert.equal(report.source.width,640);assert.equal(report.source.height,480);assert.deepEqual(report.source.fov_deg,{x:4,y:3});
        assert.equal(report.source.performance_status,'NOT VERIFIED');
        near(rows[0].t,1/record.configuration.fps);near(rows.at(-1).t,1);
        for(const row of rows){assert.ok(row.scene);assert.equal(row.scene.width_px,2000);assert.ok(row.scene.target.x_px>=0&&row.scene.target.x_px<2000);}
        runtime.push({run_id:created.run_id,config_hash:record.config_hash,source:report.source,frames:rows.length,metrics:report.metrics});
        return {report,rows};
      }
      await new Promise(r=>setTimeout(r,10));
    }
    throw Error('worker timeout');
  }
  try {
    await test('API profile discovery, OpenAPI, validation and PS worker runtime',async()=>{
      const info=await request('GET','/api/config');assert.deepEqual(info.profiles[PS26169_ID].configuration,config);
      const spec=await request('GET','/api/openapi.json');assert.ok(JSON.stringify(spec).includes(PS26169_ID));
      for(const patch of [{scene:{width_px:1999}},{fps:20},{target:{size_px:21}}])assert.equal((await app.inject({method:'POST',url:'/api/config/validate',payload:{profile:PS26169_ID,...patch}})).statusCode,400);
      await run({});
      for(const motion of ['linear','circular','figure8','random']) {
        const {rows}=await run({motion,target:{initial_location:{mode:'position',x_px:999.5,y_px:999.5}}});assert.notDeepEqual(rows[0].scene.target,rows.at(-1).scene.target);
        assert.ok(rows.some(r=>r.detected),`${motion} never detected`);
        if(motion==='linear')for(const r of rows){near(r.scene.target.x_px,999.5+80*r.t);near(r.scene.target.y_px,999.5+24*r.t);}
      }
      for(const size of [5,10,15,20]){
        const {rows}=await run({motion:'circular',target:{size_px:size,initial_location:{mode:'position',x_px:999.5,y_px:999.5}}});assert.ok(rows.some(r=>r.detected),`size ${size} never detected`);
      }
      const patch={motion:'random',target:{initial_location:{mode:'position',x_px:999.5,y_px:999.5}}};
      const a=await run(patch),b=await run(patch);
      const stable=rows=>rows.map(({processingMs,fps,...row})=>row);
      assert.deepEqual(stable(a.rows),stable(b.rows));
      return {runs:runtime.length,repeat_trace_sha256:hash(stable(a.rows)),performance_status:'NOT VERIFIED'};
    });
  } finally {await app.close();}
}
const summary={phase:'1A',timestamp:new Date().toISOString(),performance_status:'NOT VERIFIED',passed:results.filter(r=>r.status==='PASS').length,failed:results.filter(r=>r.status==='FAIL').length,results,fixtures,runtime};
writeFileSync(join(evidence,'phase1a-results.json'),JSON.stringify(summary,null,2)+'\n');
console.log(JSON.stringify({passed:summary.passed,failed:summary.failed,evidence}));
if(summary.failed)process.exitCode=1;

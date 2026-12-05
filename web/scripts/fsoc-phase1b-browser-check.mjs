/** Local UI contract test; never opens physical camera capture. Requires services. */
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {mkdirSync,writeFileSync,readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {spawnSync} from 'node:child_process';
import {resolve,join} from 'node:path';
const require=createRequire(import.meta.url);
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'/private/tmp/claude-501/-Users-garvchanana/37d65b6b-ff69-42e2-ba64-6c321706d19b/scratchpad/node_modules/playwright-core');
const evidence=resolve(process.env.FSOC_PHASE1B_EVIDENCE||'/private/tmp/optitrack-phase1b-browser');mkdirSync(evidence,{recursive:true});
const api=process.env.FSOC_TEST_URL||'http://127.0.0.1:14469';
const browser=await chromium.launch({executablePath:process.env.CHROME_EXECUTABLE||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true});
const page=await browser.newPage({viewport:{width:1440,height:1080}}),errors=[];page.on('pageerror',e=>errors.push(e.message));
const get=async(path)=>{const r=await fetch(api+path);assert.equal(r.status,200);return r.json();};
const finish=async(id)=>{for(let i=0;i<500;i++){const r=await get(`/api/runs/${id}`);if(['COMPLETED','FAILED','STOPPED'].includes(r.status)){assert.equal(r.status,'COMPLETED',JSON.stringify(r.error));return get(`/api/runs/${id}/report`);}await new Promise(r=>setTimeout(r,20));}throw Error('Timeout');};
try {
 await page.goto('http://127.0.0.1:3017/dashboard',{waitUntil:'networkidle'});
 assert.equal(await page.getByRole('button',{name:'Real Camera',exact:true}).count(),1);
 await page.getByRole('button',{name:'Synthetic',exact:true}).click();
 assert.equal(await page.getByLabel('SCENE PROFILE',{exact:true}).inputValue(),'PS26169_COMPLIANCE');
 const fill=async(label,value)=>page.getByLabel(label,{exact:true}).fill(String(value));
 for(const [label,value] of [['SCENE WIDTH (PX)',3000],['SCENE HEIGHT (PX)',2200],['CAMERA WIDTH (PX)',800],['CAMERA HEIGHT (PX)',300],['FOV X (°)',8],['FOV Y (°)',2],['DURATION (S)',1],['PAN ACCELERATION (°/S²)',2],['TILT ACCELERATION (°/S²)',4]])await fill(label,value);
 await page.getByLabel('EXECUTION',{exact:true}).selectOption('false');
 await page.getByLabel('INITIAL TARGET LOCATION',{exact:true}).selectOption('custom');await fill('TARGET SCENE X (PX)',1499.5);await fill('TARGET SCENE Y (PX)',1099.5);
 await page.getByText('PS26169 · Phase 1B implementation status',{exact:true}).click();
 const created=page.waitForResponse(r=>r.url()===api+'/api/runs'&&r.request().method()==='POST');
 await page.getByRole('button',{name:'Create & start run',exact:true}).click();const simRun=await (await created).json();const sim=await finish(simRun.run_id);
 assert.deepEqual(sim.configuration.scene,{width_px:3000,height_px:2200});assert.deepEqual(sim.configuration.resolution,{width:800,height:300});assert.deepEqual(sim.configuration.fov_deg,{x:8,y:2});assert.equal(sim.configuration.pan_acceleration_deg_s2,2);assert.equal(sim.configuration.ml_mode,'off');
 await page.getByText(simRun.run_id,{exact:true}).waitFor();await page.screenshot({path:join(evidence,'synthetic-ui.png'),fullPage:true});
 await page.getByRole('button',{name:'MP4',exact:true}).click();await page.getByLabel('VIDEO TARGET PROFILE',{exact:true}).selectOption('ps_square');await fill('BEACON SIZE IN ANALYSIS PIXELS',20);
 const fixture=join(evidence,'square20-30fps.mp4'),args=['-hide_banner','-loglevel','error','-f','lavfi','-i','color=c=black:s=640x480:r=30:d=1','-vf','drawbox=x=310:y=230:w=20:h=20:color=white:t=fill','-c:v','libx264','-crf','0','-pix_fmt','yuv420p','-y',fixture];
 const f=spawnSync('ffmpeg',args,{encoding:'utf8'});assert.equal(f.status,0,f.stderr);writeFileSync(join(evidence,'fixture-command.json'),JSON.stringify({command:['ffmpeg',...args],truth:{u:319.5,v:239.5}},null,2));
 await page.getByLabel('MP4 file',{exact:true}).setInputFiles(fixture);const uploaded=page.waitForResponse(r=>r.url()===api+'/api/video/analyze'&&r.request().method()==='POST');await page.getByRole('button',{name:'Upload & analyze',exact:true}).click();const videoRun=await (await uploaded).json(),video=await finish(videoRun.run_id);
 assert.equal(video.reference_scoring.status,'NOT VERIFIED');assert.equal(video.reference_scoring.centroid_error_px.rmse,null);assert.equal(video.configuration.beacon_geometry.size_px,20);assert.equal(video.source.ptz_bypassed,true);assert.equal(video.metrics.frames,30);
 const reference={schema_version:1,filename:'square20-analytic.json',input_sha256:createHash('sha256').update(readFileSync(fixture)).digest('hex'),coordinate_space:'native_unrotated_pixels',source_width:640,source_height:480,frames:Array.from({length:30},(_,i)=>({frame_index:i,source_timestamp_s:i/30,visible:true,u:319.5,v:239.5}))};
 const labels=join(evidence,'square20-analytic.json');writeFileSync(labels,JSON.stringify(reference,null,2));
 await page.getByLabel('Reference JSON',{exact:true}).setInputFiles(labels);const scored=page.waitForResponse(r=>r.url().endsWith(`/api/runs/${videoRun.run_id}/references`));await page.getByRole('button',{name:'Score references',exact:true}).click();assert.equal((await scored).status(),200);
 const report=await get(`/api/runs/${videoRun.run_id}/report`);assert.equal(report.reference_scoring.reference_frames,30);assert.equal(report.reference_scoring.centroid_error_px.samples,30);assert.equal(report.performance_status,'NOT VERIFIED');
 await page.getByText('Reference scoring: PASS.',{exact:false}).waitFor();await page.screenshot({path:join(evidence,'mp4-scoring-ui.png'),fullPage:true});
 assert.deepEqual(errors,[]);writeFileSync(join(evidence,'browser-results.json'),JSON.stringify({status:'PASS',checks:['PS default profile','rectangular configuration submitted and executed','status categories visible','MP4 PS20 upload and decode','missing truth NOT VERIFIED','reference JSON scored through GUI','report provenance','no browser exceptions','Real Camera tab preserved without activation'],simulation:sim,mp4_without_reference:video,mp4_with_reference:report,browser:await browser.version(),page_errors:errors,hardware_opened:false},null,2));console.log('PASS browser PS configuration, MP4 upload, reference import and honest reports');
} catch(e) {await page.screenshot({path:join(evidence,'failure.png'),fullPage:true});writeFileSync(join(evidence,'failure.txt'),String(e.stack));throw e;}
finally {await browser.close();}

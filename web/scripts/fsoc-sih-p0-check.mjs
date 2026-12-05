import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {Worker} from 'node:worker_threads';
import {mkdir,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
const require=createRequire(import.meta.url),root=resolve(import.meta.dirname,'..'),{SimulationSchema}=require(root+'/.backend/backend/schema.js');
const base=process.env.FSOC_TEST_URL||'http://127.0.0.1:4010',dir=process.env.FSOC_P0_EVIDENCE||'/private/tmp/optitrack-p0-20260920',baseline=process.env.FSOC_P0_BASELINE;
assert.ok(baseline,'FSOC_P0_BASELINE must identify the pre-sprint compiled snapshot');await mkdir(dir+'/baseline-runs',{recursive:true});
const scenarios=[['straight',{motion:'linear'}],['circular',{motion:'circular'}],['figure-8',{motion:'figure8'}],['random',{motion:'random'}],['Gaussian',{noise:{type:'gaussian',sigma:2}}],['Poisson',{noise:{type:'poisson',photons_per_dn:2}}],['salt-pepper',{noise:{type:'salt_pepper',probability:.1},preprocess:'median3'}],['reacquisition',{occlusion:{start_s:4,duration_s:1}}]];
const post=async(path,body)=>{const r=await fetch(base+path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});assert.ok(r.ok,await r.clone().text());return r.json();};
const results=[];
for(const [name,overrides] of scenarios){
 const configuration=SimulationSchema.parse({mode:'simulation',duration_s:8,seed:42,realtime:false,...overrides});
 const before=await new Promise((resolve,reject)=>{const w=new Worker(resolvePath(baseline,'backend/worker.js'),{workerData:{run:{run_id:name,mode:'simulation',configuration},directory:dir+'/baseline-runs'}});w.on('error',reject);w.on('message',m=>{if(m.type==='done'){if(m.error)reject(Error(m.error));else resolve(m.metrics);}});});
 const created=await post('/api/runs',configuration);await post('/api/runs/'+created.run_id+'/start',{});let run;
 for(let i=0;i<600;i++){run=await(await fetch(base+'/api/runs/'+created.run_id)).json();if(['FAILED','COMPLETED'].includes(run.status))break;await new Promise(r=>setTimeout(r,50));}
 assert.equal(run.status,'COMPLETED',JSON.stringify(run.error));const after=run.metrics;
 const preserved=['frames','durationSec','acquisitionTimeSec','reacquisitionTimesSec','lockRetentionPercent','postAcquisitionLossPercent','detectionRatePercent','centroidErrorPx','boresightOffsetPx','truthPointingErrorPx'];
 for(const key of preserved)assert.deepEqual(after[key],before[key],`${name} changed ${key}`);
 for(const format of ['json','csv','ndjson']){const r=await fetch(`${base}/api/runs/${run.run_id}/report?format=${format}`);assert.equal(r.status,200);await writeFile(`${dir}/${name}.${format}`,await r.text());}
 results.push({name,run_id:run.run_id,before,after,identical_non_timing_metrics:true});
}
function resolvePath(...args){return resolve(...args);}
await writeFile(dir+'/sih-p0.json',JSON.stringify({result:'PASS',scenarios:results},null,2));console.log(JSON.stringify({result:'PASS',scenarios:results.map(r=>({name:r.name,acquisition:r.after.acquisitionTimeSec,rmse:r.after.centroidErrorPx.rmse,lock:r.after.lockRetentionPercent,loss:r.after.postAcquisitionLossPercent,reacquisition:r.after.reacquisitionTimesSec,fps:r.after.processingFps,identical:true}))},null,2));

import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
export async function smoke(base, expected={}) {
 const json=async(path,init)=>{const r=await fetch(base+path,init);assert.ok(r.ok,`${path}: ${r.status} ${await r.clone().text()}`);return r.json();};
 const health=await json('/health');assert.equal(health.service,'optitrack-fsoc');assert.equal(health.api_revision,'real-laser-p0-v1');
 if(expected.pid)assert.equal(health.pid,expected.pid);if(expected.startup_id)assert.equal(health.startup_id,expected.startup_id);
 assert.equal((await json('/api/health')).pid,health.pid);
 const spec=await json('/api/openapi.json');for(const p of ['/api/runs/{id}/observations','/api/runs/{id}/media','/api/video/analyze','/api/runs/{id}/stream','/api/benchmarks/run'])assert.ok(spec.paths[p],p);
 const config=await json('/api/config');assert.ok(JSON.stringify(config.schema).includes('core_max_area_fraction'));
 await json('/api/config/validate',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({mode:'video',target_profile:'green_laser'})});
 await json('/api/runs');await json('/api/benchmarks');
 const media=await readFile(new URL('../scout-output/beacon-640x480-30fps.mp4',import.meta.url));
 const body=new FormData();body.append('config',JSON.stringify({mode:'video',realtime:false}));body.append('file',new Blob([media]),'startup-smoke-legacy.mp4');
 const created=await json('/api/video/analyze',{method:'POST',body});let run;
 for(let i=0;i<300;i++){run=await json('/api/runs/'+created.run_id);if(['COMPLETED','FAILED'].includes(run.status))break;await new Promise(r=>setTimeout(r,100));}
 assert.equal(run.status,'COMPLETED',JSON.stringify(run.error));assert.equal(run.engine_version,health.engine_version);
 for(const suffix of ['state','telemetry','metrics','observations'])await json(`/api/runs/${run.run_id}/${suffix}`);
 for(const format of ['json','csv','ndjson']){const r=await fetch(`${base}/api/runs/${run.run_id}/report?format=${format}`);assert.equal(r.status,200);assert.ok((await r.text()).length);}
 const all=await fetch(`${base}/api/runs/${run.run_id}/media`);assert.deepEqual(Buffer.from(await all.arrayBuffer()),media);
 const part=await fetch(`${base}/api/runs/${run.run_id}/media`,{headers:{Range:'bytes=0-99'}});assert.equal(part.status,206);assert.equal((await part.arrayBuffer()).byteLength,100);
 const sse=await fetch(`${base}/api/runs/${run.run_id}/stream`);assert.match(await sse.text(),/event: done/);
 return {result:'PASS',health,run_id:run.run_id,frames:run.metrics.frames,checked:'current process identity, schema, upload, observations, retained bytes/range, state, telemetry, metrics, reports, SSE, benchmarks listing'};
}
if(process.argv[1]===fileURLToPath(import.meta.url))console.log(JSON.stringify(await smoke(process.env.FSOC_TEST_URL||'http://127.0.0.1:4010'),null,2));

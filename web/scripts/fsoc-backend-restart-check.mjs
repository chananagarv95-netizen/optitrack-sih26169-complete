import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtemp, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
const root=resolve(import.meta.dirname,'..');
const directory=await mkdtemp(join(tmpdir(),'fsoc-restart-'));
const base='http://127.0.0.1:4011';
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
let child,output='';
async function api(path,body){const r=await fetch(base+path,{method:body?'POST':'GET',headers:body?{'Content-Type':'application/json'}:undefined,body:body?JSON.stringify(body):undefined});assert.ok(r.ok,await r.clone().text());return r.json();}
async function boot(){child=spawn(process.execPath,['.backend/backend/server.js'],{cwd:root,env:{...process.env,FSOC_PORT:'4011',FSOC_RUNS_DIR:directory,LOG_LEVEL:'warn'},stdio:['ignore','pipe','pipe']});child.stdout.on('data',d=>output+=d);child.stderr.on('data',d=>output+=d);for(let i=0;i<100;i++){try{await api('/api/health');return;}catch{}await sleep(50);}throw Error('No startup: '+output);}
async function kill(signal){const started=performance.now();const exit=new Promise((resolve,reject)=>{const timer=setTimeout(()=>reject(Error('Shutdown timeout: '+output)),8000);child.once('exit',(code,sig)=>{clearTimeout(timer);resolve({code,signal:sig,ms:performance.now()-started})});});child.kill(signal);return exit;}
async function running(){const r=await api('/api/runs',{duration_s:30,realtime:true});await api('/api/runs/'+r.run_id+'/start',{});for(let i=0;i<100;i++){const s=await api('/api/runs/'+r.run_id);if(s.latest?.frame>=5)return s;await sleep(50);}throw Error('No real frames');}
try{
 await boot();const r=await running();const stream=await fetch(base+'/api/runs/'+r.run_id+'/stream');const reader=stream.body.getReader();await reader.read();
 const graceful=await kill('SIGTERM');assert.equal(graceful.code,0);assert.ok(graceful.ms<6000);await reader.cancel();
 await boot();const restored=await api('/api/runs/'+r.run_id);assert.equal(restored.status,'STOPPED');assert.ok(restored.metrics.frames>=5);const csv=await (await fetch(base+'/api/runs/'+r.run_id+'/report?format=csv')).text();assert.equal(csv.trim().split('\n').length,restored.metrics.frames+1);
 const crash=await running();await kill('SIGKILL');await boot();const interrupted=await api('/api/runs/'+crash.run_id);assert.equal(interrupted.status,'FAILED');assert.equal(interrupted.error.code,'PROCESS_INTERRUPTED');
 await kill('SIGTERM');const result={result:'PASS',graceful_shutdown:graceful,restored_status:restored.status,restored_frames:restored.metrics.frames,crash_recovery:interrupted.status,directory};await writeFile(join(root,'scout-output/backend-restart-validation.json'),JSON.stringify(result,null,2));console.log(JSON.stringify(result,null,2));
}finally{if(child&&child.exitCode===null&&!child.killed)child.kill('SIGTERM');}

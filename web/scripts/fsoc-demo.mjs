// One foreground supervisor. It recompiles, verifies the exact child over HTTP,
// then launches Next with the same API base. Ctrl-C terminates both children.
import {spawn,execFileSync} from 'node:child_process';
import {randomUUID} from 'node:crypto';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {smoke} from './fsoc-demo-smoke.mjs';
const root=resolve(fileURLToPath(new URL('..',import.meta.url)));process.chdir(root);
const backendPort=Number(process.env.FSOC_PORT||4010),frontendPort=Number(process.env.FSOC_WEB_PORT||3000);
if(![3000,3017].includes(frontendPort))throw Error('FSOC_WEB_PORT must be 3000 or 3017 (the existing allowed frontend origins)');
const base=`http://127.0.0.1:${backendPort}`,token=randomUUID(),children=[];
function output(cmd,args){try{return execFileSync(cmd,args,{encoding:'utf8'}).trim();}catch{return '';}}
// Never kill an unrelated listener just because it uses a desired port.
for(const port of [...new Set([backendPort,frontendPort,3017])])for(const raw of output('lsof',['-tiTCP:'+port,'-sTCP:LISTEN']).split(/\s+/).filter(Boolean)) {
 const pid=Number(raw),command=output('ps',['-p',raw,'-o','command=']),cwd=output('lsof',['-a','-p',raw,'-d','cwd','-Fn']).split('\n').find(x=>x.startsWith('n'))?.slice(1);
 console.log(JSON.stringify({event:'existing_listener',port,pid,command,cwd}));
 if(port!==backendPort&&port!==frontendPort&&cwd!==root)continue;
 if(cwd!==root||!/(node|next-server)/.test(command))throw Error(`Port ${port} belongs to a process outside this checkout; stop it explicitly or choose FSOC_PORT / FSOC_WEB_PORT`);
 process.kill(pid,'SIGTERM');
 for(let i=0;i<100&&output('lsof',['-tiTCP:'+port,'-sTCP:LISTEN']);i++)await new Promise(r=>setTimeout(r,100));
 if(output('lsof',['-tiTCP:'+port,'-sTCP:LISTEN']))throw Error(`Process ${pid} did not stop gracefully`);
}
execFileSync(process.execPath,['node_modules/typescript/lib/tsc.js','-p','tsconfig.backend.json'],{stdio:'inherit'});
let closing=false;
function close(code=0){if(closing)return;closing=true;for(const child of children)child.kill('SIGTERM');process.exitCode=code;}
process.on('SIGINT',()=>close());process.on('SIGTERM',()=>close());
function launch(args,env){const c=spawn(process.execPath,args,{cwd:root,env:{...process.env,...env},stdio:'inherit'});children.push(c);c.on('exit',code=>{if(!closing)close(code||1);});return c;}
try {
 const backend=launch(['.backend/backend/server.js'],{FSOC_PORT:String(backendPort),FSOC_STARTUP_ID:token,LOG_LEVEL:process.env.LOG_LEVEL||'warn'});
 let ready=false;for(let i=0;i<200;i++){try{const r=await fetch(base+'/health');if(r.ok){ready=true;break;}}catch{}await new Promise(r=>setTimeout(r,100));}
 if(!ready)throw Error('Fresh backend did not start');
 console.log(JSON.stringify(await smoke(base,{pid:backend.pid,startup_id:token}),null,2));
 if(process.argv.includes('--backend-only'))console.log(`CURRENT BACKEND ${base}`);
 else {
  // A demo must not reload while unrelated work changes files in the checkout.
  // Rebuild with the exact API base; never reuse a stale NEXT_PUBLIC_* bundle.
  execFileSync(process.execPath,['node_modules/next/dist/bin/next','build','--webpack'],{cwd:root,env:{...process.env,NEXT_PUBLIC_FSOC_API:base},stdio:'inherit'});
  launch(['node_modules/next/dist/bin/next','start','--hostname','127.0.0.1','--port',String(frontendPort)],{NEXT_PUBLIC_FSOC_API:base});
  let webReady=false;for(let i=0;i<200;i++){try{const response=await fetch(`http://127.0.0.1:${frontendPort}/dashboard`);if(response.ok){webReady=true;break;}}catch{}await new Promise(r=>setTimeout(r,200));}
  if(!webReady)throw Error('Frontend HTTP startup failed');
  console.log(`CURRENT DEMO http://127.0.0.1:${frontendPort}/dashboard → ${base} (startup ${token})`);
 }
}catch(e){console.error(e);close(1);}

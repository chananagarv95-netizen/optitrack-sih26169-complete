import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
const base=process.env.FSOC_TEST_URL||'http://127.0.0.1:4010',dir=process.env.FSOC_P0_EVIDENCE||'/private/tmp/optitrack-p0-20260920';await mkdir(dir,{recursive:true});
const file=dir+'/phone-4k-regression.mp4';const r=spawnSync('ffmpeg',['-y','-v','error','-i',dir+'/green-regression/SYNTHETIC-green-wall-occlusion.mp4','-vf','scale=3840:2160','-frames:v','3','-c:v','libx264','-preset','ultrafast','-pix_fmt','yuv420p',file],{encoding:'utf8'});assert.equal(r.status,0,r.stderr);
const body=new FormData();body.append('config',JSON.stringify({mode:'video',target_profile:'green_laser',realtime:false}));body.append('file',new Blob([await readFile(file)]),'SYNTHETIC-phone-4k.mp4');const uploaded=await fetch(base+'/api/video/analyze',{method:'POST',body});assert.equal(uploaded.status,202);const id=(await uploaded.json()).run_id;let run;
for(let i=0;i<300;i++){run=await(await fetch(base+'/api/runs/'+id)).json();if(['FAILED','COMPLETED'].includes(run.status))break;await new Promise(r=>setTimeout(r,100));}
assert.equal(run.status,'COMPLETED',JSON.stringify(run.error));assert.equal(run.source.source_width,3840);assert.equal(run.source.source_height,2160);assert.ok(run.source.width*run.source.height<=4194304);assert.equal(run.metrics.frames,3);
assert.ok(Math.abs(run.source.scale_x-run.source.scale_y)<.001);
const rows=(await(await fetch(`${base}/api/runs/${id}/observations`)).json()).rows;assert.equal(rows.length,3);assert.ok(rows.every(r=>r.detected));const sourceX=(rows[0].u+.5)/run.source.scale_x-.5;assert.ok(Math.abs(sourceX-160*6)<10);
const config=await(await fetch(base+'/api/config')).json();assert.equal(config.limits.upload_mb,1024);
await writeFile(dir+'/mp4-p0.json',JSON.stringify({result:'PASS',run,source_centroid_x:sourceX},null,2));console.log(JSON.stringify({result:'PASS',run_id:id,source:run.source,frames:3,source_centroid_x:sourceX},null,2));

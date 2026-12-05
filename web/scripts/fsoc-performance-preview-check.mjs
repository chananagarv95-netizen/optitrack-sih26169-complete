import {spawnSync} from 'node:child_process';
import {mkdir, readFile, writeFile} from 'node:fs/promises';
import {resolve, join} from 'node:path';
import assert from 'node:assert/strict';
const [beforeBuild, afterBuild, runJson, output] = process.argv.slice(2);
if (!output) throw new Error('Usage: node scripts/fsoc-performance-preview-check.mjs BEFORE_BUILD AFTER_BUILD RUN_JSON OUTPUT');
await mkdir(output,{recursive:true});
const results=[];
for(const frames of [2,3,4]) {
 const video=resolve(output,`synthetic-${frames}.mp4`);
 const create=spawnSync('ffmpeg',['-nostdin','-y','-v','error','-f','lavfi','-i','color=c=black:s=128x96:r=30,drawbox=x=40:y=35:w=10:h=10:color=green:t=fill','-frames:v',String(frames),'-c:v','libx264','-pix_fmt','yuv420p',video],{encoding:'utf8'});
 assert.equal(create.status,0,create.stderr);
 for(const [label,build] of [['before',beforeBuild],['after',afterBuild]]) {
  const dir=resolve(output,`${frames}-${label}`);
  const args=['scripts/fsoc-performance-run.mjs',resolve(build),video,resolve(runJson),dir];
  if(label==='after')args.push(resolve(output,`${frames}-before`));
  const run=spawnSync(process.execPath,args,{encoding:'utf8',maxBuffer:1024*1024});
  assert.equal(run.status,0,run.stderr);
 }
 const result=JSON.parse(await readFile(join(output,`${frames}-after/result.json`),'utf8'));
 assert.equal(result.frames,frames);assert.equal(result.previews.length,Math.ceil(frames/3));assert.equal(result.previews.at(-1).frame,frames);
 results.push({frames,previews:result.previews.length,equality:result.equality});
}
await writeFile(join(output,'preview-check.json'),JSON.stringify({result:'PASS',results},null,2));console.log(JSON.stringify({result:'PASS',results},null,2));

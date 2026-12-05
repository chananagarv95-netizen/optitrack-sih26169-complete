import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { mkdtemp, writeFile, chmod } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { Worker } from 'node:worker_threads';
import { randomUUID } from 'node:crypto';
const require = createRequire(import.meta.url);
const { LatestFrameQueue, LiveCameraSource, cameraDevices } = require('../.backend/lib/fsoc-scout/live-camera-source.js');
const { LiveCameraSchema } = require('../.backend/backend/schema.js');
assert.equal(LiveCameraSchema.parse({mode:'live_camera',device_index:0}).ml_mode, 'off');
assert.equal(LiveCameraSchema.safeParse({mode:'live_camera',device_index:0,ml_mode:'active'}).success, false);
assert.equal(LiveCameraSchema.safeParse({mode:'live_camera',device_index:-1}).success, false);
assert.equal(LiveCameraSchema.safeParse({mode:'live_camera',device_index:0,resolution:{width:1920,height:1080}}).success, false);
let release;
const seen=[];
const queue=new LatestFrameQueue(async f=>{seen.push(f.seq);if(f.seq===1)await new Promise(r=>{release=r;});});
queue.push({seq:1});await new Promise(r=>setImmediate(r));
for(let seq=2;seq<=50;seq++)queue.push({seq});
release();await queue.finish();assert.deepEqual(seen,[1,50]);assert.equal(queue.dropped,48);
const failed=new LatestFrameQueue(async()=>{throw Error('consumer failure');});failed.push({seq:1});await assert.rejects(failed.finish(),/consumer failure/);
if(process.argv.includes('--hardware')) {
 const devices=await cameraDevices();assert.ok(devices.length,'No camera available');
 const source=new LiveCameraSource(devices[0].index,640,480,30,3);
 let previous=-Infinity, frames=0;
 await source.consume(new AbortController().signal,async f=>{assert.equal(f.pixels.length,640*480*3);assert.ok(f.sourceTimestampSec>previous);previous=f.sourceTimestampSec;frames++;});
 assert.ok(frames>=10,`Only ${frames} hardware frames`);
 console.log(JSON.stringify({result:'PASS',kind:'hardware capture, no target accuracy claim',device:devices[0],frames,dropped:source.droppedFrames,pts_preserved:true}));
} else if(process.platform==='darwin') {
 // Synthetic AVFoundation-output stand-in: real FFmpeg timestamps and raw framing,
 // including 0.1 s spacing. No camera or recordings are opened by default.
 const dir=await mkdtemp(join(tmpdir(),'optitrack-live-check-'));
 const shim=join(dir,'fixture-ffmpeg');
 await writeFile(shim, '#!/bin/sh\nexec ffmpeg -nostdin -hide_banner -loglevel info -re -f lavfi -i "testsrc=size=640x480:rate=10:duration=1" -vf format=rgb24,showinfo -threads 1 -fps_mode passthrough -pix_fmt rgb24 -f rawvideo pipe:1\n');
 await chmod(shim,0o700);
 const previousExe=process.env.FSOC_FFMPEG;process.env.FSOC_FFMPEG=shim;
 try {
  const source=new LiveCameraSource(0,640,480,30,3), timestamps=[];
  await source.consume(new AbortController().signal,async f=>{assert.equal(f.pixels.length,640*480*3);timestamps.push(f.sourceTimestampSec);});
  assert.deepEqual(timestamps,Array.from({length:10},(_,i)=>i/10));
  const slow=new LiveCameraSource(0,640,480,30,3);let last;
  await slow.consume(new AbortController().signal,async f=>{if(last!==undefined)assert.ok(Math.abs(f.predictionDtSec-(f.sourceTimestampSec-last))<1e-9);last=f.sourceTimestampSec;await new Promise(r=>setTimeout(r,250));});
  assert.ok(slow.droppedFrames>0);assert.equal(last,.9);
  const abort=new AbortController(), stopped=new LiveCameraSource(0,640,480,30,3);let count=0;
  await stopped.consume(abort.signal,async()=>{if(++count===2)abort.abort();});assert.equal(count,2);
  const limited=new LiveCameraSource(0,640,480,30,.3);let limitedCount=0;
  await limited.consume(new AbortController().signal,async()=>{limitedCount++;});assert.ok(limitedCount>=1&&limitedCount<=3);
  await writeFile(shim, '#!/bin/sh\nexec ffmpeg -nostdin -hide_banner -loglevel info -re -f lavfi -i "color=c=black:s=640x480:r=30:d=1,drawbox=x=310:y=230:w=14:h=14:color=lime:t=fill" -vf format=rgb24,showinfo -threads 1 -fps_mode passthrough -pix_fmt rgb24 -f rawvideo pipe:1\n');
  const workerResult = await new Promise((resolveResult,reject)=>{
    const configuration=LiveCameraSchema.parse({mode:'live_camera',device_index:0});
    const worker=new Worker(resolve('.backend/backend/worker.js'),{workerData:{directory:dir,run:{run_id:randomUUID(),mode:'live_camera',configuration,engine_version:'synthetic-test'}}});
    const timer=setTimeout(()=>{void worker.terminate();reject(Error('worker timeout'));},15000);
    let batches=0, final;
    worker.on('error',reject);
    worker.on('message',message=>{
      try {
        if(message.type==='batch'){batches++;assert.equal(message.preview.frame,message.rows.at(-1).frame);for(const r of message.rows){assert.equal(r.centroidErrorPx,null);assert.ok(r.video);}}
        if(message.type==='done'){final=message;}
      } catch(e){void worker.terminate();reject(e);}
    });
    worker.on('exit',()=>{clearTimeout(timer);try{assert.equal(final?.status,'COMPLETED',final?.error);assert.ok(final.metrics.frames>=15);assert.ok(final.metrics.detectionRatePercent>80);assert.ok(batches>0);resolveResult({frames:final.metrics.frames,detection:final.metrics.detectionRatePercent,batches});}catch(e){reject(e);}});
  });
  console.log(JSON.stringify({result:'PASS',kind:'synthetic capture transport and shared tracker worker',timestamps,drops:slow.droppedFrames,stop_frames:count,duration_limit_frames:limitedCount,queue_bounded:true,worker:workerResult}));
 } finally {if(previousExe===undefined)delete process.env.FSOC_FFMPEG;else process.env.FSOC_FFMPEG=previousExe;}
} else console.log('PASS: bounded queue/schema. Native transport tests require macOS.');

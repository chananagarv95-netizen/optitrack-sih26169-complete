import {chromium} from './viewer-deps/node_modules/playwright/index.mjs';
import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..');
const browser=await chromium.launch({executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true,args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--allow-file-access-from-files']});
const page=await browser.newPage({viewport:{width:1680,height:1200},deviceScaleFactor:1});
if(process.argv.includes('--probe')) { await page.setContent('<canvas id="c"></canvas>');console.log('WebGL2 available:',await page.evaluate(()=>!!document.getElementById('c').getContext('webgl2')));await browser.close();process.exit(0); }
page.on('pageerror',e=>console.log('PAGE_ERROR',e.message));
await page.goto('file://'+root+'/ASSEMBLY/index.html');
await page.waitForFunction(()=>window.D2?.ready,{timeout:120000});
await page.evaluate(()=>{document.body.classList.add('capture');dispatchEvent(new Event('resize'));});
const views=['front','side','top','iso','exploded','pan','tilt','servo','phone','clamp','laser','idler','cables','rear','sweep','panstop','tiltstop','panstack'];
for(let i=0;i<views.length;i++){
 const v=views[i];await page.evaluate(v=>window.D2.setView(v),v);await page.waitForTimeout(500);
 await page.screenshot({path:path.join(root,'RENDERS',`${String(i+1).padStart(2,'0')}_${v}.png`)});console.log('Rendered',v);
}
await page.evaluate(()=>window.D2.setView('iso'));
const proof=await page.evaluate(async()=>{
 const digest=async b=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b))).map(v=>v.toString(16).padStart(2,'0')).join('');
 return await Promise.all(window.D2.manifest.parts.map(async r=>{
  const mesh=window.D2.meshes.get(r.id),a=mesh.geometry.attributes.position.array;
  const bytes=Uint8Array.from(atob(window.D2_DATA.stl[r.id]),c=>c.charCodeAt(0));
  const e=mesh.matrix.elements;
  return {id:r.id,stl:r.stl,sha256:await digest(bytes),position_sha256:await digest(a.buffer),matrix:[0,1,2,3].map(i=>[0,1,2,3].map(j=>e[j*4+i])),triangles:a.length/9,visible:mesh.visible};
 }));
});await fs.writeFile(path.join(root,'VALIDATION/render_mesh_proof.json'),JSON.stringify(proof,null,2));
await browser.close();

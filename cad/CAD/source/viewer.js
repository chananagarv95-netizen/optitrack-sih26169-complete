import * as THREE from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {STLLoader} from 'three/addons/loaders/STLLoader.js';

const data=window.D2_DATA, manifest=data.manifest;
const area=document.getElementById('viewport');
const renderer=new THREE.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});
renderer.setPixelRatio(Math.min(devicePixelRatio,2));renderer.setSize(area.clientWidth,area.clientHeight);
renderer.setClearColor(0xe9eef2);renderer.outputColorSpace=THREE.SRGBColorSpace;
renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.2;
renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;area.appendChild(renderer.domElement);
const scene=new THREE.Scene();scene.background=new THREE.Color(0xe9eef2);
const camera=new THREE.OrthographicCamera(-200,200,160,-160,0.1,5000);camera.up.set(0,0,1);
const controls=new OrbitControls(camera,renderer.domElement);controls.enableDamping=true;
scene.add(new THREE.HemisphereLight(0xffffff,0x7a8998,2.8));
function light(pos,intensity){const l=new THREE.DirectionalLight(0xffffff,intensity);l.position.set(...pos);scene.add(l);return l;}
const key=light([-260,400,650],3.0);key.castShadow=true;key.shadow.mapSize.set(2048,2048);
Object.assign(key.shadow.camera,{left:-250,right:250,top:250,bottom:-250,near:20,far:1200});key.shadow.bias=-.0004;
light([380,-220,430],1.5);light([-200,-350,100],.8);
const floor=new THREE.Mesh(new THREE.PlaneGeometry(1800,1800),new THREE.MeshStandardMaterial({color:0xe9eef2,roughness:1}));floor.position.z=-10;floor.receiveShadow=true;scene.add(floor);
const loader=new STLLoader(), meshes=new Map(), edges=new Map();
for(const rec of manifest.parts){
 const bytes=Uint8Array.from(atob(data.stl[rec.id]),c=>c.charCodeAt(0));
 const geom=loader.parse(bytes.buffer);geom.computeVertexNormals();
 const metal=rec.role==='fastener'||rec.id.includes('horn')&&!rec.printed||rec.id==='R_laser_module';
 const material=new THREE.MeshStandardMaterial({color:rec.color,metalness:metal?.55:0,roughness:metal?.35:.63});
 const mesh=new THREE.Mesh(geom,material);mesh.castShadow=true;mesh.receiveShadow=true;mesh.matrixAutoUpdate=false;
 mesh.userData=rec;mesh.name=rec.id;mesh.matrix.fromArray(rec.matrix_mm.flat()).transpose();scene.add(mesh);meshes.set(rec.id,mesh);
 if(rec.printed){const e=new THREE.LineSegments(new THREE.EdgesGeometry(geom,35),new THREE.LineBasicMaterial({color:0x273e4b,transparent:true,opacity:.23}));e.matrixAutoUpdate=false;e.matrix.copy(mesh.matrix);scene.add(e);edges.set(rec.id,e);}
}
// Analytical lines are explicitly labelled overlays, never hardware or STL solids.
const annotations=new THREE.Group();scene.add(annotations);
function line(points,color){const l=new THREE.Line(new THREE.BufferGeometry().setFromPoints(points.map(p=>new THREE.Vector3(...p))),new THREE.LineDashedMaterial({color,dashSize:4,gapSize:3,depthTest:false}));l.computeLineDistances();l.renderOrder=10;annotations.add(l);return l;}
const PO=manifest.pan_origin,TZ=manifest.tilt_origin[2];
const panline=line([[PO[0],0,-2],[PO[0],0,267]],0xd23d5a);
const tiltline=line([[-110,0,TZ],[100,0,TZ]],0x256acc);
const camline=line([[0,0,0],[0,0,0.01]],0x1a9969);camline.visible=false; // camera position UNKNOWN: no ray drawn
const LA=manifest.parts.find(r=>r.id==='R_laser_aperture').bounds_assembly_mm;const lc=[0,1,2].map(i=>(LA[0][i]+LA[1][i])/2);
const laserline=line([[lc[0],lc[1],lc[2]],[lc[0],180,lc[2]]],0xdd535b);
const panF=r=>['fixed','pan'].includes(r.stage)&&!/^(04_|05_|06_)/.test(r.id)&&!/(foot|bush|tiltear|tilt_servo|tilt_horn|R_cable_anchor)/.test(r.id)&&r.role!=='cable';
const views={
 front:{title:'01 / FULL ASSEMBLY — CAMERA SIDE (FRONT)',pos:[0,700,135],target:[5,0,128],span:360},
 side:{title:'02 / FULL ASSEMBLY — RIGHT SIDE',pos:[700,0,135],target:[0,0,128],span:360},
 top:{title:'03 / FULL ASSEMBLY — TOP',pos:[0,0,800],target:[5,0,110],span:330,up:[0,1,0]},
 iso:{title:'04 / FULL ASSEMBLY — ISOMETRIC',pos:[-440,610,390],target:[5,0,130],span:380},
 exploded:{title:'05 / EXPLODED ASSEMBLY',pos:[-510,690,480],target:[0,0,178],span:580,explode:true},
 pan:{title:'06 / PAN AXIS + PAD SUPPORT',pos:[-270,370,160],target:[0,0,40],span:200,filter:panF},
 tilt:{title:'07 / TILT DRIVE + PASSIVE SUPPORT (phone and clamp hidden)',pos:[-300,390,260],target:[15,0,160],span:240,filter:r=>r.stage!=='fixed'&&r.role!=='cable'&&!['R_phone','R_screen','R_usb_plug','R_clamp_keepout','R_clamp_lug','02_PAN_DECK','R_pan_horn','08A_HORN_ADAPTER_PAN'].includes(r.id)&&!/(laser|foot|panadapt|panstop|panhorn|pan_horn)/i.test(r.id)},
 servo:{title:'08 / MG996R TILT SERVO: EARS + HORN INTERFACE',pos:[130,340,215],target:[-73,0,162],span:110,filter:r=>/tilt_servo|tilt_horn|tiltear|08B_|tilthorn|^04_/.test(r.id)},
 phone:{title:'09 / PHONE IN THE EXISTING CLAMP ON THE TILT CARRIER',pos:[260,420,120],target:[25,0,125],span:230,filter:r=>r.stage==='tilt'&&r.role!=='cable'&&!/horn|tilthorn|08B_|cradle/.test(r.id)},
 clamp:{title:'10 / CLAMP INTERFACE — KEYED PLATES + ANTI-ROTATION SHIM (SCREEN SIDE)',pos:[190,-330,70],target:[57,-6,118],span:120,filter:r=>['09_CLAMP_ADAPTER','10_CLAMP_BACKING_PLATE','12_CLAMP_ANTIROTATION_SHIM','R_clamp_keepout','R_clamp_lug','03_TILT_CARRIER'].includes(r.id)||/hanger|clamp_m4|clampkey/.test(r.id)},
 laser:{title:'11 / REMOVABLE LASER MOUNT',pos:[160,300,260],target:[16,18,168],span:95,filter:r=>/laser/i.test(r.id)||['03_TILT_CARRIER','R_phone','R_clamp_keepout','R_clamp_lug'].includes(r.id)},
 idler:{title:'12 / PASSIVE TILT SUPPORT — TRUNNION, BUSHING, U-SLOT UPRIGHT',pos:[240,-240,250],target:[74,0,167],span:105,filter:r=>['05_PASSIVE_UPRIGHT','06_BUSHING_CARTRIDGE','07_TRUNNION','03_TILT_CARRIER'].includes(r.id)||/stub|bush|trfl|hanger/.test(r.id)},
 cables:{title:'13 / CABLE ROUTING (NEUTRAL)',pos:[310,-560,315],target:[5,-18,125],span:370,cables:true},
 rear:{title:'14 / SCREEN SIDE (DISPLAY UNOBSTRUCTED)',pos:[0,-700,135],target:[5,0,128],span:360},
 sweep:{title:'15 / TILT +45° POSE',pos:[-440,610,390],target:[5,0,130],span:380,tilt:45},
 panstop:{title:'16 / PAN HARD STOP AT +100°',pos:[330,-330,190],target:[50,10,40],span:150,pan:100,filter:r=>r.stage==='fixed'&&r.role!=='cable'&&!/esp32|pcb/i.test(r.id)||r.id==='02_PAN_DECK'||/panstop/.test(r.id)},
 tiltstop:{title:'17 / TILT HARD STOP AT +70°',pos:[260,-260,230],target:[72,0,167],span:90,tilt:70,filter:r=>['05_PASSIVE_UPRIGHT','07_TRUNNION','06_BUSHING_CARTRIDGE'].includes(r.id)||/stub|bush|trfl/.test(r.id)},
 panstack:{title:'18 / PAN JOINT — EXPLODED',pos:[-290,390,175],target:[0,0,25],span:260,explode:true,filter:panF}
};
const notes={
 front:'Camera side of the phone. The upper half of the phone back is kept clear for the rear camera (its exact position is a field calibration value). Laser beam dashed.',
 side:'Tilt axis (blue dashed) at the phone mid-height, just behind the phone. Driven side: MG996R in the U-channel upright. Passive side: printed trunnion in a replaceable bushing.',
 top:'Pan axis (red dashed) at the base centre. Whole upper frame and phone rotate on pan; the ESP32 stays on the fixed base.',
 iso:'Blue = pan-moving frame · amber = tilt carrier · violet = replaceable interfaces · charcoal = base / MG996R · grey block = keep-out envelope of the existing clamp (not its geometry).',
 exploded:'Exploded offsets are display-only. Every component is the exported STL at its manifest transform.',
 pan:'Deck rides on three PTFE/HDPE pads on the base posts; the horn adapter carries torque. The M3 pin under the deck meets the two base towers at the pan hard stops.',
 tilt:'Tilt torque: servo → horn → adapter → driven plate → torsion beam → clamp adapter. The carrier is a beam on two supports (servo output + passive trunnion), so the servo shaft is not the only bearing.',
 servo:'Ear holes are slotted outward (pitch 49.0–50.6 mm). The purchased horn is bolted to a printed adapter; no spline is printed.',
 phone:'The existing spring clamp holds the phone by its lug (hole axis along the phone length, beside the fixed jaw — from the photos). The adapter slides ±4 mm in y; every position keeps the phone back ≥ 2 mm from the carrier beam.',
 clamp:'Lug clamped between the cheek and the backing plate (M4 + M3 keying bolt). The fixed-jaw face bears on shim 12, a positive stop against the clamp turning about the M4. The 0.75 mm strip is not a load path.',
 laser:'Two M3 bolts through the carrier beam; slot gives about ±6° yaw, shims give pitch; two 2.5 mm cable ties pass through 3.2 × 1.8 tunnels and over the laser.',
 idler:'The trunnion stub drops into the U-slot from above; the bushing cartridge slides on from outboard and closes the slot. M3 × 35 core, Ø12 fender washer and DIN 985 nyloc turn with the journal.',
 cables:'Neutral routing only. USB and laser leads leave the tilt stage near the passive axis, loop to the passive upright, then to the base.',
 rear:'Display side: nothing of the carrier crosses the screen.',
 sweep:'Rigid geometry pose. Cables are hidden away from neutral; their service-loop lengths are checked in VALIDATION (J3), their bending is not.',
 panstop:'Pan pin (M3 × 35) against the base tower. Measured stop angle is reported in VALIDATION.',
 tiltstop:'Trunnion lug against the upright boss. Measured stop angle is reported in VALIDATION.',
 panstack:'Fixed servo → purchased horn → printed adapter → deck. Three pads carry the deck weight.'
};
let state={view:'iso',pan:0,tilt:0,explode:false,axes:true,selected:null};
function about(axis,angle,point){const m=new THREE.Matrix4().makeTranslation(...point);return m.multiply(new THREE.Matrix4().makeRotationAxis(new THREE.Vector3(...axis),THREE.MathUtils.degToRad(angle))).multiply(new THREE.Matrix4().makeTranslation(...point.map(v=>-v)));}
function update(){
 const v=views[state.view];const p=about([0,0,1],state.pan,PO),t=about([1,0,0],state.tilt,[0,0,TZ]);
 for(const [id,m]of meshes){
  const r=m.userData;let trans=new THREE.Matrix4();
  if(r.stage==='pan'||r.stage==='tilt')trans.copy(p);if(r.stage==='tilt')trans.multiply(t);
  let e=r.explode_mm||[0,0,0];
  if(state.explode&&e.every(n=>n===0))e=r.stage==='tilt'?[0,0,100]:r.stage==='pan'?[0,0,45]:[0,0,-55];
  if(state.explode)trans.premultiply(new THREE.Matrix4().makeTranslation(...e));
  m.matrix.copy(trans).multiply(new THREE.Matrix4().fromArray(r.matrix_mm.flat()).transpose());
  m.visible=(!v.filter||v.filter(r))&&(!state.selected||id===state.selected);
  if(r.role==='cable'&&(state.pan||state.tilt||state.explode))m.visible=false;
  if(v.cables&&r.printed){m.material.transparent=true;m.material.opacity=.42;m.material.depthWrite=false;}else{m.material.transparent=false;m.material.opacity=1;m.material.depthWrite=true;}
  const ed=edges.get(id);if(ed){ed.matrix.copy(m.matrix);ed.visible=m.visible;}
 }
 floor.visible=!state.explode;
 annotations.visible=state.axes&&!state.explode;
 panline.visible=!['servo','phone','laser','idler','tilt','clamp','tiltstop'].includes(state.view);
 tiltline.visible=!['pan','laser','clamp','panstop','panstack'].includes(state.view);
 camline.visible=false;
 laserline.visible=['iso','laser','cables'].includes(state.view);
 for(const a of [tiltline,camline,laserline]){a.matrixAutoUpdate=false;a.matrix.copy(p);if(a!==tiltline)a.matrix.multiply(t);}
 document.getElementById('title').textContent=v.title;document.getElementById('note').textContent=notes[state.view];
 document.getElementById('angles').textContent=`PAN ${state.pan.toFixed(0)}°  /  TILT ${state.tilt.toFixed(0)}°`;
 renderer.render(scene,camera);
}
function setView(name){
 state.view=name;const v=views[name];state.explode=!!v.explode;state.pan=v.pan||0;state.tilt=v.tilt||0;state.selected=null;
 camera.up.set(...(v.up||[0,0,1]));camera.position.set(...v.pos);controls.target.set(...v.target);const asp=area.clientWidth/area.clientHeight;camera.left=-v.span*asp/2;camera.right=v.span*asp/2;camera.top=v.span/2;camera.bottom=-v.span/2;camera.updateProjectionMatrix();camera.lookAt(controls.target);controls.update();
 document.getElementById('pan').value=state.pan;document.getElementById('tilt').value=state.tilt;document.getElementById('explode').checked=state.explode;update();
}
window.D2={setView,update,meshes,manifest,renderer,state,ready:true,renderProof(){return manifest.parts.map(r=>({id:r.id,stl:r.stl,sha256:r.sha256,matrix:r.matrix_mm,triangles:meshes.get(r.id).geometry.attributes.position.count/3}));}};
for(const [k,v]of Object.entries(views)){const b=document.createElement('button');b.textContent=v.title.split(' / ')[0]+' '+k;b.onclick=()=>setView(k);document.getElementById('views').appendChild(b);}
for(const id of ['pan','tilt'])document.getElementById(id).oninput=e=>{state[id]=+e.target.value;update();};
document.getElementById('explode').onchange=e=>{state.explode=e.target.checked;update();};
document.getElementById('axes').onchange=e=>{state.axes=e.target.checked;update();};
document.getElementById('reset').onclick=()=>setView('iso');
const selector=document.getElementById('parts');
for(const r of manifest.parts){const o=document.createElement('option');o.value=r.id;o.textContent=r.id+' — '+r.name;selector.appendChild(o);}
selector.onchange=e=>{state.selected=e.target.value||null;update();};
window.addEventListener('resize',()=>{renderer.setSize(area.clientWidth,area.clientHeight);setView(state.view);});
function frame(){requestAnimationFrame(frame);controls.update();renderer.render(scene,camera);}setView('iso');frame();

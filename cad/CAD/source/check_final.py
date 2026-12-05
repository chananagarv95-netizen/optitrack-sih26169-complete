"""Design 2 FINAL REV-B - automated validation. Consumes ONLY the manifest and the exported STL/STEP files.
Writes VALIDATION/validation_results.json. Nominal rigid geometry; no tolerance stack, FEA or real hardware."""
from pathlib import Path
import json,hashlib,math,time
import numpy as np, trimesh, manifold3d as mf, networkx as nx
import cadquery as cq

t0=time.time()
R=Path(__file__).resolve().parents[2]
M=json.loads((R/'ASSEMBLY/assembly_manifest.json').read_text());recs=M['parts'];P=json.loads((R/'CAD/source/parameters.json').read_text())
by={r['id']:r for r in recs};T=P['tilt_axis_z'];PO=np.array(M['pan_origin'],float);TO=np.array(M['tilt_origin'],float)
out={'limits':'Rigid nominal meshes at sampled poses. No tolerance stack, flexible-cable motion, strength, creep or real-hardware fit.'}
def rot(axis,deg,o):return trimesh.transformations.rotation_matrix(math.radians(deg),axis,o)
def tr(delta):return trimesh.transformations.translation_matrix(delta)
def to_mani(m):return mf.Manifold(mf.Mesh(np.asarray(m.vertices,dtype=np.float32),np.asarray(m.faces,dtype=np.uint32)))
def bover(a,b,pad=0.0):return not(np.any(a[1]+pad<=b[0]) or np.any(b[1]+pad<=a[0]))

print('A.',round(time.time()-t0,1),flush=True)
# ---------- A. mesh integrity, every STL on disk (assembly, reference, coupons) ----------
def mesh_check(path):
 raw=trimesh.load_mesh(path,process=False);m=trimesh.load_mesh(path,process=True)
 e=np.sort(m.edges,axis=1);_,cnt=np.unique(e,axis=0,return_counts=True)
 dup=len(m.faces)-len(np.unique(np.sort(m.faces,axis=1),axis=0))
 mani=to_mani(m)
 return {'file':str(path.relative_to(R)),'triangles':len(raw.faces),'watertight':bool(m.is_watertight),'winding_consistent':bool(m.is_winding_consistent),
  'positive_volume':bool(m.volume>0),'degenerate_faces':int((raw.area_faces<1e-12).sum()),'duplicate_faces':int(dup),
  'non_manifold_or_open_edges':int((cnt!=2).sum()),'bodies':len(m.split(only_watertight=False)),'manifold3d_status':str(mani.status()).split('.')[-1],
  'manifold3d_volume_matches':bool(abs(mani.volume()-m.volume)<1e-3*max(1,m.volume)),'extents_mm':[round(v,3) for v in m.extents]}
checks=[mesh_check(p) for p in sorted((R/'STL').rglob('*.stl'))]
printed_ok=all(c['watertight'] and c['winding_consistent'] and c['positive_volume'] and c['degenerate_faces']==0 and c['duplicate_faces']==0
 and c['non_manifold_or_open_edges']==0 and c['bodies']==1 and c['manifold3d_status']=='NoError' and c['manifold3d_volume_matches'] for c in checks)
refs=[mesh_check(p) for p in sorted((R/'ASSEMBLY/reference_stl').glob('*.stl'))]
out['A_printable_stl_integrity']={'files':len(checks),'all_pass':printed_ok,'detail':checks}
out['A_reference_stl_integrity']={'files':len(refs),'all_watertight':all(c['watertight'] for c in refs),'failures':[c['file'] for c in refs if not c['watertight'] or c['manifold3d_status']!='NoError']}

# ---------- load assembly ----------
meshes={};manis={};hash_bad=[]
for r in recs:
 f=R/r['stl'];m=trimesh.load_mesh(f,process=True);m.apply_transform(r['matrix_mm']);meshes[r['id']]=m;manis[r['id']]=to_mani(m)
 if hashlib.sha256(f.read_bytes()).hexdigest()!=r['sha256']:hash_bad.append(r['id'])
out['B_manifest_hashes']={'components':len(recs),'mismatches':hash_bad,
 'source_and_parameter_hashes_match':all(hashlib.sha256(f.read_bytes()).hexdigest()==M[k] for f,k in [(R/'CAD/source/build_final.py','source_sha256'),(R/'CAD/source/parameters.json','parameter_sha256')])}
def vol(a,b):return (manis[a]^manis[b]).volume()

print('C.',round(time.time()-t0,1),flush=True)
# ---------- C. neutral interference ----------
ALLOWED={frozenset(p):why for p,why in [
 (('H_pan_horn_center','R_pan_servo'),'factory horn screw threads into the servo output'),(('H_pan_horn_center','R_pan_horn'),'factory horn screw passes the horn'),
 (('H_tilt_horn_center','R_tilt_servo'),'factory horn screw threads into the servo output'),(('H_tilt_horn_center','R_tilt_horn'),'factory horn screw passes the horn'),
 (('H_clamp_m4','R_clamp_lug'),'M4 passes through the clamp lug Ø4 hole (bolt fills the hole)'),
 (('R_usb_cable','R_usb_plug'),'cable enters its plug'),(('R_tilt_wire','R_tilt_servo'),'lead exits its servo'),(('R_pan_wire','R_pan_servo'),'lead exits its servo'),
 (('R_laser_wire','R_laser_module'),'lead exits the laser')]}
for i in range(4):
 ALLOWED[frozenset([f'H_panhorn{i}','R_pan_horn'])]='self-tapping horn screw cuts its thread in the horn hole'
 ALLOWED[frozenset([f'H_tilthorn{i}','R_tilt_horn'])]='self-tapping horn screw cuts its thread in the horn hole'
primary=[r for r in recs if r['role']=='part' and r['id']!='R_laser_aperture']
neutral=[];detail=[]
for i,a in enumerate(primary):
 for b in primary[i+1:]:
  if bover(meshes[a['id']].bounds,meshes[b['id']].bounds) and (v:=vol(a['id'],b['id']))>0.1:
   neutral.append({'a':a['id'],'b':b['id'],'mm3':round(v,3),'class':ALLOWED.get(frozenset([a['id'],b['id']]),'UNRESOLVED')})
for a in [r for r in recs if r['role'] in ['cable','fastener']]:
 for b in primary+[r for r in recs if r['role']=='fastener' and r['id']!=a['id']]:
  if a['role']=='fastener' and b['role']=='fastener' and a['id'][2:]==b['id'][2:]:continue
  if b['role']=='fastener' and b['id']<a['id'] and a['role']=='fastener':continue
  if bover(meshes[a['id']].bounds,meshes[b['id']].bounds) and (v:=vol(a['id'],b['id']))>0.1:
   detail.append({'a':a['id'],'b':b['id'],'mm3':round(v,3),'class':ALLOWED.get(frozenset([a['id'],b['id']]),'UNRESOLVED')})
out['C_neutral_interference']={'primary_pairs_over_0.1mm3':neutral,'fastener_cable_contacts':detail,
 'unresolved':[x for x in neutral+detail if x['class']=='UNRESOLVED']}

# ---------- motion helpers ----------
def pose_T(stage,pan,tilt):
 if stage=='tilt':return rot((0,0,1),pan,PO)@rot((1,0,0),tilt,TO)
 if stage=='pan':return rot((0,0,1),pan,PO)
 return np.eye(4)
def bounds_of(pid,Tm):
 c=trimesh.bounds.corners(meshes[pid].bounds);p=trimesh.transform_points(c,Tm);return np.array([p.min(0),p.max(0)])

print('E.',round(time.time()-t0,1),flush=True)
# ---------- E. hard stops by bisection ----------
pin=['H_panstop'];stopper='01_BASE'
def pan_contact(a):
 Tm=pose_T('pan',a,0);return max((manis[p].transform(Tm[:3,:])^manis[stopper]).volume() for p in pin)
def tilt_contact(a):
 Tm=pose_T('tilt',0,a);return (manis['07_TRUNNION'].transform(Tm[:3,:])^manis['05_PASSIVE_UPRIGHT']).volume()
def first_contact(f,lo,hi,thr=0.01):
 assert f(lo)<=thr,('already touching at',lo)
 a=lo
 while a<hi and f(a+0.25)<=thr:a+=0.25          # fine forward scan (thin stops can be jumped over)
 if a>=hi:return None
 lo,hi=a,a+0.25
 for _ in range(30):
  mid=(lo+hi)/2
  if f(mid)>thr:hi=mid
  else:lo=mid
 return round(lo,3)
stops={'pan_positive_deg':first_contact(pan_contact,90,115),'pan_negative_deg':-first_contact(lambda a:pan_contact(-a),90,115),
 'tilt_positive_deg':first_contact(tilt_contact,55,85),'tilt_negative_deg':-first_contact(lambda a:tilt_contact(-a),55,85)}
stops['pan_overlap_2deg_past_stop_mm3']=round(pan_contact(stops['pan_positive_deg']+2),2)
stops['tilt_overlap_2deg_past_stop_mm3']=round(tilt_contact(stops['tilt_positive_deg']+2),2)
out['E_hard_stops']=stops
PAN_LIM=(stops['pan_negative_deg'],stops['pan_positive_deg']);TILT_LIM=(stops['tilt_negative_deg'],stops['tilt_positive_deg'])

print('D.',round(time.time()-t0,1),flush=True)
# ---------- D. pose sweep (every cross-stage rigid pair) ----------
sweep=[r for r in recs if r['role'] in ['part','fastener','phone_detail','laser_detail','board_detail'] and r['stage'] in ('fixed','pan','tilt')]
cross=[(a['id'],b['id']) for i,a in enumerate(sweep) for b in sweep[i+1:] if a['stage']!=b['stage'] and frozenset([a['id'],b['id']]) not in ALLOWED]
STOP_PAIRS={frozenset(['H_panstop','01_BASE']),frozenset(['N_panstop','01_BASE']),frozenset(['W_panstop','01_BASE']),frozenset(['07_TRUNNION','05_PASSIVE_UPRIGHT'])}
pans=sorted(set([a for a in range(-100,101,5) if PAN_LIM[0]<a<PAN_LIM[1]]+[round(PAN_LIM[0]+.2,2),round(PAN_LIM[1]-.2,2)]))
tilts=sorted(set([a for a in range(-70,71,5) if TILT_LIM[0]<a<TILT_LIM[1]]+[round(TILT_LIM[0]+.2,2),round(TILT_LIM[1]-.2,2)]))
hits={};tests=0;poses=0;minclear={}
for pa in pans:
 for ta in tilts:
  poses+=1;Ts={s:pose_T(s,pa,ta) for s in ('fixed','pan','tilt')}
  st={r['id']:(manis[r['id']].transform(Ts[r['stage']][:3,:]),bounds_of(r['id'],Ts[r['stage']])) for r in sweep}
  for a,b in cross:
   if not bover(st[a][1],st[b][1]):continue
   tests+=1;v=(st[a][0]^st[b][0]).volume()
   if v>0.1:
    k=a+' / '+b
    if k not in hits or v>hits[k]['mm3']:hits[k]={'pan':pa,'tilt':ta,'mm3':round(v,3),'designed_stop':frozenset([a,b]) in STOP_PAIRS}
REQ_P=[round(PAN_LIM[0]+.2,2),-45,0,45,round(PAN_LIM[1]-.2,2)];REQ_T=[round(TILT_LIM[0]+.2,2),-30,0,30,round(TILT_LIM[1]-.2,2)]
req=[(p,t) for p in REQ_P for t in REQ_T]
out['D_pose_sweep']={'pan_samples_deg':pans,'tilt_samples_deg':tilts,'poses':poses,'cross_stage_boolean_tests':tests,
 'required_grid':{'pan':REQ_P,'tilt':REQ_T},'required_grid_all_included':all(p in pans and t in tilts for p,t in req),'collisions':list(hits.items()),
 'unplanned_collisions':[k for k,v in hits.items() if not v['designed_stop']]}
# per required pose: collisions and the minimum clearance between stages (union of rigid parts per stage, exact manifold gap)
def stage_union(stage,Tm,excl=()):
 ms=[manis[r['id']].transform(Tm[:3,:]) for r in sweep if r['stage']==stage and r['id'] not in excl]
 return mf.Manifold.batch_boolean(ms,mf.OpType.Add)
# Designed contacts excluded from the clearance figure: drive trains (horn on spline, horn screw), passive journal/bushing and
# stop pairs, pan pads. Overlap is reported for everything except the two factory-screw threads (ALLOWED).
X_TILT=('07_TRUNNION','R_tilt_horn','H_tilt_horn_center');X_PAN_T=('05_PASSIVE_UPRIGHT','06_BUSHING_CARTRIDGE','R_tilt_servo')
X_PAN_F=('R_pan_horn','H_pan_horn_center','H_panstop','N_panstop','W_panstop','02_PAN_DECK');X_FIX=('R_pan_servo',)
table=[]
for pa,ta in req:
 Ts={s:pose_T(s,pa,ta) for s in ('fixed','pan','tilt')}
 u={s:stage_union(s,Ts[s],('H_pan_horn_center','H_tilt_horn_center')) for s in ('fixed','pan','tilt')}
 table.append({'pan':pa,'tilt':ta,'tilt_vs_pan_overlap_mm3':round((u['tilt']^u['pan']).volume(),3),'pan_vs_fixed_overlap_mm3':round((u['pan']^u['fixed']).volume(),3),
  'tilt_vs_fixed_overlap_mm3':round((u['tilt']^u['fixed']).volume(),3),
  'min_gap_tilt_to_pan_excl_designed_contacts_mm':round(stage_union('tilt',Ts['tilt'],X_TILT).min_gap(stage_union('pan',Ts['pan'],X_PAN_T),10.0),3),
  'min_gap_tilt_to_fixed_mm':round(u['tilt'].min_gap(u['fixed'],30.0),3),
  'min_gap_pan_to_fixed_excl_designed_contacts_mm':round(stage_union('pan',Ts['pan'],X_PAN_F).min_gap(stage_union('fixed',Ts['fixed'],X_FIX),10.0),3)})
out['D_required_pose_table']=table

# lowest points of the moving payload over the tilt range (clearance to deck top z=63)
clr=[]
for pid in ['R_phone','R_usb_plug','R_clamp_keepout','R_clamp_lug','03_TILT_CARRIER','09_CLAMP_ADAPTER','10_CLAMP_BACKING_PLATE','12_CLAMP_ANTIROTATION_SHIM','H_clamp_m4','H_clampkey','11_LASER_MOUNT','R_laser_module']:
 low=1e9;at=0
 for a in np.linspace(TILT_LIM[0],TILT_LIM[1],281):
  z=trimesh.transform_points(meshes[pid].vertices,rot((1,0,0),a,TO))[:,2].min()
  if z<low:low,at=z,a
 clr.append({'part':pid,'min_z_mm':round(low,2),'clearance_to_deck_top_mm':round(low-63,2),'at_tilt_deg':round(at,2)})
out['D_payload_min_clearance_to_deck']=clr

print('F.',round(time.time()-t0,1),flush=True)
# ---------- F. camera keep-out and laser line of sight ----------
PHX,PHY,_=M['clamp']['phone_centre'];PW,PT,PH=P['phone_width'],P['phone_thickness'],P['phone_height'];YB=M['clamp']['phone_back_y']
zone=trimesh.creation.box(extents=(PW,59.8,PH/2-10),transform=tr((PHX,YB+0.2+29.9,T+10+(PH/2-10)/2)))
zm=to_mani(zone);zone_hits=[]
for r in sweep:
 if r['id'] in ('R_phone','R_screen'):continue
 for ta in ([0] if r['stage']=='tilt' else np.linspace(TILT_LIM[0],TILT_LIM[1],29)):
  for pa in ([0] if r['stage']!='fixed' else np.linspace(PAN_LIM[0],PAN_LIM[1],21)):
   Tz=pose_T('tilt',pa,ta);Tp=pose_T(r['stage'],pa if r['stage']!='fixed' else 0,ta)
   v=(zm.transform(Tz[:3,:])^manis[r['id']].transform(Tp[:3,:])).volume()
   if v>0.01:zone_hits.append({'part':r['id'],'tilt':float(ta),'pan':float(pa),'mm3':round(v,3)});break
cz=meshes['R_laser_aperture'].centroid
beam=trimesh.creation.cylinder(radius=1.5,height=600,transform=tr((cz[0],cz[1]+300.5,cz[2]))@rot((1,0,0),-90,(0,0,0)))
bm=to_mani(beam);beam_hits=[r['id'] for r in sweep if r['id'] not in ('R_laser_module','R_laser_aperture') and (bm^manis[r['id']]).volume()>0.01]
out['F_optics']={'camera_keepout_zone':'phone width x 60 mm behind the back x from 10 mm above the phone centre to the phone top; the lens is assumed in the upper half (field-verified)',
 'camera_zone_intrusions':zone_hits,'laser_beam_600mm_obstructions_at_neutral':beam_hits}

print('G.',round(time.time()-t0,1),flush=True)
# ---------- G. floating parts (contact graph, exact point-to-surface distance) ----------
G=nx.Graph();G.add_nodes_from(r['id'] for r in recs)
for i,a in enumerate(recs):
 for b in recs[i+1:]:
  A,B=a['id'],b['id']
  if not bover(meshes[A].bounds,meshes[B].bounds,0.4):continue
  d=0.0 if (manis[A]^manis[B]).volume()>1e-6 else manis[A].min_gap(manis[B],0.5)   # exact mesh-to-mesh gap (manifold3d)
  if d<=0.35:G.add_edge(A,B,d=float(d))
comp=nx.node_connected_component(G,'01_BASE')
out['G_floating_parts']={'components':len(recs),'connected_to_base':len(comp),'not_connected':sorted(set(by)-comp),'contact_threshold_mm':0.35}

print('H.',round(time.time()-t0,1),flush=True)
# ---------- H. serviceability ----------
STEPS=[('S1 base, pan servo, ear bolts',['01_BASE','R_foot','R_pad','R_pan_servo','panear']),
 ('S2 pan horn, horn screw, pan horn adapter',['R_pan_horn','pan_horn_center','08A_HORN_ADAPTER_PAN','panhorn']),
 ('S3 deck onto the pan adapter; stop pin',['02_PAN_DECK','panadapt','panstop']),
 ('S4 uprights onto the deck (bolts from above, nuts captive in the deck)',['04_TILT_SERVO_UPRIGHT','05_PASSIVE_UPRIGHT','leftfoot','rightfoot']),
 ('S5 tilt servo into its upright, ear bolts',['R_tilt_servo','tiltear']),
 ('S6 tilt horn pressed onto the spline (no screw yet)',['R_tilt_horn']),
 ('S7 bench: carrier + tilt adapter + trunnion',['03_TILT_CARRIER','08B_HORN_ADAPTER_TILT','cradle','07_TRUNNION','trfl','stub_core']),
 ('S8 carrier lowered in; horn screws; horn centre screw',['tilthorn','tilt_horn_center']),
 ('S9 bushing cartridge onto the journal; fender washer + DIN 985 nyloc',['06_BUSHING_CARTRIDGE','bush']),
 ('S10 laser mount',['11_LASER_MOUNT','laser','R_laser']),
 ('S11 clamp adapter onto the carrier (captive nuts in the carrier)',['09_CLAMP_ADAPTER','hanger']),
 ('S12 anti-rotation shim hooked on the hanger',['12_CLAMP_ANTIROTATION_SHIM']),
 ('S13 existing clamp + backing plate + M4 + keying bolt',['R_clamp_keepout','R_clamp_lug','10_CLAMP_BACKING_PLATE','clamp_m4','clampkey']),
 ('S14 phone, USB, cables, ESP32',['R_phone','R_screen','R_usb','R_esp32','R_pcb','R_cable','R_tilt_wire','R_pan_wire','R_power_lead','R_laser_wire'])]
def step_of(pid):
 key=pid[2:] if pid[:2] in ('H_','W_','N_') else pid
 for k,(name,pref) in enumerate(STEPS):
  if any(key.startswith(p) for p in pref):return k
 return None
unassigned=[r['id'] for r in recs if step_of(r['id']) is None]
BENCH={6:['03_TILT_CARRIER','08B_HORN_ADAPTER_TILT','cradle','07_TRUNNION','trfl','stub_core']}
NUT_STEP={'stub_core':8}                     # fender washer + DIN 985 go on at S9, after the bushing cartridge
def present(k,pid):
 key=lambda q:q[2:] if q[:2] in ('H_','W_','N_') else q
 if k in BENCH:return [r['id'] for r in recs if any(key(r['id']).startswith(p) for p in BENCH[k]) and r['id']!=pid]
 return [r['id'] for r in recs if (s:=step_of(r['id'])) is not None and s<=k and r['id']!=pid]
tool=[];HW_AF={2:4.0,3:5.5,4:7.0}
for h in M['hardware']:
 hid='H_'+h['tag'];k=step_of(hid);r=by[hid]
 ax=np.array(h['axis']);c=np.array(h['start'])-h['head_h']*ax;out_dir=-ax
 rad={2:2.2,3:3.0,4:3.6}[h['d']];L=30.0
 cyl=trimesh.creation.cylinder(radius=rad,height=L,transform=tr(c+out_dir*(L/2+0.3))@trimesh.geometry.align_vectors((0,0,1),out_dir))
 cm=to_mani(cyl);blk=[]
 for q in present(k,hid):
  if q in ('W_'+h['tag'],'N_'+h['tag']) or by[q]['role'] in ('cable','soft'):continue
  if bover(np.array([cyl.bounds[0],cyl.bounds[1]]),meshes[q].bounds) and (cm^manis[q]).volume()>0.5:blk.append(q)
 # REV-B: spanner/socket access to every nut that is not captive (a Ø(corner+5) socket, 20 mm, from the nut's outer face)
 nb=None
 if h['nut'] and not h.get('captive_nut'):
  nax=ax;nf=np.array(h['start'])+(h['nut_at']+h['nut_t'])*nax;nr=HW_AF[h['d']]/math.sqrt(3)+2.5
  sock=trimesh.creation.cylinder(radius=nr,height=20,transform=tr(nf+nax*(10+0.3))@trimesh.geometry.align_vectors((0,0,1),nax));sm=to_mani(sock);nb=[]
  for q in present(NUT_STEP.get(h['tag'],k),hid):
   if q in ('H_'+h['tag'],'W_'+h['tag'],'N_'+h['tag']) or by[q]['role'] in ('cable','soft'):continue
   if bover(np.array([sock.bounds[0],sock.bounds[1]]),meshes[q].bounds) and (sm^manis[q]).volume()>0.5:nb.append(q)
 spanner=None
 if nb:                                     # socket blocked: try a flat open-end spanner from 8 directions around the nut
  nc=np.array(h['start'])+(h['nut_at']+h['nut_t']/2)*nax;af=HW_AF[h['d']];free=[]
  e1=np.cross(nax,[1,0,0] if abs(nax[0])<.9 else [0,1,0]);e1/=np.linalg.norm(e1);e2=np.cross(nax,e1)
  for ang in range(0,360,45):
   u=math.cos(math.radians(ang))*e1+math.sin(math.radians(ang))*e2;w_=np.cross(nax,u)
   Rm=np.eye(4);Rm[:3,0]=u;Rm[:3,1]=w_;Rm[:3,2]=nax;Rm[:3,3]=nc+u*(70/2-af/2-0.8)
   for SL in (70,50,35):                    # full spanner, short spanner, stubby/ignition spanner
    Rm[:3,3]=nc+u*(SL/2-af/2-0.8)
    bx=trimesh.creation.box(extents=(SL,af+6,h['nut_t']),transform=Rm);bxm=to_mani(bx);hit=False
    for q in present(NUT_STEP.get(h['tag'],k),hid):
     if q in ('H_'+h['tag'],'W_'+h['tag'],'N_'+h['tag']) or by[q]['role'] in ('cable','soft'):continue
     if bover(np.array([bx.bounds[0],bx.bounds[1]]),meshes[q].bounds) and (bxm^manis[q]).volume()>0.5:hit=True;break
    if not hit:free.append((ang,SL));break
  spanner={'open_end_spanner_free_direction_deg_and_length_mm':free,'longest_free_mm':max([l for _,l in free] or [0]),'pass':bool(free)}
 tool.append({'fastener':h['tag'],'size':f"M{h['d']}x{h['L']:g}",'step':STEPS[k][0],'tool_corridor_mm':[2*rad,L],'blocked_by':blk,'nut_socket_blocked_by':nb,'open_end_spanner':spanner})
def path_check(group,deltas,against,label):
 bad=[]
 for d in deltas:
  Tm=tr(d)
  for g in group:
   gm=manis[g].transform(Tm[:3,:]);gb=bounds_of(g,Tm)
   for q in against:
    if q in group:continue
    if bover(gb,meshes[q].bounds) and (v:=(gm^manis[q]).volume())>0.1:bad.append({'moving':g,'obstacle':q,'delta':list(map(float,d)),'mm3':round(v,2)})
 return {'path':label,'steps':len(deltas),'collisions':bad[:20],'pass':not bad}
ids=lambda pref:[r['id'] for r in recs if any((r['id'][2:] if r['id'][:2] in ('H_','W_','N_') else r['id']).startswith(p) for p in pref)]
upto=lambda k,excl=():[q for q in present(k,'') if q not in excl]
paths=[]
paths.append(path_check(['R_pan_servo'],[(0,0,z) for z in np.arange(1,61,1)],[q for q in upto(0) if q.startswith(('01_','R_pad','R_foot'))],'pan servo lifts out of its seat (+z)'))
paths.append(path_check(['R_tilt_servo'],[(x,0,0) for x in np.arange(1,50,1)],['04_TILT_SERVO_UPRIGHT','02_PAN_DECK'],'tilt servo withdraws inboard through the upright window (+x)'))
grp=[q for q in ids(['03_TILT_CARRIER','08B_HORN_ADAPTER_TILT','cradle','07_TRUNNION','trfl','stub_core']) if q not in ('N_stub_core','W_stub_core')]
env=[q for q in upto(5) if by[q]['role']!='cable']
paths.append(path_check(grp,[(0,0,z) for z in np.arange(1,121,1)],env,'carrier sub-assembly lowers into the yoke from above (-z), stub into the U-slot'))
paths.append(path_check(['06_BUSHING_CARTRIDGE'],[(x,0,0) for x in np.arange(1,25,1)],[q for q in upto(8) if by[q]['role']!='cable' and not q.startswith(('H_bush','W_bush')) and q not in ('N_stub_core','W_stub_core')],'bushing cartridge slides onto the journal from outboard (-x); captive nuts already in 05'))
paths.append(path_check(['11_LASER_MOUNT','R_laser_module','R_laser_aperture','R_laser_tie0','R_laser_tie1'],[(0,0,z) for z in np.arange(1,31,1)],[q for q in upto(12) if by[q]['role']!='cable' and not q.startswith(('R_laser','11_','H_laser','W_laser'))],'laser mount lifts off (+z) after its 2 bolts (captive nuts stay in the beam)'))
phone=['R_phone','R_screen']
paths.append(path_check(phone,[(0,-y,0) for y in np.arange(1,81,1)],[q for q in upto(13) if by[q]['role']!='cable' and q not in ('R_clamp_keepout','R_usb_plug')],'phone leaves toward the screen side (-y) once the clamp jaw is opened'))
paths.append(path_check(phone,[(0,-80+y,0) for y in np.arange(1,81,1)],[q for q in upto(13) if by[q]['role']!='cable' and q not in ('R_clamp_keepout','R_usb_plug')],'phone inserted from the screen side (+y) into the opened clamp'))
paths.append(path_check(['R_clamp_keepout','R_clamp_lug'],[(0,0,-z) for z in np.arange(1,16,1)]+[(0,-y,-15) for y in np.arange(1,71,2)],[q for q in upto(12) if by[q]['role']!='cable' and q not in ids(['10_CLAMP','clamp_m4','clampkey'])],'clamp drops off the adapter (-z) then out (-y) after the M4, keying bolt and backing plate are removed'))
def posed_path(pid,local_deltas,tilt,label):
 """Move a tilt-stage part along phone-local directions with the stage at a tilt pose; obstacles are every rigid part at that pose."""
 Tt=pose_T('tilt',0,tilt);bad=[]
 for d in local_deltas:
  Tm=Tt@tr(d);gm=manis[pid].transform(Tm[:3,:]);gb=bounds_of(pid,Tm)
  for r in sweep:
   q=r['id']
   if q in (pid,'R_phone','R_screen'):continue
   Tq=pose_T(r['stage'],0,tilt)
   if bover(gb,bounds_of(q,Tq)) and (v:=(gm^manis[q].transform(Tq[:3,:])).volume())>0.1:bad.append({'moving':pid,'obstacle':q,'delta':list(map(float,d)),'mm3':round(v,2)})
 return {'path':label,'steps':len(local_deltas),'collisions':bad[:20],'pass':not bad}
usb_d=[(0,0,-z) for z in np.arange(1,10,1)]+[(0,-y,-9) for y in np.arange(1,31,1)]
paths.append(posed_path('R_usb_plug',usb_d,-30,'USB-C plug unplugs (9 mm along the phone, > 6.65 mm USB-C mating depth) then leaves toward the screen side (30 mm), with the tilt at -30 deg'))
out['H_usb_plug_min_clearance_to_deck_over_tilt_range']=[c for c in V_clear if c['part']=='R_usb_plug'] if (V_clear:=out['D_payload_min_clearance_to_deck']) else None
paths.append(path_check(['12_CLAMP_ANTIROTATION_SHIM'],[(-x,0,0) for x in np.arange(.5,20.1,.5)],[q for q in upto(11) if by[q]['role']!='cable'],'anti-rotation shim slides off the hanger top toward the jaw side (-x) with the clamp removed'))
paths.append(path_check(['09_CLAMP_ADAPTER'],[(0,dy,0) for dy in np.arange(-P['clamp_adapter_y_adjust'],P['clamp_adapter_y_adjust']+.01,.5)],[q for q in upto(10) if by[q]['role']!='cable']+ids(['H_hanger']),'clamp adapter slides over its full +/-4 mm y-slot on the two hanger bolts'))
out['H_serviceability']={'assembly_steps':[s[0] for s in STEPS],'components_without_step':unassigned,'tool_access':tool,'tool_blocked':[t for t in tool if t['blocked_by']],
 'nut_socket_blocked':[t for t in tool if t['nut_socket_blocked_by']],'nut_unreachable':[t for t in tool if t['nut_socket_blocked_by'] and not (t['open_end_spanner'] or {}).get('pass')],'insertion_removal_paths':paths}

print('I.',round(time.time()-t0,1),flush=True)
# ---------- I. wide / narrow phone variants (clamp range 55-78 mm, fixed jaw on the lug side) ----------
xf=PHX+PW/2;ZC=M['clamp']['hole_xyz'][2];BW=P['clamp_body_width_MEASURED'];JA=P['clamp_jaw_allowance_per_side_ESTIMATED'];RD=P['clamp_rod_depth_behind_phone_ESTIMATED']
JD=P['clamp_jaw_depth_in_front_of_phone_back_PHOTO_ESTIMATED']
var=[]
for W in [55.0,78.0]:
 ph=trimesh.creation.box(extents=(W,PT,PH),transform=tr((xf-W/2,PHY,T)))
 jaw=trimesh.creation.box(extents=(JA,JD+RD,BW),transform=tr((xf-W-JA/2,YB+(RD-JD)/2,ZC)))
 bodies=[to_mani(ph),to_mani(jaw)];bad=[]
 for ta in np.linspace(TILT_LIM[0],TILT_LIM[1],29):
  Tm=pose_T('tilt',0,ta)
  for r in sweep:
   if r['stage']=='tilt' and r['id'] in ('R_phone','R_screen','R_clamp_keepout','R_clamp_lug','R_usb_plug'):continue
   Tr=pose_T(r['stage'],0,ta);mm=manis[r['id']].transform(Tr[:3,:])
   for b in bodies:
    if (b.transform(Tm[:3,:])^mm).volume()>0.1:bad.append((r['id'],round(float(ta),1)))
 var.append({'phone_width_mm':W,'fixed_jaw_side_x':round(xf,2),'collisions':sorted(set(bad))[:20]})
out['I_phone_width_variants']=var

print('J.',round(time.time()-t0,1),flush=True)
# ================= J. REV-B additions =================
from scipy.interpolate import make_interp_spline, PchipInterpolator
C=M['clamp'];XH,YL,_=C['hole_xyz'];DL=C['hole_offset_behind_phone_back'];DR=C['hole_offset_range'];YA=C['adapter_y_adjust'];T0=C['lug_thickness_nominal'];LT=C['lug_top_z']
KX,KYY=C['keying_bolt_xy'];HWD={3:dict(hd=5.5,hh=3.0,wod=7.0,wt=.5),4:dict(hd=7.0,hh=4.0,wod=9.0,wt=.8)}
def bolt_mesh(d,L,start,axis,washer=True):
 """Plain bolt envelope (shaft + head + optional washer) for configurations the nominal STL does not show."""
 a=np.array(axis,float);s0=np.array(start,float);h=HWD[d];parts=[]
 def cyl_(r,h_,base):return trimesh.creation.cylinder(radius=r,height=h_,transform=tr(base+a*h_/2)@trimesh.geometry.align_vectors((0,0,1),a))
 parts.append(cyl_(d/2,L,s0));parts.append(cyl_(h['hd']/2,h['hh'],s0-a*h['hh']))          # start = under-head plane (as in build_final)
 if washer:parts.append(trimesh.creation.annulus(r_min=d/2+.15,r_max=h['wod']/2,height=h['wt'],transform=tr(s0+a*h['wt']/2)@trimesh.geometry.align_vectors((0,0,1),a)))
 return parts
def about_z_scale(m,z0,k):S=np.eye(4);S[2,2]=k;return m.copy().apply_transform(tr((0,0,z0))@S@tr((0,0,-z0)))
PHN=['R_phone','R_screen','R_usb_plug','R_clamp_keepout']
ADP_T=['09_CLAMP_ADAPTER','12_CLAMP_ANTIROTATION_SHIM','N_clamp_m4','N_clampkey']     # translate with the adapter
REGEN=['R_clamp_lug','10_CLAMP_BACKING_PLATE','H_clamp_m4','W_clamp_m4','H_clampkey','W_clampkey','H_hanger0','H_hanger1']
hanger=[h for h in M['hardware'] if h['tag'].startswith('hanger')]
static=[r['id'] for r in sweep if r['id'] not in PHN+ADP_T+REGEN]
pan_fixed=[r['id'] for r in sweep if r['stage'] in ('pan','fixed')]
def config(dA,dl,s,t):
 Lm4=20 if t<=7 else 25;Lk=20 if t<=7 else 25;Lh=16 if s<=2.4 else 20;dp=dA-dl+DL
 mv={}
 for q in PHN:mv[q]=meshes[q].copy().apply_translation((-s,dp,-(t-T0)/2 if q=='R_clamp_keepout' else 0))
 for q in ADP_T:mv[q]=meshes[q].copy().apply_translation((-s,dA,0))
 mv['R_clamp_lug']=about_z_scale(meshes['R_clamp_lug'],LT,t/T0).apply_translation((-s,dA,0))
 mv['10_CLAMP_BACKING_PLATE']=meshes['10_CLAMP_BACKING_PLATE'].copy().apply_translation((-s,dA,-(t-T0)))
 for tag,(d,L,x,y,zh) in {'clamp_m4':(4,Lm4,XH,YL,LT-t-5.0-.8),'clampkey':(3,Lk,KX,KYY,LT-t-5.0-.5)}.items():
  for j,m in enumerate(bolt_mesh(d,L,(x-s,y+dA,zh),(0,0,1))):mv[f'X_{tag}_{j}']=m
 for h in hanger:
  st=np.array(h['start'])-(s,0,0)
  for j,m in enumerate(bolt_mesh(3,Lh,st,(1,0,0),washer=False)):mv[f'X_{h["tag"]}_{j}']=m
  if s>0:mv[f'X_xshim_{h["tag"]}']=trimesh.creation.annulus(r_min=1.8,r_max=4.5,height=s,transform=tr((62-s/2,st[1],st[2]))@trimesh.geometry.align_vectors((0,0,1),(1,0,0)))
 prot={'clamp_m4':round(Lm4-t-11.6,2),'clampkey':round(Lk-t-11.3,2),'hanger':round(55.2-s+Lh-67.8,2),'hanger_tip_to_05_mm':round(76-(55.2-s+Lh),2)}
 return mv,prot,{'M4':f'M4x{Lm4}','key':f'M3x{Lk}','hanger':f'M3x{Lh}'},dp
def own(a,b):   # a regenerated bolt with its own nut / the lug it passes through / the shim it hangs on
 pa,pb=sorted([a,b])
 for tag in ('clamp_m4','clampkey','hanger0','hanger1'):
  if tag in pa and tag in pb:return True
 pair={a,b}
 if any(x.startswith('X_clamp_m4') for x in pair) and 'R_clamp_lug' in pair:return True
 if any(x.startswith('X_hanger') for x in pair) and any(x.startswith(('X_xshim','N_hanger')) for x in pair):return True
 return False
cfg_out=[];mani_cache={}
for dA in (-YA,0.0,YA):
 for dl in (DR[0],DL,DR[1]):
  for s in (0.0,2.4,4.0):
   for t in (3.0,T0,12.0):
    mv,prot,sizes,dp=config(dA,dl,s,t);mm={k:to_mani(v) for k,v in mv.items()};hits=[]
    keys=list(mv)
    for i,a in enumerate(keys):                                  # moved vs static tilt/pan/fixed at neutral, and moved vs moved
     for q in static:
      if own(a,q) or frozenset([a,q]) in ALLOWED:continue
      if bover(mv[a].bounds,meshes[q].bounds) and (v:=(mm[a]^manis[q]).volume())>0.1:hits.append((a,q,'neutral',round(v,2)))
     for b in keys[i+1:]:
      if own(a,b) or {a,b}<={'R_phone','R_screen','R_usb_plug','R_clamp_keepout'} or {a,b}=={'R_clamp_lug','R_clamp_keepout'}:continue
      if bover(mv[a].bounds,mv[b].bounds) and (v:=(mm[a]^mm[b]).volume())>0.1:hits.append((a,b,'neutral',round(v,2)))
    for pa,ta in req:                                            # moved (tilt stage) vs pan + fixed at the required poses
     Tt=pose_T('tilt',pa,ta)
     for a in keys:
      ma=mm[a].transform(Tt[:3,:]);ba=np.array([trimesh.transform_points(trimesh.bounds.corners(mv[a].bounds),Tt).min(0),trimesh.transform_points(trimesh.bounds.corners(mv[a].bounds),Tt).max(0)])
      for q in pan_fixed:
       Tq=pose_T(by[q]['stage'],pa,ta);bq=bounds_of(q,Tq)
       if bover(ba,bq) and (v:=(ma^manis[q].transform(Tq[:3,:])).volume())>0.1:hits.append((a,q,f'pan {pa} tilt {ta}',round(v,2)))
    yb_new=C['phone_back_y']+dp
    cfg_out.append({'adapter_dy':dA,'hole_offset_behind_back':dl,'x_shim':s,'lug_t':t,'bolts':sizes,'protrusion_mm':prot,'phone_back_y':round(yb_new,3),
     'phone_back_to_beam_mm':round(C['carrier_beam_front_y']-yb_new,3),'collisions':hits[:12],'n_collisions':len(hits)})
 print(' J1 adapter dy',dA,'done',round(time.time()-t0,1),flush=True)
minp=min(min(v for k,v in c['protrusion_mm'].items() if k!='hanger_tip_to_05_mm') for c in cfg_out)
out['J1_adjustment_configurations']={'grid':'adapter y-slot {-4,0,+4} x hole offset behind phone back {-8,-2,+4} (photo range) x hanger X-shim {0,2.4,4} x lug thickness {3,6,12}; neutral + 25 required poses',
 'configs':len(cfg_out),'configs_with_collision':[c for c in cfg_out if c['n_collisions']],'min_thread_protrusion_mm':minp,
 'min_phone_back_to_beam_mm':min(c['phone_back_to_beam_mm'] for c in cfg_out),'min_hanger_tip_to_05_mm':min(c['protrusion_mm']['hanger_tip_to_05_mm'] for c in cfg_out),'all':cfg_out}

# ---- J2 laser adjustment (yaw slot, pitch shims) ----
LAS=['11_LASER_MOUNT','R_laser_module','R_laser_aperture','R_laser_tie0','R_laser_tie1'];lz=T-6
LBOLT={'H_laser0','W_laser0','N_laser0','H_laser1','W_laser1','N_laser1'}
las_out=[]
for yaw in (-6.0,0.0,6.0):
 for pit in (-3.0,0.0,3.0):
  R_=rot((0,0,1),yaw,(5,14,0))
  if pit>0:R_=rot((1,0,0),pit,(0,6,lz))@R_
  if pit<0:R_=rot((1,0,0),pit,(0,32,lz))@R_
  hits=[];mvl={q:manis[q].transform(R_[:3,:]) for q in LAS}
  for q0 in LAS:
   b0=bounds_of(q0,R_)
   for q in [r['id'] for r in sweep if r['id'] not in LAS and r['stage']=='tilt']:
    if pit!=0 and q in LBOLT:continue                          # bolts tilt with the shimmed base: hole clearance checked analytically
    if bover(b0,meshes[q].bounds) and (v:=(mvl[q0]^manis[q]).volume())>0.1:hits.append((q0,q,round(v,2)))
  ap=trimesh.transform_points([meshes['R_laser_aperture'].centroid],R_)[0];dvec=R_[:3,:3]@np.array([0,1,0])
  bm=trimesh.creation.cylinder(radius=1.5,height=600,transform=tr(ap+dvec*300.5)@trimesh.geometry.align_vectors((0,0,1),dvec));bmm=to_mani(bm)
  obst=[r['id'] for r in sweep if r['id'] not in LAS and bover(np.array([bm.bounds[0],bm.bounds[1]]),meshes[r['id']].bounds) and (bmm^manis[r['id']]).volume()>0.01]
  las_out.append({'yaw_deg':yaw,'pitch_deg':pit,'collisions':hits,'beam_600mm_obstructions':obst})
out['J2_laser_adjustment']={'configs':las_out,'bolt_hole_tilt_capacity_deg':round(math.degrees(math.atan((3.4-3.0)/3.0)),1),
 'yaw_slot_capacity_deg':round(math.degrees(math.atan(2.5/22.0)),2),'any_collision':any(c['collisions'] for c in las_out),'any_obstruction':any(c['beam_600mm_obstructions'] for c in las_out)}

# ---- J3 flexible cables: service-loop length between anchors on different stages (kinematic slack, not a bend/snag proof) ----
cab_out=[]
for c in M.get('cables',[]):
 pts=np.array(c['points']);tt=np.linspace(0,1,len(pts));f=PchipInterpolator(tt,pts) if c['pchip'] else make_interp_spline(tt,pts,k=min(3,len(pts)-1))
 dense=f(np.linspace(0,1,4001));seg=np.r_[0,np.cumsum(np.linalg.norm(np.diff(dense,axis=0),axis=1))]
 an=c['anchors']
 for (i0,s0),(i1,s1) in zip(an,an[1:]):
  if s0==s1:continue
  u0,u1=tt[i0],tt[i1];arc=seg[int(round(u1*4000))]-seg[int(round(u0*4000))]
  dmax=0;dmin=1e9
  for pa in np.arange(-100,100.1,5):
   for ta in np.arange(-70,70.1,5):
    q0=trimesh.transform_points([pts[i0]],pose_T(s0,pa,ta))[0];q1=trimesh.transform_points([pts[i1]],pose_T(s1,pa,ta))[0];d=np.linalg.norm(q1-q0);dmax=max(dmax,d);dmin=min(dmin,d)
  cab_out.append({'cable':c['id'],'from':[i0,s0],'to':[i1,s1],'cable_length_between_anchors_mm':round(arc,1),'max_anchor_distance_mm':round(dmax,1),'min_anchor_distance_mm':round(dmin,1),
   'slack_mm':round(arc-dmax,1),'length_ratio':round(arc/dmax,2),'pass_ratio_1.15_and_10mm':bool(arc/dmax>=1.15 and arc-dmax>=10)})
out['J3_cable_service_loops']={'segments':cab_out,'all_pass':all(x['pass_ratio_1.15_and_10mm'] for x in cab_out),
 'limit':'Kinematic: the neutral route length between tie points on different stages versus their maximum separation over pan -100..100 x tilt -70..70 (5 deg). Bend radius, snagging and connector strain are NOT VERIFIED (flexible cables are not rigid-swept).'}

# ---- J4 passive pivot: no rubbing of tilt-stage hardware on pan-stage parts, axial float and capture ----
PT_T=['07_TRUNNION','H_stub_core','W_stub_core','N_stub_core','H_trfl0','H_trfl1','03_TILT_CARRIER'];PT_P=['06_BUSHING_CARTRIDGE','05_PASSIVE_UPRIGHT','H_bush0','H_bush1','W_bush0','W_bush1','N_bush0','N_bush1']
gaps={}
for ta in np.arange(-70,70.1,2.5):
 Tt=pose_T('tilt',0,ta)
 for a in PT_T:
  ma=manis[a].transform(Tt[:3,:])
  for b in PT_P:
   if a=='07_TRUNNION' and b in ('06_BUSHING_CARTRIDGE','05_PASSIVE_UPRIGHT'):continue   # designed running fit / stop
   g=ma.min_gap(manis[b],10.0);k=a+' / '+b
   if k not in gaps or g<gaps[k][0]:gaps[k]=(round(g,3),float(ta))
b07=meshes['07_TRUNNION'].bounds;b06=meshes['06_BUSHING_CARTRIDGE'].bounds;bw=meshes['W_stub_core'].bounds
fw=[h for h in M['hardware'] if h['tag']=='stub_core'][0]
out['J4_passive_pivot']={'min_gap_over_tilt_range':{k:{'gap_mm':v[0],'at_tilt_deg':v[1]} for k,v in sorted(gaps.items(),key=lambda kv:kv[1][0])},
 'journal_running_clearance_diametral_mm':round(P['bushing_bore']-P['printed_stub_diameter'],2),
 'axial_float_inboard_mm':round(76.0-74.0,2),'axial_float_outboard_to_fender_washer_mm':round(fw['start'][0]+fw['nut_at']-fw['nut_washer_od_t'][1]-85.0,2),
 'fender_washer_radial_overlap_on_bushing_mm':round(fw['nut_washer_od_t'][0]/2-P['bushing_bore']/2,2),
 'core_stack':{'bolt':f"M3x{fw['L']:g}",'nut':fw['nut_kind'],'nut_height_mm':fw['nut_t'],'protrusion_past_nut_mm':fw['protrusion_past_nut_mm']},
 'rotating_interface':'Ø8 printed journal (tilt) in Ø8.4 printed bore (pan); the M3 core, washers and nyloc all turn with the journal (tilt stage)'}

# ---- J5 thread engagement, every modelled joint ----
thr=[{'fastener':h['tag'],'size':f"M{h['d']}x{h['L']:g}",'nut':h['nut_kind'],'nut_t':h['nut_t'],'captive':h.get('captive_nut'),'protrusion_mm':h['protrusion_past_nut_mm'],
 'pass':h['protrusion_past_nut_mm']>=P['min_thread_protrusion_mm']} for h in M['hardware'] if h['nut']]
out['J5_thread_engagement']={'requirement_mm':P['min_thread_protrusion_mm'],'joints':thr,'all_pass':all(x['pass'] for x in thr),'min_mm':min(x['protrusion_mm'] for x in thr)}

# ---- J6 horn installation paths ----
hp=[]
hp.append(path_check(['R_pan_horn'],[(0,0,z) for z in np.arange(1,16,1)],[q for q in upto(0) if by[q]['role'] not in ('cable','soft') and q!='R_pan_horn'],'pan horn pressed onto the spline from above (-z)'))
hp.append(path_check(['08A_HORN_ADAPTER_PAN'],[(0,0,z) for z in np.arange(1,21,1)],[q for q in upto(1) if by[q]['role'] not in ('cable','soft') and not q.startswith(('08A','H_panhorn'))],'08A lowered onto the pan horn (-z)'))
hp.append(path_check(['R_tilt_horn'],[(x,0,0) for x in np.arange(1,16,1)],[q for q in upto(4) if by[q]['role'] not in ('cable','soft')],'tilt horn pressed onto the spline from inboard (-x)'))
out['J6_horn_installation_paths']=hp

print('K.',round(time.time()-t0,1),flush=True)
# ---------- K. STEP vs STL, assembly STEP solid count ----------
sc=[]
for r in json.loads((R/'ASSEMBLY/assembly_manifest.json').read_text())['parts']+M['coupons']:
 if not r['printed']:continue
 s=cq.importers.importStep(str(R/r['step'])).val();m=trimesh.load_mesh(R/r['stl']);bb=s.BoundingBox()
 sc.append({'id':r['id'],'volume_rel_err':abs(s.Volume()-m.volume)/s.Volume(),'bbox_err_mm':float(np.abs(np.array([[bb.xmin,bb.ymin,bb.zmin],[bb.xmax,bb.ymax,bb.zmax]])-m.bounds).max())})
asm=cq.importers.importStep(str(R/'ASSEMBLY/DESIGN2_FINAL_ASSEMBLY.step'))
out['K_step_stl_consistency']={'parts':sc,'max_volume_rel_err':max(x['volume_rel_err'] for x in sc),'max_bbox_err_mm':max(x['bbox_err_mm'] for x in sc),
 'assembly_step_solids':len(asm.solids().vals()),'assembly_components':len(recs)}

print('L.',round(time.time()-t0,1),flush=True)
# ---------- L. render proof (browser vertex buffers vs STL) ----------
pf=R/'VALIDATION/render_mesh_proof.json'
if pf.exists():
 proof={q['id']:q for q in json.loads(pf.read_text())};rc=[]
 for r in recs:
  q=proof.get(r['id']);raw=(R/r['stl']).read_bytes();ph=hashlib.sha256(b''.join(raw[i+12:i+48] for i in range(84,len(raw),50))).hexdigest()
  rc.append(bool(q and q['sha256']==r['sha256'] and q['triangles']==r['triangles'] and np.allclose(q['matrix'],r['matrix_mm']) and q['position_sha256']==ph and q['visible']))
 out['L_render_consistency']={'components':len(rc),'all_match':all(rc) and len(proof)==len(recs)}
else:out['L_render_consistency']={'all_match':None,'note':'run render_views.mjs first'}
out['runtime_s']=round(time.time()-t0,1)
(R/'VALIDATION/validation_results.json').write_text(json.dumps(out,indent=1,default=str))
s=out
print(json.dumps({'A_printable_ok':s['A_printable_stl_integrity']['all_pass'],'A_ref_fail':s['A_reference_stl_integrity']['failures'],'B':s['B_manifest_hashes'],
 'C_unresolved':s['C_neutral_interference']['unresolved'],'E':s['E_hard_stops'],'D_poses':s['D_pose_sweep']['poses'],'D_tests':s['D_pose_sweep']['cross_stage_boolean_tests'],
 'D_unplanned':s['D_pose_sweep']['unplanned_collisions'],'D_req':s['D_pose_sweep']['required_grid_all_included'],'clear':[(c['part'],c['clearance_to_deck_top_mm']) for c in s['D_payload_min_clearance_to_deck']],
 'F':{k:v for k,v in s['F_optics'].items() if k!='camera_keepout_zone'},'G':s['G_floating_parts'],'H_blocked':[(t['fastener'],t['blocked_by']) for t in s['H_serviceability']['tool_blocked']],
 'H_paths':[(p['path'][:40],p['pass'],p['collisions'][:3]) for p in s['H_serviceability']['insertion_removal_paths']],'H_unassigned':s['H_serviceability']['components_without_step'],
 'H_nut_socket':[(t['fastener'],t['nut_socket_blocked_by'],t['open_end_spanner']) for t in s['H_serviceability']['nut_socket_blocked']],'H_nut_unreachable':[t['fastener'] for t in s['H_serviceability']['nut_unreachable']],
 'D_pose_table_min':{k:min(r[k] for r in s['D_required_pose_table']) for k in s['D_required_pose_table'][0] if k not in ('pan','tilt')},
 'J1':{k:v for k,v in s['J1_adjustment_configurations'].items() if k!='all'},'J2':{k:v for k,v in s['J2_laser_adjustment'].items() if k!='configs'},
 'J2_hits':[(c['yaw_deg'],c['pitch_deg'],c['collisions'][:3],c['beam_600mm_obstructions']) for c in s['J2_laser_adjustment']['configs'] if c['collisions'] or c['beam_600mm_obstructions']],
 'J3':s['J3_cable_service_loops']['segments'],'J4':{k:v for k,v in s['J4_passive_pivot'].items() if k!='min_gap_over_tilt_range'},'J4_gaps':list(s['J4_passive_pivot']['min_gap_over_tilt_range'].items())[:6],
 'J5':{k:v for k,v in s['J5_thread_engagement'].items() if k!='joints'},'J6':[(p['path'][:40],p['pass'],p['collisions'][:2]) for p in s['J6_horn_installation_paths']],
 'I':s['I_phone_width_variants'],'K':{k:v for k,v in s['K_step_stl_consistency'].items() if k!='parts'},'L':s['L_render_consistency'],'runtime':s['runtime_s']},indent=1,default=str))

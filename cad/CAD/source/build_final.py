"""Design 2 FINAL (Claude) REV-B - single parametric geometry source.

REV-B (reconciliation of R1 against the independent audit D01-D17 and the clamp photographs): same architecture;
changes are limited to the clamp interface (hole position from the photos, keyed plates, anti-rotation shim),
fastener stacks (DIN 985 core nyloc modelled, protrusion >= 1 mm everywhere), carrier passive-plate hanger holes,
laser tie tunnels, and the fit coupons. Every change is tagged 'REV-B' below.

Lineage: Codex D2-P01 build_preliminary.py -> Claude REV-A cost-cut -> this file.
Unchanged from REV-A: base frame, pad posts, pan servo mounting, deck, tilt-servo upright (P05),
horn adapters, bushing cartridge concept. New: existing-clamp adapter, tilt carrier, relocated
passive upright, printed trunnion with tilt stop lug, pan hard stops, laser mount, fit coupons.

Pipeline: CadQuery solid -> STL in print orientation (STL/) + STEP in the same orientation
(STEP/) + assembly manifest with the print->assembly matrix (ASSEMBLY/). Renders and every
check load ONLY those STL files and matrices.
"""
from pathlib import Path
import json, math, hashlib, tempfile, os
import numpy as np
import cadquery as cq
import trimesh
from scipy.interpolate import make_interp_spline, PchipInterpolator
from scipy.spatial.transform import Rotation
from scipy.spatial import ConvexHull

ROOT=Path(__file__).resolve().parents[2]
P=json.loads((ROOT/'CAD/source/parameters.json').read_text())
T=P['tilt_axis_z']; PX=P['pan_axis_x']
for d in ['STL','STL/FIT_COUPONS','STEP','ASSEMBLY/reference_stl','VALIDATION']:(ROOT/d).mkdir(parents=True,exist_ok=True)
parts=[]; assembly=cq.Assembly(name='DESIGN2_FINAL'); hardware=[]
COL={'fixed':'#40596b','pan':'#167eaa','tilt':'#eea33b','insert':'#a076bf','servo':'#252b34','horn':'#c0c7ce','steel':'#a7b3bf','phone':'#435567','rubber':'#202831','usb':'#11a6a6','wire':'#e46b38','pcb':'#19876f','laser':'#c9ad54','clamp':'#6f7c85'}
TMP=Path(tempfile.gettempdir())/'design2_final_tess.stl'

def box(x,y,z,c):return cq.Workplane('XY').box(x,y,z).val().translate(c)
def cyl(r,h,start,axis=(0,0,1)):return cq.Solid.makeCylinder(r,h,cq.Vector(*start),cq.Vector(*axis))
def union(*ss):
 s=ss[0]
 for q in ss[1:]:s=s.fuse(q)
 return s.clean()
def cut(s,*cs):
 for q in cs:s=s.cut(q)
 return s.clean()
def hole(s,d,h,start,axis=(0,0,1)):return cut(s,cyl(d/2,h,start,axis))
def slot_z(a,b,d,z,h):
 a=np.array(a,float); b=np.array(b,float);delta=b-a;L=np.linalg.norm(delta)
 s=union(cyl(d/2,h,(*a,z)),cyl(d/2,h,(*b,z)))
 if L>0:
  q=box(L,d,h,((a[0]+b[0])/2,(a[1]+b[1])/2,z+h/2))
  q=q.rotate(((a[0]+b[0])/2,(a[1]+b[1])/2,0),((a[0]+b[0])/2,(a[1]+b[1])/2,1),math.degrees(math.atan2(delta[1],delta[0])))
  s=union(s,q)
 return s
def slot_x(p1,p2,d,x0,L):
 """Stadium hole along +x from x0, length L, between (y,z) points p1 and p2 (axis-aligned)."""
 (y1,z1),(y2,z2)=p1,p2
 s=union(cyl(d/2,L,(x0,y1,z1),(1,0,0)),cyl(d/2,L,(x0,y2,z2),(1,0,0)))
 if abs(y2-y1)>1e-6:s=union(s,box(L,abs(y2-y1),d,(x0+L/2,(y1+y2)/2,z1)))
 if abs(z2-z1)>1e-6:s=union(s,box(L,d,abs(z2-z1),(x0+L/2,y1,(z1+z2)/2)))
 return s
def canon_R(axis):
 """Rotation taking local +z to axis with a fixed hex-vertex direction, shared by nuts and pockets."""
 a=tuple(int(round(v)) for v in axis)
 table={(0,0,1):np.eye(3),(0,0,-1):np.diag([1,-1,-1]),(1,0,0):np.array([[0,0,1],[1,0,0],[0,1,0]]),(-1,0,0):np.array([[0,0,-1],[1,0,0],[0,-1,0]]),
  (0,1,0):np.array([[1,0,0],[0,0,1],[0,-1,0]]),(0,-1,0):np.array([[1,0,0],[0,0,-1],[0,1,0]])}
 return table.get(a,trimesh.geometry.align_vectors((0,0,1),axis)[:3,:3])
def hexprism(af,h,start,plane='XY'):
 """Hex nut pocket (across flats af, depth h) from start along +z ('XY') or +x ('YZ'), canonical orientation."""
 axis={'XY':(0,0,1),'YZ':(1,0,0)}[plane]
 w=cq.Workplane('XY').polygon(6,2*af/math.sqrt(3)).extrude(h).val()
 return tfshape(w,canon_R(axis),start)
def tfshape(s,R,offset):
 rv=Rotation.from_matrix(np.asarray(R,float)).as_rotvec(); angle=np.linalg.norm(rv)
 if angle>1e-10:s=s.rotate((0,0,0),tuple(rv/angle),math.degrees(angle))
 return s.translate(tuple(float(v) for v in offset))

def add(pid,name,s,stage,color,printed=False,normal=(0,0,1),purpose='',hardware_note='',uncertainty='',mass=None,explode=(0,0,0),role='part',qty=1,folder=None):
 assert s.isValid(),pid
 cq.exporters.export(s,str(TMP),tolerance=0.05,angularTolerance=0.1)
 mesh=trimesh.load_mesh(TMP,process=True)
 r=trimesh.geometry.align_vectors(np.asarray(normal,dtype=float),(0,0,1)) if printed else np.eye(4)
 local=mesh.copy();local.apply_transform(r)
 shift=np.array([-local.bounds[:,0].mean(),-local.bounds[:,1].mean(),-local.bounds[0,2]])
 local.apply_translation(shift);l2w=np.linalg.inv(trimesh.transformations.translation_matrix(shift)@r)
 out=(ROOT/'STL'/(folder or '')/(pid+'.stl')) if printed else ROOT/'ASSEMBLY/reference_stl'/(pid+'.stl')
 local.export(out)
 loaded=trimesh.load_mesh(out,process=True)
 world=loaded.copy();world.apply_transform(l2w)
 step=None
 if printed:
  ps=tfshape(s,r[:3,:3],shift);step=ROOT/'STEP'/(pid+'.step');cq.exporters.export(ps,str(step))
 col=COL.get(color,color); rgb=tuple(int(col[i:i+2],16)/255 for i in (1,3,5))
 if folder is None:assembly.add(s,name=pid,color=cq.Color(*rgb))
 if mass is None:
  mass=world.volume/1000*(P['PETG_density_g_cm3_assumed']*P['printed_effective_solid_fraction_estimate'] if printed else 0.0)
 bb=s.BoundingBox()
 rec={'id':pid,'name':name,'stage':stage,'role':role,'printed':printed,'qty':qty,'color':col,'stl':str(out.relative_to(ROOT)),
  'step':str(step.relative_to(ROOT)) if step else None,
  'sha256':hashlib.sha256(out.read_bytes()).hexdigest(),'matrix_mm':l2w.tolist(),'dimensions_print_mm':loaded.extents.tolist(),
  'bounds_assembly_mm':world.bounds.tolist(),'cad_volume_mm3':s.Volume(),'cad_bounds_mm':[[bb.xmin,bb.ymin,bb.zmin],[bb.xmax,bb.ymax,bb.zmax]],
  'volume_solid_mm3':float(world.volume),'watertight':bool(loaded.is_watertight),'body_count':len(loaded.split(only_watertight=False)),
  'mass_estimate_g':mass,'mass_status':'ESTIMATED','purpose':purpose,'hardware':hardware_note,'uncertainty':uncertainty,
  'bed_normal_in_assembly':list(normal),'explode_mm':list(explode),'triangles':len(loaded.faces),'in_assembly':folder is None}
 parts.append(rec);print(pid,len(loaded.faces),flush=True)
 return s

# Real ISO hardware envelopes (SHCS head, DIN 125 washer, ISO 4032 nut). Thread is a smooth envelope.
HW={2:dict(head_d=3.8,head_h=1.6,w_od=5.0,w_t=0.3,nut_af=4.0,nut_t=1.6),
    3:dict(head_d=5.5,head_h=3.0,w_od=7.0,w_t=0.5,nut_af=5.5,nut_t=2.4),
    4:dict(head_d=7.0,head_h=4.0,w_od=9.0,w_t=0.8,nut_af=7.0,nut_t=3.2)}
def fastener(tag,start,axis,L,d=3,nut=True,stage='fixed',nut_at=None,head_washer=True,nut_washer=True,kind='SHCS',note='',nut_t=None,nut_kind='ISO 4032 plain',
             nut_washer_od_t=None,head_washers=1,captive=False):
 """start = under-head plane. With head_washer the washer(s) lie between start and the part face.
 nut_t overrides the nut height (DIN 985 nyloc = 4.0); protrusion = thread length left past the nut's outer face."""
 h=HW[d];start=np.array(start,dtype=float);axis=np.array(axis,dtype=float);nt=nut_t or h['nut_t']
 shaft=cyl(d/2,L,start,axis);head=cyl(h['head_d']/2,h['head_h'],start-h['head_h']*axis,axis)
 head=hole(head,d*0.75,h['head_h']*0.6,start-(h['head_h']+0.05)*axis,axis)
 add('H_'+tag,f'M{d} x {L:g} {kind}',union(shaft,head),stage,'steel',mass=(L*math.pi*(d/2)**2+h['head_d']**2*h['head_h'])*.00785,role='fastener')
 wod,wt=nut_washer_od_t or (h['w_od'],h['w_t'])
 ws=[]
 if head_washer:ws+=[(start+k*h['w_t']*axis,h['w_od'],h['w_t']) for k in range(head_washers)]
 if nut and nut_washer:ws.append((start+(nut_at-wt)*axis,wod,wt))
 if ws:
  add('W_'+tag,f'M{d} washer(s)',cq.Compound.makeCompound([cut(cyl(od/2,t,p,axis),cyl(d/2+.15,t+.2,p-.1*axis,axis)) for p,od,t in ws]),stage,'steel',mass=.2*len(ws),role='fastener')
 if nut:
  n=cq.Workplane('XY').polygon(6,2*h['nut_af']/math.sqrt(3)).extrude(nt).val()
  n=hole(n,d*.85,nt+.2,(0,0,-.1))
  n=tfshape(n,canon_R(axis),start+nut_at*axis)
  add('N_'+tag,f'M{d} {nut_kind} nut',n,stage,'steel',mass=.4 if d==3 else .8,role='fastener')
 hardware.append({'tag':tag,'d':d,'L':L,'kind':kind,'nut':nut,'nut_kind':nut_kind if nut else None,'nut_t':nt if nut else None,'nut_at':nut_at,'captive_nut':captive,
  'nut_washer':bool(nut and nut_washer),'nut_washer_od_t':[wod,wt] if nut and nut_washer else None,'head_washer':head_washer,'head_washers':head_washers if head_washer else 0,
  'stage':stage,'note':note,'start':start.tolist(),'axis':axis.tolist(),'head_h':h['head_h'],
  'protrusion_past_nut_mm':round(L-(nut_at+nt),3) if nut else None})

def servo_shape():
 body=box(P['servo_body_length'],P['servo_body_width'],P['servo_case_height_assumed'],(-10,0,18.5))
 ears=box(P['servo_ear_span_assumed'],19.7,2.5,(-10,0,28.05))
 s=union(body,ears,cyl(6,2,(0,0,37)),cyl(3,3.9,(0,0,39)))
 for x in [-34.5,14.5]:
  for y in [-5,5]:s=hole(s,3.4,4,(x,y,26))
 return hole(s,2.5,7,(0,0,37))
def horn_shape():
 s=union(cyl(P['horn_diameter_assumed']/2,3,(0,0,42)),cyl(4.2,3,(0,0,39)))
 s=hole(s,6.15,5.1,(0,0,37.9));s=hole(s,3.2,4,(0,0,41.5))
 for a in [0,90,180,270]:
  x=P['horn_bolt_radius_assumed']*math.cos(math.radians(a));y=P['horn_bolt_radius_assumed']*math.sin(math.radians(a));s=hole(s,1.8,4,(x,y,41.5))
 return s

SLOT_OUT=P['servo_ear_hole_pitch_slot_outward_each_side']
EAR_X=[PX-34.5,PX+14.5]                          # pan servo ear hole x (pitch 49 nominal)

# ============================ 01 BASE (REV-A frame) ============================
post_angles=[30,150,270];posts=[(PX+48*math.cos(math.radians(a)),48*math.sin(math.radians(a))) for a in post_angles]
SEATS=[(PX-35.5,9),(PX+15.5,9)]                  # (centre x, width): inboard face 0.65 mm from the servo case, widened outward for the slots
hp=[(x+13*math.cos(t),y+13*math.sin(t)) for x,y in posts for t in np.linspace(0,2*math.pi,48,endpoint=False)]
hp+=[(x+sx*(w/2+4),sy*16) for x,w in SEATS for sx in [-1,1] for sy in [-1,1]]
hp=np.array(hp);base=cq.Workplane('XY').polyline([tuple(q) for q in hp[ConvexHull(hp).vertices]]).close().extrude(6).val()
corners=[(x,y) for x in [-78,78] for y in [-63,63]]
for c in corners:base=union(base,slot_z((PX,0),c,20,0,6),cyl(12,6,(*c,0)))
base=union(base,box(64,40,6,(45,-52,3)),cyl(9,6,(-65,-40,0)))
# Pan hard-stop towers: the deck's stop pin (M3, r=65 at deck angle -90 deg) meets them at +/-PAN_STOP.
PAN_STOP=P['pan_hard_stop_deg'];PIN_R=65.0;PIN_A=-90.0
tw=4.0/PIN_R;pw=1.5/PIN_R
PAN_BLOCK_ANGLES=[PIN_A+PAN_STOP+math.degrees(tw+pw),PIN_A-PAN_STOP-math.degrees(tw+pw)]
for ang in PAN_BLOCK_ANGLES:
 blk=union(box(10,8,30,(PIN_R,0,21)),box(24,12,6,(PIN_R-4,0,3)))   # tower r 60-70, z 6-36; pad ties it into the frame
 base=union(base,blk.rotate((0,0,0),(0,0,1),ang).translate((PX,0,0)))
for x,y in posts:
 base=union(base,cyl(8,50.6,(x,y,6)))
 base=cut(base,cyl(7.2,0.7,(x,y,56.0)))              # 0.6 mm pad pocket; pad top = deck underside z 57
for (x,w),ex in zip(SEATS,EAR_X):
 base=union(base,box(w,24,28.8,(x,0,20.4)))
 o=-1 if ex<PX else 1
 for y in [-5,5]:base=cut(base,slot_z((ex,y),(ex+o*SLOT_OUT,y),3.4,-0.5,36))   # outward-only slot: pitch 49.0..50.6
for x,y in corners:base=hole(base,4.5,7,(x,y,-.5))
for x in [30,60]:
 for y in [-67,-37]:base=cut(base,box(3,4,8,(x,y,3)))
base=cut(base,box(12,3.5,8,(PX-35.5,0,12)))              # servo lead tunnel through the long-ear seat
for x,y in [(74,-56),(-65,-40)]:base=cut(base,box(3,9,8,(x,y,3)))
for x,y in corners:
 foot=hole(cyl(7,8,(x,y,-8)),4.5,9,(x,y,-8.5))
 add(f'R_foot_{x}_{y}','Firm rubber foot (purchased)',foot,'fixed','rubber',mass=1,role='soft')
add('01_BASE','Base frame: pan servo seats, three pad posts, pan hard stops, ESP32 platform',base,'fixed','fixed',True,
 purpose='Bench base; carries the pan servo on its ears and the pan deck on three low-friction pads',hardware_note='4 x M3x45 servo ear bolts; 4 x M4 bench screws or clamps; ESP32 cable ties',
 uncertainty='Servo ear pitch slotted 49.0-50.6 mm; ear plane height ESTIMATED (shim pads)',explode=(0,0,-55))
for i,(x,y) in enumerate(posts):
 add(f'R_pad_{i}','PTFE/HDPE thrust pad 14 x 1 mm (cut)',cut(cyl(7,1,(x,y,56)),cyl(3.5,2,(x,y,55.5))),'fixed','rubber',mass=.2,role='soft')

pan_servo=servo_shape().translate((PX,0,8));pan_horn=horn_shape().translate((PX,0,8))
add('R_pan_servo','MG996R pan servo (purchased, envelope)',pan_servo,'fixed','servo',mass=55,uncertainty='External envelope only; ears/spline ESTIMATED',explode=(0,-70,0))
add('R_pan_horn','MG996R round horn supplied with servo (envelope)',pan_horn,'pan','horn',mass=3,uncertainty='Horn hole radius ESTIMATED; adapter slots r 8-15',explode=(0,0,12))
for i,x in enumerate(EAR_X):
 for j,y in enumerate([-5,5]):fastener(f'panear{i}{j}',(x,y,37.8),(0,0,-1),45,stage='fixed',nut_at=38.3,note='through seat and base, nut under base')
fastener('pan_horn_center',(PX,0,53.0),(0,0,-1),8,d=3,nut=False,stage='pan',head_washer=False,kind='factory horn screw',note='supplied with servo')

# ============================ 08 HORN ADAPTER (x2, same design) ============================
adapter=box(44,44,4,(0,0,2));adapter=hole(adapter,8,5,(0,0,-.5))
HS=P['horn_screw_slot_radius_range'];HAX=P['horn_screw_axes_deg']   # REV-B: horn screw axes are a parameter (set from the real horn on coupon C2)
for a in HAX:
 c=math.cos(math.radians(a));s=math.sin(math.radians(a))
 adapter=cut(adapter,slot_z((HS[0]*c,HS[0]*s),(HS[1]*c,HS[1]*s),3.0,-.5,5))
AB=18.0                                         # adapter-to-deck/carrier bolt square half-size (36 mm square)
for x in [-AB,AB]:
 for y in [-AB,AB]:adapter=hole(adapter,3.4,5,(x,y,-.5))
add('08A_HORN_ADAPTER_PAN','Horn adapter (pan) - replaceable interface to the supplied round horn',adapter.translate((PX,0,53)),'pan','insert',True,
 purpose='Bolts the deck to the purchased horn; never a printed spline',hardware_note='4 x M2 self-tapping horn screws (or those supplied); 4 x M3x16 to deck',uncertainty='Horn hole radius: slots cover r 8-15 on 4 axes',explode=(0,0,26))
for i,a in enumerate(HAX):
 fastener(f'panhorn{i}',(PX+P['horn_bolt_radius_assumed']*math.cos(math.radians(a)),P['horn_bolt_radius_assumed']*math.sin(math.radians(a)),57.0),(0,0,-1),8,d=2,nut=False,stage='pan',head_washer=False,kind='self-tapping pan head')

# ============================ 02 PAN DECK ============================
deck=union(box(181,52,6,(1.5,0,60)),cyl(55,6,(PX,0,57)),box(16,22,6,(PX,-61,60)))
deck=union(deck,box(10.9,48,6,(-63.45,0,66)))           # REV-A torsion rib beside the P05 foot
deck=hole(deck,36,8,(PX,0,56))                           # horn screw heads r<=17.3 and centre-screw access
for x in [-AB,AB]:
 for y in [-AB,AB]:deck=hole(deck,3.4,8,(PX+x,y,56))
LEFT_FOOT=[(-84,-16),(-84,16),(-79.5,-8),(-79.5,8)];RIGHT_FOOT=[(71.5,-20),(71.5,20),(86.5,-20),(86.5,20)]
for x,y in LEFT_FOOT+RIGHT_FOOT:                        # upright-foot bolts come from above; nuts captive in the deck underside
 deck=hole(deck,3.4,8,(x,y,56));deck=cut(deck,hexprism(P['m3_nut_pocket_af'],2.6,(x,y,57-0.01)))
for x,y in [(60,-23),(-75,-23)]:deck=cut(deck,box(3,8,8,(x,y,60)))
PIN_XY=(PX+PIN_R*math.cos(math.radians(PIN_A)),PIN_R*math.sin(math.radians(PIN_A)))
deck=hole(deck,3.4,8,(*PIN_XY,56))
add('02_PAN_DECK','Pan deck: rotating bridge on three pads, carries both uprights',deck,'pan','pan',True,
 purpose='Pan-moving structure; pad track r 41-55 kept continuous',hardware_note='4 x M3x16 to horn adapter; 8 x M3x14 upright feet; 1 x M3x35 pan stop pin',uncertainty='Pad/horn shim stack set at assembly',explode=(0,0,45))
for i,x in enumerate([-AB,AB]):
 for j,y in enumerate([-AB,AB]):fastener(f'panadapt{i}{j}',(PX+x,y,63.5),(0,0,-1),16,stage='pan',nut_at=11)
fastener('panstop',(*PIN_XY,63.5),(0,0,-1),35,stage='pan',nut_at=7.0,note='pan hard-stop pin; tip reaches z 28.5, tower top z 36')

# ============================ 04 TILT SERVO UPRIGHT (REV-A P05 + ear slots) ============================
left=union(box(5.8,48,126,(-72.1,0,126)),box(13,4,116,(-81.5,-22,121)),box(13,4,116,(-81.5,22,121)),box(19.8,52,6,(-79.1,0,66)))
left=cut(left,box(8,20.9,41.9,(-72,0,T-10)))
left=cut(left,box(8,22,20,(-72.1,0,101)),cyl(11,8,(-76,0,91),(1,0,0)),cyl(11,8,(-76,0,111),(1,0,0)))
for z,o in [(T-34.5,-1),(T+14.5,1)]:
 for y in [-5,5]:left=cut(left,slot_x((y,z),(y,z+o*SLOT_OUT),3.8,-76,8))
for x,y in LEFT_FOOT:left=hole(left,3.4,8,(x,y,62))
add('04_TILT_SERVO_UPRIGHT','Tilt servo upright (U-channel, ears on full lands)',left,'pan','pan',True,normal=(-1,0,0),
 purpose='Holds the tilt MG996R by its ears; short load path to the deck',hardware_note='4 x M3x14 ear bolts; 4 x M3x14 foot bolts',uncertainty='Ear pitch slotted 49.0-50.6 mm',explode=(-65,0,45))
R=np.array([[0,0,1],[0,-1,0],[1,0,0]])
tilt_servo=tfshape(servo_shape(),R,(-96,0,T));tilt_horn=tfshape(horn_shape(),R,(-96,0,T))
add('R_tilt_servo','MG996R tilt servo (purchased, envelope)',tilt_servo,'pan','servo',mass=55,uncertainty='External envelope only',explode=(-100,0,45))
add('R_tilt_horn','MG996R round horn supplied with servo (envelope)',tilt_horn,'tilt','horn',mass=3,explode=(-35,0,70))
for i,z in enumerate([T-34.5,T+14.5]):
 for j,y in enumerate([-5,5]):fastener(f'tiltear{i}{j}',(-66.2,y,z),(-1,0,0),14,stage='pan',nut_at=9.3)
for i,(x,y) in enumerate(LEFT_FOOT):fastener(f'leftfoot{i//2}{i%2}',(x,y,69.5),(0,0,-1),14,stage='pan',nut_at=10.1,nut_washer=False,captive=True)
fastener('tilt_horn_center',(-51.0,0,T),(-1,0,0),8,d=3,nut=False,stage='tilt',head_washer=False,kind='factory horn screw')
ta=tfshape(adapter,R,(-51,0,T))
add('08B_HORN_ADAPTER_TILT','Horn adapter (tilt) - same design as 08A',ta,'tilt','insert',True,normal=(1,0,0),
 purpose='Bolts the tilt carrier to the purchased horn',hardware_note='4 x M2 self-tapping horn screws; 4 x M3x10 to carrier',explode=(-28,0,70))
for i,a in enumerate(HAX):
 fastener(f'tilthorn{i}',(-47.0,10*math.sin(math.radians(a)),T+10*math.cos(math.radians(a))),(-1,0,0),8,d=2,nut=False,stage='tilt',head_washer=False,kind='self-tapping pan head')

# ============================ 03 TILT CARRIER ============================
XH=P['clamp_hole_x'];YL=P['clamp_hole_y_nominal']
LP=box(5,48,50,(-44.5,0,T-1))               # driven plate  x -47..-42, y -24..24, z T-26..T+24
BX=box(104,18,20,(10,15,T-16))              # torsion beam  x -42..62,  y 6..24,   z T-26..T-6
PY0,PY1=P['carrier_passive_plate_y_range'];PZB=P['carrier_passive_plate_bottom_below_tilt_axis']
RPL=box(6,PY1-PY0,16+PZB,(65,(PY0+PY1)/2,T+(16-PZB)/2))   # REV-B passive plate x 62..68, y -21..24 (was -16..24), z T-36..T+16 (was T-40): room for the moved hanger holes and the M4 tip
car=union(LP,BX,RPL)
car=hole(car,9,6,(-47.5,0,T),(1,0,0))
for a in HAX:                                # horn-screw head clearance slots (r 8-15)
 c=math.cos(math.radians(a));s=math.sin(math.radians(a))
 car=cut(car,slot_x((HS[0]*s,T+HS[0]*c),(HS[1]*s,T+HS[1]*c),6.4,-47.5,6))
CR=[(y,T+z) for y in [-AB,AB] for z in [-AB,AB]]
for y,z in CR:
 car=hole(car,3.4,10,(-47.5,y,z),(1,0,0))
 car=cut(car,hexprism(P['m3_nut_pocket_af'],2.6,(-44.6,y,z),'YZ'))
car=cut(car,box(2.6,P['m3_nut_pocket_af'],(T-AB+3.4)-(T-26),(-43.3,AB,(T-26+T-AB+3.4)/2-0.01)))  # side-entry slot: the nut under the beam slides up from below
car=hole(car,3.4,8,(61.5,0,T),(1,0,0))                  # trunnion core bolt
for z in [-9,9]:car=hole(car,3.4,8,(61.5,0,T+z),(1,0,0)) # trunnion flange bolts
HB=[(YL-9.0,T-32),(YL+6.0,T-32)]                         # clamp-adapter hanger bolts (REV-B: same offsets from the lug hole as R1, so they follow YL)
for y,z in HB:
 car=hole(car,3.4,8,(61.5,y,z),(1,0,0))
 car=cut(car,hexprism(P['m3_nut_pocket_af'],2.6,(65.4,y,z),'YZ'))   # REV-B: captive hanger nuts in the +x face (no spanner, bolt tip clear of 05)
car=cut(car,box(8,3,9,(65,-12,T-22)))                   # cable tie slot (REV-B: raised 3 mm, clear of the nut pockets)
LB=[(5.0,14.0),(27.0,14.0)]                              # laser mount bolts through the beam
for x,y in LB:
 car=hole(car,3.4,22,(x,y,T-27))
 car=cut(car,hexprism(P['m3_nut_pocket_af'],2.6,(x,y,T-26.01)))
add('03_TILT_CARRIER','Tilt carrier: driven plate + torsion beam + passive plate',car,'tilt','tilt',True,normal=(0,-1,0),
 purpose='Carries the tilt torque from the horn to the clamp adapter and the payload weight to both tilt supports',
 hardware_note='4 x M3x12 to horn adapter (nuts in pockets); 2 x M3x14 + 1 x M3x35 trunnion; 2 x M3x16 clamp adapter (captive nuts); 2 x M3x25 laser',explode=(0,0,100))
for i,(y,z) in enumerate(CR):fastener(f'cradle{i}',(-51.5,y,z),(1,0,0),12,stage='tilt',nut_at=6.9,nut_washer=False,captive=True,note='REV-B M3x10 -> M3x12 (protrusion 0.7 -> 2.7)')

# ============================ 07 TRUNNION (printed, M3 core, tilt-stop lug) ============================
TL=6.0                                         # stop lug tangential width
tr=union(cyl(15,6,(68,0,T),(1,0,0)),box(6,TL,13,(71,0,T+19.5)),cyl(P['printed_stub_diameter']/2,14,(74,0,T),(1,0,0)))
tr=hole(tr,3.4,21,(67.5,0,T),(1,0,0))
for z in [-9,9]:
 tr=hole(tr,3.4,7,(67.5,0,T+z),(1,0,0));tr=cut(tr,cyl(3.25,3.4,(70.8,0,T+z),(1,0,0)))
add('07_TRUNNION','Passive tilt trunnion: Ø8 printed journal on an M3 core, with tilt stop lug',tr,'tilt','insert',True,normal=(1,0,0),
 purpose='Passive-side tilt journal: the carrier is a beam on two supports, so the servo output shaft is not the only bearing',
 hardware_note='1 x M3x35 core bolt + washer + DIN 985 nyloc + M3x12 fender washer; 2 x M3x14 to carrier',uncertainty='Running fit set by coupon C4',explode=(38,0,100))
for i,z in enumerate([-9,9]):fastener(f'trfl{i}',(70.8,0,T+z),(-1,0,0),14,stage='tilt',nut_at=9.3,head_washer=False,note='REV-B M3x12 -> M3x14 (protrusion 0.3 -> 2.3)')
FW_OD,FW_T=P['fender_washer_M3_od_t']
# REV-B (D01): core stack = washer 0.5 + carrier 6 + trunnion disc 6 + journal 14 + fender washer 1.0 + DIN 985 nyloc 4.0 -> M3x35 leaves 3.5 mm past the nut face.
# The Ø12 fender washer overlaps the Ø8.4 bushing bore by 1.8 mm radially: secondary axial capture 3 mm outboard of the bushing flange.
fastener('stub_core',(61.5,0,T),(1,0,0),35,stage='tilt',nut_at=26.5+FW_T,kind='SHCS + nyloc',nut_t=P['m3_nyloc_height_DIN985'],nut_kind='DIN 985 nylon-insert lock',
 nut_washer_od_t=(FW_OD,FW_T),note='REV-B M3x30 + 2.4 mm nut -> M3x35 + 4.0 mm DIN 985 + Ø12 fender washer')

# ============================ 05 PASSIVE UPRIGHT ============================
p6=union(box(6,52,124,(79,0,125)),box(22,52,6,(79,0,66)),box(6,4,82,(85,-10,110)),box(6,4,82,(85,10,110)))
p6=hole(p6,16,8,(75,0,T),(1,0,0))
p6=cut(p6,box(8,16,22,(79,0,T+11)))                     # U-slot: the trunnion stub drops in from above; the 06 flange closes it
for y in [-14,14]:
 p6=hole(p6,4.8,8,(75,y,T),(1,0,0))
 p6=cut(p6,hexprism(P['m3_nut_pocket_af']+1.4,3.1,(76,y,T),'YZ'))   # REV-B: 2.6 -> 3.1 deep so the M3x10 cartridge bolts pass their nut by 1.2 mm without reaching the trunnion disc
for x,y in RIGHT_FOOT:p6=hole(p6,3.4,8,(x,y,62))
p6=cut(p6,box(8,3,9,(79,-23.5,110)))                    # cable tie slot at the -y edge
TILT_STOP=P['tilt_hard_stop_deg'];BR=(18.0,25.5);BT=7.0   # outer radius kept inside the 52 mm plate so nothing overhangs the bed
half=math.degrees((TL/2)/BR[0])+math.degrees((BT/2)/BR[0])
BOSS_ANGLES=[90-TILT_STOP-half,90+TILT_STOP+half]
for b in BOSS_ANGLES:
 boss=box(7,BR[1]-BR[0],BT,(72.5,(BR[0]+BR[1])/2,0)).rotate((0,0,0),(1,0,0),b).translate((0,0,T))
 bb=boss.BoundingBox()
 # 60 deg self-supporting wedge under the boss (overlaps boss and plate by 0.5 mm: no coincident faces)
 gus=cq.Workplane('XZ',origin=(0,(bb.ymin+bb.ymax)/2,0)).polyline([(76.5,bb.zmin+.5),(68.5,bb.zmin+.5),(76.5,bb.zmin+.5-8*math.tan(math.radians(60)))]).close().extrude((bb.ymax-bb.ymin)/2+.2,both=True).val()   # 0.2 wider than the boss so no boss underside is left bare
 p6=union(p6,boss,gus)
add('05_PASSIVE_UPRIGHT','Passive tilt upright with bushing opening and tilt stop bosses',p6,'pan','pan',True,
 purpose='Carries the passive tilt bushing load into the deck; hard stops for tilt',hardware_note='4 x M3x14 foot bolts; 2 x M3x10 cartridge bolts (nuts captive)',
 uncertainty='Bushing radially adjustable +/-0.7 mm to meet the servo axis',explode=(55,0,45))
for i,(x,y) in enumerate(RIGHT_FOOT):fastener(f'rightfoot{i//2}{i%2}',(x,y,69.5),(0,0,-1),14,stage='pan',nut_at=10.1,nut_washer=False,captive=True)

# ============================ 06 BUSHING CARTRIDGE ============================
bush=union(cyl(7,6,(76,0,T),(1,0,0)),box(3,36,26,(83.5,0,T)))
bush=hole(bush,P['bushing_bore'],11,(75,0,T),(1,0,0))
for y in [-14,14]:bush=hole(bush,3.4,5,(81,y,T),(1,0,0))
add('06_BUSHING_CARTRIDGE','Replaceable plain tilt bushing (Ø8.4 bore) with adjustable flange',bush,'pan','insert',True,normal=(-1,0,0),
 purpose='Passive tilt bearing; replace when worn',hardware_note='2 x M3x10',uncertainty='Bore fit set by coupon C4',explode=(72,0,70))
for i,y in enumerate([-14,14]):fastener(f'bush{i}',(85.5,y,T),(-1,0,0),10,stage='pan',nut_at=6.4,nut_washer=False,captive=True,note='REV-B nut seated 0.5 deeper: protrusion 0.7 -> 1.2')

# ============================ 09 CLAMP ADAPTER + 10 BACKING PLATE + 12 ANTI-ROTATION SHIM ============================
# Lug orientation (checked against photos 03.37.22-26): flat lug beyond the FIXED jaw along the jaw travel (x), centred between
# the two rods, hole axis parallel to the phone's long axis (z) - not perpendicular to the phone back, not at the phone centre.
# REV-B: the hole sits near the phone-back plane (photos), not 10 mm behind it (R1) -> YL moved from +14 to -8 so that over the
# whole +/-4 slot range and the photo range of the hole offset (-8..+4) the phone back stays >= 2 mm from the carrier beam.
TL0=P['clamp_lug_thickness_nominal_CAD'];KX,KY=66.5,P['clamp_keying_bolt_offset_y']
PL_Y0,PL_Y1=YL-18.0,YL+KY+4.5                                         # plate y extent: R1 -18..+18, REV-B +y side extended for the keying bolt
ad=union(box(10,36,16,(57,YL,T-35)),box(19,PL_Y1-PL_Y0,6,(61.5,(PL_Y0+PL_Y1)/2,T-46)))    # hanger x 52..62 + cheek x 52..71 (z T-49..T-43)
ad=hole(ad,4.5,8,(XH,YL,T-49.5))
ad=cut(ad,hexprism(P['m4_nut_pocket_af'],3.4,(XH,YL,T-46.4)))
ad=hole(ad,3.4,8,(KX,YL+KY,T-49.5));ad=cut(ad,hexprism(P['m3_nut_pocket_af'],2.6,(KX,YL+KY,T-45.6)))   # REV-B (D04): keying bolt, captive nut
YA=P['clamp_adapter_y_adjust']
for yb,zb in HB:
 yy=yb                                                                # adapter nominal position: bolt at slot centre
 ad=cut(ad,slot_x((yy-YA,zb),(yy+YA,zb),3.4,51.5,11))
 ad=cut(ad,slot_x((yy-YA,zb),(yy+YA,zb),6.5,51.9,3.3))
add('09_CLAMP_ADAPTER','Clamp adapter: hanger + upper cheek with captive M4 nut and keying-bolt nut',ad,'tilt','insert',True,normal=(0,1,0),
 purpose='Holds the existing phone clamp by its Ø4 lug hole, clamping the lug faces between two broad plates; no load on the 0.75 mm edge strip',
 hardware_note='2 x M3x16 to carrier (y-slots +/-4 mm, captive nuts in the carrier); 1 x M4 SHCS + captive M4 nut; 1 x M3 keying bolt + captive nut (lengths by lug thickness)',
 uncertainty='Lug thickness NOT MEASURED (3-12 mm supported by the bolt table); outline PHOTO-ESTIMATED; plates cover a Ø17.4 round end + front neck',explode=(30,0,60))
bp=box(19,PL_Y1-PL_Y0,5,(61.5,(PL_Y0+PL_Y1)/2,T-57.5));bp=hole(bp,4.5,7,(XH,YL,T-61));bp=hole(bp,3.4,7,(KX,YL+KY,T-61))
add('10_CLAMP_BACKING_PLATE','Clamp backing plate (lower cheek), keyed to 09 by the M3 keying bolt',bp,'tilt','insert',True,
 purpose='Spreads the M4 clamping load over the lug face; the keying bolt stops it turning about the M4',hardware_note='M4 clamp bolt + M3 keying bolt',explode=(30,0,40))
SH=P['clamp_antirotation_shim_thickness']
LIPY=6.0-YA-1.0                              # lip stays 1 mm in front of the carrier beam face even at the +4 mm slot end
sh=union(box(SH,34,18,(52-SH/2,YL,T-36)),box(4+SH,LIPY-(YL-17),1.5,((52-SH+56)/2,(YL-17+LIPY)/2,T-26.25)))
add('12_CLAMP_ANTIROTATION_SHIM',f'Anti-rotation shim {SH:g} mm (hangs on the hanger; the fixed-jaw face bears on it)',sh,'tilt','insert',True,normal=(1,0,0),
 purpose='REV-B (D04): positive stop against the clamp turning about the M4 - the flat outer face of the fixed jaw bears on it on both sides of the hole',
 hardware_note='none (hooks over the hanger top; trapped by the clamp)',uncertainty=f'Thickness {SH:g} mm from the CAD/photo gap; pick the real value with feeler C6 and regenerate if different',explode=(18,0,60))
for i,(y,z) in enumerate(HB):fastener(f'hanger{i}',(55.2,y,z),(1,0,0),16,stage='tilt',nut_at=10.2,head_washer=False,nut_washer=False,captive=True,
 note='REV-B nut captive in the carrier +x face; X shims 0-2.4 mm with M3x16, 2.4-4 mm with M3x20')
fastener('clamp_m4',(XH,YL,T-60.8),(0,0,1),20,d=4,stage='tilt',nut_at=14.4,nut_washer=False,captive=True,note='length by lug thickness t: 3-7 mm -> M4x20, 7-12 mm -> M4x25 (one M4 washer)')
fastener('clampkey',(KX,YL+KY,T-60.5),(0,0,1),20,stage='tilt',nut_at=14.9,nut_washer=False,captive=True,note='snug only; length by lug thickness: 3-7 mm -> M3x20, 7-12 mm -> M3x25')

# ============================ 11 LASER MOUNT ============================
lz=T-6
las=union(box(30,26,3,(16,19,lz+1.5)),box(14,22,8,(16,21,lz+7)))
groove=cq.Workplane('XZ').polyline([(11,lz+11),(16,lz+6),(21,lz+11)]).close().extrude(13,both=True).val().translate((0,21,0))
las=cut(las,groove)
las=hole(las,3.4,5,(LB[0][0],LB[0][1],lz-1))
las=cut(las,slot_z((LB[1][0],LB[1][1]-2.5),(LB[1][0],LB[1][1]+2.5),3.4,lz-1,5))
TW,TH=P['laser_tie_tunnel_w_h']
for y in [14,28]:las=cut(las,box(16,TW,TH,(16,y,lz+3.5+TH/2)))   # REV-B (D06): tunnels 2 x 2 -> 3.2 x 1.8 for the listed 2.5 x ~1.0 mm ties
add('11_LASER_MOUNT','Removable laser V-saddle (yaw slot, pitch by shims)',las,'tilt','insert',True,
 purpose='Holds the laser parallel to the camera axis; removable with 2 bolts',hardware_note='2 x M3x25 through the carrier beam (nuts in pockets); 2 cable ties 2.5 mm wide through the 3.2 x 1.8 tunnels',
 uncertainty='Laser Ø6 x 22 ESTIMATED',explode=(0,45,120))
LASER_Z=lz+6+3*math.sqrt(2)
for i,(x,y) in enumerate(LB):fastener(f'laser{i}',(x,y,lz+3.5),(0,0,-1),25,stage='tilt',nut_at=21.1,nut_washer=False,captive=True)
add('R_laser_module','Laser module (purchased, Ø6 x 22 envelope)',cyl(P['laser_diameter_assumed']/2,P['laser_length_assumed'],(16,10,LASER_Z),(0,1,0)),'tilt','laser',mass=4,explode=(0,45,120))
add('R_laser_aperture','Laser aperture reference',cyl(1.7,.4,(16,32,LASER_Z),(0,1,0)),'tilt','#9c3036',mass=0,role='laser_detail',explode=(0,45,120))
BW_,BT_=P['laser_tie_band_w_t']
def hull2d(pts):pts=np.array(pts);return [tuple(q) for q in pts[ConvexHull(pts).vertices]]
circ=lambda r:[(16+r*math.cos(a),LASER_Z+r*math.sin(a)) for a in np.linspace(0,2*math.pi,48,endpoint=False)]
tie_out=hull2d([(8-.0,lz+3.7),(24,lz+3.7),(24,lz+11),(8,lz+11)]+circ(3.0+BT_))
tie_in=hull2d([(8+BT_,lz+3.7+BT_),(24-BT_,lz+3.7+BT_),(24-BT_,lz+11),(8+BT_,lz+11)]+circ(3.0))
for i,y in enumerate([14,28]):   # REV-B (D06): 2.5 x 1.0 band through the tunnel, up the saddle sides and over the laser
 band=cut(cq.Workplane('XZ').polyline(tie_out).close().extrude(BW_/2,both=True).val(),cq.Workplane('XZ').polyline(tie_in).close().extrude(BW_,both=True).val()).translate((0,y,0))
 add(f'R_laser_tie{i}','Laser cable tie 2.5 mm (BOM item)',band,'tilt','rubber',mass=.1,role='soft')

# ============================ PHONE + EXISTING CLAMP (reference, not printed) ============================
PHX=XH-P['clamp_hole_to_phone_centre_MEASURED'];PW,PHH,PT=P['phone_width'],P['phone_height'],P['phone_thickness']
DL=P['clamp_hole_offset_behind_phone_back_PHOTO_ESTIMATED']
PHY=YL-DL-PT/2                                         # REV-B: phone centre y follows the hole (R1: 0 with the hole assumed 10 mm behind the back)
add('R_phone','Realme P3 5G envelope (PUBLISHED 163.15 x 75.65 x 7.97, 194 g)',box(PW,PT,PHH,(PHX,PHY,T)),'tilt','phone',mass=P['phone_mass_g'],explode=(0,-80,100))
add('R_screen','Phone display (front, -y)',box(PW-6,.3,PHH-12,(PHX,PHY-PT/2-.15,T)),'tilt','#121b28',mass=0,role='phone_detail',explode=(0,-80,100))
ZC=T-49.0-TL0/2;BW=P['clamp_body_width_MEASURED'];JA=P['clamp_jaw_allowance_per_side_ESTIMATED'];RD=P['clamp_rod_depth_behind_phone_ESTIMATED']
JD=P['clamp_jaw_depth_in_front_of_phone_back_PHOTO_ESTIMATED']
xf=PHX+PW/2;xs=PHX-PW/2;yb=PHY+PT/2
env=[box(JA,JD+RD,BW,(xf+JA/2,yb+(RD-JD)/2,ZC)),box(JA,JD+RD,BW,(xs-JA/2,yb+(RD-JD)/2,ZC)),box(PW,RD,BW,(PHX,yb+RD/2,ZC))]
add('R_clamp_keepout','EXISTING phone clamp body (jaws + rods) - KEEP-OUT ENVELOPE, not its geometry',union(*env),'tilt','clamp',mass=P['clamp_mass_g_ESTIMATED']-5,
 uncertainty='MEASURED: 38 mm body width, 55-78 mm opening, ~60 mm hole axis to phone centre. Jaw depth 18 in front of the phone back and 12 behind it: PHOTO-ESTIMATED allowances',explode=(0,-60,100))
RLE=P['clamp_lug_round_end_radius_PHOTO_ESTIMATED'];LF=P['clamp_lug_front_extent_from_hole_PHOTO_ESTIMATED']
lug=union(cyl(RLE,TL0,(XH,YL,ZC-TL0/2)),box(XH+4-(xf+JA),LF-4,TL0,((XH+4+xf+JA)/2,YL-(LF+4)/2,ZC)))   # round end around the hole + front band to the fixed jaw (photo 03.37.24)
lug=hole(lug,P['clamp_hole_diameter_MEASURED'],TL0+2,(XH,YL,ZC-TL0/2-1))
add('R_clamp_lug','EXISTING clamp lug on the fixed jaw (Ø4 hole MEASURED; outline PHOTO-ESTIMATED; thickness 6 nominal, NOT MEASURED)',lug,'tilt','clamp',mass=5,
 uncertainty='Hole axis parallel to the phone long axis (photos); hole about 2 mm in front of the phone-back plane (PHOTO-ESTIMATED, -8..+4)',explode=(0,-60,100))
add('R_usb_plug','Right-angle USB-C plug envelope',box(12,8,14,(PHX,PHY,T-PHH/2-7)),'tilt','rubber',mass=2,explode=(0,-80,100))

# ============================ ELECTRONICS (REV-A) ============================
add('R_esp32_pads','ESP32 insulating pads',cq.Compound.makeCompound([box(8,22,4,(x,-52,8)) for x in [27,63]]),'fixed','rubber',mass=.5,role='soft')
add('R_esp32_board','ESP32 dev board envelope',box(52,28,1.6,(45,-52,10.8)),'fixed','pcb',mass=10,explode=(65,-40,0))
add('R_esp32_components','ESP32 connectors/USB envelope',cq.Compound.makeCompound([box(17,17,3,(54,-52,13.1)),box(8,8,3,(21,-52,13.1)),box(8,22,3,(38,-52,13.1))]),'fixed','steel',mass=0,role='board_detail',explode=(65,-40,0))

CABLES=[]
def cable(pid,name,points,r,stage,color,mass,pchip=False,anchors=()):
 CABLES.append({'id':pid,'points':[list(map(float,q)) for q in points],'radius':r,'pchip':pchip,'anchors':[list(a) for a in anchors]})
 pts=np.array(points,float);t=np.linspace(0,1,len(pts))
 interp=PchipInterpolator(t,pts) if pchip else make_interp_spline(t,pts,k=min(3,len(pts)-1))
 for n in [45,60,40,52]:                      # ruled loft occasionally fails for a sample count; retry
  curve=interp(np.linspace(0,1,n));tangent=np.gradient(curve,axis=0)
  wires=[cq.Wire.makeCircle(r,cq.Vector(*q),cq.Vector(*v)) for q,v in zip(curve,tangent)]
  try:loft=cq.Solid.makeLoft(wires,ruled=True);break
  except Exception:continue
 add(pid,name,loft,stage,color,mass=mass,role='cable',uncertainty='Neutral routing only')
UB=T-PHH/2-14
USB_TIE=(65.5,-24.0,T-22)                     # REV-B: tilt-side tie loop around the extended carrier plate edge (was a floating anchor)
cable('R_usb_cable','Phone USB data cable with tilt and pan service loops',[(PHX,PHY,UB+0.5),(PHX,PHY-12,UB),(20,PHY-24,UB+20),(42,PHY-27,UB+50),(60,-33,T-34),(65.5,-25,T-28),(65.5,-24,T-17),(64,-32,T-10),(70,-35,T+2),(84,-37,T+8),(86,-33,T-17),(80,-30,110),
 (90,-36,85),(104,-46,64),(116,-68,42),(118,-96,24),(110,-122,16),(86,-128,12),(68,-106,10),(74,-72,10),(100,-116,10)],2,'flex','usb',8,pchip=True,anchors=[(0,"tilt"),(6,"tilt"),(11,"pan"),(19,"fixed")])
# REV-B: the pan service loop (05 tie -> base tie) was 143 mm for up to 184 mm of tie separation at +/-100 deg pan; lengthened by routing it around the base corner
cable('R_tilt_wire','Tilt servo lead to deck and base',[(-96,0,T-26),(-100,-25,T-30),(-90,-32,100),(-76,-33,69),(0,-35,68),(65,-34,67),(92,-48,56),(108,-74,38),(104,-100,20),(80,-104,12),(58,-86,12),(45,-65,14)],1.2,'flex','wire',3,anchors=[(0,'pan'),(5,'pan'),(11,'fixed')])
cable('R_pan_wire','Pan servo lead',[(PX-30,0,11),(-38,0,11),(-44,0,11),(-49,-5,11),(-49,-18,13),(-10,-27,13),(10,-30,14),(18,-37,14),(22,-50,14)],1.2,'fixed','wire',1,pchip=True)
cable('R_power_lead','External 5-6 V servo supply lead',[(38,-61,13.4),(38,-69,14),(47,-77,11),(73,-95,10)],1.6,'fixed','wire',1)
cable('R_laser_wire','Laser lead to carrier tie point',[(16,10.2,LASER_Z),(16,8.3,LASER_Z),(22,7.6,T+1.5),(32,7.4,T-1.6),(38,7.2,T-4.4),(50,8,T-4.4),(54,3,T-7),(56,-5,T-13),(59,-14,T-17),(60,-24,T-19),(63,-24,T-21)],.7,'tilt','wire',.5,pchip=True)
def rect_tie(pid,center,outer,inner,stage):
 add(pid,'Cable tie',cut(box(*outer,center),box(*inner,center)),stage,'rubber',mass=.2,role='soft')
for i,x in enumerate([30,60]):rect_tie(f'R_pcb_tie{i}',(x,-52,8),(2,34,20),(4,31,17),'fixed')
add('R_cable_anchor0','Cable tie around the carrier plate edge through its slot (USB + laser lead)',cut(box(9,15.5,2.5,(65.5,-19.75,T-22)),box(7,13.5,3.5,(65.5,-19.75,T-22))),'tilt','rubber',mass=.1,role='soft')
for i,(pos,stg) in enumerate([((79,-27,110),'pan'),((74,-72,10),'fixed')],1):
 add(f'R_cable_anchor{i}','Cable tie envelope',cut(box(8,4,8,pos),box(5,6,5,pos)),stg,'rubber',mass=.1,role='soft')

# ============================ FIT COUPONS (printed first, not part of the assembly) ============================
def coupon(pid,name,s,purpose,normal=(0,0,1)):add(pid,name,s,'coupon','#8a6f9e',True,normal=normal,purpose=purpose,folder='FIT_COUPONS')
c1=box(76,32,3,(-10,0,1.5));c1=cut(c1,box(P['servo_body_length']+1.2,P['servo_body_width']+1.2,4,(-10,0,1.5)))
for ex in [-34.5,14.5]:
 o=-1 if ex<0 else 1
 for y in [-5,5]:c1=cut(c1,slot_z((ex,y),(ex+o*SLOT_OUT,y),3.4,-0.5,4))
coupon('C1_MG996R_EAR_AND_CASE_COUPON','MG996R case window + ear hole pattern coupon',c1,'Both servos: case drops into the window with the ears flat; M3 bolts pass all four ear slots')
coupon('C2_HORN_ADAPTER_COUPON','Horn adapter coupon (same geometry as 08A/08B, printed flat)',adapter,
 'Both supplied horns: 4 horn screws through the slots into horn holes, centre screw reachable through Ø8, no bottoming; if the horn pattern differs, set horn_screw_axes_deg / slot radii and regenerate')
coupon('C3A_CLAMP_ADAPTER_COUPON','Clamp interface coupon, upper: same geometry and print orientation as 09 (M4 hole and nut pocket horizontal)',ad,
 'REAL clamp: M4 through the measured Ø4 hole, captive nut, lug clamped face-to-face; measure lug thickness t, hole-to-phone-back offset and the jaw-face gap (C6)',normal=(0,1,0))
coupon('C3B_CLAMP_BACKING_COUPON','Clamp interface coupon, lower: same geometry as 10',bp,'Pairs with C3A: two-plate lug clamp with the keying bolt; check no rotation / slip by hand with the phone installed and restrained')
c4a=hole(union(box(20,20,3,(0,0,1.5)),cyl(7,6,(0,0,3))),P['bushing_bore'],11,(0,0,-1))
coupon('C4A_PIVOT_BORE_COUPON','Passive pivot bore coupon: Ø8.4 x 9 mm bore (full production bearing length of 06)',c4a,'Pair with C4B on an M3 core: journal turns freely over the full 9 mm without rocking')
c4b=hole(union(cyl(10,3,(0,0,0)),cyl(P['printed_stub_diameter']/2,14,(0,0,3))),3.4,19,(0,0,-1))
coupon('C4B_PIVOT_JOURNAL_COUPON','Passive pivot journal coupon: Ø8 x 14 mm journal on an M3 core (full production length of 07)',c4b,'Pair with C4A; with M3 + washers + DIN 985 nyloc confirm the nut locks without clamping the bore')
c5=box(70,14,4,(0,0,2))
for i,dd in enumerate([3.2,3.4,3.6,4.2,4.5,8.4]):c5=hole(c5,dd,6,(-29+i*9,-2,-1))
c5=cut(c5,hexprism(P['m3_nut_pocket_af'],2.6,(28,-2,1.41)))
coupon('C5_HOLE_AND_NUT_GAUGE','Printer hole-size and M3 nut-pocket gauge (3.2/3.4/3.6/4.2/4.5/8.4)',c5,'Calibrate hole shrinkage before printing the main parts')
steps=[0.8+0.4*i for i in range(7)]
c6=union(*[box(8,12,t,(4+8*i,0,t/2)) for i,t in enumerate(steps)])
coupon('C6_CLAMP_GAP_FEELER','Stepped feeler 0.8-3.2 mm (0.4 steps, 8 mm each)',c6,
 'With the real clamp on C3A/C3B (or 09/10): thickest step that slides between the hanger face and the fixed-jaw face = shim 12 thickness')

# ============================ exploded-view grouping and manifest ============================
fastener_parents={'panear':'R_pan_servo','pan_horn_center':'R_pan_horn','panhorn':'08A_HORN_ADAPTER_PAN','panadapt':'02_PAN_DECK','panstop':'02_PAN_DECK',
 'leftfoot':'04_TILT_SERVO_UPRIGHT','rightfoot':'05_PASSIVE_UPRIGHT','tiltear':'R_tilt_servo','tilt_horn_center':'R_tilt_horn','tilthorn':'08B_HORN_ADAPTER_TILT',
 'cradle':'03_TILT_CARRIER','bush':'06_BUSHING_CARTRIDGE','trfl':'07_TRUNNION','stub_core':'07_TRUNNION','hanger':'09_CLAMP_ADAPTER','clamp_m4':'10_CLAMP_BACKING_PLATE','clampkey':'10_CLAMP_BACKING_PLATE','laser':'11_LASER_MOUNT'}
by_id={r['id']:r for r in parts}
for rec in parts:
 if rec['role']=='fastener':
  tag=rec['id'][2:]
  for prefix,parent in fastener_parents.items():
   if tag.startswith(prefix):rec['explode_mm']=by_id[parent]['explode_mm'];rec['exploded_parent']=parent;break
asm=[r for r in parts if r['in_assembly']]
manifest={'revision':P['revision'],'release':P['release'],'units':'mm','pan_origin':[PX,0,0],'tilt_origin':[0,0,T],'parts':asm,
 'coupons':[r for r in parts if not r['in_assembly']],'hardware':hardware,'cables':CABLES,
 'pan_stop':{'pin_xy':list(PIN_XY),'block_angles_deg':PAN_BLOCK_ANGLES,'design_stop_deg':PAN_STOP},
 'tilt_stop':{'boss_angles_deg':BOSS_ANGLES,'design_stop_deg':TILT_STOP},
 'clamp':{'hole_xyz':[XH,YL,ZC],'phone_centre_x':PHX,'phone_centre':[PHX,PHY,T],'phone_back_y':yb,'hole_offset_behind_phone_back':DL,
  'hole_offset_range':P['clamp_hole_offset_behind_phone_back_range_PHOTO_ESTIMATED'],'adapter_y_adjust':YA,'lug_thickness_nominal':TL0,'lug_top_z':T-49.0,
  'keying_bolt_xy':[KX,YL+KY],'shim_thickness':SH,'fixed_jaw_face_x':xf+JA,'hanger_face_x':52.0,'carrier_beam_front_y':6.0,'usb_tie':list(USB_TIE)},
 'parameter_sha256':hashlib.sha256((ROOT/'CAD/source/parameters.json').read_bytes()).hexdigest(),
 'source_sha256':hashlib.sha256(Path(__file__).read_bytes()).hexdigest(),
 'notes':'Printed STL are in print orientation (bed face at z=0). matrix_mm maps each STL into the assembly. Reference STL are purchased/existing items and envelopes; do not print.'}
(ROOT/'ASSEMBLY/assembly_manifest.json').write_text(json.dumps(manifest,indent=2))
scene=trimesh.Scene()
for rec in asm:
 m=trimesh.load_mesh(ROOT/rec['stl']);m.apply_transform(np.array(rec['matrix_mm']));m.apply_scale(.001)
 m.visual=trimesh.visual.ColorVisuals(mesh=m,face_colors=trimesh.visual.color.hex_to_rgba(rec['color']))
 scene.add_geometry(m,node_name=rec['id'],geom_name=rec['id'])
scene.export(ROOT/'ASSEMBLY/DESIGN2_FINAL_ASSEMBLY.glb')
assembly.export(str(ROOT/'ASSEMBLY/DESIGN2_FINAL_ASSEMBLY.step'))
TMP.unlink(missing_ok=True)
print('DONE',len(asm),'assembly components,',len(parts)-len(asm),'coupons',flush=True)

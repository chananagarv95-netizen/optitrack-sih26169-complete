"""Dimensioned drawings generated from the released STL files (sections/projections of the same meshes).
Dimension values are measured from the mesh sections where marked 'measured', otherwise taken from the
parameters that generated the geometry. Output: DRAWINGS/*.png + DESIGN2_FINAL_DRAWINGS.pdf"""
from pathlib import Path
import json,math
import numpy as np, trimesh
import matplotlib;matplotlib.use('Agg')
import matplotlib.pyplot as plt
from matplotlib.collections import PolyCollection
from matplotlib.backends.backend_pdf import PdfPages
R=Path(__file__).resolve().parents[2]
M=json.loads((R/'ASSEMBLY/assembly_manifest.json').read_text());P=json.loads((R/'CAD/source/parameters.json').read_text())
V=json.loads((R/'VALIDATION/validation_results.json').read_text()) if (R/'VALIDATION/validation_results.json').exists() else {}
by={r['id']:r for r in M['parts']};T=P['tilt_axis_z']
def mesh(pid,local=False):
 m=trimesh.load_mesh(R/by[pid]['stl'])
 if not local:m.apply_transform(by[pid]['matrix_mm'])
 return m
def proj(ax,m,plane,color,alpha=.35,lw=.15):
 i,j={'xz':(0,2),'yz':(1,2),'xy':(0,1)}[plane];tri=m.triangles[:,:,[i,j]]
 ax.add_collection(PolyCollection(tri,facecolors=color,edgecolors='none',alpha=alpha))
def section(ax,m,origin,normal,plane,color='k',lw=.9):
 s=m.section(plane_origin=origin,plane_normal=normal)
 if s is None:return []
 i,j={'xz':(0,2),'yz':(1,2),'xy':(0,1)}[plane];out=[]
 for l in s.discrete:ax.plot(l[:,i],l[:,j],color=color,lw=lw);out.append(l)
 return out
def dim(ax,p1,p2,text,off=0,vertical=False,fs=7,color='#b0302a'):
 p1,p2=np.array(p1,float),np.array(p2,float)
 if vertical:p1=p1+[off,0];p2=p2+[off,0]
 else:p1=p1+[0,off];p2=p2+[0,off]
 ax.annotate('',xy=p1,xytext=p2,arrowprops=dict(arrowstyle='<->',color=color,lw=.7))
 mid=(p1+p2)/2;ax.text(*mid,text,color=color,fontsize=fs,ha='center',va='bottom' if not vertical else 'center',rotation=90 if vertical else 0,backgroundcolor='white')
def frame(fig,title,sub):
 fig.text(.02,.975,'SIH OPTICAL TRACKER — DESIGN 2 FINAL REV-B (CLAUDE) — '+title,fontsize=11,weight='bold',va='top')
 fig.text(.02,.95,sub,fontsize=7.5,va='top',color='#444')
 fig.text(.98,.01,f"units mm · generated from STL files in STL/ · revision {M['revision']}",fontsize=6.5,ha='right',color='#666')
COL={'fixed':'#40596b','pan':'#167eaa','tilt':'#eea33b','insert':'#a076bf'}
printed=[r for r in M['parts'] if r['printed']]
pages=[]

# ---------- D1 overall ----------
fig,axs=plt.subplots(1,3,figsize=(16.5,7));frame(fig,'D1 OVERALL CRITICAL DIMENSIONS','Projections of all printed parts at pan 0 / tilt 0 (phone and clamp envelope dashed). Axes: pan (red) and tilt (blue).')
for ax,pl,ttl in zip(axs,['xz','yz','xy'],['FRONT (from camera side, looking -y)','RIGHT SIDE (looking -x)','TOP']):
 for r in printed:proj(ax,mesh(r['id']),pl,by[r['id']]['color'])
 for pid in ['R_phone','R_clamp_keepout']:
  m=mesh(pid);i,j={'xz':(0,2),'yz':(1,2),'xy':(0,1)}[pl];b=m.bounds
  ax.add_patch(plt.Rectangle((b[0,i],b[0,j]),b[1,i]-b[0,i],b[1,j]-b[0,j],fill=False,ls='--',lw=.7,color='#555'))
 ax.set_aspect('equal');ax.set_title(ttl,fontsize=9);ax.grid(alpha=.2);ax.tick_params(labelsize=6)
ax=axs[0];ax.axvline(0,color='#d23d5a',ls='-.',lw=.8);ax.axhline(T,color='#256acc',ls='-.',lw=.8)
dim(ax,(-90,-12),(90,-12),'base 180');dim(ax,(-69.2,40),(76,40),'145.2 between upright inner faces (04 web / 05 plate)')
dim(ax,(-100,0),(-100,T),f'tilt axis z {T:g}',vertical=True);dim(ax,(-95,0),(-95,63),'deck top 63',vertical=True)
low=[c for c in V.get('D_payload_min_clearance_to_deck',[]) if c['part']=='R_usb_plug']
if low:ax.text(5,64,f"USB plug to deck: {low[0]['clearance_to_deck_top_mm']} mm min (measured, whole tilt range)",fontsize=6.5,color='#b0302a')
ax=axs[1];ax.axhline(T,color='#256acc',ls='-.',lw=.8);dim(ax,(-75,-12),(75,-12),'base 150')
dim(ax,(-4,T+90),(4,T+90),'phone 7.97');ax.text(10,T+60,'rear camera side (+y)\nkeep-out: whole upper back',fontsize=6.5)
ax=axs[2];ax.plot(0,0,'o',color='#d23d5a');dim(ax,(-89,-85),(92,-85),'deck 181');ax.text(-80,70,f"pan hard stops: {V['E_hard_stops']['pan_negative_deg']:.1f}° / +{V['E_hard_stops']['pan_positive_deg']:.1f}° (found in CAD)",fontsize=6.5)
pages.append(('D1_OVERALL_CRITICAL_DIMENSIONS',fig))

# ---------- D2 MG996R interface ----------
fig,axs=plt.subplots(1,3,figsize=(16.5,7));frame(fig,'D2 MG996R INTERFACE','Servo external dims PUBLISHED 40.7 x 19.7; ear pitch ESTIMATED 49.0 nominal, holes slotted +0.8 outward (fits 49.0-50.6). Coupons C1 (ears) and C2 (horn) first.')
ax=axs[0];b=mesh('01_BASE');loops=section(ax,b,(0,0,20),(0,0,1),'xy');proj(ax,mesh('R_pan_servo'),'xy','#252b34',.15)
sl=[l for l in loops if np.ptp(l[:,0])<6 and np.ptp(l[:,1])<6 and abs(l[:,1].mean())<7]   # the four ear slots, measured from the STL section
Lx=[l for l in sl if l[:,0].mean()<-10];Rx=[l for l in sl if l[:,0].mean()>0]
pin=min(l[:,0].min() for l in Rx)+1.7-(max(l[:,0].max() for l in Lx)-1.7);pout=max(l[:,0].max() for l in Rx)-1.7-(min(l[:,0].min() for l in Lx)+1.7)
cross=abs(np.mean([l[:,1].mean() for l in Lx if l[:,1].mean()>0])-np.mean([l[:,1].mean() for l in Lx if l[:,1].mean()<0]))
ax.set_title('01_BASE section z=20: pan servo seats (servo shaded)',fontsize=9)
dim(ax,(-34.5,22),(14.5,22),f'pitch {pin:.1f}-{pout:.1f} (measured from STL)');dim(ax,(-34.5,-5),(-34.5,5),f'{cross:.1f}',vertical=True,off=-9)
ax.text(-45,-26,'ear holes Ø3.4, slotted 0.8 outward\nseat inboard faces 0.65 from case',fontsize=6.5)
ax=axs[1];u=mesh('04_TILT_SERVO_UPRIGHT');section(ax,u,(-72,0,0),(1,0,0),'yz');proj(ax,mesh('R_tilt_servo'),'yz','#252b34',.12)
ax.set_title('04_TILT_SERVO_UPRIGHT section x=-72 (web)',fontsize=9);ax.axhline(T,color='#256acc',ls='-.',lw=.8)
dim(ax,(8,T-34.5),(8,T+14.5),'49.0 nominal',vertical=True,off=18);dim(ax,(-10.45,T-35),(10.45,T-35),'window 20.9');dim(ax,(-14,T-30.95),(-14,T+10.95),'41.9',vertical=True,off=-6)
ax=axs[2];a=mesh('08A_HORN_ADAPTER_PAN',local=True);al=section(ax,a,(0,0,2),(0,0,1),'xy')
AB=max(abs(l[:,0].mean()) for l in al if 3<np.ptp(l[:,0])<4 and 3<np.ptp(l[:,1])<4)
ax.set_title('08 HORN ADAPTER (x2) section: slots r 8-15 for horn screws',fontsize=9)
dim(ax,(-22,-26),(22,-26),'44');dim(ax,(-AB,24),(AB,24),f'{2*AB:.1f} square, M3 Ø3.4 (measured from STL)');ax.text(-21,-35,'centre Ø8 for the factory horn screw\nhorn screw slots 3.0 wide, r 8-15, axes = parameter (0/90/180/270)\nNO printed spline: purchased horn only',fontsize=6.5)
for ax in axs:ax.set_aspect('equal');ax.grid(alpha=.2);ax.tick_params(labelsize=6)
pages.append(('D2_MG996R_INTERFACE',fig))

# ---------- D3 clamp adapter ----------
fig,axs=plt.subplots(1,3,figsize=(16.5,7));frame(fig,'D3 CLAMP INTERFACE (09 + 10 + 12) ON THE EXISTING CLAMP LUG','MEASURED: body 38, hole Ø4.0, 0.75 hole-edge-to-plastic, hole axis to phone centre ~60, flush boss. PHOTO-ESTIMATED: lug outline, hole ~2 mm in front of the phone back (-8..+4). Lug thickness NOT MEASURED: bolt table. No clamp modification.')
XH,YL=P['clamp_hole_x'],P['clamp_hole_y_nominal'];ZC=M['clamp']['hole_xyz'][2]
ax=axs[0]
for pid,c in [('09_CLAMP_ADAPTER','#a076bf'),('10_CLAMP_BACKING_PLATE','#a076bf'),('12_CLAMP_ANTIROTATION_SHIM','#a076bf'),('03_TILT_CARRIER','#eea33b'),('R_clamp_keepout','#8899a6'),('R_clamp_lug','#8899a6'),('H_clamp_m4','#777')]:section(ax,mesh(pid),(0,YL,0),(0,1,0),'xz',c)
ax.set_xlim(40,80);ax.set_ylim(ZC-16,T-20);ax.set_title(f'section y={YL:g} through the M4 axis',fontsize=9)
dim(ax,(52,ZC+3),(XH,ZC+3),'12',off=9);dim(ax,(52,T-49),(71,T-49),'cheek 19',off=-12)
ax.text(41,ZC-14,'stack (bottom up): M4 SHCS head, washer, 10 BACKING PLATE (5),\nclamp lug (t NOT MEASURED), 09 cheek (6) with captive M4 nut (AF 7.3 x 3.4 pocket)\nfixed-jaw face bears on shim 12 (anti-rotation)',fontsize=6.3)
ax=axs[1];section(ax,mesh('09_CLAMP_ADAPTER'),(0,0,T-32),(0,0,1),'xy','#a076bf');section(ax,mesh('03_TILT_CARRIER'),(0,0,T-32),(0,0,1),'xy','#eea33b')
section(ax,mesh('R_clamp_keepout'),(0,0,T-40),(0,0,1),'xy','#8899a6');section(ax,mesh('12_CLAMP_ANTIROTATION_SHIM'),(0,0,T-40),(0,0,1),'xy','#a076bf')
ax.set_title('sections z=T-32 (hanger bolts, y-slots +/-4, captive nuts) and z=T-40 (jaw face / shim)',fontsize=8.5);ax.set_xlim(35,75)
ax=axs[2];ax.axis('off')
rows=[['lug t (measure on C3)','M4 clamp bolt','M3 keying bolt'],['3 – 7 mm','M4 x 20 (modelled, t 6)','M3 x 20'],['7 – 12 mm','M4 x 25','M3 x 25'],['X-shim 0 – 2.4 mm','hanger M3 x 16',''],['X-shim 2.4 – 4 mm','hanger M3 x 20','']]
tb=ax.table(cellText=rows[1:],colLabels=rows[0],loc='upper center',cellLoc='left');tb.scale(1,1.6);tb.set_fontsize(8)
ax.text(0,.40,'Load path: the lug faces are clamped between two plates (09 cheek, 10 backing plate);\nthe M3 keying bolt stops 10 turning about the M4. Yaw of the clamp about the M4 is\nstopped positively by the fixed-jaw face bearing on shim 12 on both sides of the hole.\nThe 0.75 mm strip beside the hole is not a load path.\n\nAdjust: loosen the 2 hanger bolts, slide +/-4 mm in y (every position keeps the phone back\n>= 2 mm from the carrier beam for hole offsets -8..+4); stacked M3 washers 0-4 mm behind\nthe hanger move the phone in x.\n\nDo not drill, cut or glue the clamp.',fontsize=7.2,va='top',transform=ax.transAxes)
for ax in axs[:2]:ax.set_aspect('equal');ax.grid(alpha=.2);ax.tick_params(labelsize=6)
pages.append(('D3_CLAMP_ADAPTER',fig))

# ---------- D4 tilt axis ----------
fig,ax=plt.subplots(figsize=(16.5,7));frame(fig,'D4 TILT AXIS SECTION (y = 0)','Driven side: MG996R -> purchased horn -> 08B adapter -> carrier. Passive side: 07 trunnion (Ø8 printed journal, M3 core) in 06 bushing (Ø8.4) on 05 upright (U-slot).')
for pid in ['04_TILT_SERVO_UPRIGHT','R_tilt_servo','R_tilt_horn','08B_HORN_ADAPTER_TILT','03_TILT_CARRIER','07_TRUNNION','06_BUSHING_CARTRIDGE','05_PASSIVE_UPRIGHT','H_stub_core','N_stub_core','W_stub_core','02_PAN_DECK']:
 section(ax,mesh(pid),(0,0.01,0),(0,1,0),'xz',COL.get(by[pid]['stage'],'#555') if by[pid]['printed'] else '#333',.8)
ax.axhline(T,color='#256acc',ls='-.',lw=.8);ax.set_aspect('equal');ax.set_xlim(-100,100);ax.set_ylim(T-60,T+40);ax.grid(alpha=.2);ax.tick_params(labelsize=6)
for x,t in [(-51,'horn face -51'),(-47,'-47'),(-42,'-42'),(62,'62'),(68,'68'),(74,'74'),(76,'76'),(85,'85'),(88,'88'),(89,'89 fender'),(93,'93 DIN985')]:
 ax.plot([x,x],[T+26,T+30],color='#b0302a',lw=.6);ax.text(x,T+31,t,fontsize=5.5,rotation=90,ha='center',va='bottom',color='#b0302a')
dim(ax,(-51,T-50),(80.5,T-50),'support span 131.5 (horn face to bushing centre)')
st=V['E_hard_stops'];ax.text(-95,T-57,f"tilt hard stops found in CAD: {st['tilt_negative_deg']:.1f}° / +{st['tilt_positive_deg']:.1f}° (lug on 07 vs bosses on 05). Software limits: set from the measured servo travel. Core: M3x35, Ø12 fender washer, DIN 985 (4 mm).",fontsize=7)
pages.append(('D4_TILT_AXIS',fig))

# ---------- D5 hardware ----------
fig,axs=plt.subplots(1,2,figsize=(16.5,7.5));frame(fig,'D5 HARDWARE LOCATIONS','Every fastener in the model, at its modelled position (heads marked). Groups listed in BOM/BOM.csv.')
groups={}
for h in M['hardware']:
 g='clamp_m4' if h['tag']=='clamp_m4' else ''.join(c for c in h['tag'] if not c.isdigit());groups.setdefault(g,[]).append(h)
cm=plt.get_cmap('tab20')
for ax,pl in zip(axs,['xz','xy']):
 for r in printed:proj(ax,mesh(r['id']),pl,'#cfd8de',.25)
 for k,(g,hs) in enumerate(sorted(groups.items())):
  pts=np.array([h['start'] for h in hs]);i,j={'xz':(0,2),'xy':(0,1)}[pl]
  ax.scatter(pts[:,i],pts[:,j],s=14,color=cm(k%20),label=f"{g} ({len(hs)} x M{hs[0]['d']}x{hs[0]['L']:g})",zorder=5)
 ax.set_aspect('equal');ax.grid(alpha=.2);ax.tick_params(labelsize=6)
axs[0].set_title('FRONT',fontsize=9);axs[1].set_title('TOP',fontsize=9);axs[1].legend(fontsize=6,loc='center left',bbox_to_anchor=(1.01,.5))
pages.append(('D5_HARDWARE_LOCATIONS',fig))

(R/'DRAWINGS').mkdir(exist_ok=True)
with PdfPages(R/'DRAWINGS/DESIGN2_FINAL_DRAWINGS.pdf') as pdf:
 for name,f in pages:f.savefig(R/'DRAWINGS'/f'{name}.png',dpi=150);pdf.savefig(f);plt.close(f)
print('drawings',[n for n,_ in pages])

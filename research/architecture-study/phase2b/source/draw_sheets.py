"""Native vector engineering illustrations from the same Phase 2B mass model."""
from pathlib import Path
import json, sys
import numpy as np
import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt
from matplotlib.patches import Rectangle,Polygon,Circle
sys.path.insert(0,str(Path(__file__).parent))
import model
ROOT=model.ROOT
DATA=json.loads((ROOT/'data/results.json').read_text())
C={'phone':'#16394b','cradle':'#688595','servo':'#e89945','bearing':'#d8b54d','shaft':'#71808a','frame':'#bccdd5','cable':'#07969a','pan':'#be3957','tilt':'#2868aa','com':'#b63a7c','los':'#158451','ink':'#173e50'}
def colour(name):
 if 'phone'==name:return C['phone']
 if 'USB' in name:return C['cable']
 if 'cradle' in name:return C['cradle']
 if 'servo'==name[-5:]:return C['servo']
 if 'bearing' in name:return C['bearing']
 if any(s in name for s in ['horn','stub','spindle','coupling','sleeve']):return C['shaft']
 return C['frame']
def components(k):
 b=[dict(x) for x in model.architecture(k) if 'USB' not in x['name'] and 'distributed' not in x['name']]
 servo_z=-.170 if k=='B' else -.139
 b.append(model.box('pan servo',.075,[.040,.020,.038],[model.PAN_X-.010,0,servo_z]))
 if k=='B':
  for z in [-.116,-.138]:b.append(model.cylinder('fixed pan bearing',.005,.011,.006,[model.PAN_X,0,z],axis='z'))
  for z in [-.116,-.138]:b.append(model.box('fixed support crossbar',.010,[.078,.036,.008],[model.PAN_X,0,z]))
  for x in [model.PAN_X-.035,model.PAN_X+.035]:b.append(model.box('fixed support column',.020,[.008,.030,.090],[x,0,-.158]))
 base_low=-.202 if k=='B' else -.173
 b.append(model.box('fixed base tray',.150,[.175,.135,.012],[0,0,base_low]))
 b.append(model.box('fixed electronics area',.025,[.043,.025,.010],[.053,.030,base_low+.014]))
 return b
def projected(p,view):
 p=np.asarray(p)*1000
 if view=='front':return p[..., [0,2]]
 if view=='side':return p[..., [1,2]]
 if view=='top':return p[..., [0,1]]
 return np.stack([.84*p[...,0]+.54*p[...,1],-.30*p[...,0]+.47*p[...,1]+.84*p[...,2]],axis=-1)
def wire():
 return np.array([[0,.0055,-.080],[0,.0055,-.095],[.022,.016,-.099],[.045,.020,-.079],[.040,.020,-.022],[.063,.035,-.005],[.079,.042,-.030],[.069,.038,-.057],[.053,.025,-.050],[.054,.020,-.102],[.033,.048,-.125],[-.025,.059,-.130],[-.058,.025,-.131],[-.040,-.018,-.141],[.020,-.043,-.148],[.071,-.048,-.155]])
def stroke(ax,pts,view,col,lw=1.5,style='-',arrow=False):
 q=projected(pts,view)
 ax.plot(q[:,0],q[:,1],color=col,lw=lw,ls=style,zorder=30)
 if arrow:ax.annotate('',xy=q[-1],xytext=q[-2],arrowprops=dict(arrowstyle='-|>',color=col,lw=lw),zorder=31)
def boxdraw(ax,b,view,offset=None):
 p=np.array(b['p'])+(np.zeros(3) if offset is None else offset);d=np.array(b['d']);co=colour(b['name'])
 if view in ['front','side','top']:
  axes={'front':[0,2],'side':[1,2],'top':[0,1]}[view]
  q=projected(p,view);dd=d[axes]*1000
  ax.add_patch(Rectangle(q-dd/2,*dd,fc=co,ec='#466474',lw=.65,alpha=.92,zorder=3))
 else:
  vs=np.array([p+np.array([i,j,l])*d/2 for i in [-1,1] for j in [-1,1] for l in [-1,1]])
  for f in [[1,3,7,5],[4,6,7,5],[0,1,5,4]]:
   ax.add_patch(Polygon(projected(vs[f],view),closed=True,fc=co,ec='#466474',lw=.6,alpha=.92))
def callout(ax,text,p,view,xytext):
 q=projected(p,view)
 ax.annotate(text,xy=q,xytext=xytext,textcoords='axes fraction',fontsize=8,color=C['ink'],arrowprops=dict(arrowstyle='-',color='#607888',lw=.7),bbox=dict(fc='white',ec='none',alpha=.85,pad=1.4),zorder=40)
def stage(ax,k,view,exploded=False,load=False):
 bodies=components(k)
 # Frame/base first; bearings remain exposed as schematic sections.
 order=lambda b:(0 if 'fixed' in b['name'] else 2 if 'bearing' in b['name'] else 3 if b['name']=='phone' else 1)
 for b in sorted(bodies,key=order):
  off=np.zeros(3)
  if exploded:
   if b['stage']=='tilt':off=[.008,0,.050]
   elif b['name']=='tilt servo':off=[-.038,0,.018]
   elif 'idler' in b['name'] or b['name']=='right cheek':off=[.035,0,0]
   elif 'fixed' in b['name'] or b['name']=='pan servo':off=[0,0,-.030]
  boxdraw(ax,b,view,off)
 if not exploded:
  stroke(ax,wire(),view,C['cable'],1.5)
  stroke(ax,[[model.PAN_X,0,-.198],[model.PAN_X,0,.105]],view,C['pan'],1,'--')
  stroke(ax,[[-.110,0,0],[.092,0,0]],view,C['tilt'],1,'--')
  camera=np.array([.026,.010,.067]);q=projected(camera,view)
  ax.plot(q[0],q[1],'o',ms=4,mfc='#4bdbaa',mec=C['los'],zorder=33)
  stroke(ax,[camera,camera+[0,.055,0]],view,C['los'],1.3,arrow=True)
  q=projected([0,.003,0],view);ax.plot(q[0],q[1],'o',ms=7,mfc='white',mec=C['com'],mew=1.4,zorder=34)
  ax.plot(q[0],q[1],'+',ms=7,color=C['com'],zorder=35)
  hc=DATA['architectures'][k]['head_CoM_neutral_m'];q=projected(hc,view)
  ax.plot(q[0],q[1],'D',ms=4,color=C['com'],zorder=35)
 if load:
  right=k in ['C1','B']
  end=([[model.PAN_X,0,-.116],[model.PAN_X+.035,0,-.116],[model.PAN_X+.035,0,-.198]] if k=='B' else [[model.PAN_X,0,-.175]])
  paths=[[[0,.003,0],[-.048,0,0],[-.055,0,-.100],[model.PAN_X,0,-.112]]+end]
  if right:paths.append([[0,.003,0],[.048,0,0],[.055,0,-.100],[model.PAN_X,0,-.112]])
  for p in paths:stroke(ax,p,view,'#cc6649',2,arrow=True)
 ax.set_aspect('equal');ax.axis('off')
 if view=='top':ax.set_xlim(-128,110);ax.set_ylim(-95,95)
 elif view=='side':ax.set_xlim(-110,120);ax.set_ylim(-225,110)
 elif exploded:ax.set_xlim(-160,140);ax.set_ylim(-280,140)
 elif view=='front':ax.set_xlim(-140,115);ax.set_ylim(-225,110)
 else:ax.set_xlim(-160,130);ax.set_ylim(-255,140)
def main():
 for k,name in [('A','OPTIMIZED DARKHORSE'),('C1','ONE-IDLER HYBRID'),('B','SUPPORTED FORK BENCHMARK')]:
  a=DATA['architectures'][k]
  fig,axs=plt.subplots(2,3,figsize=(18,13),facecolor='#f5f8fa')
  fig.subplots_adjust(left=.045,right=.98,top=.88,bottom=.09,hspace=.24,wspace=.19)
  fig.text(.045,.96,'PHASE 2B  /  QUANTITATIVE ARCHITECTURE',fontsize=12,color='#557685')
  fig.text(.045,.921,f'{k}  —  {name}',fontsize=24,color=C['ink'],weight='bold')
  fig.text(.59,.953,'PRELIMINARY ENGINEERING ESTIMATE',fontsize=12,color='#a84931',weight='bold')
  fig.text(.59,.927,'Shared assumed phone, cradle, actuator and motion targets',fontsize=10,color=C['ink'])
  for ax,v,title in zip(axs.flat,['front','side','top','iso','iso','notes'],['FRONT / optical face','SIDE / camera ray','TOP / pan offset','EXPLODED / functional groups','AXES + STRUCTURAL LOAD PATH','COMMON BASIS + ENGINEERING LIMITS']):
   ax.set_facecolor('#f5f8fa');ax.set_title(title,loc='left',fontsize=11,color=C['ink'],weight='bold',pad=12)
   if v!='notes':stage(ax,k,v,exploded='EXPLODED' in title,load='LOAD PATH' in title)
  callout(axs[0,0],'Tilt servo axis = tilt axis',[-.070,0,0],'front',(.01,.88))
  callout(axs[0,0],'Payload CoM / axis target',[0,.003,0],'front',(.55,.92))
  callout(axs[0,0],'Pan axis: 18.5 mm left\nof phone centre',[model.PAN_X,0,-.095],'front',(.48,.09))
  callout(axs[0,1],'Lens + optical line of sight',[.026,.010,.067],'side',(.52,.94))
  callout(axs[0,1],'Controlled tilt USB loop',[.070,.040,-.040],'side',(.55,.73))
  callout(axs[0,1],'Fixed ESP32 / power area',[.053,.030,-.185 if k=='B' else -.156],'side',(.43,.08))
  callout(axs[0,2],'Cradle outside half-width ~43 mm',[-.043,0,0],'top',(.03,.95))
  callout(axs[0,2],'Servo body / modular shoe',[-.089 if k=='B' else -.067,0,-.010],'top',(.01,.12))
  callout(axs[1,0],'Same actuator; removable saddle',[-.127 if k=='B' else -.105,0,.008],'iso',(.02,.89))
  if k in ['C1','B']:callout(axs[1,0],'Bearing + short stub',[.083,0,0],'iso',(.55,.74))
  if k=='B':callout(axs[1,1],'Fixed support bypasses servo output',[model.PAN_X+.035,0,-.170],'iso',(.40,.12))
  notes=axs[1,2];notes.axis('off')
  bearings={'A':0,'C1':1,'B':4}[k];shaft={'A':0,'C1':1,'B':3}[k]
  facts=[f'External bearings: {bearings}   |   shafts/stubs: {shaft}',
   'Same 2 assumed 75 g servos; no actuator selected.',
   'Phone: 220 g, 78 × 9 × 160 mm, portrait.',
   'Cradle: 55 g; phone/cradle CoM: 3 mm off tilt.',
   f'Pan-moving mass: {a["pan_mass_kg"]*1000:.0f} g incl. USB allocation.',
   f'Pan inertia: {a["pan_I_range"][0]*1000:.3f}–{a["pan_I_range"][1]*1000:.3f} ×10⁻³ kg·m².',
   f'Tilt inertia: {a["tilt_I_range"][0]*1000:.3f} ×10⁻³ kg·m².',
   f'Servo CoM radius: {70.5 if k=="B" else 48.5:.1f} mm from pan.',
   'Targets: ±120° pan / ±60° tilt; 300°/s; 3000°/s².',
   '',
   'Red dashed: pan   •   Blue dashed: tilt / servo shaft',
   'Pink cross-circle: payload CoM   •   Diamond: head CoM',
   'Green: camera LOS   •   Teal: USB service loops',
   'Orange arrows: structural load path to stationary base',
   '',
   {'A':'Key unknown: actual servo support stiffness and life.',
    'C1':'Key unknown: idler alignment; pan still servo-supported.',
    'B':'Key trade: independent support, more mass and interfaces.'}[k],
   'Views show topology and mass envelopes only.',
   'Fasteners, exact seats, spline and full cable sweep unresolved.']
  notes.text(0,.96,'\n'.join(facts),va='top',fontsize=10,linespacing=1.6,color=C['ink'],transform=notes.transAxes)
  fig.text(.045,.042,'NO MANUFACTURING CAD  •  NO FABRICATION DIMENSION LOCK  •  NO PURCHASE DECISION',fontsize=11,color='#a84931',weight='bold')
  fig.text(.045,.024,'Original engineering diagrams generated from the Phase 2B mass model. Hidden support housings shown schematically; no clearance or fit certification.',fontsize=9,color='#557685')
  fig.savefig(ROOT/f'sheets/{k}-engineering-sheet.png',dpi=180)
  fig.savefig(ROOT/f'sheets/{k}-engineering-sheet.svg')
  plt.close(fig)
  print('Saved',k,'PNG/SVG sheet')
if __name__=='__main__':main()

"""Original engineering concept illustrations. Primitive geometry, no CAD export.
Orthographic views share one scene. Metal axis components are visible by design;
small bearing housings/covers are simplified. No fitted/toleranced geometry.
"""
from pathlib import Path
import sys,math,json
import numpy as np
import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt
from matplotlib.patches import Polygon,Patch
from matplotlib.colors import to_rgb
from PIL import Image
ROOT=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT/'calculations'))
from model import CONCEPTS,P,B,RADIUS

C={'frame':'#4a6476','base':'#dbe6eb','motor':'#f39348','metal':'#a8bac6','bearing':'#e0b63f','phone':'#203845','screen':'#85a6b6','pcb':'#31967b','cable':'#00aabb','pan':'#cf4f60','tilt':'#246cce','los':'#118664','load':'#bb507c','rod':'#8f72b2'}

class Scene:
 def __init__(self):self.faces=[];self.lines=[];self.dots=[];self.labels={}
 def box(self,center,size,color,group='base',alpha=1):
  c=np.array(center,float);s=np.array(size)/2
  v=np.array([[i,j,k] for k in [-1,1] for j in [-1,1] for i in [-1,1]])*s+c
  for idx,face in enumerate([[0,1,3,2],[4,5,7,6],[0,1,5,4],[2,3,7,6],[0,2,6,4],[1,3,7,5]]):
   shade=[.78,1.05,.92,.83,.9,1][idx];rgb=np.clip(np.array(to_rgb(color))*shade,0,1)
   self.faces.append((v[face],rgb,group,alpha))
 def rod(self,a,b,r,color,group='base',hole=0):
  a=np.array(a,float);b=np.array(b,float);d=b-a;d/=np.linalg.norm(d)
  q=np.array([0,0,1.]) if abs(d[2])<.9 else np.array([1.,0,0]);u=np.cross(d,q);u/=np.linalg.norm(u);v=np.cross(d,u)
  t=np.linspace(0,2*np.pi,17);vec=np.outer(np.cos(t),u)+np.outer(np.sin(t),v)
  x=a+r*vec;y=b+r*vec
  for i in range(len(t)-1):self.faces.append((np.array([x[i],x[i+1],y[i+1],y[i]]),np.clip(np.array(to_rgb(color))*(.85+.15*np.sin(t[i])),0,1),group,1))
  if hole:
   xi=a+hole*vec;yi=b+hole*vec
   for i in range(len(t)-1):
    self.faces.append((np.array([x[i],x[i+1],xi[i+1],xi[i]]),color,group,1));self.faces.append((np.array([y[i],y[i+1],yi[i+1],yi[i]]),color,group,1))
  else:self.faces.extend([(x,color,group,1),(y,color,group,1)])
 def line(self,points,color,lw=2,style='-',group='base',arrow=False):self.lines.append((np.array(points,float),color,lw,style,group,arrow))
 def dot(self,p,color,size=55,group='payload'):self.dots.append((np.array(p,float),color,size,group))
 def beam(self,a,b,r=4,group='yaw'):self.rod(a,b,r,C['frame'],group)

def build(c):
 s=Scene();k=c['key'];z=c['pivot'];w=c['phone_width_mm'];h=c['phone_height_mm'];bw,bd=c['base'];land=k=='D';deck=55 if k in ['A','C'] else 80
 # Stationary ribbed tray; electronics cover intentionally lifted/omitted in all views.
 s.box((0,0,9),(bw,bd,10),C['base']);s.box((0,0,17),(145,95,5),C['metal'])
 for xx in [-bw/2+10,bw/2-10]:
  for yy in [-bd/2+10,bd/2-10]:
   s.rod((xx,yy,0),(xx,yy,6),7,C['phone']);s.beam((xx,yy,14),(xx*.72,yy*.72,39),3,group='base')
 for yy in [-bd/2+6,bd/2-6]:s.box((0,yy,28),(bw-8,4,28),C['base'])
 s.box((bw/2-35,bd/2-31,30),(45,28,3),C['pcb'])
 s.labels[9]=((0,-bd/2,19),'Ribbed base + 600 g ballast')
 s.labels[10]=((bw/2-35,bd/2-31,32),'Fixed ESP32 / power area')
 # Pan: servo only in A/C, independently supported output in B/D, passive in E.
 if k!='E':
  s.box((0,0,25),(24,40,40),C['motor'],'panmotor');s.rod((0,0,45),(0,0,49),9,C['metal'],'panmotor')
  s.labels[1]=((0,0,28),'Pan servo (fixed)')
 if k in ['A','C']:
  s.rod((0,0,49),(0,0,53),13,C['metal'],'yaw');s.box((0,16,deck),(110,44,6),C['frame'],'yaw')
 else:
  if k!='E':s.rod((0,0,48),(0,0,53),7,C['metal'],'panshaft')
  s.rod((0,0,49),(0,0,80),4,C['metal'],'panshaft')
  for zz in [54,75]:s.rod((0,0,zz-3),(0,0,zz+3),11,C['bearing'],'panbearing',hole=4)
  # Fixed side ribs carry both bearing seats; sectioned center exposes metal shaft.
  for xx in [-16,16]:s.box((xx,5,57),(7,25,46),C['frame'])
  s.box((0,16,deck),(190 if land else 122,42,6),C['frame'],'yaw')
  s.labels[6]=((0,0,64),'Pan pair + retained spindle')
 # Left structural member / right member when supported.
 side=89 if land else 53
 sides=[-side] if k=='A' else [-side,side]
 for xx in sides:
  endpoint=z-31 if (xx<0 and k in ['A','C']) else z
  for yy in [4,34]:s.beam((xx,yy,deck+3),(xx,15 if endpoint!=z else 0,endpoint),3 if k=='C' and xx>0 else 4.5)
  s.beam((xx,4,deck+3),(xx,34,deck+3),4)
 s.labels[7]=((-side,22,deck+30),'Short ribbed load member')
 # Payload cassette: removable, one fixed jaw + one screw-set jaw, no through-phone axle.
 for xx in [-w/2-4,w/2+4]:s.box((xx,5,z),(7,16,h-16),C['frame'],'payload')
 for zz in [z-h/2+10,z+h/2-10]:s.box((0,11,zz),(w+13,5,7),C['frame'],'payload')
 s.box((0,0,z),(w,9,h),C['phone'],'payload');s.box((0,5,z),(w-7,1,h-9),C['screen'],'payload')
 lx=-w/2+13;lz=z+h/2-13
 for xx,zz in [(lx,lz),(lx,lz-10),(lx+10,lz)]:s.rod((xx,-7,zz),(xx,-5,zz),3.3,C['los'],'payload')
 s.labels[3]=((w/2-12,-5,z+h/2-25),'Phone / optical payload')
 s.labels[4]=((w/2+5,5,z+20),'Removable clamp / adapter')
 # Torque connections/supports are literal countable shapes.
 if k in ['A','C']:
  s.box((-67,12,z-10),(26,40,32),C['motor'],'tiltmotor')
  s.box((-65,15,z-29),(39,45,5),C['frame'],'yaw')
  s.rod((-54,0,z),(-46,0,z),7.5,C['metal'],'tilthorn')
  s.rod((-46,0,z),(-42,0,z),7.5,C['metal'],'payload')
  s.labels[2]=((-67,12,z-10),'Direct tilt servo + metal horn')
 elif k=='B':
  s.box((-91,12,z-10),(26,40,32),C['motor'],'tiltmotor')
  s.box((-84,16,z-30),(67,45,5),C['frame'],'yaw');s.beam((-105,16,z-33),(-53,22,z-64),3)
  s.rod((-78,0,z),(-65,0,z),7,C['metal'],'tiltcoupler')
  s.labels[2]=((-91,12,z-10),'Tilt servo / torque-only coupling')
 elif k=='D':
  # Motor lies low and near pan. Shaft axis X; the one belt stays in a Y-Z plane.
  iz=95
  s.box((-24,26,87),(40,40,20),C['motor'],'tiltmotor');s.box((-25,25,deck+4),(48,46,4),C['frame'],'yaw')
  s.rod((-54,26,iz),(-44,26,iz),7,C['metal'],'input')
  s.rod((-101,26,iz),(-54,26,iz),3.5,C['metal'],'input')
  for xx in [-88,-70]:
   s.rod((xx-3,26,iz),(xx+3,26,iz),10,C['bearing'],'input',hole=3.5)
   s.box((xx,31,iz-8),(7,24,26),C['frame'],'yaw')
  for yy,zz in [(26,iz),(0,z)]:s.rod((-101,yy,zz),(-95,yy,zz),10,C['metal'],'belt')
  d=np.array([0,-26,z-iz],float);d/=np.linalg.norm(d);n=np.array([0,-d[2],d[1]])*10
  a=np.array([-103,26,iz]);b=np.array([-103,0,z])
  s.line([a+n,b+n,b-n,a-n,a+n],C['phone'],3.2,group='belt')
  s.labels[2]=((-24,26,87),'Inboard tilt servo (pan-moving)')
  s.labels[12]=((-102,12,(iz+z)/2),'One 1:1 belt; input has 2 bearings')
 for xx in sides:
  if k=='A' or (k=='C' and xx<0):continue
  s.rod((xx-3,0,z),(xx+3,0,z),10,C['bearing'],'tiltbearingL' if xx<0 else 'tiltbearingR',hole=3.5)
  edge=w/2+4;outer=103 if land else 66
  s.rod((np.sign(xx)*edge,0,z),(np.sign(xx)*outer,0,z),3.5,C['metal'],'stubL' if xx<0 else 'stubR')
  s.labels[5]=((xx,0,z),'Tilt idler + stub' if k=='C' else 'Tilt bearings / two separate stubs')
 if k=='E':
  origin=np.array([0,0,z]);pts=P*1000+origin;fixed=B*1000+origin;tips=fixed+RADIUS*1000*np.array([0,-1,0])
  for i in range(2):
   sg=-1 if i==0 else 1;center=fixed[i]+np.array([sg*15,10,-10])
   s.box(center,(26,40,32),C['motor'],'fixedmotor'+str(i));s.box(center+np.array([0,0,-21]),(34,46,8),C['frame'])
   for yy in [-5,25]:s.beam((center[0],center[1]+yy,20),(center[0],center[1]+yy,center[2]-24),4,group='base')
   s.rod(fixed[i],tips[i],4,C['metal'],'link'+str(i))
   s.rod(tips[i],pts[i],2.3,C['rod'],'link'+str(i))
   for p in [tips[i],pts[i]]:s.rod(p+[-4,0,0],p+[4,0,0],5.5,C['bearing'],'link'+str(i),hole=2)
   # Payload attachment outriggers lie behind the phone plane and move with it.
   s.beam((sg*(w/2+4),11,z+10),pts[i],3.5,group='payload')
  s.labels[1]=(fixed[0],'Fixed servo 1 (coupled command)');s.labels[2]=(fixed[1],'Fixed servo 2 (coupled command)')
  s.labels[12]=((0,58,z-42),'Two pushrods / four spherical ends')
 # USB has a tilt loop and a distinct pan loop. D exits the phone side in landscape.
 if land:route=[(w/2+4,0,z),(w/2+17,-2,z),(w/2+24,-12,z-12),(w/2+19,-22,z-34),(78,-20,deck+8),(42,25,deck+5),(24,36,deck+4),(31,55,42),(65,52,30)]
 else:route=[(0,0,z-h/2),(0,-12,z-h/2-12),(27,-24,z-h/2-14),(45,-22,z-h/2+4),(61,-8,z-28),(61,28,z-38),(34,35,deck+4),(18,32,deck+4),(30,55,41),(65,52,30)]
 s.line(route,C['cable'],2.8,group='cable');s.labels[11]=(route[4],'USB relief + two service loops')
 s.labels[8]=((0,0,z),'Payload CoM / tilt center target')
 return s

VIEWS={'FRONT':([0,-1,0],[1,0,0],[0,0,1]),'RIGHT-SIDE':([1,0,0],[0,1,0],[0,0,1]),'REAR':([0,1,0],[-1,0,0],[0,0,1]),'TOP':([0,0,1],[1,0,0],[0,1,0])}
def basis(view):
 if view in VIEWS:return [np.array(a,float) for a in VIEWS[view]]
 d=np.array([1,-1.7,.65]);d/=np.linalg.norm(d);r=np.cross([0,0,1],d);r/=np.linalg.norm(r);u=np.cross(d,r);return d,r,u
def offset(group,ex):
 if not ex:return np.zeros(3)
 if group=='yaw':return np.array([0,0,55])
 if group=='payload':return np.array([0,0,125])
 if group in ['tiltmotor','tilthorn','tiltcoupler']:return np.array([-60,0,65])
 if group in ['stubL','tiltbearingL']:return np.array([-28,0,65])
 if group in ['stubR','tiltbearingR']:return np.array([28,0,65])
 if group=='panmotor':return np.array([-65,-55,0])
 if group=='panbearing':return np.array([0,0,23])
 if group=='panshaft':return np.array([0,0,45])
 if group in ['belt','input']:return np.array([-35,0,55])
 if group.startswith('link'):return np.array([0,50,55])
 return np.zeros(3)

def draw(c,view,path):
 s=build(c);ex=view=='EXPLODED';axes=view=='AXES-LOAD-PATH';d,r,u=basis(view)
 project=lambda pts:np.column_stack((np.asarray(pts)@r,np.asarray(pts)@u))
 fig=plt.figure(figsize=(12,8.5),facecolor='#f8fafb');ax=fig.add_axes([.025,.115,.71,.74]);ax.set_aspect('equal');ax.axis('off')
 faces=[];allpoints=[]
 for v,col,g,alpha in s.faces:
  pts=v+offset(g,ex);uv=project(pts);faces.append((np.mean(pts@d),uv,col,alpha));allpoints.extend(uv.tolist())
 for dep,uv,col,alpha in sorted(faces,key=lambda a:a[0]):ax.add_patch(Polygon(uv,closed=True,facecolor=col,edgecolor='#334e5b',linewidth=.45,alpha=alpha,zorder=2+dep*.001))
 for pts,col,lw,style,g,arrow in s.lines:
  if ex and g=='cable':continue
  uv=project(pts+offset(g,ex));ax.plot(uv[:,0],uv[:,1],color=col,lw=lw,ls=style,zorder=10);allpoints.extend(uv.tolist())
 z=c['pivot'];h=c['phone_height_mm'];w=c['phone_width_mm'];com=np.array([0,0,z])+offset('payload',ex);uv=project([com])[0]
 ax.scatter(*uv,s=55,c='white',edgecolors=C['load'],linewidths=1.5,zorder=22);ax.plot([uv[0]-4,uv[0]+4],[uv[1],uv[1]],c=C['load'],lw=1,zorder=22);ax.plot([uv[0],uv[0]],[uv[1]-4,uv[1]+4],c=C['load'],lw=1,zorder=22)
 def line3(pts,col,lw=1.5,style='--',arrow=False):
  uv=project(pts);ax.plot(uv[:,0],uv[:,1],c=col,lw=lw,ls=style,zorder=21)
  if arrow and np.linalg.norm(uv[-1]-uv[-2])>1:ax.annotate('',xy=uv[-1],xytext=uv[-2],arrowprops=dict(arrowstyle='-|>',color=col,lw=lw),zorder=22)
  allpoints.extend(uv.tolist());return uv
 if not ex:
  line3([(0,0,0),(0,0,z+h/2+15)],C['pan'])
  line3([(-w/2-42,0,z),(w/2+42,0,z)],C['tilt'])
  if view in ['RIGHT-SIDE','TOP','AXES-LOAD-PATH']:
   los=[(-w/2+13,-7,z+h/2-13),(-w/2+13,-82,z+h/2-13)]
   uvlos=line3(los,C['los'],2,'-',True);ax.annotate('LOS',xy=uvlos[-1],xytext=(4,5),textcoords='offset points',fontsize=9,color=C['los'],fontweight='bold',zorder=24)
 if axes:
  side=89 if c['key']=='D' else 53
  paths=[[(0,13,z),(-side,13,z),(-side,26,85 if c['key'] not in ['A','C'] else 58),(0,16,60),(0,0,18)]]
  if c['key']!='A':paths.append([(0,13,z),(side,13,z),(side,26,85 if c['key'] not in ['A','C'] else 58),(0,16,60)])
  for p in paths:line3(p,C['load'],2,':',True)
 if ex:line3([(0,0,30),(0,0,z+100)],'#9aaeba',1,':')
 # Numeric labels allow complete identification without long text overlapping the mechanism.
 selected={'FRONT':[1,2,3,4,5,6,7,8,9], 'RIGHT-SIDE':[2,3,4,8,11,12], 'REAR':[1,2,4,5,7,10,11,12], 'TOP':[1,2,3,4,6,9,10,11,12], 'EXPLODED':[1,2,3,4,5,6,7,8,9,10,12], 'AXES-LOAD-PATH':[1,2,5,6,8,9,10,11,12]}[view]
 # Screen-space labels fan away from close projected anchors.
 occupied=[]
 for n in selected:
  if n not in s.labels:continue
  pt,label=s.labels[n];pt=np.array(pt,float)
  if ex:
   group={1:'panmotor',2:'tiltmotor',3:'payload',4:'payload',5:'tiltbearingR',6:'panbearing',7:'yaw',8:'payload',9:'base',10:'base',12:'belt'}[n]
   if c['key']=='E' and n in [1,2]:group='base'
   if c['key']=='E' and n==12:group='link0'
   pt+=offset(group,True)
  uv=project([pt])[0];dx=16 if n%2 else -20;dy=12 if n%3 else -15
  xy=uv+np.array([dx,dy])
  for old in occupied:
   if np.linalg.norm(xy-old)<18:xy[1]+=22
  occupied.append(xy);ax.annotate(str(n),xy=uv,xytext=xy,textcoords='data',ha='center',va='center',fontsize=9,fontweight='bold',color='#163b4f',bbox=dict(boxstyle='circle,pad=.24',fc='white',ec='#819aa8',lw=.8),arrowprops=dict(arrowstyle='-',color='#536f7e',lw=.8),zorder=25)
 points=np.array(allpoints);xmin,ymin=points.min(0);xmax,ymax=points.max(0);ax.set_xlim(xmin-30,xmax+35);ax.set_ylim(ymin-28,ymax+24)
 fig.text(.045,.952,f'{c["key"]} / {c["tag"]}',fontsize=23,fontweight='bold',color='#153e53');fig.text(.045,.916,c['name'],fontsize=12.5,color='#48616f')
 fig.text(.76,.925,view.replace('-',' / '),fontsize=12,fontweight='bold',color='#15677b')
 y=.83
 for n,(pt,label) in sorted(s.labels.items()):
  fig.text(.76,y,f'{n:02d}  {label}',fontsize=8.1,color='#294654',wrap=True);y-=.037
 y-=.01
 for text,col in [('PAN = vertical Z',C['pan']),('TILT = horizontal X',C['tilt']),('LOS = camera ray',C['los']),('CoM = circle / cross',C['load']),('Load path = dotted pink',C['load'])]:fig.text(.76,y,text,fontsize=8.6,color=col);y-=.027
 fig.text(.76,y-.020,f'{c["bearings_total"]} external bearings\n{c["shafts"]} rotary shafts / stubs\n{c["links"]} pushrods\n{c["belts"]} belt(s)\n{c["prints"]} printed parts',fontsize=9,linespacing=1.45,color='#294654',va='top')
 fig.text(.045,.071,f'Base {c["base"][0]} x {c["base"][1]} mm  |  height allowance {c["height"]} mm  |  phone {w} x {h} x 9 mm  |  pan-moving ~{c["pan_mass"]*1000:.0f} g',fontsize=10,color='#294654')
 note='Module separation; small fasteners and covers omitted.' if ex else 'Neutral pose. Cover omitted; support seats simplified to expose axes. Not a collision or fit check.'
 fig.text(.045,.044,note,fontsize=9,color='#617984')
 fig.text(.045,.019,'PHASE 2 / ORIGINAL ENGINEERING CONCEPT / NO MANUFACTURING CAD / 27 SEP 2026',fontsize=9,fontweight='bold',color='#15677b')
 fig.savefig(path.with_suffix('.png'),dpi=165);fig.savefig(path.with_suffix('.svg'));plt.close(fig)

def main():
 from model import main as calculate
 calculate()
 for c in CONCEPTS:
  folder=ROOT/'concepts'/c['folder'];files=[]
  for view in ['FRONT','RIGHT-SIDE','REAR','TOP','EXPLODED','AXES-LOAD-PATH']:
   name=folder/view.lower();draw(c,view,name);files.append(name.with_suffix('.png'))
  ims=[Image.open(p).convert('RGB') for p in files];ww,hh=ims[0].size;sheet=Image.new('RGB',(ww*3,hh*2),'white')
  for i,im in enumerate(ims):sheet.paste(im,((i%3)*ww,(i//3)*hh))
  sheet.save(folder/'six-view-sheet.png');print('Rendered',c['key'],len(files),'individual views + sheet')
if __name__=='__main__':main()

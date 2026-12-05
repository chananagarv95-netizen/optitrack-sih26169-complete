"""Phase 2B preliminary engineering model. No manufacturing geometry.
All dimensions, masses, actuator curves and stiffnesses are ASSUMED.
Coordinates: X tilt shaft, +Y camera LOS at neutral, +Z up; tilt origin O.
"""
from pathlib import Path
import json, math, csv
import numpy as np

ROOT=Path(__file__).resolve().parents[1]
assert ROOT.parent.parent==Path('/Users/garvchanana/SIH-Optical-Tracking-Phase1')
G=9.81; ALPHA=np.deg2rad(3000); SPEED=np.deg2rad(300)
EX=np.array([1.,0.,0.]); EZ=np.array([0.,0.,1.])
PAN_X=-.0185
def box(name,m,d,p,stage='pan'):
 x,y,z=d
 return dict(name=name,m=m,d=list(d),p=list(p),I=[m*(y*y+z*z)/12,m*(x*x+z*z)/12,m*(x*x+y*y)/12],stage=stage)
def cylinder(name,m,r,l,p,axis='x',stage='pan'):
 ii=m*(3*r*r+l*l)/12;ia=m*r*r/2
 I=[ia,ii,ii] if axis=='x' else [ii,ii,ia]
 return dict(name=name,m=m,d=[l,2*r,2*r] if axis=='x' else [2*r,2*r,l],p=list(p),I=I,stage=stage)
def payload(phone_m=.220):
 return [box('phone',phone_m,[.078,.009,.160],[0,.0055,0],'tilt'),
  box('cradle left rail',.012,[.004,.012,.150],[-.041,-.007,0],'tilt'),
  box('cradle right rail',.012,[.004,.012,.150],[.041,-.007,0],'tilt'),
  box('cradle upper rail',.010,[.086,.012,.006],[0,-.007,.076],'tilt'),
  box('cradle lower rail',.010,[.086,.012,.006],[0,-.007,-.076],'tilt'),
  box('cradle rear pad and fasteners',.011,[.060,.004,.035],[0,-.007,0],'tilt')]
def architecture(k,phone_m=.220,servo_m=.075):
 b=payload(phone_m)
 b += [box('common restrained USB lead',.004,[.015,.015,.080],[.035,.010,-.035],'tilt'),
       box('common USB service loop allocation',.004,[.045,.040,.080],[.045,.020,-.050])]
 supported=k in ['B','C2P']
 b.append(cylinder('pan horn',.008,.013,.004,[PAN_X,0,-.147 if supported else -.141 if k=='C2' else -.116],axis='z'))
 if k!='B':
  b += [box('tilt servo',servo_m,[.038,.020,.040],[-.067,0,-.010]),
   box('left cheek',.020,[.010,.028,.080],[-.055,0,-.072]),
   box('bridge',.016,[.105,.026,.008],[-.010,0,-.112]),
   box('servo saddle',.008,[.044,.030,.008],[-.067,0,-.032]),
   box('distributed frame fasteners',.007,[.020,.028,.075],[-.055,0,-.070]),
   cylinder('tilt horn',.008,.012,.004,[-.046,0,0],stage='tilt')]
 else:
  b += [box('tilt servo',servo_m,[.038,.020,.040],[-.089,0,-.010]),
   box('left cheek',.024,[.010,.028,.112],[-.055,0,-.056]),
   box('right cheek',.020,[.010,.028,.112],[.055,0,-.056]),
   box('bridge',.020,[.122,.026,.008],[0,0,-.112]),
   box('servo saddle',.010,[.068,.030,.008],[-.078,0,-.032]),
   box('distributed frame fasteners',.010,[.110,.028,.090],[-.010,0,-.060]),
   cylinder('tilt horn',.008,.012,.004,[-.068,0,0],stage='tilt'),
   cylinder('tilt coupling',.008,.007,.010,[-.059,0,0],stage='tilt')]
  for x in [-.048,.048]:
   b += [cylinder('tilt bearing',.005,.008,.005,[x,0,0]),
    cylinder('tilt stub',.003,.003,.012,[x,0,0],stage='tilt')]
 if k in ['C1','C2']:
  b += [box('idler outrigger',.010,[.006,.022,.112],[.055,0,-.056]),
   cylinder('idler bearing',.005,.008,.005,[.048,0,0]),
   cylinder('idler stub',.003,.003,.012,[.046,0,0],stage='tilt')]
 if k=='C2':b.append(cylinder('pan support sleeve and rotating ring',.006,.007,.029,[PAN_X,0,-.1265],axis='z'))
 if supported:
  b += [cylinder('pan spindle',.012,.004,.040,[PAN_X,0,-.127],axis='z'),
   cylinder('pan rotating bearing ring allocation',.004,.006,.012,[PAN_X,0,-.127],axis='z'),
   cylinder('pan coupling',.008,.007,.010,[PAN_X,0,-.145],axis='z')]
 return b

def rot(t):
 c,s=math.cos(t),math.sin(t)
 return np.array([[1,0,0],[0,c,-s],[0,s,c]])
def mass_matrix(bodies,t,pan_x=PAN_X,reflected=.000025):
 R=rot(t);M=np.diag([float(reflected),float(reflected)])
 for b in bodies:
  moving=b['stage']=='tilt';p=R@b['p'] if moving else np.array(b['p'])
  Jv=np.column_stack([np.cross(EZ,p-[pan_x,0,0]),np.cross(EX,p) if moving else np.zeros(3)])
  Jw=np.column_stack([EZ,EX if moving else np.zeros(3)])
  I=R@np.diag(b['I'])@R.T if moving else np.diag(b['I'])
  M+=b['m']*Jv.T@Jv+Jw.T@I@Jw
 return M
def gravity(bodies,t):
 R=rot(t)
 return np.array([0,sum(b['m']*G*(R@b['p'])[1] for b in bodies if b['stage']=='tilt')])
def demand(bodies,t,v,a,reflected=.000025):
 M=mass_matrix(bodies,t,reflected=reflected);h=1e-5
 D=(mass_matrix(bodies,t+h,reflected=reflected)-mass_matrix(bodies,t-h,reflected=reflected))/(2*h)
 wp,wt=v
 C=np.array([D[0,0]*wp*wt+D[0,1]*wt*wt,-.5*D[0,0]*wp*wp])
 return M@a+C+gravity(bodies,t),C
def wrench(bodies,t,v,a):
 """Support force/moment required by rigid-body Newton-Euler, no cables/friction."""
 R=rot(t);wp,wt=v;ap,at=a;F=np.zeros(3);P=np.zeros(3);Ft=np.zeros(3);Mt=np.zeros(3)
 aO=np.cross(ap*EZ,[-PAN_X,0,0])+np.cross(wp*EZ,np.cross(wp*EZ,[-PAN_X,0,0]))
 panO=np.array([PAN_X,0,-.112])
 for b in bodies:
  moving=b['stage']=='tilt'
  p=R@b['p'] if moving else np.array(b['p']);I=R@np.diag(b['I'])@R.T if moving else np.diag(b['I'])
  if moving:
   w=wp*EZ+wt*EX;aa=ap*EZ+at*EX+wp*wt*np.cross(EZ,EX)
   ac=aO+np.cross(aa,p)+np.cross(w,np.cross(w,p))
  else:
   w=wp*EZ;aa=ap*EZ;rr=p-[PAN_X,0,0]
   ac=np.cross(aa,rr)+np.cross(w,np.cross(w,rr))
  force=b['m']*(ac+G*EZ);spin=I@aa+np.cross(w,I@w)
  F+=force;P+=spin+np.cross(p-panO,force)
  if moving:Ft+=force;Mt+=spin+np.cross(p,force)
 return F,P,Ft,Mt
def split_tilt(F,M,left=-.044,right=.048):
 fr=np.array([0,(M[2]-left*F[1])/(right-left),(-M[1]-left*F[2])/(right-left)])
 return F-fr,fr
def peak_available(speed):return max(0,min(.50,.80*(1-abs(speed)/np.deg2rad(480))))
def support_compliance(k,F=3.,M=0.,scale=1.):
 """Equivalent elastic support at payload origin, transverse direction.
 Deliberately ASSUMED fixture stiffness, not an FDM finite-element result.
 """
 stations=([(-.044,50000,80)] if k=='A' else [(-.044,50000,80),(.048,20000,0)] if k in ['C1','C2'] else [(-.048,50000,0),(.048,50000,0)])
 K=np.zeros((2,2))
 for x,kr,kt in stations:K+=scale*np.array([[kr,kr*x],[kr*x,kr*x*x+kt]])
 y=np.linalg.solve(K,[F,M])
 return dict(translation_mm=float(1000*y[0]),rotation_deg=float(np.degrees(y[1])),effective_rotation_stiffness_Nm_rad=float(1/np.linalg.inv(K)[1,1]))

def pan_compliance(k):
 # z station relative to deck; same servo spring, stiffer compact stationary seats.
 stations=([(-.009,50000,80)] if k in ['A','C1'] else [(-.034,50000,80),(-.009,500000,0)] if k=='C2' else [(-.026,500000,0),(-.004,500000,0)])
 K=np.zeros((2,2))
 for z,kr,kt in stations:K+=np.array([[kr,kr*z],[kr*z,kr*z*z+kt]])
 f=np.linalg.solve(K,[1.,0]);mo=np.linalg.solve(K,[0,.15])
 axial_k=500000 if k in ['B','C2P'] else 50000
 return {'radial_deflection_mm_at_1N':float(f[0]*1000),'rotation_deg_at_0p15Nm':float(np.degrees(mo[1])),'rotation_stiffness_Nm_rad':float(1/np.linalg.inv(K)[1,1]),'axial_stiffness_N_m_assumed':axial_k,'static_axial_deflection_mm':sum(x['m'] for x in architecture(k))*G/axial_k*1000,'limits':'Equivalent local support only. Servo kr=50 N/mm, ktheta=80 Nm/rad; stationary independent seat kr=500 N/mm; all assumed. Frame and gears excluded.'}

def evaluate(k):
 b=architecture(k);mass=sum(x['m'] for x in b);tiltmass=sum(x['m'] for x in b if x['stage']=='tilt')
 com=sum(x['m']*np.array(x['p']) for x in b)/mass
 friction={'A':[.010,.005],'C1':[.011,.006],'C2':[.013,.006],'C2P':[.015,.005],'B':[.015,.008]}[k]
 allowances=np.array(friction)+[.030,.020]
 result=dict(bodies=b,pan_mass_kg=mass,tilt_mass_kg=tiltmass,head_CoM_neutral_m=com.tolist(),friction_Nm=friction,cable_Nm=[.030,.020],neutral_M=mass_matrix(b,0).tolist())
 maxima={name:np.zeros(size) for name,size in [('torque',2),('acceleration_only',2),('coupling',2),('pan_force',3),('pan_moment',3),('tilt_force',3),('tilt_moment',3),('tilt_at_first_support_moment',3),('tilt_left_force',3),('tilt_right_force',3)]}
 max_at={};pIs=[];tIs=[];alpha_cap=[]
 for deg in range(-60,61,2):
  t=np.deg2rad(deg);M=mass_matrix(b,t);pIs.append(M[0,0]);tIs.append(M[1,1])
  maxima['acceleration_only']=np.maximum(maxima['acceleration_only'],(np.abs(M)@np.ones(2))*ALPHA)
  for wp in [-SPEED,0,SPEED]:
   for wt in [-SPEED,0,SPEED]:
    _,C=demand(b,t,[wp,wt],[0,0]);maxima['coupling']=np.maximum(maxima['coupling'],np.abs(C))
    caps=(np.array([peak_available(wp),peak_available(wt)])/2-np.abs(C)-np.abs(gravity(b,t))-allowances)/np.sum(np.abs(M),axis=1)
    alpha_cap.append(caps)
    for ap in [-ALPHA,ALPHA]:
     for at in [-ALPHA,ALPHA]:
      tq,_=demand(b,t,[wp,wt],[ap,at]);tt=np.abs(tq)+allowances
      if np.max(tt-maxima['torque'])>0:max_at[str(deg)+','+str((wp,wt,ap,at))]=tt.tolist()
      maxima['torque']=np.maximum(maxima['torque'],tt)
      F,P,Ft,Mt=wrench(b,t,[wp,wt],[ap,at]);ML=Mt+np.cross([.049,0,0],Ft)
      fl,fr=split_tilt(Ft,Mt,left=-.048 if k=='B' else -.044)
      for n,x in [('pan_force',F),('pan_moment',P),('tilt_force',Ft),('tilt_moment',Mt),('tilt_at_first_support_moment',ML),('tilt_left_force',fl),('tilt_right_force',fr)]:maxima[n]=np.maximum(maxima[n],np.abs(x))
 stat=wrench(b,0,[0,0],[0,0]);fl,fr=split_tilt(stat[2],stat[3],left=-.048 if k=='B' else -.044)
 result.update(maxima={n:x.tolist() for n,x in maxima.items()},pan_I_range=[min(pIs),max(pIs)],tilt_I_range=[min(tIs),max(tIs)],static_pan_force=stat[0].tolist(),static_pan_moment=stat[1].tolist(),static_tilt_force=stat[2].tolist(),static_tilt_moment=stat[3].tolist(),static_gravity_torque=gravity(b,0).tolist(),static_first_support_moment=(stat[3]+np.cross([.049,0,0],stat[2])).tolist(),ideal_static_tilt_reactions=[fl.tolist(),fr.tolist()],common_acceleration_cap_deg_s2=np.degrees(np.min(alpha_cap,axis=0)).tolist(),peak_margin_ratio_at_300=(.30/maxima['torque']).tolist())
 # Same gears and separate hypothetical structural/coupling springs.
 frames={'A':60,'C1':60,'C2':60,'C2P':60,'B':120};cf=frames[k]
 kd=1/(1/20+1/400+1/cf+(1/120 if k in ['B','C2P'] else 0))
 result['response_proxy']={}
 for axis,I in [('pan',max(pIs)),('tilt',max(tIs))]:
  kd=1/(1/20+1/400+1/cf+(1/120 if k=='B' or (k=='C2P' and axis=='pan') else 0))
  wn=math.sqrt(kd/I);result['response_proxy'][axis]={'joint_stiffness_Nm_rad':kd,'natural_frequency_Hz':wn/(2*math.pi),'settling_2percent_s_at_zeta_0p15':4/(.15*wn),'twist_deg_at_0p1Nm':math.degrees(.1/kd)}
 # Defined repeatable trajectory; RMS is a mechanical proxy, not winding heat.
 cyclic=[]
 for phase in np.linspace(0,2*np.pi,721,endpoint=False):
  theta=np.deg2rad(20)*math.cos(phase)
  vel=np.deg2rad([300*math.cos(phase),-200*math.sin(phase)])
  acc=np.deg2rad([-3000*math.sin(phase),-2000*math.cos(phase)])
  tq,_=demand(b,theta,vel,acc)
  cyclic.append(np.abs(tq)+allowances)
 rms=np.sqrt(np.mean(np.array(cyclic)**2,axis=0))
 hold=np.array([.030,.020])+np.abs(gravity(b,0))
 duty=np.clip((.05**2-hold**2)/(rms**2-hold**2),0,1)
 result['cyclic_RMS_upper_proxy_Nm']=rms.tolist()
 result['hold_proxy_Nm']=hold.tolist()
 result['cyclic_duty_fraction_under_continuous_proxy_and_2x_margin']=duty.tolist()
 return result

def main():
 data={'status':'PRELIMINARY ENGINEERING ESTIMATE — all hardware, mass and compliance inputs ASSUMED; no selected actuator, CAD or physical test', 'assumptions':{'phone_mass_kg':.220,'phone_WTH_m':[.078,.009,.160],'cradle_mass_kg':.055,'payload_CoM_m':[0,.003,0],'phone_center_m':[0,.0055,0],'camera_m':[.026,.010,.067],'USB_port_m':[0,.0055,-.080],'USB_plug_end_m':[0,.0055,-.095],'pan_axis_x_m':PAN_X,'tilt_axis_height_above_deck_m':.112,'pan_range_deg':[-120,120],'tilt_range_deg':[-60,60],'target_speed_deg_s':300,'target_accel_deg_s2':3000,'servo_mass_kg':.075,'servo_body_axis_transverse_m':[.038,.020,.040],'servo_horn_to_body_CoM_m':.023,'internal_support_setback_m':.005,'internal_support_spacing_m':.012,'reflected_actuator_I_each_kg_m2':.000025,'peak_torque_curve':'min(0.50,0.80*(1-|speed|/480)) N.m; speed in deg/s; illustrative test hypothesis','continuous_torque_proxy_Nm':.10,'torque_margin_factor':2,'structural_load_factor':2,'axis_height_note':'Payload, camera and axes identical relative to moving deck. Independent B/C2P pan support may need a deeper stationary base; floor height is not fixed.'},'architectures':{}}
 for k in ['A','C1','C2','C2P','B']:
  data['architectures'][k]=evaluate(k)
  print(k,{n:data['architectures'][k][n] for n in ['pan_mass_kg','pan_I_range','tilt_I_range','common_acceleration_cap_deg_s2','peak_margin_ratio_at_300']},flush=True)
 a=data['architectures']['A'];b=a['bodies'];fixed=[x for x in b if x['name']!='pan horn']
 xopt=sum(x['m']*x['p'][0] for x in fixed)/sum(x['m'] for x in fixed)
 data['packaging']={'unconstrained_neutral_A_optimum_pan_x_m':xopt,'A_C_servo_radius_m':abs(-.067-PAN_X),'B_servo_radius_m':abs(-.089-PAN_X),'servo_horn_plane_x_m':-.044,'cradle_outer_half_width_m':.043,'first_internal_support_x_m':-.049,'support_plane_to_payload_CoM_span_m':.049,'pan_radius_sweep':[]}
 for r in [.040,.050,.060,.070]:
  xp=-.067+r
  bb=architecture('A')
  for body in bb:
   if body['name']=='pan horn':body['p'][0]=xp
  data['packaging']['pan_radius_sweep'].append({'servo_radius_mm':r*1000,'pan_x_mm':xp*1000,'phone_center_offset_mm':abs(xp)*1000,'neutral_pan_I':mass_matrix(bb,0,pan_x=xp)[0,0]})
 data['sensitivity']={}
 data['sensitivity']['perpendicular_COM']=[{'offset_mm':e,'gravity_Nm':.275*G*e/1000,'added_tilt_I':.275*(e/1000)**2,'tilt_inertia_torque_Nm_at_3000':(.275*(e/1000)**2)*ALPHA} for e in [3,30,40,50,60,70]]
 data['sensitivity']['axial_support_overhang']=[{'span_mm':l,'bending_Nm':.275*G*l/1000,'upper_internal_reaction_N':.275*G*(1+(l/1000)/.012),'lower_internal_reaction_N':-.275*G*(l/1000)/.012} for l in [30,40,50,60,70]]
 data['sensitivity']['phone_mass']=[]
 for m in [.180,.220,.260,.300]:
  z=architecture('A',phone_m=m)
  pl=[x for x in z if x['name']=='phone' or x['name'].startswith('cradle')]
  delta=.003-sum(x['m']*x['p'][1] for x in pl)/sum(x['m'] for x in pl)
  for body in pl:body['p'][1]+=delta
  data['sensitivity']['phone_mass'].append({'phone_g':m*1000,'pan_I_neutral':mass_matrix(z,0)[0,0],'tilt_I':mass_matrix(z,0)[1,1],'gravity_tilt_Nm':gravity(z,0)[1],'phone_cradle_static_bending_Nm':(m+.055)*G*.049})
 data['sensitivity']['servo_mass']=[{'servo_g':m*1000,'pan_mass_g':sum(x['m'] for x in architecture('A',servo_m=m))*1000,'neutral_pan_I':mass_matrix(architecture('A',servo_m=m),0)[0,0]} for m in [.050,.075,.100]]
 data['sensitivity']['angular_acceleration']=[{'alpha_deg_s2':al,'pan_inertia_torque_Nm':a['pan_I_range'][1]*np.deg2rad(al),'tilt_inertia_torque_Nm':a['tilt_I_range'][1]*np.deg2rad(al),'ideal_reversal_600deg_s_time_s':600/al} for al in [1000,2000,3000,5000,8000]]
 EI=1.5e9*(.020*.012**3-.016*.008**3)/12
 data['sensitivity']['arm_length']=[{'length_mm':l,'lateral_tip_deflection_mm_at_3N':3*(l/1000)**3/(3*EI)*1000,'tip_rotation_deg_at_3N':math.degrees(3*(l/1000)**2/(2*EI)),'end_moment_rotation_deg_at_0p15Nm':math.degrees(.15*(l/1000)/EI)} for l in [60,80,100,120]]
 data['sensitivity']['horn_radius']=[{'bolt_radius_mm':r,'each_bolt_tangential_force_N_at_0p15Nm':.15/(2*r/1000),'each_bolt_bending_couple_force_N_at_0p30Nm':.30/(2*r/1000)} for r in [8,12,16,20]]
 data['sensitivity']['cable']=[{'force_N':f,'lever_mm':l,'torque_Nm':f*l/1000} for f in [.05,.1,.25,.5,1,2] for l in [10,20,40,60]]
 data['compliance']={k:{'force_3N':support_compliance(k),'moment_0p15Nm':support_compliance(k,F=0,M=.15),'soft_quarter_force_3N':support_compliance(k,scale=.25)} for k in ['A','C1','C2','B']}
 data['pan_compliance']={k:pan_compliance(k) for k in ['A','C1','C2','C2P','B']}
 data['servo_support_screen']={'shaft_diameter_mm':5,'shaft_free_length_mm':12,'shaft_E_GPa':200,'theta_deg_under_0p30Nm':math.degrees(.3*.012/(200e9*math.pi*.005**4/64)),'nominal_bending_stress_MPa_under_0p30Nm':32*.3/(math.pi*.005**3)/1e6,'no_fatigue_pass':True}
 (ROOT/'data/results.json').write_text(json.dumps(data,indent=2)+'\n')
 for name,rows in data['sensitivity'].items():
  with (ROOT/f'data/{name}.csv').open('w') as f:
   w=csv.DictWriter(f,fieldnames=list(rows[0]));w.writeheader();w.writerows(rows)
 print('Saved',ROOT/'data/results.json')
if __name__=='__main__':main()

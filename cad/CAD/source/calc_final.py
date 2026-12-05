"""Engineering calculations from the final geometry. Every number carries a label:
MEASURED (user), PUBLISHED (datasheet/retailer), SLICER (PrusaSlicer estimate), CALCULATED (from geometry
+ labelled inputs), ESTIMATED (engineering assumption), ASSUMED (idealisation), UNKNOWN.

REV-B (audit D09/D10 and wording): torque available is derated with speed (linear motor line), the tilt stage is
treated as one rigid body about the tilt origin with the full Euler equation (coupled pan/tilt terms), each scenario
is screened against a 2x reserve, the passive/servo load split is labelled ideal statics, the journal deflection
no longer credits a bonded steel core, and the clamp anti-rotation shim is evaluated as a positive stop."""
from pathlib import Path
import json,math,itertools
import numpy as np, trimesh
R=Path(__file__).resolve().parents[2]
M=json.loads((R/'ASSEMBLY/assembly_manifest.json').read_text());P=json.loads((R/'CAD/source/parameters.json').read_text())
S=json.loads((R/'VALIDATION/slicer_results.json').read_text())['parts']
V=json.loads((R/'VALIDATION/validation_results.json').read_text())
T=P['tilt_axis_z'];PO=np.array(M['pan_origin'],float);TO=np.array(M['tilt_origin'],float);g=9.81
E_EFF,G_EFF=1400.0,500.0   # MPa, printed PETG effective (ESTIMATED)
MG996R={'stall_Nm_4v8':0.92,'stall_Nm_6v':1.08,'no_load_s_per_60_4v8':0.19,'no_load_s_per_60_6v':0.15,'deadband_us':[1,5],'travel_deg_total':159,
 'status':'PUBLISHED: 9.4 / 11 kgf·cm stall; TowerPro lists 0.17 and 0.19 s/60° at 4.8 V (the slower is used) and 0.15 s/60° at 6 V; deadband 1 µs (TowerPro) or 5 µs (retailers); 159° total travel (TowerPro reply). None measured on these units.'}
W_NL=60/MG996R['no_load_s_per_60_4v8']            # deg/s, 4.8 V worst case
def tau_avail(w_dps):return MG996R['stall_Nm_4v8']*max(0.0,1-w_dps/W_NL)     # linear torque-speed line (ESTIMATED model)
rows=[]
for r in M['parts']:
 m=trimesh.load_mesh(R/r['stl']);m.apply_transform(r['matrix_mm'])
 if r['printed']:mass=S[r['id']]['filament_g']-S[r['id']].get('support_g',0.0);lab='SLICER (support removed)'
 else:
  mass=r['mass_estimate_g'];lab={'R_phone':'PUBLISHED','R_pan_servo':'PUBLISHED','R_tilt_servo':'PUBLISHED','R_clamp_keepout':'ESTIMATED','R_clamp_lug':'ESTIMATED'}.get(r['id'],'ESTIMATED' if r['role']!='fastener' else 'CALCULATED')
 if mass<=0 or r['role']=='cable':continue
 mm=m.copy();mm.apply_scale(0.001)                      # metres: inertia in kg·m²
 if mm.is_watertight and mm.volume>0:
  mm.density=(mass/1000)/mm.volume;com=mm.center_mass*1000;I=np.array(mm.moment_inertia)
 else:com=m.centroid;I=np.zeros((3,3))
 rows.append({'id':r['id'],'stage':r['stage'],'mass_g':mass,'mass_label':lab,'com_mm':com.tolist(),'I_kgm2':I.tolist(),'mass_kg':mass/1000})
def group(stages):return [r for r in rows if r['stage'] in stages]
def props(rs,tilt=0.0):
 """mass, CoM, inertia tensor about the tilt origin (kg·m²), Izz about the pan axis."""
 Rx=trimesh.transformations.rotation_matrix(math.radians(tilt),(1,0,0),TO)[:3,:]
 mt=sum(r['mass_kg'] for r in rs);com=np.zeros(3);IT=np.zeros((3,3));Iz=0
 for r in rs:
  c=np.array(r['com_mm']);I=np.array(r['I_kgm2'])
  if r['stage']=='tilt':c=(Rx@np.append(c,1));Rm=Rx[:3,:3];I=Rm@I@Rm.T
  com+=r['mass_kg']*c;d=(c-TO)/1000
  IT+=I+r['mass_kg']*(np.dot(d,d)*np.eye(3)-np.outer(d,d))          # parallel axis, full tensor
  e=(c-PO)/1000;Iz+=I[2,2]+r['mass_kg']*(e[0]**2+e[1]**2)
 return mt,com/mt,IT,Iz
tilt_rs=group(['tilt']);pan_only=group(['pan']);pan_rs=group(['pan','tilt'])
mt,ct,IT0,_=props(tilt_rs);Ixt=IT0[0,0]
tq=[]
for a in np.linspace(-70,70,141):
 m_,c_,_,_=props(tilt_rs,a);tq.append((a,m_*g*(c_[1]-TO[1])/1000))
tmax=max(abs(t) for _,t in tq)
mp_,cp_,_,_=props(pan_rs)
Iz_range=[props(pan_rs,a)[3] for a in np.linspace(-70,70,29)]
_,_,_,Iz_pan_only=props(pan_only)
# ---- payload split: IDEAL STATICS (rigid supports, zero clearance) - an idealisation, not a measured share ----
x_servo=-51.0;x_bush=80.5
W=mt*g;Rp=W*(ct[0]-x_servo)/(x_bush-x_servo);Rs=W-Rp
# ---- dynamics: speed-derated torque, coupled Euler terms, 2x reserve ----
fr_pad=0.2*mp_*g*0.048               # pad friction mu 0.2 (ESTIMATED) at r 48 mm
scen=[]
for w_dps,a_dps2 in [(60,300),(90,600),(120,1000)]:
 w,a=math.radians(w_dps),math.radians(a_dps2)
 for Jr in [0,2.5e-5,2e-4]:
  tx=0;tz=0
  for ang in np.linspace(-70,70,15):
   _,_,IT,_=props(tilt_rs,ang)
   for sw,sa,pw,pa in itertools.product((1,-1),repeat=4):   # both axes at the scenario speed and acceleration, every sign combination
    om=np.array([sw*w,0,pw*w]);al=np.array([sa*a,0,pa*a]);tau=IT@al+np.cross(om,IT@om)
    tx=max(tx,abs(tau[0]));tz=max(tz,abs(tau[2]))
  tilt=tx+Jr*a+tmax+0.02                                    # +0.02 N·m cable/bushing drag allowance (ESTIMATED)
  pan=tz+Iz_pan_only*a+Jr*a+fr_pad+0.03
  av=tau_avail(w_dps)
  scen.append({'speed_deg_s':w_dps,'accel_deg_s2':a_dps2,'reflected_rotor_inertia_kgm2_UNKNOWN_scenario':Jr,'tilt_demand_Nm':round(tilt,4),'pan_demand_Nm':round(pan,4),
   'available_at_speed_4v8_Nm':round(av,3),'tilt_margin':round(av/tilt,2),'pan_margin':round(av/pan,2),'meets_2x_reserve':bool(av/tilt>=2 and av/pan>=2)})
# ---- deflections ----
t_w=2.25;b,h=16-t_w,20-t_w;J_beam=4*(b*h)**2*t_w/(2*(b+h))           # closed thin-wall approx (5 walls)
L_beam=104.0;work=max(s['tilt_demand_Nm'] for s in scen)*1000
tw_typ=math.degrees(work*L_beam/(G_EFF*J_beam));tw_stall=math.degrees(MG996R['stall_Nm_6v']*1000*L_beam/(G_EFF*J_beam))
payload=[r for r in tilt_rs if r['id'] in ('R_phone','R_clamp_keepout','R_clamp_lug','R_usb_plug','R_screen')]
mpay=sum(r['mass_kg'] for r in payload);cpay=sum(r['mass_kg']*np.array(r['com_mm']) for r in payload)/mpay
arm=abs(cpay[0]-M['clamp']['hole_xyz'][0])/1000;Mh=mpay*g*arm*1000
I_hanger=36*10**3/12;theta_h=math.degrees(Mh*16/(E_EFF*I_hanger))
Ip=math.pi*(8**4-3.4**4)/64;Ic=math.pi*3**4/64                       # REV-B: journal and core NOT bonded -> printed journal alone carries the bending
d_stub=Rp*10**3/(3*E_EFF*Ip);d_core_alone=Rp*10**3/(3*200000*Ic)
# ---- clamp lug joint: friction (ESTIMATED) + positive anti-rotation stop (REV-B) ----
C=M['clamp'];lug_pre=300.0;mu=0.3;cap=2*mu*lug_pre*0.006
yaw_grav=mpay*g*arm*math.sin(math.radians(60))
a_pan=math.radians(1000);r_pay=math.hypot(cpay[0]-PO[0],cpay[1]-PO[1])/1000
yaw_dyn=mpay*a_pan*r_pay*arm                                            # tangential inertia of the payload at the worst pan acceleration, about the bolt
yaw=yaw_grav+yaw_dyn
yb=C['phone_back_y'];yh=C['hole_xyz'][1];JD=P['clamp_jaw_depth_in_front_of_phone_back_PHOTO_ESTIMATED'];RD=P['clamp_rod_depth_behind_phone_ESTIMATED']
arms=[]
for dl in C['hole_offset_range']+[C['hole_offset_behind_phone_back']]:   # jaw face extent relative to the hole for the photo range of the hole offset
 yb_=yh-dl;arms.append((dl,round(yh-(yb_-JD),1),round((yb_+RD)-yh,1)))
amin=min(min(f,bk) for _,f,bk in arms)
out={'labels':'MEASURED / PUBLISHED / SLICER / CALCULATED / ESTIMATED / ASSUMED / UNKNOWN','inputs':{'MG996R':MG996R,'torque_speed_model':'linear: T = T_stall (1 - w / w_no_load), 4.8 V, ESTIMATED',
  'phone':'Realme P3 5G 194 g PUBLISHED','clamp_mass_g':'35 ESTIMATED (not weighed)',
  'printed_mass':'SLICER filament per part minus the slicer support estimate (skirt < 1 g not removed); cables excluded','E_eff_MPa':'1400 ESTIMATED','G_eff_MPa':'500 ESTIMATED','pad_mu':'0.2 ESTIMATED','reflected_rotor_inertia':'UNKNOWN (scenarios)'},
 'printed_total_g_SLICER':round(sum(S[r['id']]['filament_g'] for r in M['parts'] if r['printed']),1),
 'tilt_stage':{'mass_g_CALCULATED':round(mt*1000,1),'com_rel_tilt_axis_mm_CALCULATED':[round(v,2) for v in (ct-TO)],'I_about_tilt_axis_kgm2_CALCULATED':Ixt,
  'inertia_tensor_about_tilt_origin_kgm2':IT0.tolist(),
  'max_static_gravity_torque_Nm_CALCULATED':round(tmax,4),'payload_split_IDEAL_STATICS_ASSUMED':{'passive_bushing_N':round(Rp,3),'servo_output_N':round(Rs,3),'passive_share_pct':round(100*Rp/W,1),'support_x_mm':[x_servo,x_bush],
   'note':'rigid supports and zero running clearance assumed; the 0.2 mm radial bushing clearance, upright compliance and servo output play change the real share - NOT MEASURED'}},
 'pan_stage':{'mass_g_CALCULATED':round(mp_*1000,1),'com_offset_from_pan_axis_mm_CALCULATED':round(float(np.hypot(*(cp_-PO)[:2])),2),'I_about_pan_axis_kgm2_range_CALCULATED':[min(Iz_range),max(Iz_range)],
  'pad_friction_Nm_CALCULATED_mu0.2':round(fr_pad,4),'static_pan_torque_Nm':'friction + cable drag only (vertical axis)'},
 'dynamic_scenarios_CALCULATED':scen,'dynamic_screen':{'required_reserve':2.0,'scenarios_meeting_2x':sum(s['meets_2x_reserve'] for s in scen),'scenarios':len(scen),
  'fastest_scenario_meeting_2x_with_largest_rotor_inertia':max([s['speed_deg_s'] for s in scen if s['meets_2x_reserve'] and s['reflected_rotor_inertia_kgm2_UNKNOWN_scenario']==2e-4] or [None])},
 'deflections_CALCULATED':{'carrier_beam_twist_deg_at_worst_scenario':round(tw_typ,3),'carrier_beam_twist_deg_at_servo_stall_6V':round(tw_stall,2),
  'clamp_adapter_hanger_rotation_deg_static':round(theta_h,3),'payload_moment_about_lug_Nm':round(Mh/1000,4),
  'trunnion_journal_tip_deflection_mm_printed_only':round(d_stub,5),'core_alone_tip_deflection_mm':round(d_core_alone,5),
  'passive_journal_bending_stress_MPa':round(Rp*10/(Ip/4),3)},
 'clamp_lug_joint':{'friction_ESTIMATED':{'m4_preload_N_assumed':lug_pre,'mu':mu,'slip_moment_capacity_Nm':round(cap,3)},
  'yaw_torque_about_bolt_Nm_CALCULATED':{'gravity_at_60deg_tilt':round(yaw_grav,4),'pan_accel_1000dps2':round(yaw_dyn,4),'total':round(yaw,4)},
  'friction_margin':round(cap/yaw,1),
  'positive_stop_REV_B':{'what':'anti-rotation shim 12 on the hanger face; the fixed-jaw outer face bears on it on both sides of the hole',
   'jaw_face_arms_front_back_mm_PHOTO_ESTIMATED':[{'hole_offset':d,'front_arm':f,'back_arm':bk} for d,f,bk in arms],
   'min_arm_mm':amin,'stop_force_at_min_arm_N':round(yaw/(amin/1000),1)}},
 'hard_stops_from_validation':V['E_hard_stops'],
 'expected_performance_ESTIMATED':{'slew_deg_s':f"no-load {round(60/MG996R['no_load_s_per_60_6v'])} °/s at 6 V, {round(W_NL)} °/s at 4.8 V (PUBLISHED); loaded speed lower - measure",
  'resolution_deg':'about 0.1-0.5 (1-5 µs deadband PUBLISHED, ~0.1 °/µs) - measure',
  'backlash_deg':'about 1 (third-party measurement, UNVERIFIED on these units)',
  'repeatability_deg':'about +/-1 combined ESTIMATE; laser spot at 3 m about +/-50 mm',
  'position_feedback':'closed loop inside each servo (internal potentiometer); no position is returned to the ESP32 over the 3-wire command interface'}}
(R/'VALIDATION/calculations.json').write_text(json.dumps(out,indent=1))
print(json.dumps({k:v for k,v in out.items() if k not in ('dynamic_scenarios_CALCULATED','inputs')},indent=1,default=str))
for s_ in scen:print(s_)

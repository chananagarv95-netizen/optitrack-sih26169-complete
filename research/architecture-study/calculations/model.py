"""Auditable concept estimates. No manufacturing geometry or claimed hardware performance."""
from pathlib import Path
import json,math
import numpy as np

ROOT=Path(__file__).resolve().parents[1]
assert ROOT.parent==Path('/Users/garvchanana/SIH-Optical-Tracking-Phase1')
PHONE_M=.220; H=.160; W=.078; T=.009; SERVO_M=.075
IP=PHONE_M*(W*W+T*T)/12;IT=PHONE_M*(H*H+T*T)/12;IL=PHONE_M*(H*H+W*W)/12
ALPHA=math.radians(3000);OMEGA=math.radians(300)
COMMON={'servos':2,'metal_horns':2,'gears_external':0,'encoders_required':0,'esp32_boards':1,'regulated_servo_power_channel':1,'logic_power_channel':1,'power_distribution_assembly':1,'usb_video_cable':1,'controller_command_link':1,'ballast_kg':.600,'feet':4,'phone_pads':2}
CONCEPTS=[
 dict(key='A',folder='A-Darkhorse',name='Close-coupled direct-servo head',tag='DARKHORSE',base=[170,155],height=245,pivot=157,body_width=190,rotary_bearings=0,spherical_bearings=0,shafts=0,couplings=0,belts=0,pulleys=0,links=0,collars=0,prints=7,bolts=24,nuts=12,washers=16,printed=.190,moving_print=.085,moving_metal=.032,total_metal=.102,tilt_extra=.055,servo_r=.067,print_r=.050,metal_r=.045,tilt_r=.052,assembly='1.5–2.5 h',nonservo=[1400,2400]),
 dict(key='B',folder='B-Supported-Fork',name='Four-bearing bridge trunnion',tag='SUPPORTED FORK',base=[185,170],height=275,pivot=187,body_width=220,rotary_bearings=4,spherical_bearings=0,shafts=3,couplings=2,belts=0,pulleys=0,links=0,collars=4,prints=11,bolts=40,nuts=20,washers=24,printed=.240,moving_print=.110,moving_metal=.085,total_metal=.170,tilt_extra=.060,servo_r=.090,print_r=.055,metal_r=.050,tilt_r=.052,assembly='3–5 h',nonservo=[2400,4100]),
 dict(key='C',folder='C-Hybrid',name='One-idler direct-drive bridge',tag='HYBRID',base=[175,160],height=250,pivot=162,body_width=190,rotary_bearings=1,spherical_bearings=0,shafts=1,couplings=0,belts=0,pulleys=0,links=0,collars=1,prints=8,bolts=30,nuts=16,washers=20,printed=.205,moving_print=.090,moving_metal=.045,total_metal=.120,tilt_extra=.055,servo_r=.067,print_r=.052,metal_r=.047,tilt_r=.052,assembly='2–3.5 h',nonservo=[1650,2850]),
 dict(key='D',folder='D-High-Speed',name='Landscape elevation blade with inboard drive',tag='COMPACT HIGH-SPEED',base=[220,170],height=210,pivot=162,body_width=230,rotary_bearings=6,spherical_bearings=0,shafts=4,couplings=2,belts=1,pulleys=2,links=0,collars=5,prints=12,bolts=46,nuts=24,washers=28,printed=.220,moving_print=.080,moving_metal=.060,total_metal=.170,tilt_extra=.040,servo_r=.035,print_r=.065,metal_r=.070,tilt_r=.055,assembly='4–6 h',nonservo=[2900,4800]),
 dict(key='E',folder='E-Novel',name='Twin-base-actuator parallel pointing head',tag='NOVEL',base=[220,200],height=275,pivot=187,body_width=240,rotary_bearings=4,spherical_bearings=4,shafts=3,couplings=0,belts=0,pulleys=0,links=2,collars=4,prints=13,bolts=48,nuts=28,washers=30,printed=.270,moving_print=.080,moving_metal=.090,total_metal=.230,tilt_extra=.060,servo_r=0,print_r=.045,metal_r=.050,tilt_r=.055,assembly='5–8 h + kinematic calibration',nonservo=[3400,5800])]

for c in CONCEPTS:
 c.update(COMMON);c['bearings_total']=c['rotary_bearings']+c['spherical_bearings']
 c['pan_motor_mass']=0 if c['key']=='E' else SERVO_M
 c['pan_mass']=PHONE_M+c['pan_motor_mass']+c['moving_print']+c['moving_metal']
 c['tilt_mass']=PHONE_M+c['tilt_extra']
 c['orientation']='landscape' if c['key']=='D' else 'portrait'
 c['phone_width_mm']=160 if c['key']=='D' else 78
 c['phone_height_mm']=78 if c['key']=='D' else 160
 c['phone_pan_I']=IT if c['key']=='D' else IP
 c['phone_tilt_I']=IP if c['key']=='D' else IT
 c['pan_I']=c['phone_pan_I']+PHONE_M*.008**2+c['pan_motor_mass']*c['servo_r']**2+(0 if c['key']=='E' else .000015)+c['moving_print']*c['print_r']**2+c['moving_metal']*c['metal_r']**2
 c['pan_I_high']=c['pan_I']+(IL-c['phone_pan_I'])+c['tilt_extra']*c['tilt_r']**2
 c['tilt_I']=c['phone_tilt_I']+c['tilt_extra']*c['tilt_r']**2+c['tilt_mass']*.003**2
 c['pan_joint_demand']=c['pan_I_high']*ALPHA+.040
 c['tilt_joint_demand']=c['tilt_I']*ALPHA+c['tilt_mass']*9.81*.003+.025
 c['mechanical_without_phone']=c['printed']+c['total_metal']+2*SERVO_M+.600
 c['mechanical_with_phone']=c['mechanical_without_phone']+PHONE_M
 c['fastener_pieces']=c['bolts']+c['nuts']+c['washers']
 c['mechanical_budget']=[6000+c['nonservo'][0],14000+c['nonservo'][1]]

# E: two fixed actuators move a passive serial Z-X support through two rigid links.
# Coordinates relative to axis intersection O, metres. Servo horn axes are X.
P=np.array([[-.055,.045,.010],[.055,.045,.010]])
B=np.array([[-.085,.065,-.100],[.085,.065,-.100]])
RADIUS=.035; U=np.array([0.,-1.,0.]); V=np.array([0.,0.,1.])
LENGTHS=np.linalg.norm(P-(B+RADIUS*U),axis=1)
def rotation(q):
 a,b=q;ca,sa=np.cos(a),np.sin(a);cb,sb=np.cos(b),np.sin(b)
 return np.array([[ca,-sa,0],[sa,ca,0],[0,0,1]])@np.array([[1,0,0],[0,cb,-sb],[0,sb,cb]])
def ik(q):
 points=P@rotation(q).T;angles=[]
 for i in range(2):
  d=points[i]-B[i];aa=d@U;bb=d@V;cc=(d@d+RADIUS**2-LENGTHS[i]**2)/(2*RADIUS);amp=np.hypot(aa,bb)
  if abs(cc)>amp:return None
  g=np.arctan2(bb,aa);e=np.arccos(cc/amp)
  candidates=[np.arctan2(np.sin(t),np.cos(t)) for t in [g+e,g-e]]
  angles.append(min(candidates,key=abs))
 return np.array(angles)
def jacobian(q):
 h=1e-5
 return np.column_stack([(ik(np.array(q)+np.eye(2)[i]*h)-ik(np.array(q)-np.eye(2)[i]*h))/(2*h) for i in range(2)])
def rod_jacobian(q,beta):
 h=1e-5;points=P@rotation(q).T
 tips=B+RADIUS*(np.cos(beta)[:,None]*U+np.sin(beta)[:,None]*V)
 n=(points-tips)/LENGTHS[:,None]
 return np.column_stack([np.sum(n*((P@rotation(np.array(q)+np.eye(2)[i]*h).T-P@rotation(np.array(q)-np.eye(2)[i]*h).T)/(2*h)),axis=1) for i in range(2)])
def evaluate_parallel():
 stats={'samples':0,'unreachable':0,'max_condition':0,'min_singular_value':100,'max_abs_actuator_deg':0,'max_norm_J':0,'max_rod_force_N_for_joint_torque_0p10_each':0,'max_servo_torque_Nm_for_joint_torque_0p10_each':0,'max_closure_error_m':0,'base_rod_end_misalignment_deg':0,'payload_rod_end_misalignment_deg':0,'max_actuator_speed_deg_s_if_both_output_axes_300':0}
 angles=[];ranges=[]
 for pan in range(-20,21):
  for tilt in range(-20,21):
   q=np.radians([pan,tilt]);beta=ik(q);stats['samples']+=1
   if beta is None:stats['unreachable']+=1;continue
   J=jacobian(q);s=np.linalg.svd(J)[1];G=rod_jacobian(q,beta)
   points=P@rotation(q).T;tips=B+RADIUS*(np.cos(beta)[:,None]*U+np.sin(beta)[:,None]*V)
   normals=(points-tips)/LENGTHS[:,None]
   stats['base_rod_end_misalignment_deg']=max(stats['base_rod_end_misalignment_deg'],float(np.degrees(np.arcsin(np.max(np.abs(normals[:,0]))))))
   stats['payload_rod_end_misalignment_deg']=max(stats['payload_rod_end_misalignment_deg'],float(np.degrees(np.arcsin(np.max(np.abs(normals@rotation(q)[:,0]))))))
   stats['max_actuator_speed_deg_s_if_both_output_axes_300']=max(stats['max_actuator_speed_deg_s_if_both_output_axes_300'],float(np.max(np.sum(np.abs(J),axis=1)))*300)
   stats['max_closure_error_m']=max(stats['max_closure_error_m'],float(np.max(np.abs(np.linalg.norm(points-tips,axis=1)-LENGTHS))))
   stats['max_condition']=max(stats['max_condition'],float(np.linalg.cond(J)));stats['min_singular_value']=min(stats['min_singular_value'],float(s[-1]));stats['max_norm_J']=max(stats['max_norm_J'],float(s[0]))
   stats['max_abs_actuator_deg']=max(stats['max_abs_actuator_deg'],float(np.max(np.abs(np.degrees(beta)))))
   for signs in [[1,1],[1,-1],[-1,1],[-1,-1]]:
    tq=.10*np.array(signs);forces=np.linalg.solve(G.T,tq);torques=np.linalg.solve(J.T,tq)
    stats['max_rod_force_N_for_joint_torque_0p10_each']=max(stats['max_rod_force_N_for_joint_torque_0p10_each'],float(np.max(np.abs(forces))))
    stats['max_servo_torque_Nm_for_joint_torque_0p10_each']=max(stats['max_servo_torque_Nm_for_joint_torque_0p10_each'],float(np.max(np.abs(torques))))
   angles.append(np.degrees(beta).tolist());ranges.append([pan,tilt])
 branch_grid=np.array(angles).reshape(41,41,2)
 maxstep=max(float(np.max(np.abs(np.diff(branch_grid,axis=0)))),float(np.max(np.abs(np.diff(branch_grid,axis=1)))))
 stats.update(max_adjacent_grid_actuator_step_deg=maxstep,neutral_J=jacobian([0,0]).tolist(),attachment_points_m=P.tolist(),fixed_servo_axes_m=B.tolist(),horn_radius_m=RADIUS,rod_lengths_m=LENGTHS.tolist(),grid_deg=[-20,20,1],min_beta_deg=float(np.min(angles)),max_beta_deg=float(np.max(angles)),limitations='Discrete position/first-order kinematics and geometric joint-misalignment demand only. No collision, actual rod-end articulation rating, dynamics, compliance, continuous branch certification or hardware qualification. Speed and acceleration require J and dJ/dt.')
 return stats
def main():
 e=evaluate_parallel()
 dark={'phone_plus_cradle_kg':.275,'horn_to_com_axial_span_m':.046,'static_radial_N':.275*9.81,'static_bending_Nm':.275*9.81*.046,'chosen_3g_radial_N':3*.275*9.81,'chosen_3g_bending_Nm':3*.275*9.81*.046,'combined_axis_screen_Nm':.45,'static_tilt_torque_Nm':.275*9.81*.003,'axis_inertial_torque_Nm':CONCEPTS[0]['tilt_I']*ALPHA,'pan_static_axial_N':CONCEPTS[0]['pan_mass']*9.81,'pan_3g_axial_N':3*CONCEPTS[0]['pan_mass']*9.81,'bearing_spacing_example_m':.012,'upper_reaction_static_N':.275*9.81*(1+.046/.012),'lower_reaction_static_N':-.275*9.81*.046/.012}
 results={'status':'Preliminary comparison estimates, not final mechanical design or measured performance','assumptions':{'phone_kg':PHONE_M,'phone_HWT_m':[H,W,T],'servo_kg':SERVO_M,'alpha_rad_s2':ALPHA,'omega_rad_s':OMEGA,'friction_cable_allowance_pan_Nm':.04,'friction_cable_allowance_tilt_Nm':.025,'residual_tilt_imbalance_m':.003,'phone_pan_offset_allowance_m':.008,'inertia_uncertainty_fraction':.30,'mass_uncertainty_fraction':.25,'price_basis':'Phase 1A provisional allowances retained; no new vendor quote or chosen actuator'},'concepts':CONCEPTS,'darkhorse':dark,'parallel_E':e}
 (ROOT/'calculations/estimates.json').write_text(json.dumps(results,indent=2)+'\n')
 print(json.dumps({'darkhorse':dark,'parallel_E':e,'concepts':[{'key':c['key'],'pan_g':c['pan_mass']*1000,'Ipan_milli':c['pan_I']*1000,'Ipan_high_milli':c['pan_I_high']*1000,'Itilt_milli':c['tilt_I']*1000,'torque_pan_tilt':[c['pan_joint_demand'],c['tilt_joint_demand']]} for c in CONCEPTS]},indent=2))
if __name__=='__main__':main()

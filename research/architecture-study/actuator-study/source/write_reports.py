from pathlib import Path
import json, math, numpy as np
P=Path(__file__).resolve().parents[1]
D=json.loads((P/'data/analysis.json').read_text());BASE=D['baseline']
NOTICE='**PRELIMINARY ENGINEERING ESTIMATE — 27 September 2026.** Analytical loads and packaging hypotheses, not measured performance or fabrication dimensions. No hardware is selected.\n\n'
def f(x,n=4):return f'{x:.{n}f}'
def table(headers,rows):
 def cell(x):return str(x).replace('|','\\|')
 return '| '+' | '.join(map(cell,headers))+' |\n| '+' | '.join(['---']*len(headers))+' |\n'+''.join('| '+' | '.join(map(cell,r))+' |\n' for r in rows)+'\n'
def put(name,s): (P/name).write_text(s)
def link(name):return f'[{name}]({name})'

s='# Actuator requirements\n\n'+NOTICE
s+='The required drive torque is modest compared with many advertised stall torques. The unresolved requirements are **loaded speed, repeated reversals, output support stiffness and thermal duty**. Pan carries the complete moving head; tilt carries the phone/cradle assembly. They need separate qualification even if the same model is ultimately used.\n\n'
s+='## Common inputs and status\n\n'
s+=table(['Input','Value / status'],[
 ['Motion target','300°/s = 5.236 rad/s; 3000°/s² = 52.360 rad/s² on EACH axis; user target'],
 ['Travel','Pan ±120°, tilt ±60°; ASSUMED, inherited from Phase 2B'],
 ['Payload','Phone 220 g, 78 × 9 × 160 mm; cradle 55 g; all ASSUMED'],
 ['Payload balance','Phone centre (0,5.5,0) mm; phone + cradle COM (0,3,0) mm; ASSUMED'],
 ['Axes','Tilt X through O; camera looks +Y; pan Z through X = −18.5 mm; deck Z = −112 mm; ASSUMED'],
 ['Optics / USB','Camera (26,10,67) mm; USB port (0,5.5,−80) mm; plug end Z = −95 mm; ASSUMED'],
 ['Common actuator baseline','75 g moving tilt actuator; stationary pan actuator excluded from moving mass; 38 × 20 × 40 mm oriented envelope; ASSUMED'],
 ['Extra moving cable mass','4 g tilt lead + 4 g pan service-loop allocation; ASSUMED'],
 ['Cable torque reserve','0.030 N·m pan; 0.020 N·m tilt; ASSUMED adverse direction, not a cable measurement'],
 ['Friction pan / tilt','A 0.010 / 0.005; C1 0.011 / 0.006; B 0.015 / 0.008 N·m; ASSUMED'],
 ['Reflected motor/gear inertia','25 × 10⁻⁶ kg·m² per axis, ASSUMED; actual values unknown'],
 ['Drive margin','2 × total operational torque demand, including cable and friction; separate 2 × structural-load screen'],
 ['Model','Distributed boxes/cylinders, parallel-axis theorem, coupled rigid-body dynamics; detailed body list in data/analysis.json and preserved Phase 2B model']])
s+='Pan is assumed vertical on a stationary base. Base tilt, impact, dropped phone, cable snag, hard-stop collision and rotor gyroscopic effects are outside this envelope. The margin is an engineering reserve, not a fatigue or impact certification.\n\n'
s+='## Equations and interpretation\n\n'
s+='For coordinates q = [pan, tilt], use **τ = M(q) q̈ + C(q,q̇) + g(q) + τfriction + τcable**. Box centroid inertia about X is m(Y²+Z²)/12; translate it with I = ICOM + m d². The moving phone is not treated as a point mass.\n\n'
s+='For tilt angle θ, Cpan = M′ₚₚ ωpan ωtilt + M′ₚₜ ωtilt²; Ctilt = −½ M′ₚₚ ωpan². Gravity is gpan = 0, gtilt = Σ mi g [Rₓ(θ) ri]Y, using the rotated position of each tilt-stage body. Thus a balanced tilt axis can have small drive gravity torque while its output still carries substantial cantilever bending.\n\n'
s+='The table scans θ = −60…60° in 2° steps, each velocity at −300/0/+300°/s and each acceleration at ±3000°/s². Values are **component envelopes**, not a single trajectory. “Raw peak” is the minimum capacity screen for this assumed envelope, before reserve; it is not a proven mathematical minimum over every feasible motion. Margined torque must be available at the demanded speed, including close to 300°/s. Source code records the maximizing states.\n\n'
rows=[]
for k,a in BASE.items():
 for j,axis in enumerate(['PAN','TILT']):
  rows.append([k,axis,f(a['max_I'][j]*1e3,4),f(a['accel'][j]),f(a['coupling'][j]),f(a['dynamic'][j]),f(a['gravity'][j]),f(a['peak'][j]),f(2*a['peak'][j])])
s+=table(['Concept','Axis','Max I (10⁻³ kg·m²)','Acceleration Mα (N·m)','Velocity coupling (N·m)','Peak dynamic Mα+C (N·m)','Gravity max (N·m)','Raw total peak (N·m)','Required with 2× margin (N·m)'],rows)
s+='The individual maxima cannot simply be added: their signs and maximizing poses differ. Raw total peak includes gravity, friction and USB reserve. The diagonal-only Iα values are slightly smaller than the tabulated acceleration demand because the latter includes cross-axis acceleration. A and C1 retain essentially the same tilt inertia; their pan inertia differs.\n\n'
s+='## Continuous operation is a duty specification\n\n'
s+='Velocity and acceleration limits alone do not define continuous torque. To make the requirement reviewable, define a repeating cycle, with t in seconds: **qpan = 30° sin(10t), qtilt = 30° cos(10t)**. Period = 0.628 s; each axis reaches 300°/s and 3000°/s². This is a new full-target duty case; the earlier Phase 2B cycle used only 20° tilt amplitude.\n\n'
s+='A conservative mechanical proxy is τRMS = √mean[(|Mα+C+g| + friction + cable)²]. The continuous test requirement is 2τRMS at this motion and the specified ambient/cooling. It is **not** a motor winding thermal model: no-load current, gear losses, current limiting, regeneration and servo control losses must be measured.\n\n'
rows=[]
for k,a in BASE.items():
 for j,axis in enumerate(['PAN','TILT']):rows.append([k,axis,f(a['hold'][j]),f(2*a['hold'][j]),f(a['full_rms'][j]),f(2*a['full_rms'][j]),f(2*a['peak'][j])])
s+=table(['Concept','Axis','Hold raw (N·m)','Hold with 2×','Full-cycle RMS raw','Continuous cycle qualification, 2× RMS','Conservative all-envelope continuous torque bound'],rows)
s+='Hold includes the adverse static cable torque; no friction assistance is credited. The last column is a deliberately stronger alternative if arbitrary tracking duty must be allowed indefinitely. Even that torque bound is not a complete thermal specification at speed. An intermittent duty fraction D can be screened with τRMS,mix = √[D τRMS,active² + (1−D) τhold²], then apply the 2× margin. Do not silently replace this with “20% of stall is continuous.”\n\n'
s+='## Reversal and control requirements\n\n'
s+='At the target acceleration, 0→300°/s takes 0.100 s and 15°; +300→−300°/s takes at least 0.200 s. During reversal the head travels another 15° before stopping. Schedule deceleration inside the travel limits. Acceleration changes sign; reversal torque is not automatically 2Iα. The **torque step** from +α to −α is 2Mα, before friction reversal; an instantaneous velocity flip would demand unbounded acceleration and is excluded. A finite jerk ramp must be added and tested for settling.\n\n'
s+=table(['Concept','Pan inertial torque step 2|Mα| (N·m)','Tilt inertial torque step (N·m)','Pan moving mass (g)','Tilt moving mass (g)'],[[k,f(2*a['accel'][0]),f(2*a['accel'][1]),f(a['mass_kg']*1000,0),f(a['tilt_mass_kg']*1000,0)] for k,a in BASE.items()])
s+='Use synchronized pan/tilt commands and timestamped feedback; start with an ASSUMED 100 Hz command/measurement target. A bus baud rate, PWM refresh rate or 12-bit encoder resolution does not establish servo bandwidth, backlash or end-to-end camera latency. At 300°/s, 10 ms of uncompensated delay is 3°; the future prediction loop must budget camera exposure, detection, transport and actuator lag.\n\n'
s+='Retain a provisional mechanical goal of <0.15° elastic error at 0.1 N·m, requiring assembled rotational stiffness >38.2 N·m/rad. Backlash needs a separate optical-error allocation; published 0.25° or 0.5° gear play already exceeds 0.15° and cannot be cancelled by merely adding the C1 idler. Phase 2B’s assumed drive spring predicted approximately 16–23 Hz modes; these are test hypotheses, not measured bandwidth. Measure ring-down and frequency response before choosing control gains.\n\n'
s+='## Unknown actuator inertia sensitivity\n\n'
s+=table(['Assumed reflected I per axis (kg·m²)','Added acceleration torque relative to baseline (N·m)','Added 2× torque reserve requirement (N·m)'],[[f(v,6),f((v-.000025)*math.radians(3000)),f(2*(v-.000025)*math.radians(3000))] for v in [0,.000025,.0001,.0005]])
s+='These are scenarios, not measured servo inertias. Published whole-actuator CAD inertia is not the same as motor inertia reflected through the gearbox. Pan and tilt actuator rotor data or an acceleration identification test are still required.\n\n'
s+='## Real actuator packaging recalculation\n\n'
s+='Each row uses the same candidate in A and C1, identical phone/cradle/axes/cable assumptions, and the same unknown reflected inertia. Only the moving tilt servo envelope, mass and replaceable shoe change. A stationary pan servo contributes no moving case mass. XC430-W150 and XC430-T150BB have the same published 65 g envelope; their support arrangements differ. Waveshare’s 68 g listing may include accessories/package: it is used as a conservative **ASSUMED installed allocation**, not a verified bare-servo mass.\n\n'
rows=[]
for name,dd in D['candidates'].items():
 for k,a in dd.items():rows.append([name,k,f(a['mass_kg']*1000,0),f(a['servo_radius_mm'],1),f(a['max_I'][0]*1e3),f(2*a['peak'][0]),f(2*a['peak'][1]),f(2*a['full_rms'][0]),f(2*a['full_rms'][1])])
s+=table(['Tilt actuator envelope','Concept','Pan mass g','Servo centre radius mm','Max pan I ×10⁻³','Pan 2× peak N·m','Tilt 2× peak','Pan 2× cycle RMS','Tilt 2× cycle RMS'],rows)
s+='The 37/34/35 mm shaft-depth envelopes, 9/4/5 mm horn-to-case stacks, uniform-density case COMs and 10 g replaceable shoes are declared in '+link('ACTUATOR_INTERFACE.md')+'. Stack and bearing locations remain hypotheses. These results establish sizing requirements; they do not establish candidate acceleration capability.\n\n'
s+='For a known torque-speed curve, a conservative simultaneous-axis acceleration capacity is **αcap,j = [τavailable,j(ω)/2 − |Cj| − |gj| − frictionj − cablej] / Σk |Mjk|**. Until loaded curves, internal inertia and firmware limits are verified, report acceleration as “requires test”, not as a guaranteed number derived from stall torque.\n\n'
s+='Read '+link('SERVO_SHORTLIST.md')+' for hardware evidence, '+link('DARKHORSE_LOAD_ANALYSIS.md')+' and '+link('C1_LOAD_ANALYSIS.md')+' for structural loads. Reproduce with `python3 Phase2-Architecture/actuator-study/source/analyse.py` and then `python3 Phase2-Architecture/actuator-study/source/write_reports.py` from the project root.\n'
put('ACTUATOR_REQUIREMENTS.md',s)

s='# Darkhorse load analysis\n\n'+NOTICE
s+='**A remains the lowest-part-count mechanism, but a torque pass does not make its servo output a qualified structural bearing.** The principal tilt problem is overhung bending. The principal pan problem is combined thrust, overturning and control stiffness.\n\n'
s+='## Modeled geometry and load definitions\n\n'
s+='The preserved Phase 2B model has tilt horn plane X = −44 mm, first internal support X = −49 mm, assumed second support X = −61 mm, payload COM X = 0. Thus payload overhang from the first support is **49 mm**, while its perpendicular COM offset from the tilt axis is only **3 mm**. These distances serve different equations: gravity drive torque ≈0.275 × 9.81 × 0.003 = 0.00809 N·m; payload bending ≈0.275 × 9.81 × 0.049 = 0.13219 N·m.\n\n'
s+='Tilt actuator case centre = (−67,0,−10) mm; pan axis X = −18.5 mm gives a 48.5 mm case-centre pan radius. The tilt axis is 112 mm above the deck; the assumed pan first support is 9 mm below it. All are modeled assumptions, not inspected hardware measurements. Candidate-specific changes appear below.\n\n'
s+='Use F = Σmi(ai + g ez), Mabout S = Σ[(ri−S)×Fi + Ii αi + ωi×(Iiωi)]. Transport moments with MS = MO + (O−S)×F. **Drive torque** is Mx on tilt or Mz on pan. **Bending** is √(My²+Mz²) on tilt or √(Mx²+My²) on pan. Neither is the internal bearing reaction or the load in a printed cheek.\n\n'
s+='The tilt servo case and saddle load the pan output and printed frame. They do **not** hang from their own tilt output. The stationary pan servo case loads the base and contributes zero to its own output’s supported moving mass. Motor/gear drive reactions are already represented by the transmitted joint torque; do not add the case weight twice.\n\n'
s+='## Signed contributions at neutral, no cable drag\n\n'
rows=[]
for n,cases in D['decomposition'].items():
 a=cases['static'];rows.append([n,f(a['tilt_F'][2],3),f(a['tilt_M'][1],5),f(a['pan_F'][2],3),f(a['pan_M'][0],5),f(a['pan_M'][1],5)])
s+=table(['Source','Tilt radial Fz N','Tilt bending My N·m','Pan axial Fz N','Pan bending Mx N·m','Pan bending My N·m'],rows)
s+='Signs matter: the phone and tilt-servo case partly counterbalance pan bending. Sum the signed components before taking a norm. Total A static tilt bending = **0.13572 N·m**; pan bending = **0.01031 N·m**. The small neutral pan sum is not a reason to ignore dynamic overturning. USB mass is included above; cable tension/drag is a separate applied wrench.\n\n'
s+='## Acceleration and reversal contributions\n\n'
s+='The following are **increments above static** at neutral: both axes accelerate at +3000°/s² from rest, or both initially move at +300°/s while decelerating at −3000°/s². Vectors retain signs. Units N·m. Tilt lists (My,Mz); pan lists (Mx,My). These are illustrative simultaneous states; the full envelope is reported afterward.\n\n'
def vec(x):return '('+', '.join(f(q,5) for q in x)+')'
rows=[]
for n,cases in D['decomposition'].items():
 st=cases['static'];a=cases['positive_accel_at_zero'];r=cases['reversal_at_speed']
 rows.append([n,vec(np.array(a['tilt_M'])[1:]-np.array(st['tilt_M'])[1:]),vec(np.array(r['tilt_M'])[1:]-np.array(st['tilt_M'])[1:]),vec(np.array(a['pan_M'])[:2]-np.array(st['pan_M'])[:2]),vec(np.array(r['pan_M'])[:2]-np.array(st['pan_M'])[:2])])
s+=table(['Source','Tilt acceleration ΔM','Tilt reversal ΔM','Pan acceleration ΔM','Pan reversal ΔM'],rows)
s+='The 75 g tilt actuator contributes about 0.02114 N·m of pan bending about X during the acceleration example. Moving it lower in the frame can reduce this vertical-lever contribution without necessarily reducing pan polar inertia. A tilt idler does not remove that pan load.\n\n'
s+='## Cable force and output capability required\n\n'
s+='ASSUMED controlled cable bounds: force norm ≤0.5 N; tilt-axis drag ≤0.020 N·m; residual tilt rocking couple ≤0.020 N·m; pan drag ≤0.030 N·m; low pan-anchor rocking couple ≤0.010 N·m. The tilt cable adds at most 0.020 + 0.049×0.5 = **0.0445 N·m** bending at the baseline first support; pan adds 0.010 + 0.009×0.5 = **0.0145 N·m**. These are conservative separate wrench bounds, not one measured simultaneous cable state.\n\n'
rows=[]
a=BASE['A']
for axis,key in [('Tilt','shaft_with_cable'),('Pan','pan_shaft_with_cable')]:
 q=a[key];rows.append([axis,f(q[0],3),f(q[1],3),f(q[2]),f(2*q[0],3),f(2*q[1],3),f(2*q[2])])
s+=table(['Output','Operational radial N','Operational axial N','Operational bending N·m','2× radial capability N','2× axial capability N','2× bending capability N·m'],rows)
s+='The above requirements include gravity, acceleration, velocity coupling and cable bounds. Each column is a separate maximum, not a simultaneously applied rectangular load corner. The support must pass the combined time-varying wrench, powered stiffness and repeated reversal test. Refined simultaneous vector norms here are slightly smaller than Phase 2B’s conservative norm of separate component maxima; the old study is preserved.\n\n'
s+='For an actuator specified only at load distance ℓref, do not compare radial N alone. A useful screen is Fref ≥ max(Fr, Mb/ℓref), using the **same reference plane for both moment and lever**, followed by manufacturer confirmation of the actual overhang and combined duty. At 10 mm from the modeled FIRST SUPPORT, A’s 2× moment corresponds to '+f(2*a['shaft_with_cable'][2]/.01,1)+' N. At 10 mm from the HORN plane it corresponds to **'+f(2*a['horn_bending_with_cable']/.01,1)+' N**. The net radial requirement is '+f(2*a['shaft_with_cable'][0],2)+' N. ROBOTIS specifies its 40 N at 10 mm from the horn, so use the horn-plane comparison. This equivalence is a screening comparison, not a universal radial-load derating law or a certified combined-load pass.\n\n'
s+='## Internal bearing loading is amplified by overhang\n\n'
s+='For an assumed two-station output shaft with separation s, Rrear,Y = −Mz/s, Rrear,Z = My/s and Rfront = F − Rrear. Drive torque is transmitted by the gear/shaft, not supplied by a radial-bearing force couple about the same axis. For static A at s = 12 mm, front radial reaction = **14.126 N**, rear = **11.310 N in the opposite direction**, despite only 2.815 N net payload weight.\n\n'
s+=table(['Assumed support separation mm','Static front reaction N','Static rear reaction magnitude N'],[[v['spacing_mm'],f(v['static_front_N'],3),f(v['static_rear_N'],3)] for v in D['bearing_spacing']])
s+=f"Dynamic + cable envelopes at the same assumed separation: front {a['internal_front_with_cable']:.2f} N, rear {a['internal_rear_with_cable']:.2f} N; with 2× reserve {2*a['internal_front_with_cable']:.2f} / {2*a['internal_rear_with_cable']:.2f} N. Pan internal front/rear envelopes are {a['pan_internal_front_with_cable']:.2f} / {a['pan_internal_rear_with_cable']:.2f} N before reserve. Actual bearing positions, gear contact loads, preload and capacity are unknown. These external-load reactions are not a complete internal bearing-life calculation.\n\n"
s+='A 6 mm spline outside diameter does not establish the shaft root diameter, hollow section, bearing journal diameter, material or stress concentration. A nominal solid-shaft illustration uses σb = 32Mb/(πd³); at Mb = 0.459 N·m, d = 5 mm gives about 37 MPa, while d = 4 mm gives about 73 MPa, before notch/fatigue factors. This is not a strength pass for any shortlisted servo. Bearing life also needs actual C/C0 ratings, variable load spectrum, lubrication and oscillation conditions; no service life is claimed.\n\n'
s+='## Printed structure and horn load path\n\n'
q=a['left_print_moment'];ff=a['left_print_force']
s+=f"The left-cheek cut at (−55,0,−112) mm carries modeled rigid-body envelopes |Fx,Fy,Fz| ≤ {vec(ff)} N and |Mx,My,Mz| ≤ {vec(q)} N·m, before cable and the 2× reserve. It includes the servo case, saddle, left cheek, frame fasteners and transmitted tilt reaction. These are component maxima, not one simultaneous wrench.\n\n"
s+='A conservative cable addition at that root is ≤0.5 N and ≤0.5√(0.055²+0.112²)+√(0.02²+0.02²) ≈0.0907 N·m of total moment. The lever is from the tilt origin, where the cable wrench is defined, to the cheek root. The bridge then carries the complete head wrench to the pan output. Printed case mounts must resist torque through ribs and fasteners; do not rely on a thin ear in layer peel.\n\n'
s+='For illustration only, a 20 × 12 mm hollow equivalent beam with 16 × 8 mm void gives section I = 2.197×10⁻⁹ m⁴. ASSUMED effective E = 1.5 GPa, L = 112 mm and end force 3 N yield δ = FL³/(3EI) ≈0.426 mm and slope ≈0.327°. At 0.15 N·m, nominal bending stress Mc/I ≈0.410 MPa. Low nominal stress does not imply adequate pointing stiffness: holes, joints, layer anisotropy, creep and local fastener compression can dominate. This beam is a stiffness illustration, not the modeled cheek’s released cross-section.\n\n'
s+='At horn bolt radius rh, a two-fastener bending couple has force Mb/(2rh). For the 0.459 N·m baseline design moment and rh = 12 mm, each side of the couple carries about 19.1 N; the ~0.151 N·m tilt drive requirement gives ~6.3 N tangential force per bolt. Use a manufacturer-matched metal horn plus a short replaceable cradle interface. Validate spline clamp slip, fastener preload, horn bending and printed insert pullout separately.\n\n'
s+='## Candidate envelopes and further optimization\n\n'
rows=[]
for name,dd in D['candidates'].items():
 a=dd['A'];q=a['shaft_with_cable'];p=a['pan_shaft_with_cable']
 rows.append([name,f(a['assumed_first_bearing_setback_mm'],1),f(2*q[0],2),f(2*q[2]),f(2*p[1],2),f(2*p[2])])
s+=table(['Envelope','ASSUMED first bearing behind horn mm','Tilt 2× radial N','Tilt 2× bending N·m','Pan 2× thrust N','Pan 2× bending N·m'],rows)
s+='First-support setback is ASSUMED at horn-to-case stack +1 mm; it is not inferred from a spline diameter. Hitec’s longer stack raises the bending requirement even though the moving servo is lighter. The common 12 mm internal bearing spacing and support stiffness are retained solely to expose geometry effects.\n\n'
rows=[]
for name,a in D['optimizations'].items():rows.append([name,f(a['mass_kg']*1000,1),f(a['pan_x_mm'],2),f(a['max_I'][0]*1e3),f(2*a['peak'][0]),f(a['gravity'][1])])
s+=table(['One-at-a-time D954SW-envelope scenario','Moving g','Pan axis X mm','Max pan I ×10⁻³','Pan 2× peak N·m','Tilt gravity max N·m'],rows)
s+='Shortening the 9 mm horn stack to 6 mm recovers a 50 mm servo-centre radius, conditional on actual horn/shaft clearance. It also reduces first-support overhang by 3 mm: payload-only static bending falls by about 0.0081 N·m. Moving the actuator a full 10 mm inward in this side-drive topology would put its assumed case front at X = −43 mm, at the cradle outer boundary: the numeric row is an infeasible lower bound, not a proposed design.\n\n'
s+='Moving the pan axis toward the whole-head COM is feasible in principle; moving it toward the servo alone increases the phone’s pan radius. Neutral inertia has a broad minimum near the head COM, so optimize the complete inertia tensor. Balancing the phone/cradle removes most gravity drive torque but not the 49 mm axial support overhang. Reducing print mass helps pan inertia; an integrated ribbed servo shoe may remove redundant saddle/cheek material, but the servo casing must only use its approved mounting interfaces. Do not turn the actuator casing into an unverified structural beam or obstruct its cooling.\n\n'
s+='The decisive missing evidence is a combined load/deflection and repeated-reversal measurement with a real actuator, actual horn and USB cable. No shortlisted device is declared structurally suitable for A solely from its advertised torque.\n'
put('DARKHORSE_LOAD_ANALYSIS.md',s)

s='# C1 one-idler hybrid load analysis\n\n'+NOTICE
s+='**One properly supported idler can materially reduce tilt-output bending for an 18 g modeled moving-mass increment.** It does not independently support the pan axis, unload tilt drive torque, remove gearbox play or guarantee stiffness. Its useful load share depends on the stiffness and alignment of the printed outrigger.\n\n'
s+='## Precisely what changes\n\n'
s+='C1 retains the A actuator, horn and payload. It adds one 5 g external radial bearing at X = +48 mm, a 3 g rotating stub near X = +46 mm, and a 10 g pan-stage outrigger at X = +55 mm. The driven horn is at X = −44 mm: support spacing **92 mm**, ASSUMED. The idler is on the opposite side of the PHONE, not on the back of the servo case. A supplied rear servo idler cannot substitute for this load path.\n\n'
s+='Use the driven side as the axial locator and let the opposite support accommodate axial thermal/assembly mismatch. In this model the single idler removes **zero axial load** from the tilt servo. It removes zero drive torque except that it adds a small friction demand. It adds mass to pan, so pan thrust, inertia and bending generally increase.\n\n'
s+='## Ideal pin support versus a real servo output\n\n'
s+='For vertical load F and generalized moment Q = −My about the phone centre, an ideal pin pair gives Rright = (Q−aF)/(b−a), Rleft = F−Rright, with a = −0.044 m, b = +0.048 m. At neutral C1, F = 2.8449 N and Q = −0.0008829 N·m, giving Rleft = 1.49389 N and Rright = 1.35101 N. That result assumes the driven end carries no rocking couple. A servo output has finite rocking stiffness, so these reactions are not automatically the actual reactions.\n\n'
s+='For a rigid cradle with transverse displacement u(x) = u0 + φx, solve **K[u0,φ]ᵀ = [F,Q]ᵀ**, where K = Σ[[kr,krx],[krx,krx²+kθ]]. ASSUMED driven-end kr = 50,000 N/m and rocking kθ = 80 N·m/rad; idler kr = 20,000 N/m and kθ = 0. These include local mount compliance, not measured bearing stiffness. For vertical displacement My,horn = −kθφ. The first-bearing moment adds the driven radial reaction times its setback. The same equations apply in the other transverse plane.\n\n'
same=D['same_load_A_support'];c=BASE['C1'];a=BASE['A'];stat=c['static']['support']
rows=[['Radial force carried by driven output, N',f(same['servo_F'][2],4),f(stat['servo_F'][2],4),f(100*(1-stat['servo_F'][2]/same['servo_F'][2]),1)+'%'],
 ['Idler radial reaction, N','0',f(stat['idler_F'][2],4),'39.96% of total weight'],
 ['First-support bending magnitude, N·m',f(abs(same['first_M'][1]),5),f(abs(stat['first_M'][1]),5),f(100*(1-abs(stat['first_M'][1]/same['first_M'][1])),1)+'%'],
 ['Local centre deflection, mm',f(1000*same['displacement_yz'][1][0],4),f(1000*stat['displacement_yz'][1][0],4),f(100*(1-stat['displacement_yz'][1][0]/same['displacement_yz'][1][0]),1)+'%'],
 ['Local rocking slope, degrees',f(math.degrees(same['displacement_yz'][1][1]),5),f(math.degrees(stat['displacement_yz'][1][1]),5),f(100*(1-stat['displacement_yz'][1][1]/same['displacement_yz'][1][1]),1)+'%']]
s+=table(['Static neutral quantity','C1 load with idler absent','C1 with assumed elastic idler','Reduction / transfer'],rows)
s+='The absent-idler column deliberately uses the **same C1 load**, including its stub, to isolate support benefit. Ordinary A is 3 g lighter in tilt; its static first-support bending is 0.13572 N·m. The improvement percentages above are exact solutions of the stated elastic model, not exact predictions of unknown hardware. Local support deflection excludes whole-frame bending, horn distortion and drive torsional compliance.\n\n'
s+='## Stiffness and alignment sensitivity\n\n'
rows=[]
for v in D['idler_stiffness']:
 z=v['static'];m=v['misalign_0p1mm'];rows.append([v['kr_N_m'],f(z['servo_F'][2],3),f(z['idler_F'][2],3),f(z['first_M'][1],5),f(1000*z['displacement_yz'][1][0],4),f(m['idler_F'][2],3)])
s+=table(['Idler radial stiffness N/m','Driven Fz N','Idler Fz N','Signed first-support My N·m','Centre deflection mm','Added idler force from +0.1 mm seat error N'],rows)
s+='A very soft outrigger transfers little load; an extremely stiff idler can reverse the servo rocking moment through compatibility. More stiffness is not monotonically equivalent to smaller absolute moment at every plane. At the baseline 20,000 N/m, 0.1 mm vertical misalignment produces about **0.569 N of assembly preload**, half the normal idler reaction. The 0.1 mm is a sensitivity scenario, not a fabrication tolerance. Use an adjustable/shimmed replaceable seat; align unloaded, then verify loaded axis position. Axial float alone does not cure radial misalignment.\n\n'
rows=[]
for v in D['servo_rock_stiffness']:
 z=v['static'];rows.append([v['kt_Nm_rad'],f(z['idler_F'][2],3),f(z['first_M'][1],5),f(1000*z['displacement_yz'][1][0],4)])
s+=table(['Assumed servo rocking stiffness N·m/rad','Idler reaction N','First-support My N·m','Centre deflection mm'],rows)
s+='## Dynamic load relief and what remains\n\n'
rows=[]
for title,key in [('Tilt output radial, N',('shaft_with_cable',0)),('Tilt output axial, N',('shaft_with_cable',1)),('Tilt first-support bending, N·m',('shaft_with_cable',2)),('Pan output radial, N',('pan_shaft_with_cable',0)),('Pan output thrust, N',('pan_shaft_with_cable',1)),('Pan first-support bending, N·m',('pan_shaft_with_cable',2))]:
 name,j=key;av=a[name][j];cv=c[name][j];rows.append([title,f(av),f(cv),f(2*cv),f(100*(1-cv/av),1)+'%'])
s+=table(['Operational envelope including cable','A','C1','C1 required with 2×','Reduction vs A (negative = increase)'],rows)
s+=f"The idler’s operational radial envelope is **{c['idler_with_cable']:.3f} N**, requiring at least **{2*c['idler_with_cable']:.3f} N** in the 2× structural screen. The bearing rating alone will likely be easier to satisfy than the seat stiffness, fit, alignment and retention requirements; no actual bearing is selected. Its axial service load is nominally zero because the driven side locates the cradle.\n\n"
s+=f"The assumed 12 mm internal servo support span gives C1 front/rear radial envelopes **{c['internal_front_with_cable']:.2f} / {c['internal_rear_with_cable']:.2f} N**, compared with A’s **{a['internal_front_with_cable']:.2f} / {a['internal_rear_with_cable']:.2f} N**, before the 2× factor. Idler relief is therefore especially meaningful for internal bearing loading and rocking. Gear tooth loads from tilt drive torque remain.\n\n"
s+='## Real actuator envelope effects\n\n'
rows=[]
for name,dd in D['candidates'].items():
 x,y=dd['A'],dd['C1'];rows.append([name,f(2*x['shaft_with_cable'][2]),f(2*y['shaft_with_cable'][2]),f(2*y['peak'][0]),f(2*y['peak'][1]),f((y['max_I'][0]/x['max_I'][0]-1)*100,1)])
s+=table(['Envelope','A 2× tilt bending N·m','C1 2× tilt bending N·m','C1 pan 2× peak N·m','C1 tilt 2× peak N·m','Pan inertia increase %'],rows)
s+='These calculations use identical assumed support stiffness for each envelope to isolate mass/geometry. They do not prove that a plastic-bushing XC430-W150 behaves like the ball-bearing XC430-T150BB or XM430. The real support coefficients must be identified for the selected model and its mounts.\n\n'
s+='## Print loading and the supported-fork benchmark\n\n'
s+=f"C1’s idler-outrigger root at (+55,0,−112) mm has modeled component envelopes |F| ≤ {vec(c['idler_root_force'])} N and |M| ≤ {vec(c['idler_root_moment'])} N·m before cable/reserve. The left root has |F| ≤ {vec(c['left_print_force'])} N and |M| ≤ {vec(c['left_print_moment'])} N·m. Load has moved into the right cheek and bridge; it has not disappeared. Size ribs, fastener couples and bearing-seat retention from those cut loads, then include the cable increments and 2× reserve.\n\n"
s+='At the baseline support coefficients, the idler cable reaction increment is bounded by 0.5|∂R/∂F| + 0.02|∂R/∂Q| ≈0.332 N; a 112 mm outrigger adds up to about 0.037 N·m root bending from that increment. A ribbed outrigger is needed: a flat flexible tab can destroy most of the expected benefit. Printed-fit creep or an unsupported press fit can add backlash even if the bearing itself is stiff.\n\n'
b=BASE['B']
s+=f"B uses two external tilt bearings at ±48 mm and two independent pan bearings 22 mm apart. Its neutral tilt bearing reactions are 1.566/1.387 N. Dynamic+cable left/right radial envelopes are {b['shaft_with_cable'][0]:.3f}/{b['idler_with_cable']:.3f} N; one tilt bearing locates the {b['shaft_with_cable'][1]:.3f} N axial envelope. Pan upper/lower radial envelopes are {b['B_pan_upper_with_cable']:.3f}/{b['B_pan_lower_with_cable']:.3f} N, with {b['pan_shaft_with_cable'][1]:.3f} N thrust assigned to the locating support. Double these for the structural screen. The short pan span amplifies bearing force.\n\n"
s+='Those B quantities are **external bearing loads**, not servo shaft loads. With appropriately compliant alignment couplings, B’s actuator outputs transmit drive torque and nominally negligible structural force; residual coupling forces remain unquantified. The analysis JSON retains generalized support-channel names for B, but its “servo_F” channel denotes the left external tilt bearing. Do not apply A’s internal-bearing formula to B’s motor as a physical prediction.\n\n'
s+=f"B moves {b['mass_kg']*1000:.0f} g versus C1 {c['mass_kg']*1000:.0f} g and A {a['mass_kg']*1000:.0f} g; its maximum pan inertia is {b['max_I'][0]/a['max_I'][0]:.2f}× A. B provides the strongest independent support and lowest actuator structural-load risk, at the cost of four external bearings, more alignment interfaces and possible coupling compliance/play. C1 is the smallest modeled structural intervention; A remains the minimum component/inertia baseline.\n\n"
s+='## Next discriminating test, before hardware selection\n\n'
s+='Use one borrowed/available candidate actuator, its actual horn, the same dummy phone/cradle, frame, supply and USB service loop. Make the opposite idler removable; preserve the cradle/stub mass with a dummy allocation when comparing. No test hardware has been built in this stage.\n\n'
s+='1. Measure reversible radial displacement and rocking at the horn and camera location under known forces/couples. Test with power off for structural play, then powered for holding response. Separate case motion from shaft motion using two indicators or calibrated optical markers. Measure idler reaction if feasible; fit kr and kθ to several independent load cases.\n2. Sweep the actual cable through all pan/tilt travel with a force gauge; verify the 0.5 N, 0.030/0.020 N·m bounds. Record temperature dependence, USB continuity and connector strain.\n3. After the static-load gate, execute jerk-limited ramps and the specified 30° quadrature cycle. Measure actual 300°/s, 3000°/s², latency, reversal dead zone, ring-down, current, supply droop and temperature. A position command is not proof of achieved motion.\n4. Run until thermal steady state (provisional criterion: <1°C change per 5 min for three intervals, at least 30 min total), staying within manufacturer limits. Observe whether thermal/current limiting changes tracking. Extend endurance testing to an agreed mission duration; this short test is not a life qualification.\n5. A useful provisional discrimination gate is ≥50% reduction in rocking/deflection with C1, no binding across travel, and no material increase in drive hysteresis. Both configurations must still meet the absolute optical-error and thermal limits. Final pointing/settling limits remain to be agreed.\n\n'
s+='C1 has a meaningful modeled benefit for one extra bearing, **conditional on the seat and servo stiffness**. The next decision should use this A/C1 test and the manufacturer’s combined-load evidence. Detailed CAD and purchasing remain open.\n'
put('C1_LOAD_ANALYSIS.md',s)

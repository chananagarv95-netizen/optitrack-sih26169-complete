"""Writes only the named Phase 2B documents; preserves earlier studies."""
from pathlib import Path
import json, math, sys
import numpy as np
sys.path.insert(0,str(Path(__file__).parent))
import model as m
R=m.ROOT;P=R.parent;D=json.loads((R/'data/results.json').read_text());A=D['architectures'];S=D['sensitivity']
MAIN=['A','C1','B']
def table(head,rows):
 return '\n'.join(['| '+' | '.join(head)+' |','| '+' | '.join(['---']*len(head))+' |']+['| '+' | '.join(map(str,row))+' |' for row in rows])+'\n'
def write(folder,name,title,body):
 p=P/folder/name;p.parent.mkdir(exist_ok=True)
 p.write_text(f'# {title}\n\n**PHASE 2B — PRELIMINARY ENGINEERING ESTIMATE.** 27 September 2026. All unmeasured values are **ASSUMED**. No manufacturing CAD, hardware selection or fabrication dimension lock.\n\n'+body.strip()+'\n')
def pair(v,fmt='.3f'):return ' / '.join(format(x,fmt) for x in v)
def mmI(v):return f'{1000*v:.3f}'
def raw(k):return A[k]['maxima']['torque']
def support_bounds(k):
 a=A[k];f=np.array(a['maxima']['tilt_force']);m0=np.array(a['maxima']['tilt_at_first_support_moment'])
 radial=math.hypot(f[1],f[2])+.5;axial=f[0]+.5;bending=math.hypot(m0[1],m0[2])+.5*.049+.020
 panf=np.array(a['maxima']['pan_force']);panm=np.array(a['maxima']['pan_moment'])
 panrad=math.hypot(panf[0],panf[1])+.5;panax=panf[2]+.5
 panbend=math.hypot(panm[0],panm[1])+.009*panrad+.010
 return radial,axial,bending,panrad,panax,panbend
def pan_pair_bound(k):
 a=A[k];f=np.array(a['maxima']['pan_force']);mom=np.array(a['maxima']['pan_moment'])
 # Independent component extrema combined conservatively, then cable loads.
 fx,fy=f[:2]+.5;mx,my=mom[:2]+.010
 lx=(my+.004*fx)/.022;ly=(mx+.004*fy)/.022
 return math.hypot(lx,ly),math.hypot(lx+fx,ly+fy)

def main():
 # Inertia uncertainty reruns the analytical torque screen, not any output generator.
 robust={};velocity_caps={}
 for k in MAIN:
  b=m.architecture(k);vals=[]
  for deg in range(-60,61,2):
   q=np.deg2rad(deg);M=m.mass_matrix(b,q)
   for wp in [-m.SPEED,0,m.SPEED]:
    for wt in [-m.SPEED,0,m.SPEED]:
     _,C=m.demand(b,q,[wp,wt],[0,0])
     vals.append((np.array([m.peak_available(wp),m.peak_available(wt)])/2-1.3*np.abs(C)-np.abs(m.gravity(b,q))-np.array(A[k]['friction_Nm'])-[.03,.02])/(1.3*np.sum(np.abs(M),axis=1)))
  robust[k]=np.degrees(np.min(vals,axis=0)).tolist()
  cache=[]
  for deg in range(-60,61,2):
   q=np.deg2rad(deg);M=m.mass_matrix(b,q);h=1e-5
   dd=(m.mass_matrix(b,q+h)-m.mass_matrix(b,q-h))/(2*h)
   cache.append((np.sum(np.abs(M),axis=1),np.array([abs(dd[0,0])+abs(dd[0,1]),.5*abs(dd[0,0])]),np.abs(m.gravity(b,q))))
  low,high=0.,480.
  for _ in range(36):
   speed=(low+high)/2;w=np.deg2rad(speed)
   required=np.max([ii*m.ALPHA+cc*w*w+gg+np.array(A[k]['friction_Nm'])+[.03,.02] for ii,cc,gg in cache],axis=0)
   if 2*max(required)<=m.peak_available(w):low=speed
   else:high=speed
  velocity_caps[k]=low
 (R/'data/inertia_uncertainty.json').write_text(json.dumps(robust,indent=2)+'\n')
 (R/'data/velocity_caps.json').write_text(json.dumps(velocity_caps,indent=2)+'\n')

 assumptions='''## Common comparison basis

Every architecture has the same two actuators, phone, cradle, camera location, portrait orientation, joint axes and motion target. Only the support topology and the hardware/structure it requires change. C0 is exactly A; C1 is the one-idler hybrid. C2 adds a cooperating pan support to C1. C2P is a separate two-bearing allocation: an independent pan pair with the original unsupported tilt.

| Input | Common ASSUMED value / interpretation |
|---|---|
| Phone | 220 g; 78 mm X width × 9 mm Y thickness × 160 mm Z height |
| Cradle | 55 g, including rails/pad and cradle fastener allowance; identical in A/C/B |
| Coordinates | X = tilt shaft; +Y = neutral camera line of sight; Z = vertical |
| Tilt origin O | Through the chosen payload balance region; X-axis at Y=Z=0 |
| Phone/cradle combined CoM | (0, +3, 0) mm relative to O; residual imbalance, not axial overhang |
| Phone center | (0, +5.5, 0) mm; cradle mean Y = −7 mm gives combined Y = +3 mm |
| Active camera | (+26, +10, +67) mm; ray initially +Y; ASSUMED lens location |
| USB | Bottom port at (0,+5.5,−80) mm; plug envelope to Z = −95 mm |
| Cable moving mass | Same 8 g in each concept: 4 g restrained tilt lead, 4 g pan-stage loop allocation |
| Pan axis | Vertical line through X = −18.5 mm, Y = 0; intersects the tilt axis |
| Tilt height above moving deck | 112 mm common analytical envelope; not a print dimension |
| Range targets | Pan ±120°, tilt ±60°; actual servo travel and complete cable/part clearance unverified |
| Speed / acceleration targets | 300°/s and 3,000°/s² on each axis; simultaneous motion examined |
| Reflected actuator inertia | 0.025 ×10⁻³ kg·m² per joint, identical; sensitivity required after actuator selection |
| Cable torque allowance | 0.030 N·m pan / 0.020 N·m tilt; identical in every concept |
| Friction allowance pan / tilt | A 0.010/0.005; C1 0.011/0.006; C2 0.013/0.006; C2P 0.015/0.005; B 0.015/0.008 N·m |
| Support qualification factor | 2 × the declared operating load envelope; no fatigue or impact qualification implied |
| Drive torque factor | 2 × modeled torque including gravity, coupling, friction and cable; compare at required speed |

Complete tilt-moving mass differs slightly because horns, shafts and couplings differ. These are separately itemized; no concept is given a lighter phone or cradle. Pan-moving mass includes tilt mass once, not twice. The stationary base, pan actuator, ballast, ESP32 and power supply do not enter moving mass. A stationary bearing's allocated rotating inner ring does. Wiring inertia is approximate.

## Shared provisional actuator envelope — not a product specification

| Item | ASSUMED analytical envelope / required verification |
|---|---|
| Quantity / mass | Two identical positional servos, 75 g each |
| Body | 38 mm along output axis; transverse envelope 20 × 40 mm |
| Output position | Output offset 10 mm along the 40 mm body dimension; orient this offset vertically to minimize pan radius |
| Horn plane → body CoM | 23 mm: 4 mm nose/attachment allowance + 19 mm half body depth |
| First internal support | 5 mm behind horn plane; second support another 12 mm behind; both assumed |
| Output root for local shaft screen | Solid 5 mm steel equivalent, E=200 GPa, 12 mm free length; not an actual spline section |
| Supply | Nominal 7.4 V high-speed servo class for future sourcing; regulator, current and permitted voltage must be selected together |
| External command/readback | Positional command; protocol/refresh and readback not chosen. Commanded angle is not measured output angle |
| Peak torque hypothesis | T_peak(ω)=min[0.50, 0.80(1−|ω|/480)] N·m, ω in °/s; nonnegative, 0.30 N·m at 300°/s |
| Continuous hypothesis | 0.10 N·m cap, also bounded by T_peak; used only for RMS screening, not a thermal rating |
| Peak-duration hypothesis | Short acceleration/reversal events of order 0.2 s; allowable duration/duty not established |
| Speed hypothesis | 480°/s zero-load intercept; 300°/s loaded target must be demonstrated |
| Travel | Seek a genuine position-controlled 240° pan envelope; do not use a continuous-rotation speed servo as a substitute |
| Gear stiffness / play | Stiffness proxy 20 N·m/rad; vary 5–80. No actual backlash number is known |
| Structural ratings | Radial, axial, moment, output-seat stiffness, horn retention and life all UNKNOWN |

The curve is deliberately an explicit test hypothesis, not a fit to a catalog servo and not proof that a servo with this package achieves it. There is no purchase decision. All architectures must be rerun against the same measured candidate curve. High stall torque cannot replace a measured torque-speed/duty envelope.

Keep the case saddle, mounting-ear insert, horn adapter and control interface replaceable. No spline, ear spacing, hole pattern or bearing fit is frozen. Turning a servo about its output axis changes transverse packaging; it does not shorten its axial body depth.

ROBOTIS XH430-W350 remains a **reference actuator / engineering benchmark only**. Its manufacturer documentation usefully separates radial/axial ratings and stall from operating performance. None of its ratings is assigned to this provisional servo. [ROBOTIS manual](https://emanual.robotis.com/docs/en/dxl/x/xh430-w350/). The earlier locally retained source snapshot remains in `reference-analysis/`.

## Structural assumptions and uncertainty

The equivalent local support model assumes 50 N/mm radial stiffness and 80 N·m/rad angular support stiffness at the servo horn. The C idler has 20 N/mm radial stiffness; B has 50 N/mm at each independently supported side. These represent the assembled case/seat/mount response, not bearing-catalog stiffness. A quarter-stiffness case exposes sensitivity. A separate frame-arm screen uses E=1.5 GPa and a hollow 20 × 12 mm rectangular equivalent with 2 mm walls; this is a sensitivity specimen, not a printed-part design or a material allowable.

The compact stationary pan-seat proxy uses 500 N/mm radial stiffness per independent bearing station, versus the same 50 N/mm radial servo support used above. Assumed axial stiffness is 50 N/mm for servo retention and 500 N/mm for an independent locating bearing. These different assembled-support hypotheses are declared, not measured material advantages. Pan support results must be replaced by fixture measurements before relying on them.

The response proxy uses the same 20 N·m/rad gear stiffness, 400 N·m/rad horn-interface stiffness, 60 N·m/rad frame spring for A/C, and 120 N·m/rad frame plus 120 N·m/rad coupling for B. B's two-path frame allocation is optimistic and must be measured. An idler is not credited with improved drivetrain torsional stiffness. Damping ratio 0.15 is assumed; 0.05–0.30 is the useful sensitivity range.

Structural dimensions only define equivalent mass/stiffness envelopes. FDM anisotropy, temperature, creep, assembly preload and joints are not resolved. Use ±25% structural mass allowance and at least ±30% aggregate inertia sensitivity until weighed parts and a measured actuator replace these inputs. These ranges are planning scenarios, not statistical confidence intervals.

## Reproducibility and preservation

The original Phase 1A and Phase 2 studies remain unchanged. This stage writes only the new requested lower-case analysis files, comparison files, decision document and `phase2b/`. The authoritative model is [model.py](../phase2b/source/model.py); body masses, positions and inertia tensors are in [results.json](../phase2b/data/results.json). No earlier mass allocations are presented as measured results. The supplied JPEGs are unchanged.
'''
 write('calculations','assumptions.md','Shared hardware, payload and assumptions',assumptions)

 inertia_rows=[[k,f'{A[k]["pan_mass_kg"]*1000:.0f}',f'{A[k]["tilt_mass_kg"]*1000:.0f}',mmI(A[k]['neutral_M'][0][0]),f'{mmI(A[k]["pan_I_range"][0])}–{mmI(A[k]["pan_I_range"][1])}',mmI(A[k]['tilt_I_range'][0])] for k in A]
 ir='''## Geometry-based inertia, not a point-mass shortcut

For a rectangular component with dimensions a,b,c and mass m:

`Ixx = m(b²+c²)/12`, `Iyy = m(a²+c²)/12`, `Izz = m(a²+b²)/12`.

For a solid cylindrical horn/stub: `I_axis = m r²/2`; `I_transverse = m(3r²+L²)/12`. Bodies are shifted by the parallel-axis theorem `I_O = I_C + m[(r·r)1 − r rᵀ]` and rotated by `I_world = R I_body Rᵀ`.

The phone is a cuboid, the cradle comprises four distributed rails and a pad, and frames/servos use their own cuboid tensors. Shafts/horns use cylindrical tensors. Cable mass is spread over declared equivalent boxes. These are mass allocations, not density-derived CAD mass properties.

For q=[pan,tilt], the coupled matrix is:

`M(q) = Σ[m JvᵀJv + Jωᵀ I_world Jω] + diag(I_reflected)`.

For tilt-moving bodies, `Jv_pan = ez × (p−Ppan)`, `Jv_tilt = ex × p`; `Jω=[ez,ex]` at pan=0. Pan symmetry removes dependence on pan angle, not dependence on tilt. The pan-axis offset, rotated payload tensor and cross-axis coupling are included. The 0.025 ×10⁻³ kg·m² actuator-reflected term is a common separate assumption.

## Identical-payload comparison

All inertia values below are **×10⁻³ kg·m²**, including the common reflected-inertia hypothesis. Tilt mass is a subset of pan mass. Pan ranges are sampled over ±60° tilt in 2° increments.

'''+table(['Architecture','Pan-moving g','Tilt-moving g','Neutral pan I','Pan I over tilt','Tilt I'],inertia_rows)
 ir+='''
The additional B supports do not materially change the phone's tilt inertia. Their principal dynamic penalty is on pan: the wider torque-transfer stack moves the same 75 g tilt servo outward. Small rotating-interface differences are counted explicitly.

## Radius optimization with real envelope accounting

The common cradle occupies approximately ±43 mm in X. Add 1 mm conceptual clearance to place the A/C horn plane at X=−44 mm. With 23 mm horn-plane-to-servo-CoM depth, the servo center is X=−67 mm. With pan at X=−18.5 mm, **servo CoM radius is 48.5 mm**. The first internal bearing remains at X=−49 mm: the smaller pan radius does not shorten the tilt cantilever.

For B, the independent tilt bearing/stub and short coupling shift the assumed horn plane to about X=−66 mm and the motor center to X=−89 mm: **70.5 mm servo radius** with the same pan position. This stack should be shortened if real hardware permits; it is not a necessity of four bearings in every possible layout.

The radius objective must minimize total head inertia, not just motor radius:

`Ipan(xpan) = Σ[Izz_component + m((x−xpan)²+y²)]`.

Its neutral minimum occurs at the mass-weighted mean X of the components independent of pan position. The model gives **'''+f'{abs(D["packaging"]["unconstrained_neutral_A_optimum_pan_x_m"])*1000:.2f} mm left of the phone center'+'''**, including the cable mass allocation. The common 18.5 mm offset is close to that minimum and is retained for all concepts; the difference is smaller than the present mass/clearance uncertainty. It is not chosen separately to favor each concept.

The following is a physically meaningful sweep: move the pan axis while keeping the servo attached to the same payload/cradle. The heavier phone moves farther off pan as servo radius shrinks.

'''+table(['Servo radius mm','Pan X mm','Phone offset mm','Neutral pan I ×10⁻³'],[[f'{r["servo_radius_mm"]:.0f}',f'{r["pan_x_mm"]:.0f}',f'{r["phone_center_offset_mm"]:.0f}',mmI(r['neutral_pan_I'])] for r in D['packaging']['pan_radius_sweep']])
 ir+='''
**Minimum practical conclusion:** approximately 49–50 mm is a credible study target for this assumed body/cradle envelope. 40 mm is mathematically possible by moving pan farther toward the servo, but it increases total pan inertia and whole-head imbalance relative to the minimum. This is not a proof of assembly clearance or a universal minimum for all servo shapes. A deeper body, different output location, ear interference or a thicker phone case changes the result.

Rotate the servo's transverse output offset into Z to avoid an unnecessary Y radius. Keep cooling, the horn screw and mounting ears accessible. Do not move the camera lens to the pivot by adding a long bracket: retain the common lens location and calibrate the full camera transform, including translation and near-field parallax.

## Packaging and sweep limits

The portrait phone alone has a tilt-plane half-diagonal of about 80.1 mm. The assumed USB plug reaches 95 mm below the axis. A deck 112 mm below tilt leaves only roughly 13 mm between the plug's maximum-radius envelope and the deck's upper surface, before cable bend details. This motivates routing the USB lead sideways and anchoring near the axis; it does not certify the full sweep. The phone and cradle remain clear of the assumed A/C motor body in X by about 5 mm at neutral, and their X extent is unchanged by ideal tilt. Fasteners, lips, ears and the cable still need a swept-volume check.

Independent B pan support may deepen the stationary base rather than elevate the common moving deck relative to the payload. Absolute floor-to-camera height is consequently not locked. Stationary hardware added low in the base has little direct moving-inertia penalty, but its stack and load path can affect overall size and base overturning.

Every component's mass, coordinates and centroidal inertia are available in [results.json](../phase2b/data/results.json). Those allocations supersede earlier values only for this controlled Phase 2B comparison.
'''
 write('calculations','inertia_analysis.md','Inertia and axis-placement analysis',ir)

 static_rows=[]
 for k in MAIN:
  a=A[k];sf=a['static_tilt_force'];sm=a['static_first_support_moment'];pf=a['static_pan_force'];pm=a['static_pan_moment']
  tilt_support=(f'servo {abs(sm[1]):.3f} N·m overhang' if k=='A' else 'shared; see reactions below' if k=='C1' else 'independent stubs')
  static_rows.append([k,f'{a["static_gravity_torque"][1]:.4f}',f'{sf[2]:.3f}',f'{pf[2]:.3f}',f'{math.hypot(pm[0],pm[1]):.4f}',tilt_support])
 tr='''## Static loads

`τg = m g e_perpendicular`; vertical pan has zero gravity drive torque on a level base. Gravity can nevertheless create pan overturning moment `M = m g r_horizontal`. Tilt's axial overhang L creates bending `M_b = F_radial L`; it is not the same distance as e.

The common phone/cradle alone produces 0.00809 N·m gravity torque at e=3 mm and 2.698 N weight. The model adds each architecture's moving interfaces and the same USB lead allocation. The table is the neutral pose, self-weight only. Tilt static axial force is zero for an ideal horizontal shaft; operating cable and acceleration forces are not zero.

'''+table(['Concept','Tilt gravity drive N·m','Tilt radial weight N','Pan axial weight N','Pan overturning N·m','Tilt structural path'],static_rows)
 tr+='\nIdeal two-station tilt reactions, under neutral self-weight:\n\n'+table(['Concept','Left radial N','Right radial N','Interpretation'],[[k,f'{A[k]["ideal_static_tilt_reactions"][0][2]:.3f}',f'{A[k]["ideal_static_tilt_reactions"][1][2]:.3f}','Servo + idler, ideal pin limit' if k=='C1' else 'Independent left/right stub supports'] for k in ['C1','B']])
 tr+='''
C's actual sharing is stiffness-dependent because the servo already has two internal supports. Its ideal left reaction acts at the horn plane, only about 5 mm ahead of the first internal bearing: the long payload overhang is replaced by a much shorter local overhang. It is not a zero-load servo. B's bearing calculation conservatively assigns rotating-interface weight to the independent stubs; the actuator still carries its own horn/coupling reactions.

For A's internal bearings separated by s=12 mm, use the actual horn-plane wrench and bearing setback. In a transverse plane, `R_upper = F + M_at_upper/s` and `R_lower = −M_at_upper/s`, with signs chosen for equilibrium. A small external force can therefore create much larger, opposing internal reactions. Capacity, housing fit and clearance remain unknown.

## Dynamic equations and reversal

`τ = M(q) q̈ + C(q,q̇) + g(q) + τ_friction + τ_cable`.

With only tilt dependence, `C_pan = M11′ ωpan ωtilt + M12′ ωtilt²` and `C_tilt = −0.5 M11′ ωpan²`. Components are also evaluated by Newton–Euler: `F=Σm(a−g)` and `M=Σ[Iα + ω×Iω + r×m(a−g)]`. Cross-axis terms include rotation of the tilt axis during pan. A separate verification compares the two formulations.

The operating envelope samples tilt ±60° in 2° steps, each speed in {−300,0,+300}°/s, and both acceleration signs at 3,000°/s². This is a conservative instantaneous envelope, not a complete feasible trajectory at every limit. Maxima in different columns need not occur together. Rigid-body support loads exclude cable force; the explicit cable additions below cover that separately.

'''+table(['Concept','Max acceleration-only pan/tilt N·m','Max velocity-coupling pan/tilt N·m','Total raw pan/tilt N·m','2× design demand pan/tilt N·m'],[[k,pair(A[k]['maxima']['acceleration_only']),pair(A[k]['maxima']['coupling']),pair(raw(k)),pair([2*x for x in raw(k)])] for k in A])
 tr+='''
Total raw demand includes gravity, friction and cable with conservative opposing signs. A factor of two multiplies the complete demand; no separate unreported reserve is hidden in the table.

Reversing +300°/s to −300°/s requires a 600°/s velocity change: **at least 0.200 s at 3,000°/s²**, before jerk shaping, control latency and settling. Reversal does not require `2 Iα` merely because velocity changes sign: the specified acceleration is already `Δω/Δt`. Backlash impact and jerk can create additional peaks, which this smooth rigid-body model does not predict. A full-rate reversal is not instantly available near a travel limit.

## Peak versus continuous capability

The shared illustrative peak curve provides 0.30 N·m at 300°/s. The following ratios compare that value with the maximum raw demand. A ratio ≥2 clears only this assumed peak-torque screen.

'''+table(['Concept','Available/raw pan ratio','Available/raw tilt ratio','Torque-limited equal-axis acceleration ceiling, pan/tilt °/s²','With +30% inertia/coupling, pan/tilt °/s²'],[[k,pair([A[k]['peak_margin_ratio_at_300'][0]],'.2f'),pair([A[k]['peak_margin_ratio_at_300'][1]],'.2f'),pair(A[k]['common_acceleration_cap_deg_s2'],'.0f'),pair(robust[k],'.0f')] for k in MAIN])
 tr+='''
The acceleration ceilings enforce the 2× margin across the sampled speed/tilt envelope and assume equal acceleration magnitudes on both axes. The smaller axis value governs simultaneous motion. They are **conditional motor-torque ceilings, not achievable mechanism ratings**: output support, real torque-speed behavior, travel, electrical supply, temperature, jerk and closed-loop stability may impose lower limits. B's smaller pan margin makes it especially sensitive to inertia/cable uncertainty. None of the nominal peak screens qualifies continuous operation.

The no-load speed intercept is the same assumed 480°/s for every concept. Including 3,000°/s² simultaneous acceleration and the 2× margin gives the following conservative torque-limited equal-axis speed ceilings; the real actuator, support and camera can impose lower limits:

'''+table(['Concept','Conditional speed ceiling °/s'],[[k,f'{velocity_caps[k]:.0f}'] for k in MAIN])+'''

These are instantaneous motion-envelope bounds, not sustained-speed ratings or a guarantee of 240° pan travel. Exposure blur, USB/video latency and available FOV headroom must be tested with the actual camera. For a constant target rate v, latency L and camera accelerating from rest, a useful initial headroom estimate is `vL+v²/(2α)`. At 180°/s, 80 ms and 3,000°/s² it is 19.8° before uncertainty and jerk allowances: prediction must start well before the edge.

For a reproducible cyclic screen, use `pan=30° sin(10t)` and `tilt=20° cos(10t)`: pan peaks at 300°/s and 3,000°/s²; tilt peaks at 200°/s and 2,000°/s². RMS below conservatively uses `|rigid torque| + friction + cable`. It is a mechanical proxy, not motor copper-loss or gearbox-temperature prediction.

'''+table(['Concept','Cyclic RMS proxy pan/tilt N·m','2× RMS pan/tilt N·m','Holding proxy pan/tilt N·m','Max cyclic fraction in cycle/hold mixture, pan/tilt'],[[k,pair(A[k]['cyclic_RMS_upper_proxy_Nm']),pair([2*x for x in A[k]['cyclic_RMS_upper_proxy_Nm']]),pair(A[k]['hold_proxy_Nm']),pair(A[k]['cyclic_duty_fraction_under_continuous_proxy_and_2x_margin'],'.2f')] for k in MAIN])
 tr+='''
The mixture fraction solves `d τrms,cycle² + (1−d) τhold² ≤ (0.10/2)²`. It exposes limitations of the assumed continuous envelope; it is **not a recommended thermal duty cycle**. A real actuator must be characterized with its driver, supply, temperature and load. A static hold calculation, a 0.2 s peak event and a 60-minute tracking demonstration are different capability questions.

## Structural support screen and bearing reactions

A's conservative combined-load requirements are built from the component extrema, plus 0.5 N arbitrary-direction cable force, 0.020 N·m tilt cable moment and 0.010 N·m pan rocking allowance. Moment norms combine independent extrema conservatively. Tilt first-support setback is 5 mm behind the horn; pan first support is 9 mm below the moving deck. The pan service loop is anchored low to avoid transmitting cable pull at full head height.

'''+table(['A output','Radial N, operating / 2×','Axial N, operating / 2×','Bending N·m, operating / 2×'],[['Tilt',pair([support_bounds('A')[0],2*support_bounds('A')[0]]),pair([support_bounds('A')[1],2*support_bounds('A')[1]]),pair([support_bounds('A')[2],2*support_bounds('A')[2]])],['Pan',pair([support_bounds('A')[3],2*support_bounds('A')[3]]),pair([support_bounds('A')[4],2*support_bounds('A')[4]]),pair([support_bounds('A')[5],2*support_bounds('A')[5]])]])
 tr+='''
These are screening requirements, not proof that the assumed servo supports them. A component-wise bound is conservative but does not cover unspecified shock, thermal degradation or fatigue. Axial retention must work in both directions for tilt cable/acceleration loads.

B's pan pair is assumed 22 mm apart, with upper station 4 mm below the deck and lower station 26 mm below. `ΣR=F` and `Σr×R=M` give load sharing. Under the declared component-wise dynamic/cable bounds, the two radial reaction upper bounds are **'''+pair(pan_pair_bound('B'))+''' N before the 2× load factor**. The axial locating side carries the full pan axial load; do not simply divide thrust by two. Bearing dynamic/static capacity, fits and seat stiffness must be checked after selection.

C2's external pan support is 25 mm from an effective servo support station. A moment component alone therefore contributes approximately `M/0.025` N reaction. The real two internal servo bearings plus one external station are stiffness-dependent. In the defined C2 variant the external bearing accommodates axial motion, so the servo still retains pan thrust. If axial retention is the failing mode, this C2 does not solve it. C2P/B independently locate pan thrust through the supported spindle.

Using the explicitly assumed pan support springs in [assumptions.md](assumptions.md), the local pan compliance comparison is:

'''+table(['Variant','Radial deflection at 1 N, mm','Rocking at 0.15 N·m, °','Axial sag under self-weight, mm'],[[k,f'{D["pan_compliance"][k]["radial_deflection_mm_at_1N"]:.4f}',f'{D["pan_compliance"][k]["rotation_deg_at_0p15Nm"]:.3f}',f'{D["pan_compliance"][k]["static_axial_deflection_mm"]:.4f}'] for k in A])+'''

This table excludes drivetrain twist and the rest of the base. It illustrates why C2 can reduce rocking yet leave axial sag/retention unresolved. Halving any assumed support stiffness can erase a small predicted advantage; bearing count is not a stiffness measurement.

## Estimated deflection: local support versus whole mechanism

For an equivalent support at coordinate x, with transverse stiffness kr and angular stiffness kθ:

`K = Σ [[kr, kr x], [kr x, kr x²+kθ]]`; `[translation, rotation]ᵀ = K⁻¹ [F,M]ᵀ`.

This small-displacement model includes the servo angular spring and the idler's radial stiffness. It makes the unknowns visible; it is not a finite-element prediction of printed parts. The common test applies 3 N transverse load at O, separately from a 0.15 N·m rocking couple. B's zero rotation under perfectly centered force is a symmetry result, not a zero-deflection or perfect-bearing claim.

'''+table(['Support','3 N displacement mm','3 N rotation °','0.15 N·m rotation °','3 N displacement at quarter stiffness mm'],[[k,f'{D["compliance"][k]["force_3N"]["translation_mm"]:.3f}',f'{D["compliance"][k]["force_3N"]["rotation_deg"]:.3f}',f'{D["compliance"][k]["moment_0p15Nm"]["rotation_deg"]:.3f}',f'{D["compliance"][k]["soft_quarter_force_3N"]["translation_mm"]:.3f}'] for k in MAIN])
 tr+='''
These values exclude the remaining frame/base compliance and gearbox torsion. A vertical weight on the side-supported phone can produce roll about the optical ray; a lateral force can produce pointing error. Do not equate every structural rotation with identical image motion. Measure the actual lens attitude and translation.

For the separate steel-root illustration, `σb=32M/(πd³)` and `θ≈ML/(EI)`. At 0.30 N·m, assumed d=5 mm and free L=12 mm, nominal stress is **'''+f'{D["servo_support_screen"]["nominal_bending_stress_MPa_under_0p30Nm"]:.1f} MPa'+'''** and shaft slope **'''+f'{D["servo_support_screen"]["theta_deg_under_0p30Nm"]:.3f}°'+'''**. A spline root, screw bore, bearing seat, case or horn joint may dominate. This is not a fatigue or yield pass.

## Compliance, resonance and settling

For the declared series stiffnesses: `1/k_joint = 1/k_gear + 1/k_horn + 1/k_frame + 1/k_coupling`. Then `fn=(1/2π)√(k_joint/I)` and approximate small-signal 2% settling `ts≈4/(ζ√(k_joint/I))`.

'''+table(['Concept','Joint twist at 0.10 N·m °','Pan/tilt modal proxy Hz','Pan/tilt settling proxy s'],[[k,f'{A[k]["response_proxy"]["pan"]["twist_deg_at_0p1Nm"]:.3f}',pair([A[k]['response_proxy'][q]['natural_frequency_Hz'] for q in ['pan','tilt']],'.1f'),pair([A[k]['response_proxy'][q]['settling_2percent_s_at_zeta_0p15'] for q in ['pan','tilt']])] for k in MAIN])
 tr+='''
All values depend on assumed springs and damping. A digital servo's active loop, gear deadband, friction and saturation are not a passive linear oscillator. These figures identify a plausible resonance region for testing, not guaranteed settling times or allowable controller bandwidth. Changing damping from 0.15 to 0.05 triples the proxy settling time; changing it to 0.30 halves it. A/C share the same drivetrain stiffness assumption: the idler improves transverse support without being credited as a gear-backlash cure.

**The assumed 20 N·m/rad gearbox spring does not meet the earlier 0.15° total-joint elastic-rotation target under 0.10 N·m in any variant.** That target needs at least 38.2 N·m/rad assembled stiffness. The nominal A/C series frame/horn allocation would require about 143 N·m/rad gearbox stiffness to reach it. This is a conditional shortfall in an assumed compliance model, not a measured servo failure. It is a reason to measure powered stiffness before selecting hardware, and to avoid claiming any architecture already meets the full pointing requirement.

Backlash is presently unmeasured for every concept. A has gears, spline/horn fit and case motion; C adds an alignment-sensitive idler; B adds couplings, shaft fits and bearing seats. More independent structural support does not automatically give less reversal lost motion. Apply the same candidate servo and measure powered/unpowered reversal separately. Fatigue/life remains unknown without actual materials, support ratings, temperature and cycling data; neither a nominal stress calculation nor a short functional demonstration establishes life.
'''
 write('calculations','torque_analysis.md','Static, dynamic and structural analysis',tr)

 sens='''## Interpret the offset correctly

“CoM offset” can mean two mechanically different distances. Both requested 30/40/50/60/70 mm sweeps are shown:

1. **Perpendicular offset e** from the tilt axis: changes gravity drive torque and tilt inertia.
2. **Axial overhang L** from a support along the tilt shaft: changes bending and internal support reactions, even with zero gravity drive torque.

The baseline residual perpendicular imbalance is only 3 mm. A 50 mm servo pan radius is neither of those distances.

## Perpendicular CoM offset

For the common 275 g phone/cradle: `τg=mg e`; parallel-axis contribution `ΔI=me²`. The last column uses A's baseline tilt inertia, replaces the 3 mm payload offset with e, and adds gravity plus the baseline 0.025 N·m friction/cable allowance. It omits cross-axis coupling and is therefore a one-axis sensitivity, not the full envelope.

'''+table(['e mm','Gravity N·m','Parallel-axis I ×10⁻³','One-axis raw tilt demand at 3000°/s² N·m'],[[r['offset_mm'],f'{r["gravity_Nm"]:.4f}',mmI(r['added_tilt_I']),f'{(A["A"]["tilt_I_range"][0]-.275*.003**2+r["added_tilt_I"])*m.ALPHA+r["gravity_Nm"]+.025:.4f}'] for r in S['perpendicular_COM']])
 sens+='''
With the assumed 0.30 N·m available at 300°/s and a 2× margin, raw demand must stay below 0.15 N·m. Large 30–70 mm imbalance can consume or exceed that budget before coupling. All three architectures have almost the same gravity sensitivity because the payload is identical. B has the least residual pan acceleration margin; extra bearings do not cure tilt imbalance.

## Axial support overhang

These values use the common 275 g payload and hypothetical 12 mm internal support spacing, not an actual servo rating. Bearings, horn and frame must be evaluated together.

'''+table(['L mm','Static bending N·m','Upper internal reaction N','Lower internal reaction N'],[[r['span_mm'],f'{r["bending_Nm"]:.3f}',f'{r["upper_internal_reaction_N"]:.2f}',f'{r["lower_internal_reaction_N"]:.2f}'] for r in S['axial_support_overhang']])
 sens+='''
A is most sensitive structurally to this axial overhang. C can share the load across the cradle, provided its idler and brace are aligned/stiff. B defines an independent load path. This differs from drive-torque sensitivity to perpendicular offset, which is shared by all.

## Servo moving radius: keep phone motion in the calculation

'''+table(['Servo radius mm','Phone offset from pan mm','A neutral pan I ×10⁻³'],[[f'{r["servo_radius_mm"]:.0f}',f'{r["phone_center_offset_mm"]:.0f}',mmI(r['neutral_pan_I'])] for r in D['packaging']['pan_radius_sweep']])
 sens+='''
This sweep moves pan relative to the fixed phone/servo assembly. It has an optimum around 49–50 mm servo radius. For a truly isolated motor relocation with every other component fixed, the familiar `ΔI=m(r1²−r2²)` still applies, but that hypothetical gain cannot override shaft alignment or motor/phone interference.

## Phone mass, with rebalancing to the same 3 mm phone/cradle CoM

'''+table(['Phone g','Neutral pan I ×10⁻³','Tilt I ×10⁻³','Neutral tilt gravity N·m','Payload bending at 49 mm N·m'],[[f'{r["phone_g"]:.0f}',mmI(r['pan_I_neutral']),mmI(r['tilt_I']),f'{r["gravity_tilt_Nm"]:.4f}',f'{r["phone_cradle_static_bending_Nm"]:.3f}'] for r in S['phone_mass']])
 sens+='''
The 55 g cradle remains unchanged; the analytical rebalance translates the phone/cradle group enough to keep its combined perpendicular CoM at 3 mm. It does not certify an adjustable mount for every phone. The camera/lens and cable geometry must be remeasured for a real replacement payload.

## Servo mass, same body and position

'''+table(['Each servo g','A pan-moving mass g','Neutral pan I ×10⁻³'],[[f'{r["servo_g"]:.0f}',f'{r["pan_mass_g"]:.0f}',mmI(r['neutral_pan_I'])] for r in S['servo_mass']])
 sens+='''
Only one servo moves about pan; both remain the same assumed type. This sweep changes mass only, not torque capacity. It must not be used to claim a lighter real servo has identical performance.

## Acceleration and reversal

'''+table(['Acceleration °/s²','A max-pose pan Iα N·m','A tilt Iα N·m','Ideal +300 to −300 reversal s'],[[r['alpha_deg_s2'],f'{r["pan_inertia_torque_Nm"]:.3f}',f'{r["tilt_inertia_torque_Nm"]:.3f}',f'{r["ideal_reversal_600deg_s_time_s"]:.3f}'] for r in S['angular_acceleration']])
 sens+='''
These are inertia-only terms. Add gravity, cross-axis coupling, friction and cable before applying the margin. Doubling acceleration doubles inertia torque, but the shortened move can excite structural modes or lose camera visibility through blur/latency.

## Arm length and horn radius

For the ASSUMED equivalent hollow FDM beam, `δ=F L³/(3EI)` and `θ=F L²/(2EI)` under lateral tip force. Under a pure end moment, `θ=M L/(EI)`. E=1.5 GPa is an assumed effective modulus; print orientation and hot behavior are unverified. Do not apply lateral bending results to an axial compressive load without changing the model.

'''+table(['Arm L mm','Lateral deflection at 3 N mm','Slope at 3 N °','Rotation at 0.15 N·m °'],[[r['length_mm'],f'{r["lateral_tip_deflection_mm_at_3N"]:.3f}',f'{r["tip_rotation_deg_at_3N"]:.3f}',f'{r["end_moment_rotation_deg_at_0p15Nm"]:.3f}'] for r in S['arm_length']])
 sens+='''
For two equally loaded horn attachments at radius rh, each tangential force is `τ/(2rh)`; a bending couple likewise produces approximately `M/(2rh)` force magnitude. This is an interface-load screen, not a bolt/preload calculation.

'''+table(['Effective horn bolt radius mm','Each force at 0.15 N·m drive N','Each force at 0.30 N·m bending couple N'],[[r['bolt_radius_mm'],f'{r["each_bolt_tangential_force_N_at_0p15Nm"]:.2f}',f'{r["each_bolt_bending_couple_force_N_at_0p30Nm"]:.2f}'] for r in S['horn_radius']])
 sens+='''
A larger horn can reduce attachment force while increasing packaging radius, rotating mass and flange flexibility. It does not reduce the moment entering the output support. A very small horn trades compactness for higher interface force; avoid a single screw being the only anti-rotation feature.

## Cable force × lever arm

'''+table(['Cable force N','10 mm lever N·m','20 mm','40 mm','60 mm'],[[f'{f:.2f}']+[f'{f*l/1000:.3f}' for l in [10,20,40,60]] for f in [.05,.1,.25,.5,1,2]])
 sens+='''
0.5 N acting at 40 mm already creates **0.020 N·m**: a substantial fraction of the approximately 0.035 N·m tilt inertia torque at the target acceleration. A 1 N pull at a 95 mm port lever would create 0.095 N·m, overwhelming the cable allowance. The connector therefore needs local strain relief; the free loop must enter the moving cradle close to the axis.

Use two controlled loops: phone → restrained lead on cradle → tilt loop → pan-stage anchor → pan loop → fixed base anchor → laptop. Route the tilt loop outside the cradle/cheek sweep and keep the pan loop low. Provisionally allow a bend radius of at least 20 mm, then replace this with the actual cable's requirement and measured force. Pan ±120° is limited travel, not continuous rotation; check both extremes and reversal after repeated twists. No slip ring is assumed.

## Dominant sensitivities

- **Drive torque:** perpendicular CoM offset is the largest avoidable penalty in the requested 30–70 mm range; acceleration and payload inertia follow. Cable torque can be comparable to inertial demand.
- **Pan inertia:** motor radius matters quadratically, but whole-head mass balance prevents blindly minimizing that radius. B's outboard stack deserves attention.
- **Structural load:** A's axial overhang and internal support spacing dominate bending reactions. C's idler stiffness/alignment determine whether support sharing is beneficial.
- **Deflection:** beam length enters lateral deflection as L³, and uncertain assembled stiffness scales response directly. Bearing count alone does not determine stiffness.
- **Acceleration and settling:** the real torque-speed curve, gearbox compliance/deadband, reflected inertia and damping can overturn close model rankings. No assumed response proxy supports a lifetime or tracking guarantee.

Machine-readable numerical sweeps are in [phase2b/data](../phase2b/data). These are one-variable studies unless explicitly stated; they do not replace a coupled worst-case tolerance/load analysis.
'''
 write('calculations','sensitivity_analysis.md','Design sensitivity study',sens)

 matrix_rows=[
 ['External bearings',0,1,4],['Separate shafts / stubs',0,1,3],['Torque couplings',0,0,2],['Identical servos',2,2,2],
 ['Moving mass incl. phone/cable, g']+[f'{A[k]["pan_mass_kg"]*1000:.0f}' for k in MAIN],
 ['Pan inertia neutral → max, ×10⁻³ kg·m²']+[f'{mmI(A[k]["neutral_M"][0][0])} → {mmI(A[k]["pan_I_range"][1])}' for k in MAIN],
 ['Tilt inertia, ×10⁻³ kg·m²']+[mmI(A[k]['tilt_I_range'][0]) for k in MAIN],
 ['Static gravity drive pan / tilt, N·m']+[pair(A[k]['static_gravity_torque'],'.4f') for k in MAIN],
 ['Acceleration-only torque pan / tilt, N·m']+[pair(A[k]['maxima']['acceleration_only']) for k in MAIN],
 ['Full raw operating torque pan / tilt, N·m']+[pair(raw(k)) for k in MAIN],
 ['Local 3 N support displacement, mm (assumed springs)']+[f'{D["compliance"][k]["force_3N"]["translation_mm"]:.3f}' for k in MAIN],
 ['Local rotation at 0.15 N·m, degrees']+[f'{D["compliance"][k]["moment_0p15Nm"]["rotation_deg"]:.3f}' for k in MAIN],
 ['Backlash risk','Unmeasured gears/horn; case motion','Same gears; idler alignment added','Same gears; coupling/shaft/seat play added'],
 ['Cable drag risk','Same baseline; one open side helps routing','Same torque allowance; avoid idler brace','Same allowance; keep loops clear of fork'],
 ['Structural complexity','Two servo outputs carry load','Tilt shared; pan servo carries load','Independent supported axes'],
 ['Assembly complexity','Lowest; case saddle/horn still critical','One coaxial idler to align','Two axes, shafts, seats and couplings'],
 ['FDM print complexity','~7 functional parts; stiff servo saddle','~8; replaceable idler seat/brace','~11; multiple aligned bearing seats'],
 ['Maintenance','Inspect/replace structural servo/horn','Idler alignment plus servo service','Bearings and servos service separately'],
 ['Torque-limited pan acceleration ceiling, °/s²']+[f'{A[k]["common_acceleration_cap_deg_s2"][0]:.0f}' for k in MAIN],
 ['Main failure mode','Output seat/horn rocking or wear','Misaligned/compliant idler; pan still unresolved','Binding/seat creep/coupling compliance; greater pan inertia']]
 matrix=table(['Quantity','A — Darkhorse','C1 — Hybrid','B — Supported fork'],matrix_rows)
 write('comparisons','architecture_matrix.md','Quantitative architecture matrix',matrix+'''
All results use [the same assumptions](../calculations/assumptions.md). Counts exclude internal servo bearings/gears. Printed-part counts are functional planning estimates, not a manufacturing BOM. The local deflection estimates exclude remaining frame/base and drivetrain compliance. No backlash value has been measured, and the acceleration ceilings depend on the hypothetical actuator curve and a 2× torque margin. There is no subjective winner score.

Strongest evidence: topology, equilibrium and geometric inertia relationships. Greatest uncertainty: actual actuator output support, hot lost motion, stiffness, available torque at speed and cable forces. [Full load analysis](../calculations/torque_analysis.md) and [sensitivity study](../calculations/sensitivity_analysis.md) define the limits.
''')

 cv='''## What adding the minimum support changes

C0 is A: zero external bearings, both axes structurally supported by the servos. C1 adds one far-side tilt bearing, short stub and brace. It does not change the actuator, phone, cradle, commanded motion or pan axis.

'''+table(['Variant','External bearings','Shafts/stubs','Couplings','Moving g','Neutral pan I ×10⁻³','Structural purpose'],[
 ['A / C0',0,0,0,f'{A["A"]["pan_mass_kg"]*1000:.0f}',mmI(A['A']['neutral_M'][0][0]),'Servo-only baseline'],
 ['C1',1,1,0,f'{A["C1"]["pan_mass_kg"]*1000:.0f}',mmI(A['C1']['neutral_M'][0][0]),'Share tilt cantilever load'],
 ['C2',2,'1 tilt stub + 1 pan sleeve',0,f'{A["C2"]["pan_mass_kg"]*1000:.0f}',mmI(A['C2']['neutral_M'][0][0]),'C1 + cooperating radial pan support; thrust stays on servo'],
 ['C2P',2,1,1,f'{A["C2P"]["pan_mass_kg"]*1000:.0f}',mmI(A['C2P']['neutral_M'][0][0]),'Independent pan pair; tilt still cantilevered']])
 cv+='''
C1 costs **18 g of moving mass**, approximately **'''+f'{100*(A["C1"]["pan_mass_kg"]/A["A"]["pan_mass_kg"]-1):.1f}%'+'''**, and **'''+f'{100*(A["C1"]["neutral_M"][0][0]/A["A"]["neutral_M"][0][0]-1):.1f}%'+''' neutral pan inertia** in this allocation. It directly attacks the long tilt overhang. No calculation here proves that one bearing is universally necessary or sufficient: zero is credible only if the actual servo qualifies, and one is sufficient only if pan support also qualifies.

## Why one idler can help, and why it can hurt

The idler creates a second external reaction location across the cradle. It can reduce internal servo bearing reaction and angular compliance, but a stiff servo plus a misaligned external bearing is overconstrained. Alignment, the cradle's span stiffness and idler-seat creep must be measured. An axially accommodating idler arrangement avoids imposing unwanted thrust as the frame warms or the phone clamp changes.

The equivalent support model reduces local 3 N displacement from **'''+f'{D["compliance"]["A"]["force_3N"]["translation_mm"]:.3f} to {D["compliance"]["C1"]["force_3N"]["translation_mm"]:.3f} mm'+'''** under its declared spring assumptions. This is a hypothesis to test, not a measured improvement. The same gearbox remains in both concepts. If tooth clearance or control deadband dominates, adding the idler may add assembly work without improving image-space reversal.

## Meaning of two bearings

C2 deliberately keeps one tilt idler and adds a pan support that works with the servo. Its 25 mm effective station separation increases leverage against pan rocking. The pan servo remains the axial locator; the external support must accommodate axial motion and does not solve failed servo thrust retention. A precision fit is not assumed from an FDM pocket: use a replaceable seat and alignment adjustment.

C2P spends both bearings on independent pan support and introduces a pan spindle/coupling. It addresses thrust/overturning while leaving Darkhorse's tilt cantilever. This is meaningful only if testing identifies pan as the dominant problem. One extra pan bearing without a tilt idler similarly leaves tilt unresolved.

A single independent moment-carrying bearing unit is another possible pan repair, but it is not interchangeable with an arbitrary single small radial bearing. SKF describes double-row angular-contact arrangements that can resist combined loads and tilting moments; this supports the principle, not a selected inexpensive component or fit. [SKF discussion](https://evolution.skf.com/flexible-solutions-with-angular-contact-ball-bearings/). No such unit is silently substituted into C2's count.

## Discriminating physical test

Use one modular fixture with the **same physical servo, metal horn, dummy phone mass/inertia, cradle, cable and command trace**, first with the idler disengaged and then engaged. Keep the neutral balance and pan-axis offset unchanged. The removable brace should let the first comparison retain the same attached mass while changing support engagement; then repeat with the brace removed to measure A's actual mass advantage. Record configuration mass in each case.

1. Measure passive and powered angular play, transverse displacement and output/case rotation under the same known loads, including a 3 N transverse load and 0.15 N·m rocking couple. Resolve measurement noise below roughly 0.02° and 0.02 mm if practical; report it if not achievable.
2. Repeat small reversals and progressively approach the 300°/s, 3,000°/s² envelope within the measured actuator capability. Log output angle, lens/image error, settling, current, voltage and temperature. Use synchronized temporary instrumentation; a production encoder is not mandatory.
3. Dress the real USB cable identically and test both tilt/pan extremes. Compare connected-cable and slack/disconnected mechanical control runs without changing the payload mass allocation. Measure cable force rather than treating its absence as normal operation.
4. Repeat after warming and after an initial 10,000 reversal-event screen. Inspect change in play, fastener/horn seating and current. This screens degradation; it does not establish lifetime.

Initial acceptance targets are ≤0.5° total measured reversal lost motion and ≤0.15° additional elastic rotation under a defined 0.10 N·m load, inherited as targets rather than achieved values. If the actual servo cannot meet the basic lost-motion target, changing support topology will not fix that by itself. Pan retention/rocking is a separate gate before phone use or sustained tracking.

Advance C1 only if it measurably reduces support motion or improves hot reversal/settling enough to justify its inertia and alignment burden. Retain A if it meets the same structural/control envelope without the idler. If neither passes pan, evaluate C2/C2P/B according to the measured failure mode. No architecture is selected by appearance.
'''
 write('comparisons','A-vs-C.md','Darkhorse versus minimum-support hybrids',cv)

 bv='''## What the structural benchmark establishes

B provides an explicit payload → two tilt stubs/bearings → fork → pan spindle/pair → fixed base load path. The same servos provide torque through short alignment-tolerant couplings. Correct alignment and axial location let structural loads bypass the actuator outputs, aside from horn/coupling reactions.

This is the **lowest mechanical load-path risk** of A/C/B under the present lack of servo support ratings. It is not automatically the lowest assembly risk or the fastest tracker. Bearing seats, shaft fits, coupling torsion and hot FDM creep can still dominate.

'''+table(['Measure','A','C1','B'],[[r[0]]+r[1:] for r in matrix_rows if r[0] in ['Moving mass incl. phone/cable, g','Pan inertia neutral → max, ×10⁻³ kg·m²','Full raw operating torque pan / tilt, N·m','Local 3 N support displacement, mm (assumed springs)','Local rotation at 0.15 N·m, degrees','Torque-limited pan acceleration ceiling, °/s²']])
 bv+='''
The four-bearing topology is not intrinsically excessive: one bearing at each tilt end and a pan pair are the straightforward independent-support benchmark. What deserves challenge is the stack length and outboard motor mass. B's current assumed horn/coupling/stub stack puts its motor at 70.5 mm pan radius. That is a packaging result, not a universal requirement. If a shorter actual coupling can preserve torque transmission and alignment accommodation, rerun the same mass model.

Compressing pan support spacing is not a free size reduction. A 0.25 N·m moment produces a pure-couple reaction of 11.4 N at 22 mm spacing, 16.7 N at 15 mm, and 25 N at 10 mm, before direct force/thrust. Recessing support hardware into the stationary base may shorten the external stack while preserving useful spacing.

The local spring estimate favors B structurally; the full-joint settling proxy does not establish a dynamic advantage because the same gear stiffness, additional coupling and larger pan inertia remain. Measure settling and optical error, not just bearing count. The +30% inertia scenario reduces B's conditional pan acceleration ceiling to **'''+f'{robust["B"][0]:.0f}°/s²'+'''** under the same hypothetical actuator and margin, so the nominal 3,000°/s² target has limited robustness in this allocation.

## Printability and maintenance

Use a stationary ribbed base with a removable electronics lid that does not establish axis alignment. Keep actuator saddles replaceable. Split/capture bearing seats, provide a locating side and an accommodating side, use standard metal stubs and clamped torque interfaces, and leave access to the horn/coupling screws. Avoid tall thin bosses, unsupported precision press fits and a through-shaft that would intersect the phone.

Ribs and closed sections should carry loads into broad footprints; choose print orientations that do not place the main tensile load across weak layer interfaces. Add captive hardware where it improves assembly. Exact fits, shell thicknesses, inserts and materials require coupons after hardware selection. No precision machining, harmonic drive, belt, mandatory encoder or new actuator class is introduced here.

B earns its added mass if A/C cannot hold output stiffness/retention over temperature and cycling, or if independent replacement and future payload load justify it. The current assumptions establish a useful benchmark, not a measured benefit sufficient to select it outright.
'''
 write('comparisons','B-benchmark.md','Supported fork as structural benchmark',bv)

 summary='''## Scope and quantitative outcome

The common phone/cradle, axes, actuator envelope and motion target remove the earlier comparison's unequal payload and actuator assumptions. This phase models A, C0/C1/C2/C2P and B; it creates no new D/E branch and no manufacturing files.

'''+matrix+'''
## Interpretation

The equations support A's component/inertia advantage and B's more explicit structural load path. C1 addresses the dominant tilt cantilever with one external bearing. The same equations do not supply missing servo support ratings, gearbox play, actual stiffness or continuous duty capability.

The approximately 49 mm A/C servo radius follows from the common body envelope and a pan shift toward the total moving mass center. It does not eliminate the approximately 49 mm tilt support-to-payload overhang. Those two equal-looking numbers describe different load cases.

The appropriate next action is a controlled A/C1 support-engagement test. B supplies the reference response if independent support is required. [Decision and nine requested conclusions](../decision/architecture_selection.md) explain the gates.

## Files

- [Assumptions and provisional actuator](assumptions.md)
- [Inertia and axis placement](inertia_analysis.md)
- [Static/dynamic/structural torque analysis](torque_analysis.md)
- [Numerical sensitivity study](sensitivity_analysis.md)
- [A versus C variants and physical test](../comparisons/A-vs-C.md)
- [B benchmark](../comparisons/B-benchmark.md)
- [A concept sheet](../phase2b/sheets/A-engineering-sheet.png), [C1 concept sheet](../phase2b/sheets/C1-engineering-sheet.png), [B concept sheet](../phase2b/sheets/B-engineering-sheet.png)
- [Model inputs and outputs](../phase2b/data/results.json), [verification record](../phase2b/qa/verification.json)

The sheets show front, side, top, exploded functional groups, axes, load path, center of mass and servo/pan/tilt axes. The same geometry defines the inertia model. They are schematic engineering envelopes with unresolved fasteners, seats and cable sweep, not manufacturing CAD.
'''
 write('calculations','architecture_comparison.md','Phase 2B architecture comparison',summary)

 decision='''## Stage outcome

**The minimum-component candidate is A; the minimum-support candidate is C1; B remains the structural benchmark.** The available evidence cannot yet qualify the servo outputs or establish continuous tracking performance, so this stage defines a testable selection boundary rather than a subjective winner.

## 1. What the calculations establish with high confidence

Conditional on the declared geometry and masses, equilibrium and rigid-body dynamics agree. Lower perpendicular payload imbalance reduces gravity torque; shorter axial overhang reduces output bending; moving the motor inward reduces its inertia contribution only if the rest of the head is also accounted for. The same phone and cradle dominate tilt inertia in all three concepts. A single well-aligned idler provides a new reaction location and can reduce the long tilt cantilever load.

These are high-confidence mechanical relationships, not high-confidence numerical predictions for unspecified hardware. The mass allocations, torque curve, compliance and cable forces are still assumed.

## 2. What remains uncertain

Actual servo output construction/rating, horn stiffness and retention, torque-speed and duty capability, gear/shaft play, thermal behavior, reflected inertia, frame/seat compliance, idler alignment, real cable torque, usable travel, collision clearance and sensor/video latency. Local spring deflections and modal settling estimates are hypotheses. No life prediction or continuous-operation qualification has been made.

The deliberately assumed gearbox compliance also misses the 0.15° elastic-rotation target at 0.10 N·m for all three mechanisms; a bearing upgrade alone cannot resolve that. The cyclic RMS screen exceeds the assumed continuous pan torque envelope after the 2× margin. These are unresolved performance gates, not details to defer until after manufacture.

## 3. Lowest mechanical risk

**B has the lowest structural load-path risk** because independent supports can carry payload reactions without relying on unqualified actuator output seats. It has greater alignment/interface complexity and less pan acceleration margin. The distinction matters: structural confidence is not a claim of lower total project risk.

## 4. Lowest moving inertia

**A** in the controlled model: **'''+f'{A["A"]["pan_mass_kg"]*1000:.0f} g'+''' pan-moving mass and **'''+f'{mmI(A["A"]["pan_I_range"][0])}–{mmI(A["A"]["pan_I_range"][1])} ×10⁻³ kg·m²'+''' pan inertia over the tilt range. C1 is **'''+f'{A["C1"]["pan_mass_kg"]*1000:.0f} g'+'''; B is **'''+f'{A["B"]["pan_mass_kg"]*1000:.0f} g'+'''. The same payload makes their tilt inertias nearly equal. The approximately 49 mm motor radius is a preliminary packaging target; 40 mm does not minimize the whole head's inertia.

## 5. Lowest component count

**A:** two servos, zero external bearings, zero separate shafts and zero torque couplings. Internal servo bearings/gears still exist. C1 adds one bearing and one short stub; B uses four external bearings, three shafts/stubs and two torque couplings. A lower count does not establish adequate output support life.

## 6. Strongest structural support

**B** offers the most explicit independent support arrangement. C1 can substantially improve tilt support at small moving-mass cost, but pan remains servo-supported. C2 can help pan rocking while still leaving thrust retention on the servo. The equivalent stiffness model favors support sharing, subject to alignment and real assembled stiffness.

## 7. Greatest sensitivity to CoM offset

For **perpendicular tilt imbalance**, A/C/B have essentially the same gravity-torque sensitivity because they carry the same payload. For **axial support overhang**, A's unsupported tilt is most sensitive in output bending/internal bearing reaction. For **pan inertia and available acceleration margin**, B's outboard mass and higher baseline inertia leave the least reserve. There is no physically sound single ranking that merges these different offsets.

## 8. Physical test that discriminates between A and C

Run the same actuator, dummy payload, balance, cable and command profile with the idler disengaged and engaged on one fixture. First keep mass unchanged to isolate support; then remove the unused brace to measure A's true inertia advantage. Measure support motion, powered/unpowered lost motion, lens/image error, settling, current and temperature. Repeat at travel extremes and hot after cycling. [Detailed protocol](../comparisons/A-vs-C.md).

The first engineering test should be **this A/C1 support-and-reversal comparison**, starting with controlled static loading and low-speed motion. It directly tests the main unknown that separates them. It does not require committing to a final printed head or mandatory production encoder.

## 9. Information required before detailed CAD

- Actual phone/case mass, dimensions, combined CoM, active lens location, FOV/video crop and USB connector/cable envelope.
- One candidate servo used identically across concepts: dimensional drawing, spline/horn, actual travel, supply/current, loaded torque-speed response, readback behavior and output-load/support information.
- Required motion profile, target angular rate, acceleration/jerk, allowable lost motion/settling, tracking duty, camera exposure/latency and reacquisition range.
- Real cable force/torque over angle; fixture measurements of output/seat/frame stiffness, backlash and hot response.
- Bearing/shaft/horn interfaces if support is needed; print volume, filament, orientation, dimensional repeatability and fit coupons.

## Minimum viable mechanism and decision boundary

The smallest **candidate** is the balanced, offset-pan, direct-drive A with modular case saddles and controlled USB loops. It becomes mechanically credible only when its actual output support, lost motion and duty envelope meet the common test requirements. The smallest established **support modification** is C1's one tilt idler. If A fails tilt support but C1 passes without excessive preload or settling penalty, C1 is justified. If pan is the failure, choose the support arrangement that addresses that measured failure; do not add bearings by habit. If independent support is needed on both axes, use B as the benchmark and optimize its actuator stack before adding complexity.

No architecture is released for manufacture, no servo is selected for purchase, and no STL/STEP or fabrication dimensions are supplied. Earlier studies and references remain preserved. The next recommendation is the discriminating test, followed by the team's architecture decision using measured results.
'''
 write('decision','architecture_selection.md','Architecture selection boundary and next engineering test',decision)
 (R/'README.md').write_text('''# Phase 2B — quantitative architecture selection

Start with [architecture selection and next test](../decision/architecture_selection.md) and [quantitative comparison](../calculations/architecture_comparison.md).

This folder contains the new model, numerical results, CSV sensitivities, three engineering sheets and verification evidence. All inputs that are not measured are labeled ASSUMED. Previous studies and references are preserved. No manufacturing CAD or purchase decision is made.

Reproduce from the local project root:

```sh
python3 Phase2-Architecture/phase2b/source/model.py
python3 Phase2-Architecture/phase2b/source/write_reports.py
python3 Phase2-Architecture/phase2b/source/draw_sheets.py
python3 Phase2-Architecture/phase2b/source/verify.py
```

Only new Phase 2B outputs are written. Do not run legacy study/drawing generators for this stage.
''')
 print('Wrote requested analysis, comparison and decision files.')
if __name__=='__main__':main()

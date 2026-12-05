# Actuator requirements

**PRELIMINARY ENGINEERING ESTIMATE — 27 September 2026.** Analytical loads and packaging hypotheses, not measured performance or fabrication dimensions. No hardware is selected.

The required drive torque is modest compared with many advertised stall torques. The unresolved requirements are **loaded speed, repeated reversals, output support stiffness and thermal duty**. Pan carries the complete moving head; tilt carries the phone/cradle assembly. They need separate qualification even if the same model is ultimately used.

## Common inputs and status

| Input | Value / status |
| --- | --- |
| Motion target | 300°/s = 5.236 rad/s; 3000°/s² = 52.360 rad/s² on EACH axis; user target |
| Travel | Pan ±120°, tilt ±60°; ASSUMED, inherited from Phase 2B |
| Payload | Phone 220 g, 78 × 9 × 160 mm; cradle 55 g; all ASSUMED |
| Payload balance | Phone centre (0,5.5,0) mm; phone + cradle COM (0,3,0) mm; ASSUMED |
| Axes | Tilt X through O; camera looks +Y; pan Z through X = −18.5 mm; deck Z = −112 mm; ASSUMED |
| Optics / USB | Camera (26,10,67) mm; USB port (0,5.5,−80) mm; plug end Z = −95 mm; ASSUMED |
| Common actuator baseline | 75 g moving tilt actuator; stationary pan actuator excluded from moving mass; 38 × 20 × 40 mm oriented envelope; ASSUMED |
| Extra moving cable mass | 4 g tilt lead + 4 g pan service-loop allocation; ASSUMED |
| Cable torque reserve | 0.030 N·m pan; 0.020 N·m tilt; ASSUMED adverse direction, not a cable measurement |
| Friction pan / tilt | A 0.010 / 0.005; C1 0.011 / 0.006; B 0.015 / 0.008 N·m; ASSUMED |
| Reflected motor/gear inertia | 25 × 10⁻⁶ kg·m² per axis, ASSUMED; actual values unknown |
| Drive margin | 2 × total operational torque demand, including cable and friction; separate 2 × structural-load screen |
| Model | Distributed boxes/cylinders, parallel-axis theorem, coupled rigid-body dynamics; detailed body list in data/analysis.json and preserved Phase 2B model |

Pan is assumed vertical on a stationary base. Base tilt, impact, dropped phone, cable snag, hard-stop collision and rotor gyroscopic effects are outside this envelope. The margin is an engineering reserve, not a fatigue or impact certification.

## Equations and interpretation

For coordinates q = [pan, tilt], use **τ = M(q) q̈ + C(q,q̇) + g(q) + τfriction + τcable**. Box centroid inertia about X is m(Y²+Z²)/12; translate it with I = ICOM + m d². The moving phone is not treated as a point mass.

For tilt angle θ, Cpan = M′ₚₚ ωpan ωtilt + M′ₚₜ ωtilt²; Ctilt = −½ M′ₚₚ ωpan². Gravity is gpan = 0, gtilt = Σ mi g [Rₓ(θ) ri]Y, using the rotated position of each tilt-stage body. Thus a balanced tilt axis can have small drive gravity torque while its output still carries substantial cantilever bending.

The table scans θ = −60…60° in 2° steps, each velocity at −300/0/+300°/s and each acceleration at ±3000°/s². Values are **component envelopes**, not a single trajectory. “Raw peak” is the minimum capacity screen for this assumed envelope, before reserve; it is not a proven mathematical minimum over every feasible motion. Margined torque must be available at the demanded speed, including close to 300°/s. Source code records the maximizing states.

| Concept | Axis | Max I (10⁻³ kg·m²) | Acceleration Mα (N·m) | Velocity coupling (N·m) | Peak dynamic Mα+C (N·m) | Gravity max (N·m) | Raw total peak (N·m) | Required with 2× margin (N·m) |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| A | PAN | 1.0704 | 0.0569 | 0.0176 | 0.0719 | 0.0000 | 0.1119 | 0.2238 |
| A | TILT | 0.6755 | 0.0364 | 0.0086 | 0.0449 | 0.0086 | 0.0754 | 0.1509 |
| C1 | PAN | 1.1596 | 0.0616 | 0.0176 | 0.0766 | 0.0000 | 0.1176 | 0.2351 |
| C1 | TILT | 0.6755 | 0.0364 | 0.0086 | 0.0449 | 0.0086 | 0.0764 | 0.1529 |
| B | PAN | 1.4885 | 0.0788 | 0.0176 | 0.0938 | 0.0000 | 0.1388 | 0.2776 |
| B | TILT | 0.6757 | 0.0364 | 0.0086 | 0.0449 | 0.0086 | 0.0784 | 0.1569 |

The individual maxima cannot simply be added: their signs and maximizing poses differ. Raw total peak includes gravity, friction and USB reserve. The diagonal-only Iα values are slightly smaller than the tabulated acceleration demand because the latter includes cross-axis acceleration. A and C1 retain essentially the same tilt inertia; their pan inertia differs.

## Continuous operation is a duty specification

Velocity and acceleration limits alone do not define continuous torque. To make the requirement reviewable, define a repeating cycle, with t in seconds: **qpan = 30° sin(10t), qtilt = 30° cos(10t)**. Period = 0.628 s; each axis reaches 300°/s and 3000°/s². This is a new full-target duty case; the earlier Phase 2B cycle used only 20° tilt amplitude.

A conservative mechanical proxy is τRMS = √mean[(|Mα+C+g| + friction + cable)²]. The continuous test requirement is 2τRMS at this motion and the specified ambient/cooling. It is **not** a motor winding thermal model: no-load current, gear losses, current limiting, regeneration and servo control losses must be measured.

| Concept | Axis | Hold raw (N·m) | Hold with 2× | Full-cycle RMS raw | Continuous cycle qualification, 2× RMS | Conservative all-envelope continuous torque bound |
| --- | --- | --- | --- | --- | --- | --- |
| A | PAN | 0.0300 | 0.0600 | 0.0659 | 0.1318 | 0.2238 |
| A | TILT | 0.0286 | 0.0572 | 0.0530 | 0.1060 | 0.1509 |
| C1 | PAN | 0.0300 | 0.0600 | 0.0700 | 0.1401 | 0.2351 |
| C1 | TILT | 0.0286 | 0.0572 | 0.0539 | 0.1079 | 0.1529 |
| B | PAN | 0.0300 | 0.0600 | 0.0857 | 0.1713 | 0.2776 |
| B | TILT | 0.0286 | 0.0572 | 0.0559 | 0.1118 | 0.1569 |

Hold includes the adverse static cable torque; no friction assistance is credited. The last column is a deliberately stronger alternative if arbitrary tracking duty must be allowed indefinitely. Even that torque bound is not a complete thermal specification at speed. An intermittent duty fraction D can be screened with τRMS,mix = √[D τRMS,active² + (1−D) τhold²], then apply the 2× margin. Do not silently replace this with “20% of stall is continuous.”

## Reversal and control requirements

At the target acceleration, 0→300°/s takes 0.100 s and 15°; +300→−300°/s takes at least 0.200 s. During reversal the head travels another 15° before stopping. Schedule deceleration inside the travel limits. Acceleration changes sign; reversal torque is not automatically 2Iα. The **torque step** from +α to −α is 2Mα, before friction reversal; an instantaneous velocity flip would demand unbounded acceleration and is excluded. A finite jerk ramp must be added and tested for settling.

| Concept | Pan inertial torque step 2\|Mα\| (N·m) | Tilt inertial torque step (N·m) | Pan moving mass (g) | Tilt moving mass (g) |
| --- | --- | --- | --- | --- |
| A | 0.1138 | 0.0727 | 425 | 287 |
| C1 | 0.1231 | 0.0727 | 443 | 290 |
| B | 0.1576 | 0.0727 | 506 | 301 |

Use synchronized pan/tilt commands and timestamped feedback; start with an ASSUMED 100 Hz command/measurement target. A bus baud rate, PWM refresh rate or 12-bit encoder resolution does not establish servo bandwidth, backlash or end-to-end camera latency. At 300°/s, 10 ms of uncompensated delay is 3°; the future prediction loop must budget camera exposure, detection, transport and actuator lag.

Retain a provisional mechanical goal of <0.15° elastic error at 0.1 N·m, requiring assembled rotational stiffness >38.2 N·m/rad. Backlash needs a separate optical-error allocation; published 0.25° or 0.5° gear play already exceeds 0.15° and cannot be cancelled by merely adding the C1 idler. Phase 2B’s assumed drive spring predicted approximately 16–23 Hz modes; these are test hypotheses, not measured bandwidth. Measure ring-down and frequency response before choosing control gains.

## Unknown actuator inertia sensitivity

| Assumed reflected I per axis (kg·m²) | Added acceleration torque relative to baseline (N·m) | Added 2× torque reserve requirement (N·m) |
| --- | --- | --- |
| 0.000000 | -0.0013 | -0.0026 |
| 0.000025 | 0.0000 | 0.0000 |
| 0.000100 | 0.0039 | 0.0079 |
| 0.000500 | 0.0249 | 0.0497 |

These are scenarios, not measured servo inertias. Published whole-actuator CAD inertia is not the same as motor inertia reflected through the gearbox. Pan and tilt actuator rotor data or an acceleration identification test are still required.

## Real actuator packaging recalculation

Each row uses the same candidate in A and C1, identical phone/cradle/axes/cable assumptions, and the same unknown reflected inertia. Only the moving tilt servo envelope, mass and replaceable shoe change. A stationary pan servo contributes no moving case mass. XC430-W150 and XC430-T150BB have the same published 65 g envelope; their support arrangements differ. Waveshare’s 68 g listing may include accessories/package: it is used as a conservative **ASSUMED installed allocation**, not a verified bare-servo mass.

| Tilt actuator envelope | Concept | Pan mass g | Servo centre radius mm | Max pan I ×10⁻³ | Pan 2× peak N·m | Tilt 2× peak | Pan 2× cycle RMS | Tilt 2× cycle RMS |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| D954SW | A | 418 | 53.0 | 1.0873 | 0.2255 | 0.1509 | 0.1330 | 0.1060 |
| D954SW | C1 | 436 | 53.0 | 1.1765 | 0.2369 | 0.1529 | 0.1413 | 0.1079 |
| XC430-W150 | A | 417 | 46.5 | 1.0372 | 0.2203 | 0.1509 | 0.1295 | 0.1060 |
| XC430-W150 | C1 | 435 | 46.5 | 1.1263 | 0.2316 | 0.1529 | 0.1377 | 0.1079 |
| XM430-W210 | A | 434 | 46.5 | 1.0767 | 0.2244 | 0.1509 | 0.1322 | 0.1060 |
| XM430-W210 | C1 | 452 | 46.5 | 1.1659 | 0.2358 | 0.1529 | 0.1405 | 0.1079 |
| ST3215-HS-68g-envelope | A | 420 | 48.0 | 1.0543 | 0.2221 | 0.1509 | 0.1307 | 0.1060 |
| ST3215-HS-68g-envelope | C1 | 438 | 48.0 | 1.1435 | 0.2334 | 0.1529 | 0.1389 | 0.1079 |

The 37/34/35 mm shaft-depth envelopes, 9/4/5 mm horn-to-case stacks, uniform-density case COMs and 10 g replaceable shoes are declared in [ACTUATOR_INTERFACE.md](ACTUATOR_INTERFACE.md). Stack and bearing locations remain hypotheses. These results establish sizing requirements; they do not establish candidate acceleration capability.

For a known torque-speed curve, a conservative simultaneous-axis acceleration capacity is **αcap,j = [τavailable,j(ω)/2 − |Cj| − |gj| − frictionj − cablej] / Σk |Mjk|**. Until loaded curves, internal inertia and firmware limits are verified, report acceleration as “requires test”, not as a guaranteed number derived from stall torque.

Read [SERVO_SHORTLIST.md](SERVO_SHORTLIST.md) for hardware evidence, [DARKHORSE_LOAD_ANALYSIS.md](DARKHORSE_LOAD_ANALYSIS.md) and [C1_LOAD_ANALYSIS.md](C1_LOAD_ANALYSIS.md) for structural loads. Reproduce with `python3 Phase2-Architecture/actuator-study/source/analyse.py` and then `python3 Phase2-Architecture/actuator-study/source/write_reports.py` from the project root.

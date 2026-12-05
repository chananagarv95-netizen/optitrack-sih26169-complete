# A — structural qualification of the servo-only architecture

This is a preliminary load screen, not a selected-servo calculation or a service-life claim. Reproduce the nominal values with `python3 Phase2-Architecture/calculations/model.py` from the local project root. Raw inputs and outputs are in [estimates.json](estimates.json).

## Geometry and load distinction

The proposed phone is 220 g, 160 × 78 × 9 mm, portrait. The removable cradle and its fasteners contribute 55 g, giving **275 g tilt-moving mass**. A shortened horn stack places its CoM approximately **46 mm along the tilt axis from the servo horn support plane**, versus the previous 55 mm assumption. The residual **perpendicular** imbalance is separately assumed to be **3 mm** after sliding adjustment. Those distances cause different moments.

The payload sits near the tilt axis. The servo case is stationary relative to the pan-moving cheek; its output and broad metal horn directly support and rotate the cradle. The pan servo carries the complete 412 g upper assembly. There are **zero external bearings and zero separate rotary shafts**. Internal servo bearings and gears still exist, and their construction is presently unknown.

## Static and dynamic screening values

| Quantity | Calculation | Nominal result |
|---|---|---:|
| Tilt radial weight | 0.275 × 9.81 | 2.70 N |
| Tilt static cantilever moment | 2.698 × 0.046 | 0.124 N·m |
| Selected 3g transverse screen | 3 × 2.698 | 8.09 N |
| Bending under that screen | 8.093 × 0.046 | 0.372 N·m |
| Combined-axis screening moment | Rounded qualification case including modest coupling allowance | 0.45 N·m, chosen rather than proven worst case |
| Gravity drive torque | 0.275 × 9.81 × 0.003 | 0.0081 N·m |
| Tilt inertia | Phone rectangular inertia + cradle allowance + imbalance | 0.622 × 10⁻³ kg·m² |
| Inertial drive torque at 3,000°/s² | I × 52.36 | 0.0326 N·m |
| Total tilt drive demand | Inertia + gravity + assumed 0.025 N·m cable/friction | 0.0657 N·m |
| Pan static axial weight | 0.412 × 9.81 | 4.04 N |
| Chosen 3g pan axial screen | 3 × 4.042 | 12.13 N |
| High-tilt pan inertia allowance | Model value, including phone orientation effect | 1.373 × 10⁻³ kg·m² |
| Pan drive demand at 3,000°/s² | I × 52.36 + assumed 0.040 N·m cable/friction | 0.112 N·m |

At the nominal 46 mm span and 275 g payload, static bending is approximately **19% below the Phase 1A 0.154 N·m assumption**. This is a geometric/mass-budget comparison, not evidence of a stronger fabricated joint. A 300 g phone with the same 55 g cradle raises the static moment to about 0.160 N·m and the 3g screen to 0.481 N·m. Unknown phone mass can consume the apparent improvement.

Angular acceleration of 3,000°/s² produces 4.19 m/s² tangential acceleration at an 80 mm extremity. At 300°/s, centripetal acceleration there is 2.19 m/s². These distributed loads influence inertia, local retention, bending and vibration. They do not mean the combined balanced payload CoM experiences 3g. The 3g case above is a deliberately separate transverse screening case; it is not a prediction of normal operating acceleration, a shock rating or a substitute for combined multibody dynamics.

## Pan overturning and axial loads at tilt

With a provisional whole-head CoM offset of 20 mm, pan gravity overturning is 0.412 × 9.81 × 0.020 = **0.081 N·m**. At the stated speed/acceleration, combined horizontal CoM force is about **0.49 N**. At 100 mm effective height that adds about **0.049 N·m**. Tilt reaction can add about **0.066 N·m** in a horizontal direction. Use **0.20–0.30 N·m** as an initial pan combined-moment screen, then replace it with measured CoM and pose-dependent reactions. A favorable static neutral pose does not establish all-pose loading.

Gravity has no axial component along the ideal horizontal tilt axle at rest. During pan, the overhung mass has centripetal acceleration along and transverse to that axle. For a simple radial 46 mm placement at 300°/s, mω²r is about **0.35 N**; tangential pan acceleration gives about **0.66 N**. Orientation, actual pan offset and cable pull alter these components. Check tilt output axial retention in both directions, including measured cable force; do not treat zero static axial weight as zero operating axial load.

## Servo construction and shaft/horn screen

If there are two internal support stations 12 mm apart and the weight acts 46 mm outside the upper station, ideal radial reactions are approximately **+13.0 N / −10.3 N**, increasing to **+39.1 N / −31.0 N** in the separate 3g screen. Actual bearing spacing, support type, housing stiffness and retention must be obtained or inspected; a “dual ball bearing” label does not specify their capacity under this wrench.

For illustration only, a solid steel output root under **0.45 N·m bending**, with E = 200 GPa and 12 mm unsupported length, gives:

| Assumed root diameter | Nominal bending stress, 32M/(πd³) | Tip angle, ML/(EI) | Tip displacement, ML²/(2EI) |
|---|---:|---:|---:|
| 5 mm | 36.7 MPa | 0.050° | 0.0053 mm |
| 4 mm | 71.6 MPa | 0.123° | 0.0129 mm |

These are not strength passes. A screw bore, spline root, fillet, hardened surface, bearing fit or deformable top-case seat can dominate. Apply actual section properties and stress concentrations once hardware is selected. Combined torsion, reversing mean/alternating stresses and material endurance data are required for fatigue assessment.

Use a purchased metal horn matched to the exact spline and retention screw. A broad cradle interface and two separated attachment bolts resist twisting. At a 12 mm effective bolt-couple spacing, 0.45 N·m corresponds to about **37.5 N** force-couple magnitude before joint preload and stress concentration. This is a load-path illustration, not a screw or printed-boss specification. Mount through the case ears into a close-fitting saddle without crushing the housing; the output loads must reach the base without levering small isolated printed tabs.

## Backlash, deflection, vibration and life

Zero added bearings eliminates several interfaces, but leaves gearbox lost motion, spline fit, horn seating, shaft rocking, case deflection, mounting-tab flexure and FDM creep. Measure powered and unpowered reversal separately. Structural elasticity is reversible compliance, not gear backlash; motor control deadband is another phenomenon. Do not combine them into an unexplained single advertised number.

Retain the proposed full-joint lost-motion target of **≤0.5°** and elastic-rotation allocation of **≤0.15° under 0.10 N·m**. The latter needs about 38.2 N·m/rad stiffness. With a 1.4 × 10⁻³ kg·m² inertia, a single spring-inertia approximation gives about 26 Hz natural frequency; the real first mode may be lower due to the base, servo case or cable. Measure a low-amplitude frequency response before increasing tracking gains. PWM refresh rate is not mechanical bandwidth.

**Expected life is unknown.** No B10 bearing life, spline wear rate, gear wear curve, FDM fatigue allowance or thermal duty data is available for the unspecified servo. Do not invent a cycle count as a lifetime prediction. Proposed qualification: 10,000 reversals for early screening, then 100,000 for a shortlisted build, with before/after play and stiffness measurements, plus a 60-minute mixed tracking/search run. At two reversal events per second, 100,000 events take about 13.9 hours; one complete back-and-forth cycle contains two events. Passing this test only supports the tested load, temperature and motion profile.

## Minimal intervention ladder

| Measured problem | Minimum corrective action | What it does not solve |
|---|---|---|
| Tilt shaft/case rocking or cantilever flex | Add one opposite-side idler, short stub and removable brace: **Concept C**, about +18 g pan-moving allocation | Gear backlash, weak horn fit, pan axial retention |
| Pan output lift, tilt-reaction rocking or mounting-case creep | Add a retained pan bearing pair and short spindle; keep the existing tilt arrangement if it passed | Tilt gearbox play or USB drag |
| Gear lost motion / thermal hunting | Improve actuator quality, horn fit, response tuning or demanded trajectory | More bearings do not remove internal tooth clearance |
| Printed cheek twist | Deeper local rib/closed section, improved layer orientation and shorter load path | It does not strengthen the servo’s output seat |
| Cable torque dominates | Reroute two service loops, reduce connector lever arm and measure torque | A more powerful motor does not prevent USB fatigue |

The servo-only design remains a serious candidate. The reference images motivate investigating it; they do not qualify it. Published output-load ratings, or a representative fixture test with sacrificial hardware, must close this gap before trusting a phone to prolonged aggressive motion.

Sources used as examples of specification quality: [Savox speed/travel/construction sheet](https://cms.teamsavox.com/wp-content/uploads/2025/06/SW-1210SGP_SpecSheet.pdf); [ROBOTIS external-load and performance documentation](https://emanual.robotis.com/docs/en/dxl/x/xh430-w350/). Neither is the selected actuator or a transferable rating for Darkhorse.

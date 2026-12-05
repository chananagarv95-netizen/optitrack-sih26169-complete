# Technical comparison — no overall winner

| Item | A | B | C | D | E |
| --- | --- | --- | --- | --- | --- |
| Support topology | Servo outputs only | Independent pan + tilt | Pan servo; tilt servo + idler | Independent outputs + supported belt input | Passive Z-X support + two parallel rods |
| Actuator placement | One base, one on pan | One base, one outboard on pan | One base, one on pan | One base, one inboard on pan | Both fixed to base |
| Acceleration potential | Strong if outputs stiff | More pan inertia; stable support | Near A with less tilt bending | Much lower tilt inertia; higher upright yaw inertia | Low head inertia; Jacobian/actuator limits |
| Stiffness confidence | Unknown output seat/case | Best benchmark if aligned | Improved tilt; pan still unknown | Good frame potential; belt twist | Rod compliance and geometry-dependent stiffness |
| Lost-motion risk | Servo gears/horn/print | Servo + couplings + fits | Servo + horn + idler alignment | Servo + belt/hubs + fits | Servo + 4 spherical ends + threads |
| Wide reacquisition | Target ±120° pan, conditional | Target ±120° pan, conditional | Target ±120° pan, conditional | Target ±120° pan, conditional | Only ±20° sampled local sector |
| Print/assembly | Few parts; case saddle critical | Alignment/fit work | One added alignment axis | Split base, belt alignment/tension | Split base, joints, rods, model calibration |
| Reliability uncertainty | Output life and gear wear | Seats/couplings; most predictable | Pan life and idler coaxiality | Belt tension/wear/servo heat | Joint articulation, branch/clearance, backlash |
| Encoder integration | Feedback servo or support upgrade | Tilt stub; pan drive adapter | Tilt idler; pan support upgrade | Driven tilt stub after belt | Both passive output axes; adapters |
| Maintenance | Horn/servo/frame inspection | Independent bearing/servo replacement | Servo + idler accessible | Belt/shaft tension service | Rod threads/joints + calibration |
| Scalability | Limited by servo support | Strongest general payload platform | Moderate; add pan support if needed | Strong tilt specialization | Geometry must be requalified for new payload |
| Reason to shortlist | Fewest parts, meaningful hypothesis | Structural/control benchmark | Minimum-support balance | Tilt-dominant motion and suitable FOV | Bounded research into fixed actuators |

## Estimated inertia and joint demand

| Concept | Pan I neutral → high-tilt allowance | Tilt I | Joint pan / tilt demand |
| --- | --- | --- | --- |
| A | 0.756 → 1.373 | 0.622 | 0.112 / 0.066 N·m |
| B | 1.295 → 1.925 | 0.636 | 0.141 / 0.067 N·m |
| C | 0.822 → 1.438 | 0.622 | 0.115 / 0.066 N·m |
| D | 1.224 → 1.455 | 0.236 | 0.116 / 0.045 N·m |
| E | 0.514 → 1.163 | 0.655 | 0.101 / 0.068 N·m |

Inertias are ×10⁻³ kg·m². Demand uses 3,000°/s², 3 mm tilt imbalance and assumed cable/friction allowances. It is not a continuous servo rating. E values are output-joint demands, not individual servo torques. High-tilt pan values are conservative comparison allowances; E does not have that broad tilt travel, so its allowance is not a realized pose result. ±30% inertia uncertainty prevents close numeric rankings.

## Meaningful distinctions

A and C deliberately share a minimal platform so the added idler can be tested as a controlled comparison. B changes the support boundary on both axes. D changes orientation, actuator location and torque transmission. E changes from independent axis actuation to coupled parallel actuation with both motors fixed. These are mechanical distinctions, not cosmetic variants.

D offers about 62% lower modeled tilt inertia than A, but about 62% higher neutral pan inertia. It is a specialist, not an unconditional high-speed winner. E has the least allocated pan-moving mass, yet its local travel and actuator-speed mapping can make it unsuitable for the primary reacquisition demonstration.

## Which deserve detailed engineering next?

1. **A and C together:** highest-value first engineering study. Use the same candidate actuator, dummy payload, horn and trajectory to isolate the value of one idler. First close output-load, backlash, cable and thermal uncertainties.
2. **B as the supported benchmark:** progress if predictable continuous use or heavier sensors matter, or A/C output support fails. Retain its stiffness comparison even if A/C wins on parts.
3. **D conditionally:** progress if measured target motion and active camera FOV justify prioritizing tilt acceleration. Compare belt settling and yaw response before accepting extra hardware.
4. **E as a research branch:** kinematically interesting and materially different, but not ready for the required broad reacquisition envelope. Solve joint articulation, collision and speed mapping before any detailed CAD.

Best minimal-component candidate: A. Best mechanically supported benchmark: B. Best minimal-support balance: C, conditional on pan qualification. Best tilt-acceleration specialist: D. Most unconventional actuation: E. B is also the most straightforward general platform for payload upgrades; novelty alone does not establish upgradeability. The team still chooses the architecture.

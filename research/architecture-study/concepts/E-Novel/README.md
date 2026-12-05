# E — NOVEL

## Twin-base-actuator parallel pointing head

Original Phase 2 engineering concept. No selected actuator or manufacturing CAD. Numerical values are estimates unless explicitly described as model results.

[Front](front.png) · [Right Side](right-side.png) · [Rear](rear.png) · [Top](top.png) · [Exploded](exploded.png) · [Axes Load Path](axes-load-path.png)

![Six-view concept sheet](six-view-sheet.png)

## Mechanical idea

Two servos remain fixed to the base. Each horn drives a pushrod with spherical ends attached to the back of a moving payload bridge. A passive, bearing-supported Z-X pan/tilt structure constrains the output to two rotations. This is **parallel actuation of a passive serial support**, not a renamed three-axis stabilizer.

## Load path and real component count

Payload gravity and side loads primarily reach the base through two tilt bearings and the pan pair. Drive forces travel through the two pushrods into fixed servo horns and case mounts. Four spherical rod ends are additional purchased bearings: eight external bearings in total, plus three rotary shafts and two separate links. There are no separate torque couplings or belts.

## Why investigate it

No complete servo rides on pan or tilt. Estimated pan-moving mass is 390 g and neutral pan inertia 0.514 × 10⁻³ kg·m². It explores a different route to low inertia that the reference serial arms do not offer. The pushrods and their constraints are the price of moving both motors off the head.

## Actual kinematic evidence

The provided original closure model evaluates 1,681 poses over pan/tilt ±20° at 1° spacing. All have inverse solutions on the sampled near-neutral branch. Maximum sampled Jacobian condition number is 3.17 and required servo angles span roughly −33.1° to +37.4°. This is a numerical position/first-order result, not a collision-free manufactured workspace or continuous singularity proof.

## Serious limitations

The same grid demands up to 25.3° base rod-end misalignment and 19.1° at the payload for the depicted stud orientation. Choose and verify suitable joints/spacers or shrink the workspace. Simultaneous 300°/s on both output axes can demand ~822°/s at an actuator in the sampled model. Low moving mass does not remove this speed mapping or servo gearing inertia. This geometry does not meet the broad ±120° pan reacquisition target.

## Backlash, stiffness and failure

Four spherical interfaces, adjustable rod threads and servo gears add clearance. A 0.05 mm effective link-length error over a 50 mm leverage is already about 0.057° before Jacobian amplification. Near singular configurations, forces and errors amplify. Horns also carry link reaction loads; the actuators are stationary, not structurally unloaded. Buckling, joint articulation, branch changes, rod/frame collisions and calibration drift require tests.

## Role in this project

Research branch for rapid local tracking in a known sector, only if wide-area reacquisition is not required for that demonstration. Do not secretly add a third pan motor to rescue its coverage and still call it a two-servo design. Retain accessible output encoder pads to observe both passive axes. Highest control/calibration complexity of this set.

## Envelope, mass and assembly

| Item | Estimate |
| --- | --- |
| Base footprint | 220 × 200 mm |
| Height / tilt-axis height | 275 / 187 mm |
| Approximate overall neutral width | 240 mm; cable sweep needs additional space |
| Phone orientation | portrait |
| Printed mass | 270 g |
| Pan-moving / tilt-moving mass | 390 / 280 g; tilt is a subset |
| Mechanical mass excluding / including phone | 1.25 / 1.47 kg, includes both servos and 600 g ballast |
| Assembly after good prints | 5–8 h + kinematic calibration |
| Mechanical budget | ₹9,400–19,800; planning allowance, not quote |

## Explicit component budget

| Item | Count |
| --- | --- |
| Servos | 2 |
| Rotary support bearings | 4 |
| Spherical rod-end bearings | 4 |
| Separate rotary shafts / stubs | 3 |
| Pushrods | 2 |
| Torque couplings | 0 |
| External meshing gears | 0 |
| Belts / pulleys | 0 / 0 |
| Metal servo horns/adapters | 2 |
| Shaft collars / retainers | 4 |
| Printed parts | 13 |
| Screws / bolts | 48 |
| Nuts / inserts | 28 |
| Washers | 30 |
| Total fastener pieces | 106 |
| ESP32 / power distribution / external servo supply | 1 / 1 / 1 common assemblies |
| USB video / controller command link | 1 / 1 |
| Mandatory encoders / roll motors | 0 / 0 |

Fastener totals include the assumed horn, coupling and collar screws; they are provisional counts, not a released BOM. Internal servo gears/bearings and solder/electronic internals are excluded. All concepts also use one ballast plate, four feet and two contact pads.

## Printed-part breakdown

1. base half 1.
2. base half 2.
3. electronics lid.
4. left servo pedestal/shoe.
5. right servo pedestal/shoe.
6. pan cartridge.
7. pan bearing cap.
8. left cheek.
9. right cheek.
10. bridge.
11. payload carrier/fixed jaw.
12. moving jaw.
13. payload link-attachment bridge.

## Next gate

See [common requirements and validation](../../comparisons/REQUIREMENTS_AND_VALIDATION.md), [technical comparison](../../comparisons/TECHNICAL_COMPARISON.md), and [calculation methods](../../calculations/METHODS.md). Specific dimensions, travel and life remain open pending the team’s architecture selection.

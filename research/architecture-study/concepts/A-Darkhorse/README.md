# A — DARKHORSE

## Close-coupled direct-servo head

Original Phase 2 engineering concept. No selected actuator or manufacturing CAD. Numerical values are estimates unless explicitly described as model results.

[Front](front.png) · [Right Side](right-side.png) · [Rear](rear.png) · [Top](top.png) · [Exploded](exploded.png) · [Axes Load Path](axes-load-path.png)

![Six-view concept sheet](six-view-sheet.png)

## Mechanical idea

A compact unilateral cheek bolts directly to the pan horn. Its replaceable saddle holds the tilt servo with its body turned toward the rear/inboard region rather than extending a long rectangular case outward. A short metal horn directly carries the portrait cradle. No separate rotary support or transmission is added.

## Load path

Payload → short cradle/horn → tilt output support inside servo → case saddle → boxed cheek → pan horn/output support → stationary pan case/base ribs → ballast/feet or bench bolts. Both servo outputs are structural joints. The visual proximity of the motor to the phone does not certify either output support.

## Reference-driven change

R1/R3 motivate direct, serviceable mounts; R3 motivates a low electronics tray. The previous 55 mm horn-to-CoM assumption is shortened to 46 mm and moving mass budget falls from 450 to 412 g. These are revised allocations, not measured improvements. The geometry is original and omits the references’ raised S-arm and roll motor.

## Balance and optics

Slide the phone to bring combined phone/cradle CoM within an initial 3 mm of tilt. Align pan near the whole moving assembly CoM, including the left motor. The drawing’s CoM cross marks the payload target, not a measured whole-head mass center. The rear camera ray starts at the upper lens and points normal to the phone; it is not the tilt axle.

## Success condition

The selected servo must pass the output-load, stiffness, hot reversal and endurance gates in DARKHORSE_ASSESSMENT.md. Low inertia and fewer added interfaces could give excellent reversal response if gearbox play and support rocking are small.

## Failure and smallest repair

Tilt-seat rocking or horn bending leads directly to C: add only the passive opposite-side bearing/stub/brace. Pan lift or overturning flex requires a retained pan bearing pair. Gearbox backlash requires a better actuator/interface or revised requirements, not automatically more bearings.

## Service, encoders and cable

Both servos are accessible through removable shoes; case ears are supported, not squeezed. A normal three-wire servo supplies internal feedback only, not readable ESP32 joint position. A feedback actuator or the C idler/encoder upgrade is needed for output readback. Two anchored USB loops and a shallow base service cover are common requirements.

## Envelope, mass and assembly

| Item | Estimate |
| --- | --- |
| Base footprint | 170 × 155 mm |
| Height / tilt-axis height | 245 / 157 mm |
| Approximate overall neutral width | 190 mm; cable sweep needs additional space |
| Phone orientation | portrait |
| Printed mass | 190 g |
| Pan-moving / tilt-moving mass | 412 / 275 g; tilt is a subset |
| Mechanical mass excluding / including phone | 1.04 / 1.26 kg, includes both servos and 600 g ballast |
| Assembly after good prints | 1.5–2.5 h |
| Mechanical budget | ₹7,400–16,400; planning allowance, not quote |

## Explicit component budget

| Item | Count |
| --- | --- |
| Servos | 2 |
| Rotary support bearings | 0 |
| Spherical rod-end bearings | 0 |
| Separate rotary shafts / stubs | 0 |
| Pushrods | 0 |
| Torque couplings | 0 |
| External meshing gears | 0 |
| Belts / pulleys | 0 / 0 |
| Metal servo horns/adapters | 2 |
| Shaft collars / retainers | 0 |
| Printed parts | 7 |
| Screws / bolts | 24 |
| Nuts / inserts | 12 |
| Washers | 16 |
| Total fastener pieces | 52 |
| ESP32 / power distribution / external servo supply | 1 / 1 / 1 common assemblies |
| USB video / controller command link | 1 / 1 |
| Mandatory encoders / roll motors | 0 / 0 |

Fastener totals include the assumed horn, coupling and collar screws; they are provisional counts, not a released BOM. Internal servo gears/bearings and solder/electronic internals are excluded. All concepts also use one ballast plate, four feet and two contact pads.

## Printed-part breakdown

1. base tray.
2. electronics lid.
3. replaceable pan servo insert.
4. integrated yaw bridge/left cheek.
5. tilt servo saddle.
6. payload carrier/fixed jaw.
7. moving jaw.

## Next gate

See [common requirements and validation](../../comparisons/REQUIREMENTS_AND_VALIDATION.md), [technical comparison](../../comparisons/TECHNICAL_COMPARISON.md), and [calculation methods](../../calculations/METHODS.md). Specific dimensions, travel and life remain open pending the team’s architecture selection.

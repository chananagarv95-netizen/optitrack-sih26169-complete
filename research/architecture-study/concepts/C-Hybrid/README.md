# C — HYBRID

## One-idler direct-drive bridge

Original Phase 2 engineering concept. No selected actuator or manufacturing CAD. Numerical values are estimates unless explicitly described as model results.

[Front](front.png) · [Right Side](right-side.png) · [Rear](rear.png) · [Top](top.png) · [Exploded](exploded.png) · [Axes Load Path](axes-load-path.png)

![Six-view concept sheet](six-view-sheet.png)

## Mechanical idea

Keep A’s direct pan output and direct tilt horn, but add one passive bearing and short stub on a removable opposite-side outrigger. This is a **one-bearing hybrid**, different from the previous three-bearing C. It is the minimal support experiment that A needs.

## Load path

Tilt weight splits between the servo output and the far-side idler. The combined phone/cradle assembly is supported across its width rather than cantilevered entirely from one output. Both reactions reach the pan-moving bridge; pan still loads the servo output directly.

## Nominal load benefit

For a centered 275 g tilt assembly, each side carries about 1.35 N static radial load in the simplest two-support model. The ideal long overhung bending moment is greatly reduced, but local horn overhang, load asymmetry, case compliance and dynamic reactions remain. The servo is not unloaded.

## Reference-driven change

R3’s possible passive circular support is treated as an inspiration, not proof of a bearing. This design deliberately specifies exactly one actual purchased idler. The earlier assumption that pan automatically needed two added bearings is now tested rather than embedded in the starting BOM.

## Alignment gate

The servo output and idler must be coaxial. Use adjustability and controlled axial float during alignment, then lock the support. A misaligned cheap bearing can increase current, shaft bending and wear relative to A. Check free motion and loaded current over the full usable tilt range.

## Success/failure and escalation

Potentially the best component/performance balance if pan axial/moment qualification passes. If pan support fails, C+P adds a pan pair, spindle and torque coupling; that is a separately counted three-bearing variant, not this concept. If tilt gear play fails, the idler is not a cure.

## Service, encoders and cable

Remove the light outrigger to withdraw the payload or service the servo. Its passive stub gives a clean future tilt encoder location. Pan readback still needs a feedback actuator or a supported/offset upgrade. The USB loop must remain free of the new outrigger.

## Envelope, mass and assembly

| Item | Estimate |
| --- | --- |
| Base footprint | 175 × 160 mm |
| Height / tilt-axis height | 250 / 162 mm |
| Approximate overall neutral width | 190 mm; cable sweep needs additional space |
| Phone orientation | portrait |
| Printed mass | 205 g |
| Pan-moving / tilt-moving mass | 430 / 275 g; tilt is a subset |
| Mechanical mass excluding / including phone | 1.07 / 1.29 kg, includes both servos and 600 g ballast |
| Assembly after good prints | 2–3.5 h |
| Mechanical budget | ₹7,650–16,850; planning allowance, not quote |

## Explicit component budget

| Item | Count |
| --- | --- |
| Servos | 2 |
| Rotary support bearings | 1 |
| Spherical rod-end bearings | 0 |
| Separate rotary shafts / stubs | 1 |
| Pushrods | 0 |
| Torque couplings | 0 |
| External meshing gears | 0 |
| Belts / pulleys | 0 / 0 |
| Metal servo horns/adapters | 2 |
| Shaft collars / retainers | 1 |
| Printed parts | 8 |
| Screws / bolts | 30 |
| Nuts / inserts | 16 |
| Washers | 20 |
| Total fastener pieces | 66 |
| ESP32 / power distribution / external servo supply | 1 / 1 / 1 common assemblies |
| USB video / controller command link | 1 / 1 |
| Mandatory encoders / roll motors | 0 / 0 |

Fastener totals include the assumed horn, coupling and collar screws; they are provisional counts, not a released BOM. Internal servo gears/bearings and solder/electronic internals are excluded. All concepts also use one ballast plate, four feet and two contact pads.

## Printed-part breakdown

1. base tray.
2. electronics lid.
3. pan servo insert.
4. yaw bridge/left cheek.
5. tilt servo saddle.
6. payload carrier/fixed jaw.
7. moving jaw.
8. passive idler outrigger.

## Next gate

See [common requirements and validation](../../comparisons/REQUIREMENTS_AND_VALIDATION.md), [technical comparison](../../comparisons/TECHNICAL_COMPARISON.md), and [calculation methods](../../calculations/METHODS.md). Specific dimensions, travel and life remain open pending the team’s architecture selection.

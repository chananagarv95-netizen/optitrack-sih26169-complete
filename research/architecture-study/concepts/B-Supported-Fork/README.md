# B — SUPPORTED FORK

## Four-bearing bridge trunnion

Original Phase 2 engineering concept. No selected actuator or manufacturing CAD. Numerical values are estimates unless explicitly described as model results.

[Front](front.png) · [Right Side](right-side.png) · [Rear](rear.png) · [Top](top.png) · [Exploded](exploded.png) · [Axes Load Path](axes-load-path.png)

![Six-view concept sheet](six-view-sheet.png)

## Mechanical idea

An independently supported pan spindle carries a two-cheek bridge. Each cheek supports one short tilt stub; the phone is never pierced by a shaft. The servos transmit torque through two short purchased compliant-alignment couplings, while the external bearings define the structural axes.

## Load path

Payload → two tilt stubs → left/right bearings → bridge/cheeks → pan spindle and spaced pan pair → fixed bearing housing/base ribs. Servo case mounts react drive torque. Couplings must tolerate small alignment errors without turning the servo output into a third rigidly constrained support.

## Reference-driven change

Retain R2’s local separation of support, drive and measurement without copying its depicted reduction gears. Use R3’s serviceable electronics cavity, but keep the cover out of the load path. Four bearings provide the benchmark; the previous six-bearing modular cartridge scheme is not presumed necessary.

## Alignment and manufacturing

Pan needs a real axial shoulder/collar and a captured bearing seat. Tilt has one locating side and one side that can accommodate axial assembly tolerance. Align the two stubs with a removable jig and the empty cradle before installing the phone. Printed split seats and replaceable shims avoid uncontrolled interference fits.

## Success condition

Predictable stiffness and replaceable wear parts make this the most useful structural benchmark. The extra outboard motor, shafts and couplings raise pan inertia relative to A/C; loaded settling could nevertheless be better if the unsupported cases flex.

## Failure and maintenance

Poor coaxiality binds bearings; rigid couplers overconstrain the drive; loose shafts, compliant coupling elements and hot FDM seats add lost motion. Service bearings and the servo independently. Count four bearings even though shaft hardware is only schematically exposed in the sheets.

## Encoder and payload upgrades

Reserve a right tilt-stub end and a capped sensor pad; the cap is included, encoder/magnet are optional. Inline pan drive occupies one axial end, so output encoder access needs an offset drive adapter or a suitable free-end extension after clearance review. Payload and actuator shoes are replaceable without replacing the frame.

## Envelope, mass and assembly

| Item | Estimate |
| --- | --- |
| Base footprint | 185 × 170 mm |
| Height / tilt-axis height | 275 / 187 mm |
| Approximate overall neutral width | 220 mm; cable sweep needs additional space |
| Phone orientation | portrait |
| Printed mass | 240 g |
| Pan-moving / tilt-moving mass | 490 / 280 g; tilt is a subset |
| Mechanical mass excluding / including phone | 1.16 / 1.38 kg, includes both servos and 600 g ballast |
| Assembly after good prints | 3–5 h |
| Mechanical budget | ₹8,400–18,100; planning allowance, not quote |

## Explicit component budget

| Item | Count |
| --- | --- |
| Servos | 2 |
| Rotary support bearings | 4 |
| Spherical rod-end bearings | 0 |
| Separate rotary shafts / stubs | 3 |
| Pushrods | 0 |
| Torque couplings | 2 |
| External meshing gears | 0 |
| Belts / pulleys | 0 / 0 |
| Metal servo horns/adapters | 2 |
| Shaft collars / retainers | 4 |
| Printed parts | 11 |
| Screws / bolts | 40 |
| Nuts / inserts | 20 |
| Washers | 24 |
| Total fastener pieces | 84 |
| ESP32 / power distribution / external servo supply | 1 / 1 / 1 common assemblies |
| USB video / controller command link | 1 / 1 |
| Mandatory encoders / roll motors | 0 / 0 |

Fastener totals include the assumed horn, coupling and collar screws; they are provisional counts, not a released BOM. Internal servo gears/bearings and solder/electronic internals are excluded. All concepts also use one ballast plate, four feet and two contact pads.

## Printed-part breakdown

1. base tray.
2. electronics lid.
3. pan servo insert.
4. pan bearing cap.
5. left cheek.
6. right cheek.
7. bridge.
8. tilt servo shoe.
9. payload carrier/fixed jaw.
10. moving jaw.
11. right stub blank/sensor cap.

## Next gate

See [common requirements and validation](../../comparisons/REQUIREMENTS_AND_VALIDATION.md), [technical comparison](../../comparisons/TECHNICAL_COMPARISON.md), and [calculation methods](../../calculations/METHODS.md). Specific dimensions, travel and life remain open pending the team’s architecture selection.

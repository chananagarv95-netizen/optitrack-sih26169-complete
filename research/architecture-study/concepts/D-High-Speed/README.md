# D — COMPACT HIGH-SPEED

## Landscape elevation blade with inboard drive

Original Phase 2 engineering concept. No selected actuator or manufacturing CAD. Numerical values are estimates unless explicitly described as model results.

[Front](front.png) · [Right Side](right-side.png) · [Rear](rear.png) · [Top](top.png) · [Exploded](exploded.png) · [Axes Load Path](axes-load-path.png)

![Six-view concept sheet](six-view-sheet.png)

## Mechanical idea

A wide, shallow landscape cradle forms a low elevation blade on independently supported axes. One short 1:1 belt transmits tilt from an inboard motor on the pan deck. Pan is directly torque-coupled to its supported spindle. The belt input uses its own two bearings so pretension is not carried by the servo output.

## Load path and count

Payload → two tilt stubs/bearings → shallow bridge → retained pan pair → base. Tilt torque travels servo → coupling → supported input shaft → belt → tilt stub. Count two pan bearings, two tilt output bearings and two input bearings: six total; four separate shafts, one belt, two pulleys and two couplings.

## What high speed means here

This is a tilt-acceleration specialist. The landscape phone reduces modeled tilt inertia to 0.236 × 10⁻³ kg·m², about 62% below A, while upright pan inertia rises about 62% to 1.224 × 10⁻³ kg·m². It is not the fastest design in every direction. The landscape active video FOV must be measured; phone orientation is not merely aesthetic.

## Reference-driven change

R3’s landscape packaging becomes a deliberate inertia trade, with the intermediate long arm and roll actuator removed. Compared with Phase 1A’s D, eliminating the pan belt removes one belt, two pulleys, one input shaft and two input bearings. A/B/C still have fewer parts.

## Transmission limitations

A belt relocates the motor; it does not eliminate servo gear play. At 0.10 N·m and 10 mm pitch radius, tension difference is 10 N. A tentative 10 N pretension per span gives about 15/5 N tight/slack and ~20 N pulley radial load, before dynamic effects. To limit 0.10 N·m twist to 0.15°, a two-span model needs kspan ≳191 N/mm at that radius. These assumptions need testing against the selected belt and pulley profile.

## Printability and maintenance

Use metal pulleys and shaft clamps, a short adjustable input cartridge, a stiff cheek and a removable belt guard. Tension adjustment must be a positional adjustment, not bending a thin printed wall. Inspect belt wear, retension after bedding-in, and measure input/output reversal. Split the 220 mm base tray for print-bed margin; the metal ballast and joint bolts bridge the seam.

## Travel and upgrade

The 1:1 belt preserves servo angular travel; it does not expand it. Landscape reduces vertical sweep but increases head width. Encoder readout belongs on the driven tilt stub after the belt. Keep a free right stub for this. Retain D only if the actual target motion/FOV favors tilt response enough to justify yaw inertia and belt compliance.

## Envelope, mass and assembly

| Item | Estimate |
| --- | --- |
| Base footprint | 220 × 170 mm |
| Height / tilt-axis height | 210 / 162 mm |
| Approximate overall neutral width | 230 mm; cable sweep needs additional space |
| Phone orientation | landscape |
| Printed mass | 220 g |
| Pan-moving / tilt-moving mass | 435 / 260 g; tilt is a subset |
| Mechanical mass excluding / including phone | 1.14 / 1.36 kg, includes both servos and 600 g ballast |
| Assembly after good prints | 4–6 h |
| Mechanical budget | ₹8,900–18,800; planning allowance, not quote |

## Explicit component budget

| Item | Count |
| --- | --- |
| Servos | 2 |
| Rotary support bearings | 6 |
| Spherical rod-end bearings | 0 |
| Separate rotary shafts / stubs | 4 |
| Pushrods | 0 |
| Torque couplings | 2 |
| External meshing gears | 0 |
| Belts / pulleys | 1 / 2 |
| Metal servo horns/adapters | 2 |
| Shaft collars / retainers | 5 |
| Printed parts | 12 |
| Screws / bolts | 46 |
| Nuts / inserts | 24 |
| Washers | 28 |
| Total fastener pieces | 98 |
| ESP32 / power distribution / external servo supply | 1 / 1 / 1 common assemblies |
| USB video / controller command link | 1 / 1 |
| Mandatory encoders / roll motors | 0 / 0 |

Fastener totals include the assumed horn, coupling and collar screws; they are provisional counts, not a released BOM. Internal servo gears/bearings and solder/electronic internals are excluded. All concepts also use one ballast plate, four feet and two contact pads.

## Printed-part breakdown

1. base half 1.
2. base half 2.
3. electronics lid.
4. pan servo insert.
5. pan bearing cap.
6. left belt cheek.
7. right cheek.
8. bridge.
9. input cartridge/servo shoe.
10. payload carrier/fixed jaw.
11. moving jaw.
12. belt guard.

## Next gate

See [common requirements and validation](../../comparisons/REQUIREMENTS_AND_VALIDATION.md), [technical comparison](../../comparisons/TECHNICAL_COMPARISON.md), and [calculation methods](../../calculations/METHODS.md). Specific dimensions, travel and life remain open pending the team’s architecture selection.

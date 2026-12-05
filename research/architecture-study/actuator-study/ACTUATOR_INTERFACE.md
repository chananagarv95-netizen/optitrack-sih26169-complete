# Modular actuator interface

**CONCEPT INTERFACE ONLY — 27 September 2026.** The following numbers are analysis coordinates and provisional packaging allowances. They are not toleranced manufacturing dimensions, hole patterns or a CAD release.

The architecture should locate the **axis and horn mating plane**, with interchangeable actuator shoes and horn adapters. Locating only by a servo’s case centre would change the payload axis and invalidate the balance/load comparison whenever the actuator changes.

## Mechanical interface contract

| Element | Concept requirement | What changes with the actuator |
| --- | --- | --- |
| Tilt axis datum T | Horizontal X axis through the measured phone/cradle COM region; adjustable balance in Y/Z | Axis remains fixed; shoe compensates for case geometry and output offset |
| Tilt driven mating plane H | Baseline X = −44 mm; cradle outer side X = −43 mm | Manufacturer horn and thin adapter must meet H without forcing case/phone collision |
| Pan axis datum P | Vertical through baseline X = −18.5 mm; whole-head COM optimization permitted | Stationary pan shoe/base depth changes; moving deck location remains the comparison datum |
| Actuator shoe | Split, flat-printable carrier with ribs and replaceable fastening surfaces | Ear-mount RC cassette or manufacturer case-bolt cassette; preserve tool access and cooling |
| Horn adapter | Short metal manufacturer horn with removable printed cradle flange | RC spline horn versus HN11/HN12 versus supplied HS bolt flange; no universal spline claim |
| C1 optional module | One opposite-side bearing seat, stub and outrigger, nominal axis at X = +48 mm | Seat can be shimmed/aligned radially; driven side locates axially, opposite side accommodates axial mismatch |
| B optional support module | Independent tilt pair and pan pair, with alignment-tolerant torque couplings | Bearing stations and shafts replace the servo-only load path; torque coupling needs its own stiffness/play test |

```mermaid
flowchart LR
  Base[Stationary base] --> PanShoe[Replaceable pan shoe]
  PanShoe --> PanServo[Pan actuator]
  PanServo --> PanHorn[Matched horn or B torque coupling]
  PanHorn --> Deck[Common moving deck]
  Deck --> TiltShoe[Replaceable ribbed tilt shoe]
  TiltShoe --> TiltServo[Tilt actuator]
  TiltServo --> TiltHorn[Actuator-specific horn adapter]
  TiltHorn --> Cradle[Balanced modular phone cradle]
  Cradle -. C1 radial support .-> Idler[One opposite-side idler]
  Idler --> Brace[Replaceable outrigger and seat]
  Brace --> Deck
```

The arrows show connectivity, not a claim that the servo motor supplies every structural load. In A/C1 the pan output carries the whole head. In C1 the tilt payload’s radial load splits between servo and outrigger. In B the independent bearing structures bypass the servo outputs for structural support.

## Envelope substitutions actually calculated

Published external sizes are sourced in [SERVO_SHORTLIST.md](SERVO_SHORTLIST.md). Dimensions below are oriented as shaft-X, transverse-Y, body-length-Z for the tilt actuator. Uniform-density COM, output transverse offset, stack and shoe mass remain **ASSUMED** even where the case envelope and mass are manufacturer values.

| Envelope | Case allocation | Oriented box mm | Horn-to-case stack assumed mm | Case COM X mm | Pan radius mm | First bearing setback assumed mm |
| --- | --- | --- | --- | --- | --- | --- |
| Phase 2B provisional | 75 g | 38 ×20 ×40 | 4 | −67.0 | 48.5 | 5 |
| D954SW | 66 g, horn excluded | 37 ×20 ×40 | 9 | −71.5 | 53.0 | 10 |
| XC430-W150 / T150BB | 65 g | 34 ×28.5 ×46.5 | 4 | −65.0 | 46.5 | 5 |
| XM430-W210 | 82 g | 34 ×28.5 ×46.5 | 4 | −65.0 | 46.5 | 5 |
| ST3215-HS | 68 g conservative allocation; bare mass unverified | 35 ×24.72 ×45.22 | 5 | −66.5 | 48.0 | 6 |

Each candidate uses a 10 g shoe replacing the earlier 8 g shoe; its box follows the case depth/width with a provisional 6/10 mm allowance. Every case centre has assumed Z = −10 mm, Y = 0. Keep the common 8 g tilt horn allocation so the A/C1 comparison does not gain an unearned mass advantage. An actual supplied horn may differ. The HS listing allocation can double-count some supplied horn/accessory weight; it is deliberately conservative until weighed.

The Hitec drawing shows an approximately 8.7 mm horn-stack feature above the case datum; 9 mm is a packaging allowance, not a measured assembly. A short custom metal horn may recover a 6 mm stack, but full spline engagement, screw retention and case clearance must be verified first. X430’s published 34 mm envelope is used conservatively as a bounding box, with a separate assumed 4 mm stack; the exact case/horn datum and internal bearing locations are not established by that envelope. They must be reconciled to the selected manufacturer drawing.

The inspected [Waveshare HS dimension image](https://www.waveshare.com/img/devkit/accessories/ST3215-HS-Servo-Motor/ST3215-HS-Servo-Motor-details-size.jpg) shows 37.25 mm across the fitted two-sided horn assembly, alongside the 35 mm body-envelope dimension. The model’s separate 5 mm stack is an allowance. Do not treat all dimensions as bare case sizes. The older FEETECH 25T/Ø5.9 specification is not transferred to the HS output without verification.

Bearing setback is assumed to be one millimetre behind the chosen case-front datum; it is explicitly **not a manufacturer bearing location**. The common 12 mm internal span and elastic support properties are retained only to compare geometry. The available manufacturer X430 drawing download resolved to a broken page during review; no hole/spline dimensions were invented in its place.

## Compactness and clearance gates

The cradle’s ±43 mm outer width makes the side-drive horn plane near −44 mm already tight. Moving the entire side actuator 10 mm inward without changing the topology causes a case/cradle conflict in the D954SW-envelope scenario. Shorter stack and thinner verified horn hardware can help; arbitrary shortening of the phone support width cannot.

A 53 mm servo-centre radius with the longer Hitec stack is acceptable as a study result. Forcing 50 mm by moving the pan axis toward that actuator would move the phone away from the pan axis. Re-optimize **Σ(mr² + ICOM)** for the complete moving head, not just the servo radius. The D954SW study finds the neutral optimum near pan X = −17.38 mm; it improves maximum pan inertia by only about 0.05% relative to −18.5 mm. Pan-axis shifting is therefore not the major remaining gain for this balanced layout.

Balance adjustment should shift the phone/cradle COM toward the tilt axis in Y and Z, without blocking the rear camera, screen, buttons or USB port. A cradle assembled around an actual phone may have a different COM from the assumed uniform block. Rebalance after adding the actual cable, case and clamp hardware. B retains the same optical/payload axis locations for its structural benchmark.

Check a swept **envelope**, not a final CAD part: phone corners and plug through ±60° tilt; pan through ±120°; horn screws, RC mounting ears, side case fasteners, USB strain relief and moving cable loops. The assumed 112 mm axis height leaves only about 17 mm below the neutral 95 mm plug-end position before accounting for cable bend radius. This is an unresolved cable/clearance gate, not proof that the base height is sufficient. Raising the tilt axis costs structural lever arm even if it barely changes polar pan inertia; opening the deck locally or routing a suitable flexible connector sideways may be preferable, subject to the actual cable.

## Cable routing and electrical modularity

Use two controlled stages: a tilt loop from cradle strain relief to the moving deck near the tilt axis, and a pan loop from the deck to the stationary base near the pan axis. Anchor USB loads to the cradle/frame rather than the phone connector. Keep minimum bend radius per the selected cable, with smooth guides and access for replacement. No unlimited pan rotation or USB slip ring is assumed.

Since τcable = F r⊥, 0.5 N at 40 mm produces 0.020 N·m, already most of the tilt cable allowance. At a snag force of 2 N and 80 mm lever it becomes 0.160 N·m, greater than the A tilt raw peak drive demand. The comparison’s 0.030 N·m pan and 0.020 N·m tilt reserves therefore require a verified service loop; they are not a guaranteed property of USB cable. Low spring force, no rubbing through reversal, no taut state at travel ends, and repeatable hysteresis matter more than a visually neat cable.

Keep an interchangeable electrical harness: regulated actuator power appropriate to the chosen model, common signal reference, strain relief, accessible connector and local supply monitoring. The ESP32 is the command device; the laptop USB port is not the servo power supply. RC PWM and half-duplex TTL protocols need different interface modules. ROBOTIS TTL/RS-485 and FEETECH/Waveshare TTL packets are not interchangeable merely because both are serial. Confirm logic levels and protocol for the exact actuator; use the appropriate level conversion/transceiver where required. Two unequal-voltage actuators require two appropriate rails or regulated branches.

The pan servo case stays in the stationary base; the tilt case moves with pan. Integrate the tilt shoe into the ribbed frame to avoid stacked blocks, but retain a removable actuator-specific insert. Do not disassemble the servo, drill its case or use unsupported casing surfaces to carry load. Leave heat-dissipation surfaces exposed and allow power/USB replacement without removing the balanced cradle.

## Print and assembly intent

Use split carriers with flat print faces, ribs aligned with the load path, captive nuts or replaceable inserts where useful, and accessible fastener tightening. Orient layers to avoid peeling thin tabs from the cheek. A replaceable bearing cartridge should resist creep and prevent seat migration; do not assume that an arbitrary printed press fit preserves bearing clearance. Radial alignment adjustment belongs at the C1 seat; axial accommodation belongs at the idler shaft/bearing interface. Neither feature should add free radial play.

A manufacturer-specific metal horn should transmit torque through positive bolt locations and clamp preload into the cradle flange. The replaceable printed interface must not require a printed precision spline. Do not assume two nominal “25T” horns fit identically across brands. HN11 and HN12 families are distinct; keep their adapter inserts separate. Modularity adds joints, so test adapter slip and compliance before claiming interchangeable performance.

## Release gates before manufacturing CAD

1. Confirm the actual phone/case/cradle mass, COM, camera/USB coordinates, pointing-error budget, travel, ambient and mission duty.
2. Select actuator model/revision only after the loaded-speed, repeated-reversal and thermal evidence; identify actual bare mass, horn stack, shaft interface and support limits.
3. Complete the removable-idler A/C1 test with the real cable and mounts; identify backlash, local stiffness, ring-down and pan support loads.
4. Resolve swept clearance, service-loop bend radius, fastener access and thermal exposure. Obtain reliable manufacturer mounting/horn drawings.
5. Recompute inertia, combined structural wrench and bearing reactions using those measured/verified inputs. Then authorize hardware selection and manufacturing CAD as separate steps.

This stage defines the interface strategy and acceptance conditions. It does not lock a bearing, shaft, hole spacing, wall thickness, tolerance, actuator, fabrication process or purchase.

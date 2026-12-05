# Reference-based engineering reassessment

27 September 2026 · Analysis only · Local workspace: `/Users/garvchanana/SIH-Optical-Tracking-Phase1`

**Darkhorse should be improved and evaluated, not abandoned.** The references justify investigating shorter direct-servo load paths. They do not establish the capacity of the concealed supports. The supported fork remains a useful benchmark, but its outboard actuator and elevated pan stack need more scrutiny than its four-bearing count.

This note completes the interrupted reassessment. It leaves the existing studies, images and concept sets intact. It takes precedence over their blanket recommendations to add a pan bearing pair whenever pan rocking occurs. No new concept set, CAD, manufacturing drawings or 35-page study has been generated.

## 1. What was actually inspected

All three supplied JPEGs were reopened and compared with the existing A–E engineering sheets, descriptions and calculation inputs. The [original inventory](inventory.json) identifies their hashes; the more extensive [reference analysis](../../REFERENCE_ANALYSIS.md) remains available.

| Reference | Visible evidence relevant to this reassessment | Engineering consequence |
|---|---|---|
| [R1 — 18.58.59](<../../refrence images/WhatsApp Image 2026-09-25 at 18.58.59.jpeg>) | Rectangular servos attached to an articulated stabilizer-like structure; removable clamp; stage wiring; tall handle and serial offsets | Borrow serviceable actuator mounts and harness anchors. Existing joint housings may carry loads; this is not proof of servo-only support. Omit the raised arm and unnecessary roll stage. |
| [R2 — 19.10.39](<../../refrence images/WhatsApp Image 2026-09-25 at 19.10.39.jpeg>) | Illustrated concentric joint hardware, encoder-like boards and asserted reduction/control features | Reserve access to output-angle sensing, but do not infer real bearing counts, gearbox construction or bandwidth from the illustration. |
| [R3 — 19.20.55](<../../refrence images/WhatsApp Image 2026-09-25 at 19.20.55.jpeg>) | Direct-mount labels, rectangular servos, removable structural modules and a low enclosed base; opposite circular joint features | Strongest motivation for minimum-part packaging. The circular features could conceal support. Their function and load capacity cannot be identified from the panels. |

What the earlier work missed was the opportunity to package the structure around the actuator's existing support and to give the one-idler alternative equal analytical attention. It did not miss a demonstrated high-speed mechanism: no supplied reference includes verified loads, stiffness, backlash or endurance results. Some axis arrows and depicted internals are ambiguous, so they cannot substitute for a kinematic definition.

## 2. Darkhorse: balance and cantilever support are different problems

Retain the existing screening assumptions: 220 g phone, 55 g cradle/hardware, 275 g tilt-moving mass, 3,000°/s² acceleration, and 3 mm residual imbalance. These are provisional inputs, not measurements.

Define two different distances:

- **e:** perpendicular distance from the tilt axis to the combined moving payload CoM. It causes gravity drive torque, up to `m g e`.
- **L:** distance along the tilt axis from the effective output support to the payload CoM. A transverse force produces bending, approximately `F L`.

| Perpendicular imbalance e | Maximum gravity drive torque |
|---:|---:|
| 30 mm | 0.0809 N·m |
| 10 mm | 0.0270 N·m |
| 3 mm | 0.0081 N·m |

Sliding the complete phone/cradle CoM onto the tilt axis substantially reduces holding torque. With the existing 0.622 × 10⁻³ kg·m² inertia, inertial torque at the acceleration target is approximately 0.0326 N·m. Including the assumed 0.025 N·m cable/friction term gives about **0.066 N·m tilt drive demand** before unresolved coupling and actuator inertia. None of those values qualifies the output against bending.

The existing **46 mm dimension ends at the horn plane**, not necessarily the first internal bearing plane. The 0.124 N·m weight moment is correct about the horn plane; interpreting it as the first bearing's load moment can understate the structural demand.

| Hypothetical bearing setback behind horn | Bearing-to-CoM span | Static moment from 2.70 N weight | Separate 3g transverse screening moment |
|---:|---:|---:|---:|
| 0 mm | 46 mm | 0.124 N·m | 0.372 N·m |
| 5 mm | 51 mm | 0.138 N·m | 0.413 N·m |
| 10 mm | 56 mm | 0.151 N·m | 0.453 N·m |

The 3g case is an imposed screening load, not a consequence of the specified angular acceleration. Actual combined-axis forces and moments depend on pose, velocity, acceleration, cable force and mass distribution.

For two ideal internal radial supports separated by an assumed 12 mm, a 51 mm overhang gives reactions of approximately **+14.16 N and −11.47 N** under static weight. Thus even a 2.70 N payload force can create much larger bearing reactions. Real support spacing, shaft sections, housing stiffness and retention are still unknown.

Improve A by shortening the horn/cradle stack, supporting the case mounting ears with a stiff saddle, orienting the tilt-servo body inward where clearance permits, and balancing the complete payload. Do not shift the pan axis toward the motor without recomputing the phone and frame offsets: every moving component contributes to `Σ m r²`.

The evidence gap is the servo's **combined radial/axial/moment capacity, output rocking, hot stiffness and wear**, rather than its advertised stall torque alone. ROBOTIS, for example, publishes separate radial and axial limits for one XH430 model. Those ratings demonstrate what useful structural documentation looks like; they neither select that actuator nor transfer to another servo or a different load lever arm. [Manufacturer documentation](https://emanual.robotis.com/docs/en/dxl/x/xh430-w350/).

## 3. Can the servo provide actuation and structural support?

Yes, conditionally. A servo already contains a supported output, gearing and position control. It can serve as the structural axis if the actual load path is:

`payload → metal horn/output → internal supports → servo case → supported mounting ears/saddle → frame → base`

Every interface must tolerate the applied load and maintain pointing stiffness. A high drive-torque rating or a dual-bearing label does not establish that. Conversely, the absence of external bearings does not make the architecture inherently invalid.

Pan requires its own qualification: the current A allocation gives about **4.04 N axial weight**, plus tilt-reaction and whole-head overturning moments. Passing the tilt test does not establish pan retention or rocking stiffness. The existing 0.20–0.30 N·m pan moment screen remains an assumption pending actual geometry and motion.

A conventional three-wire servo's internal angle sensor also does not automatically supply readable joint angle to the ESP32. Commanded position must not be treated as measured camera attitude. Use documented feedback or an external measurement arrangement when validating prediction and reacquisition.

## 4. One bearing: three distinct cases

| Arrangement being evaluated | What one purchased bearing can do | Remaining limitation |
|---|---|---|
| Opposite-side **tilt idler**, as in existing C | Share transverse payload load with the servo and reduce long cantilever bending | Servo remains part of the structural support; alignment, local horn overhang and pan loads remain |
| Additional **pan support working with the servo** | Create a more widely separated support arrangement and reduce rocking in a suitable geometry | Servo is still loaded; axial retention and load sharing need definition; rigid misalignment can worsen loads |
| One independently mounted **moment-carrying pan bearing unit** | Potentially replace the independent pan pair while carrying combined load | Must be a suitable rated bearing unit with a stiff housing and retention, not an arbitrary single small radial bearing |

For the tilt idler, an ideal symmetric two-support model gives **1.35 N static radial reaction per side**. This explains the benefit; it does not claim exact sharing. Two internal servo supports plus an external idler make the real arrangement dependent on alignment and stiffness. The cradle must also be stiff enough to transmit load across to the idler. Use one axial locating scheme and deliberate accommodation elsewhere rather than forcing three supports into alignment.

A double-row angular-contact bearing is one purchased unit but contains two contact rows. SKF describes arrangements of this type as able to carry radial loads, axial loads in both directions and tilting moments. This establishes the principle of replacing a pair, not a suitable size, fit, price or pointing accuracy for our head. [SKF engineering discussion](https://evolution.skf.com/flexible-solutions-with-angular-contact-ball-bearings/).

**Correction to earlier reasoning:** pan rocking should trigger identification of the weak interface, followed by comparison of these support options. A pan pair remains a valid fallback; it is not the inevitable minimum repair. An added tilt idler or pan bearing does not remove internal servo gear backlash.

## 5. Is B overbuilt, and can pan be much more compact?

B has two pan bearings and one tilt bearing at each side. That is a defensible independent support arrangement. Four bearings alone do not prove overbuilding. However, the current B geometry allocates the tilt servo at **90 mm pan radius**, versus 67 mm in A/C, and places the pan deck at approximately **80 mm rather than 55 mm** in the schematic source. These choices carry penalties that have not been justified by selected hardware.

First challenge motor orientation, coupling length, pan-cartridge placement, cheek length and duplicate mounting interfaces. Recessing suitable support hardware into the stationary base can reduce height while preserving useful support spacing. It must still leave room for the servo, ballast, electronics, retention, access and cable loops. No specific smaller envelope is established yet.

Do not compress the support spacing merely to make a low silhouette. For a 0.25 N·m overturning moment, the ideal moment-couple reaction is approximately **11.9 N at 21 mm spacing**, but **25 N at 10 mm spacing**, before direct radial and axial forces. A shallow assembly can therefore need greater diameter, better contact geometry or a stiffer housing.

Lowering the moving head reduces overturning leverage and can permit shorter, stiffer uprights. **Moving mass downward alone does not reduce inertia about a vertical pan axis** if its horizontal radius stays unchanged. Inward relocation is the direct pan-acceleration lever.

## 6. Moving mass and acceleration: how large is the opportunity?

For an isolated relocation, `ΔI = m (r_before² − r_after²)`. The following are sensitivities with all other masses held fixed, not completed packaging solutions:

| Change | Reduction in modeled neutral pan inertia | Ideal acceleration benefit at the same net torque |
|---|---:|---:|
| A: move 75 g tilt servo from 67 to 50 mm radius | 0.149 × 10⁻³ kg·m², about 19.7% | About 24.6% |
| B: move 75 g tilt servo from 90 to 67 mm radius | 0.271 × 10⁻³ kg·m², about 20.9% | About 26.4% |

The geometry may prevent these exact moves. Added brackets, the actual rectangular servo footprint, internal reflected inertia, available torque at speed and control/settling limits can reduce the benefit. Lower inertia increases acceleration potential; it does not increase a servo's intrinsic speed limit or prove faster reacquisition.

The existing A budget is 412 g pan-moving mass. The phone and one moving servo already total **295 g**, before the indispensable clamp and structure. Removing 40 g from the remaining 117 g would be a **9.7% total reduction**, even though it removes roughly one third of that remaining allocation. A dramatic whole-head mass reduction is not credible merely by thinning printed walls. Removing material far from pan may offer better inertia benefit, provided stiffness remains adequate.

C currently adds **18 g (4.4%)** to A and approximately **8.7% neutral pan inertia**. Those allocations make it a valuable test of whether a small support penalty buys enough stiffness and settling improvement. They are not measured performance.

Phone sweep also bounds compactness. A centered 160 × 78 × 9 mm phone sweeps roughly an **80.1 mm radius in the portrait tilt plane**, or **39.3 mm in landscape**, before clamp, lens bump, USB plug and cable clearance. A base or bridge occupying that sweep prevents arbitrarily lowering the axis. A cutout can change the obstacle envelope, but requires a real collision study. Landscape also increases neutral pan inertia; it is not a free reduction in overall size and dynamic demand.

## 7. Reassessment of all five existing designs

There are two existing generations. Phase 1A C/D/E mean three-bearing hybrid, two-belt drive and modular cartridges. Existing Phase 2 C/D/E mean one-idler hybrid, one-belt landscape head and parallel actuation. The labels alone do not denote equivalent mechanisms.

| Concept | What the references and load analysis support | What should change in the engineering reasoning |
|---|---|---|
| **A — Darkhorse** | Direct horn drive, low part count, accessible saddle and base | Keep A active. Use the real internal support plane, shorten overhang, balance the complete cradle and qualify both outputs. A is plausible, not proven reliable. |
| **B — Supported fork** | Independent structural support is a valuable benchmark | Keep four bearings as the baseline while challenging motor radius, tall pan packaging and coupler stacks. Removing supports turns it into a hybrid unless a suitable replacement unit carries the loads. |
| **C — Hybrid** | A passive far-side support can buy substantial cantilever relief | Existing Phase 2 C already improves on Phase 1A's automatic pan pair. Compare its one-idler load path directly with A. If pan fails, evaluate one additional pan support as well as an independent bearing unit/pair. |
| **D — Belt / high-speed branch** | Relocating the motor can reduce a specific inertia contribution | Existing Phase 2 D has six bearings versus eight in Phase 1A, but adds belt tension/compliance. Its modeled tilt inertia is 62% below A while neutral pan inertia is 62% above A. Separate the landscape-orientation benefit from the transmission benefit; compare a direct-drive arrangement at the same orientation before crediting the belt. |
| **E — Modular / unconventional branch** | Serviceability and fixed-actuator ideas can be useful | Phase 1A's six-bearing cartridges need a reason beyond modularity; modular interfaces can be retained with simpler support. Existing Phase 2 E removes moving motors but has eight external bearings including rod ends and only a sampled ±20° sector. Its lower allocated inertia does not establish equivalent wide-area reacquisition performance. |

For continuity, the existing Phase 1A → Phase 2 pan-moving allocations are A **450 → 412 g**, B **540 → 490 g**, C **480 → 430 g**, D **550 → 435 g**, E **600 → 390 g**. Only A/B retain broadly the same support topology. C/D/E change mechanisms, and E also changes usable workspace. These are model revisions, not measured savings or evidence of a new design produced by this reassessment.

## 8. What deserves detailed engineering next

Prioritize the **same actuator, dummy payload and trajectory in A and the one-idler C**, with B as the independent-support benchmark. This isolates the value of the extra support instead of changing the servo, geometry and control simultaneously. Selection and hardware definition still precede manufacturing CAD.

The next engineering work should establish:

1. Combined phone/cradle CoM and actual lens/USB locations; internal output support positions and any documented radial, axial and moment limits.
2. Output rocking, case/saddle flexure and horn fit under known loads, distinguished from gearbox lost motion and control deadband.
3. Added-idler alignment and current across tilt travel, with a defined axial locating/floating arrangement.
4. Moving mass and pose-dependent inertia, cable torque, allowable sweep and pan support loads. Keep the USB connector strain-relieved with separate tilt and pan loops.
5. Loaded reversal, settling, current and temperature using the same command profile. Measure camera-visible error and reacquisition, not just motor speed.

If tilt support is the problem, C is the smallest established modification in the current set. If pan support is the problem, compare the three support strategies above before adding hardware. If gearbox lost motion dominates, improve the actuator or interface rather than expecting bearings to cure it. D needs a demonstrated motion/FOV advantage; E remains a local-sector research branch.

**Engineering conclusion:** a smaller, faster head is plausible through a shorter load path, better balancing and inward mass placement. The current evidence justifies developing Darkhorse and the one-idler hybrid seriously. It does not yet establish that either matches B's stiffness, continuous reliability or pointing response.

## Calculation and preservation record

The [calculation script](reassessment_calculations.py) writes only [reassessment sensitivities](REASSESSMENT_CALCULATIONS.json); it does not call the study or drawing generators. Values are derived from the existing model and the explicitly declared sensitivity assumptions above. The standalone [verification record](../qa/REFERENCE_REASSESSMENT_CHECK.json) records calculation checks and preservation against the interrupted session's 225-file baseline. Finder `.DS_Store` metadata is reported separately from project content.

Manufacturer pages were retrieved directly on 27 September 2026 after the web connector failed authentication: [ROBOTIS source snapshot](robotis-xh430-w350-source.html) and [SKF source snapshot](skf-angular-contact-source.html). They are supplementary evidence, not additional user-supplied design references. No vendor prices or hardware selections were made.

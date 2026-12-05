# Darkhorse load analysis

**PRELIMINARY ENGINEERING ESTIMATE — 27 September 2026.** Analytical loads and packaging hypotheses, not measured performance or fabrication dimensions. No hardware is selected.

**A remains the lowest-part-count mechanism, but a torque pass does not make its servo output a qualified structural bearing.** The principal tilt problem is overhung bending. The principal pan problem is combined thrust, overturning and control stiffness.

## Modeled geometry and load definitions

The preserved Phase 2B model has tilt horn plane X = −44 mm, first internal support X = −49 mm, assumed second support X = −61 mm, payload COM X = 0. Thus payload overhang from the first support is **49 mm**, while its perpendicular COM offset from the tilt axis is only **3 mm**. These distances serve different equations: gravity drive torque ≈0.275 × 9.81 × 0.003 = 0.00809 N·m; payload bending ≈0.275 × 9.81 × 0.049 = 0.13219 N·m.

Tilt actuator case centre = (−67,0,−10) mm; pan axis X = −18.5 mm gives a 48.5 mm case-centre pan radius. The tilt axis is 112 mm above the deck; the assumed pan first support is 9 mm below it. All are modeled assumptions, not inspected hardware measurements. Candidate-specific changes appear below.

Use F = Σmi(ai + g ez), Mabout S = Σ[(ri−S)×Fi + Ii αi + ωi×(Iiωi)]. Transport moments with MS = MO + (O−S)×F. **Drive torque** is Mx on tilt or Mz on pan. **Bending** is √(My²+Mz²) on tilt or √(Mx²+My²) on pan. Neither is the internal bearing reaction or the load in a printed cheek.

The tilt servo case and saddle load the pan output and printed frame. They do **not** hang from their own tilt output. The stationary pan servo case loads the base and contributes zero to its own output’s supported moving mass. Motor/gear drive reactions are already represented by the transmitted joint torque; do not add the case weight twice.

## Signed contributions at neutral, no cable drag

| Source | Tilt radial Fz N | Tilt bending My N·m | Pan axial Fz N | Pan bending Mx N·m | Pan bending My N·m |
| --- | --- | --- | --- | --- | --- |
| USB moving mass | 0.039 | -0.00330 | 0.078 | 0.00118 | -0.00459 |
| cradle | 0.540 | -0.02644 | 0.540 | -0.00378 | -0.00998 |
| pan frame and mounts | 0.000 | 0.00000 | 0.579 | 0.00000 | 0.01214 |
| phone | 2.158 | -0.10575 | 2.158 | 0.01187 | -0.03993 |
| tilt horn and stubs | 0.078 | -0.00024 | 0.078 | 0.00000 | 0.00216 |
| tilt servo case | 0.000 | 0.00000 | 0.736 | 0.00000 | 0.03568 |

Signs matter: the phone and tilt-servo case partly counterbalance pan bending. Sum the signed components before taking a norm. Total A static tilt bending = **0.13572 N·m**; pan bending = **0.01031 N·m**. The small neutral pan sum is not a reason to ignore dynamic overturning. USB mass is included above; cable tension/drag is a separate applied wrench.

## Acceleration and reversal contributions

The following are **increments above static** at neutral: both axes accelerate at +3000°/s² from rest, or both initially move at +300°/s while decelerating at −3000°/s². Vectors retain signs. Units N·m. Tilt lists (My,Mz); pan lists (Mx,My). These are illustrative simultaneous states; the full envelope is reported afterward.

| Source | Tilt acceleration ΔM | Tilt reversal ΔM | Pan acceleration ΔM | Pan reversal ΔM |
| --- | --- | --- | --- | --- |
| USB moving mass | (-0.00010, 0.00159) | (0.00037, -0.00163) | (-0.00240, -0.00059) | (0.00278, -0.00116) |
| cradle | (0.00099, 0.00571) | (0.00788, -0.00487) | (0.00219, 0.00281) | (-0.00474, 0.00268) |
| pan frame and mounts | (0.00000, 0.00000) | (0.00000, 0.00000) | (0.00430, 0.00000) | (-0.00430, 0.00225) |
| phone | (-0.00310, 0.01671) | (0.02884, -0.01935) | (-0.00079, -0.00884) | (0.00881, 0.02107) |
| tilt horn and stubs | (0.00000, -0.00002) | (0.00002, 0.00002) | (0.00142, 0.00000) | (-0.00142, 0.00075) |
| tilt servo case | (0.00000, 0.00000) | (0.00000, 0.00000) | (0.02114, 0.00000) | (-0.02114, 0.01107) |

The 75 g tilt actuator contributes about 0.02114 N·m of pan bending about X during the acceleration example. Moving it lower in the frame can reduce this vertical-lever contribution without necessarily reducing pan polar inertia. A tilt idler does not remove that pan load.

## Cable force and output capability required

ASSUMED controlled cable bounds: force norm ≤0.5 N; tilt-axis drag ≤0.020 N·m; residual tilt rocking couple ≤0.020 N·m; pan drag ≤0.030 N·m; low pan-anchor rocking couple ≤0.010 N·m. The tilt cable adds at most 0.020 + 0.049×0.5 = **0.0445 N·m** bending at the baseline first support; pan adds 0.010 + 0.009×0.5 = **0.0145 N·m**. These are conservative separate wrench bounds, not one measured simultaneous cable state.

| Output | Operational radial N | Operational axial N | Operational bending N·m | 2× radial capability N | 2× axial capability N | 2× bending capability N·m |
| --- | --- | --- | --- | --- | --- | --- |
| Tilt | 3.382 | 0.706 | 0.2295 | 6.764 | 1.411 | 0.4589 |
| Pan | 0.609 | 4.721 | 0.0844 | 1.219 | 9.442 | 0.1688 |

The above requirements include gravity, acceleration, velocity coupling and cable bounds. Each column is a separate maximum, not a simultaneously applied rectangular load corner. The support must pass the combined time-varying wrench, powered stiffness and repeated reversal test. Refined simultaneous vector norms here are slightly smaller than Phase 2B’s conservative norm of separate component maxima; the old study is preserved.

For an actuator specified only at load distance ℓref, do not compare radial N alone. A useful screen is Fref ≥ max(Fr, Mb/ℓref), using the **same reference plane for both moment and lever**, followed by manufacturer confirmation of the actual overhang and combined duty. At 10 mm from the modeled FIRST SUPPORT, A’s 2× moment corresponds to 45.9 N. At 10 mm from the HORN plane it corresponds to **42.6 N**. The net radial requirement is 6.76 N. ROBOTIS specifies its 40 N at 10 mm from the horn, so use the horn-plane comparison. This equivalence is a screening comparison, not a universal radial-load derating law or a certified combined-load pass.

## Internal bearing loading is amplified by overhang

For an assumed two-station output shaft with separation s, Rrear,Y = −Mz/s, Rrear,Z = My/s and Rfront = F − Rrear. Drive torque is transmitted by the gear/shaft, not supplied by a radial-bearing force couple about the same axis. For static A at s = 12 mm, front radial reaction = **14.126 N**, rear = **11.310 N in the opposite direction**, despite only 2.815 N net payload weight.

| Assumed support separation mm | Static front reaction N | Static rear reaction magnitude N |
| --- | --- | --- |
| 8 | 19.781 | 16.965 |
| 12 | 14.126 | 11.310 |
| 16 | 11.298 | 8.483 |

Dynamic + cable envelopes at the same assumed separation: front 22.47 N, rear 19.12 N; with 2× reserve 44.93 / 38.25 N. Pan internal front/rear envelopes are 7.58 / 7.03 N before reserve. Actual bearing positions, gear contact loads, preload and capacity are unknown. These external-load reactions are not a complete internal bearing-life calculation.

A 6 mm spline outside diameter does not establish the shaft root diameter, hollow section, bearing journal diameter, material or stress concentration. A nominal solid-shaft illustration uses σb = 32Mb/(πd³); at Mb = 0.459 N·m, d = 5 mm gives about 37 MPa, while d = 4 mm gives about 73 MPa, before notch/fatigue factors. This is not a strength pass for any shortlisted servo. Bearing life also needs actual C/C0 ratings, variable load spectrum, lubrication and oscillation conditions; no service life is claimed.

## Printed structure and horn load path

The left-cheek cut at (−55,0,−112) mm carries modeled rigid-body envelopes |Fx,Fy,Fz| ≤ (0.06836, 0.07012, 3.94636) N and |Mx,My,Mz| ≤ (0.05524, 0.19242, 0.07121) N·m, before cable and the 2× reserve. It includes the servo case, saddle, left cheek, frame fasteners and transmitted tilt reaction. These are component maxima, not one simultaneous wrench.

A conservative cable addition at that root is ≤0.5 N and ≤0.5√(0.055²+0.112²)+√(0.02²+0.02²) ≈0.0907 N·m of total moment. The lever is from the tilt origin, where the cable wrench is defined, to the cheek root. The bridge then carries the complete head wrench to the pan output. Printed case mounts must resist torque through ribs and fasteners; do not rely on a thin ear in layer peel.

For illustration only, a 20 × 12 mm hollow equivalent beam with 16 × 8 mm void gives section I = 2.197×10⁻⁹ m⁴. ASSUMED effective E = 1.5 GPa, L = 112 mm and end force 3 N yield δ = FL³/(3EI) ≈0.426 mm and slope ≈0.327°. At 0.15 N·m, nominal bending stress Mc/I ≈0.410 MPa. Low nominal stress does not imply adequate pointing stiffness: holes, joints, layer anisotropy, creep and local fastener compression can dominate. This beam is a stiffness illustration, not the modeled cheek’s released cross-section.

At horn bolt radius rh, a two-fastener bending couple has force Mb/(2rh). For the 0.459 N·m baseline design moment and rh = 12 mm, each side of the couple carries about 19.1 N; the ~0.151 N·m tilt drive requirement gives ~6.3 N tangential force per bolt. Use a manufacturer-matched metal horn plus a short replaceable cradle interface. Validate spline clamp slip, fastener preload, horn bending and printed insert pullout separately.

## Candidate envelopes and further optimization

| Envelope | ASSUMED first bearing behind horn mm | Tilt 2× radial N | Tilt 2× bending N·m | Pan 2× thrust N | Pan 2× bending N·m |
| --- | --- | --- | --- | --- | --- |
| D954SW | 10.0 | 6.76 | 0.4924 | 9.30 | 0.1692 |
| XC430-W150 | 5.0 | 6.76 | 0.4589 | 9.29 | 0.1833 |
| XM430-W210 | 5.0 | 6.76 | 0.4589 | 9.62 | 0.1642 |
| ST3215-HS-68g-envelope | 6.0 | 6.76 | 0.4656 | 9.34 | 0.1766 |

First-support setback is ASSUMED at horn-to-case stack +1 mm; it is not inferred from a spline diameter. Hitec’s longer stack raises the bending requirement even though the moving servo is lighter. The common 12 mm internal bearing spacing and support stiffness are retained solely to expose geometry effects.

| One-at-a-time D954SW-envelope scenario | Moving g | Pan axis X mm | Max pan I ×10⁻³ | Pan 2× peak N·m | Tilt gravity max N·m |
| --- | --- | --- | --- | --- | --- |
| reference | 418.0 | -18.50 | 1.0873 | 0.2255 | 0.0086 |
| shorter_horn_stack_9_to_6mm | 418.0 | -18.50 | 1.0638 | 0.2231 | 0.0086 |
| balance_payload_3_to_0mm | 418.0 | -18.50 | 1.0867 | 0.2244 | 0.0014 |
| printed_mass_minus25percent | 406.5 | -18.50 | 1.0685 | 0.2236 | 0.0086 |
| pan_axis_at_whole_head_COM_x | 418.0 | -17.38 | 1.0868 | 0.2254 | 0.0086 |
| inward_10mm_geometrically_infeasible_direct_drive | 418.0 | -18.50 | 1.0143 | 0.2179 | 0.0086 |

Shortening the 9 mm horn stack to 6 mm recovers a 50 mm servo-centre radius, conditional on actual horn/shaft clearance. It also reduces first-support overhang by 3 mm: payload-only static bending falls by about 0.0081 N·m. Moving the actuator a full 10 mm inward in this side-drive topology would put its assumed case front at X = −43 mm, at the cradle outer boundary: the numeric row is an infeasible lower bound, not a proposed design.

Moving the pan axis toward the whole-head COM is feasible in principle; moving it toward the servo alone increases the phone’s pan radius. Neutral inertia has a broad minimum near the head COM, so optimize the complete inertia tensor. Balancing the phone/cradle removes most gravity drive torque but not the 49 mm axial support overhang. Reducing print mass helps pan inertia; an integrated ribbed servo shoe may remove redundant saddle/cheek material, but the servo casing must only use its approved mounting interfaces. Do not turn the actuator casing into an unverified structural beam or obstruct its cooling.

The decisive missing evidence is a combined load/deflection and repeated-reversal measurement with a real actuator, actual horn and USB cable. No shortlisted device is declared structurally suitable for A solely from its advertised torque.

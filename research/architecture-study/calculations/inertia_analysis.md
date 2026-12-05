# Inertia and axis-placement analysis

**PHASE 2B — PRELIMINARY ENGINEERING ESTIMATE.** 27 September 2026. All unmeasured values are **ASSUMED**. No manufacturing CAD, hardware selection or fabrication dimension lock.

## Geometry-based inertia, not a point-mass shortcut

For a rectangular component with dimensions a,b,c and mass m:

`Ixx = m(b²+c²)/12`, `Iyy = m(a²+c²)/12`, `Izz = m(a²+b²)/12`.

For a solid cylindrical horn/stub: `I_axis = m r²/2`; `I_transverse = m(3r²+L²)/12`. Bodies are shifted by the parallel-axis theorem `I_O = I_C + m[(r·r)1 − r rᵀ]` and rotated by `I_world = R I_body Rᵀ`.

The phone is a cuboid, the cradle comprises four distributed rails and a pad, and frames/servos use their own cuboid tensors. Shafts/horns use cylindrical tensors. Cable mass is spread over declared equivalent boxes. These are mass allocations, not density-derived CAD mass properties.

For q=[pan,tilt], the coupled matrix is:

`M(q) = Σ[m JvᵀJv + Jωᵀ I_world Jω] + diag(I_reflected)`.

For tilt-moving bodies, `Jv_pan = ez × (p−Ppan)`, `Jv_tilt = ex × p`; `Jω=[ez,ex]` at pan=0. Pan symmetry removes dependence on pan angle, not dependence on tilt. The pan-axis offset, rotated payload tensor and cross-axis coupling are included. The 0.025 ×10⁻³ kg·m² actuator-reflected term is a common separate assumption.

## Identical-payload comparison

All inertia values below are **×10⁻³ kg·m²**, including the common reflected-inertia hypothesis. Tilt mass is a subset of pan mass. Pan ranges are sampled over ±60° tilt in 2° increments.

| Architecture | Pan-moving g | Tilt-moving g | Neutral pan I | Pan I over tilt | Tilt I |
| --- | --- | --- | --- | --- | --- |
| A | 425 | 287 | 0.600 | 0.600–1.070 | 0.675 |
| C1 | 443 | 290 | 0.689 | 0.689–1.160 | 0.676 |
| C2 | 449 | 290 | 0.689 | 0.689–1.160 | 0.676 |
| C2P | 449 | 287 | 0.600 | 0.600–1.071 | 0.675 |
| B | 506 | 301 | 1.018 | 1.018–1.488 | 0.676 |

The additional B supports do not materially change the phone's tilt inertia. Their principal dynamic penalty is on pan: the wider torque-transfer stack moves the same 75 g tilt servo outward. Small rotating-interface differences are counted explicitly.

## Radius optimization with real envelope accounting

The common cradle occupies approximately ±43 mm in X. Add 1 mm conceptual clearance to place the A/C horn plane at X=−44 mm. With 23 mm horn-plane-to-servo-CoM depth, the servo center is X=−67 mm. With pan at X=−18.5 mm, **servo CoM radius is 48.5 mm**. The first internal bearing remains at X=−49 mm: the smaller pan radius does not shorten the tilt cantilever.

For B, the independent tilt bearing/stub and short coupling shift the assumed horn plane to about X=−66 mm and the motor center to X=−89 mm: **70.5 mm servo radius** with the same pan position. This stack should be shortened if real hardware permits; it is not a necessity of four bearings in every possible layout.

The radius objective must minimize total head inertia, not just motor radius:

`Ipan(xpan) = Σ[Izz_component + m((x−xpan)²+y²)]`.

Its neutral minimum occurs at the mass-weighted mean X of the components independent of pan position. The model gives **17.40 mm left of the phone center**, including the cable mass allocation. The common 18.5 mm offset is close to that minimum and is retained for all concepts; the difference is smaller than the present mass/clearance uncertainty. It is not chosen separately to favor each concept.

The following is a physically meaningful sweep: move the pan axis while keeping the servo attached to the same payload/cradle. The heavier phone moves farther off pan as servo radius shrinks.

| Servo radius mm | Pan X mm | Phone offset mm | Neutral pan I ×10⁻³ |
| --- | --- | --- | --- |
| 40 | -27 | 27 | 0.638 |
| 50 | -17 | 17 | 0.599 |
| 60 | -7 | 7 | 0.644 |
| 70 | 3 | 3 | 0.773 |

**Minimum practical conclusion:** approximately 49–50 mm is a credible study target for this assumed body/cradle envelope. 40 mm is mathematically possible by moving pan farther toward the servo, but it increases total pan inertia and whole-head imbalance relative to the minimum. This is not a proof of assembly clearance or a universal minimum for all servo shapes. A deeper body, different output location, ear interference or a thicker phone case changes the result.

Rotate the servo's transverse output offset into Z to avoid an unnecessary Y radius. Keep cooling, the horn screw and mounting ears accessible. Do not move the camera lens to the pivot by adding a long bracket: retain the common lens location and calibrate the full camera transform, including translation and near-field parallax.

## Packaging and sweep limits

The portrait phone alone has a tilt-plane half-diagonal of about 80.1 mm. The assumed USB plug reaches 95 mm below the axis. A deck 112 mm below tilt leaves only roughly 13 mm between the plug's maximum-radius envelope and the deck's upper surface, before cable bend details. This motivates routing the USB lead sideways and anchoring near the axis; it does not certify the full sweep. The phone and cradle remain clear of the assumed A/C motor body in X by about 5 mm at neutral, and their X extent is unchanged by ideal tilt. Fasteners, lips, ears and the cable still need a swept-volume check.

Independent B pan support may deepen the stationary base rather than elevate the common moving deck relative to the payload. Absolute floor-to-camera height is consequently not locked. Stationary hardware added low in the base has little direct moving-inertia penalty, but its stack and load path can affect overall size and base overturning.

Every component's mass, coordinates and centroidal inertia are available in [results.json](../phase2b/data/results.json). Those allocations supersede earlier values only for this controlled Phase 2B comparison.

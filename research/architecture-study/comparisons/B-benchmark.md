# Supported fork as structural benchmark

**PHASE 2B — PRELIMINARY ENGINEERING ESTIMATE.** 27 September 2026. All unmeasured values are **ASSUMED**. No manufacturing CAD, hardware selection or fabrication dimension lock.

## What the structural benchmark establishes

B provides an explicit payload → two tilt stubs/bearings → fork → pan spindle/pair → fixed base load path. The same servos provide torque through short alignment-tolerant couplings. Correct alignment and axial location let structural loads bypass the actuator outputs, aside from horn/coupling reactions.

This is the **lowest mechanical load-path risk** of A/C/B under the present lack of servo support ratings. It is not automatically the lowest assembly risk or the fastest tracker. Bearing seats, shaft fits, coupling torsion and hot FDM creep can still dominate.

| Measure | A | C1 | B |
| --- | --- | --- | --- |
| Moving mass incl. phone/cable, g | 425 | 443 | 506 |
| Pan inertia neutral → max, ×10⁻³ kg·m² | 0.600 → 1.070 | 0.689 → 1.160 | 1.018 → 1.488 |
| Full raw operating torque pan / tilt, N·m | 0.112 / 0.075 | 0.118 / 0.076 | 0.139 / 0.078 |
| Local 3 N support displacement, mm (assumed springs) | 0.133 | 0.048 | 0.030 |
| Local rotation at 0.15 N·m, degrees | 0.107 | 0.043 | 0.037 |
| Torque-limited pan acceleration ceiling, °/s² | 5010 | 4581 | 3428 |

The four-bearing topology is not intrinsically excessive: one bearing at each tilt end and a pan pair are the straightforward independent-support benchmark. What deserves challenge is the stack length and outboard motor mass. B's current assumed horn/coupling/stub stack puts its motor at 70.5 mm pan radius. That is a packaging result, not a universal requirement. If a shorter actual coupling can preserve torque transmission and alignment accommodation, rerun the same mass model.

Compressing pan support spacing is not a free size reduction. A 0.25 N·m moment produces a pure-couple reaction of 11.4 N at 22 mm spacing, 16.7 N at 15 mm, and 25 N at 10 mm, before direct force/thrust. Recessing support hardware into the stationary base may shorten the external stack while preserving useful spacing.

The local spring estimate favors B structurally; the full-joint settling proxy does not establish a dynamic advantage because the same gear stiffness, additional coupling and larger pan inertia remain. Measure settling and optical error, not just bearing count. The +30% inertia scenario reduces B's conditional pan acceleration ceiling to **2503°/s²** under the same hypothetical actuator and margin, so the nominal 3,000°/s² target has limited robustness in this allocation.

## Printability and maintenance

Use a stationary ribbed base with a removable electronics lid that does not establish axis alignment. Keep actuator saddles replaceable. Split/capture bearing seats, provide a locating side and an accommodating side, use standard metal stubs and clamped torque interfaces, and leave access to the horn/coupling screws. Avoid tall thin bosses, unsupported precision press fits and a through-shaft that would intersect the phone.

Ribs and closed sections should carry loads into broad footprints; choose print orientations that do not place the main tensile load across weak layer interfaces. Add captive hardware where it improves assembly. Exact fits, shell thicknesses, inserts and materials require coupons after hardware selection. No precision machining, harmonic drive, belt, mandatory encoder or new actuator class is introduced here.

B earns its added mass if A/C cannot hold output stiffness/retention over temperature and cycling, or if independent replacement and future payload load justify it. The current assumptions establish a useful benchmark, not a measured benefit sufficient to select it outright.

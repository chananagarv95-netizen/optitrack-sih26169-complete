# Static, dynamic and structural analysis

**PHASE 2B — PRELIMINARY ENGINEERING ESTIMATE.** 27 September 2026. All unmeasured values are **ASSUMED**. No manufacturing CAD, hardware selection or fabrication dimension lock.

## Static loads

`τg = m g e_perpendicular`; vertical pan has zero gravity drive torque on a level base. Gravity can nevertheless create pan overturning moment `M = m g r_horizontal`. Tilt's axial overhang L creates bending `M_b = F_radial L`; it is not the same distance as e.

The common phone/cradle alone produces 0.00809 N·m gravity torque at e=3 mm and 2.698 N weight. The model adds each architecture's moving interfaces and the same USB lead allocation. The table is the neutral pose, self-weight only. Tilt static axial force is zero for an ideal horizontal shaft; operating cable and acceleration forces are not zero.

| Concept | Tilt gravity drive N·m | Tilt radial weight N | Pan axial weight N | Pan overturning N·m | Tilt structural path |
| --- | --- | --- | --- | --- | --- |
| A | 0.0085 | 2.815 | 4.169 | 0.0103 | servo 0.136 N·m overhang |
| C1 | 0.0085 | 2.845 | 4.346 | 0.0193 | shared; see reactions below |
| B | 0.0085 | 2.953 | 4.964 | 0.0097 | independent stubs |

Ideal two-station tilt reactions, under neutral self-weight:

| Concept | Left radial N | Right radial N | Interpretation |
| --- | --- | --- | --- |
| C1 | 1.494 | 1.351 | Servo + idler, ideal pin limit |
| B | 1.566 | 1.387 | Independent left/right stub supports |

C's actual sharing is stiffness-dependent because the servo already has two internal supports. Its ideal left reaction acts at the horn plane, only about 5 mm ahead of the first internal bearing: the long payload overhang is replaced by a much shorter local overhang. It is not a zero-load servo. B's bearing calculation conservatively assigns rotating-interface weight to the independent stubs; the actuator still carries its own horn/coupling reactions.

For A's internal bearings separated by s=12 mm, use the actual horn-plane wrench and bearing setback. In a transverse plane, `R_upper = F + M_at_upper/s` and `R_lower = −M_at_upper/s`, with signs chosen for equilibrium. A small external force can therefore create much larger, opposing internal reactions. Capacity, housing fit and clearance remain unknown.

## Dynamic equations and reversal

`τ = M(q) q̈ + C(q,q̇) + g(q) + τ_friction + τ_cable`.

With only tilt dependence, `C_pan = M11′ ωpan ωtilt + M12′ ωtilt²` and `C_tilt = −0.5 M11′ ωpan²`. Components are also evaluated by Newton–Euler: `F=Σm(a−g)` and `M=Σ[Iα + ω×Iω + r×m(a−g)]`. Cross-axis terms include rotation of the tilt axis during pan. A separate verification compares the two formulations.

The operating envelope samples tilt ±60° in 2° steps, each speed in {−300,0,+300}°/s, and both acceleration signs at 3,000°/s². This is a conservative instantaneous envelope, not a complete feasible trajectory at every limit. Maxima in different columns need not occur together. Rigid-body support loads exclude cable force; the explicit cable additions below cover that separately.

| Concept | Max acceleration-only pan/tilt N·m | Max velocity-coupling pan/tilt N·m | Total raw pan/tilt N·m | 2× design demand pan/tilt N·m |
| --- | --- | --- | --- | --- |
| A | 0.057 / 0.036 | 0.018 / 0.009 | 0.112 / 0.075 | 0.224 / 0.151 |
| C1 | 0.062 / 0.036 | 0.018 / 0.009 | 0.118 / 0.076 | 0.235 / 0.153 |
| C2 | 0.062 / 0.036 | 0.018 / 0.009 | 0.120 / 0.076 | 0.239 / 0.153 |
| C2P | 0.057 / 0.036 | 0.018 / 0.009 | 0.117 / 0.075 | 0.234 / 0.151 |
| B | 0.079 / 0.036 | 0.018 / 0.009 | 0.139 / 0.078 | 0.278 / 0.157 |

Total raw demand includes gravity, friction and cable with conservative opposing signs. A factor of two multiplies the complete demand; no separate unreported reserve is hidden in the table.

Reversing +300°/s to −300°/s requires a 600°/s velocity change: **at least 0.200 s at 3,000°/s²**, before jerk shaping, control latency and settling. Reversal does not require `2 Iα` merely because velocity changes sign: the specified acceleration is already `Δω/Δt`. Backlash impact and jerk can create additional peaks, which this smooth rigid-body model does not predict. A full-rate reversal is not instantly available near a travel limit.

## Peak versus continuous capability

The shared illustrative peak curve provides 0.30 N·m at 300°/s. The following ratios compare that value with the maximum raw demand. A ratio ≥2 clears only this assumed peak-torque screen.

| Concept | Available/raw pan ratio | Available/raw tilt ratio | Torque-limited equal-axis acceleration ceiling, pan/tilt °/s² | With +30% inertia/coupling, pan/tilt °/s² |
| --- | --- | --- | --- | --- |
| A | 2.68 | 3.98 | 5010 / 9176 | 3672 / 6898 |
| C1 | 2.55 | 3.93 | 4581 / 9093 | 3356 / 6833 |
| B | 2.16 | 3.82 | 3428 / 8924 | 2503 / 6702 |

The acceleration ceilings enforce the 2× margin across the sampled speed/tilt envelope and assume equal acceleration magnitudes on both axes. The smaller axis value governs simultaneous motion. They are **conditional motor-torque ceilings, not achievable mechanism ratings**: output support, real torque-speed behavior, travel, electrical supply, temperature, jerk and closed-loop stability may impose lower limits. B's smaller pan margin makes it especially sensitive to inertia/cable uncertainty. None of the nominal peak screens qualifies continuous operation.

The no-load speed intercept is the same assumed 480°/s for every concept. Including 3,000°/s² simultaneous acceleration and the 2× margin gives the following conservative torque-limited equal-axis speed ceilings; the real actuator, support and camera can impose lower limits:

| Concept | Conditional speed ceiling °/s |
| --- | --- |
| A | 340 |
| C1 | 334 |
| B | 312 |


These are instantaneous motion-envelope bounds, not sustained-speed ratings or a guarantee of 240° pan travel. Exposure blur, USB/video latency and available FOV headroom must be tested with the actual camera. For a constant target rate v, latency L and camera accelerating from rest, a useful initial headroom estimate is `vL+v²/(2α)`. At 180°/s, 80 ms and 3,000°/s² it is 19.8° before uncertainty and jerk allowances: prediction must start well before the edge.

For a reproducible cyclic screen, use `pan=30° sin(10t)` and `tilt=20° cos(10t)`: pan peaks at 300°/s and 3,000°/s²; tilt peaks at 200°/s and 2,000°/s². RMS below conservatively uses `|rigid torque| + friction + cable`. It is a mechanical proxy, not motor copper-loss or gearbox-temperature prediction.

| Concept | Cyclic RMS proxy pan/tilt N·m | 2× RMS pan/tilt N·m | Holding proxy pan/tilt N·m | Max cyclic fraction in cycle/hold mixture, pan/tilt |
| --- | --- | --- | --- | --- |
| A | 0.063 / 0.044 | 0.126 / 0.089 | 0.030 / 0.028 | 0.52 / 1.00 |
| C1 | 0.067 / 0.045 | 0.135 / 0.091 | 0.030 / 0.028 | 0.44 / 1.00 |
| B | 0.083 / 0.047 | 0.166 / 0.095 | 0.030 / 0.028 | 0.27 / 1.00 |

The mixture fraction solves `d τrms,cycle² + (1−d) τhold² ≤ (0.10/2)²`. It exposes limitations of the assumed continuous envelope; it is **not a recommended thermal duty cycle**. A real actuator must be characterized with its driver, supply, temperature and load. A static hold calculation, a 0.2 s peak event and a 60-minute tracking demonstration are different capability questions.

## Structural support screen and bearing reactions

A's conservative combined-load requirements are built from the component extrema, plus 0.5 N arbitrary-direction cable force, 0.020 N·m tilt cable moment and 0.010 N·m pan rocking allowance. Moment norms combine independent extrema conservatively. Tilt first-support setback is 5 mm behind the horn; pan first support is 9 mm below the moving deck. The pan service loop is anchored low to avoid transmitting cable pull at full head height.

| A output | Radial N, operating / 2× | Axial N, operating / 2× | Bending N·m, operating / 2× |
| --- | --- | --- | --- |
| Tilt | 3.386 / 6.773 | 0.706 / 1.411 | 0.236 / 0.472 |
| Pan | 0.625 / 1.249 | 4.721 / 9.442 | 0.093 / 0.187 |

These are screening requirements, not proof that the assumed servo supports them. A component-wise bound is conservative but does not cover unspecified shock, thermal degradation or fatigue. Axial retention must work in both directions for tilt cable/acceleration loads.

B's pan pair is assumed 22 mm apart, with upper station 4 mm below the deck and lower station 26 mm below. `ΣR=F` and `Σr×R=M` give load sharing. Under the declared component-wise dynamic/cable bounds, the two radial reaction upper bounds are **3.944 / 4.766 N before the 2× load factor**. The axial locating side carries the full pan axial load; do not simply divide thrust by two. Bearing dynamic/static capacity, fits and seat stiffness must be checked after selection.

C2's external pan support is 25 mm from an effective servo support station. A moment component alone therefore contributes approximately `M/0.025` N reaction. The real two internal servo bearings plus one external station are stiffness-dependent. In the defined C2 variant the external bearing accommodates axial motion, so the servo still retains pan thrust. If axial retention is the failing mode, this C2 does not solve it. C2P/B independently locate pan thrust through the supported spindle.

Using the explicitly assumed pan support springs in [assumptions.md](assumptions.md), the local pan compliance comparison is:

| Variant | Radial deflection at 1 N, mm | Rocking at 0.15 N·m, ° | Axial sag under self-weight, mm |
| --- | --- | --- | --- |
| A | 0.0210 | 0.107 | 0.0834 |
| C1 | 0.0210 | 0.107 | 0.0869 |
| C2 | 0.0030 | 0.079 | 0.0881 |
| C2P | 0.0029 | 0.071 | 0.0088 |
| B | 0.0029 | 0.071 | 0.0099 |


This table excludes drivetrain twist and the rest of the base. It illustrates why C2 can reduce rocking yet leave axial sag/retention unresolved. Halving any assumed support stiffness can erase a small predicted advantage; bearing count is not a stiffness measurement.

## Estimated deflection: local support versus whole mechanism

For an equivalent support at coordinate x, with transverse stiffness kr and angular stiffness kθ:

`K = Σ [[kr, kr x], [kr x, kr x²+kθ]]`; `[translation, rotation]ᵀ = K⁻¹ [F,M]ᵀ`.

This small-displacement model includes the servo angular spring and the idler's radial stiffness. It makes the unknowns visible; it is not a finite-element prediction of printed parts. The common test applies 3 N transverse load at O, separately from a 0.15 N·m rocking couple. B's zero rotation under perfectly centered force is a symmetry result, not a zero-deflection or perfect-bearing claim.

| Support | 3 N displacement mm | 3 N rotation ° | 0.15 N·m rotation ° | 3 N displacement at quarter stiffness mm |
| --- | --- | --- | --- | --- |
| A | 0.133 | 0.095 | 0.107 | 0.530 |
| C1 | 0.048 | 0.015 | 0.043 | 0.190 |
| B | 0.030 | 0.000 | 0.037 | 0.120 |

These values exclude the remaining frame/base compliance and gearbox torsion. A vertical weight on the side-supported phone can produce roll about the optical ray; a lateral force can produce pointing error. Do not equate every structural rotation with identical image motion. Measure the actual lens attitude and translation.

For the separate steel-root illustration, `σb=32M/(πd³)` and `θ≈ML/(EI)`. At 0.30 N·m, assumed d=5 mm and free L=12 mm, nominal stress is **24.4 MPa** and shaft slope **0.034°**. A spline root, screw bore, bearing seat, case or horn joint may dominate. This is not a fatigue or yield pass.

## Compliance, resonance and settling

For the declared series stiffnesses: `1/k_joint = 1/k_gear + 1/k_horn + 1/k_frame + 1/k_coupling`. Then `fn=(1/2π)√(k_joint/I)` and approximate small-signal 2% settling `ts≈4/(ζ√(k_joint/I))`.

| Concept | Joint twist at 0.10 N·m ° | Pan/tilt modal proxy Hz | Pan/tilt settling proxy s |
| --- | --- | --- | --- |
| A | 0.396 | 18.5 / 23.3 | 0.229 / 0.182 |
| C1 | 0.396 | 17.8 / 23.3 | 0.239 / 0.182 |
| B | 0.396 | 15.7 / 23.3 | 0.271 / 0.182 |

All values depend on assumed springs and damping. A digital servo's active loop, gear deadband, friction and saturation are not a passive linear oscillator. These figures identify a plausible resonance region for testing, not guaranteed settling times or allowable controller bandwidth. Changing damping from 0.15 to 0.05 triples the proxy settling time; changing it to 0.30 halves it. A/C share the same drivetrain stiffness assumption: the idler improves transverse support without being credited as a gear-backlash cure.

**The assumed 20 N·m/rad gearbox spring does not meet the earlier 0.15° total-joint elastic-rotation target under 0.10 N·m in any variant.** That target needs at least 38.2 N·m/rad assembled stiffness. The nominal A/C series frame/horn allocation would require about 143 N·m/rad gearbox stiffness to reach it. This is a conditional shortfall in an assumed compliance model, not a measured servo failure. It is a reason to measure powered stiffness before selecting hardware, and to avoid claiming any architecture already meets the full pointing requirement.

Backlash is presently unmeasured for every concept. A has gears, spline/horn fit and case motion; C adds an alignment-sensitive idler; B adds couplings, shaft fits and bearing seats. More independent structural support does not automatically give less reversal lost motion. Apply the same candidate servo and measure powered/unpowered reversal separately. Fatigue/life remains unknown without actual materials, support ratings, temperature and cycling data; neither a nominal stress calculation nor a short functional demonstration establishes life.

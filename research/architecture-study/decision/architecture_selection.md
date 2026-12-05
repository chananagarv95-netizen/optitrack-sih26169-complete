# Architecture selection boundary and next engineering test

**PHASE 2B — PRELIMINARY ENGINEERING ESTIMATE.** 27 September 2026. All unmeasured values are **ASSUMED**. No manufacturing CAD, hardware selection or fabrication dimension lock.

## Stage outcome

**The minimum-component candidate is A; the minimum-support candidate is C1; B remains the structural benchmark.** The available evidence cannot yet qualify the servo outputs or establish continuous tracking performance, so this stage defines a testable selection boundary rather than a subjective winner.

## 1. What the calculations establish with high confidence

Conditional on the declared geometry and masses, equilibrium and rigid-body dynamics agree. Lower perpendicular payload imbalance reduces gravity torque; shorter axial overhang reduces output bending; moving the motor inward reduces its inertia contribution only if the rest of the head is also accounted for. The same phone and cradle dominate tilt inertia in all three concepts. A single well-aligned idler provides a new reaction location and can reduce the long tilt cantilever load.

These are high-confidence mechanical relationships, not high-confidence numerical predictions for unspecified hardware. The mass allocations, torque curve, compliance and cable forces are still assumed.

## 2. What remains uncertain

Actual servo output construction/rating, horn stiffness and retention, torque-speed and duty capability, gear/shaft play, thermal behavior, reflected inertia, frame/seat compliance, idler alignment, real cable torque, usable travel, collision clearance and sensor/video latency. Local spring deflections and modal settling estimates are hypotheses. No life prediction or continuous-operation qualification has been made.

The deliberately assumed gearbox compliance also misses the 0.15° elastic-rotation target at 0.10 N·m for all three mechanisms; a bearing upgrade alone cannot resolve that. The cyclic RMS screen exceeds the assumed continuous pan torque envelope after the 2× margin. These are unresolved performance gates, not details to defer until after manufacture.

## 3. Lowest mechanical risk

**B has the lowest structural load-path risk** because independent supports can carry payload reactions without relying on unqualified actuator output seats. It has greater alignment/interface complexity and less pan acceleration margin. The distinction matters: structural confidence is not a claim of lower total project risk.

## 4. Lowest moving inertia

**A** in the controlled model: **425 g pan-moving mass and **0.600–1.070 ×10⁻³ kg·m² pan inertia over the tilt range. C1 is **443 g; B is **506 g. The same payload makes their tilt inertias nearly equal. The approximately 49 mm motor radius is a preliminary packaging target; 40 mm does not minimize the whole head's inertia.

## 5. Lowest component count

**A:** two servos, zero external bearings, zero separate shafts and zero torque couplings. Internal servo bearings/gears still exist. C1 adds one bearing and one short stub; B uses four external bearings, three shafts/stubs and two torque couplings. A lower count does not establish adequate output support life.

## 6. Strongest structural support

**B** offers the most explicit independent support arrangement. C1 can substantially improve tilt support at small moving-mass cost, but pan remains servo-supported. C2 can help pan rocking while still leaving thrust retention on the servo. The equivalent stiffness model favors support sharing, subject to alignment and real assembled stiffness.

## 7. Greatest sensitivity to CoM offset

For **perpendicular tilt imbalance**, A/C/B have essentially the same gravity-torque sensitivity because they carry the same payload. For **axial support overhang**, A's unsupported tilt is most sensitive in output bending/internal bearing reaction. For **pan inertia and available acceleration margin**, B's outboard mass and higher baseline inertia leave the least reserve. There is no physically sound single ranking that merges these different offsets.

## 8. Physical test that discriminates between A and C

Run the same actuator, dummy payload, balance, cable and command profile with the idler disengaged and engaged on one fixture. First keep mass unchanged to isolate support; then remove the unused brace to measure A's true inertia advantage. Measure support motion, powered/unpowered lost motion, lens/image error, settling, current and temperature. Repeat at travel extremes and hot after cycling. [Detailed protocol](../comparisons/A-vs-C.md).

The first engineering test should be **this A/C1 support-and-reversal comparison**, starting with controlled static loading and low-speed motion. It directly tests the main unknown that separates them. It does not require committing to a final printed head or mandatory production encoder.

## 9. Information required before detailed CAD

- Actual phone/case mass, dimensions, combined CoM, active lens location, FOV/video crop and USB connector/cable envelope.
- One candidate servo used identically across concepts: dimensional drawing, spline/horn, actual travel, supply/current, loaded torque-speed response, readback behavior and output-load/support information.
- Required motion profile, target angular rate, acceleration/jerk, allowable lost motion/settling, tracking duty, camera exposure/latency and reacquisition range.
- Real cable force/torque over angle; fixture measurements of output/seat/frame stiffness, backlash and hot response.
- Bearing/shaft/horn interfaces if support is needed; print volume, filament, orientation, dimensional repeatability and fit coupons.

## Minimum viable mechanism and decision boundary

The smallest **candidate** is the balanced, offset-pan, direct-drive A with modular case saddles and controlled USB loops. It becomes mechanically credible only when its actual output support, lost motion and duty envelope meet the common test requirements. The smallest established **support modification** is C1's one tilt idler. If A fails tilt support but C1 passes without excessive preload or settling penalty, C1 is justified. If pan is the failure, choose the support arrangement that addresses that measured failure; do not add bearings by habit. If independent support is needed on both axes, use B as the benchmark and optimize its actuator stack before adding complexity.

No architecture is released for manufacture, no servo is selected for purchase, and no STL/STEP or fabrication dimensions are supplied. Earlier studies and references remain preserved. The next recommendation is the discriminating test, followed by the team's architecture decision using measured results.

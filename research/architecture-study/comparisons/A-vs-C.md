# Darkhorse versus minimum-support hybrids

**PHASE 2B — PRELIMINARY ENGINEERING ESTIMATE.** 27 September 2026. All unmeasured values are **ASSUMED**. No manufacturing CAD, hardware selection or fabrication dimension lock.

## What adding the minimum support changes

C0 is A: zero external bearings, both axes structurally supported by the servos. C1 adds one far-side tilt bearing, short stub and brace. It does not change the actuator, phone, cradle, commanded motion or pan axis.

| Variant | External bearings | Shafts/stubs | Couplings | Moving g | Neutral pan I ×10⁻³ | Structural purpose |
| --- | --- | --- | --- | --- | --- | --- |
| A / C0 | 0 | 0 | 0 | 425 | 0.600 | Servo-only baseline |
| C1 | 1 | 1 | 0 | 443 | 0.689 | Share tilt cantilever load |
| C2 | 2 | 1 tilt stub + 1 pan sleeve | 0 | 449 | 0.689 | C1 + cooperating radial pan support; thrust stays on servo |
| C2P | 2 | 1 | 1 | 449 | 0.600 | Independent pan pair; tilt still cantilevered |

C1 costs **18 g of moving mass**, approximately **4.2%**, and **14.9% neutral pan inertia** in this allocation. It directly attacks the long tilt overhang. No calculation here proves that one bearing is universally necessary or sufficient: zero is credible only if the actual servo qualifies, and one is sufficient only if pan support also qualifies.

## Why one idler can help, and why it can hurt

The idler creates a second external reaction location across the cradle. It can reduce internal servo bearing reaction and angular compliance, but a stiff servo plus a misaligned external bearing is overconstrained. Alignment, the cradle's span stiffness and idler-seat creep must be measured. An axially accommodating idler arrangement avoids imposing unwanted thrust as the frame warms or the phone clamp changes.

The equivalent support model reduces local 3 N displacement from **0.133 to 0.048 mm** under its declared spring assumptions. This is a hypothesis to test, not a measured improvement. The same gearbox remains in both concepts. If tooth clearance or control deadband dominates, adding the idler may add assembly work without improving image-space reversal.

## Meaning of two bearings

C2 deliberately keeps one tilt idler and adds a pan support that works with the servo. Its 25 mm effective station separation increases leverage against pan rocking. The pan servo remains the axial locator; the external support must accommodate axial motion and does not solve failed servo thrust retention. A precision fit is not assumed from an FDM pocket: use a replaceable seat and alignment adjustment.

C2P spends both bearings on independent pan support and introduces a pan spindle/coupling. It addresses thrust/overturning while leaving Darkhorse's tilt cantilever. This is meaningful only if testing identifies pan as the dominant problem. One extra pan bearing without a tilt idler similarly leaves tilt unresolved.

A single independent moment-carrying bearing unit is another possible pan repair, but it is not interchangeable with an arbitrary single small radial bearing. SKF describes double-row angular-contact arrangements that can resist combined loads and tilting moments; this supports the principle, not a selected inexpensive component or fit. [SKF discussion](https://evolution.skf.com/flexible-solutions-with-angular-contact-ball-bearings/). No such unit is silently substituted into C2's count.

## Discriminating physical test

Use one modular fixture with the **same physical servo, metal horn, dummy phone mass/inertia, cradle, cable and command trace**, first with the idler disengaged and then engaged. Keep the neutral balance and pan-axis offset unchanged. The removable brace should let the first comparison retain the same attached mass while changing support engagement; then repeat with the brace removed to measure A's actual mass advantage. Record configuration mass in each case.

1. Measure passive and powered angular play, transverse displacement and output/case rotation under the same known loads, including a 3 N transverse load and 0.15 N·m rocking couple. Resolve measurement noise below roughly 0.02° and 0.02 mm if practical; report it if not achievable.
2. Repeat small reversals and progressively approach the 300°/s, 3,000°/s² envelope within the measured actuator capability. Log output angle, lens/image error, settling, current, voltage and temperature. Use synchronized temporary instrumentation; a production encoder is not mandatory.
3. Dress the real USB cable identically and test both tilt/pan extremes. Compare connected-cable and slack/disconnected mechanical control runs without changing the payload mass allocation. Measure cable force rather than treating its absence as normal operation.
4. Repeat after warming and after an initial 10,000 reversal-event screen. Inspect change in play, fastener/horn seating and current. This screens degradation; it does not establish lifetime.

Initial acceptance targets are ≤0.5° total measured reversal lost motion and ≤0.15° additional elastic rotation under a defined 0.10 N·m load, inherited as targets rather than achieved values. If the actual servo cannot meet the basic lost-motion target, changing support topology will not fix that by itself. Pan retention/rocking is a separate gate before phone use or sustained tracking.

Advance C1 only if it measurably reduces support motion or improves hot reversal/settling enough to justify its inertia and alignment burden. Retain A if it meets the same structural/control envelope without the idler. If neither passes pan, evaluate C2/C2P/B according to the measured failure mode. No architecture is selected by appearance.

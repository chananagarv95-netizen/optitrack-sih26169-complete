# C1 one-idler hybrid load analysis

**PRELIMINARY ENGINEERING ESTIMATE — 27 September 2026.** Analytical loads and packaging hypotheses, not measured performance or fabrication dimensions. No hardware is selected.

**One properly supported idler can materially reduce tilt-output bending for an 18 g modeled moving-mass increment.** It does not independently support the pan axis, unload tilt drive torque, remove gearbox play or guarantee stiffness. Its useful load share depends on the stiffness and alignment of the printed outrigger.

## Precisely what changes

C1 retains the A actuator, horn and payload. It adds one 5 g external radial bearing at X = +48 mm, a 3 g rotating stub near X = +46 mm, and a 10 g pan-stage outrigger at X = +55 mm. The driven horn is at X = −44 mm: support spacing **92 mm**, ASSUMED. The idler is on the opposite side of the PHONE, not on the back of the servo case. A supplied rear servo idler cannot substitute for this load path.

Use the driven side as the axial locator and let the opposite support accommodate axial thermal/assembly mismatch. In this model the single idler removes **zero axial load** from the tilt servo. It removes zero drive torque except that it adds a small friction demand. It adds mass to pan, so pan thrust, inertia and bending generally increase.

## Ideal pin support versus a real servo output

For vertical load F and generalized moment Q = −My about the phone centre, an ideal pin pair gives Rright = (Q−aF)/(b−a), Rleft = F−Rright, with a = −0.044 m, b = +0.048 m. At neutral C1, F = 2.8449 N and Q = −0.0008829 N·m, giving Rleft = 1.49389 N and Rright = 1.35101 N. That result assumes the driven end carries no rocking couple. A servo output has finite rocking stiffness, so these reactions are not automatically the actual reactions.

For a rigid cradle with transverse displacement u(x) = u0 + φx, solve **K[u0,φ]ᵀ = [F,Q]ᵀ**, where K = Σ[[kr,krx],[krx,krx²+kθ]]. ASSUMED driven-end kr = 50,000 N/m and rocking kθ = 80 N·m/rad; idler kr = 20,000 N/m and kθ = 0. These include local mount compliance, not measured bearing stiffness. For vertical displacement My,horn = −kθφ. The first-bearing moment adds the driven radial reaction times its setback. The same equations apply in the other transverse plane.

| Static neutral quantity | C1 load with idler absent | C1 with assumed elastic idler | Reduction / transfer |
| --- | --- | --- | --- |
| Radial force carried by driven output, N | 2.8449 | 1.7082 | 40.0% |
| Idler radial reaction, N | 0 | 1.1367 | 39.96% of total weight |
| First-support bending magnitude, N·m | 0.13852 | 0.02826 | 79.6% |
| Local centre deflection, mm | 0.1253 | 0.0450 | 64.1% |
| Local rocking slope, degrees | 0.08902 | 0.01412 | 84.1% |

The absent-idler column deliberately uses the **same C1 load**, including its stub, to isolate support benefit. Ordinary A is 3 g lighter in tilt; its static first-support bending is 0.13572 N·m. The improvement percentages above are exact solutions of the stated elastic model, not exact predictions of unknown hardware. Local support deflection excludes whole-frame bending, horn distortion and drive torsional compliance.

## Stiffness and alignment sensitivity

| Idler radial stiffness N/m | Driven Fz N | Idler Fz N | Signed first-support My N·m | Centre deflection mm | Added idler force from +0.1 mm seat error N |
| --- | --- | --- | --- | --- | --- |
| 0 | 2.845 | 0.000 | -0.13852 | 0.1253 | -0.000 |
| 2000 | 2.526 | 0.319 | -0.10754 | 0.1027 | -0.160 |
| 5000 | 2.232 | 0.613 | -0.07902 | 0.0820 | -0.307 |
| 20000 | 1.708 | 1.137 | -0.02826 | 0.0450 | -0.569 |
| 100000 | 1.373 | 1.472 | 0.00422 | 0.0214 | -0.736 |
| 1000000 | 1.269 | 1.576 | 0.01435 | 0.0140 | -0.789 |

A very soft outrigger transfers little load; an extremely stiff idler can reverse the servo rocking moment through compatibility. More stiffness is not monotonically equivalent to smaller absolute moment at every plane. At the baseline 20,000 N/m, 0.1 mm vertical misalignment produces about **0.569 N of assembly preload**, half the normal idler reaction. The 0.1 mm is a sensitivity scenario, not a fabrication tolerance. Use an adjustable/shimmed replaceable seat; align unloaded, then verify loaded axis position. Axial float alone does not cure radial misalignment.

| Assumed servo rocking stiffness N·m/rad | Idler reaction N | First-support My N·m | Centre deflection mm |
| --- | --- | --- | --- |
| 20 | 1.275 | -0.01488 | 0.0469 |
| 80 | 1.137 | -0.02826 | 0.0450 |
| 320 | 0.960 | -0.04536 | 0.0426 |
| 1280 | 0.859 | -0.05517 | 0.0413 |

## Dynamic load relief and what remains

| Operational envelope including cable | A | C1 | C1 required with 2× | Reduction vs A (negative = increase) |
| --- | --- | --- | --- | --- |
| Tilt output radial, N | 3.3820 | 2.4428 | 4.8856 | 27.8% |
| Tilt output axial, N | 0.7057 | 0.7110 | 1.4221 | -0.8% |
| Tilt first-support bending, N·m | 0.2295 | 0.0586 | 0.1173 | 74.5% |
| Pan output radial, N | 0.6094 | 0.6683 | 1.3366 | -9.7% |
| Pan output thrust, N | 4.7210 | 4.8976 | 9.7952 | -3.7% |
| Pan first-support bending, N·m | 0.0844 | 0.0994 | 0.1987 | -17.7% |

The idler’s operational radial envelope is **1.794 N**, requiring at least **3.588 N** in the 2× structural screen. The bearing rating alone will likely be easier to satisfy than the seat stiffness, fit, alignment and retention requirements; no actual bearing is selected. Its axial service load is nominally zero because the driven side locates the cradle.

The assumed 12 mm internal servo support span gives C1 front/rear radial envelopes **6.45 / 4.89 N**, compared with A’s **22.47 / 19.12 N**, before the 2× factor. Idler relief is therefore especially meaningful for internal bearing loading and rocking. Gear tooth loads from tilt drive torque remain.

## Real actuator envelope effects

| Envelope | A 2× tilt bending N·m | C1 2× tilt bending N·m | C1 pan 2× peak N·m | C1 tilt 2× peak N·m | Pan inertia increase % |
| --- | --- | --- | --- | --- | --- |
| D954SW | 0.4924 | 0.1327 | 0.2369 | 0.1529 | 8.2 |
| XC430-W150 | 0.4589 | 0.1173 | 0.2316 | 0.1529 | 8.6 |
| XM430-W210 | 0.4589 | 0.1173 | 0.2358 | 0.1529 | 8.3 |
| ST3215-HS-68g-envelope | 0.4656 | 0.1203 | 0.2334 | 0.1529 | 8.5 |

These calculations use identical assumed support stiffness for each envelope to isolate mass/geometry. They do not prove that a plastic-bushing XC430-W150 behaves like the ball-bearing XC430-T150BB or XM430. The real support coefficients must be identified for the selected model and its mounts.

## Print loading and the supported-fork benchmark

C1’s idler-outrigger root at (+55,0,−112) mm has modeled component envelopes |F| ≤ (0.02927, 0.52087, 1.57488) N and |M| ≤ (0.05618, 0.00918, 0.00335) N·m before cable/reserve. The left root has |F| ≤ (0.07367, 0.46688, 3.09186) N and |M| ≤ (0.08636, 0.04946, 0.02435) N·m. Load has moved into the right cheek and bridge; it has not disappeared. Size ribs, fastener couples and bearing-seat retention from those cut loads, then include the cable increments and 2× reserve.

At the baseline support coefficients, the idler cable reaction increment is bounded by 0.5|∂R/∂F| + 0.02|∂R/∂Q| ≈0.332 N; a 112 mm outrigger adds up to about 0.037 N·m root bending from that increment. A ribbed outrigger is needed: a flat flexible tab can destroy most of the expected benefit. Printed-fit creep or an unsupported press fit can add backlash even if the bearing itself is stiff.

B uses two external tilt bearings at ±48 mm and two independent pan bearings 22 mm apart. Its neutral tilt bearing reactions are 1.566/1.387 N. Dynamic+cable left/right radial envelopes are 2.494/2.363 N; one tilt bearing locates the 0.695 N axial envelope. Pan upper/lower radial envelopes are 4.223/3.695 N, with 5.516 N thrust assigned to the locating support. Double these for the structural screen. The short pan span amplifies bearing force.

Those B quantities are **external bearing loads**, not servo shaft loads. With appropriately compliant alignment couplings, B’s actuator outputs transmit drive torque and nominally negligible structural force; residual coupling forces remain unquantified. The analysis JSON retains generalized support-channel names for B, but its “servo_F” channel denotes the left external tilt bearing. Do not apply A’s internal-bearing formula to B’s motor as a physical prediction.

B moves 506 g versus C1 443 g and A 425 g; its maximum pan inertia is 1.39× A. B provides the strongest independent support and lowest actuator structural-load risk, at the cost of four external bearings, more alignment interfaces and possible coupling compliance/play. C1 is the smallest modeled structural intervention; A remains the minimum component/inertia baseline.

## Next discriminating test, before hardware selection

Use one borrowed/available candidate actuator, its actual horn, the same dummy phone/cradle, frame, supply and USB service loop. Make the opposite idler removable; preserve the cradle/stub mass with a dummy allocation when comparing. No test hardware has been built in this stage.

1. Measure reversible radial displacement and rocking at the horn and camera location under known forces/couples. Test with power off for structural play, then powered for holding response. Separate case motion from shaft motion using two indicators or calibrated optical markers. Measure idler reaction if feasible; fit kr and kθ to several independent load cases.
2. Sweep the actual cable through all pan/tilt travel with a force gauge; verify the 0.5 N, 0.030/0.020 N·m bounds. Record temperature dependence, USB continuity and connector strain.
3. After the static-load gate, execute jerk-limited ramps and the specified 30° quadrature cycle. Measure actual 300°/s, 3000°/s², latency, reversal dead zone, ring-down, current, supply droop and temperature. A position command is not proof of achieved motion.
4. Run until thermal steady state (provisional criterion: <1°C change per 5 min for three intervals, at least 30 min total), staying within manufacturer limits. Observe whether thermal/current limiting changes tracking. Extend endurance testing to an agreed mission duration; this short test is not a life qualification.
5. A useful provisional discrimination gate is ≥50% reduction in rocking/deflection with C1, no binding across travel, and no material increase in drive hysteresis. Both configurations must still meet the absolute optical-error and thermal limits. Final pointing/settling limits remain to be agreed.

C1 has a meaningful modeled benefit for one extra bearing, **conditional on the seat and servo stiffness**. The next decision should use this A/C1 test and the manufacturer’s combined-load evidence. Detailed CAD and purchasing remain open.

# Phase 2B architecture comparison

**PHASE 2B — PRELIMINARY ENGINEERING ESTIMATE.** 27 September 2026. All unmeasured values are **ASSUMED**. No manufacturing CAD, hardware selection or fabrication dimension lock.

## Scope and quantitative outcome

The common phone/cradle, axes, actuator envelope and motion target remove the earlier comparison's unequal payload and actuator assumptions. This phase models A, C0/C1/C2/C2P and B; it creates no new D/E branch and no manufacturing files.

| Quantity | A — Darkhorse | C1 — Hybrid | B — Supported fork |
| --- | --- | --- | --- |
| External bearings | 0 | 1 | 4 |
| Separate shafts / stubs | 0 | 1 | 3 |
| Torque couplings | 0 | 0 | 2 |
| Identical servos | 2 | 2 | 2 |
| Moving mass incl. phone/cable, g | 425 | 443 | 506 |
| Pan inertia neutral → max, ×10⁻³ kg·m² | 0.600 → 1.070 | 0.689 → 1.160 | 1.018 → 1.488 |
| Tilt inertia, ×10⁻³ kg·m² | 0.675 | 0.676 | 0.676 |
| Static gravity drive pan / tilt, N·m | 0.0000 / 0.0085 | 0.0000 / 0.0085 | 0.0000 / 0.0085 |
| Acceleration-only torque pan / tilt, N·m | 0.057 / 0.036 | 0.062 / 0.036 | 0.079 / 0.036 |
| Full raw operating torque pan / tilt, N·m | 0.112 / 0.075 | 0.118 / 0.076 | 0.139 / 0.078 |
| Local 3 N support displacement, mm (assumed springs) | 0.133 | 0.048 | 0.030 |
| Local rotation at 0.15 N·m, degrees | 0.107 | 0.043 | 0.037 |
| Backlash risk | Unmeasured gears/horn; case motion | Same gears; idler alignment added | Same gears; coupling/shaft/seat play added |
| Cable drag risk | Same baseline; one open side helps routing | Same torque allowance; avoid idler brace | Same allowance; keep loops clear of fork |
| Structural complexity | Two servo outputs carry load | Tilt shared; pan servo carries load | Independent supported axes |
| Assembly complexity | Lowest; case saddle/horn still critical | One coaxial idler to align | Two axes, shafts, seats and couplings |
| FDM print complexity | ~7 functional parts; stiff servo saddle | ~8; replaceable idler seat/brace | ~11; multiple aligned bearing seats |
| Maintenance | Inspect/replace structural servo/horn | Idler alignment plus servo service | Bearings and servos service separately |
| Torque-limited pan acceleration ceiling, °/s² | 5010 | 4581 | 3428 |
| Main failure mode | Output seat/horn rocking or wear | Misaligned/compliant idler; pan still unresolved | Binding/seat creep/coupling compliance; greater pan inertia |

## Interpretation

The equations support A's component/inertia advantage and B's more explicit structural load path. C1 addresses the dominant tilt cantilever with one external bearing. The same equations do not supply missing servo support ratings, gearbox play, actual stiffness or continuous duty capability.

The approximately 49 mm A/C servo radius follows from the common body envelope and a pan shift toward the total moving mass center. It does not eliminate the approximately 49 mm tilt support-to-payload overhang. Those two equal-looking numbers describe different load cases.

The appropriate next action is a controlled A/C1 support-engagement test. B supplies the reference response if independent support is required. [Decision and nine requested conclusions](../decision/architecture_selection.md) explain the gates.

## Files

- [Assumptions and provisional actuator](assumptions.md)
- [Inertia and axis placement](inertia_analysis.md)
- [Static/dynamic/structural torque analysis](torque_analysis.md)
- [Numerical sensitivity study](sensitivity_analysis.md)
- [A versus C variants and physical test](../comparisons/A-vs-C.md)
- [B benchmark](../comparisons/B-benchmark.md)
- [A concept sheet](../phase2b/sheets/A-engineering-sheet.png), [C1 concept sheet](../phase2b/sheets/C1-engineering-sheet.png), [B concept sheet](../phase2b/sheets/B-engineering-sheet.png)
- [Model inputs and outputs](../phase2b/data/results.json), [verification record](../phase2b/qa/verification.json)

The sheets show front, side, top, exploded functional groups, axes, load path, center of mass and servo/pan/tilt axes. The same geometry defines the inertia model. They are schematic engineering envelopes with unresolved fasteners, seats and cable sweep, not manufacturing CAD.

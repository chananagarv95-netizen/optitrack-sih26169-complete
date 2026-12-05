# Quantitative architecture matrix

**PHASE 2B — PRELIMINARY ENGINEERING ESTIMATE.** 27 September 2026. All unmeasured values are **ASSUMED**. No manufacturing CAD, hardware selection or fabrication dimension lock.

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

All results use [the same assumptions](../calculations/assumptions.md). Counts exclude internal servo bearings/gears. Printed-part counts are functional planning estimates, not a manufacturing BOM. The local deflection estimates exclude remaining frame/base and drivetrain compliance. No backlash value has been measured, and the acceleration ceilings depend on the hypothetical actuator curve and a 2× torque margin. There is no subjective winner score.

Strongest evidence: topology, equilibrium and geometric inertia relationships. Greatest uncertainty: actual actuator output support, hot lost motion, stiffness, available torque at speed and cable forces. [Full load analysis](../calculations/torque_analysis.md) and [sensitivity study](../calculations/sensitivity_analysis.md) define the limits.

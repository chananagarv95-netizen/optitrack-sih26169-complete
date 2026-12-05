# Production validation — Design 2 PRODUCTION (Claude) · source `D2-FINAL-CLAUDE-REV-B`

Automated checks run on the files in this folder with the Rev-B validation framework (`CAD/source/check_final.py`, `validate_production.py`, `slice_production.py`). Digital checks only: nothing here was measured on hardware.

| # | Check | Result | Evidence |
|---|---|---|---|
| 1 | All production STLs exist | **PASS** | 13 STL for 13 production parts; no reference/coupon geometry in STL/ |
| 2 | All STLs valid | **PASS** | watertight, manifold, 1 body, no degenerate/duplicate faces, no self-intersection (boolean re-evaluation), mm units, PrusaSlicer manifold = yes |
| 3 | All production parts appear in the final assembly | **PASS** | manifest record + SHA-256 per part |
| 4 | STEP / STL geometry consistent | **PASS** | max volume error 3.6e-04, max bbox error 0.0043 mm; render proof True |
| 5 | Screw access | **PASS** | 46 driver corridors clear; nuts all reachable (lower tilt-ear nuts: ≤ 50 mm open-end spanner) |
| 6 | Servo installation | **PASS** | pan servo lifts out of its seat (+z); tilt servo withdraws inboard through the upright window (+x) |
| 7 | Horn installation | **PASS** | pan horn pressed onto the spline from above (-z); 08A lowered onto the pan horn (-z); tilt horn pressed onto the spline from inboard (-x) |
| 8 | Clamp installation | **PASS** | phone leaves toward the screen side (-y) once the clamp jaw is opened; phone inserted from the screen side (+y) into the opened clamp; clamp drops off the adapter (-z) then out (-y) after the M4, keying bolt and backing plate are removed; anti-rotation shim slides off the hanger top toward the jaw side (-x) with the clamp removed; clamp adapter slides over its full +/-4 mm y-slot on the two hanger bolts; anti-rotation shim slides off the hanger top toward the jaw side (-x) with the clamp removed; bushing cartridge slides onto the journal from outboard (-x); captive nuts already in 05; anti-rotation shim slides off the hanger top toward the jaw side (-x) with the clamp removed; clamp adapter slides over its full +/-4 mm y-slot on the two hanger bolts |
| 9 | Passive pivot installation | **PASS** | carrier drops into the U-slot, cartridge slides on; core M3x35 + DIN 985, 3.5 mm thread past the nut |
| 10 | Phone clearance | **PASS** | insert/remove paths, 55/78 mm phones, phone back ≥ 2.0 mm from the beam in all 81 adjustment configurations |
| 11 | Laser clearance | **PASS** | yaw ±6°, pitch ±3°; 600 mm beam clear; camera keep-out clear |
| 12 | Pan motion | **PASS** | hard stops -100.0° / +100.0°; samples [-99.8, -45, 0, 45, 99.8] |
| 13 | Tilt motion | **PASS** | hard stops -70.4° / +70.4°; samples [-70.19, -30, 0, 30, 70.19] |
| 14 | Combined motion | **PASS** | 1333 poses / 139458 boolean tests + 81 clamp configurations × 25 poses: 0 collisions |
| 15 | 220 × 220 mm bed | **PASS** | every part fits; every extruding G-code move of every plate and single-part 3MF inside the bed |

**VALIDATION: PASS**

Raw results: `validation_results.json`, `production_stl_audit.json`, `slicer_results.json`. Full Rev-B engineering report and coupon plan: `FINAL-DESIGN-2-FINAL-CLAUDE-REV-B/FINAL-DESIGN-2-REV-B-ENGINEERING_REPORT.md`.

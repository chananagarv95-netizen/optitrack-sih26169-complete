# Phase 4A acquisition A/B — results

Runs: 3168. SIMULATED (PS profile, random start, 15 s). Pre-registration: docs/phase4a/ACQUISITION_AB_PROTOCOL.md. RMST = restricted-mean acquisition time over 15 s (never = 15 s).

## Arms — acq5 (5 °/s; blind-search ceiling for P(≤ 2 s): 45 %, DERIVED)

| arm | runs | RMST s | acquired in 15 s | acquired ≤ 2 s | median acq s | false-lock ev. | wrong-target ev. | PS-17 pass | PS-18 pass | contradictions | processing FPS min / median |
|---|---|---|---|---|---|---|---|---|---|---|---|
| baseline_s0 | 132 | 14.91 | 1 (1 %) | 0 (0.0 %) | 3.60 | 0 | 0 | 0 | 1 | 0 | 10 / 124 |
| baseline_s24 | 132 | 10.44 | 77 (58 %) | 12 (9.1 %) | 7.00 | 0 | 0 | 77 | 77 | 0 | 10 / 151 |
| baseline_sD | 132 | 10.48 | 75 (57 %) | 12 (9.1 %) | 6.50 | 0 | 0 | 75 | 75 | 0 | 10 / 146 |
| cgt_s0_lawn | 132 | 13.93 | 22 (17 %) | 0 (0.0 %) | 9.60 | 0 | 0 | 1 | 22 | 0 | 9 / 125 |
| cgt_s0_spiral | 132 | 14.91 | 1 (1 %) | 0 (0.0 %) | 3.60 | 0 | 0 | 0 | 1 | 0 | 12 / 125 |
| cgt_s0_spiralcs | 132 | 13.70 | 12 (9 %) | 12 (9.1 %) | 0.73 | 0 | 0 | 0 | 12 | 0 | 12 / 128 |
| cgt_s24_lawn | 132 | 6.58 | 132 (100 %) | 19 (14.4 %) | 6.67 | 0 | 0 | 132 | 132 | 0 | 14 / 169 |
| cgt_s24_spiral | 132 | 10.45 | 77 (58 %) | 12 (9.1 %) | 7.00 | 0 | 0 | 77 | 77 | 0 | 13 / 152 |
| cgt_s24_spiralcs | 132 | 7.60 | 121 (92 %) | 12 (9.1 %) | 7.07 | 0 | 0 | 121 | 121 | 0 | 12 / 165 |
| cgt_sD_lawn | 132 | 6.58 | 132 (100 %) | 19 (14.4 %) | 6.67 | 0 | 0 | 132 | 132 | 0 | 11 / 177 |
| cgt_sD_spiral | 132 | 10.49 | 75 (57 %) | 12 (9.1 %) | 6.50 | 0 | 0 | 75 | 75 | 0 | 11 / 149 |
| cgt_sD_spiralcs | 132 | 7.60 | 121 (92 %) | 12 (9.1 %) | 7.07 | 0 | 0 | 121 | 121 | 0 | 14 / 162 |

## Arms — acq10 (10 °/s; blind-search ceiling for P(≤ 2 s): 82 %, DERIVED)

| arm | runs | RMST s | acquired in 15 s | acquired ≤ 2 s | median acq s | false-lock ev. | wrong-target ev. | PS-17 pass | PS-18 pass | contradictions | processing FPS min / median |
|---|---|---|---|---|---|---|---|---|---|---|---|
| baseline_s0 | 132 | 14.89 | 2 (2 %) | 0 (0.0 %) | 3.70 | 0 | 0 | 0 | 2 | 0 | 14 / 136 |
| baseline_s24 | 132 | 8.78 | 107 (81 %) | 12 (9.1 %) | 6.70 | 0 | 0 | 105 | 107 | 0 | 13 / 150 |
| baseline_sD | 132 | 8.78 | 107 (81 %) | 12 (9.1 %) | 6.70 | 0 | 0 | 105 | 107 | 0 | 15 / 154 |
| cgt_s0_lawn | 132 | 14.83 | 3 (2 %) | 0 (0.0 %) | 7.77 | 0 | 0 | 0 | 3 | 0 | 14 / 135 |
| cgt_s0_spiral | 132 | 14.89 | 2 (2 %) | 0 (0.0 %) | 3.70 | 0 | 0 | 0 | 2 | 0 | 13 / 137 |
| cgt_s0_spiralcs | 132 | 14.14 | 8 (6 %) | 8 (6.1 %) | 0.73 | 0 | 0 | 0 | 8 | 0 | 14 / 139 |
| cgt_s24_lawn | 132 | 4.32 | 132 (100 %) | 16 (12.1 %) | 4.37 | 0 | 0 | 132 | 132 | 0 | 18 / 180 |
| cgt_s24_spiral | 132 | 8.78 | 107 (81 %) | 12 (9.1 %) | 6.73 | 0 | 0 | 107 | 107 | 0 | 14 / 155 |
| cgt_s24_spiralcs | 132 | 5.43 | 127 (96 %) | 16 (12.1 %) | 5.17 | 0 | 0 | 127 | 127 | 0 | 18 / 176 |
| cgt_sD_lawn | 132 | 4.32 | 132 (100 %) | 16 (12.1 %) | 4.37 | 0 | 0 | 132 | 132 | 0 | 17 / 184 |
| cgt_sD_spiral | 132 | 8.78 | 107 (81 %) | 12 (9.1 %) | 6.73 | 0 | 0 | 107 | 107 | 0 | 13 / 156 |
| cgt_sD_spiralcs | 132 | 5.43 | 127 (96 %) | 16 (12.1 %) | 5.17 | 0 | 0 | 127 | 127 | 0 | 15 / 183 |

## S1 — smear tolerance at the current spiral (cgt, pooled)

| comparison | stratum | units | Δ RMST s [95 % CI] | Δ false-lock ev. | Δ wrong-target ev. | Δ PS-17 pass | Δ PS-18 pass | new contradictions | rule |
|---|---|---|---|---|---|---|---|---|---|
| cgt_sD_spiral vs cgt_s0_spiral | pooled | 264 | -5.265 [-5.871, -4.682] | 0.000 [0.000, 0.000] | 0.000 [0.000, 0.000] | 0.689 [0.633, 0.746] | 0.678 [0.621, 0.735] | 0 | **PASS** |
| cgt_s24_spiral vs cgt_s0_spiral | pooled | 264 | -5.284 [-5.889, -4.699] | 0.000 [0.000, 0.000] | 0.000 [0.000, 0.000] | 0.697 [0.640, 0.750] | 0.686 [0.629, 0.742] | 0 | **PASS** |

## S2 — derived vs 24 px (cgt, current spiral, pooled)

| comparison | stratum | units | Δ RMST s [95 % CI] | Δ false-lock ev. | Δ wrong-target ev. | Δ PS-17 pass | Δ PS-18 pass | new contradictions | rule |
|---|---|---|---|---|---|---|---|---|---|
| cgt_sD_spiral vs cgt_s24_spiral | pooled | 264 | 0.019 [0.000, 0.050] | 0.000 [0.000, 0.000] | 0.000 [0.000, 0.000] | -0.008 [-0.019, 0.000] | -0.008 [-0.019, 0.000] | 0 | **FAIL** |

**Smear decision (pre-registered rule): promote the DERIVED tolerance (22 px at 5 °/s, 38 px at 10 °/s).**

## F — search pattern at the chosen smear (sD), per stratum

| comparison | stratum | units | Δ RMST s [95 % CI] | Δ false-lock ev. | Δ wrong-target ev. | Δ PS-17 pass | Δ PS-18 pass | new contradictions | rule |
|---|---|---|---|---|---|---|---|---|---|
| cgt_sD_spiralcs vs cgt_sD_spiral | acq5 | 132 | -2.887 [-3.482, -2.302] | 0.000 [0.000, 0.000] | 0.000 [0.000, 0.000] | 0.348 [0.258, 0.439] | 0.348 [0.258, 0.439] | 0 | **PASS** |
| cgt_sD_spiralcs vs cgt_sD_spiral | acq10 | 132 | -3.354 [-3.988, -2.734] | 0.000 [0.000, 0.000] | 0.000 [0.000, 0.000] | 0.152 [0.076, 0.220] | 0.152 [0.076, 0.220] | 0 | **PASS** |
| cgt_sD_lawn vs cgt_sD_spiral | acq5 | 132 | -3.909 [-4.743, -3.031] | 0.000 [0.000, 0.000] | 0.000 [0.000, 0.000] | 0.432 [0.348, 0.515] | 0.432 [0.348, 0.515] | 0 | **PASS** |
| cgt_sD_lawn vs cgt_sD_spiral | acq10 | 132 | -4.464 [-5.288, -3.673] | 0.000 [0.000, 0.000] | 0.000 [0.000, 0.000] | 0.189 [0.121, 0.258] | 0.189 [0.121, 0.258] | 0 | **PASS** |

**Search decision (pre-registered rule): promote the lawnmower planner.**


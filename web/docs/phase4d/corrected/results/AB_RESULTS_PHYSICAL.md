# Phase 4A acquisition A/B — results

Runs: 3168. SIMULATED (PS profile, random start, 15 s). Pre-registration: docs/phase4a/ACQUISITION_AB_PROTOCOL.md. RMST = restricted-mean acquisition time over 15 s (never = 15 s).

## Arms — acq5 (5 °/s; blind-search ceiling for P(≤ 2 s): 45 %, DERIVED)

| arm | runs | RMST s | acquired in 15 s | acquired ≤ 2 s | median acq s | false-lock ev. | wrong-target ev. | PS-17 pass | PS-18 pass | contradictions | processing FPS min / median |
|---|---|---|---|---|---|---|---|---|---|---|---|
| baseline_s0 | 132 | 14.91 | 1 (1 %) | 0 (0.0 %) | 3.60 | 0 | 0 | 0 | 1 | 0 | 10 / 124 |
| baseline_s24 | 132 | 10.44 | 77 (58 %) | 12 (9.1 %) | 7.00 | 0 | 0 | 77 | 77 | 0 | 10 / 148 |
| baseline_sD | 132 | 10.51 | 74 (56 %) | 12 (9.1 %) | 6.27 | 0 | 0 | 74 | 74 | 0 | 10 / 146 |
| cgt_s0_lawn | 132 | 13.93 | 22 (17 %) | 0 (0.0 %) | 9.60 | 0 | 0 | 1 | 22 | 0 | 9 / 125 |
| cgt_s0_spiral | 132 | 14.91 | 1 (1 %) | 0 (0.0 %) | 3.60 | 0 | 0 | 0 | 1 | 0 | 12 / 125 |
| cgt_s0_spiralcs | 132 | 13.70 | 12 (9 %) | 12 (9.1 %) | 0.73 | 0 | 0 | 0 | 12 | 0 | 12 / 128 |
| cgt_s24_lawn | 132 | 6.58 | 132 (100 %) | 19 (14.4 %) | 6.67 | 0 | 0 | 132 | 132 | 0 | 14 / 169 |
| cgt_s24_spiral | 132 | 10.45 | 77 (58 %) | 12 (9.1 %) | 7.00 | 0 | 0 | 77 | 77 | 0 | 13 / 150 |
| cgt_s24_spiralcs | 132 | 7.60 | 121 (92 %) | 12 (9.1 %) | 7.07 | 0 | 0 | 121 | 121 | 0 | 12 / 165 |
| cgt_sD_lawn | 132 | 6.58 | 132 (100 %) | 19 (14.4 %) | 6.67 | 0 | 0 | 132 | 132 | 0 | 11 / 177 |
| cgt_sD_spiral | 132 | 10.51 | 74 (56 %) | 12 (9.1 %) | 6.27 | 0 | 0 | 74 | 74 | 0 | 11 / 148 |
| cgt_sD_spiralcs | 132 | 7.60 | 121 (92 %) | 12 (9.1 %) | 7.07 | 0 | 0 | 121 | 121 | 0 | 14 / 162 |

## Arms — acq10 (10 °/s; blind-search ceiling for P(≤ 2 s): 82 %, DERIVED)

| arm | runs | RMST s | acquired in 15 s | acquired ≤ 2 s | median acq s | false-lock ev. | wrong-target ev. | PS-17 pass | PS-18 pass | contradictions | processing FPS min / median |
|---|---|---|---|---|---|---|---|---|---|---|---|
| baseline_s0 | 132 | 14.89 | 2 (2 %) | 0 (0.0 %) | 3.70 | 0 | 0 | 0 | 2 | 0 | 12 / 119 |
| baseline_s24 | 132 | 10.45 | 76 (58 %) | 12 (9.1 %) | 5.13 | 0 | 0 | 76 | 76 | 0 | 18 / 132 |
| baseline_sD | 132 | 8.98 | 107 (81 %) | 12 (9.1 %) | 6.70 | 0 | 0 | 105 | 107 | 0 | 16 / 138 |
| cgt_s0_lawn | 132 | 14.83 | 3 (2 %) | 0 (0.0 %) | 7.77 | 0 | 0 | 0 | 3 | 0 | 18 / 117 |
| cgt_s0_spiral | 132 | 14.89 | 2 (2 %) | 0 (0.0 %) | 3.70 | 0 | 0 | 0 | 2 | 0 | 16 / 120 |
| cgt_s0_spiralcs | 132 | 14.14 | 8 (6 %) | 8 (6.1 %) | 0.73 | 0 | 0 | 0 | 8 | 0 | 13 / 120 |
| cgt_s24_lawn | 132 | 9.20 | 83 (63 %) | 4 (3.0 %) | 5.97 | 0 | 0 | 83 | 83 | 0 | 20 / 123 |
| cgt_s24_spiral | 132 | 10.45 | 76 (58 %) | 12 (9.1 %) | 5.13 | 0 | 0 | 76 | 76 | 0 | 18 / 131 |
| cgt_s24_spiralcs | 132 | 6.23 | 118 (89 %) | 16 (12.1 %) | 5.13 | 0 | 0 | 118 | 118 | 0 | 23 / 157 |
| cgt_sD_lawn | 132 | 4.44 | 132 (100 %) | 10 (7.6 %) | 4.57 | 0 | 0 | 132 | 132 | 0 | 19 / 157 |
| cgt_sD_spiral | 132 | 8.98 | 107 (81 %) | 12 (9.1 %) | 6.73 | 0 | 0 | 107 | 107 | 0 | 12 / 133 |
| cgt_sD_spiralcs | 132 | 5.60 | 122 (92 %) | 16 (12.1 %) | 5.10 | 0 | 0 | 122 | 122 | 0 | 14 / 161 |

## S1 — smear tolerance at the current spiral (cgt, pooled)

| comparison | stratum | units | Δ RMST s [95 % CI] | Δ false-lock ev. | Δ wrong-target ev. | Δ PS-17 pass | Δ PS-18 pass | new contradictions | rule |
|---|---|---|---|---|---|---|---|---|---|
| cgt_sD_spiral vs cgt_s0_spiral | pooled | 264 | -5.153 [-5.754, -4.594] | 0.000 [0.000, 0.000] | 0.000 [0.000, 0.000] | 0.686 [0.629, 0.739] | 0.674 [0.617, 0.727] | 0 | **PASS** |
| cgt_s24_spiral vs cgt_s0_spiral | pooled | 264 | -4.452 [-5.087, -3.891] | 0.000 [0.000, 0.000] | 0.000 [0.000, 0.000] | 0.580 [0.519, 0.640] | 0.568 [0.508, 0.629] | 0 | **PASS** |

## S2 — derived vs 24 px (cgt, current spiral, pooled)

| comparison | stratum | units | Δ RMST s [95 % CI] | Δ false-lock ev. | Δ wrong-target ev. | Δ PS-17 pass | Δ PS-18 pass | new contradictions | rule |
|---|---|---|---|---|---|---|---|---|---|
| cgt_sD_spiral vs cgt_s24_spiral | pooled | 264 | -0.701 [-0.963, -0.452] | 0.000 [0.000, 0.000] | 0.000 [0.000, 0.000] | 0.106 [0.064, 0.148] | 0.106 [0.064, 0.148] | 0 | **PASS** |

**Smear decision (pre-registered rule): promote the DERIVED tolerance (22 px at 5 °/s, 38 px at 10 °/s).**

## F — search pattern at the chosen smear (sD), per stratum

| comparison | stratum | units | Δ RMST s [95 % CI] | Δ false-lock ev. | Δ wrong-target ev. | Δ PS-17 pass | Δ PS-18 pass | new contradictions | rule |
|---|---|---|---|---|---|---|---|---|---|
| cgt_sD_spiralcs vs cgt_sD_spiral | acq5 | 132 | -2.911 [-3.493, -2.331] | 0.000 [0.000, 0.000] | 0.000 [0.000, 0.000] | 0.356 [0.265, 0.439] | 0.356 [0.265, 0.439] | 0 | **PASS** |
| cgt_sD_spiralcs vs cgt_sD_spiral | acq10 | 132 | -3.388 [-4.043, -2.724] | 0.000 [0.000, 0.000] | 0.000 [0.000, 0.000] | 0.114 [0.045, 0.182] | 0.114 [0.045, 0.182] | 0 | **PASS** |
| cgt_sD_lawn vs cgt_sD_spiral | acq5 | 132 | -3.933 [-4.757, -3.142] | 0.000 [0.000, 0.000] | 0.000 [0.000, 0.000] | 0.439 [0.356, 0.523] | 0.439 [0.356, 0.523] | 0 | **PASS** |
| cgt_sD_lawn vs cgt_sD_spiral | acq10 | 132 | -4.546 [-5.379, -3.769] | 0.000 [0.000, 0.000] | 0.000 [0.000, 0.000] | 0.189 [0.129, 0.258] | 0.189 [0.129, 0.258] | 0 | **PASS** |

**Search decision (pre-registered rule): promote the lawnmower planner.**


# Search planner — darkhorse-search-planner-v2-dev

Engine `fsoc-4bd965d326d19874`; 1980 runs; paired intervals: 95 % percentile bootstrap over (cell, seed) pairs. SIMULATED.

## Cold acquisition (cold_* strata pooled)

| Arm | Runs | Acq median | Acq P95 | Acquired in run | PS-16 ≤2 s | Restricted mean | First hit median | Misses/run | Commands | Slew ° | Saturated % | Covered before hit % | Wrong-target / pointing locks | Locks per TRACKING min |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| A_spiral | 380 | 7.7167 | >15 | 65% | 5% [3–8] | 9.4962 | 6.1 | 0.0132 | 262.3632 | 42.8882 | 35.0669 | 42.2129 | 0 / 6 | 0.1715 |
| HB_lawnmower | 380 | 3.2833 | 11.2667 | 100% | 19.4737% [16–24] | 4.9813 | 2.0333 | 0.0158 | 116.1658 | 21.0577 | 0 | 46.4757 | 0 / 8 | 0.1257 |
| HD_greedy | 380 | 5.7166 | >15 | 94.2105% | 16.8421% [13–21] | 6.3084 | 3.3667 | 0.0474 | 157.3737 | 32.0998 | 0 | 60.6551 | 0 / 8 | 0.1449 |

## Paired vs A (arm − A)

| Arm | Restricted mean acq s (primary) | Acquired in run | PS-16 pass | First lock s (both acquired) | Recovery after return s (occ3/occ5, both locked) |
|---|---|---|---|---|---|
| HB_lawnmower | -4.515 [-4.980, -4.056] (n=380) | +0.350 [0.303, 0.397] (n=380) | +0.145 [0.108, 0.182] (n=380) | -1.984 [-2.348, -1.615] (n=247) | +0.005 [-0.028, 0.039] (n=70) |
| HD_greedy | -3.188 [-3.784, -2.588] (n=380) | +0.292 [0.239, 0.345] (n=380) | +0.118 [0.084, 0.153] (n=380) | -0.759 [-1.354, -0.227] (n=234) | +0.015 [-0.009, 0.041] (n=58) |

## Per cold stratum: restricted mean acquisition, arm − A

| Stratum | HB_lawnmower | HD_greedy |
|---|---|---|
| cold_nominal | -4.745 [-5.885, -3.622] (n=80) | -3.358 [-4.582, -2.063] (n=80) |
| cold_size | -4.594 [-5.740, -3.508] (n=80) | -2.533 [-3.987, -1.092] (n=80) |
| cold_slew10 | -4.982 [-5.935, -4.035] (n=80) | -4.028 [-5.106, -2.975] (n=80) |
| cold_jitter | -3.852 [-5.106, -2.724] (n=40) | -2.708 [-4.683, -0.806] (n=40) |
| cold_noise | -4.037 [-5.399, -2.807] (n=40) | -2.781 [-4.839, -0.830] (n=40) |
| cold_atmosphere | -3.994 [-5.283, -2.764] (n=40) | -2.738 [-4.777, -0.853] (n=40) |
| cold_platform | -4.733 [-6.838, -2.898] (n=20) | -4.435 [-6.562, -2.183] (n=20) |

## Reacquisition (reacq stratum, lock before the outage)

| Arm | Case | Locked before outage | Unresolved | Recovery after return median / P95 | Loss→relock median / P95 | PS-19 pass |
|---|---|---|---|---|---|---|
| A_spiral | occ1 | 38/80 | 0 | 0.0333 / 0.6666 | 0.9667 / 1.6 | 92.1053% |
| A_spiral | occ3_occ5 | 76/160 | 2 | 0.9499 / 1.2 | 5.7833 / 7.5667 | 0% |
| HB_lawnmower | occ1 | 67/80 | 0 | 0.0333 / 0.0333 | 0.9667 / 0.9667 | 95.5224% |
| HB_lawnmower | occ3_occ5 | 134/160 | 0 | 0.9333 / 1.1667 | 5.6667 / 7.4667 | 0% |
| HD_greedy | occ1 | 61/80 | 0 | 0.0333 / 0.0333 | 0.9667 / 0.9667 | 96.7213% |
| HD_greedy | occ3_occ5 | 122/160 | 2 | 0.9666 / 1.1333 | 5.6667 / 7.5334 | 0% |

## Coverage (target hidden all run; true boresight footprint)

| Arm | Cell | 1 s | 2 s | 5 s | 10 s | 15 s | t95 median | t99 median | Predicted TTC | Saturated % | Slew ° |
|---|---|---|---|---|---|---|---|---|---|---|---|
| A_spiral | hidden_slew5 | 10.9125 | 17.0275 | 41.0875 | 46.8425 | 48.0425 | >15 | >15 | — | 58 | 74.0441 |
| A_spiral | hidden_slew10 | 10.9125 | 17.0275 | 46.5275 | 66.16 | 71.5125 | >15 | >15 | — | 15.1111 | 97.0217 |
| HB_lawnmower | hidden_slew5 | 25.925 | 32.405 | 55.0225 | 83.7125 | 100 | 11.4 | 11.9 | 11.4244 | 0 | 66.876 |
| HB_lawnmower | hidden_slew10 | 27.5775 | 45.6275 | 75.7975 | 100 | 100 | 6.4666 | 6.7 | 5.7122 | 0 | 120.1411 |
| HD_greedy | hidden_slew5 | 25.925 | 27.8625 | 60.6925 | 92.6175 | 99.9075 | 10.3333 | 13.2666 | 14.6039 | 0 | 76.6857 |
| HD_greedy | hidden_slew10 | 27.3975 | 47.6075 | 87.8275 | 100 | 100 | 6.1333 | 7.7 | 7.302 | 0 | 137.1914 |

## Failure classes (runs; acquisition = PS-16 window, within run = never acquired, reacquisition = PS-19 window; coverage stratum, where the target is hidden by design, listed separately)

| Arm | Window | Classes | Coverage stratum |
|---|---|---|---|
| A_spiral | acquisition | SEARCH_TIMEOUT 589 | SEARCH_TIMEOUT 40 |
| A_spiral | within_run | COMMAND_LIMIT 199, SEARCH_TIMEOUT 19, DETECTOR_FAILURE 3, FILTER_FAILURE 10 | COMMAND_LIMIT 20, SEARCH_TIMEOUT 20 |
| A_spiral | reacquisition | INFEASIBLE_PHYSICS 76, SEARCH_TIMEOUT 3 | — |
| HB_lawnmower | acquisition | SEARCH_TIMEOUT 445, FILTER_FAILURE 44, DETECTOR_FAILURE 9 | SEARCH_TIMEOUT 40 |
| HB_lawnmower | within_run | SEARCH_TIMEOUT 3, FILTER_FAILURE 2 | SEARCH_TIMEOUT 40 |
| HB_lawnmower | reacquisition | INFEASIBLE_PHYSICS 134, SEARCH_TIMEOUT 3, FILTER_FAILURE 1 | — |
| HD_greedy | acquisition | SEARCH_TIMEOUT 465, FILTER_FAILURE 28, DETECTOR_FAILURE 15 | SEARCH_TIMEOUT 40 |
| HD_greedy | within_run | SEARCH_TIMEOUT 27, DETECTOR_FAILURE 8, FILTER_FAILURE 1 | SEARCH_TIMEOUT 40 |
| HD_greedy | reacquisition | INFEASIBLE_PHYSICS 122, FILTER_FAILURE 1, SEARCH_TIMEOUT 4 | — |

## Feasibility integration

Contradictions: PS rows 0, search row 0, cell-level random-start bound 0. Pre-run vs post-run label changes: {"PS-18 target loss":486,"PS-19 reacquisition":332} (PS-18/PS-19 occlusion bounds are conditional on first lock before the outage (known only after the run); PS-16 and the search row must not change.); PS-16/search mismatches: 0.

## Guards

| Arm | False locks | Nominal | Contradictions | Tier-1 |
|---|---|---|---|---|
| HB_lawnmower | PASS — exposure-matched: wrong-target 0 vs 0; false locks in 386 both-tracked pairs 6 vs 6 -> PASS; pooled (dev-v1 guard): wrong-target 0 vs 0; all per TRACKING minute 0.074 vs 0.1022 -> PASS | PASS — no resolved degradation in any cold_* group | PASS — 0 contradictions (candidate + A) | decided by the regression run (suite, legacy suites, Tier-1 verify), recorded in the report |
| HD_greedy | FAIL — exposure-matched: wrong-target 0 vs 0; false locks in 371 both-tracked pairs 7 vs 6 -> FAIL; pooled (dev-v1 guard): wrong-target 0 vs 0; all per TRACKING minute 0.0855 vs 0.1022 -> PASS | PASS — no resolved degradation in any cold_* group | PASS — 0 contradictions (candidate + A) | decided by the regression run (suite, legacy suites, Tier-1 verify), recorded in the report |

## Decision (dev)

```
{
 "stage": "dev",
 "selected": "HB_lawnmower",
 "clearly_beneficial": true,
 "rule": "Selected candidate: primary interval entirely below 0 and every guard holds -> run the confirmation seed set (fresh, 40 per cell, all arms). Otherwise no confirmation run; keep the spiral.",
 "next": "run the confirmation seed set"
}
```

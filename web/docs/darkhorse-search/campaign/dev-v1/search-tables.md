# Search planner — darkhorse-search-planner-dev

Engine `fsoc-fe0e1179db4b93e9`; 2640 runs; paired intervals: 95 % percentile bootstrap over (cell, seed) pairs. SIMULATED.

## Cold acquisition (cold_* strata pooled)

| Arm | Runs | Acq median | Acq P95 | Acquired in run | PS-16 ≤2 s | Restricted mean | First hit median | Misses/run | Commands | Slew ° | Saturated % | Covered before hit % | Wrong-target / pointing locks | Locks per TRACKING min |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| A_spiral | 380 | 12.1 | >15 | 64.2105% | 4.4737% [3–7] | 9.7332 | 10.4333 | 0.0158 | 269.8368 | 44.0531 | 33.1631 | 40.9807 | 0 / 0 | 0 |
| B_lawnmower | 380 | 3.9833 | 11.9 | 100% | 17.1053% [13–21] | 5.6452 | 2.7 | 0.0105 | 136.2342 | 24.2337 | 0 | 51.3829 | 0 / 8 | 0.1346 |
| C_centred | 380 | 7.3666 | >15 | 84.2105% | 10.5263% [8–14] | 8.1639 | 6.1667 | 0.0158 | 215.9395 | 37.3102 | 0 | 54.6935 | 0 / 3 | 0.069 |
| D_greedy | 380 | 4.1333 | 14.3667 | 96.0526% | 15.2632% [12–19] | 5.2806 | 2.5834 | 0.0447 | 126.1 | 26.2323 | 0 | 52.2106 | 0 / 6 | 0.0972 |

## Paired vs A (arm − A)

| Arm | Restricted mean acq s (primary) | Acquired in run | PS-16 pass | First lock s (both acquired) | Recovery after return s (occ3/occ5, both locked) |
|---|---|---|---|---|---|
| B_lawnmower | -4.088 [-4.721, -3.416] (n=380) | +0.358 [0.310, 0.405] (n=380) | +0.126 [0.082, 0.171] (n=380) | -0.744 [-1.393, -0.044] (n=244) | +1.809 [1.248, 2.389] (n=54) |
| C_centred | -1.569 [-1.933, -1.226] (n=380) | +0.200 [0.153, 0.250] (n=380) | +0.060 [0.026, 0.097] (n=380) | -0.875 [-1.259, -0.497] (n=234) | +0.315 [0.142, 0.531] (n=68) |
| D_greedy | -4.453 [-5.033, -3.894] (n=380) | +0.318 [0.266, 0.371] (n=380) | +0.108 [0.066, 0.153] (n=380) | -2.228 [-2.841, -1.602] (n=236) | +1.612 [1.104, 2.151] (n=66) |

## Per cold stratum: restricted mean acquisition, arm − A

| Stratum | B_lawnmower | C_centred | D_greedy |
|---|---|---|---|
| cold_nominal | -3.895 [-5.415, -2.349] (n=80) | -1.322 [-2.047, -0.583] (n=80) | -4.463 [-5.663, -3.297] (n=80) |
| cold_size | -3.786 [-5.375, -2.238] (n=80) | -0.969 [-1.779, -0.200] (n=80) | -3.497 [-4.976, -2.127] (n=80) |
| cold_slew10 | -5.064 [-6.259, -3.837] (n=80) | -2.774 [-3.677, -1.886] (n=80) | -5.028 [-6.193, -3.929] (n=80) |
| cold_jitter | -3.442 [-5.291, -1.627] (n=40) | -1.091 [-1.837, -0.384] (n=40) | -4.299 [-5.988, -2.620] (n=40) |
| cold_noise | -3.755 [-5.656, -1.804] (n=40) | -1.406 [-2.216, -0.633] (n=40) | -4.542 [-6.257, -2.855] (n=40) |
| cold_atmosphere | -3.718 [-5.568, -1.876] (n=40) | -1.472 [-2.333, -0.644] (n=40) | -4.503 [-6.218, -2.839] (n=40) |
| cold_platform | -4.860 [-7.710, -2.077] (n=20) | -1.622 [-3.758, 0.428] (n=20) | -5.960 [-8.172, -3.883] (n=20) |

## Reacquisition (reacq stratum, lock before the outage)

| Arm | Case | Locked before outage | Unresolved | Recovery after return median / P95 | Loss→relock median / P95 | PS-19 pass |
|---|---|---|---|---|---|---|
| A_spiral | occ1 | 35/80 | 0 | 0.0333 / 0.6333 | 0.9667 / 1.5667 | 94.2857% |
| A_spiral | occ3_occ5 | 70/160 | 0 | 0.9499 / 1.1333 | 4.7667 / 7.5 | 0% |
| B_lawnmower | occ1 | 62/80 | 0 | 0.0333 / 0.0333 | 0.9667 / 0.9667 | 100% |
| B_lawnmower | occ3_occ5 | 124/160 | 53 | 1.2 / >end | 8.9167 / >end | 0% |
| C_centred | occ1 | 47/80 | 0 | 0.0333 / 0.6 | 0.9667 / 1.5334 | 93.617% |
| C_centred | occ3_occ5 | 94/160 | 3 | 1.0666 / 1.2 | 5.9334 / 8.9 | 0% |
| D_greedy | occ1 | 71/80 | 0 | 0.0333 / 0.0333 | 0.9667 / 0.9667 | 95.7746% |
| D_greedy | occ3_occ5 | 142/160 | 47 | 1.1666 / >end | 7.6334 / >end | 0% |

## Coverage (target hidden all run; true boresight footprint)

| Arm | Cell | 1 s | 2 s | 5 s | 10 s | 15 s | t95 median | t99 median | Predicted TTC | Saturated % | Slew ° |
|---|---|---|---|---|---|---|---|---|---|---|---|
| A_spiral | hidden_slew5 | 10.9125 | 17.0275 | 41.0875 | 46.8425 | 48.0425 | >15 | >15 | — | 58 | 74.0441 |
| A_spiral | hidden_slew10 | 10.9125 | 17.0275 | 46.5275 | 66.16 | 71.5125 | >15 | >15 | — | 15.1111 | 97.0217 |
| B_lawnmower | hidden_slew5 | 25.925 | 32.405 | 55.0225 | 83.7125 | 100 | 11.4 | 11.9 | 11.4244 | 0 | 66.876 |
| B_lawnmower | hidden_slew10 | 27.5775 | 45.6275 | 75.7975 | 100 | 100 | 6.4666 | 6.7 | 5.7122 | 0 | 120.1411 |
| C_centred | hidden_slew5 | 17.85 | 25.4075 | 41.915 | 65.9525 | 89.6025 | >15 | >15 | 17.1116 | 0 | 68.5102 |
| C_centred | hidden_slew10 | 19.8725 | 31.475 | 59.955 | 95.0525 | 100 | 9.7666 | 10.6 | 8.5558 | 0 | 120.3907 |
| D_greedy | hidden_slew5 | 25.925 | 27.8625 | 60.6925 | 92.6175 | 99.9075 | 10.3333 | 13.2666 | 14.6039 | 0 | 76.6857 |
| D_greedy | hidden_slew10 | 27.3975 | 47.6075 | 87.8275 | 100 | 100 | 6.1333 | 7.7 | 7.302 | 0 | 137.1914 |

## Failure classes (runs; acquisition = PS-16 window, within run = never acquired, reacquisition = PS-19 window; coverage stratum, where the target is hidden by design, listed separately)

| Arm | Window | Classes | Coverage stratum |
|---|---|---|---|
| A_spiral | acquisition | SEARCH_TIMEOUT 588, FILTER_FAILURE 3 | SEARCH_TIMEOUT 40 |
| A_spiral | within_run | COMMAND_LIMIT 198, FILTER_FAILURE 1, SEARCH_TIMEOUT 15, DETECTOR_FAILURE 8 | SEARCH_TIMEOUT 20, COMMAND_LIMIT 20 |
| A_spiral | reacquisition | INFEASIBLE_PHYSICS 70, SEARCH_TIMEOUT 2 | — |
| B_lawnmower | acquisition | FILTER_FAILURE 108, SEARCH_TIMEOUT 398, DETECTOR_FAILURE 13 | SEARCH_TIMEOUT 40 |
| B_lawnmower | within_run | FILTER_FAILURE 6, SEARCH_TIMEOUT 3 | SEARCH_TIMEOUT 40 |
| B_lawnmower | reacquisition | INFEASIBLE_PHYSICS 124, SEARCH_TIMEOUT 2, FILTER_FAILURE 2 | — |
| C_centred | acquisition | SEARCH_TIMEOUT 534, FILTER_FAILURE 22 | SEARCH_TIMEOUT 40 |
| C_centred | within_run | FILTER_FAILURE 12, SEARCH_TIMEOUT 54, DETECTOR_FAILURE 8 | SEARCH_TIMEOUT 40 |
| C_centred | reacquisition | INFEASIBLE_PHYSICS 94, SEARCH_TIMEOUT 3, FILTER_FAILURE 1 | — |
| D_greedy | acquisition | SEARCH_TIMEOUT 418, DETECTOR_FAILURE 33, FILTER_FAILURE 75 | SEARCH_TIMEOUT 40 |
| D_greedy | within_run | DETECTOR_FAILURE 15, FILTER_FAILURE 5, SEARCH_TIMEOUT 1 | SEARCH_TIMEOUT 40 |
| D_greedy | reacquisition | INFEASIBLE_PHYSICS 142, SEARCH_TIMEOUT 3, FILTER_FAILURE 2 | — |

## Feasibility integration

Contradictions: PS rows 0, search row 0, cell-level random-start bound 0. Pre-run vs post-run label changes: {"PS-18 target loss":631,"PS-19 reacquisition":430} (PS-18/PS-19 occlusion bounds are conditional on first lock before the outage (known only after the run); PS-16 and the search row must not change.); PS-16/search mismatches: 0.

## Guards

| Arm | False locks | Nominal | Contradictions | Tier-1 |
|---|---|---|---|---|
| B_lawnmower | FAIL — pooled (dev-v1 guard): wrong-target 0 vs 0; all per TRACKING minute 0.0844 vs 0 -> FAIL; exposure-matched: wrong-target 0 vs 0; false locks in 395 both-tracked pairs 0 vs 0 -> PASS | PASS — no resolved degradation in any cold_* group | PASS — 0 contradictions (candidate + A) | decided by the regression run (suite, legacy suites, Tier-1 verify), recorded in the report |
| C_centred | FAIL — pooled (dev-v1 guard): wrong-target 0 vs 0; all per TRACKING minute 0.04 vs 0 -> FAIL; exposure-matched: wrong-target 0 vs 0; false locks in 381 both-tracked pairs 0 vs 0 -> PASS | FAIL — resolved degradation in cold_platform | PASS — 0 contradictions (candidate + A) | decided by the regression run (suite, legacy suites, Tier-1 verify), recorded in the report |
| D_greedy | FAIL — pooled (dev-v1 guard): wrong-target 0 vs 0; all per TRACKING minute 0.0601 vs 0 -> FAIL; exposure-matched: wrong-target 0 vs 0; false locks in 390 both-tracked pairs 0 vs 0 -> PASS | PASS — no resolved degradation in any cold_* group | PASS — 0 contradictions (candidate + A) | decided by the regression run (suite, legacy suites, Tier-1 verify), recorded in the report |

## Decision (dev)

```
{
 "stage": "dev",
 "selected": null,
 "clearly_beneficial": false,
 "rule": "Selected candidate: primary interval entirely below 0 and every guard holds -> run the confirmation seed set (fresh, 40 per cell, all arms). Otherwise no confirmation run; keep the spiral.",
 "next": "no confirmation; keep the spiral"
}
```

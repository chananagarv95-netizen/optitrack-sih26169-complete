# Search planner — darkhorse-search-planner-v2-confirm

Engine `fsoc-4bd965d326d19874`; 3960 runs; paired intervals: 95 % percentile bootstrap over (cell, seed) pairs. SIMULATED.

## Cold acquisition (cold_* strata pooled)

| Arm | Runs | Acq median | Acq P95 | Acquired in run | PS-16 ≤2 s | Restricted mean | First hit median | Misses/run | Commands | Slew ° | Saturated % | Covered before hit % | Wrong-target / pointing locks | Locks per TRACKING min |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| A_spiral | 760 | 7.3667 | >15 | 66.4474% | 2.5% [2–4] | 9.0708 | 5.8167 | 0.0145 | 249.1618 | 40.2743 | 31.6355 | 39.8012 | 0 / 4 | 0.0531 |
| HB_lawnmower | 760 | 4.9 | 12.4667 | 99.2105% | 16.4474% [14–19] | 5.7367 | 3.6333 | 0.0158 | 139.3605 | 24.6284 | 0 | 52.3814 | 0 / 16 | 0.136 |
| HD_greedy | 760 | 5.4667 | >15 | 94.6053% | 15.9211% [13–19] | 6.3136 | 4.1667 | 0.0566 | 158.2224 | 32.2449 | 0 | 60.0225 | 0 / 18 | 0.1632 |

## Paired vs A (arm − A)

| Arm | Restricted mean acq s (primary) | Acquired in run | PS-16 pass | First lock s (both acquired) | Recovery after return s (occ3/occ5, both locked) |
|---|---|---|---|---|---|
| HB_lawnmower | -3.334 [-3.663, -2.986] (n=760) | +0.328 [0.293, 0.362] (n=760) | +0.140 [0.116, 0.165] (n=760) | -1.054 [-1.341, -0.768] (n=502) | -0.006 [-0.029, 0.016] (n=154) |
| HD_greedy | -2.757 [-3.147, -2.401] (n=760) | +0.282 [0.246, 0.318] (n=760) | +0.134 [0.109, 0.159] (n=760) | -0.806 [-1.163, -0.457] (n=488) | -0.001 [-0.024, 0.019] (n=144) |

## Per cold stratum: restricted mean acquisition, arm − A

| Stratum | HB_lawnmower | HD_greedy |
|---|---|---|
| cold_nominal | -3.410 [-4.164, -2.643] (n=160) | -2.752 [-3.518, -1.954] (n=160) |
| cold_size | -3.677 [-4.463, -2.895] (n=160) | -2.411 [-3.259, -1.508] (n=160) |
| cold_slew10 | -4.291 [-4.995, -3.571] (n=160) | -3.526 [-4.255, -2.798] (n=160) |
| cold_jitter | -2.278 [-3.267, -1.307] (n=80) | -2.441 [-3.707, -1.319] (n=80) |
| cold_noise | -2.530 [-3.585, -1.535] (n=80) | -2.366 [-3.588, -1.093] (n=80) |
| cold_atmosphere | -2.459 [-3.496, -1.449] (n=80) | -2.520 [-3.729, -1.229] (n=80) |
| cold_platform | -3.302 [-4.775, -1.905] (n=40) | -2.978 [-4.558, -1.327] (n=40) |

## Reacquisition (reacq stratum, lock before the outage)

| Arm | Case | Locked before outage | Unresolved | Recovery after return median / P95 | Loss→relock median / P95 | PS-19 pass |
|---|---|---|---|---|---|---|
| A_spiral | occ1 | 82/160 | 0 | 0.0333 / 0.0333 | 0.9667 / 0.9667 | 96.3415% |
| A_spiral | occ3_occ5 | 164/320 | 0 | 0.9 / 1.1333 | 4.7833 / 7.4667 | 0% |
| HB_lawnmower | occ1 | 127/160 | 0 | 0.0333 / 0.0333 | 0.9667 / 0.9667 | 96.063% |
| HB_lawnmower | occ3_occ5 | 254/320 | 1 | 0.9333 / 1.1666 | 5.3667 / 7.4 | 0% |
| HD_greedy | occ1 | 134/160 | 0 | 0.0333 / 0.5666 | 0.9667 / 1.5 | 94.0299% |
| HD_greedy | occ3_occ5 | 268/320 | 1 | 0.9333 / 1.1334 | 5.4 / 7.5 | 0% |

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
| A_spiral | acquisition | SEARCH_TIMEOUT 1140, FILTER_FAILURE 61, DETECTOR_FAILURE 8 | SEARCH_TIMEOUT 80 |
| A_spiral | within_run | DETECTOR_FAILURE 23, COMMAND_LIMIT 359, SEARCH_TIMEOUT 29, FILTER_FAILURE 16 | SEARCH_TIMEOUT 40, COMMAND_LIMIT 40 |
| A_spiral | reacquisition | INFEASIBLE_PHYSICS 164, SEARCH_TIMEOUT 3 | — |
| HB_lawnmower | acquisition | SEARCH_TIMEOUT 960, DETECTOR_FAILURE 18, FILTER_FAILURE 53 | SEARCH_TIMEOUT 80 |
| HB_lawnmower | within_run | DETECTOR_FAILURE 5, SEARCH_TIMEOUT 18 | SEARCH_TIMEOUT 80 |
| HB_lawnmower | reacquisition | INFEASIBLE_PHYSICS 254, SEARCH_TIMEOUT 7 | — |
| HD_greedy | acquisition | SEARCH_TIMEOUT 977, FILTER_FAILURE 37, DETECTOR_FAILURE 21 | SEARCH_TIMEOUT 80 |
| HD_greedy | within_run | SEARCH_TIMEOUT 39, DETECTOR_FAILURE 29, FILTER_FAILURE 2 | SEARCH_TIMEOUT 80 |
| HD_greedy | reacquisition | INFEASIBLE_PHYSICS 268, SEARCH_TIMEOUT 14 | — |

## Feasibility integration

Contradictions: PS rows 1, search row 0, cell-level random-start bound 0. Pre-run vs post-run label changes: {"PS-18 target loss":993,"PS-19 reacquisition":686} (PS-18/PS-19 occlusion bounds are conditional on first lock before the outage (known only after the run); PS-16 and the search row must not change.); PS-16/search mismatches: 0.

## Guards

| Arm | False locks | Nominal | Contradictions | Tier-1 |
|---|---|---|---|---|
| HB_lawnmower | PASS — exposure-matched: wrong-target 0 vs 0; false locks in 809 both-tracked pairs 4 vs 4 -> PASS; pooled (dev-v1 guard): wrong-target 0 vs 0; all per TRACKING minute 0.0796 vs 0.0313 -> FAIL | PASS — no resolved degradation in any cold_* group | FAIL — 1 contradictions (candidate + A) | decided by the regression run (suite, legacy suites, Tier-1 verify), recorded in the report |
| HD_greedy | PASS — exposure-matched: wrong-target 0 vs 0; false locks in 787 both-tracked pairs 4 vs 4 -> PASS; pooled (dev-v1 guard): wrong-target 0 vs 0; all per TRACKING minute 0.0958 vs 0.0313 -> FAIL | FAIL — resolved degradation in cold_platform | PASS — 0 contradictions (candidate + A) | decided by the regression run (suite, legacy suites, Tier-1 verify), recorded in the report |

## Decision (confirmation)

```
{
 "stage": "confirmation",
 "selected": "HB_lawnmower",
 "measurable_improvement": true,
 "guards_pass_excluding_tier1": false,
 "rule": "Promote (make cold_search default) only if, on confirmation seeds, the dev-selected candidate shows a measurable improvement (primary interval, or reacquisition interval, entirely below 0, and the other not resolved worse) and every guard holds. Otherwise KEEP THE EXISTING SPIRAL and document the negative result.",
 "promote_if_tier1_passes": false
}
```

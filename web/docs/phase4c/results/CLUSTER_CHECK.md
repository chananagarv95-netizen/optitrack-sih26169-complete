# Phase 4C seed-clustered sensitivity check (POST-HOC; SIMULATED)

Pre-registered CIs resample (cell, seed) units. Each seed fixes the target start for every motion and slew in its campaign, so units that share a seed are correlated. The clustered CI resamples seeds. "Verdict" asks whether the CI-based part of the pre-registered rule would come out differently under the clustered CI. Point estimates are identical.

| comparison | units / seeds | mean Δ | pre-registered 95 % CI (units) | seed-clustered 95 % CI | CI-based verdict |
|---|---|---|---|---|---|
| B1 (i) 10 °/s: RMST L24 − L38 | 200 / 25 | 2.848 | [2.202, 3.502] | [1.890, 3.799] | same |
| B1 (ii) 7.5 °/s: RMST L38 − L30 | 200 / 25 | -0.088 | [-0.210, -0.000] | [-0.265, 0.000] | **changes** |
| B1 (ii) 7.5 °/s: RMST L46 − L30 | 200 / 25 | -0.088 | [-0.210, -0.000] | [-0.265, 0.000] | **changes** |
| D1 10 °/s: RMST lawn − spiral | 256 / 32 | -2.226 | [-3.186, -1.257] | [-4.477, -0.008] | same |
| D1 10 °/s σ10: RMST lawn − spiral_cs | 128 / 32 | 2.571 | [1.171, 3.974] | [0.038, 5.065] | same |
| A1: RMST v10 − v4 | 100 / 25 | 2.458 | [1.205, 3.726] | [0.263, 4.791] | same |
| D2 pooled: P(lock ≤ 2 s) ptos − pid | 264 / 33 | 0.076 | [0.045, 0.110] | [0.027, 0.133] | same |
| D2 5 °/s: P(lock ≤ 2 s) ptos − pid | 132 / 33 | 0.061 | [0.023, 0.106] | [0.000, 0.136] | **changes** |
| D2 10 °/s: P(lock ≤ 2 s) ptos − pid | 132 / 33 | 0.091 | [0.045, 0.144] | [0.008, 0.189] | same |
| P7 acq strata: RMST greedy − lawn | 320 / 20 | -0.812 | [-1.299, -0.325] | [-2.313, 0.730] | **changes** |
| P7 acq strata: RMST spiral_cs − lawn | 320 / 20 | 1.532 | [0.946, 2.138] | [-0.201, 3.340] | **changes** |

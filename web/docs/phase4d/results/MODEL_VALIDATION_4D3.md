# Phase 4D — engine (model v1.1) vs measured, fresh seeds (pre-registered F1–F9; SIMULATED)

| stratum | arm | runs | pred P(≤ 2 s) | meas | clustered SE | pred RMST | meas | residual | F3 ok | F4 ok |
|---|---|---|---|---|---|---|---|---|---|---|
| p4c_v10_j20 | lawn | 120 | 19.5 % | 0.0 % | 0.0 | 4.82 | 7.90 | 3.07 | **no** | **no** |
| p4c_v10_j20 | lawn_ptos_hold9_ncap | 120 | 40.7 % | 2.5 % | 1.9 | 3.61 | 7.16 | 3.56 | **no** | **no** |
| p4c_v10_p20 | lawn | 120 | 31.5 % | 25.8 % | 5.6 | 4.28 | 4.89 | 0.61 | yes | yes |
| p4c_v10_p20 | lawn_ptos_hold9_ncap | 120 | 41.2 % | 34.2 % | 6.0 | 3.50 | 3.76 | 0.27 | yes | yes |
| p4c_v5_j20 | lawn | 120 | 9.7 % | 0.0 % | 0.0 | 7.42 | 10.30 | 2.89 | **no** | **no** |
| p4c_v5_j20 | lawn_ptos_hold9_ncap | 120 | 33.3 % | 0.0 % | 0.0 | 5.91 | 9.81 | 3.90 | **no** | **no** |
| p4c_v5_p20 | lawn | 120 | 15.7 % | 15.0 % | 4.6 | 6.44 | 6.46 | 0.01 | yes | yes |
| p4c_v5_p20 | lawn_ptos_hold9_ncap | 120 | 29.8 % | 21.7 % | 5.2 | 5.71 | 6.10 | 0.39 | yes | yes |

- **F1 geometry:** first visibility exact in 0/0 non-jitter/platform runs (0.00 %) → **FAIL**
- **F2 ranking:** Spearman ρ(pred, meas RMST) over 0 cells = — → **FAIL**
- **F3 RMST accuracy:** |residual| ≤ 1 s in 0/0 cells (— %) → **FAIL**
- **F4 P(≤ 2 s) accuracy:** within max(5 pp, 2 SE) in 0/0 cells (— %) → **FAIL**
- **F7 jitter / platform:** 4/8 cells within both tolerances → **FAIL** (p4c_v10_j20 lawn, p4c_v10_j20 lawn_ptos_hold9_ncap, p4c_v5_j20 lawn, p4c_v5_j20 lawn_ptos_hold9_ncap)
- **F9 hold model:** |RMST residual| ≤ 1 s in 2/4 hold-arm cells → **FAIL**

**Feasibility labels vs measured lock ≤ 2 s:** FEASIBLE_STOCHASTIC 292 runs, 119 locked ≤ 2 s; COVERAGE_LIMITED 558 runs, 0 locked ≤ 2 s; HANDOVER_LIMITED 47 runs, 0 locked ≤ 2 s; OBSERVABILITY_LIMITED 63 runs, 0 locked ≤ 2 s.
**Label contradictions** (COVERAGE_LIMITED but measured ≤ 2 s): 0

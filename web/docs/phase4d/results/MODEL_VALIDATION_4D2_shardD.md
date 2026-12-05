# Phase 4D — engine (model v1.1) vs measured, fresh seeds (pre-registered F1–F9; SIMULATED)

| stratum | arm | runs | pred P(≤ 2 s) | meas | clustered SE | pred RMST | meas | residual | F3 ok | F4 ok |
|---|---|---|---|---|---|---|---|---|---|---|
| p4_v10_s0 | lawn | 120 | 24.0 % | 20.8 % | 5.1 | 4.49 | 4.42 | -0.07 | yes | yes |
| p4_v10_s0 | lawn_hold9 | 120 | 26.6 % | 31.7 % | 5.8 | 4.49 | 4.03 | -0.45 | yes | yes |
| p4_v10_s0 | lawn_hold9_ncap | 120 | 26.6 % | 31.7 % | 5.8 | 4.47 | 4.03 | -0.44 | yes | yes |
| p4_v10_s0 | lawn_ncap | 120 | 24.1 % | 20.8 % | 5.1 | 4.50 | 4.42 | -0.07 | yes | yes |
| p4_v10_s0 | lawn_ptos_hold9_ncap | 120 | 37.3 % | 40.0 % | 6.2 | 3.72 | 3.61 | -0.11 | yes | yes |
| p4_v10_s10 | lawn | 120 | 13.3 % | 14.2 % | 4.4 | 8.81 | 8.17 | -0.64 | yes | yes |
| p4_v10_s10 | lawn_hold9 | 120 | 20.5 % | 24.2 % | 5.3 | 4.74 | 4.33 | -0.41 | yes | yes |
| p4_v10_s10 | lawn_hold9_ncap | 120 | 18.5 % | 21.7 % | 5.1 | 4.93 | 4.47 | -0.46 | yes | yes |
| p4_v10_s10 | lawn_ncap | 120 | 13.3 % | 13.3 % | 4.2 | 7.08 | 5.51 | -1.57 | **no** | yes |
| p4_v10_s10 | lawn_ptos_hold9_ncap | 120 | 28.0 % | 25.8 % | 5.5 | 4.22 | 4.12 | -0.10 | yes | yes |
| p4_v10_s20 | lawn | 120 | 12.6 % | 13.3 % | 4.2 | 10.44 | 10.32 | -0.12 | yes | yes |
| p4_v10_s20 | lawn_hold9 | 120 | 19.3 % | 20.0 % | 5.2 | 8.64 | 8.54 | -0.11 | yes | yes |
| p4_v10_s20 | lawn_hold9_ncap | 120 | 18.0 % | 6.7 % | 3.2 | 6.63 | 7.20 | 0.57 | yes | **no** |
| p4_v10_s20 | lawn_ncap | 120 | 0.2 % | 0.8 % | 0.8 | 9.11 | 8.69 | -0.43 | yes | yes |
| p4_v10_s20 | lawn_ptos_hold9_ncap | 120 | 30.6 % | 13.3 % | 4.2 | 5.91 | 6.97 | 1.06 | **no** | **no** |
| p4_v5_p10 | lawn | 120 | 22.2 % | 22.5 % | 5.4 | 6.34 | 6.13 | -0.21 | yes | yes |
| p4_v5_p10 | lawn_hold9 | 120 | 22.2 % | 23.3 % | 5.5 | 6.19 | 6.06 | -0.13 | yes | yes |
| p4_v5_p10 | lawn_hold9_ncap | 120 | 22.3 % | 23.3 % | 5.5 | 6.18 | 6.06 | -0.12 | yes | yes |
| p4_v5_p10 | lawn_ncap | 120 | 22.1 % | 22.5 % | 5.4 | 6.33 | 6.13 | -0.20 | yes | yes |
| p4_v5_p10 | lawn_ptos_hold9_ncap | 120 | 33.2 % | 32.5 % | 6.1 | 5.72 | 5.77 | 0.05 | yes | yes |

- **F1 geometry:** first visibility exact in 1452/1800 non-jitter/platform runs (80.67 %) → **FAIL**
- **F2 ranking:** Spearman ρ(pred, meas RMST) over 15 cells = 0.961 → PASS
- **F3 RMST accuracy:** |residual| ≤ 1 s in 13/15 cells (87 %) → PASS
- **F4 P(≤ 2 s) accuracy:** within max(5 pp, 2 SE) in 13/15 cells (87 %) → **FAIL**
- **F7 jitter / platform:** 5/5 cells within both tolerances → PASS
- **F9 hold model:** |RMST residual| ≤ 1 s in 11/12 hold-arm cells → PASS

**Feasibility labels vs measured lock ≤ 2 s:** FEASIBLE_STOCHASTIC 603 runs, 494 locked ≤ 2 s; COVERAGE_LIMITED 1349 runs, 0 locked ≤ 2 s; HANDOVER_LIMITED 185 runs, 4 locked ≤ 2 s; OBSERVABILITY_LIMITED 263 runs, 9 locked ≤ 2 s.
**Label contradictions** (COVERAGE_LIMITED but measured ≤ 2 s): 0

# Phase 4D — search / acquisition strategies vs `lawn` (pre-registered; SIMULATED)

## p4_v10_s0

| arm | runs | P(acq ≤ 2 s) | RMST(15 s) | P(acq ≤ 15 s) | median first-visible s | median vis→lock s | per-frame detection (SCANNING, visible) | detector load (accepted SCANNING frames / run) | pile-up / run | smear median / p95 px | false-lock ev. | wrong-target ev. | PS-17 pass | PS-18 pass | ≤ 1 s reacq. | median early-lock max err px | median track RMS px | hold frames / run |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| lawn | 120 | 20.8 % | 4.42 | 100 % | 1.67 | 1.07 | 67.8 % | 2.4 | 2.1 | 31.6 / 31.8 | 0 | 0 | 100 % | 100 % | — | 7.4 | 1.19 | 0.0 |
| greedy | 120 | 15.8 % | 4.76 | 99 % | 1.67 | 1.17 | 51.4 % | 3.0 | 2.5 | 38.2 / 38.8 | 0 | 0 | 99 % | 99 % | — | 7.2 | 1.18 | 0.0 |
| spiralcs | 120 | 15.0 % | 5.33 | 96 % | 3.53 | 1.07 | 88.4 % | 2.2 | 2.0 | 24.4 / 24.5 | 0 | 0 | 96 % | 96 % | — | 7.2 | 1.19 | 0.0 |
| lawn_ptos | 120 | 29.2 % | 4.02 | 100 % | 1.67 | 0.63 | 67.8 % | 2.4 | 2.1 | 31.6 / 31.8 | 0 | 0 | 100 % | 100 % | — | 7.2 | 1.15 | 0.0 |

## p4_v10_s10

| arm | runs | P(acq ≤ 2 s) | RMST(15 s) | P(acq ≤ 15 s) | median first-visible s | median vis→lock s | per-frame detection (SCANNING, visible) | detector load (accepted SCANNING frames / run) | pile-up / run | smear median / p95 px | false-lock ev. | wrong-target ev. | PS-17 pass | PS-18 pass | ≤ 1 s reacq. | median early-lock max err px | median track RMS px | hold frames / run |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| lawn | 120 | 14.2 % | 8.17 | 70 % | 1.67 | 1.20 | 83.5 % | 11.8 | 11.5 | 31.0 / 32.5 | 0 | 0 | 70 % | 70 % | — | 7.3 | 1.20 | 0.0 |
| greedy | 120 | 13.3 % | 9.05 | 73 % | 1.67 | 1.33 | 44.7 % | 7.1 | 7.0 | 32.6 / 40.9 | 0 | 0 | 73 % | 73 % | — | 7.3 | 1.31 | 0.0 |
| spiralcs | 120 | 15.0 % | 5.84 | 90 % | 3.53 | 1.07 | 63.1 % | 2.4 | 2.3 | 24.5 / 24.5 | 0 | 0 | 90 % | 90 % | — | 7.2 | 1.18 | 0.0 |
| lawn_ptos | 120 | 14.2 % | 7.93 | 70 % | 1.67 | 0.83 | 83.5 % | 11.8 | 11.5 | 31.0 / 32.5 | 0 | 0 | 70 % | 70 % | — | 7.1 | 1.16 | 0.0 |

## p4_v10_s20

| arm | runs | P(acq ≤ 2 s) | RMST(15 s) | P(acq ≤ 15 s) | median first-visible s | median vis→lock s | per-frame detection (SCANNING, visible) | detector load (accepted SCANNING frames / run) | pile-up / run | smear median / p95 px | false-lock ev. | wrong-target ev. | PS-17 pass | PS-18 pass | ≤ 1 s reacq. | median early-lock max err px | median track RMS px | hold frames / run |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| lawn | 120 | 13.3 % | 10.32 | 50 % | 1.67 | 1.33 | 8.3 % | 1.6 | 1.6 | 30.1 / 32.5 | 0 | 0 | 50 % | 50 % | — | 7.1 | 1.21 | 0.0 |
| greedy | 120 | 12.5 % | 9.63 | 68 % | 1.67 | 1.50 | 9.7 % | 1.7 | 1.7 | 32.5 / 41.0 | 0 | 0 | 68 % | 68 % | — | 7.2 | 1.29 | 0.0 |
| spiralcs | 120 | 11.7 % | 12.78 | 24 % | 3.53 | 4.03 | 12.2 % | 2.0 | 2.0 | 25.5 / 26.7 | 0 | 0 | 24 % | 24 % | — | 7.2 | 1.29 | 0.0 |
| lawn_ptos | 120 | 13.3 % | 10.20 | 50 % | 1.67 | 1.10 | 8.3 % | 1.6 | 1.6 | 30.1 / 32.5 | 0 | 0 | 50 % | 50 % | — | 7.2 | 1.18 | 0.0 |

## p4_v5_j10

| arm | runs | P(acq ≤ 2 s) | RMST(15 s) | P(acq ≤ 15 s) | median first-visible s | median vis→lock s | per-frame detection (SCANNING, visible) | detector load (accepted SCANNING frames / run) | pile-up / run | smear median / p95 px | false-lock ev. | wrong-target ev. | PS-17 pass | PS-18 pass | ≤ 1 s reacq. | median early-lock max err px | median track RMS px | hold frames / run |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| lawn | 120 | 2.5 % | 7.47 | 98 % | 2.77 | 1.80 | 80.2 % | 2.8 | 2.6 | 19.5 / 21.4 | 0 | 0 | 0 % | 98 % | — | 19.8 | 9.56 | 0.0 |
| greedy | 120 | 2.5 % | 6.12 | 98 % | 3.03 | 1.83 | 75.8 % | 3.0 | 2.9 | 20.8 / 23.5 | 0 | 0 | 0 % | 98 % | — | 19.9 | 9.62 | 0.0 |
| spiralcs | 120 | 5.8 % | 8.05 | 88 % | 5.47 | 1.67 | 95.1 % | 2.3 | 2.1 | 16.7 / 17.5 | 0 | 0 | 1 % | 88 % | — | 19.2 | 9.54 | 0.0 |
| lawn_ptos | 120 | 3.3 % | 7.23 | 98 % | 2.77 | 1.67 | 80.2 % | 2.8 | 2.6 | 19.5 / 21.4 | 0 | 0 | 0 % | 98 % | — | 20.1 | 9.62 | 0.0 |

## p4_v5_p10

| arm | runs | P(acq ≤ 2 s) | RMST(15 s) | P(acq ≤ 15 s) | median first-visible s | median vis→lock s | per-frame detection (SCANNING, visible) | detector load (accepted SCANNING frames / run) | pile-up / run | smear median / p95 px | false-lock ev. | wrong-target ev. | PS-17 pass | PS-18 pass | ≤ 1 s reacq. | median early-lock max err px | median track RMS px | hold frames / run |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| lawn | 120 | 22.5 % | 6.13 | 98 % | 2.77 | 1.13 | 88.6 % | 2.1 | 1.9 | 16.4 / 16.4 | 20 | 0 | 67 % | 96 % | — | 8.7 | 5.79 | 0.0 |
| greedy | 120 | 22.5 % | 5.40 | 94 % | 2.70 | 1.13 | 83.6 % | 2.2 | 2.0 | 18.5 / 18.6 | 23 | 0 | 57 % | 89 % | — | 8.8 | 5.89 | 0.0 |
| spiralcs | 120 | 7.5 % | 7.44 | 89 % | 5.60 | 1.13 | 95.0 % | 2.0 | 1.9 | 14.5 / 14.5 | 13 | 0 | 54 % | 88 % | — | 9.0 | 5.83 | 0.0 |
| lawn_ptos | 120 | 31.7 % | 5.85 | 98 % | 2.77 | 0.83 | 88.6 % | 2.1 | 1.9 | 16.4 / 16.4 | 21 | 0 | 58 % | 96 % | — | 9.1 | 5.82 | 0.0 |

## p4_v5_s0

| arm | runs | P(acq ≤ 2 s) | RMST(15 s) | P(acq ≤ 15 s) | median first-visible s | median vis→lock s | per-frame detection (SCANNING, visible) | detector load (accepted SCANNING frames / run) | pile-up / run | smear median / p95 px | false-lock ev. | wrong-target ev. | PS-17 pass | PS-18 pass | ≤ 1 s reacq. | median early-lock max err px | median track RMS px | hold frames / run |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| lawn | 120 | 25.8 % | 6.08 | 98 % | 2.77 | 1.10 | 97.3 % | 2.0 | 1.8 | 15.9 / 15.9 | 0 | 0 | 98 % | 98 % | — | 7.3 | 1.21 | 0.0 |
| greedy | 120 | 25.8 % | 4.89 | 98 % | 3.03 | 1.10 | 98.7 % | 2.0 | 1.9 | 19.1 / 19.1 | 0 | 0 | 98 % | 98 % | — | 7.3 | 1.23 | 0.0 |
| spiralcs | 120 | 9.2 % | 7.22 | 93 % | 5.50 | 1.10 | 96.3 % | 2.0 | 1.9 | 14.6 / 14.6 | 0 | 0 | 93 % | 93 % | — | 7.4 | 1.26 | 0.0 |
| lawn_ptos | 120 | 34.2 % | 5.79 | 98 % | 2.77 | 0.80 | 97.3 % | 2.0 | 1.8 | 15.9 / 15.9 | 0 | 0 | 98 % | 98 % | — | 7.1 | 1.20 | 0.0 |

## p4_v5_s10

| arm | runs | P(acq ≤ 2 s) | RMST(15 s) | P(acq ≤ 15 s) | median first-visible s | median vis→lock s | per-frame detection (SCANNING, visible) | detector load (accepted SCANNING frames / run) | pile-up / run | smear median / p95 px | false-lock ev. | wrong-target ev. | PS-17 pass | PS-18 pass | ≤ 1 s reacq. | median early-lock max err px | median track RMS px | hold frames / run |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| lawn | 120 | 24.2 % | 6.21 | 98 % | 2.77 | 1.10 | 94.4 % | 2.0 | 2.0 | 15.9 / 15.9 | 0 | 0 | 98 % | 98 % | — | 7.2 | 1.21 | 0.0 |
| greedy | 120 | 24.2 % | 5.06 | 98 % | 3.03 | 1.10 | 93.0 % | 2.1 | 2.1 | 19.1 / 19.1 | 0 | 0 | 98 % | 98 % | — | 7.2 | 1.23 | 0.0 |
| spiralcs | 120 | 9.2 % | 7.22 | 93 % | 5.50 | 1.10 | 95.1 % | 2.0 | 2.0 | 14.6 / 14.6 | 0 | 0 | 93 % | 93 % | — | 7.3 | 1.27 | 0.0 |
| lawn_ptos | 120 | 32.5 % | 5.93 | 98 % | 2.77 | 0.80 | 94.4 % | 2.0 | 2.0 | 15.9 / 15.9 | 0 | 0 | 98 % | 98 % | — | 7.3 | 1.22 | 0.0 |

## p4_v5_s20

| arm | runs | P(acq ≤ 2 s) | RMST(15 s) | P(acq ≤ 15 s) | median first-visible s | median vis→lock s | per-frame detection (SCANNING, visible) | detector load (accepted SCANNING frames / run) | pile-up / run | smear median / p95 px | false-lock ev. | wrong-target ev. | PS-17 pass | PS-18 pass | ≤ 1 s reacq. | median early-lock max err px | median track RMS px | hold frames / run |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| lawn | 120 | 0.0 % | 8.71 | 87 % | 2.77 | 1.33 | 77.0 % | 9.1 | 9.1 | 15.5 / 15.9 | 0 | 0 | 87 % | 87 % | — | 7.3 | 1.32 | 0.0 |
| greedy | 120 | 0.0 % | 10.81 | 70 % | 3.03 | 2.13 | 27.8 % | 4.3 | 4.3 | 18.7 / 19.6 | 0 | 0 | 70 % | 70 % | — | 7.2 | 1.43 | 0.0 |
| spiralcs | 120 | 9.2 % | 8.19 | 80 % | 5.50 | 1.13 | 55.8 % | 3.3 | 3.2 | 14.5 / 14.6 | 0 | 0 | 80 % | 80 % | — | 7.3 | 1.29 | 0.0 |
| lawn_ptos | 120 | 6.7 % | 8.53 | 87 % | 2.77 | 1.13 | 77.0 % | 9.1 | 9.1 | 15.5 / 15.9 | 0 | 0 | 87 % | 87 % | — | 7.3 | 1.29 | 0.0 |

## Decisions (seed-clustered 95 % CIs; rule of entry 4D-1)

| arm | scope | Δ P(≤ 2 s) | Δ RMST s | Δ P(≤ 15 s) | Δ (false + wrong) / run | Δ median early-lock err px | verdict |
|---|---|---|---|---|---|---|---|
| greedy | pooled (6 core strata) | -0.011 [-0.022, -0.003] | 0.048 [-0.767, 0.863] | 0.008 [-0.025, 0.043] | 0.000 [0.000, 0.000] | -0.0 | **WORSE** |
| greedy | p4_v10_s0 | -0.050 [-0.108, -0.008] | 0.340 [-0.488, 1.164] | -0.008 [-0.025, 0.000] | 0.000 [0.000, 0.000] | -0.2 | **WORSE** |
| greedy | p4_v10_s10 | -0.008 [-0.025, 0.000] | 0.882 [-0.052, 1.834] | 0.033 [-0.050, 0.108] | 0.000 [0.000, 0.000] | 0.1 | **NO DIFFERENCE SHOWN** |
| greedy | p4_v10_s20 | -0.008 [-0.025, 0.000] | -0.692 [-1.502, 0.123] | 0.183 [0.092, 0.283] | 0.000 [0.000, 0.000] | 0.0 | **BETTER** |
| greedy | p4_v5_j10 | 0.000 [0.000, 0.000] | -1.350 [-2.420, -0.202] | 0.000 [-0.042, 0.042] | 0.000 [0.000, 0.000] | 0.0 | **BETTER** |
| greedy | p4_v5_p10 | 0.000 [0.000, 0.000] | -0.729 [-1.894, 0.454] | -0.033 [-0.083, 0.017] | 0.025 [-0.025, 0.075] | 0.1 | **NO DIFFERENCE SHOWN** |
| greedy | p4_v5_s0 | 0.000 [0.000, 0.000] | -1.181 [-2.279, -0.053] | 0.008 [-0.025, 0.042] | 0.000 [0.000, 0.000] | -0.0 | **BETTER** |
| greedy | p4_v5_s10 | 0.000 [0.000, 0.000] | -1.155 [-2.297, 0.011] | 0.000 [-0.042, 0.042] | 0.000 [0.000, 0.000] | 0.0 | **NO DIFFERENCE SHOWN** |
| greedy | p4_v5_s20 | 0.000 [0.000, 0.000] | 2.096 [0.558, 3.666] | -0.167 [-0.250, -0.083] | 0.000 [0.000, 0.000] | -0.1 | **WORSE** |
| spiralcs | pooled (6 core strata) | -0.049 [-0.136, 0.032] | 0.445 [-0.742, 1.683] | -0.044 [-0.103, 0.014] | 0.000 [0.000, 0.000] | -0.0 | **NO DIFFERENCE SHOWN** |
| spiralcs | p4_v10_s0 | -0.058 [-0.200, 0.083] | 0.908 [0.101, 1.741] | -0.042 [-0.092, -0.008] | 0.000 [0.000, 0.000] | -0.2 | **WORSE** |
| spiralcs | p4_v10_s10 | 0.008 [-0.125, 0.142] | -2.327 [-4.103, -0.571] | 0.200 [0.075, 0.325] | 0.000 [0.000, 0.000] | -0.1 | **BETTER** |
| spiralcs | p4_v10_s20 | -0.017 [-0.142, 0.108] | 2.466 [0.451, 4.387] | -0.258 [-0.425, -0.083] | 0.000 [0.000, 0.000] | 0.1 | **WORSE** |
| spiralcs | p4_v5_j10 | 0.033 [-0.025, 0.092] | 0.583 [-0.657, 1.885] | -0.100 [-0.167, -0.042] | 0.000 [0.000, 0.000] | -0.6 | **WORSE** |
| spiralcs | p4_v5_p10 | -0.150 [-0.258, -0.050] | 1.309 [0.106, 2.582] | -0.083 [-0.150, -0.017] | -0.058 [-0.125, 0.008] | 0.2 | **WORSE** |
| spiralcs | p4_v5_s0 | -0.167 [-0.275, -0.058] | 1.139 [0.018, 2.325] | -0.050 [-0.100, 0.000] | 0.000 [0.000, 0.000] | 0.1 | **WORSE** |
| spiralcs | p4_v5_s10 | -0.150 [-0.267, -0.042] | 1.007 [-0.160, 2.228] | -0.050 [-0.100, 0.000] | 0.000 [0.000, 0.000] | 0.1 | **WORSE** |
| spiralcs | p4_v5_s20 | 0.092 [0.033, 0.167] | -0.523 [-2.011, 0.944] | -0.067 [-0.150, 0.017] | 0.000 [0.000, 0.000] | 0.0 | **BETTER** |
| lawn_ptos | pooled (6 core strata) | 0.053 [0.025, 0.083] | -0.252 [-0.266, -0.238] | 0.000 [0.000, 0.000] | 0.000 [0.000, 0.000] | -0.0 | **BETTER** |
| lawn_ptos | p4_v10_s0 | 0.083 [0.017, 0.167] | -0.406 [-0.428, -0.383] | 0.000 [0.000, 0.000] | 0.000 [0.000, 0.000] | -0.2 | **BETTER** |
| lawn_ptos | p4_v10_s10 | 0.000 [0.000, 0.000] | -0.233 [-0.272, -0.194] | 0.000 [0.000, 0.000] | 0.000 [0.000, 0.000] | -0.2 | **BETTER** |
| lawn_ptos | p4_v10_s20 | 0.000 [0.000, 0.000] | -0.121 [-0.153, -0.091] | 0.000 [0.000, 0.000] | 0.000 [0.000, 0.000] | 0.1 | **BETTER** |
| lawn_ptos | p4_v5_j10 | 0.008 [0.000, 0.025] | -0.244 [-0.344, -0.149] | 0.000 [0.000, 0.000] | 0.000 [0.000, 0.000] | 0.2 | **BETTER** |
| lawn_ptos | p4_v5_p10 | 0.092 [0.033, 0.167] | -0.278 [-0.301, -0.257] | 0.000 [0.000, 0.000] | 0.008 [0.000, 0.025] | 0.4 | **NO DIFFERENCE SHOWN (guard failed)** |
| lawn_ptos | p4_v5_s0 | 0.083 [0.017, 0.150] | -0.290 [-0.304, -0.273] | 0.000 [0.000, 0.000] | 0.000 [0.000, 0.000] | -0.1 | **BETTER** |
| lawn_ptos | p4_v5_s10 | 0.083 [0.017, 0.167] | -0.284 [-0.298, -0.267] | 0.000 [0.000, 0.000] | 0.000 [0.000, 0.000] | 0.1 | **BETTER** |
| lawn_ptos | p4_v5_s20 | 0.067 [0.017, 0.133] | -0.179 [-0.196, -0.162] | 0.000 [0.000, 0.000] | 0.000 [0.000, 0.000] | 0.0 | **BETTER** |

```json
{"greedy":"WORSE","spiralcs":"NO DIFFERENCE SHOWN","lawn_ptos":"BETTER"}
```

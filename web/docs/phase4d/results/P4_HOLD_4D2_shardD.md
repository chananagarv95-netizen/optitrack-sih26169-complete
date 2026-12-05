# Phase 4D — search / acquisition strategies vs `lawn` (pre-registered; SIMULATED)

## p4_v10_s0

| arm | runs | P(acq ≤ 2 s) | RMST(15 s) | P(acq ≤ 15 s) | median first-visible s | median vis→lock s | per-frame detection (SCANNING, visible) | detector load (accepted SCANNING frames / run) | pile-up / run | smear median / p95 px | false-lock ev. | wrong-target ev. | PS-17 pass | PS-18 pass | ≤ 1 s reacq. | median early-lock max err px | median track RMS px | hold frames / run |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| lawn | 120 | 20.8 % | 4.42 | 100 % | 1.67 | 1.07 | 67.8 % | 2.4 | 2.1 | 31.6 / 31.8 | 0 | 0 | 100 % | 100 % | — | 7.4 | 1.19 | 0.0 |
| lawn_hold9 | 120 | 31.7 % | 4.03 | 100 % | 1.67 | 1.10 | 78.9 % | 2.1 | 1.8 | 29.3 / 29.5 | 0 | 0 | 100 % | 100 % | — | 7.3 | 1.18 | 2.1 |
| lawn_ncap | 120 | 20.8 % | 4.42 | 100 % | 1.67 | 1.07 | 67.8 % | 2.4 | 2.1 | 31.6 / 31.8 | 0 | 0 | 100 % | 100 % | — | 7.4 | 1.19 | 0.0 |
| lawn_hold9_ncap | 120 | 31.7 % | 4.03 | 100 % | 1.67 | 1.10 | 78.9 % | 2.1 | 1.8 | 29.3 / 29.5 | 0 | 0 | 100 % | 100 % | — | 7.3 | 1.18 | 2.1 |
| lawn_ptos_hold9_ncap | 120 | 40.0 % | 3.61 | 100 % | 1.67 | 0.67 | 78.9 % | 2.1 | 1.8 | 29.3 / 29.5 | 0 | 0 | 100 % | 100 % | — | 7.4 | 1.18 | 2.1 |

## p4_v10_s10

| arm | runs | P(acq ≤ 2 s) | RMST(15 s) | P(acq ≤ 15 s) | median first-visible s | median vis→lock s | per-frame detection (SCANNING, visible) | detector load (accepted SCANNING frames / run) | pile-up / run | smear median / p95 px | false-lock ev. | wrong-target ev. | PS-17 pass | PS-18 pass | ≤ 1 s reacq. | median early-lock max err px | median track RMS px | hold frames / run |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| lawn | 120 | 14.2 % | 8.17 | 70 % | 1.67 | 1.20 | 83.5 % | 11.8 | 11.5 | 31.0 / 32.5 | 0 | 0 | 70 % | 70 % | — | 7.3 | 1.20 | 0.0 |
| lawn_hold9 | 120 | 24.2 % | 4.33 | 100 % | 1.67 | 1.13 | 68.3 % | 2.7 | 2.6 | 20.3 / 31.5 | 0 | 0 | 100 % | 100 % | — | 7.4 | 1.18 | 2.7 |
| lawn_ncap | 120 | 13.3 % | 5.51 | 100 % | 1.73 | 1.20 | 76.7 % | 5.4 | 5.2 | 29.8 / 31.5 | 0 | 0 | 100 % | 100 % | — | 7.3 | 1.23 | 0.0 |
| lawn_hold9_ncap | 120 | 21.7 % | 4.47 | 100 % | 1.73 | 1.13 | 65.9 % | 2.4 | 2.4 | 27.1 / 29.2 | 0 | 0 | 100 % | 100 % | — | 7.3 | 1.18 | 2.4 |
| lawn_ptos_hold9_ncap | 120 | 25.8 % | 4.12 | 100 % | 1.73 | 0.80 | 65.9 % | 2.4 | 2.4 | 27.1 / 29.2 | 0 | 0 | 100 % | 100 % | — | 7.3 | 1.19 | 2.4 |

## p4_v10_s20

| arm | runs | P(acq ≤ 2 s) | RMST(15 s) | P(acq ≤ 15 s) | median first-visible s | median vis→lock s | per-frame detection (SCANNING, visible) | detector load (accepted SCANNING frames / run) | pile-up / run | smear median / p95 px | false-lock ev. | wrong-target ev. | PS-17 pass | PS-18 pass | ≤ 1 s reacq. | median early-lock max err px | median track RMS px | hold frames / run |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| lawn | 120 | 13.3 % | 10.32 | 50 % | 1.67 | 1.33 | 8.3 % | 1.6 | 1.6 | 30.1 / 32.5 | 0 | 0 | 50 % | 50 % | — | 7.1 | 1.21 | 0.0 |
| lawn_hold9 | 120 | 20.0 % | 8.54 | 61 % | 1.67 | 1.23 | 9.8 % | 1.6 | 1.6 | 30.1 / 32.5 | 0 | 0 | 61 % | 61 % | — | 7.3 | 1.18 | 1.6 |
| lawn_ncap | 120 | 0.8 % | 8.69 | 88 % | 3.00 | 1.23 | 73.4 % | 7.7 | 7.7 | 15.4 / 15.7 | 0 | 0 | 88 % | 88 % | — | 7.2 | 1.34 | 0.0 |
| lawn_hold9_ncap | 120 | 6.7 % | 7.20 | 98 % | 3.00 | 1.17 | 49.3 % | 2.4 | 2.3 | 14.0 / 15.4 | 0 | 0 | 98 % | 98 % | — | 7.3 | 1.29 | 2.4 |
| lawn_ptos_hold9_ncap | 120 | 13.3 % | 6.97 | 98 % | 3.00 | 0.97 | 49.3 % | 2.4 | 2.3 | 14.0 / 15.4 | 0 | 0 | 98 % | 98 % | — | 7.3 | 1.27 | 2.4 |

## p4_v5_p10

| arm | runs | P(acq ≤ 2 s) | RMST(15 s) | P(acq ≤ 15 s) | median first-visible s | median vis→lock s | per-frame detection (SCANNING, visible) | detector load (accepted SCANNING frames / run) | pile-up / run | smear median / p95 px | false-lock ev. | wrong-target ev. | PS-17 pass | PS-18 pass | ≤ 1 s reacq. | median early-lock max err px | median track RMS px | hold frames / run |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| lawn | 120 | 22.5 % | 6.13 | 98 % | 2.77 | 1.13 | 88.6 % | 2.1 | 1.9 | 16.4 / 16.4 | 20 | 0 | 67 % | 96 % | — | 8.7 | 5.79 | 0.0 |
| lawn_hold9 | 120 | 23.3 % | 6.06 | 98 % | 2.77 | 1.13 | 97.8 % | 2.0 | 1.9 | 15.6 / 15.6 | 20 | 0 | 68 % | 97 % | — | 8.8 | 5.77 | 2.0 |
| lawn_ncap | 120 | 22.5 % | 6.13 | 98 % | 2.77 | 1.13 | 88.6 % | 2.1 | 1.9 | 16.4 / 16.4 | 20 | 0 | 67 % | 96 % | — | 8.7 | 5.79 | 0.0 |
| lawn_hold9_ncap | 120 | 23.3 % | 6.06 | 98 % | 2.77 | 1.13 | 97.8 % | 2.0 | 1.9 | 15.6 / 15.6 | 20 | 0 | 68 % | 97 % | — | 8.8 | 5.77 | 2.0 |
| lawn_ptos_hold9_ncap | 120 | 32.5 % | 5.77 | 98 % | 2.77 | 0.87 | 97.8 % | 2.0 | 1.9 | 15.6 / 15.6 | 21 | 0 | 57 % | 97 % | — | 9.1 | 5.82 | 2.0 |

## Decisions (seed-clustered 95 % CIs; rule of entry 4D-1)

| arm | scope | Δ P(≤ 2 s) | Δ RMST s | Δ P(≤ 15 s) | Δ (false + wrong) / run | Δ median early-lock err px | verdict |
|---|---|---|---|---|---|---|---|
| lawn_hold9 | pooled (6 core strata) | 0.092 [0.039, 0.153] | -2.005 [-2.597, -1.466] | 0.136 [0.097, 0.178] | 0.000 [0.000, 0.000] | 0.0 | **BETTER** |
| lawn_hold9 | p4_v10_s0 | 0.108 [0.025, 0.200] | -0.392 [-0.689, -0.131] | 0.000 [0.000, 0.000] | 0.000 [0.000, 0.000] | -0.1 | **BETTER** |
| lawn_hold9 | p4_v10_s10 | 0.100 [0.025, 0.175] | -3.840 [-5.029, -2.716] | 0.300 [0.208, 0.400] | 0.000 [0.000, 0.000] | 0.1 | **BETTER** |
| lawn_hold9 | p4_v10_s20 | 0.067 [0.017, 0.133] | -1.783 [-2.750, -0.947] | 0.108 [0.042, 0.183] | 0.000 [0.000, 0.000] | 0.1 | **BETTER** |
| lawn_hold9 | p4_v5_p10 | 0.008 [-0.025, 0.050] | -0.070 [-0.216, 0.031] | 0.008 [0.000, 0.025] | 0.000 [0.000, 0.000] | 0.0 | **NO DIFFERENCE SHOWN** |
| lawn_ncap | pooled (6 core strata) | -0.044 [-0.072, -0.019] | -1.430 [-2.164, -0.769] | 0.228 [0.164, 0.294] | 0.000 [0.000, 0.000] | -0.0 | **NO DIFFERENCE SHOWN** |
| lawn_ncap | p4_v10_s0 | 0.000 [0.000, 0.000] | 0.000 [0.000, 0.000] | 0.000 [0.000, 0.000] | 0.000 [0.000, 0.000] | 0.0 | **NO DIFFERENCE SHOWN** |
| lawn_ncap | p4_v10_s10 | -0.008 [-0.025, 0.000] | -2.659 [-3.691, -1.667] | 0.300 [0.200, 0.400] | 0.000 [0.000, 0.000] | 0.0 | **BETTER** |
| lawn_ncap | p4_v10_s20 | -0.125 [-0.208, -0.050] | -1.631 [-2.954, -0.365] | 0.383 [0.267, 0.500] | 0.000 [0.000, 0.000] | 0.1 | **NO DIFFERENCE SHOWN** |
| lawn_ncap | p4_v5_p10 | 0.000 [0.000, 0.000] | 0.000 [0.000, 0.000] | 0.000 [0.000, 0.000] | 0.000 [0.000, 0.000] | 0.0 | **NO DIFFERENCE SHOWN** |
| lawn_hold9_ncap | pooled (6 core strata) | 0.039 [-0.025, 0.108] | -2.403 [-3.258, -1.578] | 0.258 [0.189, 0.328] | 0.000 [0.000, 0.000] | 0.0 | **BETTER** |
| lawn_hold9_ncap | p4_v10_s0 | 0.108 [0.017, 0.200] | -0.392 [-0.695, -0.133] | 0.000 [0.000, 0.000] | 0.000 [0.000, 0.000] | -0.1 | **BETTER** |
| lawn_hold9_ncap | p4_v10_s10 | 0.075 [0.008, 0.150] | -3.700 [-4.846, -2.584] | 0.300 [0.208, 0.400] | 0.000 [0.000, 0.000] | 0.0 | **BETTER** |
| lawn_hold9_ncap | p4_v10_s20 | -0.067 [-0.167, 0.033] | -3.118 [-4.582, -1.700] | 0.475 [0.358, 0.592] | 0.000 [0.000, 0.000] | 0.1 | **BETTER** |
| lawn_hold9_ncap | p4_v5_p10 | 0.008 [-0.025, 0.050] | -0.070 [-0.214, 0.031] | 0.008 [0.000, 0.025] | 0.000 [0.000, 0.000] | 0.0 | **NO DIFFERENCE SHOWN** |
| lawn_ptos_hold9_ncap | pooled (6 core strata) | 0.103 [0.039, 0.172] | -2.740 [-3.596, -1.918] | 0.258 [0.192, 0.331] | 0.000 [0.000, 0.000] | 0.0 | **BETTER** |
| lawn_ptos_hold9_ncap | p4_v10_s0 | 0.192 [0.100, 0.292] | -0.818 [-1.117, -0.561] | 0.000 [0.000, 0.000] | 0.000 [0.000, 0.000] | 0.0 | **BETTER** |
| lawn_ptos_hold9_ncap | p4_v10_s10 | 0.117 [0.042, 0.200] | -4.051 [-5.206, -2.915] | 0.300 [0.200, 0.400] | 0.000 [0.000, 0.000] | 0.0 | **BETTER** |
| lawn_ptos_hold9_ncap | p4_v10_s20 | 0.000 [-0.075, 0.075] | -3.351 [-4.777, -1.907] | 0.475 [0.350, 0.592] | 0.000 [0.000, 0.000] | 0.1 | **BETTER** |
| lawn_ptos_hold9_ncap | p4_v5_p10 | 0.100 [0.033, 0.175] | -0.356 [-0.506, -0.251] | 0.008 [0.000, 0.025] | 0.008 [0.000, 0.025] | 0.3 | **NO DIFFERENCE SHOWN (guard failed)** |

```json
{"lawn_hold9":"BETTER","lawn_ncap":"NO DIFFERENCE SHOWN","lawn_hold9_ncap":"BETTER","lawn_ptos_hold9_ncap":"BETTER"}
```

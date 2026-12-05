# Phase 5 entry 5-1 — fast-centring promotion study (pre-registered; SIMULATED)

Campaign `docs/phase5/campaigns/phase5-promotion`: 4800 runs, fresh seeds 110000–110049, control `dh_lawn`. CIs: seed-clustered 95 %, 10,000 resamples.

## 1. Per stratum, per arm

| stratum | arm | runs | P(acq ≤ 2 s) | RMST(15 s) | P(acq ≤ 15 s) | mean vis→lock s (acquired) | false + wrong / run | truth-verified retention % | mean tracking err px (locked) | cmd changes / run | cmd slew ° / run | envelope contradictions |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| p5_v10_s0 | dh_greedy | 100 | 6.0 % | 4.68 | 100 % | 2.11 | 0.000 | 69.0 | 0.87 | 431 | 42.4 | 0 |
| p5_v10_s0 | dh_lawn | 100 | 12.0 % | 4.84 | 100 % | 1.54 | 0.000 | 67.9 | 0.86 | 432 | 39.5 | 0 |
| p5_v10_s0 | dh_lawn_ptos | 100 | 18.0 % | 4.46 | 100 % | 1.16 | 0.000 | 70.5 | 0.85 | 432 | 39.9 | 0 |
| p5_v10_s0 | dh_lawn_ptos_hold9 | 100 | 24.0 % | 4.15 | 100 % | 0.84 | 0.000 | 72.6 | 0.85 | 433 | 36.8 | 0 |
| p5_v10_s0 | dh_spiralcs | 100 | 11.0 % | 5.58 | 96 % | 1.32 | 0.000 | 63.0 | 0.91 | 449 | 37.2 | 0 |
| p5_v10_s0 | prod_baseline | 100 | 12.0 % | 8.84 | 69 % | 1.30 | 0.000 | 41.2 | 1.20 | 449 | 52.7 | 0 |
| p5_v10_s10 | dh_greedy | 100 | 4.0 % | 8.84 | 69 % | 3.35 | 0.000 | 41.2 | 0.95 | 420 | 79.8 | 0 |
| p5_v10_s10 | dh_lawn | 100 | 4.0 % | 8.45 | 72 % | 2.47 | 0.000 | 43.8 | 0.90 | 419 | 67.9 | 0 |
| p5_v10_s10 | dh_lawn_ptos | 100 | 4.0 % | 8.20 | 72 % | 2.13 | 0.000 | 45.5 | 0.89 | 418 | 68.2 | 0 |
| p5_v10_s10 | dh_lawn_ptos_hold9 | 100 | 19.0 % | 4.36 | 100 % | 1.06 | 0.000 | 71.1 | 0.86 | 432 | 37.8 | 0 |
| p5_v10_s10 | dh_spiralcs | 100 | 11.0 % | 6.83 | 81 % | 1.48 | 0.000 | 54.6 | 0.91 | 449 | 47.7 | 0 |
| p5_v10_s10 | prod_baseline | 100 | 12.0 % | 10.10 | 53 % | 2.21 | 0.000 | 32.8 | 1.02 | 449 | 61.3 | 0 |
| p5_v10_s20 | dh_greedy | 100 | 4.0 % | 9.43 | 64 % | 3.62 | 0.000 | 37.3 | 0.97 | 419 | 85.0 | 0 |
| p5_v10_s20 | dh_lawn | 100 | 4.0 % | 10.26 | 55 % | 2.70 | 0.000 | 31.7 | 0.89 | 411 | 82.0 | 0 |
| p5_v10_s20 | dh_lawn_ptos | 100 | 4.0 % | 10.12 | 55 % | 2.46 | 0.000 | 32.6 | 0.89 | 411 | 82.2 | 0 |
| p5_v10_s20 | dh_lawn_ptos_hold9 | 100 | 10.0 % | 8.52 | 67 % | 2.00 | 0.000 | 43.4 | 0.89 | 417 | 69.2 | 0 |
| p5_v10_s20 | dh_spiralcs | 100 | 9.0 % | 13.19 | 17 % | 2.86 | 0.000 | 12.1 | 0.99 | 449 | 100.4 | 0 |
| p5_v10_s20 | prod_baseline | 100 | 12.0 % | 11.78 | 31 % | 2.56 | 0.000 | 21.6 | 1.01 | 449 | 74.6 | 0 |
| p5_v5_j10 | dh_greedy | 100 | 8.0 % | 6.79 | 93 % | 2.10 | 0.000 | 55.0 | 8.78 | 432 | 40.8 | 1 |
| p5_v5_j10 | dh_lawn | 100 | 8.0 % | 7.99 | 98 % | 2.35 | 0.000 | 46.9 | 8.77 | 394 | 41.2 | 0 |
| p5_v5_j10 | dh_lawn_ptos | 100 | 8.0 % | 7.75 | 98 % | 2.10 | 0.000 | 48.5 | 8.87 | 394 | 41.5 | 0 |
| p5_v5_j10 | dh_lawn_ptos_hold9 | 100 | 17.0 % | 7.19 | 98 % | 1.53 | 0.000 | 52.3 | 8.89 | 398 | 39.1 | 0 |
| p5_v5_j10 | dh_spiralcs | 100 | 8.0 % | 8.24 | 83 % | 1.77 | 0.000 | 45.3 | 8.71 | 449 | 36.3 | 0 |
| p5_v5_j10 | prod_baseline | 100 | 0.0 % | 14.97 | 1 % | 7.83 | 0.000 | 0.0 | 31.69 | 401 | 64.5 | 0 |
| p5_v5_p10 | dh_greedy | 100 | 16.0 % | 6.23 | 93 % | 1.64 | 0.190 | 57.6 | 5.89 | 432 | 42.6 | 0 |
| p5_v5_p10 | dh_lawn | 100 | 16.0 % | 6.78 | 98 % | 1.19 | 0.120 | 54.4 | 5.57 | 399 | 40.3 | 0 |
| p5_v5_p10 | dh_lawn_ptos | 100 | 19.0 % | 6.51 | 98 % | 0.91 | 0.120 | 56.2 | 5.61 | 399 | 40.7 | 0 |
| p5_v5_p10 | dh_lawn_ptos_hold9 | 100 | 20.0 % | 6.39 | 99 % | 0.87 | 0.120 | 57.0 | 5.59 | 400 | 40.0 | 0 |
| p5_v5_p10 | dh_spiralcs | 100 | 10.0 % | 7.41 | 88 % | 1.34 | 0.110 | 50.3 | 5.87 | 449 | 36.4 | 0 |
| p5_v5_p10 | prod_baseline | 100 | 10.0 % | 9.89 | 56 % | 1.16 | 0.070 | 33.9 | 5.76 | 411 | 52.3 | 0 |
| p5_v5_s0 | dh_greedy | 100 | 20.0 % | 5.53 | 97 % | 1.19 | 0.000 | 63.3 | 0.89 | 433 | 31.3 | 0 |
| p5_v5_s0 | dh_lawn | 100 | 20.0 % | 6.76 | 98 % | 1.09 | 0.000 | 55.2 | 0.94 | 399 | 32.6 | 0 |
| p5_v5_s0 | dh_lawn_ptos | 100 | 22.0 % | 6.46 | 98 % | 0.79 | 0.000 | 57.1 | 0.92 | 398 | 32.8 | 0 |
| p5_v5_s0 | dh_lawn_ptos_hold9 | 100 | 22.0 % | 6.49 | 98 % | 0.81 | 0.000 | 57.0 | 0.93 | 397 | 32.6 | 0 |
| p5_v5_s0 | dh_spiralcs | 100 | 10.0 % | 7.68 | 90 % | 1.18 | 0.000 | 49.0 | 1.19 | 449 | 30.5 | 0 |
| p5_v5_s0 | prod_baseline | 100 | 12.0 % | 9.90 | 57 % | 1.22 | 0.000 | 34.1 | 0.99 | 411 | 47.6 | 0 |
| p5_v5_s10 | dh_greedy | 100 | 17.0 % | 5.66 | 97 % | 1.32 | 0.000 | 62.5 | 0.96 | 433 | 31.9 | 0 |
| p5_v5_s10 | dh_lawn | 100 | 17.0 % | 7.02 | 98 % | 1.36 | 0.000 | 53.4 | 0.96 | 396 | 33.6 | 0 |
| p5_v5_s10 | dh_lawn_ptos | 100 | 19.0 % | 6.73 | 98 % | 1.06 | 0.000 | 55.4 | 0.93 | 395 | 33.9 | 0 |
| p5_v5_s10 | dh_lawn_ptos_hold9 | 100 | 22.0 % | 6.49 | 98 % | 0.82 | 0.000 | 56.9 | 0.92 | 397 | 32.6 | 0 |
| p5_v5_s10 | dh_spiralcs | 100 | 9.0 % | 7.68 | 90 % | 1.18 | 0.000 | 49.0 | 1.18 | 449 | 30.5 | 0 |
| p5_v5_s10 | prod_baseline | 100 | 12.0 % | 9.96 | 55 % | 1.22 | 0.000 | 33.7 | 0.99 | 411 | 48.0 | 0 |
| p5_v5_s20 | dh_greedy | 100 | 0.0 % | 9.68 | 75 % | 3.85 | 0.000 | 35.6 | 1.15 | 422 | 50.9 | 0 |
| p5_v5_s20 | dh_lawn | 100 | 0.0 % | 9.05 | 84 % | 2.40 | 0.000 | 39.9 | 1.07 | 378 | 42.2 | 0 |
| p5_v5_s20 | dh_lawn_ptos | 100 | 1.0 % | 8.87 | 85 % | 2.24 | 0.000 | 41.1 | 1.06 | 378 | 42.3 | 0 |
| p5_v5_s20 | dh_lawn_ptos_hold9 | 100 | 11.0 % | 7.20 | 98 % | 1.54 | 0.000 | 52.2 | 0.95 | 393 | 35.1 | 0 |
| p5_v5_s20 | dh_spiralcs | 100 | 10.0 % | 8.51 | 78 % | 1.25 | 0.000 | 43.4 | 1.21 | 449 | 34.0 | 0 |
| p5_v5_s20 | prod_baseline | 100 | 12.0 % | 11.19 | 43 % | 2.71 | 0.000 | 25.5 | 1.15 | 401 | 54.3 | 0 |

## 2. Promotion rule (candidates vs `dh_lawn`)

### `dh_lawn_ptos`

| criterion | scope | Δ (arm − control) [95 % CI] | threshold | met |
|---|---|---|---|---|
| 1a Δ P(acq ≤ 2 s) | pooled 6 core strata | 0.018 [0.005, 0.037] (n 600) | CI lower > 0 | yes |
| 1b Δ mean vis→lock s (both acquired) | pooled 6 core strata | -0.303 [-0.314, -0.292] (n 507) | CI upper < 0 | yes |
| 2a Δ (false + wrong) / run | p5_v10_s0 | 0.000 [0.000, 0.000] (n 100) | CI upper ≤ 0.02 | yes |
| 2b Δ truth-verified retention pp | p5_v10_s0 | 2.55 [2.42, 2.68] (n 100) | CI lower ≥ −1.0 | yes |
| 2c Δ mean tracking err px (both locked) | p5_v10_s0 | -0.012 [-0.018, -0.006] (n 100) | CI upper ≤ 0.5 | yes |
| 2a Δ (false + wrong) / run | p5_v10_s10 | 0.000 [0.000, 0.000] (n 100) | CI upper ≤ 0.02 | yes |
| 2b Δ truth-verified retention pp | p5_v10_s10 | 1.65 [1.40, 1.90] (n 100) | CI lower ≥ −1.0 | yes |
| 2c Δ mean tracking err px (both locked) | p5_v10_s10 | -0.008 [-0.022, 0.008] (n 72) | CI upper ≤ 0.5 | yes |
| 2a Δ (false + wrong) / run | p5_v10_s20 | 0.000 [0.000, 0.000] (n 100) | CI upper ≤ 0.02 | yes |
| 2b Δ truth-verified retention pp | p5_v10_s20 | 0.90 [0.67, 1.14] (n 100) | CI lower ≥ −1.0 | yes |
| 2c Δ mean tracking err px (both locked) | p5_v10_s20 | -0.001 [-0.006, 0.004] (n 55) | CI upper ≤ 0.5 | yes |
| 2a Δ (false + wrong) / run | p5_v5_j10 | 0.000 [0.000, 0.000] (n 100) | CI upper ≤ 0.02 | yes |
| 2b Δ truth-verified retention pp | p5_v5_j10 | 1.61 [0.96, 2.29] (n 100) | CI lower ≥ −1.0 | yes |
| 2c Δ mean tracking err px (both locked) | p5_v5_j10 | 0.102 [0.048, 0.165] (n 98) | CI upper ≤ 0.5 | yes |
| 2a Δ (false + wrong) / run | p5_v5_p10 | 0.000 [0.000, 0.000] (n 100) | CI upper ≤ 0.02 | yes |
| 2b Δ truth-verified retention pp | p5_v5_p10 | 1.85 [1.75, 1.97] (n 100) | CI lower ≥ −1.0 | yes |
| 2c Δ mean tracking err px (both locked) | p5_v5_p10 | 0.033 [-0.014, 0.079] (n 98) | CI upper ≤ 0.5 | yes |
| 2a Δ (false + wrong) / run | p5_v5_s0 | 0.000 [0.000, 0.000] (n 100) | CI upper ≤ 0.02 | yes |
| 2b Δ truth-verified retention pp | p5_v5_s0 | 1.97 [1.87, 2.06] (n 100) | CI lower ≥ −1.0 | yes |
| 2c Δ mean tracking err px (both locked) | p5_v5_s0 | -0.028 [-0.040, -0.017] (n 98) | CI upper ≤ 0.5 | yes |
| 2a Δ (false + wrong) / run | p5_v5_s10 | 0.000 [0.000, 0.000] (n 100) | CI upper ≤ 0.02 | yes |
| 2b Δ truth-verified retention pp | p5_v5_s10 | 1.96 [1.88, 2.04] (n 100) | CI lower ≥ −1.0 | yes |
| 2c Δ mean tracking err px (both locked) | p5_v5_s10 | -0.029 [-0.040, -0.020] (n 98) | CI upper ≤ 0.5 | yes |
| 2a Δ (false + wrong) / run | p5_v5_s20 | 0.000 [0.000, 0.000] (n 100) | CI upper ≤ 0.02 | yes |
| 2b Δ truth-verified retention pp | p5_v5_s20 | 1.20 [1.06, 1.34] (n 100) | CI lower ≥ −1.0 | yes |
| 2c Δ mean tracking err px (both locked) | p5_v5_s20 | -0.049 [-0.108, -0.016] (n 84) | CI upper ≤ 0.5 | yes |
| 3 envelope contradictions | all | arm 0, control 0 | none new | yes |

**dh_lawn_ptos: QUALIFIES** (criterion 1 met, 2 met, 3 met).

### `dh_lawn_ptos_hold9`

| criterion | scope | Δ (arm − control) [95 % CI] | threshold | met |
|---|---|---|---|---|
| 1a Δ P(acq ≤ 2 s) | pooled 6 core strata | 0.085 [0.040, 0.137] (n 600) | CI lower > 0 | yes |
| 1b Δ mean vis→lock s (both acquired) | pooled 6 core strata | -0.733 [-0.988, -0.529] (n 507) | CI upper < 0 | yes |
| 2a Δ (false + wrong) / run | p5_v10_s0 | 0.000 [0.000, 0.000] (n 100) | CI upper ≤ 0.02 | yes |
| 2b Δ truth-verified retention pp | p5_v10_s0 | 4.63 [2.95, 6.75] (n 100) | CI lower ≥ −1.0 | yes |
| 2c Δ mean tracking err px (both locked) | p5_v10_s0 | -0.018 [-0.028, -0.008] (n 100) | CI upper ≤ 0.5 | yes |
| 2a Δ (false + wrong) / run | p5_v10_s10 | 0.000 [0.000, 0.000] (n 100) | CI upper ≤ 0.02 | yes |
| 2b Δ truth-verified retention pp | p5_v10_s10 | 27.29 [19.16, 35.97] (n 100) | CI lower ≥ −1.0 | yes |
| 2c Δ mean tracking err px (both locked) | p5_v10_s10 | -0.034 [-0.068, -0.005] (n 72) | CI upper ≤ 0.5 | yes |
| 2a Δ (false + wrong) / run | p5_v10_s20 | 0.000 [0.000, 0.000] (n 100) | CI upper ≤ 0.02 | yes |
| 2b Δ truth-verified retention pp | p5_v10_s20 | 11.66 [5.79, 18.81] (n 100) | CI lower ≥ −1.0 | yes |
| 2c Δ mean tracking err px (both locked) | p5_v10_s20 | -0.024 [-0.045, -0.005] (n 55) | CI upper ≤ 0.5 | yes |
| 2a Δ (false + wrong) / run | p5_v5_j10 | 0.000 [0.000, 0.000] (n 100) | CI upper ≤ 0.02 | yes |
| 2b Δ truth-verified retention pp | p5_v5_j10 | 5.37 [1.96, 9.55] (n 100) | CI lower ≥ −1.0 | yes |
| 2c Δ mean tracking err px (both locked) | p5_v5_j10 | 0.119 [0.043, 0.210] (n 98) | CI upper ≤ 0.5 | yes |
| 2a Δ (false + wrong) / run | p5_v5_p10 | 0.000 [0.000, 0.000] (n 100) | CI upper ≤ 0.02 | yes |
| 2b Δ truth-verified retention pp | p5_v5_p10 | 2.64 [1.71, 3.91] (n 100) | CI lower ≥ −1.0 | yes |
| 2c Δ mean tracking err px (both locked) | p5_v5_p10 | 0.018 [-0.022, 0.057] (n 98) | CI upper ≤ 0.5 | yes |
| 2a Δ (false + wrong) / run | p5_v5_s0 | 0.000 [0.000, 0.000] (n 100) | CI upper ≤ 0.02 | yes |
| 2b Δ truth-verified retention pp | p5_v5_s0 | 1.81 [1.70, 1.91] (n 100) | CI lower ≥ −1.0 | yes |
| 2c Δ mean tracking err px (both locked) | p5_v5_s0 | -0.017 [-0.025, -0.009] (n 98) | CI upper ≤ 0.5 | yes |
| 2a Δ (false + wrong) / run | p5_v5_s10 | 0.000 [0.000, 0.000] (n 100) | CI upper ≤ 0.02 | yes |
| 2b Δ truth-verified retention pp | p5_v5_s10 | 3.52 [1.73, 5.80] (n 100) | CI lower ≥ −1.0 | yes |
| 2c Δ mean tracking err px (both locked) | p5_v5_s10 | -0.035 [-0.060, -0.017] (n 98) | CI upper ≤ 0.5 | yes |
| 2a Δ (false + wrong) / run | p5_v5_s20 | 0.000 [0.000, 0.000] (n 100) | CI upper ≤ 0.02 | yes |
| 2b Δ truth-verified retention pp | p5_v5_s20 | 12.32 [7.36, 18.25] (n 100) | CI lower ≥ −1.0 | yes |
| 2c Δ mean tracking err px (both locked) | p5_v5_s20 | -0.114 [-0.259, -0.028] (n 84) | CI upper ≤ 0.5 | yes |
| 3 envelope contradictions | all | arm 0, control 0 | none new | yes |

**dh_lawn_ptos_hold9: QUALIFIES** (criterion 1 met, 2 met, 3 met).

## 3. Decision

**PROMOTED: `dh_lawn_ptos_hold9`** (both qualified; pre-registered tie-break: larger pooled Δ P(acq ≤ 2 s)).

## 4. Production path (`prod_baseline`), reported only (the rule does not change it)

| comparison | scope | Δ P(acq ≤ 2 s) | Δ RMST s | Δ P(acq ≤ 15 s) | Δ (false + wrong) / run | Δ retention pp |
|---|---|---|---|---|---|---|
| dh_lawn − prod_baseline | pooled 6 core | -0.025 [-0.123, 0.068] (n 600) | -2.565 [-4.175, -0.909] (n 600) | 0.332 [0.195, 0.467] (n 600) | 0.000 [0.000, 0.000] (n 600) | 17.17 [6.12, 27.94] (n 600) |
| dh_lawn − prod_baseline | p5_v5_j10 | 0.080 [0.020, 0.160] (n 100) | -6.978 [-8.074, -5.907] (n 100) | 0.970 [0.930, 1.000] (n 100) | 0.000 [0.000, 0.000] (n 100) | 46.93 [39.72, 54.28] (n 100) |
| dh_lawn − prod_baseline | p5_v5_p10 | 0.060 [-0.040, 0.160] (n 100) | -3.104 [-4.359, -1.816] (n 100) | 0.420 [0.320, 0.520] (n 100) | 0.050 [-0.010, 0.120] (n 100) | 20.50 [12.01, 28.74] (n 100) |
| dh_lawn_ptos − prod_baseline | pooled 6 core | -0.007 [-0.112, 0.093] (n 600) | -2.821 [-4.450, -1.157] (n 600) | 0.333 [0.200, 0.467] (n 600) | 0.000 [0.000, 0.000] (n 600) | 18.88 [7.76, 29.76] (n 600) |
| dh_lawn_ptos − prod_baseline | p5_v5_j10 | 0.080 [0.020, 0.160] (n 100) | -7.220 [-8.312, -6.153] (n 100) | 0.970 [0.930, 1.000] (n 100) | 0.000 [0.000, 0.000] (n 100) | 48.54 [41.42, 55.90] (n 100) |
| dh_lawn_ptos − prod_baseline | p5_v5_p10 | 0.090 [-0.020, 0.200] (n 100) | -3.381 [-4.621, -2.112] (n 100) | 0.420 [0.310, 0.530] (n 100) | 0.050 [-0.010, 0.120] (n 100) | 22.36 [14.01, 30.50] (n 100) |
| dh_lawn_ptos_hold9 − prod_baseline | pooled 6 core | 0.060 [-0.042, 0.157] (n 600) | -4.092 [-5.402, -2.724] (n 600) | 0.422 [0.308, 0.537] (n 600) | 0.000 [0.000, 0.000] (n 600) | 27.38 [18.23, 36.12] (n 600) |
| dh_lawn_ptos_hold9 − prod_baseline | p5_v5_j10 | 0.170 [0.080, 0.280] (n 100) | -7.783 [-8.939, -6.650] (n 100) | 0.970 [0.930, 1.000] (n 100) | 0.000 [0.000, 0.000] (n 100) | 52.29 [44.69, 60.05] (n 100) |
| dh_lawn_ptos_hold9 − prod_baseline | p5_v5_p10 | 0.100 [-0.010, 0.210] (n 100) | -3.498 [-4.728, -2.257] (n 100) | 0.430 [0.320, 0.540] (n 100) | 0.050 [-0.010, 0.120] (n 100) | 23.14 [14.97, 31.24] (n 100) |

## 5. Envelope contradictions (all arms): 1

- `p5_v5_j10/figure8/j10` dh_greedy seed 110000

```json
{"promoted":"dh_lawn_ptos_hold9","result":{"dh_lawn_ptos":{"qualifies":true,"c1":true,"c2":true,"c3":true,"dP2":0.018333333333333333},"dh_lawn_ptos_hold9":{"qualifies":true,"c1":true,"c2":true,"c3":true,"dP2":0.085}}}
```

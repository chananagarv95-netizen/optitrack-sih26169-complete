# Phase 4D Phase 5 — operating-point study of the commanded search speed (entry 4D-1; SIMULATED)

## p5_a10_s0

| arm | runs | P(acq ≤ 2 s) | RMST(15 s) | P(acq ≤ 15 s) | median first-visible s | median vis→lock s | per-frame detection (SCANNING, visible) | detector load (accepted SCANNING frames / run) | pile-up / run | smear median / p95 px | false-lock ev. | wrong-target ev. | PS-17 pass | PS-18 pass | ≤ 1 s reacq. | median early-lock max err px | median track RMS px | hold frames / run |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| lawn_v3 | 100 | 13.0 % | 8.54 | 85 % | 5.10 | 1.13 | 98.9 % | 1.9 | 1.8 | 10.2 / 10.2 | 0 | 0 | 85 % | 85 % | — | 7.3 | 1.26 | 0.0 |
| lawn_v4 | 100 | 22.0 % | 7.39 | 97 % | 4.73 | 1.13 | 95.5 % | 2.1 | 1.9 | 13.5 / 13.8 | 0 | 0 | 97 % | 97 % | — | 7.3 | 1.28 | 0.0 |
| lawn_v5 | 100 | 28.0 % | 6.40 | 100 % | 2.87 | 1.10 | 98.5 % | 2.1 | 1.9 | 17.2 / 17.2 | 0 | 0 | 100 % | 100 % | — | 7.3 | 1.24 | 0.0 |
| lawn_v6 | 100 | 27.0 % | 5.66 | 100 % | 2.23 | 1.07 | 99.5 % | 2.1 | 1.9 | 21.1 / 21.5 | 0 | 0 | 100 % | 100 % | — | 7.3 | 1.22 | 0.0 |
| lawn_v7 | 100 | 25.0 % | 5.10 | 100 % | 2.17 | 1.07 | 97.6 % | 2.3 | 2.0 | 23.2 / 23.9 | 0 | 0 | 100 % | 100 % | — | 7.2 | 1.20 | 0.0 |
| lawn_v8 | 100 | 24.0 % | 4.57 | 100 % | 1.70 | 1.07 | 93.2 % | 2.3 | 2.0 | 29.9 / 30.1 | 0 | 0 | 100 % | 100 % | — | 7.4 | 1.17 | 0.0 |
| lawn_v9 | 100 | 14.0 % | 4.68 | 100 % | 1.73 | 1.07 | 74.2 % | 2.5 | 2.1 | 31.9 / 32.0 | 0 | 0 | 100 % | 100 % | — | 7.3 | 1.17 | 0.0 |
| lawn_v10 | 100 | 14.0 % | 4.44 | 100 % | 1.73 | 1.10 | 71.6 % | 2.4 | 2.0 | 32.4 / 32.5 | 0 | 0 | 100 % | 100 % | — | 7.3 | 1.17 | 0.0 |

| speed °/s | Δ RMST vs best (s) [seed-clustered 95 % CI] | Δ P(≤ 2 s) best − this [CI] |
|---|---|---|
| 3 | 4.101 [3.016, 5.169] | 0.150 [0.040, 0.270] |
| 4 | 2.953 [2.063, 3.790] | 0.060 [0.000, 0.140] |
| 5 | 1.967 [1.229, 2.650] | **best** |
| 6 | 1.228 [0.662, 1.758] | 0.010 [0.000, 0.030] |
| 7 | 0.659 [0.219, 1.050] | 0.030 [0.000, 0.080] |
| 8 | 0.130 [-0.170, 0.395] | 0.040 [0.000, 0.100] |
| 9 | 0.244 [0.182, 0.319] | 0.140 [0.060, 0.240] |
| 10 | **best** | 0.140 [0.060, 0.240] |

**RMST-optimal speed:** 10 °/s. **Optimum region (RMST, CI contains 0):** {8, 10} °/s. **Interior optimum:** NO (tested 3–10 °/s). **P(≤ 2 s) best:** 5 °/s, region {4, 5, 6, 7, 8}.

## p5_a10_s10

| arm | runs | P(acq ≤ 2 s) | RMST(15 s) | P(acq ≤ 15 s) | median first-visible s | median vis→lock s | per-frame detection (SCANNING, visible) | detector load (accepted SCANNING frames / run) | pile-up / run | smear median / p95 px | false-lock ev. | wrong-target ev. | PS-17 pass | PS-18 pass | ≤ 1 s reacq. | median early-lock max err px | median track RMS px | hold frames / run |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| lawn_v3 | 100 | 13.0 % | 8.54 | 84 % | 5.10 | 1.13 | 97.9 % | 1.9 | 1.9 | 10.2 / 10.2 | 0 | 0 | 84 % | 84 % | — | 7.2 | 1.26 | 0.0 |
| lawn_v4 | 100 | 22.0 % | 7.39 | 97 % | 4.73 | 1.13 | 94.8 % | 2.1 | 2.0 | 13.5 / 13.8 | 0 | 0 | 97 % | 97 % | — | 7.3 | 1.31 | 0.0 |
| lawn_v5 | 100 | 20.0 % | 6.61 | 100 % | 2.87 | 1.10 | 84.3 % | 2.2 | 2.1 | 17.1 / 17.2 | 0 | 0 | 100 % | 100 % | — | 7.3 | 1.25 | 0.0 |
| lawn_v6 | 100 | 13.0 % | 6.35 | 100 % | 2.23 | 1.13 | 58.1 % | 2.3 | 2.1 | 20.4 / 21.5 | 0 | 0 | 100 % | 100 % | — | 7.2 | 1.25 | 0.0 |
| lawn_v7 | 100 | 13.0 % | 5.60 | 100 % | 2.17 | 1.10 | 62.2 % | 2.4 | 2.3 | 23.2 / 23.9 | 0 | 0 | 100 % | 100 % | — | 7.2 | 1.18 | 0.0 |
| lawn_v8 | 100 | 8.0 % | 5.69 | 100 % | 1.70 | 1.13 | 75.5 % | 4.3 | 4.1 | 28.7 / 30.2 | 0 | 0 | 100 % | 100 % | — | 7.3 | 1.19 | 0.0 |
| lawn_v9 | 100 | 8.0 % | 8.10 | 73 % | 1.73 | 1.20 | 85.0 % | 11.3 | 11.1 | 31.0 / 32.5 | 0 | 0 | 73 % | 73 % | — | 7.2 | 1.20 | 0.0 |
| lawn_v10 | 100 | 8.0 % | 8.34 | 67 % | 1.73 | 1.13 | 82.6 % | 11.8 | 11.6 | 31.9 / 32.5 | 0 | 0 | 67 % | 67 % | — | 7.2 | 1.17 | 0.0 |

| speed °/s | Δ RMST vs best (s) [seed-clustered 95 % CI] | Δ P(≤ 2 s) best − this [CI] |
|---|---|---|
| 3 | 2.942 [1.929, 3.907] | 0.090 [0.000, 0.190] |
| 4 | 1.794 [0.967, 2.550] | **best** |
| 5 | 1.016 [0.420, 1.556] | 0.020 [-0.040, 0.080] |
| 6 | 0.752 [0.591, 0.913] | 0.090 [-0.030, 0.210] |
| 7 | **best** | 0.090 [-0.030, 0.210] |
| 8 | 0.092 [-0.553, 0.918] | 0.140 [0.020, 0.260] |
| 9 | 2.501 [1.245, 3.827] | 0.140 [0.020, 0.260] |
| 10 | 2.747 [1.370, 4.187] | 0.140 [0.020, 0.260] |

**RMST-optimal speed:** 7 °/s. **Optimum region (RMST, CI contains 0):** {7, 8} °/s. **Interior optimum:** YES (tested 3–10 °/s). **P(≤ 2 s) best:** 4 °/s, region {3, 4, 5, 6, 7}.

## p5_a10_s20

| arm | runs | P(acq ≤ 2 s) | RMST(15 s) | P(acq ≤ 15 s) | median first-visible s | median vis→lock s | per-frame detection (SCANNING, visible) | detector load (accepted SCANNING frames / run) | pile-up / run | smear median / p95 px | false-lock ev. | wrong-target ev. | PS-17 pass | PS-18 pass | ≤ 1 s reacq. | median early-lock max err px | median track RMS px | hold frames / run |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| lawn_v3 | 100 | 3.0 % | 9.70 | 80 % | 5.10 | 1.17 | 57.1 % | 2.2 | 2.2 | 10.2 / 10.2 | 0 | 0 | 80 % | 80 % | — | 7.2 | 1.35 | 0.0 |
| lawn_v4 | 100 | 0.0 % | 8.73 | 96 % | 4.73 | 1.17 | 56.0 % | 3.1 | 3.1 | 13.5 / 13.8 | 0 | 0 | 96 % | 96 % | — | 7.4 | 1.44 | 0.0 |
| lawn_v5 | 100 | 4.0 % | 9.65 | 75 % | 2.87 | 1.50 | 87.3 % | 16.0 | 16.0 | 16.6 / 17.6 | 0 | 0 | 75 % | 75 % | — | 7.4 | 1.35 | 0.0 |
| lawn_v6 | 100 | 3.0 % | 10.66 | 56 % | 2.23 | 1.30 | 73.6 % | 16.8 | 16.8 | 19.7 / 22.2 | 0 | 0 | 56 % | 56 % | — | 7.2 | 1.25 | 0.0 |
| lawn_v7 | 100 | 7.0 % | 10.88 | 53 % | 2.17 | 1.47 | 10.4 % | 2.5 | 2.5 | 22.9 / 26.4 | 0 | 0 | 53 % | 53 % | — | 7.1 | 1.27 | 0.0 |
| lawn_v8 | 100 | 0.0 % | 10.71 | 55 % | 1.70 | 4.03 | 7.2 % | 1.6 | 1.6 | 26.1 / 30.5 | 0 | 0 | 55 % | 55 % | — | 7.1 | 1.30 | 0.0 |
| lawn_v9 | 100 | 8.0 % | 9.74 | 59 % | 1.73 | 3.37 | 9.4 % | 1.8 | 1.8 | 30.0 / 32.6 | 0 | 0 | 59 % | 59 % | — | 7.2 | 1.19 | 0.0 |
| lawn_v10 | 100 | 8.0 % | 8.39 | 67 % | 1.73 | 1.17 | 11.1 % | 1.6 | 1.6 | 31.6 / 32.5 | 0 | 0 | 67 % | 67 % | — | 7.2 | 1.17 | 0.0 |

| speed °/s | Δ RMST vs best (s) [seed-clustered 95 % CI] | Δ P(≤ 2 s) best − this [CI] |
|---|---|---|
| 3 | 1.308 [-0.404, 2.969] | 0.050 [-0.030, 0.140] |
| 4 | 0.344 [-1.269, 1.895] | 0.080 [0.020, 0.160] |
| 5 | 1.265 [0.142, 2.338] | 0.040 [0.000, 0.100] |
| 6 | 2.270 [1.588, 3.031] | 0.050 [0.000, 0.120] |
| 7 | 2.492 [1.721, 3.312] | 0.010 [0.000, 0.030] |
| 8 | 2.320 [1.511, 3.248] | 0.080 [0.020, 0.160] |
| 9 | 1.355 [0.828, 1.961] | **best** |
| 10 | **best** | 0.000 [0.000, 0.000] |

**RMST-optimal speed:** 10 °/s. **Optimum region (RMST, CI contains 0):** {3, 4, 10} °/s. **Interior optimum:** NO (tested 3–10 °/s). **P(≤ 2 s) best:** 9 °/s, region {3, 5, 6, 7, 9, 10}.

## p5_a5_s0

| arm | runs | P(acq ≤ 2 s) | RMST(15 s) | P(acq ≤ 15 s) | median first-visible s | median vis→lock s | per-frame detection (SCANNING, visible) | detector load (accepted SCANNING frames / run) | pile-up / run | smear median / p95 px | false-lock ev. | wrong-target ev. | PS-17 pass | PS-18 pass | ≤ 1 s reacq. | median early-lock max err px | median track RMS px | hold frames / run |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| lawn_v2 | 100 | 11.0 % | 9.83 | 52 % | 1.67 | 1.13 | 93.6 % | 1.2 | 1.2 | 8.9 / 8.9 | 0 | 0 | 52 % | 52 % | — | 7.2 | 1.14 | 0.0 |
| lawn_v3 | 100 | 13.0 % | 8.54 | 84 % | 5.10 | 1.13 | 98.9 % | 1.9 | 1.8 | 10.2 / 10.2 | 0 | 0 | 84 % | 84 % | — | 7.2 | 1.23 | 0.0 |
| lawn_v4 | 100 | 22.0 % | 7.39 | 97 % | 4.73 | 1.13 | 95.5 % | 2.1 | 1.9 | 13.7 / 13.8 | 0 | 0 | 97 % | 97 % | — | 7.2 | 1.30 | 0.0 |
| lawn_v5 | 100 | 26.0 % | 6.18 | 100 % | 3.60 | 1.10 | 98.0 % | 2.2 | 2.0 | 16.6 / 16.6 | 0 | 0 | 100 % | 100 % | — | 7.2 | 1.24 | 0.0 |

| speed °/s | Δ RMST vs best (s) [seed-clustered 95 % CI] | Δ P(≤ 2 s) best − this [CI] |
|---|---|---|
| 2 | 3.656 [2.808, 4.472] | 0.150 [0.020, 0.280] |
| 3 | 2.368 [1.723, 2.994] | 0.130 [0.030, 0.240] |
| 4 | 1.219 [0.817, 1.582] | 0.040 [-0.040, 0.120] |
| 5 | **best** | **best** |

**RMST-optimal speed:** 5 °/s. **Optimum region (RMST, CI contains 0):** {5} °/s. **Interior optimum:** NO (tested 2–5 °/s). **P(≤ 2 s) best:** 5 °/s, region {4, 5}.

## p5_a5_s10

| arm | runs | P(acq ≤ 2 s) | RMST(15 s) | P(acq ≤ 15 s) | median first-visible s | median vis→lock s | per-frame detection (SCANNING, visible) | detector load (accepted SCANNING frames / run) | pile-up / run | smear median / p95 px | false-lock ev. | wrong-target ev. | PS-17 pass | PS-18 pass | ≤ 1 s reacq. | median early-lock max err px | median track RMS px | hold frames / run |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| lawn_v2 | 100 | 11.0 % | 9.83 | 52 % | 1.67 | 1.13 | 92.9 % | 1.2 | 1.2 | 8.9 / 8.9 | 0 | 0 | 52 % | 52 % | — | 7.3 | 1.15 | 0.0 |
| lawn_v3 | 100 | 13.0 % | 8.54 | 84 % | 5.10 | 1.13 | 97.9 % | 1.9 | 1.9 | 10.2 / 10.2 | 0 | 0 | 84 % | 84 % | — | 7.2 | 1.24 | 0.0 |
| lawn_v4 | 100 | 21.0 % | 7.40 | 97 % | 4.73 | 1.13 | 94.8 % | 2.1 | 2.0 | 13.7 / 13.8 | 0 | 0 | 97 % | 97 % | — | 7.4 | 1.30 | 0.0 |
| lawn_v5 | 100 | 23.0 % | 6.19 | 100 % | 3.60 | 1.10 | 88.8 % | 2.2 | 2.1 | 16.6 / 16.6 | 0 | 0 | 100 % | 100 % | — | 7.2 | 1.23 | 0.0 |

| speed °/s | Δ RMST vs best (s) [seed-clustered 95 % CI] | Δ P(≤ 2 s) best − this [CI] |
|---|---|---|
| 2 | 3.639 [2.788, 4.426] | 0.120 [0.000, 0.240] |
| 3 | 2.352 [1.695, 2.972] | 0.100 [0.010, 0.190] |
| 4 | 1.204 [0.799, 1.576] | 0.020 [-0.030, 0.080] |
| 5 | **best** | **best** |

**RMST-optimal speed:** 5 °/s. **Optimum region (RMST, CI contains 0):** {5} °/s. **Interior optimum:** NO (tested 2–5 °/s). **P(≤ 2 s) best:** 5 °/s, region {2, 4, 5}.

## p5_a5_s20

| arm | runs | P(acq ≤ 2 s) | RMST(15 s) | P(acq ≤ 15 s) | median first-visible s | median vis→lock s | per-frame detection (SCANNING, visible) | detector load (accepted SCANNING frames / run) | pile-up / run | smear median / p95 px | false-lock ev. | wrong-target ev. | PS-17 pass | PS-18 pass | ≤ 1 s reacq. | median early-lock max err px | median track RMS px | hold frames / run |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| lawn_v2 | 100 | 10.0 % | 9.97 | 51 % | 1.67 | 1.13 | 87.2 % | 1.2 | 1.2 | 8.9 / 8.9 | 0 | 0 | 51 % | 51 % | — | 6.9 | 1.15 | 0.0 |
| lawn_v3 | 100 | 3.0 % | 9.70 | 80 % | 5.10 | 1.17 | 57.1 % | 2.2 | 2.2 | 10.2 / 10.2 | 0 | 0 | 80 % | 80 % | — | 7.1 | 1.37 | 0.0 |
| lawn_v4 | 100 | 0.0 % | 8.53 | 97 % | 4.73 | 1.17 | 53.9 % | 2.8 | 2.8 | 13.7 / 13.8 | 0 | 0 | 97 % | 97 % | — | 7.4 | 1.43 | 0.0 |
| lawn_v5 | 100 | 3.0 % | 9.28 | 79 % | 3.60 | 1.40 | 88.0 % | 15.1 | 15.0 | 16.5 / 17.0 | 0 | 0 | 79 % | 79 % | — | 7.2 | 1.32 | 0.0 |

| speed °/s | Δ RMST vs best (s) [seed-clustered 95 % CI] | Δ P(≤ 2 s) best − this [CI] |
|---|---|---|
| 2 | 1.436 [0.271, 2.537] | **best** |
| 3 | 1.166 [0.624, 1.679] | 0.070 [0.010, 0.140] |
| 4 | **best** | 0.100 [0.030, 0.180] |
| 5 | 0.750 [-0.123, 1.726] | 0.070 [-0.020, 0.160] |

**RMST-optimal speed:** 4 °/s. **Optimum region (RMST, CI contains 0):** {4, 5} °/s. **Interior optimum:** NO (tested 2–5 °/s). **P(≤ 2 s) best:** 2 °/s, region {2, 5}.

## Hypothesis "optimum 5.5 ± 1.5 °/s" (σ 20 DN, 10 °/s actuator)

Measured optimum region {3, 4, 10} °/s → **NOT SUPPORTED** (pre-registered: the region lies within [4, 7] and contains a speed in it).

```json
{"p5_a10_s0":{"best":10,"region":[8,10],"regionP":[4,5,6,7,8],"interior":false},"p5_a10_s10":{"best":7,"region":[7,8],"regionP":[3,4,5,6,7],"interior":true},"p5_a10_s20":{"best":10,"region":[3,4,10],"regionP":[3,5,6,7,9,10],"interior":false},"p5_a5_s0":{"best":5,"region":[5],"regionP":[4,5],"interior":false},"p5_a5_s10":{"best":5,"region":[5],"regionP":[2,4,5],"interior":false},"p5_a5_s20":{"best":4,"region":[4,5],"regionP":[2,5],"interior":false}}
```

# Phase 4D — search / acquisition strategies vs `lawn` (pre-registered; SIMULATED)

## p4c_v10_j20

| arm | runs | P(acq ≤ 2 s) | RMST(15 s) | P(acq ≤ 15 s) | median first-visible s | median vis→lock s | per-frame detection (SCANNING, visible) | detector load (accepted SCANNING frames / run) | pile-up / run | smear median / p95 px | false-lock ev. | wrong-target ev. | PS-17 pass | PS-18 pass | ≤ 1 s reacq. | median early-lock max err px | median track RMS px | hold frames / run |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| lawn | 120 | 0.0 % | 7.90 | 94 % | 1.67 | 3.50 | 68.5 % | 3.9 | 3.4 | 34.6 / 46.3 | 1 | 0 | 0 % | 94 % | — | 32.9 | 18.16 | 0.0 |
| lawn_ptos_hold9_ncap | 120 | 2.5 % | 7.16 | 93 % | 1.67 | 3.17 | 80.6 % | 2.5 | 2.0 | 30.1 / 38.3 | 0 | 0 | 0 % | 93 % | — | 33.1 | 18.14 | 2.4 |

## p4c_v10_p20

| arm | runs | P(acq ≤ 2 s) | RMST(15 s) | P(acq ≤ 15 s) | median first-visible s | median vis→lock s | per-frame detection (SCANNING, visible) | detector load (accepted SCANNING frames / run) | pile-up / run | smear median / p95 px | false-lock ev. | wrong-target ev. | PS-17 pass | PS-18 pass | ≤ 1 s reacq. | median early-lock max err px | median track RMS px | hold frames / run |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| lawn | 120 | 25.8 % | 4.89 | 98 % | 2.20 | 1.30 | 89.7 % | 3.1 | 2.8 | 32.8 / 33.6 | 48 | 0 | 0 % | 79 % | — | 15.7 | 10.60 | 0.0 |
| lawn_ptos_hold9_ncap | 120 | 34.2 % | 3.76 | 99 % | 2.10 | 0.73 | 92.3 % | 2.2 | 2.0 | 27.1 / 31.9 | 60 | 0 | 0 % | 82 % | — | 15.7 | 10.60 | 2.2 |

## p4c_v5_j20

| arm | runs | P(acq ≤ 2 s) | RMST(15 s) | P(acq ≤ 15 s) | median first-visible s | median vis→lock s | per-frame detection (SCANNING, visible) | detector load (accepted SCANNING frames / run) | pile-up / run | smear median / p95 px | false-lock ev. | wrong-target ev. | PS-17 pass | PS-18 pass | ≤ 1 s reacq. | median early-lock max err px | median track RMS px | hold frames / run |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| lawn | 120 | 0.0 % | 10.30 | 78 % | 2.77 | 3.80 | 65.0 % | 4.1 | 3.7 | 21.6 / 30.1 | 0 | 0 | 0 % | 78 % | — | 33.8 | 18.23 | 0.0 |
| lawn_ptos_hold9_ncap | 120 | 0.0 % | 9.81 | 79 % | 2.77 | 3.73 | 76.3 % | 3.0 | 2.5 | 18.9 / 23.9 | 0 | 0 | 0 % | 78 % | — | 33.7 | 18.30 | 2.7 |

## p4c_v5_p20

| arm | runs | P(acq ≤ 2 s) | RMST(15 s) | P(acq ≤ 15 s) | median first-visible s | median vis→lock s | per-frame detection (SCANNING, visible) | detector load (accepted SCANNING frames / run) | pile-up / run | smear median / p95 px | false-lock ev. | wrong-target ev. | PS-17 pass | PS-18 pass | ≤ 1 s reacq. | median early-lock max err px | median track RMS px | hold frames / run |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| lawn | 120 | 15.0 % | 6.46 | 98 % | 2.77 | 1.27 | 65.4 % | 2.2 | 2.0 | 17.7 / 18.0 | 56 | 0 | 0 % | 81 % | — | 15.5 | 10.53 | 0.0 |
| lawn_ptos_hold9_ncap | 120 | 21.7 % | 6.10 | 98 % | 2.77 | 1.10 | 72.6 % | 2.1 | 1.9 | 17.1 / 17.3 | 56 | 0 | 0 % | 83 % | — | 15.5 | 10.52 | 2.2 |

## Decisions (seed-clustered 95 % CIs; rule of entry 4D-1)

| arm | scope | Δ P(≤ 2 s) | Δ RMST s | Δ P(≤ 15 s) | Δ (false + wrong) / run | Δ median early-lock err px | verdict |
|---|---|---|---|---|---|---|---|
| lawn_ptos_hold9_ncap | pooled (6 core strata) | — [—, —] | — [—, —] | — [—, —] | — [—, —] | — | **NO DIFFERENCE SHOWN** |
| lawn_ptos_hold9_ncap | p4c_v10_j20 | 0.025 [0.000, 0.067] | -0.733 [-1.504, -0.014] | -0.017 [-0.075, 0.042] | -0.008 [-0.025, 0.000] | 0.3 | **BETTER** |
| lawn_ptos_hold9_ncap | p4c_v10_p20 | 0.083 [0.025, 0.150] | -1.124 [-1.667, -0.673] | 0.017 [0.000, 0.042] | 0.100 [0.008, 0.233] | -0.1 | **NO DIFFERENCE SHOWN (guard failed)** |
| lawn_ptos_hold9_ncap | p4c_v5_j20 | 0.000 [0.000, 0.000] | -0.498 [-1.099, 0.050] | 0.017 [-0.050, 0.083] | 0.000 [0.000, 0.000] | -0.1 | **NO DIFFERENCE SHOWN** |
| lawn_ptos_hold9_ncap | p4c_v5_p20 | 0.067 [0.017, 0.125] | -0.360 [-0.705, -0.062] | 0.000 [-0.025, 0.025] | 0.000 [0.000, 0.000] | 0.0 | **BETTER** |

```json
{"lawn_ptos_hold9_ncap":"NO DIFFERENCE SHOWN"}
```

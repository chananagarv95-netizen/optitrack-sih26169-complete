# Phase 4C acquisition-model validation (model: research/acquisition-model/model.mjs; data SIMULATED)

## Acquisition prediction vs measurement — A2 held-out cells (handover h fitted on A2-dev seeds only)

| cell | slew °/s | σ DN | h (dev) s | predicted P(lock ≤ 2 s) | measured | residual | predicted RMST s | measured | residual | measured within model bound? |
|---|---|---|---|---|---|---|---|---|---|---|
| 5/s0 | 5 | 0 | 1.10 | 24.5 % | 9.0 % | -15.5 pp | 5.84 | 6.77 | 0.93 | yes |
| 5/s10 | 5 | 10 | 1.10 | 23.8 % | 9.0 % | -14.8 pp | 5.84 | 6.77 | 0.93 | yes |
| 5/s20 | 5 | 20 | 1.17 | 22.4 % | 0.0 % | -22.4 pp | 5.94 | 8.88 | 2.94 | yes |
| 7.5/s0 | 7.5 | 0 | 1.07 | 28.0 % | 13.0 % | -15.0 pp | 4.24 | 5.66 | 1.42 | yes |
| 7.5/s10 | 7.5 | 10 | 1.07 | 27.8 % | 5.0 % | -22.8 pp | 4.24 | 5.97 | 1.73 | yes |
| 7.5/s20 | 7.5 | 20 | 1.07 | 22.2 % | 4.0 % | -18.2 pp | 4.76 | 11.03 | 6.28 | yes |
| 10/s0 | 10 | 0 | 1.03 | 31.1 % | 11.0 % | -20.1 pp | 3.42 | 4.48 | 1.06 | yes |
| 10/s10 | 10 | 10 | 1.17 | 28.5 % | 4.0 % | -24.5 pp | 3.60 | 8.89 | 5.28 | yes |
| 10/s20 | 10 | 20 | 1.10 | 5.4 % | 4.0 % | -1.4 pp | 4.93 | 11.29 | 6.36 | yes |

Spearman ρ (predicted vs measured): P(lock ≤ 2 s) 0.550; RMST 0.400. Cells measured above the model's upper bound (beyond the 95 % binomial margin): 0/9.
**A2 (pre-registered: ρ ≥ 0.8 on P(lock ≤ 2 s) AND no cell above the bound): FAIL.**

## A1 — predicted vs measured search speed at σ 20 DN (10 °/s actuator, L = 38 px)

Handover h (dev cell 10 °/s, σ 20) = 1.10 s.

| commanded speed °/s | smear px | Γ_g | Γ_p | predicted per-frame Pd | predicted RMST | measured RMST | residual | predicted P(lock ≤ 2 s) | measured |
|---|---|---|---|---|---|---|---|---|---|
| 4 | 12.8 | 0.320 | 1.481 | 0.992 | 6.46 | 7.04 | 0.58 | 22.0 % | 1.0 % |
| 5.5 | 17.6 | 0.440 | 1.185 | 0.822 | 5.38 | 11.49 | 6.10 | 22.6 % | 1.0 % |
| 7 | 22.4 | 0.560 | 0.889 | 0.289 | 5.94 | 11.00 | 5.05 | 3.1 % | 11.0 % |
| 8.5 | 27.2 | 0.680 | 0.889 | 0.289 | 5.15 | 10.33 | 5.18 | 4.9 % | 8.0 % |
| 10 | 32.0 | 0.800 | 0.592 | 0.021 | 6.07 | 9.49 | 3.43 | 0.1 % | 11.0 % |

Model optimum (this implementation): 8.5 °/s. Measured optimum: 4 °/s. Rank correlation predicted vs measured RMST across speeds: ρ = -0.700.


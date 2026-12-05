# Phase 4C acquisition-model validation (model: research/acquisition-model/model.mjs; data SIMULATED)

## Observability boundary (gate edge) — B1 (tolerance × slew)

Prediction: a visible frame is accepted iff Γ_g = s/(L+2) ≤ 1 (and the photometric term ≈ 1 at σ ≤ 10 DN). Measured: visible-frame acceptance per 2 px smear bin (bins with ≥ 50 frames).

| cell | arm | L px | predicted edge s* = L+2 | measured edge (first bin < 50 % acceptance) | bins agreeing with prediction | worst disagreeing bin |
|---|---|---|---|---|---|---|
| b1_5_clean/ | cgt_s0_lawn | 0 | 2 | 2–4 | 9/9 | — |
| b1_5_clean/ | cgt_s22_lawn | 22 | 24 | none (all ≥ 50 %) | 9/9 | — |
| b1_5_clean/ | cgt_s24_lawn | 24 | 26 | none (all ≥ 50 %) | 9/9 | — |
| b1_5_clean/ | cgt_s30_lawn | 30 | 32 | none (all ≥ 50 %) | 9/9 | — |
| b1_5_clean/ | cgt_s38_lawn | 38 | 40 | none (all ≥ 50 %) | 9/9 | — |
| b1_5_clean/ | cgt_s46_lawn | 46 | 48 | none (all ≥ 50 %) | 9/9 | — |
| b1_5_sigma10/ | cgt_s0_lawn | 0 | 2 | 2–4 | 9/9 | — |
| b1_5_sigma10/ | cgt_s22_lawn | 22 | 24 | none (all ≥ 50 %) | 9/9 | — |
| b1_5_sigma10/ | cgt_s24_lawn | 24 | 26 | none (all ≥ 50 %) | 9/9 | — |
| b1_5_sigma10/ | cgt_s30_lawn | 30 | 32 | none (all ≥ 50 %) | 9/9 | — |
| b1_5_sigma10/ | cgt_s38_lawn | 38 | 40 | none (all ≥ 50 %) | 9/9 | — |
| b1_5_sigma10/ | cgt_s46_lawn | 46 | 48 | none (all ≥ 50 %) | 9/9 | — |
| b1_7_5_clean/ | cgt_s0_lawn | 0 | 2 | 2–4 | 11/11 | — |
| b1_7_5_clean/ | cgt_s22_lawn | 22 | 24 | 24–26 | 12/12 | — |
| b1_7_5_clean/ | cgt_s24_lawn | 24 | 26 | none (all ≥ 50 %) | 12/12 | — |
| b1_7_5_clean/ | cgt_s30_lawn | 30 | 32 | none (all ≥ 50 %) | 11/11 | — |
| b1_7_5_clean/ | cgt_s38_lawn | 38 | 40 | none (all ≥ 50 %) | 11/11 | — |
| b1_7_5_clean/ | cgt_s46_lawn | 46 | 48 | none (all ≥ 50 %) | 11/11 | — |
| b1_7_5_sigma10/ | cgt_s0_lawn | 0 | 2 | 2–4 | 11/11 | — |
| b1_7_5_sigma10/ | cgt_s22_lawn | 22 | 24 | none (all ≥ 50 %) | 11/12 | 24–26 px: 100 % |
| b1_7_5_sigma10/ | cgt_s24_lawn | 24 | 26 | none (all ≥ 50 %) | 12/12 | — |
| b1_7_5_sigma10/ | cgt_s30_lawn | 30 | 32 | none (all ≥ 50 %) | 12/12 | — |
| b1_7_5_sigma10/ | cgt_s38_lawn | 38 | 40 | none (all ≥ 50 %) | 12/12 | — |
| b1_7_5_sigma10/ | cgt_s46_lawn | 46 | 48 | none (all ≥ 50 %) | 12/12 | — |
| b1_10_clean/ | cgt_s0_lawn | 0 | 2 | 2–4 | 11/11 | — |
| b1_10_clean/ | cgt_s22_lawn | 22 | 24 | 28–30 | 10/10 | — |
| b1_10_clean/ | cgt_s24_lawn | 24 | 26 | 28–30 | 11/11 | — |
| b1_10_clean/ | cgt_s30_lawn | 30 | 32 | 32–34 | 11/11 | — |
| b1_10_clean/ | cgt_s38_lawn | 38 | 40 | none (all ≥ 50 %) | 11/11 | — |
| b1_10_clean/ | cgt_s46_lawn | 46 | 48 | none (all ≥ 50 %) | 11/11 | — |
| b1_10_sigma10/ | cgt_s0_lawn | 0 | 2 | 2–4 | 11/11 | — |
| b1_10_sigma10/ | cgt_s22_lawn | 22 | 24 | none (all ≥ 50 %) | 8/11 | 30–32 px: 82 % |
| b1_10_sigma10/ | cgt_s24_lawn | 24 | 26 | none (all ≥ 50 %) | 8/11 | 28–30 px: 100 % |
| b1_10_sigma10/ | cgt_s30_lawn | 30 | 32 | none (all ≥ 50 %) | 10/11 | 32–34 px: 77 % |
| b1_10_sigma10/ | cgt_s38_lawn | 38 | 40 | none (all ≥ 50 %) | 11/11 | — |
| b1_10_sigma10/ | cgt_s46_lawn | 46 | 48 | none (all ≥ 50 %) | 11/11 | — |

Pooled bin agreement: 370/378 (97.9 %).


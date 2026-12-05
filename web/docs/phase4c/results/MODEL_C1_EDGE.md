# Phase 4C acquisition-model validation (model: research/acquisition-model/model.mjs; data SIMULATED)

## Observability boundary (gate edge) — EXP-C1 (exposure × fps × slew)

Prediction: a visible frame is accepted iff Γ_g = s/(L+2) ≤ 1 (and the photometric term ≈ 1 at σ ≤ 10 DN). Measured: visible-frame acceptance per 2 px smear bin (bins with ≥ 50 frames).

| cell | arm | L px | predicted edge s* = L+2 | measured edge (first bin < 50 % acceptance) | bins agreeing with prediction | worst disagreeing bin |
|---|---|---|---|---|---|---|
| c1_e3_f30_v5/ | cgt_sDg_lawn | 12 | 14 | none (all ≥ 50 %) | 5/5 | — |
| c1_e3_f30_v10/ | cgt_sDg_lawn | 20 | 22 | none (all ≥ 50 %) | 8/8 | — |
| c1_e3_f60_v5/ | cgt_sDg_lawn | 7 | 9 | none (all ≥ 50 %) | 3/3 | — |
| c1_e3_f60_v10/ | cgt_sDg_lawn | 11 | 13 | none (all ≥ 50 %) | 6/6 | — |
| c1_e6_f30_v5/ | cgt_sDg_lawn | 22 | 24 | none (all ≥ 50 %) | 9/9 | — |
| c1_e6_f30_v10/ | cgt_sDg_lawn | 38 | 40 | none (all ≥ 50 %) | 11/11 | — |
| c1_e6_f60_v5/ | cgt_sDg_lawn | 12 | 14 | none (all ≥ 50 %) | 6/6 | — |
| c1_e6_f60_v10/ | cgt_sDg_lawn | 20 | 22 | none (all ≥ 50 %) | 10/10 | — |
| c1_e9_f30_v5/ | cgt_sDg_lawn | 32 | 34 | none (all ≥ 50 %) | 13/13 | — |
| c1_e9_f30_v10/ | cgt_sDg_lawn | 56 | 58 | none (all ≥ 50 %) | 11/11 | — |
| c1_e9_f60_v5/ | cgt_sDg_lawn | 17 | 19 | none (all ≥ 50 %) | 8/8 | — |
| c1_e9_f60_v10/ | cgt_sDg_lawn | 29 | 31 | 32–34 | 15/15 | — |

Pooled bin agreement: 105/105 (100.0 %).


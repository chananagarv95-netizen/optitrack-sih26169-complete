# Phase 4C D1 — search pattern on the P1 renderer

Hypothesis: lawnmower still beats spiral at 10 °/s once smear is physical. Rejection: lawnmower not better than spiral at 10 °/s (CI).

### d1_10_sigma10

| arm | runs | P(lock ≤ 2 s) | RMST(15 s) | acquired ≤ 15 s | median handover s | visible-frame acceptance | false-lock events | wrong-target | lock-exit chatter | median early-lock max err px | contradictions |
|---|---|---|---|---|---|---|---|---|---|---|---|
| cgt_sD_spiralcs | 128 | 15.6 % | 5.79 | 89.1 % | 1.07 | 99.58 % | 0 | 0 | 0 | 7.2 | 0 |
| cgt_sD_lawn | 128 | 6.3 % | 8.36 | 69.5 % | 1.13 | 99.21 % | 0 | 0 | 0 | 7.2 | 0 |
| cgt_sD_spiral | 128 | 12.5 % | 9.09 | 62.5 % | 1.13 | 99.29 % | 0 | 0 | 0 | 7.3 | 0 |

### d1_5_sigma10

| arm | runs | P(lock ≤ 2 s) | RMST(15 s) | acquired ≤ 15 s | median handover s | visible-frame acceptance | false-lock events | wrong-target | lock-exit chatter | median early-lock max err px | contradictions |
|---|---|---|---|---|---|---|---|---|---|---|---|
| cgt_sD_spiralcs | 128 | 9.4 % | 6.96 | 94.5 % | 1.13 | 99.98 % | 0 | 0 | 0 | 7.2 | 0 |
| cgt_sD_lawn | 128 | 18.8 % | 6.71 | 96.1 % | 1.10 | 99.96 % | 0 | 0 | 0 | 7.2 | 0 |
| cgt_sD_spiral | 128 | 12.5 % | 8.84 | 64.1 % | 1.13 | 99.92 % | 0 | 0 | 0 | 7.0 | 0 |

### d1_5_clean

| arm | runs | P(lock ≤ 2 s) | RMST(15 s) | acquired ≤ 15 s | median handover s | visible-frame acceptance | false-lock events | wrong-target | lock-exit chatter | median early-lock max err px | contradictions |
|---|---|---|---|---|---|---|---|---|---|---|---|
| cgt_sD_spiralcs | 128 | 9.4 % | 6.95 | 94.5 % | 1.10 | 99.99 % | 0 | 0 | 0 | 7.2 | 0 |
| cgt_sD_lawn | 128 | 18.8 % | 6.70 | 96.1 % | 1.07 | 99.98 % | 0 | 0 | 0 | 7.2 | 0 |
| cgt_sD_spiral | 128 | 12.5 % | 8.68 | 65.6 % | 1.13 | 99.98 % | 0 | 0 | 0 | 7.2 | 0 |

### d1_10_clean

| arm | runs | P(lock ≤ 2 s) | RMST(15 s) | acquired ≤ 15 s | median handover s | visible-frame acceptance | false-lock events | wrong-target | lock-exit chatter | median early-lock max err px | contradictions |
|---|---|---|---|---|---|---|---|---|---|---|---|
| cgt_sD_spiralcs | 128 | 14.8 % | 4.87 | 97.7 % | 1.10 | 99.99 % | 0 | 0 | 0 | 7.2 | 0 |
| cgt_sD_lawn | 128 | 14.1 % | 4.42 | 100.0 % | 1.03 | 99.86 % | 0 | 0 | 0 | 7.2 | 0 |
| cgt_sD_spiral | 128 | 12.5 % | 8.14 | 75.8 % | 1.10 | 99.96 % | 0 | 0 | 0 | 7.2 | 0 |

- d1_10_sigma10: Δ RMST (lawn − spiral) -0.733 [-2.397, 0.944] s; (lawn − spiral_cs) 2.571 [1.171, 3.974] s
- d1_5_sigma10: Δ RMST (lawn − spiral) -2.134 [-3.161, -1.106] s; (lawn − spiral_cs) -0.247 [-1.111, 0.629] s
- d1_5_clean: Δ RMST (lawn − spiral) -1.972 [-2.992, -0.975] s; (lawn − spiral_cs) -0.251 [-1.124, 0.595] s
- d1_10_clean: Δ RMST (lawn − spiral) -3.720 [-4.645, -2.830] s; (lawn − spiral_cs) -0.457 [-1.032, 0.088] s

**Decision (10 °/s pooled):** Δ RMST (lawn − spiral) = -2.226 [-3.186, -1.257] s → **NOT REJECTED** (lawnmower still better).

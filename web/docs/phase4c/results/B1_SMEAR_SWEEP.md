# Phase 4C B1 — smear tolerance × slew (P1 physical smear)

Hypotheses (pre-registered): (i) the gate edge v_gate(L) predicts acceptance; at 10 °/s L = 24 px FAILS while derived 38 px succeeds. (ii) derived is the smallest tolerance with no acquisition penalty.

### b1_10_sigma10

| arm | runs | P(lock ≤ 2 s) | RMST(15 s) | acquired ≤ 15 s | median handover s | visible-frame acceptance | false-lock events | wrong-target | lock-exit chatter | median early-lock max err px | contradictions |
|---|---|---|---|---|---|---|---|---|---|---|---|
| cgt_s0_lawn | 100 | 0.0 % | 14.43 | 10.0 % | 1.00 | 45.61 % | 0 | 0 | 0 | 25.0 | 0 |
| cgt_s22_lawn | 100 | 4.0 % | 9.17 | 66.0 % | 1.17 | 98.17 % | 0 | 0 | 0 | 7.3 | 0 |
| cgt_s30_lawn | 100 | 4.0 % | 9.03 | 69.0 % | 1.20 | 99.12 % | 0 | 0 | 0 | 7.2 | 0 |
| cgt_s24_lawn | 100 | 4.0 % | 9.03 | 69.0 % | 1.20 | 99.08 % | 0 | 0 | 0 | 7.2 | 0 |
| cgt_s46_lawn | 100 | 4.0 % | 9.03 | 69.0 % | 1.20 | 99.12 % | 0 | 0 | 0 | 7.2 | 0 |
| cgt_s38_lawn | 100 | 4.0 % | 9.03 | 69.0 % | 1.20 | 99.12 % | 0 | 0 | 0 | 7.2 | 0 |

### b1_10_clean

| arm | runs | P(lock ≤ 2 s) | RMST(15 s) | acquired ≤ 15 s | median handover s | visible-frame acceptance | false-lock events | wrong-target | lock-exit chatter | median early-lock max err px | contradictions |
|---|---|---|---|---|---|---|---|---|---|---|---|
| cgt_s0_lawn | 100 | 0.0 % | 14.43 | 10.0 % | 0.60 | 37.14 % | 0 | 0 | 0 | 31.3 | 0 |
| cgt_s22_lawn | 100 | 4.0 % | 10.41 | 52.0 % | 1.07 | 90.98 % | 0 | 0 | 0 | 7.4 | 0 |
| cgt_s30_lawn | 100 | 12.0 % | 5.13 | 99.0 % | 1.03 | 99.51 % | 0 | 0 | 0 | 7.3 | 0 |
| cgt_s24_lawn | 100 | 4.0 % | 10.08 | 56.0 % | 1.10 | 92.07 % | 0 | 0 | 0 | 7.4 | 0 |
| cgt_s46_lawn | 100 | 17.0 % | 4.37 | 100.0 % | 1.03 | 99.95 % | 0 | 0 | 0 | 7.2 | 0 |
| cgt_s38_lawn | 100 | 17.0 % | 4.38 | 100.0 % | 1.03 | 99.89 % | 0 | 0 | 0 | 7.2 | 0 |

### b1_5_sigma10

| arm | runs | P(lock ≤ 2 s) | RMST(15 s) | acquired ≤ 15 s | median handover s | visible-frame acceptance | false-lock events | wrong-target | lock-exit chatter | median early-lock max err px | contradictions |
|---|---|---|---|---|---|---|---|---|---|---|---|
| cgt_s0_lawn | 100 | 0.0 % | 14.18 | 19.0 % | 0.73 | 46.72 % | 0 | 0 | 0 | 30.3 | 0 |
| cgt_s22_lawn | 100 | 15.0 % | 6.79 | 97.0 % | 1.10 | 99.99 % | 0 | 0 | 0 | 7.2 | 0 |
| cgt_s30_lawn | 100 | 15.0 % | 6.79 | 97.0 % | 1.10 | 99.99 % | 0 | 0 | 0 | 7.2 | 0 |
| cgt_s24_lawn | 100 | 15.0 % | 6.79 | 97.0 % | 1.10 | 99.99 % | 0 | 0 | 0 | 7.2 | 0 |
| cgt_s46_lawn | 100 | 15.0 % | 6.79 | 97.0 % | 1.10 | 99.99 % | 0 | 0 | 0 | 7.2 | 0 |
| cgt_s38_lawn | 100 | 15.0 % | 6.79 | 97.0 % | 1.10 | 99.99 % | 0 | 0 | 0 | 7.2 | 0 |

### b1_7_5_sigma10

| arm | runs | P(lock ≤ 2 s) | RMST(15 s) | acquired ≤ 15 s | median handover s | visible-frame acceptance | false-lock events | wrong-target | lock-exit chatter | median early-lock max err px | contradictions |
|---|---|---|---|---|---|---|---|---|---|---|---|
| cgt_s0_lawn | 100 | 0.0 % | 13.51 | 23.0 % | 0.70 | 60.34 % | 0 | 0 | 0 | 25.0 | 0 |
| cgt_s22_lawn | 100 | 6.0 % | 5.87 | 99.0 % | 1.07 | 99.71 % | 0 | 0 | 0 | 7.2 | 0 |
| cgt_s30_lawn | 100 | 6.0 % | 5.87 | 99.0 % | 1.07 | 99.71 % | 0 | 0 | 0 | 7.2 | 0 |
| cgt_s24_lawn | 100 | 6.0 % | 5.87 | 99.0 % | 1.07 | 99.71 % | 0 | 0 | 0 | 7.2 | 0 |
| cgt_s46_lawn | 100 | 6.0 % | 5.87 | 99.0 % | 1.07 | 99.71 % | 0 | 0 | 0 | 7.2 | 0 |
| cgt_s38_lawn | 100 | 6.0 % | 5.87 | 99.0 % | 1.07 | 99.71 % | 0 | 0 | 0 | 7.2 | 0 |

### b1_5_clean

| arm | runs | P(lock ≤ 2 s) | RMST(15 s) | acquired ≤ 15 s | median handover s | visible-frame acceptance | false-lock events | wrong-target | lock-exit chatter | median early-lock max err px | contradictions |
|---|---|---|---|---|---|---|---|---|---|---|---|
| cgt_s0_lawn | 100 | 0.0 % | 14.18 | 19.0 % | 0.67 | 46.30 % | 0 | 0 | 0 | 31.2 | 0 |
| cgt_s22_lawn | 100 | 16.0 % | 6.72 | 97.0 % | 1.07 | 99.99 % | 0 | 0 | 0 | 7.3 | 0 |
| cgt_s30_lawn | 100 | 16.0 % | 6.72 | 97.0 % | 1.07 | 99.99 % | 0 | 0 | 0 | 7.3 | 0 |
| cgt_s24_lawn | 100 | 16.0 % | 6.72 | 97.0 % | 1.07 | 99.99 % | 0 | 0 | 0 | 7.3 | 0 |
| cgt_s46_lawn | 100 | 16.0 % | 6.72 | 97.0 % | 1.07 | 99.99 % | 0 | 0 | 0 | 7.3 | 0 |
| cgt_s38_lawn | 100 | 16.0 % | 6.72 | 97.0 % | 1.07 | 99.99 % | 0 | 0 | 0 | 7.3 | 0 |

### b1_7_5_clean

| arm | runs | P(lock ≤ 2 s) | RMST(15 s) | acquired ≤ 15 s | median handover s | visible-frame acceptance | false-lock events | wrong-target | lock-exit chatter | median early-lock max err px | contradictions |
|---|---|---|---|---|---|---|---|---|---|---|---|
| cgt_s0_lawn | 100 | 0.0 % | 13.51 | 23.0 % | 0.70 | 60.09 % | 0 | 0 | 0 | 24.8 | 0 |
| cgt_s22_lawn | 100 | 6.0 % | 6.38 | 95.0 % | 1.07 | 99.29 % | 0 | 0 | 0 | 7.3 | 0 |
| cgt_s30_lawn | 100 | 12.0 % | 5.67 | 99.0 % | 1.07 | 99.97 % | 0 | 0 | 0 | 7.2 | 0 |
| cgt_s24_lawn | 100 | 6.0 % | 5.87 | 99.0 % | 1.07 | 99.71 % | 0 | 0 | 0 | 7.2 | 0 |
| cgt_s46_lawn | 100 | 15.0 % | 5.49 | 99.0 % | 1.07 | 99.99 % | 0 | 0 | 0 | 7.2 | 0 |
| cgt_s38_lawn | 100 | 15.0 % | 5.49 | 99.0 % | 1.07 | 99.99 % | 0 | 0 | 0 | 7.2 | 0 |

## Decision

- slew 5 °/s: Δ RMST (L=0 − derived 22) = 7.420 [6.782, 8.072] s
- slew 5 °/s: Δ RMST (L=24 − derived 22) = 0.000 [0.000, 0.000] s
- slew 5 °/s: Δ RMST (L=30 − derived 22) = 0.000 [0.000, 0.000] s
- slew 5 °/s: Δ RMST (L=38 − derived 22) = 0.000 [0.000, 0.000] s
- slew 5 °/s: Δ RMST (L=46 − derived 22) = 0.000 [0.000, 0.000] s
- slew 10 °/s: Δ RMST (L=0 − derived 38) = 7.725 [7.042, 8.372] s
- slew 10 °/s: Δ RMST (L=22 − derived 38) = 3.085 [2.435, 3.774] s
- slew 10 °/s: Δ RMST (L=24 − derived 38) = 2.848 [2.202, 3.502] s
- slew 10 °/s: Δ RMST (L=30 − derived 38) = 0.375 [0.150, 0.635] s
- slew 10 °/s: Δ RMST (L=46 − derived 38) = -0.004 [-0.042, 0.044] s
- slew 7.5 °/s: Δ RMST (L=0 − derived 30) = 7.744 [7.079, 8.385] s
- slew 7.5 °/s: Δ RMST (L=22 − derived 30) = 0.357 [0.138, 0.624] s
- slew 7.5 °/s: Δ RMST (L=24 − derived 30) = 0.102 [0.032, 0.194] s
- slew 7.5 °/s: Δ RMST (L=38 − derived 30) = -0.088 [-0.210, -0.000] s
- slew 7.5 °/s: Δ RMST (L=46 − derived 30) = -0.088 [-0.210, -0.000] s

**(i) at 10 °/s:** Δ RMST (24 − 38) = 2.848 [2.202, 3.502] s; visible-frame acceptance 24 px 95.87 % vs 38 px 99.60 %. Rejection rule: CI contains 0 AND acceptance within 5 pp → **(i) NOT REJECTED**.
**(ii) derived smallest without penalty:** rejection rule: any L > derived beats derived (CI excluding 0) → **(ii) REJECTED** — L=38 beats derived 30 at 7.5 °/s: -0.088 [-0.210, -0.000]; L=46 beats derived 30 at 7.5 °/s: -0.088 [-0.210, -0.000].

## Gate-edge test: visible-frame acceptance by per-frame smear (2 px bins), clean + σ10 pooled

- 5 °/s, L=0 (predicted edge s ≤ 2 px): 0:100% 2:48% 4:2% 6:0% 8:0% 10:0% 12:1% 14:0% 16:0% 18:0% 20:0%
- 5 °/s, L=22 (predicted edge s ≤ 24 px): 0:100% 2:100% 4:100% 6:100% 8:100% 10:100% 12:100% 14:99% 16:100% 18:99%
- 5 °/s, L=24 (predicted edge s ≤ 26 px): 0:100% 2:100% 4:100% 6:100% 8:100% 10:100% 12:100% 14:99% 16:100% 18:99%
- 5 °/s, L=30 (predicted edge s ≤ 32 px): 0:100% 2:100% 4:100% 6:100% 8:100% 10:100% 12:100% 14:99% 16:100% 18:99%
- 5 °/s, L=38 (predicted edge s ≤ 40 px): 0:100% 2:100% 4:100% 6:100% 8:100% 10:100% 12:100% 14:99% 16:100% 18:99%
- 5 °/s, L=46 (predicted edge s ≤ 48 px): 0:100% 2:100% 4:100% 6:100% 8:100% 10:100% 12:100% 14:99% 16:100% 18:99%
- 10 °/s, L=0 (predicted edge s ≤ 2 px): 0:100% 2:37% 4:2% 6:0% 8:0% 10:0% 12:0% 14:0% 16:0% 18:0% 20:0% 22:0% 24:0% 26:0% 28:0% 30:10% 32:21% 34:8% 40:0%
- 10 °/s, L=22 (predicted edge s ≤ 24 px): 0:100% 2:100% 4:100% 6:100% 8:100% 10:100% 12:100% 14:100% 16:100% 26:30% 28:29% 30:41% 32:38% 40:2%
- 10 °/s, L=24 (predicted edge s ≤ 26 px): 0:100% 2:100% 4:100% 6:100% 8:100% 10:100% 12:100% 14:100% 16:100% 26:42% 28:46% 30:49% 32:39% 40:3%
- 10 °/s, L=30 (predicted edge s ≤ 32 px): 0:100% 2:100% 4:100% 6:100% 8:100% 10:100% 12:100% 14:100% 16:100% 18:98% 20:99% 28:99% 30:99% 32:66% 40:7%
- 10 °/s, L=38 (predicted edge s ≤ 40 px): 0:100% 2:100% 4:100% 6:100% 8:100% 10:100% 12:100% 14:100% 16:100% 18:98% 20:98% 28:99% 30:99% 32:80% 40:20%
- 10 °/s, L=46 (predicted edge s ≤ 48 px): 0:100% 2:100% 4:100% 6:100% 8:98% 10:96% 12:98% 14:99% 16:100% 18:98% 20:98% 28:99% 30:99% 32:79%
- 7.5 °/s, L=0 (predicted edge s ≤ 2 px): 0:100% 2:36% 4:3% 6:0% 8:0% 10:0% 12:0% 18:0% 20:0% 22:0% 24:0% 28:0% 30:0%
- 7.5 °/s, L=22 (predicted edge s ≤ 24 px): 0:100% 2:100% 4:100% 6:100% 8:100% 10:100% 12:100% 14:100% 16:100% 18:100% 20:100% 22:93% 24:48% 28:0% 30:2%
- 7.5 °/s, L=24 (predicted edge s ≤ 26 px): 0:100% 2:100% 4:100% 6:100% 8:100% 10:100% 12:100% 14:100% 16:100% 18:100% 20:100% 22:97% 24:100% 28:0% 30:2%
- 7.5 °/s, L=30 (predicted edge s ≤ 32 px): 0:100% 2:100% 4:100% 6:100% 8:100% 10:100% 12:100% 14:100% 16:100% 18:100% 20:100% 22:97% 24:100% 30:37%
- 7.5 °/s, L=38 (predicted edge s ≤ 40 px): 0:100% 2:100% 4:100% 6:100% 8:100% 10:100% 12:100% 14:100% 16:100% 18:100% 20:100% 22:97% 24:100% 30:37%
- 7.5 °/s, L=46 (predicted edge s ≤ 48 px): 0:100% 2:100% 4:100% 6:100% 8:100% 10:100% 12:100% 14:100% 16:100% 18:100% 20:100% 22:97% 24:100% 30:37%

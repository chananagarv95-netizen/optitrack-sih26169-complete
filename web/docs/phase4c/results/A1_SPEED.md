# Phase 4C A1 — commanded search speed at σ 20 DN, 10 °/s actuator

Prediction (pre-registered, Phase 4B §d.3): RMST-optimal speed 5.5 ± 1.5 °/s; 10 °/s worse than 5.5. Rejected if the optimum is 10 °/s, ties 10 °/s, or lies outside [4, 7] °/s.

### all cells (4 motions × 25 seeds per arm)

| arm | runs | P(lock ≤ 2 s) | RMST(15 s) | acquired ≤ 15 s | median handover s | visible-frame acceptance | false-lock events | wrong-target | lock-exit chatter | median early-lock max err px | contradictions |
|---|---|---|---|---|---|---|---|---|---|---|---|
| cgt_v7 | 100 | 11.0 % | 11.00 | 45.0 % | 1.10 | 86.78 % | 0 | 0 | 0 | 7.2 | 0 |
| cgt_v4 | 100 | 1.0 % | 7.04 | 98.0 % | 1.10 | 98.25 % | 0 | 0 | 0 | 7.4 | 0 |
| cgt_v5_5 | 100 | 1.0 % | 11.49 | 45.0 % | 1.47 | 96.97 % | 0 | 0 | 0 | 7.1 | 0 |
| cgt_v8_5 | 100 | 8.0 % | 10.33 | 53.0 % | 1.10 | 89.47 % | 0 | 0 | 0 | 7.1 | 0 |
| cgt_v10 | 100 | 11.0 % | 9.49 | 59.0 % | 1.07 | 91.07 % | 0 | 0 | 0 | 7.2 | 0 |

**RMST-optimal commanded speed:** 4 °/s (RMST 7.04 s). Δ RMST (10 °/s − best) = 2.458 [1.205, 3.726] s.
**Decision: prediction NOT REJECTED.**

Acceptance by smear: 
- v=4: 0:100% 2:100% 4:100% 6:100% 8:100% 10:96% 12:90% 14:80% 16:18% 18:6%
- v=5.5: 0:100% 2:100% 4:100% 6:100% 8:100% 10:98% 12:90% 14:91% 16:98% 18:96% 20:47% 22:2% 24:0%
- v=7: 0:100% 2:100% 4:99% 6:100% 8:100% 10:99% 12:85% 20:29% 22:4% 24:0% 26:0% 28:0% 30:0%
- v=8.5: 0:100% 2:99% 4:98% 6:98% 8:99% 10:98% 12:80% 14:59% 24:1% 26:0% 28:0% 30:0% 32:0%
- v=10: 0:100% 2:100% 4:100% 6:100% 8:100% 10:99% 12:88% 14:47% 28:0% 30:0% 32:0% 34:0% 44:0%

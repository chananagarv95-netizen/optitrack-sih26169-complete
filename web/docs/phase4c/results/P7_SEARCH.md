# Phase 4C Phase 7 — search strategy (lawnmower / constant-speed spiral / uncertainty-aware greedy)

Rule (pre-registered, entry 2): an arm replaces lawnmower only if RMST(15 s) AND P(lock ≤ 2 s) both improve (paired CI excluding 0) on the acquisition strata, with no increase in false-lock / wrong-target locks, no loss of ≤ 1 s reacquisitions on the occlusion strata, and no new feasibility contradiction.

### p7_5_acq

| arm | runs | P(lock ≤ 2 s) | RMST(15 s) | acquired ≤ 15 s | median handover s | visible-frame acceptance | false-lock events | wrong-target | lock-exit chatter | median early-lock max err px | contradictions |
|---|---|---|---|---|---|---|---|---|---|---|---|
| cgt_sD_spiralcs | 160 | 8.1 % | 8.72 | 88.1 % | 1.10 | 99.99 % | 0 | 0 | 0 | 7.2 | 0 |
| cgt_sD_lawn | 160 | 13.1 % | 7.11 | 96.3 % | 1.07 | 99.98 % | 0 | 0 | 0 | 7.3 | 0 |
| cgt_sD_greedy | 160 | 13.1 % | 5.73 | 99.4 % | 1.10 | 99.97 % | 0 | 0 | 0 | 7.3 | 0 |

### p7_10_acq

| arm | runs | P(lock ≤ 2 s) | RMST(15 s) | acquired ≤ 15 s | median handover s | visible-frame acceptance | false-lock events | wrong-target | lock-exit chatter | median early-lock max err px | contradictions |
|---|---|---|---|---|---|---|---|---|---|---|---|
| cgt_sD_spiralcs | 160 | 10.0 % | 7.65 | 80.0 % | 1.07 | 99.41 % | 0 | 0 | 0 | 7.3 | 0 |
| cgt_sD_lawn | 160 | 11.9 % | 6.19 | 90.0 % | 1.07 | 99.72 % | 0 | 0 | 0 | 7.1 | 0 |
| cgt_sD_greedy | 160 | 11.9 % | 5.95 | 87.5 % | 1.07 | 98.62 % | 0 | 0 | 0 | 7.2 | 0 |

### p7_10_occl

| arm | runs | P(lock ≤ 2 s) | RMST(15 s) | acquired ≤ 15 s | median handover s | visible-frame acceptance | false-lock events | wrong-target | lock-exit chatter | median early-lock max err px | contradictions |
|---|---|---|---|---|---|---|---|---|---|---|---|
| cgt_sD_spiralcs | 160 | 10.0 % | 7.71 | 78.8 % | 1.10 | 99.98 % | 0 | 0 | 0 | 7.6 | 0 |
| cgt_sD_lawn | 160 | 13.8 % | 5.27 | 96.3 % | 1.07 | 99.88 % | 0 | 0 | 0 | 7.5 | 0 |
| cgt_sD_greedy | 160 | 13.8 % | 4.77 | 95.6 % | 1.07 | 99.51 % | 0 | 0 | 0 | 7.4 | 0 |

### p7_5_occl

| arm | runs | P(lock ≤ 2 s) | RMST(15 s) | acquired ≤ 15 s | median handover s | visible-frame acceptance | false-lock events | wrong-target | lock-exit chatter | median early-lock max err px | contradictions |
|---|---|---|---|---|---|---|---|---|---|---|---|
| cgt_sD_spiralcs | 160 | 8.8 % | 9.52 | 78.1 % | 1.10 | 99.99 % | 0 | 0 | 0 | 7.4 | 0 |
| cgt_sD_lawn | 160 | 15.0 % | 8.23 | 78.8 % | 1.07 | 100.00 % | 0 | 0 | 0 | 7.3 | 0 |
| cgt_sD_greedy | 160 | 15.0 % | 6.31 | 91.9 % | 1.10 | 99.97 % | 0 | 0 | 0 | 7.5 | 0 |

- **cgt_sD_spiralcs** vs lawnmower: Δ RMST 1.532 [0.946, 2.138] s; Δ P(lock ≤ 2 s) -0.034 [-0.075, 0.003]; Δ (false + wrong locks) 0.000 [0.000, 0.000]; ≤ 1 s reacquisitions 141/320 (lawn 129/320); contradictions 0 (lawn 0) → **lawnmower stays**
- **cgt_sD_greedy** vs lawnmower: Δ RMST -0.812 [-1.299, -0.325] s; Δ P(lock ≤ 2 s) 0.000 [0.000, 0.000]; Δ (false + wrong locks) 0.000 [0.000, 0.000]; ≤ 1 s reacquisitions 145/320 (lawn 129/320); contradictions 0 (lawn 0) → **lawnmower stays**

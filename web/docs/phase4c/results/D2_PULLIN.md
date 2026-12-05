# Phase 4C D2 — fast pull-in after the first confident detection

Rule (pre-registered): primary P(lock ≤ 2 s) paired (CI excluding 0) AND median acceptance→lock < 0.7 s; guards: lock-exit chatter, false-lock events, PS-17 early-lock error (median max error first 2 s) not worse.

### d2_10

| arm | runs | P(lock ≤ 2 s) | RMST(15 s) | acquired ≤ 15 s | median handover s | visible-frame acceptance | false-lock events | wrong-target | lock-exit chatter | median early-lock max err px | contradictions |
|---|---|---|---|---|---|---|---|---|---|---|---|
| cgt_pid | 132 | 25.8 % | 4.20 | 100.0 % | 1.07 | 99.71 % | 0 | 0 | 0 | 7.3 | 0 |
| cgt_ptos_lead | 132 | 34.8 % | 3.78 | 100.0 % | 0.63 | 99.65 % | 0 | 0 | 0 | 7.0 | 0 |
| cgt_ptos_smear | 132 | 34.8 % | 3.79 | 100.0 % | 0.63 | 99.66 % | 0 | 0 | 0 | 7.2 | 0 |
| cgt_ptos | 132 | 34.8 % | 3.78 | 100.0 % | 0.60 | 99.65 % | 0 | 0 | 0 | 7.2 | 0 |

### d2_5

| arm | runs | P(lock ≤ 2 s) | RMST(15 s) | acquired ≤ 15 s | median handover s | visible-frame acceptance | false-lock events | wrong-target | lock-exit chatter | median early-lock max err px | contradictions |
|---|---|---|---|---|---|---|---|---|---|---|---|
| cgt_pid | 132 | 37.9 % | 5.26 | 99.2 % | 1.10 | 100.00 % | 0 | 0 | 0 | 7.3 | 0 |
| cgt_ptos_lead | 132 | 43.9 % | 4.97 | 99.2 % | 0.80 | 100.00 % | 0 | 0 | 0 | 7.1 | 0 |
| cgt_ptos_smear | 132 | 43.9 % | 4.96 | 99.2 % | 0.77 | 100.00 % | 0 | 0 | 0 | 7.3 | 0 |
| cgt_ptos | 132 | 43.9 % | 4.96 | 99.2 % | 0.77 | 100.00 % | 0 | 0 | 0 | 7.2 | 0 |

## Decision per arm (pooled 5 + 10 °/s, and per slew)

- **cgt_ptos** pooled: Δ P(lock ≤ 2 s) = 0.076 [0.045, 0.110]; median handover 0.73 s (pid 1.07); chatter 0 (pid 0); false locks 0 (pid 0); early-lock err 7.2 px (pid 7.3) → **FAIL**
- **cgt_ptos** 5 °/s: Δ P(lock ≤ 2 s) = 0.061 [0.023, 0.106]; median handover 0.77 s (pid 1.10); chatter 0 (pid 0); false locks 0 (pid 0); early-lock err 7.2 px (pid 7.3) → **FAIL**
- **cgt_ptos** 10 °/s: Δ P(lock ≤ 2 s) = 0.091 [0.045, 0.144]; median handover 0.60 s (pid 1.07); chatter 0 (pid 0); false locks 0 (pid 0); early-lock err 7.2 px (pid 7.3) → **PASS**
- **cgt_ptos_smear** pooled: Δ P(lock ≤ 2 s) = 0.076 [0.045, 0.110]; median handover 0.73 s (pid 1.07); chatter 0 (pid 0); false locks 0 (pid 0); early-lock err 7.2 px (pid 7.3) → **FAIL**
- **cgt_ptos_smear** 5 °/s: Δ P(lock ≤ 2 s) = 0.061 [0.023, 0.106]; median handover 0.77 s (pid 1.10); chatter 0 (pid 0); false locks 0 (pid 0); early-lock err 7.3 px (pid 7.3) → **FAIL**
- **cgt_ptos_smear** 10 °/s: Δ P(lock ≤ 2 s) = 0.091 [0.045, 0.144]; median handover 0.63 s (pid 1.07); chatter 0 (pid 0); false locks 0 (pid 0); early-lock err 7.2 px (pid 7.3) → **PASS**
- **cgt_ptos_lead** pooled: Δ P(lock ≤ 2 s) = 0.076 [0.045, 0.110]; median handover 0.73 s (pid 1.07); chatter 0 (pid 0); false locks 0 (pid 0); early-lock err 7.1 px (pid 7.3) → **FAIL**
- **cgt_ptos_lead** 5 °/s: Δ P(lock ≤ 2 s) = 0.061 [0.023, 0.106]; median handover 0.80 s (pid 1.10); chatter 0 (pid 0); false locks 0 (pid 0); early-lock err 7.1 px (pid 7.3) → **FAIL**
- **cgt_ptos_lead** 10 °/s: Δ P(lock ≤ 2 s) = 0.091 [0.045, 0.144]; median handover 0.63 s (pid 1.07); chatter 0 (pid 0); false locks 0 (pid 0); early-lock err 7.0 px (pid 7.3) → **PASS**

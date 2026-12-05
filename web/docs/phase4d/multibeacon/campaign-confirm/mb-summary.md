# Phase 4D MB designation — phase4d-mb-confirm

Engine `fsoc-54142e2477bc0286`; grid sha256 `79afbe443ecc4266f6144c174bcb29bd4f21a3bd282b15945c90f2075eed3749`; arm `cue`. SIMULATED. Retention = locked (TRACKING + accepted) frames on the beacon designated at that time / locked frames, pooled over runs [95 % seed bootstrap]. FS = false switches (identity changes except the commanded switch after a re-designation). Take-overs = changes onto a non-designated beacon. W0 = initial designation (time from t = 0 to the first lock on the designated beacon: CUE-DIRECTED, NOT PS-16). W1 = re-designation at 8 s (time from the event to the first lock on the newly designated beacon). Lock times: median / p90 / max (runs that locked).

| Cell | Runs | Retention % [95 % CI] | Runs < 95 % | Wrong-beacon frames | FS total / max per run / runs > 1 | Take-overs | W0 first lock on designated | W0 lock s | W1 lock ≤ 2 s | W1 lock s | W1 retention % | W1 first lock not designated | Retention given designated first lock % | Twin-visible locked frames | Rule |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| mb/linear/sep1-clean | 32 | 96.1 [89.9–100.0] | 2 | 2204 | 2 / 1 / 0 | 0 (0 runs) | 30/32 | 1.67 / 2.13 / 43.43 (32) | — | — | — | — | 100.0 | 52043 | **PASS** |
| mb/linear/sep1-gauss10 | 32 | 96.1 [89.9–100.0] | 2 | 2204 | 2 / 1 / 0 | 0 (0 runs) | 30/32 | 1.67 / 2.13 / 43.40 (32) | — | — | — | — | 100.0 | 52044 | (pass) |
| mb/linear/sep2-clean | 32 | 100.0 [100.0–100.0] | 0 | 0 | 0 / 0 / 0 | 0 (0 runs) | 32/32 | 1.67 / 2.13 / 2.20 (32) | — | — | — | — | 100.0 | 19990 | **PASS** |
| mb/linear/sep2-gauss10 | 32 | 100.0 [100.0–100.0] | 0 | 0 | 0 / 0 / 0 | 0 (0 runs) | 32/32 | 1.67 / 2.13 / 2.20 (32) | — | — | — | — | 100.0 | 19979 | (pass) |
| mb/linear/sep4-clean | 32 | 100.0 [100.0–100.0] | 0 | 0 | 0 / 0 / 0 | 0 (0 runs) | 32/32 | 1.67 / 2.13 / 2.20 (32) | — | — | — | — | 100.0 | 0 | **PASS** |
| mb/linear/sep4-gauss10 | 32 | 100.0 [100.0–100.0] | 0 | 0 | 0 / 0 / 0 | 0 (0 runs) | 32/32 | 1.67 / 2.13 / 2.20 (32) | — | — | — | — | 100.0 | 0 | (pass) |
| mb/circular/sep1-clean | 32 | 100.0 [100.0–100.0] | 0 | 0 | 0 / 0 / 0 | 0 (0 runs) | 32/32 | 1.70 / 2.03 / 2.13 (32) | — | — | — | — | 100.0 | 55474 | **PASS** |
| mb/circular/sep1-gauss10 | 32 | 100.0 [100.0–100.0] | 0 | 0 | 0 / 0 / 0 | 0 (0 runs) | 32/32 | 1.70 / 2.03 / 2.13 (32) | — | — | — | — | 100.0 | 55486 | (pass) |
| mb/circular/sep2-clean | 32 | 100.0 [100.0–100.0] | 0 | 0 | 0 / 0 / 0 | 0 (0 runs) | 32/32 | 1.70 / 2.03 / 2.13 (32) | — | — | — | — | 100.0 | 20683 | **PASS** |
| mb/circular/sep2-gauss10 | 32 | 100.0 [100.0–100.0] | 0 | 0 | 0 / 0 / 0 | 0 (0 runs) | 32/32 | 1.70 / 2.03 / 2.13 (32) | — | — | — | — | 100.0 | 20697 | (pass) |
| mb/circular/sep4-clean | 32 | 100.0 [100.0–100.0] | 0 | 0 | 0 / 0 / 0 | 0 (0 runs) | 32/32 | 1.70 / 2.03 / 2.13 (32) | — | — | — | — | 100.0 | 0 | **PASS** |
| mb/circular/sep4-gauss10 | 32 | 100.0 [100.0–100.0] | 0 | 0 | 0 / 0 / 0 | 0 (0 runs) | 32/32 | 1.70 / 2.03 / 2.13 (32) | — | — | — | — | 100.0 | 0 | (pass) |
| mb/figure8/sep1-clean | 32 | 93.7 [84.3–100.0] | 2 | 3507 | 0 / 0 / 0 | 0 (0 runs) | 30/32 | 1.63 / 2.13 / 2.20 (30) | — | — | — | — | 100.0 | 55093 | **FAIL** |
| mb/figure8/sep1-gauss10 | 32 | 93.7 [84.4–100.0] | 2 | 3507 | 0 / 0 / 0 | 0 (0 runs) | 30/32 | 1.63 / 2.13 / 2.17 (30) | — | — | — | — | 100.0 | 55105 | (fail) |
| mb/figure8/sep2-clean | 32 | 100.0 [100.0–100.0] | 0 | 0 | 0 / 0 / 0 | 0 (0 runs) | 32/32 | 1.65 / 2.13 / 2.20 (32) | — | — | — | — | 100.0 | 23009 | **PASS** |
| mb/figure8/sep2-gauss10 | 32 | 100.0 [100.0–100.0] | 0 | 0 | 0 / 0 / 0 | 0 (0 runs) | 32/32 | 1.65 / 2.13 / 2.17 (32) | — | — | — | — | 100.0 | 23011 | (pass) |
| mb/figure8/sep4-clean | 32 | 100.0 [100.0–100.0] | 0 | 0 | 0 / 0 / 0 | 0 (0 runs) | 32/32 | 1.65 / 2.13 / 2.20 (32) | — | — | — | — | 100.0 | 0 | **PASS** |
| mb/figure8/sep4-gauss10 | 32 | 100.0 [100.0–100.0] | 0 | 0 | 0 / 0 / 0 | 0 (0 runs) | 32/32 | 1.65 / 2.13 / 2.17 (32) | — | — | — | — | 100.0 | 0 | (pass) |
| mb/random/sep1-clean | 32 | 100.0 [100.0–100.0] | 0 | 0 | 0 / 0 / 0 | 0 (0 runs) | 32/32 | 1.65 / 2.03 / 2.20 (32) | — | — | — | — | 100.0 | 51159 | **PASS** |
| mb/random/sep1-gauss10 | 32 | 100.0 [100.0–100.0] | 0 | 0 | 0 / 0 / 0 | 0 (0 runs) | 32/32 | 1.65 / 2.03 / 2.20 (32) | — | — | — | — | 100.0 | 51161 | (pass) |
| mb/random/sep2-clean | 32 | 100.0 [100.0–100.0] | 0 | 0 | 0 / 0 / 0 | 0 (0 runs) | 32/32 | 1.65 / 2.03 / 2.20 (32) | — | — | — | — | 100.0 | 20533 | **PASS** |
| mb/random/sep2-gauss10 | 32 | 100.0 [100.0–100.0] | 0 | 0 | 0 / 0 / 0 | 0 (0 runs) | 32/32 | 1.65 / 2.03 / 2.20 (32) | — | — | — | — | 100.0 | 20556 | (pass) |
| mb/random/sep4-clean | 32 | 100.0 [100.0–100.0] | 0 | 0 | 0 / 0 / 0 | 0 (0 runs) | 32/32 | 1.65 / 2.03 / 2.20 (32) | — | — | — | — | 100.0 | 0 | **PASS** |
| mb/random/sep4-gauss10 | 32 | 100.0 [100.0–100.0] | 0 | 0 | 0 / 0 / 0 | 0 (0 runs) | 32/32 | 1.65 / 2.03 / 2.20 (32) | — | — | — | — | 100.0 | 0 | (pass) |
| mbswitch/linear/sep2-switch | 32 | 98.7 [96.1–100.0] | 1 | 712 | 0 / 0 / 0 | 0 (0 runs) | 32/32 | 1.48 / 1.87 / 2.07 (32) | 31/32 | 1.10 / 1.23 / 29.87 (32) | 98.5 | 1 | 98.7 | 23710 | **PASS** |
| mbswitch/linear/sep4-switch | 32 | 100.0 [100.0–100.0] | 0 | 0 | 0 / 0 / 0 | 0 (0 runs) | 32/32 | 1.38 / 1.80 / 2.03 (32) | 32/32 | 1.50 / 1.70 / 1.80 (32) | 100.0 | 0 | 100.0 | 6339 | **PASS** |
| mbswitch/circular/sep2-switch | 32 | 100.0 [100.0–100.0] | 0 | 0 | 0 / 0 / 0 | 0 (0 runs) | 32/32 | 1.55 / 1.83 / 1.97 (32) | 32/32 | 1.12 / 1.23 / 1.33 (32) | 100.0 | 0 | 100.0 | 24528 | **PASS** |
| mbswitch/circular/sep4-switch | 32 | 100.0 [100.0–100.0] | 0 | 0 | 0 / 0 / 0 | 0 (0 runs) | 32/32 | 1.33 / 1.83 / 1.97 (32) | 32/32 | 1.47 / 1.57 / 1.67 (32) | 100.0 | 0 | 100.0 | 6350 | **PASS** |
| mbswitch/figure8/sep2-switch | 32 | 100.0 [100.0–100.0] | 0 | 0 | 0 / 0 / 0 | 0 (0 runs) | 32/32 | 1.58 / 1.93 / 2.13 (32) | 32/32 | 1.10 / 1.17 / 1.33 (32) | 100.0 | 0 | 100.0 | 26552 | **PASS** |
| mbswitch/figure8/sep4-switch | 32 | 100.0 [100.0–100.0] | 0 | 0 | 0 / 0 / 0 | 0 (0 runs) | 32/32 | 1.33 / 1.80 / 2.07 (32) | 32/32 | 1.50 / 1.57 / 1.63 (32) | 100.0 | 0 | 100.0 | 6347 | **PASS** |
| mbswitch/random/sep2-switch | 32 | 100.0 [100.0–100.0] | 0 | 0 | 0 / 0 / 0 | 0 (0 runs) | 32/32 | 1.53 / 1.83 / 2.13 (32) | 32/32 | 1.10 / 1.20 / 1.30 (32) | 100.0 | 0 | 100.0 | 21857 | **PASS** |
| mbswitch/random/sep4-switch | 32 | 100.0 [100.0–100.0] | 0 | 0 | 0 / 0 / 0 | 0 (0 runs) | 32/32 | 1.32 / 1.90 / 2.07 (32) | 32/32 | 1.50 / 1.67 / 1.73 (32) | 100.0 | 0 | 100.0 | 6319 | **PASS** |

**Verdict (pre-registered rules i–ii, clean cells incl. switching): FAIL** — 19/20 clean cells pass.

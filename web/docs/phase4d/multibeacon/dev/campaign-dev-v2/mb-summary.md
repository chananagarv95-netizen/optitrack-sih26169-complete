# Phase 4D MB designation — phase4d-mb-dev

Engine `fsoc-54142e2477bc0286`; grid sha256 `fd5c0fc7d3342afcf70b0b0376e61c7988f8510e14c4bbd59c434498d35bb790`; arm `cue`. SIMULATED. Retention = locked (TRACKING + accepted) frames on the beacon designated at that time / locked frames, pooled over runs [95 % seed bootstrap]. FS = false switches (identity changes except the commanded switch after a re-designation). Take-overs = changes onto a non-designated beacon. W0 = initial designation (time from t = 0 to the first lock on the designated beacon: CUE-DIRECTED, NOT PS-16). W1 = re-designation at 8 s (time from the event to the first lock on the newly designated beacon). Lock times: median / p90 / max (runs that locked).

| Cell | Runs | Retention % [95 % CI] | Runs < 95 % | Wrong-beacon frames | FS total / max per run / runs > 1 | Take-overs | W0 first lock on designated | W0 lock s | W1 lock ≤ 2 s | W1 lock s | W1 retention % | W1 first lock not designated | Retention given designated first lock % | Twin-visible locked frames | Rule |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| mb/linear/sep1-clean | 32 | 93.2 [86.7–98.8] | 4 | 3783 | 4 / 1 / 0 | 0 (0 runs) | 28/32 | 1.62 / 25.83 / 40.97 (32) | — | — | — | — | 100.0 | 51249 | **FAIL** |
| mb/linear/sep1-gauss10 | 32 | 93.2 [86.7–98.3] | 4 | 3784 | 4 / 1 / 0 | 0 (0 runs) | 28/32 | 1.60 / 25.77 / 40.97 (32) | — | — | — | — | 100.0 | 51250 | (fail) |
| mb/linear/sep2-clean | 32 | 98.9 [96.6–100.0] | 1 | 632 | 1 / 1 / 0 | 0 (0 runs) | 31/32 | 1.57 / 2.07 / 24.50 (32) | — | — | — | — | 100.0 | 21487 | **PASS** |
| mb/linear/sep2-gauss10 | 32 | 98.9 [96.6–100.0] | 1 | 632 | 1 / 1 / 0 | 0 (0 runs) | 31/32 | 1.57 / 2.07 / 24.50 (32) | — | — | — | — | 100.0 | 21482 | (pass) |
| mb/linear/sep4-clean | 32 | 100.0 [100.0–100.0] | 0 | 0 | 0 / 0 / 0 | 0 (0 runs) | 32/32 | 1.57 / 2.07 / 2.20 (32) | — | — | — | — | 100.0 | 0 | **PASS** |
| mb/linear/sep4-gauss10 | 32 | 100.0 [100.0–100.0] | 0 | 0 | 0 / 0 / 0 | 0 (0 runs) | 32/32 | 1.57 / 2.07 / 2.20 (32) | — | — | — | — | 100.0 | 0 | (pass) |
| mb/circular/sep1-clean | 32 | 93.7 [84.4–100.0] | 2 | 3508 | 0 / 0 / 0 | 0 (0 runs) | 30/32 | 1.52 / 2.03 / 2.23 (30) | — | — | — | — | 100.0 | 52236 | **FAIL** |
| mb/circular/sep1-gauss10 | 32 | 93.7 [84.4–100.0] | 2 | 3508 | 0 / 0 / 0 | 0 (0 runs) | 30/32 | 1.52 / 2.03 / 2.23 (30) | — | — | — | — | 100.0 | 52234 | (fail) |
| mb/circular/sep2-clean | 32 | 100.0 [100.0–100.0] | 0 | 0 | 0 / 0 / 0 | 0 (0 runs) | 32/32 | 1.52 / 2.03 / 2.23 (32) | — | — | — | — | 100.0 | 26316 | **PASS** |
| mb/circular/sep2-gauss10 | 32 | 100.0 [100.0–100.0] | 0 | 0 | 0 / 0 / 0 | 0 (0 runs) | 32/32 | 1.52 / 2.03 / 2.23 (32) | — | — | — | — | 100.0 | 26307 | (pass) |
| mb/circular/sep4-clean | 32 | 100.0 [100.0–100.0] | 0 | 0 | 0 / 0 / 0 | 0 (0 runs) | 32/32 | 1.52 / 2.03 / 2.23 (32) | — | — | — | — | 100.0 | 0 | **PASS** |
| mb/circular/sep4-gauss10 | 32 | 100.0 [100.0–100.0] | 0 | 0 | 0 / 0 / 0 | 0 (0 runs) | 32/32 | 1.52 / 2.03 / 2.23 (32) | — | — | — | — | 100.0 | 0 | (pass) |
| mb/figure8/sep1-clean | 32 | 90.2 [78.1–99.6] | 4 | 5479 | 1 / 1 / 0 | 0 (0 runs) | 28/32 | 1.53 / 2.10 / 10.57 (29) | — | — | — | — | 100.0 | 53669 | **FAIL** |
| mb/figure8/sep1-gauss10 | 32 | 90.2 [80.4–99.6] | 4 | 5478 | 1 / 1 / 0 | 0 (0 runs) | 28/32 | 1.53 / 2.13 / 10.57 (29) | — | — | — | — | 100.0 | 53665 | (fail) |
| mb/figure8/sep2-clean | 32 | 96.9 [90.6–100.0] | 1 | 1750 | 0 / 0 / 0 | 0 (0 runs) | 31/32 | 1.53 / 2.03 / 2.23 (31) | — | — | — | — | 100.0 | 25662 | **PASS** |
| mb/figure8/sep2-gauss10 | 32 | 96.9 [90.6–100.0] | 1 | 1750 | 0 / 0 / 0 | 0 (0 runs) | 31/32 | 1.53 / 2.03 / 2.23 (31) | — | — | — | — | 100.0 | 25661 | (pass) |
| mb/figure8/sep4-clean | 32 | 100.0 [100.0–100.0] | 0 | 0 | 0 / 0 / 0 | 0 (0 runs) | 32/32 | 1.55 / 2.10 / 2.23 (32) | — | — | — | — | 100.0 | 0 | **PASS** |
| mb/figure8/sep4-gauss10 | 32 | 100.0 [100.0–100.0] | 0 | 0 | 0 / 0 / 0 | 0 (0 runs) | 32/32 | 1.55 / 2.10 / 2.23 (32) | — | — | — | — | 100.0 | 0 | (pass) |
| mb/random/sep1-clean | 32 | 95.6 [89.0–100.0] | 3 | 2486 | 3 / 1 / 0 | 0 (0 runs) | 29/32 | 1.62 / 2.20 / 50.27 (32) | — | — | — | — | 100.0 | 50117 | **PASS** |
| mb/random/sep1-gauss10 | 32 | 95.6 [89.7–100.0] | 3 | 2486 | 3 / 1 / 0 | 0 (0 runs) | 29/32 | 1.62 / 2.20 / 50.27 (32) | — | — | — | — | 100.0 | 50118 | (pass) |
| mb/random/sep2-clean | 32 | 100.0 [100.0–100.0] | 0 | 0 | 0 / 0 / 0 | 0 (0 runs) | 32/32 | 1.53 / 2.03 / 2.20 (32) | — | — | — | — | 100.0 | 20090 | **PASS** |
| mb/random/sep2-gauss10 | 32 | 100.0 [100.0–100.0] | 0 | 0 | 0 / 0 / 0 | 0 (0 runs) | 32/32 | 1.52 / 2.03 / 2.20 (32) | — | — | — | — | 100.0 | 20098 | (pass) |
| mb/random/sep4-clean | 32 | 100.0 [100.0–100.0] | 0 | 0 | 0 / 0 / 0 | 0 (0 runs) | 32/32 | 1.53 / 2.03 / 2.20 (32) | — | — | — | — | 100.0 | 0 | **PASS** |
| mb/random/sep4-gauss10 | 32 | 100.0 [100.0–100.0] | 0 | 0 | 0 / 0 / 0 | 0 (0 runs) | 32/32 | 1.52 / 2.03 / 2.20 (32) | — | — | — | — | 100.0 | 0 | (pass) |
| mbswitch/linear/sep2-switch | 32 | 100.0 [100.0–100.0] | 0 | 0 | 0 / 0 / 0 | 0 (0 runs) | 32/32 | 1.43 / 1.83 / 2.07 (32) | 32/32 | 1.10 / 1.20 / 1.33 (32) | 100.0 | 0 | 100.0 | 27212 | **PASS** |
| mbswitch/linear/sep4-switch | 32 | 100.0 [100.0–100.0] | 0 | 0 | 0 / 0 / 0 | 0 (0 runs) | 32/32 | 1.38 / 1.77 / 1.90 (32) | 32/32 | 1.50 / 1.70 / 1.90 (32) | 100.0 | 0 | 100.0 | 6392 | **PASS** |
| mbswitch/circular/sep2-switch | 32 | 100.0 [100.0–100.0] | 0 | 0 | 0 / 0 / 0 | 0 (0 runs) | 32/32 | 1.50 / 1.83 / 1.97 (32) | 31/32 | 1.10 / 1.17 / 2.90 (32) | 100.0 | 0 | 100.0 | 29226 | **PASS** |
| mbswitch/circular/sep4-switch | 32 | 100.0 [100.0–100.0] | 0 | 0 | 0 / 0 / 0 | 0 (0 runs) | 32/32 | 1.45 / 1.83 / 2.13 (32) | 32/32 | 1.45 / 1.63 / 1.80 (32) | 100.0 | 0 | 100.0 | 6323 | **PASS** |
| mbswitch/figure8/sep2-switch | 32 | 100.0 [100.0–100.0] | 0 | 0 | 0 / 0 / 0 | 0 (0 runs) | 32/32 | 1.55 / 1.87 / 2.10 (32) | 32/32 | 1.10 / 1.17 / 1.37 (32) | 100.0 | 0 | 100.0 | 29215 | **PASS** |
| mbswitch/figure8/sep4-switch | 32 | 100.0 [100.0–100.0] | 0 | 0 | 0 / 0 / 0 | 0 (0 runs) | 32/32 | 1.42 / 1.77 / 1.87 (32) | 32/32 | 1.47 / 1.67 / 1.80 (32) | 100.0 | 0 | 100.0 | 6357 | **PASS** |
| mbswitch/random/sep2-switch | 32 | 100.0 [100.0–100.0] | 0 | 0 | 0 / 0 / 0 | 0 (0 runs) | 32/32 | 1.43 / 1.77 / 1.87 (32) | 32/32 | 1.10 / 1.17 / 1.30 (32) | 100.0 | 0 | 100.0 | 23846 | **PASS** |
| mbswitch/random/sep4-switch | 32 | 100.0 [100.0–100.0] | 0 | 0 | 0 / 0 / 0 | 0 (0 runs) | 32/32 | 1.28 / 1.70 / 1.97 (32) | 32/32 | 1.43 / 1.57 / 1.73 (32) | 100.0 | 0 | 100.0 | 6464 | **PASS** |

**Verdict (pre-registered rules i–ii, clean cells incl. switching): FAIL** — 17/20 clean cells pass.

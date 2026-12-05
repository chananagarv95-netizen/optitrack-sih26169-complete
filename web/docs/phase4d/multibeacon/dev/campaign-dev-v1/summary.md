# Dark-Horse paired campaign — dev seeds

Engine `fsoc-8db1252335b03af7`; 32 cells; 1024 runs; per-cell rates with 95 % Clopper–Pearson intervals; paired delta = mean over seeds of (arm − baseline) with a 95 % percentile bootstrap interval. SIMULATED.

| Cell | Arm | Overall PASS | Acq ≤2 s | Err ≤10 px | Loss <5 % | Reacq ≤1 s | TV lock % (median) | False locks: wrong-target / pointing | Contradictions |
|---|---|---|---|---|---|---|---|---|---|
| mb/linear/sep1-clean | cue | 20/32 [44–79] | 94% | 69% | 100% | 0% | 97.2 | 10 / 0 | 0 |
| mb/linear/sep1-gauss10 | cue | 20/32 [44–79] | 94% | 66% | 100% | 0% | 97.2 | 11 / 0 | 0 |
| mb/linear/sep2-clean | cue | 26/32 [64–93] | 84% | 97% | 100% | 0% | 97.4 | 1 / 0 | 0 |
| mb/linear/sep2-gauss10 | cue | 20/32 [44–79] | 84% | 97% | 100% | 0% | 97.4 | 1 / 0 | 0 |
| mb/linear/sep4-clean | cue | 20/32 [44–79] | 88% | 100% | 100% | N/A | 97.4 | 0 / 0 | 0 |
| mb/linear/sep4-gauss10 | cue | 24/32 [57–89] | 88% | 100% | 100% | N/A | 97.4 | 0 / 0 | 0 |
| mb/circular/sep1-clean | cue | 22/32 [50–84] | 94% | 75% | 100% | N/A | 97.4 | 8 / 0 | 0 |
| mb/circular/sep1-gauss10 | cue | 22/32 [50–84] | 94% | 75% | 100% | N/A | 97.4 | 8 / 0 | 0 |
| mb/circular/sep2-clean | cue | 29/32 [75–98] | 97% | 94% | 100% | N/A | 97.5 | 2 / 0 | 0 |
| mb/circular/sep2-gauss10 | cue | 29/32 [75–98] | 97% | 94% | 100% | N/A | 97.5 | 2 / 0 | 0 |
| mb/circular/sep4-clean | cue | 29/32 [75–98] | 91% | 100% | 100% | N/A | 97.5 | 0 / 0 | 0 |
| mb/circular/sep4-gauss10 | cue | 29/32 [75–98] | 91% | 100% | 100% | N/A | 97.5 | 0 / 0 | 0 |
| mb/figure8/sep1-clean | cue | 20/32 [44–79] | 94% | 69% | 100% | N/A | 97.3 | 10 / 0 | 0 |
| mb/figure8/sep1-gauss10 | cue | 20/32 [44–79] | 91% | 72% | 100% | N/A | 97.3 | 9 / 0 | 0 |
| mb/figure8/sep2-clean | cue | 29/32 [75–98] | 94% | 97% | 100% | N/A | 97.4 | 1 / 0 | 0 |
| mb/figure8/sep2-gauss10 | cue | 29/32 [75–98] | 94% | 97% | 100% | N/A | 97.4 | 1 / 0 | 0 |
| mb/figure8/sep4-clean | cue | 29/32 [75–98] | 91% | 100% | 100% | N/A | 97.4 | 0 / 0 | 0 |
| mb/figure8/sep4-gauss10 | cue | 29/32 [75–98] | 91% | 100% | 100% | N/A | 97.4 | 0 / 0 | 0 |
| mb/random/sep1-clean | cue | 17/32 [35–71] | 91% | 63% | 100% | 20% | 96.9 | 12 / 0 | 0 |
| mb/random/sep1-gauss10 | cue | 17/32 [35–71] | 91% | 63% | 100% | 20% | 96.9 | 12 / 0 | 0 |
| mb/random/sep2-clean | cue | 28/32 [71–96] | 94% | 94% | 100% | 0% | 97.5 | 2 / 0 | 0 |
| mb/random/sep2-gauss10 | cue | 28/32 [71–96] | 94% | 94% | 100% | 0% | 97.5 | 2 / 0 | 0 |
| mb/random/sep4-clean | cue | 28/32 [71–96] | 88% | 100% | 100% | N/A | 97.5 | 0 / 0 | 0 |
| mb/random/sep4-gauss10 | cue | 28/32 [71–96] | 88% | 100% | 100% | N/A | 97.5 | 0 / 0 | 0 |
| mbswitch/linear/sep2-switch | cue | 0/32 [0–11] | 97% | 0% | 100% | 0% | 84.9 | 32 / 0 | 0 |
| mbswitch/linear/sep4-switch | cue | 0/32 [0–11] | 100% | 0% | 100% | 0% | 84.3 | 32 / 0 | 0 |
| mbswitch/circular/sep2-switch | cue | 0/32 [0–11] | 100% | 0% | 100% | 0% | 84.9 | 32 / 0 | 0 |
| mbswitch/circular/sep4-switch | cue | 0/32 [0–11] | 97% | 0% | 100% | 0% | 84.3 | 32 / 0 | 0 |
| mbswitch/figure8/sep2-switch | cue | 0/32 [0–11] | 97% | 0% | 100% | 0% | 84.9 | 32 / 0 | 0 |
| mbswitch/figure8/sep4-switch | cue | 0/32 [0–11] | 100% | 0% | 100% | 0% | 84.3 | 32 / 0 | 0 |
| mbswitch/random/sep2-switch | cue | 0/32 [0–11] | 100% | 0% | 100% | 0% | 84.9 | 32 / 0 | 0 |
| mbswitch/random/sep4-switch | cue | 0/32 [0–11] | 100% | 0% | 100% | 0% | 84.3 | 32 / 0 | 0 |

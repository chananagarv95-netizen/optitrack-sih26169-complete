# O1 multi-beacon designation — confirm seeds

Engine `fsoc-88c15101c41d2c99`; 24 cells; 802 runs. SIMULATED. Retention = locked frames on the designated beacon / locked frames, pooled over runs, 95 % seed-bootstrap interval. FS = false switches. Arm 'none' is descriptive.

| Cell | Arm | Locked runs | Retention % [95 % CI] | Mean / min run retention % | Runs < 95 % | Wrong-beacon frames | FS total / max per run / runs > 1 | First lock designated | Median first lock s (designated / extra) | Retention given designated first lock % | Distractor-visible locked frames | Acq ≤2 s | Err ≤10 px | Loss <5 % | Reacq ≤1 s | Overall PASS | Rule |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| o1/clean/sep1/linear | none | 31/31 | 66.5 [56.0–77.0] | 66.4 / 0.0 | 20 | 15950 | 18 / 1 / 0 | 11/31 | 11.3 / 8.3 | 100.0 | 44415 | 19% | 35% | 100% | 5% | 0/31 | — |
| o1/clean/sep1/linear | cue | 32/32 | 74.9 [63.1–85.0] | 74.1 / 0.0 | 14 | 12413 | 12 / 1 / 0 | 18/32 | 8.6 / 9.4 | 100.0 | 45969 | 9% | 56% | 100% | 8% | 2/32 | FAIL |
| o1/clean/sep1/circular | none | 3/3 | 32.0 [0.0–100.0] | 33.3 / 0.0 | 2 | 3492 | 0 / 0 / 0 | 1/3 | 5.3 / 1.8 | 100.0 | 5135 | 33% | 33% | 100% | N/A | 0/3 | — |
| o1/clean/sep1/circular | cue | 32/32 | 68.3 [52.4–84.1] | 68.8 / 0.0 | 10 | 16264 | 0 / 0 / 0 | 22/32 | 7.1 / 6.9 | 100.0 | 47927 | 13% | 69% | 100% | N/A | 3/32 | FAIL |
| o1/clean/sep1/figure8 | none | not run | | | | | | | | | | | | | | | | | |
| o1/clean/sep1/figure8 | cue | 32/32 | 68.4 [52.3–83.9] | 68.4 / 0.0 | 11 | 16123 | 1 / 1 / 0 | 21/32 | 7.6 / 7.6 | 100.0 | 49296 | 9% | 66% | 100% | 0% | 2/32 | FAIL |
| o1/clean/sep1/random | none | not run | | | | | | | | | | | | | | | | | |
| o1/clean/sep1/random | cue | 32/32 | 78.0 [65.5–89.4] | 77.6 / 0.0 | 12 | 11132 | 9 / 1 / 0 | 20/32 | 7.8 / 4.9 | 100.0 | 46887 | 13% | 63% | 100% | 20% | 3/32 | FAIL |
| o1/clean/sep2/linear | none | not run | | | | | | | | | | | | | | | | | |
| o1/clean/sep2/linear | cue | 32/32 | 77.9 [64.7–89.6] | 76.8 / 0.0 | 10 | 10907 | 5 / 1 / 0 | 22/32 | 8.6 / 8.9 | 100.0 | 31418 | 9% | 69% | 94% | 11% | 3/32 | FAIL |
| o1/clean/sep2/circular | none | not run | | | | | | | | | | | | | | | | | |
| o1/clean/sep2/circular | cue | 32/32 | 69.0 [53.2–84.7] | 68.8 / 0.0 | 10 | 16115 | 0 / 0 / 0 | 22/32 | 6.3 / 6.7 | 100.0 | 34552 | 9% | 69% | 100% | N/A | 3/32 | FAIL |
| o1/clean/sep2/figure8 | none | not run | | | | | | | | | | | | | | | | | |
| o1/clean/sep2/figure8 | cue | 32/32 | 60.2 [43.9–77.6] | 58.9 / 0.0 | 14 | 20310 | 1 / 1 / 0 | 18/32 | 5.1 / 9.2 | 100.0 | 37154 | 9% | 56% | 100% | 0% | 3/32 | FAIL |
| o1/clean/sep2/random | none | not run | | | | | | | | | | | | | | | | | |
| o1/clean/sep2/random | cue | 32/32 | 78.9 [65.7–90.8] | 77.9 / 0.0 | 10 | 10713 | 6 / 1 / 0 | 21/32 | 6.2 / 6.0 | 100.0 | 29903 | 9% | 66% | 97% | 10% | 3/32 | FAIL |
| o1/clean/sep4/linear | none | not run | | | | | | | | | | | | | | | | | |
| o1/clean/sep4/linear | cue | 32/32 | 80.2 [70.8–88.6] | 78.8 / 0.0 | 15 | 9730 | 14 / 1 / 0 | 17/32 | 3.4 / 8.2 | 100.0 | 9730 | 9% | 53% | 56% | 0% | 3/32 | FAIL |
| o1/clean/sep4/circular | none | not run | | | | | | | | | | | | | | | | | |
| o1/clean/sep4/circular | cue | 32/32 | 66.4 [50.8–81.7] | 65.6 / 0.0 | 11 | 17557 | 0 / 0 / 0 | 21/32 | 4.1 / 6.5 | 100.0 | 17557 | 9% | 66% | 100% | N/A | 3/32 | FAIL |
| o1/clean/sep4/figure8 | none | not run | | | | | | | | | | | | | | | | | |
| o1/clean/sep4/figure8 | cue | 32/32 | 52.2 [34.7–68.4] | 50.0 / 0.0 | 16 | 24441 | 0 / 0 / 0 | 16/32 | 3.0 / 8.0 | 100.0 | 24441 | 9% | 50% | 97% | 0% | 3/32 | FAIL |
| o1/clean/sep4/random | none | not run | | | | | | | | | | | | | | | | | |
| o1/clean/sep4/random | cue | 32/32 | 86.8 [77.2–95.1] | 85.5 / 0.0 | 10 | 6656 | 8 / 1 / 0 | 22/32 | 4.3 / 8.3 | 100.0 | 6656 | 9% | 69% | 72% | 0% | 3/32 | FAIL |
| o1/gauss10/sep1/linear | none | not run | | | | | | | | | | | | | | | | | |
| o1/gauss10/sep1/linear | cue | 32/32 | 74.9 [62.7–85.8] | 74.1 / 0.0 | 14 | 12411 | 12 / 1 / 0 | 18/32 | 8.6 / 9.4 | 100.0 | 45969 | 9% | 56% | 100% | 8% | 3/32 | (fail) |
| o1/gauss10/sep1/circular | none | not run | | | | | | | | | | | | | | | | | |
| o1/gauss10/sep1/circular | cue | 32/32 | 68.7 [52.8–84.3] | 68.8 / 0.0 | 10 | 16263 | 0 / 0 / 0 | 22/32 | 6.3 / 6.9 | 100.0 | 48558 | 13% | 69% | 100% | N/A | 3/32 | (fail) |
| o1/gauss10/sep1/figure8 | none | not run | | | | | | | | | | | | | | | | | |
| o1/gauss10/sep1/figure8 | cue | 32/32 | 68.4 [52.7–83.7] | 68.4 / 0.0 | 11 | 16123 | 1 / 1 / 0 | 21/32 | 7.6 / 7.6 | 100.0 | 49297 | 9% | 66% | 100% | 0% | 3/32 | (fail) |
| o1/gauss10/sep1/random | none | not run | | | | | | | | | | | | | | | | | |
| o1/gauss10/sep1/random | cue | 32/32 | 78.0 [65.4–89.5] | 77.6 / 0.0 | 12 | 11130 | 9 / 1 / 0 | 20/32 | 7.8 / 4.9 | 100.0 | 46882 | 13% | 63% | 100% | 10% | 3/32 | (fail) |
| o1/gauss10/sep2/linear | none | not run | | | | | | | | | | | | | | | | | |
| o1/gauss10/sep2/linear | cue | 32/32 | 77.9 [63.6–89.9] | 76.8 / 0.0 | 10 | 10907 | 5 / 1 / 0 | 22/32 | 8.6 / 8.9 | 100.0 | 31422 | 9% | 69% | 94% | 11% | 3/32 | (fail) |
| o1/gauss10/sep2/circular | none | not run | | | | | | | | | | | | | | | | | |
| o1/gauss10/sep2/circular | cue | 32/32 | 69.0 [52.8–84.6] | 68.8 / 0.0 | 10 | 16114 | 0 / 0 / 0 | 22/32 | 6.3 / 6.7 | 100.0 | 34551 | 9% | 69% | 100% | N/A | 3/32 | (fail) |
| o1/gauss10/sep2/figure8 | none | not run | | | | | | | | | | | | | | | | | |
| o1/gauss10/sep2/figure8 | cue | 32/32 | 60.2 [43.8–75.4] | 59.0 / 0.0 | 14 | 20308 | 1 / 1 / 0 | 18/32 | 5.1 / 9.2 | 100.0 | 37163 | 9% | 56% | 100% | 0% | 3/32 | (fail) |
| o1/gauss10/sep2/random | none | not run | | | | | | | | | | | | | | | | | |
| o1/gauss10/sep2/random | cue | 32/32 | 78.9 [64.8–90.6] | 77.9 / 0.0 | 10 | 10710 | 6 / 1 / 0 | 21/32 | 6.2 / 6.0 | 100.0 | 29905 | 9% | 66% | 97% | 10% | 3/32 | (fail) |
| o1/gauss10/sep4/linear | none | not run | | | | | | | | | | | | | | | | | |
| o1/gauss10/sep4/linear | cue | 32/32 | 80.2 [70.4–88.7] | 78.7 / 0.0 | 15 | 9729 | 14 / 1 / 0 | 17/32 | 3.4 / 8.2 | 100.0 | 9729 | 9% | 53% | 56% | 0% | 3/32 | (fail) |
| o1/gauss10/sep4/circular | none | not run | | | | | | | | | | | | | | | | | |
| o1/gauss10/sep4/circular | cue | 32/32 | 66.4 [48.3–81.9] | 65.6 / 0.0 | 11 | 17557 | 0 / 0 / 0 | 21/32 | 4.1 / 6.5 | 100.0 | 17557 | 9% | 66% | 100% | N/A | 3/32 | (fail) |
| o1/gauss10/sep4/figure8 | none | not run | | | | | | | | | | | | | | | | | |
| o1/gauss10/sep4/figure8 | cue | 32/32 | 52.5 [35.9–69.6] | 50.3 / 0.0 | 16 | 24196 | 1 / 1 / 0 | 16/32 | 3.0 / 8.0 | 100.0 | 24196 | 9% | 50% | 97% | 0% | 3/32 | (fail) |
| o1/gauss10/sep4/random | none | not run | | | | | | | | | | | | | | | | | |
| o1/gauss10/sep4/random | cue | 32/32 | 86.8 [77.0–94.9] | 85.5 / 0.0 | 10 | 6669 | 8 / 1 / 0 | 22/32 | 4.4 / 8.3 | 100.0 | 6669 | 9% | 69% | 72% | 0% | 3/32 | (fail) |

**O1 verdict (pre-registered rule, clean cells, cue arm): FAIL** — 0/12 clean cells pass.

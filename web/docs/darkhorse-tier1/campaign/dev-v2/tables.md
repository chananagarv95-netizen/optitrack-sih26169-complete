# Tables — darkhorse-tier1-dev

Engine `fsoc-e87a6062a225995b` · 95 cells · 1256 runs (planned 1256) · plan written 2026-09-29T07:29:45.126Z · recompute & verify: not run · SIMULATED

## A. Pooled by stratum and arm (95 % Clopper–Pearson on pooled runs)

| Stratum | Arm | Runs | Overall PASS | Acq ≤ 2 s | Err ≤ 10 px | Loss < 5 % | Reacq ≤ 1 s | Core FPS ≥ 20 | TV lock % (median) | Accepted true detections | Wrong-target / pointing locks | Contradictions |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| occlusion | cgt | 160 | 8 % [4–13] (n=160) | 25 % [19–32] (n=160) | 49 % [41–57] (n=160) | 33 % [26–41] (n=160) | 60 % [48–72] (n=70) | 100 % [98–100] (n=160) | 20.7 | 100 % | NaN / NaN | 0 |
| jitter | baseline | 176 | 5 % [2–9] (n=176) | 7 % [4–12] (n=176) | 11 % [7–17] (n=176) | 11 % [7–16] (n=176) | 23 % [5–54] (n=13) | 100 % [98–100] (n=176) | 0.0 | 69 % | NaN / NaN | 0 |
| occlusion | baseline | 160 | 8 % [4–13] (n=160) | 25 % [19–32] (n=160) | 43 % [35–51] (n=160) | 33 % [25–40] (n=160) | 40 % [28–52] (n=70) | 100 % [98–100] (n=160) | 20.7 | 100 % | NaN / NaN | 0 |
| noise | baseline | 64 | 19 % [10–30] (n=64) | 22 % [13–34] (n=64) | 52 % [39–64] (n=64) | 52 % [39–64] (n=64) | N/A | 73 % [61–84] (n=64) | 18.0 | 100 % | NaN / NaN | 0 |
| atmosphere | cgt | 40 | 25 % [13–41] (n=40) | 25 % [13–41] (n=40) | 63 % [46–77] (n=40) | 63 % [46–77] (n=40) | N/A | 100 % [91–100] (n=40) | 42.3 | 100 % | NaN / NaN | 0 |
| nominal | cgt | 48 | 25 % [14–40] (n=48) | 25 % [14–40] (n=48) | 56 % [41–71] (n=48) | 56 % [41–71] (n=48) | N/A | 100 % [93–100] (n=48) | 19.2 | 100 % | NaN / NaN | 0 |
| atmosphere | baseline | 40 | 25 % [13–41] (n=40) | 25 % [13–41] (n=40) | 63 % [46–77] (n=40) | 63 % [46–77] (n=40) | N/A | 100 % [91–100] (n=40) | 42.3 | 100 % | NaN / NaN | 0 |
| platform | baseline | 20 | 5 % [0–25] (n=20) | 15 % [3–38] (n=20) | 10 % [1–32] (n=20) | 40 % [19–64] (n=20) | 0 % [0–98] (n=1) | 100 % [83–100] (n=20) | 0.0 | 98 % | NaN / NaN | 0 |
| hardening | baseline_pristine_detector | 16 | 0 % [0–21] (n=16) | 0 % [0–21] (n=16) | 0 % [0–21] (n=16) | 0 % [0–21] (n=16) | N/A | 100 % [79–100] (n=16) | 0.0 | 100 % | NaN / NaN | 0 |
| platform | cgt | 20 | 5 % [0–25] (n=20) | 15 % [3–38] (n=20) | 10 % [1–32] (n=20) | 40 % [19–64] (n=20) | 0 % [0–98] (n=1) | 100 % [83–100] (n=20) | 0.0 | 100 % | NaN / NaN | 0 |
| occlusion | cgt_predicted_centre | 160 | 8 % [4–13] (n=160) | 25 % [19–32] (n=160) | 49 % [41–57] (n=160) | 33 % [26–41] (n=160) | 60 % [48–72] (n=70) | 100 % [98–100] (n=160) | 20.7 | 100 % | NaN / NaN | 0 |
| jitter | cgt | 176 | 5 % [2–9] (n=176) | 14 % [9–20] (n=176) | 11 % [7–16] (n=176) | 57 % [50–65] (n=176) | N/A | 100 % [98–100] (n=176) | 17.7 | 100 % | NaN / NaN | 0 |
| combined | cgt | 16 | 0 % [0–21] (n=16) | 13 % [2–38] (n=16) | 0 % [0–21] (n=16) | 19 % [4–46] (n=16) | 40 % [5–85] (n=5) | 63 % [35–85] (n=16) | 0.0 | 100 % | NaN / NaN | 0 |
| nominal | baseline | 48 | 25 % [14–40] (n=48) | 25 % [14–40] (n=48) | 56 % [41–71] (n=48) | 56 % [41–71] (n=48) | N/A | 100 % [93–100] (n=48) | 19.2 | 100 % | NaN / NaN | 0 |
| noise | cgt | 64 | 19 % [10–30] (n=64) | 22 % [13–34] (n=64) | 52 % [39–64] (n=64) | 52 % [39–64] (n=64) | N/A | 73 % [61–84] (n=64) | 18.0 | 100 % | NaN / NaN | 0 |
| rectangle | baseline | 8 | 25 % [3–65] (n=8) | 25 % [3–65] (n=8) | 75 % [35–97] (n=8) | 75 % [35–97] (n=8) | N/A | 100 % [63–100] (n=8) | 49.7 | 100 % | NaN / NaN | 0 |
| combined | baseline | 16 | 0 % [0–21] (n=16) | 0 % [0–21] (n=16) | 6 % [0–30] (n=16) | 0 % [0–21] (n=16) | 0 % [0–71] (n=3) | 56 % [30–80] (n=16) | 0.0 | 64 % | NaN / NaN | 0 |
| rectangle | cgt | 8 | 25 % [3–65] (n=8) | 25 % [3–65] (n=8) | 75 % [35–97] (n=8) | 75 % [35–97] (n=8) | N/A | 100 % [63–100] (n=8) | 49.7 | 100 % | NaN / NaN | 0 |
| hardening | baseline | 16 | 25 % [7–52] (n=16) | 25 % [7–52] (n=16) | 56 % [30–80] (n=16) | 56 % [30–80] (n=16) | N/A | 100 % [79–100] (n=16) | 19.4 | 100 % | NaN / NaN | 0 |

## B. Paired deltas (arm − baseline), pooled over the cells of each stratum; mean over (cell, seed) pairs, 95 % percentile bootstrap

| Stratum | Comparison | Pairs | Overall pass Δ (pts) | Loss < 5 % pass Δ (pts) | Reacq ≤ 1 s pass Δ (pts) | TV lock Δ (pts) | Recovery after return Δ (s) | Wrong-target locks Δ |
|---|---|---|---|---|---|---|---|---|
| hardening | baseline − baseline_pristine_detector | 16 | 25 [6, 50] (n=16) | 56 [31, 81] (n=16) | — | 36.6 [18.8, 55.8] (n=16) | — | NaN [NaN, NaN] (n=16) |
| nominal | cgt − baseline | 48 | 0 [0, 0] (n=48) | 0 [0, 0] (n=48) | — | 0.0 [0.0, 0.0] (n=48) | — | NaN [NaN, NaN] (n=48) |
| rectangle | cgt − baseline | 8 | 0 [0, 0] (n=8) | 0 [0, 0] (n=8) | — | -0.1 [-0.1, 0.0] (n=8) | — | NaN [NaN, NaN] (n=8) |
| noise | cgt − baseline | 64 | 0 [0, 0] (n=64) | 0 [0, 0] (n=64) | — | -0.0 [-0.0, -0.0] (n=64) | — | NaN [NaN, NaN] (n=64) |
| jitter | cgt − baseline | 176 | 0 [0, 0] (n=176) | 47 [39, 54] (n=176) | — | 28.1 [22.7, 33.3] (n=176) | — | NaN [NaN, NaN] (n=176) |
| atmosphere | cgt − baseline | 40 | 0 [0, 0] (n=40) | 0 [0, 0] (n=40) | — | -0.0 [-0.0, 0.0] (n=40) | — | NaN [NaN, NaN] (n=40) |
| platform | cgt − baseline | 20 | 0 [0, 0] (n=20) | 0 [-20, 20] (n=20) | — | -5.8 [-16.9, 3.5] (n=20) | — | NaN [NaN, NaN] (n=20) |
| occlusion | cgt − baseline | 160 | 0 [0, 0] (n=160) | 1 [0, 2] (n=160) | 20 [11, 30] (n=70) | -0.5 [-0.8, -0.3] (n=160) | 0.16 [0.10, 0.23] (n=70) | NaN [NaN, NaN] (n=160) |
| occlusion | cgt_predicted_centre − baseline | 160 | 0 [0, 0] (n=160) | 1 [0, 2] (n=160) | 20 [11, 30] (n=70) | -0.5 [-0.7, -0.2] (n=160) | 0.17 [0.11, 0.23] (n=70) | NaN [NaN, NaN] (n=160) |
| combined | cgt − baseline | 16 | 0 [0, 0] (n=16) | 19 [0, 38] (n=16) | 33 [0, 100] (n=3) | 19.4 [5.3, 36.2] (n=16) | 0.24 [-0.03, 0.57] (n=3) | NaN [NaN, NaN] (n=16) |

## C. Failure classification by PS row (all runs, all arms)

| Row | PASS | FEASIBILITY_FAIL (envelope: unreachable) | IN_ENVELOPE_FAILURE (tracker) | ENVELOPE_CONTRADICTION | N/A |
|---|---|---|---|---|---|
| PS-16 acquisition | 244 | 0 | 1012 | 0 | 0 |
| PS-17 tracking error | 459 | 208 | 589 | 0 | 0 |
| PS-18 target loss | 488 | 129 | 639 | 0 | 0 |
| PS-19 reacquisition | 117 | 98 | 18 | 0 | 1023 |
| PS-20 processing | 1209 | 0 | 47 | 0 | 0 |

| First-failure cause | Runs |
|---|---|
| PS-16 acquisition · NEVER_ACQUIRED | 620 |
| PS-16 acquisition · ACQUISITION_LATE | 392 |
| PS-18 target loss · LOSS_OVER_5_PERCENT | 76 |
| PS-17 tracking error · ERROR_ABOVE_10PX_WHILE_TRACKING | 34 |

## D. Envelope labels per PS row (DERIVED, per run)

| Row | FEASIBLE | UNKNOWN | INFEASIBLE_UNDER_ASSUMPTIONS |
|---|---|---|---|
| PS-16 acquisition | 104 | 1152 | 0 |
| PS-17 tracking error | 728 | 320 | 208 |
| PS-18 target loss | 0 | 1127 | 129 |
| PS-19 reacquisition | 0 | 1158 | 98 |
| PS-20 processing | 0 | 1256 | 0 |

| Row | FEASIBLE and measured PASS | FEASIBLE and measured FAIL |
|---|---|---|
| PS-16 acquisition | 82 | 22 |
| PS-17 tracking error | 332 | 396 |
| PS-18 target loss | 0 | 0 |
| PS-19 reacquisition | 0 | 0 |
| PS-20 processing | 0 | 0 |

## E. Core processing FPS per run (this machine, 6 parallel campaign workers; timing-dependent)

min 9 · p5 26 · median 122 · p95 172 · runs below 20 FPS: 47/1256

| Stratum / case | Median core FPS |
|---|---|
| occlusion / occ0.5 | 132 |
| jitter / J10 | 104 |
| occlusion / occ0.25 | 137 |
| noise / sp05-roi | 21 |
| occlusion / occ1 | 135 |
| jitter / J15 | 108 |
| atmosphere / contrast0.2-veil40 | 131 |
| nominal / size5 | 125 |
| nominal / size10 | 124 |
| atmosphere / haze | 127 |
| platform / figure8-20 | 138 |
| hardening / size10 | 145 |
| platform / linear20 | 135 |
| jitter / J5 | 107 |
| occlusion / occ2 | 136 |
| jitter / J0 | 107 |
| atmosphere / low_light | 129 |
| noise / sp10-roi | 20 |
| occlusion / occ3 | 134 |
| combined / moderate | 97 |
| combined / max | 17 |
| atmosphere / fog | 123 |
| jitter / J20-bounded-step | 120 |
| nominal / size20 | 123 |
| platform / circular20 | 136 |
| noise / gauss10 | 67 |
| rectangle / 20x5 | 141 |
| platform / linear10 | 139 |
| noise / sp10-median3 | 13 |
| jitter / J20 | 105 |
| noise / sp10-raw | 49 |
| noise / poisson1 | 25 |
| noise / gauss5 | 78 |
| platform / random20 | 137 |
| noise / gauss20 | 60 |
| rectangle / 5x20 | 144 |
| atmosphere / rain | 132 |

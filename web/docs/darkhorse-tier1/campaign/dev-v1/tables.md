# Tables — darkhorse-tier1-dev

Engine `fsoc-1482943ae62b32a5` · 95 cells · 1256 runs (planned 1256) · plan written 2026-09-29T06:55:41.690Z · recompute & verify: not run · SIMULATED

## A. Pooled by stratum and arm (95 % Clopper–Pearson on pooled runs)

| Stratum | Arm | Runs | Overall PASS | Acq ≤ 2 s | Err ≤ 10 px | Loss < 5 % | Reacq ≤ 1 s | Core FPS ≥ 20 | TV lock % (median) | Accepted true detections | Wrong-target / pointing locks | Contradictions |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| occlusion | cgt_predicted_centre | 160 | 8 % [4–13] (n=160) | 25 % [19–32] (n=160) | 44 % [37–52] (n=160) | 33 % [26–41] (n=160) | 60 % [48–72] (n=70) | 100 % [98–100] (n=160) | 20.7 | 100 % | NaN / NaN | 15 |
| jitter | baseline | 176 | 5 % [2–9] (n=176) | 7 % [4–12] (n=176) | 11 % [7–17] (n=176) | 11 % [7–16] (n=176) | 23 % [5–54] (n=13) | 100 % [98–100] (n=176) | 0.0 | 69 % | NaN / NaN | 0 |
| occlusion | cgt | 160 | 8 % [4–13] (n=160) | 25 % [19–32] (n=160) | 44 % [37–52] (n=160) | 33 % [26–41] (n=160) | 60 % [48–72] (n=70) | 100 % [98–100] (n=160) | 20.7 | 100 % | NaN / NaN | 15 |
| nominal | baseline | 48 | 25 % [14–40] (n=48) | 25 % [14–40] (n=48) | 56 % [41–71] (n=48) | 56 % [41–71] (n=48) | N/A | 100 % [93–100] (n=48) | 19.2 | 100 % | NaN / NaN | 0 |
| jitter | cgt | 176 | 3 % [1–7] (n=176) | 12 % [8–18] (n=176) | 9 % [5–14] (n=176) | 55 % [47–62] (n=176) | N/A | 100 % [98–100] (n=176) | 13.6 | 100 % | NaN / NaN | 0 |
| occlusion | baseline | 160 | 8 % [4–13] (n=160) | 25 % [19–32] (n=160) | 43 % [35–51] (n=160) | 33 % [25–40] (n=160) | 40 % [28–52] (n=70) | 100 % [98–100] (n=160) | 20.7 | 100 % | NaN / NaN | 15 |
| platform | baseline | 20 | 5 % [0–25] (n=20) | 15 % [3–38] (n=20) | 10 % [1–32] (n=20) | 40 % [19–64] (n=20) | 0 % [0–98] (n=1) | 100 % [83–100] (n=20) | 0.0 | 98 % | NaN / NaN | 0 |
| nominal | cgt | 48 | 17 % [7–30] (n=48) | 25 % [14–40] (n=48) | 46 % [31–61] (n=48) | 54 % [39–69] (n=48) | N/A | 100 % [93–100] (n=48) | 18.2 | 100 % | NaN / NaN | 0 |
| rectangle | cgt | 8 | 13 % [0–53] (n=8) | 25 % [3–65] (n=8) | 63 % [24–91] (n=8) | 75 % [35–97] (n=8) | N/A | 100 % [63–100] (n=8) | 49.7 | 100 % | NaN / NaN | 0 |
| noise | baseline | 64 | 22 % [13–34] (n=64) | 22 % [13–34] (n=64) | 52 % [39–64] (n=64) | 52 % [39–64] (n=64) | N/A | 98 % [92–100] (n=64) | 18.0 | 100 % | NaN / NaN | 0 |
| atmosphere | baseline | 40 | 25 % [13–41] (n=40) | 25 % [13–41] (n=40) | 63 % [46–77] (n=40) | 63 % [46–77] (n=40) | N/A | 100 % [91–100] (n=40) | 42.3 | 100 % | NaN / NaN | 0 |
| combined | cgt | 16 | 0 % [0–21] (n=16) | 13 % [2–38] (n=16) | 0 % [0–21] (n=16) | 6 % [0–30] (n=16) | 0 % [0–60] (n=4) | 50 % [25–75] (n=16) | 0.0 | 100 % | NaN / NaN | 0 |
| atmosphere | cgt | 40 | 25 % [13–41] (n=40) | 25 % [13–41] (n=40) | 63 % [46–77] (n=40) | 63 % [46–77] (n=40) | N/A | 100 % [91–100] (n=40) | 42.3 | 100 % | NaN / NaN | 0 |
| platform | cgt | 20 | 0 % [0–17] (n=20) | 15 % [3–38] (n=20) | 0 % [0–17] (n=20) | 25 % [9–49] (n=20) | 0 % [0–84] (n=2) | 100 % [83–100] (n=20) | 0.0 | 100 % | NaN / NaN | 0 |
| noise | cgt | 64 | 22 % [13–34] (n=64) | 22 % [13–34] (n=64) | 52 % [39–64] (n=64) | 52 % [39–64] (n=64) | N/A | 98 % [92–100] (n=64) | 18.0 | 100 % | NaN / NaN | 0 |
| hardening | baseline | 16 | 25 % [7–52] (n=16) | 25 % [7–52] (n=16) | 56 % [30–80] (n=16) | 56 % [30–80] (n=16) | N/A | 100 % [79–100] (n=16) | 19.4 | 100 % | NaN / NaN | 0 |
| hardening | baseline_pristine_detector | 16 | 0 % [0–21] (n=16) | 0 % [0–21] (n=16) | 0 % [0–21] (n=16) | 0 % [0–21] (n=16) | N/A | 100 % [79–100] (n=16) | 0.0 | 100 % | NaN / NaN | 0 |
| combined | baseline | 16 | 0 % [0–21] (n=16) | 0 % [0–21] (n=16) | 6 % [0–30] (n=16) | 0 % [0–21] (n=16) | 0 % [0–71] (n=3) | 56 % [30–80] (n=16) | 0.0 | 64 % | NaN / NaN | 0 |
| rectangle | baseline | 8 | 25 % [3–65] (n=8) | 25 % [3–65] (n=8) | 75 % [35–97] (n=8) | 75 % [35–97] (n=8) | N/A | 100 % [63–100] (n=8) | 49.7 | 100 % | NaN / NaN | 0 |

## B. Paired deltas (arm − baseline), pooled over the cells of each stratum; mean over (cell, seed) pairs, 95 % percentile bootstrap

| Stratum | Comparison | Pairs | Overall pass Δ (pts) | Loss < 5 % pass Δ (pts) | Reacq ≤ 1 s pass Δ (pts) | TV lock Δ (pts) | Recovery after return Δ (s) | Wrong-target locks Δ |
|---|---|---|---|---|---|---|---|---|
| hardening | baseline − baseline_pristine_detector | 16 | 25 [6, 50] (n=16) | 56 [31, 81] (n=16) | — | 36.6 [18.8, 55.8] (n=16) | NaN [NaN, NaN] (n=16) | NaN [NaN, NaN] (n=16) |
| nominal | cgt − baseline | 48 | -8 [-17, -2] (n=48) | -2 [-6, 0] (n=48) | — | -1.0 [-2.9, 0.0] (n=48) | NaN [NaN, NaN] (n=48) | NaN [NaN, NaN] (n=48) |
| rectangle | cgt − baseline | 8 | -13 [-38, 0] (n=8) | 0 [0, 0] (n=8) | — | -0.1 [-0.1, 0.0] (n=8) | NaN [NaN, NaN] (n=8) | NaN [NaN, NaN] (n=8) |
| noise | cgt − baseline | 64 | 0 [0, 0] (n=64) | 0 [0, 0] (n=64) | — | -0.0 [-0.0, -0.0] (n=64) | NaN [NaN, NaN] (n=64) | NaN [NaN, NaN] (n=64) |
| jitter | cgt − baseline | 176 | -1 [-3, 0] (n=176) | 44 [36, 51] (n=176) | — | 25.4 [20.5, 30.4] (n=176) | NaN [NaN, NaN] (n=176) | NaN [NaN, NaN] (n=176) |
| atmosphere | cgt − baseline | 40 | 0 [0, 0] (n=40) | 0 [0, 0] (n=40) | — | -0.0 [-0.0, 0.0] (n=40) | NaN [NaN, NaN] (n=40) | NaN [NaN, NaN] (n=40) |
| platform | cgt − baseline | 20 | -5 [-15, 0] (n=20) | -15 [-35, 5] (n=20) | — | -12.8 [-24.6, -2.1] (n=20) | NaN [NaN, NaN] (n=20) | NaN [NaN, NaN] (n=20) |
| occlusion | cgt − baseline | 160 | 0 [-3, 3] (n=160) | 1 [0, 2] (n=160) | 20 [11, 30] (n=70) | -0.2 [-0.4, -0.0] (n=160) | NaN [NaN, NaN] (n=160) | NaN [NaN, NaN] (n=160) |
| occlusion | cgt_predicted_centre − baseline | 160 | 0 [-3, 3] (n=160) | 1 [0, 2] (n=160) | 20 [11, 30] (n=70) | -0.2 [-0.4, -0.0] (n=160) | NaN [NaN, NaN] (n=160) | NaN [NaN, NaN] (n=160) |
| combined | cgt − baseline | 16 | 0 [0, 0] (n=16) | 6 [0, 19] (n=16) | 0 [0, 0] (n=3) | 18.1 [4.7, 33.8] (n=16) | NaN [NaN, NaN] (n=16) | NaN [NaN, NaN] (n=16) |

## C. Failure classification by PS row (all runs, all arms)

| Row | PASS | FEASIBILITY_FAIL (envelope: unreachable) | IN_ENVELOPE_FAILURE (tracker) | ENVELOPE_CONTRADICTION | N/A |
|---|---|---|---|---|---|
| PS-16 acquisition | 241 | 0 | 1015 | 0 | 0 |
| PS-17 tracking error | 434 | 208 | 614 | 0 | 0 |
| PS-18 target loss | 432 | 259 | 520 | 45 | 0 |
| PS-19 reacquisition | 115 | 98 | 20 | 0 | 1023 |
| PS-20 processing | 1239 | 0 | 17 | 0 | 0 |

| First-failure cause | Runs |
|---|---|
| PS-16 acquisition · NEVER_ACQUIRED | 629 |
| PS-16 acquisition · ACQUISITION_LATE | 386 |
| PS-18 target loss · LOSS_OVER_5_PERCENT | 76 |
| PS-17 tracking error · ERROR_ABOVE_10PX_WHILE_TRACKING | 39 |

## D. Envelope labels per PS row (DERIVED, per run)

| Row | FEASIBLE | UNKNOWN | INFEASIBLE_UNDER_ASSUMPTIONS |
|---|---|---|---|
| PS-16 acquisition | 104 | 1152 | 0 |
| PS-17 tracking error | 728 | 320 | 208 |
| PS-18 target loss | 0 | 952 | 304 |
| PS-19 reacquisition | 0 | 1024 | 232 |
| PS-20 processing | 0 | 1256 | 0 |

| Row | FEASIBLE and measured PASS | FEASIBLE and measured FAIL |
|---|---|---|
| PS-16 acquisition | 80 | 24 |
| PS-17 tracking error | 331 | 397 |
| PS-18 target loss | 0 | 0 |
| PS-19 reacquisition | 0 | 0 |
| PS-20 processing | 0 | 0 |

## E. Core processing FPS per run (this machine, 6 parallel campaign workers; timing-dependent)

min 14 · p5 45 · median 144 · p95 219 · runs below 20 FPS: 17/1256

| Stratum / case | Median core FPS |
|---|---|
| occlusion / occ0.5 | 147 |
| occlusion / occ2 | 149 |
| jitter / J5 | 150 |
| occlusion / occ0.25 | 147 |
| nominal / size20 | 202 |
| platform / random20 | 143 |
| nominal / size5 | 204 |
| jitter / J10 | 142 |
| jitter / J20-bounded-step | 136 |
| rectangle / 20x5 | 240 |
| jitter / J20 | 136 |
| jitter / J15 | 141 |
| noise / sp10-roi | 36 |
| atmosphere / haze | 142 |
| noise / gauss10 | 124 |
| combined / max | 17 |
| occlusion / occ1 | 147 |
| jitter / J0 | 148 |
| platform / circular20 | 141 |
| occlusion / occ3 | 145 |
| atmosphere / fog | 144 |
| noise / sp10-raw | 86 |
| atmosphere / rain | 146 |
| nominal / size10 | 210 |
| platform / linear10 | 150 |
| noise / sp05-roi | 36 |
| hardening / size10 | 218 |
| combined / moderate | 93 |
| noise / poisson1 | 42 |
| noise / sp10-median3 | 22 |
| noise / gauss5 | 131 |
| platform / linear20 | 150 |
| noise / gauss20 | 112 |
| atmosphere / contrast0.2-veil40 | 133 |
| atmosphere / low_light | 142 |
| platform / figure8-20 | 152 |
| rectangle / 5x20 | 241 |

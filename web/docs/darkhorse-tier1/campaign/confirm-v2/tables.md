# Tables — darkhorse-tier1-confirm

Engine `fsoc-220b710ae742cd8f` · 99 cells · 3380 runs (planned 3380) · plan written 2026-09-29T08:31:26.839Z · recompute & verify: VERIFIED, 3380 raw logs, 0 differences (2026-09-29T09:08:38.370Z) · SIMULATED

## A. Pooled by stratum and arm (95 % Clopper–Pearson on pooled runs)

| Stratum | Arm | Runs | Overall PASS | Acq ≤ 2 s | Err ≤ 10 px | Loss < 5 % | Reacq ≤ 1 s | Core FPS ≥ 20 | TV lock % (median) | Accepted true detections | Wrong-target / pointing locks | Contradictions |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| jitter | cgt | 440 | 1 % [0–2] (n=440) | 3 % [2–5] (n=440) | 10 % [8–14] (n=440) | 52 % [47–57] (n=440) | N/A | 100 % [99–100] (n=440) | 6.2 | 100 % | 0 / 0 | 0 |
| nominal | baseline | 120 | 0 % [0–3] (n=120) | 0 % [0–3] (n=120) | 63 % [53–71] (n=120) | 63 % [53–71] (n=120) | N/A | 100 % [97–100] (n=120) | 26.7 | 100 % | 0 / 0 | 0 |
| occlusion | cgt_covariance_search | 480 | 1 % [1–3] (n=480) | 5 % [3–7] (n=480) | 45 % [40–49] (n=480) | 28 % [24–32] (n=480) | 52 % [45–59] (n=197) | 100 % [99–100] (n=480) | 10.2 | 100 % | 0 / 0 | 0 |
| occlusion | cgt | 480 | 1 % [1–3] (n=480) | 5 % [3–7] (n=480) | 45 % [40–49] (n=480) | 28 % [24–32] (n=480) | 52 % [45–59] (n=197) | 100 % [99–100] (n=480) | 10.2 | 100 % | 0 / 0 | 0 |
| atmosphere | cgt | 100 | 0 % [0–4] (n=100) | 0 % [0–4] (n=100) | 65 % [55–74] (n=100) | 65 % [55–74] (n=100) | N/A | 100 % [96–100] (n=100) | 60.8 | 100 % | 0 / 0 | 0 |
| jitter | baseline | 440 | 1 % [0–2] (n=440) | 2 % [1–3] (n=440) | 10 % [8–13] (n=440) | 10 % [8–13] (n=440) | 36 % [21–53] (n=39) | 100 % [99–100] (n=440) | 0.0 | 69 % | 0 / 0 | 0 |
| combined | cgt | 40 | 0 % [0–9] (n=40) | 0 % [0–9] (n=40) | 0 % [0–9] (n=40) | 18 % [7–33] (n=40) | 46 % [19–75] (n=13) | 53 % [36–68] (n=40) | 0.0 | 100 % | 0 / 0 | 0 |
| occlusion | baseline | 480 | 1 % [1–3] (n=480) | 5 % [3–7] (n=480) | 44 % [40–49] (n=480) | 25 % [22–30] (n=480) | 35 % [28–42] (n=197) | 100 % [99–100] (n=480) | 10.2 | 100 % | 0 / 0 | 0 |
| combined | baseline | 40 | 0 % [0–9] (n=40) | 0 % [0–9] (n=40) | 3 % [0–13] (n=40) | 0 % [0–9] (n=40) | 14 % [0–58] (n=7) | 53 % [36–68] (n=40) | 0.0 | 60 % | 0 / 0 | 0 |
| nominal | cgt | 120 | 0 % [0–3] (n=120) | 0 % [0–3] (n=120) | 63 % [53–71] (n=120) | 63 % [53–71] (n=120) | N/A | 100 % [97–100] (n=120) | 26.7 | 100 % | 0 / 0 | 0 |
| platform | baseline | 50 | 0 % [0–7] (n=50) | 2 % [0–11] (n=50) | 10 % [3–22] (n=50) | 48 % [34–63] (n=50) | N/A | 100 % [93–100] (n=50) | 0.0 | 100 % | 0 / 0 | 0 |
| noise | baseline | 160 | 0 % [0–2] (n=160) | 0 % [0–2] (n=160) | 55 % [47–63] (n=160) | 55 % [47–63] (n=160) | N/A | 78 % [71–84] (n=160) | 26.4 | 100 % | 0 / 0 | 0 |
| noise | cgt | 160 | 0 % [0–2] (n=160) | 0 % [0–2] (n=160) | 55 % [47–63] (n=160) | 55 % [47–63] (n=160) | N/A | 78 % [71–84] (n=160) | 26.4 | 100 % | 0 / 0 | 0 |
| atmosphere | baseline | 100 | 0 % [0–4] (n=100) | 0 % [0–4] (n=100) | 65 % [55–74] (n=100) | 65 % [55–74] (n=100) | N/A | 100 % [96–100] (n=100) | 60.9 | 100 % | 0 / 0 | 0 |
| platform | cgt | 50 | 0 % [0–7] (n=50) | 2 % [0–11] (n=50) | 8 % [2–19] (n=50) | 50 % [36–64] (n=50) | N/A | 100 % [93–100] (n=50) | 5.1 | 100 % | 0 / 1 | 0 |
| hardening | baseline_pristine_detector | 40 | 0 % [0–9] (n=40) | 0 % [0–9] (n=40) | 0 % [0–9] (n=40) | 0 % [0–9] (n=40) | N/A | 100 % [91–100] (n=40) | 0.0 | 100 % | 0 / 0 | 0 |
| rectangle | baseline | 20 | 0 % [0–17] (n=20) | 0 % [0–17] (n=20) | 65 % [41–85] (n=20) | 65 % [41–85] (n=20) | N/A | 100 % [83–100] (n=20) | 47.8 | 100 % | 0 / 0 | 0 |
| hardening | baseline | 40 | 0 % [0–9] (n=40) | 0 % [0–9] (n=40) | 63 % [46–77] (n=40) | 63 % [46–77] (n=40) | N/A | 100 % [91–100] (n=40) | 29.7 | 100 % | 0 / 0 | 0 |
| rectangle | cgt | 20 | 0 % [0–17] (n=20) | 0 % [0–17] (n=20) | 65 % [41–85] (n=20) | 65 % [41–85] (n=20) | N/A | 100 % [83–100] (n=20) | 47.7 | 100 % | 0 / 0 | 0 |

## B. Paired deltas (arm − baseline), pooled over the cells of each stratum; mean over (cell, seed) pairs, 95 % percentile bootstrap

| Stratum | Comparison | Pairs | Overall pass Δ (pts) | Loss < 5 % pass Δ (pts) | Reacq ≤ 1 s pass Δ (pts) | TV lock Δ (pts) | Recovery after return Δ (s) | Wrong-target locks Δ |
|---|---|---|---|---|---|---|---|---|
| hardening | baseline − baseline_pristine_detector | 40 | 0 [0, 0] (n=40) | 63 [48, 78] (n=40) | — | 38.3 [27.8, 48.7] (n=40) | — | 0.00 [0.00, 0.00] (n=40) |
| nominal | cgt − baseline | 120 | 0 [0, 0] (n=120) | 0 [0, 0] (n=120) | — | -0.0 [-0.0, 0.0] (n=120) | — | 0.00 [0.00, 0.00] (n=120) |
| rectangle | cgt − baseline | 20 | 0 [0, 0] (n=20) | 0 [0, 0] (n=20) | — | -0.0 [-0.1, 0.0] (n=20) | — | 0.00 [0.00, 0.00] (n=20) |
| noise | cgt − baseline | 160 | 0 [0, 0] (n=160) | 0 [0, 0] (n=160) | — | -0.0 [-0.0, 0.0] (n=160) | — | 0.00 [0.00, 0.00] (n=160) |
| jitter | cgt − baseline | 440 | 0 [0, 0] (n=440) | 42 [37, 47] (n=440) | — | 21.2 [18.5, 24.0] (n=440) | — | 0.00 [0.00, 0.00] (n=440) |
| atmosphere | cgt − baseline | 100 | 0 [0, 0] (n=100) | 0 [0, 0] (n=100) | — | 0.0 [-0.0, 0.0] (n=100) | — | 0.00 [0.00, 0.00] (n=100) |
| platform | cgt − baseline | 50 | 0 [0, 0] (n=50) | 2 [0, 6] (n=50) | — | 0.9 [0.0, 2.5] (n=50) | — | 0.00 [0.00, 0.00] (n=50) |
| occlusion | cgt − baseline | 480 | 0 [0, 0] (n=480) | 2 [1, 3] (n=480) | 17 [12, 22] (n=197) | 0.1 [0.0, 0.2] (n=480) | -0.01 [-0.03, -0.00] (n=197) | 0.00 [0.00, 0.00] (n=480) |
| occlusion | cgt_covariance_search − baseline | 480 | 0 [0, 0] (n=480) | 2 [1, 3] (n=480) | 17 [12, 22] (n=197) | 0.1 [0.0, 0.2] (n=480) | -0.01 [-0.03, -0.00] (n=197) | 0.00 [0.00, 0.00] (n=480) |
| combined | cgt − baseline | 40 | 0 [0, 0] (n=40) | 18 [8, 30] (n=40) | 50 [17, 83] (n=6) | 19.0 [10.3, 28.3] (n=40) | -0.86 [-2.56, 0.22] (n=6) | 0.00 [0.00, 0.00] (n=40) |

## C. Failure classification by PS row (all runs, all arms)

| Row | PASS | FEASIBILITY_FAIL (envelope: unreachable) | IN_ENVELOPE_FAILURE (tracker) | ENVELOPE_CONTRADICTION | N/A |
|---|---|---|---|---|---|
| PS-16 acquisition | 95 | 0 | 3285 | 0 | 0 |
| PS-17 tracking error | 1251 | 520 | 1609 | 0 | 0 |
| PS-18 target loss | 1222 | 417 | 1741 | 0 | 0 |
| PS-19 reacquisition | 293 | 319 | 38 | 0 | 2730 |
| PS-20 processing | 3272 | 0 | 108 | 0 | 0 |

| First-failure cause | Runs |
|---|---|
| PS-16 acquisition · NEVER_ACQUIRED | 1684 |
| PS-16 acquisition · ACQUISITION_LATE | 1601 |
| PS-18 target loss · LOSS_OVER_5_PERCENT | 51 |
| PS-17 tracking error · ERROR_ABOVE_10PX_WHILE_TRACKING | 15 |

## D. Envelope labels per PS row (DERIVED, per run)

| Row | FEASIBLE | UNKNOWN | INFEASIBLE_UNDER_ASSUMPTIONS |
|---|---|---|---|
| PS-16 acquisition | 116 | 3264 | 0 |
| PS-17 tracking error | 2000 | 860 | 520 |
| PS-18 target loss | 0 | 2963 | 417 |
| PS-19 reacquisition | 0 | 3061 | 319 |
| PS-20 processing | 0 | 3380 | 0 |

| Row | FEASIBLE and measured PASS | FEASIBLE and measured FAIL |
|---|---|---|
| PS-16 acquisition | 93 | 23 |
| PS-17 tracking error | 983 | 1017 |
| PS-18 target loss | 0 | 0 |
| PS-19 reacquisition | 0 | 0 |
| PS-20 processing | 0 | 0 |

## E. Core processing FPS per run (this machine, 6 parallel campaign workers; timing-dependent)

min 12 · p5 39 · median 129 · p95 191 · runs below 20 FPS: 108/3380

| Stratum / case | Median core FPS |
|---|---|
| jitter / J10 | 129 |
| nominal / size10 | 193 |
| occlusion / occ2 | 126 |
| occlusion / occ0.25 | 132 |
| atmosphere / haze | 144 |
| jitter / J5 | 132 |
| combined / max | 16 |
| jitter / J15 | 128 |
| occlusion / occ3 | 125 |
| occlusion / occ1 | 132 |
| occlusion / occ0.5 | 133 |
| jitter / J20-bounded-step | 127 |
| combined / moderate | 84 |
| occlusion / occ5 | 125 |
| nominal / size20 | 187 |
| jitter / J0 | 134 |
| platform / figure8-20 | 126 |
| noise / gauss5 | 105 |
| noise / sp10-roi | 33 |
| platform / circular20 | 149 |
| jitter / J20 | 127 |
| atmosphere / low_light | 146 |
| noise / sp05-roi | 33 |
| noise / gauss20 | 90 |
| noise / sp10-raw | 65 |
| platform / linear10 | 150 |
| atmosphere / contrast0.2-veil40 | 147 |
| nominal / size5 | 196 |
| hardening / size10 | 179 |
| noise / poisson1 | 36 |
| atmosphere / fog | 143 |
| atmosphere / rain | 144 |
| noise / sp10-median3 | 17 |
| rectangle / 20x5 | 205 |
| rectangle / 5x20 | 202 |
| noise / gauss10 | 97 |
| platform / random20 | 122 |
| platform / linear20 | 137 |

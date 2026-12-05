# Tables — darkhorse-tier1-dev

Engine `fsoc-f6be80408a512658` · 20 cells · 640 runs (planned 640) · plan written 2026-09-29T07:13:45.816Z · recompute & verify: not run · SIMULATED

## A. Pooled by stratum and arm (95 % Clopper–Pearson on pooled runs)

| Stratum | Arm | Runs | Overall PASS | Acq ≤ 2 s | Err ≤ 10 px | Loss < 5 % | Reacq ≤ 1 s | Core FPS ≥ 20 | TV lock % (median) | Accepted true detections | Wrong-target / pointing locks | Contradictions |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| occlusion | baseline | 32 | 0 % [0–11] (n=32) | 25 % [11–43] (n=32) | 25 % [11–43] (n=32) | 19 % [7–36] (n=32) | 0 % [0–26] (n=12) | 100 % [89–100] (n=32) | 19.4 | 100 % | NaN / NaN | 0 |
| nominal | cgt_qmin1_nis138 | 32 | 22 % [9–40] (n=32) | 25 % [11–43] (n=32) | 53 % [35–71] (n=32) | 56 % [38–74] (n=32) | N/A | 100 % [89–100] (n=32) | 19.2 | 100 % | NaN / NaN | 0 |
| nominal | cgt_qmin64_nis92 | 32 | 16 % [5–33] (n=32) | 25 % [11–43] (n=32) | 47 % [29–65] (n=32) | 56 % [38–74] (n=32) | N/A | 100 % [89–100] (n=32) | 19.2 | 100 % | NaN / NaN | 0 |
| jitter | baseline | 8 | 0 % [0–37] (n=8) | 0 % [0–37] (n=8) | 0 % [0–37] (n=8) | 0 % [0–37] (n=8) | N/A | 100 % [63–100] (n=8) | 0.0 | 32 % | NaN / NaN | 0 |
| occlusion | cgt_qmin4_nis138 | 32 | 0 % [0–11] (n=32) | 25 % [11–43] (n=32) | 28 % [14–47] (n=32) | 19 % [7–36] (n=32) | 50 % [21–79] (n=12) | 100 % [89–100] (n=32) | 19.4 | 100 % | NaN / NaN | 0 |
| jitter | cgt_qmin4_nis92 | 8 | 0 % [0–37] (n=8) | 0 % [0–37] (n=8) | 0 % [0–37] (n=8) | 50 % [16–84] (n=8) | N/A | 100 % [63–100] (n=8) | 24.4 | 100 % | NaN / NaN | 0 |
| occlusion | cgt_qmin1_nis138 | 32 | 0 % [0–11] (n=32) | 25 % [11–43] (n=32) | 38 % [21–56] (n=32) | 19 % [7–36] (n=32) | 50 % [21–79] (n=12) | 100 % [89–100] (n=32) | 19.4 | 100 % | NaN / NaN | 0 |
| jitter | cgt_qmin4_nis138 | 8 | 0 % [0–37] (n=8) | 0 % [0–37] (n=8) | 0 % [0–37] (n=8) | 63 % [24–91] (n=8) | N/A | 100 % [63–100] (n=8) | 33.7 | 100 % | NaN / NaN | 0 |
| nominal | cgt_qmin64_nis138 | 32 | 16 % [5–33] (n=32) | 25 % [11–43] (n=32) | 47 % [29–65] (n=32) | 56 % [38–74] (n=32) | N/A | 100 % [89–100] (n=32) | 19.2 | 100 % | NaN / NaN | 0 |
| nominal | cgt_qmin16_nis138 | 32 | 16 % [5–33] (n=32) | 25 % [11–43] (n=32) | 47 % [29–65] (n=32) | 56 % [38–74] (n=32) | N/A | 100 % [89–100] (n=32) | 19.2 | 100 % | NaN / NaN | 0 |
| occlusion | cgt_qmin64_nis138 | 32 | 0 % [0–11] (n=32) | 25 % [11–43] (n=32) | 38 % [21–56] (n=32) | 19 % [7–36] (n=32) | 50 % [21–79] (n=12) | 100 % [89–100] (n=32) | 19.4 | 100 % | NaN / NaN | 0 |
| jitter | cgt_qmin64_nis138 | 8 | 0 % [0–37] (n=8) | 0 % [0–37] (n=8) | 0 % [0–37] (n=8) | 63 % [24–91] (n=8) | N/A | 100 % [63–100] (n=8) | 33.7 | 100 % | NaN / NaN | 0 |
| occlusion | cgt_qmin4_nis92 | 32 | 0 % [0–11] (n=32) | 25 % [11–43] (n=32) | 28 % [14–47] (n=32) | 19 % [7–36] (n=32) | 50 % [21–79] (n=12) | 100 % [89–100] (n=32) | 19.4 | 100 % | NaN / NaN | 0 |
| nominal | baseline | 32 | 25 % [11–43] (n=32) | 25 % [11–43] (n=32) | 56 % [38–74] (n=32) | 56 % [38–74] (n=32) | N/A | 100 % [89–100] (n=32) | 19.2 | 100 % | NaN / NaN | 0 |
| occlusion | cgt_qmin64_nis92 | 32 | 0 % [0–11] (n=32) | 25 % [11–43] (n=32) | 38 % [21–56] (n=32) | 19 % [7–36] (n=32) | 50 % [21–79] (n=12) | 100 % [89–100] (n=32) | 19.4 | 100 % | NaN / NaN | 0 |
| nominal | cgt_qmin4_nis138 | 32 | 19 % [7–36] (n=32) | 25 % [11–43] (n=32) | 50 % [32–68] (n=32) | 56 % [38–74] (n=32) | N/A | 100 % [89–100] (n=32) | 19.2 | 100 % | NaN / NaN | 0 |
| nominal | cgt_qmin4_nis92 | 32 | 19 % [7–36] (n=32) | 25 % [11–43] (n=32) | 50 % [32–68] (n=32) | 56 % [38–74] (n=32) | N/A | 100 % [89–100] (n=32) | 19.2 | 100 % | NaN / NaN | 0 |
| platform | cgt_qmin64_nis138 | 8 | 0 % [0–37] (n=8) | 13 % [0–53] (n=8) | 0 % [0–37] (n=8) | 13 % [0–53] (n=8) | 0 % [0–84] (n=2) | 100 % [63–100] (n=8) | 0.0 | 100 % | NaN / NaN | 0 |
| occlusion | cgt_qmin16_nis138 | 32 | 0 % [0–11] (n=32) | 25 % [11–43] (n=32) | 28 % [14–47] (n=32) | 19 % [7–36] (n=32) | 50 % [21–79] (n=12) | 100 % [89–100] (n=32) | 19.4 | 100 % | NaN / NaN | 0 |
| jitter | cgt_qmin64_nis92 | 8 | 0 % [0–37] (n=8) | 0 % [0–37] (n=8) | 0 % [0–37] (n=8) | 50 % [16–84] (n=8) | N/A | 100 % [63–100] (n=8) | 24.4 | 100 % | NaN / NaN | 0 |
| jitter | cgt_qmin16_nis92 | 8 | 0 % [0–37] (n=8) | 0 % [0–37] (n=8) | 0 % [0–37] (n=8) | 50 % [16–84] (n=8) | N/A | 100 % [63–100] (n=8) | 24.4 | 100 % | NaN / NaN | 0 |
| occlusion | cgt_qmin16_nis92 | 32 | 0 % [0–11] (n=32) | 25 % [11–43] (n=32) | 28 % [14–47] (n=32) | 19 % [7–36] (n=32) | 50 % [21–79] (n=12) | 100 % [89–100] (n=32) | 19.4 | 100 % | NaN / NaN | 0 |
| platform | cgt_qmin1_nis138 | 8 | 0 % [0–37] (n=8) | 13 % [0–53] (n=8) | 0 % [0–37] (n=8) | 38 % [9–76] (n=8) | N/A | 100 % [63–100] (n=8) | 0.0 | 100 % | NaN / NaN | 0 |
| nominal | cgt_qmin16_nis92 | 32 | 16 % [5–33] (n=32) | 25 % [11–43] (n=32) | 47 % [29–65] (n=32) | 56 % [38–74] (n=32) | N/A | 100 % [89–100] (n=32) | 19.2 | 100 % | NaN / NaN | 0 |
| platform | baseline | 8 | 0 % [0–37] (n=8) | 13 % [0–53] (n=8) | 0 % [0–37] (n=8) | 25 % [3–65] (n=8) | 0 % [0–98] (n=1) | 100 % [63–100] (n=8) | 0.0 | 92 % | NaN / NaN | 0 |
| platform | cgt_qmin16_nis138 | 8 | 0 % [0–37] (n=8) | 13 % [0–53] (n=8) | 0 % [0–37] (n=8) | 13 % [0–53] (n=8) | 0 % [0–84] (n=2) | 100 % [63–100] (n=8) | 0.0 | 100 % | NaN / NaN | 0 |
| platform | cgt_qmin16_nis92 | 8 | 0 % [0–37] (n=8) | 13 % [0–53] (n=8) | 0 % [0–37] (n=8) | 13 % [0–53] (n=8) | 0 % [0–84] (n=2) | 100 % [63–100] (n=8) | 0.0 | 100 % | NaN / NaN | 0 |
| platform | cgt_qmin4_nis92 | 8 | 0 % [0–37] (n=8) | 13 % [0–53] (n=8) | 0 % [0–37] (n=8) | 13 % [0–53] (n=8) | 0 % [0–84] (n=2) | 100 % [63–100] (n=8) | 0.0 | 100 % | NaN / NaN | 0 |
| jitter | cgt_qmin16_nis138 | 8 | 0 % [0–37] (n=8) | 0 % [0–37] (n=8) | 0 % [0–37] (n=8) | 63 % [24–91] (n=8) | N/A | 100 % [63–100] (n=8) | 33.7 | 100 % | NaN / NaN | 0 |
| platform | cgt_qmin4_nis138 | 8 | 0 % [0–37] (n=8) | 13 % [0–53] (n=8) | 0 % [0–37] (n=8) | 13 % [0–53] (n=8) | 0 % [0–84] (n=2) | 100 % [63–100] (n=8) | 0.0 | 100 % | NaN / NaN | 0 |
| jitter | cgt_qmin1_nis138 | 8 | 0 % [0–37] (n=8) | 0 % [0–37] (n=8) | 0 % [0–37] (n=8) | 63 % [24–91] (n=8) | N/A | 100 % [63–100] (n=8) | 33.7 | 100 % | NaN / NaN | 0 |
| platform | cgt_qmin64_nis92 | 8 | 0 % [0–37] (n=8) | 13 % [0–53] (n=8) | 0 % [0–37] (n=8) | 13 % [0–53] (n=8) | 0 % [0–84] (n=2) | 100 % [63–100] (n=8) | 0.0 | 100 % | NaN / NaN | 0 |

## B. Paired deltas (arm − baseline), pooled over the cells of each stratum; mean over (cell, seed) pairs, 95 % percentile bootstrap

| Stratum | Comparison | Pairs | Overall pass Δ (pts) | Loss < 5 % pass Δ (pts) | Reacq ≤ 1 s pass Δ (pts) | TV lock Δ (pts) | Recovery after return Δ (s) | Wrong-target locks Δ |
|---|---|---|---|---|---|---|---|---|
| nominal | cgt_qmin64_nis138 − baseline | 32 | -9 [-22, 0] (n=32) | 0 [0, 0] (n=32) | — | 0.0 [0.0, 0.0] (n=32) | NaN [NaN, NaN] (n=32) | NaN [NaN, NaN] (n=32) |
| nominal | cgt_qmin16_nis138 − baseline | 32 | -9 [-22, 0] (n=32) | 0 [0, 0] (n=32) | — | 0.0 [0.0, 0.0] (n=32) | NaN [NaN, NaN] (n=32) | NaN [NaN, NaN] (n=32) |
| nominal | cgt_qmin4_nis138 − baseline | 32 | -6 [-16, 0] (n=32) | 0 [0, 0] (n=32) | — | 0.0 [0.0, 0.0] (n=32) | NaN [NaN, NaN] (n=32) | NaN [NaN, NaN] (n=32) |
| nominal | cgt_qmin1_nis138 − baseline | 32 | -3 [-9, 0] (n=32) | 0 [0, 0] (n=32) | — | 0.0 [0.0, 0.0] (n=32) | NaN [NaN, NaN] (n=32) | NaN [NaN, NaN] (n=32) |
| nominal | cgt_qmin64_nis92 − baseline | 32 | -9 [-22, 0] (n=32) | 0 [0, 0] (n=32) | — | 0.0 [0.0, 0.0] (n=32) | NaN [NaN, NaN] (n=32) | NaN [NaN, NaN] (n=32) |
| nominal | cgt_qmin16_nis92 − baseline | 32 | -9 [-22, 0] (n=32) | 0 [0, 0] (n=32) | — | 0.0 [0.0, 0.0] (n=32) | NaN [NaN, NaN] (n=32) | NaN [NaN, NaN] (n=32) |
| nominal | cgt_qmin4_nis92 − baseline | 32 | -6 [-16, 0] (n=32) | 0 [0, 0] (n=32) | — | 0.0 [0.0, 0.0] (n=32) | NaN [NaN, NaN] (n=32) | NaN [NaN, NaN] (n=32) |
| occlusion | cgt_qmin64_nis138 − baseline | 32 | 0 [0, 0] (n=32) | 0 [0, 0] (n=32) | 50 [25, 75] (n=12) | -0.1 [-0.6, 0.4] (n=32) | NaN [NaN, NaN] (n=32) | NaN [NaN, NaN] (n=32) |
| occlusion | cgt_qmin16_nis138 − baseline | 32 | 0 [0, 0] (n=32) | 0 [0, 0] (n=32) | 50 [25, 75] (n=12) | 0.3 [0.0, 0.8] (n=32) | NaN [NaN, NaN] (n=32) | NaN [NaN, NaN] (n=32) |
| occlusion | cgt_qmin4_nis138 − baseline | 32 | 0 [0, 0] (n=32) | 0 [0, 0] (n=32) | 50 [25, 75] (n=12) | 0.3 [-0.0, 0.8] (n=32) | NaN [NaN, NaN] (n=32) | NaN [NaN, NaN] (n=32) |
| occlusion | cgt_qmin1_nis138 − baseline | 32 | 0 [0, 0] (n=32) | 0 [0, 0] (n=32) | 50 [25, 75] (n=12) | -0.2 [-0.9, 0.4] (n=32) | NaN [NaN, NaN] (n=32) | NaN [NaN, NaN] (n=32) |
| occlusion | cgt_qmin64_nis92 − baseline | 32 | 0 [0, 0] (n=32) | 0 [0, 0] (n=32) | 50 [25, 75] (n=12) | -0.1 [-0.6, 0.4] (n=32) | NaN [NaN, NaN] (n=32) | NaN [NaN, NaN] (n=32) |
| occlusion | cgt_qmin16_nis92 − baseline | 32 | 0 [0, 0] (n=32) | 0 [0, 0] (n=32) | 50 [25, 75] (n=12) | 0.3 [0.0, 0.8] (n=32) | NaN [NaN, NaN] (n=32) | NaN [NaN, NaN] (n=32) |
| occlusion | cgt_qmin4_nis92 − baseline | 32 | 0 [0, 0] (n=32) | 0 [0, 0] (n=32) | 50 [25, 75] (n=12) | 0.3 [-0.0, 0.8] (n=32) | NaN [NaN, NaN] (n=32) | NaN [NaN, NaN] (n=32) |
| jitter | cgt_qmin64_nis138 − baseline | 8 | 0 [0, 0] (n=8) | 63 [25, 88] (n=8) | — | 36.9 [12.8, 60.6] (n=8) | NaN [NaN, NaN] (n=8) | NaN [NaN, NaN] (n=8) |
| jitter | cgt_qmin16_nis138 − baseline | 8 | 0 [0, 0] (n=8) | 63 [25, 88] (n=8) | — | 36.9 [12.8, 60.6] (n=8) | NaN [NaN, NaN] (n=8) | NaN [NaN, NaN] (n=8) |
| jitter | cgt_qmin4_nis138 − baseline | 8 | 0 [0, 0] (n=8) | 63 [25, 88] (n=8) | — | 36.9 [12.8, 60.6] (n=8) | NaN [NaN, NaN] (n=8) | NaN [NaN, NaN] (n=8) |
| jitter | cgt_qmin1_nis138 − baseline | 8 | 0 [0, 0] (n=8) | 63 [25, 88] (n=8) | — | 36.9 [12.8, 60.6] (n=8) | NaN [NaN, NaN] (n=8) | NaN [NaN, NaN] (n=8) |
| jitter | cgt_qmin64_nis92 − baseline | 8 | 0 [0, 0] (n=8) | 50 [13, 88] (n=8) | — | 33.8 [10.3, 57.6] (n=8) | NaN [NaN, NaN] (n=8) | NaN [NaN, NaN] (n=8) |
| jitter | cgt_qmin16_nis92 − baseline | 8 | 0 [0, 0] (n=8) | 50 [13, 88] (n=8) | — | 33.8 [10.3, 57.6] (n=8) | NaN [NaN, NaN] (n=8) | NaN [NaN, NaN] (n=8) |
| jitter | cgt_qmin4_nis92 − baseline | 8 | 0 [0, 0] (n=8) | 50 [13, 88] (n=8) | — | 33.8 [10.3, 57.6] (n=8) | NaN [NaN, NaN] (n=8) | NaN [NaN, NaN] (n=8) |
| platform | cgt_qmin64_nis138 − baseline | 8 | 0 [0, 0] (n=8) | -13 [-50, 25] (n=8) | — | -7.0 [-20.7, 4.1] (n=8) | NaN [NaN, NaN] (n=8) | NaN [NaN, NaN] (n=8) |
| platform | cgt_qmin16_nis138 − baseline | 8 | 0 [0, 0] (n=8) | -13 [-50, 25] (n=8) | — | -7.0 [-20.7, 4.1] (n=8) | NaN [NaN, NaN] (n=8) | NaN [NaN, NaN] (n=8) |
| platform | cgt_qmin4_nis138 − baseline | 8 | 0 [0, 0] (n=8) | -13 [-50, 25] (n=8) | — | -7.0 [-20.7, 4.1] (n=8) | NaN [NaN, NaN] (n=8) | NaN [NaN, NaN] (n=8) |
| platform | cgt_qmin1_nis138 − baseline | 8 | 0 [0, 0] (n=8) | 13 [0, 38] (n=8) | — | 2.1 [0.0, 6.2] (n=8) | NaN [NaN, NaN] (n=8) | NaN [NaN, NaN] (n=8) |
| platform | cgt_qmin64_nis92 − baseline | 8 | 0 [0, 0] (n=8) | -13 [-50, 25] (n=8) | — | -7.0 [-20.7, 4.1] (n=8) | NaN [NaN, NaN] (n=8) | NaN [NaN, NaN] (n=8) |
| platform | cgt_qmin16_nis92 − baseline | 8 | 0 [0, 0] (n=8) | -13 [-50, 25] (n=8) | — | -7.0 [-20.7, 4.1] (n=8) | NaN [NaN, NaN] (n=8) | NaN [NaN, NaN] (n=8) |
| platform | cgt_qmin4_nis92 − baseline | 8 | 0 [0, 0] (n=8) | -13 [-50, 25] (n=8) | — | -7.0 [-20.7, 4.1] (n=8) | NaN [NaN, NaN] (n=8) | NaN [NaN, NaN] (n=8) |

## C. Failure classification by PS row (all runs, all arms)

| Row | PASS | FEASIBILITY_FAIL (envelope: unreachable) | IN_ENVELOPE_FAILURE (tracker) | ENVELOPE_CONTRADICTION | N/A |
|---|---|---|---|---|---|
| PS-16 acquisition | 136 | 0 | 504 | 0 | 0 |
| PS-17 tracking error | 207 | 64 | 369 | 0 | 0 |
| PS-18 target loss | 235 | 96 | 309 | 0 | 0 |
| PS-19 reacquisition | 42 | 54 | 13 | 0 | 531 |
| PS-20 processing | 640 | 0 | 0 | 0 | 0 |

| First-failure cause | Runs |
|---|---|
| PS-16 acquisition · NEVER_ACQUIRED | 296 |
| PS-16 acquisition · ACQUISITION_LATE | 208 |
| PS-18 target loss · LOSS_OVER_5_PERCENT | 64 |
| PS-17 tracking error · ERROR_ABOVE_10PX_WHILE_TRACKING | 25 |

## D. Envelope labels per PS row (DERIVED, per run)

| Row | FEASIBLE | UNKNOWN | INFEASIBLE_UNDER_ASSUMPTIONS |
|---|---|---|---|
| PS-16 acquisition | 0 | 640 | 0 |
| PS-17 tracking error | 384 | 192 | 64 |
| PS-18 target loss | 0 | 544 | 96 |
| PS-19 reacquisition | 0 | 586 | 54 |
| PS-20 processing | 0 | 640 | 0 |

| Row | FEASIBLE and measured PASS | FEASIBLE and measured FAIL |
|---|---|---|
| PS-16 acquisition | 0 | 0 |
| PS-17 tracking error | 146 | 238 |
| PS-18 target loss | 0 | 0 |
| PS-19 reacquisition | 0 | 0 |
| PS-20 processing | 0 | 0 |

## E. Core processing FPS per run (this machine, 6 parallel campaign workers; timing-dependent)

min 123 · p5 146 · median 190 · p95 261 · runs below 20 FPS: 0/640

| Stratum / case | Median core FPS |
|---|---|
| occlusion / occ1 | 193 |
| nominal / size20 | 194 |
| nominal / size10 | 181 |
| jitter / J10 | 194 |
| occlusion / occ2 | 178 |
| platform / linear20 | 186 |
| platform / random20 | 210 |

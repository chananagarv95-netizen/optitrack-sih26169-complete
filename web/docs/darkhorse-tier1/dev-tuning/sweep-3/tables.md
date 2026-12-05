# Tables — darkhorse-tier1-dev

Engine `fsoc-18e8a3722dd46532` · 25 cells · 800 runs (planned 800) · plan written 2026-09-29T08:22:28.886Z · recompute & verify: not run · SIMULATED

## A. Pooled by stratum and arm (95 % Clopper–Pearson on pooled runs)

| Stratum | Arm | Runs | Overall PASS | Acq ≤ 2 s | Err ≤ 10 px | Loss < 5 % | Reacq ≤ 1 s | Core FPS ≥ 20 | TV lock % (median) | Accepted true detections | Wrong-target / pointing locks | Contradictions |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| occlusion | cgt_hold_predicted_centre | 160 | 3 % [1–6] (n=160) | 25 % [19–32] (n=160) | 43 % [35–51] (n=160) | 24 % [18–32] (n=160) | 40 % [28–52] (n=70) | 100 % [98–100] (n=160) | 20.1 | 100 % | 0 / 0 | 0 |
| occlusion | cgt_trigger0.5 | 160 | 3 % [1–6] (n=160) | 25 % [19–32] (n=160) | 48 % [40–56] (n=160) | 24 % [18–32] (n=160) | 40 % [28–52] (n=70) | 100 % [98–100] (n=160) | 19.3 | 100 % | 0 / 0 | 0 |
| occlusion | baseline | 160 | 3 % [1–6] (n=160) | 25 % [19–32] (n=160) | 43 % [35–51] (n=160) | 24 % [17–31] (n=160) | 20 % [11–31] (n=70) | 100 % [98–100] (n=160) | 20.2 | 100 % | 0 / 0 | 0 |
| occlusion | cgt_hold | 160 | 3 % [1–6] (n=160) | 25 % [19–32] (n=160) | 43 % [35–51] (n=160) | 24 % [18–32] (n=160) | 40 % [28–52] (n=70) | 100 % [98–100] (n=160) | 20.1 | 100 % | 0 / 0 | 0 |
| platform | baseline | 8 | 0 % [0–37] (n=8) | 0 % [0–37] (n=8) | 0 % [0–37] (n=8) | 0 % [0–37] (n=8) | 0 % [0–98] (n=1) | 100 % [63–100] (n=8) | 0.0 | 25 % | 0 / 0 | 0 |
| jitter | baseline | 32 | 0 % [0–11] (n=32) | 0 % [0–11] (n=32) | 0 % [0–11] (n=32) | 0 % [0–11] (n=32) | N/A | 100 % [89–100] (n=32) | 0.0 | 30 % | 0 / 0 | 0 |
| jitter | cgt_hold | 32 | 0 % [0–11] (n=32) | 9 % [2–25] (n=32) | 0 % [0–11] (n=32) | 69 % [50–84] (n=32) | N/A | 100 % [89–100] (n=32) | 23.2 | 100 % | 0 / 0 | 0 |
| jitter | cgt_hold_predicted_centre | 32 | 0 % [0–11] (n=32) | 9 % [2–25] (n=32) | 0 % [0–11] (n=32) | 69 % [50–84] (n=32) | N/A | 100 % [89–100] (n=32) | 23.2 | 100 % | 0 / 0 | 0 |
| platform | cgt_trigger0.5 | 8 | 0 % [0–37] (n=8) | 0 % [0–37] (n=8) | 0 % [0–37] (n=8) | 13 % [0–53] (n=8) | N/A | 100 % [63–100] (n=8) | 0.0 | 100 % | 0 / 0 | 0 |
| jitter | cgt_trigger0.5 | 32 | 0 % [0–11] (n=32) | 9 % [2–25] (n=32) | 0 % [0–11] (n=32) | 66 % [47–81] (n=32) | N/A | 100 % [89–100] (n=32) | 20.9 | 100 % | 0 / 0 | 0 |
| platform | cgt_hold_predicted_centre | 8 | 0 % [0–37] (n=8) | 0 % [0–37] (n=8) | 0 % [0–37] (n=8) | 13 % [0–53] (n=8) | N/A | 100 % [63–100] (n=8) | 0.0 | 100 % | 0 / 0 | 0 |
| platform | cgt_hold | 8 | 0 % [0–37] (n=8) | 0 % [0–37] (n=8) | 0 % [0–37] (n=8) | 13 % [0–53] (n=8) | N/A | 100 % [63–100] (n=8) | 0.0 | 100 % | 0 / 0 | 0 |

## B. Paired deltas (arm − baseline), pooled over the cells of each stratum; mean over (cell, seed) pairs, 95 % percentile bootstrap

| Stratum | Comparison | Pairs | Overall pass Δ (pts) | Loss < 5 % pass Δ (pts) | Reacq ≤ 1 s pass Δ (pts) | TV lock Δ (pts) | Recovery after return Δ (s) | Wrong-target locks Δ |
|---|---|---|---|---|---|---|---|---|
| occlusion | cgt_trigger0.5 − baseline | 160 | 0 [-2, 2] (n=160) | 1 [0, 2] (n=160) | 20 [11, 30] (n=70) | -0.6 [-0.9, -0.3] (n=160) | 0.17 [0.11, 0.24] (n=70) | 0.00 [0.00, 0.00] (n=160) |
| occlusion | cgt_hold − baseline | 160 | 0 [-2, 2] (n=160) | 1 [0, 2] (n=160) | 20 [11, 30] (n=70) | 0.1 [-0.1, 0.3] (n=160) | 0.02 [-0.02, 0.06] (n=70) | 0.00 [0.00, 0.00] (n=160) |
| occlusion | cgt_hold_predicted_centre − baseline | 160 | 0 [-2, 2] (n=160) | 1 [0, 2] (n=160) | 20 [11, 30] (n=70) | 0.1 [-0.1, 0.3] (n=160) | 0.02 [-0.02, 0.06] (n=70) | 0.00 [0.00, 0.00] (n=160) |
| jitter | cgt_trigger0.5 − baseline | 32 | 0 [0, 0] (n=32) | 66 [47, 81] (n=32) | — | 34.9 [22.9, 47.1] (n=32) | — | 0.00 [0.00, 0.00] (n=32) |
| jitter | cgt_hold − baseline | 32 | 0 [0, 0] (n=32) | 69 [53, 84] (n=32) | — | 35.6 [23.7, 47.4] (n=32) | — | 0.00 [0.00, 0.00] (n=32) |
| jitter | cgt_hold_predicted_centre − baseline | 32 | 0 [0, 0] (n=32) | 69 [53, 84] (n=32) | — | 35.6 [23.7, 47.4] (n=32) | — | 0.00 [0.00, 0.00] (n=32) |
| platform | cgt_trigger0.5 − baseline | 8 | 0 [0, 0] (n=8) | 13 [0, 38] (n=8) | — | 2.1 [-0.1, 6.3] (n=8) | — | 0.00 [0.00, 0.00] (n=8) |
| platform | cgt_hold − baseline | 8 | 0 [0, 0] (n=8) | 13 [0, 38] (n=8) | — | 2.1 [-0.1, 6.3] (n=8) | — | 0.00 [0.00, 0.00] (n=8) |
| platform | cgt_hold_predicted_centre − baseline | 8 | 0 [0, 0] (n=8) | 13 [0, 38] (n=8) | — | 2.1 [-0.1, 6.3] (n=8) | — | 0.00 [0.00, 0.00] (n=8) |

## C. Failure classification by PS row (all runs, all arms)

| Row | PASS | FEASIBILITY_FAIL (envelope: unreachable) | IN_ENVELOPE_FAILURE (tracker) | ENVELOPE_CONTRADICTION | N/A |
|---|---|---|---|---|---|
| PS-16 acquisition | 169 | 0 | 631 | 0 | 0 |
| PS-17 tracking error | 281 | 128 | 391 | 0 | 0 |
| PS-18 target loss | 223 | 225 | 352 | 0 | 0 |
| PS-19 reacquisition | 98 | 182 | 1 | 0 | 519 |
| PS-20 processing | 800 | 0 | 0 | 0 | 0 |

| First-failure cause | Runs |
|---|---|
| PS-16 acquisition · NEVER_ACQUIRED | 351 |
| PS-16 acquisition · ACQUISITION_LATE | 280 |
| PS-18 target loss · LOSS_OVER_5_PERCENT | 128 |
| PS-17 tracking error · ERROR_ABOVE_10PX_WHILE_TRACKING | 25 |

## D. Envelope labels per PS row (DERIVED, per run)

| Row | FEASIBLE | UNKNOWN | INFEASIBLE_UNDER_ASSUMPTIONS |
|---|---|---|---|
| PS-16 acquisition | 100 | 700 | 0 |
| PS-17 tracking error | 480 | 192 | 128 |
| PS-18 target loss | 0 | 575 | 225 |
| PS-19 reacquisition | 0 | 618 | 182 |
| PS-20 processing | 0 | 800 | 0 |

| Row | FEASIBLE and measured PASS | FEASIBLE and measured FAIL |
|---|---|---|
| PS-16 acquisition | 86 | 14 |
| PS-17 tracking error | 172 | 308 |
| PS-18 target loss | 0 | 0 |
| PS-19 reacquisition | 0 | 0 |
| PS-20 processing | 0 | 0 |

## E. Core processing FPS per run (this machine, 6 parallel campaign workers; timing-dependent)

min 68 · p5 89 · median 148 · p95 212 · runs below 20 FPS: 0/800

| Stratum / case | Median core FPS |
|---|---|
| occlusion / occ2 | 151 |
| occlusion / occ3 | 150 |
| occlusion / occ5 | 144 |
| platform / random20 | 158 |
| occlusion / occ1 | 152 |
| occlusion / occ0.5 | 146 |
| jitter / J20 | 137 |
| jitter / J10 | 144 |

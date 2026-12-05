# Phase 4D — operating-point study of the cold-search speed (Phase 5)

**Date:** 2026-10-03.

**Label:** SIMULATED (physical smear).

**Pre-registration:** entry 4D-1 (`docs/phase4d/PREREGISTRATION_4D.md`). The rules, seeds and model predictions were frozen before the run.

**Full tables:** `docs/phase4d/results/P5_OPERATING_POINT.md`.

**Model check:** `docs/phase4d/results/MODEL_VALIDATION_P5_PRELIM.md`.

## Design

| Item | Value |
|---|---|
| Runs | 3,600 on fresh seeds 106000–106049 (50) × motions linear and figure-8 |
| Tree | Frozen `optitrack-web-PHASE4D-RUN`; recompute-and-verify **3,600 raw logs, 0 differences** |
| Configuration | PS profile, CGT, lawnmower, derived tolerance L (38 px at a 10 °/s actuator, 22 px at 5 °/s); commanded speed via `cgt.search_speed_deg_s` |
| Groups | 10 °/s actuator × speed {3 … 10} °/s × σ {0, 10, 20} DN; 5 °/s actuator × speed {2 … 5} × σ {0, 10, 20} |
| Statistics | Paired by (cell, seed); seed-clustered 95 % CIs |
| Optimum region | The speeds whose paired RMST difference from the best speed has a CI containing 0 |

## Results (10 °/s actuator)

**What each cell shows:** P(acq ≤ 2 s) / RMST(15 s) / P(acq ≤ 15 s), and in brackets the per-visible-frame detection while SCANNING · the median smear in px.

| Speed °/s | σ 0 | σ 10 | σ 20 |
|---|---|---|---|
| 3 | 13 % / 8.54 / 85 % (99 % · 10) | 13 % / 8.54 / 84 % (98 % · 10) | 3 % / 9.70 / 80 % (57 % · 10) |
| 4 | 22 % / 7.39 / 97 % (96 % · 14) | 22 % / 7.39 / 97 % (95 % · 14) | 0 % / **8.73** / 96 % (56 % · 14) |
| 5 | **28 %** / 6.40 / 100 % (99 % · 17) | 20 % / 6.61 / 100 % (84 % · 17) | 4 % / 9.65 / 75 % (87 % · 17) |
| 6 | 27 % / 5.66 / 100 % (100 % · 21) | 13 % / 6.35 / 100 % (58 % · 20) | 3 % / 10.66 / 56 % (74 % · 20) |
| 7 | 25 % / 5.10 / 100 % (98 % · 23) | 13 % / **5.60** / 100 % (62 % · 23) | 7 % / 10.88 / 53 % (10 % · 23) |
| 8 | 24 % / 4.57 / 100 % (93 % · 30) | 8 % / 5.69 / 100 % (76 % · 29) | 0 % / 10.71 / 55 % (7 % · 26) |
| 9 | 14 % / 4.68 / 100 % (74 % · 32) | 8 % / 8.10 / 73 % (85 % · 31) | 8 % / 9.74 / 59 % (9 % · 30) |
| 10 | 14 % / **4.44** / 100 % (72 % · 32) | 8 % / 8.34 / 67 % (83 % · 32) | 8 % / 8.39 / 67 % (11 % · 32) |

### Decisions (pre-registered rules)

| Group | RMST-optimal speed | Optimum region | Interior optimum? | P(≤ 2 s) best (region) |
|---|---|---|---|---|
| 10 °/s, σ 0 | 10 | {8, 10} | NO: faster is better up to the limit | 5 °/s (4–8) |
| 10 °/s, σ 10 | **7** | **{7, 8}** | **YES**: both 3 and 10 °/s are worse (CI excludes 0) | 4 °/s (3–7) |
| 10 °/s, σ 20 | 10 | **{3, 4, 10}**: two separate regions | NO | 9 °/s (3, 5–7, 9, 10) |
| 5 °/s, σ 0 | 5 | {5} | NO | 5 (4, 5) |
| 5 °/s, σ 10 | 5 | {5} | NO | 5 (2, 4, 5) |
| 5 °/s, σ 20 | 4 | {4, 5} | NO | 2 (2, 5) |

**Pre-registered test of the Phase 4B / 4C hypothesis "optimum 5.5 ± 1.5 °/s" (σ 20, 10 °/s actuator): NOT SUPPORTED.**
- The measured optimum region is {3, 4, 10} °/s.
- 6–8 °/s is the **worst** band (10.66–10.88 s) against 8.39 s at 10 °/s and 8.73 s at 4 °/s. 3 and 5 °/s sit between (9.70 / 9.65 s).

### Other recorded quantities (all speeds)

| Quantity | Result |
|---|---|
| False locks | **0 in all 36 cells** (3,600 runs) |
| Wrong-target locks | 0 |
| Tracking after lock | Median truth RMS 1.2–1.4 px in every cell (PS-17's 10 px limit is met whenever the run locks; the PS-17 / PS-18 pass rates equal P(acq ≤ 15 s)) |
| Visibility → lock | Median 1.07–1.17 s wherever the sweep confirms in passing. It rises to 1.3–4.0 s where it cannot (σ 20 at 5–9 °/s). |
| Detector load (accepted SCANNING frames per run) | 1.2–2.3 in confirmable cells, against **11–17 per run in the pile-up band**: σ 10 at 9–10 °/s, σ 20 at 5–6 °/s (Phase 4C A3 P1) |

## What this shows

1. **An optimum region exists, but it is not universal.** It depends on the noise:
   - **σ 0:** faster is better, all the way to the actuator limit. There is no observability penalty within 10 °/s.
   - **σ 10 DN:** a genuine interior optimum at 7–8 °/s, just below the confirmation edge (s_c ≈ 28 px; 8 °/s ≈ 26–30 px). Sweeping at the 10 °/s limit costs **+2.7 s RMST** (8.34 vs 5.60 s) and drops P(≤ 15 s) from 100 % to 67 %.
   - **σ 20 DN:** two separate good regions.
     - Slow (3–4 °/s): the sweep confirms in passing.
     - Fast (10 °/s): the sweep does not detect at all, but reaches lane ends, where it decelerates and confirms, sooner.
     - The middle (6–8 °/s) is the worst. This repeats the Phase 4C A3 P2 finding on fresh seeds: the region just past the detection edge is the worst place to operate.
2. **The P(≤ 2 s) optimum differs from the RMST optimum.** Short-horizon acquisition favours moderate speeds (4–5 °/s), because confirmation in the first lane matters more than coverage later.
3. **A 5 °/s actuator** (the PS default) operates at or just below its limit at every noise level tested. The trade-off only bites with a faster actuator.

## Model (feasibility engine v1.1) on these fresh seeds

These are the pre-registered tests, here on Phase 5 cells only. The full test pools the Phase 4 cells (`docs/PHASE4D_ACQUISITION_MODEL.md` §7).

| Test | Result |
|---|---|
| F1 first visibility exact | **3,600 / 3,600** |
| F2 RMST rank correlation | **ρ = 0.965** (≥ 0.9) |
| F3 \|RMST residual\| ≤ 1 s | **36 / 36** cells |
| F4 P(≤ 2 s) within max(5 pp, 2 SE) | **34 / 36** (σ 20 at 3 °/s under both actuators: predicted 9.9 %, measured 3.0 %) |
| F5 predicted optimum inside the measured region | **6 / 6**, including the σ 20 two-region shape (predicted best 10 °/s, with 3–4 °/s close) |
| F6 blur bias | slope −0.0114 s/px [−0.0233, −0.0038]: **PASS** by the pre-registered magnitude rule (\|slope\| ≤ 0.03), **but the CI excludes 0**. A small systematic over-prediction of RMST grows with smear (≈ −0.35 s at 32 px). |
| Label contradictions (COVERAGE_LIMITED yet measured ≤ 2 s) | **0** |

# Phase 4D — search and acquisition strategies (Phase 4, with the Phase 6 candidate hold)

**Date:** 2026-10-03.

**Label:** SIMULATED (physical smear).

**Pre-registration:** `docs/phase4d/PREREGISTRATION_4D.md`, entries 4D-1, 4D-1a, 4D-2, 4D-3.

**Full tables:**
- `docs/phase4d/results/P4_SEARCH_4D1.md`
- `docs/phase4d/results/P4_HOLD_4D2.md`
- `docs/phase4d/results/P4_ROBUST_4D3.md`

## Design

| Grid | Arms | Strata | Runs |
|---|---|---|---|
| **4D-1** | A lawnmower (current), B constant-speed spiral, C uncertainty-aware greedy (probability-weighted, uniform PS prior), D lawnmower + PTOS fast centring | slew 5 / 10 °/s × σ 0 / 10 / 20 DN; jitter 10 px/frame; platform 10 px/frame (5 °/s) | 3,840 |
| **4D-2** | lawnmower control; + candidate hold N = 9; + noise-aware speed cap; hold + cap; PTOS + hold + cap | the same 8 strata | 4,800 |
| **4D-3** | lawnmower; PTOS + hold + cap | jitter 20 and platform 20 px/frame × 5 / 10 °/s | 960 |

**Common settings:**
- **Seeds:** fresh 105000–105059 (60), shared by all three grids; motions linear and figure-8.
- **Coarse-to-fine search:** not run. PS row 4 makes the FOV a user setting ("User-defined, Default 4° × 3°"), not something the system changes during a run.

**Where it ran, and integrity:**
- 4D-1 ran on the laptop (`optitrack-web-PHASE4D-RUN`, completed after an interruption, entry 4D-1a).
- Its 10 °/s and platform strata were also run in the cloud (shard B, Node 22): **1,920 / 1,920 runs bit-identical** to the laptop's.
- 4D-2:
  - 10 °/s and platform strata: cloud shard D (2,400 runs, verified 0 differences);
  - 5 °/s strata: laptop, frozen `optitrack-web-PHASE4D-RUN2` (2,400 runs, verified 0 differences).
  - Its lawnmower control is **480 / 480 bit-identical** to 4D-1's lawnmower arm.
- 4D-3: laptop (960 runs, verified 0 differences).
- Cloud chain 4 also completed 4D-2 in full (4,800 runs, "VERIFIED 0 differences"), but its results branch was not pushed. It is not used.

**Statistics:**
- Paired by (cell, seed). Every CI is **seed-clustered** (60 seeds; correction 4C-4).
- **BETTER:** at least one primary metric (P(acq ≤ 2 s), RMST(15 s), P(acq ≤ 15 s)) improves with its CI excluding 0, none worsens, and the guards hold: false + wrong locks per run CI upper ≤ 0.02; early-lock error ≤ +1 px.

## 1. Search patterns and fast centring vs the current lawnmower (4D-1)

| Arm vs lawnmower, pooled over the 6 noise × slew strata | Δ P(acq ≤ 2 s) | Δ RMST s | Δ P(acq ≤ 15 s) | Verdict |
|---|---|---|---|---|
| Constant-speed spiral | −4.9 pp [−13.6, +3.2] | +0.45 [−0.74, +1.68] | −4.4 pp [−10.3, +1.4] | NO DIFFERENCE SHOWN; WORSE in 6 / 8 strata |
| Greedy (probability-weighted) | **−1.1 pp [−2.2, −0.3]** | +0.05 [−0.77, +0.86] | +0.8 pp | **WORSE** pooled |
| **Fast centring (PTOS)** | **+5.3 pp [+2.5, +8.3]** | **−0.25 [−0.27, −0.24]** | 0.0 | **BETTER**: 7 of 8 strata. Platform 10 fails the false-lock guard (+0.008 / run, CI upper 0.025). |

### Per stratum

| Stratum | Lawnmower P≤2 / RMST / P≤15 | Spiral | Greedy | Lawn + PTOS |
|---|---|---|---|---|
| 5 °/s σ 0 | 25.8 % / 6.08 / 98 % | 9.2 / 7.22 / 93 (WORSE) | 25.8 / **4.89** / 98 (BETTER) | **34.2** / 5.79 / 98 (BETTER) |
| 5 °/s σ 10 | 24.2 / 6.21 / 98 | 9.2 / 7.22 / 93 (WORSE) | 24.2 / 5.06 / 98 (n.s.) | **32.5** / 5.93 / 98 (BETTER) |
| 5 °/s σ 20 | 0.0 / 8.71 / 87 | **9.2** / 8.19 / 80 (BETTER on P≤2) | 0.0 / 10.81 / 70 (WORSE) | 6.7 / 8.53 / 87 (BETTER) |
| 10 °/s σ 0 | 20.8 / 4.42 / 100 | 15.0 / 5.33 / 96 (WORSE) | 15.8 / 4.76 / 99 (WORSE) | **29.2** / 4.02 / 100 (BETTER) |
| 10 °/s σ 10 | 14.2 / 8.17 / 70 | 15.0 / **5.84** / 90 (BETTER) | 13.3 / 9.05 / 73 (n.s.) | 14.2 / 7.93 / 70 (BETTER) |
| 10 °/s σ 20 | 13.3 / 10.32 / 50 | 11.7 / 12.78 / 24 (WORSE) | 12.5 / 9.63 / **68** (BETTER on P≤15) | 13.3 / 10.20 / 50 (BETTER) |
| jitter 10 | 2.5 / 7.47 / 98 | 5.8 / 8.05 / 88 (WORSE) | 2.5 / **6.12** / 98 (BETTER) | 3.3 / 7.23 / 98 (BETTER) |
| platform 10 | 22.5 / 6.13 / 98 | 7.5 / 7.44 / 89 (WORSE) | 22.5 / 5.40 / 94 (n.s.) | **31.7** / 5.85 / 98 (guard failed) |

### Secondary metrics

| Metric | Result |
|---|---|
| **First visibility** (median) | Lawnmower 1.67 s at 10 °/s and 2.77 s at 5 °/s; greedy 3.03 s at 5 °/s; constant-speed spiral **3.5–5.5 s**. The spiral's path from the centre is slower to first visibility for this start distribution. |
| **Visibility → lock** | Lawnmower 1.07–1.33 s; PTOS 0.63–1.13 s. |
| **False locks** | 0 everywhere except under platform motion (13–23 events per arm at platform 10). |
| **Wrong-target locks** | 0. |
| **Tracking error after lock** | Median RMS ≈ 1.2–1.4 px everywhere (`P4_SEARCH_4D1.md`). |

## 2. Candidate hold and the noise-aware speed cap (4D-2, Phase 6 integration)

| Arm vs lawnmower, pooled over the 6 noise × slew strata | Δ P(acq ≤ 2 s) | Δ RMST s | Δ P(acq ≤ 15 s) | Verdict |
|---|---|---|---|---|
| **Candidate hold (N = 9)** | **+6.3 pp [+2.5, +10.6]** | **−1.33 [−1.73, −0.96]** | **+8.6 pp [+6.3, +11.3]** | **BETTER** |
| Noise-aware speed cap alone | −2.1 pp [−3.5, −0.8] | −0.73 [−1.11, −0.39] | +11.7 pp | NO DIFFERENCE SHOWN: better RMST and P≤15, worse P≤2 |
| Hold + cap | +3.6 pp [−0.7, +8.3] | −1.51 [−2.03, −1.02] | +14.7 pp | **BETTER** |
| **PTOS + hold + cap** | **+10.7 pp [+6.0, +15.7]** | **−1.81 [−2.34, −1.32]** | **+14.7 pp [+11.0, +18.6]** | **BETTER**: the best measured combination. Platform 10 fails the false-lock guard. |

### Where the hold helps

| Stratum | Lawnmower | + hold | + PTOS + hold + cap | Pile-up per run, lawnmower → hold |
|---|---|---|---|---|
| 10 °/s σ 10 | 14.2 % / 8.17 s / 70 % | 24.2 / **4.33** / 100 | **25.8** / 4.12 / 100 | 11.5 → 2.6 |
| 10 °/s σ 20 | 13.3 / 10.32 / 50 | 20.0 / 8.54 / 61 | 13.3 / **6.97** / 98 | 1.6 → 1.6 (the speed cap is what helps here) |
| 5 °/s σ 20 | 0.0 / 8.71 / 87 | 8.3 / 6.96 / 98 | 13.3 / **6.82** / 98 | 9.1 → 2.4 |
| 5 °/s σ 0 / σ 10 | 25.8 / 6.08 · 24.2 / 6.21 | ≈ unchanged | 35.0 / 5.76 · 35.0 / 5.77 (PTOS) | ≈ 2 |
| jitter 10 | 2.5 / 7.47 / 98 | 9.2 / 7.06 | 13.3 / 6.87 | 2.6 → 2.1 |

- **Mechanism:** the hold removes the accepted-but-unconfirmable pile-up that Phase 4C A3 P1 identified. It stops the sweep on an accepted, not-yet-confirmed candidate, so confirmation happens on a still camera.
- **No extra false or wrong locks** except at platform 10 (+0.008 per run for the combined arm).

## 3. Robustness at the PS maximum (4D-3)

| Stratum | Lawnmower P≤2 / RMST / P≤15 / false-lock events | PTOS + hold + cap | Verdict |
|---|---|---|---|
| jitter 20, 5 °/s | 0.0 % / 10.30 / 78 % / 0 | 0.0 / 9.81 / 79 / 0 | NO DIFFERENCE SHOWN |
| jitter 20, 10 °/s | 0.0 / 7.90 / 94 / 1 | 2.5 / 7.16 / 93 / 0 | BETTER (RMST −0.73 [−1.50, −0.01]) |
| platform 20, 5 °/s | 15.0 / 6.46 / 98 / **56** | 21.7 / 6.10 / 98 / 56 | BETTER |
| platform 20, 10 °/s | 25.8 / 4.89 / 98 / **48** | 34.2 / 3.76 / 99 / **60** | NO DIFFERENCE SHOWN: **false-lock guard failed** (+0.10 / run [0.008, 0.233]) |

**Findings:**
- **PS-max jitter (20 px/frame) defeats ≤ 2 s acquisition for every arm** (0–2.5 %). Visibility → lock grows to 3.2–3.8 s, because the lock criterion (|e| + kσ < 0.11°) is hard to meet under jitter.
- **Strong platform motion produces 48–60 false-lock events per 120 runs for every arm.** This is a disturbance problem that no search strategy fixes.
- The fast-acquisition combination makes platform-20 false locks slightly worse at 10 °/s.

## 4. Conclusions

1. **The current lawnmower stays the best search *pattern*.**
   - The constant-speed spiral is slower to first visibility.
   - Uncertainty-aware greedy cannot exploit the PS's uniform prior. As Bashir & Alouini (2021) predict, adaptive search pays off only with a non-uniform prior or low per-look P_d. Greedy is pooled WORSE on P(≤ 2 s) and wins only in some strata.
2. **The gains come from the stages after first visibility.**

   | Lever | Pooled effect | Mechanism |
   |---|---|---|
   | Fast centring | +5.3 pp P(≤ 2 s) | Halves visibility → lock: 1.1 → 0.6–0.8 s |
   | Candidate hold | +6.3 pp P(≤ 2 s), −1.3 s RMST | Removes the confirmation pile-up |
   | Both + cap | **+10.7 pp P(≤ 2 s), −1.8 s RMST, +14.7 pp within 15 s** | — |

3. **None of this breaks the coverage ceiling.**
   - The best arm reaches 25.8–40 % P(≤ 2 s) at σ ≤ 10.
   - The engine labels 54–99 % of runs COVERAGE_LIMITED.
   - No run so labelled acquired within 2 s, across all 4D grids: **0 label contradictions**.
4. **Promotion:** none to a default, by the Phase 4D rule.
   - **DARKHORSE candidates:** PTOS fast centring; candidate hold; the PTOS + hold + cap combination. Each is BETTER on fresh, paired, seed-clustered evidence.
   - **Shared caveat:** each fails the false-lock guard under platform motion.

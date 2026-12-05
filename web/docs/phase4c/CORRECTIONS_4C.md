# Phase 4C corrections and new findings (append-only)

Continues `docs/phase4b/CORRECTIONS_AND_NEW_FINDINGS.md` (COR-C1 … COR-C6).

## 4C-1 (2026-10-02). P1 as a default change broke reproduction of stored Tier-1 evidence

| Item | Detail |
|---|---|
| Finding | Building P1 (no 24 px smear clamp) as the default made darkhorse-check 47/48: a stored confirm-v2 jitter run no longer re-executed identically |
| Correction | P1 is opt-in (`smear_model: 'physical'`); the default stays the legacy clamp |
| Detail | `docs/phase4c/checks/P1_RESULT.md` (amendment) |

## 4C-2 (2026-10-02). Backend decoder timestamps were 6-decimal text

| Item | Detail |
|---|---|
| Finding | `video-decoder.ts` used ffprobe's `best_effort_timestamp_time` (6 decimals). On CFR 30 fps video this alternated 33.333 / 33.334 ms and broke the 2-frame miss tolerance. |
| Fix | Integer `best_effort_timestamp` × stream `time_base` |
| Pre → post on blink-01 (CGT, default path) | CFR clean: 2-frame drops 13/24 → 0/24, loss 5.86 % → 1.56 %. VFR clean: unchanged (real VFR jitter). VFR noise: loss 9.16 % → 8.38 %. |
| Evidence | `benchmarks/gt-ps-v1/results/phase4c-blink-pts/` |
| Note | The browser path already used exact stts timestamps |

## 4C-3 (2026-10-02). Diagonal slew exceeds the scalar slew used by the derived smear rule

| Item | Detail |
|---|---|
| Finding | Pan and tilt are rate-limited separately, so the boresight moves at up to √2 × the per-axis limit on a diagonal |
| Measured | P1 check: the rendered smear reached 23.2 px at a 5 °/s limit (the derived tolerance is 22 px) |
| Relevance | An input to the acquisition model and to EXP-C1 / B1. No threshold changed. |

## 4C-4 (2026-10-03). The pre-registered bootstrap treats correlated runs as independent

| Item | Detail |
|---|---|
| Finding | `scripts/phase4c/decide.mjs` resamples (cell, seed) units. A seed fixes the target start (`src/sim/scene.ts`, `makeRng(seed ^ 0x26169001)`) for every motion and slew of a campaign, and the deterministic search from screen centre makes early acquisition mostly a function of that start. Units that share a seed are therefore strongly correlated, so the pre-registered CIs are too narrow. |
| Evidence of the dependence | For one nominal condition (5 °/s, σ 0, lawnmower, derived tolerance), P(lock ≤ 2 s) per motion is almost identical within a campaign (A2: 2 / 2 / 2 / 3 of 25; D2: 12 / 12 / 12 / 14 of 33). Across seed sets it ranges 9 % (A2) – 37.9 % (D2). Seeds with the target inside the initial field of view: A2 2/25, D2 4/33, population 7.9 % (10,000 seeds; `research/acquisition-model/posthoc/seed-starts.mjs`). The pooled estimate over 128 seeds is 20.5 %, and D2 is ≈ +2.5 SE (seed luck, not a code difference: A2-dev on the D2 code tree gives 10 %). |
| Check | `scripts/phase4c/cluster-check.mjs` → `docs/phase4c/results/CLUSTER_CHECK.md`: seed-clustered CIs (resampling seeds) for every headline comparison. Point estimates unchanged; CIs 1.5–3 × wider. |
| What changes | **B1 (ii)** (L 38 / 46 beat derived 30 px at 7.5 °/s by −0.088 s): the clustered CI [−0.265, 0.000] does not exclude 0, so the narrow rejection is not robust. **Phase 7**: greedy's RMST gain (−0.81 s) and spiral_cs's penalty (+1.53 s) are not significant under clustering. **D2 5 °/s**: the clustered lower bound is 0.000. |
| What survives | B1 (i) [1.89, 3.80] s; D1 lawn vs spiral at 10 °/s [−4.48, −0.01] s; D1 lawn vs spiral_cs at 10 °/s σ10 [0.04, 5.07] s; A1 v10 − v4 [0.26, 4.79] s; D2 pooled [+2.7, +13.3] pp; **D2 10 °/s sub-pass** [+0.8, +18.9] pp |
| Effect on decisions | No promotion changes: lawnmower stays (greedy also failed P(lock ≤ 2 s)), D2 stays EXPERIMENTAL, and no arm was promoted on a CI that clustering removes. Reports quote both CIs from here on. |
| Absolute levels | P(lock ≤ 2 s) levels are not comparable across campaigns that use different seed sets. Only paired, same-seed differences are interpreted. |
| Pre-registered A3 | `decide-a3.mjs` (entry 3) uses the unit bootstrap for P4, as registered before this finding. The A3 report gives the clustered CI next to it as a sensitivity result. |

## 4C-5 (2026-10-03). The model's discrete-copy photometric term is wrong above ≈ 22 px

| Item | Detail |
|---|---|
| Finding | `research/acquisition-model/model.mjs` computes the streak peak from the renderer's ≤ 7 flux-split copies. Above ≈ 22 px this gives a plateau (P_d 0.29 over 22–27 px at σ 20 DN), but measured acceptance is 0–4 %. The continuous form s_d = b·A₀/(5 σ_tot) = 20.7 px matches the measured 50 % crossing (16–20 px) much better. |
| Effect | Part of the A1 ranking failure: the model predicted an 8.5 °/s optimum against a measured 4 °/s. The A2 / A1 verdicts stand as pre-registered (FAIL); the model file is **not** edited after the fact. |
| Detail | `docs/PHASE4C_ACQUISITION_MODEL_RESULTS.md` §2, §5 |

## 4C-6 (2026-10-03). Two check scripts updated for the opt-in P1 and to protect earlier evidence

| Script | Change | Why |
|---|---|---|
| `scripts/phase4c/p1-smear-identity.mjs` | Optional `P1_POST_SMEAR_MODEL=physical` applies `smear_model` to the POST engine only | After 4C-1 the default is the legacy clamp, so the streak sub-check must select the physical renderer explicitly. With it, the output is byte-identical to the stored P1 result. Without it, 15 / 15 configs are bit-identical to the Phase 4B backend. |
| `scripts/phase4a/portable-test.sh` | Optional `PORTABLE_TEST_OUT` | The default output path is unchanged. The Phase 4C package test writes to `docs/phase4c/checks/final/portable-test.json`, so the Phase 4A evidence file is not overwritten. |

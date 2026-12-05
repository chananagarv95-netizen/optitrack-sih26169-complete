# Phase 5 pre-registration log

This is an append-only log. Entries are written before the runs they govern.

## Entry 5-1 — fast-centring promotion study and search comparison

**Written:** 2026-10-04, before any run.

| Item | Value |
|---|---|
| Grid | `configs/phase5-promotion.json`, SHA-256 `f2bfc2dc82166c0c8109895c25adecba693aa90d20b0b1c8c353f52fd4d7181a` |
| Runs | 4,800 |
| Seeds | **fresh 110000–110049** (50) × motions linear and figure-8 |
| Base | PS profile, `smear_model: 'physical'`, derived tolerance L (22 / 38 px) |
| Strata | slew 5 / 10 °/s × σ 0 / 10 / 20 DN; jitter 10 px/frame; platform linear 10 px/frame (both at 5 °/s) |

**Arms:**

| Arm | Path |
|---|---|
| `prod_baseline` | **Current production GUI path** (PS form default): baseline tracker, derived tolerance |
| `dh_lawn` | **Current DARKHORSE path**: CGT, lawnmower, PID pull-in |
| `dh_lawn_ptos` | Fast centring (PTOS) after first detection |
| `dh_lawn_ptos_hold9` | First *reliable* detection (candidate hold N = 9), then fast centring |
| `dh_spiralcs`, `dh_greedy` | The search comparison (PID) |

**Metrics:**
- **Primary:** P(acq ≤ 2 s), RMST(15 s), P(acq ≤ 15 s) (cold, PS-16 definition).
- **Promotion-specific:**
  - first-visibility → lock time;
  - false-lock + wrong-target events;
  - tracking error (`mean_error_tracking_px`);
  - lock retention (`truth_verified_lock_retention_percent`);
  - actuator command count (`cmdChanges`, `cmdSlewDeg`; reported, with no threshold).

**Statistics:** paired by (cell, seed), seed-clustered 95 % CI (50 seeds).

### Promotion rule (fast centring: arms `dh_lawn_ptos`, `dh_lawn_ptos_hold9` vs `dh_lawn`)

An arm is **PROMOTED** (to the DARKHORSE GUI path: PS form with CGT selected) only if **all** of these hold:

1. **Pooled over the 6 noise × slew strata:**
   - Δ P(acq ≤ 2 s) CI lower bound > 0;
   - **and** Δ mean first-visibility → lock (pairs where both acquired) CI upper bound < 0.
2. **In every one of the 8 strata**, including jitter and platform:
   - Δ (false + wrong) events per run: CI upper bound ≤ 0.02;
   - Δ truth-verified lock retention: CI lower bound ≥ −1.0 pp;
   - Δ mean tracking error (pairs where both locked): CI upper bound ≤ 0.5 px.
3. No new envelope contradictions.

**Tie-break, fixed now:** if both arms qualify, promote the one with the larger pooled Δ P(acq ≤ 2 s); if equal, `dh_lawn_ptos`.

**Production path:** `prod_baseline` is compared and reported. It is **not** changed by this rule: the GUI tracker default stays baseline.

### Search rule (`dh_spiralcs`, `dh_greedy` vs `dh_lawn`)

A pattern replaces the lawnmower only if:
- it is BETTER pooled, by the 4D-1 Phase 4 rule;
- it is not WORSE in any stratum;
- the guards hold.

Full-frame coast search is not part of this study; it stays rejected.

### Model (Phase 4D engine v1.1, frozen; RESEARCH)

**Predictions:** for every CGT arm, computed by `research/acquisition-feasibility/predict.mjs` before the campaign. The predictions file's SHA-256 is appended below by the pipeline, before the first run. `prod_baseline` is excluded: the engine is calibrated for the CGT state machine.

**Falsifiers:**
- F2 ρ ≥ 0.9;
- F3 \|RMST residual\| ≤ 1 s in ≥ 80 % of core cells;
- F4 P(≤ 2 s) within max(5 pp, 2 SE) in ≥ 90 % of core cells.

**Recorded expectation:** F7 (jitter) is expected to FAIL again, because jitter is outside the model's supported domain (`docs/PHASE5_PHYSICS_ACQUISITION_MODEL.md`).

**Appended by the pipeline before the first run, 2026-10-03 23:17:27:** predictions `docs/phase5/model/pred-promotion/predictions.json` SHA-256 `16ea90c105eaff2100ee6092b43d4b3ec68493eb037f68e0cc4019e0bca827cf`. Engine and calibration as in Phase 4D entry 4D-1: engine.mjs `fa5e5640fbac4609…`, calibration `d1b35e2fa6ebcc35…`.

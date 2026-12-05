# Phase 6 pre-registration log

This is an append-only log. Entries are written before the runs they govern.

## Entry 6-1 — held-out validation of the frozen acquisition model

**Written:** 2026-10-04, before any run.

**Model under test (frozen, not changed before or during evaluation):**
- `research/acquisition-feasibility/engine.mjs` SHA-256 `fa5e5640fbac4609…` (v1.1);
- `docs/phase4d/model/calibration.json` `d1b35e2fa6ebcc35…`.

These are the same files pre-registered in Phase 4D entry 4D-1 and Phase 5 entry 5-1.

| Item | Value |
|---|---|
| Grid | `configs/phase6-holdout.json`, SHA-256 `a826a5ed3e2ed2b8f885a4f61b00ec4157828e99ce6c724a993269dcf225d37a` |
| Runs | 2,000 |
| Seeds | **fresh 120000–120049** (50); no earlier campaign used them |
| Base | PS profile, `smear_model: 'physical'`, derived tolerance L (22 / 28 / 38 px at 5 / 7 / 10 °/s) |
| Arms | `dh_lawn` (CGT, lawnmower, PID); `dh_ptos_hold9` (the promoted DARKHORSE path: + PTOS, candidate hold 9) |

**Held-out conditions** (never used for calibration or for any previous validation):

| Condition | Why it is held out |
|---|---|
| 7 °/s actuator | Validations so far used 5 and 10 °/s |
| σ 15 DN | Validations used σ 0 / 10 / 20 |
| Circular and random target motions | Fresh validations (4D-1, 4D-2, 5-1) used linear and figure-8 only |
| Jitter 5 px/frame (probe) | **Outside the domain** (§3 of the model document); placed to locate where the failure begins |

**Strata:** each motion (linear, circular, figure-8, random) × each condition (v7_s0, v7_s10, v5_s15, v10_s15, v5_j5). Core cells: 16 non-jitter strata × 2 arms = **32**. Jitter cells: 4 × 2 = **8**.

**Predictions:** computed by `predict.mjs` before the campaign. The pipeline appends the predictions file's SHA-256 below before the first run.

**Falsifiers** (core cells; same rules as Phase 5):

| Falsifier | Rule |
|---|---|
| F1 | First visibility exact in ≥ 99 % of non-jitter runs |
| F2 | Spearman ρ(pred, meas RMST) ≥ 0.9 |
| F3 | \|RMST residual\| ≤ 1 s in ≥ 80 % of cells |
| F4 | P(acq ≤ 2 s) within max(5 pp, 2 SE) in ≥ 90 % of cells |
| F9 | Hold-arm cells: \|RMST residual\| ≤ 1 s in ≥ 80 % |
| Labels | COVERAGE_LIMITED runs that lock within 2 s are listed individually as contradictions |

**The model's domain claim survives Phase 6 only if F1–F4 and F9 all pass.** If any fails, the failing condition is removed from the supported domain; the model is not changed to pass.

**Jitter probe (no pass / fail for the model):**
- Recorded expectation: at 10 px/frame the model was optimistic in every cell (Phase 5).
- **If the 5 px/frame cells meet both F3 and F4 tolerances,** the supported domain extends to 5 px/frame and the failure begins between 5 and 10.
- **Otherwise** the jitter exclusion starts at or below 5 px/frame.

**Appended by the pipeline before the first run, 2026-10-04 01:57:13:** predictions `docs/phase6/model/pred-holdout/predictions.json` SHA-256 `bafb2ab70ef1ea16ccdc512c0f41c8c539cf7a2a568d5ffc6c4eab8b45823e2c`. Engine and calibration as in entry 6-1 (unchanged since 4D-1): engine.mjs `fa5e5640fbac4609…`, calibration `d1b35e2fa6ebcc35…`.

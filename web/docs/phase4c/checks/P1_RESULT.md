# P1 — smear-correct renderer: result (2026-10-02)

**Change:**
- `src/sim/engine.ts`: the 24 px clamp on the rendered smear vector is replaced by `SMEAR_GUARD_PX = 128`, a numerical guard. The exposure fraction is now `EngineOptions.exposureFraction` (API `exposure_fraction`, optional, default 0.6).
- The smear model is documented in `src/backend/disturbance-contract.ts`.

**Check:** `scripts/phase4c/p1-smear-identity.mjs`. Pre = Phase 4B backend build (24 px clamp); post = this tree. Raw output: `p1-smear-identity.txt`. **PASS.**

| Result | Configs |
|---|---|
| Bit-identical, pre smear never reached 24 px | golden-2, golden-3, golden-4, acq5-linear, acq5-figure8, acq5-psnoise, dist-platform20, dist-noise20 |
| Bit-identical although pre reached 24 px | golden-0, golden-1, ps-default-baseline. In-view maximum after the change: 24.1, 27.6 and 24.1 px. The extra length fell on frames that did not change any detection. |
| **Changed** (pre clamped) | **acq10-linear, acq10-random** (in-view smear 29.7 / 30.8 px instead of 24); **dist-jitter20** (29.9); **dist-vibration1** (29.6) |
| Streak length = 0.6 × per-frame image displacement | Exact (0 px error) at 5, 7.5 and 10 °/s. The PS bounds pan / tilt to 5–10 °/s. |

**Physical observations (MEASURED from the renderer input, SIMULATED scene):**
1. **10 °/s:** in-view smear reaches about 30 px, so Phase 4A's 10 °/s results saw at most 24 px (COR-C1 confirmed).
2. **5 °/s:** the maximum rendered smear is 23.2 px, above the 22 px derived tolerance. Pan and tilt are rate-limited separately, so a diagonal move reaches √2 × 5 = 7.07 °/s. The derived rule assumed the scalar slew. This is input to the acquisition model.
3. **Jitter 20 px/frame and vibration 1.0:** smear exceeded 24 px, so those disturbance cells change. They are re-run in DIST-4C.

**Consequence:** campaigns run after P1 carry a new engine fingerprint. Phase 4A campaign results remain valid for their own engine. They are not overwritten.

## Amendment (same day): physical smear made opt-in

**What happened:** after P1 was first built as the *default*, `scripts/fsoc-darkhorse-check.mjs` went from 48/48 to 47/48. "SEARCH Tier-1 mode reproducible: stored Tier-1 runs re-execute identically" failed on `jitter/figure8/J10 cgt`: that stored confirm-v2 run had hit the 24 px clamp.

**Why this is a problem:**
- the result is correct physics;
- but changing the default made stored evidence non-reproducible, and it changed a production default, which the Phase 4C brief forbids ("Do NOT alter the production default yet").

**Resolution:**
- P1 is now `smear_model: 'physical'` (API) / `smearModel` (engine), **opt-in**;
- omitted or `'clamp24'` = the legacy renderer, bit-identical;
- every Phase 4C acquisition and disturbance campaign uses the physical model explicitly;
- the regression check was **not** modified.

**Validity of earlier results:**
- The identity results above remain valid: they compare clamp24 vs physical.
- Switching the default to `'physical'` is a recorded decision for after Phase 4C (`docs/PHASE4C_FINAL_STATUS.md`). It would require re-baselining the stored Tier-1 evidence.

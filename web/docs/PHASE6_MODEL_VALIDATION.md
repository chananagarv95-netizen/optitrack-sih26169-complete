# Phase 6 §5 — final validation of the acquisition model (engine v1.1, unchanged)

**Model:** `research/acquisition-feasibility/engine.mjs` `fa5e5640fbac4609…` with `docs/phase4d/model/calibration.json` `d1b35e2fa6ebcc35…`. **Not changed before or after evaluation.**

**Pre-registration:** `docs/phase6/PREREGISTRATION_6.md` entry 6-1. Predictions SHA-256 `bafb2ab7…` were appended before the first run.

**Campaign:** `docs/phase6/campaigns/phase6-holdout`. 2,000 runs on fresh seeds 120000–120049. All 2,000 raw logs were re-verified with 0 differences.

SIMULATED throughout. There are no hardware values (§4).

## 1. Known simulation cases (conditions inside the calibration grid; fresh seeds each time)

| Set | Cells | ρ | F3 | F4 | Jitter (F7) | Contradictions |
|---|---|---|---|---|---|---|
| 4D-1 | 60 | 0.980 | 60 / 60 | 58 / 60 | FAIL | 0 |
| 4D-2 (hold / cap) | 30 | 0.920 | 28 / 30 | 28 / 30 | FAIL | 0 |
| Phase 5 entry 5-1 | 30 | 0.994 | 30 / 30 | 30 / 30 | FAIL (1 of 5 cells at 10 px/frame) | 0 |

**Reproduction:** re-running the Phase 5 validation from the Phase 6 tree, with the same frozen predictions `16ea90c1…`, gives a byte-identical `MODEL_VALIDATION_5.md` (`docs/phase6/results/MODEL_VALIDATION_5_REPRODUCED.md`).

## 2. Held-out cases (Phase 6 entry 6-1): predicted vs observed

**Source:** `docs/phase6/results/MODEL_VALIDATION_6.md`, with a post-hoc breakdown in `docs/phase6/results/MODEL_VALIDATION_6_BY_CONDITION.md`.

**Pre-registered verdicts** (32 core cells):

| Falsifier | Result | Verdict |
|---|---|---|
| F1 geometry | 1,600 / 1,600 exact | PASS |
| F2 ranking | ρ = 0.839 | **FAIL** |
| F3 RMST | 16 / 32 cells | **FAIL** |
| F4 P(≤ 2 s) | 15 / 32 cells | **FAIL** |
| F9 hold model | 12 / 20 cells | **FAIL** |

**Under the rule fixed in advance, the model's domain claim does not survive Phase 6.** The failing conditions are removed from the supported domain (§3). The model was not modified.

**By condition** (pooled over 4 motions × 2 arms; P(≤ 2 s) is the mean over cells):

| Condition | F3 | F4 | RMST residual | P(≤ 2 s) predicted → observed | What the model used |
|---|---|---|---|---|---|
| 7 °/s, σ 0 | 8 / 8 | 8 / 8 | −0.36 to +0.08 s | 31.4 % → 33.2 % | σ 0 table; L = 28 px not calibrated → L 38 back-off |
| 7 °/s, σ 10 | 8 / 8 | **3 / 8** | −0.05 to +0.72 s | 26.1 % → 15.5 % | σ 10 table; L 28 → L 38 back-off. It over-predicts the hold arm by ≈ 14 pp. |
| 5 °/s, σ 15 | **0 / 8** | 4 / 8 | −8.97 to −7.07 s | 0.0 % → 7.0 % | **No σ 15 table:** every observability lookup returns 0, so it predicts "never confirmable" (RMST 15 s) |
| 10 °/s, σ 15 | **0 / 8** | **0 / 8** | −7.05 to −4.74 s | 0.0 % → 12.0 % | Same |
| Jitter 5 px/frame (probe) | 8 / 8 | 8 / 8 | −0.09 to +0.14 s | 31.3 % → 30.0 % | Calibrated σ 0, L 22 |

**Motions:**
- Circular and random behaved like linear and figure-8 in every condition.
- F1 is exact for all four motions, so the geometry layer generalises across PS motions.

**Labels:**
- **COVERAGE_LIMITED:** 1,260 runs, **0** locked within 2 s, so 0 contradictions. The coverage claim held on every held-out condition.
- **OBSERVABILITY_LIMITED:** 331 runs, of which **80 locked within 2 s.**
  - This is not a contradiction under the pre-registered definition, which counts COVERAGE_LIMITED runs only.
  - But it is a **label failure**, and it comes from the missing σ 15 table.

## 3. Where the prediction fails, and why

| Failure | Mechanism (code) | Consequence |
|---|---|---|
| **Noise between calibrated levels** | `obsLookup` reads `cal.obs[sigma]`. The calibration holds only σ ∈ {0, 10, 20}, and there is no interpolation in σ: an uncalibrated σ yields an empty table and P = 0 (`engine.mjs` L27–35). | The earlier domain statement "σ 0–20 DN" was **an overstatement**: the model supports the three calibrated levels only. |
| **Uncalibrated gate L** | L = 28 px (7 °/s) has no table, so the model backs off to L = 38 within the gate. | RMST still holds (16 / 16), but P(≤ 2 s) fails at σ 10 (3 / 8): a wider gate's table is too optimistic for confirmation. |
| **Jitter ≥ 10 px/frame** | The handover table is jitter-free | Optimistic in every 10 px/frame cell (Phase 5). At 5 px/frame it passes 8 / 8. |
| High smear | Small systematic bias, F6 | ≈ 0.011 s per px |
| The speed cap | Noise-dependent path | Open-loop first visibility 84 % exact (4D-2) |

## 4. Hardware values

**None.** The rig is outside the domain on at least five dimensions, and its key inputs are unmeasured (`docs/PHASE6_HARDWARE_MODEL_CALIBRATION.md`). **No prediction is made for the rig.**

## 5. Explicit domain of validity (final, after Phase 6)

| Dimension | Supported (passed fresh, pre-registered tests) | Not supported |
|---|---|---|
| Noise | Gaussian σ **exactly 0, 10 or 20 DN** (the calibrated levels) | **Any other σ (falsified at 15)**; non-Gaussian noise |
| Gate / slew | L = 22 / 38 px at 5 / 10 °/s; **7 °/s at σ 0** (RMST and P(≤ 2 s)); 7 °/s at σ 10 for RMST only | P(≤ 2 s) at uncalibrated L with σ > 0 |
| Commanded search speed | 2–10 °/s at the calibrated (σ, L) pairs (4D-1) | — |
| Exposure × fps | η 0.3–0.9 × 30 / 60 fps (gate edge) | Others |
| Motion | Linear, circular, figure-8, random (PS motions; F1 exact) | Others |
| Mechanisms | Lawnmower, spiral, greedy; PID, PTOS, hold N = 9 | Speed cap (first visibility) |
| Disturbance | Platform 10 px/frame; **jitter up to 5 px/frame** | Jitter ≥ 10 px/frame |
| Geometry | PS camera (4° × 3°, 640 × 480), 2000 × 2000 screen, uniform prior | Other FOVs, priors, hardware rigs |

**How to widen it:**
1. Calibrate the missing σ / L tables on DEV data.
2. Pre-register.
3. Test on fresh seeds.

Interpolating the existing tables without a test would be a model change made to pass, and is not done here.

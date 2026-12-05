# Phase 6 — DARKHORSE fast centring after a 9-frame confirmed detection (final record)

**Status:** PRODUCTION on the GUI PS-form CGT path since Phase 5 entry 5-1 (`src/lib/fsoc-scout/scenario-form.ts`).

**Config:** `cgt: { cold_search: 'lawnmower', pull_in: 'ptos', candidate_hold_frames: 9 }`.

**Not changed:**
- The API schema default (`pull_in: 'pid'`, no hold) is unchanged, so stored campaigns stay reproducible.
- **Nothing was retuned in Phase 6.**

All numbers are SIMULATED unless labelled DERIVED. Nothing here is a hardware result.

## 1. The sequence

```
lawnmower cold search (SCANNING)
  → first accepted detection: the search freezes (CANDIDATE_HOLD, ≤ 9 frames)
  → 3 consecutive good frames (≥ 20 dB): SCANNING → ACQUIRING
  → PTOS pull-in towards the measured position
  → lock test |ê| + 1·σ < 0.11° held 8 frames: ACQUIRING → TRACKING
```

## 2. Why 9 frames

- **The documented reason is procedural.** N = 9 (0.3 s at 30 fps) was fixed in Phase 4D entry 4D-2 *before* any data and was not adjusted (`docs/phase4d/PREREGISTRATION_4D.md`). The DEV data were seeds 109000–109016 only.
- **No other N has been tested on confirmation data**, and Phase 6 does not test one: that would be tuning to the benchmark.
- **DERIVED consistency check** (after the fact; *not* the reason it was chosen). The hold must bring the camera to rest and then leave room for the 3-frame confirmation. The actuator is a first-order lag (τ = 0.055 s) with |a| ≤ 110 °/s² (`src/sim/config.ts` GIMBAL).

  | Actuator | From | Deceleration | Time to fall below 5 % | Total with 3 confirmation frames |
  |---|---|---|---|---|
  | 10 °/s | 9 °/s | Acceleration-limited for ≈ 0.03 s, then the lag | ≈ 3τ more, so ≈ 0.2 s (≈ 6 frames) | ≈ 9 frames |
  | 5 °/s | 4.5 °/s | Never limited (82 °/s² < 110) | 3τ ≈ 0.17 s (≈ 5 frames) | ≈ 8 frames |

  N = 9 is therefore consistent with "stop, then confirm".

## 3. Exact detection condition (what starts the hold)

All of the following on one frame (`src/sim/engine.ts` L459 → `searchSupervisor.observeCandidate`):

| # | Condition | Code |
|---|---|---|
| 1 | The detector returned a blob that passes its geometry gate | The beacon size gate widened by the smear tolerance L + 2 px; `detector.ts` L192 |
| 2 | The estimator **accepted** it | `perception.update` → `accepted`. The first detection initialises the track; later ones pass the NIS / plausibility gates. |
| 3 | The tracker is SCANNING, in a **cold** search, with the planner not exhausted | `sm.searchMode === 'COLD'` |
| 4 | Not refractory | 15 frames after the previous release |

**Release** at the first of:
- 9 frames held;
- 2 consecutive frames without an accepted detection;
- leaving SCANNING (normally into ACQUIRING).

**While holding:**
- the planner, its coverage and the stall timer are frozen;
- the commanded search rate is zero;
- the actuator's own lag stops the camera.

## 4. Centring behaviour (PTOS, `src/sim/engine.ts` L482–502)

**When it applies:** only in ACQUIRING, and only while the estimator is not coasting. Per axis, with error e and estimated target rate ṙ:

| Region | Command |
|---|---|
| \|e\| ≤ 0.3° (linear zone) | The existing PID + feed-forward |
| \|e\| > 0.3° | ṙ + sign(e) · min(√(2 · 0.5 · a_max · (\|e\| − 0.15°)), v_max), clamped to ±v_max |

This is the proximate-time-optimal law with a 50 % acceleration margin: a dual-mode servo pull-in, which is prior art (`docs/PHASE4B_FSOC_RESEARCH_LEDGER.md` §3, Control).

## 5. Lock transition (CGT state machine, `src/sim/stateMachine.ts` `updateCgt`; unchanged by this mechanism)

| Transition | Rule |
|---|---|
| SCANNING → ACQUIRING | Good frames (detected, accepted, SNR ≥ 20 dB) for 3 / 30 s, and the estimator ready |
| ACQUIRING → TRACKING | \|ê\| + 1 · σ < `lockEnter` 0.11° held for 8 / 30 s |
| TRACKING → DEGRADED | Misses beyond 2 / 30 s |
| TRACKING → ACQUIRING | Error > `lockExit` 0.30° for 12 / 30 s |

## 6. False-lock protection

**By design:**
- The hold cannot create a lock. It only stops the sweep. Confirmation (3 frames ≥ 20 dB) and the lock test are untouched.
- A false candidate costs at most 9 held frames. It releases after 2 misses and cannot re-trigger for 15 frames.
- PTOS acts only after confirmation and never while coasting.
- The evaluator's false-lock definition is independent of the tracker: ≥ 3 consecutive TRACKING frames with the truth beacon not visible or beyond 0.30°.

**Measured** (Phase 5 entry 5-1, fresh seeds, promoted minus previous CGT path):

| Quantity | Result |
|---|---|
| Δ (false + wrong) events per run | **0.000 [0.000, 0.000] in all 8 strata**, including jitter 10 and platform 10 px/frame |
| Δ truth-verified retention | +1.8 to +27.3 pp |
| Δ mean tracking error | ≤ +0.12 px |
| New envelope contradictions | 0 |

## 7. Measured benefit

**Phase 5 entry 5-1** (4,800 runs, seeds 110000–110049; vs `dh_lawn`):

| Scope | Δ P(acq ≤ 2 s) | Δ mean visibility → lock |
|---|---|---|
| Pooled, 6 core strata | **+8.5 pp [4.0, 13.7]** | **−0.73 s [−0.99, −0.53]** |
| 5 °/s, σ 20 | 0 % → 11 % | 2.40 → 1.54 s |
| 10 °/s, σ 10 | 4 % → 19 % | 2.47 → 1.06 s |
| 10 °/s, σ 0 | 12 % → 24 % | 1.54 → 0.84 s |
| Within 15 s, 10 °/s, σ 10 | 72 % → 100 % | — |

**Phase 4D, the hold alone** (4D-2, seeds 105000–105059): +6.3 pp P(≤ 2 s), −1.33 s RMST.

**Phase 6 held-out:** §9.

## 8. Failure conditions (where it does not help, or is untested)

| Condition | What happens | Evidence |
|---|---|---|
| **Coverage-limited starts** (the beacon cannot enter the FOV in time) | No effect: 0 of 2,941 COVERAGE_LIMITED runs locked within 2 s. The mechanism starts only after a detection. | `MODEL_VALIDATION_5.md` |
| Camera jitter 10 px/frame | It helps (+9 pp), but the absolute level stays low: 17 % within 2 s, visibility → lock 1.53 s | P5 |
| σ 20 DN at 10 °/s | Within 15 s only 67 %: at that slew, smear sits on the confirmation edge | P5 |
| Platform motion 10 px/frame | False + wrong 0.12 per run, the same as the control: neither caused nor cured | P5 |
| False candidates (salt & pepper, glint) | Each trigger can cost up to 9 + 15 frames of search. Combined with the noise-aware speed cap, first visibility was no longer exactly predictable (84 %, 4D-2). | 4D-2 F1 |
| **Real hardware** | **Inert.** `darkhorse-runtime.ts` does not call the hold hook, and PTOS has never run on a real servo. | `docs/phase5/HIL_PATH.md` |
| Other paths | Only the PS-profile CGT lawnmower path; spiral / greedy / hybrid and the API default are unchanged | `scenario-form.ts` |

## 9. Phase 6 held-out confirmation

**Source:** `docs/phase6/results/P6_FASTCENTER_HOLDOUT.md` (`scripts/phase6/compare-arms.mjs`).
- **Descriptive only:** entry 6-1 pre-registered a *model* test, not a promotion decision, so no new rule is applied.
- **Data:** fresh seeds 120000–120049, on conditions never used before (7 °/s; σ 15; circular and random motions; jitter 5 px/frame).
- **Verification:** 2,000 / 2,000 raw logs re-verified.

| Group | P(≤ 2 s) control → DARKHORSE | Δ P(≤ 2 s) | Δ vis → lock | Δ (false + wrong) / run | Δ tracking err |
|---|---|---|---|---|---|
| All 16 non-jitter strata (800 runs per arm) | 14.6 % → 19.3 % | **+4.6 pp [2.2, 7.4]** | **−0.52 s [−0.61, −0.44]** | **0.000 [0, 0]** | −0.014 px |
| 7 °/s, σ 0 | 32.5 % → 34.0 % | +1.5 pp [0.0, 4.0] | −0.39 s | 0.000 | −0.008 px |
| 7 °/s, σ 10 | 12.0 % → 19.0 % | +7.0 pp [1.5, 14.0] | −0.30 s | 0.000 | −0.002 px |
| 5 °/s, σ 15 | 2.0 % → 12.0 % | +10.0 pp [3.5, 17.5] | −0.24 s | 0.000 | −0.007 px |
| 10 °/s, σ 15 | 12.0 % → 12.0 % | 0.0 | −1.58 s (and +11.0 pp within 15 s) | 0.000 | −0.055 px |
| Jitter 5 px/frame | 28.5 % → 31.5 % | +3.0 pp [0.5, 6.5] | −0.27 s | 0.000 | +0.028 px |

**Result:**
- The direction and the false-lock safety of the Phase 5 result **reproduce on held-out conditions**.
- The gain is smaller there (+4.6 vs +8.5 pp), and it is zero at 10 °/s, σ 15 within 2 s (it still helps within 15 s).
- Nothing was tuned.

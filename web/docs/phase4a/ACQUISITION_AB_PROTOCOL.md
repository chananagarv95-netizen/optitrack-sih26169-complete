# Phase 4A acquisition A/B — pre-registration

**Written:** 2026-10-02, before the first run.

**Grid:** `configs/phase4a-acquisition-ab.json`.

**Runner:** `scripts/fsoc-darkhorse-campaign.mjs --grid configs/phase4a-acquisition-ab.json --seeds acq`. The runner writes `plan.json` before running and refuses to overwrite a different plan.

**Analysis:** `scripts/phase4a/acq-ab-analyse.mjs`. It is written before the results are read, and its output is reported unedited.

**Source:** the A/B design in Phase 3 (`docs/PHASE3_SIH_CLOSURE_REPORT.md` §3).

**Amendment, made before any data:**
- **Seeds.** Phase 3 named "confirm seeds 80000–80399". This is read as 400 paired (cell, seed) units: 16 cells × 25 seeds (80000–80024).
- **Development step.** The dev seed step (70000–70099) is omitted, because no tuning happens in this experiment. Every arm is fixed in advance.

## Factors

| Factor | Levels |
|---|---|
| Detector smear tolerance (`detector_smear_tolerance_px`) | `s0` = default (absent: strict 10 ± 2 px gate) · `sD` = **derived** · `s24` = the campaign setting |
| Cold search (`cgt.cold_search`, Dark-Horse only) | `spiral` = current SpiralSearch · `spiralcs` = **re-parameterised constant-speed spiral** · `lawn` = lawnmower planner |
| Tracker | `cgt` (the arm under test); `baseline` with each smear level as a reference |

**Re-parameterised spiral (`spiral_cs`, new, opt-in):** the existing constant-linear-speed `CoverageSearch` (already used for warm search) is used for cold search.
- Speed: 0.9 × the slew limit.
- Pitch: 0.8 × the smaller FOV extent (2.4°).
- Radius: out to the farthest screen corner; restarts when the screen is covered.

The current SpiralSearch commands r·ω > 5 °/s beyond r = 2.08°, which the gimbal cannot follow.

**Derived smear tolerance** (formula fixed here):

  sD = ceil(0.6 · (v_slew + 1.1 °/s) · 160 px/° / 30 fps) + 2 px

- 0.6 is the renderer's exposure fraction (`src/sim/engine.ts`).
- 1.1 °/s is the fastest PS target motion (`src/sim/envelope.ts`).
- 160 px/° is the PS camera IFOV.
- 2 px is the gate's boundary allowance.
- Result: **22 px at 5 °/s, 38 px at 10 °/s**.

## Cells and seeds

| Item | Value |
|---|---|
| Strata | `acq5` (gimbal 5 °/s, the PS default) and `acq10` (10 °/s, the PS maximum) |
| Motions | linear, circular, figure-8, random |
| Cases | `clean`; `psnoise` = Gaussian σ 10 DN + salt & pepper 10 % + Poisson 1/DN with `median3_roi` |
| Run settings | 15 s each, random start (PS default) |
| Seeds | 80000–80024 per cell: 25 × 16 cells = **400 paired units** |
| Runs | 12 arms → **4,800 runs** |
| Pairing | Every arm of a (cell, seed) shares the physics fingerprint: same start, motion and noise (`assertPaired`) |

## Metrics (per run, from the runner's evaluations)

| Role | Metric |
|---|---|
| Primary | Restricted-mean acquisition time over 15 s (RMST). Never acquired = 15 s. |
| Secondary | P(acquisition ≤ 2 s); P(acquired within 15 s). |
| Guards | False-lock events; wrong-target lock events; PS-17 pass; PS-18 pass; envelope contradictions (a PASS in a cell the envelope labels INFEASIBLE). |
| Context | PS-16 compared with the DERIVED ceiling, the blind coverage upper bound: 45 % at 5 °/s, 82 % at 10 °/s. It is never compared with 100 %. |

**Statistics:**
- Paired difference arm − control per (cell, seed).
- Mean, with a 95 % percentile bootstrap CI (2,000 resamples over the 400 units, seed 26169).
- Reported pooled, and per stratum (`acq5`, `acq10`).

## Decision rules (fixed now)

**Comparison set:**
- **S1, smear (current spiral, cgt):** `cgt_sD_spiral` vs `cgt_s0_spiral`; `cgt_s24_spiral` vs `cgt_s0_spiral`.
- **S2, choose the smear level:** `cgt_sD_spiral` vs `cgt_s24_spiral`.
- **F, search at the chosen smear X:** `cgt_X_spiralcs` vs `cgt_X_spiral`; `cgt_X_lawn` vs `cgt_X_spiral`.

**An arm passes against its control only if all of the following hold:**
- (a) the ΔRMST CI lies entirely below 0 (faster);
- (b) no guard regresses:
  - mean Δ false-lock events and Δ wrong-target events have CI lower bound ≤ 0;
  - Δ PS-17 and Δ PS-18 pass rates have CI upper bound ≥ 0;
- (c) no envelope contradiction appears in the arm where the control has none.

**Smear choice:**
- If both `sD` and `s24` pass S1, choose `sD` unless S2 shows `s24` faster with a CI excluding 0.
- If only one passes, choose it.
- If neither passes, keep the default.

**Search choice:**
- Promote `spiralcs` or `lawn` only if it passes F at the chosen smear in **both** strata.
- If both pass, choose the larger mean ΔRMST reduction.
- Otherwise keep the current spiral.

**What "promote" changes:**
- It changes the **local GUI PS form default** (`src/lib/fsoc-scout/scenario-form.ts`), which is what an evaluator launches.
- It does **not** change API schema defaults or CGT code defaults. Changing those would alter every stored campaign and golden run, and those must stay reproducible. The API default stays documented as strict.
- An arm that fails stays available and documented, and is not deleted.

## Amendment 2 — compute budget (2026-10-02, before any outcome was read)

**Why:** the first launch (`docs/phase4a/acquisition-ab-v1-superseded/`) was stopped after 344 of 4,800 runs.
- PS-noise runs cost about 29 s of engine time each under 6-shard load, against 2–3 s for clean runs, so the full plan needed about 6.7 h.
- Only per-run processing FPS was looked at, to measure cost. No acquisition, guard or decision quantity was read.
- Those runs are kept, marked SUPERSEDED, and are not analysed.

**What changes:**
- The grid is split into four strata (`acq5_clean`, `acq5_psnoise`, `acq10_clean`, `acq10_psnoise`).
- **Clean cells: 25 seeds (80000–80024). PS-noise cells: 8 seeds (80000–80007).**
- Paired units: 4 × 2 × 25 clean + 4 × 2 × 8 PS-noise = **264**.
- Runs: 3,168.

**What does not change:** factors, arms, metrics and decision rules. "Stratum" in the rules means the slew-rate group (5 °/s = `acq5*`, 10 °/s = `acq10*`).

**Separate finding:** the cost is itself a measured FPS result. Simulated PS noise with Poisson at 640×480 ran at about 15 engine-FPS under 6-shard load. It is profiled separately in the FPS section, not hidden.

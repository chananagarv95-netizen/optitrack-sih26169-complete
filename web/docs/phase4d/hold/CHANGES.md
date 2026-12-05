# Phase 4D: candidate hold, noise-capped search speed, first-visible report fields (EXPERIMENTAL, opt-in)

| Item | Value |
|---|---|
| Tree | `optitrack-web-PHASE4D-HOLD`, an APFS clone of Phase 4D |
| Parent | `optitrack-web-PHASE4D-20261003`. Read only. Patch base and identity reference. |
| Patch | `docs/phase4d/hold/HOLD.patch`. This is `diff -ruN` of `src/`, `scripts/` and `configs/` against the parent. |
| Defaults | **Unchanged and bit-identical** (§4). Each capability is off unless its config key is set. |
| Evidence class | The §5 numbers are **DEV**: development sanity on dev seeds. They are not evidence. |

Not touched: the frontend design, firmware, CAD, sealed recordings real_0009–real_0011, `.env.local`, git (no commit), `npm run build` and packaging.

## 1. What was built

### 1.1 `cgt.candidate_hold_frames` (int 0–30, default 0 = off; pre-registered test value 9 = 0.3 s)

**Scope:** cold SCANNING only (`sm.searchMode === 'COLD'`, planner not exhausted).

**Engagement.** It triggers on a frame where:
- the detector returned a detection and the estimator accepted it (the `accepted` column);
- the frame is still SCANNING after `supervise()`.

The search supervisor then returns a zero commanded search rate. The pattern is frozen: the planner, spiral and coverage are not stepped, so the carrot and the stall timer do not move. The actuator's own lag and acceleration limit bring the camera to rest, and the streak shortens.

**Release** happens at the first of:
- N frames held, counted from the first candidate frame (`[held × N, released]` is asserted);
- 2 consecutive frames without an accepted detection;
- leaving SCANNING, for example after confirmation into ACQUIRING.

**Refractory.** After a release there is no re-trigger for 15 frames.

**Logging.** The `planner_mode` column reads `CANDIDATE_HOLD` while holding. This is an existing column; no column was added.

**Unchanged:**
- the state machine (3-frame / 20 dB acquire rule, all dwells);
- the detector thresholds;
- the lock definition;
- warm search.

### 1.2 `cgt.search_speed_rule: 'noise_cap'` (absent or `'none'` = unchanged)

**Speed rule.** The cold-search speed of the planner (lawnmower / centred / greedy) is

  v = min(the speed it would otherwise use, v_c)

where:
- the speed it would otherwise use is 0.9 × the slew limit, or `min(search_speed_deg_s, slew)` when that key is set;
- v_c = s_c · fps / (η · k);
- s_c = 2100 / ((10 − 2.8) · √(3.2² + σ̂²)) px.

The constants are frozen from Phase 4C A3. The other inputs:
- k: the camera's px per degree at boresight (`focal · π/180`, 159.94 for the PS camera);
- η: the exposure fraction (0.6 default);
- fps = 1 / dt.

**σ̂ is the tracker's own estimate. The configured noise is never read.**
1. **Per frame:** `rowNoiseSigmaDn` in `src/sim/detector.ts` (pixels only). It takes every 16th row, computes that row's interquartile range ÷ 1.349 with quantiles interpolated inside the integer histogram bins, and returns the median over rows. This gives σ̂_tot, the total background noise.
2. **Smoothing:** a running median over the last 15 frames (0.5 s).
3. **Conversion:** σ̂ = √(max(0, σ̂_tot² − 3.2²)). So √(3.2² + σ̂²) in the A3 formula equals the measured total, as the model's σ_tot = √(3.2² + σ²) does.

**When the cap applies:**
- Before the first estimate exists, i.e. the plan made at t = 0, the slew-limit speed is used.
- From frame 1 the cap is applied in place to the running cold pass and to later cold passes (`SearchPlanner.setColdSpeed`).
- The carrot keeps its fraction of the current leg, so it does not jump.
- Warm passes are not capped.
- The non-planner spiral is not affected. Like `search_speed_deg_s`, the rule acts on the planner geometry only.

**Why not the detector's bgStd?**

| σ (DN) | Model σ_tot | Detector's σ-clipped bgStd | Row-IQR estimator |
|---|---|---|---|
| 0 | 3.20 | 4.60 (sky gradient + stars) | 3.27 |
| 10 | 10.50 | 10.49 | 10.51 |
| 20 | 20.25 | **17.12** (≈ 21 % of pixels clip at 0 DN) | 20.14 |

- The 17.12 at σ 20 would have put v_c at 5.3 °/s. That is inside the measured A3 pile-up band (5–6 °/s), not at the specified ≈ 4.5 °/s.
- Over 4 dev runs (720 frames each), the running median gives σ̂_tot p5 / p50 / p95 (`checks/noise-estimate-distribution.txt`):

| σ (DN) | σ̂_tot p5 / p50 / p95 | v_c range (°/s) | Speed used |
|---|---|---|---|
| 0 | 3.13 / 3.24 / 3.30 | 27.6–28.5 | the unchanged 9 °/s |
| 10 | 10.42 / 10.52 / 10.66 | 8.55–8.75 | v_c |
| 20 | 20.08 / 20.26 / 20.39 | 4.47–4.54 | v_c |

- **Formula self-check** at σ̂ = 0 / 10 / 20: v_c = 28.49 / 8.68 / 4.50 °/s.

### 1.3 Two labelled acquisition metrics in the simulation performance report

`performance_report` (`src/backend/manager.ts`) gains two SECONDARY fields:

| Field | Definition |
|---|---|
| `first_visible_s` | Simulation time of the first sample whose target is truth-visible (`frame.truth.visible`: in the FOV and not occluded). This is the same definition as `firstVisible` in `scripts/phase4c/extract.mjs` / P2. |
| `acquisition_from_first_visible_s` | `acquisition_time_s − first_visible_s`; null if either is null |

- **Definitions** are in `METRIC_DEFINITIONS` (`firstVisibleSec`, `acquisitionFromFirstVisibleSec`). The unit is s.
- **Primary metric:** `acquisition_time_s` stays the primary PS-16 number. Its definition and value are unchanged.
- **Source:** only the simulation worker loop feeds truth visibility (`log.noteTruthVisible`).
- **Video, live camera, and runs recorded before this change:** the fields are null. No values are invented.
- **Metrics object:** `PerformanceLog.summary()` (the run's `metrics`) carries the same two values as `firstVisibleSec` / `acquisitionFromFirstVisibleSec`.

## 2. Files changed (against the parent)

| File | Change |
|---|---|
| `src/sim/config.ts` | CGT gains `candidateHoldFrames: 0` and `searchSpeedRule: 'none'` (both documented EXPERIMENTAL; defaults = unchanged). |
| `src/backend/schema.ts` | The `cgt` object gains `candidate_hold_frames` (int 0–30, optional) and `search_speed_rule` (`'none' \| 'noise_cap'`, optional). There are no defaults, so existing configs and config hashes are unchanged. The mapping in `src/backend/sim-run.ts` is the existing generic snake→camel `cgtOverrides`, so that file needed no change. |
| `src/sim/searchSupervisor.ts` | The hold state (`observeCandidate`, `holdFrames`, the 2-miss early release, 15-frame refractory). Zero command and frozen pattern in `scanCommand` while holding. `plannerMode` → `CANDIDATE_HOLD`. `setSpeedCap` / `speedCapDegS` (reset to Infinity before the first plan). The cold geometry's speed is capped in `searchGeometry()` (not the warm geometry). `noiseCapDegS()` holds the frozen A3 formula. Also the constants `CANDIDATE_HOLD_MISS = 2` and `CANDIDATE_HOLD_REFRACTORY = 15`. |
| `src/sim/searchPlanner.ts` | `SearchPlanner.setColdSpeed(speed)`: a new speed for this cold pass and later ones. The carrot keeps its leg fraction and time-to-cover is rescaled. |
| `src/sim/detector.ts` | Exported pixel-only `rowNoiseSigmaDn()` (§1.2). The detector itself is unchanged. |
| `src/sim/engine.ts` | After `supervise()`, two calls are made only when the matching option is set: `setSpeedCap(noiseCap(gray, dt))` and `observeCandidate(state, detected && accepted)`. Also the 15-frame running median (`noiseHist`, `noiseSigmaTotDn`, reset with the run). |
| `src/sim/reasons.ts` | `PLANNER_MODES.CANDIDATE_HOLD` |
| `src/components/mission/DarkhorseStateCard.tsx` | One map entry, `CANDIDATE_HOLD: "HOLD"`, so the existing card shows NEXT ACTION = HOLD. This is not a redesign. |
| `src/lib/fsoc-scout/metrics.ts` | `PerformanceLog.noteTruthVisible()` and the summary fields `firstVisibleSec` / `acquisitionFromFirstVisibleSec`, plus their definitions |
| `src/backend/worker.ts` | The simulation loop calls `log.noteTruthVisible(t)` on truth-visible frames. |
| `src/backend/manager.ts` | `performance_report.first_visible_s` and `.acquisition_from_first_visible_s` |
| `scripts/phase4d/hold-cap-selfcheck.mjs` | New, assert-based self-check (§3) |
| `scripts/phase4d/hold-dev-summary.mjs` | New DEV summary of the dev campaign (§5) |
| `configs/phase4d-dev-hold.json` | New dev grid: 2 σ × 4 motions × 7 seeds × 4 arms = 224 runs |

**Not changed:**
- `src/backend/darkhorse-runtime.ts`, the hardware runtime. It shares `SearchSupervisor` but never calls `observeCandidate` / `setSpeedCap`, so both options are inert there (§6).
- `src/backend/sim-run.ts`

## 3. Design decisions

- **Where "candidate" comes from.** It is the frame's detection accepted by the estimator. This is the `accepted` signal the state machine already uses and the A3 pile-up measure U is built on. The hold cannot itself create a lock: confirmation still needs 3 consecutive frames ≥ 20 dB.
- **Freeze, do not step, the pattern while holding.** Stepping the planner with a zero command would accumulate the 1 s stall timer, which leads to `SEARCH_STALLED` at large N, and would move the carrot away.
  - **Known side effect:** after a release without confirmation, the camera has coasted ≈ 0.3–0.7° along the lane past the frozen carrot. The path follower pulls it back before the carrot advances, which costs a fraction of a second per failed hold.
- **noise_cap only lowers speed.** "min(slew limit, v_c, search_speed_deg_s if set)" is implemented as min(the planner's unchanged speed, v_c). With no `search_speed_deg_s`, that speed is 0.9 × slew, so at σ 0 noise_cap equals the default exactly. A literal min(slew, v_c) would have sped the default lawnmower up from 9 to 10 °/s at low noise.
- **σ̂ estimator choice** (§1.2): it was chosen on agreement with the model's σ_tot at σ 0–20 before any RMST was looked at. Nothing was tuned on outcomes.
- **Apply the cap mid-pass.** The first cold pass is planned at t = 0 with no frame seen. Applying the cap only at pass boundaries would leave it inert for most of a 15 s run, since one pass is ≈ 10 s.

## 4. Checks (outputs in `docs/phase4d/hold/checks/`)

| Check | Result | File |
|---|---|---|
| `npm run backend:build` | exit 0 | `backend-build.txt` |
| tsc `-p tsconfig.json` / `-p tsconfig.backend.json` (`--noEmit`) | exit 0 / exit 0 | `tsc-app.txt`, `tsc-backend.txt` |
| eslint on the 11 changed source files and the self-check | 0 errors. 7 warnings, all pre-existing: the same 7 in the parent (unused imports in `worker.ts`, an unused `n` in `detector.ts`). | `eslint.txt` |
| `node scripts/fsoc-darkhorse-check.mjs` | **48/48** (`{"passed":48,"failed":0}`) | `fsoc-darkhorse-check.txt` |
| `node scripts/fsoc-phase1a-check.mjs` | 9/9 | `fsoc-phase1a-check.txt` |
| `node scripts/fsoc-phase1b-check.mjs` | 13/13 | `fsoc-phase1b-check.txt` |
| `node scripts/fsoc-benchmark-check.mjs` | 5 passed, 0 failed | `fsoc-benchmark-check.txt` |
| PS check: `FSOC_PORT=4011` server + `fsoc-ps-check.mjs` | **18/18**; server stopped afterwards | `fsoc-ps-check.txt`, `ps-server.log` |
| `node scripts/phase4a/misstol-sim-identity.mjs` | 32/32 bit-identical | `misstol-sim-identity.txt` |
| `P1_POST_SMEAR_MODEL=physical node scripts/phase4c/p1-smear-identity.mjs ../optitrack-web-PHASE4B-20261002/.backend` | `pass: true`, exit 0 | `p1-smear-identity-physical.txt` |
| Same without the env var | All 15 configs `identical: true`. The streak sub-check fails as expected in that mode (7.5 / 10 °/s clamp at 24 px), so `pass: false`, exit 1. | `p1-smear-identity-default.txt` |
| `node scripts/phase4d/hold-cap-selfcheck.mjs` | **5/5 PASS** | `hold-cap-selfcheck.txt` |

**Self-check contents:**
1. **Supervisor unit test** (ideal actuator, lawnmower, N = 9):
   - held exactly 9 frames, then released;
   - `CANDIDATE_HOLD` logged while held;
   - refractory: 15 frames after the release cannot re-trigger, the 16th does;
   - 1 miss keeps holding, 2 consecutive misses release;
   - carrot and camera do not move while held, and the search resumes after release;
   - leaving SCANNING clears the hold; N = 0 never holds.
2. **Full PS sim run** (seed 109000, σ 10, hold 9). The hold engages on an accepted detection at 5.867 s, the requested rate is 0 on all 3 held frames, it confirms and locks at 6.933 s.
3. **noise_cap:**
   - formula at σ̂ 0 / 10 / 20 = 28.49 / 8.68 / 4.50 °/s;
   - the tracker's own estimate after 1 s (configured σ 0 / 10 / 20): 3.30 / 10.76 / 20.29 DN, giving a planner speed of 9.00 / 8.48 / 4.49 °/s;
   - asserted within 5 % of the model's σ_tot.
4. **Report fields** on a real backend run (RunManager → worker → persisted JSON, PS σ 10, hold 9):
   - `acquisition_time_s` 6.933, `first_visible_s` 5.867, `acquisition_from_first_visible_s` 1.067 (= difference, < 1e-12);
   - both equal the first truth-visible / first TRACKING rows of the same run's NDJSON;
   - definitions present;
   - the never-noted (video) path gives null.

   The 13 new simulation runs that the PS check created in `runs/` all carry consistent fields.
5. **Options off ⇒ identical to the parent engine** (`../optitrack-web-PHASE4D-20261003/.backend`, built after its source). Five configs were checked:
   - CGT lawnmower σ 10;
   - CGT lawnmower σ 20 figure-8;
   - CGT spiral + jitter;
   - baseline PS with occlusion;
   - legacy CGT.

   All five match on the golden per-frame projection. The CGT PS configs also match on the per-frame log hash, with and without explicit `candidate_hold_frames: 0, search_speed_rule: 'none'`.

## 5. DEV numbers (DEVELOPMENT sanity, not evidence, SIMULATED)

**Setup:**
- Grid: `configs/phase4d-dev-hold.json`.
- PS profile, `smear_model: 'physical'`, 15 s, 10 °/s actuator.
- CGT lawnmower, `detector_smear_tolerance_px` 38 = ceil(0.6 · (10 + 1.1) · 160/30) + 2.
- σ ∈ {10, 20} DN × 4 motions × 7 dev seeds (109010–109016) × 4 arms = 224 runs.
- Run with `node scripts/fsoc-darkhorse-campaign.mjs --seeds dev --grid configs/phase4d-dev-hold.json --out docs/phase4d/hold/dev-campaign --jobs 3`, then summarised with `node scripts/phase4d/hold-dev-summary.mjs docs/phase4d/hold/dev-campaign`.
- Outputs: `checks/dev-summary.md`, `checks/dev-campaign-run.txt`, raw logs in `dev-campaign/`.
- The runner's "failures 192" are PS-row verdicts (mostly PS-16 > 2 s), not errors. 0 envelope contradictions.

**N:** 9, as pre-registered. **No adjustment of N was made.**

Campaign `docs/phase4d/hold/dev-campaign`; 224 runs; dev seeds 109010–109016. RMST over 15 s; paired Δ = arm − default over (motion, seed), 95 % percentile bootstrap.

| stratum | arm | runs | RMST(15 s) | Δ RMST vs default [95 %] | P(lock ≤ 2 s) | acquired ≤ 15 s | false locks (wrong-target) | U per run | holds per run | median acq from first visible s |
|---|---|---|---|---|---|---|---|---|---|---|
| dev_s10 | default | 28 | 8.69 | — | 0.0 % | 75.0 % | 0 (0) | 13.6 | 0.00 | 1.37 |
| dev_s10 | hold9 | 28 | 3.72 | -4.97 [-7.05, -2.89] | 28.6 % | 100.0 % | 0 (0) | 2.7 | 1.00 | 1.10 |
| dev_s10 | hold9_noise_cap | 28 | 3.84 | -4.85 [-7.00, -2.78] | 28.6 % | 100.0 % | 0 (0) | 2.5 | 1.00 | 1.10 |
| dev_s10 | noise_cap | 28 | 5.76 | -2.93 [-4.88, -1.04] | 0.0 % | 100.0 % | 0 (0) | 7.4 | 0.00 | 1.27 |
| dev_s20 | default | 28 | 10.97 | — | 0.0 % | 50.0 % | 0 (0) | 1.9 | 0.00 | 9.40 |
| dev_s20 | hold9 | 28 | 6.82 | -4.15 [-6.43, -2.07] | 28.6 % | 75.0 % | 0 (0) | 2.3 | 0.79 | 1.37 |
| dev_s20 | hold9_noise_cap | 28 | 5.70 | -5.28 [-7.85, -2.69] | 28.6 % | 96.4 % | 0 (0) | 2.5 | 0.96 | 1.10 |
| dev_s20 | noise_cap | 28 | 8.13 | -2.85 [-5.05, -0.75] | 0.0 % | 89.3 % | 0 (0) | 9.9 | 0.00 | 1.70 |

Per motion (RMST(15 s) / acquired ≤ 15 s):

| stratum | motion | default | hold9 | hold9_noise_cap | noise_cap |
|---|---|---|---|---|---|
| dev_s10 | circular | 9.89 / 5/7 | 3.68 / 7/7 | 3.77 / 7/7 | 4.97 / 7/7 |
| dev_s10 | figure8 | 8.31 / 5/7 | 3.80 / 7/7 | 3.90 / 7/7 | 7.31 / 7/7 |
| dev_s10 | linear | 7.08 / 6/7 | 3.78 / 7/7 | 3.91 / 7/7 | 5.26 / 7/7 |
| dev_s10 | random | 9.50 / 5/7 | 3.64 / 7/7 | 3.79 / 7/7 | 5.49 / 7/7 |
| dev_s20 | circular | 10.99 / 3/7 | 7.03 / 5/7 | 4.92 / 7/7 | 6.42 / 7/7 |
| dev_s20 | figure8 | 11.86 / 3/7 | 7.90 / 5/7 | 5.75 / 7/7 | 8.27 / 6/7 |
| dev_s20 | linear | 10.43 / 4/7 | 5.71 / 6/7 | 6.73 / 6/7 | 9.61 / 6/7 |
| dev_s20 | random | 10.62 / 4/7 | 6.65 / 5/7 | 5.38 / 7/7 | 8.20 / 6/7 |

**Reading** (DEV; descriptive only):

- **The hold is not inert.**
  - It engages about once per run: 1.00 per run at σ 10; 0.79 per run at σ 20 under hold9.
  - It cuts the accepted-but-unconfirmed pile-up U at σ 10 from 13.6 to 2.7 frames per run.
  - All 28 / 28 runs acquire at σ 10, against 21 / 28 for default.
  - RMST −4.97 s at σ 10 and −4.15 s at σ 20.
  - False locks are 0 in every arm.
- **All P(lock ≤ 2 s) gains come from 2 of the 7 seeds** (109013, 109016; `checks/dev-locks-le2s.txt`).
  - On those seeds the target is visible from frame 1.
  - The default sweep (9 °/s) never confirms it, but the hold confirms it at once: lock at 1.13–1.17 s, truth error at lock 6.4–7.9 px.
  - The 28.6 % therefore reflects how many dev seeds start the target in view; it is not a general rate.
- **noise_cap alone helps** (−2.93 s at σ 10, −2.85 s at σ 20), but U stays high: 7.4 at σ 10, 9.9 at σ 20.
  - **Reason: the rule puts the sweep exactly on the confirmation edge (s = s_c)** at both 8.6–8.7 °/s (σ 10) and 4.5 °/s (σ 20).
  - The A3 edge marks where the pile-up starts. Sitting on it leaves the pile-up partially active.
  - This is a property of the specified rule (no margin), recorded here, **not tuned**.
- **Combined (hold9 + noise_cap):**
  - At σ 20 it is the best arm: RMST 5.70 s, Δ −5.28 s, 96.4 % acquired against 50.0 % for default.
  - At σ 10 it equals hold9 (Δ −4.85 vs −4.97 s, overlapping intervals).
- **Intervals.** The 95 % intervals treat the 28 (motion, seed) pairs as independent. The 4 motions share each seed's start position, so with 7 seeds these intervals are optimistic. A seed-clustered interval was not computed for DEV.

## 6. Limitations

- **DEV only.** These are 224 dev-seed runs plus 64 earlier smoke runs, 288 in total. Seeds: smoke 109000–109007 (linear only), campaign 109010–109016. The self-check repeats about 20 short runs per invocation on seeds 109000–109004. Nothing here is a pre-registered or confirmatory result, and N = 9 was not tuned (no adjustment was used).
- **What the DEV run cannot show.** 7 seeds give only 2 in-view starts. The P(lock ≤ 2 s) effect and the RMST deltas need a fresh, pre-registered confirmation before any claim.
- **Hardware runtime.** `src/backend/darkhorse-runtime.ts` shares `SearchSupervisor` but does not call `observeCandidate` / `setSpeedCap`. Both options are therefore inert on the phone / ESP32 path, which also has no pixels for σ̂.
- **Scope of noise_cap.** It acts on the planner patterns only (lawnmower / centred / greedy), cold passes only. The non-planner spiral and the warm passes are not capped.
- **σ̂ estimator scope.**
  - It is validated at σ 0–20 DN on the PS synthetic scene. The quartiles are biased once more than 25 % of a row clips; at this pedestal that starts at σ ≈ 24.
  - Scene structure along a row (a large bright blob, an out-of-scene strip wider than a quarter of the row) would inflate it.
  - Salt-and-pepper noise inflates the IQR, and the estimator does not apply the ROI median.
- **Frozen constants.** The A3 constants (b·A0 = 2100, β = 2.8) are frozen from a model whose three-regime ordering was REJECTED in Phase 4C. Only the pile-up / confirmation-edge location passed (16/16). noise_cap rests on that location claim alone.
- **Hold side effect.** After a release without confirmation, the path follower first pulls the camera back to the frozen carrot (§3), which costs a fraction of a second per failed hold.
- **Telemetry after a cap change.** `expected_first_hit_s` is not recomputed when the speed cap changes mid-pass (`time_to_cover_s` is rescaled).
- **Patch base.** While this work ran, the parent tree gained `configs/phase4d-p4-search.json`, `configs/phase4d-p5-speed.json`, `scripts/phase4d/reexec-summary.mjs` and `scripts/phase4d/build-corrected.mjs` from another job.
  - `HOLD.patch` therefore lists only the files that differ in this tree (14 files) rather than a whole-directory `diff -ruN`, which would have shown those four as deletions.
  - It applies cleanly to the parent (`patch --dry-run -p1`).
  - The parent's `src/` and `.backend/` were not modified after the clone, so the identity comparison is valid.

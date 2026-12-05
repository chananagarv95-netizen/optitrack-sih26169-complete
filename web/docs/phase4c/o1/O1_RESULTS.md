# O1 — multi-beacon / designated target: results

**Status:** COMPLETE, 2026-10-03. **Verdict: FAIL (0 / 12 clean cells); PS row 8 stays MISSING** (§5). §1–§3 were written before the confirmatory run; §4–§6 after it.
**Tree:** `optitrack-web-PHASE4C-O1` (isolated clone). Patch base: `optitrack-web-PHASE4C-RUN` (its `src/` and `scripts/` equal this clone's starting point; verified with `diff -rq`).
**Smear model used by every run here:** the clone's renderer = Phase 4C P1 physical smear (0.6 × per-frame image displacement, 128 px numerical guard, no 24 px clamp). The live 4C tree has since made that opt-in (`smear_model: 'physical'`; default = legacy 24 px clamp). At the O1 slew (5 °/s) P1 measured a maximum rendered smear of 23.2 px, below the 24 px clamp, so the two models should render O1 identically. This was not re-run on the live tree.

## 1. Design

### 1.1 API (PS profile only; both keys optional with no default)

```jsonc
"extra_beacons": [ { "offset_deg": { "az": 1.0, "el": 0.0 }, "amplitude": 1 } ],   // 1..4
"designation":   { "mode": "operator_cue", "x_px": 704, "y_px": 1197,              // OPERATOR INPUT
                   "radius_px": 20, "max_speed_px_s": 170 }                         // defaults
```

- `target` stays the **designated** target. `target.count` stays `z.literal(1)` (it counts the designated target).
- An extra beacon has the target's shape, size, PSF, range and scintillation. It sits at a fixed bearing offset from the designated beacon and gets `amplitude` × its flux. It is not affected by the `occlusion` event, which belongs to the designated beacon.
- Own trajectories for extra beacons were **skipped**. A rigid offset keeps the pre-registered IV (separation) constant. Add a `SceneTarget` per beacon if a crossing-target experiment is wanted.
- Absent keys ⇒ nothing is constructed, projected, drawn or logged. Existing configs parse to the identical object, so config hashes and physics fingerprints are unchanged.
- `designation` is added to `ARM_SETTINGS` because it is an operator input to the tracker, not part of the world. Arms with and without the cue are therefore paired.

### 1.2 Designation rule: operator cue (chosen), not "brightest"

| | Operator cue | Brightest |
|---|---|---|
| Plan §O1 hypothesis | "an **operator-designated** target", as written | not what was pre-registered |
| Cold search | Works on one beacon in view. The cue says which region may hold the designated beacon. | The 4 × 3° FOV sees about 8 % of the 12.5° screen. "Brightest" can only mean "brightest seen so far", i.e. the first beacon met. It needs full coverage before any lock, which breaks PS-16 (≤ 2 s). |
| Identical beacons (amplitude 1, the hardest case) | Still defined | Undefined |
| Saturation | Unaffected | The 10 px square peaks at about 226 DN. Any brighter beacon clips at 255, so the order is lost and the detector's SNR score caps at 1.5. |
| Truth | Operator input from the config, declared as such | Observable |

### 1.3 How the cue is used (association only; search unchanged)

The cue is used until the designated target is first **locked** (first `TRACKING`). Throughout that phase, while `SCANNING`, the detector's search gate is the **designation region**:
- centre: the clicked screen point, converted to a bearing with the screen calibration and projected in the **encoder** frame;
- radius: `r(t) = radius_px + max_speed_px_s · t`, where `t` is the time since the click.

The gate is **hard**: blobs outside it are not candidates. The ROI is the gate plus the existing 26 px margin. Inside the region, the existing scoring (SNR, area, gate proximity) chooses, so ties go to the blob nearest the cue.

`max_speed_px_s = 170` is DERIVED from the fastest PS motion: random, which clamps each axis at 120 px/s. The designated beacon therefore cannot leave the region.

After the first lock the track carries the identity, through the unchanged CGT physical and NIS gates, the estimator gate and the ROI. Loss, warm search and cold lawnmower behave exactly as before.

**Known ceiling, stated before the confirmatory run.** The cue is a single point at t = 0 and the search is unchanged. Once `r(t)` exceeds the separation (1° = 160 px after about 0.8 s; 4° = 640 px after about 3.6 s), the twin can be inside the region too. The choice then falls to "nearest the stale cue", which is wrong whenever the designated beacon has moved more than half the separation toward the distractor's side. Dev seeds 96000–96003 (1°, linear) showed this once: the first lock came at 10.8 s on the distractor.

### 1.4 Truth boundary
- **Renderer only:** extra beacon bearings (designated truth + offset) and their pixels.
- **Scoring only:** `frame.truth.extras` and the log columns `x<i>_u`, `x<i>_v` (null when not visible, i.e. outside the image or off the screen).
- **What the tracker gets from the designation:** `options.designation` (config) and the scene calibration (already used by the search planner's `screenBox`). Detector, perception, estimator and controller receive no extra-beacon or target truth.

### 1.5 Metrics (post-run, `evaluateDesignation` in `src/backend/darkhorse.ts`; scorer truth only)
- **Locked frame:** `TRACKING` with an accepted measurement. Its identity is the beacon whose truth pixel is nearest the measurement (≤ 20 px, the existing wrong-target distance); otherwise "other".
- **Designation retention** = locked frames on the designated beacon / locked frames.
- **Wrong-beacon frames:** locked frames on an extra beacon.
- **False switches:** identity changes over consecutive locked frames ("other" skipped), so a relock onto the twin counts.
- **Also reported:**
  - first-lock identity and time;
  - retention over runs whose first lock was the designated beacon (= what the gates keep);
  - locked frames with the distractor visible;
  - all existing PS rows for the designated target.

Files changed or added: see `O1.patch`.

## 2. Pre-registration of the confirmatory run (fixed before it started)

| | |
|---|---|
| Hypothesis | With 2 beacons and an operator-designated target, the existing gates keep the designation (plan §O1) |
| Cells | separation {1°, 2°, 4°} × motion {linear, circular, figure8, random} × noise {clean, Gaussian σ 10 DN} = 24 |
| Seeds | 102000–102031 (32 per cell; the same seeds and layouts in every cell) |
| Fixed | CGT policy; PS26169_COMPLIANCE defaults (60 s, 30 fps, 640 × 480, 4 × 3° FOV, 2000 × 2000 screen, 5 °/s, 10 px square); `detector_smear_tolerance_px: 22`; `cgt.cold_search: 'lawnmower'` |
| Layout per seed (runner RNG `mulberry32(seed ^ 0x01b0c0de)`) | designated start uniform on the screen (`initial_location: position`); distractor at `separation` along a uniform direction θ, using the first of θ + k·90° that starts on the screen; amplitude 1 |
| Operator | click = designated start + error uniform in an 8 px disc; declared `radius_px` 20, `max_speed_px_s` 170 |
| Arms | **cue** (judged); **none** = no designation, descriptive reference only |
| Primary | designation retention, pooled over the 32 runs of a cell (95 % seed-bootstrap CI) |
| Pass | for each **clean** cell, cue arm: pooled retention ≥ 95 % **and** every run ≤ 1 false switch. O1 passes iff all 12 clean cells pass. Gaussian-10 cells are reported with the same numbers, outside the verdict. |
| Guard | single-target bit-identity with the feature off (§3) |
| If rejected | PS row 8 stays MISSING and is reported as such (plan §O1) |

Runner: `scripts/phase4c/o1-campaign.mjs`. It builds the per-seed configs and writes `plan.json` before the first run, executes through the existing `scripts/fsoc-darkhorse-campaign.mjs --child` mode with at most 4 processes, and aggregates with `summariseCell`.

**Registered artefacts:** written by the runner before the first run on 2026-10-02 23:05.

| Artefact | Value |
|---|---|
| `campaign-confirm/plan.json` | sha256 `d41ece06aebea74df824e8d1e359c69cc3940a675f540c7e7b74ad193170894e`; holds every per-run config, the seed layouts and the rules |
| `scripts/phase4c/o1-campaign.mjs` | sha256 `b141f4fe9e7004c401f7f377ca134e6f4515d3ce0d668c8214172f7ad71ec658` |
| Engine | `fsoc-88c15101c41d2c99` |
| Size | 24 cells, 1536 runs |

**Execution amendment (2026-10-02 23:10).** No confirmatory outcome had been read at this point, and `plan.json` is unchanged; the runner re-verified it on restart. The shared machine was at load average about 110, giving about 2.4 runs per minute, so both arms would have taken about 10 h.

The runner was stopped after 18 runs, all intact, and restarted with:
- the judged **cue** arm executed first;
- an execution-only `--arms` filter.

The runner's sha256 is now `8953ecf43e8ab4135fd550e994e0eb84b36c98d23096c5ef25d91af203281c76`. Its configs, layouts, metrics and rules are unchanged. If the descriptive `none` arm cannot finish, it is reported as incomplete.

## 3. Checks (after the change)

| Check | Result | Raw |
|---|---|---|
| `npm run backend:build` | OK | — |
| `node scripts/fsoc-darkhorse-check.mjs` (run twice, the second time on the final build after the campaign) | **47/48** both times. The failing test, "SEARCH Tier-1 mode reproducible", fails identically on the **pre-change** build: the same 2 runs, jitter/figure8/J10 baseline + cgt. It is a pre-existing P1 effect (physical smear at 10 px jitter), not O1; see below. The golden REGRESSION test (5 configs bit-identical) passes. | `checks/fsoc-darkhorse-check.txt` |
| `node scripts/fsoc-phase1b-check.mjs` | 13/13 | `checks/fsoc-phase1b-check.txt` |
| `node scripts/phase4c/o1-multibeacon-check.mjs` (new) | 19/19. Covers: <ul><li>12 single-target configs bit-identical pre vs post on the golden projection, the full frame JSON minus timing, and the Dark-Horse per-frame log. These include the 5 goldens, PS default, CGT lawnmower at 5 °/s, 10 °/s random, jitter 20, noise 20, and the O1 base config without extra beacons, clean and Gaussian-10.</li><li>schema keys absent by default;</li><li>multi-beacon determinism;</li><li>exogenous streams unperturbed by extra beacons;</li><li>rendering and flux factor;</li><li>hard gate;</li><li>designation metrics.</li></ul> | `checks/o1-multibeacon-check.txt` |

The pre-change build is kept at `docs/phase4c/o1/pre-o1-backend/`, a fresh `npm run backend:build` of the starting tree. It equals `optitrack-web-PHASE4C-RUN/.backend` except one documentation string in `disturbance-contract.js`.

**Pre-existing failure, reproduced on the pre-change build:** `checks/tier1repro.mjs` (output `checks/tier1repro-pre.txt`) replays `docs/darkhorse-search/baseline/tier1-repro-fixture.json` through `docs/phase4c/o1/pre-o1-backend` and reports `{"runs":12,"mismatches":["jitter/figure8/J10 cgt","jitter/figure8/J10 baseline"]}`. The Phase 4C baseline record (48/48) predates P1.

## 4. Results (SIMULATED; confirm seeds 102000–102031)

### 4.1 Run status
- The runner was **stopped by the 2 h background-task limit** at 802 / 1536 runs, on 2026-10-03 at about 01:10. It was not restarted: the machine was at load average 250, and the coordinator asked for no restart.
- **Judged cue arm: complete, 768 / 768.**
- Descriptive `none` arm: **incomplete**, 34 / 768 (sep1/linear 31, sep1/circular 3).
- All 802 raw logs and evaluations are intact: every eval has its run, there are no orphans, and every file parses.
- The aggregate was rebuilt from them with `--arms cue` (no new runs).
- Raw outputs, all in `campaign-confirm/`:
  - `runs/<run_id>.json.gz`: per-frame logs, about 137 KB each;
  - `evals/`;
  - `results.json`;
  - `summary.json` and `summary.md`;
  - `verdict.json`;
  - `plan.json`;
  - the log, `../campaign-confirm.log`.

### 4.2 Every cell, cue arm (32 runs per cell; every run locked at least once)

Definitions:
- Retention = locked frames on the designated beacon / locked frames, pooled; the CI resamples seeds.
- PS-16/17/18/19 = pass rates of the existing PS rows **for the designated target**.
- Rule = the pre-registered pass rule, judged on the clean cells only.

"Designated-locked frames with twin in view" = locked frames on the designated beacon while the twin was inside the image. This is computed as (locked frames with the twin visible) − (wrong-beacon frames): a wrong-beacon frame always has the twin in view. These are the frames in which the gates were actually tested.

| Cell (noise / sep / motion) | Retention % [95 % CI] | Runs < 95 % | Wrong-beacon frames | False switches: total / max per run / runs > 1 | First lock on designated (k/32) [95 % CI] | Median first lock s: designated / twin | Retention after a designated first lock % | Designated-locked frames with twin in view | PS-16 | PS-17 | PS-18 | PS-19 | Overall PS | Rule |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| clean/sep1/linear | 74.9 [63.1–85.0] | 14 | 12413 | 12 / 1 / 0 | 18/32 [38–74] | 8.6 / 9.4 | 100.0 | 33556 | 9% | 56% | 100% | 8% (n=13) | 2/32 | **FAIL** |
| clean/sep1/circular | 68.3 [52.4–84.1] | 10 | 16264 | 0 / 0 / 0 | 22/32 [50–84] | 7.1 / 6.9 | 100.0 | 31663 | 13% | 69% | 100% | N/A | 3/32 | **FAIL** |
| clean/sep1/figure8 | 68.4 [52.3–83.9] | 11 | 16123 | 1 / 1 / 0 | 21/32 [47–81] | 7.6 / 7.6 | 100.0 | 33173 | 9% | 66% | 100% | 0% (n=1) | 2/32 | **FAIL** |
| clean/sep1/random | 78.0 [65.5–89.4] | 12 | 11132 | 9 / 1 / 0 | 20/32 [44–79] | 7.8 / 4.9 | 100.0 | 35755 | 13% | 63% | 100% | 20% (n=10) | 3/32 | **FAIL** |
| clean/sep2/linear | 77.9 [64.7–89.6] | 10 | 10907 | 5 / 1 / 0 | 22/32 [50–84] | 8.6 / 8.9 | 100.0 | 20511 | 9% | 69% | 94% | 11% (n=9) | 3/32 | **FAIL** |
| clean/sep2/circular | 69.0 [53.2–84.7] | 10 | 16115 | 0 / 0 / 0 | 22/32 [50–84] | 6.3 / 6.7 | 100.0 | 18437 | 9% | 69% | 100% | N/A | 3/32 | **FAIL** |
| clean/sep2/figure8 | 60.2 [43.9–77.6] | 14 | 20310 | 1 / 1 / 0 | 18/32 [38–74] | 5.1 / 9.2 | 100.0 | 16844 | 9% | 56% | 100% | 0% (n=1) | 3/32 | **FAIL** |
| clean/sep2/random | 78.9 [65.7–90.8] | 10 | 10713 | 6 / 1 / 0 | 21/32 [47–81] | 6.2 / 6.0 | 100.0 | 19190 | 9% | 66% | 97% | 10% (n=10) | 3/32 | **FAIL** |
| clean/sep4/linear | 80.2 [70.8–88.6] | 15 | 9730 | 14 / 1 / 0 | 17/32 [35–71] | 3.4 / 8.2 | 100.0 | 0 | 9% | 53% | 56% | 0% (n=15) | 3/32 | **FAIL** |
| clean/sep4/circular | 66.4 [50.8–81.7] | 11 | 17557 | 0 / 0 / 0 | 21/32 [47–81] | 4.1 / 6.5 | 100.0 | 0 | 9% | 66% | 100% | N/A | 3/32 | **FAIL** |
| clean/sep4/figure8 | 52.2 [34.7–68.4] | 16 | 24441 | 0 / 0 / 0 | 16/32 [32–68] | 3.0 / 8.0 | 100.0 | 0 | 9% | 50% | 97% | 0% (n=1) | 3/32 | **FAIL** |
| clean/sep4/random | 86.8 [77.2–95.1] | 10 | 6656 | 8 / 1 / 0 | 22/32 [50–84] | 4.3 / 8.3 | 100.0 | 0 | 9% | 69% | 72% | 0% (n=10) | 3/32 | **FAIL** |
| gauss10/sep1/linear | 74.9 [62.7–85.8] | 14 | 12411 | 12 / 1 / 0 | 18/32 [38–74] | 8.6 / 9.4 | 100.0 | 33558 | 9% | 56% | 100% | 8% (n=13) | 3/32 | (outside verdict) fail |
| gauss10/sep1/circular | 68.7 [52.8–84.3] | 10 | 16263 | 0 / 0 / 0 | 22/32 [50–84] | 6.3 / 6.9 | 100.0 | 32295 | 13% | 69% | 100% | N/A | 3/32 | (outside verdict) fail |
| gauss10/sep1/figure8 | 68.4 [52.7–83.7] | 11 | 16123 | 1 / 1 / 0 | 21/32 [47–81] | 7.6 / 7.6 | 100.0 | 33174 | 9% | 66% | 100% | 0% (n=1) | 3/32 | (outside verdict) fail |
| gauss10/sep1/random | 78.0 [65.4–89.5] | 12 | 11130 | 9 / 1 / 0 | 20/32 [44–79] | 7.8 / 4.9 | 100.0 | 35752 | 13% | 63% | 100% | 10% (n=10) | 3/32 | (outside verdict) fail |
| gauss10/sep2/linear | 77.9 [63.6–89.9] | 10 | 10907 | 5 / 1 / 0 | 22/32 [50–84] | 8.6 / 8.9 | 100.0 | 20515 | 9% | 69% | 94% | 11% (n=9) | 3/32 | (outside verdict) fail |
| gauss10/sep2/circular | 69.0 [52.8–84.6] | 10 | 16114 | 0 / 0 / 0 | 22/32 [50–84] | 6.3 / 6.7 | 100.0 | 18437 | 9% | 69% | 100% | N/A | 3/32 | (outside verdict) fail |
| gauss10/sep2/figure8 | 60.2 [43.8–75.4] | 14 | 20308 | 1 / 1 / 0 | 18/32 [38–74] | 5.1 / 9.2 | 100.0 | 16855 | 9% | 56% | 100% | 0% (n=1) | 3/32 | (outside verdict) fail |
| gauss10/sep2/random | 78.9 [64.8–90.6] | 10 | 10710 | 6 / 1 / 0 | 21/32 [47–81] | 6.2 / 6.0 | 100.0 | 19195 | 9% | 66% | 97% | 10% (n=10) | 3/32 | (outside verdict) fail |
| gauss10/sep4/linear | 80.2 [70.4–88.7] | 15 | 9729 | 14 / 1 / 0 | 17/32 [35–71] | 3.4 / 8.2 | 100.0 | 0 | 9% | 53% | 56% | 0% (n=15) | 3/32 | (outside verdict) fail |
| gauss10/sep4/circular | 66.4 [48.3–81.9] | 11 | 17557 | 0 / 0 / 0 | 21/32 [47–81] | 4.1 / 6.5 | 100.0 | 0 | 9% | 66% | 100% | N/A | 3/32 | (outside verdict) fail |
| gauss10/sep4/figure8 | 52.5 [35.9–69.6] | 16 | 24196 | 1 / 1 / 0 | 16/32 [32–68] | 3.0 / 8.0 | 100.0 | 0 | 9% | 50% | 97% | 0% (n=1) | 3/32 | (outside verdict) fail |
| gauss10/sep4/random | 86.8 [77.0–94.9] | 10 | 6669 | 8 / 1 / 0 | 22/32 [50–84] | 4.4 / 8.3 | 100.0 | 0 | 9% | 69% | 72% | 0% (n=10) | 3/32 | (outside verdict) fail |

Totals over the 12 clean cells: 608 933 locked frames; 172 361 on the twin (28.3 %); 56 identity changes. Gaussian-10: 609 319 / 172 117 / 57. No locked measurement was ever nearest neither beacon ("other" = 0).

### 4.3 What the numbers show

1. **The gates keep the designation once it is acquired.** Retention after a designated first lock is **100.0 % in all 24 cells**: 240 clean runs and 240 Gaussian-10 runs. Not one locked frame moved to the twin. The twin was in the image for 31–36 k designated-locked frames per cell at 1° and 17–21 k at 2°, so the CGT physical / NIS gates and the ROI were genuinely exercised. At 4° the twin was never in the image while the designated beacon was tracked (separation = FOV width), so 4° says nothing about the gates.
2. **The false-switch criterion holds everywhere.**
   - Maximum per run: 1. No run exceeded it.
   - All 113 identity changes (cue arm, both noise levels) go **twin → designated**. They are recoveries after a loss, when the lawnmower or warm search found the designated beacon.
   - No change ever went designated → twin.
3. **Retention fails because the first acquisition picks the twin.** Clean cells: 240 / 384 first locks (62.5 %) were on the designated beacon. The per-cell rate was 16–22 / 32, giving pooled retention of 52–87 %.
4. **The cause is the stale cue, as predicted in §1.3** (clean cells). A first lock early enough that the designation region could not yet contain the twin went to the designated beacon **46 / 46** times. The condition is t ≤ (separation − 28 px) / 170 px/s, i.e. 0.78 / 1.72 / 3.60 s at 1° / 2° / 4°; it is conservative because the candidate is chosen before the lock. Later first locks were on the designated beacon 194 / 338 times (57 %). Median first-lock times were 3–9 s, from the lawnmower cold search.
5. **The cue helps, but only early.** In the 34 cue/none pairs that ran, the first lock differed 7 times, always none = twin → cue = designated.
6. **Noise σ 10 DN changes almost nothing.** In all 384 run pairs, the first-lock identity is the same as in the clean run of the same seed. Retention differs by ≤ 0.4 points per cell.

## 5. Verdict against the pre-registered rule

**O1: FAIL. 0 / 12 clean cells pass.**

| Criterion | Status |
|---|---|
| Every run ≤ 1 false switch | Holds in all 12 clean cells, and in all 12 Gaussian-10 cells |
| Pooled retention ≥ 95 % | Fails in every cell; best 86.8 % (4° random), worst 52.2 % (4° figure8) |

Per plan §O1, **PS row 8 (multiple targets) stays MISSING**. The off-by-default capability exists, renders, scores and is bit-identical when off, but the pre-registered designation claim is not met.

The supported sub-claim: once the designated target is locked, the existing gates did not lose it to an identical twin (100 % retention, 0 designated → twin switches, 480 runs). This is tested at 1° and 2°; at 4° the twin was never in view.

The falsified part: a single operator click at t = 0 does not identify an identical twin through a lawnmower cold acquisition that takes seconds.

The obvious next step is NOT tested here and would need its own pre-registration: cue-directed acquisition, i.e. slewing to the cue first or a warm search seeded by it, or re-cueing at acquisition time.

## 6. Patch and integration notes
- **`O1.patch`:** relative to `optitrack-web-PHASE4C-RUN`; sha256 `eedc55c506efe9c85f89e41bd287f842867e4f66c6716340172b78fb7bfd50d9`. It contains:
  - `diff -u RUN/<file> CLONE/<file>` for the 7 changed sources: `src/sim/{types,detector,imageSynth,engine}.ts` and `src/backend/{schema,sim-run,darkhorse}.ts`;
  - `diff -u /dev/null` for the 3 new files: `scripts/phase4c/o1-campaign.mjs`, `scripts/phase4c/o1-multibeacon-check.mjs` and `docs/phase4c/o1/checks/tier1repro.mjs`.
- **Applying it:**
  - The paths are absolute, so use `patch -p6` from a tree root.
  - Verified: applied to a copy of RUN, it reproduces this clone's `src/` and scripts exactly.
  - Against the **live** 4C tree (dry run) it fails 2 hunks: the `EngineOptions` block in `engine.ts` (next to the new `smearModel` option) and the options object in `sim-run.ts`. Both are adjacent-line conflicts in option lists, not logic conflicts.
- **Smear:** extra beacons reuse the designated beacon's rendered smear vector, after its clamp or guard (`ponytail:` comment in `engine.ts`). They therefore follow whichever `smear_model` the live tree selects.
- **Not in the patch:** build output (`.backend/`, `docs/phase4c/o1/pre-o1-backend/`), this file, the check outputs and the campaign data.
- **Nothing was committed.** No GUI or frontend file was touched, and no tracker parameter or default changed.


---

## Integration decision (integrating session, 2026-10-03)

**Verified independently** from the raw evals in `campaign-confirm/evals/`, cue arm, 768 runs:

| Measure | Value |
|---|---|
| Clean-cell retention | 52.2–86.8 % (threshold 95 %) |
| Runs with > 1 false switch | 0 |
| First lock on the designated beacon | 16–22 of 32 runs per cell |
| Pooled retention | 71.7 % |

**Verdict: FAIL**, as reported.

**Not merged.** `O1.patch` is kept here as evidence and is **not** applied to the Phase 4C working tree:
- the feature failed its pre-registered rule;
- adding unpromoted code to the engine and schema enlarges the default path for no measured benefit.

PS row 8 stays **MISSING**.

**Diagnosed cause, for a future redesign:** the operator cue is the designated target's *initial* position. Lawnmower acquisition takes 3–9 s, so the cue is stale by the time a beacon is first seen.

Two remedies are candidates. Neither is tested:
- a cue that moves with a declared maximum target speed, so its radius grows with elapsed time;
- designating by an observable that persists, such as a coded or blinking beacon. Its prior art is the OCC literature in `docs/PHASE4B_FSOC_RESEARCH_LEDGER.md`.

**Campaign note:** the 2-hour tool limit cut the run at 802 of 1,536. The judged arm (cue) is complete; the descriptive no-cue arm has 34 of 768 runs.

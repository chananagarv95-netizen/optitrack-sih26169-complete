# Phase 4D MB — multi-beacon / designated target, cue-directed acquisition, re-designation

**Status:** IN PROGRESS (this file is written incrementally; sections marked *pending* are not yet measured).
**Tree:** `optitrack-web-PHASE4D-MB`, an APFS clone of `optitrack-web-PHASE4D-20261003` (parent, read-only). Before any change, `src/`, `scripts/` and `configs/` were identical to the parent (`diff -rq`), and a fresh `npm run backend:build` equalled the parent's `.backend`. That build is kept as `docs/phase4d/multibeacon/pre-mb-backend/`; it is the PRE engine for the identity checks.
**Everything is EXPERIMENTAL and OFF by default.** No frontend, firmware or CAD file was touched. Nothing was committed.

## 1. Design

### 1.1 Starting point: O1
`docs/phase4c/o1/O1.patch` was applied by hand. 7 sources applied cleanly; 2 hunks were rejected because of adjacent-line conflicts with Phase 4C/4D option lists: the `EngineOptions` block in `engine.ts` (next to `smearModel`) and the options object in `sim-run.ts`. Both were merged by hand.

O1's API, renderer, detector hard gate, truth columns (`x<i>_u/v`) and metrics are kept. O1's own runner `scripts/phase4c/o1-campaign.mjs` was dropped: the standard grid runner now covers it (§1.5). O1's check became `scripts/phase4d/mb-check.mjs` (§3).

### 1.2 API (PS profile only; every key optional; absent = nothing constructed)

```jsonc
"extra_beacons": [ { "offset_deg": { "az": -0.935, "el": 0.354 }, "amplitude": 1 } ],   // O1, unchanged (1..4)
"designation": { "mode": "operator_cue", "x_px": 1924.5, "y_px": 978.5,                // OPERATOR INPUT: cue at t = 0
                 "radius_px": 96,              // declared cue uncertainty (default 20, as O1)
                 "max_speed_px_s": 170,        // declared max target speed (default 170, as O1)
                 "acquisition": "cue_directed",// NEW. default; "gate_only" = O1 behaviour
                 "intended_beacon": 0 },       // NEW. SCORING LABEL only, never passed to the tracker
"designation_events": [                        // NEW. OPERATOR INPUT: runtime re-designation
  { "t_s": 8, "cue_px": { "x_px": 1453.8, "y_px": 1101.8 }, "radius_px": 96, "intended_beacon": 0 } ]
```

- `designation` and `designation_events` are **arm settings** (`ARM_SETTINGS`): they are operator inputs to the tracker, not part of the world, so arms with and without them are paired. `extra_beacons` are physics.
- Validation:
  - cues must lie on the screen;
  - events must be in time order within the run and need an initial `designation`;
  - `intended_beacon` must name an existing beacon.
- `sim-run.ts` passes the tracker only `{ t_s, x_px, y_px, radius_px }` per cue, plus `max_speed_px_s` and the acquisition mode. `intended_beacon` stays in the config, where only the post-run scorer reads it.

### 1.3 Tracker behaviour (`src/sim/engine.ts`, `src/sim/searchSupervisor.ts`, `src/sim/searchPlanner.ts`)

The operator's cues are converted to bearings with the screen calibration (`scene.toBearing`), which the search planner already uses. A cue becomes active at the first frame with t ≥ t_s.

**At activation:**
- **Re-designation (t_s > 0):** any current track is released. The estimator is reset and the state machine returns to SCANNING (`SEARCH_WARM`).
- **Cue-directed (default):** the search restarts as a warm planner pass. The pattern is `centred`, with its centre and first waypoint at the cue, and concentric rings out to the screen edge. When the pass ends, the normal cold lawnmower takes over. `SearchPlanner.start` gained an optional `warmPattern` argument for this one pass; nothing else in the planner changed.
- **Gate-only (O1):** the initial cue leaves the cold lawnmower unchanged. A re-designation restarts a cold pass from the current pose.

**Gating the first lock.** Until the designated target is locked (first TRACKING after the cue), the scanning detector uses a **hard** gate centred on the cue's encoder-frame projection. Blobs outside it are not candidates. Its radius is:

- O1 disc: `r(t) = radius_px + max_speed_px_s · (t − t_s)`, the set the designated beacon can have reached.
- **Seen-disc cap (cue-directed only, added after the dev diagnosis in §2):** `r ≤ R_seen(t)`.
  - `R_seen` is the radius of the largest cue-centred disc that the camera has shown in full.
  - Each frame it is updated as `R_seen(t) = max(R_img(t), R_seen(t − dt) + max_speed_px_s · dt)`.
  - `R_img` is the distance from the cue to the nearest edge of the current image (encoder pose, FOV minus the target footprint margin). Image edges that border the off-screen area do not count, because nothing can be detected there. `R_img` is negative while the cue is outside the image.
  - Effect: a beacon met first on the slew toward the cue cannot start the track while a beacon nearer the cue may still be outside the image. Inside the gate the existing score decides; for identical twins SNR and area tie, so the blob nearest the cue wins.
  - Inputs are the cue, the encoder pose, the FOV, the screen calibration and the declared speed. No truth is used.

**After the first lock:** O1's behaviour, unchanged. The track carries the identity through the CGT physical and NIS gates, the estimator gate and the ROI. Loss, warm search and cold search are as before.

**Wrong-target rejection:** no new gate. It is measured (take-overs, §1.4).

**Requirements:** cue-directed acquisition needs the CGT planner (`tracker_policy: cgt` with `cgt.cold_search` set to lawnmower, centred or greedy). Otherwise the engine throws.

### 1.4 Metrics (`evaluateDesignation`, `src/backend/darkhorse.ts`; scorer truth only)

**Identity and windows**
- **Locked frame:** TRACKING with an accepted measurement. Its identity is the beacon whose truth pixel is nearest the measurement, within 20 px; otherwise "other". Unchanged from O1.
- **Designation windows:** the scorer reads the schedule of `intended_beacon` labels. Window 0 runs from t = 0 to the first event; each event opens a new window.

**Retention and switches**
- **Retention:** locked frames on the beacon designated at that time, divided by all locked frames. Pooled per cell; the 95 % interval resamples seeds.
- **False switch:** an identity change between consecutive locked frames ("other" skipped). The one exception is the **commanded switch**: the first change after a re-designation, onto the newly designated beacon. Without events this equals O1's definition.
- **Take-over (wrong-target switch):** an identity change onto a beacon that is not the designated one.

**Times**
- **W0 lock time:** time from t = 0 to the first locked frame on the initially designated beacon. This is **cue-directed acquisition time. It is NOT PS-16 evidence** (PS-16 is a blind, random-start acquisition) and is reported separately.
- **W1 switch-to-lock time:** time from the re-designation to the first locked frame on the newly designated beacon.

### 1.5 Campaign machinery
- `scripts/fsoc-darkhorse-campaign.mjs` gained optional `grid.seed_patches[cellId][seed]`. This is a per-run world/operator patch, merged before the arm patch and covered by `grid_sha256`. Grids without it expand exactly as before: an unchanged code path that adds no plan fields.
- `scripts/phase4d/mb-grid.mjs` writes the grid. It contains the **simulated operator** (§1.6).
- `scripts/phase4d/mb-report.mjs` turns `summary.json` into the per-cell table and the pre-registered verdict.

### 1.6 Truth boundary
- **The cue is operator input.** In this simulation the "operator" is `scripts/phase4d/mb-grid.mjs`, which runs before any run, outside the tracker. It:
  1. reads the scene (truth) to find the screen point of the beacon it means at the designation time, by stepping the same seeded `SceneTarget` the engine steps;
  2. adds Gaussian noise of 0.2° σ per axis in bearing;
  3. writes plain screen pixels into the config.
- The engine and tracker receive those pixels and the declared radius and speed. They never read simulator truth for designation.
- The `intended_beacon` label is not passed to the tracker. `mb-check.mjs` proves this: changing the label leaves the per-frame log bit-identical.
- Truth is used by the renderer (all beacons) and by post-run scoring only (`frame.truth.extras`, `x<i>_u/v` columns, labels).

## 2. Development (dev seeds 107000–107031 only)

All development used the dev seeds only. Material is in `docs/phase4d/multibeacon/dev/`:
- `grid-dev-o1arm.json`: the same generator as the confirm grid, plus a descriptive `gate_only` arm that was never run;
- `campaign-dev-v1/` and `campaign-dev-v2/`: raw logs and evaluations, cue arm, 32 cells × 32 seeds;
- `dev-v1-table.txt` and `dev-v2-table.txt` (from `scripts/phase4d/mb-dev-table.mjs`);
- `diag-sep1-linear.txt` (from `scripts/phase4d/mb-diag.mjs`).

**Smoke test** (one hand-made 2° layout, 20 s). First lock on the designated beacon:
- gate-only (O1): 11.27 s;
- cue-directed: 1.50 s.

### 2.1 Dev v1: cue-directed search + O1 disc, no seen-disc cap

| | Retention | First lock on the twin |
|---|---|---|
| 4° cells (16) | 100 % | — |
| Switching cells (8) | 100 %; 256/256 runs locked the new beacon ≤ 2 s (median 1.10 s at 2°, 1.47 s at 4°) | — |
| 2° | 93.8–98.9 % | 1–2 runs per cell |
| 1° | 68.8–87.3 % | 8–12 runs per cell |

The failing seeds were the same in every motion, which pointed to geometry rather than motion.

**Diagnosis** (`diag-sep1-linear.txt`, linear 1° clean): state at the first SCANNING → ACQUIRING transition.
- **8 / 10** wrong first locks: the twin was met during the slew toward the cue. The camera was still 257–397 px from the cue, and the designated beacon, which was nearer the cue, was **not yet in the image**. The O1 disc had already grown past the twin. The 3 correct contrast runs had the designated beacon in view.
- **2 / 10** (107021, 107031): the noisy cue itself lay nearer the twin (35–37 px from it vs 137–172 px from the designated beacon). Seed 107031's cue error is 105 px (3.3 σ). No cue-based rule can resolve these.

**Change (the only algorithmic change made after a dev run):** the seen-disc cap of §1.3.

### 2.2 Dev v2: + seen-disc cap (= the frozen code)
The same 10 seeds, re-diagnosed:
- 7 of the 8 slew-bias runs now lock the designated beacon;
- 107003 still locks the twin: by the decision time the designated beacon had moved toward it (114 vs 100 px from the cue);
- the two operator-error seeds are unchanged, as expected.

Every remaining wrong first lock checked in v2 had the twin **nearer the cue than the designated beacon** at decision time:
- linear 1°: 107003, 107021, 107031;
- figure8 1°: 107006, 107013;
- linear 2°: 107031.

So the nearest-to-cue rule chose as defined; the ambiguity comes from cue noise plus target motion before the lock.

### 2.3 Dev v2 campaign (frozen code, engine `fsoc-54142e2477bc0286`; 1024 runs; `fsoc-darkhorse-verify`: 1024 raw logs, 0 differences)
Full tables: `dev/dev-v2-table.txt` and `dev/campaign-dev-v2/mb-summary.md`.

**Pooled retention, clean cells (Gaussian-10 within 0.1 points of clean in every cell):**

| | linear | circular | figure8 | random |
|---|---|---|---|---|
| 1° | 93.2 | 93.7 | 90.2 | 95.6 |
| 2° | 98.9 | 100.0 | 96.9 | 100.0 |
| 4° | 100.0 | 100.0 | 100.0 | 100.0 |

**Switching cells:** retention 100 % in all 8; W1 lock ≤ 2 s in 255 / 256 runs (one run 2.90 s); W1 median 1.10 s at 2° and 1.43–1.50 s at 4°.

**Across all cells:** max false switches per run = 1; take-overs = 0.

**Dev outcome under the pre-registered rule:** 17 / 20 clean cells. The 1° linear, circular and figure8 cells fail rule (i); all switching cells pass rule (ii).

**Change from v1 to v2:**

| | v1 | v2 |
|---|---|---|
| 1° | 68.8–87.3 % | 90.2–95.6 % |
| 2° | 93.8–98.9 % | 96.9–100 % |
| 4° and switching | unchanged | unchanged |

## 3. Checks (frozen code, engine `fsoc-54142e2477bc0286`; raw output in `checks/`)

| Check | Result | File |
|---|---|---|
| `npm run backend:build` | OK | — |
| `node scripts/fsoc-darkhorse-check.mjs` | *pending (run solo after the campaign: it has a FPS gate)* | `fsoc-darkhorse-check.txt` |
| `node scripts/fsoc-phase1a-check.mjs` | 9 / 9, exit 0 | `fsoc-phase1a-check.txt` |
| `node scripts/fsoc-phase1b-check.mjs` | 13 / 13, exit 0 | `fsoc-phase1b-check.txt` |
| `node scripts/fsoc-benchmark-check.mjs` | 5 / 5, exit 0 | `fsoc-benchmark-check.txt` |
| `fsoc-ps-check.mjs` against `FSOC_PORT=4011 node .backend/backend/server.js` | **18 / 18**, exit 0. Server stopped afterwards; evidence in `checks/ps-evidence/` | `fsoc-ps-check.txt` |
| `node scripts/phase4a/misstol-sim-identity.mjs` | 32 / 32 configs bit-identical, exit 0 | `misstol-sim-identity.txt` |
| `P1_POST_SMEAR_MODEL=physical node scripts/phase4c/p1-smear-identity.mjs ../optitrack-web-PHASE4B-20261002/.backend` | `pass: true`, exit 0. 11 of 15 configs identical; all 15 consistent (the 4 that differ reached the clamp) | `p1-smear-identity-physical.txt` |
| the same without the env var | all 15 configs `identical: true`. `pass: false`, exit 1, from the streak sub-check only (rendered smear clamps at 24 px in the default renderer), which is expected | `p1-smear-identity-default.txt` |
| `tsc --noEmit -p tsconfig.json` / `-p tsconfig.backend.json` | exit 0 / exit 0 | `tsc-frontend.txt`, `tsc-backend.txt` |
| `npx eslint` on the 15 changed or new source and script files | 0 errors, 1 warning. The warning is pre-existing and also in the parent: unused `n` in `detector.ts` | `eslint.txt` |
| `node scripts/phase4d/mb-check.mjs` (adapted O1 check + MB) | **26 / 26**, exit 0 | `mb-check.txt` |

**`mb-check.mjs` covers:**
- **Single-target bit-identity.** 14 configs run on the PRE engine (`pre-mb-backend`) and on this tree. Three things are compared: the golden projection, the full frame JSON minus timing, and the Dark-Horse per-frame log. The 14 configs are:
  - the 5 goldens;
  - PS default;
  - CGT lawnmower at 5 °/s;
  - 10 °/s random;
  - jitter 20;
  - noise 20;
  - O1 base clean and Gaussian-10;
  - the MB base with physical smear, clean and Gaussian-10 random.
- **Schema:**
  - new keys are absent by default;
  - designation and events are arm settings;
  - the validation errors fire.
- **Multi-beacon runs:**
  - determinism;
  - stream independence;
  - feature-off guard.
- **O1 units:** rendering and flux factor; hard gate; O1 metrics, which reproduce O1's synthetic-log expectations exactly.
- **New tests:**
  - re-designation metrics on a synthetic log (commanded switch, take-over, per-window lock time);
  - the cue-directed search's first waypoint is the cue bearing; gate-only keeps the cold lawnmower path frame for frame; cue-directed without the planner throws;
  - seen-disc cap regression (dev seed 107000 layout: designated first lock; v1 locked the twin);
  - truth boundary: changing `intended_beacon` leaves the per-frame log identical;
  - closed-loop re-designation: TRACKING before the event, SCANNING at the event frame, new beacon locked 1.10 s after it, 100 % retention after, 0 false switches.

## 4. Pre-registration
*pending — `PREREGISTRATION.md`*

## 5. Results (confirm seeds 108000–108031)
*pending*

## 6. Verdict
*pending*

## 7. Limitations
*pending*


---

## 5. Results (confirm seeds 108000–108031) — written by the integrating session

**Source:** `scripts/phase4d/mb-report.mjs` → `campaign-confirm/mb-summary.md`, `mb-verdict.json`. The engine is the frozen, pre-registered `fsoc-54142e2477bc0286`, with **1,024 / 1,024 raw logs verified, 0 differences**.

**Rule (i), clean cells:** retention ≥ 95 % and ≤ 1 false switch per run.
- **11 / 12 pass.** Linear, circular and random pass at every separation, and figure-8 passes at 2° and 4°.
- **Figure-8 at 1° fails:** retention 93.7 % [84.3–100.0]; 30 / 32 runs locked the designated beacon (2 runs did not); ≤ 1 false switch per run.
- The σ 10 cells (reported, not judged) repeat the clean results.

**Rule (ii), switching cells** (re-designation at t = 8 s): **8 / 8 pass.**
- 31–32 / 32 runs lock the newly designated beacon within 2 s of the event; median 1.10–1.50 s.
- Retention on the new target afterwards is 98.5–100 %.

**Rule (iii), single-target identity:** the checks in `checks/` passed:
- PS check 18 / 18; miss tolerance 32 / 32;
- P1 identity physical PASS, and default 15 / 15 identical;
- phase1a / phase1b / benchmark checks; eslint.

## 6. Verdict

**FAIL** under the pre-registered all-cells rule. The cause is a single clean cell (figure-8, 1° separation, 93.7 % < 95 %).

**Against Phase 4C O1:** that was 0 / 12 clean cells, at 52–87 % retention. Cue-directed acquisition fixes the measured O1 failure everywhere except two figure-8 runs at the closest separation. Runtime re-designation works: 8 / 8 switching cells pass.

The mode stays **EXPERIMENTAL, off by default**, and PS row 8 is not claimed as met. The rule was not changed after the result.

## 7. Limitations

- **Interruption:** the confirmatory run was paused at 289 / 1,024 runs (the user's laptop was overheating). Its processes then died, and the same command was restarted with the same plan and engine identity; completed runs were skipped. The interruption did not affect results; the verify step shows 0 differences.
- **Truth boundary:** the "operator" cue is simulated from the scene (with 0.2° noise), outside the tracker. Cue-directed acquisition times are not PS-16 blind-acquisition evidence.
- The two failing figure-8 runs at 1° were not diagnosed further. That would be development on confirm data.

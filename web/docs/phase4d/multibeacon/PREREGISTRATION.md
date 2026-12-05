# Phase 4D MB — pre-registration of the confirmatory test

**Written:** 2026-10-03, after development on dev seeds 107000–107031 and **before any run on the confirm seeds 108000–108031**. No confirm-seed outcome has been computed or read.
**Code frozen:** engine identity `fsoc-54142e2477bc0286`. This is the build that ran dev v2 (`docs/phase4d/multibeacon/dev/campaign-dev-v2/plan.json` records the same engine). If anything changes after the confirmatory run, the change is reported and that run does not count for it.

## Hypothesis
With two identical beacons ("twins"), an operator cue with 0.2° σ noise per axis, cue-directed acquisition and O1's gates together give:
- designation retention ≥ 95 % per clean cell;
- after a runtime re-designation, the newly designated beacon locked within 2 s in ≥ 90 % of runs, with ≥ 95 % retention on it afterwards.

## Grid
**File:** `configs/phase4d-mb.json`, written by `scripts/phase4d/mb-grid.mjs`.

| | |
|---|---|
| **File SHA-256** | **`7ec8b54f4bb8c29a039ecaab321944f9b39a445b526a4667dbd3660aa2ed3563`** |
| `grid_sha256` (object hash, as `plan.json` records it) | `79afbe443ecc4266f6144c174bcb29bd4f21a3bd282b15945c90f2075eed3749` |

**Base** (PS26169_COMPLIANCE defaults):
- 60 s, 30 fps, 640 × 480, 4 × 3° FOV;
- 2000 × 2000 screen, 5 °/s, 10 px square;
- `smear_model: 'physical'`, `tracker_policy: 'cgt'`, `cgt.cold_search: 'lawnmower'`, `detector_smear_tolerance_px: 22`.

The base equals O1's, plus physical smear.

**Cells** (32 cells × 32 seeds = 1024 runs, one arm `cue`):
- `mb/<motion>/sep<s>-<noise>`: separation s ∈ {1°, 2°, 4°} × motion ∈ {linear, circular, figure8, random} × noise ∈ {clean, Gaussian σ 10 DN} = 24 cells. These are O1's confirm grid.
- `mbswitch/<motion>/sep<s>-switch`: s ∈ {2°, 4°} × the 4 motions, clean = 8 cells, with a re-designation at t = 8 s.

**Layout per seed** (O1's procedure, `makeRng(seed ^ 0x01b0c0de)`):
- the designated start is uniform on the screen;
- one extra beacon at amplitude 1 sits at a rigid bearing offset = separation along a uniform direction θ. The offset uses the first of θ + k·90° that is on the screen at the start; in switching cells it must also be on the screen at every frame up to 8 s.

**Simulated operator** (outside the tracker; reads the scene truth):
- cue = the meant beacon's screen point at the designation time + N(0, 0.2°) per axis in bearing, from stream `makeRng(seed ^ 0x0c0e0001)`;
- declared `radius_px: 96` (3 σ at 160 px/°) and `max_speed_px_s: 170` (O1's derived bound).

**Switching cells:** the operator first designates the extra beacon (t = 0) and re-designates the `target` beacon at t = 8 s. Reason: the `target` reflects at the screen edges and stays on the screen for the whole run, whereas an extra beacon (rigid offset) can leave the screen. Leaving the screen would confound the post-switch retention with "designated target left the scene".

**Seeds:**
- confirm 108000–108031 (fresh; never run before this file);
- development used only 107000–107031.

## Metrics
Defined in `MB_RESULTS.md` §1.4 and implemented in `evaluateDesignation`, `src/backend/darkhorse.ts`.

## Pass rule (all must hold; fixed now, not to be changed)
**(i) Every clean cell** (the 12 `mb/*/sep*-clean` cells and the 8 `mbswitch` cells):
- pooled designation retention ≥ 95 %;
- **and** every run has ≤ 1 false switch. This is O1's rule unchanged. In switching cells, the designated beacon changes at the event, and the one commanded switch onto the newly designated beacon is not a false switch.

**(ii) Every switching cell:**
- ≥ 90 % of its runs (≥ 29 of 32) lock the newly designated beacon within 2.0 s of the re-designation. "Lock" = the first TRACKING frame with an accepted measurement whose identity is the newly designated beacon (W1 lock time ≤ 2.0 s);
- **and** pooled retention on it from the event to the end of the run ≥ 95 %.

**(iii) All single-target identity checks pass:**
- `fsoc-darkhorse-check` 48/48;
- `fsoc-phase1a-check`, `fsoc-phase1b-check`, `fsoc-benchmark-check`;
- `fsoc-ps-check` 18/18;
- `misstol-sim-identity`;
- `p1-smear-identity` with `P1_POST_SMEAR_MODEL=physical` (exit 0), and without it (all 15 configs `identical: true`; its streak sub-check failing in that mode is expected);
- `tsc` for both tsconfigs, and `eslint` on the changed files (0 errors);
- `scripts/phase4d/mb-check.mjs`: all tests pass.

**Reporting:**
- Gaussian-10 cells are reported with the same numbers, outside the verdict (as in O1).
- W0 (cue-directed time to the first designated lock) is reported separately and is **never** PS-16 (blind random-start) evidence.

**Verdict:** PASS iff (i), (ii) and (iii) all hold. Rules (i) and (ii) are computed by `scripts/phase4d/mb-report.mjs` from the verified `summary.json`.

## Execution (once)
```
node scripts/fsoc-darkhorse-campaign.mjs --grid configs/phase4d-mb.json --seeds confirm --out docs/phase4d/multibeacon/campaign-confirm --jobs 4
node scripts/fsoc-darkhorse-verify.mjs docs/phase4d/multibeacon/campaign-confirm
node scripts/phase4d/mb-report.mjs docs/phase4d/multibeacon/campaign-confirm
```
`--jobs 4` instead of 6: the coordinator's instruction, because the machine is shared. The result is reported whatever it is. If the run is interrupted, it is resumed with the same command: the runner refuses a different plan, and completed runs are kept.

## Expectation from development (stated before the run, so it cannot be read as a post-hoc story)
On the dev seeds, the frozen code met (i) in 17 of 20 clean cells and (ii) in all 8 switching cells. It failed (i) at 1°: linear 93.2 %, circular 93.7 %, figure8 90.2 %; random 95.6 % passed. Every wrong first lock checked there had the twin nearer the cue than the designated beacon at decision time, through cue noise plus target motion. **A FAIL at 1° on the confirm seeds is therefore expected.**

## Frozen files (SHA-256)
```
96232b14af9af3a7069f8bfb4b2ae5e676bd02020bb986769bddae77f00ef8bc  scripts/phase4d/mb-grid.mjs
03f761106885ca8133000fbb94f9d6bb1a15bdfda394af32764144d223ee8541  scripts/phase4d/mb-report.mjs
f3dd6e62952e8490b9b6d87937a03e9d63aaebda29f5afe389cf1497f975d4a3  scripts/fsoc-darkhorse-campaign.mjs
e903071c72529fea1b7669d47eb27a91b9ca69ad190857122eb6e2022cbad077  scripts/fsoc-darkhorse-verify.mjs
acfbab192facfc76e773122749cb7588ec8b7bf654afff8fa79a73f0c713f8e2  src/sim/engine.ts
9a9659a24bcf1967c808fcc20c9a1ce139545beb5ce2b5512708ba8ed758fd48  src/sim/searchSupervisor.ts
0ed0d0fc98ad2eeb6a83d0e6b1b5ab6f2f6f56ce0a8f1feaf8f623537c1b5f74  src/sim/searchPlanner.ts
54f8eae87cd2fc852b0798a8e3224b657ee4546a0c833b90b018120ae3729dbc  src/sim/detector.ts
3da39cd820e5091080c257e24ccda78552cfad209a309c645844eae203fd66f7  src/sim/imageSynth.ts
f5ba18ee6b57ee06ed4c73d9e9b9dca492902a2125d96f81f060312cc6281386  src/sim/types.ts
8a36f206a949a4aa3e1e13e78592abf258fb9d3eef1d9e7b3ac5884244d2ae52  src/backend/schema.ts
1f9603ff980a24d57c4da19afc8a7b9336890184d54befe50b0e2a04741795ba  src/backend/sim-run.ts
9a6032481a3d64d313eb4a01ac8102a6641d3012af7cb5d4108a44720d9721e5  src/backend/darkhorse.ts
```

# Phase 4C baseline record (immutable)

**Recorded:** 2026-10-02, before any Phase 4C code change. This file and the files beside it are made read-only (chmod 444). Later Phase 4C results compare against them and never overwrite them.

## Tree

| Item | Value |
|---|---|
| Working copy | `DARKHORSE-TIER1-IMPL/optitrack-web-PHASE4C-20261002`, an APFS clone of the Phase 4B copy. The Phase 4A and 4B copies are untouched. |
| Git HEAD | `7a4e4b52a1ec912da6ed6aaba81edd352c6846b3` ("docs: Phase 2 strategic audit") |
| Working tree | Dirty: the uncommitted Phase 3 / 4A / 4B changes (`git-status-at-4c-start.txt`, 56 entries + the 4C docs directory). Nothing was committed (not requested). |
| Code-tree manifest | `tree-manifest.sha256`: 295 files under src/, scripts/, configs/, packaging/, hardware-tests/, the GT-1 harness and root configs. Digest of the manifest: `4dec29e208329b44a3c3ebac5321396ab403b329adb72ade5b5a4ee1060f4268`. |
| Engine version (backend health) | `fsoc-0a982d6fe95eb360` |
| Live deployment | https://optitrack-red-demo.vercel.app (production deployment `l4pikdw7c`, per the Phase 3 / 4A records). HTTP 200 on a read-only request at Phase 4C start. **Not modified in Phase 4C.** |

## Defaults at baseline (from code)

| Setting | API default (`src/backend/schema.ts`) | GUI PS form (`src/lib/fsoc-scout/scenario-form.ts`) |
|---|---|---|
| Tracker policy | baseline (`worker.ts` L134 `?? 'baseline'`) | baseline (`trackerPolicy: "baseline"`) |
| Detector smear tolerance | off (optional; schema max 40) | derived from slew (22 px at 5 °/s) |
| Cold search | spiral (`CGT.coldSearch`) | lawnmower **only when CGT is selected** |
| Rendered smear | 0.6 × per-frame image motion, **clamped at 24 px** (`engine.ts` L314–318) | same |
| Miss tolerance | 2/30 s; slack 0 | same |
| Video coast search | gate (full-frame off) | same |
| ML verifier | off | off |
| Decoder timestamps (backend MP4 path) | ffprobe `best_effort_timestamp_time` text (6 decimals) | — |

## Metrics at baseline

These are the Phase 4A closure values, unchanged by Phase 4B (`docs/PHASE4A_SIH_CLOSURE_REPORT.md`):
- **Acquisition A/B:** P(lock ≤ 2 s) 14.4 % at 5 °/s and 12.1 % at 10 °/s (CGT, derived, lawnmower; SIMULATED).
- **GT-1 eval-02 (CGT, default PS path):**
  - centroid RMSE 0.064–0.45 px;
  - loss < 5 % on 6/12;
  - reacquisition ≤ 1 s on 8/12;
  - PS-max loss 28.8–70.7 %;
  - blur detection 3–15 %.
- **Hosted Benchmark Lab:** 14.2 FPS at 2000×2000.
- **Simulation under 7-shard load:** 140/140 runs ≥ 20 FPS.
- **Portable package:** 11/11 clean-environment checks.

## Regression suites at baseline (run on this copy, baseline build)

| Suite | Result |
|---|---|
| fsoc-benchmark-check | 5 passed, 0 failed |
| fsoc-darkhorse-check | {"passed":48,"failed":0} |
| fsoc-phase1a-check | {"passed":9,"failed":0,"evidence":"/private/tmp/optitrack-phase1a-check"} |
| fsoc-phase1b-check | {"passed":13,"failed":0,"evidence":"/private/tmp/optitrack-phase1b-check"} |
| fsoc-ps-check | 18/18 PS checks passed |
| library-reverify | library-reverify: all 6 stored traces reproduce with the current source |
| median-check | median-check: 97 cases, 5617104 px, bit-identical. 2000x2000: insertion sort 319 ms, sorted columns 100 ms |
| misstol-sim-identity | misstol-sim-identity: 32/32 configs bit-identical with slack 0.5 vs 0 (30 and 60 fps, CGT) |
| poisson-check | poisson-check: 1998336 draws bit-identical (guided vs binary search) |
| tsc (app) | exit 0 |

**PS check note:** it needs a running backend. It was run with `FSOC_TEST_URL` pointing at a temporary backend on port 4011 (18/18). The first attempt, without a server, failed with "fetch failed"; that attempt is recorded in `regression-summary.txt`.

**Scope note (written at lock time):**
- The backend build and every suite above except `tsc (app)` used the pre-change build. `.backend/sim/engine.js` contained the 24 px clamp and no `SMEAR_GUARD_PX`, checked by grep.
- `tsc (app)` ran last in the sequence, after the first Phase 4C source edits had begun (P1 in `engine.ts`, the exposure option in `sim-run.ts` / `schema.ts`, and the MP4-PTS change in `video-decoder.ts`). Its exit 0 therefore covers that edited tree, not the pure baseline.

# Phase 6 — engineering baseline (frozen Phase 5)

**Date:** 2026-10-04.

**The baseline is the Phase 5 working tree `optitrack-web-PHASE5-20261004`, frozen as it was at the end of Phase 5.** Phase 6 works only in its APFS clone `optitrack-web-PHASE6-20261004`. No live deployment was touched.

**How immutability is enforced:**
- `docs/phase6/baseline/manifest.sha256` (SHA-256 `aea5c6a19407fcf0…`) lists 3,980 files of the baseline: `src`, `configs`, `scripts`, `research`, `hardware-tests`, `packaging`, the GT-1 results and harness, `docs`, and the root build files. Raw campaign logs, media and `node_modules` are excluded; the raw logs are fingerprinted per campaign by their own `verify.json`.
- `node scripts/phase6/baseline-freeze.mjs --check ../optitrack-web-PHASE5-20261004 docs/phase6/baseline/manifest.sha256` exits 1 on any changed, missing or new file. **Run on 2026-10-04: 3,980 recorded, 0 changed, 0 new.**

## 1. Code

| Item | Value |
|---|---|
| Git head | `7a4e4b52a1ec912da6ed6aaba81edd352c6846b3`, with 104 uncommitted entries (nothing was committed in Phases 4A–5; the manifest is the record) |
| Engine identity of the baseline | `fsoc-83445eb3a5406e2f` (after the Phase 5 video first-visibility change) |
| Engine that ran the Phase 5 campaign | `fsoc-d328dab480a74955`, frozen in `optitrack-web-PHASE5-RUN` |
| Acquisition model | `research/acquisition-feasibility/engine.mjs` `fa5e5640fbac4609…` (v1.1); calibration `docs/phase4d/model/calibration.json` `d1b35e2fa6ebcc35…` |

## 2. Exact default configuration

`docs/phase6/baseline/defaults.json` holds the four configurations exactly as the code builds them (`SimulationSchema.parse` / `toConfig`).

| Path | What it is | Key settings |
|---|---|---|
| API schema default (`SimulationSchema.parse({})`) | Reproducibility default; unchanged since Phase 4A | 640 × 480, 4° × 3°, 30 fps, 5 °/s, baseline tracker, no smear tolerance set |
| **GUI PS form** (`PS_FORM`) | What a user gets on the PS form | Baseline tracker, derived smear tolerance (22 px at 5 °/s), lawnmower |
| **GUI PS form + CGT (DARKHORSE)** | The promoted path | `tracker_policy: 'cgt'`, `cgt: { cold_search: 'lawnmower', pull_in: 'ptos', candidate_hold_frames: 9 }` |
| GUI legacy form (`CLEAN`) | Non-PS sandbox | Unchanged |

The hosted site has no configurable PS mode; the GUI PS form is in the local build and the portable package.

## 3. Exact regression results (baseline code)

Raw outputs: `docs/phase5/results/regression/`. They were run on the final Phase 5 code, after the last change.

| Check | Result |
|---|---|
| darkhorse-check | 48 / 48 |
| PS check (against a live backend) | 18 / 18 |
| Form / report adapter (phase1b) | 13 / 13 |
| hold-cap self-check | 5 / 5 |
| Observability self-check | 12 / 12 |
| Promotion-form check | 4 / 4 |
| Video first-visibility check | 5 / 5 |
| ESLint (changed files) | Clean |
| Type-check | 0 errors in `src` (47 inside the copied reference tree `docs/phase4d/multibeacon/base-at-clone/`) |

## 4. Exact experiment identifiers

`docs/phase6/baseline/experiments.json` lists all 25 campaigns found under `docs/`: directory, campaign name, engine, grid SHA-256, creation time, seed set, planned runs, raw logs present and verification record.

**The decision-carrying ones:**

| Campaign | Engine | Runs | Seeds | Verified |
|---|---|---|---|---|
| Phase 5 promotion (`docs/phase5/campaigns/phase5-promotion`) | `fsoc-d328dab480a74955` | 4,800 | 110000–110049 | 4,800 / 4,800, 0 differences |
| Multi-beacon confirm (`docs/phase4d/multibeacon/campaign-confirm`, MB tree) | `fsoc-54142e2477bc0286` | 1,024 | 108000–108031 | 1,024 / 1,024, 0 differences |
| Phase 4A acquisition A/B, corrected (`docs/phase4d/corrected/phase4a_acquisition-ab`) | `fsoc-a92f8b9bd99727b1` (plan); re-executed with the physical renderer in Phase 4D | 3,168 | — | The 4D re-execution first reproduced the stored runs 40 / 40 (`docs/PHASE4D_EVIDENCE_CLEANUP.md`) |
| Darkhorse Tier-1 confirm-v2 | `fsoc-220b710ae742cd8f` | 3,380 | — | 0 differences |
| Darkhorse search confirm-v2 | `fsoc-4bd965d326d19874` | 3,960 | — | 0 differences |
| Phase 4A disturbance | `fsoc-a92f8b9bd99727b1` | 680 | — | 0 differences |

**The 4D-1 / 4D-2 / 4D-3 campaigns** are in the frozen trees `optitrack-web-PHASE4D-RUN` and `-RUN2`; see `docs/PHASE4D_FINAL_STATUS.md`.

**Pre-registrations:**
- Phase 4A–4C logs;
- `docs/phase4d/PREREGISTRATION_4D.md`;
- `docs/phase5/PREREGISTRATION_5.md` (predictions SHA-256 `16ea90c1…`).

## 5. Exact benchmark artefacts (SHA-256, first 16 hex)

| Artefact | SHA-256 |
|---|---|
| GT-1 eval-01 `benchmarks/gt-ps-v1/results/eval-01/RESULTS.md` | `0fa95aa6b07c9886` |
| GT-1 eval-02 `benchmarks/gt-ps-v1/results/eval-02/RESULTS.md` | `ba49df588808d3f6` |
| GT-1 eval-03 `docs/phase4c/results/EXP_A_EVAL03.md` (raw in `optitrack-web-PHASE4C-RUN3`) | `29f50f625ea654ce` |
| Real-video library results `src/lib/benchmark/real-video-results.json` | `cc0a81bc166f4b06` |
| Benchmark Lab FPS-1 `docs/phase4c/fps1/FPS1_RESULTS.md` | `577d3d804110a132` |
| 60 s cadence `docs/phase4a/checks/cadence-60s.json` | `ea109fc75c590e65` |
| Portable package test `docs/phase4a/checks/portable-test.json` | `eb5be36285723b11` |
| Phase 5 promotion result `docs/phase5/results/P5_PROMOTION.md` | `0ef52f078c13b94c` |
| Phase 5 model validation `docs/phase5/results/MODEL_VALIDATION_5.md` | `f67006a008de2007` |

All other GT-1 result files are in the manifest.

## 6. Current SIH requirement matrix

`docs/SIH26169_FINAL_REQUIREMENTS_STATUS.md` at baseline: SHA-256 `b79f54c2476ded02…`.

| Status | Count |
|---|---|
| IMPLEMENTED | 51 |
| PARTIAL | 20 |
| SIMULATED | 2 |
| EXPERIMENTAL | 2 |
| UNVERIFIED | 1 |
| MISSING | 1 |
| **Total** | **77** |

The Phase 6 re-audit (§2 of the Phase 6 brief) edits the copy in the Phase 6 tree, never this baseline.

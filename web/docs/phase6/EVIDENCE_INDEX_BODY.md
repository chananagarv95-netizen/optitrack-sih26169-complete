## SIH requirement evidence

| Item | Source | Date | SHA-256 (16) | Code / version | Label |
|---|---|---|---|---|---|
| PS source text | `docs/audit/ps26169-20260924T192532Z-f310d486/official.txt` | 2026-09-24 | 11c8c05540eefa37 | — | DOCUMENT |
| Requirements matrix (77 rows, verbatim quotes) | `docs/SIH26169_REQUIREMENTS_MATRIX.md` | 2026-10-01 | 3f9c3d93f76d452f | Phase 2 | DOCUMENT |
| Final gap matrix (Phase 6 audit) | `docs/SIH26169_FINAL_REQUIREMENTS_STATUS.md` | 2026-10-03 | b691e9fb55d1a524 | Phase 6 tree | DERIVED |
| Regression suite on the baseline code | `docs/phase5/results/regression/dh.txt` | 2026-10-03 | 746676ce7a010087 | engine fsoc-83445eb3a5406e2f | MEASURED |
| PS check 18 / 18 (live backend) | `docs/phase5/results/regression/ps-check.json` | 2026-10-03 | 791b9a3df498ea1e | engine fsoc-83445eb3a5406e2f | MEASURED |
| 60 s cadence, Phase 6 re-measure | `docs/phase6/remeasure/cadence-60s.json` | 2026-10-03 | b22f1610cdea3432 | Phase 6 tree (baseline code) | MEASURED |
| FPS under 7-shard load, Phase 6 re-measure | `docs/phase6/remeasure/fps/phase6-7shards.json` | 2026-10-03 | 6ab0f3f0ef5de5c7 | Phase 6 tree (baseline code) | MEASURED |
| 60 s cadence (Phase 4A) | `docs/phase4a/checks/cadence-60s.json` | 2026-10-02 | ea109fc75c590e65 | Phase 4A | MEASURED |
| Portable package test 11 / 11 | `docs/phase4a/checks/portable-test.json` | 2026-10-02 | eb5be36285723b11 | Phase 4A package | MEASURED |
| Hosted Benchmark Lab FPS-1 | `docs/phase4c/fps1/FPS1_RESULTS.md` | 2026-10-03 | 577d3d804110a132 | Phase 4C FPS-1 | MEASURED |

## GT-1 synthetic-truth video benchmark

| Item | Source | Date | SHA-256 (16) | Code / version | Label |
|---|---|---|---|---|---|
| Protocol | `benchmarks/gt-ps-v1/PROTOCOL.md` | 2026-10-01 | 1f3227057d6bb887 | gt-ps-v1 | DOCUMENT |
| eval-01 results | `benchmarks/gt-ps-v1/results/eval-01/RESULTS.md` | 2026-10-01 | 0fa95aa6b07c9886 | gt-ps-v1 harness | SIMULATED (synthetic-truth video) |
| Blink / occlusion results | `benchmarks/gt-ps-v1/results/blink-01/BLINK_RESULTS.md` | 2026-10-02 | 025e5339aef16182 | gt-ps-v1 harness | SIMULATED (synthetic-truth video) |
| eval-03 (26 fresh videos) | `docs/phase4c/results/EXP_A_EVAL03.md` | 2026-10-03 | 29f50f625ea654ce | Phase 4C RUN3 | SIMULATED (synthetic-truth video) |

## eval-02

| Item | Source | Date | SHA-256 (16) | Code / version | Label |
|---|---|---|---|---|---|
| eval-02 protocol | `docs/phase4a/EVAL02_PROTOCOL.md` | 2026-10-02 | 13c23d2e45d60244 | Phase 4A | DOCUMENT |
| eval-02 results (90 rows) | `benchmarks/gt-ps-v1/results/eval-02/RESULTS.md` | 2026-10-02 | ba49df588808d3f6 | gt-ps-v1 harness | SIMULATED (synthetic-truth video) |

## Acquisition experiments

| Item | Source | Date | SHA-256 (16) | Code / version | Label |
|---|---|---|---|---|---|
| Phase 4A acquisition A/B (corrected) | `docs/phase4d/corrected/phase4a_acquisition-ab` | 2026-10-02 | 46c86a1b81699eb1 (plan) | fsoc-a92f8b9bd99727b1; 3168 runs | SIMULATED |
| Evidence cleanup (24 px smear clamp) | `docs/PHASE4D_EVIDENCE_CLEANUP.md` | 2026-10-03 | b863423ffbd72653 | Phase 4D | SIMULATED |
| Two acquisition metrics (cold vs first visibility) | `docs/phase4c/results/P2_TWO_METRICS.md` | 2026-10-03 | f3296335b4a7a1d2 | Phase 4C | SIMULATED |
| Pull-in study D2 | `docs/phase4c/results/D2_PULLIN.md` | 2026-10-03 | 417a0acbae2c2c1c | Phase 4C | SIMULATED |
| Search comparison 4D-1 / 4D-2 | `docs/PHASE4D_SEARCH_COMPARISON.md` | 2026-10-03 | 27fbf8af41b904bf | frozen tree optitrack-web-PHASE4D-RUN / -RUN2 | SIMULATED |
| Operating-point study | `docs/PHASE4D_OPERATING_POINT_STUDY.md` | 2026-10-03 | 4c95cb88705ceff4 | frozen tree optitrack-web-PHASE4D-RUN | SIMULATED |
| Phase 5 search comparison | `docs/phase5/results/P5_SEARCH.md` | 2026-10-03 | 53af87b662dfdf0f | engine fsoc-d328dab480a74955 | SIMULATED |

## Fast-centring experiments

| Item | Source | Date | SHA-256 (16) | Code / version | Label |
|---|---|---|---|---|---|
| Phase 5 promotion campaign (4,800 runs) | `docs/phase5/campaigns/phase5-promotion` | 2026-10-03 | a698f6c4eb6188fc (plan) | fsoc-d328dab480a74955; 4800 runs; verified 4800 / 0 diff | SIMULATED |
| Phase 5 promotion result | `docs/phase5/results/P5_PROMOTION.md` | 2026-10-03 | 0ef52f078c13b94c | scripts/phase5/analyse-promotion.mjs | SIMULATED |
| Promotion reaches the GUI | `docs/phase5/results/regression/form.txt` | 2026-10-03 | dc4bf68eb8a35888 | scripts/phase5/promotion-form-check.mjs | MEASURED |
| Phase 6 held-out campaign (2,000 runs) | `docs/phase6/campaigns/phase6-holdout` | 2026-10-03 | 4ca4f772f561cb5a (plan) | fsoc-83445eb3a5406e2f; 2000 runs; verified 2000 / 0 diff | SIMULATED |
| Phase 6 held-out arm comparison (descriptive) | `docs/phase6/results/P6_FASTCENTER_HOLDOUT.md` | 2026-10-03 | 480de153de9bb4e2 | scripts/phase6/compare-arms.mjs | SIMULATED |
| Mechanism record | `docs/PHASE6_FAST_CENTERING.md` | 2026-10-03 | 6f1de871512ba243 | Phase 6 | DOCUMENT |

## Competitor integration tests

| Item | Source | Date | SHA-256 (16) | Code / version | Label |
|---|---|---|---|---|---|
| Hold / cap / report fields self-check 5 / 5 | `docs/phase5/results/regression/hold.txt` | 2026-10-03 | a7fdbcf0d733762b | scripts/phase4d/hold-cap-selfcheck.mjs | MEASURED |
| Video first-visibility 5 / 5 | `docs/phase5/results/regression/vfv.txt` | 2026-10-03 | 7e34d027350152ad | scripts/phase5/video-first-visibility-check.mjs | MEASURED |
| End-to-end MP4 reference score | `docs/phase5/results/regression/p1b-runtime-summary.json` | 2026-10-03 | 7d70b3d37144bd47 | scripts/fsoc-phase1b-check.mjs | MEASURED |
| Observability decision support 12 / 12 | `docs/phase5/results/regression/obs.txt` | 2026-10-03 | 8229c7060348a0f8 | scripts/phase5/observability-selfcheck.mjs | MEASURED |
| Final accounting | `docs/FINAL_COMPETITOR_FEATURE_ACCOUNTING.md` | 2026-10-03 | c49950ce41399451 | Phase 6 | DOCUMENT |

## Multi-beacon experiment

| Item | Source | Date | SHA-256 (16) | Code / version | Label |
|---|---|---|---|---|---|
| Confirm campaign (1,024 runs) | `~/SIH-Optical-Tracking-Phase1/DARKHORSE-TIER1-IMPL/optitrack-web-PHASE4D-MB/docs/phase4d/multibeacon/campaign-confirm` | 2026-10-03 | 9cbabd3cd14b6e59 (plan) | fsoc-54142e2477bc0286; 1024 runs; verified 1024 / 0 diff | SIMULATED |
| Results and verdict | `~/SIH-Optical-Tracking-Phase1/DARKHORSE-TIER1-IMPL/optitrack-web-PHASE4D-MB/docs/phase4d/multibeacon/MB_RESULTS.md` | 2026-10-03 | 966eaac063d04d5d | MB tree | SIMULATED |
| Phase 5 exact rerun 32 / 32 | `docs/phase5/multibeacon/RERUN_FIG8_SEP1_PHASE5.txt` | 2026-10-03 | 36e35a8a586254a9 | engine fsoc-54142e2477bc0286 | SIMULATED |
| Phase 6 exact rerun 32 / 32 | `docs/phase6/multibeacon/RERUN_FIG8_SEP1_PHASE6.txt` | 2026-10-03 | 25d457f2c276af15 | engine fsoc-54142e2477bc0286 | SIMULATED |
| Phase 6 mechanism diagnosis (32 runs) | `docs/phase6/multibeacon/diag-fig8-sep1-confirm.jsonl` | 2026-10-03 | 029b5b18a28fcaf8 | scripts/phase4d/mb-diag.mjs | SIMULATED (scorer truth, post hoc) |

## Hardware tests

| Item | Source | Date | SHA-256 (16) | Code / version | Label |
|---|---|---|---|---|---|
| Rig operator sessions, 14 REAL_HARDWARE runs | `docs/phase6/hil/rig-sessions-measured.json` | 2026-10-03 | cfac4b08f1ddfca5 | rig software 1.0.0-softwareonly; scripts/phase6/rig-measured.py | MEASURED |
| Cardboard calibration profile (tilt gain, backlash) | `~/SIH-Optical-Tracking-Phase1/OPTITRACK-REAL-CAMERA-IMPL/software/config/profiles/cardboard.json` | 2026-09-30 | 1a072816b90bf862 | cardboard_calibrate.py | MEASURED |
| A recorded demo session (video) | `~/SIH-Optical-Tracking-Phase1/OPTITRACK-REAL-CAMERA-IMPL/software/runs/phone-20261004-004013/annotated.mp4` | 2026-10-03 | 11b1b102c6908237 | rig software 1.0.0-softwareonly | MEASURED (recording) |
| HIL checklists (pre-registered rules) | `docs/phase4c/hil/HIL_CHECKLISTS.md` | 2026-10-02 | a3143b04e6380626 | Phase 4C | DOCUMENT |
| HIL self-checks re-run in Phase 6 | `docs/phase6/hil/selfchecks/RUN_LOG.txt` | 2026-10-03 | 17f4d823d455711d | scripts fingerprinted 15 / 15 | SYNTHETIC (self-check) |
| HIL status | `docs/PHASE6_HIL.md` | 2026-10-03 | 9c2b3ff8ed332c47 | Phase 6 | DOCUMENT |

## Research model validation

| Item | Source | Date | SHA-256 (16) | Code / version | Label |
|---|---|---|---|---|---|
| Model and its 4D validation | `docs/PHASE4D_ACQUISITION_MODEL.md` | 2026-10-03 | 02062e95795bf022 | engine.mjs fa5e5640… | SIMULATED |
| Calibration tables | `docs/phase4d/model/calibration.json` | 2026-10-03 | d1b35e2fa6ebcc35 | calibrate.mjs | SIMULATED |
| Phase 5 validation | `docs/phase5/results/MODEL_VALIDATION_5.md` | 2026-10-03 | f67006a008de2007 | engine.mjs fa5e5640… | SIMULATED |
| Phase 6 held-out validation | `docs/phase6/results/MODEL_VALIDATION_6.md` | 2026-10-03 | d782c08a1b147dfe | engine.mjs fa5e5640… | SIMULATED |
| Physics model (domain) | `docs/PHASE5_PHYSICS_ACQUISITION_MODEL.md` | 2026-10-03 | 44d413789c06a14e | Phase 5 | DOCUMENT |
| Hardware-to-model mapping | `docs/PHASE6_HARDWARE_MODEL_CALIBRATION.md` | 2026-10-03 | b12fa8623050ef4d | Phase 6 | DERIVED |

## Screenshots / videos

| Item | Source | Date | SHA-256 (16) | Code / version | Label |
|---|---|---|---|---|---|
| Technical-report figures | `docs/figures` | 2026-10-03 | — | — | SIMULATED |
| Hosted Benchmark Lab screenshots (FPS-1) | `docs/phase4c/fps1` | 2026-10-03 | — | Phase 4C | MEASURED |
| Portable package UI screenshot | `~/SIH-Optical-Tracking-Phase1/DARKHORSE-TIER1-IMPL/portable-test-20261003-124203/ui.cgt.png` | 2026-10-03 | 000f55bc1404acd3 | portable package | MEASURED |
| GT-1 videos (the rest are re-renderable from scenarios.json + render.py) | `benchmarks/gt-ps-v1/out` | 2026-10-03 | — | gt-ps-v1 | SIMULATED (synthetic video) |

## Benchmark reports

| Item | Source | Date | SHA-256 (16) | Code / version | Label |
|---|---|---|---|---|---|
| Real-video library results (no ground truth) | `src/lib/benchmark/real-video-results.json` | 2026-09-30 | cc0a81bc166f4b06 | Phase 4A | MEASURED |
| FPS under load (Phase 4A) | `docs/phase4a/fps/phase4a-7shards-v2.json` | 2026-10-02 | ff2952b025c95663 | Phase 4A | MEASURED |
| Disturbance campaign | `docs/phase4a/DISTURBANCE_CAMPAIGN.md` | 2026-10-02 | 7c22d77094c97388 | engine fsoc-a92f8b9bd99727b1 | SIMULATED |
| Disturbance (atmosphere) 4C | `docs/phase4c/results/DIST_4C.md` | 2026-10-03 | c612ac1d2ea0c023 | Phase 4C | SIMULATED |


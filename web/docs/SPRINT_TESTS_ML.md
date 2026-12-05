# Finalization sprint: isolated test suites and ML validity

Audit/test execution: 2026-09-20, approximately 06:33–06:56 UTC.

Base checkpoint: `7bc6ef5b3b29668951757b73e232a700fe784c19` (`OPTITRACK-PRE-SPRINT`). Tests execute in `/tmp/optitrack-sprint-tests`, with dependencies symlinked read-only from the main installation. Generated files, run records and logs remain in the isolated worktree or `/tmp/optitrack-finalization/tests`. Existing ports 4010, 4030 and 3017 are untouched. No sealed media or sealed annotations were opened. No training or promotion was performed.

## ML compatibility

The artifact `datasets/models/verifier_20260920-075924.json` is a HistGradientBoosting classifier with 26 `feature_schema_v1` features, isotonic calibration and threshold 0.99. Its SHA-256 is `a9a10fee6016a9a072899c79318f0f8f4b7924f86d9f4553a01e708fb53a2510`. Its declared training recordings are real_0002 through real_0006 (115,039 rows, 5,189 positive and 109,850 negative). The manifest reserves real_0007/8 for validation and real_0009/10/11 for sealed test; public development real_0001 is validation but unannotated.

`node scripts/ml/test-verifier-parity.mjs` passed 8/8 checks. On 200 stored Python reference scores, maximum raw-score discrepancy was 2.71e-20 and calibrated discrepancy was zero. This proves model serialization/runtime arithmetic compatibility, not accuracy on new frames.

The artifact's engine value is `8c9e65de10e726e0`. The freshly built deterministic detector SHA prefix is `588ec0cfb871cfe6`; the runtime broad source fingerprint is `fsoc-784fab90aeaec101`. These fingerprints are not interchangeable: the exporter hashes compiled `green-laser.js`, while the runtime hashes multiple TypeScript modules including the decoder. A decoder edit changes the broad fingerprint, but that alone does not prove feature incompatibility. The independent detector fingerprint mismatch and the changed segmentation/feature path require real validation rather than dismissing the warning.

Three validity gaps remain:

1. `scripts/ml/train_verifier.py:253` says calibration uses out-of-fold scores, but line 265 actually fits isotonic regression on the final model's refit-training predictions. The artifact accurately admits this in `calibration.fitted_on`. It is not held-out calibration.
2. Lines 225–241 choose the threshold on raw out-of-fold probabilities; `src/backend/verifier.ts:129` applies that threshold to calibrated probabilities. The reported operating point is therefore not validated in the runtime score space.
3. The artifact's grouped-training cross-validation metrics are not current held-out downstream tracking evidence. HGB OOF top-1 selection accuracy is 99.711%, but target-absent frame false-alarm rate is 18.75% on only 32 absent frames. These numbers do not imply low end-to-end target loss.

`src/backend/ml-shadow.ts:72` refuses ACTIVE unless `FSOC_ML_ALLOW_ACTIVE=1`. That environment override is an operator gate, not an enforced evaluation registry. This sprint does not set it. In SHADOW, scoring follows deterministic tracker processing and cannot alter detector selection, centroid, Kalman, state or PID. The optional ACTIVE hook exists but is not enabled by this sprint.

**Verdict:** arithmetic/schema compatibility PASS; feature/distribution compatibility and calibrated held-out operating point NOT VALIDATED. Keep OFF/SHADOW. Regenerate or validate the feature path against TRAIN/VALIDATION data and fit/select calibration and threshold using a leakage-safe validation procedure before any promotion. No automatic retraining is justified from the broad engine hash alone. Sealed recordings remain unopened.

## Commands and evidence

- `node node_modules/typescript/lib/tsc.js -p tsconfig.backend.json` — PASS.
- `node scripts/ml/test-verifier-parity.mjs` — PASS, 8/8.

The displayed `sample.processingMs` is captured before `ShadowScorer.score()`, so compute FPS and processing latency exclude ML feature extraction/scoring. The separate `feature_ms` and `ml_score_ms` fields must be included when reporting ML latency.

Full logs: `/tmp/optitrack-finalization/tests/`.

## Nine requested suites

Tests did not edit production code or assertions. All nine were executed against the performance patch `013e725` (cherry-picked as `be9c470` in this worktree). The final simulation-preview preservation patch `a045114` (local `c4dcbf3`) was then compiled and covered by targeted smoke/preview checks.

| Suite | Default status | Evidence / limitation |
|---|---|---|
| backend-check | PASS | API lifecycle, report formats, deterministic repeats, queue/stop, 7 benchmark scenarios, MP4 ingestion, malformed-video rejection, bounded history. |
| edge-check | FAIL | First assertion expects native 2000×2000 analysis; new default 2,073,600-pixel cap returns 1440×1440. `scripts/fsoc-backend-edge-check.mjs:8`: `1440 !== 2000`. |
| restart-check | PASS | Graceful shutdown and crash restoration; a temporary copy changed only root/port constants to the isolated worktree and 14131. It only signalled its own spawned child. |
| demo-smoke | PASS | Fresh isolated process identity, OpenAPI, upload, observations, source bytes/ranges, metrics/reports/SSE. |
| green-p0 | PASS, limited | Small target, saturated bloom core, reflection rejection, elongated target, jump recovery, metric separation. **Bright-white wall detection was false**; wall timing cases are recorded but not asserted. |
| mp4-p0 | PASS | Synthetic 4K source retained and scaled to 1920×1080, 3 source frames/coordinates checked. |
| real-laser-check | PASS, synthetic only | 270-frame generated green target, occlusion/recovery, rotation, VFR offset, retained bytes and no fabricated backend RMSE. This is not physical camera evidence. |
| scout-check | FAIL | `scripts/fsoc-scout-check.mjs:99` constructs a native 2000×2000 tracker despite decoder cap: `Grayscale frame size mismatch`. |
| sih-p0 | PASS, regression only | Eight scenarios exactly match pristine checkpoint non-timing metrics and JSON/CSV/NDJSON exports. It does not assert all PS numerical thresholds. |

Default configuration result: **7 PASS, 2 FAIL**. Both failing suites passed unmodified when rerun with the documented `FSOC_ANALYSIS_MAX_PIXELS=4194304` compatibility setting. This establishes that the decoder's new default analysis cap conflicts with the suites' native-resolution assumptions; it does not justify hiding the default failures or changing production defaults during this test task.

Commands ran from `/tmp/optitrack-sprint-tests` with `FSOC_TEST_URL=http://127.0.0.1:14130`; `FSOC_P0_EVIDENCE=/tmp/optitrack-finalization/tests/p0`; `FSOC_DEMO_TEST_DIR=/tmp/optitrack-finalization/tests/p0/green-regression`; `FSOC_P0_BASELINE=/tmp/optitrack-finalization/tests/baseline-source/.backend` (compiled from a `git archive 7bc6ef5 src tsconfig.backend.json`). The backend used `FSOC_RUNS_DIR=/tmp/optitrack-finalization/tests/runs` and explicit existing artifact path; `FSOC_ML_ALLOW_ACTIVE` was unset.

```sh
node scripts/fsoc-backend-check.mjs
node scripts/fsoc-backend-edge-check.mjs
node /tmp/optitrack-finalization/tests/restart-isolated.mjs
node scripts/fsoc-demo-smoke.mjs
node scripts/fsoc-green-p0-check.mjs
node scripts/fsoc-real-laser-check.mjs
node scripts/fsoc-mp4-p0-check.mjs
node scripts/fsoc-scout-check.mjs
node scripts/fsoc-sih-p0-check.mjs
```

The restart harness source differs only in `root` and `4011 -> 14131`. Initial sandbox port binding failed with EPERM; the authorized isolated runner then completed the HTTP tests. No current application service was stopped or restarted.

## Additional ML / final-preview verification

- `FSOC_ML_ARTIFACT=/tmp/optitrack-sprint-tests/datasets/models/verifier_20260920-075924.json node scripts/fsoc-ml-shadow-check.mjs`: **17/17 PASS**, using the existing model without training. OFF and SHADOW produced identical deterministic tracking fingerprints over 270 synthetic frames. ML feature p90 0.132 ms and score p90 0.031 ms; script reports combined p90 cost 0.162 ms/frame. This fixture has at most two candidates and cannot establish crowded real-video latency.
- `node scripts/ml/test-feature-parity.mjs`: **PASS of the script's current assertions**, six non-sealed development/synthetic frames, 234 candidates. Shared segmentation matched the detector component for 234/234; old rebuild for 231/234. Three feature vectors differed, maximum absolute feature delta 58.8839010732618. This is explicitly **not byte-identical old/new feature output**. The script identifies prior component misattribution as the cause. The correction is plausible but model revalidation is still required.
- Final `a045114` backend build: **PASS**.
- Final demo-smoke: **PASS** on the isolated compatibility-cap backend.
- `node scripts/fsoc-performance-preview-check.mjs BEFORE_BUILD AFTER_BUILD RUN_JSON OUTPUT`: **PASS** against pristine checkpoint for 2, 3 and 4 frame clips. Every non-timing row and every published preview image/frame matched baseline, including partial terminal batches. An initial invocation omitted required arguments and returned usage; the documented complete invocation passed.

## Measured synthetic results and unresolved requirements

Eight SIH regression scenarios (8 s, seed 42) preserved all non-timing values:

| Scenario | Acquisition s | Centroid RMSE px | Lock % | Post-acquisition loss % | Compute FPS (test run) |
|---|---:|---:|---:|---:|---:|
| Straight | 2.333333 | 0.079881 | 71.250 | 0 | 565.76 |
| Circular | 0.900000 | 0.037956 | 89.167 | 0 | 598.96 |
| Figure-8 | 0.433333 | 0.036139 | 95.000 | 0 | 597.56 |
| Random | 0.933333 | 0.044034 | 88.750 | 0 | 601.44 |
| Gaussian | 0.433333 | 0.042183 | 95.000 | 0 | 245.74 |
| Poisson | 0.433333 | 0.060144 | 95.000 | 0 | 62.10 |
| Salt-and-pepper + median3 | 0.400000 | 0.164189 | 95.417 | 0 | 35.52 |
| Forced 1 s occlusion | 0.433333 | 0.034489 | 82.083 | 13.596 | 574.52 |

These are small synthetic scenarios, not universal throughput guarantees. The straight case fails the PS <=2 s acquisition threshold. The forced-occlusion case reports 1.033333 s total reacquisition, which includes the imposed outage; it must be distinguished from post-reappearance recovery.

The 9 s synthetic green-video fixture has exactly 3 s target absence. It measured 66.667% detection/acceptance, 61.481% lock, 36.882% post-acquisition loss, 0.233333 s initial acquisition, 3.000000 s observed outage, 0.233333 s recovery after detection, and 3.233333 s total reacquisition. Backend centroid RMSE remains null; independent synthetic-reference RMSE was 0.280382 px. All ACQUIRING/TRACKING/DEGRADED/LOST/REACQUIRING states occurred. Compute 227.97 FPS and wall 183.60 FPS are fixture-specific; mean latency 4.386 ms, max 58.256 ms.

Green wall synthetic timing cases detected the target on dark, mid-grey and white backgrounds. The bright-white case did **not** detect it before or after (27.34 FPS after); passing the green suite does not prove bright-white tracking.

No full frontend build, browser visual test or hardware capture was performed by this subtask; these remain the lead engineer's integration checks. No sealed-test result is claimed.

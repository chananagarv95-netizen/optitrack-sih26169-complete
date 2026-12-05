# Target-loss and SIH simulation verification — 2026-09-20

This investigation used checkpoint `7bc6ef5` in isolated branch `sprint/loss`. No detector, estimator, state, controller, or metric production code was changed. No sealed recording or its video artifacts were inspected. The complete official three-page `/Users/garvchanana/Downloads/26169.pdf` was read with `pdftotext -layout ... -`.

## Conclusion about the reported 29.6% simulation loss

The exact result is present in existing simulation run `42d66b89-74e3-469b-8ed3-21c554b19456` (engine `fsoc-784fab90aeaec101`), also reproduced by earlier runs. Configuration: figure8, seed42, 640×480, FOV4×3°, 30Hz, duration4s, no added noise/jitter/platform motion, **intentional occlusion at2s for1s**. It is not the unobstructed simulation baseline.

The persisted NDJSON has120 frames; first lock is frame13 at0.433333s. The post-lock denominator is108 frames (3.6s). Frames61–92 are32 DEGRADED samples:31 without detection and one with accepted detection while completing the two-frame reacquisition dwell. Thus32/108×100 = **29.6296296%**. This is correct for the documented lock-loss metric. It does not establish that the clean simulator loses a visible target29.6% of the time.

Observed outage:1.033333s; recovery after selected detection returns:0.033333s; total interval from loss to restored lock:1.066667s. Target disappearance is intentionally included in the compatibility metric. The31-frame disappearance (rather than30) follows the pre-step `engine.t` occlusion boundary with floating time accumulation; it must be disclosed, not hidden by changing the loss denominator.

## Exact metric semantics

`src/lib/fsoc-scout/metrics.ts`:

- Lines26–30 document acquisition, reacquisition, lock retention, and post-acquisition loss.
- `PerformanceLog.add()` lines98–120 treats only `state === TRACKING` as locked. Each sample contributes its actual `dt`, making this a **duration-weighted per-frame metric**, equal to a frame ratio at constant FPS. It is not a sliding-window rate.
- `postAcquisitionLossPercent` (line133) is100×sum(non-TRACKING dt after first lock)/sum(all dt from first lock onward). It includes the first locked sample interval in the denominator. Before acquisition is excluded; never acquired returns null, never zero-success.
- DEGRADED, ACQUIRING/reacquiring, SCANNING, and any other non-TRACKING state after lock count as loss. There is no metric grace period. `LOST` is a video display label for SCANNING after prior lock.
- Any individual miss/rejection can lead to DEGRADED and count; the state machine's dwell/gating logic decides the state. The metric itself neither invents detections nor gates them.
- Raw detection rate and Kalman accepted-target rate are separate count-based ratios. Neither establishes correct target identity without labels.
- Reacquisition compatibility metric is total source-time from first non-TRACKING sample to restored TRACKING; pending loss remains separately flagged. Recovery events expose observed detection outage and recovery after detection returns. Reappearance is a detection proxy, not independent physical ground truth.

`src/sim/stateMachine.ts` immediately leaves TRACKING on a bad detection; it can also leave after12 consecutive samples above0.30° pointing error. Acquisition requires3 good detections and then8 dwell frames under0.11°. DEGRADED requires2 good samples to restore TRACKING (otherwise ACQUIRING if pointing remains too large); coast timeout2.6s returns SCANNING. `src/lib/fsoc-scout/video-tracker.ts` lines86–100 implements fixed-video association lock with the same core dwell constants, independent of physically moving the recorded camera.

**No objective arithmetic bug was found in the loss calculation. It is left unchanged.** The PS gives `<5%` but does not specify visibility conditioning, denominator, grace interval, or scenario. Do not present a forced-occlusion stress result as clean-tracking failure, and do not remove intentional absence from the existing number to claim compliance. Report stress and unobstructed runs separately.

## Why18/18 does not mean PS compliance

`scripts/fsoc-ps-check.mjs` has18 checks. They are useful configuration, feature, basic functional, and report tests:

| # | Script line | Actual assertion |
|---|---:|---|
|1|68|2000×2000 camera-resolution run produces at least55 frames in2 simulated seconds|
|2|73|Default camera640×480|
|3|78|Default FOV4×3; API accepts8×6|
|4|85|Default30Hz; API accepts60Hz|
|5|92|Initial camera az/el zero|
|6|101|Square/circle render, approximate10px lit area,20px target larger|
|7|109|Size5/10/20 accepted;21 rejected|
|8|114|Explicit initial position changes truth|
|9|123|Four motions each complete at least85 frames; lock is printed, not constrained|
|10|134|Observed pan/tilt rates do not exceed configured5/10°/s|
|11|143|20Hz accepted;19 rejected|
|12|150|Three noise runs complete; RMSE is printed, not constrained|
|13|158|Sigma20 accepted;21 rejected|
|14|163|Jitter20 accepted;21 rejected|
|15|168|Five atmosphere enums accepted; fog produces frames|
|16|175|Platform motion changes RMSE, five patterns accepted, amplitude21 rejected|
|17|186|Required metric field names and JSON/CSV/NDJSON routes exist|
|18|198|ML mode defaults/gates/status remain honest|

There is **no assertion** of acquisition≤2s, tracking error≤10px, target loss<5%, reacquisition≤1s, or processing≥20FPS. Check17 prints metrics from exactly the4s/1s-occlusion scenario above and passes on field presence. Therefore describe18/18 as **automated feature/configuration checks passed**, not18/18 official requirements compliant. Accepting2000×2000 camera resolution also does not independently prove a separate2000×2000 virtual environment.

## Accuracy and PS interpretation

The PS specifically asks centroiding error in Benchmark1/2. `centroidErrorPx` measures detected centroid against visible truth; `truthPointingErrorPx` measures actual target-to-camera-centre error including out-of-FOV projections; `boresightOffsetPx` is detected centroid-to-centre. These must not be interchanged. A small centroid RMSE alone does not prove the virtual camera remains within10px of target.

The angular lock thresholds are0.11° enter and0.30° exit. At640px across4°FOV these are roughly17.6px and48px horizontally, so TRACKING is not an explicit10px pointing bound. In the historical outage run, reacquired TRACKING frame93 has22.264px truth pointing error. The PS does not specify whether its10px threshold refers to maximum, mean, RMSE, post-acquisition, or centroid versus pointing; reports must label all metrics and seek evaluator clarification.

The default straight trajectory begins at-4.2° azimuth while the default camera half-FOV is2°. Historical clean straight runs acquire at2.333333s, failing the≤2s run-start target with this configuration. This is a concrete configuration/initial visibility limitation, not repaired by relabeling the clock.

## Reproduction commands

All output was isolated outside the main project:

```sh
git worktree add -b sprint/loss /tmp/optitrack-finalization/loss-worktree 7bc6ef5
# A node_modules symlink points to the already-installed main dependencies; no installation.
cd /tmp/optitrack-finalization/loss-worktree
node node_modules/typescript/lib/tsc.js -p tsconfig.backend.json
FSOC_PORT=14120 FSOC_RUNS_DIR=/tmp/optitrack-finalization/loss/runs LOG_LEVEL=warn node .backend/backend/server.js
node /tmp/optitrack-finalization/loss/run-sim.mjs
```

The runner submits POST `/api/runs`, POST `/api/runs/:id/start`, polls GET `/api/runs/:id`, and downloads all three report formats. Scripts and detailed output live under `/tmp/optitrack-finalization/loss`. No services on4010/4030/3017 were changed. Timing measurements are hardware/load dependent; deterministic non-timing metrics are the regression evidence.

## Fresh isolated HTTP simulation results

All9 runs completed using newly compiled checkpoint source, engine `fsoc-784fab90aeaec101`. Run timestamp 2026-09-20T06:50:21.272Z. Each row uses640×480, FOV4×3°,30Hz, seed42, no realtime pacing, legacy grayscale pipeline, Gaussian-shaped10px target, default initial position, no platform/jitter/atmosphere disturbance unless stated. The first8 rows are8s/240frames; the exact replay is4s/120frames.

| Scenario | Acquisition s | Centroid RMSE px | Centroid max px | Lock % | Loss % post-lock | Total reacq s | Recovery after detection s | Compute FPS | Wall FPS | Mean/max processing ms |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---|
| straight | 2.333 | 0.0799 | 0.5663 | 71.25 | 0.0000 | — | — | 529.60 | 467.70 | 1.888/12.727 |
| circular | 0.900 | 0.0380 | 0.0871 | 89.17 | 0.0000 | — | — | 581.12 | 514.79 | 1.721/13.012 |
| figure-8 | 0.433 | 0.0361 | 0.0819 | 95.00 | 0.0000 | — | — | 574.20 | 507.90 | 1.742/12.273 |
| random | 0.933 | 0.0440 | 0.1063 | 88.75 | 0.0000 | — | — | 579.51 | 512.96 | 1.726/12.740 |
| Gaussian | 0.433 | 0.0422 | 0.0949 | 95.00 | 0.0000 | — | — | 257.81 | 244.21 | 3.879/15.397 |
| Poisson | 0.433 | 0.0601 | 0.1527 | 95.00 | 0.0000 | — | — | 63.88 | 62.48 | 15.653/27.646 |
| salt-pepper | 0.400 | 0.1642 | 0.5492 | 95.42 | 0.0000 | — | — | 35.03 | 34.59 | 28.544/49.701 |
| reacquisition | 0.433 | 0.0345 | 0.0819 | 82.08 | 13.5965 | 1.033 | 0.033 | 526.12 | 465.77 | 1.901/18.289 |
| exact-29.6-replay | 0.433 | 0.0349 | 0.0819 | 63.33 | 29.6296 | 1.067 | 0.033 | 526.48 | 466.25 | 1.899/13.090 |

Noise configurations: Gaussian sigma2DN; Poisson photons_per_dn2; salt-and-pepper probability0.1 with median3 preprocessing. Reacquisition uses intentional1s occlusion at4s; exact replay uses intentional1s at2s. No threshold or tracker tuning occurred. All27 JSON/CSV/NDJSON report downloads returnedHTTP200. Detailed evidence: `/tmp/optitrack-finalization/loss/simulation-results.json`, individual reports, and `runs/`.

| Scenario | Run ID |
|---|---|
| straight | `f1fa7758-9820-4fac-89b9-029d28f70253` |
| circular | `04584f54-6b0a-48e5-b24c-02cd02ee07c5` |
| figure-8 | `f9e1264b-a2ce-46e7-a2ad-2120493c4ac5` |
| random | `49007951-34fe-4f31-8b7b-927b0a1316cb` |
| Gaussian | `6786c4fc-05c3-4cf9-81a5-b6e8c1d0461d` |
| Poisson | `b097b832-cd8f-4ce0-b404-3bad00bc33ed` |
| salt-pepper | `5d9c6651-e050-4758-8ecd-966d236d8899` |
| reacquisition | `e892a9f5-2069-4b33-b84b-f07442eb0276` |
| exact-29.6-replay | `46bf4204-6a48-4e32-8c54-12693f11e3f0` |

### Independent pointing-error check

The following values are computed from saved NDJSON starting with the first TRACKING frame, including subsequent degraded/outage intervals. They are not substituted into the existing metrics.

| Scenario | Post-first-lock truth pointing mean px | Maximum px |
|---|---:|---:|
| straight | 1.6201 | 6.6966 |
| circular | 0.6609 | 6.7655 |
| figure-8 | 0.7905 | 7.0327 |
| random | 3.3338 | 7.2684 |
| Gaussian | 0.7887 | 6.9960 |
| Poisson | 0.7876 | 6.9886 |
| salt-pepper | 0.8277 | 7.8900 |
| reacquisition | 2.1774 | 18.5678 |
| exact-29.6-replay | 4.8119 | 23.8261 |

### Status and limitations

- Backend TypeScript compilation: PASS. Initial test startup/connect attempts were blocked by sandbox networking; isolated14120 listen/connect were then approved and all9 runs completed. No existing services changed.
- Deterministic exact outage replay: PASS; non-timing results match the historical artifact.
- Clean mandatory motions: all4 complete with0% post-lock loss at this8s/seed42 configuration. This is evidence for these runs, not all seeds/speeds/disturbances.
- Straight acquisition: FAIL against≤2s from run start (2.333s); it starts outside the default FOV.
- Centroid error: all observed maxima<1px in these scenarios. Camera pointing has larger errors; see the separate table and PS ambiguity above.
- Throughput≥20FPS: measured for all9 runs on this machine in the isolated slot; no claim for all resolutions/disturbances.
- Reacquisition: total compatibility interval1.033/1.067s includes the forced1s outage; detection-return recovery0.033s. Label both; do not claim total≤1s.
- No reacquisition event on clean runs means NOT APPLICABLE, not a zero-second measurement.
- No new real-video, sealed-video, or hardware evaluation occurred in this task.

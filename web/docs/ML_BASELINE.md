# OptiTrack — pre-ML engineering baseline

Audit date: **2026-09-19**. Source snapshot taken at **12:37:37 UTC / 18:07:37 IST**.

Repository supplied: `/Users/garvchanana/.gemini/antigravity/scratch/optitrack-research/OptiTrack-CLAUDE-FINAL`.

## BASELINE STATUS

**Audit and measurements completed; a clean Git/validation freeze is not established.** There is no Git metadata in this directory or its parent chain. The existing assertion scripts pass, but lint fails, normal npm build/lint launchers are broken, and existing stress scenarios expose acquisition failures. Stored research results differ materially from current execution.

This audit adds only this document to the project. It does not implement ML, modify tracking or frontend behavior, repair dependencies, regenerate research results, initialize Git, or make a commit. All executable validation ran against an isolated copy, preserving the supplied source, existing reports, and build outputs.

### Repository identity and pre-existing work

| Requested item | Observed result |
|---|---|
| Branch/status | Unavailable: `git status --short --branch` and `git rev-parse --abbrev-ref HEAD` exit 128, “not a git repository.” |
| Current commit | Unavailable: `git rev-parse HEAD` exits 128. |
| Uncommitted/staged changes | Cannot be classified without a Git index/HEAD. `git diff --stat` and `git diff --cached --stat` exit 129 outside a repository. This must not be interpreted as a clean working tree. |
| Existing project work | Backend, scout adapters, frontend integration, scripts, reports, and generated outputs were already present. The historical handoff describes earlier modifications but is not a verified Git diff. All were preserved. |
| Source identity | Snapshot manifest of 141 existing files, including source, scripts, configs, static assets and scout fixtures/reports; excludes `node_modules`, `.next`, `.backend`, `runs`, `.vercel`, `.git`, and `docs`. |
| Manifest fingerprint | SHA-256 of Python `json.dumps(manifest, sort_keys=True).encode()`: `683742b3ee371a8ee4a8c51bd88105b4fcced70c507fe2dc377a2875ae325b1a`. Each manifest value is the file's SHA-256. |
| Runtime engine fingerprint | Fresh backend reports identify `fsoc-43f1b4017e3977e5`. This is a selected-source hash, **not a Git commit** or full deployment fingerprint. |

The missing Git metadata was reported before creating this artifact. No existing file was discarded or staged. No commit was attempted.

### Audit scope and evidence

The inventory covers all first-party source/configuration directories, execution paths, tests, assets, and report formats. Core tracking, server, simulation, metrics, video, benchmark, and test implementations were inspected directly; frontend consumers and ancillary visualization code were traced by imports and references. Dependencies and vendored Draco decoder internals were not audited as first-party tracking code. Historical per-frame logs were inventoried rather than treated as fresh measurements.

| Location | Inventory at audit |
|---|---|
| `src/` | 89 files: 34 TS, 49 TSX, one JS, one HTML, one CSS, one PNG, two baseline text snapshots |
| `scripts/` | Five MJS files: four assertion scripts and one demo video generator |
| `public/` | 24 assets; includes four GLB **3D visualization models**, textures, SVGs, PNGs, and vendored Draco JS/WASM |
| `scout-output/` | Seven existing files: five JSON evidence/reference files and two encoded MP4 fixtures |
| `runs/` | 565 existing files: 189 JSON, 188 CSV, 188 NDJSON; approximately 68.1 MB |
| Historical run JSON | All 189 parsed: 159 COMPLETED, 11 FAILED, 19 STOPPED; 137 simulation, 52 video. Includes three engine fingerprints, so it is not a homogeneous baseline corpus. |
| Root/configuration | `package.json`, lockfile, TS configs, ESLint config, Next config, Dockerfile, README, AGENTS/CLAUDE instructions, two historical handoffs, existing generated build state |

Full local evidence and isolated checkout: `/private/tmp/optitrack-ml-baseline-20260919/`. `source-before.json` contains the manifest; `logs/` contains exact command metadata, stdout/stderr, ESLint JSON, validation summaries, and inventory. Fresh backend reports are in that directory's `runs/`; fresh script JSON is under `repo/scout-output/`. These are local audit evidence, not files added to the project or a substitute for a versioned checkpoint.

Environment: macOS 26.3.1 (a), build 25D771280a, arm64; Node v24.13.1, npm 11.8.0, TypeScript 5.9.3, ESLint 9.39.4, Next 16.2.9, React 19.2.4, Fastify 5.12.5, multipart 10.1.1, Zod 4.6.5, FFmpeg/ffprobe 9.0.1. CPU model query was denied by the sandbox; no CPU model is asserted. Existing installed dependencies were reused without reinstalling.

## CURRENT ARCHITECTURE

### Entry points and execution paths

| Layer | Entry point / behavior |
|---|---|
| Primary backend | `src/backend/server.ts::buildServer()` and `require.main` startup; `npm run backend:build` compiles to `.backend/backend/server.js`; `npm run backend` compiles then starts it. Default `127.0.0.1:4010`; `FSOC_PORT`, `FSOC_RUNS_DIR`, `LOG_LEVEL` configure runtime. |
| Run orchestration | `src/backend/manager.ts::RunManager`; two worker threads, queue, 100 cached records, 600 live telemetry rows, persistent JSON/CSV/NDJSON, SSE, stop and restart recovery. |
| Backend worker | `src/backend/worker.ts::main()`, `runSimulation()`, `runVideo()`; each run owns its engine/tracker. Batches every three frames, exports every frame, previews subsampled independently. |
| Frontend shell | `src/app/layout.tsx`, `src/app/globals.css`; Next App Router. Layout fetches three Google Fonts at build time. |
| Mission/landing view | `src/app/page.tsx`; uses `useTrackingSim` and a 3D presentation scene. This is an independent browser simulation. |
| Main dashboard | `src/app/dashboard/page.tsx`; default `LiveBackendConsole` calls Fastify using `NEXT_PUBLIC_FSOC_API` or `http://127.0.0.1:4010`. Browser simulation is an alternate mount; live mode does not mount its local engine. |
| Live backend UI | `src/components/mission/LiveBackendConsole.tsx`; REST controls, EventSource telemetry, frame preview, metrics, video upload, benchmarks, downloads. |
| Browser engine driver | `src/hooks/useTrackingSim.ts`; fixed 1/60 s accumulator, maximum four steps per animation frame, imperative canvas painters, React snapshots every 100 ms. |
| Research | `src/app/research/page.tsx` reads `src/sim/results.generated.ts`, not current live benchmark results. |
| Older scout API | `src/app/api/fsoc/scout/route.ts` → `src/lib/fsoc-scout/runner.ts`; Next Node runtime, two concurrent in-process runs, eight cached sessions, temporary disk reports. Still reachable. |
| Older scout UI | `src/app/fsoc-lab/page.tsx` remains on disk; `next.config.ts` redirects `/fsoc-lab` to `/dashboard` with HTTP 307. |
| Standalone backend UI | `src/backend/console.html`, served at backend `/`. |
| FSOC core | `src/sim/engine.ts::TrackingEngine.step(dt)`. |

```text
Target + disturbances + camera projection
  → ImageSynth.gray → optional backend PixelPipeline
  → BeaconDetector(gray, predictedGate)
  → encoder-only inverse projection → BeaconEstimator
  → TrackStateMachine → GimbalController → VirtualCamera.integrate
  → next simulated exposure

Video file → ffprobe timestamps → FFmpeg native grayscale
  → optional median3 → VideoTracker(detector + estimator + advisory PID)
  → metrics / telemetry / exports
```

The detector receives only pixels and the estimate-derived gate. Image formation and post-hoc scoring access truth. Inverse measurements and predicted simulation gates use the quantized gimbal encoder, excluding unknown platform disturbance. Existing tests explicitly exercise this boundary.

### Backend API and lifecycle

`server.ts` exposes health/config validation; create/list/get/start/stop/delete runs; state, telemetry, metrics, reports and SSE; multipart video analysis; seven benchmark scenarios; and an OpenAPI description. Run states are `CREATED → QUEUED → RUNNING → COMPLETED|FAILED|STOPPED`. Configuration is validated by strict Zod schemas in `src/backend/schema.ts`.

Simulation defaults: seed 42, figure-8, 20 seconds, realtime pacing, 30 FPS, 640×480, 4°×3° FOV, 5°/s rate limit, no *additional* noise, clear atmosphere, no preprocessing/jitter/disturbances. Intrinsic read noise is still present. Allowed simulation rates are 20–60 FPS, duration 1–300 s, width 128–1280 and height 96–960. Video preserves source dimensions within its separate decoder limits.

Backend JSON has `schema_version: 2`, run identity/configuration, source information, `config_hash`, `engine_version`, lifecycle timestamps/status, errors, metrics, latest telemetry and report flags. CSV and NDJSON contain the frame history. SSE sends snapshots, not an archival stream of every frame; callers use telemetry history or disk exports for full rows. Restored runs have no reconstructed in-memory history or preview. Cache eviction retains reports on disk; startup restoration selects up to 100 filenames lexicographically, not by creation time.

## DETECTOR

`src/sim/detector.ts::BeaconDetector.detect(px, gate)` is classical image processing; no learned model or external inference runtime is used.

1. Estimate background on a flat-array stride of three, then reject samples above initial mean + 3σ and recompute. Standard deviation floor: 0.6 DN.
2. Threshold at background mean + 5σ.
3. Search full frame during acquisition, otherwise an ROI of gate radius + 26 px around the predicted location. Background estimation still traverses the full image.
4. Segment 8-connected components with preallocated labels and iterative stack. Only the first **64 components** encountered are accumulated; rejected components also consume this budget.
5. Reject area outside 3–900 pixels, aspect outside 0.16–6.2, nonfinite centroids, and blob sigma outside 0.5–4.6 px.
6. Score accepted components using capped peak SNR, area, and gate distance; select one winner. Out-of-gate candidates are penalized, not categorically rejected.

For each thresholded component pixel, weight `w = intensity − bgMean`:

```text
u = Σ(w*x) / Σw
v = Σ(w*y) / Σw
varX = max(0, Σ(w*x*x)/Σw − u*u)
varY = max(0, Σ(w*y*y)/Σw − v*v)
blobSigmaPx = sqrt((varX + varY)/2)
snrDb = 20*log10(max(0.001, (peak − bgMean)/bgStd))
score = min(linearSNR/30, 1.5) + 0.35*min(area/60, 1)
        + gate-distance term (weight 2.6)
```

Coordinates use integer pixel centers, with image center `((width−1)/2, (height−1)/2)`. Centroiding uses only above-threshold connected pixels, not a fitted Gaussian or full PSF patch. The fixed blob-width bound is in pixels and does not scale with input resolution.

## CANDIDATE STRUCTURE

There is **no public candidate-object array or candidate-level dataset schema**. The detector keeps parallel private arrays of capacity 64:

| Arrays | Type / meaning |
|---|---|
| `cArea` | Int32 pixel count |
| `cPeak` | Float32 peak intensity |
| `cSumI`, `cSumIx`, `cSumIy`, `cSumIxx`, `cSumIyy` | Float64 background-subtracted intensity and first/second moments |
| `cMinX`, `cMaxX`, `cMinY`, `cMaxY` | Int32 bounding extents |
| `labels`, `stack` | Image-sized Int32 buffers for segmentation |

Public diagnostics are flattened `candidateBoxes = [x, y, width, height, ...]` for candidates that pass shape filters, `roi = [x0,y0,x1,y1]`, and `fullFrame`. Rejected components, rejection reasons, individual scores, stable IDs, patches, class labels, and component masks are not exported.

The returned `Detection | null` in `src/sim/types.ts` contains:

```ts
{
  u, v, peak, bgMean, bgStd, snrDb, areaPx,
  blobSigmaPx, nCandidates, latencyMs, inGate
}
```

`nCandidates` counts components accepted by the detector's shape filters, not raw components and not Kalman-accepted measurements. `latencyMs` is returned only when a winner exists. `Gate` is `{u, v, r}`. The backend telemetry further reduces the winner to centroid/SNR/acceptance and derived errors; it does not persist all `Detection` features or candidate boxes.

## GROUND TRUTH

`src/sim/target.ts::Target` supplies `TruthState = {az, el, azRate, elRate, rangeKm}` in degrees, degrees/second and km. The engine keeps the target private. Apparent bearing adds atmospheric angle-of-arrival wander before projection through the disturbed camera.

`src/sim/imageSynth.ts` records `lastBeaconU`, `lastBeaconV`, `lastBeaconVisible`, and `lastPsfSigma`. Visibility means the beacon center projects inside the frame and is not occluded; it does not certify detectable SNR. `FSOCFrame.truth` contains undisturbed world angles/rates in millidegrees plus the **apparent, exposure-time pixel center**, visibility and range. Thus world-angle truth and pixel truth describe related but different stages of image formation.

`TrackingEngine.detectionResidualPx()` and `simulationSample()` score raw detections against same-exposure pixel truth after tracking. Truth does not enter detection, estimator updates, PID, or candidate ranking. Finite truth-to-center error is recorded even outside FOV; centroid RMSE requires a detection and visible truth. Missing observations are null, not zero. False positives while truth is invisible are excluded from centroid RMSE, so RMSE alone does not measure false-positive rejection or recall.

The backend exposes scalar error values but does **not** persist per-frame truth coordinates, candidate labels, full-resolution frames, or a synchronized training corpus. Simulation imagery is transient; preview images are subsampled. This limits reconstruction of supervised data from existing reports alone.

Recorded video has no inherent truth. The older scout supports post-hoc exact-frame references `{frameIndex,u,v}` (zero-based index, native pixels) and verifies that scoring does not change commands or detections. The Fastify video API has no equivalent reference endpoint; its centroid RMSE remains null. No real-world labeled evaluation set was found.

## SIMULATOR

### Core, state estimation and control

`TrackingEngine.step()` advances disturbance/target, projects/smears the beacon, renders pixels, applies the optional pixel hook, predicts the Kalman state, builds the gate, detects, updates estimation/state, computes PID, integrates the actuator, then emits telemetry and metrics. Camera telemetry is after actuator integration, while image/truth describe the exposure before integration. The worker separately uses an exposure-time encoder camera for filtered pixel projection.

`src/sim/estimator.ts::BeaconEstimator` contains independent azimuth/elevation two-state filters `[absoluteAngle, angularRate]`. Constant-velocity transition `[[1,dt],[0,1]]`; white-acceleration process noise `q=2.4`; initial angle/rate variances 0.25 and 9. Measurement variance is `4e-6 * 10^((26−SNR)/10)`, clamped to `[4e-6,0.004]` deg². Each axis rejects normalized innovation squared above 25; azimuth wraps. Coast time, frames, hits and misses are tracked.

`src/sim/stateMachine.ts::TrackStateMachine` uses IDLE, SCANNING, ACQUIRING, TRACKING, DEGRADED. Acquisition requires three good detections; lock requires eight frames below 0.11° error. Exit requires 12 frames above 0.30°; bad measurements degrade immediately from TRACKING. Two good frames permit recovery; coast beyond 2.6 s returns to scanning/reset. Acquisition and maintenance SNR floors are 20 and 9 dB. Dwell counts are frame counts, so their duration changes with configured FPS. `supervisor.ts` derives display health/phase explanations; it is not a second tracking controller.

`src/sim/controller.ts::GimbalController` uses `kp=4.6`, `ki=0.55`, `kd=0.42`, feed-forward `kff=0.96`; derivative term uses target-rate estimate minus gimbal rate. Conditional integration and ±1.6 deg·s integral clamp prevent windup; coasting/open-loop relaxation has 0.35 s decay. `SpiralSearch` expands from a 0.6° radius, with omega 2.4 rad/s, growth 2.6°/revolution and maximum radius 7.5°.

`src/sim/camera.ts::VirtualCamera` is an ideal pinhole with encoder-only inverse projection. Actuator model: 55 ms first-order lag, 110°/s² acceleration limit, configured rate clamp, azimuth wrap, elevation ±75°, encoder quantization 0.0015°. Legacy defaults are 384×288, 6°×4.5° and 22°/s; backend defaults differ as described above. There is no hardware gimbal interface.

### Motion models

All six models live in `src/sim/target.ts`:

| Model | Implementation / backend alias |
|---|---|
| `circular` | Analytic angular circle, radius 0.8°, omega 0.35 rad/s; analytic rates |
| `figure8` | Lissajous: azimuth amplitude 0.9°, elevation 0.5°, omega 0.4 rad/s, elevation frequency 2×; analytic rates |
| `linear-pass` | 1.35°/s azimuth and slowly varying elevation rate/range; backend `linear` |
| `orbital-arc` | Angular rate/range surrogate with 46 s arc phase; not orbital mechanics propagation |
| `serpentine` | Azimuth drift with sinusoidal elevation rate and range variation |
| `evasive` | Seeded piecewise-random angular accelerations, held 0.7–2.3 s, damped/clamped rates; backend `random` |

The backend `random` case overrides the old initial offset to start inside its configured FOV; browser/scout retain the trajectory's original offset. Therefore equal motion names across execution paths do not necessarily mean equal scenarios. Evasive acceleration jumps at dwell boundaries despite the comment describing “jerk-limited” motion; it is not a continuous jerk-bound model.

### Noise and disturbances

`src/sim/imageSynth.ts`: bias 16 DN plus vertical sky gradient; 340 seeded world-bearing stars; flux-conserving Gaussian beacon PSF (base sigma 1.35 px, +1.6 px at full turbulence); inverse-square range amplitude; motion smear across up to seven splats with capped 24 px displacement; optional sigma 7.6 px glint; 3.2 DN baseline Gaussian-LUT read noise; clipping/quantization to 8-bit grayscale. Display gain/gamma is separate from detection pixels.

`src/sim/disturbances.ts`: vibration modes 7.3, 13.9, 22.7 and 41.1 Hz plus correlated noise; random gust arrivals with 0.75 s decay; Ornstein–Uhlenbeck angle-of-arrival wander; log-normal scintillation; configurable occlusion/glint. These are qualitative effects, not calibrated atmospheric propagation. High-frequency vibration aliases at supported frame rates without an explicit exposure integration model for those modes.

`src/backend/pixels.ts::PixelPipeline`: additional Gaussian noise; seeded salt/pepper replacement; inverse-CDF Poisson sampling using tables for quantized DN; clear/haze/fog/rain/low-light contrast and veil effects plus rain streaks; optional 3×3 median preprocessing. No learned preprocessing. Gaussian/Poisson additions occur after intrinsic image noise and quantization. The median is a full-image CPU operation.

`src/backend/worker.ts` supplies independent bounded per-frame camera jitter in pixel-equivalent angular units. It changes image formation, not the encoder. `src/sim/mathx.ts` supplies Mulberry32, Gaussian LUTs, OU processes and numeric rings. Backend streams derive seeds from 42 by XOR; browser/scout fresh engines use image seed 4242, disturbance seed 9182736 and target seed 20260902 by default. Existing replay tests compare fresh engines. Resetting the same engine does not reset all image-noise/glint/RNG state, so it is not equivalent to constructing a fresh engine.

## AVAILABLE FEATURES

- Full grayscale simulation and native video decoding; detector diagnostics; estimate gating/coasting; classical PID and actuator simulation; configurable trajectories, disturbances and pixel effects.
- Run validation, queueing, stop/delete, bounded telemetry, SSE, grayscale previews, JSON/CSV/NDJSON exports, config/source fingerprints and restart recovery.
- Seven backend benchmarks, five scout scenarios, 17 core validation scenarios plus eight turbulence sweep points, and a 12-trial browser validation harness.
- Synthetic encoded video fixtures and a five-scenario demo video generator; post-hoc reference scoring only in the scout path.
- Browser truth overlays, timeline/error plots, derived health/supervisor views, and controller/feed-forward ablations.

No training, inference, model registry, weights, annotation pipeline, train/validation/test splits, calibrated real sensor dataset, candidate-level feature export or automated ML evaluation pipeline exists in this tree. Searches of first-party source/scripts/manifests found no TensorFlow, PyTorch, ONNX, YOLO, neural inference integration or weight files. `public/models/*.glb` are scene assets. Research-page ML discussion is prospective, not an implementation.

### Video-analysis pipeline

Upload (256 MiB maximum) → ffprobe first video stream/dimensions/rate/timestamps → FFmpeg gray rawvideo, native dimensions, encoded orientation (`-noautorotate`), no frame dropping → optional median → `VideoTracker.process()` → logs/reports. Limits: dimensions at least 16, at most 4,194,304 pixels, 1–120 FPS, at most 600 s / 36,000 timestamped frames; timestamp gaps above 2 s are rejected.

`VideoTracker` reuses detector, estimator, camera and PID but has its **own association-state logic**, reusing core dwell/SNR constants. Video lock means persistent accepted measurements regardless of image-center distance; it is not simulation pointing lock. Native pixel coordinates map into a fixed camera model for angular estimation. The separate advisory gimbal never moves recorded pixels; FOV is an uncalibrated user assumption. Source files are deleted after owned uploads finish. The three-frame 2000×2000 fixture verifies native coordinates/detection only, not acquisition or sustained 30-FPS throughput.

## CURRENT METRICS

### Schemas and definitions

| Schema | Fields / interpretation |
|---|---|
| `src/sim/types.ts::FSOCFrame` | `t,seq,dt`; nested `truth`, `camera`, `detection`, `measured`, `estimate`, `control`, `track`, legacy `metrics`, `disturbance`, `alert`. Angles/rates mostly mdeg/mdeg/s. |
| `src/sim/engine.ts::TelemetrySample` | `t,azErr,elErr,totalErr,snrDb,quality,state,coasting,detected`; 420-row ring, every third physics step. |
| Browser history | `src/lib/telemetry/useTelemetryHistory.ts`: time/error, gimbal and command state, detection/truth/approximate estimate pixels, SNR/sigma/NIS, health/quality, track/disturbance flags; 1,800 samples and 120 events. Painter callbacks are display-driven and can duplicate/skip physics states; this is not an archival per-step dataset. |
| `Sample` | `src/lib/fsoc-scout/metrics.ts`: `seq,t,dt,state,detected,accepted,u,v,centroidErrorPx,boresightOffsetPx,truthPointingErrorPx,processingMs,snrDb,azCmdDegS,elCmdDegS`. |
| Backend `Telemetry` | `src/backend/types.ts`: extends `Sample` with `frame,timestamp,target_detected,centroid_x,centroid_y,estimated_x,estimated_y,pixel_error,azimuth_error_deg,elevation_error_deg,pan_deg,tilt_deg,pan_rate_deg_s,tilt_rate_deg_s,tracking_state,lock_state,acquisition_time_s,fps`. `pixel_error` is boresight offset, not centroid residual. |
| `PerformanceLog.summary()` | Frames/duration, acquisition/reacquisition arrays/mean/max, pending loss, lock/loss/detection percentages, three error-stat objects, processing-time stats, processing FPS, wall FPS/duration. Each error-stat object has `samples,mean,max,rmse`. |
| Backend `/metrics` aliases | Adds `frames_processed,processing_fps,acquisition_time_s,mean_centroid_error_px,max_centroid_error_px,centroid_rmse_px,tracking_error_px,max_tracking_error_px,lock_retention_pct,target_loss_pct,reacquisition_time_s,duration_s` and definitions. |
| Legacy `TrackingMetrics` | `rms1s_mdeg,rms10s_mdeg,rmsAll_mdeg,peakErr_mdeg,lockPercent,timeToFirstLock,lastReacqTime,detectionRate,meanSnrDb,meanDetectLatencyMs,saturationPercent,controlEffort,fps,framesTotal,elapsed`. |

Authoritative backend/scout formulas:

- **Processing FPS:** `1000 * frames / sum(core processing milliseconds)`. Simulation includes image synthesis/pixel pipeline/detection/filter/control; video includes tracking and selected preprocessing. It excludes decode, pacing, transport, serialization, and disk I/O. **Wall FPS** includes runner overhead; it does not include the full client upload/queue lifecycle. Source FPS and browser render FPS are different quantities.
- **Acquisition:** source/simulation timestamp of first TRACKING sample; null if never acquired. Simulation begins its first sample at `dt`; normalized video begins at zero.
- **Lock retention:** `100 * sum(dt while TRACKING)/sum(all dt)`, including acquisition.
- **Target loss:** `postAcquisitionLossPercent = 100 * non-TRACKING duration after first lock / duration from first lock onward`; null if never locked. This is loss of the tracker lock state, not a ground-truth identity/miss classification.
- **Reacquisition:** elapsed source time from first non-TRACKING sample after lock until next TRACKING sample; unfinished losses flagged separately. No loss event means an empty list and null mean, not a measured zero-second recovery.
- **Centroid RMSE:** `sqrt(sum((detU−truthU)^2 + (detV−truthV)^2)/validSampleCount)`. Raw detection, not filtered estimate. Zero residuals count; unavailable truth/detection does not.
- **Boresight offset:** detected centroid distance from image center; **not accuracy against truth**. Truth-pointing error is a third statistic.
- **Detection rate:** fraction of frames with any detector winner, not precision/recall against labeled target visibility.

Legacy metrics are materially different: closed-loop-only pointing RMS, frame-count lock percentage, frame-count windows hardcoded for 60 Hz, and supplied render FPS. At 30 Hz the nominal “1 s/10 s” buffers span 2 s/20 s of admitted samples. When no closed-loop samples exist, legacy RMS is zero; that is not perfect tracking. Legacy reacquisition starts on DEGRADED/SCANNING and does not fully match the newer any-non-TRACKING definition. Do not mix these families.

### Measured performance

All values below are fresh audit measurements. Rounding is for display; unrounded values remain in local JSON evidence. These are single-machine measurements, not throughput guarantees or field accuracy. Runs use fresh instances and fixed source-time steps. Assertion checks, compilation and some validation ran during the same audit session; benchmark workers may run concurrently. Timing is not a controlled multi-repeat performance study. Deterministic comparisons exclude measured wall/processing times.

#### Primary backend

Seed **42**, 640×480, 30 Hz, 4°×3°, 5°/s, realtime **false** for simulated rows. Benchmark duration is eight seconds (240 frames); default and jitter runs are ten seconds (300 frames). The seven-scenario suite uses the existing two-worker queue. Noise settings: Gaussian σ2 DN; salt/pepper p=0.1 plus median3; Poisson 2 photons/DN; dropout configured at [4,5) s; haze contrast 0.75 plus 15 DN veil. All have `pendingLoss=false` at the end.

| Run | Frames | Processing FPS | Wall FPS | Acquire s | Lock % | Post-acq loss % | Centroid RMSE px | Valid truth samples | Reacquire s |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Default figure8, 10 s | 300 | 474.972 | 432.701 | 0.433333 | 96.0000 | 0.0000 | 0.03583435 | 300 | none |
| figure8-clear, 8 s | 240 | 440.274 | 401.542 | 0.433333 | 95.0000 | 0.0000 | 0.03613906 | 240 | none |
| circular-clear, 8 s | 240 | 438.344 | 401.816 | 0.900000 | 89.1667 | 0.0000 | 0.03795558 | 240 | none |
| gaussian, 8 s | 240 | 269.754 | 251.532 | 0.433333 | 95.0000 | 0.0000 | 0.04218321 | 240 | none |
| salt-pepper, 8 s | 240 | 31.785 | 31.409 | 0.400000 | 95.4167 | 0.0000 | 0.16418904 | 240 | none |
| poisson, 8 s | 240 | 59.037 | 57.851 | 0.433333 | 95.0000 | 0.0000 | 0.06014395 | 240 | none |
| reacquisition, 8 s | 240 | 346.030 | 307.088 | 0.433333 | 82.0833 | 13.5965 | 0.03448912 | 210 | 1.033333 |
| haze, 8 s | 240 | 397.282 | 364.289 | 0.433333 | 95.0000 | 0.0000 | 0.03698322 | 240 | none |
| Gaussian σ2 + jitter 1 px, 10 s | 300 | 321.606 | 304.538 | 0.433333 | 96.0000 | 0.0000 | 0.04332637 | 300 | none |
| Encoded fixture, 640×480 | 90 | 1925.307 | 182.339 | 0.233333 | 81.1111 | 12.0482 | null | 0 | 0.333334 |
| Native fixture, 2000×2000 | 3 | 95.432 | 11.573 | null | 0.0000 | null | null | 0 | none |

Default-run exact values: processing FPS `474.972354550644`, wall FPS `432.7008373075658`, acquisition `0.4333333333333333` s, lock `96`%, loss `0`%, centroid RMSE `0.03583435090788622` px over 300 samples. Run ID `0c849623-896b-4ffd-ae0f-e15b0edeb12b`; config hash `fb3f8ecb68abc61555be538822b103e6cca16381d3d9f0c342c7035bf954dfca`. Boresight RMSE is independently `2.654101394866612` px. The deterministic repeat matched centroid RMSE and lock retention exactly.

The seven backend scenarios detected on 100% of frames except occlusion/reacquisition (87.5%). Its loss percentage is `13.596491228070203` and measured recovery interval is `1.0333333333333297` s. Null centroid RMSE on video means no supplied truth. The 2000×2000 run is only three frames, so its null acquisition and 0% lock are not a failure to meet an eight-frame dwell within a sufficient test window.

Backend run IDs (full per-frame CSV/NDJSON and run JSON retained in the audit evidence):

| Scenario | Run ID |
| --- | --- |
| figure8-clear | 23481f7d-0ae8-4d1a-9e37-58388af2ff67 |
| circular-clear | 52e77819-e691-4f22-8afc-4cda25f523e2 |
| gaussian | c416e098-d36b-4701-850d-a3e325e06ef9 |
| salt-pepper | 0e0020b6-d0b4-4946-8a3f-a6906a097498 |
| poisson | fe26f9f5-389c-4d78-a6c0-3bea46300418 |
| reacquisition | ddb8f8f6-9738-4c3b-9e2a-12865a8f2a6a |
| haze | fbc35f68-df26-4e88-886e-245ae9c0fb10 |
| 640×480 video | 347c59a6-67e8-49ba-abaf-60b8fd091b7e |
| Gaussian+jitter | 31651a1d-18f9-45fa-aeb9-2fca90129012 |
| 2000×2000 video | faaa1e86-2831-4a06-a7d9-f947e8ac1e8a |

#### Legacy/scout baseline and scenarios

Fresh standalone scout baseline: target seed **20260902**, image seed **4242**, disturbance seed **9182736**, linear pass, 384×288, 60 Hz, 6°×4.5°, 22°/s, 15 s / 900 frames.

| Metric | Measured value |
| --- | --- |
| Processing FPS | 1948.015876026 |
| Wall FPS | 1795.154429406 |
| Acquisition s | 1.966666667 |
| Lock % | 87.000000000 |
| Post-acquisition loss % | 0.000000000 |
| Centroid RMSE px | 0.053274416320 |
| Truth residual samples | 847 |
| Detection rate % | 94.222222222 |
| Reacquisition | none; mean null |
| Boresight RMSE px | 23.497843366 |

The five-scenario scout HTTP benchmark ran at those same defaults for 15 s each. All completed; the vibration scenario **never acquired lock** despite its job completing successfully.

| Scenario | Processing FPS | Acquire s | Lock % | Post-acq loss % | Centroid RMSE px | Reacquire s |
| --- | --- | --- | --- | --- | --- | --- |
| baseline | 2241.783 | 1.966667 | 87.0000 | 0.0000 | 0.05327442 | none |
| serpentine | 1623.615 | 6.666667 | 55.6667 | 0.0000 | 0.05924838 | none |
| vibration 0.5 | 1436.285 | null | 0.0000 | null | 0.14999182 | none |
| turbulence 0.5 / noise 0.3 | 2165.015 | 2.083333 | 86.0000 | 0.2577 | 0.18673534 | 0.033333 |
| occlusion [12,13.5) s | 2186.062 | 1.966667 | 76.8889 | 11.6220 | 0.05269363 | 1.516667 |

#### Video and reference scoring

The 90-frame, 640×480, 30 FPS encoded fixture has nine missing-beacon frames. Backend acquisition was **0.233333 s**, retention **81.11110209876645%**, post-acquisition loss **12.048213964285786%**, detection **90%**, and recovery **0.3333339999999998 s**. Its unreferenced centroid RMSE is null.

The scout HTTP test subsequently scored exact source-frame references without changing tracking output: centroid RMSE **0.014694963913929 px**, mean **0.012098933363892 px**, max **0.053866055412920 px**, **81 valid samples**. Run ID `f845222b-90a7-4282-8c5f-e115ccabd78e`. This is a generated encoded fixture, not field imagery or a learned-model benchmark.

#### Existing browser validation suite

All **12** unchanged trials executed: acquisition success **75% (9/12)**, final-TRACKING fraction (named `recoverySuccess`) **75%**, median acquisition **2.1 s**, p95 final legacy RMS **805.1149435107004 mdeg**, p95 peak **3642.4751443339533 mdeg**. Seeds are the existing **2616901–2616912**; ten trials are 30 s and the occlusion/combined-ramp trials 34 s.

| Trial | Final state | Acquire s | Lock % | Detection % | Final legacy RMS mdeg | Last reacq s |
| --- | --- | --- | --- | --- | --- | --- |
| linear nominal | TRACKING | 1.966667 | 93.5000 | 97.1111 | 1.567061 | null |
| orbital nominal | TRACKING | 2.100000 | 93.0556 | 96.7778 | 2.370248 | null |
| serpentine nominal | TRACKING | 6.666667 | 77.8333 | 81.5000 | 17.909444 | null |
| evasive nominal | TRACKING | 2.100000 | 93.0556 | 96.5000 | 17.657935 | null |
| vibration 0.45 | ACQUIRING | null | 0.0000 | 97.0556 | 319.429041 | null |
| vibration 0.85 | SCANNING | null | 0.0000 | 1.3333 | 805.114944 | null |
| turbulence 0.45 | TRACKING | 1.966667 | 93.3889 | 97.1111 | 15.572398 | 0.033333 |
| turbulence 0.65 | TRACKING | 2.166667 | 73.2222 | 83.4444 | 35.792283 | 0.033333 |
| gust stress | TRACKING | 2.100000 | 77.0000 | 96.7778 | 194.126114 | 1.283333 |
| glint distractor | TRACKING | 1.966667 | 92.0556 | 95.7778 | 5.221619 | 0.216667 |
| occlusion recovery | TRACKING | 1.966667 | 89.5098 | 92.7451 | 4.104385 | 1.616667 |
| combined ramp | SCANNING | null | 0.0000 | 0.9314 | 0.000000 | null |

#### Core stress validation

The existing `src/sim/validate.ts` ran **17 scenarios plus eight turbulence sweep points**, totaling **88,200 steps / 1,470 simulated seconds**, with fresh default engines (target seed 20260902, 60 Hz). All scenarios are 60 s except controller-off (30 s). Full console output is retained below. Vibration 0.5, vibration 1.0, turbulence 1.0, combined stress and both ablations recorded no first lock. The cold-acquisition sweep did not acquire at turbulence 0.8, 0.9 or 1.0. No-lock ablations are controls, not unexpected software exceptions.

These current vibration measurements materially contradict `results.generated.ts`: 0% lock now versus stored **96.5278%** and **95.5833%** respectively. Current gust 0.8 retention is about **79.8%**, versus stored **94.9722%**. The existing generated research page must not be used as the measured baseline for this source snapshot.

## TEST STATUS

There is no `test` or `typecheck` npm script and no Jest/Vitest/Playwright configuration or CI workflow in this directory. The existing tests are executable Node assertion scripts. None were edited to make them pass.

| Check | Exit | Wall seconds | Result |
| --- | --- | --- | --- |
| backend-build | 0 | 1.872 | PASS |
| typecheck | 0 | 3.338 | PASS; full project, incremental disabled |
| lint | 7 | 0.234 | FAIL: broken installed .bin/eslint launcher |
| lint-direct | 1 | 8.208 | FAIL: 114 errors / 252 warnings |
| build | 1 | 0.136 | FAIL: broken installed .bin/next launcher |
| build-direct | 1 | 56.574 | BLOCKED: Google Fonts DNS |
| build-network | 0 | 12.762 | PASS: same direct webpack build with network |
| scout | 0 | 2.968 | PASS: all assertions |
| backend-check | 1 | 0.294 | BLOCKED: sandbox localhost connect EPERM |
| backend-check-network | 0 | 15.025 | PASS: all assertions, seven benchmarks |
| backend-edge | 0 | 2.094 | PASS: native video, stop, Gaussian+jitter |
| backend-restart | 0 | 1.429 | PASS: graceful stop and intentional crash recovery |
| validate-compile | 0 | 1.988 | PASS |
| sim-validate | 0 | 53.123 | EXECUTED: performance failures documented; no assertion thresholds |
| scout-http | 0 | 6.251 | PASS: all assertions including HTTP and five scenarios |
| demo-validation | 0 | 12.195 | EXECUTED: 9/12 acquire and finish TRACKING |

The four assertion scripts cover metric null/zero semantics, CSV escaping, malformed inputs, off-center video acquisition, dropout relocation recovery, native-coordinate decoding, source-truth boundaries, camera limits, analytic trajectory velocities, Poisson statistics, seeded noise, deterministic fresh-engine replay, API lifecycle, queue/load responsiveness, SSE, exports, bounded history, invalid video, native/stop video, noise+jitter, graceful shutdown and crash recovery.

All four passed (scout also passed its optional HTTP branch). The baseline API script measured health latency under worker load at mean **2.31154 ms**, maximum **27.37779 ms**, for 20 requests. Poisson empirical mean/variance for λ=30 were **30.01327 / 29.8845739071** over 100,000 draws. Restart test: **7.301917 ms** graceful shutdown, seven restored frames, STOPPED restoration, and intentional crash restored as FAILED/PROCESS_INTERRUPTED. Those intentional invalid/crash cases are expected outcomes, not assertion failures.

Direct full-tree ESLint reported **114 errors and 252 warnings**. This includes compiled `.backend` and vendored `public/draco` code, which the current config does not ignore. Excluding those two areas in the result analysis leaves **39 first-party errors and six warnings**; no ignore/config changes were made. Errors are in React ref access, purity, immutability and effect state updates. Affected authored files include `useTrackingSim.ts`, analytics charts, CameraView, LiveSparkline, CodexSceneMount, HeroScene, MissionCamera, MissionScene, StarField, StarSun and SunModel. Full file/line/rule details are in `logs/eslint.json`.

Neither Next compilation nor assertion-script success establishes stress-performance acceptance. `src/sim/validate.ts` is a reporting harness with no pass/fail thresholds. Its process exits zero even for nonacquiring scenarios. The 12-trial validation's `recoverySuccess` is the percentage ending TRACKING, not the conditional probability of recovery after an actual loss.

Browser visual/interaction QA, hardware tracking, Docker execution, calibrated field data, long-duration high-resolution video throughput, and exhaustive configuration sweeps were not performed. `generateResults.ts` and `make-demo-videos.mjs` were inspected but not executed: they generate/overwrite artifacts and are not assertion suites. Existing scout tests already generate fresh encoded fixtures in temporary directories.

## ML-RELEVANT FILES

| Purpose | Files |
|---|---|
| Perception boundary and candidate features | `src/sim/detector.ts`, `src/sim/types.ts`, `src/sim/config.ts` |
| Truth, pixels and deterministic inputs | `src/sim/target.ts`, `imageSynth.ts`, `disturbances.ts`, `mathx.ts`, `camera.ts`; `src/backend/pixels.ts` |
| Protected downstream tracking/control | `src/sim/estimator.ts`, `stateMachine.ts`, `controller.ts`, `engine.ts` |
| Runtime adapter/configuration | `src/backend/worker.ts`, `schema.ts`, `types.ts`, `manager.ts`, `server.ts` |
| Video and scoring | `src/lib/fsoc-scout/video-decoder.ts`, `video-tracker.ts`, `metrics.ts`, `runner.ts`; `src/app/api/fsoc/scout/route.ts` |
| Legacy scoring and validation | `src/sim/metrics.ts`, `validate.ts`, `generateResults.ts`, `results.generated.ts`; `src/lib/telemetry/validationHarness.ts` |
| Existing regression checks | `scripts/fsoc-scout-check.mjs`, `fsoc-backend-check.mjs`, `fsoc-backend-edge-check.mjs`, `fsoc-backend-restart-check.mjs` |
| Synthetic fixtures and corpus precursors | `scripts/make-demo-videos.mjs`; `scout-output/beacon-640x480-30fps.mp4`, `beacon-2000x2000-30fps.mp4`, `references.json`; `runs/` reports |
| Consumers to protect from semantic drift | `src/hooks/useTrackingSim.ts`, `src/lib/telemetry/*`, `src/components/mission/LiveBackendConsole.tsx`, `src/app/dashboard/page.tsx`, `src/app/research/page.tsx` |

Existing data is synthetic fixtures, references and run telemetry; it is not a managed ML dataset. There are no trained model artifacts, training scripts, learned feature extractors or data-split manifests to preserve.

## RISKS

1. **No version-control checkpoint.** Branch, commit and legitimacy of individual edits cannot be established in the supplied directory. Source hashes identify this audit snapshot only. Do not infer history from the directory name or handoff text.
2. **Stress failures hidden by successful test exits and stale figures.** Current 60 s vibration 0.5/1.0 scenarios acquire no lock; stored generated results claim 96.5278%/95.5833%. The generated file is dated 2026-09-02. Gust performance also differs (current about 79.8%, stored 94.9722%). No causal regression attribution is possible without the missing history. No generated values were refreshed during this freeze.
3. **Normal tooling is not healthy.** npm `.bin/next` and `.bin/eslint` launchers fail module resolution. Direct webpack builds require Google Fonts network access. Direct lint exposes real existing first-party errors as well as generated/vendor noise.
4. **Detector scope is narrow.** Fixed 64-component raster-order budget, hard pixel morphology limits, thresholded-moment centroiding and no explicit target identity can miss or misassociate beacons amid clutter, large blobs or impulse noise. Clean synthetic residuals do not establish robustness to arbitrary real imagery.
5. **Observability/data gaps.** Backend reports omit frame truth coordinates, full-resolution frames, component-level features and labels. No backend video truth scoring, precision/recall, false-lock/identity-switch metric, annotation quality checks or dataset split mechanism exists.
6. **Metrics can be misread.** Simulation pointing lock differs from video association lock. Processing FPS excludes overhead; boresight error differs from centroid residual; legacy zero RMS can mean no track. Legacy estimate error fields use raw measured offsets when a detection exists, even if the Kalman gate rejects it. Browser history estimate pixels are approximate conversions, not an exact filtered projection.
7. **Reproducibility is limited to the tested fresh-instance paths.** In-place engine reset does not rewind every noise/disturbance stream. Browser/scout seed scope and defaults differ from backend scope. Evasive damping, glint phase and state dwell have frame-rate dependence. Selected-source `engine_version` excludes server/manager code, dependencies and some other files, so cannot alone identify a complete reproducible deployment.
8. **Estimator update is not atomic across axes.** Each axis updates before the combined acceptance flag is calculated; one axis can be updated while the other rejects, even though the frame is classified as a rejected/coasting update. This is a code-inspection finding, not a diagnosed cause of the observed stress failures.
9. **Simulation realism/coverage.** Qualitative turbulence/atmosphere, ideal optics, repeated finite Gaussian LUTs, synthetic PSF assumptions, aliased vibration modes and simple actuator dynamics constrain transfer to hardware. Video FOV is an assumption. Existing three-frame high-resolution tests establish correctness for that fixture, not sustained performance or lock acquisition.
10. **Runtime/deployment assumptions.** Backend is local-only and needs FFmpeg/ffprobe. Next/scout in-process sessions are not durable service jobs. Dockerfile copies `.next/standalone` although `next.config.ts` does not configure standalone output; it also does not provision the Fastify service/FFmpeg. Docker deployment was not validated.

## RECOMMENDED NEXT STEP

Review this document as the preserved pre-ML reference, then establish the authoritative Git working tree/history and review the existing project changes before requesting any commit. No commit should be created without the user's approval.

Before an ML implementation phase, agree on metric definitions and acceptance thresholds, investigate the reproducible vibration acquisition failures, and reconcile stored research figures/tooling in a separately authorized change. Define a versioned offline data/evaluation contract for native frames, frame timestamps, visible/occluded truth, candidate labels, config/source identity and scenario/seed-separated splits. A proposed learned detector should initially be evaluated offline against the frozen classical outputs, keeping Kalman, PID, state logic, simulator and backend behavior as the reference. These are recommendations only; none were implemented here.

## Exact validation commands and reproduction notes

All project-relative validation commands below ran with cwd `/private/tmp/optitrack-ml-baseline-20260919/repo`. That copy was made from the supplied directory, excluding `node_modules`, `.next`, `.backend`, `runs`, `.vercel`, `.git`, and `docs`; `node_modules` was symlinked to the original installed dependencies. No package install or dependency modification was performed. Source/config/static files were copied unchanged.

Each check used this audit-only wrapper (outside the project):

```sh
python3 /private/tmp/optitrack-ml-baseline-20260919/run-check.py CHECK_NAME COMMAND ARGUMENTS...
```

The wrapper invokes `subprocess.run(argv, cwd=audit_copy)` unchanged, captures stdout/stderr to `logs/CHECK_NAME.log`, and records argv, cwd, exit code and wall duration in `logs/CHECK_NAME.json`. It does not transform source or assert alternate success criteria.

```sh
python3 /private/tmp/optitrack-ml-baseline-20260919/run-check.py backend-build npm run backend:build
python3 /private/tmp/optitrack-ml-baseline-20260919/run-check.py typecheck node node_modules/typescript/lib/tsc.js --noEmit --incremental false
python3 /private/tmp/optitrack-ml-baseline-20260919/run-check.py lint npm run lint
python3 /private/tmp/optitrack-ml-baseline-20260919/run-check.py lint-direct node node_modules/eslint/bin/eslint.js . --format json --output-file /private/tmp/optitrack-ml-baseline-20260919/logs/eslint.json
python3 /private/tmp/optitrack-ml-baseline-20260919/run-check.py build npm run build
python3 /private/tmp/optitrack-ml-baseline-20260919/run-check.py build-direct node node_modules/next/dist/bin/next build --webpack
python3 /private/tmp/optitrack-ml-baseline-20260919/run-check.py build-network node node_modules/next/dist/bin/next build --webpack
python3 /private/tmp/optitrack-ml-baseline-20260919/run-check.py scout node scripts/fsoc-scout-check.mjs
FSOC_TEST_URL=http://127.0.0.1:14010 python3 /private/tmp/optitrack-ml-baseline-20260919/run-check.py backend-check node scripts/fsoc-backend-check.mjs
FSOC_TEST_URL=http://127.0.0.1:14010 python3 /private/tmp/optitrack-ml-baseline-20260919/run-check.py backend-check-network node scripts/fsoc-backend-check.mjs
FSOC_TEST_URL=http://127.0.0.1:14010 python3 /private/tmp/optitrack-ml-baseline-20260919/run-check.py backend-edge node scripts/fsoc-backend-edge-check.mjs
python3 /private/tmp/optitrack-ml-baseline-20260919/run-check.py backend-restart node scripts/fsoc-backend-restart-check.mjs
python3 /private/tmp/optitrack-ml-baseline-20260919/run-check.py validate-compile node node_modules/typescript/lib/tsc.js src/sim/validate.ts --outDir /private/tmp/optitrack-ml-baseline-20260919/validation --module commonjs --moduleResolution node --target es2022 --esModuleInterop --skipLibCheck --strict
python3 /private/tmp/optitrack-ml-baseline-20260919/run-check.py sim-validate node /private/tmp/optitrack-ml-baseline-20260919/validation/validate.js
FSOC_TEST_URL=http://127.0.0.1:13017/api/fsoc/scout python3 /private/tmp/optitrack-ml-baseline-20260919/run-check.py scout-http node scripts/fsoc-scout-check.mjs --http
python3 /private/tmp/optitrack-ml-baseline-20260919/run-check.py demo-validation node /private/tmp/optitrack-ml-baseline-20260919/demo-validation.cjs
```

The first backend launch/connect attempt was blocked by the sandbox (`listen/connect EPERM`). The identical isolated launch/test was retried with the required permission. The first direct webpack build failed on `fonts.googleapis.com` DNS; the same command passed when network access was allowed. These environment failures are recorded separately from application/test failures.

Exact dedicated server launches:

```sh
FSOC_PORT=14010 FSOC_RUNS_DIR=/private/tmp/optitrack-ml-baseline-20260919/runs LOG_LEVEL=warn node .backend/backend/server.js
node node_modules/next/dist/bin/next start --hostname 127.0.0.1 --port 13017
```

The restart script itself owns port 4011 and its temporary directory. These ports were checked for listeners before use; original ports 4010/3017 and original `runs/` were not used by this audit. Only audit-owned servers were stopped after validation.

The browser validation export has no CLI and imports `@/sim/*`. The audit-only `demo-validation.cjs` loader transpiles `.ts` with installed TypeScript to CommonJS in memory, resolves `@/` to the isolated `src/`, calls the unchanged `runDemoValidationSuite()`, and writes its returned JSON. No harness thresholds or production code were altered. Its exact source follows:

```js
const fs = require('node:fs');
const path = require('node:path');
const Module = require('node:module');
const root = path.join(__dirname, 'repo');
const ts = require(path.join(root, 'node_modules/typescript'));
const resolve = Module._resolveFilename;
Module._resolveFilename = function (request, parent, ...rest) {
  return resolve.call(this, request.startsWith('@/') ? path.join(root, 'src', request.slice(2)) : request, parent, ...rest);
};
require.extensions['.ts'] = function (module, filename) {
  const compiled = ts.transpileModule(fs.readFileSync(filename, 'utf8'), { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS, esModuleInterop: true } });
  module._compile(compiled.outputText, filename);
};
const { runDemoValidationSuite } = require(path.join(root, 'src/lib/telemetry/validationHarness.ts'));
const result = runDemoValidationSuite();
fs.writeFileSync(path.join(__dirname, 'logs/demo-validation-results.json'), JSON.stringify(result, null, 2));
console.log(JSON.stringify(result, null, 2));
```

Core validation output (all 17 scenarios and eight sweep points; `Res px` is mean residual, **not RMSE**):

```text
Pixel IFOV: 15.64 mdeg/px  (273 urad/px)
Physics step: 16.67 ms

SCENARIO                         SS RMS  RMS mdeg  RMS urad     Peak   Lock%   TTL s   Reacq   Det%  SNR dB   Res px  p95 px  Lat ms
------------------------------------------------------------------------------------------------------------------------------------
Nominal (linear pass)               1.9     163.1      2846     3104    96.8    1.97       —   98.6    34.9    0.035   0.079    0.12
Nominal (orbital arc)               1.7     193.9      3384     3642    96.5    2.10       —   98.4    28.1    0.043   0.100    0.12
Nominal (serpentine)               17.7     162.9      2843     2910    88.9    6.67       —   90.8    34.9    0.029   0.058    0.12
Nominal (evasive)                  18.3     185.0      3228     3490    96.4    2.20       —   98.2    31.0    0.038   0.077    0.12
Vibration 0.5                     517.3     517.3      9029     3031     0.0       —       —   10.2    30.3    0.058   0.104    0.14
Vibration 1.0                     783.4     783.4     13674     3017     0.0       —       —    0.4    27.7    0.072   0.148    0.23
Turbulence 0.5                     17.8     118.8      2073     2248    94.7    2.08    0.03   98.5    25.6    0.130   0.314    0.12
Turbulence 1.0                      0.0       0.0         0        0     0.0       —       —    1.0    16.8    0.550   1.317    0.65
Gust 0.8                          116.3     211.5      3692     3104    79.8    1.97    1.03   98.6    34.9    0.039   0.083    0.12
Glint distractor                    4.1     163.1      2846     3104    95.7    1.97    0.22   97.6    34.7    0.038   0.085    0.12
Combined stress                     0.0       0.0         0        0     0.0       —       —    1.1    15.7    0.526   1.223    0.67
Occlusion 1.5 s                     2.0     163.1      2847     3104    94.2    1.97    1.52   96.1    34.9    0.037   0.080    0.12
Occlusion 2.2 s                     2.1     163.2      2849     3104    93.1    1.97    2.22   94.9    34.9    0.036   0.079    0.12
Turb ramp 0.1->0.8 @20s            38.5     170.0      2967     3097    75.4    1.97    0.03   85.6    20.3    0.179   0.573    0.12
Turb ramp 0.1->1.0 @20s            87.7     191.3      3339     3097    51.5    1.97    0.08   67.3    19.1    0.208   0.787    0.12
ABLATION: controller off         2896.3    2896.3     50550     4248     0.0       —       —    6.8    32.4    0.051   0.145    0.12
ABLATION: no feed-forward         296.8     332.5      5803     3104     0.0       —       —   98.6    34.9    0.041   0.088    0.12

COLD-ACQUISITION SWEEP (60 s, linear pass, acquire from SCANNING)
  turbulence     SNR dB    TTL s    Lock%    SS RMS
  0.0              34.9     1.97     96.8       1.9
  0.2              32.0     1.97     96.8       6.3
  0.4              27.6     1.97     96.4      12.4
  0.6              23.8     2.17     88.3      22.9
  0.7              22.0     2.72     73.2      28.3
  0.8              17.3        —      0.0       0.0
  0.9              17.0        —      0.0       0.0
  1.0              16.8        —      0.0       0.0

SS RMS = RMS over the final 10 s (steady state). RMS = whole closed-loop run, including the acquisition transient.
Res px = |detected centroid - true beacon pixel|, computed post hoc for validation only.
```

### Preservation verification

Final SHA-256 comparison: **141/141 original snapshot files unchanged; zero removed; zero added outside `docs/` in the audited source/config/asset scope**. Before/after aggregate manifest fingerprints match `683742b3ee371a8ee4a8c51bd88105b4fcced70c507fe2dc377a2875ae325b1a`. `docs/ML_BASELINE.md` is the only project file created by this audit. Generated runtime directories and dependencies were excluded from the fingerprint; audit build/test writes were directed to the isolated copy and temporary report directories. No commit was made.


# P0 real-laser correction sprint — 2026-09-20

**Ready for collecting and evaluating our own controlled phone recordings; not yet a robust, judge-ready optical-tracking acceptance pass.** The public development clip still has 56.43% post-acquisition loss. No ML, YOLO, live webcam, public model integration, physical servo, or replacement tracking architecture was added.

## Repository and preservation

The supplied project directory has no Git metadata: branch, commit and pre-existing uncommitted changes cannot be established. Existing project work was preserved. No commit, reset, repository initialization, report deletion or dependency reinstall was performed. The pre-sprint source snapshot is `/private/tmp/optitrack-p0-20260920/before.tar.gz`; pre-sprint compiled code is in `baseline/.backend` below that evidence directory. Tests that generate fixtures/reports ran in its `validation` source copy, sharing installed dependencies, and used isolated run storage. Original project reports remain intact.

## Start the current process

From the project directory:

```sh
npm run demo
```

Open `http://127.0.0.1:3000/dashboard`. This foreground supervisor identifies listeners, gracefully stops Node/Next listeners belonging to this exact checkout on the requested ports (also retires this checkout's old :3017 frontend), recompiles the backend, starts a fresh child, and checks its PID, startup token and API revision over HTTP before starting Next. Unrelated listeners cause an explicit failure, not a kill. Ctrl-C stops both children. Supported frontend ports are 3000 and 3017; default backend port is 4010. The Next child receives the exact backend base through `NEXT_PUBLIC_FSOC_API`.

The startup smoke actually uploads and analyzes a 90-frame legacy MP4. It verifies `/health`, `/api/health`, configuration/schema, OpenAPI required paths, `/api/video/analyze`, run state/telemetry/metrics, durable observations, retained original bytes, HTTP 206 range response, completed SSE, JSON/CSV/NDJSON reports, and benchmark listing. Each launch creates a clearly named `startup-smoke-legacy.mp4` run; it does not silently erase it. This replaces reliance on surviving old servers. Stale original backend PID 23146 and frontend PID 23471 were retired during this sprint.

To reopen this sprint's test history rather than the project's normal run storage:

```sh
FSOC_RUNS_DIR=/private/tmp/optitrack-p0-20260920/runs npm run demo
```

Final startup evidence is `startup-final.log`, including fresh PID/token, verified engine hash `fsoc-a9a4820106ed3048`, and successful HTTP checks. The browser media/report URLs also point to :4010.

## Exact changes and bugs fixed

| File | Change |
|---|---|
| `package.json` | Single `demo` supervisor command |
| `scripts/fsoc-demo.mjs` (new) | Checkout-scoped stale listener handling, fresh compilation/launch, process-specific smoke, consistent frontend API base, shutdown |
| `scripts/fsoc-demo-smoke.mjs` (new) | Current-process HTTP/schema/upload/media/observation/report/SSE checks |
| `src/backend/server.ts` | `/health` alias and process/revision/startup identity; configurable upload limit and explicit errors; storage budget |
| `src/backend/schema.ts` | Green-only geometry/acquisition/association defaults and validated overrides persisted with each run |
| `src/sim/green-laser.ts` | Separate core/bloom geometry, local background evidence, complete diagnostic candidates, pre-Kalman temporal association, bounded recovery trigger; fixed repeated halo-neighborhood work |
| `src/lib/fsoc-scout/video-tracker.ts` | Green-only SNR policy; estimator feedback and explicit recovery reset followed by existing acquisition dwell; legacy gate unchanged |
| `src/lib/fsoc-scout/video-observation.ts` | Additive candidate/core/association/recovery/preview diagnostic fields |
| `src/lib/fsoc-scout/video-decoder.ts` | Accept phone-resolution sources with recorded source/analysis scaling; preserve actual PTS, sequence, original and rotation |
| `src/lib/fsoc-scout/metrics.ts` | Accepted-target rate and detection-event outage/recovery/total split; compatibility fields preserved; unknown false-target counts stay null |
| `src/backend/worker.ts` | Persist scaling and exact green policy; separate preview preparation timing from core compute |
| `src/components/mission/VideoTrackingWorkspace.tsx` | Core boxes, source/analysis dimensions, split recovery/compute/preview display; corrected stalled paused seeks while keeping one shared decoder |
| `src/components/mission/LiveBackendConsole.tsx` | Correct startup instruction and scaled-video wording |
| `scripts/fsoc-green-p0-check.mjs` (new) | Small/bloom/reflection/blur, four-wall profiling, lower-SNR real target and large-jump recovery regressions |
| `scripts/fsoc-mp4-p0-check.mjs` (new) | 4K downscale/coordinate mapping regression |
| `scripts/fsoc-sih-p0-check.mjs` (new) | Eight deterministic before/after SIH comparisons and report exports |
| `docs/REAL_LASER_DEMO.md` | Current startup/limits/measurement instructions; retains historical milestone evidence |
| `docs/P0_REAL_LASER_CORRECTIONS.md` (new) | This measured correction report |

### Core, bloom and acceptance

Legacy `BeaconDetector`, Kalman implementation, PID, simulation engine/motion/noise models and state definitions were not replaced. Legacy acquisition SNR remains 20 dB. The opt-in green profile defaults to 10 dB acquisition and 8 dB continued acceptance, combined with local contrast >=10 DN and evidence >=0.68. Lower SNR alone cannot qualify a candidate. Kalman innovation rejection remains active after candidate association.

Core geometry is independent of full component geometry: minimum 3 pixels, core maximum 2.5% of frame area, component maximum 40%, core maximum aspect 32, minimum compactness 0.12, peak-core fraction 0.8. Saturated core pixels require surrounding green-component evidence; otherwise the high-green/dominance core is used. Centroid weights use green intensity above local background. Total component area, core area, both boxes, core kind and rejection reasons remain separate diagnostics. Motion blur can pass the configured aspect gate without removing geometry filtering.

The 0–1 evidence score is a heuristic, not calibrated confidence: 0.25×clamped contrast/80 + 0.20×clamped green dominance/100 + 0.15×compactness + 0.15×clamped peak/250 + 0.25×saturated-core indicator. HSV/color, saturation, local contrast and geometry still gate eligibility. Gradient, halo fraction, background mean/std and FOV margin are exposed; gradient and FOV margin are not hard acceptance gates.

All components at or above the configured minimum size are reported, including rejected ones; the previous 128-candidate truncation is gone. Association adds selected-identity continuity, candidate age, soft predicted distance and finite-difference velocity consistency to evidence. Candidate identity matches one-to-one within 12% of image diagonal and source-time gaps <=0.5 s. These are evidence histories, not a second motion estimator. Full-frame alternatives remain eligible outside the prediction gate.

Recovery rule: after at least four estimator rejections and four consecutive wins by one sufficiently strong candidate (quality >= evidence minimum + 0.08), reset the existing estimator/controller and enter its normal acquisition dwell. This permits a sustained large displacement to recover without accepting a single innovation outlier. `recovery_reset` records this event. A 270-pixel jump regression produced one reset and returned to TRACKING. This rule can still recover to a persistent convincing reflection; it is not an identity guarantee.

### White-wall profiling

Previously every bright pixel searched its green neighborhood repeatedly. A green-mask summed-area table now answers neighborhood support in constant work per pixel; dominance rejects neutral pixels before HSV computation. Profiling also exposed per-pixel loop closure allocation, removed by changing component seed iteration. Local background uses component perimeter samples. Core-region work remains candidate-dependent and can be costly for overlapping component bounds.

The following fixed 1920×1080 analytic wall/bloom fixtures compare the actual pre-sprint and final detector on this machine. Each uses 12 calls, two warmups discarded; compute only, no decoder/preview/display. Background DN: 25, 125, 210, 245. These are synthetic regressions, not measured physical wall performance.

| Wall | Before FPS | After FPS | Before/after mean ms | Before/after detection |
|---|---:|---:|---:|---|
| dark | 46.72 | 41.52 | 21.403 / 24.083 | False / True |
| mid-grey | 55.81 | 45.10 | 17.918 / 22.172 | False / True |
| white | 61.48 | 63.25 | 16.265 / 15.810 | False / True |
| bright-white | 5.01 | 38.76 | 199.753 / 25.799 | False / False |

The overexposed bright-white case is faster but **still undetected** because useful color/contrast has been clipped. No claim of recovered optical information is made. Dark/mid-gray compute is somewhat slower because it now processes the previously rejected large bloom and keeps diagnostics.

### Upload/scaling policy

Default upload limit is 1 GiB, adjustable with `FSOC_UPLOAD_MAX_BYTES` (1 MiB–4 GiB); storage budget defaults to 8 GiB via `FSOC_MEDIA_BUDGET_BYTES`. The storage guard reserves one maximum upload and is not a transactional concurrent-upload quota. Errors are explicit. Sources up to 33,177,600 pixels are admitted, then downscaled only if above 4,194,304 analysis pixels using FFmpeg area resampling. Aspect ratio is preserved to integer-pixel rounding. A 3840×2160 fixture analyzes at 2730×1536; scale X/Y are separately recorded. Pixel-center mapping is `source=(analysis+0.5)/scale-0.5`; overlay rendering also accounts for rotation. Source dimensions, analysis dimensions and mapping are in run metadata. Original bytes are retained unscaled.

Existing 600-second, 36,000-frame, 1–120 nominal FPS, monotonic timestamp and <=2-second timestamp-gap limits remain explicit. Arbitrary codecs, HEVC browser support and malformed files are not universally supported. H.264 MP4 is the demo format. Tiny spots can lose evidence when downscaled.

### Corrected recovery semantics

`reacquisitionTimesSec` keeps the original loss-to-restored-TRACKING interval. `recoveryEvents` adds first non-detection, sustained detector return and restored-lock timestamps, with `observed_outage_s`, `recovery_after_detection_s`, and `total_reacquisition_s`. When detections continue during an association-only loss, observed outage is null. When return flickers, the last uninterrupted detection stretch before lock is used. These are **detector appearance proxies, not independently labeled physical visibility**. Unknown full-video false-target rate/count remain null; accepted-target rate means estimator acceptance, not proven identity.

## Real public development footage

Source: existing local `consti/laser-graffiti/public/media/howitworks.mp4` checkout. No third-party code/model was integrated or redistributed. This is DEVELOPMENT material used for debugging/tuning, never a held-out test. 1920×1080, 1300 frames, 43.333333 source seconds; SHA-256 `4a72aca11bc266eb0d0c989e906c640afb3a23dce6e33a3b227a63aacaa57320`.

Before run `feb3d66b-b7e2-4c26-936d-9d7d844abf25`; final run `1fdc6afd-f804-4e73-981b-cb6f11e4d8df`.

| Metric | Before | After |
|---|---:|---:|
| Detection output rate (not recall) | 47.846154% | 41.538462% |
| Estimator-accepted target rate | 20.307692% | 40.923077% |
| Lock retention | 9.384612% | 37.000002% |
| Post-acquisition loss | 89.232131% | 56.431158% |
| Acquisition from clip start | 5.566667 s | 6.533333 s |
| Mean compute latency | 26.457560 ms | 21.532682 ms |
| Maximum compute latency | 122.409333 ms | 200.312833 ms |
| Compute FPS | 37.796381 | 46.441032 |
| Wall throughput incl. decoding/I/O | 28.116142 FPS | 35.311063 FPS |
| Candidate count mean / max | 12.317692 / 128 | 33.243077 / 275 |
| Total reacquisition mean / max | 0.644445 / 2.366666 s | 0.952632 / 3.400000 s |
| Completed reacquisition events | 9 | 19 |
| Mean recovery after detector return | not separately exposed | 0.063158 s |
| Pending loss at end | true | true |
| Full-clip false-target rate/count, centroid RMSE | unavailable | unavailable |

Mean preview preparation is 1.504976 ms/frame after the fix; it excludes network/rendering and is separate from compute latency. Candidate-count comparison is not like-for-like: the final list includes rejected components and no longer truncates. Faster compute does not imply lower worst-case latency. Earlier acquisition was to a wrong reflection in reviewed frames; neither acquisition number proves correct identity across the clip.

At t=7 s, the 59,250-pixel green component now yields a 296-pixel saturated core centered at **(757.304846, 468.586940)** instead of the old selection near **(1153.838882, 622.044503)**. Target local SNR is 16.540347 dB; the reflection has higher SNR (~24.31 dB) but insufficient combined evidence.

Six manually reviewed development frames at 6.5, 7, 12, 20, 34 and 35 s have coarse identity regions, not exact centroid truth. On the five laser-visible reviewed frames: old selection wrong 5/5, corrected selection inside the target region 5/5. Both return no detection on the reviewed absent frame at 12 s. Thus sampled false selections are 5/6 versus 0/6 reviewed frames. This small, deliberately inspected sample cannot establish full-video precision, recall or false-association count. See `manual-identity-review.json` in local evidence for coordinates and acceptance/state at each frame. No real-video RMSE is claimed.

## Synthetic green / MP4 validation

Small target, 71,626-pixel bloom with 97-pixel core, bright white reflection rejection, and elongated target (core aspect 24.67) pass. Lower-SNR real target versus the brighter green reflection passes the manual-ROI regression. Large-displacement estimator rejection/recovery passes.

Final synthetic occlusion run `2fdd1f5d-b163-4304-b513-a4150031dda4`: 270 frames, 640×360, 30 FPS. All 180 visible frames detected and accepted; all 90 absent frames rejected. Acquisition 0.233333 s; observed outage 3.000000 s; return-to-lock recovery 0.233333 s; total interval 3.233333 s. Lock retention 61.481490%; post-acquisition loss 36.882123% (includes intentional outage). Compute 278.597674 FPS, wall 205.973813 FPS, mean/max compute 3.589405/44.104459 ms. Backend real-video RMSE remains null; independent analytic synthetic reference comparison is 0.280382 px. Display states include ACQUIRING, TRACKING, DEGRADED, LOST and REACQUIRING.

4K regression processes all three frames, detects the target and maps analysis centroid back to source x=962.923263 px (fixture source center x=960, tolerance 10 px). Retained original, rotated 90-degree fixture and variable/nonzero PTS regression pass. Rotated run `44b12634-8d1d-4e51-b964-c9ee0b4b5f1a`; VFR run `b9df9c02-295f-42e6-a519-50c09a5aec22`.

## SIH regression

Seed 42, eight source seconds/240 frames each, current HTTP worker versus pre-sprint worker. All existing non-timing acquisition, lock, loss, detection, centroid error, pointing error and reacquisition fields compare exactly equal. JSON/CSV/NDJSON report exports all pass. Timing varies with load; no universal speed claim.

| Scenario | Acquisition s | Centroid RMSE px | Lock % | Post-lock loss % | Reacquisition s | Before/after compute FPS |
|---|---:|---:|---:|---:|---:|---:|
| straight | 2.333333 | 0.079881 | 71.250000 | 0.000000 | — | 450.11 / 417.38 |
| circular | 0.900000 | 0.037956 | 89.166667 | 0.000000 | — | 455.94 / 469.17 |
| figure-8 | 0.433333 | 0.036139 | 95.000000 | 0.000000 | — | 467.69 / 459.10 |
| random | 0.933333 | 0.044034 | 88.750000 | 0.000000 | — | 484.56 / 416.26 |
| Gaussian | 0.433333 | 0.042183 | 95.000000 | 0.000000 | — | 312.58 / 316.27 |
| Poisson | 0.433333 | 0.060144 | 95.000000 | 0.000000 | — | 66.87 / 64.70 |
| salt-pepper | 0.400000 | 0.164189 | 95.416667 | 0.000000 | — | 34.61 / 31.38 |
| reacquisition | 0.433333 | 0.034489 | 82.083333 | 13.596491 | 1.0333333333333297 | 383.44 / 462.46 |

The existing straight-line acquisition is still 2.333333 s, above the displayed <=2 s target. That is preserved behavior, not a new passing performance claim. Poisson and salt/pepper remain substantially more expensive than clean simulation.

## Browser validation

Actual Chrome at `http://127.0.0.1:3000/dashboard`, against the freshly restarted current :4010 service. One HTML video element supplies both canvas views. Visually checked original/overlay/virtual scene and compared DOM frame IDs, source times and scene telemetry attributes against the persisted backend NDJSON.

- Public frame 211 / 7.000000 s: both canvases and scene frame 211; centroid (757.304846,468.586940), normalized target (-0.210258356,0.130672822), gimbal (-0.208802409,0.184175271), exact backend match. Paused values remained unchanged on later inspection.
- A real paused-seek failure was found: the hidden video reached 20.001 s while the rendered views retained frame 471. Added a `seeked` completion path that draws only a completed exact seek to a known source PTS; stale paused compositor callbacks are ignored. No nominal-FPS timestamp is synthesized. Five consecutive seeks after correction (131,261,391,521,651) completed correctly.
- Public frame 651 / 21.666667 s: both canvases/scene match; gimbal (0.054789658,0.250924727), exact backend match. Play advanced both views; Pause reached shared frame 966 / 32.166667 s with backend gimbal (0.234773165,-0.380925751). The scene responds to actual telemetry and holds on pause; scene depth is still illustrative.
- The 4K fixture renders both original canvases at 3840×2160, labels analysis 2730×1536 and shows the overlay on the green target rather than the brighter white distractor. Both panels and scene frame 1 agree.

Browser automation required waiting for observation pagination and asynchronous decode; intermediate checks before those events were not treated as passes. File upload was validated over real multipart HTTP. A complete browser file-chooser-to-submit sequence is not claimed by this sprint.

## Checks and exact commands

Existing scout, backend, edge and restart suites PASS. New green, 4K, SIH and original RGB/occlusion/PTS/orientation suites PASS. Frontend typecheck, backend compilation, direct production build and all touched-file lint PASS. Repository-wide direct ESLint still FAILS: 114 errors/252 warnings including generated/vendored files, with 36 errors/6 warnings in authored src/scripts; touched files have zero errors/warnings. Existing copied npm `.bin` build/lint launcher problems are not repaired here; direct CLIs are used.

Project commands (macOS arm64, Node v26.4.0, FFmpeg 9.0.1):

```sh
node node_modules/typescript/lib/tsc.js -p tsconfig.backend.json
FSOC_RUNS_DIR=/private/tmp/optitrack-p0-20260920/runs npm run demo
FSOC_P0_BASELINE=/private/tmp/optitrack-p0-20260920/baseline/.backend FSOC_REAL_FRAME=/private/tmp/optitrack-ml-forensics/frames/green_t7.0.png node scripts/fsoc-green-p0-check.mjs
FSOC_TEST_URL=http://127.0.0.1:4010 node scripts/fsoc-mp4-p0-check.mjs
FSOC_TEST_URL=http://127.0.0.1:4010 FSOC_P0_BASELINE=/private/tmp/optitrack-p0-20260920/baseline/.backend node scripts/fsoc-sih-p0-check.mjs
FSOC_TEST_URL=http://127.0.0.1:4010 FSOC_DEMO_TEST_DIR=/private/tmp/optitrack-p0-20260920/green-regression node scripts/fsoc-real-laser-check.mjs
node /private/tmp/optitrack-p0-20260920/run-public.mjs
node node_modules/typescript/lib/tsc.js --noEmit --incremental false
node node_modules/next/dist/bin/next build --webpack
node node_modules/eslint/bin/eslint.js . --format json
node node_modules/eslint/bin/eslint.js src/sim/green-laser.ts src/lib/fsoc-scout/video-observation.ts src/lib/fsoc-scout/video-decoder.ts src/lib/fsoc-scout/video-tracker.ts src/lib/fsoc-scout/metrics.ts src/backend/schema.ts src/backend/worker.ts src/backend/server.ts src/components/mission/VideoTrackingWorkspace.tsx src/components/mission/LiveBackendConsole.tsx scripts/fsoc-demo.mjs scripts/fsoc-demo-smoke.mjs scripts/fsoc-green-p0-check.mjs scripts/fsoc-mp4-p0-check.mjs scripts/fsoc-sih-p0-check.mjs
curl -fsS http://127.0.0.1:4010/health
```

Existing report-generating suites ran from `/private/tmp/optitrack-p0-20260920/validation`:

```sh
node scripts/fsoc-scout-check.mjs
FSOC_TEST_URL=http://127.0.0.1:4010 node scripts/fsoc-backend-check.mjs
FSOC_TEST_URL=http://127.0.0.1:4010 node scripts/fsoc-backend-edge-check.mjs
node scripts/fsoc-backend-restart-check.mjs
```

Evidence root `/private/tmp/optitrack-p0-20260920`: `green-p0.json`, `sih-p0.json`, `mp4-p0.json`, `public-result.json`, `manual-identity-review.json`, `green-regression/regression-results.json`; raw run records/NDJSON/media in `runs/`; individual SIH reports; CPU profile; startup/build/typecheck/lint and suite logs. Temporary files can disappear; this document preserves essential measured values, but archive run artifacts explicitly before an external evaluation. No public footage is copied into the project documentation.

## Remaining failures and next acceptance gate

1. Public real-video tracking still fails robust-demo acceptance: 37% retention, 56.43% post-lock loss, pending loss at end. Reviewed target corrections are encouraging but not full identity validation.
2. Heuristic core extraction can merge separate bright regions inside one component bounding box. Persistent green reflections and multiple similar cores remain ambiguous. Nearest-neighbor evidence continuity and recovery are not learned identity recognition.
3. Overexposure can remove all useful green/contrast evidence. Bright-white regression still misses. Strong motion blur, fast displacement, edge clipping, camera motion and downscaling can reduce performance. Maximum sustainable speed is not established.
4. Full candidate diagnostics increase payload and association cost; severely cluttered frames may be slower. The local storage guard is conservative, not concurrency-transactional.
5. Recovery measurements use detector events; physical disappearance/reappearance and full-video false associations require annotations. No own held-out phone recording or independent real centroid ground truth is available yet.
6. Scene coordinates and legacy controller FOV are uncalibrated assumptions, not measured angular precision. No physical movement is demonstrated.
7. Repository-wide lint debt and absent Git metadata remain. No new commit was made.

Next: record our own safe matte-wall H.264 phone clip using `REAL_LASER_DEMO.md`, preserve its original, annotate laser visibility/identity, then rerun the same backend and inspect acquisition, disappearance, recovery and fast passes in synchronized playback. Use only a safe low-power visible laser; never aim at people/eyes, vehicles, aircraft, reflective hazards or directly into a camera lens. Stop this milestone here: no ML or webcam expansion until that controlled recording passes.

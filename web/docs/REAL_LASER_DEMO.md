# First real-world laser milestone

**Current P0 correction report:** [P0_REAL_LASER_CORRECTIONS.md](P0_REAL_LASER_CORRECTIONS.md). Its measurements/policy supersede the historical validation section below. Use `npm run demo` for fresh-process startup. The system is ready for our own controlled recordings, but public real-footage tracking still fails robust-demo acceptance.

Implemented and checked on 2026-09-19. **Software milestone implemented; controlled real-camera acceptance remains pending.** No ML, public detector/model integration, webcam, or servo support was added. Do not describe this release as hardware validated or robust across arbitrary backgrounds.

The supplied directory has no Git metadata. Branch, commit and a Git diff cannot be established. Nothing was committed, discarded, or initialized. The pre-change source backup is `/private/tmp/optitrack-real-laser-milestone/before.tar.gz`; previous baseline evidence remains in `docs/ML_BASELINE.md`. Existing scout fixtures/reports match the pre-change hash manifest. Validation used separate run storage, preserving existing `runs/` reports and existing services on ports 4010/3017.

## What works in this milestone

```text
Retained original MP4 ────────────────────────> one browser video decoder
        │                                       ├─ original canvas
        │                                       └─ tracked canvas + matched observations
        v
FFprobe source PTS / sequence / orientation
        v
FFmpeg native frames: gray (legacy) or RGB24 (green profile)
        v
Legacy BeaconDetector OR opt-in GreenLaserProfile
        v
Existing VideoTracker → centroid → BeaconEstimator/Kalman
        v
Existing tracking state semantics → deterministic PID → advisory gimbal
        v
Per-frame persisted observations / SSE / reports
        └─ source-frame-matched telemetry → existing Three.js scene
```

The original upload is retained byte-for-byte with its SHA-256. RGB frames are streamed through memory; no enormous uncompressed recording is stored. The original also preserves its encoded color and orientation metadata. Legacy grayscale decoding remains the default and uses the existing FFmpeg grayscale conversion. Simulation, estimator, PID and detector reference implementations were preserved.

There is exactly one HTML video player. Both visible canvases copy the same decoded image in one `requestVideoFrameCallback`; overlays and the gimbal use the observation for that frame's actual presentation timestamp. Processing progress and playback position are separate. Playback pauses if the exact observation is unavailable, and no old overlay is substituted. Playback resumes with the Play button once observations arrive. This does not promise that a slow browser displays every source frame; backend analysis processes every decoded source frame.

FFprobe timestamps are retained as `source_timestamp_s`; `t` is elapsed source time relative to the first source timestamp. They are not generated from wall time or `frame / nominal_fps`. The existing terminal-frame duration fallback remains packet duration, otherwise nominal frame duration; it does not replace source PTS. Missing/non-monotonic PTS and gaps over two seconds are rejected. Right-angle rotation metadata is applied to overlays while browser decoding displays the original orientation. Arbitrary display-matrix reflection/shear is retained but not supported by the overlay transform.

## Record the judge demonstration

Use only a safe, low-power visible green laser on a safe **matte** wall. Never aim toward people, eyes, vehicles, aircraft, reflective hazards, or directly into a camera lens. Record the diffuse spot on the wall, not the laser aperture. Turn the laser off to create disappearance; do not put a hand or reflective object in the beam. Stop if a safe setup cannot be maintained.

1. Secure the phone so the camera stays still. Start with a plain white or colored matte wall under ordinary room lighting. Remove shiny objects from the scene.
2. Record **H.264 MP4, 1080p, 30 FPS**, preferably landscape. Disable HDR if it makes color unstable; avoid digital zoom and autofocus hunting. Keep the target visibly green rather than entirely clipped white. Where available, lock focus/exposure after the spot is visible.
3. Record a continuous 25–40 second clip: hold still for three seconds; move slowly left/right and up/down; change direction; make several faster passes; return to slow movement; turn the laser off for about three seconds; restore it on the wall and move again. Finish with several seconds of visible target. Keep the beam safely on the matte surface throughout.
4. Preserve the untouched original. Record camera/model, resolution, FPS, target type, lighting, background, recording ID and the intended disappearance interval. Do not call unannotated footage ground truth.
5. Transfer the original MP4 locally. Do not use a messaging service that recompresses it. If the phone records an unsupported HEVC/MOV variant, keep that original separately and export a browser-compatible H.264 MP4 for this milestone; label the export.

The current default upload limit is 1 GiB. Sources up to 33,177,600 pixels are accepted and downscaled, preserving aspect ratio to pixel rounding, to at most 4,194,304 analysis pixels. Original media and source/analysis mapping are retained. Limits remain 600 seconds, 36,000 timestamped frames and 1–120 nominal FPS. Use H.264 1080p for the first demonstration; 4K is supported through explicit analysis downscaling.

## Launch and demonstrate

Requirements: existing installed project dependencies, Node, FFmpeg and FFprobe. Normal npm build/lint launchers in the supplied dependency tree are broken; the direct commands below bypass those launchers without reinstalling dependencies.

From the project directory:

```sh
npm run demo
```

This supervisor stops stale OptiTrack listeners belonging to this checkout, recompiles, verifies the fresh backend over HTTP, and starts the frontend with the matching API base. It refuses to stop unrelated processes. Keep the foreground command running; Ctrl-C stops both services. Default backend is :4010 and frontend is :3000. Open `http://127.0.0.1:3000/dashboard`. The page opens in **MODE: Video** — the judge-facing workspace. **Simulation** switches to the synthetic scenario configuration, **Browser simulation** to the offline in-tab engine. In Video mode:

1. In External Video, choose **Green laser (RGB evidence)**, select the phone MP4, then **Upload & analyze**. Legacy grayscale reference remains available for comparison.
2. Select **Real time** execution before upload to watch processing metrics progress at the source cadence; Maximum throughput finishes as quickly as the backend can process. This setting controls processing, not video playback. The existing simulation FOV/rate controls are assumptions used by the advisory controller, not camera calibration.
3. Inspect processed frame count/progress and live backend performance while the job runs. Press Play in the video workspace to view the processed portion, or wait until completion for uninterrupted playback.
4. Show the left untouched video, center tracked video, and right virtual gimbal. Green circles mark measured centroids, cyan circles mark pre-update predictions, boxes mark candidates, and the trail uses prior measured centroids. The two videos cannot drift because they are copies of one decoded frame.
5. Pause and scrub. Both canvases, graphs, frame number and 3D telemetry must change together. The source label is **VIDEO → BACKEND → VIRTUAL GIMBAL**. In this mode the scene does not run an independent orbit simulation. Its camera/beam direction comes from the existing bounded advisory controller; scene depth/scale are illustrative.
6. At disappearance, show `TRACKING → DEGRADED → LOST`; after restoration show `REACQUIRING → TRACKING` if the detector and estimator recover. Do not conceal a failure to recover. The overlay uses LOST for the existing post-lock SCANNING state and REACQUIRING for post-lock ACQUIRING; raw state remains visible and unchanged in reports.
7. Read the last reacquisition time and export JSON/CSV/NDJSON from Run Lifecycle. Compare the backend loss/lock event timestamps with the original footage. Report absence duration separately from time between visible return and restored lock.
8. Repeat for faster passes and a second wall/background. Report observed failures, glare/distractors, blur and edge losses. No maximum sustainable speed has been established by this milestone.

## Measurement definitions

| Field | Meaning / limitation |
|---|---|
| Centroid | Selected candidate's actual analysis-pixel core-weighted centroid; null without detection |
| Prediction | Pre-update Kalman estimate projected into analysis image pixels; null before initialization |
| Velocity X/Y | Kalman angular-rate state mapped through the existing assumed camera projection into estimated px/s; not independent motion ground truth |
| Innovation X/Y | Measured centroid minus pre-update predicted centroid, in analysis pixels; normalized innovation also available in observations |
| Boresight X/Y | Centroid minus image center; analysis X right, Y down. It is a pointing offset, not centroid accuracy |
| Processing latency / compute FPS | RGB-to-gray conversion when used, optional preprocessing, detection, estimation and control; FPS is reciprocal frame compute time. Excludes decoding, network and browser rendering |
| Wall throughput | Existing backend frame count / run wall duration, including decode and I/O; excludes upload and browser playback |
| Acquisition / reacquisition | Existing source-time lock metrics. Reacquisition starts when a previously locked track loses lock and ends on restored TRACKING, so it includes target absence |
| Evidence score | Heuristic 0–1, not a probability or measured accuracy: 0.25×clamped contrast/80 + 0.20×clamped dominance/100 + 0.15×compactness + 0.15×clamped peak/250 + 0.25×saturated-core indicator |
| Angular quantities | Unavailable as measured degrees without calibration. Existing wire-level angular/controller fields remain for compatibility and use assumed FOV |
| RMSE | Real video centroid/truth-pointing RMSE stays null without independent same-frame labels; boresight offset is not substituted for it |

The green profile combines HSV, green-channel dominance, saturation, local background contrast, gradient, component size/aspect/compactness, colored halo support, and a soft predicted-position preference. Clipped white cores are considered only beside green evidence. It searches the frame rather than selecting the brightest pixel or requiring a black background. Default HSV hue is 75–165 degrees, saturation ≥0.18, dominance ≥18 DN, local contrast ≥10 DN. These are configurable through the video API's `green` object. Candidate continuity, age, soft predicted distance and velocity consistency are associated before the existing Kalman acceptance check. See the P0 report for green-only acquisition thresholds and explicit large-displacement recovery. No second estimator was introduced.

## Historical first-milestone validation and measured results

These are the original pre-P0 measurements, retained for comparison. See the P0 report for current results; thresholds were subsequently tuned using the public clip as development evidence.

Validation used macOS arm64, Node v26.4.0 for the final shell commands, FFmpeg 9.0.1, installed project dependencies, and isolated run storage. Timing is machine/load dependent. Engine fingerprint for the final runs: `fsoc-e181c2c44c503910`.

| Check | Actual result |
|---|---|
| Existing scout assertions | PASS, including legacy native video and deterministic checks |
| Existing backend assertions / seven benchmark scenarios | PASS |
| Existing backend edge assertions | PASS: native 2000×2000 frames, stop handling, noisy simulation |
| Existing restart assertions | PASS: graceful shutdown, restored STOPPED state, interrupted-run recovery |
| TypeScript frontend + backend compilation | PASS |
| Production build through direct Next CLI | PASS; compiled in 8.9 s, all listed routes generated |
| `npm run build` | FAIL: existing `.bin/next` cannot resolve `../server/require-hook` |
| `npm run lint` | FAIL: existing `.bin/eslint` cannot resolve `../package.json` |
| Direct repository-wide ESLint | FAIL: 113 errors / 252 warnings including generated/vendored files; authored files 36 errors / 6 warnings. Existing authored baseline had 39 errors; three ref-use violations were corrected in the touched scene wrapper |
| Direct lint of every changed source/test file | PASS |
| New green/RGB/occlusion regression | PASS, synthetic evidence only |
| Retained media | Exact uploaded SHA-256/bytes; byte-range 206 and invalid-range 416 assertions pass |
| Orientation / variable timestamps | 90° rotation and nonzero source PTS with a 0.5 s gap pass backend checks; browser overlay registration visually verified on portrait fixture |
| Browser synchronization | One HTML video. On VFR fixture, both canvases and scene matched frame 13, source PTS 5.400000 s; pause remained on frame 13 across subsequent checks. Last-frame seek matched frame 270 / PTS 14.466667 s. Original and tracked overlays visually checked |
| Controlled recorded wall occlusion acceptance | **NOT VALIDATED: the requested user phone recording has not been supplied** |

### Synthetic green wall fixture — regression, not physical proof

Run `b5c7fd4a-6054-478a-9091-c125ef0b638e`: 640×360, 30 FPS, 270 frames / 9 seconds. Textured gray wall, a brighter white distractor, green moving spot, and known absence from 2.5 to 5.5 seconds. All 180 visible frames were detected; none of the 90 absent frames were detected. The green target was selected despite the brighter white distractor.

| Metric | Measured |
|---|---:|
| Acquisition | 0.233333 s |
| Loss-to-restored-lock reacquisition | 3.233333 s |
| Visible return to restored lock | 0.233333 s |
| Lock retention, including acquisition and intentional absence | 61.481490% |
| Post-acquisition loss | 36.882123% |
| Detection rate across all frames | 66.666667% |
| Mean / maximum compute latency | 2.597463 / 31.136000 ms |
| Compute throughput | 384.990983 FPS |
| Wall throughput | 249.334627 FPS |
| Backend centroid RMSE | null; no truth supplied to video tracker |

The test's separate known-render-coordinate comparison measured 0.110349 px RMSE. This is **synthetic-only**, not an RMSE claim for phone footage. The fixture seed is not applicable: its trajectory/background are deterministic analytic functions with no random draw.

Related runs: rotated `1b12ee5d-3617-4b7c-88af-e04aaa52cfa0`; VFR/nonzero PTS `d95867e1-ebdb-4c93-adfb-0a6ca75cba86`.

### Public actual-camera stress clip — does not pass demo acceptance

For an actual-pixel stress check, the existing review checkout contained `public/media/howitworks.mp4` from [consti/laser-graffiti](https://github.com/consti/laser-graffiti/tree/cc2de5c796e85). This clip contains a real scene with a green laser, projected graphics, green foliage and camera motion. It is not the requested controlled wall/occlusion protocol; there are no independent centroid labels. No public detector/model was integrated, and this clip was not added to the project.

Final run `feb3d66b-b7e2-4c26-936d-9d7d844abf25`: 1920×1080, 1,300 frames / 43.333333 source seconds. Media SHA-256 `4a72aca11bc266eb0d0c989e906c640afb3a23dce6e33a3b227a63aacaa57320`.

| Metric | Measured |
|---|---:|
| Backend acquisition from clip start | 5.566667 s |
| Backend lock retention | 9.384612% |
| Backend post-acquisition loss | 89.232131% |
| Detection rate | 47.846154% |
| Backend reacquisition events | 9; mean 0.644445 s, maximum 2.366666 s |
| Loss pending at end | true |
| Mean / maximum compute latency | 26.457560 / 122.409333 ms |
| Compute / wall throughput | 37.796381 / 28.116142 FPS |
| Centroid / truth-pointing RMSE | null / null |

These reacquisition numbers measure **backend state transitions**, not verified correct-laser reacquisition: visual inspection exposed distracting green regions and frequent losses. They cannot serve as a successful occlusion demonstration, precision/recall result, or evidence of universal performance. No thresholds were tuned to make this clip pass.

## Exact validation commands and evidence

Unless noted, validation ran from `/private/tmp/optitrack-real-laser-milestone/repo`, a source copy sharing the installed dependencies. Build/typecheck and final touched-file lint also ran from the actual project. The backend on port 14010 used the isolated compiled source and isolated run directory.

```sh
node node_modules/typescript/lib/tsc.js -p tsconfig.backend.json
node scripts/fsoc-scout-check.mjs
FSOC_TEST_URL=http://127.0.0.1:14010 node scripts/fsoc-backend-check.mjs
FSOC_TEST_URL=http://127.0.0.1:14010 node scripts/fsoc-backend-edge-check.mjs
node scripts/fsoc-backend-restart-check.mjs
node scripts/fsoc-real-laser-check.mjs
node node_modules/typescript/lib/tsc.js --noEmit --incremental false
npm run lint
npm run build
node node_modules/eslint/bin/eslint.js . --format json
node node_modules/next/dist/bin/next build --webpack
node node_modules/eslint/bin/eslint.js src/sim/green-laser.ts src/lib/fsoc-scout/video-observation.ts src/lib/fsoc-scout/video-decoder.ts src/lib/fsoc-scout/video-tracker.ts src/backend/schema.ts src/backend/types.ts src/backend/worker.ts src/backend/manager.ts src/backend/server.ts src/components/mission/LiveBackendConsole.tsx src/components/mission/VideoTrackingWorkspace.tsx src/components/three/CodexSceneMount.tsx src/components/three/codex/optitrackScene.js scripts/fsoc-real-laser-check.mjs
curl -fsS -X POST -F 'config={"mode":"video","realtime":false,"target_profile":"green_laser"}' -F 'file=@/private/tmp/optitrack-real-world-review-20260919/laser-graffiti/public/media/howitworks.mp4' http://127.0.0.1:14010/api/video/analyze -o /private/tmp/optitrack-real-laser-milestone/public-real-final-run.json
curl -fsS http://127.0.0.1:14010/api/runs/feb3d66b-b7e2-4c26-936d-9d7d844abf25 -o /private/tmp/optitrack-real-laser-milestone/evidence/public-real-final-results.json
```

The new regression script's default backend is 14010; `FSOC_TEST_URL` overrides it. It generates its explicitly labeled synthetic MP4s with FFmpeg and prints its measured JSON. Its default evidence path can be overridden with `FSOC_DEMO_TEST_DIR`. Existing assertions were not weakened or rewritten to pass.

Logs and data: `/private/tmp/optitrack-real-laser-milestone/` contains `backend-check.log`, `edge-check.log`, `restart-check.log`, `green-check.log`, `eslint.json`, `npm-build.log`, `npm-lint.log`, `final-build.log`; `evidence/regression-results.json`, `evidence/truth.json`, `evidence/public-real-final-results.json`; and original run JSON/CSV/NDJSON/MP4 files in `runs/`. These local files are temporary evidence, not a versioned release archive.

Browser validation used Chrome at `http://127.0.0.1:3000/dashboard`: selected the completed fixture runs in Run history, inspected the one-video DOM and canvas/scene frame identifiers, exercised Play/Pause/First frame/end seek, and visually checked portrait overlays and the scene. The multipart API upload path was exercised repeatedly. A separate attempt to exercise the browser file chooser stalled in browser automation; the complete chooser-to-submit UI sequence is not recorded as a passing automated check.

## Changed interfaces and files

`POST /api/video/analyze` accepts additive `target_profile: "legacy" | "green_laser"` (default legacy) and configurable `green` thresholds. Existing run, SSE, preview, benchmark, report and lifecycle APIs remain.

- `GET /api/runs/:id/media`: retained original with range requests; historical runs without retained media return 404.
- `GET /api/runs/:id/observations?after=0&limit=600`: durable source-sequenced observations, including while running; does not depend on the last-600-frame live history.
- Telemetry adds `video`: candidates, selected ID, evidence semantics, prediction, velocity, innovation, signed boresight, display state, last reacquisition, PTS, compute FPS and uncalibrated virtual coordinates. Existing fields remain.
- Retained originals survive restart. Existing run deletion also deletes that run's retained original. There is no automatic purge. A conservative storage guard now defaults to 8 GiB (`FSOC_MEDIA_BUDGET_BYTES`) and reserves one maximum upload before admission; it is not a transactional multi-upload quota.

| Files | Change |
|---|---|
| `src/lib/fsoc-scout/video-decoder.ts` | Native RGB alternative, original PTS/orientation metadata; preserved grayscale entry point |
| `src/sim/green-laser.ts` | New opt-in color evidence profile |
| `src/lib/fsoc-scout/video-tracker.ts`, `video-observation.ts` | Profile adapter and per-frame diagnostic schema; existing tracking/control path |
| `src/backend/schema.ts`, `types.ts`, `worker.ts` | Profile configuration, RGB handling, source and frame telemetry |
| `src/backend/manager.ts`, `server.ts` | Original retention/hash, media range serving, durable observations |
| `src/components/mission/LiveBackendConsole.tsx`, `VideoTrackingWorkspace.tsx` | Profile selector, synchronized canvases, playback/processing distinction, pixel graphs |
| `src/components/three/CodexSceneMount.tsx`, `codex/optitrackScene.js` | Explicit telemetry mode, preserved normal simulation mode |
| `scripts/fsoc-real-laser-check.mjs` | RGB/occlusion/PTS/orientation/media regression |

## Remaining acceptance gate

Supply the controlled real green-laser wall recording, run the above demonstration, annotate actual disappearance/return intervals, and inspect target identity through loss/reacquisition. Capture the run ID, original hash, observations and reports. If glare, a clipped spot, green distractors, blur or high-speed innovation rejection prevents reliable tracking, record that failure and resolve it within this milestone before claiming a validated release. RGB processing and retained-video synchronization are implemented; physical optical performance is not established by synthetic success.

No live camera, ML training/inference, model registry, servo interface, detector replacement, Kalman/PID redesign, or broader frontend redesign should proceed as part of this milestone.

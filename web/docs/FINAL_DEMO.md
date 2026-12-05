# Reproducible final demonstration

The checked-in `configs/final-demo.json` specifies the demonstration settings. It is a repeatable scenario, not a claim that all SIH thresholds pass. Performance results and limitations belong in the sprint evidence reports.

## Start the current checkout

From the project root, using the existing installed dependencies:

```sh
node scripts/fsoc-final-demo.mjs start
```

This reuses `scripts/fsoc-demo.mjs`: it identifies same-checkout listeners on the demo ports, stops them gracefully, compiles the backend, starts and HTTP-smoke-tests the exact child PID/startup token, builds the frontend with the matching API base, and starts the production frontend. It refuses a conflicting listener belonging to another checkout. Use Ctrl-C to stop this supervisor's children. Do not run it while another agent needs the current demo services.

- Mission / canonical Earth: `http://127.0.0.1:3017/`
- Tracking dashboard: `http://127.0.0.1:3017/dashboard`
- Backend health: `http://127.0.0.1:4010/health`
- API contract: `http://127.0.0.1:4010/api/openapi.json`
- Demo reports/media: `runs/final-demo/`, or an explicit `FSOC_RUNS_DIR`.
- Decoder: FFmpeg automatic threading, analysis cap 2,073,600 pixels (4K 16:9 becomes 1920×1080). Source/analysis dimensions and pixel-center mapping are retained per run.
- ML: OFF in the deterministic demonstration, ACTIVE disabled by the startup environment.

## Validate and run the recorded settings

```sh
npm run backend:build
node scripts/fsoc-final-demo.mjs check
node scripts/fsoc-final-demo.mjs simulation
node scripts/fsoc-final-demo.mjs video "$HOME/Downloads/videos/20260920_064259.mp4"
```

The video command accepts the named original TRAIN recording (`real_0006`) only; it does not select sealed recordings. The existing dataset symlink points to an independently derived 1080p30 copy and is not interchangeable with the original 4K input for timing comparisons. The backend records the uploaded file hash. A different machine must supply the same original file explicitly; application logic contains no developer-home path.

Each command prints a run ID and state URL. Select that run in dashboard history. The video configuration uses 1.2×0.67 **uncalibrated estimator angular assumptions**. These are not a measured camera FOV and do not justify physical angular precision.

Simulation is seed 42, figure-8, 20 source seconds, 30 Hz, 640×480, 4°×3°, independent 5°/s pan/tilt limits, square 10×10 beacon initially centered, clear atmosphere, no additional noise/jitter/turbulence/glint, and zero-amplitude linear platform motion. This explicit centered start differs from the trajectory's normal start and must be disclosed when comparing acquisition results. Noise is additional to the engine's intrinsic sensor noise.

## Judge sequence

1. Open Mission and verify the canonical Earth, night lights, clouds, Sun/bloom, LLCD, Survey Relay, Artemis, DSN link, asteroid and orbits.
2. Open dashboard Simulation Mode and select the printed simulation run. Show actual pixels, telemetry and reports.
3. Select the printed video run. Show Original and Tracked views, candidate boxes, centroid/reticle, prediction, frame number and state.
4. Pause, seek and resume: both canvases share the same media element; the displayed observations and virtual-gimbal direction follow the selected source frame.
5. Explain processing progress versus playback position, compute FPS versus wall throughput, and image-center offset versus independently labelled centroid error.
6. Show loss and recovery honestly. A detector-selected reappearance is a proxy, not independent physical visibility ground truth. Recorded MP4 never physically steers a camera.

The canonical Earth uses `optitrackScene.js` plus `world/*`; Video Mode intentionally uses `telemetryScene.js` through the explicit `telemetryMode` prop. The latter is a backend-driven virtual pointing representation, not the canonical mission render. Moon remains a separate experiment unless a later verified integration report says otherwise.

Use a low-power visible laser on a safe matte surface. Never direct it at people, eyes, vehicles, aircraft, reflective hazards, or directly into a camera lens.

## Rollback and data

`OPTITRACK-PRE-SPRINT` is the initial source/asset checkpoint. Generated outputs, dependencies, caches, candidate NDJSON tables, and sealed recordings/annotations are intentionally not tracked. TRAIN/VALIDATION media links still require their local source recordings. Preserve datasets independently; a Git checkout alone is not a complete recording backup. Do not use real_0009, real_0010 or real_0011 for new tuning or training.

# Finalization sprint handoff — 2026-09-20

## Open the demonstration

- **Tracking dashboard: http://127.0.0.1:3017/dashboard**
- **3D Earth mission view: http://127.0.0.1:3017/**
- Backend API only: http://127.0.0.1:4010/health (4010 is not a dashboard).
- Restart from the project root: `node scripts/fsoc-final-demo.mjs start`.
- Reproduce configured simulation: `node scripts/fsoc-final-demo.mjs simulation`.
- In Run history select `20260920_064259.mp4 · COMPLETED · cb65c41a` for the completed TRAIN video demonstration. Full ID: `cb65c41a-730a-4c1f-9839-2dbd8cc59fb2`.

## Recovery closure

The recovery changes expose the decoder's actual configured analysis pixel cap through `/api/config`, correct Source versus Analysis dimensions in Run Lifecycle, and repair two obsolete native-resolution test assumptions. Tests still require all three large-video frames, 100% detection and source-coordinate centroid error below 0.3 px. Tracker/detector/estimator/control/metric behavior is unchanged.

Fresh verification:

- Scout suite PASS with the default 2,073,600 cap and explicit 4,194,304 native-compatible cap.
- Backend edge suite PASS at the default cap: 2000x2000 retained source, 1440x1440 analysis, source-coordinate mapping checked; stop/report and noisy-simulation checks also passed.
- Backend TypeScript build and exact-process startup API smoke PASS.
- Frontend production compilation, TypeScript and HTTP startup PASS.
- Chrome inspection of the rebuilt Mission route confirmed Earth day/night texture, city lights, clouds, Sun glow, optical link, orbits and labelled spacecraft/asteroid.
- Chrome dashboard selected the completed 946-frame TRAIN run; source/analysis dimensions, original/tracked panels, candidate overlay, telemetry and virtual gimbal were visible. Seek to frame 300, play to later frames and pause succeeded; the displayed playback frame and state advanced together.
- Seven other requested suites previously passed during the sprint. They were not all rerun after this metadata/test-only recovery patch. See SPRINT_TESTS_ML.md for exact earlier revisions and limitations.

Logs: `/private/tmp/optitrack-finalization/root/recovery-startup.log` and `/private/tmp/optitrack-finalization/tests/recovery-{scout,scout-native,edge}.log`. Full edge evidence: `recovery-edge-validation.json`. Current runtime fingerprint at startup: `fsoc-5b5735b874e78755`.

## Measured results and outstanding work

Full paired TRAIN benchmark: worker wall FPS 10.18 to 18.49 with identical non-timing tracking output. The completed integrated demo run measured 26.26 compute FPS / 19.28 wall FPS, 95.35% detection, 56.03% lock retention, 43.56% post-acquisition loss, 0.233 s acquisition and 0.615 s mean reacquisition. It predates the metadata-only recovery patch. These results do not meet 20 wall FPS or less than 5% real-video loss.

Simulation loss diagnosis and nine scenarios are complete; intentional occlusion explains the reported 29.6%. Straight acquisition remains 2.333 s; forced-outage total reacquisition exceeds 1 s. The 18/18 PS feature checks do not establish all numerical requirements.

ML runtime arithmetic/SHADOW checks pass, but held-out feature/distribution compatibility and calibration/threshold validation remain unresolved; ACTIVE stays disabled. No retraining or sealed-data evaluation occurred during recovery.

Live Mac capture, a validated white/flashlight profile and Moon integration remain deferred. MP4 FrameSource groundwork and P2 design notes are committed; these are not working hardware capabilities. Repository-wide lint remains unresolved (prior run: 121 errors, 252 warnings).

`OPTITRACK-PRE-SPRINT` preserves the initial checkpoint. Canonical Earth scene/assets were not changed. Existing auxiliary services/worktrees were left intact. Generated media and reports are not a complete Git backup.

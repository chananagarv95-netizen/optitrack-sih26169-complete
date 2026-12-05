# SIH26169 compliance matrix - Phase 0 forensic audit

Baseline **f310d486172fdcbfe99a817a3b0b39301a8abc31**, branch **feature/red-light-demo**. Evidence: [ps26169-20260924T192532Z-f310d486](audit/ps26169-20260924T192532Z-f310d486/baseline.json). Source was clean before audit. No application implementation changed.

Authority: local official three-page Problem Statement PDF (`Downloads/26169.pdf`); its duplicate `SIH26169-additional.pdf` has the same SHA-256. Extracted text: [official.txt](audit/ps26169-20260924T192532Z-f310d486/official.txt). PDF pages were visually inspected. The source labels page2 disturbance rows 2-5; this audit normalizes them to PS-22..25. The source also requires a standalone executable, technical report, and user manual. Optional multi-target/colour/extra trajectories are not mandatory gaps.

PASS means the scoped capability has source and runtime evidence; it is not a universal performance certification. PARTIAL means implemented with a specific gap or insufficient full-envelope proof. FAIL means an absent or materially nonconforming capability. NOT VERIFIED means sufficient evidence was not located. Performance observations below are scenario-specific and cannot promote global performance to PASS. No GUI was interactively exercised in this audit; UI wiring is source-traced, API/worker/engine/report behavior is executed.

All 47 rows: **PASS: 15**, **PARTIAL: 27**, **FAIL: 4**, **NOT VERIFIED: 1**. The original25 parameter rows: PASS=6, PARTIAL=18, FAIL=1, NOT VERIFIED=0.

[Machine-readable matrix](PS26169_COMPLIANCE_MATRIX.json) contains exactly the same fields and statuses. Runtime/test references resolve beneath the evidence directory unless a script path is given.

| ID | Group | Requirement | Status |
|---|---|---|---|
| [PS-01](#ps-01) | Camera | Virtual screen minimum 2000 x 2000 pixels | **FAIL** |
| [PS-02](#ps-02) | Camera | Monochrome focal-plane array; colour optional | **PASS** |
| [PS-03](#ps-03) | Camera | 640 x 480 camera resolution (user-defined optional) | **PASS** |
| [PS-04](#ps-04) | Camera | FOV user-defined, default 4 x 3 degrees | **PASS** |
| [PS-05](#ps-05) | Camera | Camera update >=30 Hz | **PARTIAL** |
| [PS-06](#ps-06) | Camera | Initial camera at centre of screen | **PARTIAL** |
| [PS-07](#ps-07) | Target | Beacon spot | **PASS** |
| [PS-08](#ps-08) | Target | One target mandatory; multiple optional | **PASS** |
| [PS-09](#ps-09) | Target | Configurable shape; default square | **PARTIAL** |
| [PS-10](#ps-10) | Target | 5-20 x 5-20 px, default10x10 | **PARTIAL** |
| [PS-11](#ps-11) | Target | Configurable initial location; default random | **PARTIAL** |
| [PS-12](#ps-12) | Motion | Straight line, circular, figure8, random selectable | **PARTIAL** |
| [PS-13](#ps-13) | Control | Max pan speed selectable5..10 deg/s, default5 | **PARTIAL** |
| [PS-14](#ps-14) | Control | Max tilt speed selectable5..10 deg/s, default5 | **PARTIAL** |
| [PS-15](#ps-15) | Control | Update interval >=20 Hz | **PARTIAL** |
| [PS-16](#ps-16) | Performance | Acquisition <=2 sec | **PARTIAL** |
| [PS-17](#ps-17) | Performance | Tracking error <=10 px | **PARTIAL** |
| [PS-18](#ps-18) | Performance | Target loss <5% | **PARTIAL** |
| [PS-19](#ps-19) | Performance | Reacquisition <=1 sec | **PARTIAL** |
| [PS-20](#ps-20) | Performance | Processing >=20 FPS | **PARTIAL** |
| [PS-21](#ps-21) | Disturbances | Salt & pepper (~10%), Gaussian, Poisson; one or more | **PASS** |
| [PS-22](#ps-22) | Disturbances | Noise stddev max20 pixels, user-defined | **PARTIAL** |
| [PS-23](#ps-23) | Disturbances | Camera jitter +/-20 px/frame max, user-defined | **PARTIAL** |
| [PS-24](#ps-24) | Disturbances | Clear/haze/fog/rain/low light; user-defined brightness/contrast reduction | **PARTIAL** |
| [PS-25](#ps-25) | Disturbances | Platform +/-20 px/frame; linear default/mandatory, others optional | **PARTIAL** |
| [FN-01](#fn-01) | System functions | Configurable virtual environment | **PARTIAL** |
| [FN-02](#fn-02) | System functions | One or more moving targets | **PASS** |
| [FN-03](#fn-03) | System functions | Movable virtual camera | **PASS** |
| [FN-04](#fn-04) | System functions | Automatic beacon detection | **PASS** |
| [FN-05](#fn-05) | System functions | Continuous computer-vision tracking | **PASS** |
| [FN-06](#fn-06) | System functions | Virtual camera control/repositioning | **PASS** |
| [FN-07](#fn-07) | System functions | Disturbance generation | **PASS** |
| [FN-08](#fn-08) | System functions | Real-time tracking statistics | **PARTIAL** |
| [B2-01](#b2-01) | Benchmark-2 | Evaluator MP4 input around30FPS | **PASS** |
| [B2-02](#b2-02) | Benchmark-2 | Bypass PTZ/virtual-camera source | **PASS** |
| [B2-03](#b2-03) | Benchmark-2 | Centroiding error and RMSE against evaluator references | **PARTIAL** |
| [B2-04](#b2-04) | Benchmark-2 | Acquisition/reacquisition/lock retention/FPS evidence | **PARTIAL** |
| [B2-05](#b2-05) | Benchmark-2 | Full-screen MP4 coordinates retained for comparison | **PARTIAL** |
| [DEL-01](#del-01) | Deliverables | Standalone executable application | **FAIL** |
| [DEL-02](#del-02) | Deliverables | Complete modular documented source | **PARTIAL** |
| [DEL-03](#del-03) | Deliverables | Technical report about 10-15 pages covering architecture/methods/tests/performance | **NOT VERIFIED** |
| [DEL-04](#del-04) | Deliverables | User manual: installation/operation/configuration/GUI | **PARTIAL** |
| [DEL-05](#del-05) | Deliverables | Automatic report duration/FPS/acquisition/mean/max error/retention/processing time | **PASS** |
| [U-01](#u-01) | Phase 1 contract | PS26169_COMPLIANCE auditable profile | **FAIL** |
| [U-02](#u-02) | Phase 1 contract | GUI category compliance status without fabricated PASS | **FAIL** |
| [U-03](#u-03) | Phase 1 contract | Deterministic comprehensive PS compliance suite | **PARTIAL** |
| [U-04](#u-04) | Phase 1 contract | Reproducible complete evidence manifest for every benchmark | **PARTIAL** |

## PS-01

**Virtual screen minimum 2000 x 2000 pixels — FAIL**

| Field | Audit finding |
|---|---|
| Current implementation | Angular world; only camera raster dimensions exist |
| Source file(s) | [src/backend/schema.ts](../src/backend/schema.ts), [src/sim/camera.ts](../src/sim/camera.ts), [src/sim/imageSynth.ts](../src/sim/imageSynth.ts) |
| Configuration/API | resolution sets camera, no scene dimensions |
| Runtime evidence | ps-network: 2000x2000 CAMERA run, 60 frames; no separate 640x480 viewport over 2000x2000 screen |
| Test evidence | fsoc-ps-check [1,3] conflates screen and camera |
| Gap | No explicit screen coordinate/bounds contract; raster test does not prove viewport requirement |
| Proposed minimal fix (not implemented) | Add scene width/height and world-to-screen mapping around existing camera; prove independent viewport dimensions |
| Risk | High |

## PS-02

**Monochrome focal-plane array; colour optional — PASS**

| Field | Audit finding |
|---|---|
| Current implementation | 8-bit grayscale raster feeds pixel-only detector |
| Source file(s) | [src/sim/imageSynth.ts](../src/sim/imageSynth.ts), [src/sim/detector.ts](../src/sim/detector.ts), [src/backend/worker.ts](../src/backend/worker.ts) |
| Configuration/API | SIM monochrome; MP4 legacy gray or green RGB |
| Runtime evidence | All SIM diagnostics process grayscale; MP4 gray/RGB regressions complete |
| Test evidence | backend, scout, frame-source |
| Gap | Virtual FPA abstraction, not hardware certification |
| Proposed minimal fix (not implemented) | Preserve; add explicit camera-type metadata |
| Risk | Low |

## PS-03

**640 x 480 camera resolution (user-defined optional) — PASS**

| Field | Audit finding |
|---|---|
| Current implementation | Backend default and actual buffers 640x480; configurable 128..2048 x 96..2048 |
| Source file(s) | [src/components/mission/LiveBackendConsole.tsx](../src/components/mission/LiveBackendConsole.tsx), [src/backend/schema.ts](../src/backend/schema.ts), [src/backend/worker.ts](../src/backend/worker.ts), [src/sim/camera.ts](../src/sim/camera.ts) |
| Configuration/API | resolution -> engine width/height |
| Runtime evidence | Default SIM report/source and 240-frame traces at 640x480; MP4 90-frame fixture |
| Test evidence | ps-network [3]; backend-network |
| Gap | Browser fallback uses 384x288; PASS scoped to primary backend |
| Proposed minimal fix (not implemented) | Preserve backend; expose profile/path identity |
| Risk | Low |

## PS-04

**FOV user-defined, default 4 x 3 degrees — PASS**

| Field | Audit finding |
|---|---|
| Current implementation | Backend sets focal and focalY from configured FOV |
| Source file(s) | [src/components/mission/LiveBackendConsole.tsx](../src/components/mission/LiveBackendConsole.tsx), [src/backend/schema.ts](../src/backend/schema.ts), [src/backend/worker.ts](../src/backend/worker.ts), [src/sim/camera.ts](../src/sim/camera.ts) |
| Configuration/API | fov_deg.x/y -> pinhole projection/unprojection |
| Runtime evidence | Default 4x3 carried into experiments; camera geometry tested; 8x6 API accepted |
| Test evidence | ps-network [4]; backend inverse-projection checks |
| Gap | Browser fallback 6x4.5; recorded video FOV is uncalibrated assumption |
| Proposed minimal fix (not implemented) | Preserve backend computation; label assumptions |
| Risk | Low |

## PS-05

**Camera update >=30 Hz — PARTIAL**

| Field | Audit finding |
|---|---|
| Current implementation | fps default30, range20..60; fixed dt=1/fps; optional wall pacing |
| Source file(s) | [src/backend/schema.ts](../src/backend/schema.ts), [src/backend/worker.ts](../src/backend/worker.ts), [src/hooks/useTrackingSim.ts](../src/hooks/useTrackingSim.ts) |
| Configuration/API | fps; realtime |
| Runtime evidence | 90 frames/3 simulation seconds; realtime-default wall throughput29.9 incl startup; no frame-deadline timestamps |
| Test evidence | ps-network [5] checks default/acceptance only |
| Gap | 20..29 accepted; nominal simulation time is not demonstrated camera delivery cadence |
| Proposed minimal fix (not implemented) | Compliance profile requires >=30; record exposure/processing/arrival clocks and overruns |
| Risk | Medium |

## PS-06

**Initial camera at centre of screen — PARTIAL**

| Field | Audit finding |
|---|---|
| Current implementation | reset(0,0), raster boresight (319.5,239.5) |
| Source file(s) | [src/sim/camera.ts](../src/sim/camera.ts), [src/sim/engine.ts](../src/sim/engine.ts) |
| Configuration/API | No independent scene-centre parameter |
| Runtime evidence | Reset asserted; centre projection exercised by static square probe |
| Test evidence | ps-network [6]; extra-probes |
| Gap | No screen dimensions/mapping makes world-screen centre unverified |
| Proposed minimal fix (not implemented) | Map scene centre explicitly while preserving angular reset |
| Risk | Medium |

## PS-07

**Beacon spot — PASS**

| Field | Audit finding |
|---|---|
| Current implementation | ImageSynth renders intensity beacon; detector derives weighted centroid |
| Source file(s) | [src/sim/imageSynth.ts](../src/sim/imageSynth.ts), [src/sim/detector.ts](../src/sim/detector.ts), [src/sim/engine.ts](../src/sim/engine.ts) |
| Configuration/API | target.shape/size_px |
| Runtime evidence | Visible square/gaussian/circle probes; clean SIM detections |
| Test evidence | source-probes; extra-probes; backend |
| Gap | Full size/noise envelope is separately incomplete |
| Proposed minimal fix (not implemented) | Preserve pixel pipeline |
| Risk | Low |

## PS-08

**One target mandatory; multiple optional — PASS**

| Field | Audit finding |
|---|---|
| Current implementation | Exactly one Target instance, plus background distractors |
| Source file(s) | [src/sim/engine.ts](../src/sim/engine.ts), [src/sim/target.ts](../src/sim/target.ts) |
| Configuration/API | Implicit count1 |
| Runtime evidence | SIM truth and observed target trace; fixtures with one designated beacon |
| Test evidence | backend; scout |
| Gap | Multiple targets optional; their absence is not a compliance gap |
| Proposed minimal fix (not implemented) | No mandatory implementation change |
| Risk | Low |

## PS-09

**Configurable shape; default square — PARTIAL**

| Field | Audit finding |
|---|---|
| Current implementation | Gaussian/square/circle selectable; API and GUI default gaussian |
| Source file(s) | [src/components/mission/LiveBackendConsole.tsx](../src/components/mission/LiveBackendConsole.tsx), [src/backend/schema.ts](../src/backend/schema.ts), [src/sim/imageSynth.ts](../src/sim/imageSynth.ts) |
| Configuration/API | target.shape |
| Runtime evidence | Square10 and circle10 render differently; default gaussian confirmed |
| Test evidence | ps-network [9,10]; source-probes |
| Gap | Default violates PS; square20 detector incompatibility |
| Proposed minimal fix (not implemented) | Set square in auditable profile; retain general defaults outside it; shape-aware detector envelope |
| Risk | High |

## PS-10

**5-20 x 5-20 px, default10x10 — PARTIAL**

| Field | Audit finding |
|---|---|
| Current implementation | Single scalar size accepted; used only for square/circle |
| Source file(s) | [src/backend/schema.ts](../src/backend/schema.ts), [src/sim/imageSynth.ts](../src/sim/imageSynth.ts), [src/sim/detector.ts](../src/sim/detector.ts), [src/sim/config.ts](../src/sim/config.ts) |
| Configuration/API | target.size_px -> block only |
| Runtime evidence | Gaussian5/10/20 identical image hashes; static square5 covers36 pixels at half-pixel centre; square20 detection null and 8s no lock |
| Test evidence | ps-network only range acceptance/bright-area scaling; independent probes expose gaps |
| Gap | No independent width/height; Gaussian size dead; edge inclusion off-by-one; detector maxBlobSigma4.6 rejects full20 square |
| Proposed minimal fix (not implemented) | Define pixel support precisely; configurable width/height for PS shape; narrowly make detector accept valid geometry while retaining distractor rejection |
| Risk | High |

## PS-11

**Configurable initial location; default random — PARTIAL**

| Field | Audit finding |
|---|---|
| Current implementation | initial_deg overrides trajectory starts; null uses fixed offsets (random motion also fixed start) |
| Source file(s) | [src/components/mission/LiveBackendConsole.tsx](../src/components/mission/LiveBackendConsole.tsx), [src/backend/schema.ts](../src/backend/schema.ts), [src/backend/worker.ts](../src/backend/worker.ts), [src/sim/target.ts](../src/sim/target.ts) |
| Configuration/API | target.initial_deg; random motion start=(-.15*fovX,-.10*fovY) |
| Runtime evidence | Figure8 starts at0,0 for seeds1/42/4242; custom offsets alter truth |
| Test evidence | ps-network [11]; source-probes |
| Gap | No seeded random initial location mode, no whole-screen position coordinates |
| Proposed minimal fix (not implemented) | Add explicit seeded random/centre/custom start policy mapped to scene; report realized start |
| Risk | High |

## PS-12

**Straight line, circular, figure8, random selectable — PARTIAL**

| Field | Audit finding |
|---|---|
| Current implementation | Four aliases reach Target; circular/Lissajous/random implemented; linear az rate constant, elevation rate varies cos(t*.16) |
| Source file(s) | [src/components/mission/LiveBackendConsole.tsx](../src/components/mission/LiveBackendConsole.tsx), [src/backend/schema.ts](../src/backend/schema.ts), [src/backend/worker.ts](../src/backend/worker.ts), [src/sim/target.ts](../src/sim/target.ts) |
| Configuration/API | motion -> trajectory map |
| Runtime evidence | All four complete for seeds1/42/4242; source probe shows changing slope for linear |
| Test evidence | ps-network [12] only completion; experiments |
| Gap | linear-pass is not a strict straight line; random/other geometry not tested across full scene |
| Proposed minimal fix (not implemented) | Add true constant-velocity linear motion without removing legacy trajectory; geometric oracle checks |
| Risk | Medium |

## PS-13

**Max pan speed selectable5..10 deg/s, default5 — PARTIAL**

| Field | Audit finding |
|---|---|
| Current implementation | pan limit reaches actuator but PID/engine also capped by shared maxRate |
| Source file(s) | [src/components/mission/LiveBackendConsole.tsx](../src/components/mission/LiveBackendConsole.tsx), [src/backend/schema.ts](../src/backend/schema.ts), [src/backend/worker.ts](../src/backend/worker.ts), [src/sim/camera.ts](../src/sim/camera.ts), [src/sim/controller.ts](../src/sim/controller.ts), [src/sim/engine.ts](../src/sim/engine.ts) |
| Configuration/API | pan_rate_deg_s or fallback gimbal_rate_deg_s; accepted1..30 |
| Runtime evidence | Direct camera reaches10; engine with axes10/shared5 never commands above5 |
| Test evidence | ps-network [13,14] only under-limit case; source-probes saturation |
| Gap | Independent higher setting ineffective unless shared cap also raised; PS range not enforced in profile |
| Proposed minimal fix (not implemented) | Resolve effective per-axis limits once, feed PID/search/actuator; profile restrict5..10 |
| Risk | High |

## PS-14

**Max tilt speed selectable5..10 deg/s, default5 — PARTIAL**

| Field | Audit finding |
|---|---|
| Current implementation | tilt limit reaches actuator but PID/engine also capped by shared maxRate |
| Source file(s) | [src/components/mission/LiveBackendConsole.tsx](../src/components/mission/LiveBackendConsole.tsx), [src/backend/schema.ts](../src/backend/schema.ts), [src/backend/worker.ts](../src/backend/worker.ts), [src/sim/camera.ts](../src/sim/camera.ts), [src/sim/controller.ts](../src/sim/controller.ts), [src/sim/engine.ts](../src/sim/engine.ts) |
| Configuration/API | tilt_rate_deg_s or fallback gimbal_rate_deg_s; accepted1..30 |
| Runtime evidence | Direct camera reaches10; engine with axes10/shared5 never commands above5 |
| Test evidence | ps-network [13,14] only under-limit case; source-probes saturation |
| Gap | Independent higher setting ineffective unless shared cap also raised; PS range not enforced in profile |
| Proposed minimal fix (not implemented) | Resolve effective per-axis limits once, feed PID/search/actuator; profile restrict5..10 |
| Risk | High |

## PS-15

**Update interval >=20 Hz — PARTIAL**

| Field | Audit finding |
|---|---|
| Current implementation | One estimation/control/actuator update each simulation frame |
| Source file(s) | [src/backend/worker.ts](../src/backend/worker.ts), [src/sim/engine.ts](../src/sim/engine.ts), [src/backend/schema.ts](../src/backend/schema.ts) |
| Configuration/API | fps >=20; same step for camera and control |
| Runtime evidence | 240 updates in8 source seconds; wall overruns not logged |
| Test evidence | ps-network [15] schema20accepted19rejected |
| Gap | No independent control timestamps/deadline coverage; browser scheduling may discard accumulated time |
| Proposed minimal fix (not implemented) | Log actual update cadence and define camera/control timing in profile |
| Risk | Medium |

## PS-16

**Acquisition <=2 sec — PARTIAL**

| Field | Audit finding |
|---|---|
| Current implementation | PerformanceLog first TRACKING timestamp from run start |
| Source file(s) | [src/lib/fsoc-scout/metrics.ts](../src/lib/fsoc-scout/metrics.ts), [src/sim/stateMachine.ts](../src/sim/stateMachine.ts), [src/sim/config.ts](../src/sim/config.ts), [src/backend/worker.ts](../src/backend/worker.ts) |
| Configuration/API | State TRACKING; source time |
| Runtime evidence | linear seeds1/42/4242:2.400/2.333/2.333s; square20/gaussian20/jitter10+ never lock in8s |
| Test evidence | experiments; existing tests do not enforce2s across envelope |
| Gap | Known default motion failures; no acquisition deadline failure classification in application |
| Proposed minimal fix (not implemented) | Fix functional blockers and search/lock timing only with frozen regressions; record censored no-lock failure |
| Risk | High |

## PS-17

**Tracking error <=10 px — PARTIAL**

| Field | Audit finding |
|---|---|
| Current implementation | Separate centroid-vs-truth, centroid-vs-centre, truth-vs-centre; API tracking_error alias uses boresight mean |
| Source file(s) | [src/lib/fsoc-scout/metrics.ts](../src/lib/fsoc-scout/metrics.ts), [src/backend/server.ts](../src/backend/server.ts), [src/sim/stateMachine.ts](../src/sim/stateMachine.ts), [src/sim/config.ts](../src/sim/config.ts) |
| Configuration/API | centroidErrorPx / boresightOffsetPx / truthPointingErrorPx |
| Runtime evidence | random seed1 locked pointing max10.629px; platform20 max17.019px; jitter20 centroid max12.121; raw salt max655.257 |
| Test evidence | experiments; no universal tracking-error gate |
| Gap | PS statistic/window undefined; low centroid RMSE does not establish pointing accuracy; lockEnter0.11deg~17.6px at4degFOV |
| Proposed minimal fix (not implemented) | Report all error families and valid populations; settle PS interpretation; validate maxima and locked/all-frame windows separately |
| Risk | High |

## PS-18

**Target loss <5% — PARTIAL**

| Field | Audit finding |
|---|---|
| Current implementation | Time-weighted non-TRACKING after first lock; null if never locked |
| Source file(s) | [src/lib/fsoc-scout/metrics.ts](../src/lib/fsoc-scout/metrics.ts), [src/sim/stateMachine.ts](../src/sim/stateMachine.ts) |
| Configuration/API | postAcquisitionLossPercent; lockRetentionPercent includes acquisition |
| Runtime evidence | Clean scenarios0%; jitter5 40%; dropout1s13.596%; never-lock cases null |
| Test evidence | scout metric arithmetic; experiments |
| Gap | State loss is not truth-visible identity/frame loss; never-lock must not be treated as0loss |
| Proposed minimal fix (not implemented) | Add visible-target loss/miss/identity measures and explicit never-acquired failure; retain current metric |
| Risk | High |

## PS-19

**Reacquisition <=1 sec — PARTIAL**

| Field | Audit finding |
|---|---|
| Current implementation | Loss starts first non-TRACKING after lock; ends next TRACKING; completed intervals plus pendingLoss |
| Source file(s) | [src/lib/fsoc-scout/metrics.ts](../src/lib/fsoc-scout/metrics.ts), [src/sim/stateMachine.ts](../src/sim/stateMachine.ts), [src/lib/fsoc-scout/video-tracker.ts](../src/lib/fsoc-scout/video-tracker.ts) |
| Configuration/API | max/meanReacquisitionSec; recoveryEvents |
| Runtime evidence | 1s occlusion gives1.033333s total; detection-to-lock0.066667s; synthetic3s MP4 outage gives3.233333s |
| Test evidence | scout arithmetic; real-laser synthetic; experiments |
| Gap | Recovery-after-detection proxy differs from total loss; pending episodes not in max/mean |
| Proposed minimal fix (not implemented) | Keep total, truth reappearance recovery, and unresolved duration separately; never substitute a proxy for PS result |
| Risk | High |

## PS-20

**Processing >=20 FPS — PARTIAL**

| Field | Audit finding |
|---|---|
| Current implementation | Core timed stages and wall throughput both reported |
| Source file(s) | [src/backend/worker.ts](../src/backend/worker.ts), [src/lib/fsoc-scout/metrics.ts](../src/lib/fsoc-scout/metrics.ts), [src/lib/fsoc-scout/video-decoder.ts](../src/lib/fsoc-scout/video-decoder.ts) |
| Configuration/API | processingFps vs wallThroughputFps vs source fps |
| Runtime evidence | 640x480 sigma/clear above20; combined-max core~20.1 and wall19.9973; realtime clean wall29.9; short runs only |
| Test evidence | experiments; existing regressions test field/completion |
| Gap | Core excludes decode/report/transport; JIT/warmup included inconsistently; no sustained repeated performance envelope |
| Proposed minimal fix (not implemented) | Define source/core/end-to-end clocks; repeated sustained tests, percentile latency and explicit warmup policy |
| Risk | High |

## PS-21

**Salt & pepper (~10%), Gaussian, Poisson; one or more — PASS**

| Field | Audit finding |
|---|---|
| Current implementation | Ordered1..3 pixel noise stages executed before detector |
| Source file(s) | [src/components/mission/LiveBackendConsole.tsx](../src/components/mission/LiveBackendConsole.tsx), [src/backend/schema.ts](../src/backend/schema.ts), [src/backend/worker.ts](../src/backend/worker.ts), [src/backend/pixels.ts](../src/backend/pixels.ts) |
| Configuration/API | noise object/list; sigma/probability/photons_per_dn |
| Runtime evidence | Salt fraction and Poisson moments checked; all noise paths executed; raw salt detection fails independently |
| Test evidence | backend statistical checks; ps-network; experiments |
| Gap | Noise generation works; tracker robustness and intensity-unit ambiguity addressed separately |
| Proposed minimal fix (not implemented) | Preserve generators and ordered composition; expand coverage |
| Risk | Low |

## PS-22

**Noise stddev max20 pixels, user-defined — PARTIAL**

| Field | Audit finding |
|---|---|
| Current implementation | Gaussian sigma0..20 in intensity DN; other distributions have distinct parameters; intrinsic3.2DN always present |
| Source file(s) | [src/backend/schema.ts](../src/backend/schema.ts), [src/backend/pixels.ts](../src/backend/pixels.ts), [src/sim/imageSynth.ts](../src/sim/imageSynth.ts) |
| Configuration/API | noise.sigma only gaussian; probability or photons_per_dn for other kinds |
| Runtime evidence | Flat-field sigma5/10/15/20 measured5.011/10.006/15.010/20.010DN |
| Test evidence | source-probes; ps-network range acceptance |
| Gap | Official pixel unit unresolved against DN code; no generic sigma; sigma0 is not noiseless engine |
| Proposed minimal fix (not implemented) | Document unit discrepancy explicitly; preserve real units; calibrate per-distribution tests, do not invent pixel/DN equivalence |
| Risk | High |

## PS-23

**Camera jitter +/-20 px/frame max, user-defined — PARTIAL**

| Field | Audit finding |
|---|---|
| Current implementation | Independent per-frame uniform offset +/-A converted via atan into angular camera disturbance |
| Source file(s) | [src/components/mission/LiveBackendConsole.tsx](../src/components/mission/LiveBackendConsole.tsx), [src/backend/schema.ts](../src/backend/schema.ts), [src/backend/worker.ts](../src/backend/worker.ts), [src/sim/engine.ts](../src/sim/engine.ts) |
| Configuration/API | jitter_px_per_frame |
| Runtime evidence | Seed42/A20 nominal offsets max19.958, consecutive change39.615; A10..20 no lock in8s |
| Test evidence | extra-probes exact RNG expression; experiments; PS test only bounds schema |
| Gap | Offset-vs-adjacent-displacement meaning ambiguous; no actual jitter telemetry; projection nonlinearity |
| Proposed minimal fix (not implemented) | Define offset vs per-frame increment contract; record applied offsets and rendered displacements; bound required quantity |
| Risk | High |

## PS-24

**Clear/haze/fog/rain/low light; user-defined brightness/contrast reduction — PARTIAL**

| Field | Audit finding |
|---|---|
| Current implementation | Five fixed contrast/veil presets plus rain streaks |
| Source file(s) | [src/components/mission/LiveBackendConsole.tsx](../src/components/mission/LiveBackendConsole.tsx), [src/backend/schema.ts](../src/backend/schema.ts), [src/backend/pixels.ts](../src/backend/pixels.ts) |
| Configuration/API | atmosphere enum; no numeric contrast/brightness controls |
| Runtime evidence | All five change pixels and run; flat-field means125/109/85/95.459/37.5 |
| Test evidence | backend pixel tests; source-probes; experiments |
| Gap | User can choose presets but cannot define brightness/contrast reductions |
| Proposed minimal fix (not implemented) | Expose bounded multipliers/offsets with current preset defaults and report effective values |
| Risk | Medium |

## PS-25

**Platform +/-20 px/frame; linear default/mandatory, others optional — PARTIAL**

| Field | Audit finding |
|---|---|
| Current implementation | Image formation offset; linear is sinusoidal x motion at0.5Hz; defaultnone; five optional patterns |
| Source file(s) | [src/components/mission/LiveBackendConsole.tsx](../src/components/mission/LiveBackendConsole.tsx), [src/backend/schema.ts](../src/backend/schema.ts), [src/backend/worker.ts](../src/backend/worker.ts), [src/sim/engine.ts](../src/sim/engine.ts) |
| Configuration/API | platform_motion.pattern/amplitude_px_per_frame |
| Runtime evidence | linear20 nominal delta19.963px/frame; spiral20 reaches39.927; platform20 pointing max17.019 |
| Test evidence | extra-probes evaluates actual platformOffset source; experiments |
| Gap | Defaultnone differs; optional spiral bound broken; actual projected displacement not recorded |
| Proposed minimal fix (not implemented) | Default linear in profile (amplitude explicitly0 clean); correct per-frame bounds without removing patterns; log applied displacement |
| Risk | High |

## FN-01

**Configurable virtual environment — PARTIAL**

| Field | Audit finding |
|---|---|
| Current implementation | Backend configurability exists; angular scene |
| Source file(s) | [src/backend/schema.ts](../src/backend/schema.ts), [src/backend/worker.ts](../src/backend/worker.ts), [src/sim/engine.ts](../src/sim/engine.ts) |
| Configuration/API | Primary SIM: GUI toConfig -> POST runs/start -> worker -> telemetry/report |
| Runtime evidence | backend/PS/experiment frame traces; SSE test where applicable |
| Test evidence | backend-network; source trace |
| Gap | Missing independent minimum screen and world coordinate contract |
| Proposed minimal fix (not implemented) | Preserve functional path; close referenced specific gaps |
| Risk | Medium |

## FN-02

**One or more moving targets — PASS**

| Field | Audit finding |
|---|---|
| Current implementation | One truth target drives synthesized pixels |
| Source file(s) | [src/sim/target.ts](../src/sim/target.ts), [src/sim/imageSynth.ts](../src/sim/imageSynth.ts) |
| Configuration/API | Primary SIM: GUI toConfig -> POST runs/start -> worker -> telemetry/report |
| Runtime evidence | backend/PS/experiment frame traces; SSE test where applicable |
| Test evidence | backend-network; source trace |
| Gap | Optional multi-target not required |
| Proposed minimal fix (not implemented) | No functional rewrite needed |
| Risk | Low |

## FN-03

**Movable virtual camera — PASS**

| Field | Audit finding |
|---|---|
| Current implementation | Rate-limited actuator changes subsequent projections |
| Source file(s) | [src/sim/camera.ts](../src/sim/camera.ts), [src/sim/engine.ts](../src/sim/engine.ts) |
| Configuration/API | Primary SIM: GUI toConfig -> POST runs/start -> worker -> telemetry/report |
| Runtime evidence | backend/PS/experiment frame traces; SSE test where applicable |
| Test evidence | backend-network; source trace |
| Gap | Performance/range gaps are separate rows |
| Proposed minimal fix (not implemented) | No functional rewrite needed |
| Risk | Low |

## FN-04

**Automatic beacon detection — PASS**

| Field | Audit finding |
|---|---|
| Current implementation | Pixels -> clipped background -> threshold -> connected components -> selection |
| Source file(s) | [src/sim/detector.ts](../src/sim/detector.ts), [src/sim/engine.ts](../src/sim/engine.ts) |
| Configuration/API | Primary SIM: GUI toConfig -> POST runs/start -> worker -> telemetry/report |
| Runtime evidence | backend/PS/experiment frame traces; SSE test where applicable |
| Test evidence | backend-network; source trace |
| Gap | Capability proven on scoped baseline; size20/noise failures remain |
| Proposed minimal fix (not implemented) | No functional rewrite needed |
| Risk | Low |

## FN-05

**Continuous computer-vision tracking — PASS**

| Field | Audit finding |
|---|---|
| Current implementation | Accepted centroids -> Kalman -> state machine, coast on dropout |
| Source file(s) | [src/sim/estimator.ts](../src/sim/estimator.ts), [src/sim/stateMachine.ts](../src/sim/stateMachine.ts), [src/lib/fsoc-scout/video-tracker.ts](../src/lib/fsoc-scout/video-tracker.ts) |
| Configuration/API | Primary SIM: GUI toConfig -> POST runs/start -> worker -> telemetry/report |
| Runtime evidence | backend/PS/experiment frame traces; SSE test where applicable |
| Test evidence | backend-network; source trace |
| Gap | Capability proven; no blanket retention/performance claim |
| Proposed minimal fix (not implemented) | No functional rewrite needed |
| Risk | Low |

## FN-06

**Virtual camera control/repositioning — PASS**

| Field | Audit finding |
|---|---|
| Current implementation | PID plus feedforward, search, actuator integrated each frame |
| Source file(s) | [src/sim/controller.ts](../src/sim/controller.ts), [src/sim/camera.ts](../src/sim/camera.ts), [src/sim/engine.ts](../src/sim/engine.ts) |
| Configuration/API | Primary SIM: GUI toConfig -> POST runs/start -> worker -> telemetry/report |
| Runtime evidence | backend/PS/experiment frame traces; SSE test where applicable |
| Test evidence | backend-network; source trace |
| Gap | Independent rate-limit integration requires repair |
| Proposed minimal fix (not implemented) | No functional rewrite needed |
| Risk | Low |

## FN-07

**Disturbance generation — PASS**

| Field | Audit finding |
|---|---|
| Current implementation | Image noise, camera/platform offsets, atmospheric/vibration/gust models |
| Source file(s) | [src/backend/pixels.ts](../src/backend/pixels.ts), [src/backend/worker.ts](../src/backend/worker.ts), [src/sim/disturbances.ts](../src/sim/disturbances.ts) |
| Configuration/API | Primary SIM: GUI toConfig -> POST runs/start -> worker -> telemetry/report |
| Runtime evidence | backend/PS/experiment frame traces; SSE test where applicable |
| Test evidence | backend-network; source trace |
| Gap | Bounds/defaults/user parameters gaps above |
| Proposed minimal fix (not implemented) | No functional rewrite needed |
| Risk | Low |

## FN-08

**Real-time tracking statistics — PARTIAL**

| Field | Audit finding |
|---|---|
| Current implementation | Worker batches3frames -> manager -> SSE -> React; direct browser path separately |
| Source file(s) | [src/backend/worker.ts](../src/backend/worker.ts), [src/backend/manager.ts](../src/backend/manager.ts), [src/components/mission/LiveBackendConsole.tsx](../src/components/mission/LiveBackendConsole.tsx) |
| Configuration/API | Primary SIM: GUI toConfig -> POST runs/start -> worker -> telemetry/report |
| Runtime evidence | backend/PS/experiment frame traces; SSE test where applicable |
| Test evidence | backend-network; source trace |
| Gap | SSE exercised but browser display cadence not measured in Phase 0; no compliance status panel |
| Proposed minimal fix (not implemented) | Preserve functional path; close referenced specific gaps |
| Risk | Medium |

## B2-01

**Evaluator MP4 input around30FPS — PASS**

| Field | Audit finding |
|---|---|
| Current implementation | Multipart upload -> ffprobe PTS -> ffmpeg -> sequential Mp4FrameSource |
| Source file(s) | [src/backend/server.ts](../src/backend/server.ts), [src/backend/worker.ts](../src/backend/worker.ts), [src/lib/fsoc-scout/frame-source.ts](../src/lib/fsoc-scout/frame-source.ts), [src/lib/fsoc-scout/video-decoder.ts](../src/lib/fsoc-scout/video-decoder.ts) |
| Configuration/API | POST /api/video/analyze; <=1GiB default, <=600s |
| Runtime evidence | 90-frame30FPS gray,270-frameRGB,rotation,VFR,4K fixtures complete |
| Test evidence | backend/edge, frame-source, real-laser-synthetic, mp4-p0 |
| Gap | Observed fixtures establish ingestion capability; evaluator-specific files untested |
| Proposed minimal fix (not implemented) | Retain path, extend evaluator fixture tests |
| Risk | Low |

## B2-02

**Bypass PTZ/virtual-camera source — PASS**

| Field | Audit finding |
|---|---|
| Current implementation | Recorded pixels use fixed projection; separate advisory gimbal never changes input |
| Source file(s) | [src/backend/worker.ts](../src/backend/worker.ts), [src/lib/fsoc-scout/video-tracker.ts](../src/lib/fsoc-scout/video-tracker.ts) |
| Configuration/API | source.ptz_bypassed=true; advisory pan/tilt only |
| Runtime evidence | 90frames at maxRate1vs30: same centroid/state despite different commands; off-centre beacon locks |
| Test evidence | scout off-centre assertion; extra-probes |
| Gap | Hosted path has different sampling; do not conflate with authoritative decoder |
| Proposed minimal fix (not implemented) | Preserve bypass; add durable invariant regression |
| Risk | Low |

## B2-03

**Centroiding error and RMSE against evaluator references — PARTIAL**

| Field | Audit finding |
|---|---|
| Current implementation | VideoTracker accepts references but primary worker always passes undefined; older scout supports post-hoc references |
| Source file(s) | [src/lib/fsoc-scout/video-tracker.ts](../src/lib/fsoc-scout/video-tracker.ts), [src/backend/worker.ts](../src/backend/worker.ts), [src/lib/fsoc-scout/runner.ts](../src/lib/fsoc-scout/runner.ts), [src/app/api/fsoc/scout/route.ts](../src/app/api/fsoc/scout/route.ts) |
| Configuration/API | No Fastify reference route; older action=references |
| Runtime evidence | Primary MP4 report truth metrics null; scout reference scorer works; synthetic external scorer RMSE0.280382px |
| Test evidence | scout pass; real-laser-synthetic external scoring |
| Gap | Reference scorer not integrated with durable primary runs; scaling/rotation reference convention needs explicit mapping |
| Proposed minimal fix (not implemented) | Port post-hoc scoring only, never truth into detector; retain labels/hash/source coordinates and regenerate derived report |
| Risk | High |

## B2-04

**Acquisition/reacquisition/lock retention/FPS evidence — PARTIAL**

| Field | Audit finding |
|---|---|
| Current implementation | PerformanceLog used by MP4 with image-association lock instead of pointing lock |
| Source file(s) | [src/lib/fsoc-scout/video-tracker.ts](../src/lib/fsoc-scout/video-tracker.ts), [src/lib/fsoc-scout/metrics.ts](../src/lib/fsoc-scout/metrics.ts), [src/backend/worker.ts](../src/backend/worker.ts) |
| Configuration/API | metrics/report JSON/CSV/NDJSON |
| Runtime evidence | Synthetic MP4 acq0.233333s,totalreacq3.233333s,retention61.481%; no false identity labels |
| Test evidence | scout arithmetic; primary MP4 regressions |
| Gap | Different lock semantics; no full evaluator reference/visibility scoring; acquisition starts normalized firstPTS |
| Proposed minimal fix (not implemented) | Record metric-definition version, identity/visibility scope and all censored events |
| Risk | High |

## B2-05

**Full-screen MP4 coordinates retained for comparison — PARTIAL**

| Field | Audit finding |
|---|---|
| Current implementation | Default analysis cap2073600; source pixels/scale/rotation recorded; hosted path resizes and skips |
| Source file(s) | [src/lib/fsoc-scout/video-decoder.ts](../src/lib/fsoc-scout/video-decoder.ts), [src/backend/worker.ts](../src/backend/worker.ts), [src/components/mission/HostedTrackingWorkspace.tsx](../src/components/mission/HostedTrackingWorkspace.tsx) |
| Configuration/API | FSOC_ANALYSIS_MAX_PIXELS; mapping source=(analysis+.5)/scale-.5 |
| Runtime evidence | 2000x2000 fixture analyzed1439x1439; source centroid mapping checked;4K scaled |
| Test evidence | backend-edge, scout, mp4-p0 |
| Gap | Summary errors are analysis pixels; cap not in config_hash; hosted is not full-frame benchmark path |
| Proposed minimal fix (not implemented) | Report native/source-coordinate accuracy; make scaling explicit in effective config, qualify native mode |
| Risk | High |

## DEL-01

**Standalone executable application — FAIL**

| Field | Audit finding |
|---|---|
| Current implementation | Next/Fastify Node launch scripts and Dockerfile; external Node/npm/ffmpeg dependencies |
| Source file(s) | [package.json](../package.json), [Dockerfile](../Dockerfile), [scripts/fsoc-demo.mjs](../scripts/fsoc-demo.mjs), [scripts/fsoc-final-demo.mjs](../scripts/fsoc-final-demo.mjs) |
| Configuration/API | npm run demo/backend/build/start |
| Runtime evidence | Source builds; no packaged standalone binary verified |
| Test evidence | build/backend-build only |
| Gap | No standalone executable deliverable located |
| Proposed minimal fix (not implemented) | Package existing runtime and dependencies; clean-machine install/launch verification |
| Risk | High |

## DEL-02

**Complete modular documented source — PARTIAL**

| Field | Audit finding |
|---|---|
| Current implementation | Modular tracked TS/React/scripts/docs; local media symlinks external |
| Source file(s) | [package.json](../package.json), [src/backend](../src/backend), [src/sim](../src/sim), [README.md](../README.md) |
| Configuration/API | Git commit/archive/inventory |
| Runtime evidence | Source archive frozen; build/typecheck pass; lint128errors |
| Test evidence | source-inventory; build logs |
| Gap | Lint and documentation drift; dataset symlink reproducibility incomplete |
| Proposed minimal fix (not implemented) | Document dependencies/source routes; address relevant lint safely; separate media manifest |
| Risk | Medium |

## DEL-03

**Technical report about 10-15 pages covering architecture/methods/tests/performance — NOT VERIFIED**

| Field | Audit finding |
|---|---|
| Current implementation | Research page and engineering notes exist; no final report found in repository |
| Source file(s) | [src/app/research/page.tsx](../src/app/research/page.tsx), [docs](../docs), [README.md](../README.md) |
| Configuration/API | Static results.generated.ts used on research page |
| Runtime evidence | File inventory only |
| Test evidence | No final report acceptance check |
| Gap | No identified complete submission-ready10-15 page artifact |
| Proposed minimal fix (not implemented) | Assemble report from verified audit/evidence after compliance |
| Risk | Low |

## DEL-04

**User manual: installation/operation/configuration/GUI — PARTIAL**

| Field | Audit finding |
|---|---|
| Current implementation | README and multiple demo instructions exist |
| Source file(s) | [README.md](../README.md), [docs/FINAL_DEMO.md](../docs/FINAL_DEMO.md), [FSOC_BACKEND_HANDOFF.md](../FSOC_BACKEND_HANDOFF.md) |
| Configuration/API | Multiple entry paths and environment flags |
| Runtime evidence | Build/launch verified; manual clean-machine walkthrough not performed |
| Test evidence | Partial operational test coverage |
| Gap | No consolidated PS-oriented manual; source trace differs from old claims |
| Proposed minimal fix (not implemented) | Consolidate existing docs and validate a fresh evaluator walkthrough |
| Risk | Low |

## DEL-05

**Automatic report duration/FPS/acquisition/mean/max error/retention/processing time — PASS**

| Field | Audit finding |
|---|---|
| Current implementation | Worker CSV/NDJSON; manager atomic JSON with definitions/units |
| Source file(s) | [src/backend/worker.ts](../src/backend/worker.ts), [src/backend/manager.ts](../src/backend/manager.ts), [src/backend/server.ts](../src/backend/server.ts), [src/lib/fsoc-scout/metrics.ts](../src/lib/fsoc-scout/metrics.ts) |
| Configuration/API | GET /api/runs/:id/report?format=json / csv / ndjson |
| Runtime evidence | Reports generated and downloaded; frame counts match; absent truth stays null |
| Test evidence | backend-network; ps-network; experiments |
| Gap | Report capability passes; provenance/comparison completeness tracked U-04/B2-03 |
| Proposed minimal fix (not implemented) | Preserve report formats; add versioned evidence metadata |
| Risk | Low |

## U-01

**PS26169_COMPLIANCE auditable profile — FAIL**

| Field | Audit finding |
|---|---|
| Current implementation | No such profile; configs/final-demo.json is explicit demo config |
| Source file(s) | [configs/final-demo.json](../configs/final-demo.json), [src/backend/schema.ts](../src/backend/schema.ts), [src/components/mission/LiveBackendConsole.tsx](../src/components/mission/LiveBackendConsole.tsx) |
| Configuration/API | No profile selector/API layer |
| Runtime evidence | Exact name absent before audit |
| Test evidence | Source search |
| Gap | Official defaults split across schemas/UI/sim globals |
| Proposed minimal fix (not implemented) | Add one versioned profile resolver with effective-config readback in Phase 1 |
| Risk | Medium |

## U-02

**GUI category compliance status without fabricated PASS — FAIL**

| Field | Audit finding |
|---|---|
| Current implementation | No compliance status panel |
| Source file(s) | [src/components/mission/LiveBackendConsole.tsx](../src/components/mission/LiveBackendConsole.tsx), [src/app/dashboard/page.tsx](../src/app/dashboard/page.tsx) |
| Configuration/API | No category evidence endpoint |
| Runtime evidence | Source trace only |
| Test evidence | No compliance UI test |
| Gap | No evidence-bound category status model |
| Proposed minimal fix (not implemented) | Compute categories from requirement/evidence results; performance NOT VERIFIED until qualified; show known failures |
| Risk | Low |

## U-03

**Deterministic comprehensive PS compliance suite — PARTIAL**

| Field | Audit finding |
|---|---|
| Current implementation | 18-check PS regression plus independent suites; incomplete scenario/threshold coverage |
| Source file(s) | [scripts/fsoc-ps-check.mjs](../scripts/fsoc-ps-check.mjs), [scripts/fsoc-backend-check.mjs](../scripts/fsoc-backend-check.mjs) |
| Configuration/API | Ad-hoc Node scripts; no npm test script |
| Runtime evidence | 12 existing regression scripts passed in Phase 0;37 forensic scenarios recorded |
| Test evidence | See BASELINE_FREEZE and declarative test catalog |
| Gap | Accept/configuration tests mistaken for performance proof; no comprehensive gate |
| Proposed minimal fix (not implemented) | Implement frozen declarative test plan in Phase 1; do not weaken existing tests |
| Risk | Medium |

## U-04

**Reproducible complete evidence manifest for every benchmark — PARTIAL**

| Field | Audit finding |
|---|---|
| Current implementation | Run ID/timestamps/config hash/engine hash/config/source/metrics; lacks git and complete environment/causes |
| Source file(s) | [src/backend/manager.ts](../src/backend/manager.ts), [src/backend/worker.ts](../src/backend/worker.ts), [src/lib/fsoc-scout/metrics.ts](../src/lib/fsoc-scout/metrics.ts) |
| Configuration/API | RunRecord + schema_version2 JSON |
| Runtime evidence | Phase 0 external evidence sidecars supplement current runs; application unchanged |
| Test evidence | Reports/hash checks; audit artifact index |
| Gap | No git commit, config version, applied disturbances, metric failure causes or hardware/runtime capture in application |
| Proposed minimal fix (not implemented) | Version evidence schema; canonical effective config hash; environment/source/truth hashes; preserve raw reports |
| Risk | Medium |

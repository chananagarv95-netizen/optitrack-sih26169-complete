# SIH26169 compliance matrix — Phase 1A

Immutable baseline: `f310d486172fdcbfe99a817a3b0b39301a8abc31`, branch `feature/red-light-demo`. Current changes are uncommitted Phase1A implementation. [Implementation evidence](implementation/phase1a-20260925/README.md). [Accepted Phase0 matrix](implementation/phase1a-20260925/baseline-docs/PS26169_COMPLIANCE_MATRIX.md).

Authority: local official three-page PS26169 PDF, SHA256 `e0b06482ee8ea9b1fbc1fa04f2ae5df161b7427617ac16f15ff23cd125f65d41`; [preserved official text](audit/ps26169-20260924T192532Z-f310d486/official.txt).

Primary local Fastify PS26169_COMPLIANCE profile for updated rows; unchanged rows retain Phase0 evidence and scope. No global performance certification.

PASS means the scoped functional contract has source and runtime evidence. All performance rows remain PARTIAL; overall acquisition/tracking/performance compliance remains **NOT VERIFIED**. Existing regression PASS results do not override the Phase0 performance counterexamples. GUI integration was not part of Phase1A.

All 47 rows: FAIL=2, NOT VERIFIED=1, PARTIAL=23, PASS=21. Official 25 parameter rows: PARTIAL=14, PASS=11.

[Machine-readable matrix](PS26169_COMPLIANCE_MATRIX.json). Phase0 findings are preserved separately; changed rows identify their previous status. Unchanged references resolve beneath the Phase0 evidence directory.

| ID | Group | Requirement | Status |
|---|---|---|---|
| [PS-01](#ps-01) | Camera | Virtual screen minimum 2000 x 2000 pixels | **PASS** |
| [PS-02](#ps-02) | Camera | Monochrome focal-plane array; colour optional | **PASS** |
| [PS-03](#ps-03) | Camera | 640 x 480 camera resolution (user-defined optional) | **PASS** |
| [PS-04](#ps-04) | Camera | FOV user-defined, default 4 x 3 degrees | **PASS** |
| [PS-05](#ps-05) | Camera | Camera update >=30 Hz | **PARTIAL** |
| [PS-06](#ps-06) | Camera | Initial camera at centre of screen | **PASS** |
| [PS-07](#ps-07) | Target | Beacon spot | **PASS** |
| [PS-08](#ps-08) | Target | One target mandatory; multiple optional | **PASS** |
| [PS-09](#ps-09) | Target | Configurable shape; default square | **PASS** |
| [PS-10](#ps-10) | Target | 5-20 x 5-20 px, default10x10 | **PARTIAL** |
| [PS-11](#ps-11) | Target | Configurable initial location; default random | **PASS** |
| [PS-12](#ps-12) | Motion | Straight line, circular, figure8, random selectable | **PASS** |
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
| [FN-01](#fn-01) | System functions | Configurable virtual environment | **PASS** |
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
| [DEL-03](#del-03) | Deliverables | Technical report about10-15pages covering architecture/methods/tests/performance | **NOT VERIFIED** |
| [DEL-04](#del-04) | Deliverables | User manual: installation/operation/configuration/GUI | **PARTIAL** |
| [DEL-05](#del-05) | Deliverables | Automatic report duration/FPS/acquisition/mean/max error/retention/processing time | **PASS** |
| [U-01](#u-01) | Phase1 contract | PS26169_COMPLIANCE auditable profile | **PARTIAL** |
| [U-02](#u-02) | Phase1 contract | GUI category compliance status without fabricated PASS | **FAIL** |
| [U-03](#u-03) | Phase1 contract | Deterministic comprehensive PS compliance suite | **PARTIAL** |
| [U-04](#u-04) | Phase1 contract | Reproducible complete evidence manifest for every benchmark | **PARTIAL** |

## PS-01

**Virtual screen minimum 2000 x 2000 pixels — PASS** (Phase0: FAIL; updated in Phase1A)

- **Implementation:** Versioned PS profile has an independent finite reference plane (minimum/default 2000x2000); scene coordinates drive target truth, initial camera mapping, image boundary clipping and durable telemetry.
- **Source files:** `src/backend/schema.ts`, `src/sim/camera.ts`, `src/sim/imageSynth.ts`, `src/backend/worker.ts`, `src/sim/scene.ts`, `src/sim/engine.ts`, `src/sim/detector.ts`
- **Configuration/API:** profile=PS26169_COMPLIANCE; scene.width_px/height_px; independent resolution
- **Runtime evidence:** implementation/phase1a-20260925/phase1a/phase1a-results.json (API/worker traces and geometry fixtures); original evidence retained in implementation/phase1a-20260925/baseline-docs/PS26169_COMPLIANCE_MATRIX.json
- **Test evidence:** scripts/fsoc-phase1a-check.mjs; exact executed checks/results in implementation/phase1a-20260925/phase1a/phase1a-results.json
- **Remaining gap/scope:** PASS scoped to primary Fastify PS profile; legacy/browser/hosted modes retain their original geometry.
- **Next action:** Preserve scene contract; expose profile selection in later GUI work.
- **Risk:** High

## PS-02

**Monochrome focal-plane array; colour optional — PASS**

- **Implementation:** 8-bit grayscale raster feeds pixel-only detector
- **Source files:** `src/sim/imageSynth.ts`, `src/sim/detector.ts`, `src/backend/worker.ts`
- **Configuration/API:** SIM monochrome; MP4 legacy gray or green RGB
- **Runtime evidence:** All SIM diagnostics process grayscale; MP4 gray/RGB regressions complete
- **Test evidence:** backend, scout, frame-source
- **Remaining gap/scope:** Virtual FPA abstraction, not hardware certification
- **Next action:** Preserve; add explicit camera-type metadata
- **Risk:** Low

## PS-03

**640 x 480 camera resolution (user-defined optional) — PASS**

- **Implementation:** Backend default and actual buffers 640x480; configurable 128..2048 x 96..2048
- **Source files:** `src/components/mission/LiveBackendConsole.tsx`, `src/backend/schema.ts`, `src/backend/worker.ts`, `src/sim/camera.ts`
- **Configuration/API:** resolution -> engine width/height
- **Runtime evidence:** Default SIM report/source and 240-frame traces at 640x480; MP4 90-frame fixture
- **Test evidence:** ps-network [3]; backend-network
- **Remaining gap/scope:** Browser fallback uses 384x288; PASS scoped to primary backend
- **Next action:** Preserve backend; expose profile/path identity
- **Risk:** Low

## PS-04

**FOV user-defined, default 4 x 3 degrees — PASS**

- **Implementation:** Backend sets focal and focalY from configured FOV
- **Source files:** `src/components/mission/LiveBackendConsole.tsx`, `src/backend/schema.ts`, `src/backend/worker.ts`, `src/sim/camera.ts`
- **Configuration/API:** fov_deg.x/y -> pinhole projection/unprojection
- **Runtime evidence:** Default 4x3 carried into experiments; camera geometry tested; 8x6 API accepted
- **Test evidence:** ps-network [4]; backend inverse-projection checks
- **Remaining gap/scope:** Browser fallback 6x4.5; recorded video FOV is uncalibrated assumption
- **Next action:** Preserve backend computation; label assumptions
- **Risk:** Low

## PS-05

**Camera update >=30 Hz — PARTIAL** (Phase0: PARTIAL; updated in Phase1A)

- **Implementation:** PS profile enforces integer fps 30..60 (default30); legacy20..60 unchanged. Worker advances fixed dt=1/fps.
- **Source files:** `src/backend/schema.ts`, `src/backend/worker.ts`, `src/hooks/useTrackingSim.ts`, `src/sim/scene.ts`, `src/sim/engine.ts`, `src/sim/detector.ts`, `src/sim/imageSynth.ts`
- **Configuration/API:** fps; realtime
- **Runtime evidence:** implementation/phase1a-20260925/phase1a/phase1a-results.json (API/worker traces and geometry fixtures); original evidence retained in implementation/phase1a-20260925/baseline-docs/PS26169_COMPLIANCE_MATRIX.json
- **Test evidence:** scripts/fsoc-phase1a-check.mjs; exact executed checks/results in implementation/phase1a-20260925/phase1a/phase1a-results.json
- **Remaining gap/scope:** Nominal >=30Hz is enforced and observed in source timestamps. Wall delivery cadence/deadlines under the full disturbance envelope remain unverified.
- **Next action:** Record exposure/processing/arrival clocks and overruns in a later performance phase.
- **Risk:** Medium

## PS-06

**Initial camera at centre of screen — PASS** (Phase0: PARTIAL; updated in Phase1A)

- **Implementation:** PS scene centre is ((width-1)/2,(height-1)/2); 2000-square starts at (999.5,999.5), zero camera bearing, sensor centre (319.5,239.5).
- **Source files:** `src/sim/camera.ts`, `src/sim/engine.ts`, `src/backend/schema.ts`, `src/backend/worker.ts`, `src/sim/scene.ts`, `src/sim/detector.ts`, `src/sim/imageSynth.ts`
- **Configuration/API:** camera_initial_position=scene_centre; explicit source camera_initial_scene_px
- **Runtime evidence:** implementation/phase1a-20260925/phase1a/phase1a-results.json (API/worker traces and geometry fixtures); original evidence retained in implementation/phase1a-20260925/baseline-docs/PS26169_COMPLIANCE_MATRIX.json
- **Test evidence:** scripts/fsoc-phase1a-check.mjs; exact executed checks/results in implementation/phase1a-20260925/phase1a/phase1a-results.json
- **Remaining gap/scope:** PASS scoped to primary PS profile with integer pixel-centre coordinates.
- **Next action:** Preserve reset/mapping invariants.
- **Risk:** Medium

## PS-07

**Beacon spot — PASS**

- **Implementation:** ImageSynth renders intensity beacon; detector derives weighted centroid
- **Source files:** `src/sim/imageSynth.ts`, `src/sim/detector.ts`, `src/sim/engine.ts`
- **Configuration/API:** target.shape/size_px
- **Runtime evidence:** Visible square/gaussian/circle probes; clean SIM detections
- **Test evidence:** source-probes; extra-probes; backend
- **Remaining gap/scope:** Full size/noise envelope is separately incomplete
- **Next action:** Preserve pixel pipeline
- **Risk:** Low

## PS-08

**One target mandatory; multiple optional — PASS**

- **Implementation:** Exactly one Target instance, plus background distractors
- **Source files:** `src/sim/engine.ts`, `src/sim/target.ts`
- **Configuration/API:** Implicit count1
- **Runtime evidence:** SIM truth and observed target trace; fixtures with one designated beacon
- **Test evidence:** backend; scout
- **Remaining gap/scope:** Multiple targets optional; their absence is not a compliance gap
- **Next action:** No mandatory implementation change
- **Risk:** Low

## PS-09

**Configurable shape; default square — PASS** (Phase0: PARTIAL; updated in Phase1A)

- **Implementation:** PS profile defaults to square and permits circle; legacy Gaussian/square/circle remain supported. Geometry-specific detector validates configured shape/extent.
- **Source files:** `src/components/mission/LiveBackendConsole.tsx`, `src/backend/schema.ts`, `src/sim/imageSynth.ts`, `src/backend/worker.ts`, `src/sim/scene.ts`, `src/sim/engine.ts`, `src/sim/detector.ts`
- **Configuration/API:** PS target.shape=square|circle; square default
- **Runtime evidence:** implementation/phase1a-20260925/phase1a/phase1a-results.json (API/worker traces and geometry fixtures); original evidence retained in implementation/phase1a-20260925/baseline-docs/PS26169_COMPLIANCE_MATRIX.json
- **Test evidence:** scripts/fsoc-phase1a-check.mjs; exact executed checks/results in implementation/phase1a-20260925/phase1a/phase1a-results.json
- **Remaining gap/scope:** Qualified geometric fixtures only; no claim for arbitrary shapes or all disturbance combinations.
- **Next action:** Preserve Gaussian detector defaults and negative distractor coverage.
- **Risk:** High

## PS-10

**5-20 x 5-20 px, default10x10 — PARTIAL** (Phase0: PARTIAL; updated in Phase1A)

- **Implementation:** PS square size is integer5..20, default10. Half-open support fixes inclusive-edge extra pixels. All16 sizes render/detect; configured geometry replaces the incompatible Gaussian width gate for geometric targets.
- **Source files:** `src/backend/schema.ts`, `src/sim/imageSynth.ts`, `src/sim/detector.ts`, `src/sim/config.ts`, `src/backend/worker.ts`, `src/sim/scene.ts`, `src/sim/engine.ts`
- **Configuration/API:** PS target.size_px (equal width/height); legacy scalar remains accepted
- **Runtime evidence:** implementation/phase1a-20260925/phase1a/phase1a-results.json (API/worker traces and geometry fixtures); original evidence retained in implementation/phase1a-20260925/baseline-docs/PS26169_COMPLIANCE_MATRIX.json
- **Test evidence:** scripts/fsoc-phase1a-check.mjs; exact executed checks/results in implementation/phase1a-20260925/phase1a/phase1a-results.json
- **Remaining gap/scope:** Requested square5x5..20x20 contract verified. Independent rectangular width/height remains absent, so the broader Phase0 requirement row remains PARTIAL. Target size is sensor pixels before exposure smear, not a constant physical object size on the reference plane.
- **Next action:** If independent rectangular extents are required for full PS interpretation, add them in a separately authorized batch; preserve all square evidence.
- **Risk:** High

## PS-11

**Configurable initial location; default random — PASS** (Phase0: PARTIAL; updated in Phase1A)

- **Implementation:** Seeded random initial centres cover the whole scene with a half-size boundary margin; explicit scene x/y accepted. Separate RNG streams for start and random motion.
- **Source files:** `src/components/mission/LiveBackendConsole.tsx`, `src/backend/schema.ts`, `src/backend/worker.ts`, `src/sim/target.ts`, `src/sim/scene.ts`, `src/sim/engine.ts`, `src/sim/detector.ts`, `src/sim/imageSynth.ts`
- **Configuration/API:** target.initial_location={mode:random} or {mode:position,x_px,y_px}; realized source target_initial_scene_px
- **Runtime evidence:** implementation/phase1a-20260925/phase1a/phase1a-results.json (API/worker traces and geometry fixtures); original evidence retained in implementation/phase1a-20260925/baseline-docs/PS26169_COMPLIANCE_MATRIX.json
- **Test evidence:** scripts/fsoc-phase1a-check.mjs; exact executed checks/results in implementation/phase1a-20260925/phase1a/phase1a-results.json
- **Remaining gap/scope:** Random starts can be outside initial camera FOV; acquisition performance remains unverified.
- **Next action:** Keep entire-scene sampling; do not silently narrow starts to improve acquisition.
- **Risk:** High

## PS-12

**Straight line, circular, figure8, random selectable — PASS** (Phase0: PARTIAL; updated in Phase1A)

- **Implementation:** PS SceneTarget supplies constant-velocity straight line, circle, analytic figure8 and seeded piecewise-acceleration random motion; reflecting walls bound paths. Existing angular Target is unchanged.
- **Source files:** `src/components/mission/LiveBackendConsole.tsx`, `src/backend/schema.ts`, `src/backend/worker.ts`, `src/sim/target.ts`, `src/sim/scene.ts`, `src/sim/engine.ts`, `src/sim/detector.ts`, `src/sim/imageSynth.ts`
- **Configuration/API:** PS motion=linear|circular|figure8|random
- **Runtime evidence:** implementation/phase1a-20260925/phase1a/phase1a-results.json (API/worker traces and geometry fixtures); original evidence retained in implementation/phase1a-20260925/baseline-docs/PS26169_COMPLIANCE_MATRIX.json
- **Test evidence:** scripts/fsoc-phase1a-check.mjs; exact executed checks/results in implementation/phase1a-20260925/phase1a/phase1a-results.json
- **Remaining gap/scope:** Circle/figure8 analytic geometry applies before boundary reflection; reflected segments at walls are explicit. Speeds/amplitudes are documented engineering defaults, not PS-prescribed values.
- **Next action:** Preserve geometric oracle tests; qualify acquisition/tracking separately.
- **Risk:** Medium

## PS-13

**Max pan speed selectable5..10 deg/s, default5 — PARTIAL**

- **Implementation:** pan limit reaches actuator but PID/engine also capped by shared maxRate
- **Source files:** `src/components/mission/LiveBackendConsole.tsx`, `src/backend/schema.ts`, `src/backend/worker.ts`, `src/sim/camera.ts`, `src/sim/controller.ts`, `src/sim/engine.ts`
- **Configuration/API:** pan_rate_deg_s or fallback gimbal_rate_deg_s; accepted1..30
- **Runtime evidence:** Direct camera reaches10; engine with axes10/shared5 never commands above5
- **Test evidence:** ps-network [13,14] only under-limit case; source-probes saturation
- **Remaining gap/scope:** Independent higher setting ineffective unless shared cap also raised; PS range not enforced in profile
- **Next action:** Resolve effective per-axis limits once, feed PID/search/actuator; profile restrict5..10
- **Risk:** High

## PS-14

**Max tilt speed selectable5..10 deg/s, default5 — PARTIAL**

- **Implementation:** tilt limit reaches actuator but PID/engine also capped by shared maxRate
- **Source files:** `src/components/mission/LiveBackendConsole.tsx`, `src/backend/schema.ts`, `src/backend/worker.ts`, `src/sim/camera.ts`, `src/sim/controller.ts`, `src/sim/engine.ts`
- **Configuration/API:** tilt_rate_deg_s or fallback gimbal_rate_deg_s; accepted1..30
- **Runtime evidence:** Direct camera reaches10; engine with axes10/shared5 never commands above5
- **Test evidence:** ps-network [13,14] only under-limit case; source-probes saturation
- **Remaining gap/scope:** Independent higher setting ineffective unless shared cap also raised; PS range not enforced in profile
- **Next action:** Resolve effective per-axis limits once, feed PID/search/actuator; profile restrict5..10
- **Risk:** High

## PS-15

**Update interval >=20 Hz — PARTIAL**

- **Implementation:** One estimation/control/actuator update each simulation frame
- **Source files:** `src/backend/worker.ts`, `src/sim/engine.ts`, `src/backend/schema.ts`
- **Configuration/API:** fps >=20; same step for camera and control
- **Runtime evidence:** 240 updates in8 source seconds; wall overruns not logged
- **Test evidence:** ps-network [15] schema20accepted19rejected
- **Remaining gap/scope:** No independent control timestamps/deadline coverage; browser scheduling may discard accumulated time
- **Next action:** Log actual update cadence and define camera/control timing in profile
- **Risk:** Medium

## PS-16

**Acquisition <=2 sec — PARTIAL**

- **Implementation:** PerformanceLog first TRACKING timestamp from run start
- **Source files:** `src/lib/fsoc-scout/metrics.ts`, `src/sim/stateMachine.ts`, `src/sim/config.ts`, `src/backend/worker.ts`
- **Configuration/API:** State TRACKING; source time
- **Runtime evidence:** linear seeds1/42/4242:2.400/2.333/2.333s; square20/gaussian20/jitter10+ never lock in8s
- **Test evidence:** experiments; existing tests do not enforce2s across envelope
- **Remaining gap/scope:** Known default motion failures; no acquisition deadline failure classification in application
- **Next action:** Fix functional blockers and search/lock timing only with frozen regressions; record censored no-lock failure
- **Risk:** High

## PS-17

**Tracking error <=10 px — PARTIAL**

- **Implementation:** Separate centroid-vs-truth, centroid-vs-centre, truth-vs-centre; API tracking_error alias uses boresight mean
- **Source files:** `src/lib/fsoc-scout/metrics.ts`, `src/backend/server.ts`, `src/sim/stateMachine.ts`, `src/sim/config.ts`
- **Configuration/API:** centroidErrorPx / boresightOffsetPx / truthPointingErrorPx
- **Runtime evidence:** random seed1 locked pointing max10.629px; platform20 max17.019px; jitter20 centroid max12.121; raw salt max655.257
- **Test evidence:** experiments; no universal tracking-error gate
- **Remaining gap/scope:** PS statistic/window undefined; low centroid RMSE does not establish pointing accuracy; lockEnter0.11deg~17.6px at4degFOV
- **Next action:** Report all error families and valid populations; settle PS interpretation; validate maxima and locked/all-frame windows separately
- **Risk:** High

## PS-18

**Target loss <5% — PARTIAL**

- **Implementation:** Time-weighted non-TRACKING after first lock; null if never locked
- **Source files:** `src/lib/fsoc-scout/metrics.ts`, `src/sim/stateMachine.ts`
- **Configuration/API:** postAcquisitionLossPercent; lockRetentionPercent includes acquisition
- **Runtime evidence:** Clean scenarios0%; jitter5 40%; dropout1s13.596%; never-lock cases null
- **Test evidence:** scout metric arithmetic; experiments
- **Remaining gap/scope:** State loss is not truth-visible identity/frame loss; never-lock must not be treated as0loss
- **Next action:** Add visible-target loss/miss/identity measures and explicit never-acquired failure; retain current metric
- **Risk:** High

## PS-19

**Reacquisition <=1 sec — PARTIAL**

- **Implementation:** Loss starts first non-TRACKING after lock; ends next TRACKING; completed intervals plus pendingLoss
- **Source files:** `src/lib/fsoc-scout/metrics.ts`, `src/sim/stateMachine.ts`, `src/lib/fsoc-scout/video-tracker.ts`
- **Configuration/API:** max/meanReacquisitionSec; recoveryEvents
- **Runtime evidence:** 1s occlusion gives1.033333s total; detection-to-lock0.066667s; synthetic3s MP4 outage gives3.233333s
- **Test evidence:** scout arithmetic; real-laser synthetic; experiments
- **Remaining gap/scope:** Recovery-after-detection proxy differs from total loss; pending episodes not in max/mean
- **Next action:** Keep total, truth reappearance recovery, and unresolved duration separately; never substitute a proxy for PS result
- **Risk:** High

## PS-20

**Processing >=20 FPS — PARTIAL**

- **Implementation:** Core timed stages and wall throughput both reported
- **Source files:** `src/backend/worker.ts`, `src/lib/fsoc-scout/metrics.ts`, `src/lib/fsoc-scout/video-decoder.ts`
- **Configuration/API:** processingFps vs wallThroughputFps vs source fps
- **Runtime evidence:** 640x480 sigma/clear above20; combined-max core~20.1 and wall19.9973; realtime clean wall29.9; short runs only
- **Test evidence:** experiments; existing regressions test field/completion
- **Remaining gap/scope:** Core excludes decode/report/transport; JIT/warmup included inconsistently; no sustained repeated performance envelope
- **Next action:** Define source/core/end-to-end clocks; repeated sustained tests, percentile latency and explicit warmup policy
- **Risk:** High

## PS-21

**Salt & pepper (~10%), Gaussian, Poisson; one or more — PASS**

- **Implementation:** Ordered1..3 pixel noise stages executed before detector
- **Source files:** `src/components/mission/LiveBackendConsole.tsx`, `src/backend/schema.ts`, `src/backend/worker.ts`, `src/backend/pixels.ts`
- **Configuration/API:** noise object/list; sigma/probability/photons_per_dn
- **Runtime evidence:** Salt fraction and Poisson moments checked; all noise paths executed; raw salt detection fails independently
- **Test evidence:** backend statistical checks; ps-network; experiments
- **Remaining gap/scope:** Noise generation works; tracker robustness and intensity-unit ambiguity addressed separately
- **Next action:** Preserve generators and ordered composition; expand coverage
- **Risk:** Low

## PS-22

**Noise stddev max20 pixels, user-defined — PARTIAL**

- **Implementation:** Gaussian sigma0..20 in intensity DN; other distributions have distinct parameters; intrinsic3.2DN always present
- **Source files:** `src/backend/schema.ts`, `src/backend/pixels.ts`, `src/sim/imageSynth.ts`
- **Configuration/API:** noise.sigma only gaussian; probability or photons_per_dn for other kinds
- **Runtime evidence:** Flat-field sigma5/10/15/20 measured5.011/10.006/15.010/20.010DN
- **Test evidence:** source-probes; ps-network range acceptance
- **Remaining gap/scope:** Official pixel unit unresolved against DN code; no generic sigma; sigma0 is not noiseless engine
- **Next action:** Document unit discrepancy explicitly; preserve real units; calibrate per-distribution tests, do not invent pixel/DN equivalence
- **Risk:** High

## PS-23

**Camera jitter +/-20 px/frame max, user-defined — PARTIAL**

- **Implementation:** Independent per-frame uniform offset +/-A converted via atan into angular camera disturbance
- **Source files:** `src/components/mission/LiveBackendConsole.tsx`, `src/backend/schema.ts`, `src/backend/worker.ts`, `src/sim/engine.ts`
- **Configuration/API:** jitter_px_per_frame
- **Runtime evidence:** Seed42/A20 nominal offsets max19.958, consecutive change39.615; A10..20 no lock in8s
- **Test evidence:** extra-probes exact RNG expression; experiments; PS test only bounds schema
- **Remaining gap/scope:** Offset-vs-adjacent-displacement meaning ambiguous; no actual jitter telemetry; projection nonlinearity
- **Next action:** Define offset vs per-frame increment contract; record applied offsets and rendered displacements; bound required quantity
- **Risk:** High

## PS-24

**Clear/haze/fog/rain/low light; user-defined brightness/contrast reduction — PARTIAL**

- **Implementation:** Five fixed contrast/veil presets plus rain streaks
- **Source files:** `src/components/mission/LiveBackendConsole.tsx`, `src/backend/schema.ts`, `src/backend/pixels.ts`
- **Configuration/API:** atmosphere enum; no numeric contrast/brightness controls
- **Runtime evidence:** All five change pixels and run; flat-field means125/109/85/95.459/37.5
- **Test evidence:** backend pixel tests; source-probes; experiments
- **Remaining gap/scope:** User can choose presets but cannot define brightness/contrast reductions
- **Next action:** Expose bounded multipliers/offsets with current preset defaults and report effective values
- **Risk:** Medium

## PS-25

**Platform +/-20 px/frame; linear default/mandatory, others optional — PARTIAL**

- **Implementation:** Image formation offset; linear is sinusoidal x motion at0.5Hz; defaultnone; five optional patterns
- **Source files:** `src/components/mission/LiveBackendConsole.tsx`, `src/backend/schema.ts`, `src/backend/worker.ts`, `src/sim/engine.ts`
- **Configuration/API:** platform_motion.pattern/amplitude_px_per_frame
- **Runtime evidence:** linear20 nominal delta19.963px/frame; spiral20 reaches39.927; platform20 pointing max17.019
- **Test evidence:** extra-probes evaluates actual platformOffset source; experiments
- **Remaining gap/scope:** Defaultnone differs; optional spiral bound broken; actual projected displacement not recorded
- **Next action:** Default linear in profile (amplitude explicitly0 clean); correct per-frame bounds without removing patterns; log applied displacement
- **Risk:** High

## FN-01

**Configurable virtual environment — PASS** (Phase0: PARTIAL; updated in Phase1A)

- **Implementation:** Configurable scene extent, independent camera dimensions/FOV, target location/shape/size and motion are resolved through API-worker-engine-report.
- **Source files:** `src/backend/schema.ts`, `src/backend/worker.ts`, `src/sim/engine.ts`, `src/sim/scene.ts`, `src/sim/detector.ts`, `src/sim/imageSynth.ts`
- **Configuration/API:** GET /api/config profiles; POST /api/config/validate; POST /api/runs with profile
- **Runtime evidence:** implementation/phase1a-20260925/phase1a/phase1a-results.json (API/worker traces and geometry fixtures); original evidence retained in implementation/phase1a-20260925/baseline-docs/PS26169_COMPLIANCE_MATRIX.json
- **Test evidence:** scripts/fsoc-phase1a-check.mjs; exact executed checks/results in implementation/phase1a-20260925/phase1a/phase1a-results.json
- **Remaining gap/scope:** Capability PASS for API profile; GUI profile picker/status is still missing.
- **Next action:** Connect UI in its authorized phase without substituting configured values for performance evidence.
- **Risk:** Medium

## FN-02

**One or more moving targets — PASS**

- **Implementation:** One truth target drives synthesized pixels
- **Source files:** `src/sim/target.ts`, `src/sim/imageSynth.ts`
- **Configuration/API:** Primary SIM: GUI toConfig -> POST runs/start -> worker -> telemetry/report
- **Runtime evidence:** backend/PS/experiment frame traces; SSE test where applicable
- **Test evidence:** backend-network; source trace
- **Remaining gap/scope:** Optional multi-target not required
- **Next action:** No functional rewrite needed
- **Risk:** Low

## FN-03

**Movable virtual camera — PASS**

- **Implementation:** Rate-limited actuator changes subsequent projections
- **Source files:** `src/sim/camera.ts`, `src/sim/engine.ts`
- **Configuration/API:** Primary SIM: GUI toConfig -> POST runs/start -> worker -> telemetry/report
- **Runtime evidence:** backend/PS/experiment frame traces; SSE test where applicable
- **Test evidence:** backend-network; source trace
- **Remaining gap/scope:** Performance/range gaps are separate rows
- **Next action:** No functional rewrite needed
- **Risk:** Low

## FN-04

**Automatic beacon detection — PASS**

- **Implementation:** Pixels -> clipped background -> threshold -> connected components -> selection
- **Source files:** `src/sim/detector.ts`, `src/sim/engine.ts`
- **Configuration/API:** Primary SIM: GUI toConfig -> POST runs/start -> worker -> telemetry/report
- **Runtime evidence:** backend/PS/experiment frame traces; SSE test where applicable
- **Test evidence:** backend-network; source trace
- **Remaining gap/scope:** Capability proven on scoped baseline; size20/noise failures remain
- **Next action:** No functional rewrite needed
- **Risk:** Low

## FN-05

**Continuous computer-vision tracking — PASS**

- **Implementation:** Accepted centroids -> Kalman -> state machine, coast on dropout
- **Source files:** `src/sim/estimator.ts`, `src/sim/stateMachine.ts`, `src/lib/fsoc-scout/video-tracker.ts`
- **Configuration/API:** Primary SIM: GUI toConfig -> POST runs/start -> worker -> telemetry/report
- **Runtime evidence:** backend/PS/experiment frame traces; SSE test where applicable
- **Test evidence:** backend-network; source trace
- **Remaining gap/scope:** Capability proven; no blanket retention/performance claim
- **Next action:** No functional rewrite needed
- **Risk:** Low

## FN-06

**Virtual camera control/repositioning — PASS**

- **Implementation:** PID plus feedforward, search, actuator integrated each frame
- **Source files:** `src/sim/controller.ts`, `src/sim/camera.ts`, `src/sim/engine.ts`
- **Configuration/API:** Primary SIM: GUI toConfig -> POST runs/start -> worker -> telemetry/report
- **Runtime evidence:** backend/PS/experiment frame traces; SSE test where applicable
- **Test evidence:** backend-network; source trace
- **Remaining gap/scope:** Independent rate-limit integration requires repair
- **Next action:** No functional rewrite needed
- **Risk:** Low

## FN-07

**Disturbance generation — PASS**

- **Implementation:** Image noise, camera/platform offsets, atmospheric/vibration/gust models
- **Source files:** `src/backend/pixels.ts`, `src/backend/worker.ts`, `src/sim/disturbances.ts`
- **Configuration/API:** Primary SIM: GUI toConfig -> POST runs/start -> worker -> telemetry/report
- **Runtime evidence:** backend/PS/experiment frame traces; SSE test where applicable
- **Test evidence:** backend-network; source trace
- **Remaining gap/scope:** Bounds/defaults/user parameters gaps above
- **Next action:** No functional rewrite needed
- **Risk:** Low

## FN-08

**Real-time tracking statistics — PARTIAL**

- **Implementation:** Worker batches3frames -> manager -> SSE -> React; direct browser path separately
- **Source files:** `src/backend/worker.ts`, `src/backend/manager.ts`, `src/components/mission/LiveBackendConsole.tsx`
- **Configuration/API:** Primary SIM: GUI toConfig -> POST runs/start -> worker -> telemetry/report
- **Runtime evidence:** backend/PS/experiment frame traces; SSE test where applicable
- **Test evidence:** backend-network; source trace
- **Remaining gap/scope:** SSE exercised but browser display cadence not measured in Phase0; no compliance status panel
- **Next action:** Preserve functional path; close referenced specific gaps
- **Risk:** Medium

## B2-01

**Evaluator MP4 input around30FPS — PASS**

- **Implementation:** Multipart upload -> ffprobe PTS -> ffmpeg -> sequential Mp4FrameSource
- **Source files:** `src/backend/server.ts`, `src/backend/worker.ts`, `src/lib/fsoc-scout/frame-source.ts`, `src/lib/fsoc-scout/video-decoder.ts`
- **Configuration/API:** POST /api/video/analyze; <=1GiB default, <=600s
- **Runtime evidence:** 90-frame30FPS gray,270-frameRGB,rotation,VFR,4K fixtures complete
- **Test evidence:** backend/edge, frame-source, real-laser-synthetic, mp4-p0
- **Remaining gap/scope:** Observed fixtures establish ingestion capability; evaluator-specific files untested
- **Next action:** Retain path, extend evaluator fixture tests
- **Risk:** Low

## B2-02

**Bypass PTZ/virtual-camera source — PASS**

- **Implementation:** Recorded pixels use fixed projection; separate advisory gimbal never changes input
- **Source files:** `src/backend/worker.ts`, `src/lib/fsoc-scout/video-tracker.ts`
- **Configuration/API:** source.ptz_bypassed=true; advisory pan/tilt only
- **Runtime evidence:** 90frames at maxRate1vs30: same centroid/state despite different commands; off-centre beacon locks
- **Test evidence:** scout off-centre assertion; extra-probes
- **Remaining gap/scope:** Hosted path has different sampling; do not conflate with authoritative decoder
- **Next action:** Preserve bypass; add durable invariant regression
- **Risk:** Low

## B2-03

**Centroiding error and RMSE against evaluator references — PARTIAL**

- **Implementation:** VideoTracker accepts references but primary worker always passes undefined; older scout supports post-hoc references
- **Source files:** `src/lib/fsoc-scout/video-tracker.ts`, `src/backend/worker.ts`, `src/lib/fsoc-scout/runner.ts`, `src/app/api/fsoc/scout/route.ts`
- **Configuration/API:** No Fastify reference route; older action=references
- **Runtime evidence:** Primary MP4 report truth metrics null; scout reference scorer works; synthetic external scorer RMSE0.280382px
- **Test evidence:** scout pass; real-laser-synthetic external scoring
- **Remaining gap/scope:** Reference scorer not integrated with durable primary runs; scaling/rotation reference convention needs explicit mapping
- **Next action:** Port post-hoc scoring only, never truth into detector; retain labels/hash/source coordinates and regenerate derived report
- **Risk:** High

## B2-04

**Acquisition/reacquisition/lock retention/FPS evidence — PARTIAL**

- **Implementation:** PerformanceLog used by MP4 with image-association lock instead of pointing lock
- **Source files:** `src/lib/fsoc-scout/video-tracker.ts`, `src/lib/fsoc-scout/metrics.ts`, `src/backend/worker.ts`
- **Configuration/API:** metrics/report JSON/CSV/NDJSON
- **Runtime evidence:** Synthetic MP4 acq0.233333s,totalreacq3.233333s,retention61.481%; no false identity labels
- **Test evidence:** scout arithmetic; primary MP4 regressions
- **Remaining gap/scope:** Different lock semantics; no full evaluator reference/visibility scoring; acquisition starts normalized firstPTS
- **Next action:** Record metric-definition version, identity/visibility scope and all censored events
- **Risk:** High

## B2-05

**Full-screen MP4 coordinates retained for comparison — PARTIAL**

- **Implementation:** Default analysis cap2073600; source pixels/scale/rotation recorded; hosted path resizes and skips
- **Source files:** `src/lib/fsoc-scout/video-decoder.ts`, `src/backend/worker.ts`, `src/components/mission/HostedTrackingWorkspace.tsx`
- **Configuration/API:** FSOC_ANALYSIS_MAX_PIXELS; mapping source=(analysis+.5)/scale-.5
- **Runtime evidence:** 2000x2000 fixture analyzed1439x1439; source centroid mapping checked;4K scaled
- **Test evidence:** backend-edge, scout, mp4-p0
- **Remaining gap/scope:** Summary errors are analysis pixels; cap not in config_hash; hosted is not full-frame benchmark path
- **Next action:** Report native/source-coordinate accuracy; make scaling explicit in effective config, qualify native mode
- **Risk:** High

## DEL-01

**Standalone executable application — FAIL**

- **Implementation:** Next/Fastify Node launch scripts and Dockerfile; external Node/npm/ffmpeg dependencies
- **Source files:** `package.json`, `Dockerfile`, `scripts/fsoc-demo.mjs`, `scripts/fsoc-final-demo.mjs`
- **Configuration/API:** npm run demo/backend/build/start
- **Runtime evidence:** Source builds; no packaged standalone binary verified
- **Test evidence:** build/backend-build only
- **Remaining gap/scope:** No standalone executable deliverable located
- **Next action:** Package existing runtime and dependencies; clean-machine install/launch verification
- **Risk:** High

## DEL-02

**Complete modular documented source — PARTIAL**

- **Implementation:** Modular tracked TS/React/scripts/docs; local media symlinks external
- **Source files:** `package.json`, `src/backend`, `src/sim`, `README.md`
- **Configuration/API:** Git commit/archive/inventory
- **Runtime evidence:** Source archive frozen; build/typecheck pass; lint128errors
- **Test evidence:** source-inventory; build logs
- **Remaining gap/scope:** Lint and documentation drift; dataset symlink reproducibility incomplete
- **Next action:** Document dependencies/source routes; address relevant lint safely; separate media manifest
- **Risk:** Medium

## DEL-03

**Technical report about10-15pages covering architecture/methods/tests/performance — NOT VERIFIED**

- **Implementation:** Research page and engineering notes exist; no final report found in repository
- **Source files:** `src/app/research/page.tsx`, `docs`, `README.md`
- **Configuration/API:** Static results.generated.ts used on research page
- **Runtime evidence:** File inventory only
- **Test evidence:** No final report acceptance check
- **Remaining gap/scope:** No identified complete submission-ready10-15page artifact
- **Next action:** Assemble report from verified audit/evidence after compliance
- **Risk:** Low

## DEL-04

**User manual: installation/operation/configuration/GUI — PARTIAL**

- **Implementation:** README and multiple demo instructions exist
- **Source files:** `README.md`, `docs/FINAL_DEMO.md`, `FSOC_BACKEND_HANDOFF.md`
- **Configuration/API:** Multiple entry paths and environment flags
- **Runtime evidence:** Build/launch verified; manual clean-machine walkthrough not performed
- **Test evidence:** Partial operational test coverage
- **Remaining gap/scope:** No consolidated PS-oriented manual; source trace differs from old claims
- **Next action:** Consolidate existing docs and validate a fresh evaluator walkthrough
- **Risk:** Low

## DEL-05

**Automatic report duration/FPS/acquisition/mean/max error/retention/processing time — PASS**

- **Implementation:** Worker CSV/NDJSON; manager atomic JSON with definitions/units
- **Source files:** `src/backend/worker.ts`, `src/backend/manager.ts`, `src/backend/server.ts`, `src/lib/fsoc-scout/metrics.ts`
- **Configuration/API:** GET /api/runs/:id/report?format=json|csv|ndjson
- **Runtime evidence:** Reports generated and downloaded; frame counts match; absent truth stays null
- **Test evidence:** backend-network; ps-network; experiments
- **Remaining gap/scope:** Report capability passes; provenance/comparison completeness tracked U-04/B2-03
- **Next action:** Preserve report formats; add versioned evidence metadata
- **Risk:** Low

## U-01

**PS26169_COMPLIANCE auditable profile — PARTIAL** (Phase0: FAIL; updated in Phase1A)

- **Implementation:** PS26169_COMPLIANCE v1 is loadable/discoverable, with implemented Phase1A scene/target defaults and performance_status NOT VERIFIED.
- **Source files:** `configs/final-demo.json`, `src/backend/schema.ts`, `src/components/mission/LiveBackendConsole.tsx`, `src/backend/worker.ts`, `src/sim/scene.ts`, `src/sim/engine.ts`, `src/sim/detector.ts`, `src/sim/imageSynth.ts`
- **Configuration/API:** GET /api/config profiles.PS26169_COMPLIANCE; POST runs profile
- **Runtime evidence:** implementation/phase1a-20260925/phase1a/phase1a-results.json (API/worker traces and geometry fixtures); original evidence retained in implementation/phase1a-20260925/baseline-docs/PS26169_COMPLIANCE_MATRIX.json
- **Test evidence:** scripts/fsoc-phase1a-check.mjs; exact executed checks/results in implementation/phase1a-20260925/phase1a/phase1a-results.json
- **Remaining gap/scope:** Phase1A implemented. Control rate wiring, atmosphere parameters, full evidence contract and GUI status remain outside this batch.
- **Next action:** Extend the profile in subsequent explicitly authorized compliance batches.
- **Risk:** Medium

## U-02

**GUI category compliance status without fabricated PASS — FAIL**

- **Implementation:** No compliance status panel
- **Source files:** `src/components/mission/LiveBackendConsole.tsx`, `src/app/dashboard/page.tsx`
- **Configuration/API:** No category evidence endpoint
- **Runtime evidence:** Source trace only
- **Test evidence:** No compliance UI test
- **Remaining gap/scope:** No evidence-bound category status model
- **Next action:** Compute categories from requirement/evidence results; performance NOT VERIFIED until qualified; show known failures
- **Risk:** Low

## U-03

**Deterministic comprehensive PS compliance suite — PARTIAL** (Phase0: PARTIAL; updated in Phase1A)

- **Implementation:** New executable Phase1A suite supplements unchanged legacy regressions; full118-family Phase0 plan remains declarative.
- **Source files:** `scripts/fsoc-ps-check.mjs`, `scripts/fsoc-backend-check.mjs`, `src/backend/schema.ts`, `src/backend/worker.ts`, `src/sim/scene.ts`, `src/sim/engine.ts`, `src/sim/detector.ts`, `src/sim/imageSynth.ts`
- **Configuration/API:** Ad-hoc Node scripts; no npm test script
- **Runtime evidence:** implementation/phase1a-20260925/phase1a/phase1a-results.json (API/worker traces and geometry fixtures); original evidence retained in implementation/phase1a-20260925/baseline-docs/PS26169_COMPLIANCE_MATRIX.json
- **Test evidence:** scripts/fsoc-phase1a-check.mjs; exact executed checks/results in implementation/phase1a-20260925/phase1a/phase1a-results.json
- **Remaining gap/scope:** Only Phase1A is qualified; broad disturbance/performance/Benchmark2 cases are still planned.
- **Next action:** Implement remaining case families with the corresponding later compliance batches.
- **Risk:** Medium

## U-04

**Reproducible complete evidence manifest for every benchmark — PARTIAL** (Phase0: PARTIAL; updated in Phase1A)

- **Implementation:** PS runs retain scene/profile/version/FOV/focal lengths, realized start, scene truth and camera positions alongside existing config hash and engine version. Engine fingerprint now includes scene.ts. Implementation bundle adds source/build hashes and run provenance.
- **Source files:** `src/backend/manager.ts`, `src/backend/worker.ts`, `src/lib/fsoc-scout/metrics.ts`, `src/backend/schema.ts`, `src/sim/scene.ts`, `src/sim/engine.ts`, `src/sim/detector.ts`, `src/sim/imageSynth.ts`
- **Configuration/API:** RunRecord + schema_version2 JSON
- **Runtime evidence:** implementation/phase1a-20260925/phase1a/phase1a-results.json (API/worker traces and geometry fixtures); original evidence retained in implementation/phase1a-20260925/baseline-docs/PS26169_COMPLIANCE_MATRIX.json
- **Test evidence:** scripts/fsoc-phase1a-check.mjs; exact executed checks/results in implementation/phase1a-20260925/phase1a/phase1a-results.json
- **Remaining gap/scope:** Full automatic git/environment/input/scoring-clock provenance for every production benchmark is not yet implemented.
- **Next action:** Preserve Phase1A bundle; complete automatic provenance in the reporting batch.
- **Risk:** Medium

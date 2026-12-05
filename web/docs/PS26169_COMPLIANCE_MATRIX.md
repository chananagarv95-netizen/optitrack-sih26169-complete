# SIH26169 compliance matrix — Phase 1B

Immutable baseline: `f310d486172fdcbfe99a817a3b0b39301a8abc31`. Phase1A and Phase1B source changes remain uncommitted. [Phase1B implementation and evidence](implementation/phase1b-20260925/README.md). [Accepted Phase1A matrix](implementation/phase1b-20260925/accepted-docs/PS26169_COMPLIANCE_MATRIX.md).

Authority: [preserved official PS26169 text](audit/ps26169-20260924T192532Z-f310d486/official.txt), PDF SHA-256 `e0b06482ee8ea9b1fbc1fa04f2ae5df161b7427617ac16f15ff23cd125f65d41`.

Primary local Fastify PS26169 profile and durable MP4 path. Functional contracts verified on deterministic/generated fixtures; official evaluator and hardware unverified. Overall performance NOT VERIFIED.

**PASS** means the stated functional scope is evidenced. **PARTIAL** means a requirement still has a documented gap. **NOT VERIFIED** means the necessary evidence is absent. Infrastructure and reference-coverage PASS do not establish SIH performance PASS. Historical performance counterexamples remain valid evidence.

All47 rows: PASS=24, PARTIAL=21, FAIL=1, NOT VERIFIED=1. Official25 parameter rows: PASS=13, PARTIAL=12.

Phase1B promotions: PS-13 and PS-14 PARTIAL → PASS; U-02 FAIL → PASS. B2-03/B2-05 remain PARTIAL despite working scoring infrastructure because evaluator qualification is absent. All performance rows remain PARTIAL; overall performance remains **NOT VERIFIED**.

[Machine-readable matrix](PS26169_COMPLIANCE_MATRIX.json). Unchanged historical evidence references resolve under `docs/audit/ps26169-20260924T192532Z-f310d486/`.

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
| [PS-13](#ps-13) | Control | Max pan speed selectable5..10 deg/s, default5 | **PASS** |
| [PS-14](#ps-14) | Control | Max tilt speed selectable5..10 deg/s, default5 | **PASS** |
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
| [U-02](#u-02) | Phase1 contract | GUI category compliance status without fabricated PASS | **PASS** |
| [U-03](#u-03) | Phase1 contract | Deterministic comprehensive PS compliance suite | **PARTIAL** |
| [U-04](#u-04) | Phase1 contract | Reproducible complete evidence manifest for every benchmark | **PARTIAL** |

## PS-01

**Virtual screen minimum 2000 x 2000 pixels — PASS**

Phase1A status: PASS; updated in Phase1B.

- **Implementation:** Accepted Phase1A reference-plane/pinhole design retained. Independent scene width/height, sensor width/height and FOV X/Y are exercised in wide and tall configurations; GUI submits and executes 3000x2200 scene / 800x300 camera / 8x2 degree FOV with centred camera.
- **Source files:** `src/backend/schema.ts`, `src/sim/camera.ts`, `src/sim/imageSynth.ts`, `src/backend/worker.ts`, `src/sim/scene.ts`, `src/sim/engine.ts`, `src/sim/detector.ts`, `src/sim/camera-source.ts`, `src/sim/perception.ts`, `src/lib/fsoc-scout/scenario-form.ts`, `src/components/mission/LiveBackendConsole.tsx`
- **Configuration/API:** scene.width_px/height_px; resolution.width/height; fov_deg.x/y; GUI Synthetic -> PS26169 compliance
- **Runtime evidence:** implementation/phase1b-20260925/batch-d-contract/runtime-summary.json; implementation/phase1b-20260925/resumed-browser/browser-results.json; exact artifacts in implementation/phase1b-20260925/run-provenance.json
- **Test evidence:** scripts/fsoc-phase1b-check.mjs; implementation/phase1b-20260925/batch-d-contract/results.json; scripts/fsoc-phase1b-browser-check.mjs; implementation/phase1b-20260925/resumed-browser/browser-results.json
- **Remaining gap/scope:** Functional contract PASS on primary local Fastify PS profile. Camera timing and performance are separate; recorded-video angular FOV remains an uncalibrated user assumption.
- **Next action:** Preserve the verified contract; qualify the remaining scope separately.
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

Phase1A status: PASS; updated in Phase1B.

- **Implementation:** Accepted Phase1A reference-plane/pinhole design retained. Independent scene width/height, sensor width/height and FOV X/Y are exercised in wide and tall configurations; GUI submits and executes 3000x2200 scene / 800x300 camera / 8x2 degree FOV with centred camera.
- **Source files:** `src/components/mission/LiveBackendConsole.tsx`, `src/backend/schema.ts`, `src/backend/worker.ts`, `src/sim/camera.ts`, `src/sim/camera-source.ts`, `src/sim/perception.ts`, `src/lib/fsoc-scout/scenario-form.ts`
- **Configuration/API:** scene.width_px/height_px; resolution.width/height; fov_deg.x/y; GUI Synthetic -> PS26169 compliance
- **Runtime evidence:** implementation/phase1b-20260925/batch-d-contract/runtime-summary.json; implementation/phase1b-20260925/resumed-browser/browser-results.json; exact artifacts in implementation/phase1b-20260925/run-provenance.json
- **Test evidence:** scripts/fsoc-phase1b-check.mjs; implementation/phase1b-20260925/batch-d-contract/results.json; scripts/fsoc-phase1b-browser-check.mjs; implementation/phase1b-20260925/resumed-browser/browser-results.json
- **Remaining gap/scope:** Functional contract PASS on primary local Fastify PS profile. Camera timing and performance are separate; recorded-video angular FOV remains an uncalibrated user assumption.
- **Next action:** Preserve the verified contract; qualify the remaining scope separately.
- **Risk:** Low

## PS-04

**FOV user-defined, default 4 x 3 degrees — PASS**

Phase1A status: PASS; updated in Phase1B.

- **Implementation:** Accepted Phase1A reference-plane/pinhole design retained. Independent scene width/height, sensor width/height and FOV X/Y are exercised in wide and tall configurations; GUI submits and executes 3000x2200 scene / 800x300 camera / 8x2 degree FOV with centred camera.
- **Source files:** `src/components/mission/LiveBackendConsole.tsx`, `src/backend/schema.ts`, `src/backend/worker.ts`, `src/sim/camera.ts`, `src/sim/camera-source.ts`, `src/sim/perception.ts`, `src/lib/fsoc-scout/scenario-form.ts`
- **Configuration/API:** scene.width_px/height_px; resolution.width/height; fov_deg.x/y; GUI Synthetic -> PS26169 compliance
- **Runtime evidence:** implementation/phase1b-20260925/batch-d-contract/runtime-summary.json; implementation/phase1b-20260925/resumed-browser/browser-results.json; exact artifacts in implementation/phase1b-20260925/run-provenance.json
- **Test evidence:** scripts/fsoc-phase1b-check.mjs; implementation/phase1b-20260925/batch-d-contract/results.json; scripts/fsoc-phase1b-browser-check.mjs; implementation/phase1b-20260925/resumed-browser/browser-results.json
- **Remaining gap/scope:** Functional contract PASS on primary local Fastify PS profile. Camera timing and performance are separate; recorded-video angular FOV remains an uncalibrated user assumption.
- **Next action:** Preserve the verified contract; qualify the remaining scope separately.
- **Risk:** Low

## PS-05

**Camera update >=30 Hz — PARTIAL**

Phase1A status: PARTIAL; updated in Phase1B.

- **Implementation:** PS source cadence is configured30..60Hz; normalized frames retain source timestamp, frame ID, dimensions, duration and predictor dt. Synthetic rendering, MP4 and the existing capture adapter implement the shared frame boundary. Control runs once per processed frame.
- **Source files:** `src/backend/schema.ts`, `src/backend/worker.ts`, `src/hooks/useTrackingSim.ts`, `src/sim/scene.ts`, `src/sim/engine.ts`, `src/sim/detector.ts`, `src/sim/imageSynth.ts`, `src/sim/camera-source.ts`, `src/lib/fsoc-scout/frame-source.ts`
- **Configuration/API:** fps; realtime
- **Runtime evidence:** implementation/phase1b-20260925/batch-d-contract/runtime-summary.json; implementation/phase1b-20260925/resumed-browser/browser-results.json; exact artifacts in implementation/phase1b-20260925/run-provenance.json
- **Test evidence:** scripts/fsoc-phase1b-check.mjs; implementation/phase1b-20260925/batch-d-contract/results.json; scripts/fsoc-phase1b-browser-check.mjs; implementation/phase1b-20260925/resumed-browser/browser-results.json
- **Remaining gap/scope:** Source-time cadence and timestamp preservation tested. Sustained arrival deadlines, physical camera cadence and full-load control scheduling remain unqualified.
- **Next action:** Preserve the verified contract; qualify the remaining scope separately.
- **Risk:** Medium

## PS-06

**Initial camera at centre of screen — PASS**

Phase1A status: PASS; updated in Phase1B.

- **Implementation:** Accepted Phase1A reference-plane/pinhole design retained. Independent scene width/height, sensor width/height and FOV X/Y are exercised in wide and tall configurations; GUI submits and executes 3000x2200 scene / 800x300 camera / 8x2 degree FOV with centred camera.
- **Source files:** `src/sim/camera.ts`, `src/sim/engine.ts`, `src/backend/schema.ts`, `src/backend/worker.ts`, `src/sim/scene.ts`, `src/sim/detector.ts`, `src/sim/imageSynth.ts`, `src/sim/camera-source.ts`, `src/sim/perception.ts`, `src/lib/fsoc-scout/scenario-form.ts`, `src/components/mission/LiveBackendConsole.tsx`
- **Configuration/API:** scene.width_px/height_px; resolution.width/height; fov_deg.x/y; GUI Synthetic -> PS26169 compliance
- **Runtime evidence:** implementation/phase1b-20260925/batch-d-contract/runtime-summary.json; implementation/phase1b-20260925/resumed-browser/browser-results.json; exact artifacts in implementation/phase1b-20260925/run-provenance.json
- **Test evidence:** scripts/fsoc-phase1b-check.mjs; implementation/phase1b-20260925/batch-d-contract/results.json; scripts/fsoc-phase1b-browser-check.mjs; implementation/phase1b-20260925/resumed-browser/browser-results.json
- **Remaining gap/scope:** Functional contract PASS on primary local Fastify PS profile. Camera timing and performance are separate; recorded-video angular FOV remains an uncalibrated user assumption.
- **Next action:** Preserve the verified contract; qualify the remaining scope separately.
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

**Configurable shape; default square — PASS**

- **Implementation:** PS profile defaults to square and permits circle; legacy Gaussian/square/circle remain supported. Geometry-specific detector validates configured shape/extent.
- **Source files:** `src/components/mission/LiveBackendConsole.tsx`, `src/backend/schema.ts`, `src/sim/imageSynth.ts`, `src/backend/worker.ts`, `src/sim/scene.ts`, `src/sim/engine.ts`, `src/sim/detector.ts`
- **Configuration/API:** PS target.shape=square|circle; square default
- **Runtime evidence:** implementation/phase1a-20260925/phase1a/phase1a-results.json (API/worker traces and geometry fixtures); original evidence retained in implementation/phase1a-20260925/baseline-docs/PS26169_COMPLIANCE_MATRIX.json
- **Test evidence:** scripts/fsoc-phase1a-check.mjs; exact executed checks/results in implementation/phase1a-20260925/phase1a/phase1a-results.json
- **Remaining gap/scope:** Qualified geometric fixtures only; no claim for arbitrary shapes or all disturbance combinations.
- **Next action:** Preserve Gaussian detector defaults and negative distractor coverage.
- **Risk:** High

## PS-10

**5-20 x 5-20 px, default10x10 — PARTIAL**

- **Implementation:** PS square size is integer5..20, default10. Half-open support fixes inclusive-edge extra pixels. All16 sizes render/detect; configured geometry replaces the incompatible Gaussian width gate for geometric targets.
- **Source files:** `src/backend/schema.ts`, `src/sim/imageSynth.ts`, `src/sim/detector.ts`, `src/sim/config.ts`, `src/backend/worker.ts`, `src/sim/scene.ts`, `src/sim/engine.ts`
- **Configuration/API:** PS target.size_px (equal width/height); legacy scalar remains accepted
- **Runtime evidence:** implementation/phase1a-20260925/phase1a/phase1a-results.json (API/worker traces and geometry fixtures); original evidence retained in implementation/phase1a-20260925/baseline-docs/PS26169_COMPLIANCE_MATRIX.json
- **Test evidence:** scripts/fsoc-phase1a-check.mjs; exact executed checks/results in implementation/phase1a-20260925/phase1a/phase1a-results.json
- **Remaining gap/scope:** Requested square5x5..20x20 contract verified. Independent rectangular width/height remains absent, so the broader Phase0 requirement row remains PARTIAL. Target size is sensor pixels before exposure smear, not a constant physical object size on the reference plane.
- **Next action:** If independent rectangular extents are required for full PS interpretation, add them in a separately authorized batch; preserve all square evidence.
- **Risk:** High

## PS-11

**Configurable initial location; default random — PASS**

- **Implementation:** Seeded random initial centres cover the whole scene with a half-size boundary margin; explicit scene x/y accepted. Separate RNG streams for start and random motion.
- **Source files:** `src/components/mission/LiveBackendConsole.tsx`, `src/backend/schema.ts`, `src/backend/worker.ts`, `src/sim/target.ts`, `src/sim/scene.ts`, `src/sim/engine.ts`, `src/sim/detector.ts`, `src/sim/imageSynth.ts`
- **Configuration/API:** target.initial_location={mode:random} or {mode:position,x_px,y_px}; realized source target_initial_scene_px
- **Runtime evidence:** implementation/phase1a-20260925/phase1a/phase1a-results.json (API/worker traces and geometry fixtures); original evidence retained in implementation/phase1a-20260925/baseline-docs/PS26169_COMPLIANCE_MATRIX.json
- **Test evidence:** scripts/fsoc-phase1a-check.mjs; exact executed checks/results in implementation/phase1a-20260925/phase1a/phase1a-results.json
- **Remaining gap/scope:** Random starts can be outside initial camera FOV; acquisition performance remains unverified.
- **Next action:** Keep entire-scene sampling; do not silently narrow starts to improve acquisition.
- **Risk:** High

## PS-12

**Straight line, circular, figure8, random selectable — PASS**

- **Implementation:** PS SceneTarget supplies constant-velocity straight line, circle, analytic figure8 and seeded piecewise-acceleration random motion; reflecting walls bound paths. Existing angular Target is unchanged.
- **Source files:** `src/components/mission/LiveBackendConsole.tsx`, `src/backend/schema.ts`, `src/backend/worker.ts`, `src/sim/target.ts`, `src/sim/scene.ts`, `src/sim/engine.ts`, `src/sim/detector.ts`, `src/sim/imageSynth.ts`
- **Configuration/API:** PS motion=linear|circular|figure8|random
- **Runtime evidence:** implementation/phase1a-20260925/phase1a/phase1a-results.json (API/worker traces and geometry fixtures); original evidence retained in implementation/phase1a-20260925/baseline-docs/PS26169_COMPLIANCE_MATRIX.json
- **Test evidence:** scripts/fsoc-phase1a-check.mjs; exact executed checks/results in implementation/phase1a-20260925/phase1a/phase1a-results.json
- **Remaining gap/scope:** Circle/figure8 analytic geometry applies before boundary reflection; reflected segments at walls are explicit. Speeds/amplitudes are documented engineering defaults, not PS-prescribed values.
- **Next action:** Preserve geometric oracle tests; qualify acquisition/tracking separately.
- **Risk:** Medium

## PS-13

**Max pan speed selectable5..10 deg/s, default5 — PASS**

Phase1A status: PARTIAL; updated in Phase1B.

- **Implementation:** PS profile validates independent pan/tilt limits 5..10 deg/s; null inherits shared default5. Controller anti-windup uses each axis cap, removing the shared5 cap that suppressed a higher selected axis. Actuator stage records raw request, rate-limited and applied rates; per-axis acceleration defaults110 deg/s² are explicit.
- **Source files:** `src/components/mission/LiveBackendConsole.tsx`, `src/backend/schema.ts`, `src/backend/worker.ts`, `src/sim/camera.ts`, `src/sim/controller.ts`, `src/sim/engine.ts`, `src/sim/actuator.ts`, `src/lib/fsoc-scout/video-tracker.ts`
- **Configuration/API:** pan_rate_deg_s, tilt_rate_deg_s, pan_acceleration_deg_s2, tilt_acceleration_deg_s2; telemetry.actuation
- **Runtime evidence:** implementation/phase1b-20260925/batch-d-contract/runtime-summary.json; implementation/phase1b-20260925/resumed-browser/browser-results.json; exact artifacts in implementation/phase1b-20260925/run-provenance.json
- **Test evidence:** scripts/fsoc-phase1b-check.mjs; implementation/phase1b-20260925/batch-d-contract/results.json; scripts/fsoc-phase1b-browser-check.mjs; implementation/phase1b-20260925/resumed-browser/browser-results.json
- **Remaining gap/scope:** PASS for virtual per-axis rate limits, including saturation, reversal and boundary inputs. Hardware response and complete wall-clock timing remain NOT VERIFIED. Scene position clamping is a separate preserved boundary action after virtual rate dynamics.
- **Next action:** Preserve the verified contract; qualify the remaining scope separately.
- **Risk:** High

## PS-14

**Max tilt speed selectable5..10 deg/s, default5 — PASS**

Phase1A status: PARTIAL; updated in Phase1B.

- **Implementation:** PS profile validates independent pan/tilt limits 5..10 deg/s; null inherits shared default5. Controller anti-windup uses each axis cap, removing the shared5 cap that suppressed a higher selected axis. Actuator stage records raw request, rate-limited and applied rates; per-axis acceleration defaults110 deg/s² are explicit.
- **Source files:** `src/components/mission/LiveBackendConsole.tsx`, `src/backend/schema.ts`, `src/backend/worker.ts`, `src/sim/camera.ts`, `src/sim/controller.ts`, `src/sim/engine.ts`, `src/sim/actuator.ts`, `src/lib/fsoc-scout/video-tracker.ts`
- **Configuration/API:** pan_rate_deg_s, tilt_rate_deg_s, pan_acceleration_deg_s2, tilt_acceleration_deg_s2; telemetry.actuation
- **Runtime evidence:** implementation/phase1b-20260925/batch-d-contract/runtime-summary.json; implementation/phase1b-20260925/resumed-browser/browser-results.json; exact artifacts in implementation/phase1b-20260925/run-provenance.json
- **Test evidence:** scripts/fsoc-phase1b-check.mjs; implementation/phase1b-20260925/batch-d-contract/results.json; scripts/fsoc-phase1b-browser-check.mjs; implementation/phase1b-20260925/resumed-browser/browser-results.json
- **Remaining gap/scope:** PASS for virtual per-axis rate limits, including saturation, reversal and boundary inputs. Hardware response and complete wall-clock timing remain NOT VERIFIED. Scene position clamping is a separate preserved boundary action after virtual rate dynamics.
- **Next action:** Preserve the verified contract; qualify the remaining scope separately.
- **Risk:** High

## PS-15

**Update interval >=20 Hz — PARTIAL**

Phase1A status: PARTIAL; updated in Phase1B.

- **Implementation:** PS source cadence is configured30..60Hz; normalized frames retain source timestamp, frame ID, dimensions, duration and predictor dt. Synthetic rendering, MP4 and the existing capture adapter implement the shared frame boundary. Control runs once per processed frame.
- **Source files:** `src/backend/worker.ts`, `src/sim/engine.ts`, `src/backend/schema.ts`, `src/sim/camera-source.ts`, `src/lib/fsoc-scout/frame-source.ts`
- **Configuration/API:** fps >=20; same step for camera and control
- **Runtime evidence:** implementation/phase1b-20260925/batch-d-contract/runtime-summary.json; implementation/phase1b-20260925/resumed-browser/browser-results.json; exact artifacts in implementation/phase1b-20260925/run-provenance.json
- **Test evidence:** scripts/fsoc-phase1b-check.mjs; implementation/phase1b-20260925/batch-d-contract/results.json; scripts/fsoc-phase1b-browser-check.mjs; implementation/phase1b-20260925/resumed-browser/browser-results.json
- **Remaining gap/scope:** Source-time cadence and timestamp preservation tested. Sustained arrival deadlines, physical camera cadence and full-load control scheduling remain unqualified.
- **Next action:** Preserve the verified contract; qualify the remaining scope separately.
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

Phase1A status: PARTIAL; updated in Phase1B.

- **Implementation:** Existing acquisition/state-lock/recovery reporting retained. Reports add explicit loss-event and missing-detection counts; post-hoc reference scoring separately records visible-reference detection/misses, contiguous miss events and detections during labelled invisibility.
- **Source files:** `src/lib/fsoc-scout/metrics.ts`, `src/sim/stateMachine.ts`, `src/lib/fsoc-scout/reference-scoring.ts`, `src/backend/manager.ts`
- **Configuration/API:** postAcquisitionLossPercent; lockRetentionPercent includes acquisition
- **Runtime evidence:** implementation/phase1b-20260925/batch-d-contract/runtime-summary.json; implementation/phase1b-20260925/resumed-browser/browser-results.json; exact artifacts in implementation/phase1b-20260925/run-provenance.json
- **Test evidence:** scripts/fsoc-phase1b-check.mjs; implementation/phase1b-20260925/batch-d-contract/results.json; scripts/fsoc-phase1b-browser-check.mjs; implementation/phase1b-20260925/resumed-browser/browser-results.json
- **Remaining gap/scope:** State loss and reference-visible misses have distinct denominators. Pending recovery remains explicit; no complete SIH loss/reacquisition acceptance campaign. Historical performance counterexamples remain evidence.
- **Next action:** Preserve the verified contract; qualify the remaining scope separately.
- **Risk:** High

## PS-19

**Reacquisition <=1 sec — PARTIAL**

Phase1A status: PARTIAL; updated in Phase1B.

- **Implementation:** Existing acquisition/state-lock/recovery reporting retained. Reports add explicit loss-event and missing-detection counts; post-hoc reference scoring separately records visible-reference detection/misses, contiguous miss events and detections during labelled invisibility.
- **Source files:** `src/lib/fsoc-scout/metrics.ts`, `src/sim/stateMachine.ts`, `src/lib/fsoc-scout/video-tracker.ts`, `src/lib/fsoc-scout/reference-scoring.ts`, `src/backend/manager.ts`
- **Configuration/API:** max/meanReacquisitionSec; recoveryEvents
- **Runtime evidence:** implementation/phase1b-20260925/batch-d-contract/runtime-summary.json; implementation/phase1b-20260925/resumed-browser/browser-results.json; exact artifacts in implementation/phase1b-20260925/run-provenance.json
- **Test evidence:** scripts/fsoc-phase1b-check.mjs; implementation/phase1b-20260925/batch-d-contract/results.json; scripts/fsoc-phase1b-browser-check.mjs; implementation/phase1b-20260925/resumed-browser/browser-results.json
- **Remaining gap/scope:** State loss and reference-visible misses have distinct denominators. Pending recovery remains explicit; no complete SIH loss/reacquisition acceptance campaign. Historical performance counterexamples remain evidence.
- **Next action:** Preserve the verified contract; qualify the remaining scope separately.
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

Phase1A status: PASS; updated in Phase1B.

- **Implementation:** Existing disturbance models preserved and their injection order documented/tested. Reports identify pointing offsets, atmosphere/noise pixel stages, beacon-only occlusion, optical glint and seeded gust/AoA effects. Per-frame telemetry records jitter/platform offsets and applied base/AoA truth for evidence only.
- **Source files:** `src/components/mission/LiveBackendConsole.tsx`, `src/backend/schema.ts`, `src/backend/worker.ts`, `src/backend/pixels.ts`, `src/backend/disturbance-contract.ts`, `src/sim/engine.ts`
- **Configuration/API:** Existing noise/jitter/atmosphere/platform/vibration/gust/glint/occlusion controls; source.disturbance_semantics; telemetry.disturbance_input
- **Runtime evidence:** implementation/phase1b-20260925/batch-d-contract/runtime-summary.json; implementation/phase1b-20260925/resumed-browser/browser-results.json; exact artifacts in implementation/phase1b-20260925/run-provenance.json
- **Test evidence:** scripts/fsoc-phase1b-check.mjs; implementation/phase1b-20260925/batch-d-contract/results.json; scripts/fsoc-phase1b-browser-check.mjs; implementation/phase1b-20260925/resumed-browser/browser-results.json
- **Remaining gap/scope:** Noise uses DN/probability/photons-per-DN, not a resolved generic pixel sigma. Jitter is +/-J per-axis excursion, so adjacent changes can approach2J. Atmosphere offers fixed presets, not independent brightness/contrast controls. Platform default remains none; optional spiral can exceed nominal displacement. Full combined robustness and exact off-axis displacement remain unqualified.
- **Next action:** Preserve the verified contract; qualify the remaining scope separately.
- **Risk:** Low

## PS-22

**Noise stddev max20 pixels, user-defined — PARTIAL**

Phase1A status: PARTIAL; updated in Phase1B.

- **Implementation:** Existing disturbance models preserved and their injection order documented/tested. Reports identify pointing offsets, atmosphere/noise pixel stages, beacon-only occlusion, optical glint and seeded gust/AoA effects. Per-frame telemetry records jitter/platform offsets and applied base/AoA truth for evidence only.
- **Source files:** `src/backend/schema.ts`, `src/backend/pixels.ts`, `src/sim/imageSynth.ts`, `src/backend/disturbance-contract.ts`, `src/backend/worker.ts`, `src/sim/engine.ts`
- **Configuration/API:** Existing noise/jitter/atmosphere/platform/vibration/gust/glint/occlusion controls; source.disturbance_semantics; telemetry.disturbance_input
- **Runtime evidence:** implementation/phase1b-20260925/batch-d-contract/runtime-summary.json; implementation/phase1b-20260925/resumed-browser/browser-results.json; exact artifacts in implementation/phase1b-20260925/run-provenance.json
- **Test evidence:** scripts/fsoc-phase1b-check.mjs; implementation/phase1b-20260925/batch-d-contract/results.json; scripts/fsoc-phase1b-browser-check.mjs; implementation/phase1b-20260925/resumed-browser/browser-results.json
- **Remaining gap/scope:** Noise uses DN/probability/photons-per-DN, not a resolved generic pixel sigma. Jitter is +/-J per-axis excursion, so adjacent changes can approach2J. Atmosphere offers fixed presets, not independent brightness/contrast controls. Platform default remains none; optional spiral can exceed nominal displacement. Full combined robustness and exact off-axis displacement remain unqualified.
- **Next action:** Preserve the verified contract; qualify the remaining scope separately.
- **Risk:** High

## PS-23

**Camera jitter +/-20 px/frame max, user-defined — PARTIAL**

Phase1A status: PARTIAL; updated in Phase1B.

- **Implementation:** Existing disturbance models preserved and their injection order documented/tested. Reports identify pointing offsets, atmosphere/noise pixel stages, beacon-only occlusion, optical glint and seeded gust/AoA effects. Per-frame telemetry records jitter/platform offsets and applied base/AoA truth for evidence only.
- **Source files:** `src/components/mission/LiveBackendConsole.tsx`, `src/backend/schema.ts`, `src/backend/worker.ts`, `src/sim/engine.ts`, `src/backend/disturbance-contract.ts`
- **Configuration/API:** Existing noise/jitter/atmosphere/platform/vibration/gust/glint/occlusion controls; source.disturbance_semantics; telemetry.disturbance_input
- **Runtime evidence:** implementation/phase1b-20260925/batch-d-contract/runtime-summary.json; implementation/phase1b-20260925/resumed-browser/browser-results.json; exact artifacts in implementation/phase1b-20260925/run-provenance.json
- **Test evidence:** scripts/fsoc-phase1b-check.mjs; implementation/phase1b-20260925/batch-d-contract/results.json; scripts/fsoc-phase1b-browser-check.mjs; implementation/phase1b-20260925/resumed-browser/browser-results.json
- **Remaining gap/scope:** Noise uses DN/probability/photons-per-DN, not a resolved generic pixel sigma. Jitter is +/-J per-axis excursion, so adjacent changes can approach2J. Atmosphere offers fixed presets, not independent brightness/contrast controls. Platform default remains none; optional spiral can exceed nominal displacement. Full combined robustness and exact off-axis displacement remain unqualified.
- **Next action:** Preserve the verified contract; qualify the remaining scope separately.
- **Risk:** High

## PS-24

**Clear/haze/fog/rain/low light; user-defined brightness/contrast reduction — PARTIAL**

Phase1A status: PARTIAL; updated in Phase1B.

- **Implementation:** Existing disturbance models preserved and their injection order documented/tested. Reports identify pointing offsets, atmosphere/noise pixel stages, beacon-only occlusion, optical glint and seeded gust/AoA effects. Per-frame telemetry records jitter/platform offsets and applied base/AoA truth for evidence only.
- **Source files:** `src/components/mission/LiveBackendConsole.tsx`, `src/backend/schema.ts`, `src/backend/pixels.ts`, `src/backend/disturbance-contract.ts`, `src/backend/worker.ts`, `src/sim/engine.ts`
- **Configuration/API:** Existing noise/jitter/atmosphere/platform/vibration/gust/glint/occlusion controls; source.disturbance_semantics; telemetry.disturbance_input
- **Runtime evidence:** implementation/phase1b-20260925/batch-d-contract/runtime-summary.json; implementation/phase1b-20260925/resumed-browser/browser-results.json; exact artifacts in implementation/phase1b-20260925/run-provenance.json
- **Test evidence:** scripts/fsoc-phase1b-check.mjs; implementation/phase1b-20260925/batch-d-contract/results.json; scripts/fsoc-phase1b-browser-check.mjs; implementation/phase1b-20260925/resumed-browser/browser-results.json
- **Remaining gap/scope:** Noise uses DN/probability/photons-per-DN, not a resolved generic pixel sigma. Jitter is +/-J per-axis excursion, so adjacent changes can approach2J. Atmosphere offers fixed presets, not independent brightness/contrast controls. Platform default remains none; optional spiral can exceed nominal displacement. Full combined robustness and exact off-axis displacement remain unqualified.
- **Next action:** Preserve the verified contract; qualify the remaining scope separately.
- **Risk:** Medium

## PS-25

**Platform +/-20 px/frame; linear default/mandatory, others optional — PARTIAL**

Phase1A status: PARTIAL; updated in Phase1B.

- **Implementation:** Existing disturbance models preserved and their injection order documented/tested. Reports identify pointing offsets, atmosphere/noise pixel stages, beacon-only occlusion, optical glint and seeded gust/AoA effects. Per-frame telemetry records jitter/platform offsets and applied base/AoA truth for evidence only.
- **Source files:** `src/components/mission/LiveBackendConsole.tsx`, `src/backend/schema.ts`, `src/backend/worker.ts`, `src/sim/engine.ts`, `src/backend/disturbance-contract.ts`
- **Configuration/API:** Existing noise/jitter/atmosphere/platform/vibration/gust/glint/occlusion controls; source.disturbance_semantics; telemetry.disturbance_input
- **Runtime evidence:** implementation/phase1b-20260925/batch-d-contract/runtime-summary.json; implementation/phase1b-20260925/resumed-browser/browser-results.json; exact artifacts in implementation/phase1b-20260925/run-provenance.json
- **Test evidence:** scripts/fsoc-phase1b-check.mjs; implementation/phase1b-20260925/batch-d-contract/results.json; scripts/fsoc-phase1b-browser-check.mjs; implementation/phase1b-20260925/resumed-browser/browser-results.json
- **Remaining gap/scope:** Noise uses DN/probability/photons-per-DN, not a resolved generic pixel sigma. Jitter is +/-J per-axis excursion, so adjacent changes can approach2J. Atmosphere offers fixed presets, not independent brightness/contrast controls. Platform default remains none; optional spiral can exceed nominal displacement. Full combined robustness and exact off-axis displacement remain unqualified.
- **Next action:** Preserve the verified contract; qualify the remaining scope separately.
- **Risk:** High

## FN-01

**Configurable virtual environment — PASS**

Phase1A status: PASS; updated in Phase1B.

- **Implementation:** The existing GUI now selects PS or legacy profiles and independent scene/camera/FOV, initial scene position, target size, pan/tilt rates and accelerations. A pure GUI configuration adapter feeds the existing server validation. Shared normalized frames and actuator boundaries extend Phase1A without replacing detector, estimator, controller or lock policies.
- **Source files:** `src/backend/schema.ts`, `src/backend/worker.ts`, `src/sim/engine.ts`, `src/sim/scene.ts`, `src/sim/detector.ts`, `src/sim/imageSynth.ts`, `src/lib/fsoc-scout/scenario-form.ts`, `src/components/mission/LiveBackendConsole.tsx`, `src/sim/camera-source.ts`, `src/sim/actuator.ts`
- **Configuration/API:** GET /api/config profiles; POST /api/config/validate; POST /api/runs with profile
- **Runtime evidence:** implementation/phase1b-20260925/batch-d-contract/runtime-summary.json; implementation/phase1b-20260925/resumed-browser/browser-results.json; exact artifacts in implementation/phase1b-20260925/run-provenance.json
- **Test evidence:** scripts/fsoc-phase1b-check.mjs; implementation/phase1b-20260925/batch-d-contract/results.json; scripts/fsoc-phase1b-browser-check.mjs; implementation/phase1b-20260925/resumed-browser/browser-results.json
- **Remaining gap/scope:** Functional configuration and architecture verified. Remaining target-rectangle, disturbance, performance and delivery gaps prevent overall PS compliance; legacy/browser/hosted paths retain separate scopes.
- **Next action:** Preserve the verified contract; qualify the remaining scope separately.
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

Phase1A status: PASS; updated in Phase1B.

- **Implementation:** Synthetic and recorded input use FramePerception with the existing detector/centroid and Kalman components. Existing PID commands flow through Actuator/VirtualGimbal. The recorded-input tracker accepts an injected actuator adapter; deterministic injection and source-kind parity tests pass. Legacy pointing lock and fixed-image association policies remain explicit.
- **Source files:** `src/sim/detector.ts`, `src/sim/engine.ts`, `src/sim/camera-source.ts`, `src/sim/perception.ts`, `src/sim/actuator.ts`, `src/lib/fsoc-scout/video-tracker.ts`
- **Configuration/API:** Primary SIM: GUI toConfig -> POST runs/start -> worker -> telemetry/report
- **Runtime evidence:** implementation/phase1b-20260925/batch-d-contract/runtime-summary.json; implementation/phase1b-20260925/resumed-browser/browser-results.json; exact artifacts in implementation/phase1b-20260925/run-provenance.json
- **Test evidence:** scripts/fsoc-phase1b-check.mjs; implementation/phase1b-20260925/batch-d-contract/results.json; scripts/fsoc-phase1b-browser-check.mjs; implementation/phase1b-20260925/resumed-browser/browser-results.json
- **Remaining gap/scope:** Functional capability only; no arbitrary-noise, identity-correct retention, physical capture or actuator qualification. Scene rendering/clamping belongs to the synthetic model; future hardware requires calibration and adapter integration tests.
- **Next action:** Preserve the verified contract; qualify the remaining scope separately.
- **Risk:** Low

## FN-05

**Continuous computer-vision tracking — PASS**

Phase1A status: PASS; updated in Phase1B.

- **Implementation:** Synthetic and recorded input use FramePerception with the existing detector/centroid and Kalman components. Existing PID commands flow through Actuator/VirtualGimbal. The recorded-input tracker accepts an injected actuator adapter; deterministic injection and source-kind parity tests pass. Legacy pointing lock and fixed-image association policies remain explicit.
- **Source files:** `src/sim/estimator.ts`, `src/sim/stateMachine.ts`, `src/lib/fsoc-scout/video-tracker.ts`, `src/sim/camera-source.ts`, `src/sim/perception.ts`, `src/sim/actuator.ts`, `src/sim/engine.ts`
- **Configuration/API:** Primary SIM: GUI toConfig -> POST runs/start -> worker -> telemetry/report
- **Runtime evidence:** implementation/phase1b-20260925/batch-d-contract/runtime-summary.json; implementation/phase1b-20260925/resumed-browser/browser-results.json; exact artifacts in implementation/phase1b-20260925/run-provenance.json
- **Test evidence:** scripts/fsoc-phase1b-check.mjs; implementation/phase1b-20260925/batch-d-contract/results.json; scripts/fsoc-phase1b-browser-check.mjs; implementation/phase1b-20260925/resumed-browser/browser-results.json
- **Remaining gap/scope:** Functional capability only; no arbitrary-noise, identity-correct retention, physical capture or actuator qualification. Scene rendering/clamping belongs to the synthetic model; future hardware requires calibration and adapter integration tests.
- **Next action:** Preserve the verified contract; qualify the remaining scope separately.
- **Risk:** Low

## FN-06

**Virtual camera control/repositioning — PASS**

Phase1A status: PASS; updated in Phase1B.

- **Implementation:** Synthetic and recorded input use FramePerception with the existing detector/centroid and Kalman components. Existing PID commands flow through Actuator/VirtualGimbal. The recorded-input tracker accepts an injected actuator adapter; deterministic injection and source-kind parity tests pass. Legacy pointing lock and fixed-image association policies remain explicit.
- **Source files:** `src/sim/controller.ts`, `src/sim/camera.ts`, `src/sim/engine.ts`, `src/sim/camera-source.ts`, `src/sim/perception.ts`, `src/sim/actuator.ts`, `src/lib/fsoc-scout/video-tracker.ts`
- **Configuration/API:** Primary SIM: GUI toConfig -> POST runs/start -> worker -> telemetry/report
- **Runtime evidence:** implementation/phase1b-20260925/batch-d-contract/runtime-summary.json; implementation/phase1b-20260925/resumed-browser/browser-results.json; exact artifacts in implementation/phase1b-20260925/run-provenance.json
- **Test evidence:** scripts/fsoc-phase1b-check.mjs; implementation/phase1b-20260925/batch-d-contract/results.json; scripts/fsoc-phase1b-browser-check.mjs; implementation/phase1b-20260925/resumed-browser/browser-results.json
- **Remaining gap/scope:** Functional capability only; no arbitrary-noise, identity-correct retention, physical capture or actuator qualification. Scene rendering/clamping belongs to the synthetic model; future hardware requires calibration and adapter integration tests.
- **Next action:** Preserve the verified contract; qualify the remaining scope separately.
- **Risk:** Low

## FN-07

**Disturbance generation — PASS**

Phase1A status: PASS; updated in Phase1B.

- **Implementation:** Existing disturbance models preserved and their injection order documented/tested. Reports identify pointing offsets, atmosphere/noise pixel stages, beacon-only occlusion, optical glint and seeded gust/AoA effects. Per-frame telemetry records jitter/platform offsets and applied base/AoA truth for evidence only.
- **Source files:** `src/backend/pixels.ts`, `src/backend/worker.ts`, `src/sim/disturbances.ts`, `src/backend/disturbance-contract.ts`, `src/sim/engine.ts`
- **Configuration/API:** Existing noise/jitter/atmosphere/platform/vibration/gust/glint/occlusion controls; source.disturbance_semantics; telemetry.disturbance_input
- **Runtime evidence:** implementation/phase1b-20260925/batch-d-contract/runtime-summary.json; implementation/phase1b-20260925/resumed-browser/browser-results.json; exact artifacts in implementation/phase1b-20260925/run-provenance.json
- **Test evidence:** scripts/fsoc-phase1b-check.mjs; implementation/phase1b-20260925/batch-d-contract/results.json; scripts/fsoc-phase1b-browser-check.mjs; implementation/phase1b-20260925/resumed-browser/browser-results.json
- **Remaining gap/scope:** Noise uses DN/probability/photons-per-DN, not a resolved generic pixel sigma. Jitter is +/-J per-axis excursion, so adjacent changes can approach2J. Atmosphere offers fixed presets, not independent brightness/contrast controls. Platform default remains none; optional spiral can exceed nominal displacement. Full combined robustness and exact off-axis displacement remain unqualified.
- **Next action:** Preserve the verified contract; qualify the remaining scope separately.
- **Risk:** Low

## FN-08

**Real-time tracking statistics — PARTIAL**

Phase1A status: PARTIAL; updated in Phase1B.

- **Implementation:** Existing telemetry UI displays run results and newly exposes independent PS controls, reference import, error statistics and scoped category status. Browser test drives real Synthetic and MP4 runs and imports analytic references.
- **Source files:** `src/backend/worker.ts`, `src/backend/manager.ts`, `src/components/mission/LiveBackendConsole.tsx`, `src/lib/fsoc-scout/ps-compliance.ts`
- **Configuration/API:** Primary SIM: GUI toConfig -> POST runs/start -> worker -> telemetry/report
- **Runtime evidence:** implementation/phase1b-20260925/batch-d-contract/runtime-summary.json; implementation/phase1b-20260925/resumed-browser/browser-results.json; exact artifacts in implementation/phase1b-20260925/run-provenance.json
- **Test evidence:** scripts/fsoc-phase1b-check.mjs; implementation/phase1b-20260925/batch-d-contract/results.json; scripts/fsoc-phase1b-browser-check.mjs; implementation/phase1b-20260925/resumed-browser/browser-results.json
- **Remaining gap/scope:** Functional browser flow verified; sustained browser/SSE rendering cadence is not a qualified real-time performance result.
- **Next action:** Preserve the verified contract; qualify the remaining scope separately.
- **Risk:** Medium

## B2-01

**Evaluator MP4 input around30FPS — PASS**

Phase1A status: PASS; updated in Phase1B.

- **Implementation:** MP4 decoder adapter retains normalized and absolute source PTS, durations, native/analysis dimensions, scale and rotation metadata. Decoded pixels enter the same perception components and are unaffected by advisory gimbal commands. GUI exposes MP4 and configured square5..20 perception.
- **Source files:** `src/backend/server.ts`, `src/backend/worker.ts`, `src/lib/fsoc-scout/frame-source.ts`, `src/lib/fsoc-scout/video-decoder.ts`, `src/sim/camera-source.ts`, `src/lib/fsoc-scout/video-tracker.ts`, `src/components/mission/LiveBackendConsole.tsx`
- **Configuration/API:** POST /api/video/analyze; <=1GiB default, <=600s
- **Runtime evidence:** implementation/phase1b-20260925/batch-d-contract/runtime-summary.json; implementation/phase1b-20260925/resumed-browser/browser-results.json; exact artifacts in implementation/phase1b-20260925/run-provenance.json
- **Test evidence:** scripts/fsoc-phase1b-check.mjs; implementation/phase1b-20260925/batch-d-contract/results.json; scripts/fsoc-phase1b-browser-check.mjs; implementation/phase1b-20260925/resumed-browser/browser-results.json
- **Remaining gap/scope:** Functional capability PASS on generated30FPS/VFR/rotated/4K fixtures. Official evaluator input is unavailable; hosted preview sampling is a different path.
- **Next action:** Preserve the verified contract; qualify the remaining scope separately.
- **Risk:** Low

## B2-02

**Bypass PTZ/virtual-camera source — PASS**

Phase1A status: PASS; updated in Phase1B.

- **Implementation:** MP4 decoder adapter retains normalized and absolute source PTS, durations, native/analysis dimensions, scale and rotation metadata. Decoded pixels enter the same perception components and are unaffected by advisory gimbal commands. GUI exposes MP4 and configured square5..20 perception.
- **Source files:** `src/backend/worker.ts`, `src/lib/fsoc-scout/video-tracker.ts`, `src/sim/camera-source.ts`, `src/lib/fsoc-scout/frame-source.ts`, `src/components/mission/LiveBackendConsole.tsx`
- **Configuration/API:** source.ptz_bypassed=true; advisory pan/tilt only
- **Runtime evidence:** implementation/phase1b-20260925/batch-d-contract/runtime-summary.json; implementation/phase1b-20260925/resumed-browser/browser-results.json; exact artifacts in implementation/phase1b-20260925/run-provenance.json
- **Test evidence:** scripts/fsoc-phase1b-check.mjs; implementation/phase1b-20260925/batch-d-contract/results.json; scripts/fsoc-phase1b-browser-check.mjs; implementation/phase1b-20260925/resumed-browser/browser-results.json
- **Remaining gap/scope:** Functional capability PASS on generated30FPS/VFR/rotated/4K fixtures. Official evaluator input is unavailable; hosted preview sampling is a different path.
- **Next action:** Preserve the verified contract; qualify the remaining scope separately.
- **Risk:** Low

## B2-03

**Centroiding error and RMSE against evaluator references — PARTIAL**

Phase1A status: PARTIAL; updated in Phase1B.

- **Implementation:** Primary durable runs accept post-hoc reference JSON bound to input SHA-256, native unrotated raster, zero-based frame index and exact absolute PTS (1e-6s tolerance). Independent pixel-centre X/Y scaling precedes scoring. Reports retain mean/RMSE/P95/max, coverage, detection/loss statistics and hashed reference sidecars; scoring does not mutate tracking traces and survives restart.
- **Source files:** `src/lib/fsoc-scout/video-tracker.ts`, `src/backend/worker.ts`, `src/lib/fsoc-scout/runner.ts`, `src/app/api/fsoc/scout/route.ts`, `src/backend/reference-contract.ts`, `src/lib/fsoc-scout/reference-scoring.ts`, `src/backend/manager.ts`, `src/backend/server.ts`
- **Configuration/API:** POST /api/runs/:id/references; GET /api/runs/:id/report; GUI Reference JSON import
- **Runtime evidence:** implementation/phase1b-20260925/batch-d-contract/runtime-summary.json; implementation/phase1b-20260925/resumed-browser/browser-results.json; exact artifacts in implementation/phase1b-20260925/run-provenance.json
- **Test evidence:** scripts/fsoc-phase1b-check.mjs; implementation/phase1b-20260925/batch-d-contract/results.json; scripts/fsoc-phase1b-browser-check.mjs; implementation/phase1b-20260925/resumed-browser/browser-results.json
- **Remaining gap/scope:** Scoring infrastructure verified on independent analytic fixtures and nonuniform-scale arithmetic. Official evaluator footage/labels are NOT VERIFIED. Display-rotated coordinates are not accepted; caller supplies unrotated native labels. Analysis resolution can be capped and is preserved in source metadata, rather than solely in config hash.
- **Next action:** Preserve the verified contract; qualify the remaining scope separately.
- **Risk:** High

## B2-04

**Acquisition/reacquisition/lock retention/FPS evidence — PARTIAL**

Phase1A status: PARTIAL; updated in Phase1B.

- **Implementation:** Automatic JSON report includes duration/sourceFPS/computeFPS/wallFPS, processing time, acquisition, completed reacquisitions, pending loss, mean/max boresight and available truth error, reference RMSE/P95/max, lock retention, loss events and provenance. Existing CSV/NDJSON downloads remain; raw telemetry adds frame, actuation and scoring-only reference fields.
- **Source files:** `src/lib/fsoc-scout/video-tracker.ts`, `src/lib/fsoc-scout/metrics.ts`, `src/backend/worker.ts`, `src/backend/manager.ts`, `src/backend/types.ts`, `src/lib/fsoc-scout/reference-scoring.ts`
- **Configuration/API:** metrics/report JSON/CSV/NDJSON
- **Runtime evidence:** implementation/phase1b-20260925/batch-d-contract/runtime-summary.json; implementation/phase1b-20260925/resumed-browser/browser-results.json; exact artifacts in implementation/phase1b-20260925/run-provenance.json
- **Test evidence:** scripts/fsoc-phase1b-check.mjs; implementation/phase1b-20260925/batch-d-contract/results.json; scripts/fsoc-phase1b-browser-check.mjs; implementation/phase1b-20260925/resumed-browser/browser-results.json
- **Remaining gap/scope:** Report generation PASS is not threshold acceptance. Distinct pointing/centroid error and state/reference loss definitions retained. SIH performance remains NOT VERIFIED; no-score fields are null without truth.
- **Next action:** Preserve the verified contract; qualify the remaining scope separately.
- **Risk:** High

## B2-05

**Full-screen MP4 coordinates retained for comparison — PARTIAL**

Phase1A status: PARTIAL; updated in Phase1B.

- **Implementation:** Primary durable runs accept post-hoc reference JSON bound to input SHA-256, native unrotated raster, zero-based frame index and exact absolute PTS (1e-6s tolerance). Independent pixel-centre X/Y scaling precedes scoring. Reports retain mean/RMSE/P95/max, coverage, detection/loss statistics and hashed reference sidecars; scoring does not mutate tracking traces and survives restart.
- **Source files:** `src/lib/fsoc-scout/video-decoder.ts`, `src/backend/worker.ts`, `src/components/mission/HostedTrackingWorkspace.tsx`, `src/backend/reference-contract.ts`, `src/lib/fsoc-scout/reference-scoring.ts`, `src/backend/manager.ts`, `src/backend/server.ts`
- **Configuration/API:** POST /api/runs/:id/references; GET /api/runs/:id/report; GUI Reference JSON import
- **Runtime evidence:** implementation/phase1b-20260925/batch-d-contract/runtime-summary.json; implementation/phase1b-20260925/resumed-browser/browser-results.json; exact artifacts in implementation/phase1b-20260925/run-provenance.json
- **Test evidence:** scripts/fsoc-phase1b-check.mjs; implementation/phase1b-20260925/batch-d-contract/results.json; scripts/fsoc-phase1b-browser-check.mjs; implementation/phase1b-20260925/resumed-browser/browser-results.json
- **Remaining gap/scope:** Scoring infrastructure verified on independent analytic fixtures and nonuniform-scale arithmetic. Official evaluator footage/labels are NOT VERIFIED. Display-rotated coordinates are not accepted; caller supplies unrotated native labels. Analysis resolution can be capped and is preserved in source metadata, rather than solely in config hash.
- **Next action:** Preserve the verified contract; qualify the remaining scope separately.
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

Phase1A status: PASS; updated in Phase1B.

- **Implementation:** Automatic JSON report includes duration/sourceFPS/computeFPS/wallFPS, processing time, acquisition, completed reacquisitions, pending loss, mean/max boresight and available truth error, reference RMSE/P95/max, lock retention, loss events and provenance. Existing CSV/NDJSON downloads remain; raw telemetry adds frame, actuation and scoring-only reference fields.
- **Source files:** `src/backend/worker.ts`, `src/backend/manager.ts`, `src/backend/server.ts`, `src/lib/fsoc-scout/metrics.ts`, `src/backend/types.ts`, `src/lib/fsoc-scout/reference-scoring.ts`
- **Configuration/API:** GET /api/runs/:id/report?format=json|csv|ndjson
- **Runtime evidence:** implementation/phase1b-20260925/batch-d-contract/runtime-summary.json; implementation/phase1b-20260925/resumed-browser/browser-results.json; exact artifacts in implementation/phase1b-20260925/run-provenance.json
- **Test evidence:** scripts/fsoc-phase1b-check.mjs; implementation/phase1b-20260925/batch-d-contract/results.json; scripts/fsoc-phase1b-browser-check.mjs; implementation/phase1b-20260925/resumed-browser/browser-results.json
- **Remaining gap/scope:** Report generation PASS is not threshold acceptance. Distinct pointing/centroid error and state/reference loss definitions retained. SIH performance remains NOT VERIFIED; no-score fields are null without truth.
- **Next action:** Preserve the verified contract; qualify the remaining scope separately.
- **Risk:** Low

## U-01

**PS26169_COMPLIANCE auditable profile — PARTIAL**

Phase1A status: PARTIAL; updated in Phase1B.

- **Implementation:** The existing GUI now selects PS or legacy profiles and independent scene/camera/FOV, initial scene position, target size, pan/tilt rates and accelerations. A pure GUI configuration adapter feeds the existing server validation. Shared normalized frames and actuator boundaries extend Phase1A without replacing detector, estimator, controller or lock policies.
- **Source files:** `configs/final-demo.json`, `src/backend/schema.ts`, `src/components/mission/LiveBackendConsole.tsx`, `src/backend/worker.ts`, `src/sim/scene.ts`, `src/sim/engine.ts`, `src/sim/detector.ts`, `src/sim/imageSynth.ts`, `src/lib/fsoc-scout/scenario-form.ts`, `src/sim/camera-source.ts`, `src/sim/actuator.ts`
- **Configuration/API:** GET /api/config profiles.PS26169_COMPLIANCE; POST runs profile
- **Runtime evidence:** implementation/phase1b-20260925/batch-d-contract/runtime-summary.json; implementation/phase1b-20260925/resumed-browser/browser-results.json; exact artifacts in implementation/phase1b-20260925/run-provenance.json
- **Test evidence:** scripts/fsoc-phase1b-check.mjs; implementation/phase1b-20260925/batch-d-contract/results.json; scripts/fsoc-phase1b-browser-check.mjs; implementation/phase1b-20260925/resumed-browser/browser-results.json
- **Remaining gap/scope:** Functional configuration and architecture verified. Remaining target-rectangle, disturbance, performance and delivery gaps prevent overall PS compliance; legacy/browser/hosted paths retain separate scopes.
- **Next action:** Preserve the verified contract; qualify the remaining scope separately.
- **Risk:** Medium

## U-02

**GUI category compliance status without fabricated PASS — PASS**

Phase1A status: FAIL; updated in Phase1B.

- **Implementation:** Shared PS_COMPLIANCE category model is exposed by API and the existing GUI. It labels verified contract scope, residual PARTIAL categories and Performance NOT VERIFIED, explicitly separate from current-run acceptance. Browser interaction verifies visibility and unchanged performance status before/after references.
- **Source files:** `src/components/mission/LiveBackendConsole.tsx`, `src/app/dashboard/page.tsx`, `src/lib/fsoc-scout/ps-compliance.ts`, `src/backend/server.ts`
- **Configuration/API:** No category evidence endpoint
- **Runtime evidence:** implementation/phase1b-20260925/batch-d-contract/runtime-summary.json; implementation/phase1b-20260925/resumed-browser/browser-results.json; exact artifacts in implementation/phase1b-20260925/run-provenance.json
- **Test evidence:** scripts/fsoc-phase1b-check.mjs; implementation/phase1b-20260925/batch-d-contract/results.json; scripts/fsoc-phase1b-browser-check.mjs; implementation/phase1b-20260925/resumed-browser/browser-results.json
- **Remaining gap/scope:** PASS for honest audited implementation-category display. It is a versioned implementation assessment, not a per-run/evaluator threshold classifier; no run is promoted to performance PASS.
- **Next action:** Preserve the verified contract; qualify the remaining scope separately.
- **Risk:** Low

## U-03

**Deterministic comprehensive PS compliance suite — PARTIAL**

Phase1A status: PARTIAL; updated in Phase1B.

- **Implementation:** Phase1B adds13 executed deterministic contract groups and a browser workflow. Phase1A9 groups and12 selected legacy scripts pass; source/baseline/compiled inventories and original failed attempts are retained.
- **Source files:** `scripts/fsoc-ps-check.mjs`, `scripts/fsoc-backend-check.mjs`, `src/backend/schema.ts`, `src/backend/worker.ts`, `src/sim/scene.ts`, `src/sim/engine.ts`, `src/sim/detector.ts`, `src/sim/imageSynth.ts`, `scripts/fsoc-phase1b-check.mjs`, `scripts/fsoc-phase1b-browser-check.mjs`
- **Configuration/API:** Ad-hoc Node scripts; no npm test script
- **Runtime evidence:** implementation/phase1b-20260925/batch-d-contract/runtime-summary.json; implementation/phase1b-20260925/resumed-browser/browser-results.json; exact artifacts in implementation/phase1b-20260925/run-provenance.json
- **Test evidence:** scripts/fsoc-phase1b-check.mjs; implementation/phase1b-20260925/batch-d-contract/results.json; scripts/fsoc-phase1b-browser-check.mjs; implementation/phase1b-20260925/resumed-browser/browser-results.json
- **Remaining gap/scope:** Only executed functional scopes are verified. The historical118-family full-envelope plan remains planned, including performance qualification and unprovided evaluator data.
- **Next action:** Preserve the verified contract; qualify the remaining scope separately.
- **Risk:** Medium

## U-04

**Reproducible complete evidence manifest for every benchmark — PARTIAL**

Phase1A status: PARTIAL; updated in Phase1B.

- **Implementation:** Every new primary report binds run ID, normalized config/hash, seed when applicable, input file/hash, source mapping/clocks, software identifier and source/compiled build hashes. Reference scoring retains hashed sidecars. Phase1B evidence manifest adds exact source delta, dependency/runtime identity, test commands, raw run files and artifact ledger.
- **Source files:** `src/backend/manager.ts`, `src/backend/worker.ts`, `src/lib/fsoc-scout/metrics.ts`, `src/backend/schema.ts`, `src/sim/scene.ts`, `src/sim/engine.ts`, `src/sim/detector.ts`, `src/sim/imageSynth.ts`, `src/backend/types.ts`, `src/backend/reference-contract.ts`
- **Configuration/API:** RunRecord + schema_version2 JSON
- **Runtime evidence:** implementation/phase1b-20260925/batch-d-contract/runtime-summary.json; implementation/phase1b-20260925/resumed-browser/browser-results.json; exact artifacts in implementation/phase1b-20260925/run-provenance.json
- **Test evidence:** scripts/fsoc-phase1b-check.mjs; implementation/phase1b-20260925/batch-d-contract/results.json; scripts/fsoc-phase1b-browser-check.mjs; implementation/phase1b-20260925/resumed-browser/browser-results.json
- **Remaining gap/scope:** Full automatic environment/git manifest for every execution path is not implemented. Engine fingerprint covers named tracking/report modules; evidence source inventory covers the whole workspace separately. Physical/evaluator provenance is unavailable and remains unverified.
- **Next action:** Preserve the verified contract; qualify the remaining scope separately.
- **Risk:** Medium

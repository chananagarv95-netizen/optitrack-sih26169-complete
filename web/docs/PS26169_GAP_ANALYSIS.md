# SIH26169 gap analysis — Phase 1B

Phase1B functional architecture, input, scoring, control-limit and GUI work is complete. [Implementation and verification evidence](implementation/phase1b-20260925/README.md); [current matrix](PS26169_COMPLIANCE_MATRIX.md). **Overall acquisition/tracking/performance compliance remains NOT VERIFIED.** Phase1C, hardware and research work have not begun.

## Resolved in Phase 1B

- Independent rectangular scene/camera dimensions and independent FOV axes are tested through projection, actual pixels, API/worker and GUI. The accepted Phase1A reference-plane and scene-target design is retained.
- Source-neutral frames carry pixels, dimensions, ID, absolute/normalized timestamps and timing metadata. SyntheticSource, Mp4FrameSource and the existing live capture adapter meet the boundary; FramePerception shares existing detection and estimator updates. Fixed-video association and synthetic pointing-lock policies remain separate.
- Actuator/VirtualGimbal makes per-axis rate and acceleration limiting explicit, including requested, rate-limited and applied rate telemetry. The shared5deg/s cap no longer suppresses a selected10deg/s axis. The virtual lag/acceleration order and defaults are preserved.
- Durable MP4 reference import binds independent labels to file hash, frame index, native unrotated coordinates and source PTS. Scoring reports centroid mean/RMSE/P95/max, coverage and detection/loss counts. Missing truth produces null scores and NOT VERIFIED. Tracking observations are unchanged by scoring; scores and hashed sidecars survive restart.
- Existing disturbance placement and order are documented, tested and included in reports; no new disturbance model was added.
- GUI exposes PS/legacy profile, geometry, per-axis limits, Synthetic/MP4/Real Camera selection, square MP4 geometry, references and scoped compliance status. Automatic performance reports include available metrics and provenance while retaining NOT VERIFIED for SIH acceptance.

## Remaining PS gaps

1. **Performance:** no sustained multi-seed full-envelope acceptance campaign for acquisition<=2s, error<=10px, loss<5%, reacquisition<=1s or processing>=20FPS. Source cadence is not wall delivery cadence. Historical failures below are not erased by functional tests.
2. **Target geometry:** independently rectangular5x20/20x5 target dimensions remain absent under the broader PS-10 interpretation. All requested square sizes5..20 retain Phase1A verification. Target size is sensor pixels before exposure smear.
3. **Disturbances:** generic noise 'pixels' versus DN/probability/photons needs an agreed interpretation; intrinsic read noise remains. Jitter is a per-exposure excursion, allowing adjacent changes up to2J. Atmosphere has fixed brightness/contrast presets. Platform default remains none; optional spiral can exceed the nominal displacement bound. Full off-axis displacement and combined robustness are unqualified.
4. **Benchmark-2:** ingestion/timing/scoring infrastructure is verified on generated fixtures; official evaluator MP4 and independent labels have not been supplied. Hosted preview sampling is distinct from complete local decoding. References must use unrotated native coordinates, not display coordinates.
5. **Delivery and evidence:** standalone executable, consolidated user manual and10–15page technical report remain open. Full automatic environment/git evidence across every legacy/browser/hosted path is incomplete. The118-family comprehensive test plan remains future work. Baseline lint remains FAIL; this phase does not claim a lint pass.
6. **Hardware:** interfaces only. Existing native-camera support is retained, but no physical camera was opened and no ESP32/serial/servo/HIL implementation was added. No hardware performance is verified.

## Architectural limits

The synthetic source retains synchronous closed-loop scheduling and wraps the actual rendered buffer; async CameraSource.consume supplies sequential backpressure for decoded/captured adapters. Buffers are borrowed until the consumer returns. Physical integration requires adapter-specific timestamp, calibration, pixel format and feedback validation; it must not feed reference truth into perception/control.

The Actuator contract carries rate requests, limits, applied results and feedback. The MP4 tracker accepts injection of an actuator adapter; physical implementations are absent. VirtualGimbal wraps existing camera dynamics. Existing scene-position clamping happens after virtual rate integration and may reset a boundary rate; actuation.applied describes the rate-limit/dynamics stage before this clamp. This is not a hardware acceleration/safety guarantee. The synthetic reference plane, reflecting target boundaries and separate image-association versus pointing-lock policies remain intentional existing behavior.

Reference coverage PASS means all processed frames have valid labels and arithmetic was performed. It does not assert successful detection, zero false positives or passing accuracy. Frames without detections do not contribute to centroid RMSE; their misses are counted separately. Unlabelled or invisible frames split visible-miss events. Threshold acceptance needs a separate declared protocol.

The complete accepted Phase1A gap analysis is preserved in [accepted-docs](implementation/phase1b-20260925/accepted-docs/PS26169_GAP_ANALYSIS.md). The Phase0 audit below is historical, so descriptions of missing features refer to that frozen source rather than the current implementation.

---

# Historical Phase 0 gap analysis (unchanged below)

# SIH26169 gap analysis - current source, no implementation

OptiTrack contains a real pixel-driven closed loop and a working worker-backed MP4 decoder. It is **not demonstrated fully PS-compliant**. Existing test success cannot override the missing screen model, incompatible target envelope, measured acquisition/lock failures, and unintegrated Benchmark-2 truth scoring.

## Repository and verified architecture

Repository: `/Users/garvchanana/Projects/OptiTrack-RED-DEMO`. Branch `feature/red-light-demo`; commit `f310d486172fdcbfe99a817a3b0b39301a8abc31`. Initial tracked and untracked status clean. The audit ran a git-archive copy of this exact source; the original application's generated builds and existing run stores were not overwritten.

One root npm package (`frontend`, version 0.1.0), not separate independently versioned backend/frontend packages. Main dependencies: Next 16.2.9, React 19.2.4, Fastify 5.x, @fastify/multipart, Zod 4, TypeScript 5, Three/react-three, Plotly, Framer Motion, Tailwind 4, ESLint 9. Exact installed versions are in `dependency-tree.txt`; the lockfile and full tracked source are archived. ffmpeg/ffprobe are external executables. Python/ML utilities are a separate optional scripts workflow; no large model is necessary for this audit or the PS fixes.

| Component | Verified source and behavior |
|---|---|
| Frontend entry | `src/app/layout.tsx`, `src/app/page.tsx` landing; engineering route `src/app/dashboard/page.tsx` |
| Dashboard selection | Actual local default is **video**, hosted default **live_camera**, despite comments calling backend the default. Mode switch explicitly selects browser simulation; backend failure does not silently fabricate local telemetry |
| Local API UI | `LiveBackendConsole.tsx`: duplicated CLEAN defaults, toConfig, fetch create/start/stop, EventSource; video uses `VideoTrackingWorkspace.tsx`; native camera uses `LiveCameraWorkspace.tsx` |
| Backend entry | `src/backend/server.ts:buildServer`; `npm run backend:build` compiles `tsconfig.backend.json` to `.backend`; `.backend/backend/server.js` binds localhost4010 by default |
| Run orchestration | `manager.ts`: UUID, validated config SHA-256, run lifecycle CREATED/QUEUED/RUNNING/terminal, queue, concurrency2, one Node Worker per active run, 256MiB old-generation limit, last600 live observations |
| Worker | `worker.ts`: SIM or MP4/live branch;3-frame CSV/NDJSON/SSE batches; stop via AbortController; reports finalized on done |
| Simulation | `engine.ts:step`: disturbances -> target -> project -> image -> pixel pipeline -> predicted gate -> detector -> estimator -> state -> controller -> actuator -> metrics/frame |
| Virtual camera | `camera.ts`: pinhole and inverse projection, separate focal axes, quantized encoder, lag/acceleration/rate-limited az/el actuator; **no independent 2000x2000 screen** |
| Target generator | `target.ts`: one angular truth target, six trajectories, seeded random acceleration; worker aliases four mandatory names |
| Detection + centroid | `detector.ts`: sigma-clipped strided background, threshold,8-connected components, geometry/PSF gates, candidate scoring; background-subtracted intensity first moments. Green/bright/red profiles live in `green-laser.ts` |
| Estimator | `estimator.ts`: independent azimuth/elevation constant-velocity Kalman axes; SNR-dependent measurement covariance, NIS25 rejection, predicted coast. One axis can update before other rejects; joint atomicity deserves regression coverage |
| State machine | `stateMachine.ts` for SIM; **separate state logic inside VideoTracker** for MP4. They share constants, not identical lock semantics |
| Controller | `controller.ts`: PID + estimated velocity feedforward, conditional integral and decay; SpiralSearch. `engine.ts` adds shared-rate command cap, camera adds per-axis actuator caps |
| Disturbances | `disturbances.ts`: vibration/gust/turbulence/scintillation; `imageSynth.ts`: read noise/blur/glint; `pixels.ts`: atmosphere/noise/median; `worker.ts`: jitter and platform offsets |
| MP4 | multipart -> retained/hash-identified upload -> ffprobe framePTS -> ffmpeg raw gray/RGB -> `Mp4FrameSource` -> `VideoTracker`; no simulated pixels, no PTZ effect on decoded frame |
| Benchmark scheduler | `schema.ts:BENCHMARKS` seven hard-coded configs (figure8/circular/noises/dropout/haze); `server.ts` suite UUID and queued runs. No straight/random/max-disturbance/full-target-size gate in this built-in suite |
| Metrics | Main path `lib/fsoc-scout/metrics.ts:PerformanceLog`; browser engine additionally `sim/metrics.ts:MetricsCollector`. Separate semantics and FPS clocks |
| Reports | Worker frame CSV/NDJSON; manager atomic JSON schema_version2 with config, source, metrics, definitions, units; API downloads existing files. CSV is per-frame, JSON has summary; not a standalone PDF report |
| Config | Backend Zod, UI CLEAN, `sim/config.ts`, `configs/final-demo.json`, worker constants, environment variables: multiple layers. No PS26169_COMPLIANCE resolver |
| Tests | Node assertion scripts in `scripts/fsoc-*.mjs`; `sim/validate.ts`, `sim/generateResults.ts`, `lib/telemetry/validationHarness.ts`; optional `scripts/ml/*`. No root npm test/typecheck script |
| Existing research output | `src/sim/results.generated.ts` is static imported experiment output on `/research`; it is not evidence from the current live run |

```mermaid
flowchart TD
 UI[Local dashboard Simulation or Video] --> API[Fastify server]
 API --> RM[RunManager queue]
 RM --> W[Node worker per run]
 W --> SIM[TrackingEngine / synthetic image]
 W --> MP4[Mp4FrameSource / ffmpeg pixels]
 SIM --> DET[BeaconDetector / centroid]
 MP4 --> VT[VideoTracker / detector / centroid]
 DET --> EST[Kalman estimator]
 EST --> SM[SIM state machine]
 SM --> PID[PID / search / virtual actuator]
 PID --> SIM
 VT --> ADV[Separate video lock / advisory PID]
 SIM --> LOG[PerformanceLog / CSV / NDJSON]
 VT --> LOG
 LOG --> RM
 RM --> SSE[SSE / summary JSON / downloads]
 SSE --> UI
```

Truth feeds synthesis and scoring only in the inspected SIM path. Detector imports config/types, receives pixels + estimate-derived gate, and never receives target truth. Video references (where supported) score after tracking. No fabricated primary error metrics were found: unavailable video accuracy stays null. That does not justify previous broad FULL labels.

## Other execution paths and misleading substitutions

| Path | Runtime | Differences that prevent transferring a compliance claim |
|---|---|---|
| Browser simulation | `useTrackingSim` runs engine on main-thread requestAnimationFrame |384x288,6x4.5deg,22deg/s,1/60 nominal dt; at most4 steps per render; excess accumulator can be discarded; render FPS feeds legacy metrics; no Fastify worker or automatic durable run manifest |
| Next scout (`/fsoc-lab`, `/api/fsoc/scout`) | `runner.ts` in Next Node process with async yielding; no worker isolation | Older384x288/60Hz simulator; parser omits circular/figure8 despite engine support; eight memory sessions, temp reports. Supports post-hoc references absent from primary Fastify path |
| Hosted camera/video, on-device | `HostedTrackingWorkspace` -> browser Worker -> `BrowserFrameTracker` -> VideoTracker | Profile-dependent320x240 (red640x480); source image resized to fixed aspect; one in-flight analysis; skips source frames; not complete MP4 decoding. Default VideoTracker options use legacy camera6x4.5/22 |
| Hosted camera/video, server | `/api/cloud/track` -> signed client-held continuation -> same VideoTracker | Per-frame network requests; browser sampling still drops frames. No RunManager, original media retention, run UUID/git/config evidence. Detector-state parity tests are not throughput/full-video compliance |
| Native webcam | Fastify -> LiveCameraSource (AVFoundation) -> VideoTracker | Physical capture, latest-frame queue/drop accounting; not tested with hardware in Phase 0. Cannot substitute it for evaluator MP4 |

The hosted download retains at most6000 sample rows even though cumulative summary covers the full session. It explicitly says skipped frames were not evaluated. Gaps>2s reset tracker timing to1/30 in BrowserFrameTracker, so retention over pauses cannot be equated to full-source time retention. Native video gray/RGB conversion, scaling and timestamp mapping differ from browser media playback. The app has no single global truth for compliance yet.

## End-to-end parameter trace

Common local chain: **UI `toConfig` -> Zod RunSchema/API -> manager.record.configuration -> WorkerInput -> actual computation -> Sample/Telemetry -> PerformanceLog -> atomic JSON + per-frame CSV/NDJSON**. The stored config proves acceptance, not application; the computation column below is the necessary link.

| UI/config | Actual computation | Telemetry/report coverage / caveat |
|---|---|---|
| Camera resW/resH -> resolution | Worker engine options -> camera/synth/detector buffer dimensions | source dimensions + full configuration; scene dimensions absent |
| fovX/Y -> fov_deg | Camera focal/focalY and project/unproject | config; video labels angular values assumptions |
| fps/realtime | SIM steps=round(duration*fps), dt=1/fps; sleeps to pacingStart deadlines when realtime | source fps and source time; no actual per-frame exposure/wall deadline log |
| panRate/tiltRate, shared gimbal | camera maxAz/El; controller maxRate and engine shared cap | rates and commands per frame; cap conflict documented |
| shape/size | imageSynth geometric block/circle or gaussian splat | config/source metadata only; Gaussian branch ignores size;20pixel geometry rejected by detector |
| start location | initial_deg -> engine.reset -> Target start translation | config; realized initial truth not persisted as explicit start; null is fixed, not random |
| motion | worker alias -> Target.step | config; report has errors, not complete truth path coordinates; linear elevation varies |
| noise/stages/preprocess | PixelPipeline contrast -> ordered noise -> rain -> median; video median applied to actual detection planes | full config but no measured per-frame injected statistics; intrinsic read noise cannot be disabled |
| jitter/platform | worker offset -> atan(angle) -> camera.distAz/El -> projection | settings stored; applied jitter/platform deltas not logged; aliases cannot validate displacement |
| atmosphere | fixed contrast/veil table; rain streaks | enum stored, no exposed brightness/contrast numeric config |
| vibration/turbulence/gust/glint | DisturbanceModel -> pointing/AoA/flux; ImageSynth PSF/glint | configuration; not all actual per-frame disturbance values reach durable Sample |
| occlusion | worker compares pre-step engine.t to interval, engine increments time before rendering | State-based events only; true visibility interval not persisted. Floating-point/frame-boundary effects need frame-indexed schedule tests |
| MP4 file/profile/FOV | upload hash; decode all timestamped frames; optional green profile; fixed camera scaling; advisory controller | source dimensions/scale/PTS/media hash/PTZ flag; primary worker passes no centroid reference |
| ML mode | API validates supported path/artifact; off default; shadow observes; active promotion gated | Optional scoring not a PS compliance solution. Old comments about absent artifact are stale; runtime reports available shadow artifact, active unpromoted |
| benchmark scenario | server expands seven configs and source suite_id/scenario_id | No automatic PS threshold verdict or failure cause per criterion |

## Additional reproducibility and threshold boundaries

Fresh worker instances replay deterministically, as measured. Same-instance browser reset is a different contract: `TrackingEngine.reset` resets the target/filter/controller, but does not rebuild ImageSynth's noise sequence or reseed DisturbanceModel's RNG and vibration phases. Repeated browser resets therefore cannot inherit the backend fresh-worker determinism claim without separate testing.

The simulation's raw detection can include a rejected/incorrect candidate even when the filter is coasting. `acceptedTargetRatePercent` means estimator acceptance, not independently verified target identity; `falseTargetRatePercent` and `falseAssociationCount` are deliberately null. The first detected candidate initializes the estimator before state-machine SNR dwell establishes acquisition. This matters for noise and distractor failures and is not fixed by relabeling detection rate as accuracy.

## Metrics: exact definitions and limits

| Metric | Current start/end/population/formula | Compliance implication |
|---|---|---|
| SIM lock | IDLE->SCANNING first frame;3 consecutive good detections (SNR>=20dB scanning); ACQUIRING->TRACKING after8 accepted frames with total angular error<0.11deg. TRACKING loses immediately on bad measurement, or after12 frames>0.30deg. DEGRADED recovery2 good frames, coast2.6s | Dwell constants count frames, originally documented60Hz but backend defaults30.0.11deg approximately17.6px and0.30deg48px at640/4deg. TRACKING does not guarantee10px |
| MP4 lock |8 consecutive accepted/SNR-good measurements initially,2 after prior lock; no boresight-centering condition; reset after2.6s coast | Appropriate PTZ bypass, but different lock definition must accompany comparison |
| Acquisition | first TRACKING row.t; SIM starts atdt, MP4 starts normalized firstPTS0 | Includes initial search/acquisition; never acquired=null. A run lasting>2s without lock is a failed observation, not a zero-time success |
| Reacquisition | first non-TRACKING after lock -> next TRACKING row.t | Entire outage included; last pending event flagged but not included in completed mean/max. No-loss run has no evidence for reacquisition |
| Detection recovery | final uninterrupted selected-detection stretch -> next lock | Proxy can be wrong-target detection; not independent physical reappearance. Keep separate from total reacquisition |
| Lock retention |100*sum(dt in TRACKING)/sum(all dt) | Includes initial acquisition; time-weighted, not frame ratio on VFR |
| Target loss |100*sum(non-TRACKING dt after first lock)/sum(dt from first lock onward), including first lock sample | Excludes initial acquisition; never-lock null; includes induced occlusion. Does not independently test visibility/identity |
| Centroid error | Euclidean raw detection vs same-frame projected apparent truth, detected+truth-visible SIM frames; null for missing truth | Mean/max/RMSE sample-weighted; missed target frames omitted. Not filtered estimate accuracy or pointing accuracy; no truth identity of chosen distractor |
| Boresight offset | raw detected centroid to raster centre, all detected frames | API `tracking_error_px` aliases its mean; can be low/high independently of centroid accuracy |
| Truth pointing | projected truth to centre on all finite projections including outsideFOV/occluded | More relevant to pointing, but summary combines acquisition and tracking; Phase 0 separately recomputed locked-state stats from rows |
| Core processing FPS |1000*N/sum(processingMs); SIM times engine.step including synth; video times conversion/preprocess/tracker, excluding decode/probe/preview/logging and shadow scoring | Warmup frames included; not end-to-end. Different work boundaries across source types |
| Wall throughput | N/(worker wall duration since worker initialization), includes probe/decode/scheduling/pacing/report batches; excludes queue/process startup and main-manager final persistence/download | Rate at30Hz realtime tends slightly below30 due startup overhead. Need separate capture cadence, core speed, and end-to-end budget |
| Legacy browser metrics | closed-loop measured/predicted angular error; frame-count lock; rolling rings assume60Hz; smoothed rAF FPS | Cannot replace primary metrics or prove20FPS processing. Coast prediction is not ground truth |

Current automatic reports cannot fully reconstruct truth-error arithmetic independently: they persist errors, centroids, and state but omit raw SIM truth x/y/visibility/identity and applied disturbance vectors. The audit trusts inspected `simulationSample` math only within those limits; future schema should retain scoring truth separately.

## Exact diagnostic scenarios

All following runs use freshly compiled baseline, seed shown (otherwise42),640x480,4x3deg,30Hz source,8source seconds unless realtime-default3s; Gaussian default spot unless square case;5deg/s shared limit; no ML. Patches and complete resolved configs are in the linked evidence index. These short diagnostics locate failures, not statistically certify the envelope. Some existing suites intentionally run concurrent workers; exploratory timing is machine/load-dependent. Clean repeat deterministic non-timing hashes are compared in BASELINE_FREEZE.

[Full run/config/threshold index](audit/ps26169-20260924T192532Z-f310d486/experiments/index.json). “No lock” is a failed acquisition observation at the8s deadline; null error/loss is unavailable, never a PASS. No observed loss means reacquisition was not exercised.

| Scenario | Acq s | Max centroid px | Max truth pointing while TRACKING px | Post-acq loss % | Max total reacq s | Core / wall FPS |
|---|---:|---:|---:|---:|---:|---:|
| [linear-seed1](audit/ps26169-20260924T192532Z-f310d486/experiments/linear-seed1.json) | 2.400 | 0.424 | 6.919 | 0.000 | — | 566.5 / 511.4 |
| [circular-seed1](audit/ps26169-20260924T192532Z-f310d486/experiments/circular-seed1.json) | 0.900 | 0.128 | 6.724 | 0.000 | — | 552.6 / 491.5 |
| [figure8-seed1](audit/ps26169-20260924T192532Z-f310d486/experiments/figure8-seed1.json) | 0.433 | 0.088 | 6.869 | 0.000 | — | 552.7 / 461.4 |
| [random-seed1](audit/ps26169-20260924T192532Z-f310d486/experiments/random-seed1.json) | 1.067 | 0.107 | 10.629 | 0.000 | — | 575.7 / 512.0 |
| [linear-seed42](audit/ps26169-20260924T192532Z-f310d486/experiments/linear-seed42.json) | 2.333 | 0.566 | 6.697 | 0.000 | — | 490.7 / 432.7 |
| [circular-seed42](audit/ps26169-20260924T192532Z-f310d486/experiments/circular-seed42.json) | 0.900 | 0.087 | 6.766 | 0.000 | — | 508.5 / 407.0 |
| [figure8-seed42](audit/ps26169-20260924T192532Z-f310d486/experiments/figure8-seed42.json) | 0.433 | 0.082 | 7.033 | 0.000 | — | 449.8 / 354.4 |
| [random-seed42](audit/ps26169-20260924T192532Z-f310d486/experiments/random-seed42.json) | 0.933 | 0.106 | 7.268 | 0.000 | — | 534.5 / 468.9 |
| [linear-seed4242](audit/ps26169-20260924T192532Z-f310d486/experiments/linear-seed4242.json) | 2.333 | 0.711 | 6.855 | 0.000 | — | 516.5 / 460.6 |
| [circular-seed4242](audit/ps26169-20260924T192532Z-f310d486/experiments/circular-seed4242.json) | 0.900 | 0.105 | 6.811 | 0.000 | — | 550.4 / 488.0 |
| [figure8-seed4242](audit/ps26169-20260924T192532Z-f310d486/experiments/figure8-seed4242.json) | 0.433 | 0.080 | 7.008 | 0.000 | — | 414.0 / 362.8 |
| [random-seed4242](audit/ps26169-20260924T192532Z-f310d486/experiments/random-seed4242.json) | 0.967 | 0.155 | 8.845 | 0.000 | — | 434.9 / 384.1 |
| [square-5](audit/ps26169-20260924T192532Z-f310d486/experiments/square-5.json) | 0.400 | 0.680 | 8.079 | 0.000 | — | 545.6 / 466.0 |
| [square-10](audit/ps26169-20260924T192532Z-f310d486/experiments/square-10.json) | 0.433 | 0.674 | 6.623 | 0.000 | — | 574.9 / 507.3 |
| [square-20](audit/ps26169-20260924T192532Z-f310d486/experiments/square-20.json) | No lock | — | — | — | — | 433.9 / 399.1 |
| [gaussian-0](audit/ps26169-20260924T192532Z-f310d486/experiments/gaussian-0.json) | 0.433 | 0.082 | 7.033 | 0.000 | — | 263.3 / 250.3 |
| [gaussian-5](audit/ps26169-20260924T192532Z-f310d486/experiments/gaussian-5.json) | 0.433 | 0.156 | 7.028 | 0.000 | — | 255.2 / 239.7 |
| [gaussian-10](audit/ps26169-20260924T192532Z-f310d486/experiments/gaussian-10.json) | 0.433 | 0.242 | 6.911 | 0.000 | — | 259.0 / 245.3 |
| [gaussian-15](audit/ps26169-20260924T192532Z-f310d486/experiments/gaussian-15.json) | 0.967 | 0.344 | 7.412 | 0.000 | — | 261.8 / 248.8 |
| [gaussian-20](audit/ps26169-20260924T192532Z-f310d486/experiments/gaussian-20.json) | No lock | 0.470 | — | — | — | 226.7 / 216.1 |
| [jitter-5](audit/ps26169-20260924T192532Z-f310d486/experiments/jitter-5.json) | 7.867 | 0.198 | 11.624 | 40.000 | 0.067 | 575.6 / 509.4 |
| [jitter-10](audit/ps26169-20260924T192532Z-f310d486/experiments/jitter-10.json) | No lock | 11.713 | — | — | — | 496.1 / 450.1 |
| [jitter-15](audit/ps26169-20260924T192532Z-f310d486/experiments/jitter-15.json) | No lock | 12.046 | — | — | — | 488.3 / 442.6 |
| [jitter-20](audit/ps26169-20260924T192532Z-f310d486/experiments/jitter-20.json) | No lock | 12.121 | — | — | — | 476.1 / 416.6 |
| [haze](audit/ps26169-20260924T192532Z-f310d486/experiments/haze.json) | 0.433 | 0.108 | 7.032 | 0.000 | — | 537.3 / 484.1 |
| [fog](audit/ps26169-20260924T192532Z-f310d486/experiments/fog.json) | 0.433 | 0.091 | 6.829 | 0.000 | — | 517.6 / 459.0 |
| [rain](audit/ps26169-20260924T192532Z-f310d486/experiments/rain.json) | 0.433 | 0.108 | 6.842 | 0.000 | — | 551.3 / 494.4 |
| [low_light](audit/ps26169-20260924T192532Z-f310d486/experiments/low_light.json) | 0.433 | 0.092 | 7.021 | 0.000 | — | 513.3 / 462.5 |
| [platform-linear-20](audit/ps26169-20260924T192532Z-f310d486/experiments/platform-linear-20.json) | 1.033 | 0.373 | 17.019 | 0.000 | — | 561.7 / 445.7 |
| [salt-raw](audit/ps26169-20260924T192532Z-f310d486/experiments/salt-raw.json) | No lock | 655.257 | — | — | — | 151.5 / 144.0 |
| [salt-median](audit/ps26169-20260924T192532Z-f310d486/experiments/salt-median.json) | 0.400 | 0.549 | 7.890 | 0.000 | — | 33.7 / 33.3 |
| [poisson](audit/ps26169-20260924T192532Z-f310d486/experiments/poisson.json) | 0.433 | 0.153 | 6.989 | 0.000 | — | 62.3 / 61.1 |
| [dropout-1s](audit/ps26169-20260924T192532Z-f310d486/experiments/dropout-1s.json) | 0.433 | 0.082 | 17.291 | 13.596 | 1.033 | 578.7 / 516.0 |
| [combined-moderate](audit/ps26169-20260924T192532Z-f310d486/experiments/combined-moderate.json) | No lock | 0.584 | — | — | — | 32.0 / 31.7 |
| [combined-max](audit/ps26169-20260924T192532Z-f310d486/experiments/combined-max.json) | No lock | 483.431 | — | — | — | 20.1 / 20.0 |
| [realtime-default](audit/ps26169-20260924T192532Z-f310d486/experiments/realtime-default.json) | 0.433 | 0.082 | 7.033 | 0.000 | — | 167.8 / 29.9 |
| [figure8-seed42-repeat](audit/ps26169-20260924T192532Z-f310d486/experiments/figure8-seed42-repeat.json) | 0.433 | 0.082 | 7.033 | 0.000 | — | 592.7 / 443.3 |

The20x20 square failure is independent of motion/search: a static centred square renders, but the detector rejects its spatial second moment above the4.6px PSF gate. Merely switching the profile default to square is insufficient. A nominal5pixel square can rasterize6x6 at half-pixel centre due inclusive edges. No global geometry acceptance is established by the old bright-area check.

Gaussian sigma20 still produces low centroid error on detected frames but never locks in this diagnostic; SNR and accepted-state dwell matter. Raw10% impulse noise can select distractors with655px error; median preprocessing improves this case but adds substantial cost. Combined-max reaches about20FPS core and slips below20FPS wall, with no lock. Tuning thresholds broadly or hiding losses would invalidate the audit.

Synthetic MP4270frame fixture: acquisition0.233333s,3s deliberate occlusion, total reacquisition3.233333s, recovery after detection0.233333s, lock retention61.481%, post-acquisition loss36.882%. Primary report centroid accuracy remains null; the test's separate known-truth scorer gives0.280382px RMSE. This is synthetic evidence, not proof for evaluator/physical footage.

## A. Already compliant capabilities

Preserve the scoped PASS rows: monochrome raster, backend640x480/4x3 defaults and real projection, beacon/one-target generation, functional movable camera/detector/Kalman/control chain, executed noise stages, timestamped MP4 ingestion, PTZ bypass, and automatic reports. Do not replace these modules. PASS here does not cover the separately listed performance/envelope gaps. Missing optional multiple targets does not warrant an implementation task.

## B. Partial capabilities: surgical work

- Connect an explicit screen model to existing angular geometry; clarify frame/source/analysis pixel spaces.
- Correct target defaults/start policy, pixel-size support, and geometry-aware detection for required5..20 shapes.
- Expose true straight-line target motion and effective per-axis rate limits. Retain existing trajectories/profiles for compatibility.
- Clarify noise units and jitter displacement meaning; expose atmospheric brightness/contrast controls; fix optional spiral's2x displacement without deleting it.
- Integrate existing post-hoc reference scoring into durable Fastify runs with explicit scaling/rotation/PTS contracts.
- Retain current metrics while adding explicit identity/visibility, censored events, clocks, provenance, and threshold result reasons.
- Improve only evidenced acquisition/control/detector failures, after functional input semantics are correct. Keep GUI presentation tied to qualified evidence.

## C. Missing or unverified deliverables

Missing explicit independent scene-size contract; missing versioned PS26169_COMPLIANCE profile/status reporting; missing standalone executable package. Comprehensive deterministic compliance suite is specified in Phase 0 but not implemented. Final10-15 page technical report not located; user-manual material needs consolidation and verification. These are separate from optional research differentiation.

## Minimal implementation order (next phase only)

| Order | Work | Acceptance gate | Main risk |
|---|---|---|---|
|0| Keep baseline archive/results immutable; establish source/config/evidence identity | Reproduce saved non-timing traces; existing regressions intact | Accidentally comparing stale compiled JS to hashed TS |
|1 Functional blockers| Auditable scene/camera coordinate contract; profile defaults; target geometry/start/strict line; rate cap wiring and atmosphere parameters | Pixel/motion/limit invariants through API-worker-engine; valid20square detection; no model replacement | Scene mapping and stricter geometry can affect old scenarios |
|2 Benchmark-2 blockers| Durable reference import/post-hoc scoring, native coordinate transforms, full-source route qualification | Unknown truth stays null; known references score; shuffled/bad hashes rejected; tracker traces identical before/after references | Rotation/scaling/frame alignment bias |
|3 Measurable performance| Lock/error/clock contract and targeted fixes for measured failures | Repeated mandatory-envelope tests; never-acquire/unresolved loss explicit; no weakening tests | Competing SNR/false-positive/latency requirements |
|4 Evidence/reporting| Evidence schema, git/config/source/environment hashes, applied disturbance and scoring truth sidecars, per-scenario causes | Report arithmetic recomputed independently; replay deterministic; preserved old report formats | Report overhead must be included in throughput |
|5 Required GUI and delivery| Profile readback and category status, consolidated manual/technical report, standalone packaging | No PASS without linked qualified experiment; clean-machine demonstration | UI showing stale evidence or wrong execution path |

No advanced research feature, large model, cosmetic UI change, module replacement, or production config/profile was implemented in Phase 0. The test plan is a declarative next-phase acceptance contract, not a claim that every listed test ran.

## API and OpenAPI inventory

Primary Fastify routes registered in `src/backend/server.ts`:

| Method | Route |
|---|---|
| OPTIONS | `/*` |
| GET | `/api/ml/status` |
| GET | `/api/health` |
| GET | `/health` |
| GET | `/api/config` |
| POST | `/api/config/validate` |
| GET | `/api/camera/devices` |
| GET | `/api/runs` |
| POST | `/api/runs` |
| GET | `/api/runs/:id` |
| POST | `/api/runs/:id/start` |
| POST | `/api/runs/:id/stop` |
| DELETE | `/api/runs/:id` |
| GET | `/api/runs/:id/state` |
| GET | `/api/runs/:id/telemetry` |
| GET | `/api/runs/:id/metrics` |
| GET | `/api/runs/:id/report` |
| GET | `/api/runs/:id/media` |
| GET | `/api/runs/:id/observations` |
| GET | `/api/runs/:id/stream` |
| POST | `/api/video/analyze` |
| GET | `/api/benchmarks` |
| POST | `/api/benchmarks/run` |
| GET | `/api/openapi.json` |
| GET | `/` |

`GET /api/openapi.json` emits OpenAPI 3.1 using Zod Run/Video schemas. It is a hand-built description: generic response descriptions, incomplete response schemas, omitted benchmark body details and observations pagination parameters. This is not a complete response-validation contract. Actual route behavior and captured responses are the authority for this audit. Primary Fastify has no reference/ground-truth scoring endpoint.

Next routes are separate: `GET/POST /api/fsoc/scout` for legacy simulation/video/benchmark/stop/references and downloads; `GET/POST /api/cloud/track` for stateless frame tracking with signed continuation. They do not forward through RunManager. Environment controls include FSOC_PORT, FSOC_RUNS_DIR, FSOC_UPLOAD_MAX_BYTES, FSOC_MEDIA_BUDGET_BYTES, FSOC_ANALYSIS_MAX_PIXELS, FSOC_FFMPEG_THREADS, FSOC_FFMPEG/FFPROBE, ML artifact/promotion controls and NEXT_PUBLIC_FSOC_HOSTED/API. Do not expose secret state keys in evidence.

Recommended Phase 1 category display from this audit: Camera FAIL; Target PARTIAL; Motion PARTIAL; Control PARTIAL; Performance NOT VERIFIED (known failed scenarios linked); Disturbances PARTIAL; Benchmark-2 PARTIAL. These are a documented proposal, not an implemented GUI. Requirement-level performance rows remain PARTIAL because implementations exist but full criteria are unproved and counterexamples exist.

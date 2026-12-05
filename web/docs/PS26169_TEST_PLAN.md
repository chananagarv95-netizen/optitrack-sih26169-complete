# SIH26169 deterministic compliance test plan — Phase 1B

Executed functional checks are recorded below. This does not convert the historical118-family comprehensive plan into executed acceptance results. [Phase1B evidence and exact commands](implementation/phase1b-20260925/README.md).

## Executed Phase 1B gates

| Gate | Oracle and evidence | Result |
|---|---|---|
| Rectangular geometry | Wide/tall scenes and cameras; independent anisotropic FOV; round-trip projection and actual detected pixels | PASS |
| Normalized input | Synthetic frame identity/dimensions/timestamps, backpressure, abort, invalid buffers/intervals; identical frame under synthetic/MP4/live metadata | PASS |
| MP4 timing |90frames at30FPS;20-frame VFR fixture with nonzero2s PTS; per-frame PTS and duration assertions | PASS |
| Actuation | Independent per-axis saturation, acceleration, reversals, boundary/invalid inputs; selected tilt10 exceeds shared5; injected adapter called by tracker | PASS |
| Disturbance placement | Platform increment bounds for four patterns; pointing jitter seam; pixel photometry; beacon-only occlusion; glint; gust decay and seeded turbulence | PASS |
| Scoring | Known0/5/10px residuals; independent RMSE/nearest-rankP95/max; misses/loss/false detections; partial and absent labels | PASS |
| Reference mapping | Nonuniform X/Y pixel-centre scaling; reject hash/dimension/duplicate/PTS/index/bounds mismatch | PASS |
| Durable integration | Real workers, rectangular PS, MP4 upload, post-hoc analytic labels; unchanged NDJSON after scoring; hashed sidecar; restart persistence | PASS |
| GUI configuration | PS/legacy adapter; independent dimensions/FOV/limits; actual browser create/start and returned configuration | PASS |
| GUI MP4/reference flow |20px square30FPS fixture, no truth → NOT VERIFIED, imported analytic truth → coverage PASS, performance remains NOT VERIFIED; no page errors | PASS |
| Square MP4 detection |5/10/15/20 square profiles use existing geometric detector gate | PASS |
| Phase1A regression |9/9groups including detector/motion/worker evidence | PASS |
| Selected legacy regression |12/12scripts, including18/18legacy PS assertions; rotated/VFR/4K ingestion | PASS |
| Legacy trace preservation |240frames match every pre-existing non-timing field;4new evidence fields documented separately | PASS |
| Build and typecheck | Backend build, production Next build, separate tsc --noEmit | PASS |

The13 contract groups are in `scripts/fsoc-phase1b-check.mjs`; the browser workflow is in `scripts/fsoc-phase1b-browser-check.mjs`. Results: [contract](implementation/phase1b-20260925/batch-d-contract/results.json), [browser](implementation/phase1b-20260925/resumed-browser/browser-results.json), [accepted commands](implementation/phase1b-20260925/accepted-checks.json). The original failed GUI attempt remains preserved; explicit label associations fixed exact control lookup. Build retains the existing file-tracing warning.

## Reproduction and scope

Compile with `npm run backend:build`, then execute `node scripts/fsoc-phase1b-check.mjs` with a fresh FSOC_PHASE1B_EVIDENCE directory. The script needs ffmpeg/ffprobe and the generated scout fixture `scout-output/beacon-640x480-30fps.mp4`; regenerate that with the unchanged scout regression if needed. It uses Fastify injection plus real worker threads and closes its own server. `--unit-only` omits durable integration.

The browser script requires the isolated backend at FSOC_TEST_URL and frontend port3017, Playwright (PLAYWRIGHT_MODULE) and Chrome (CHROME_EXECUTABLE). Run the frontend with NEXT_PUBLIC_FSOC_API pointing at that backend. It selects Synthetic and MP4 without activating Real Camera. Machine-specific helper paths are recorded, not portable installation assumptions. Use new output directories; do not overwrite frozen evidence.

PASS scope is functional. No new hardware, physical gimbal or advanced research feature was implemented. Real/evaluator input, sustained cadence, full disturbance combinations, physically calibrated angles and formal SIH threshold acceptance remain NOT VERIFIED. Labels are analytic generator truth, never copied from detections. Test/source inventories and SHA-256 ledgers bind the evidence to the tested implementation.

---

## Historical Phase 1A executed gates and Phase0 future specification

The following is preserved from the accepted Phase1A plan; its statements about work not yet implemented describe that historical phase. The Phase1B section above is authoritative for current executed scope.

# SIH26169 deterministic compliance test plan — Phase 1A update

The targeted Phase1A suite is now executable: [`scripts/fsoc-phase1a-check.mjs`](../scripts/fsoc-phase1a-check.mjs). The original 118-family comprehensive plan remains below as future work, and its machine-readable cases are still labelled planned. Do not treat them as executed merely because a related Phase1A fixture passed.

## Executed Phase 1A gates

[Recorded results](implementation/phase1a-20260925/phase1a/phase1a-results.json), [commands and run provenance](implementation/phase1a-20260925/README.md).

| Gate | Deterministic oracle | Result |
|---|---|---|
| Profile and validation | Exact defaults; reject below-minimum scene/Hz, bad size/version/location/count; legacy defaults retained | PASS |
| Scene/camera | Round-trip scene/bearing mapping; initial640x480 viewport over2000x2000 plane; independent focal axes/FOV; exact centre; edge pixels blanked | PASS |
| Motion and starts | Strict line coordinates, circle radius, figure8 equations, seeded random replay;9000 steps per motion;100 whole-scene random starts | PASS |
| Square detector | All 16 integer sizes x3positions x3seeds x5 Gaussian sigmas0/5/10/15/20 =720fixtures | PASS |
| Impulse/Poisson | Sizes 5/10/15/20 x3positions x3seeds x2noise types =72fixtures;10% impulse uses configured median3 | PASS |
| Renderer |48real square renders with exact size-squared support; repeated detection after additional Gaussian20; intrinsic read noise retained | PASS |
| Optional circle |4sizes x3positions; selectable/rendered/detected | PASS |
| Rejections |20hot-pixel, oversized, streak, broad Gaussian and noise-only cases; baseline20-square failure still reproducible without geometry prior | PASS |
| Full path |11API/worker runs; all 4motions, all 4required representative sizes, whole-scene default, report/config hash and repeat-trace equality | PASS |
| Existing regressions |12selected unchanged scripts, including18/18legacy PS assertions | PASS |
| Builds and types |Backend build; full Next build; separate tsc --noEmit | PASS |

Run `npm run backend:build`, then `node scripts/fsoc-phase1a-check.mjs`. The suite uses Fastify injection with real worker threads, writes isolated files under `FSOC_PHASE1A_EVIDENCE` (default `/private/tmp/optitrack-phase1a-check`), and closes its own server. Choose a new evidence directory for each preserved acceptance run. `--unit-only` skips API/worker tests. The script never labels acquisition/tracking performance compliant.

The saved regression runner executes from a clean baseline archive plus the Phase1A patch with copied installed dependencies. Its context file and paths must be recreated for reproduction. Network build retries are only for existing Google Fonts dependencies. Localhost sandbox denials are preserved separately from successful authorized HTTP tests.

No physical webcam, evaluator-supplied MP4, GUI interaction, independent rectangular extents or full-envelope performance claim is covered by this batch.

---

# Historical Phase 0 comprehensive test specification (future cases)

# SIH26169 deterministic compliance test plan

**Phase 0 specification only. No executable compliance suite, application profile, or UI was implemented.** Existing tests and forensic probes were executed and frozen separately; their results are in BASELINE_FREEZE. This plan is the next-phase acceptance contract, honoring the instruction “DO NOT IMPLEMENT YET.”

## Artifacts and protocol

- [Machine-readable cases](PS26169_TEST_CASES.json): 118 deterministic case families with parameter/oracle/evidence requirements. Every entry says PLANNED_NOT_EXECUTED_AS_COMPLIANCE. These are not PASS records.
- [Proposed profile specification](PS26169_PROFILE_SPEC.json): PS26169_COMPLIANCE, version1, auditable values, explicitly not accepted by the current API.
- Primary qualification path: local GUI -> Fastify -> RunManager -> worker -> SIM/MP4 -> real detector/filter/control -> persisted report. Validate UI separately; direct engine tests supplement, never replace, API wiring.
- Seeds1,42,4242,26169,20260925; three fresh-process repetitions per seed;60seconds per simulation case (long enough for full trajectory cycles). No unrecorded random default. Run sequentially for speed qualification, then a separate concurrency2 responsiveness test.
- Score acquisition from cold start; no warmup exclusion from acquisition/loss/error compliance. Include all core processing frames; additionally report a predeclared2..60s steady-state timing window without using it to hide cold-start failure.
- Every run keeps resolved config, exact source/build identity, raw observations, scoring-only truth, input hashes, clocks, thresholds and reasons. Preserve baseline files and original failed attempts. Timing varies; deterministic assertions compare non-timing fields only, with declared cross-runtime numeric tolerance.

## Proposed compliance defaults

| Parameter | Value | Authority / interpretation |
|---|---|---|
| Scene / camera |2000x2000 /640x480 | Separate PS requirements; do not use camera enlargement as scene compliance |
| Camera type/FOV/source rate/start |mono FPA /4x3deg /30Hz /scene centre | PS defaults/minimum |
| Target |one /square /10x10 /seeded random scene location | PS mandatory/default; width and height each5..20 |
| Target motion |strict linear baseline; circular/figure8/random selectable | Four mandatory; PS does not prescribe default target motion |
| Pan/tilt limits |5deg/s each, selectable5..10 | PS defaults/range; real effective actuator and controller must match |
| Control updates |30Hz baseline | Engineering choice satisfying>=20Hz; no duplicate dead setting |
| Platform |linear, amplitude0 clean baseline; selectable through20px/frame | Linear PS default; zero amplitude is explicit engineering clean choice |
| Noise/jitter/atmosphere |No added stages /0 /clear, explicit intrinsic read noise | Clean choices, not invented PS mandated defaults; test required extremes separately |
| Seed/duration/ML |42 /60s /off | Engineering reproducibility choices; AI-assisted wording does not require a large model |

Resolve one profile/config layer, display effective values, hash that result, and preserve existing non-profile configurations. Scene origin, random-start bounds and camera initial coordinates must be fixed before implementation. Do not relocate random starts into the FOV just to make acquisition pass.

## Functional and geometric oracles

| Area | Required cases and assertions |
|---|---|
| Camera | Independent2000scene and640x480 viewport; mono bytes; default4x3 and changed anisotropicFOV; centre position;30/60Hz; profile rejects<30; source/generated/processed counts distinct |
| Target | One designated beacon;5x5/10x10/20x20 plus5x20/20x5; integer/half-pixel/edge positions; exact support convention; square default; optional shapes affect actual pixels; static20square accepted; no silent Gaussian size no-op |
| Starts | Centre/custom/corner/outside initial FOV; default seeded random across whole scene; same seed repeat, different seeds distribution; t0 measured before advance |
| Motions | Independent truth oracles for straightness/constant velocity, circle radius/period, figure8 crossing/lobes, seeded nontrivial random walk. Run60s, not just3s completion |
| Control | Independent5/7.5/10 caps, combinations5/10 and10/5; force saturation both signs; compare commands, derivatives and actual rates; shared5 must not suppress selected10;>=20Hz measured updates |
| Noise | Gaussian sigma0/5/10/15/20; salt&pepper10% with/without median; Poisson photons/DN0.1/0.5/1/2/10; ordered combinations; flat-field mean/variance/corruption rate; seed replay |
| Jitter |0,+/-5,+/-10,+/-15,+/-20; deliberately exercise boundaries, not random absence of exceedance; record offsets and consecutive true projected displacements |
| Platform |Linear0/5/10/15/20, verify max per-frame displacement; optional pattern limits including spiral; isolate camera control and target movement when measuring injected disturbance |
| Atmosphere |All five; independent brightness/contrast sweeps; pixel-stage photometry then real target tracking; rain nondeterminism controlled by seed |
| Negative cases |No target, wrong bright object, fullFOV exit/return, abrupt relocation, nonrecovering final occlusion; false locks and null metrics cannot produce a PASS |
| Combined |Moderate haze+Gaussian5+salt10%+median+jitter5+platform5; maxfog+Gaussian20+Poisson+salt+median+jitter20+platform20; smallbeacon/rain; lowlight/random. These are explicit stress cases, not completeCartesian coverage |

The source says noise standard deviation “20 pixels,” while image intensity noise is currently DN. **Do not pretend that sigma maps identically to all distributions.** The case catalog reserves sigma0/5/10/15/20 for Gaussian, salt&pepper and Poisson as requested, but salt/Poisson sigma sweeps are CONTRACT_PENDING until the unit/reference intensity and parameter mapping are agreed. Their currently valid probability/photons tests are independent. Salt10% on an8-bit flat field can have intensity standard deviation above20DN; Poisson variance depends on intensity. A numeric sigma field alone cannot solve this ambiguity. Intrinsic3.2DN remains present at injected sigma0 and must be reported.

Jitter ±A per exposure and maximum adjacent-frame displacement A are different contracts. Current implementation gives up to2A adjacent changes. Capture both and qualify against the accepted PS interpretation; do not silently relabel. Platform projected displacement also needs measurement because nominal pixel-to-angle conversion is nonlinear away from boresight.

## Performance acceptance and denominators

The PS does not define the error statistic/window, loss denominator, or reacquisition origin. Keep these interpretations explicit; until resolved, global performance stays NOT VERIFIED, and known failed observations remain FAIL. Conservative reporting includes the following parallel measurements:

| Criterion | Required evidence and decision |
|---|---|
| Acquisition<=2s | From run/source t0 to first valid lock, including search; independent identity correctness. If run>=2s and never locks, FAIL with timeout/censored duration. Record firstvisibility/detection/acceptance/lock separately |
| Error<=10px | Raw centroid vs truth, filtered estimate vs truth, truth-to-centre and detection-to-centre; mean/RMSE/max, all-valid/locked/post-acquisition populations, counts. Do not substitute centroid RMSE for maximum pointing error. Assert approved statistic/window; show conservative max separately |
| Target loss<5% | Existing time-weighted state-loss plus frame-based miss fraction and truth-visible/identity-correct loss; full-start and post-acq denominators. No-acq is explicit overall failure; do not cast null to0 |
| Reacquisition<=1s | Loss-to-lock total and truth-reappearance-to-lock separated; detection-return proxy labeled. Retain each completed and censored event; test0.2/0.5/1/3s occlusions. No loss event means NOT EXERCISED, never PASS |
| Processing>=20FPS | Core N/time plus full pipeline throughput, decode/probe/serialization/IO and transport clock boundaries; mean andp50/p95/p99/max processing/latency, frame drops/backlog. Do not use nominal30 as measured throughput |
| Camera/control rate | Source30Hz and updates>=20Hz separately from throughput; actual timestamp intervals, deadline misses and delivery cadence across60s; explain any asynchronous processing contract |

Report each seed/repetition, worst case, median and dispersion. No pooling easy seeds to conceal a required-scenario failure. A full-scope PASS requires every mandatory planned case and a declared interpretation of ambiguous PS measurements; confidence intervals describe evidence, not permission to ignore failed cases. Optional trajectories are regression obligations if retained, not new mandatory PS capabilities.

## Benchmark-2 and report suite

1. Use hashed synthetic fixtures with independently generated truth:640x480,2000x2000 full scene,4K,30FPS, VFR/nonzeroPTS,90degree rotation, background clutter, known centroid locations and visibility. Add evaluator files when supplied; never invent their truth.
2. Decode every frame through primary Fastify MP4 path. Verify frame index/PTS/count, source/analysis resolution and pixel-centre scaling. Keep unrotated source and displayed coordinates explicit. Timing doesn't alter pixels.
3. Vary advisory pan/tilt limits while keeping input fixed; centroid/state traces identical, commands may change. This proves PTZ bypass rather than trusting a boolean flag.
4. Before references: accuracy is null with reason. After validated post-hoc references: independently recompute centroid/filtered RMSE and max, map to native pixels, preserve counts. Incorrect input hash, duplicates, nonmonotonicPTS or out-of-bounds points rejected. Tracking/control/state hashes unchanged by scoring.
5. Acquire, forced loss, return, and final nonrecovery with independent visibility. Record lock semantics different from SIM pointing lock.
6. Verify JSON/CSV/NDJSON row counts, summary arithmetic, persisted hashes, complete evidence manifests, stopped/failed/restarted runs, report-write failures. Download through API, not just inspect memory. Errors remain null where unobservable.
7. Hosted browser preview cannot certify full MP4 benchmark completeness because it resizes/drops frames; test and label it separately. Physical webcam capability remains distinct.

## GUI and regression gates

Use the selected compliance profile through actual GUI controls, inspect network effective config and returned run hash, then assert actual pixels/commands/metrics. Show category status Camera/Target/Motion/Control/Performance/Disturbances/Benchmark-2 derived from qualified evidence. Performance starts NOT VERIFIED; missing or stale run/effective-config evidence cannot turn it PASS. A known qualified failure should remain visible. Existing noncompliance demo modes remain available and clearly identified.

Run the existing12 baseline suites unchanged, plus targeted new tests. No snapshot regeneration to erase regressions; compare with the frozen source/telemetry. Only after functional/evaluator/report gates and packaging/manual checks are complete should a differentiated research phase be considered.

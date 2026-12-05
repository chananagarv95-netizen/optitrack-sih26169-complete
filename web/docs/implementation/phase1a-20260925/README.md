# Phase 1A implementation evidence — scene and target contract

**Phase 1A complete. Phase 1B was not started. Acquisition/tracking/performance compliance remains NOT VERIFIED.**

Baseline `f310d486172fdcbfe99a817a3b0b39301a8abc31` remains the repository HEAD on `feature/red-light-demo`. The Phase1A source changes are uncommitted. No branch switch, deployment, model training, advanced feature or existing-test modification was made. The shortened/mistyped baseline supplied in the approval was resolved against the accepted Phase0 commit. The original archive and all 444 Phase0 artifacts were verified; pre-edit copies of updated documents are in [baseline-docs](baseline-docs/). [BASELINE_FREEZE.md](../../BASELINE_FREEZE.md) is unchanged.

## Implemented contract

`POST /api/config/validate` or `POST /api/runs` accepts:

```json
{"profile":"PS26169_COMPLIANCE"}
```

`GET /api/config` exposes `profiles.PS26169_COMPLIANCE.configuration`, `implementation_phase: "1A"` and `performance_status: "NOT VERIFIED"`. Existing requests with no profile retain their previous defaults. OpenAPI includes the new profile.

| Parameter | Resolved behavior |
|---|---|
| Profile | PS26169_COMPLIANCE, version1 |
| Scene | Default/minimum 2000x2000; configurable integer dimensions up to 16000 per axis |
| Camera | Monochrome FPA abstraction;640x480 default, independent of scene dimensions |
| FOV |4x3 degrees default; applied independently through horizontal/vertical focal lengths |
| Update |30Hz default; PS profile validates30..60Hz; fixed source time step1/fps |
| Camera start |Scene centre (999.5,999.5) under integer pixel-centre convention; sensor centre (319.5,239.5) |
| Target |One beacon; square default, circle selectable; integer square side5..20, default 10 |
| Start location |Whole-scene seeded random by default, with full-target boundary margin; explicit scene x/y supported |
| Motion |Straight line, circular, figure8, random; deterministic reflecting boundaries |
| Existing control/filter/state |Preserved; scene truth is confined to image formation and scoring/telemetry |

An explicit start example is:

```json
{
  "profile":"PS26169_COMPLIANCE",
  "motion":"linear",
  "target":{"size_px":20,"initial_location":{"mode":"position","x_px":999.5,"y_px":999.5}}
}
```

The finite scene is computational: target positions and boundaries, camera mapping and actual image clipping use it. It does not allocate a separate 2000x2000 image. Camera rays intersect a reference plane calibrated to one scene pixel per sensor pixel at the initial boresight. Off-axis footprints follow perspective. Target size is explicitly in sensor pixels before exposure smear, so this is not a fixed physical target-size model. Camera boresight stays within the scene; the viewport can cross its edge, and those pixels are blanked before configured noise. Random starts are not restricted to the camera FOV.

Scene trajectories use documented engineering defaults: straight line80/24px/s; circular radius120px at0.35rad/s; figure8 amplitudes140/80px at0.4rad/s; random acceleration redraws at deterministic0.7–2.3s intervals with per-axis speed capped at120px/s. These are not PS-prescribed values. Circle/figure8 geometric identities hold before wall reflection. The original angular motion implementation remains available unchanged for legacy configurations.

## Detector investigation and fix

A discrete uniform N-pixel square has per-axis variance `(N*N-1)/12`. At N=20, RMS width is 5.766px, exceeding the Gaussian detector's 4.6px PSF gate. The original rejection is reproduced by a test using the unchanged detector with no geometry prior.

Geometric targets now supply their configured shape/size to the detector, never their position or visibility. Candidate acceptance uses expected extent, bounding-box aspect, occupancy, mean-to-peak intensity flatness and normalized second moments. The global Gaussian gate is unchanged. The renderer's square support is half-open, eliminating the extra row/column at particular integer/half-pixel phases. Surface brightness is constant; total flux grows with area.

The geometry model permits two pixels of extent uncertainty for raster phase, median preprocessing and modest smear. It does not certify large motion smear or arbitrary distractors. These limits are explicit and are not hidden by changing lock/error thresholds.

## Changed files and test coverage

| File | Change | Direct evidence |
|---|---|---|
|[schema.ts](../../../src/backend/schema.ts)|Versioned opt-in profile/defaults/validation; legacy schema retained|Profile and invalid-input checks; API validation|
|[server.ts](../../../src/backend/server.ts)|Profile discovery through existing config route; OpenAPI accepts profile|API discovery/OpenAPI; backend/edge regressions|
|[worker.ts](../../../src/backend/worker.ts)|Pass scene contract into engine; retain resolved initial geometry and per-frame scene fields|11real worker runs; raw reports; replay|
|[manager.ts](../../../src/backend/manager.ts)|Include scene module in engine fingerprint|Engine version in reports; source/build inventory and run provenance|
|[backend/types.ts](../../../src/backend/types.ts)|Optional scene telemetry|Typecheck; persisted worker traces|
|[scene.ts](../../../src/sim/scene.ts) (new)|Finite plane, mapping, clipping, bounded scene truth adapter|Round trips, FOV/centre/edge tests, analytic trajectories, random replay|
|[engine.ts](../../../src/sim/engine.ts)|Opt-in truth adapter/scene boundaries; geometry prior; scene telemetry|Renderer/worker tests; exact legacy replay|
|[detector.ts](../../../src/sim/detector.ts)|Configured geometric acceptance without widening Gaussian gate|792noise fixtures, renderer/circle tests and20negative fixtures|
|[imageSynth.ts](../../../src/sim/imageSynth.ts)|Exact integer square raster support; corrected flux comment|48real-renderer cases; existing PS geometry regression|
|[sim/types.ts](../../../src/sim/types.ts)|Optional scoring-only scene frame fields|Typecheck and exported telemetry|
|[fsoc-phase1a-check.mjs](../../../scripts/fsoc-phase1a-check.mjs) (new)|Executable deterministic contract suite and real-worker integration|9/9groups PASS|

Updated documents: [matrix](../../PS26169_COMPLIANCE_MATRIX.md) and [JSON](../../PS26169_COMPLIANCE_MATRIX.json), [gap analysis](../../PS26169_GAP_ANALYSIS.md), [test plan](../../PS26169_TEST_PLAN.md), [profile specification](../../PS26169_PROFILE_SPEC.json). The original 118-case plan and existing test scripts were not weakened or relabelled as passed.

## Verification results

| Check | Result | Evidence |
|---|---|---|
|Phase1A tests|9/9groups PASS|[results](phase1a/phase1a-results.json), [command](phase1a-final.result.json)|
|Square/noise fixtures|720Gaussian +72impulse/Poisson fixtures PASS|Full fixture records in results|
|Gaussian coverage|All 16integer sizes 5..20 x3positions x3seeds x sigma0/5/10/15/20|Worst independent-fixture centroid residual0.086492px; fixture-specific, not tracking compliance|
|Impulse/Poisson coverage|Sizes 5/10/15/20,3positions,3seeds;10%impulse with median3, Poisson1photon/DN|Worst fixture residual0.500001px rounded upward; no arbitrary-noise certification|
|Actual renderer|All 16sizes x3positions: exact side-squared bright support, detection before/after extra Gaussian20|Intrinsic 3.2DN read noise retained|
|Optional circle|4sizes x3positions PASS|Selectable/rendered/detected|
|Negative fixtures|20/20 rejected|Hot pixel, oversized block, thin streak, broad Gaussian and noise-only|
|Motion|9000steps per motion, bounds; analytic oracles; seed replay|36000truth steps total;100whole-scene random starts|
|API-worker|11runs PASS, including all 4motions and representative sizes|Resolved configs, source metadata and NDJSON retained|
|Legacy regression scripts|12/12 selected PASS|[accepted-checks.json](accepted-checks.json)|
|Existing PS script|18/18 assertions PASS|[ps-network.log](ps-network.log); old limitations still apply|
|Exact legacy replay|240non-timing rows match accepted Phase0 figure8 run, twice|[legacy-replay.json](legacy-replay.json)|
|Backend build|PASS|[backend-build-final.log](backend-build-final.log)|
|Frontend build|PASS with pre-existing file-tracing warning|[frontend-build-final.log](frontend-build-final.log)|
|Separate typecheck|PASS|[typecheck-final.result.json](typecheck-final.result.json)|

The 12scripts are backend, backend-edge, PS, scout, frame-source, green-P0, green-live, flashlight, red-profile, cloud-tracker, synthetic real-laser and MP4-P0. Hardware was not opened; generated optical footage is synthetic. Network-denied build/HTTP attempts are retained separately; authorized reruns passed. No test assertions were suppressed. Lint was not rerun in this batch; its accepted baseline status remains FAIL.

## Acceptance and matrix changes

All 10requested Phase1A acceptance gates are satisfied within their functional scope: profile loads; real independent scene;640x480camera;4x3FOV; centred initial camera; four motions; fullsquare 5..20support; selected regressions; build; typecheck. “>=30Hz” here establishes configured/source cadence, not full-envelope wall-clock scheduling performance.

Official rows promoted: **PS-01 FAIL→PASS; PS-06, PS-09, PS-11, PS-12 PARTIAL→PASS**. FN-01 becomes PASS. U-01 becomes PARTIAL because the loadable profile now implements Phase1A but still lacks later compliance controls/reporting/UI. PS-05, PS-10, U-03 and U-04 have updated implementation/evidence while remaining PARTIAL.

The 25official rows now contain **11 PASS / 14 PARTIAL / 0 FAIL / 0 NOT VERIFIED**. Across 47rows: **21 PASS / 23 PARTIAL / 2 FAIL / 1 NOT VERIFIED**. This is not full PS compliance. All performance rows remain PARTIAL and overall performance remains **NOT VERIFIED**.

PS-10 remains PARTIAL for independently configurable rectangular width/height under the broader Phase0 interpretation. The explicitly requested5x5 through 20x20 square contract has passed. Nothing here claims detector success under maximum combined disturbances, guaranteed acquisition from every random start, or compliance of the legacy/browser/hosted paths with the new profile.

## Provenance and reproduction

[manifest.json](manifest.json) records the baseline, branch, uncommitted implementation identity, engine fingerprint, runtime/tool versions, tests and raw-run count. [source-inventory.json](source-inventory.json) identifies all 11source/script changes; [repository-source-inventory.json](repository-source-inventory.json) includes unchanged source and symlink identities. [compiled-inventory.json](compiled-inventory.json) fingerprints the tested backend output. [run-provenance.json](run-provenance.json) binds 72preserved runs to configurations, timestamps, source metadata, metrics and raw artifact hashes. Earlier exploratory runs without the final scene-inclusive fingerprint are marked and excluded from final acceptance; the 11accepted Phase1A run IDs are explicit.

Reproduce by extracting the accepted baseline archive into a new directory and applying [phase1a.patch](phase1a.patch), or overlaying [changed-source.tar.gz](changed-source.tar.gz). Restore the recorded locked dependencies, Node/npm and ffmpeg environment. Run `npm run backend:build`, the new test script, `npm run build` and the recorded regression commands from [accepted-checks.json](accepted-checks.json). Use a fresh evidence directory and localhost port. The evidence helper paths in this run are machine-specific; recreate their context rather than writing into this frozen bundle. Raw timing is not expected to reproduce bit-for-bit; the legacy replay excludes only `processingMs` and cumulative `fps`.

## Remaining gaps and architectural concerns

- Independent rectangular extents; per-axis control cap wiring; complete noise/jitter/atmosphere semantics.
- Acquisition, tracking/pointing error, loss, reacquisition and full-envelope processing/wall-rate verification.
- Durable evaluator-reference scoring and alignment in the primary MP4 path; full automatic evidence schema.
- GUI profile selection/category status; executable packaging, manual and technical report.
- Off-axis scene/sensor pixel scales differ; sensor-size targets are an explicit virtual-beacon convention. A later requirement for physical dimensions needs a separately reviewed rendering contract.
- Target wall reflections and camera boresight clipping introduce boundary discontinuities. Their performance consequences are not certified.
- Fresh-worker determinism is verified. Historical same-instance reset/noise behavior is not claimed fixed.

**Stopped after Phase1A.**

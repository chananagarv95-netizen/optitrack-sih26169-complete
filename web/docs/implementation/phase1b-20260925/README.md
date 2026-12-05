# Phase 1B implementation evidence

**Phase1B complete. Stopped before Phase1C, hardware, ML or research work. Overall PS26169 performance remains NOT VERIFIED.**

Baseline HEAD remains `f310d486172fdcbfe99a817a3b0b39301a8abc31` on `feature/red-light-demo`. Implementation is uncommitted. No deployment, branch switch, dependency change, hardware access, ESP32/serial/servo/HIL code or advanced research feature was added. The accepted Phase1A scene, detector geometry, trajectories and existing architecture were extended through adapters; they were not replaced. The original session stopped during final GUI verification because of a usage limit; this resumed session completed that work and preserved the failed attempt.

## Outcome and acceptance

| Requested acceptance | Evidence and result |
|---|---|
|1. Independent rectangular scene/camera|PASS: wide/tall geometry fixtures and actual GUI/API run with3000x2200 scene,800x300 camera,8x2 degree FOV.|
|2. Camera input abstraction|PASS: normalized pixels, dimensions, frame index/sequence, source PTS, normalized time, duration, predictor dt and metadata; validation, backpressure and abort tests.|
|3. Synthetic path retained|PASS: shared perception boundary plus9/9 Phase1A groups; exact legacy trace comparison.|
|4. MP4 path|PASS:30FPS ingestion, variable frame intervals/nonzero PTS, rotated and4K fixtures; no simulated camera motion changes input pixels.|
|5. Reference scoring|PASS infrastructure: independent analytic labels produce centroid mean/RMSE/P95/max, detection/loss statistics and hashed sidecars; persisted after restart.|
|6. Missing truth|PASS behavior: status NOT VERIFIED, zero error samples, null error values; no fabricated score.|
|7. Rate/acceleration limits|PASS virtual limiting contract: independent axes, saturation, reversals, invalid/boundary inputs, requested/limited/applied telemetry.|
|8. Disturbance semantics|PASS documentation/regression scope: pointing versus pixel placement, noise/atmosphere ordering, occlusion, glint, gust decay and existing turbulence; limitations retained below.|
|9. GUI|PASS: PS/legacy profile, independent geometry/FOV/limits, source selection, square MP4 profile, reference import, category statuses and effective run readback.|
|10. Performance report|PASS generation: duration/FPS/processing/acquisition/reacquisition/error/retention/loss/provenance; SIH acceptance NOT VERIFIED.|
|11. Hardware abstraction|PASS interface scope: CameraSource and Actuator/VirtualGimbal; injected actuator tested in the recorded-frame tracker. Physical adapters absent.|
|12. No ESP32/servo/HIL|Confirmed in source delta; no new hardware dependencies; no camera opened.|
|13. No advanced research|Confirmed in source delta; legacy capabilities retained; estimator/detector algorithms not replaced.|
|14. Build|PASS backend and production frontend; existing Turbopack file-tracing warning remains.|
|15. Typecheck|PASS separate `tsc --noEmit --incremental false`.|
|16. Regressions|PASS13/13 Phase1B contract groups,9/9 Phase1A groups,12/12 selected legacy scripts and browser workflow.|
|17. Frozen baseline|All444 Phase0 and327 Phase1A artifact hashes verified using preserved superseded-document copies; HEAD unchanged.|

These PASS results describe the requested functional implementation gates. They do not certify SIH acquisition, tracking error, loss, recovery, processing throughput or hardware behavior.

## Camera and actuator boundaries

```mermaid
flowchart LR
  S[SyntheticSource] --> F[Normalized SourceFrame]
  M[Mp4FrameSource] --> F
  R[Existing capture adapter / future RealCameraSource] --> F
  F --> P[FramePerception]
  P --> D[Existing detector and centroid]
  D --> E[Existing Kalman estimator]
  E --> L[Existing pointing or image-association lock policy]
  L --> C[Existing PID controller]
  C --> A[Actuator limits and feedback]
  A --> V[VirtualGimbal]
  A -. future adapter .-> H[PhysicalGimbal]
  F --> O[Observations and metrics]
  O --> Q[Post-hoc reference scoring]
  T[Independent truth / imported references] --> Q
```

The detector/estimator/controller do not branch on source kind. SyntheticSource wraps the actual renderer buffer while preserving synchronous closed-loop scheduling; its consume method also supports sequential asynchronous consumers. Decoded MP4 uses the same normalized boundary. Existing LiveCameraSource only received the normalized dimensions; capture was not activated or reimplemented. Pixel buffers are borrowed until a consumer returns.

FramePerception shares pixel detection and coordinate/estimator updates. Existing synthetic pointing lock and fixed-video image-association policies retain their meanings. MP4 advisory control cannot steer recorded pixels. The existing controller remains independent of hardware transport; an Actuator supplies limits, feedback and applied-command evidence. The injected adapter test executes without hardware. VirtualGimbal wraps the previous virtual lag/rate/acceleration dynamics.

The explicit default acceleration is110deg/s² per axis, preserving the previous constant. PS pan/tilt rates validate5..10deg/s; omitted axes inherit the shared5deg/s default. The previous shared cap no longer prevents a selected10deg/s axis. The existing synthetic scene-position clamp runs after actuator integration and can reset a rate at the boundary; `actuation.applied` identifies the limiting/dynamics stage before that clamp. This is not a physical acceleration or travel-limit guarantee.

## Reference and reporting contract

`POST /api/runs/:id/references` accepts a finished MP4 run and this versioned shape:

```json
{
  "schema_version": 1,
  "filename": "independent-labels.json",
  "input_sha256": "<64-character SHA-256 from the run report>",
  "coordinate_space": "native_unrotated_pixels",
  "source_width": 640,
  "source_height": 480,
  "frames": [
    {"frame_index": 0, "source_timestamp_s": 0, "visible": true, "u": 319.5, "v": 239.5}
  ]
}
```

Use zero-based frame indices and absolute source PTS within1e-6s. Integer coordinates denote pixel centres. Native coordinates are unrotated: display-rotated labels must be converted by the reference producer. Detected analysis coordinates map as `native=(analysis+0.5)/scale-0.5`, independently on each axis. Hash, source dimension, duplicate index, PTS, unmatched index and bounds errors are rejected. No interpolation or detector rerun occurs during scoring.

Invisible labels require null u/v. Missing labels produce no score; partial label coverage reports PARTIAL. Complete reference coverage reports PASS for calculation/coverage only, even if misses or large errors exist. RMSE/mean/max/P95 include detected, visible-labelled frames; misses and false detections on labelled-invisible frames have separate counts. P95 uses nearest rank. Consecutive missed visible-reference frames form loss events; unlabelled/invisible frames split those events. These counts do not assert physical target identity.

Automatic reports preserve input filename/hash, normalized configuration/hash, run ID, seed where applicable, engine identifier, source/build hashes, source geometry/clocks and hashed reference sidecars. Source FPS, compute-only FPS and wall throughput remain distinct. Pointing offsets are separate from centroid error against truth. Legacy state-loss/acquisition/recovery semantics remain; pending loss is explicit. `performance_status` and `performance_report.status` remain NOT VERIFIED before and after reference import.

## Disturbance semantics and remaining limits

| Disturbance | Existing injection seam and tested behavior | Remaining interpretation/qualification |
|---|---|---|
|Platform motion|Equivalent boresight offsets before camera projection; linear/circular/figure8/random per-axis increments tested|Default remains none; optional spiral rotates twice as fast and may exceed its nominal bound; off-axis projected displacement not globally certified.|
|Camera jitter|Independent uniform per-axis +/-J excursion before projection; per-frame offsets recorded|Adjacent differences may approach2J; excursion versus displacement meaning unresolved.|
|Atmosphere|Post-render fixed contrast/veil presets; rain adds dark streaks after selected noise|No independent user brightness/contrast reductions; complete robustness unqualified.|
|Noise|Intrinsic3.2DN read noise; additional Gaussian DN, salt/pepper probability and Poisson photons/DN; ordered stages before median|The official generic pixel-sigma wording has no established mapping across all distributions.|
|Occlusion|Removes only beacon flux; retains background/noise/distractors; existing pre-step schedule retained|No new recovery acceptance claim.|
|Optical distractor|Broad Gaussian glint is drawn into pixels, never passed as truth to detection|Arbitrary clutter/false-association performance unqualified.|
|Gust/vibration/turbulence|Base-angle vibration and seeded gust with0.75s decay; existing OU AoA/PSF/scintillation effects|No new atmospheric phase screen, hardware model or research feature.|

Other remaining gaps: independently rectangular5x20/20x5 target dimensions; sustained camera/control/UI cadence; full acquisition/error/loss/recovery/throughput acceptance campaign; official evaluator footage/references; complete automatic evidence across browser/hosted/legacy paths; executable packaging, consolidated manual and10–15page technical report. Baseline lint remains FAIL and was not relabelled. The historical118-family comprehensive plan remains planned except for the explicitly executed scopes in the updated test plan.

## Files changed since accepted Phase1A

The exact25-file source/test delta and before/after SHA-256 values are in [phase1b-changes.json](phase1b-changes.json), with an applyable [Phase1B patch](phase1b.patch).

| Files | Change |
|---|---|
|`src/sim/camera-source.ts` (new)|Source-neutral CameraSource/SourceFrame validation, grayscale conversion and SyntheticSource.|
|`src/sim/perception.ts` (new)|Shared existing detector/centroid and calibrated estimator update boundary.|
|`src/sim/actuator.ts` (new)|Actuator contract, explicit limitRates stage and VirtualGimbal wrapper.|
|`src/sim/camera.ts`, `controller.ts`, `engine.ts`, `types.ts`|Independent rate/acceleration wiring, source/perception/actuator integration, additive telemetry.|
|`src/lib/fsoc-scout/frame-source.ts`, `live-camera-source.ts`, `video-tracker.ts`|Normalized frame metadata, shared perception, optional injected actuator and configured square-video gate; legacy interfaces retained.|
|`src/lib/fsoc-scout/reference-scoring.ts` (new), `metrics.ts`|Post-hoc reference arithmetic/coverage/loss stats and additive loss/detection counts.|
|`src/backend/reference-contract.ts` (new), `disturbance-contract.ts` (new)|Validated reference mapping and extracted existing platform behavior/explicit disturbance semantics.|
|`src/backend/schema.ts`, `server.ts`, `manager.ts`, `worker.ts`, `types.ts`|Configuration, route/OpenAPI, durable scoring/report provenance, frame/actuation/reference evidence and build fingerprint.|
|`src/lib/fsoc-scout/scenario-form.ts` (new), `ps-compliance.ts` (new)|Pure GUI configuration adapter and shared scoped category status.|
|`src/components/mission/LiveBackendConsole.tsx`, `src/app/dashboard/page.tsx`|Existing-layout controls/source labels, MP4/reference import and metrics, explicit accessible control labels.|
|`scripts/fsoc-phase1b-check.mjs` (new), `fsoc-phase1b-browser-check.mjs` (new)|13 contract test groups and complete local browser workflow.|

Updated documentation: compliance matrix MD/JSON, gap analysis, test plan and profile specification. This evidence directory adds test logs, reports, manifests, patches and helpers. `docs/BASELINE_FREEZE.md` and accepted Phase1A artifacts remain unchanged. Phase1A detector, scene and image-synthesis source is unchanged from its accepted snapshot. Original tracked tests and dependency manifests are unchanged.

## Verification and batches

| Batch | Executed checks |
|---|---|
|A: frame/geometry|4 contract groups,9 Phase1A groups, backend/frontend builds and typecheck. Initial font-fetch build failure preserved; authorized network build passed.|
|B: control/disturbances|7 contract groups,9 Phase1A groups, backend/frontend builds and typecheck.|
|C: reference/reports|11 contract groups,9 Phase1A groups, backend/frontend builds and typecheck.|
|D: GUI and final verification|13 contract groups,9 Phase1A groups,12 legacy scripts, actual GUI workflow, backend/frontend builds and typecheck.|

Final accepted command records: [accepted-checks.json](accepted-checks.json),18 successful commands. Detailed [contract results](batch-d-contract/results.json), [Phase1A regression](final-phase1a-phase1a/phase1a-results.json) and [browser results](resumed-browser/browser-results.json). The12 legacy scripts cover backend, edge, PS, scout, frame-source, green-P0, green-live, flashlight, red, cloud, synthetic real-laser and MP4-P0; the existing PS script reports18/18 assertions. These are selected regressions, not a claim that every repository test ran.

The first GUI check failed on exact label lookup because wrapping select labels included option text. The resumed fix associates each field label explicitly by ID. The same browser assertions then passed, with no page exceptions. [Original failure](browser/failure.txt) and screenshot remain. [Synthetic GUI screenshot](resumed-browser/synthetic-ui.png) and [MP4 scoring screenshot](resumed-browser/mp4-scoring-ui.png) were inspected. No assertion was suppressed.

The final production build retains the existing Turbopack file-tracing warning. Rebuilding the backend from the final source yielded identical37 JavaScript files to those used by acceptance checks. [Legacy replay](legacy-replay.json) matches all240 prior non-timing fields against Phase0; only `processingMs` and `fps` are excluded, and four new evidence fields are recorded separately. Test services at ports14469/3017 were stopped after verification.

## Matrix changes

PS-13 and PS-14 move PARTIAL→PASS for tested virtual rate limits. U-02 moves FAIL→PASS for honest audited GUI categories. Other changed rows retain their previous status with updated scope/evidence. Official25 rows: **13 PASS /12 PARTIAL**. All47 rows: **24 PASS /21 PARTIAL /1 FAIL /1 NOT VERIFIED**. The remaining FAIL is standalone executable delivery; the technical report remains NOT VERIFIED.

B2 reference rows remain PARTIAL because generated fixtures do not establish evaluator qualification. Performance rows remain PARTIAL; overall performance is NOT VERIFIED. Reference-coverage PASS is explicitly separate from threshold acceptance. See [matrix](../../PS26169_COMPLIANCE_MATRIX.md), [gap analysis](../../PS26169_GAP_ANALYSIS.md) and [test plan](../../PS26169_TEST_PLAN.md).

## Exact evidence and provenance

Final engine identifier: `fsoc-e7409a6a6f8f7e59`. [manifest.json](manifest.json) records source/build identity, runtime/tool versions, checks, baseline, file delta and scope. [source-inventory.json](source-inventory.json), [repository-source-inventory.json](repository-source-inventory.json) and [compiled-inventory.json](compiled-inventory.json) bind source, symlink identity and tested output. [baseline-integrity.json](baseline-integrity.json) verifies444 Phase0 and327 Phase1A artifacts; superseded documents resolve through their preserved copies.

[run-provenance.json](run-provenance.json) indexes85 preserved run records with config, seed, source metadata, clocks, metrics, scoring, errors and hashes of raw JSON/CSV/NDJSON/media/reference files. Early batch fingerprints are marked separately from the final engine. Representative final runs:

| Evidence | Run ID | Scope |
|---|---|---|
|Contract rectangular simulation|`6d91bbe0-83f0-4c49-96b1-1864c680ae23`|Independent scene/camera/FOV and source/actuation/scoring evidence.|
|Contract MP4 before/after reference|`74010cce-b4b1-457b-9256-8cb4b59fe144`|90frames, independently generated trajectory/visibility labels, persisted post-hoc scoring and unchanged raw trace.|
|GUI rectangular simulation|`89d4a33a-1dd5-4041-abf8-ac77ac5ea83b`|Actual GUI→API→worker configuration readback.|
|GUI square20 MP4|`9213604e-8761-4549-86f2-525dd5c29da5`|30frames; no references→NOT VERIFIED, then30 analytic labels→coverage PASS, SIH performance still NOT VERIFIED.|
|Legacy exact replay|`9931eeb5-2d73-41ed-8e63-c67dfa125f06`|240 original non-timing fields match frozen Phase0 run.|

The static lossless square fixture has measured0 centroid residual against its analytic labels; this is an intentionally simple generated fixture and not a claim about evaluator or real-world accuracy. Other generated fixtures retain nonzero errors, misses and loss events in their reports. No labels were manufactured from detections.

[ARTIFACTS.sha256](ARTIFACTS.sha256) and [artifact-ledger.json](artifact-ledger.json) cover the final evidence and updated root documents, excluding their own circular hash entries. [changed-source.tar.gz](changed-source.tar.gz) and [cumulative-from-baseline.patch](cumulative-from-baseline.patch) contain cumulative Phase1A+1B source changes; `phase1b.patch` is only the delta from accepted Phase1A.

## Reproduction

Restore the frozen baseline source archive in a fresh checkout, then overlay `changed-source.tar.gz` or apply the cumulative patch. Alternatively apply `phase1b.patch` to the accepted Phase1A source. Restore locked dependencies and the recorded Node/npm/ffmpeg environment. Recreate external source symlinks only if their recordings are needed; synthetic acceptance does not depend on them. Compile with `npm run backend:build`, generate the scout fixture if absent, run the recorded contract/regression commands, build and typecheck.

Use a fresh evidence directory and run store. The preserved `run-check.py`, `sync-checkout.py`, `serve.py`, documentation and finalization helpers use machine-specific paths and are evidence utilities; recreate their paths instead of overwriting this frozen bundle. The browser script needs Playwright/Chrome and the frontend at port3017 with NEXT_PUBLIC_FSOC_API set to the isolated backend. Timing is measured evidence and is not expected to reproduce bit-for-bit. No performance acceptance verdict should be inferred from functional test exit codes.

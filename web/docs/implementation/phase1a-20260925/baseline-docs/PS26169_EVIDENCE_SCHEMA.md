# SIH26169 evidence schema and reproducibility contract

Phase 0 defines a versioned evidence envelope and supplements the frozen audit runs. **This is not a production reporting implementation.** The current application's JSON report schema_version2 is preserved unchanged. [Machine-readable envelope schema](PS26169_EVIDENCE_SCHEMA.json) validates the audit sidecars; [audit manifests](audit/ps26169-20260924T192532Z-f310d486/manifests) contain 72 run records, including partial/failed runs rather than only successes.

## Required fields and current availability

| Field | Contract | Current app / Phase 0 handling |
|---|---|---|
|run_id, timestamp|UUID; UTC created/start/end timestamps in report|App provides these; sidecar retains created timestamp |
|git_commit, git_dirty|Exact40hex compiled source identity, dirty patch hash if any|App lacks these; audit injects known clean frozen commit from independently captured source |
|engine_version|Hash of algorithm/source inputs and compiled artifact identity|App hashes selected TS sources, not compiled JS or all dependencies; audit uses freshly compiled snapshot; include compiled inventory in frozen evidence |
|config_hash, config_version|SHA-256 canonical resolved effective config; named schema/profile version|Current hash is JSON.stringify(parsed config); no config version, so null. Report schema2 is not a config version |
|seed, scenario|RNG algorithm/seeds/substreams; stable scenario ID/repetition|SIM seed stored; official built-in benchmark scenario stored; unlabeled regressions explicitly unlabeled; MP4 seed null, deterministic input bytes |
|source_type|SIM /MP4 /WEBCAM; implementation path|Mapped from simulation/video/live_camera. No webcam hardware evidence created |
|resolution, FPS, FOV|Source and analysis dimensions, coordinate mapping, source/core/wall rates, timing scope, FOV calibration|Stored where known; decode failure may leave dimensions null; no fake defaults for unprobed media |
|noise settings, jitter, platform, atmosphere|Resolved values/units/order plus actual applied disturbance traces|SIM config available; actual vectors absent; video-content disturbances unknown/null, not “clear” or zero |
|target size/trajectory|Configured and realized geometry/initial position, truth identity|SIM config available, width/height single scalar; Gaussian ignores scalar. MP4 values unknown/null |
|acquisition_time_s|Run/source origin to valid first lock; censored status on no lock|Current first TRACKING value or null. Sidecar flags never acquired; future app should provide event detail |
|reacquisition|All intervals, max/mean, pending and visibility/detection/lock events|Completed intervals + current recovery events retained; pending duration unavailable currently |
|mean_error_px,rmse_px,maximum_error_px|Explicit error family/coordinate space/population/count|Audit top-level fields are raw centroid vs visible truth in analysis pixels. No truth => null. Original report retains other families; never rename boresight offset “accuracy” |
|target_loss,lock_retention|Numerator/denominator, time vs frame, warmup/start policy, identity correctness|Current state-time loss after firstlock; retention allsource time. No ground-truth identity/visible-loss proof |
|processing_fps|Core and end-to-end rates plus timing decomposition and source cadence|Existing summary mapped with explicit scope. Do not equate sourceFPS or browser displayFPS to processing |
|failure_causes|Machine codes + observed evidence + affected criterion; diagnostic root cause only when proven|App has execution error, not PS criterion causes; audit adds observed threshold/no-lock codes. These are symptoms, not invented physical causal diagnoses |
|artifacts|Paths + SHA-256 for raw report, observations, media, labels, build/test logs|Audit hashes stored files; input and report hashes retained; path alone is insufficient |
|provenance/limitations|Runtime/dependency/hardware/environment, source path, metric-definition version, omissions|Audit adds references and explicit unknowns; application-level automation still missing |

## Production envelope to implement next

The sidecar schema deliberately permits null where the current source cannot establish a value. A future completed compliance result must pass a **semantic validator** as well as JSON validation. Required additions:

1. Versioned **effective config**, including scene geometry, profile resolution, detector settings, intrinsic sensor noise, decoder cap/threads, FOV calibration, timing mode, seed algorithm and every environment variable that changes results. Keep secrets out of hashes/logs; record nonsecret effect/version instead.
2. `code`: git commit/dirty patch hash, source tree hash, compiled bundle hash, lockfile hash, runtime/dependency versions; hash all relevant worker/metric/controller/decoder modules. Current manager's source hash omits manager/server and optional verifier modules and can misidentify stale compiled output.
3. `input`: source/media SHA-256, codec/probe info, sourcePTS hash, rotation/scale policy, exact native versus analysis pixel convention, source frame counts/drops; MP4 media retained reproducibly. For SIM record full initial truth and realized RNG-seeded scene.
4. `truth`: separate immutable scoring-only artifact, identity/visibility, frame index + sourcePTS + native x/y, provenance/annotation uncertainty, label hash and declared missing-label policy. Truth never enters detector/estimator/control; enforce trace equality before/after post-hoc scoring.
5. `metrics`: definitions version; raw centroid, filtered estimate, detection-to-centre and truth-to-centre means/RMSE/max/counts for explicit populations; frame/time loss and identity correctness; completed/censored loss events; total and post-reappearance recovery. Missing truth is null+reason and cannot satisfy error thresholds.
6. `clocks`: source integration/exposure, decode start/end, detector/filter/controller, preview/logging/serialization/disk, queue and transport; all units and clock domains specified. Wall-clock UTC timestamps are provenance, monotonic clocks are durations. Report cold and predeclared steady timing separately without discarding acquisition/error failures.
7. `criteria`: requirement ID, status, scope, threshold/unit/operator, valid count, observed value, reason codes, run/config/source hash; aggregate only matching qualified evidence. No-acquire≥2s is failure; no-loss run cannot verify reacquisition; pending loss is retained.
8. `artifacts`: immutable content hashes, report schema/migration version, full observations or explicit truncation, reproducible command/config bundle; fail loudly if required files cannot persist. Downloaded report arithmetic must recompute from raw observations.

## Canonicalization, coordinates and nulls

Use a documented stable key order (or canonical JSON standard) for future hashes; include normalized defaults, not raw user JSON. Hash algorithm SHA-256 and schema version are mandatory. Preserve current `config_hash` as legacy alongside the effective hash, never retrospectively pretend it includes environment.

Coordinates use integer pixel centres in unrotated native decoder raster. Current scaling inverse is `source=(analysis+0.5)/scale-0.5`; store each axis independently and apply rotation only when explicitly converting to displayed coordinates. Error scales are not a single scalar if axes differ. Frame index zero-based, telemetry sequence one-based, PTS seconds; missing/duplicate references are explicit validation failures. Truth-unavailable values remain null with reason, never zero.

No-lock, missing-truth, no-loss-events, stopped-run, decoder-failure and no-valid-error-samples are different states. Keep separate reason codes even when each numeric field is null. Every percentage must say0..100 and name its denominator; counts accompany averages. A report that completes file writing is not necessarily a successful tracking experiment.

## Reproducibility of this freeze

The source archive, hashes, full resolved configs, seed and raw telemetry allow deterministic algorithm replay. Repeat figure8 seed42 matched all non-timing telemetry hashes. Timing is not bit-reproducible and is not certified by one machine run. Original data symlinks point outside the source archive and are inventoried as links; the audit's generated MP4 fixtures and their truth are retained. Frozen sidecars identify audit-supplied provenance so they cannot be mistaken for metadata the current app already generates.

# Finalization performance evidence

## Scope and exact changes

`src/backend/worker.ts` retains every candidate, CSV cell, NDJSON observation and telemetry row. Only decoded-video preview work overwritten before the next published batch is deferred: one preview is built per three-row batch, including the final partial batch. The published preview still matches the batch's last frame. `video.preview_ms` is zero on frames for which no preview is generated. Simulation remains eager because it reuses the gray image buffer; this also preserves its last valid preview if a later step fails. No detector, estimator, state, metric or control policy changed.

`src/lib/fsoc-scout/video-decoder.ts` now passes the same explicit `FSOC_FFMPEG_THREADS` policy (default `0`, automatic) to ffprobe timestamp extraction as to FFmpeg frame decoding. ffprobe's frame timestamps are still read individually; no FPS-derived timestamps or resampling are introduced.

Optional `FSOC_WORKER_PROFILE=/absolute/output.json` records CSV/NDJSON serialization and write elapsed time, sender `postMessage` duration, preview work, candidate counts/JSON bytes, probe elapsed time and decoder callback elapsed time. It is unset in normal service use. Sender post timing includes synchronous structured-clone work; it does **not** isolate receiver deserialization or browser rendering. Filesystem write timing includes scheduling; measurements are elapsed time, not CPU samples. Diagnostics never affect tracking decisions.

## Source and baseline

Only TRAIN recording real_0006 was opened: `~/Downloads/videos/20260920_064259.mp4`. No sealed recording was opened. Matching prior run: `adec06ce-fc6f-464d-8d06-1b68e2eefd1a`, 946frames,3840×2160→1920×1080, FOV1.2×0.67, green_laser, preprocess none, MLoff. This matches the reported95.3488% detection,56.0252% lock,43.5571% post-acquisition loss. The persisted earlier run has18.71 computeFPS/9.61 wallFPS, not the separately quoted22.09/10.98.

Isolated worker benchmark disables pacing and uses original full recording; it includes actual worker_threads messages, durable reports and decoder backpressure, but does not measure Fastify/SSE/browser consumption. Output root: `/tmp/optitrack-finalization/performance`.

Initial successful full baseline worker:946frames,92.888s wall,25.5366 computeFPS,39.1595ms mean compute latency,196.817ms max. It produced complete durable observations. The first comparison harness retained all large rows and exceeded memory after worker completion; it was replaced with bounded streaming hashes. Baseline metrics were reconstructed from the complete observations. A repeat then hit the existing60s ffprobe timeout. An after run initially failed651frames into report writing with ENOSPC; that partial run is not claimed as a successful full benchmark. Only this task's disposable report copies were removed to reclaim space.

Baseline measured per source frame:

| Stage | ms/frame |
|---|---:|
| Preview |2.133|
| CSV serialization |0.705|
| NDJSON serialization |0.184|
| CSV write elapsed |3.090|
| NDJSON write elapsed |2.758|
| Sender postMessage |0.264|
| Complete emit elapsed |9.435|

Candidates:178,156 total,188.326/frame,max490. Candidate JSON:116,103,498bytes,122,730.970bytes/frame. Full NDJSON117,731,456bytes; CSV128,731,530bytes. Full candidates are retained because frame-detail/overlays/reports consume them. Original preview construction946times,653,875,200base64 characters generated, though only316previews can be published. VideoWorkspace draws source video, but `/state`, SSE and generic preview remain public consumers; previews were not removed.

A standalone explicit-auto-thread probe completed in8.151s, and the partial after-run probe in9.246s. This confirms ffprobe scanning is an important previously unaccounted startup cost. The alleged40.1ms/frame cannot be attributed to JSON serialization: directly measured combined CSV/NDJSON serialization is below0.9ms/frame in the baseline. Decoder/probe time, I/O, scheduling and GC also contribute.

## Reproduction

Compile with `node node_modules/typescript/lib/tsc.js -p tsconfig.backend.json --outDir /tmp/optitrack-finalization/performance/after-build`.

Run `node scripts/fsoc-performance-run.mjs BUILD VIDEO RUN_JSON OUTPUT [REFERENCE_OUTPUT]`. Supply the build path, original TRAIN video, prior run JSON above, and isolated output directory. This starts only a worker; no server ports are used. It refuses filenames containing sealed IDs, but operators must additionally verify original-filename split provenance. The script forces MLoff and unpaced processing, checks each emitted preview's frame identity, streams durable output and checks complete non-timing tracking hashes. It includes full candidate data in the equality comparison. When reference preview hashes exist it also checks all published image hashes. Timing fields are excluded because they necessarily vary.

Live services4010/4030 were not restarted or changed by this workstream.

## Preview regression

`node scripts/fsoc-performance-preview-check.mjs BEFORE_BUILD AFTER_BUILD RUN_JSON OUTPUT` generates tiny synthetic videos of2,3and4frames and runs both workers. PASS: all non-timing telemetry fields/candidates and every published grayscale/RGB preview hash match. Published preview counts1,1,2; each final preview identifies the final source frame, proving partial-batch behavior. Evidence: `/tmp/optitrack-finalization/performance/preview-check/preview-check.json`. Backend TypeScript compilation passed.

## Completed full comparison

The final full after-run completed946/946frames after disk space recovered. Every non-timing observation (including all candidates, source timestamps, selected centroid, prediction, estimator-derived telemetry, state and control) matches the successful full baseline exactly. SHA256: `6e38425e564638b2b5ca94bd706546abd899d73d6ba6f77bf11a8432ece83269`. All946ffprobe timestamps with explicit automatic threading also match baseline timestamps exactly. Full real-video preview images were not retained by the first harness; separate2/3/4-frame synthetic tests prove published preview bytes and final-partial behavior.

| Metric | Before | After |
|---|---:|---:|
| Frames | 946.000000 | 946.000000 |
| Worker wall seconds | 92.888043 | 51.176533 |
| Worker wall FPS | 10.184303 | 18.485035 |
| Core processing FPS | 25.536558 | 25.921591 |
| Mean core latency ms | 39.159545 | 38.577879 |
| Maximum core latency ms | 196.816667 | 142.494916 |
| Detection percent | 95.348837 | 95.348837 |
| Accepted target percent | 75.792812 | 75.792812 |
| Lock retention percent | 56.025229 | 56.025229 |
| Post-acquisition loss percent | 43.557102 | 43.557102 |
| Acquisition seconds | 0.233311 | 0.233311 |
| Mean total reacquisition seconds | 0.615071 | 0.615071 |
| Maximum total reacquisition seconds | 2.799634 | 2.799634 |

The target-loss problem is unchanged; this optimization did not tune or alter tracking. Both false-target rate and centroid RMSE remain unavailable without independent labels. **18.485wallFPS remains below20FPS.** One paired machine run is not a universal throughput guarantee. Disk I/O and scheduling conditions changed between runs; do not attribute the entire wall-time improvement to preview reduction or JSON serialization.

| Profile stage, ms/source-frame | Before | After |
|---|---:|---:|
| preview_ms | 2.1328 | 1.5878 |
| csv_serialize_ms | 0.7049 | 0.7132 |
| ndjson_serialize_ms | 0.1837 | 0.1815 |
| csv_write_ms | 3.0899 | 0.2357 |
| ndjson_write_ms | 2.7584 | 0.1659 |
| post_ms | 0.2639 | 0.2721 |
| emit_ms | 9.4351 | 3.4193 |

After-run ffprobe: 8.460s. Decode-loop elapsed: 42.706s, which **includes**39.872s of consumer work/backpressure. Decode-loop throughput is22.151FPS; standalone decoder throughput was not measured. The unexplained40ms/frame must not be called serialization time. Receiver deserialization and browser paint are unmeasured.

Preview constructions946→316; preview base64 characters generated653,875,200→218,419,200. Published preview cadence unchanged. Full candidate data remains178,156objects and116,103,498JSON bytes in both runs.

Exact successful after command:

```sh
node scripts/fsoc-performance-run.mjs /tmp/optitrack-finalization/performance/after-build /Users/garvchanana/Downloads/videos/20260920_064259.mp4 /Users/garvchanana/.gemini/antigravity/scratch/optitrack-research/OptiTrack-WORK-20260920-0657/runs/adec06ce-fc6f-464d-8d06-1b68e2eefd1a.json /tmp/optitrack-finalization/performance/after-complete /tmp/optitrack-finalization/performance/before
```

Artifacts: `before/profile.json`, `before/result.json`, `after-complete/profile.json`, `after-complete/result.json`, complete `after-complete/performance.csv` and `after-complete/performance.ndjson` under the output root. The benchmark did not start or alter any server.

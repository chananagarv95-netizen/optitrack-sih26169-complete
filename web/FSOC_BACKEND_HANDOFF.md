# OptiTrack backend handoff — 19 September 2026

**Running:** Fastify http://127.0.0.1:4010 · Next dashboard http://127.0.0.1:3017/dashboard

The dashboard defaults to real server execution and SSE. Its original browser simulation is available through the separate toggle and is unmounted in backend mode. The complete detector → centroid → Kalman → PID/gimbal path runs inside dedicated worker threads. Two workers run concurrently; excess runs queue. Every run owns its own engine and random streams. Live history is bounded to 600 samples; full frame logs stream to disk.

## Start / test

Run from the actual project directory in separate terminals:

```sh
cd ~/.gemini/antigravity/scratch/optitrack-research/OptiTrack-CLAUDE-FINAL
npm run backend
```

```sh
cd ~/.gemini/antigravity/scratch/optitrack-research/OptiTrack-CLAUDE-FINAL
node node_modules/next/dist/bin/next dev --webpack --hostname 127.0.0.1 --port 3017
```

Backend requires Node and installed FFmpeg/ffprobe. Optional environment: `FSOC_PORT`, `FSOC_RUNS_DIR`, `FSOC_FFMPEG`, `FSOC_FFPROBE`, `LOG_LEVEL`. Default reports: `runs/<run_id>.json`, `.csv`, `.ndjson`. Stop with Ctrl-C; active runs finalize as STOPPED. On unexpected process interruption, restored unfinished records become FAILED with `PROCESS_INTERRUPTED` and partial frame logs remain available. Restart/rebuild backend after changing engine/backend source. No database/Redis/Python service.

```sh
npm run backend:build
node scripts/fsoc-backend-check.mjs
node scripts/fsoc-backend-edge-check.mjs
node scripts/fsoc-backend-restart-check.mjs
```

The first two tests use the running server; restart test uses isolated port 4011 and a temporary reports directory.

## Working API

| Method | Path |
|---|---|
| GET | `/api/health`, `/api/config`, `/api/openapi.json` |
| POST | `/api/config/validate` |
| GET / POST | `/api/runs` |
| GET / DELETE | `/api/runs/:id` |
| POST | `/api/runs/:id/start`, `/api/runs/:id/stop` |
| GET | `/api/runs/:id/state`, `/api/runs/:id/telemetry?after=0&limit=600` |
| GET | `/api/runs/:id/metrics` |
| GET | `/api/runs/:id/report?format=json` (also `csv`, `ndjson`) |
| GET (SSE) | `/api/runs/:id/stream` (`telemetry`, then `done` events) |
| POST multipart | `/api/video/analyze` (`file`, optional JSON `config` field) |
| GET / POST | `/api/benchmarks` / `/api/benchmarks/run` |

Reports finalize after COMPLETED/STOPPED/FAILED; live metrics remain available during execution. SSE sends snapshots every three processed frames; use telemetry history for individual frames and disk exports for the entire run. No WebSocket needed.

```sh
curl -fsS http://127.0.0.1:4010/api/health
curl -fsS -H 'Content-Type: application/json' -d '{"mode":"simulation","motion":"figure8","duration_s":20,"noise":{"type":"gaussian","sigma":2},"jitter_px_per_frame":1,"fov_deg":{"x":4,"y":3},"gimbal_rate_deg_s":5,"seed":42}' http://127.0.0.1:4010/api/runs
# Substitute the returned run_id:
curl -fsS -X POST http://127.0.0.1:4010/api/runs/RUN_ID/start
curl -N http://127.0.0.1:4010/api/runs/RUN_ID/stream
curl -fsS 'http://127.0.0.1:4010/api/runs/RUN_ID/report?format=csv' -o result.csv
curl -fsS -F 'config={"mode":"video","realtime":false}' -F 'file=@scout-output/beacon-640x480-30fps.mp4;type=video/mp4' http://127.0.0.1:4010/api/video/analyze
curl -fsS -H 'Content-Type: application/json' -d '{"duration_s":10,"seed":42}' http://127.0.0.1:4010/api/benchmarks/run
```

## Verified results

- Live dashboard run `1cadc8a1-74d0-4e20-b741-6de4a203f56c`: COMPLETED, 600 frames / 20 s, 29.98 wall FPS, acquisition 0.433 s, 100% detection, 98% lock retention including acquisition, centroid RMSE 0.03751 px, mean boresight offset 0.9183 px. Report available through API/disk.
- Full final API suite: PASS. 10 s baseline processing 358.55 FPS, wall throughput 317.71 FPS in unpaced mode. Concurrent noisy workers: health mean 2.95 ms, maximum 4.31 ms in 20 requests. Timing is machine/load dependent.
- All seven scenario runs: PASS. Circular, figure-8, Gaussian, salt/pepper, Poisson, occlusion/reacquisition and haze. 10% salt/pepper with median preprocessing: 100% detection, 0.16419 px centroid RMSE, 34.61 processing FPS at 640×480. Poisson sampler mean/variance checked empirically.
- Requested Gaussian sigma 2 + jitter 1 px/frame: 300 frames, 100% detection, 96% lock, 0.04333 px centroid RMSE; commands and actual rates respect 5°/s bounds.
- Real encoded MP4 fixture: decoded 90/90 source frames, 640×480 at 30 FPS, acquisition 0.233 s, 0.333 s reacquisition after nine missing-beacon frames. Native 2000×2000 fixture: 3/3 frames and correct source coordinates. These are encoded test fixtures, not outdoor field validation.
- Browser upload and actual preview/telemetry verified. Mid-video stop retained all 12 processed CSV rows. Invalid video fails explicitly. JSON/CSV/NDJSON exports, deterministic replay, 600-frame history bound, strict inputs, queueing, stop/delete and engine/config hashes passed.
- Open-SSE graceful shutdown: 8 ms; STOPPED run restored with matching CSV rows. Crash recovery: FAILED, explicit error. Full TypeScript, scoped ESLint, Next production webpack build passed.
- Evidence: `scout-output/backend-validation.json`, `backend-edge-validation.json`, `backend-restart-validation.json`.

## Exact source changes

Added: `src/backend/schema.ts`, `types.ts`, `pixels.ts`, `worker.ts`, `manager.ts`, `server.ts`, `console.html`; `tsconfig.backend.json`; `scripts/fsoc-backend-check.mjs`, `fsoc-backend-edge-check.mjs`, `fsoc-backend-restart-check.mjs`; this handoff.

Modified: `src/sim/types.ts`, `target.ts` (analytic circle/figure-8); `camera.ts` (configurable dimensions/FOV/rate and encoder-only measurement geometry); `controller.ts` (configurable rate limit, original PID algorithm); `engine.ts` (thin options/pixel/jitter seams, encoder-only prediction geometry, command clamp); `imageSynth.ts`, `disturbances.ts` (deterministic configurable seeds/dimensions); `src/lib/fsoc-scout/metrics.ts` (bounded retention independent of aggregates); `video-tracker.ts` (FOV/rate configuration and advisory actuator feedback); `src/app/dashboard/page.tsx` (server/browser toggle); `package.json`, `package-lock.json`, `.gitignore`; supersession note in `FSOC_SCOUT_REPORT.md`.

Generated: `.backend/`, `runs/`, validation JSON files above. The directory has no `.git`; change audit used the pre-backend SHA-256 snapshot at `/private/tmp/optitrack-backend-20260919/before.json`. Detector and Kalman files match it exactly. No orbital backend or G2 edits. No scientific-core replacement and no AI/model added. The original camera disturbance truth is excluded from inverse measurements and estimator gates; explicit invariance tests enforce this.

## Source reuse / limitations / Claude next

The earlier [scout report](FSOC_SCOUT_REPORT.md) records exact public repository revisions and source-module references. None of the three target repositories supplied an explicit compatible license; none of their code was copied. New adapters are original; existing local scientific modules were reused. Added runtime packages: Fastify, @fastify/multipart, Zod (MIT). FFmpeg remains an installed executable, not bundled source.

No blocker to the verified local demonstration. Video has no ground-truth sidecar endpoint in this Fastify API yet, so centroid accuracy is null; gimbal output is advisory and never modifies recorded pixels. Source video FOV is an explicit user assumption, not calibration. Atmosphere presets are image-level contrast/brightness/rain effects, not a calibrated atmospheric propagation model. High impulse noise should use the median option; arbitrary beacon morphology/dense clutter needs evaluation with the existing detector. Camera/estimator performance outside tested operating points is not guaranteed. No AI compliance or percentage-compliance claim.

Claude next: test evaluator-supplied MP4s and calibration; port the old scout's post-hoc reference scoring into this worker/report path if ground truth is supplied. Preserve the existing source-pixel path and metric units. Current backend is intentionally local-only (127.0.0.1), with two workers, 100 cached run records, and persistent disk reports; older evicted reports remain on disk. No work on orbital or G2 is needed.

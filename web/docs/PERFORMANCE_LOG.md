# Performance log (SIH26169 deliverable: "automatically generating a performance report")

Every run writes its performance log automatically. No action is needed.

| Run type | Where the log goes |
|---|---|
| Simulation, local MP4 analysis, live camera | `runs/<run_id>.json` (in the portable package: `~/OptiTrack-data/runs/`) plus per-frame `<run_id>.csv` and `<run_id>.ndjson`. Also served at `GET /api/runs/<id>/report?format=json|csv|ndjson`. |
| Benchmark Lab (browser) | "Generate Report" downloads a Markdown + JSON report and a per-frame CSV |

**Real example:** `docs/phase4a/checks/example-performance-log.json`.
- It was written by the **portable package** during its clean-environment test (2026-10-02).
- The run: PS profile, Dark-Horse tracker, linear motion, 10 s, target starting at the scene centre.

## Fields required by the PS, with their meaning (from the run's own `definitions` and `units`)

| PS field | JSON field (`performance_report`) | Definition | Example value |
|---|---|---|---|
| Simulation duration | `duration_s` (source time), `wall_duration_s` | Sum of frame intervals; wall-clock duration of the run | 10.0 s; 1.95 s wall (not realtime) |
| FPS | `processing_fps` (core: detector + tracker), `wall_throughput_fps` (end-to-end), `source_fps` | frames ÷ core processing time; frames ÷ wall time | 166.9 / 153.5 FPS, source 30 |
| Acquisition time | `acquisition_time_s` | Source time of the first TRACKING sample; null if never | 0.400 s |
| Average tracking error | `truth_pointing_error_px.mean` (truth vs image centre, simulation), `centroid_error_px.mean` (detection vs truth) | Per-frame Euclidean error, px | 1.09 px; centroid 0.41 px |
| Maximum tracking error | `.max` of the same | — | 15.14 px; centroid 0.69 px |
| Lock retention rate | `lock_retention_percent` | 100 × TRACKING time ÷ total time, **including the acquisition period** | 96.3 % |
| Processing time | `processing_ms` {mean, max, rmse} | Core per-frame time | mean 5.99 ms, max 29.7 ms |
| (also) | `loss_events`, `reacquisition_times_s`, `pending_loss`, `average/maximum_boresight_offset_px`, `centroid_error_px.p95/rmse` | — | 0 losses |

## How to read it

- **Status:** each report carries `"status": "NOT VERIFIED"`, the reason, provenance (engine version, config hash, software build) and the units (px, deg, deg/s, s, ms, %).
- **Error families:** in simulation, both truth-based errors exist. For recorded MP4s, an error appears only after a ground-truth reference is attached (`POST /api/runs/<id>/references`, strict `ReferenceBundleSchema`). The boresight offset is **not** tracking error.
- **FPS:** `processing_fps` is core only. The PS-20 figure to quote is `wall_throughput_fps` (end-to-end).
- **Measured FPS, 2026-10-02 / 2026-10-03:**

  | Condition | Result |
  |---|---|
  | Simulated PS combined-max and salt & pepper + median cells, 7 parallel shards, two independent runs (`docs/phase4a/fps/phase4a-7shards.json`, `-v2.json`) | 25.7–47.5 FPS per run; **0 of 120 runs below 20**; frame p99 37–49 ms |
  | Simulated PS noise + Poisson (Gaussian 10 DN + salt & pepper 10 % + Poisson 1), same load (`phase4a-7shards-v2.json`) | 23.7–44.3 FPS per run; **0 of 20 runs below 20**; frame p99 55–56 ms, 2.9 % of frames over 50 ms |
  | 60 s realtime run (`docs/phase4a/checks/cadence-60s.json`) | Frame period p50 33.3 ms, p99 34.3–35.9 ms; 1,800 of 1,800 frames delivered |
  | Hosted Benchmark Lab, 2000×2000 video, idle machine, **before FPS-1** (`docs/phase4a/fps/benchmark-lab-profile-2000.json`) | 14.2 FPS end-to-end (below 20) |
  | Hosted Benchmark Lab after FPS-1 (pipelined seek / draw / worker), production build, quiet machine (no campaigns; 1-min load 8–10 from other apps), 2026-10-03 (`docs/phase4c/fps1/idle-*.json`) | **29.6–29.7 FPS** end-to-end, CGT and baseline, 600 / 600 frames. Frame period p50 33.3 ms, which is the 30 fps source rate. |
  | The same under heavy concurrent load (1-min load ≈ 22–120; `docs/phase4c/fps1/FPS1_RESULTS.md`) | 23.7–23.8 FPS (before FPS-1, same load: 12.1–12.7) |

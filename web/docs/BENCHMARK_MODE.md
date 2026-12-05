# Benchmark Lab — PS BENCHMARK (SIH26169 Benchmark Performance-2)

**Route:** `/benchmark` (also linked from Mission Control → "PS Benchmark ↗").

> This system bypasses the live PTZ camera and processes the supplied benchmark MP4 directly.

The PS says: "Each team will be given a few video files (.mp4) @30 fps … The software needs to bypass its PTZ camera and take this video as an input to the coarse pointing system", graded on centroiding error, RMSE, acquisition and reacquisition time, lock retention and FPS (preserved text: `docs/audit/ps26169-20260924T192532Z-f310d486/official.txt`). The Benchmark Lab does exactly that, in the browser. Nothing is uploaded.

## Judge instructions: feed the provided MP4

1. Open `/benchmark`.
2. **1 · Select video.** Use **Benchmark MP4 (from the evaluator)** to choose the file. Leave **Target profile** on *Grayscale beacon* for a white or grey spot on a noisy screen. Use *Green laser — recorded* for green-laser footage. Leave **Tracker** on *Baseline*, or choose *Dark-Horse CGT*. **Run A/B** runs both, one after the other, on the same frames.
3. **2 · Validate metadata.** This step reads the file's own sample tables and shows:
   - resolution
   - FPS against the 30 FPS target (B2-01, ±1 FPS)
   - frame count, duration and constant or variable frame timing
   - rotation
   - SHA-256

   A file that is off the 30 FPS target still runs. It is flagged, not refused.
4. **3 · Run OptiTrack.** The controls are **PLAY**, **PAUSE**, **STEP FRAME**, **RESET** and **RESTART ANALYSIS**.
   - **RAW VIDEO** shows the decoded source frame. **TRACKED VIDEO** shows the result for that exact frame: the measured beacon, the Kalman estimate, an uncertainty ring (the measured innovation |z−ẑ|) and the state.
   - The readout shows, for each frame: frame, time, analysis FPS, detection (and the rejection reason when missed), the ACCEPT or REJECT decision code, NIS, state, error (NOT VERIFIED until ground truth is scored) and search/reacquisition. It also shows a frame-exactness counter.
   - **Hide controls** leaves only the two panels and the readout, for a clean screen recording.
5. **4 · Metrics.** Every value carries a tag: MEASURED, CALCULATED or NOT VERIFIED. Below the metrics, each failure gets STATUS, WHY, WHAT THE TRACKER DID, WHAT IT EXPECTED, WHAT LIMIT WAS HIT, FEASIBLE? and WHAT HAPPENED NEXT, built from the tracker's own reason codes.
6. **5 · PS compliance.** The table shows REQUIREMENT, MEASURED, STATUS and EVIDENCE. Requirement text is copied verbatim from `docs/PS26169_COMPLIANCE_MATRIX.json`. PASS appears only when a measured value meets the threshold.
7. **6 · Report.**
   - **Generate Report** downloads Markdown and JSON with a human summary and technical details.
   - **Per-frame CSV** includes the centroid in full-frame source pixels (B2-05).
   - **REPLAY this video** re-runs it and compares the decision-trace SHA-256.
   - If the evaluator supplies reference centroids, use **Load ground-truth reference (evaluation only)** after the run. Rows are `frame_index, x, y[, visible]` in source px, as JSON or CSV. PS-17 and B2-03 are then scored. The reference never reaches the tracker.

## What runs

| Stage | Code | Notes |
|---|---|---|
| Container parse | `src/lib/benchmark/analysis.ts` `readMp4Info` | Uses the stts/ctts sample tables. Tracker dt comes from each frame's PTS, never frame ÷ nominal FPS. |
| Decode | Browser `<video>`, one frame-exact seek per frame | Every frame is analysed and none is skipped, so a re-run is deterministic. The browser-reported `mediaTime` is checked against the container PTS. |
| Resize | `downscaleRgb` (integer box average) | Resizes to the profile's analysis size (320×240, or 640×480 for red), 4:3, the same as MP4 mode. The code is bit-identical in any JS engine. |
| Detect + track, Baseline | `src/lib/fsoc-scout/tracking.worker.ts` → `BrowserFrameTracker` | Exactly the hosted MP4-mode path. |
| Detect + track, Dark-Horse | `src/lib/benchmark/cgt.worker.ts` → `PolicyFrameTracker('cgt')` | Uses the same frame handling and the existing `VideoTracker` option `policy:'cgt'`. `PolicyFrameTracker('baseline')` is asserted trace-identical to `BrowserFrameTracker`. |
| Metrics, failures, PS, report | `analysis.ts`, `compliance.ts` | The same code runs in Node for the stored results. |

At most one frame is in flight. **CONTROL INPUT: OBSERVATION ONLY.** The advisory gimbal model never moves the recorded pixels. **GROUND TRUTH: EVALUATION ONLY.**

## Real Beacon Test Library

The library holds three real phone recordings from the 2026-09-20 session. Each has **REAL_VIDEO** and **NO_GROUND_TRUTH** labels. They are stored in `public/benchmark/` as H.264 1080p copies. Each copy keeps the frame count and every PTS. `public/benchmark/manifest.json` records the transcode command and the ffprobe output of both the original and the copy.

| Entry | Condition |
|---|---|
| Matte grey wall — steady beacon | Clean. The beacon is visible throughout. 30 FPS. |
| Tiled wall — intermittent beacon | Textured wall. The laser is switched off and on, which creates real reacquisition events. 30 FPS. |
| Dim magenta wall — 24 FPS, motion blur | Dim light, a beam streak and motion smear. 24 FPS, below the target. |

Each card has these buttons:
- **RUN** — runs the entry.
- **REPLAY** — re-runs it and compares against this browser's previous run and the stored offline trace. The result is IDENTICAL, CONSISTENT within the stated tolerance, or DIFFERENT. ffmpeg and the browser decoder differ, so bit-identity across them is not expected.
- **COMPARE** — compares Baseline and Dark-Horse on that entry. The compare panel says NOT DIRECTLY COMPARABLE, and why, when the recordings, profiles, FPS or decoders differ.
- **JSON** / **CSV** — export the entry.

Regenerate and verify:

```sh
node scripts/fsoc-benchmark-run.mjs            # transcode if missing, analyse, write results
node scripts/fsoc-benchmark-check.mjs          # integrity check
```

## Limits (stated, not hidden)

- No ground truth exists for the library, so tracking error is NOT VERIFIED and no accuracy claim is made.
- Pixel units are source-video px. Recordings have no degree calibration.
- Detection runs on the analysis grid, not at full resolution. Centroids are sub-pixel on that grid.
- Throughput depends on the browser's seek decoding. PS-20 grades the core detector and tracker clock. End-to-end FPS is shown next to it.
- HEVC plays only where the browser can decode it. The page prints an ffmpeg command to convert to H.264.
- The simulated A/B with ground truth is in Mission Control → CGT A/B (SIMULATED).

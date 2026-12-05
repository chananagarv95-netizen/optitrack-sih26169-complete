# FPS-1 — Hosted Benchmark Lab throughput (PS-20, ≥ 20 FPS)

Work item FPS-1 of `docs/PHASE4C_RESEARCH_EXPERIMENT_PLAN.md`. Clone: `optitrack-web-PHASE4C-FPS1`; patch base: `optitrack-web-PHASE4C-RUN` (its `src/` equals this clone's starting point, checked with `diff -rq`).

**Load condition.** Every FPS figure here was measured **under concurrent load** (other campaigns running on the same 8-core machine); the 1-minute load average at the time is given next to each figure. These are not idle-machine numbers; the integrating session re-measures on an idle machine.

Setup for every run: production build (`npm run build`, then `next start -p 3027`), headless system Chrome via playwright-core, 2000×2000 GT-1 sample `dist/OptiTrack-macos/samples/gt-ps-v1/linear_clean.mp4` (600 frames), PS profile (`legacy`, native 2000×2000 raster).

## 1. Baseline (unchanged code)

### Per-stage profile — `scripts/phase4a/benchmark-lab-profile.mjs`, Dark-Horse CGT arm → `profile-before-1.json`

Load average 21.9 at start, 21.8 at end. **Measured under concurrent load.**

| Stage | p50 ms | p95 ms | mean ms | Phase 4A idle p50 |
|---|---|---|---|---|
| seek | 10.0 | 14.9 | 10.33 | 9.4 |
| frame wait | 9.5 | 15.1 | 9.17 | 9.2 |
| drawImage | 22.0 | 27.0 | 22.16 | 18.8 |
| getImageData | 4.7 | 5.2 | 4.75 | 3.9 |
| worker round trip | 33.1 | 41.7 | 34.66 | 26.0 |
| frame period | 82.7 | 98.7 (p95) | — | 66.7 |

End-to-end: 600/600 frames in 49.6 s = **12.09 FPS (load 21.9)**. Phase 4A measured 14.17 FPS on an idle machine.

The stages run one after another: the worker (33 ms) sits idle while the page seeks, draws and reads back (≈ 46 ms), and the page sits idle while the worker runs.

### Correctness references (unchanged code)

- `trace-identity.mjs` → `trace-before.json`. This new script records, for each arm, the page's own decision-trace SHA-256 (`traceText`: i, t, state, display, detected, accepted, u, v, decision per frame), the input digest and the FRAME-EXACT counter. It also saves the per-frame CSVs.
  - Baseline: trace `6a0230d04eefc7db…1c82a4`, input `fnv1a32:58747575:600`, frame-exact `600 ✓ · 0 ✗ · 0 ?`
  - Dark-Horse CGT: trace `42792907ee36e0f7…789a00`, input `fnv1a32:58747575:600`, frame-exact `600 ✓ · 0 ✗ · 0 ?`
- `scripts/phase3/benchmark-lab-ui-check.mjs` → `ui-check-before.json`: 600/600 frames on both arms, RMSE 0.071 px (mean 0.061, max 0.213, 540 frames) on both, same input on both arms, no page errors.

## 2. Change 1 — pipeline: read frame i+1 ahead while the worker runs frame i

`src/components/benchmark/BenchmarkRunner.tsx` only. The old `step()` is split into three parts:
- `capture(i)`: frame-exact seek + `requestVideoFrameCallback` wait, the same `drawImage` + `getImageData` as before, and a display-size copy of the frame. It touches no tracker or frame-sync state.
- `submit(c)`: the unchanged base-time calibration and verified / mismatched / unverified bookkeeping, then a post to the worker.
- `commit(c, r)`: record, readout, paint.

`analyse(more)` loops over these. It posts frame i, starts `capture(i+1)`, awaits result i, then commits it. As before:
- only one frame is ever in the worker;
- frames are posted and committed strictly in frame order;
- every frame is sought to its own timestamp and checked against its container PTS.

Two alternating display canvases (off-DOM, `i % 2`) hold each frame's image, so the TRACKED panel still paints frame i's own pixels after the video element has moved to frame i+1. They are drawn with the same `drawImage(video, 0, 0, dw, dh)` call `paint()` used before. On PAUSE, a frame that was read ahead is dropped without being recorded or counted, and the video is sought back to the last committed frame, so the RAW and TRACKED panels show the same frame, as before. STEP FRAME never reads ahead. Layout, text and styling are unchanged; the RAW panel runs one frame ahead of the TRACKED panel during PLAY.

`wallSeconds` is now elapsed analysis time, the sum of the intervals between commits, instead of a sum of per-frame step durations (which would double-count overlapped time).

### Interleaved A/B — `benchmark-lab-profile.mjs`, CGT arm, before (original build on :3028) vs change 1 (:3027)

Run alternately so that both arms see the same load. **Measured under concurrent load.**

| Run | 1-min load (start→end) | FPS | frame period p50 ms | seek | wait | draw | getImageData | worker round trip* |
|---|---|---|---|---|---|---|---|---|
| before-1 | 72.9→73.8 | **11.63** | 83.5 | 9.9 | 9.9 | 22.9 | 4.9 | 35.9 |
| change1-1 | 73.8→69.8 | **19.47** | 50.1 | 9.8 | 9.7 | 24.0 | 5.2 | 50.1 |
| before-2 | 69.8→117.9 | **10.79** | 84.2 | 10.1 | 9.1 | 23.1 | 5.3 | 39.2 |
| change1-2 | 117.9→118.5 | **18.50** | 50.3 | 10.0 | 9.5 | 23.3 | 5.7 | 50.6 |
| change1 (first run, `profile-c1-pipeline.json`) | 90.1→59.7 | **19.01** | 50.0 | 10.0 | 9.6 | 23.0 | 4.8 | 50.1 |

\* With pipelining, the worker round trip (postMessage → onmessage) now covers the next frame's seek, draw and readback. The result is only delivered once the page thread is free, so this column ≈ the frame period and no longer measures worker cost.

Result: about 1.7× under the same load. The bottleneck is now the page thread's own capture chain: seek + wait + drawImage + getImageData + copy ≈ 50 ms under this load, against ≈ 41 ms on the Phase 4A idle profile.

### Guards on change 1

- (a) `trace-identity.mjs` → `trace-c1.json`, against `trace-before.json`:
  - decision-trace SHA-256 is **identical** for both arms;
  - input digest `fnv1a32:58747575:600` is **identical** to before, and the same on both arms;
  - FRAME-EXACT `600 ✓ · 0 ✗ · 0 ?` on both arms;
  - `compare-frames.mjs`, per-frame CSV: 12 600 cells per arm compared (every column except `processing_ms`), **0 differ** on both arms;
  - no page errors.

## 3. Change 2 — start the next seek before reading frame i back (WebCodecs `VideoFrame` snapshot)

After change 1, the page thread still ran seek → wait → draw → read back strictly in sequence for each frame, so the decoder (≈ 19 ms) and the readback (≈ 28 ms) never overlapped.

**Probe first** (`videoframe-probe.mjs` → `videoframe-probe.json`, headless system Chrome, 40 frames of `linear_clean.mp4`, load 41–78):
- `drawImage(new VideoFrame(video))` gives pixels **bit-identical** to `drawImage(video)` on the same `willReadFrequently` canvas (40/40 frames, FNV-1a of the full RGBA buffer).
- A `VideoFrame` taken before a seek, drawn after the element has moved to the next frame, still gives frame i's exact pixels (40/40).
- Cost: with a `VideoFrame` the YUV→RGB conversion is deferred into `getImageData`. Draw + readback p50 is 0.1 + 15.1 ms, against 15.5 + 4.6 ms when drawing the element. The total work is the same; it can just start after the next seek has been issued.

**Change.**
- `seekFrame(i)`: the unchanged frame-exact seek, `requestVideoFrameCallback` wait, base calibration and verified / mismatched / unverified check, all in their original place. It then holds the presented frame as a `VideoFrame`.
- `read(s)`: the unchanged `drawImage` + `getImageData` and the display copy, drawn from that `VideoFrame`, which is then closed.
- `analyse()`: issues the seek of frame i+1, then reads frame i back. In steady state the decoder seeks i+1, the page reads i back and the worker runs i-1.
- Browsers without WebCodecs (`typeof VideoFrame !== 'function'`) read the frame back before the next seek, which is the change-1 behaviour.
- PAUSE now stops issuing new seeks and finishes the frames already in the pipeline (at most 2), so the video element always ends on the last recorded frame. Change 1's drop-and-seek-back is gone. Nothing is ever sought without being recorded.

### Guards on change 2 — `trace-identity.mjs` → `trace-c2.json`, against `trace-before.json` / `trace-before2.json` (original build)

- Decision-trace SHA-256 **identical** on both arms (`6a0230d0…` baseline, `42792907…` CGT).
- Input digest `fnv1a32:58747575:600` **identical**, and the same on both arms.
- FRAME-EXACT `600 ✓ · 0 ✗ · 0 ?` on both arms.
- `compare-frames.mjs`: 12 600 cells per arm, **0 differ**.
- No page errors.
- New check: FNV-1a of the TRACKED panel's 960×960 pixels at DONE is `98325a8` on both arms, **identical** to the original build. The display copy drawn from a `VideoFrame` paints exactly what `paint()` painted before.

### Interleaved A/B — CGT arm, change 2 (:3027) vs original (:3028). **Measured under concurrent load.**

| Run | 1-min load (start→end) | FPS |
|---|---|---|
| change2-1 | 92.5→73.8 | **20.28** |
| before-1 | 73.8→60.2 | **11.15** |
| change2-2 | 60.2→62.0 | **20.33** |
| before-2 | 62.0→71.1 | **11.61** |

The profiler's `wait` / `draw` / `frame period` hooks only see `drawImage(HTMLVideoElement)`, so they are blank for change 2. Its `seek` (24 ms) now includes time spent waiting for the page thread, and its `getImageData` (17.6 ms) includes the deferred conversion; neither is a like-for-like stage figure any more.

Gain over change 1 under this load is small: about 20.3 FPS, against 18.5–19.5 at load 70–118. The worker round trip (≈ 47 ms) is now ≈ the frame period: the **worker** is the bottleneck. It has to finish frame i before frame i+1 can be posted, and in sequential mode under this load its pure compute was 37–40 ms (idle: 26 ms). A Node timing of the worker body on 120 decoded frames (load ≈ 120, so only the ratios mean anything) gives `toAnalysisGray` 67.7 ms, FNV fingerprint 7.6 ms and tracker 15.1 ms, so the RGBA→gray conversion dominates worker time.

## 4. Change 3 — post frame i+1 to the worker before committing frame i

In change 2, frame i's commit (record, paint, readout) ran between "result i arrived" and "post frame i+1", so the worker sat idle through it. `drain(next)` now awaits result i, posts `next` at once, and then commits frame i. Still one frame in the worker, and still strictly in order: `call()` replaces `onmessage` only after result i has resolved.

### Profile — `profile-pipeline.mjs` (new: hooks `drawImage` from a `VideoFrame` too, takes the frame period from full-size `getImageData`, and times worker compute **inside** the worker), interleaved, CGT arm. **Measured under concurrent load.**

| Run | 1-min load (start→end) | FPS | frame period p50 ms | seek | draw | getImageData | worker compute (in worker) | worker round trip |
|---|---|---|---|---|---|---|---|---|
| change3-1 | 94.9→100.4 | **23.80** | 41.0 | 19.5 | 0.1 | 14.2 | 39.3 | 41.0 |
| before-1 | 100.4→102.1 | **12.68** | 81.9 | 10.0 | 19.2 | 4.6 | 33.2 | 33.6 |
| change3-2 | 96.5→105.8 | **23.69** | 40.7 | 20.3 | 0.1 | 14.9 | 38.9 | 40.6 |
| before-2 | 105.8→101.9 | **12.12** | 83.0 | 9.6 | 20.8 | 4.7 | 33.8 | 34.4 |

(p50 ms; JSONs `ab3-*.json`.)

Change 3 vs original, same window: **≈ 1.9×** (23.7–23.8 vs 12.1–12.7 FPS at load ≈ 95–106 on 8 cores). The frame period (≈ 41 ms) now equals the worker's own compute (≈ 39 ms) plus ≈ 1.5 ms delivery. The pipeline is worker-bound; the page thread's readback (≈ 14–15 ms) and the decoder's seek (≈ 20 ms, overlapped) are off the critical path. Under contention, worker compute is ≈ 6 ms higher than in sequential mode (39 vs 33–34 ms), because the page thread now runs at the same time.

### Guards on change 3 (so far)

- **PAUSE / STEP FRAME / PLAY** (`pause-resume-check.mjs` → `pause-resume-c3.json`, page buttons only):
  - PLAY, then PAUSE at ≥ 150 frames: paused at 154. Counter = readout = 154, the raw `<video>` is on frame 154 (t = 5.1167 s), FRAME-EXACT `154 ✓ · 0 ✗ · 0 ?`.
  - STEP FRAME × 3: 157 / 157, video on frame 157.
  - PLAY to the end: 600/600, `600 ✓ · 0 ✗ · 0 ?`.
  - Trace SHA-256 `42792907…789a00` is **identical** to the uninterrupted CGT run. No page errors.
- (b) `scripts/phase3/library-reverify.mjs` → `library-reverify-c3.txt`: **all 6 stored traces IDENTICAL**. This is a Node-side check; the change does not touch the code it exercises.
- (d) `node node_modules/typescript/lib/tsc.js -p tsconfig.json --noEmit`: **0 errors**. `npx eslint src/components/benchmark/BenchmarkRunner.tsx`: **0 problems**.
- (a) `trace-identity.mjs` → `trace-c3.json` (the first attempt timed out launching Chrome at load ≈ 110 and was re-run at load 260→187):
  - decision-trace SHA-256 **identical** to the original on both arms;
  - input digest `fnv1a32:58747575:600` **identical**, and the same on both arms;
  - `600 ✓ · 0 ✗ · 0 ?`;
  - TRACKED panel hash `98325a8` **identical**;
  - `compare-frames.mjs`: 12 600 cells per arm, **0 differ**;
  - no page errors.
- (c) `scripts/phase3/benchmark-lab-ui-check.mjs` → `ui-check-c3.json` (load 187→67): both arms `DONE · 600/600`, RMSE line `RMSE 0.071 px, mean 0.061, max 0.213 (540 frames)` **identical** to `ui-check-before.json`, analysed-input line identical, `same_input_both_arms: true`, execution line identical, no page errors.

## 5. Change 4 — fix a PAUSE → PLAY regression found in review (no throughput effect)

**The bug.** On PAUSE, change 3 stops issuing seeks, but it still finishes the ≤ 2 frames already in the pipeline, and `busy` stays set while it does. A PLAY pressed during that drain calls `analyse()`, finds it busy, and returns. The draining loop does not look at `playing` again, so the UI stays in PLAYING with nothing running. The original loop re-checked `playing.current` after every frame and simply carried on.

**Reproduced** with `pause-resume-check.mjs`. It runs five races per run: PAUSE, then PLAY ≈ 45–60 ms later, clicked inside the page. A race counts as stuck if the run makes no progress for 20 s.

| Build | Stuck races | Result file |
|---|---|---|
| change 3 | **5 / 5** | `pause-race-c3.json` |
| original | **0 / 5** | `pause-race-before.json` |

In both builds the final trace (after recovering any stall with PAUSE + PLAY) is identical to the uninterrupted run. An earlier version of the race, with Playwright's own clicks, never landed inside the drain window, so it is not counted.

**Fix.** The pipeline loop is wrapped in `do { … } while (more() && index.current < frameCount)`: once the pipeline has drained, PLAY pressed in the meantime continues from the next frame, as the original loop did. The steady-state path is unchanged, so the change-3 FPS figures stand. No new FPS run was made (the coordinator asked for none while load is 150–290).

### Guards on the final code (change 3 + change 4). Production build of the final source on :3027.

- **PAUSE / STEP / PLAY + 5 races** → `pause-race-final.json`:
  - paused at 156: counter = readout = video frame, `156 ✓`;
  - STEP × 3 → 159 / 159;
  - **0 / 5 races stuck** (gaps 45.7–49.4 ms);
  - `600/600`, `600 ✓ · 0 ✗ · 0 ?`;
  - trace **identical** to the uninterrupted run;
  - no page errors.
- (a) `trace-identity.mjs` → `trace-final.json` (load 54→70), against the original:
  - trace SHA-256 **identical** on both arms;
  - input digest `fnv1a32:58747575:600` **identical**, and the same on both arms;
  - `600 ✓ · 0 ✗ · 0 ?`;
  - TRACKED panel `98325a8` **identical**;
  - `compare-frames.mjs` 0 / 12 600 cells differ per arm;
  - no page errors.
- (a, non-PS path, which is what library RUN uses) `trace-identity.mjs library:0`: library card 1, a 1920×1080 recording of 827 frames, profile `green_laser` @ 320×240 (`tracking.worker.ts` / `cgt.worker.ts` via `downscaleRgb`). Final (`trace-lib0-final.json`) vs original (`trace-lib0-before.json`), same session:
  - trace SHA-256 **identical** on both arms (`6e8f5a1b…` baseline, `ffbf82c7…` CGT);
  - input digest `fnv1a32:e96bbaec:827` **identical**, and the same on both arms;
  - `827 ✓ · 0 ✗ · 0 ?` in both builds;
  - TRACKED panel (960×540) **identical**;
  - `compare-frames.mjs` 0 / 17 367 cells differ per arm.
- `videoframe-probe.mjs` on all three library recordings (BT.709-tagged, unlike the GT sample) → `videoframe-probe-20260920_*.json`: `VideoFrame` drawing **bit-identical** 40/40 and held-across-seek 40/40 on each.
- (c) `scripts/phase3/benchmark-lab-ui-check.mjs` → `ui-check-final.json` (load 68→114): both arms `600/600`, `RMSE 0.071 px, mean 0.061, max 0.213 (540 frames)` **identical** to before, input line identical, `same_input_both_arms: true`, no page errors.
- (b) `library-reverify.mjs`: run on the change-3 source (all 6 IDENTICAL). It compiles and exercises `analysis.ts`, `policy-frame-tracker.ts` and `browser-frame-tracker.ts`, which are byte-identical to RUN (`diff -rq src` lists only `BenchmarkRunner.tsx`), so the result carries over to the final source. Not re-run, to spare the loaded machine.
- (d) `tsc --noEmit` **0 errors**; `eslint src/components/benchmark/BenchmarkRunner.tsx` **0 problems** (final source).

`trace-identity.mjs` gained the `library:<n>` mode and the `raw_caption` / `replay` fields after `trace-final.json` was produced. The upload path it ran is unchanged.

## 6. Summary

### Before / after per-stage profile — same profiler (`profile-pipeline.mjs`), interleaved, CGT, 2000×2000, 600 frames. **Measured under concurrent load: 1-min load ≈ 95–106 on 8 cores.**

| Stage (p50 ms) | Original | Final pipeline | Note |
|---|---|---|---|
| seek (`currentTime` → `seeked`) | 9.6–10.0 | 19.5–20.3 | now overlapped with readback and the worker; includes waiting for the page thread |
| drawImage (full size) | 19.2–20.8 | 0.1 | from a `VideoFrame`: conversion deferred into the readback |
| getImageData | 4.6–4.7 | 14.2–14.9 | includes the deferred YUV→RGB conversion |
| worker compute (inside worker) | 33.2–33.8 | 38.9–39.3 | unchanged code; higher because it now shares CPU with the page thread |
| worker round trip | 33.6–34.4 | 40.6–41.0 | ≈ the frame period now |
| **frame period** | **81.9–83.0** | **40.7–41.0** | |
| **end-to-end FPS** | **12.12–12.68** | **23.69–23.80** | ≈ 1.9× |

The Phase 4A idle-machine reference for the original is 14.17 FPS (`docs/phase4a/fps/benchmark-lab-profile-2000.json`).

**FPS, all measured under concurrent load on the 2000×2000, 600-frame sample:**

| Version | FPS | Load |
|---|---|---|
| Original | 10.79–12.68 | 22–118 |
| Change 1 | 18.50–19.47 | 60–118 |
| Change 2 | 20.28–20.33 | 60–92 |
| Change 3 (= final steady state) | 23.69–23.80 | 95–106 |

No idle-machine figure for the new code exists. The integrating session should re-measure with:

`PLAYWRIGHT_CORE=… node docs/phase4c/fps1/profile-pipeline.mjs http://127.0.0.1:<port>/benchmark dist/OptiTrack-macos/samples/gt-ps-v1/linear_clean.mp4 out.json cgt`

The Phase 4A profiler cannot see `VideoFrame` draws, so it leaves draw / wait / period blank for this code. The new pipeline is **worker-bound**: frame period ≈ worker compute + ≈ 1.5 ms. On the Phase 4A idle profile, the worker round trip was 26.0 ms p50.

**Pre-registered rejection criterion** (FPS < 20 after all planned stages, or any guard failure): **not met.** Under 95–106 load the final steady state measures 23.7–23.8 FPS, and every guard passes. The criterion names an idle machine, which is still to be measured.

### Behaviour notes (no layout, text or styling change)

- During PLAY, the RAW panel shows the frame being decoded, ≤ 1 frame ahead of the TRACKED panel. The TRACKED panel paints each frame's own pixels; its hash at DONE is identical to the original's.
- PAUSE finishes the ≤ 2 frames already in the pipeline. The original finished ≤ 1. The partial report emitted at the moment of PAUSE can therefore be up to 2 frames short of the counter, against 1 before. Afterwards counter, readout and raw video agree.
- `wallSeconds` (and so "Processing rate") is now elapsed analysis time.
- Browsers without WebCodecs `VideoFrame` keep change 1's overlap (worker ∥ next seek and readback) and read back before seeking.

### Tried / rejected / not done

- **Transferable pixel buffer:** already in place in the original. `call()` posts the `getImageData` buffer with `[pixels.buffer]` as a transfer, so nothing was left to gain.
- **Luminance-only to the worker:** rejected, not built.
  - (a) The free luma plane (WebCodecs I420 Y) is the decoder's BT.709 limited-range Y, not the tracker's `.299R + .587G + .114B` of the browser's RGB. It would change the tracker input, so the input digest would change, breaking the identical-input guard.
  - (b) Computing the exact luma on the page thread just moves the conversion there. In the Node timing, the conversion is about ¾ of the worker body (ratio only, measured at load ≈ 120). The page thread would become the bottleneck.
- **Change 1's drop-and-seek-back on PAUSE:** superseded in change 2 by finishing the frames already sought. That is simpler and records every sought frame.
- **Playwright-click PAUSE→PLAY race:** never landed in the drain window, so it could not detect the change-3 stall. Replaced by in-page clicks with a ≈ 45 ms gap.
- **Not tried, rule or risk:**
  - a second `<video>` element to overlap decodes, which needs a composited element for the `requestVideoFrameCallback` check, i.e. a layout change;
  - a GPU-accelerated readback canvas, whose GPU YUV→RGB conversion may not be bit-identical (the `VideoFrame` route gave the same overlap with bit-identical pixels).
- **Next lever, not implemented:** a second worker for RGBA→gray + fingerprint, giving a 3-stage pipeline. Only worthwhile if the idle re-measure falls short. It would change the `ps.worker.ts` message contract.

### Patch

`docs/phase4c/fps1/FPS1.patch`, relative to `optitrack-web-PHASE4C-RUN`. Apply in a copy of that tree with `patch -p1`; it was checked to apply and reproduce the clone byte-for-byte.
- Product change: `src/components/benchmark/BenchmarkRunner.tsx` only. No worker, tracker, parameter, layout, text or style change.
- New guard / profiling scripts in `docs/phase4c/fps1/` (new files in the patch): `profile-pipeline.mjs`, `trace-identity.mjs`, `compare-frames.mjs`, `pause-resume-check.mjs`, `videoframe-probe.mjs`.
- Evidence JSON, CSV and PNG files sit next to them in the clone and are not in the patch.
- Nothing committed; `vercel` never run.

## Quiet-machine measurement of the final build (integrating session, 2026-10-03)

**Setup:**
- Production build of the main tree (`npm run build`, `next start -p 3027`), with FPS-1 merged.
- Headless system Chrome; `profile-pipeline.mjs`.
- 2000 × 2000 GT-1 `linear_clean.mp4`, 600 frames, PS profile.

**Machine condition:** no Phase 4C campaign or eval was running. The 1-minute load of 8.1–10.5 came from other applications (desktop apps, Spotlight indexing, iCloud), so this is "quiet", not a cold idle. Outputs: `idle-{cgt,baseline}-{1,2}.json`.

| Run | Policy | 1-min load (start → end) | FPS | Frame period p50 ms | Seek ms | getImageData ms | Worker compute (in worker) ms |
|---|---|---|---|---|---|---|---|
| 1 | CGT | 8.1 → 9.8 | **29.61** | 33.3 | 21.6 | 17.5 | 27.7 |
| 1 | baseline | 9.8 → 8.7 | **29.56** | 33.2 | 21.0 | 16.8 | 27.7 |
| 2 | CGT | 8.7 → 9.5 | **29.69** | 33.1 | 21.3 | 17.2 | 27.8 |
| 2 | baseline | 9.5 → 10.5 | **29.63** | 33.4 | 22.2 | 17.9 | 27.9 |

- **Result:** 29.6–29.7 FPS in the hosted Benchmark Lab path, against **14.17 FPS** measured idle in Phase 4A on the original runner: ≈ 2.1 ×. This clears the PS ≥ 20 FPS row, MEASURED on this Mac.
- **The page now runs at the source frame rate.** The frame period p50 equals the 30 fps source interval, and the slowest stage (worker 27.7 ms) fits inside it.
- 600 / 600 frames were analysed in every run.

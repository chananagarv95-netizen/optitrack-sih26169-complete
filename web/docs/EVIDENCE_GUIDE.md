# Evidence guide — how to read, reproduce and challenge a Benchmark Lab result

## Labels

| Tag | Meaning |
|---|---|
| **MEASURED** | Read directly from this run: the container, per-frame tracker output or clocks. |
| **CALCULATED** | Derived from measured per-frame values, for example time-weighted loss %. |
| **SIMULATED** | Comes from the synthetic engine. Mission Control → CGT A/B only. None of these appear in the Benchmark Lab. |
| **SOURCE-REPORTED** | Stated by the file or its provenance, for example the file name or build commit. |
| **NOT VERIFIED** | The evidence needed does not exist, for example tracking error without ground truth. |

| Video label | Meaning |
|---|---|
| **REAL_VIDEO** | A real camera recording. It is not rendered. |
| **NO_GROUND_TRUTH** | No frozen labels exist, so accuracy is never claimed. |
| **USER_SUPPLIED_MP4** | A file uploaded in the browser. Its content is not verified. |

Truth isolation:
- **CONTROL INPUT: OBSERVATION ONLY.** Only pixels reach the tracker.
- **GROUND TRUTH: EVALUATION ONLY.** A reference is applied to the finished per-frame log.

## PS status values

| Status | Meaning |
|---|---|
| **PASS** | A measured value exists and meets the verbatim PS threshold. `scripts/fsoc-benchmark-check.mjs` re-checks every stored PASS against independent thresholds. |
| **FAIL** | A measured value misses the threshold. |
| **PENDING** | The run is incomplete, or a value awaits an external comparison. For example, B2-03 waits for the evaluator's predefined error values, and DEL-05 waits for ground truth. |
| **NOT VERIFIED** | Nothing can be measured yet, for example no ground truth, or no loss occurred to exercise PS-19. |
| **INFEASIBLE UNDER ASSUMPTIONS** | Every late recovery followed a detector outage longer than 1 s. The stated assumption is that the outage was beacon absence. This is unverifiable without ground truth. |

## Artifacts a run leaves

1. **Report, Markdown and JSON** ("Generate Report"). It contains:
   - run identity and build commit
   - source SHA-256, and whether it matches the manifest
   - decode and frame-exactness counts
   - tagged values
   - the PS table
   - failure explanations
   - decision and rejection code tallies
   - trace SHA-256
2. **Per-frame CSV.** Columns:
   - `frame_index`, `t_s`, `state`, `decision`
   - centroid in source px and analysis px
   - prediction, innovation, NIS, SNR
   - dominant rejection, `processing_ms`
   - resets
3. **Trace SHA-256.** A SHA-256 over the per-frame decisions: frame, time, state, detection, acceptance, centroid and decision code. Timing is excluded. Two runs with the same hash made identical decisions on every frame.

## Stored library evidence

These files hold the stored results:
- `src/lib/benchmark/real-video-results.json` holds provenance, all metrics, PS rows and explanations for each arm. Provenance covers the command, the commit read from `.git/HEAD`, node, ffmpeg, CPU and the analysis configuration.
- `public/benchmark/manifest.json` holds, for each recording, the original's file name, size and SHA-256 plus its ffprobe output, and the copy's SHA-256, ffprobe output and exact transcode command.
- `public/benchmark/<id>.trace.json` holds the per-frame Baseline decisions. Its content re-hashes to the stored `trace_sha256`.

The run script adds three proofs:
- Baseline was run twice (`replay.identical`).
- `PolicyFrameTracker('baseline')` must match `BrowserFrameTracker` bit-for-bit before the CGT arm is accepted as a like-for-like A/B.
- Every frame was analysed (`metrics.frames == container.frameCount`).

## Reproduce

```sh
node scripts/fsoc-benchmark-run.mjs     # needs the three originals in ~/Downloads (see manifest)
node scripts/fsoc-benchmark-check.mjs   # 5 checks: REAL metadata, no sealed reference, PASS justification, file hashes, trace consistency
```

In the browser, run a library entry and press **REPLAY**. The same browser should report **IDENTICAL**. Against the stored offline trace, the browser reports agreement percentages and CONSISTENT or DIFFERENT, with the tolerance printed.

## Sealed held-out policy

`datasets/sealed-heldout` is never opened, analysed, copied or used for tuning. The check script reads only dataset metadata (`datasets/real-recordings.json` and `datasets/sessions.json`). It fails if any benchmark file contains any of the following:
- a sealed recording ID
- a sealed media hash
- a `sealed-heldout/…mp4|json` path

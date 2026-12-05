# Phase 2 held-out evaluation protocol — own real footage

Protocol version: `phase2-protocol-v1`. This file is hash-frozen in
`docs/implementation/phase2-20260926/freeze/protocol.freeze.json` **before any
sealed (real_0009–0011) pixel is viewed**. Definitions do not change after
results are seen; any later change requires a new version number and the new
version must not be applied to the same sealed run retroactively.

Results produced under this protocol are **MEASURED — OWN REAL FOOTAGE, NOT
OFFICIAL BENCHMARK-2**. They are not PS26169 compliance results and do not
establish general real-world robustness (three clips, one phone, one laser).

## 1. Data

| Split | Recordings | Use |
|---|---|---|
| train (development) | real_0002–0006 | tuning/debugging allowed |
| validation (development) | real_0007–0008 | tuning/debugging allowed |
| sealed held-out | real_0009–0011 | final evaluation only |

Input media are the derived 1080p30 H.264 copies whose SHA-256 values are in
`datasets/sessions.json`; every run re-hashes the file and refuses a mismatch.
Originals are never modified. Sealed media and labels live only in
`datasets/sealed-heldout/` (git-ignored). Sealed labels may only be used to
compute the metrics and failure evidence below. They may never tune detector,
filter, morphology, colour/intensity thresholds, features, ML models, or be
used to choose between algorithms or parameters.

## 2. System under test

The **current baseline**, unchanged: `configs/final-demo.json#video.configuration`
resolved by the backend `VideoSchema` (green_laser profile with schema default
`green` options, FOV 1.2×0.67 uncalibrated assumption, preprocess none, ML off,
realtime false), executed by the unchanged compiled production worker
(`.backend/backend/worker.js`). No randomness is injected into video processing,
so there are no seeds; determinism is verified instead (§8).

## 3. Truth

Truth is the `annotation_v1` sidecar converted by
`scripts/phase2/truth-canonical.mjs` (u = x − 0.5, v = y − 0.5; integer = pixel
centre; native unrotated 1920×1080 pixels).

- **Visible:** at least part of the directly illuminated laser spot is
  discernible in the frame. The label is the centre of the spot's brightest
  core. Reflections and scattered glow are not the target.
- **Invisible (absent):** no directly illuminated spot is discernible.
- **Excluded:** ambiguous or occluded marks, unannotated gaps, gaps beyond the
  interpolation limit and frames outside the annotated span. Excluded frames are
  unlabelled: they enter no count, no error statistic and no event, but source
  time continues to pass through them.
- Interpolation follows the existing importer: visible→visible keyframes only,
  never across a visibility change, maximum gap 20 frames.

## 4. Per-frame definitions

All per-frame quantities come from the worker's durable NDJSON rows, and
detected coordinates are mapped to native coordinates by
`native = (analysis + 0.5)/scale − 0.5`. At 1080p the scale is 1.

- **Detection:** `row.detected === true` (the detector returned a selected
  candidate), as used by the existing API reference scorer. Estimator acceptance
  (`row.accepted`) is reported separately.
- **Centroid error:** `e = hypot(u_det − u_truth, v_det − v_truth)` on frames with
  visible truth and a detection. No association gate is applied, so a detection
  on the wrong object contributes its full distance.
- **Correct detection:** a detection with `e ≤ R`, where `R = 20 px`.
  Sensitivity is also reported at 10 px and 40 px; these values are declared
  here, not chosen after the results.
- **Wrong-target detection:** a detection with visible truth and `e > R`.
- **Missing detection:** visible truth and no detection.
- **False detection:** absent truth and a detection.
- **Lock:** tracker state `TRACKING` (the existing video lock: persistent
  Kalman-accepted image measurements, independent of boresight).
- **Correct lock:** `TRACKING` and a correct detection on a visible-truth frame.

## 5. Aggregate definitions

- **Detection rate** = detected visible frames / visible frames, as used by the
  existing `ReferenceScorer`.
- **Correct-detection rate** = correct detections / visible frames.
- **Centroid statistics over all detected visible frames:** mean, RMSE = sqrt(mean e²),
  P95 by nearest rank (`sorted[ceil(0.95N)−1]`) and maximum. This is the
  existing API computation. The same statistics are also reported (a) on correct
  detections only and (b) on annotated keyframes only, where there is no
  interpolation error.
- **False detections:** the count of absent-truth frames with a detection, and
  the rate = that count / absent-truth frames.
- **Target-loss rate (detection-based)** = missing detections / visible frames.
  **Loss events** are maximal runs of consecutive missed visible-truth frames;
  labelled-absent or excluded frames split runs.
- **Lock retention** = the existing `lockRetentionPercent` (TRACKING duration /
  total duration). **Truth-conditioned lock retention** = correct-lock frames /
  visible frames.
- **Post-acquisition loss** = the existing `postAcquisitionLossPercent` (state-based).
- **Acquisition time (truth-verified)** = source time from the first
  visible-truth frame to the first correct-lock frame. If there is none, the
  result is "not acquired" and is not averaged. The existing
  `acquisitionTimeSec` (run start → first TRACKING) is also reported.
- **Reacquisition time (truth-verified):** a lock-loss event starts at a frame
  where correct lock becomes false after being true. If truth is absent at that
  point, the clock starts at the next visible-truth frame (the reappearance).
  The event ends at the next correct-lock frame. Events unresolved at clip end
  are reported as **censored** and are not averaged. The count, median and
  maximum are reported. The existing detection-based `reacquisitionTimeSec`
  values are also reported.
- **Warm-up:** there is no warm-up exclusion for tracking metrics, because
  acquisition is part of the test. Latency and FPS are reported both over all
  frames and excluding the first 30 frames (JIT warm-up).
- **Runtime:**
  - processing FPS is the existing definition (core processing ms, excluding
    decode and I/O);
  - wall throughput is frames / worker wall time, including decode;
  - per-frame latency is `processingMs`, reported as median, P95 and max;
  - dropped frames = source frames − processed frames. Offline processing
    (`realtime:false`) must process every frame, and this is asserted.
  - Timing depends on the machine's state; CPU model, load average and power
    source are recorded with every run.

## 6. Uncertainty

Each clip is one deterministic run, so there is no seed variance. Frame-level
uncertainty uses a moving-block bootstrap with 30-frame (1 s) blocks, 2000
resamples, seed 26169, and a 95 % percentile interval. It is applied to detection
rate, correct-detection rate, RMSE and P95. Pooled intervals resample blocks
within each clip. With three clips, clip-to-clip variation dominates; intervals
describe these clips only.

## 7. Failure-cause analysis

**Events:** MISS runs, WRONG_TARGET runs (consecutive visible frames with
`e > R`), FALSE_DETECTION runs, and LOCK_LOSS events (§5).

**Evidence** is collected at every event frame:
- truth speed in px/frame, as a centred difference over labelled frames;
- the nearest detector candidate to truth within R, with its `rejection`
  reasons, area, aspect, quality and SNR, taken from row `video.candidates`;
- the frame's candidate count;
- whether the selected candidate is the one near truth;
- decoded-pixel statistics at truth:
  - saturated fraction (all channels ≥ 250) in an r ≤ 4 px disc;
  - peak G;
  - dominance G − max(R, B) at the luma peak;
  - local contrast = peak luma − median luma in a 12–24 px annulus;
- distance to the frame edge.

**Rules.** Labels are assigned only when a rule fires; several may fire. The
**primary** cause is taken at the event's onset frame; the fraction of event
frames on which each rule fires is also reported.

| Label | Fires when |
|---|---|
| FALSE_CANDIDATE_COMPETITION | WRONG_TARGET event, or an unrejected candidate within R of truth exists but a different candidate was selected |
| LOW_CONTRAST_SNR | nearest candidate rejected for `contrast`, `snr` or `evidence` |
| SPOT_SIZE | nearest candidate rejected for `core_area` or `component_area` |
| SATURATION | SPOT_SIZE or NOT_SEGMENTED fires **and** saturated fraction ≥ 0.5 |
| MOTION_BLUR | nearest candidate rejected for `core_shape` **and** truth speed ≥ 15 px/frame |
| SPOT_SHAPE | nearest candidate rejected for `core_shape` and truth speed < 15 px/frame |
| NOT_SEGMENTED_LOW_CONTRAST | no candidate within R and local contrast < 10 (the configured `contrast_min`) |
| NOT_SEGMENTED_LOW_CHROMA | no candidate within R, contrast ≥ 10, dominance < 18 (`dominance_min`) and saturated fraction < 0.5 |
| TRACKER_STATE | the selected candidate is within R of truth but the tracker is not in correct lock (gating, dwell or coast policy) |
| FALSE_DETECTION_ON_ABSENT | FALSE_DETECTION event (descriptive; the object is reported) |
| UNKNOWN | no rule above fires at onset |

Descriptive tags that are never causes on their own:
- CLUTTER (≥ 5 candidates);
- FAST_MOTION (speed ≥ 15 px/frame);
- EDGE (truth within 10 px of the border).

COMPONENT_COUNT_LIMIT is **not applicable**: the green detector keeps every
component above the minimum area, with no truncation (`src/sim/green-laser.ts`).
Thresholds reuse configured detector limits (`contrast_min` 10,
`dominance_min` 18) or are declared above. They are evidence thresholds only,
and they never feed back into the tracker.

## 8. Reproducibility record (every result)

Every result records:
- video SHA-256, recording ID and split;
- truth file SHA-256 and annotation version;
- detector/tracker identity: the engine fingerprint from the existing
  `RunManager`, plus source and compiled hashes of the tracking modules;
- config hash (`sha256(JSON.stringify(validated configuration))`, as in `RunManager`);
- git HEAD plus a working-tree tree hash, since the tree is uncommitted;
- Node, ffmpeg and ffprobe versions; UTC timestamp;
- this protocol's SHA-256; seed "not applicable (no randomness)".

Each sealed clip is run three times; the non-timing tracking output must be
byte-identical across repetitions.

## 9. Sealed annotation procedure

- **Tool and format:** the existing annotation_v1 export format and
  `scripts/ml/import-annotations.mjs`, which adds a `--source` flag so labels
  are not mislabelled as human.
- **Keyframes:** every 5th frame, plus exact visibility-boundary frames found by
  single-frame stepping. This matches the density of the development labels.
- **Primary annotator:** AI (claude-opus-5-5) reviewing zoomed, pixel-gridded
  crops. An automatic spot proposal (`scripts/phase2/annotate-assist.py`) is
  shown on each crop. The proposer is independent of the system under test: it
  imports no `src/` code and uses a background-subtracted green-channel peak.
  The annotator accepts, corrects, or marks absent or ambiguous. Frames where
  the proposer is weak are reviewed on a full-frame view as well. Source tag:
  `ai_assisted_annotation`; not human-verified.
- **Second pass:** a seeded random ~10 % of primary keyframes (seed 26169) is
  labelled blind, on fresh crops with a random offset and no proposal shown.
  Agreement is computed by the existing importer QC (visibility disagreements;
  centre distance mean, P95 and max). The second pass is by the same AI model,
  so it measures re-annotation consistency, **not** independent inter-annotator
  agreement.
- **Freeze:** the labels, their SHA-256 and the UTC creation time are recorded in
  `docs/implementation/phase2-20260926/freeze/heldout-labels.freeze.json` before
  any tracker run on sealed media. The evaluator refuses labels whose hash
  differs.
- **Order:**
  1. protocol freeze;
  2. evaluator validated on DEVELOPMENT data only;
  3. evaluator code hash-frozen;
  4. sealed annotation, which is the first time sealed pixels are viewed;
  5. label freeze;
  6. one baseline evaluation of the sealed clips.

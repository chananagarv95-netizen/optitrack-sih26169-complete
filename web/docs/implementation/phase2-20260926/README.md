# Phase 2 evidence — real-video ingestion and sealed held-out baseline

**Results below are MEASURED — OWN REAL FOOTAGE — NOT OFFICIAL BENCHMARK-2. They are not PS26169 compliance results.** Three clips, one phone, one green laser: they do not establish general real-world robustness. Stopped after the held-out baseline; no detector improvement was started.

## Scope and integrity

| Item | Value |
|---|---|
| Phase-2 clone | `~/Projects/OptiTrack-RED-DEMO-phase2-20260925T194354Z` (APFS clone of the original, taken 2026-09-25T19:43:54Z) |
| Original repository | Unchanged: HEAD, porcelain status, diff hash and file mtimes all compared equal before and after |
| Recovery-drive media | All 20 files (10 originals and 10 derived copies) re-hashed after the work; every SHA-256 unchanged |
| `src/`, `configs/` | Byte-identical to the original (`diff -rq`); no detector, tracker, estimator or controller change |
| Git | HEAD `f310d486…` on `feature/red-light-demo`, uncommitted; working-tree id `1778818b8c9d0f31bd94e81a54e73c0ee1352de5` (git tree hash of HEAD plus all non-ignored files) |
| Engine | `fsoc-922bfafc9da9e05b`. Source hash `fd7349ab…` and compiled hash `4f2dd040…` are **identical** to Phase 1B. The id differs from Phase 1B's `fsoc-e7409a6a6f8f7e59` only because the fingerprint includes the Node version (v24.13.1 here, v26.4.0 there) |
| Baseline configuration | `configs/final-demo.json#video.configuration` (green_laser, schema-default thresholds, FOV 1.2×0.67 uncalibrated, preprocess none, ML off, realtime false); config hash `d62f4dff75cf0d0b…` |
| Protocol | [`PS26169_PHASE2_EVALUATION_PROTOCOL.md`](../../PS26169_PHASE2_EVALUATION_PROTOCOL.md) `phase2-protocol-v1`, SHA-256 `1a37e95d…`, frozen 2026-09-25T20:04:34Z |

## Sealing timeline (UTC)

| Time | Event | File |
|---|---|---|
| 20:04:34 | Protocol hash-frozen | [freeze/protocol.freeze.json](freeze/protocol.freeze.json) |
| 20:09:48 | Evaluator hash-frozen after validation on development clip real_0007 only | [freeze/evaluator.freeze.json](freeze/evaluator.freeze.json) |
| 20:13:06 | First decode of any sealed frame (annotation begins) | `datasets/sealed-heldout/work/first-sealed-decode-utc.txt` |
| After annotation | Labels hash-frozen, before any tracker run on sealed media | [freeze/heldout-labels.freeze.json](freeze/heldout-labels.freeze.json) |
| Final step | One baseline evaluation. The evaluator refuses to run if the protocol, evaluator code or label hashes differ from their freezes | [heldout-baseline/](heldout-baseline/) |

Before 20:13 the sealed files had only been hashed (for identification), never decoded. Sealed media and labels live only in `datasets/sealed-heldout/` (git-ignored).

## 2A — MP4 ingestion (development clip real_0006, train)

[2a/real_0006/result.json](2a/real_0006/result.json): **11/11 checks PASS**.

- **Input identity:** media SHA-256 `fd99225c…` matches `sessions.json`.
- **Frame count:** 946, equal across the pipeline probe, an independent `ffprobe -count_frames` pass and the PTS list.
- **FPS and timing:** 30.000 FPS; every PTS matches independent `pts_time` within 1e-6 s; intervals 0.033333–0.033334 s.
- **Resolution:** 1920×1080 source = analysis resolution, scale 1, rotation 0.
- **Ordering and continuity:** indices 0..945 each delivered exactly once, in order; clock strictly increasing; no duplicated or skipped frames (0 byte-identical consecutive frames).
- **Decoded bytes:** equal to independent single-frame ffmpeg decodes at frames 0, 1, 472 and 945.
- **Detector input:** for all 946 frames, the detector and the shared `FramePerception` receive the **same buffer object** as the decoder, with an identical SHA-256.
- **Production path:** the unchanged production worker, run on the same file, produced identical non-timing tracking output row-for-row (state, detected, accepted, u, v, SNR), with matching frame_index and PTS.
- **Runtime** (development clip, shared laptop, load ~8 on battery): tracker-only 26.1 FPS; direct path including decode 18.1 FPS. The worker path measured 3.8 FPS during a period of heavy unrelated background load. Timing is environment-dependent and is **not** a performance qualification.

## 2B — Truth adapter

`scripts/phase2/truth-canonical.mjs` converts annotation_v1 to canonical `{frame, timestamp, u, v, visible, …all original fields}` and then to the existing API `ReferenceBundle` ([2b/result.json](2b/result.json), PASS on all 7 development sidecars).

- **Preserved:** frame count, visibility, timestamps and every field, with the media hash bound to the manifest.
- **Only transform:** u = x − 0.5, v = y − 0.5. This is the tool's canvas edge-origin converted to the pixel-centre convention, and the convention is declared in the output.
- **Excluded frames:** left unlabelled, never guessed.
- **API check:** `ReferenceBundleSchema` accepts the output, and the evaluator's numbers equal the existing `scoreReferences` output to within 1e-12.

## 2C — Protocol

Defines visible, detection, correct detection (e ≤ 20 px, with sensitivity at 10 and 40 px), wrong-target, missing and false detection, lock, truth-verified acquisition and reacquisition (with censoring), invisible and excluded treatment, warm-up (none for tracking; latency also reported excluding 30 frames), FPS definitions, block-bootstrap CIs, failure-cause rules with UNKNOWN, and the reproducibility record.

## 2D — Held-out annotation (real_0009–0011)

Labels come from the existing annotation_v1 format and `scripts/ml/import-annotations.mjs`, via one additive `--source` flag. The flag's default is unchanged.

- **Annotator:** **AI (claude-opus-5-5), not human-verified.** It reviewed zoomed crops showing a proposal from `scripts/phase2/annotate-assist.py`, a background-subtracted green/saturated-core proposer that imports nothing from `src/`.
- **Coverage deviation from the protocol:** every frame was reviewed as its own keyframe, so there is no interpolation. That is denser than the planned stride of 5.
- **Rules applied uniformly, decided while viewing sealed frames:**
  - edge sliver below 25 % of the neighbour-median core area → ambiguous;
  - no core but edge or interior green-glow dominance ≥ 5.5 → ambiguous;
  - otherwise → absent.

  These are labelling rules, not algorithm parameters.

| Clip | Frames | Visible | Absent | Ambiguous (excluded) | Boundaries | 2nd pass | Visibility disagreements | Centre disagreement (raw) | After adjudication |
|---|---|---|---|---|---|---|---|---|---|
| real_0009 | 793 | 790 | 1 | 2 | 4 | 79 (9.96 %) | 0 | median 1.03, P95 3.56, max 11.5 px | same |
| real_0010 | 899 | 873 | 8 | 18 | 8 | 90 (10.0 %) | 0 | median 7.41, P95 25.2, max 81.2 px; 4 over 40 px | median 6.47, P95 23.7, max 25.2 px |
| real_0011 | 890 | 838 | 35 | 17 | 20 | 89 (10.0 %) | 0 | median 2.21, P95 32.2, max 70.3 px; 4 over 40 px | median 2.05, P95 13.6, max 33.5 px |

About the second pass:
- It was blind (seeded sample, gridded crops with a random offset, no proposal shown) but done by **the same AI model**. It measures re-annotation consistency, not independent inter-annotator agreement.
- All 8 disagreements over 40 px were adjudicated side by side (`work/adjudicate.png`). In every one, the primary mark was on the spot core and the second-pass mark was off-spot, a grid-reading error. The primary labels were unchanged, and the raw statistics are kept above.
- real_0010's spots are very large (core ≈ 2000–3400 px²), which explains its wider centre disagreement.

Label SHA-256: real_0009 `9be30001…`, real_0010 `95be8f4f…`, real_0011 `0e2a7515…`, with full values in the label freeze.

## 2E — Sealed held-out baseline (unchanged tracker, 3 repetitions, bit-identical non-timing output each)

| Metric | real_0009 | real_0010 | real_0011 |
|---|---|---|---|
| Visible / absent / unlabelled frames | 790 / 1 / 2 | 873 / 8 / 18 | 838 / 35 / 17 |
| Detection rate (95 % CI) | 99.87 % (99.63–100) | 82.59 % (71.38–91.45) | 100 % (100–100) |
| Correct detection (e ≤ 20 px) | 99.87 % | 82.47 % | 100 % |
| Missed / wrong-target / false-on-absent | 1 / 0 / 0 | 152 / 1 / 0 | 0 / 0 / 0 |
| Centroid mean / RMSE / P95 / max (px) | 1.31 / 1.47 / 2.35 / 6.87 | 2.52 / **47.91** / 1.64 / **1286** | 1.35 / 1.41 / 2.01 / 2.96 |
| RMSE excluding the one wrong-target frame | 1.47 | 0.88 | 1.41 |
| Target loss (missed / visible) | 0.13 % | 17.41 % | 0 % |
| Lock retention (existing, state-based) | 95.21 % | 55.17 % | 66.07 % |
| Truth-verified lock retention | 95.57 % | 56.59 % | 70.05 % |
| Post-acquisition loss (existing) | 3.94 % | 44.39 % | 33.41 % |
| Acquisition (truth-verified) | 0.233 s | 0.233 s | 0.233 s |
| Reacquisition events (resolved / censored), median, max | 5 (5/0), 0.13 s, 0.50 s | 27 (27/0), 0.23 s, 1.53 s | 25 (25/0), 0.20 s, 2.80 s |
| Processing FPS (median of 3; after warm-up) | 31.8 (32.0) | 21.4 (21.6) | 39.5 (39.8) |
| Wall throughput including decode | 26.8 | 18.3 | 32.8 |
| Latency ms, after warm-up: median / P95 / max | 30.1 / 55.3 / 66.5 | 42.7 / 79.5 / 171.1 | 20.8 / 50.3 / 116.2 |
| Dropped frames | 0 | 0 | 0 |

Pooled over the three clips:
- detection rate 93.88 % (95 % CI 90.03–96.88);
- centroid median 1.11 px, P95 2.12 px, RMSE 26.6 px (CI 1.27–46.4), dominated by one frame.

Per-clip median detection rate: 99.87 %. Runtime was measured on a charging laptop at load ~3–4.5.

**Interpretation limits**
- **Centroid error is agreement between two saturated-core centroid methods,** not verified sub-pixel accuracy. The ~1.4 px error on real_0009 and real_0011 measures the detector against labels whose centre came from a proposer that also centroids the saturated core. Shared bias is possible, and the labels' own re-annotation spread (median 1–7 px) is as large as or larger than the measured error. So a centroid accuracy better than a few pixels is **not established**.
- **Lock retention is much lower than detection rate on real_0010 and real_0011,** meaning detections are correct but the tracker leaves TRACKING. Most lock losses are tagged TRACKER_STATE (below).

## 2F — Failure breakdown (primary cause at onset; rules from the frozen protocol)

| Clip | Event type | Primary causes |
|---|---|---|
| real_0009 | MISS | MOTION_BLUR 1 |
| real_0009 | LOCK_LOSS | TRACKER_STATE 4, UNKNOWN 1 |
| real_0010 | MISS (16 runs, 152 frames) | MOTION_BLUR 14, LOW_CONTRAST_SNR 13, SPOT_SIZE 13, SATURATION 13, SPOT_SHAPE 1. Rules co-fire: oversized saturated cores rejected for core_area/core_shape |
| real_0010 | WRONG_TARGET (frame 469) | FALSE_CANDIDATE_COMPETITION + MOTION_BLUR. True spot moving 24.6 px/frame was rejected for `core_shape`; the tracker selected a corner candidate at (1752, 30) among 64 candidates, error 1286 px |
| real_0010 | LOCK_LOSS | TRACKER_STATE 16, MOTION_BLUR 9, LOW_CONTRAST_SNR 7, SPOT_SIZE 7, SATURATION 7, other 3 |
| real_0011 | LOCK_LOSS | TRACKER_STATE 22, UNKNOWN 3. Detection was 100 % correct, so all lock loss is tracker policy: gating, dwell or coast |

COMPONENT_COUNT_LIMIT does not apply, because the detector has no truncation. Per-frame evidence (candidate rejection reasons, saturation, contrast, dominance, speed and edge distance) is in `heldout-baseline/*.events.json`.

## Development-side finding (not acted on)

The existing development truth sidecars look systematically wrong.
- **real_0007:** the annotated keyframes lie 52–62 px (10th–90th percentile) from **both** the detector and the independent proposer, in varying directions. The proposer and the detector agree with each other (median 0.7 px).
- **real_0006:** the keyframes lie 58–85 px from the detector.

A time shift does not explain it (best alignment is at shift 0), and neither does an affine map (54 px residual). **Cause not determined.** As a result, the development shakedown on real_0007 reported 4.4 % correct detections. That number reflects label quality, not the tracker. These labels must be audited before any development-side tuning uses them. Their ML verifier training (real_0002–0006) may also be affected. Nothing was changed.

## 2H — PS rows (these clips cannot qualify any row)

Rows PS-16 to PS-20 and B2-03 to B2-05 stay **PARTIAL / NOT VERIFIED — evaluator dataset unavailable**:
- this footage is a green laser dot, not the PS target;
- it is our own footage, not evaluator Benchmark-2 material;
- the labels are AI-assisted.

B2-01/B2-02 (MP4 input and PTZ bypass) are further supported by 2A on real 1080p30 footage. The matrix files were not edited.

## Did held-out information influence implementation?

**No algorithmic influence.** Detector, tracker, estimator, controller and configuration are unchanged (`src/` and `configs/` are byte-identical to the original). The protocol and evaluator were frozen before any sealed decode, and the labels were frozen before any sealed tracker run. The evaluator refuses changed hashes.

Disclosed exposures:
- Sealed frames were necessarily viewed while annotating.
- Three labelling rules (the edge-sliver 25 % rule, the glow ≥ 5.5 threshold, and the absent/ambiguous split) were set while viewing sealed frames; they affect labels, not the tracker.
- One evaluator was run on sealed clips exactly once (with 3 repetitions).

## Files changed (clone only)

- **New scripts:**
  - `scripts/fsoc-phase2a-mp4-check.mjs`
  - `scripts/fsoc-phase2-eval.mjs`
  - `scripts/phase2/common.mjs`
  - `scripts/phase2/truth-canonical.mjs`
  - `scripts/phase2/annotate-assist.py`
- **New protocol:** `docs/PS26169_PHASE2_EVALUATION_PROTOCOL.md`
- **Modified:**
  - `scripts/ml/import-annotations.mjs`: an optional `--source` flag; the default is unchanged.
  - `.gitignore`: adds `/datasets/sealed-heldout/`.
- **Symlinks:** `datasets/media/real_0002–0008.mp4` repointed to `/Volumes/RecoveryUSB/videos/derived-1080p30/…`, with hashes verified.
- **Local only (git-ignored):** `datasets/sealed-heldout/` holds the sealed symlinks, labels and annotation work.
- **Evidence:** this directory.

## Checks

| Check | Result | Log |
|---|---|---|
| Backend build | PASS | [checks/backend-build.log](checks/backend-build.log) |
| Typecheck (`tsc --noEmit --incremental false`) | PASS | [checks/typecheck.log](checks/typecheck.log) |
| Production build | PASS (existing warnings unchanged) | [checks/frontend-build.log](checks/frontend-build.log) |
| Phase 1A regression suite | 9/9 PASS | [checks/phase1a.log](checks/phase1a.log) |
| Phase 1B regression suite | 13/13 PASS | [checks/phase1b.log](checks/phase1b.log) |
| 2A ingestion | 11/11 PASS | [2a/](2a/) |
| 2B adapter | PASS on 7 clips | [2b/](2b/) |

Not rerun: the 12 legacy scripts and the browser workflow. They need a live backend or browser, and `src/` is unchanged.

## Reproduce

1. Connect the RecoveryUSB drive.
2. Run `npm run backend:build`.
3. Run `node scripts/fsoc-phase2a-mp4-check.mjs real_0006`.
4. Run `node scripts/phase2/truth-canonical.mjs --check`.
5. Run `node scripts/fsoc-phase2-eval.mjs --out <dir> --reps 3 real_0009 real_0010 real_0011`. This requires the git-ignored sealed labels, which must match the freeze hashes.

Timing will not reproduce bit-for-bit. Non-timing tracking output is deterministic.

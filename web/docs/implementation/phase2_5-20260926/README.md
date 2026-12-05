# Phase 2.5 — ground-truth integrity audit

Diagnostic only. No detector, tracker, Kalman, lock-policy, threshold, morphology, ML or controller change was made, and no training was run. No label was modified. The frozen held-out labels are untouched (their hashes are re-verified in §9). Held-out results were not used to choose any algorithmic change.

## 1. Root cause of the real_0006/0007 (and all development) label offset

**The development labels are not spot centres. They are the output of an automatic proposer that finds the peak of green *dominance* max(0, G − max(R, B)). On these recordings the spot core is saturated white, so its dominance is 0, and that peak falls on the green halo ring outside the core.** No human ever reviewed the marks.

The evidence, in order:

1. **Provenance: the labels are the proposer's output, unchanged.**
   - All 1,417 visible development labels equal the proposer file `/private/tmp/optitrack-sprint/p5_*.json` exactly (0.000 px, every frame, all 7 clips).
   - Re-implementing the proposer (from the earlier session's `propose.mjs`) and running it on the actual decoded frames reproduces every label to 0.0 px (`dev-labels/*.json`, `H_provenance`).
   - The algorithm: downscale to 480×270, 5×5 box-blur the green dominance, take the argmax, refine it within ±6 px, multiply by 4.
2. **"human_verified" was not human.** In the earlier session, an AI (Claude) inspected one 24-thumbnail contact sheet and 24 low-response thumbnails at 480×270 and reported "24/24 proposals correct". All 10 files carry the same hand-typed `created_utc` (`2026-09-20T08:20:00Z`). At thumbnail scale a 55 px error is ~14 px and still overlaps the spot, so that check could not detect it.
3. **The labels sit on the halo, not the core** (visible keyframes):

| Clip | Visible keyframes | Label→core centroid, median / P90 (px) | ÷ core radius | Saturated at label | Green dominance at label (core: 0) | Labels > 100 px (other object) | Visible label, no core nearby |
|---|---|---|---|---|---|---|---|
| real_0002 | 234 | 45.5 / 50.6 | 2.10 | 0 % | 184 | 0 | 3 |
| real_0003 | 209 | 25.6 / 34.6 | 1.85 | 0 % | 191 | 0 | 0 |
| real_0004 | 209 | 56.5 / 64.9 | 2.05 | 0 % | 162 | 0 | 0 |
| real_0005 | 211 | 51.3 / 60.5 | 1.94 | 0 % | 210 | 1 | 2 |
| real_0006 | 189 | 63.9 / 71.1 | 1.85 | 0 % | 213 | 8 | 6 |
| real_0007 | 199 | 56.4 / 61.6 | 1.94 | 0 % | 207 | 0 | 1 |
| real_0008 | 166 | 56.2 / 63.1 | 1.85 | 0 % | 210 | 0 | 2 |

   - **Why the offset changes between clips:** it scales with core size, at a nearly constant ~1.9 core radii. That explains why real_0003 (core radius 14 px) is 26 px off and real_0006 (34 px) is 64 px off.
   - **Why the direction varies:** it depends on which side of the ring happens to be most green-dominant in that frame.
   - **Beam line:** on real_0006 the visible laser **beam** on the wall also adds dominance. Some labels sit on the beam, up to 414 px from the spot (frames 235, 240, 265, 270, 395, 695, 845, 860).
   - **False visibility:** some "visible" labels have no spot core near them at all (14 across the dev set). Example crops: `datasets/sealed-heldout/gt-audit/` real_0006 f40 and f850, real_0007 f655.

### Hypotheses tested

| Hypothesis | Test | Result | Verdict |
|---|---|---|---|
| Frame-index mismatch / off-by-one | Per-keyframe best shift of label vs core track over ±15 frames | Best shift spread over −1…15; residual at best shift still 21–49 px median | **Rejected** |
| Timestamp mismatch / FPS conversion | Annotation `t` × 30 vs frame index; truth `t` vs probed PTS | Max error 3.3e-7 s and 0.0 s | **Rejected** |
| Dropped / duplicated frames | Frame counts: ffprobe vs proposer's original decode command (default vsync) vs passthrough decode; keyframe byte hashes | Equal counts on all 7 clips (e.g. 1004/1004/1004); keyframe bytes identical | **Rejected** |
| Crop / resize / scaling | Least-squares affine map label→core centroid | Scale 0.91–0.98, but residual 23–78 px RMS: no global transform explains it | **Rejected** |
| Coordinate-system mismatch | Label range, rotation, file identity | Same file (hash-bound), rotation 0, labels inside 1920×1080 | **Rejected** |
| Pixel-centre convention | Proposer maps pixel k of the 4× downscale to `4k` instead of `4k + 1.5` | Real but small: −1.5 px per axis (~2.1 px) | **Minor contributor** |
| Video preprocessing difference | Proposer decode vs pipeline decode at keyframes | Byte-identical at 480×270 | **Rejected** |
| Different beacon / object | Pixel values at the label; visual audit | Same spot, but the halo beside the core; beam line in 8 frames | **Confirmed**, as a definition error, not a different beacon |
| Annotation error | Provenance; review record | No human annotation took place. Marks are unreviewed algorithm output of the wrong quantity | **Confirmed**, specifically: wrong quantity, unreviewed |

## 2. Frame and timestamp alignment

The chain is correct for all 7 development clips:
- the label's frame and time (`t × 30` is an integer, on the stride-5 grid);
- the video frame (ffprobe count = decoded count);
- the decoded timestamp (0 s error);
- the detector frame (Phase 2A: detector buffer = decoder buffer, frame_index = row);
- the proposer frame (both decode commands give identical bytes at every keyframe).

No drift, duplicates or drops.

## 3. Coordinate transforms

| Transform | Status |
|---|---|
| Pipeline (decoder → detector → reports) | Correct: scale 1 at 1080p, `native = (analysis + 0.5)/scale − 0.5` verified in Phase 2A/2B |
| annotate tool → canonical (x − 0.5) | Correct for tool clicks |
| Old proposer 480×270 → 1080p (`×4`) | **Wrong by −1.5 px/axis** (should be `4k + 1.5`). Small next to the halo error |
| Held-out labels (Phase 2 proposer, native resolution, pixel-centre) | Correct: no scaling; x + 0.5 on export and −0.5 on import round-trip exactly |

## 4. Ground-truth confidence

| Label set | Confidence | Allowed use |
|---|---|---|
| real_0002–0008 (2026-09-20) | **Invalid as centre truth.** Systematically 26–64 px off; 14 false-visible labels; 9 labels on other objects; never reviewed | Debugging only. **Not for tuning, validation metrics or ML training.** The ML verifier trained on real_0002–0006 used these labels; its effect is not assessed here |
| real_0009–0011 (Phase 2, frozen) | **Moderate.** Right definition (saturated-core centroid) and reviewed at native resolution, but by AI. The second pass was the same model, and no human has checked them | Held-out metrics, stated as AI-assisted labels; human checkpoint pending (§6) |

## 5. Held-out label quality (real_0009–0011, frozen labels unchanged)

The second pass was performed by the **same AI model**, blind but not independent. It is **not** inter-annotator agreement. Source: `heldout-label-quality.json`.

| | real_0009 | real_0010 | real_0011 |
|---|---|---|---|
| Visible / absent / ambiguous-excluded | 790 / 1 / 2 | 873 / 8 / 18 | 838 / 35 / 17 |
| Boundary events | 4 | 8 | 20 |
| Detections on label-absent frames | 0 | 0 | 0 |
| Label-visible frames with no detection | 1 | 152 | 0 |
| Detector–label distance, median / P95 / P99 (px) | 1.23 / 2.35 / 3.10 | 0.64 / 1.64 / 2.67 (max 1286: wrong candidate) | 1.35 / 2.01 / 2.38 |
| Share ≤ 2 px / ≤ 5 px | 86.9 % / 99.7 % | 97.6 % / 99.9 % | 94.4 % / 100 % |
| Signed bias, label − detector (x, y) px | −0.23, −1.10 | +0.03, +0.31 | −0.27, −1.21 |
| Same-AI second pass: frames, visibility disagreements | 79, 0 | 90, 0 | 89, 0 |
| Same-AI second pass: centre distance median / P95 (raw) | 1.03 / 3.56 | 7.41 / 25.2 | 2.21 / 32.2 |
| After adjudicating second-pass grid-reading errors | 1.03 / 3.56 | 6.47 / 23.7 | 2.05 / 13.6 |

- **Visibility policy conflict:** the old method called 5 real_0009 frames absent (and 2 on real_0011) where the frozen labels say visible, and 3 real_0010 frames visible where the frozen labels say not visible. These frames are in scope for human review.
- **Definition bias:** the y bias of about −1.1 px on real_0009 and real_0011 is a definition difference. The labels are unweighted core centroids with a slightly wider core mask; the detector is G-weighted over `min(RGB) ≥ 220` pixels. It is not an alignment error.
- **Held-out labels agree well with the detector by construction.** Both measure the saturated-core centroid, so this agreement does not validate either one independently.

## 6. Saturated-spot centre definitions (Task 6)

| Measured distance (px, median / P90) | Dev keyframes (n = 376) | Held-out audit frames (n = 18) |
|---|---|---|
| Detector → saturated-core centroid (B) | **0.74 / 1.44** | 0.77 / 2.83 |
| Detector → optical-energy centroid (A) | 1.62 / 2.72 | 1.46 / 5.67 |
| Detector → core bounding-box centre (C) | 1.60 / 3.23 | 1.44 / 3.70 |
| Detector → green-dominance halo peak | 53.2 / 61.5 | — |
| B → A | 1.70 / 2.86 | — |
| B → C | 1.26 / 2.64 | — |
| Held-out label → B | — | **0.81 / 1.28** |
| Old dev label → B | 60.0 / 66.9 | — |

- **Detector:** estimates **B, the saturated-core centroid**. The code confirms it: G-weighted over clipped pixels, which is nearly uniform.
- **Held-out labels:** represent **B**.
- **Old development labels:** represent a green-dominance halo peak. That is not a centre definition, and it is unstable: a full-resolution halo peak lands on a different side of the ring, median 53 px away.
- **How much the choice matters:** A, B and C agree within ~1.3–1.7 px median, and up to ~5.7 px P90 on streaks and large cores. Scores below ~2 px therefore depend on the definition chosen. The protocol fixes B and requires stating it.

## 7. Human review set (Task 4)

The review set is 40 frames: 8 per clip across real_0006, 0007, 0009, 0010 and 0011. Each clip gets one frame per stratum, seed 26169 (`review-selection.json`):
- easy;
- fastest motion;
- largest saturated core;
- ambiguous/boundary;
- the 2 largest detector-vs-truth disagreements;
- an absent frame (random if none);
- random.

It is packaged for **blind** review in `datasets/sealed-heldout/human-review/` (git-ignored because it contains sealed frames):
- `review.html`: open it in a browser. Click near the spot to zoom 4× with a grid, click the core centre, press `A` for absent or `U` for ambiguous, then export `human-review.json`. No labels, detections or proposals are shown.
- The answer key is in a separate file (`KEY-do-not-open-before-review.json`). Don't open it before reviewing.
- Afterwards, run: `python3 scripts/phase2/gt-audit.py compare human-review.json datasets/sealed-heldout/gt-audit/audit.json docs/implementation/phase2_5-20260926/human-vs-labels.json`. This reports visibility agreement plus centre distance and per-axis bias with 95 % CI against labels, detector and proposer. It never edits labels.

What 40 frames can establish (roughly 32 with a visible core):
- a gross label error like the 55 px halo offset, with certainty;
- a per-axis bias of about ≥ 0.8 px, assuming a 2 px human click spread;
- visibility error: 0 disagreements would bound it below ~7 % (95 %).

It cannot certify per-clip accuracy below a few pixels. That needs a larger review, which the protocol requires before tuning on re-annotated development data.

The marked audit sheet (Task 3), with truth, detector, independent-proposer crosses, core ring and distances for the same 40 frames, is `datasets/sealed-heldout/gt-audit/index.html` (plus `contact_1.png`, `contact_2.png`).

## 8. Files changed (clone only; nothing in `src/` or `configs/`)

- **New:** `scripts/phase2/gt-audit.py` (dev hypothesis tests, review selection, audit/review packaging, human comparison)
- **New:** `docs/PHASE2_GROUND_TRUTH_PROTOCOL.md`
- **New:** `docs/implementation/phase2_5-20260926/` (this report, `dev-labels/*.json`, `heldout-label-quality.json`, `review-selection.json`)
- **New, local and git-ignored:** `datasets/sealed-heldout/gt-audit/` and `datasets/sealed-heldout/human-review/`

## 9. Verification

See the report in the conversation for the `git diff src/ configs/` comparison, typecheck result and frozen-label hash check.

# Phase 2 ground-truth protocol — own real footage

Version `gt-protocol-v1`. This protocol governs every label used to score the tracker on real video. It exists because the Phase 2.5 audit found that the development labels (real_0002–0008) are proposer outputs of an undocumented quantity (a green-halo peak). They were tagged `human_verified` without any human review. See [the audit](implementation/phase2_5-20260926/README.md).

A label set that does not follow this protocol may be used for **debugging only**. It may never be used for tuning, training or reported metrics.

## 1. Coordinates

| Item | Convention |
|---|---|
| Space | Native, **unrotated** decoded pixels of the scored file (1920×1080 for the derived clips). Display-rotated coordinates are not accepted. |
| Pixel centre | Integer values are pixel **centres**: pixel (i, j) spans [i − 0.5, i + 0.5) × [j − 0.5, j + 0.5). |
| Origin | Top-left pixel centre is (0, 0); x to the right, y down. |
| Tool conversions | The annotate tool records canvas coordinates with edge origin, so the canonical value = canvas − 0.5. Any tool working on a downscaled image must map pixel k of a D× downscale to native `D·k + (D − 1)/2`, never `D·k`. The original proposer used `D·k`, a −1.5 px bias per axis. |
| Analysis scaling | Detector coordinates are mapped with `native = (analysis + 0.5)/scale − 0.5` per axis before comparison. |

## 2. Frames and time

- **Frame index:** zero-based decode order of the scored file, taken with `-fps_mode passthrough` and no frame-rate conversion.
- **Timestamp:** `best_effort_timestamp_time` minus the first frame's value, in seconds.
- **Binding:** a label carries both `frame` and `timestamp`. It is valid only if the timestamp matches the probed PTS of that frame within 1e-6 s.
- **File identity:** labels bind to the SHA-256 of the exact file scored. A label made on an original (4K) file may not be applied to a derived copy, or vice versa, without an explicit, tested coordinate and time mapping.

## 3. Visibility

| Class | Definition | Used in scoring as |
|---|---|---|
| visible | Directly illuminated laser spot discernible, with **its core inside the frame** | truth point |
| absent | No spot core and no spot glow anywhere in the frame | truth negative (false-detection denominator) |
| ambiguous | Glow or scatter without a discernible core; core cut by the frame edge to < 25 % of its recent area; two plausible spots; heavy occlusion | **excluded** (unlabelled) |

Boundary frames (last visible and first visible after a gap) must be marked individually. Visibility is never interpolated across a change.

## 4. Target centre

The target centre is the **saturated-core centroid**: the unweighted centroid of the connected region of clipped pixels (`min(R,G,B) ≥ 230`, or `G ≥ 235` with `min(R,B) ≥ 150`) that forms the spot's core.

Why this definition is used:
- It is the quantity the production detector estimates (G-weighted over `min(R,G,B) ≥ 220` pixels, which is nearly uniform on clipped pixels).
- It is the quantity the Phase 2 held-out labels represent.
- It is reproducible from pixels.
- §6 of the audit measures how far each alternative definition sits from it.

Alternatives and when they are required:
- **Optical-energy centroid** (background-subtracted luma inside 3 core radii): record it separately when the core is not clipped.
- **Core bounding-box centre:** diagnostic only.
- **Green-dominance / halo peak:** **not** a target centre. It lies on the halo ring at roughly one core radius or more from the core. It is the quantity the old development labels represent, and it is invalid for scoring.

A label records the definition it used (`centre_definition`). Scores compare like with like. If the detector's definition changes, the labels are not silently reinterpreted.

## 5. Saturated targets

A fully clipped core has no internal intensity structure, so its centroid is geometric. If the core is clipped **and** fragmented (bloom, specular breakup), the label uses the largest fragment only if it holds ≥ 80 % of the clipped area; otherwise the frame is ambiguous. Very large cores (radius > 25 px) must be flagged `large_core` so accuracy statistics can be stratified.

## 6. Motion blur

A streak is still visible. The centre is the centroid of the clipped streak, which is the exposure-mid position. The streak length (px) is recorded when it exceeds 3 × the core width. The label is **not** placed at either end of the streak and is not predicted from neighbouring frames.

## 7. Annotation procedure

1. **Proposals:** a proposer independent of the system under test (it may not import `src/`) may pre-position marks, and its algorithm, version and hash are recorded. A proposal is not a label until reviewed.
2. **Review:**
   - Every mark is reviewed at native resolution or larger (≥ 2× zoom, pixel grid visible).
   - Thumbnails do not count as review.
   - The reviewer accepts, moves, or reclassifies each mark.
3. **Density and interpolation:**
   - Keyframes at least every 5th frame, plus every boundary frame and every abrupt direction change.
   - Interpolation only between visible keyframes ≤ 20 frames apart.
   - Interpolated frames are flagged and reported separately.
4. **Provenance:**
   - `annotator_id` must say who reviewed (human name or initials; or `ai:<model>`).
   - `source` must be `human_annotation`, `ai_assisted_annotation` or `automatic_proposal`.
   - Claiming human verification without a named human reviewer and a review record is prohibited.
   - `created_utc` is written by the tool, not typed by hand.

## 8. Independent review

Required before any label set is used for tuning, training or reported metrics:

1. **Human review sample:** at least 40 frames per label set (stratified as in §7 of the audit). The reviewer is shown no labels, detections or proposals (blind), and marks the centre and visibility with the review tool.
2. **Agreement reported:**
   - visibility agreement;
   - centre distance median, P95 and max;
   - signed mean bias per axis with a 95 % CI.
3. **Acceptance:**
   - no systematic bias whose CI excludes ±1.5 px;
   - centre-distance P95 ≤ 5 px on non-large cores;
   - visibility agreement ≥ 95 %.

   Failing sets are re-annotated, not adjusted.
4. **Labelling who agreed with whom:** AI-vs-AI agreement, including the same model re-annotating, is reported as *re-annotation consistency* and never as inter-annotator agreement.

## 9. Separation

| Split | Recordings | Allowed uses |
|---|---|---|
| train | real_0002–0006 | tuning, training, debugging |
| validation | real_0007–0008 | model/parameter selection |
| sealed held-out | real_0009–0011 | final metrics only; labels frozen by hash before any tracker run; never used for tuning, selection or training |

The split is by recording. Label repairs on train/validation must not consult held-out labels or results. Any algorithmic change based on held-out results invalidates the held-out evaluation.

## 10. Current status of label sets

| Set | Status under this protocol |
|---|---|
| real_0002–0008 `annotation_v1` (2026-09-20) | **Non-conforming.** Wrong centre definition (halo peak), −1.5 px downscale bias, no human review. Debugging only. Must be re-annotated before tuning or ML retraining. |
| real_0009–0011 Phase 2 frozen labels | **Partly conforming.** Right centre definition, native-resolution review, frozen by hash. Reviewed by AI, not human: §8 is pending the human review set. |

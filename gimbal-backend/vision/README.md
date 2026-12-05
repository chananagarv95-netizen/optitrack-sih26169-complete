# Vision — laser detector

`detector.py` (`LaserDetector.detect(bgr, prior=None, roi_radius=None)`) → best `Detection(x, y, confidence, area, saturated)` or `None`, plus every candidate with its rejection reason.

## Definition of the laser centre

**Saturated-core centroid.** This is the unweighted centroid of the connected region of clipped pixels forming the spot's core, in native pixel coordinates, with integer values at pixel centres. A core pixel is either:
- clipped in all three channels (`min(B,G,R) ≥ 230`), or
- clipped in the laser channel with the other two channels near white (`target ≥ 235 and min(others) ≥ 150`, the cyan-white centre of a green spot).

It is the same quantity as definition B of the Phase 2.5 ground-truth protocol (OptiTrack repo), and what the OptiTrack production detector measures (0.74 px median agreement in that audit).

Pixels clipped **only** in the laser colour are halo bloom and are **not** core. **The brightest-green region is not the centre:** on a clipped spot the green dominance G − max(R,B) is ~0 at the core and peaks on the halo ring about 2 core radii out. That mistake made the 2026-09-20 development labels 26–64 px wrong. Colour is used only as *evidence that a bright core is a laser* (halo support), never to place the centre.

For a motion streak, the core centroid is the mid-exposure position.

**Faint (unsaturated) spot:** if no acceptable clipped core exists, the fallback centre is the intensity-weighted centroid of the laser-colour blob above its local background. Such detections are flagged `saturated=False`, get lower confidence, and must be **peaked** (a spot has a maximum inside it; a painted green object is flat).

## Pipeline

1. **Optional ROI:** a square window of `roi_radius_px` around the tracker's predicted pixel. The pipeline falls back to the full frame on a miss.
2. **Core mask** (above), then 8-connected components (`cv2.connectedComponentsWithStats`), largest `max_candidates` first.
3. **Per candidate:**
   - area ≥ `min_core_area_px` and ≤ `max_core_area_fraction` of the frame;
   - **halo support:** the fraction of a ring around the core (width ∝ √area) whose colour dominance is ≥ `halo_min_dominance`;
   - **contrast:** core luma − median background luma;
   - **aspect** (streaks allowed up to `max_aspect`) and **fill**.
4. **Rejections**, each logged:
   - `too_large` (sky, lit wall);
   - `no_colour_halo` (white lamp, window, glint);
   - `low_contrast`, `aspect`, `fill`;
   - `flat` (faint path);
   - `satellite`: a small core inside the halo of a spot ≥ 4× its area. Speckle and bloom seen on real footage are suppressed this way.
5. **Score (0–1)** = 0.45·evidence + 0.25·contrast + 0.15·fill + 0.15·(saturated ? 1 : 0.3). Evidence is halo support for clipped spots and peakedness for faint ones. When a prior exists, the score is blended 80/20 with proximity to it, so a spot near the prediction wins ties. **Confidence = score**; the best candidate with score ≥ `min_confidence` is returned.
6. **Outlier rejection over time** (not in the detector): the tracker refuses detections that would require an impossible target speed (`tracker.max_target_rate_deg_s`), and requires `confirm_frames` consistent detections before (re)locking.

Colour: `detector.colour` = `green` (default) or `red`; all logic is channel-generic.

## Tests and measurements

- `tests/test_detector.py` (synthetic, known truth):
  - centroid = core centroid within 0.05 px, including at the image edge;
  - streak mid-point;
  - red laser;
  - faint spot;
  - lamp, green object and noise rejected;
  - glints ignored;
  - speckle satellites suppressed;
  - ROI.
- **Phone recordings (MEASURED, no ground truth):** see the report. Detection was spot-checked visually: the misses inspected in 20260920_065047 were frames where the laser was actually off.
- **Not established:** centroid accuracy on real footage. There are no trustworthy labels for these clips. The OptiTrack held-out labels were not used here.

## Other files

- `camera.py`: camera index / URL / file source; the live reader keeps only the newest frame; timestamps are arrival times.
- `overlay.py`: display annotation.

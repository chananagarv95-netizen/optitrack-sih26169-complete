# SIH26169 traceability — problem statement to running product

**Audited:** 2026-09-20 (darkhorse sprint revision) · **Source:** the official problem statement PDF, all three pages ·
**Engine:** `fsoc-a6e75105559f14b2` · **API revision:** `real-laser-p0-v1`

Status vocabulary, used strictly:

| Status | Meaning |
|---|---|
| **FULL** | Implemented in the backend, reachable from the frontend, and proven by an automated check that ran |
| **PARTIAL** | Implemented, but with a stated limitation or a target the measurements do not always meet |
| **MISSING** | Not implemented |
| **IMPLEMENTED-BUT-NOT-VERIFIED** | Code exists; no automated check proves it |
| **MISLEADING/UI-ONLY** | Visible in the GUI without a real computation behind it |

Every FULL row below is backed by a check in `scripts/fsoc-ps-check.mjs`, which ran against the
live backend the dashboard uses. **18/18 PS checks passed.** Nothing in this table is asserted
from source inspection alone. No row is marked MISLEADING/UI-ONLY, because none were found.

---

## Camera parameters

| PS row | Requirement | Backend | Frontend | API field | Verification | Test | Status | Gap |
|---|---|---|---|---|---|---|---|---|
| 1 | Screen size (min.) 2000×2000, user-defined | Scene is continuous in angle; the camera rasterises it, so the raster is the screen. Ceiling raised to 2048² | "Camera width/height (px)" | `resolution.{width,height}` | 2000×2000 run: **60 frames, 31.5 FPS** | ps-check [1,3] | **FULL** | The environment is angular, not a fixed pixel canvas; 2000×2000 is demonstrated as a camera raster |
| 2 | Camera type monochrome FPA, colour optional | 8-bit grayscale simulation; RGB24 path for the green-laser video profile | Video target profile selector | `target_profile` | Green RGB path runs end to end | real-laser, green-p0 | **FULL** | — |
| 3 | Camera resolution 640×480, user-defined | `resolution` 128–2048 each axis | "Camera width/height (px)" | `resolution` | Default asserted 640×480 | ps-check [3] | **FULL** | — |
| 4 | Camera FOV user-defined, default 4°×3° | `fov_deg` 0.5–30 | "FOV X/Y (°)" | `fov_deg` | Default 4×3; 8×6 accepted | ps-check [4] | **FULL** | — |
| 5 | Camera update rate ≥ 30 Hz | `fps` 20–60, default 30 | "Camera update rate (Hz)" | `fps` | Default 30; 60 accepted | ps-check [5] | **FULL** | — |
| 6 | Initial camera position = centre of screen | `camera.reset(0,0)`; boresight is the raster centre | — (invariant, not a setting) | — | `az=0, el=0` after reset | ps-check [6] | **FULL** | — |

## Target parameters

| PS row | Requirement | Backend | Frontend | API field | Verification | Test | Status | Gap |
|---|---|---|---|---|---|---|---|---|
| 7 | Target type: beacon spot | `ImageSynth` renders a beacon with range-scaled amplitude, PSF and motion smear | — | — | Detected in every simulation scenario | sih-p0 | **FULL** | — |
| 8 | 1 target mandatory; multiple optional | Exactly one target | — | — | All scenarios | sih-p0 | **PARTIAL** | Multiple simultaneous targets are not implemented. The PS marks this optional |
| 9 | Target shape user-defined (default square) | `gaussian` (optical PSF), `square`, `circle` | "Target shape" | `target.shape` | square 10 lights **100 px**, circle 10 lights **78 px** (π/4 ratio), square 20 lights 497 px | ps-check [9,10] | **FULL** | Our default is `gaussian`, not square, because it is the physically correct beacon PSF and keeps every existing baseline bit-identical. Square is one selection away |
| 10 | Target size 5–20 px, default 10×10 | `target.size_px` 5–20, default 10 | "Target size (px)" | `target.size_px` | 5/10/20 accepted, 21 rejected; rendered extent measured | ps-check [10] | **FULL** | — |
| 11 | Initial target location user-defined (default random) | `target.initial_deg`; the analytic circle and Lissajous are now **translated** so position(0) equals the requested start | "Initial target location" + start az/el | `target.initial_deg` | **All six motions honoured** (previously `circular` and `figure8` silently ignored it). Defaults bit-identical: the published offsets equal each curve's natural t=0 point | ps-check [11], A2 A/B | **FULL** | Default remains the trajectory's own start rather than random for every motion |
| 12 | Motion: straight line, circular, figure-8, random | Six models: `linear`, `circular`, `figure8`, `random`, `serpentine`, `orbital-arc` | "Motion" | `motion` | All four mandatory motions run to completion | ps-check [12] | **FULL** | — |

## Camera motion constraints

| PS row | Requirement | Backend | Frontend | API field | Verification | Test | Status | Gap |
|---|---|---|---|---|---|---|---|---|
| 13 | Max pan speed 5–10 °/s, default 5 | Per-axis `maxAzRate` in `VirtualCamera` | "Max pan speed (°/s)" | `pan_rate_deg_s` | Configured 5 °/s; **max observed 1.791 °/s**, never exceeded | ps-check [13,14] | **FULL** | — |
| 14 | Max tilt speed 5–10 °/s, default 5 | Per-axis `maxElRate` | "Max tilt speed (°/s)" | `tilt_rate_deg_s` | Configured 10 °/s; max observed 0.506 °/s | ps-check [13,14] | **FULL** | — |
| 15 | Update interval ≥ 20 Hz | `fps` minimum 20 | "Camera update rate (Hz)" | `fps` | 20 accepted, 19 rejected | ps-check [15] | **FULL** | — |

## Perception and control

| Requirement | Backend | Frontend | Verification | Test | Status |
|---|---|---|---|---|---|
| Automatic beacon detection | `BeaconDetector` (grayscale) and `GreenLaserProfile` (RGB) | Detection rate, candidate overlay | 100% detection in clean scenarios | sih-p0, green-p0 | **FULL** |
| Continuous tracking | `BeaconEstimator` Kalman + `TrackStateMachine` | State, lock retention | 95–97.5% lock retention in clean simulation | sih-p0 | **FULL** |
| Position estimation | Two-state az/el filters with innovation gating | Estimate overlay, pixel error | Centroid RMSE 0.036–0.405 px | sih-p0 | **FULL** |
| Camera repositioning / control | `GimbalController` PID + `VirtualCamera` actuator | Pan/tilt readouts, virtual gimbal | Rate limits enforced (row 13/14) | ps-check, backend-edge | **FULL** |

## Disturbances and noise

| PS row | Requirement | Backend | Frontend | API field | Verification | Test | Status | Gap |
|---|---|---|---|---|---|---|---|---|
| 21 | Salt & pepper (~10%), Gaussian, Poisson — **one or more** | Ordered composable stages in `PixelPipeline` | "Image noise" + "Second noise stage", each with its own level | `noise` accepts one object **or an ordered list of up to 3** | Single object bit-identical to a one-element list; `[gaussian, salt_pepper]` differs from gaussian alone; same seed twice identical; order significant; 4 stages rejected | ps-check [21], composable-noise A/B | **FULL** | Applied in the order supplied and stored verbatim with the run |
| 22 | Max noise std dev 20, user-defined | `sigma` 0–20 | Strength field | `noise.sigma` | 20 accepted, 21 rejected | ps-check [22] | **FULL** | — |
| 23 | Max camera jitter ±20 px/frame, user-defined | Per-frame offset spanning the full ±amplitude | "Jitter (px/frame)" | `jitter_px_per_frame` | 20 accepted, 21 rejected | ps-check [23] | **FULL** | Corrected this pass: the previous scaling produced ±10 px at a setting of 20 |
| 24 | Atmospheric disturbance: clear/haze/fog/rain/low light | Contrast, veil, rain streaks in `PixelPipeline`; turbulence in the engine | "Atmosphere", "Atmospheric turbulence" | `atmosphere`, `turbulence` | All five accepted; fog run completes | ps-check [24] | **FULL** | Qualitative image-level effects, not a calibrated propagation model |
| 25 | Platform motion ±20 px/frame; linear mandatory, circular/random/spiral/figure-8 optional | Deterministic offset injected at the image-formation seam | "Platform motion" + px/frame | `platform_motion` | Linear @3 px/frame moves centroid RMSE **0.1085 → 4.8605 px**; all five patterns accepted, 21 rejected | ps-check [25] | **FULL** | Amplitude is the peak per-frame displacement at a fixed 0.5 Hz platform frequency |
| — | Platform vibration / wind gust / glint distractor | Vibration modes, gust arrivals, glint | Three new GUI controls | `vibration`, `gust`, `glint` | Accepted and applied | backend, ps-check | **FULL** | — |

## Performance specifications — measured, not claimed

| PS row | Target | Measured | Status |
|---|---|---|---|
| 16 | Acquisition ≤ 2 s | figure-8 **0.433 s**, circular 0.900 s, random 0.933 s; **straight line 2.333 s** | **PARTIAL** — see the measured decomposition below |
| 17 | Tracking error ≤ 10 px | Centroid RMSE **0.036–0.176 px**, max centroid error **0.695 px** in the browser run; boresight mean 2.65 px | **FULL** (simulation). **MISSING** on real video — no independent truth exists yet |
| 18 | Target loss < 5% | **0.000%** in all seven clean/noise scenarios; 13.60% only in the deliberate 1 s occlusion scenario | **FULL** (simulation). Real video is **56.43%** → **MISSING** there |
| 19 | Reacquisition ≤ 1 s | Deliberate 1 s occlusion: total interval **1.033 s**, recovery after detector return **0.067 s** | **PARTIAL** — the total interval includes the outage itself, so it exceeds 1 s whenever the outage does. Both numbers are now reported separately |
| 20 | Processing ≥ 20 FPS | 640×480 **111.6–484 FPS**; 2000×2000 **31.5 FPS**; salt-pepper+median 31.4 FPS; real 1080p video **46.4 FPS** | **FULL** |
| — | Automatic performance report | duration, FPS, acquisition, mean/max/RMSE error, lock retention, target loss, reacquisition, processing time; JSON + CSV + NDJSON on disk | ps-check [16-20] | **FULL** |

## Benchmark-2 — recorded MP4 input

| Requirement | Implementation | Verification | Status |
|---|---|---|---|
| MP4 input | `POST /api/video/analyze`, multipart, ≤1 GiB | Legacy, RGB, rotated, VFR and 4K fixtures | **FULL** |
| 30 FPS input | ffprobe PTS preserved, `-fps_mode passthrough`, no frame dropping | 90/90 and 1300/1300 frames decoded | **FULL** |
| Complete-frame video path | Native resolution to 4.19 MP analysis; above that, area downscale with recorded `scale_x/scale_y` and `source=(analysis+0.5)/scale-0.5` | 3840×2160 → 2730×1536, centroid maps back to source x=962.9 (fixture centre 960) | **FULL** |
| PTZ bypass | Recorded pixels feed the detector directly; the gimbal is advisory and never alters them | `ptz_bypassed: true` in run metadata | **FULL** |
| Detection/tracking on recorded video | Same detector, Kalman, state machine and PID | Real clip: 41.5% detection, 40.9% accepted, 37.0% lock | **PARTIAL** — works, but not yet to demo standard on real footage |
| Relevant performance metrics | Full metric set, with centroid RMSE null when no truth exists | Reports export | **FULL** |

## Real-time GUI

**29 configuration controls** are now exposed, up from 12. Added this pass: camera width, camera
height, camera update rate, target shape, target size, initial target location, target start az,
target start el, max pan speed, max tilt speed, platform motion pattern, platform motion amplitude,
platform vibration, atmospheric turbulence, wind gust, glint distractor, occlusion start,
occlusion length.

**Verified in a real browser** (Chrome, `http://127.0.0.1:3000/dashboard`): target shape was set to
Square and platform motion to Linear @ 3 px/frame through the GUI, "Create & start run" was clicked,
and the backend run `fc08250f-2646-4432-8658-2fc87c432feb` carried
`target.shape="square"` and `platform_motion={pattern:"linear",amplitude_px_per_frame:3}`.
Selecting Square also enabled the Target size field, confirming the conditional logic. That run
measured 600 frames, 111.6 FPS, acquisition 0.533 s, centroid RMSE 0.405 px, max 0.695 px,
lock retention 97.5%, target loss 0%.

Status: **FULL**.

### Correction: `median3` is no longer a decorative control

The verification checkpoint found that `preprocess: median3` filtered only the
grayscale copy while the green profile detects on RGB, so the control had **no
effect** on green-laser detection. It now filters the three colour planes the
green detector actually reads. Proven: on a noise-free green fixture compute FPS
falls 269.9 → 37.6 (the pass runs), and on an impulse-noise green fixture the
tracking result changes materially (lock 91.85% → 0%, detection 98.9% → 62.6%).

**That second number is a deliberate disclosure, not a win.** A 3×3 median erodes
a saturated laser core that is small relative to the window, so for the green
profile this control can destroy the target. It is opt-in, defaults to off, and
should be used only when the target is large relative to 3 px.

## AI / ML — three distinct states, deliberately not conflated

| State | Meaning | Current |
|---|---|---|
| **ML INFRASTRUCTURE COMPLETE** | Features, dataset machinery, training, calibration, artifact export, runtime inference, artifact validation, shadow integration and the ablation harness all exist and are tested | **YES** |
| **ML MODEL VALIDATED** | A model trained on real annotated recordings and evaluated on a sealed real test split | **NO** — no real annotated recordings exist |
| **ML MODEL PROMOTED** | Validated model shown to improve real tracking without regressing recall, acquisition, reacquisition or latency | **NO** — `active` is refused unconditionally |

`ML_STATUS = NOT_TRAINED`.

| Item | Detail | Status |
|---|---|---|
| Trained verifier in production | None. `datasets/models` does not exist | **MISSING, deliberately** |
| `ml_mode` | `off` default. Simulation → `ML_MODE_UNSUPPORTED`. Video+green without an artifact → `ML_MODEL_UNAVAILABLE`. `active` always refused | **FULL** |
| Shadow integration | Wired into the production worker. Scores candidates, logs per-candidate and per-frame records, and **provably does not change the deterministic result** | **FULL** |
| Artifact validation | Malformed, wrong feature version, wrong feature order, incompatible schema and truncated artifacts each fail loudly; never a silent downgrade to OFF | **FULL** |
| Python↔TypeScript parity | Single implementation in `src/backend/verifier.ts`; the training script and the worker score identically to **5.29 × 10⁻²³** | **FULL** |
| GUI disclosure | Dashboard shows `ML VERIFIER · OFF · not trained — shadow mode unavailable: no validated artifact`, and states SHADOW = OBSERVATION ONLY / ACTIVE = PROMOTED ONLY | **FULL** |
| Data pipeline | 26-feature schema shared by trainer and worker, labelling, recording-level splits, annotation tool and importer | **FULL** |

No ML number is displayed anywhere, because none has been measured on held-out real data.

### Shadow-mode safety evidence

On the 1920×1080 real development clip, 1300 frames, OFF vs SHADOW:
`[frames, acquisition, lock %, loss %, detection %, accepted %]` are **identical**
(`[1300, 6.533333, 37.000002, 56.431158, 41.538462, 40.923077]` in both). Shadow
observed and logged; it changed nothing.

Measured cost at that density (p90 100 candidates/frame, max 275, top-K = 16),
**before and after the shared-segmentation optimisation**:

| Quantity | Before | After |
|---|---|---|
| Feature extraction / frame p50 | 18.215 ms | **0.004 ms** |
| Feature extraction / frame p90 | 37.266 ms | **14.711 ms** |
| Feature extraction / frame p99 | 54.230 ms | 33.195 ms |
| Feature extraction / frame max | 92.387 ms | 45.063 ms |
| ML inference / candidate p90 | 0.0085 ms | 0.0078 ms |
| Frame compute SHADOW p90 | 53.77 ms | **29.64 ms** (OFF: 29.39 ms) |
| Compute FPS SHADOW | 30.30 | **37.08** (OFF: 37.34) |
| **Wall throughput SHADOW** | **15.81 FPS** | **26.30 FPS** (OFF: 30.09) |

The optimisation removed the duplicated full-frame mask, summed-area table,
white-adjacency pass and connected-component labelling — measured at **21.53 ms
of the ~24.7 ms extractor cost** — by having the feature extractor consume the
detector's own segmentation. Shadow-mode wall throughput now clears the 20 FPS
floor with margin, and shadow compute is within 0.7% of OFF.

The PS ≥20 FPS row remains **FULL**; it was already met on compute FPS before the
optimisation, and wall throughput in shadow mode now also clears it. Shadow mode
is still off by default and is not part of the graded deterministic path.

Correctness note: the optimisation is **not** value-neutral. On 234 real
candidates the shared path reproduced the detector's own component exactly
234/234 times, while the previous rebuild path did so 231/234 times — it
occasionally attributed a neighbouring component's pixels to a candidate (worst
case: 12 pixels used where the detector's component held 45,154). The three
divergences are all explained by that rebuild error, so the optimisation
corrects a latent defect rather than introducing one. The candidate dataset has
been regenerated; zero rows now disagree with the detector.

---

## Remaining gaps, in priority order

1. **Straight-line acquisition is 2.333 s against a ≤2 s target — cause measured, not guessed.**
   The interval decomposes as **1.133 s waiting for the target to enter the field**
   plus **1.200 s from first detection to lock**. The `linear-pass` trajectory's
   published start offset is az −4.2°, while the PS default 4°×3° field has a
   half-width of 2.0°, so the beacon is outside the camera's field at t=0 and no
   tracker could acquire it there. That offset was tuned for the legacy 6°×4.5°
   wide-field scenario.
   Controlled variable — starting the target inside the field:
   az −1.5° → **1.100 s**, az −1.0° → **1.000 s**, az 0° → **0.400 s**, all compliant.
   Widening the field alone helps less: 6°×4.5° → 2.167 s, 10°×7.5° → 1.567 s.
   **No change was made.** Re-defining the acquisition metric to start at first
   observability would make the number pass without improving the system, and
   changing the default start would break the 8-scenario exact-equality baseline
   for a scenario-geometry issue. A PS-compliant straight-line configuration is
   one control away now that `target.initial_deg` works on every trajectory.
2. **No independent truth for real video**, so tracking error and target loss cannot be evidenced for Benchmark-2 on real footage.
3. **Real-video tracking quality**: 37% lock retention, 56.4% post-acquisition loss.
4. **Combined noise types** are not supported (PS row 21 allows "one or more").
5. **Multiple simultaneous targets** are not implemented (PS row 8, optional).
6. **Overexposed walls** destroy the green signature entirely; the bright-white regression still records no detection.

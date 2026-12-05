# Phase 4B literature strand: tracking, latency, TBD, temporal inference, calibration

**Strand topics:** D (predictive control), E (latency-aware PAT), F (track-before-detect), G (weak beacon detection), H (temporal inference and track management), P (camera/servo calibration), Q (closed-loop vision PAT experiments), and the Phase 5 candidates.
**Date:** 2026-10-02.
**Type:** research and documentation only. Nothing in `src/`, `scripts/`, `configs/`, `public/`, `hardware-tests/`, CAD or firmware was changed.

**Scratch work.** Two scratch analyses were run outside the project, in the session scratchpad:
- a re-analysis of the existing eval-02 per-frame records;
- a background-registration probe on two short re-renders of eval-02 scenarios.

They are labelled MEASURED (scratch) below. They are not project results and were not promoted.

**Labels:** MEASURED, SIMULATED, CALCULATED / DERIVED, THEORETICAL, SOURCE-REPORTED, as in `BRIEF.md` §5.

**Verification marks:**

| Mark | Meaning |
|---|---|
| **[V-full]** | full text, or the relevant section, read |
| **[V-abs]** | abstract or publisher page read |
| **[V-bib]** | bibliographic record confirmed (Crossref), content not read |
| **UNVERIFIED** | not confirmed |

Every DOI below was copied from a Crossref record returned by `api.crossref.org` in this session, or from the paper's own first page.

**Notation used throughout (mine):**

| Symbol | Meaning |
|---|---|
| θ | bearing (deg) or image position (px) |
| ω | rate |
| τ | loop latency |
| z_k | measurement at frame k |
| P⁻ | prior state covariance |
| R | measurement-noise variance |
| S = HP⁻Hᵀ + R | innovation covariance |
| ν | innovation |
| P_D | per-frame detection probability |
| κ | clutter (false-alarm) density |
| q | existence probability |
| J | per-axis jitter amplitude (uniform ±J) |

---

## (a) Method and depth

**Databases and tools used:**
- **Crossref** (`api.crossref.org/works?query.bibliographic=`): 63 bibliographic queries in 5 batches, top-3 matches inspected for each. Then 63 DOI-level lookups (`/works/{doi}`) re-checked volume, issue, pages and year for every DOI cited.
- **OpenAlex** (abstract inverted index): 56 abstract lookups.
- **Semantic Scholar** graph API: 26 lookups. It returned abstracts for only 4, so OpenAlex was used for the rest.
- **WebSearch:** 15 queries, listed in §(a).2.
- **WebFetch / curl + `pdftotext`** for open-access full texts: arXiv, Nature OA, PMC, IOP/arXiv, Stanford, DLR elib, SciTePress.

**Full texts read in this pass ([V-full]):**
1. Li 2025 (Sci. Rep., Nature OA PDF);
2. Paillet et al. 2014 (VISAPP, SciTePress PDF);
3. Deng et al. 2024 (Sensors, PMC HTML);
4. Rüddenklau et al. 2026 (JGCD, DLR elib accepted PDF);
5. Davis & Chen 2003 (ICCV, Stanford PDF);
6. Shao et al. 2014 (ApJ, arXiv PDF);
7. Zetterqvist et al. 2026 (arXiv, background section only);
8. Carrasco-Casado et al. 2011 (ICSOS, arXiv PDF; ATP section).

**How full texts were read.** Two routes were used:
- PDFs were converted with `pdftotext` and the relevant sections were read directly.
- HTML pages went through WebFetch's summariser with targeted questions. Any number that carries an argument was re-asked or cross-checked (Deng et al. 2024, two passes).

**Read failures:**
- MDPI (Tang et al. 2017) and MIT DSpace (Nguyen et al. 2015) refused automated download (HTTP 403/405). They stay [V-abs].
- Wald 1945 is a scanned PDF with no text layer. It stays [V-bib].
- The Ristic et al. 2013 RMIT repository record is metadata-only. It stays [V-abs].

**Counts (this strand):**

| Stage | Count |
|---|---|
| Titles/records screened (Crossref top-3 × 63, WebSearch ≈ 9 × 15) | ≈ 330 |
| Abstracts read | ≈ 50 |
| Full texts or relevant sections read | 8 |
| Entries in §(b) | 51 headed entries (a few bundle two or three papers), about 60 papers in all |

### (a).1 Re-verification of references already in `docs/PHYSICS_INFORMED_FSOC_RESEARCH.md`

| Ref there | Status now | Change |
|---|---|---|
| [20] Corke & Good 1996 | DOI 10.1109/70.538973 confirmed; abstract read via OpenAlex | V-bib → **V-abs** |
| [21] Smith 1957 | still not confirmed online (Crossref returns no record) | stays **UNVERIFIED**; carries no argument here |
| [22] Normey-Rico et al. 2022 | not re-read; V-full in the earlier pass | — |
| [23] Bar-Shalom, Li, Kirubarajan 2001 | book; not re-read | stays V-bib |
| [25] Soysal & Efe 2010 | not re-read; V-full in the earlier pass | — |
| [26] S. Li 2025 | **full text read** (findings below differ from the abstract) | V-abs → **V-full** |
| [27] Barniv 1985 | abstract read | V-bib → **V-abs** |
| [28] Tonissen & Evans 1996 | abstract read | V-bib → **V-abs** |
| [29] Salmond & Birch 2001 | abstract read | V-bib → **V-abs** |
| [30] Davey, Rutten, Cheung 2008 | Crossref gives issue year 2007, article 428036 | stays **V-abs** |
| [31] Reed, Gagliardi, Stotts 1988 | abstract read | V-bib → **V-abs** |
| [32] Rutten, Gordon, Maskell 2005 | abstract read | V-bib → **V-abs** |
| [46] Rüddenklau et al. 2026 | **accepted manuscript read** (DLR elib) | V-bib → **V-full** |

### (a).2 WebSearch queries run (15)

1. visual servoing time delay compensation Kalman predictor camera latency pan-tilt tracking
2. CCD camera tracking loop time delay compensation fast steering mirror predictor optical communication
3. camera-based beacon tracking free-space optical communication gimbal experiment coarse pointing image sensor
4. jitter compensation image registration small target tracking platform motion compensation IRST
5. Blackman MHT 2004 track score SPRT confirmation
6. arxiv Bernoulli filter single target existence probability update detection probability clutter TBD image
7. M-of-N track confirmation logic false track probability track initiation sliding window
8. Bar-Shalom Daum Huang PDAF 2009 validation gate
9. synthetic tracking shift-and-add faint moving NEAs Shao 2014
10. modulated beacon identification camera frame differencing lock-in detection distractor rejection
11. UAV FSO camera beacon tracking gimbal experimental demonstration 2023 2024
12. backlash compensation hobby servo / gear play identification with camera
13. track segment association / track continuity after occlusion
14. pan-tilt camera self-calibration from tracked features
15. backlash inverse compensation identification gear backlash survey open access

### (a).3 Searches NOT run (stated so the depth is not overstated)

- No IEEE Xplore, Scopus, Web of Science or Google Scholar full-database searches. They need institutional login, which the rules forbid. Coverage of IEEE-only content is therefore through Crossref records and OpenAlex abstracts.
- No patent search. Patents surfaced incidentally in WebSearch results (USPTO hits on beacon identification and jitter correction) were **not** read and are not cited.
- No Chinese-language literature (CNKI). The Chinese CCD/FSM tracking-loop community (Tang, Deng, Mao, Ren et al., Institute of Optics and Electronics, CAS) is represented only by its English Sensors and Optical Engineering papers.
- No search of SPIE Free-Space Laser Communications proceedings beyond Crossref records. TBIRD and NODE are V-abs only.
- No systematic search of event-camera tracking (excluded as already judged "not novel" in `BRIEF.md` §4).
- Learned detectors (YOLO etc.) were not surveyed beyond Li 2025. They are excluded as prior art.
- Radar track-management textbooks were not read; they are cited only as V-bib:
  - Blackman & Popoli 1999;
  - Bar-Shalom, Willett & Tian 2011;
  - Bar-Shalom & Fortmann 1988.

---

## (0) Re-analyses of OptiTrack's own measured failures, done in this strand

These change what the literature has to solve, so they come first.

### 0.1 The PS-max "false-lock frames" are coasted frames, not wrong-object locks (MEASURED, re-analysis of existing eval-02 records)

**Method:**
- Joined every `records[]` entry of the eval-02 CGT JSONs (`benchmarks/gt-ps-v1/results/eval-02/<video>/*.cgt.json`) with the renderer truth (`out-eval02/<video>.truth.json`).
- Applied the scorer's own definition (`score.mjs`): locked, visible, and reported position more than 20 px from truth.
- Classified each false-lock frame by the estimator decision on that frame.

| Video | Path | False-lock frames | of which coasted (`NO_DETECTION`) | Coasted locked frames | Share of coasted locked frames > 20 px | Max error of an *accepted* locked measurement |
|---|---|---|---|---|---|---|
| linear_psmax | gate (default) | 10 | 10 | 13 | 77 % | 0.38 px |
| linear_psmax | full-frame | 20 | 20 | 24 | 83 % | 0.68 px |
| circular_psmax | gate | 11 | 11 | 15 | 73 % | 0.83 px |
| circular_psmax | full-frame | 14 | 14 | 22 | 64 % | 0.46 px |
| figure8_psmax | gate | 10 | 10 | 11 | 91 % | 0.38 px |
| figure8_psmax | full-frame | 17 | 17 | 21 | 81 % | 0.42 px |
| random_psmax | gate | 12 | 12 | 12 | 100 % | 1.15 px |
| random_psmax | full-frame | 17 | 17 | 17 | 100 % | 1.04 px |

**Reading:**
- **Every** false-lock frame on PS-max is a frame where the tracker is in TRACKING inside its 2-frame miss tolerance and reports the *prediction*.
- **No** accepted measurement was more than 1.15 px from truth. No wrong object was ever accepted.
- The full-frame coast search raised false-lock frames only because it keeps far more frames in TRACKING (for example figure8_psmax loss 70.7 % → 8.4 %). Each extra coasted frame then carries the jitter floor.

**Why coasted frames miss (DERIVED).** Under independent uniform ±J jitter, a one-frame-ahead CV prediction misses by roughly the *difference* of two to three jitter samples. That is about 2× the jitter σ, so 64–100 % of coasted frames exceed 20 px at J = 20 px.

**Consequence for the literature search:**
- M-of-N or SPRT confirmation (topic H) solves *wrong-object* acquisition. That is **not the measured failure**.
- The measured failure is that *coasting under unpredictable per-frame jitter is reported as locked*.
- The remedies are therefore of a different kind. They are mapped in §(d).1:
  - (i) observe the jitter;
  - (ii) report coasted frames with their uncertainty, or not as locked;
  - (iii) raise P_D so that fewer frames coast.

### 0.2 The figure-8 reacquisition failure is the coast-limit timer (MEASURED, re-analysis)

**State timeline** on `figure8_clean` and `figure8_noise`, gated CGT path:

| Time | Event |
|---|---|
| 5.000 s | occlusion starts |
| 5.067 s | DEGRADED |
| 6.000 s | target reappears |
| 7.600 s | reset to SCANNING |
| 7.633 s | ACQUIRING |
| 7.867 s | TRACKING |

**Arithmetic:** 2.6 s (`TRACK.maxCoast`) − 1.0 s (occlusion) + 8/30 s (`lockDwellS`) = **1.867 s**. That is exactly the measured "max reacq 1.867 s".

**Coast error, CV prediction vs truth (MEASURED):**

| Time | Error |
|---|---|
| 6.0 s (reappearance) | 194 px |
| 6.5 s | 376 px |
| 7.0 s | 559 px |
| 7.5 s | 696 px |

The ROI half-width is at most `TRACK.gateMax` = 70 px (+ `DETECTOR.roiMargin`) on the 2000 px raster. So for 1.6 s the target is visible but outside the only window the detector looks at.

The second occlusion (13.0 s, 0.7 s, on a nearly straight part of the figure-8) reacquires in 0.067 s.

**Ideal-state extrapolation over the 1-s occlusion** (DERIVED from the noise-free truth centroids; fitted to the 10 frames before the occlusion):

| Motion model | Error at reappearance |
|---|---|
| constant velocity (CV) | 189 px |
| constant acceleration (CA) | 26 px |
| coordinated turn (CT) | 180 px |

The occlusion falls where the lobe reverses: speed 189 px/s, acceleration 401 px/s², apparent turn rate −111 °/s.

**Adversarial note.** The usual "curved motion" fix, an IMM with coordinated-turn models (Paillet et al. 2014 use exactly that), **would not fix this case**. The motion is a deceleration and reversal, not a constant-speed turn. Only an acceleration-carrying model, or a search that does not depend on the motion model, reaches the target.

### 0.3 The detector ROI ignores the learned measurement noise (code reading, SOURCE-REPORTED)

In `src/lib/fsoc-scout/video-tracker.ts` (`process()`), the gate radius is computed as follows:

  r = clamp( max(√P⁻_az, √P⁻_el) / IFOV · 3.2 + 10 px , 14 px, 70 px )

**What the formula uses:** only the *state* prior σ. It does **not** use the innovation σ √(P⁻ + R̂).

**Why it matters:**
- CGT's covariance-matching R̂ (`estimator.ts`, `rHatAz/El`, cap `rMaxSigmaPx` = 16 px) is used in the NIS gate inside the estimator.
- It never widens the pixel window the detector searches.
- Under PS-max the per-axis jitter σ is J/√3 = 11.5 px, and per-frame innovations reach about 2J ≈ 40 px per axis.
- So the ROI, not the statistics, discards the beacon.

**What the textbook says.** The validation region is ν ᵀ S⁻¹ ν ≤ γ with S = HP⁻Hᵀ + R (Bar-Shalom & Tse 1975; Bar-Shalom, Daum & Huang 2009; entries H-6, H-7). By that textbook definition, OptiTrack's ROI is a state-covariance gate, not an innovation gate.

This is a candidate *bug-class* finding. It needs its own pre-registered A/B, not a literature claim.

### 0.4 In gt-ps-v1, camera jitter is observable from the frame along one axis only (MEASURED scratch probe + THEORETICAL bound)

**The renderer's design.** `render.py` adds a static low-frequency background shading "so camera motion is visible in the frame". Image registration (ego-motion estimation) is the standard EO/IRST remedy for jitter (entries G-5, G-6). So the question is whether the PS-max offset can be measured from the video itself.

**THEORETICAL (CRB).** The Cramér–Rao bound for a global translation estimated from the shading was computed in the Robinson & Milanfar 2004 form: cov(d) ≥ 2σ²(Σ∇S∇Sᵀ)⁻¹. It was evaluated on the central 1200×1200 px, with Gaussian (20 DN) + Poisson variance, the salt-and-pepper loss, and no H.264.

| Video | Best-axis σ | Worst-axis σ |
|---|---|---|
| figure8_psmax | 1.48 px (along 34°) | 47.6 px (along 124°) |
| random_psmax | 0.83 px | 161 px |

**Why one axis is unobservable.** The renderer draws two plane waves with spatial frequencies uniform in [0.5, 2] cycles per frame on *both* axes. Both wave vectors therefore lie in the same quadrant: 33°/37° for figure8, 37°/38° for random. The shading is close to one-dimensional, and shifts along the wave crests are unobservable (the aperture problem).

**MEASURED (scratch probe).**
- *Re-render:* 4-s copies of `figure8_psmax` and `random_psmax` were re-rendered with the unchanged `render.py` and seeds (120 frames each).
- *Registration estimator:* robust 8-px block means, Gaussian-smoothed; a 1-D search along the axis estimated from the reference frame's own gradient tensor (no truth used); then Gauss–Newton.
- *Truth:* the renderer's `offsets_px`.

Error along the observable axis, against a jitter-along-axis RMS of 11.9 / 10.8 px:

| Video | RMS | p95 | max |
|---|---|---|---|
| figure8 | 4.10 px | 8.4 px | 9.6 px |
| random | 1.24 px | 2.4 px | 3.6 px |

The cross axis was not estimable, as the bound predicts.

**Consequence:**
- "Stabilise the video, then track" (prior art) can remove at most about half the jitter variance on GT-1.
- The full-frame-coast false-lock problem would therefore be reduced, not removed.
- On a real camera with textured background, or with an IMU (Rüddenklau et al. 2026, entry D-5), registration is normally well-conditioned in 2-D.
- **Caution:** tuning a tracker to a renderer artefact is benchmark-specific. It must be declared as such if it is ever used.

---
### 0.5 Why coasted frames miss by so much: the filter follows the jitter (MEASURED re-analysis + SIMULATED check)

**Decisions logged while TRACKING (eval-02 CGT records):**

| Video | `ACCEPT_MANEUVER` share of TRACKING frames |
|---|---|
| PS-max (all four videos, both paths) | 6–45 % (figure8_psmax gated: 45 %) |
| `figure8_noise` (noise only, no jitter) | 0 % |

So CGT reads the ±20 px/frame jitter, and the platform's 40 px/frame velocity reversals, as manoeuvres. Each time, it inflates P⁻ by fading memory (`estimator.ts`, λ = d²/nisAccept). That makes the filter high-gain: it follows each jittered measurement.

**Monte Carlo check** (SIMULATED, this strand, 2×10⁵ frames, uniform ±20 px per axis, static scene). Probability that a one-frame-ahead coast misses by more than 20 px:

| Filter | P(miss > 20 px) | Radial RMS |
|---|---|---|
| high-gain CV (α = β = 1) | 0.82 | 39.9 px |
| steady-state CV Kalman with R = J²/3 | 0.26 | 16.8 px |
| ideal smoothing (scene known) | 0.22 | 16.3 px |

The *ideal-smoothing* value is the DERIVED floor: 1 − π/4 for a uniform square against a 20 px circle.

The measured 64–100 % sits at the high-gain end.

**Reading:**
- Most of the PS-max false-lock excess over the floor comes from *filter gain*, not from the absence of a mechanism.
- The textbook treatment has two parts, both prior art:
  - jitter is white measurement noise with known variance J²/3 (CGT already holds `jitterBoundPx` = 20);
  - the platform's reversals are a manoeuvre for an IMM, not for fading memory.
- The floor (about 22 % of coasted frames) is irreducible unless the jitter is observed (§0.4).

---

## (b) Per-paper entries

Each entry gives: what it is, the physical problem, the algorithm or equations in OptiTrack notation, assumptions, evidence type, what OptiTrack can reuse, and what does not transfer. Unless an entry says otherwise, **every technique below is prior art.**

### D. Beam tracking and predictive control (lead, feed-forward, Kalman prediction, Smith predictor, MPC): all prior art

**D-1. P. I. Corke, M. C. Good, "Dynamic effects in visual closed-loop systems," *IEEE Trans. Robot. Autom.* 12(5):671–683, 1996. doi:10.1109/70.538973. [V-abs]**
- **Problem:** in camera-in-the-loop servoing, the vision sensor's sampling and latency, and the axis dynamics, limit performance more than the kinematics do.
- **Algorithm:** two layers.
  - Inner axis velocity loop.
  - Outer visual loop with target-velocity feed-forward: u = ω̂_target + C(z)·e_image, where ω̂_target is the estimated target rate.
- **Assumptions:** an axis velocity loop that is fast relative to the vision rate; a usable target-rate estimate.
- **Evidence:** simulation and experiment (SOURCE-REPORTED, abstract).
- **Reuse:** the architecture OptiTrack already has. The simulation controller is PID + 0.96 rate feed-forward (`controller.ts`).
- **Not transferable:** hobby servos have no accessible velocity loop. The cardboard firmware is a position servo whose reply blocks until the sweep ends (65–190 ms). So the inner-velocity-loop premise fails on the rig.

**D-2. C. Brown, "Gaze controls with interactions and decays," *IEEE Trans. Syst. Man Cybern.* 20(2):518–527, 1990. doi:10.1109/21.52563. [V-abs]** (Crossref title reads "decays".)
- **Problem:** several delayed, saturated gaze behaviours (saccade, pursuit, vergence, VOR) must cooperate.
- **Algorithm:** a shared predictor of the future state. Each behaviour knows the maximum delay of the others. The abstract identifies the result as a form of Smith predictor.
- **Assumptions:** known maximum delays; a linear(ised) plant.
- **Evidence:** simulation only.
- **Reuse:** the historical anchor for "predict to command time" in active vision. OptiTrack's `aim = estimate + rate·lead` is a first-order version.
- **Not transferable:** nothing specific. Priority evidence only.

**D-3. K. Deng, J. Tan, P. Chen, S. Zhang, K. Wang, Y. Luo, S. Haxha, "A Smith predictor modified with a pseudo feedforward control for the charge-coupled device-based optoelectronic tracking system," *Sensors* 24(17):5546, 2024. doi:10.3390/s24175546. [V-full, PMC HTML via summariser, two passes]**
- **Problem:** in an image-sensor tracking loop, the frame delay limits bandwidth.
- **Algorithm:**
  - The Smith model is the *velocity-closed-loop* plant, not the open-loop plant.
  - It is augmented with a first-order low-pass pseudo-feed-forward branch.
  - The paper derives a stability condition linking the feedback gain, the filter time constant and the delay uncertainty Δτ: k + 1/T ≤ 1/Δτ (SOURCE-REPORTED as summarised; not re-derived here).
- **Assumptions:** bounded delay uncertainty (50 % tested); target energy at 0.2–2 Hz; a fast gyro velocity loop (5 kHz).
- **Evidence:** EXPERIMENTAL, dual-FSM bench. A "PSD" replaces the CCD (the paper's expansion, as summarised, is "phase-sensitive demodulator"). It runs at 50 Hz with about one frame of added delay. At 1 Hz, residual error is 283″ against 365″ for the classical Smith predictor (22.5 %).
- **Reuse:** a template for the latency arm once τ is measured.
- **Not transferable:**
  - It needs an inertial rate loop.
  - The delay is about 20 ms, against OptiTrack's ≥ 100 ms.
  - The plant is an FSM, not a backlashed servo.

**D-4. T. Tang, C. Deng, T. Yang, D. Zhong, G. Ren, Y. Huang, "Error-based observer of a charge couple device tracking loop for fast steering mirror," *Sensors* 17(3):479, 2017. doi:10.3390/s17030479. [V-abs]** (MDPI full text refused automated download.)
- **Problem:** the low sample rate and delay of a CCD limit tracking-loop bandwidth.
- **Algorithm:** a high-gain observer built from the measured LOS error plus the controller output. It is fed forward into the closed loop to raise low-frequency gain. Stability is argued from gain and phase margins.
- **Evidence:** simulation ("two simulations of CCD experiments", abstract).
- **Reuse:** conceptual only. It is the observer cousin of the Smith predictor.
- **Not transferable:** no claim survives without the full text.

**D-5. R. Rüddenklau, S. Barone, E. Garbagnati, S. Spier, G. Schitter, "Feed-forward compensation of body-pointing uncertainties for laser communication terminals," *J. Guid. Control Dyn.* 49(6):1810–1819, 2026. doi:10.2514/1.G009261. [V-full, DLR elib accepted manuscript]**
- **Problem:** during acquisition, host-platform body-pointing drift and jitter move the beacon out of the tracking sensor's field.
- **Algorithm:**
  - 1 Hz ADCS quaternions are propagated at 200 Hz with the terminal's own MEMS gyro: q̇ = ½ Ξ(q) ω_gyro.
  - The gyro bias is estimated online as b = ω_ADCS − mean(ω_gyro) between ADCS updates.
  - The propagated attitude feeds forward into the FSM.
- **Assumptions:** a calibrated gyro-to-FSM frame (least-squares calibration); angular acceleration above about 0.04 °/s². Below that, gyro noise makes linear extrapolation better (SOURCE-REPORTED).
- **Evidence:** simulation plus EXPERIMENTAL hardware-in-the-loop (hexapod, CubeISL).
  - Dynamic case: mean error 0.36° against 0.73° for linear extrapolation.
  - Hardware run: the spot stayed in the QPD field 63.3 % of the time; a search pattern is still needed on top.
- **Reuse:** the cleanest published answer to "observe the jitter rather than predict it" (§0.4). The phone in the rig has an IMU.
- **Not transferable:** the scale (0.01–0.7°); a space terminal; an FSM rather than a gimbal. Gyro data on the phone path is unmeasured.

**D-6. J. M. Hilkert, "Inertially stabilized platform technology: concepts and principles," *IEEE Control Syst. Mag.* 28(1):26–46, 2008. doi:10.1109/MCS.2007.910256. [V-abs]**
- **Problem:** stabilising the line of sight of a sensor on a moving base.
- **Algorithm:** a rate-gyro inner loop, an image or track outer loop, and base-motion feed-forward (standard ISP architecture).
- **Evidence:** tutorial and review.
- **Reuse:** the vocabulary for platform-motion rejection on the 3D gimbal.
- **Not transferable:** it presumes a gyro on the stabilised member. OptiTrack's video benchmark has none.

**MPC note.** No MPC-for-gimbal paper was read in this strand. MPC is listed as prior art by `BRIEF.md` §4 and is not proposed here.

### E. Latency-aware PAT and visual servoing with delay

**E-1. P. M. Sharkey, D. W. Murray, "Delays versus performance of visually guided systems," *IEE Proc. Control Theory Appl.* 143(5):436–447, 1996. doi:10.1049/ip-cta:19960542. [V-abs]**
- **Problem:** active robot heads have delays in both the feed-forward and feedback paths.
- **Finding:** unknown and/or *variable* delays degrade performance substantially, and the architecture can be chosen to tolerate them (SOURCE-REPORTED, abstract).
- **Reuse:** directly relevant. OptiTrack's frame age varies (115–138 ms p50 across sessions), and firmware blocking varies with move size (65–190 ms). A single lead constant may be wrong.
- **Not transferable:** no numbers without the full text.

**E-2. P. Paillet, R. Audigier, F. Lerasle, Q.-C. Pham, "Perception-prediction-control architecture for IP pan-tilt-zoom camera through interacting multiple models," *Proc. VISAPP* 2014, pp. 314–324. doi:10.5220/0004674103140324. [V-full]** Companion: "IMM-based tracking and latency control with off-the-shelf IP PTZ camera," LNCS 2013, doi:10.1007/978-3-319-02895-8_51 [V-bib].
- **Problem:** an off-the-shelf PTZ camera (AXIS 233D) has a command latency τ₃ of about 300 ms, independent of amplitude, and a total motion delay of 400–550 ms for a 20° move (SOURCE-REPORTED, measured by the authors). A walking person who turns is lost.
- **Algorithm:**
  - An IMM Kalman filter with five models: CV plus four nearly-constant-turn models (quarter and half turns per 200 ms).
  - Markov transitions π_ii = 0.5, π_ij = 0.125 (i ≠ j).
  - The target is predicted to command time + motion time with the *most probable* model, not the mixed mean.
  - Zoom is driven by the model probabilities.
- **Assumptions:** human-like motion; known delay structure.
- **Evidence:** EXPERIMENTAL, real camera, 45 sequences, manual ground truth.
  - Quarter-turn scenario: precision 59 → 77 %; failures 2/5 → 0/5.
  - Half-turn scenario: precision 58 → 87 %; failures 4/5 → 0/5.
- **Reuse:** the closest published analogue to OptiTrack's rig. It is a black-box latent PTZ, and the paper shows that manoeuvre-aware prediction to command time is established practice. It is the anticipating reference for any "latency-aware coast" claim.
- **Not transferable:**
  - The CT model set fails on the figure-8 lobe reversal (§0.2).
  - The scenes are people, not point beacons.
  - The camera's internal position feedback is unreliable while moving, so position servoing was used. The same caution applies to the hobby servo's commanded angle.

**E-3. M. Di Luca, "New method to measure end-to-end delay of virtual reality," *Presence* 19(6):569–584, 2010. doi:10.1162/pres_a_00023. [V-abs]**
- **Problem:** measuring the end-to-end delay of a tracked display system.
- **Method:** two photosensors on two luminance gradients, one physical and one rendered. The delay is the lag between the two photosensor signals during oscillatory motion. The delay was found to *vary with oscillation frequency* (SOURCE-REPORTED).
- **Reuse:** prior art for OptiTrack's planned T4 (screen counter → capture → host) and T3 (photon → motion) tests. It is a reason to report latency as a function of motion frequency, not as a single number.
- **Not transferable:** VR rendering in place of servo motion.

**E-4. Visual-servo tutorials: S. Hutchinson, G. D. Hager, P. I. Corke, "A tutorial on visual servo control," *IEEE TRA* 12(5):651–670, 1996, doi:10.1109/70.538972 [V-abs]; F. Chaumette, S. Hutchinson, "Visual servo control. I. Basic approaches," *IEEE RAM* 13(4):82–90, 2006, doi:10.1109/MRA.2006.250573 [V-abs].**
- **Content:** the image-based (IBVS) vs position-based (PBVS) taxonomy. OptiTrack's video lock is image-based.
- **Reuse:** vocabulary only.
- **Not transferable:** they treat manipulators. Latency is secondary in the tutorials (D-1 and E-1 cover it).

### F. Track-before-detect: prior art, and not OptiTrack's binding problem at PS SNR

**F-1. Y. Barniv, "Dynamic programming solution for detecting dim moving targets," *IEEE TAES* AES-21(1):144–156, 1985. doi:10.1109/TAES.1985.310548. [V-abs]** Part II, Y. Barniv, O. Kella, *IEEE TAES* AES-23(6):776–788, 1987, doi:10.1109/TAES.1987.310914 [V-abs].
- **Problem:** a staring sensor; dim targets crossing the field.
- **Algorithm:** a Viterbi-style score recursion, L_k(x) = max over x′ ∈ N(x) of L_{k−1}(x′), plus ℓ(z_k(x)), over admissible transitions N(·). Declare a target when max_x L_K(x) exceeds a threshold.
- **Evidence:** analytic and simulation. Part II reports that SNR performance is at least an order of magnitude better than assembling thresholded frames (SOURCE-REPORTED, abstract).
- **Reuse:** the canonical pixel-level TBD.
- **Not transferable:** OptiTrack's PS beacon is bright. Peak 230 DN on a 40 DN background with σ ≈ 21 DN gives about 9σ per pixel (CALCULATED). TBD buys nothing on PS frames where the beacon is visible.

**F-2. S. M. Tonissen, R. J. Evans, "Performance of dynamic programming techniques for track-before-detect," *IEEE TAES* 32(4):1440–1451, 1996. doi:10.1109/7.543865. [V-abs]**
- **Finding** (SOURCE-REPORTED):
  - Good performance at low SNR, with rapid degradation below that.
  - In some cases detection does not improve however many frames are added.
  - Tracking can be poor even when detection is good.
- **Reuse:** a warning against assuming an N-frame gain. OptiTrack's earlier "√N" reasoning (`PHYSICS_INFORMED_FSOC_RESEARCH.md` §7) is an upper bound.

**F-3. D. J. Salmond, H. Birch, "A particle filter for track-before-detect," *Proc. ACC* 2001, pp. 3755–3760. doi:10.1109/ACC.2001.946220. [V-abs]**
- **Algorithm:** a particle filter on raw pixel data, with an existence variable. It outputs P(target present).
- **Reuse:** the conceptual ancestor of a Bernoulli TBD for a blinking or occluded beacon.
- **Not transferable:** cost. A particle filter on 2000×2000 frames at 30 fps is far outside the local-path budget.

**F-4. M. G. Rutten, N. J. Gordon, S. Maskell, "Recursive track-before-detect with target amplitude fluctuations," *IEE Proc. Radar Sonar Navig.* 152(5):345–352, 2005. doi:10.1049/ip-rsn:20045041. [V-abs]**
- **Algorithm:** a TBD particle filter with Swerling amplitude-fluctuation models and an existence variable. Modelling the fluctuation gives a significant detection gain (SOURCE-REPORTED).
- **Reuse:** the right model family for scintillation-driven fades (OptiTrack's turbulence model: log-normal σχ up to 0.42).
- **Not transferable:** radar Swerling statistics in place of log-normal optical scintillation; this would need re-derivation.

**F-5. S. J. Davey, M. G. Rutten, B. Cheung, "A comparison of detection performance for several track-before-detect algorithms," *EURASIP J. Adv. Signal Process.* 2008:428036. doi:10.1155/2008/428036. [V-abs]**
- **Content:** compares Bayesian grid, dynamic programming, particle filter and histogram-PMHT TBD on low-amplitude targets, for detection and cost.
- **Reuse:** the algorithm-selection reference if a faint-beacon mode is ever built.

**F-6. I. S. Reed, R. M. Gagliardi, L. B. Stotts, "Optical moving target detection with 3-D matched filtering," *IEEE TAES* 24(4):327–336, 1988. doi:10.1109/7.7174. [V-abs]**
- **Algorithm:** a space–time matched filter tuned to the target signature and velocity vector.
- **Evidence:** simulation shows detection well below background. Velocity and signature mismatch costs are quantified (SOURCE-REPORTED).
- **Reuse:** an optical-domain TBD anchor.
- **Not transferable:** it needs a velocity hypothesis bank.

**F-7. M. Shao, B. Nemati, C. Zhai, S. G. Turyshev, J. Sandhu, G. Hallinan, "Finding very small near-Earth asteroids using synthetic tracking," *ApJ* 782(1):1, 2014. doi:10.1088/0004-637X/782/1/1. [V-full, arXiv:1309.3248]**
- **Problem:** a dim, fast-moving point source is smeared across pixels in long exposures.
- **Equations** (restated):
  - Trailing loss ε_t = SNR_v / SNR_0 = w / (w + s), for PSF width w and streak length s.
  - "Synthetic tracking": shift-and-add over a bank of velocity hypotheses. On the correct velocity, background-limited SNR grows as √N.
- **Evidence:** EXPERIMENTAL, Palomar 200-inch. Improved SNR and about 10× astrometric precision (SOURCE-REPORTED).
- **Reuse:**
  - Trailing loss explains OptiTrack's slew-smear detection failure quantitatively. With w = 10 px and s ≈ 16 px at 5 °/s, the peak-pixel signal falls to 10/26 ≈ 0.38 (CALCULATED, if detection keys on peak contrast).
  - For a *known* ego-motion (the gimbal's own slew, from encoders), the velocity bank collapses to one hypothesis. That is the astronomical equivalent of OptiTrack's smear-aware gate.
- **Not transferable:** the multi-second stacks; a static sky background.

### G. Weak beacon and low-SNR point-source detection; measuring the jitter from the image

**G-1. C. L. P. Chen, H. Li, Y. Wei, T. Xia, Y. Y. Tang, "A local contrast method for small infrared target detection," *IEEE TGRS* 52(1):574–581, 2014. doi:10.1109/TGRS.2013.2242477. [V-abs]**
- **Algorithm:** a local contrast measure (centre cell against its 8 neighbours), then an adaptive threshold. It enhances the target and suppresses clutter.
- **Evidence:** two IR sequences.
- **Reuse:** a standard IRST detector family. It is an alternative to σ-clipped thresholding when the background is structured (haze gradients, glare).
- **Not transferable:** PS backgrounds are smooth; OptiTrack's σ-clip already suffices there.

**G-2. C. C. Liebe, "Accuracy performance of star trackers — a tutorial," *IEEE TAES* 38(2):587–599, 2002. doi:10.1109/TAES.2002.1008988. [V-abs]**
- **Content:** star-tracker centroid accuracy and its drivers.
- **Reuse:** the reference class for sub-pixel point-source centroiding. OptiTrack's MEASURED centroid RMSE (0.07–0.2 px) is already at star-tracker-like levels on synthetic frames.

**G-3. T. Nguyen, K. Riesing, R. Kingsbury, K. Cahoy, "Development of a pointing, acquisition, and tracking system for a CubeSat optical communication module," *Proc. SPIE* 9354:93540O, 2015. doi:10.1117/12.2080591. [V-abs]**
- **Content:** NODE; a beacon-tracking camera plus FSM. Beacon tracking is simulated with atmospheric fading and on-orbit disturbances.
- **Reuse:** a published beacon-camera PAT design at small scale.
- **Not transferable:** space geometry; no PS-like disturbance set; simulation only.

**G-4. K. Riesing, C. M. Schieler, et al., "Pointing, acquisition, and tracking for the TBIRD CubeSat mission: system design and pre-flight results," *Free-Space Laser Communications XXXIV* (SPIE), 2022. doi:10.1117/12.2615323. [V-abs]**
- **Content:** fine-pointing corrections from a quad sensor at 10 Hz. Pointing-feedback accuracy about 10 µrad RMS per axis (SOURCE-REPORTED).
- **Reuse:** evidence that coarse loops at about 10 Hz can close mission-grade links when the bus does the fine work.
- **Not transferable:** the quad-sensor fine loop.

**G-5. D. Robinson, P. Milanfar, "Fundamental performance limits in image registration," *IEEE TIP* 13(9):1185–1199, 2004. doi:10.1109/TIP.2004.832923. [V-abs]**
- **Content:** a Cramér–Rao bound for translation registration, and the bias of gradient-based estimators.
- **Equation form used in §0.4:** cov(d̂) ≥ σ²(Σ ∇I ∇Iᵀ)⁻¹, ×2 for two noisy frames. This is the generic CRB form for this problem, consistent with the abstract. The exact expression was not checked in the full text.
- **Reuse:** the bound in §0.4. It shows the GT-1 shading is one-dimensional.

**G-6. H. Foroosh, J. B. Zerubia, M. Berthod, "Extension of phase correlation to subpixel registration," *IEEE TIP* 11(3):188–200, 2002. doi:10.1109/83.988953. [V-abs]**
- **Content:** sub-pixel phase correlation in closed form.
- **Reuse:** the standard practical estimator for frame-to-frame jitter (ego-motion) when the background has 2-D texture. It is prior art for any "electronic stabilisation" step.

**G-7. X. R. Li, Y. Bar-Shalom, "Detection threshold selection for tracking performance optimization," *IEEE TAES* 30(3):742–749, 1994. doi:10.1109/7.303743. [V-abs]**
- **Content:** a non-Monte-Carlo evaluation of track-loss probability and error *during track maintenance in clutter*, used to choose the detector threshold for the whole detection–tracking system.
- **Reuse:** the established way to choose OptiTrack's k·σ threshold jointly with the gate, rather than detector-alone.
- **Not transferable:** it is analysed for clutter-dominated radar, not for impulse noise.

### H. Temporal beacon inference: multi-frame evidence, blink tolerance, M-of-N, SPRT, track confirmation and deletion

**H-1. A. Wald, "Sequential tests of statistical hypotheses," *Ann. Math. Stat.* 16(2):117–186, 1945. doi:10.1214/aoms/1177731118. [V-bib]** (Open PDF is a scan without a text layer; not read.)
- **Content:** the origin of the SPRT.
- **Textbook form, given for notation only** (it carries no argument here): accumulate Λ_k = Σ ln[p(z_i | H₁)/p(z_i | H₀)]. Accept H₁ at Λ ≥ ln((1−β)/α); accept H₀ at Λ ≤ ln(β/(1−α)).

**H-2. F. R. Castella, "Sliding window detection probabilities," *IEEE TAES* AES-12(6):815–819, 1976. doi:10.1109/TAES.1976.308363. [V-abs]**
- **Content:** probabilities of achieving m successes in n consecutive events at least once by the N-th opportunity (track-while-scan acquisition logic). Includes tables of the mean and standard deviation of detection delay for each m/n.
- **Single-window form (textbook):** P_confirm = Σ_{i=M}^{N} C(N, i) p^i (1−p)^{N−i}.
  - Use p = P_D for a true beacon.
  - Use p = P_FA,gate = κ·V_gate for a false one.
- **Reuse:** directly computable for OptiTrack.
  - The lock dwell (8 consecutive frames = 8-of-8) and reacquire dwell (2-of-2) are special cases.
  - The miss tolerance ("drop after 3 consecutive misses") is a deletion logic.
  - The published delay tables give the latency cost of each choice.
- **Not transferable:** it assumes independent per-frame events. Blinks and occlusions are correlated runs, not independent misses.

**H-3. Y. Bar-Shalom, L. J. Campo, P. B. Luh, "From receiver operating characteristic to system operating characteristic: evaluation of a track formation system," *IEEE TAC* 35(2):172–179, 1990. doi:10.1109/9.45173. [V-abs]**
- **Content:** a Markov-chain evaluation of a composite track-formation logic. Target-track detection probability vs false-track probability (the system operating characteristic), used to set the detector operating point.
- **Reuse:** the established way to justify the lock-dwell and confirmation thresholds quantitatively, in place of ad hoc dwell constants.

**H-4. G. van Keuk, "Sequential track extraction," *IEEE TAES* 34(4):1135–1148, 1998. doi:10.1109/7.722699. [V-abs]**
- **Content:**
  - Track extraction treated as a *detection* process on track level.
  - An optimal combinatorial (MHT-related) method using a *sequential likelihood ratio test*, with signal strength as an extra cue.
  - Average test length (the time delay to form a track) analysed parametrically against P_D, clutter density and threshold.
- **Reuse:** the anticipating reference for "SPRT confirmation before re-entering TRACKING".
- **Per-frame track score** (standard form, my notation; concept per H-4 and H-5 abstracts, exact form not checked in their texts):
  - hit: ΔΛ = ln[P_D · N(ν; 0, S) / κ] (+ an amplitude likelihood ratio if SNR is used);
  - miss: ΔΛ = ln(1 − P_D).
  - Confirm at Λ ≥ T₁; delete at Λ ≤ T₀.

**H-5. S. S. Blackman, "Multiple hypothesis tracking for multiple target tracking," *IEEE AES Mag.* 19(1):5–18, 2004. doi:10.1109/MAES.2004.1263228. [V-abs]**
- **Content:** a review of MHT, its combination with IMM, and studies of its advantage over single-hypothesis tracking.
- **Reuse:** if distractors (other lights) ever produce real wrong-object locks, MHT/track-score management is the mature answer. A single-hypothesis gate is what OptiTrack has now.

**H-6. Y. Bar-Shalom, E. Tse, "Tracking in a cluttered environment with probabilistic data association," *Automatica* 11(5):451–460, 1975. doi:10.1016/0005-1098(75)90021-7. [V-bib]**
- **Content:** the PDAF origin.
- **Validation region used in §0.3 (textbook form):** ν ᵀ S⁻¹ ν ≤ γ with S = HP⁻Hᵀ + R.

**H-7. Y. Bar-Shalom, F. Daum, J. Huang, "The probabilistic data association filter," *IEEE Control Syst. Mag.* 29(6):82–100, 2009. doi:10.1109/MCS.2009.934469. [V-abs]**
- **Content:** a tutorial on PDAF and JPDAF. The abstract notes the conditions for the mixture recursion (white noise, detection and clutter processes). It also illustrates how clutter plus occasional missed detections lose a standard filter's track while PDAF keeps it.
- **Reuse:** the soft-association alternative to OptiTrack's hard nearest/strongest-in-gate choice. Relevant if full-frame search admits real distractors.
- **Not transferable:** the PS-max misses are not clutter-driven (§0.1).

**H-8. D. Musicki, R. Evans, S. Stankovic, "Integrated probabilistic data association," *IEEE TAC* 39(6):1237–1241, 1994. doi:10.1109/9.293185. [V-abs]**
- **Content:** recursive formulas for association *and* track existence probability. Initiation and termination become part of the filter. Its performance is comparable to IMM-PDA at PDA cost (SOURCE-REPORTED).
- **Reuse:** the principled replacement for three OptiTrack rules at once:
  - the "lock after 8 frames" dwell;
  - the 2-frame miss tolerance;
  - the 2.6-s coast limit.
- **Clutter-map follow-up:** Musicki & Evans, "Clutter map information for data association and track initialization," *IEEE TAES* 40(2):387–398, 2004, doi:10.1109/TAES.2004.1309992 [V-abs]. It adds non-homogeneous clutter maps. That bears on salt-and-pepper and glare hot-spots.

**H-9. B. Ristic, B.-T. Vo, B.-N. Vo, A. Farina, "A tutorial on Bernoulli filters: theory, implementation and applications," *IEEE TSP* 61(13):3406–3430, 2013. doi:10.1109/TSP.2013.2257765. [V-abs]** Equations cross-read in G. Zetterqvist, F. Gustafsson, G. Hendeby, "Bernoulli filtering for multi-sensor tracking with thresholded measurements," arXiv:2606.09573, 2026 [V-full, background section only].
- **Problem:** a single object that randomly switches on and off, observed with P_D < 1 and clutter. That is OptiTrack's problem statement (one beacon; blinks; occlusions; noise blobs).
- **Equations** (restated from the arXiv background, OptiTrack notation):
  - predict: q⁻ = p_b(1 − q) + p_s·q;
  - update: q⁺ = q⁻·L / (1 − q⁻ + q⁻·L);
  - for point detections, L = 1 − P_D + P_D·Σ_z ℓ(z)/κ(z), with ℓ(z) = N(z; Hx̂⁻, S).
  - On a frame with no detection, L = 1 − P_D. So q decays geometrically per *frame*, at a rate set by P_D and p_s, not by a wall-clock tolerance.
- **Evidence:** tutorial; applications include visual tracking (SOURCE-REPORTED, abstract).
- **Reuse:**
  - Blink tolerance would follow from P_D and p_s, not from a seconds threshold. That removes the VFR fragility class (failure 3) by construction.
  - A reportable q gives an honest "lock confidence" to show beside TRACKING.
- **Not transferable:** the scorer's binary TRACKING semantics. A q threshold is still a threshold.

**H-10. H. A. P. Blom, Y. Bar-Shalom, "The interacting multiple model algorithm for systems with Markovian switching coefficients," *IEEE TAC* 33(8):780–783, 1988. doi:10.1109/9.1299. [V-abs]**
- **Algorithm:** model-conditioned Kalman filters, with mixing by a Markov matrix π_ij. Mode probabilities: μ_j ∝ Λ_j Σ_i π_ij μ_i.
- **Reuse:** the textbook answer to the platform's triangle-wave reversals in PS-max (§0.5). Use a low-q CV model for jitter-dominated frames and a high-q or CA model for reversals, in place of fading-memory P inflation.
- **Status:** prior art (`BRIEF.md` §4: IMM not novel).

**H-11. X. R. Li, V. P. Jilkov, "Survey of maneuvering target tracking. Part I: dynamic models," *IEEE TAES* 39(4):1333–1364, 2003. doi:10.1109/TAES.2003.1261132. [V-abs]**
- **Content:** a survey of CV, CA, Singer, coordinated-turn and other models, with their assumptions.
- **Reuse:** model-set selection. §0.2 shows the figure-8 lobe needs an acceleration-carrying model (CA or Singer), not CT.

**H-12. S.-W. Yeom, T. Kirubarajan, Y. Bar-Shalom, "Track segment association, fine-step IMM and initialization with Doppler for improved track performance," *IEEE TAES* 40(1):293–309, 2004. doi:10.1109/TAES.2004.1292161. [V-abs]**
- **Problem:** tracks break under manoeuvres, long misses and low P_D.
- **Algorithm:** stitch old (coasted) and new segments by discrete-optimisation association.
- **Standard track-to-track test** (my notation): predict the old segment forward and retrodict the new one back to a common time t, then accept if d² = (x̂_old − x̂_new)ᵀ (P_old + P_new)⁻¹ (x̂_old − x̂_new) ≤ γ.
- **Evidence:** simulation (AEW); large gains in mean track life (SOURCE-REPORTED). "Deep" multi-frame association reduced false tracks.
- **Reuse:** the established remedy for the curved-occlusion case (failure 2).
  - Start a *new* tentative track wherever the beacon reappears (full-frame).
  - Confirm it (H-2, H-4).
  - Associate it with the coasting identity, instead of waiting 2.6 s for the old track to die.

**H-13. Y. Bar-Shalom, T. Kirubarajan, X. Lin, "Probabilistic data association techniques for target tracking with applications to sonar, radar and EO sensors," *IEEE AES Mag.* 20(8):37–56, 2005. doi:10.1109/MAES.2005.1499275. [V-abs]**
- **Content:** PDA for low-observable targets, and an expanding and contracting sliding-window PDA estimator for EO sensors that is robust to manoeuvres and to target appearance and disappearance.
- **Reuse:** an EO-specific precedent for windowed, appearance-aware tracking of a single low-observable target.

### P. Camera and servo calibration: hand-eye, pan-tilt self-calibration, kinematic calibration, backlash, dead-band

**P-1. R. Y. Tsai, R. K. Lenz, "A new technique for fully autonomous and efficient 3D robotics hand/eye calibration," *IEEE TRA* 5(3):345–358, 1989. doi:10.1109/70.34770. [V-abs]**
- **Problem:** find the camera-to-last-joint transform X from a set of planned moves. This is the classic AX = XB problem.
- **Evidence:** EXPERIMENTAL (IBM Cartesian robot) plus simulation.
- **Reuse:** the formal name for "camera-to-gimbal calibration". The phone-on-gimbal rig is an eye-in-hand system.
- **Not transferable:** it needs accurate joint readings. A hobby servo has no encoder, and its commanded angle is off by gain error and backlash (P-5 to P-8).

**P-2. J. Davis, X. Chen, "Calibrating pan-tilt cameras in wide-area surveillance networks," *Proc. ICCV* 2003, pp. 144–149. doi:10.1109/ICCV.2003.1238329. [V-full]**
- **Model:** pan and tilt are rotations about *arbitrary* axes that need not pass through the optical centre:
  x_img = C · T_tilt⁻¹ R_tilt T_tilt · T_pan⁻¹ R_pan T_pan · X.
  The axis directions and offsets are fitted by minimising reprojection error over the full pan-tilt range. A tracked LED is swept through the volume to build a "virtual calibration object".
- **Evidence:** EXPERIMENTAL (Sony EVI-D30). The full model beats the axis-aligned model on held-out reprojection error.
- **Reuse:**
  - The axis-misalignment parameters OptiTrack's cardboard model lacks (it fits gain, centre and backlash per axis only).
  - The "moving LED as calibration object" idea maps onto the existing screen-beacon page (`hardware-tests/screen_beacon.html`).
- **Not transferable:** the authors state that commanded angles were well calibrated by the manufacturer. That is the opposite of a whole-degree hobby servo with 2.1° backlash.

**P-3. E. Hayman, D. W. Murray, "The effects of translational misalignment when self-calibrating rotating and zooming cameras," *IEEE TPAMI* 25(8):1015–1020, 2003. doi:10.1109/TPAMI.2003.1217605. [V-abs]**
- **Finding:** an offset between the optical centre and the rotation centre often matters less than noise and radial distortion (SOURCE-REPORTED).
- **Reuse:** justifies ignoring lens-to-axis offset for far beacons. It also says to calibrate distortion before axis geometry.
- **Supporting, not read:**
  - Hartley 1997 (*IJCV* 22:5–23, doi:10.1023/A:1007957826135) [V-bib];
  - Sinha & Pollefeys 2006 (*CVIU* 103:170–183, doi:10.1016/j.cviu.2006.06.002) [V-bib];
  - de Agapito, Hayman & Reid 2001 (*IJCV* 45:107–127, doi:10.1023/A:1012471930694) [V-bib].
  These are the rotating-camera self-calibration line. They carry no argument here.

**P-4. P. T. Wallace, "A rigorous algorithm for telescope pointing," *Proc. SPIE* 4848:125–136, 2002. doi:10.1117/12.460914. [V-abs]**
- **Content:** a vector/matrix pointing-prediction algorithm for an *imperfect* mount, with autoguiding, field stabilisation and world-coordinate support.
- **Reuse:** astronomy's precedent for a mount error model (pointing model) applied as small corrections to demanded axis angles. That is what `cardboard_calibrate.py` does in miniature.
- **Not transferable:** telescope mounts have encoders and arc-second repeatability.

**P-5. M. Nordin, P.-O. Gutman, "Controlling mechanical systems with backlash — a survey," *Automatica* 38(10):1633–1649, 2002. doi:10.1016/S0005-1098(02)00047-X. [V-bib]** (ScienceDirect refused automated access.)
- **Content:** the standard survey of backlash control. It **carries no argument here.**

**P-6. G. Tao, P. V. Kokotovic, "Adaptive control of systems with backlash," *Automatica* 29(2):323–335, 1993, doi:10.1016/0005-1098(93)90126-E [V-bib]; and "Adaptive control of plants with unknown dead-zones," *IEEE TAC* 39(1):59–68, 1994, doi:10.1109/9.273339 [V-abs].**
- **Algorithm:** a model-reference adaptive control with an adjustable *dead-zone (or backlash) inverse* ahead of a linear controller. Boundedness is proven, and tracking error is reduced (SOURCE-REPORTED, 1994 abstract).
- **Static backlash inverse** (my notation): u = u_d + sgn(Δu_d)·b/2. This is what OptiTrack's cardboard adapter applies with a fixed, measured b.
- **Reuse:** if b drifts with load or wear, the adaptive inverse is the next step.

**P-7. D. Gebler, J. Holtz, "Identification and compensation of gear backlash without output position sensor in high-precision servo systems," *Proc. IECON* 1998, vol. 2, pp. 662–666. doi:10.1109/IECON.1998.724172. [V-abs]**
- **Method:** on-system backlash identification with no output sensor, by (i) the reaction to a small injected torque impulse, or (ii) the torque change at the end of the dead zone on a slow trajectory. Then compensation by self-learning time-optimal control.
- **Evidence:** EXPERIMENTAL (SOURCE-REPORTED).
- **Reuse:** the principle of identifying backlash from the drive side.
- **Not transferable:** hobby servos expose neither torque nor current over the cardboard protocol. OptiTrack used an external truth instead (accelerometer for tilt, image shift for pan).

**P-8. B. Kotov, "An open-source test stand for backlash measurement in low-cost UART servo motors," *HardwareX* 26:e00767, 2026. doi:10.1016/j.ohx.2026.e00767. [V-abs]**
- **Method:** small, repeatable opposite loads on a servo lever, measured loaded and unloaded. Dial-indicator probing is shown to distort the reading.
- **Reuse:** a published, low-cost protocol for the *load dependence* of backlash. OptiTrack's 2.081° was measured on one load case. The 3D gimbal (different inertia) should be re-measured, not inherit the number.

**What OptiTrack already has for P** (SOURCE-REPORTED, code read: `OPTITRACK-REAL-CAMERA-IMPL/software/cardboard_calibrate.py`):
- **Model per axis:** real = g·(servo − c) − dir·g·b/2.
- **Identification:** gain, centre and backlash fitted from both approach directions. Tilt truth is the phone accelerometer; pan truth is image shift over the measured px/°.
- **Compensation:** inverted in `serial_protocol/cardboard.py`.
- **Verification:** compensated vs uncompensated pointing at 10 targets.
- **Result:** tilt 0.78° RMS (MEASURED, handoff).
- **Missing relative to the literature:**
  - axis misalignment (P-2);
  - load dependence (P-8);
  - online or adaptive backlash (P-6);
  - an explicit dead-zone inverse for the 0.5° controller deadband;
  - any treatment of the whole-degree command quantisation (dithering was **not searched**).

### Q. Closed-loop vision-based PAT experiments

**Q-1. S. Li, "Computer vision-based laser communication system for robust optical beam tracking and alignment," *Sci. Rep.* 15:35417, 2025. doi:10.1038/s41598-025-17695-7. [V-full]** This is the closest published system to SIH26169, so it was read adversarially.
- **Hardware:**
  - FLIR Blackfly S camera (up to 120 fps, global shutter);
  - Jetson Xavier NX;
  - 532 nm laser;
  - **a Dynamixel MX-28AR servo** (a hobby/robotics servo class, like OptiTrack's rig);
  - ROS2.
- **Pipeline:** CNN (Tiny-YOLO) + Kalman + PID. Reinforcement learning is mentioned.
- **What the numbers are:**
  - "98.5 % tracking accuracy" is the CNN's validation accuracy on a 2,000-image held-out set, reused as tracking accuracy.
  - Tracking RMSE 1.1 ± 0.3 px; response time 60 ms.
  - Detection > 96.3 % over 2,000 frames.
  - "Average system latency per correction cycle 62 ± 5 ms."
  - Table 8 "total end-to-end latency 40.0 ms" is a *compute* breakdown: CNN 28.3 + control 11.7 + ROS2 ~1 ms. It excludes exposure, readout, transport and servo travel.
  - The Kalman-vs-no-Kalman comparison (±1.5 vs ±2.5 px) is a MATLAB/Simulink simulation of a Gaussian random-walk jitter.
- **Inconsistencies found:**
  - The CNN is called Tiny-YOLOv2 in the Fig. 3 caption and YOLOv5-Tiny in Table 8.
  - There are two different latency figures (62 ms and 40 ms).
- **Reuse:** benchmark context. A peer-reviewed camera-servo PAT paper reports **no photon-to-motion latency**, no ground-truth protocol beyond its RMSE definition, and no M-of-N or reacquisition timing. Measuring those on OptiTrack's rig would exceed this reference's evidence. That is not novelty, but it is above par.
- **Not transferable:** its 98.5 % is not comparable with any PS metric.

**Q-2. J. Rzasa, S. D. Milner, C. C. Davis, "Design and implementation of pan-tilt FSO transceiver gimbals for real-time compensation of platform disturbances using a secondary control network," *Proc. SPIE* 8162:81620E, 2011. doi:10.1117/12.896263. [V-abs]**
- **Content:** custom direct-drive pan-tilt gimbals with position and orientation sensors. Pointing commands go over an omnidirectional RF control network, so a disrupted FSO link recovers faster than with received-power-only re-pointing.
- **Evidence:** EXPERIMENTAL; one transceiver on a vibration platform.
- **Reuse:** prior art for "reacquire from an independent pointing prior, not from the optical signal alone". It is the hardware analogue of OptiTrack's warm search from a retained posterior.

**Q-3. A. Carrasco-Casado, R. Vergaz, J. M. Sánchez-Peña, E. Otón, M. A. Geday, J. M. Otón, "Low-impact air-to-ground free-space optical communication system design and first results," *Proc. ICSOS* 2011, pp. 109–112. doi:10.1109/ICSOS.2011.5783652. [V-full, arXiv:1507.08637; ATP section]**
- **Architecture:** a GPS-aided pan-tilt gimbal (FLIR Motion Control) points a wide infrared beacon at the UAV. An IR camera with a narrow filter watches the beacon image for fine correction.
- **Reuse:** a published example of the coarse layering OptiTrack's PS asks for: a prior from navigation data, then camera closure.
- **Not transferable:** design-stage; no closed-loop camera-tracking numbers in the ATP section.

**Also relevant, already in the earlier pass:** Soysal & Efe 2010 (Kalman-aided QPD beam tracking, simulation, V-full) and Kaymak et al. 2018 (ATP survey, V-full). See `docs/PHYSICS_INFORMED_FSOC_RESEARCH.md` [3], [25].

### Phase 5 candidates: entries specific to them

**X-1. Y.-S. Kuo, P. Pannuto, K.-J. Hsiao, P. Dutta, "Luxapose: indoor positioning with mobile phones and visible light," *Proc. MobiCom* 2014, pp. 447–458. doi:10.1145/2639108.2639109. [V-abs]**
- **Mechanism:** LED luminaires transmit identifiers by fast on-off keying. An *unmodified smartphone camera* decodes them from a **single frame**, using the CMOS rolling shutter. The camera serves as an angle-of-arrival sensor.
- **Evidence:** EXPERIMENTAL; decimetre-level positioning.
- **Reuse:** the strongest prior art for "designated-target identification among distractors". The intended beacon is told apart by a temporal code, with a phone camera like OptiTrack's rig camera. It anticipates any "blink-coded beacon ID" Phase 5 idea.
- **Not transferable:**
  - The SIH26169 PS defines the beacon as a spot; it does not say the beacon is modulated.
  - Rolling-shutter decoding needs short exposure and a known row rate. These are uncalibrated on OptiTrack's phone.

**X-2. N. Saeed, S. Guo, K.-H. Park, T. Y. Al-Naffouri, M.-S. Alouini, "Optical camera communications: survey, use cases, challenges, and future trends," *Phys. Commun.* 37:100900, 2019. doi:10.1016/j.phycom.2019.100900. [V-abs]**
- **Content:** a survey of OCC modulation, synchronisation, signal processing, and localisation and tracking uses.
- **Reuse:** the literature map for any modulated-beacon identification.

**X-3. J. Han, "From PID to active disturbance rejection control," *IEEE TIE* 56(3):900–906, 2009, doi:10.1109/TIE.2008.2011621 [V-abs]; K. Ohnishi, M. Shibata, T. Murakami, "Motion control for advanced mechatronics," *IEEE/ASME TMech* 1(1):56–67, 1996, doi:10.1109/3516.491410 [V-abs].**
- **Mechanism:** total-disturbance estimation and cancellation (ADRC's extended state observer; the disturbance observer, DOB).
- **Reuse:** this is what "disturbance-aware adaptive control" means in the control literature. It is **prior art**. A Phase 5 candidate under that name would be anticipated.
- **Not transferable:** both assume an actuator whose input can be modulated continuously. The cardboard firmware takes whole-degree position targets.

---

## (c) Prior-art list: ordinary techniques that must not be called novel

Each of these is established, with a citation above or in `BRIEF.md` §4. Using them is engineering, not invention.

| # | Technique | Where in OptiTrack | Anchor |
|---|---|---|---|
| 1 | Kalman filtering, constant-velocity model, χ²/NIS gating | `estimator.ts` | Bar-Shalom et al. 2001 [V-bib]; H-6, H-7 |
| 2 | Adaptive R by covariance matching; Q scaling; fading-memory covariance inflation | CGT | standard adaptive-KF practice (not separately cited in this strand) |
| 3 | IMM and any multiple-model coast | — | H-10, H-11, E-2 |
| 4 | PID, feed-forward of target rate, anti-windup, rate and acceleration limits | `controller.ts` | D-1, E-4 |
| 5 | Lead / prediction to command time; Smith predictor; observer-based delay compensation; MPC | — | D-2, D-3, D-4; Normey-Rico 2022 (earlier pass) |
| 6 | Gyro/IMU feed-forward of platform motion; inertially stabilised platforms; DOB; ADRC | — | D-5, D-6, X-3 |
| 7 | Electronic image stabilisation / ego-motion estimation by registration, including sub-pixel phase correlation and its CRB | — | G-5, G-6 |
| 8 | Track-before-detect in every form (DP/Viterbi, 3-D matched filter, particle, Bernoulli, H-PMHT) and synthetic tracking / shift-and-add | — | F-1 to F-7 |
| 9 | Local-contrast / top-hat small-target detection; σ-clip thresholds; intensity-weighted centroids | detector | G-1, G-2 |
| 10 | M-of-N confirmation, sliding-window logic, SPRT / track-score confirmation and deletion, the system operating characteristic | — | H-1 to H-4 |
| 11 | PDA/JPDA, IPDA, JIPDA, Bernoulli filter, existence probability, clutter maps, MHT | — | H-5, H-7 to H-9 |
| 12 | Track segment association; re-identifying a track after occlusion | — | H-12 |
| 13 | Spiral, raster or probability-weighted search; warm search around a retained posterior; independent-prior reacquisition | — | earlier pass §8; Q-2 |
| 14 | Hand-eye calibration; pan-tilt calibration with arbitrary axes; rotating-camera self-calibration; telescope pointing models | — | P-1 to P-4 |
| 15 | Backlash inverse (static or adaptive); dead-zone inverse; backlash identification by reversal | `cardboard_calibrate.py` | P-5 to P-8 |
| 16 | Photometric end-to-end latency measurement | — | E-3 |
| 17 | Modulated-beacon / OCC identification, including smartphone rolling-shutter decoding | — | X-1, X-2 |
| 18 | CNN/YOLO spot detection with Kalman smoothing in a camera-servo FSO loop | — | Q-1; `BRIEF.md` §4 |

---

## (d) Failure-by-failure mapping

Each row gives:
- the established remedy and its source;
- the remedy's assumptions;
- whether OptiTrack already has it (code checked: `src/sim/estimator.ts`, `src/lib/fsoc-scout/video-tracker.ts`, `src/sim/searchSupervisor.ts`, `src/sim/config.ts`, and the hardware backend `cardboard_calibrate.py`);
- the smallest experiment that could reject it.

### (d).1 PS-max video: ±20 px/frame jitter + platform → 25–71 % loss, 9–19 px error, false-lock frames on full-frame coast search

**Diagnosis first (§0.1, §0.3, §0.5):**
- Loss is mostly *missed association*: the ROI is too small for the jitter and is sized from √P⁻ only.
- The RMSE floor and the false-lock frames come entirely from *coasted* TRACKING frames.
- The filter runs high-gain because jitter is absorbed as manoeuvres.

**Remedy 1a. Innovation-covariance ROI.** Size the pixel search window from √(P⁻ + R), with R ≥ J²/3 from the declared jitter bound, or use the bounded form 2J + k·√P⁻.
- **Source:** H-6, H-7 (textbook validation region).
- **Assumptions:** a known or estimated jitter bound; the PS states ±20 px/frame. Gaussian gating is approximate for uniform jitter.
- **OptiTrack today: partial.**
  - The NIS gate uses P⁻ + R̂ (`estimator.ts`).
  - The detector ROI uses √P⁻ only (`video-tracker.ts`, `process()`), clamped to 14–70 px, plus `roiMargin` 26 px.
- **Smallest rejecting experiment:** re-run the 4 PS-max eval-02 videos, gated path only, with ROI r = max(current r, 2J + 10 px). **Reject** if visible-frame detection does not rise at least 10 pp toward the full-frame arm (91–94 %), or if accepted-measurement max error rises above 1.5 px.

**Remedy 1b. Treat jitter as measurement noise, and the platform's reversals as a manoeuvre mode.**
- **What changes:**
  - Fix R ≥ J²/3 when the jitter bound is declared.
  - Use an IMM (low-q CV plus manoeuvre model) instead of fading-memory inflation.
- **Source:** H-10, H-11; §0.5 Monte Carlo: P(coast miss > 20 px) falls from 0.82 to 0.26.
- **Assumptions:** white jitter; platform reversals are rare relative to the frame rate (1 Hz here).
- **OptiTrack today: no.** CGT inflates P on large innovations (`ACCEPT_MANEUVER` on 6–45 % of PS-max TRACKING frames).
- **Smallest rejecting experiment:** offline replay of eval-02 PS-max detections, without re-decoding the video. Run (i) the logged CGT and (ii) a fixed-R = J²/3 CV filter with a 2-model IMM, and compare one-frame-ahead coast error on frames where a detection exists. **Reject** if the share of > 20 px coast predictions does not fall below 50 %.

**Remedy 1c. Observe the jitter** by background registration or an IMU.
- **Source:** G-5, G-6, D-5, D-6.
- **Assumptions:** 2-D background texture, or a gyro rigidly attached to the camera.
- **OptiTrack today: no.**
- **Already run (§0.4):** on gt-ps-v1 the offset is observable along one axis only. RMS 1.2–4.1 px along it; CRB 47–161 px across it.
- **Next rejecting experiment:** apply the 1-axis correction to coast predictions on the 4 PS-max videos. **Reject** if false-lock frames do not fall at least 30 %.
- **Caution:** this would be a GT-1-renderer-specific gain, and must be declared as such.

**Remedy 1d. Do not report a coasted prediction as a locked position**, or report it with its existence or containment probability.
- **Source:** H-8, H-9 (track quality / existence as an output).
- **OptiTrack today: no.** TRACKING is kept for up to 2 missed frames and the prediction is reported.
- **Smallest rejecting experiment:** set the miss tolerance to 0 on PS-max only (a scorer-visible trade). **Reject** the remedy if loss rises by more than the false-lock frames fall. Both count in PS-18, so this exposes whether the trade is zero-sum.

**M-of-N / SPRT confirmation on re-entry.**
- **Source:** H-2, H-4.
- **What it fixes:** *wrong-object* re-entry. It is **not** the remedy for the measured false-lock frames: none were wrong-object (§0.1).
- **When to keep it in reserve:** for real recordings, where full-frame search can meet real distractors (glare, reflections).
- **OptiTrack today:** N-of-N dwell only (8 frames lock, 2 frames reacquire, consecutive).
- **Smallest rejecting experiment:** run full-frame coast search on the 8 real recordings (065047, real_0002–0008) and count wrong-object acceptances against GT-0 truth once it exists. If there are none, M-of-N adds latency for no benefit.

### (d).2 Reacquisition after a curved occlusion (figure-8: 1.867 s)

**Diagnosis (§0.2):**
- The figure is exactly the 2.6-s coast limit minus the 1-s occlusion plus the 8-frame dwell.
- At reappearance the CV prediction is 194 px off, against an ROI of at most 96 px.

**Remedy 2a. Parallel initiation plus confirmation plus track-segment association.**
- **What it does:** while coasting, keep detecting outside the gate. Start a tentative track on any detection there, confirm it (M-of-N or SPRT), and hand the identity over by a track-to-track χ² test.
- **Source:** H-12 (Yeom et al. 2004), with H-2 and H-4 for confirmation.
- **Assumptions:** a single beacon, or distractors sparse enough for the confirmation test.
- **OptiTrack today: partly.**
  - The EXPERIMENTAL full-frame coast search does the parallel detection.
  - It re-enters after a 2-frame dwell: 0.067 s on figure8_clean and figure8_noise (MEASURED, eval-02).
  - It was not promoted only because of the PS-max coasted-frame artefact in (d).1, not because of reacquisition.
- **Smallest rejecting experiment:** promote full-frame coast search only on non-PS-max conditions, or combine it with Remedy 1a/1b. Re-run eval-02 rule 2. **Reject** if false-lock frames still rise on any video once coasted frames are excluded from TRACKING.

**Remedy 2b. Manoeuvre-aware coast.**
- **Source:** H-10, H-11, E-2.
- **Assumptions:** the right model set.
  - §0.2 shows coordinated-turn models do **not** help here: 180 px error.
  - Constant-acceleration from ideal state gives 26 px.
  - Under PS-max jitter the acceleration estimate would be too noisy (THEORETICAL).
- **OptiTrack today: no** (CV only).
- **Smallest rejecting experiment:** offline replay of `figure8_clean` and `figure8_noise` detections through an IMM(CV, CA). **Reject** if the prediction error at reappearance (t = 6.0 s) exceeds the 96 px ROI.

**Remedy 2c. Existence- or coverage-based termination instead of a fixed 2.6-s coast.**
- **Source:** H-8, H-9.
- **OptiTrack today: in the simulation path, not in the video path.**
  - The CGT `SearchSupervisor` triggers a warm search when P(target in FOV) < `warmTriggerPInFov` (`searchSupervisor.ts`).
  - `VideoTracker` does not use the supervisor and resets only at `TRACK.maxCoast` (checked: `SearchSupervisor` is imported by `engine.ts` and `darkhorse-runtime.ts` only).
- **Smallest rejecting experiment:** in the video path, widen the ROI to the full frame when the coast σ ellipse exceeds the ROI. That is a coverage trigger rather than a timer. **Reject** if figure-8 reacquisition does not fall below 1 s.

### (d).3 Blink / miss-tolerance fragility (2-frame rule fragile to timestamp jitter)

**Remedy 3a. Count frames, not seconds** (the sliding-window logic is defined per event; H-2).
- **OptiTrack today:** a seconds rule plus an opt-in `missToleranceSlackFrames` (0.5). The pre-registered blink protocol exists (`LOCK_REACQ_PROTOCOL.md`).
- **Smallest rejecting experiment:** already designed. Its decision rules 2–5 are the test.

**Remedy 3b. Existence probability with per-frame P_D** (Bernoulli / IPDA; H-8, H-9). Tolerance becomes a function of P_D and p_s and is timestamp-free.
- **Assumptions:** P_D known per condition. Blinks are correlated runs (a two-state visibility chain would be needed for a blinking beacon).
- **OptiTrack today: no.**
- **Smallest rejecting experiment:** offline replay of the three blink videos with q-thresholded TRACKING. **Reject** if it cannot reproduce the intended behaviour (keep 1–2-frame blinks, drop 3-frame blinks) at any single (P_D, p_s, threshold) setting on both VFR and CFR.

**Remedy 3c. Amplitude-fluctuation-aware likelihoods** for scintillation fades (F-4). Not needed at PS SNR (THEORETICAL).

### (d).4 Hardware latency: 101–118 ms capture→host; photon-to-motion unmeasured

**Remedy 4a. Measure first** (E-3 method family). Report latency against motion frequency, not as one number (E-1, E-3).
- **OptiTrack today: designed, not run.**
  - T4 (screen counter → host; self-check recovers 120.0 ms from a 120 ms truth).
  - T3 (photon → motion).
  - Source: `hardware-tests/README.md`.
- **Smallest experiment:** T4, 60 s, static page. Then T3 slow-linear, 3 repetitions.

**Remedy 4b. Compensate.** Use a CV lead to command time, a Smith predictor or observer (D-2, D-3, D-4), target-rate feed-forward (D-1), and manoeuvre-aware prediction to command time (E-2).
- **Assumptions:** a known, stable delay. E-1 warns about variable delay; OptiTrack's frame age varies 115–138 ms p50 between sessions, and firmware blocking varies 65–190 ms.
- **OptiTrack today:**
  - The hardware lead hook exists and is disabled (`lead_fraction = 0`).
  - The simulation has 0.96 rate feed-forward.
- **Smallest rejecting experiment:** T3 slow-linear (60 px/s) with `lead_fraction` 0 vs 1, after T4. **Reject** lead if the moving-segment pointing error does not drop by at least the CALCULATED ω·τ share.

**Context.** The closest published camera-servo FSO paper (Q-1) reports compute latency only (40 ms), plus a "62 ± 5 ms correction cycle". It does not report photon-to-motion latency either.

### (d).5 Whole-degree servo with backlash; tilt RMS 0.78°

**Remedy 5a. Backlash inverse plus identification** (P-5 to P-8). Adaptive if b varies (P-6).
- **OptiTrack today: yes, static.** Gain, centre and b per axis, from both approach directions, with external truth (`cardboard_calibrate.py`).
- **Smallest rejecting experiment:** T5 sweep twice (designed). Add a reversal-specific check: approach each grid point from both sides, after compensation. **Reject** the static model if the residual direction-dependent offset exceeds 0.25° (a third of the claimed RMS), or if b differs by more than 0.5° between loaded and unloaded cases (P-8 protocol).

**Remedy 5b. Camera-to-gimbal geometry** with arbitrary axes (P-2), and hand-eye calibration (P-1).
- **OptiTrack today: no.** The per-axis linear model has no axis misalignment.
- **Smallest rejecting experiment:** fit the P-2 model to the T5 data. **Reject** if held-out residual RMS does not improve by more than 0.1° over the current model.

**Remedy 5c. Close the loop on the image.**
- **Reasoning** (THEORETICAL): integral action on the image error removes static gain error at steady state, but backlash plus integral action can limit-cycle. The deadband (0.5° on the cardboard profile) is the usual guard. This reasoning was not attributed to a read source in this strand.
- **OptiTrack today: yes** (image-error loop with deadband).
- **Smallest rejecting experiment:** T3 static, 3 repetitions. **Reject** "deadband suffices" if a sustained oscillation of ≥ 1 servo degree appears with the beacon static.

**Hardware ceiling.** The whole-degree quantisation is a hardware ceiling. The 3D gimbal with centidegree Codex firmware (`hardware-tests/README.md` T6) removes more error than any estimator change. This agrees with `PHYSICS_INFORMED_FSOC_RESEARCH.md` §10.4.

### (d).6 Phase 5 candidates, judged against this strand

| Candidate | Anticipating prior art | Verdict |
|---|---|---|
| Mechanical backlash compensation | P-5 to P-8; already implemented statically | Engineering upgrade (adaptive / load-aware), not novel |
| Camera-to-gimbal self-calibration | P-1 to P-4 | Not novel |
| Disturbance-aware adaptive control | X-3 (DOB, ADRC); D-5, D-6 | Not novel; already marked "not novel" in `BRIEF.md` §4 |
| Hybrid detector + temporal verification | F-1 to F-7, H-2 to H-9 | Not novel. The measured PS-max problem is not a verification problem (§0.1) |
| Adaptive / uncertainty-driven reacquisition with a motion model | H-10 to H-12, E-2; Bourgault et al. 2003 (earlier pass [42]) | Not novel. Also the wrong first fix (§0.2: a timer and ROI problem) |
| Designated-target identification among distractors | X-1, X-2, H-5, H-7 | Not novel. The phone-camera rolling-shutter mechanism is directly anticipated by X-1 |

---

## (e) Possible whitespace (stated conservatively)

**Nothing in this strand qualifies as an inventive mechanism.** Every remedy above is anticipated. Three narrower items were looked at and are recorded with the reason each may still be anticipated.

**E1. A closed-form PS-specific floor for "locked-but-wrong" frames.** A DERIVED invariant, not a mechanism. Under independent uniform ±J jitter with a lock radius r_L and a per-frame association probability P_D:
- the fraction of visible frames that are locked but more than r_L from truth is at least
  f_FL ≥ (1 − P_D) · P(|e_coast| > r_L | filter);
- with ideal smoothing, P(|e_coast| > r_L) = 1 − π r_L² / (4J²) for r_L ≤ J (0.215 at J = r_L = 20 px), and it rises toward 0.82 for a high-gain CV filter (§0.5).

It states when a coasting rule *can* satisfy the PS at all, in the "derived invariant" style that `BRIEF.md` §4 says is less crowded.
- **Searched:** the radar track-loss and track-maintenance evaluation (G-7, H-3) and the FSO jitter literature (earlier pass).
- **Why it may be anticipated:** it is an order-statistics calculation on a uniform distribution. It is a corollary of OptiTrack's own `envelope.ts` `jitterFloor()`. Any careful track-loss analysis (G-7) contains the general method.
- **Value:** benchmark understanding and an honest PS-17/18 envelope row. Not a patentable idea.

**E2. Using the GT renderer's background for jitter observation.** Not whitespace. It is image stabilisation (G-5, G-6), and §0.4 shows it is only 1-D observable on GT-1. Recorded so that no one later "discovers" it.

**E3. Coupling the smear-aware gate to known ego-motion as a one-hypothesis synthetic-tracking filter.**
- **Searched:** synthetic tracking (F-7) and 3-D matched filters (F-6).
- **Why it may be anticipated:** the space-debris and satellite-streak detection literature, which matches streak filters to known sensor slew, was **not searched**. It very likely anticipates this.
- **Status:** not claimable without that search.

**Durable lesson repeated.** The two biggest PS-max levers found here are textbook (innovation-sized ROI; jitter as measurement noise plus IMM). The biggest reacquisition lever is a timer and ROI fix plus track-segment association. None of them is a novelty candidate. They are the cheapest measurable improvements.


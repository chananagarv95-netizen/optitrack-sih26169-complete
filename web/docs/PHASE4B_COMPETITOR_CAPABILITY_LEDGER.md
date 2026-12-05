# Phase 4B — competitor capability ledger (SIH26169)

**Date:** 2026-10-02. **Type:** research and documentation only. No competitor code was copied into the project or run, and no video was downloaded.

**Sources:**
- Full per-repo evidence (file:line), method, and the Lakshya UI notes: `docs/phase4b/raw/COMPETITOR_RECON.md`.
- This ledger extends `docs/PUBLIC_FEATURE_RECONCILIATION.md` (2026-10-01, rows "REC-xx"). It does not replace it.

**This is not a ranking.** No scores. Competitor numbers appear only as SOURCE-REPORTED context. Nothing is recommended because a competitor has it.

## 1. Method and depth

**Discovery:** `gh search repos` (19 queries) and `gh search code` (4 queries) found 85 + 50 candidates; 52 were shallow-cloned.

| Depth | Repos |
|---|---|
| D3: code read, truth flow traced | 12 |
| D2: targeted files | 15 |
| D1: README / metadata | 18 |
| Visible UI only | Lakshya (lakshya-beta.vercel.app) |

**Licences:** recorded from `gh api repos/…/license`. "none" means no licence file, and therefore no reuse right. **The project rule is that no competitor code is ever copied**, so every row assumes an independent reimplementation of the idea.

**Not done:**
- Atulya returns 404 (deleted or private since 2026-09-29). Its earlier rows cannot be re-verified.
- No competitor code was executed, so no competitor number is MEASURED by us.
- No video was watched; video evidence is taken from the earlier VID / RAW notes.

**Integrating session's spot-checks (2026-10-02):**
- **Licences re-queried:** SAT, PseudoStar, beacon-sim and HORIZON are MIT; ANVESHA and Aurya have no licence file.
- **Code claims re-read in the clones:**

  | Repo | Claim | File:line |
  |---|---|---|
  | ANVESHA | Zoom levels [1, 2, 3], `allow_zoom = True` | `config.py` L44–47, L135 |
  | Aurya | Scan held still while a candidate is confirmed | `controller.py` L144–152 |
  | beacon-sim | Jitter estimate = **true** jitter + noise; `imu_aid` and `wide_field` on by default | `sim.py` L167; `config.py` L27, L77 |
  | FSOC Track Lab | Detector window centred on the frame's beacon-pixel fields | `beaconDetector.ts` L28–41 |

  All matched the strand's description.

## 2. Repositories (summary; full blocks in the raw file §b)

| Repo | Licence | Depth | What is genuinely implemented that matters | Truth leakage found |
|---|---|---|---|---|
| Manishkumar4652/SIH26169-FSOC-AI-Camera-Tracking | MIT | D3 | HSV detector, 2-D Kalman, 3-D scene; raster search config but no search motion | **Yes:** truth-matched association, and truth pointing while the filter is inactive |
| yojithaboyina29-ship-it/SIH26169-FSOC-Camera-Tracking | none | D3 | HSV blob + PD; no search (camera stops on loss) | No |
| FreidaBR/SIH_FSOC | none | D3 | Threshold + alpha-beta + state machine; FOV 60°; no search; the web prototype is a mock | **Yes:** true error drives ACQUIRE → TRACK |
| mustafasidd05-collab/SIH-FSOC | none | D3 | Slew-coupled renderer blur (≤ 9 px); soft streak confidence; PyInstaller exe; 60 fps; no search; MP4 "RMSE" is offset from centre | No (tracker path) |
| xarjunpatil/SIH26169-… | none | D3 | A generated template ("Landslide & Slope Stability GIS"), random telemetry | n/a (not a tracker) |
| AstraLock-X | MIT | D3 (search) | Step-and-stare boustrophedon with a measured-rate gate; 19-point RECOVER; handoff gate; prior and coded identity **off by default** | No |
| HORIZON (Black-Cat-23) | MIT | D3 (new commits) | Synthetic-truth MP4 benchmark (no smear; RMSE excludes misses; fallback 0.033 / 0.067 s); photometry-conditioned streak acceptance; exe | **Yes**, in its belief-map benchmark only |
| Asteria | none | D3 | Image-based detector | **Yes:** ephemeris cue at start; since 09-30 reacquisition slews to the true target |
| FSOC Track Lab | none | D3 | ONNX path reads pixels | **Yes:** the default detector never reads the image |
| IRODOV / Orbi / ASTRAQ / RADIX / Astrionics | none | D1–D2 | Unchanged since REC; IRODOV's own card reports 0.44 recall on blurred positives | Orbi: truth fallback |
| **ANVESHA** (new) | none | D3 | Adaptive FOV (zoom 1–3×) + detectability-aware belief planner + simulated IMU; no exposure smear modelled | No |
| **SAT** (new to these audits) | MIT | D2 | Independently derives the cold-acquisition bound and the 16.33 px jitter floor; two labelled acquisition metrics; CV / CA / CT IMM (opt-in); handover 0/20 under PS jitter (SOURCE-REPORTED) | No (docs; tracker not traced line by line) |
| **COSTA** (new) | none | D3 | Top-hat + matched filter + CFAR; blink identity; Arduino head | **Yes:** GPS / ephemeris cue from truth, on by default in simulation |
| **beacon-sim** (new) | MIT | D3 | Matched filter, IMM, M-of-N, feasibility checker | **Yes:** wide-field sensor and "IMU" generated from truth, on by default |
| **Parallax-PhotonLock** (new) | none | D2 | Matched filter + MLP verifier + NIS-adaptive CA Kalman | **Yes:** cue from truth; says blind ≤ 2 s and PS-max are not solved |
| **kiranaksh** (new) | none | D2 | Three-way metric split; MP4 + truth CSV | **Yes:** truth-derived ephemeris prior |
| **Aurya** (new) | none | D2 | Scan-and-freeze on the first candidate | No |
| **PseudoStar** (new) | MIT | D2 | BYTE-style in-gate rescue; five-phase loss search | Not traced |
| SANKET, SanskaarUndale21, ASTRA-Track, LumiTrack, VirtuPAT, prasansha06 LAKSHYA (new) | none | D2 | See raw §b. ASTRA-Track's Arduino adapter encodes the commanded angle; only its VISCA adapter is a stub. | prasansha06: **yes** (truth slew after 15 lost frames) |
| Lakshya (lakshya-beta.vercel.app) | — | WEB | 1–5 beacons with priority; Benchmark-video mode has **no truth input** for user video; FPS shows "Pass" before any frame | Unresolved for built-in scenarios |

## 3. Capability ledger (all rows)

**How to read it:**
- **Evidence:** I = code read (file:line), R = README only, V = video only (VID/RAW), WEB = visible site UI, T = truth leakage found. "default" / "opt-in" says whether it is on the competitor's default path.
- **Licence** is given in the Source cell. "none" means no reuse right. MIT reuse would be legal with attribution, but **the project rule is to never copy competitor code**, so every row assumes an independent reimplementation, sketched in "Integration difficulty".
- **OptiTrack equivalents** were checked by grep or reading under `src/` in this working copy.
- **"Expected measurable benefit"** names the metric the existing paired-campaign or GT-1 machinery would measure. Every benefit is a hypothesis until measured; none is MEASURED here.
- No scores are assigned.

### C1. Acquisition and search (BRIEF §3 items 1–2)

| Source | Capability | Evidence | Actual technical mechanism | OptiTrack equivalent | Missing / duplicate | Relevant failure it addresses | Integration difficulty | Expected measurable benefit | Risk | Recommended status |
|---|---|---|---|---|---|---|---|---|---|---|
| Aurya (none) | Freeze the scan on the first candidate, confirm on a still camera | I `core/controller.py` L144–152, `core/tracker.py` L265–271; default | Scan rate set to 0 as soon as any candidate starts M-of-N confirmation; scan resumes if confirmation fails (`max_unconfirmed_frames`, tracker.py L82) | On a candidate the supervisor moves to acquisition and the controller centres it (`searchSupervisor.ts` L159–162). No brake, and no lenient "cue" detector distinct from the lock detector (`detector.ts` L207–242) | **Missing** | #1 acquisition ≤ 2 s; #2 slew–smear coupling (the strict gate rejects the smeared spot, so no candidate is ever raised); #5 video blur only indirectly | Medium. Reimplement as **brake-on-cue**: a lenient cue test (OptiTrack's derived smear tolerance, or a lower k) may only command a rate-limited stop. Identity and lock still need the strict test on the following, slower frames. Brake timeout and a cue blacklist bound wasted stops. | Restricted-mean acquisition time and the share of runs acquired ≤ 2 s on the registered random-start arm (paired against derived smear + lawnmower); false-lock frames must not rise | False cues (S&P 10 %, glint) waste search time; the deceleration limit makes the stop take frames | **STRONG CANDIDATE** — separates detection sensitivity during the slew from the lock criterion, the coupling BRIEF §3.2 measured |
| AstraLock-X (MIT) | Step-and-stare boustrophedon search with a measured-rate gate | I `src/core/algorithms/astralock/search.ts` L62–79 (grid), L156–167 (coverage assertion), L221–245 (visited only if measured pose within 0.5° **and** rate ≤ 1.5 °/s, then dwell 0.05 s); `config.ts` L374–378; default | Discrete pointings spaced (1 − overlap)·FOV; the detector gets near-stationary frames at each cell | Continuous-slew spiral, `spiral_cs` and lawnmower (`controller.ts` L133, L170; `searchPlanner.ts` L223); no dwell or stare (grep "dwell|stare|settle" in search files: none) | **Missing** | #2 smear; #5 smear on simulated frames | Medium: a dwell/rate-gated waypoint mode in `SearchPlanner`; the envelope needs a step-stare cover time (move + settle + dwell per cell) | DERIVED trade-off to compute first: about 30 cells at 0.25 overlap on the 12.46° screen, each ≥ 0.6 s of move at 5 °/s, so step-stare covers less screen in 2 s than a continuous sweep. Benefit expected only on detection probability per visited cell | Lowers the coverage rate when the 2 s ceiling is already coverage-limited (DERIVED 45 % at 5 °/s); likely worse on PS-16 | **RESEARCH ONLY** — run the envelope comparison before any code; brake-on-cue (row above) gets the smear benefit without paying the stare at every cell |
| ANVESHA (none) | Adaptive FOV: search wide, track narrow | I `anvesha/config.py` L44–47 (zoom [1, 2, 3]), L135–137; `search/belief.py` L242–256 (planner picks zoom); `sim/optics.py` L9–11 (z×z area-averaging); default in its main pipeline | The planner trades footprint area (∝ z²) against Pd (beacon shrinks as 1/z); zoom change costs 0.15 s; the run returns to z = 1 near the boresight | `fov_deg` configurable per run, 0.5–30° (`src/backend/schema.ts` L23); no zoom during a run | **Missing** (dynamic); static FOV duplicates | #1 coverage ceiling; #2 smear (pixel smear ∝ 1/z at fixed slew) | Medium–high: variable-FOV camera model in `camera.ts`/`imageSynth.ts` (bin z×z); detector PSF/size tests and `detector_smear_tolerance_px` scaled by z; envelope A_fov(z), smear(z), SNR(z) | DERIVED at z = 3: FOV 12°×9° ≈ the whole screen width; 53.3 px/°; smear at 5 °/s ≈ 5.3 px instead of 16; the 10 px beacon becomes about 3.3 px. Measure ≤ 2 s acquisition share vs the current best arm; SOURCE-REPORTED by ANVESHA: ≤ 2 s acquisition 100 % → 0 % with zoom disabled (3 seeds, no smear modelled) | PS default FOV is 4°×3° ("Camera FOV: User-defined, Default 4°×3°", official.txt L38), so judges may read a zoom as non-default; small beacons are harder under S&P and σ 20 DN; CGT shape gates were tuned for 10 px | **STRONG CANDIDATE** (opt-in, labelled "user-defined FOV") — the only mechanism found that raises the DERIVED blind-search ceiling and cuts pixel smear at once; derive the envelope first |
| ANVESHA (none) | Joint position × detectability belief; Pd-rate look planner | I `anvesha/search/belief.py` L48–145 (4 contrast hypotheses, miss update), L157–205 (Pd from matched-filter SNR vs CFAR), L208–269 (argmax Pd·mass/(slew + zoom + dwell)); default | Koopman/Stone-style optimal search with a detectability nuisance variable | `SearchPlanner` greedy mode + warm/cold `SearchSupervisor` | Partly duplicate (generic belief-map search is already judged not novel, BRIEF §4) | #1, #4 | High (grid belief, Pd model, planner) | Unclear: its own ablation credits the ≤ 2 s result to zoom; without belief, 1 of 3 clean runs acquired (SOURCE-REPORTED, 3 seeds) | Pd model depends on a contrast prior; no smear term | **RESEARCH ONLY** — the detectability layer is the only new part, and its benefit is not separated from zoom in the source's evidence |
| HORIZON (MIT) | Belief-map search fed by weak cues | I `pat/search/belief_map.py` L123–247; not default (`search_manager.py` L22 = SPIRAL); `update_belief` called only in tests and `benchmarks/run_phase6_audit.py`; **T**: that benchmark feeds the true target + 0.2° noise as the cue (L316–318) | Gaussian evidence kernel at cue, FOV-footprint negative evidence, slew to peak | Warm/cold supervisor (`searchSupervisor.ts`) | Duplicate concept | #1 | — | None demonstrable: its comparison is truth-cued | Evidence contaminated | **REJECT** — the benefit is shown only with truth cues |
| beacon-sim (MIT) | Separate low-resolution whole-screen "wide-field" acquisition sensor | I + **T** `beacon_sim/sim.py` L108–139: rendered from the **true** position as a 2×2 spot, noise divided by 64, no jitter; `config.py` L27 `wide_field = True` (default) | A second sensor that sees the whole 2000² screen at 1/8 resolution and cues the narrow camera | None | Missing — but a sensor the PS does not specify | #1 | Medium | Would bypass PS-16 search entirely | Not in the PS; its favourable noise model is an assumption; overlaps adaptive FOV, which keeps one camera | **REJECT** — adds an unspecified sensor; the PS-compatible version is the adaptive-FOV row |
| SAT (MIT) | Two labelled acquisition metrics: cold start and from first entry into the FOV | I/R `docs/SAT-DESIGN.md` §10.5 L1396–1410; README table (in-view acquisition 0.067 s, SOURCE-REPORTED) | Evaluator uses truth visibility only to start the second clock | Envelope already labels an in-FOV start FEASIBLE (`src/sim/envelope.ts` L160–164); the reported metric is a single acquisition time (no in-FOV metric in `src/sim/metrics.ts`, grep) | **Missing** (reporting) | #1 (interpretation of PS-16, not performance) | Low: the evaluator already has truth visibility (`engine.ts` L541, L670) | PS-16 reported as cold (primary) **and** in-FOV, both labelled; no tracker change | Could read as moving the goalposts unless cold stays primary and both are always shown | **STRONG CANDIDATE** — cheap and honest; it separates the search bound (DERIVED) from detect-to-lock latency, which OptiTrack can meet |
| COSTA, Parallax-PhotonLock, kiranaksh, SanskaarUndale21 (none) | Declared external pointing cue (GPS/INS, ephemeris, OBC) for acquisition and reacquisition | I + **T** (truth-derived): COSTA `fsoc/sim/world.py` L124–144, `require_cue = True` `fsoc/core/pipeline.py` L67 (default in sim); Parallax `fsoctrack/sim.py` L40–41, `session.py` L39, L48–52 (default); kiranaksh `core/orbital.py` L117–157; SanskaarUndale21 `control/search_driver.py` L130–160 (opt-in) | Cue = true LOS + bias + noise (150 px or 0.5–1.5°), used for the search centre and identity gating | None (truth boundary) | Missing by design | #1, #4 | Low to model | Would make ≤ 2 s acquisition trivially reachable for small cue σ | The PS gives a random initial target and no cue; with a cue from truth the acquisition metric no longer measures blind search | **RESEARCH ONLY** — only as an opt-in, labelled "cue σ" sweep showing how acquisition depends on prior quality; never in the default path or PS results |
| Asteria, Manishkumar4652, prasansha06 LAKSHYA (none / MIT) | Hidden truth-driven pointing (initial cue, reacquisition slew, pointing while unlocked) | I + **T**: Asteria `ai-service/simulation/engine.py` L505–527, **L1826–1838 (new)**, L1211–1215; Manish `frontend/src/scene/GimbalCamera.jsx` L139–162; prasansha06 `frontend/simulation_engine.js` L902–914; all default | Gimbal slews onto true target coordinates | Truth boundary (`src/sim/engine.ts`) | n/a | — | — | — | Breaks the truth boundary | **REJECT** — truth leakage |

### C2. Smear, blur and detection (BRIEF §3 items 2, 3, 5)

| Source | Capability | Evidence | Actual technical mechanism | OptiTrack equivalent | Missing / duplicate | Relevant failure it addresses | Integration difficulty | Expected measurable benefit | Risk | Recommended status |
|---|---|---|---|---|---|---|---|---|---|---|
| HORIZON (MIT) | Streak acceptance conditioned on blob photometry | I `simulator/perception/candidate.py` L335–337 (aspect up to 10:1), L384–416 (circularity/radial thresholds relaxed only when SNR ≥ 4 and flux ≥ 200), L466–468 (elongated + low SNR + low radial consistency rejected); default | Shape tolerance granted by the blob's own evidence, not by the commanded slew | Derived smear tolerance from the commanded slew (`detector.ts` L44–47, L124–153); the declared 24 px video allowance is unconditional (BRIEF §3.5) | **Missing** (evidence-conditioned variant); duplicate in purpose | #5 video blur (PTZ bypassed, so the slew is unknown and the derived tolerance cannot be computed); #3 if the allowance's PS-max regression came from noise clusters | Medium: add an SNR/integrated-flux condition to the existing smear branch for video mode only; pre-register thresholds before running | Video detection rate at default (3–15 % today) and the PS-max video that the plain 24 px allowance hurt, both on GT-1 truth; false-lock frames | Threshold tuning can overfit the GT-1 set | **STRONG CANDIDATE** — directly targets the reason the 24 px allowance was not promoted (unconditional elongation) on the video path |
| mustafasidd05 (none) | Slew-coupled directional blur in the renderer | I `disturbance/camera_motion_blur.py` L28–103 (kernel ∝ gimbal angular speed, max 9 px); default | Line kernel along the pan/tilt rate vector | Exposure smear 0.6 × per-frame motion in the renderer (BRIEF §1) | Duplicate (OptiTrack's is larger and physically derived) | — | — | None | — | **REJECT** — duplicate |
| mustafasidd05 (none) | "Streak-tolerant" soft confidence | I `tracking/detect.py` (confidence = brightness·(0.4 + 0.6·circularity)); default | Soft shape penalty, no geometric bound | Geometric smear tolerance (`detector.ts` L124–153) | Duplicate, weaker | — | — | None | Admits any bright blob | **REJECT** — weaker than the derived test |
| PseudoStar (MIT) | BYTE-style second-chance rescue inside the gate | I `src/fsoc_tracker/tracking/config.py` L107–117 (floor 0.1, max 5 in a row), `tracking/tracker.py` L47–50; default | When no candidate passes the primary threshold, a low-confidence in-gate candidate may update the track, for at most N frames | One k·σ threshold everywhere; the gate only bounds the ROI (`detector.ts` L207–242); miss tolerance in seconds (`stateMachine.ts` L203) | **Missing** | #3 PS-max detection 47–72 % and loss 25–71 %; #6 miss tolerance | Medium: second threshold k_low applied only inside the prediction gate; accept only if joint NIS ≤ χ²₂ gate; never counts toward lock entry; capped streak; logged reason code | Target loss % and false-lock frames on the PS-max GT-1 videos and real recording 065047, paired | At σ 20 DN plus 10 % S&P, in-gate noise can be "rescued" and drag the track | **STRONG CANDIDATE** — attacks misses inside an already-valid gate without loosening acquisition |
| COSTA (none) | Forced photometry at the predicted track position | R/I README "Beacon identification" step 2; `fsoc/core/pipeline.py` | Flux measured at every track's predicted position even with no detection | None found (grep "photometry") | Missing | #6; #4 (distinguishes "dark" from "missed") | Medium | Overlaps the rescue row | Biased by background structure | **RESEARCH ONLY** — overlaps the rescue mechanism; useful only if rescue proves insufficient |
| ANVESHA, COSTA, Parallax, beacon-sim, HORIZON (none / MIT) | Matched filter (Gaussian or box) before an MAD/CFAR threshold | I ANVESHA `search/belief.py` L157–191 (Pd model), `perception/detectors.py`; Parallax README L18–20; beacon-sim README; default in each | Correlate with a beacon-sized kernel, threshold at k·MAD | σ-clipped background and per-pixel k·σ, then components (`detector.ts` header) | Missing | #3 detection 47–72 % at σ 20 DN (only if misses are SNR-limited) | Low–medium; a smear-shaped kernel along the commanded slew is the variant that matches #2 | Detection rate in PS-max frames where truth places the beacon inside the gate | If PS-max misses are gate-limited (jitter moves the beacon out of the ROI), it adds cost for no gain; cost also matters for #7 | **RESEARCH ONLY** — first split PS-max misses into SNR-limited and gate-limited using GT-1 truth |
| IRODOV (none) | CNN detector trained with motion-blur augmentation | I `include/fsoc/ai_frame_synth.hpp` L99–103; `models/MODEL_CARD.md` L94: detect rate **0.44** on blurred positives (SOURCE-REPORTED) | TinyBeaconNet with 3–11 px blur augmentation | Classical detector; ML verifier in SHADOW | Duplicate stage (REC-A1) | #5 | High | Its own number shows low recall | — | **REJECT** — the source's own evidence shows it does not solve blur |

### C3. Jitter and platform motion (BRIEF §3 item 3)

| Source | Capability | Evidence | Actual technical mechanism | OptiTrack equivalent | Missing / duplicate | Relevant failure it addresses | Integration difficulty | Expected measurable benefit | Risk | Recommended status |
|---|---|---|---|---|---|---|---|---|---|---|
| beacon-sim (MIT), ANVESHA (none) | Simulated IMU/gyro feed-forward of platform motion and LOS jitter | I + **T**: beacon-sim `sim.py` L93–96 (true platform rate + noise), L101–103 (jitter σ shrunk to 15 %), L167 (jitter estimate = **true** jitter + noise); `config.py` L77 `imu_aid = True` (default). ANVESHA `config.py` L85–87, L152; `pat/supervisor.py` L135–146 (default) | The simulator hands the tracker most of the injected disturbance as a "sensor" | None in `src/` (grep "imu\|gyro") | Missing | #3 (would beat the 16.33 px jitter floor by assumption) | Low to fake, meaningless to measure | SOURCE-REPORTED by beacon-sim: SIH-MAX mean error 4.1 px with the "IMU", 27.6 px without | The PS defines jitter as a frame disturbance with no IMU; reporting it would be truth leakage under another name | **REJECT** (simulation) — the gain is the assumption |
| (idea from the same rows, applied to OptiTrack's rig) | Real phone-gyro feed-forward on the hardware path | No competitor has it on hardware | Fuse the phone's measured gyro rate into the pointing loop | Hardware backend: phone camera → ESP32; gyro use not found | Missing | #8 hardware; #3 on the real rig only | High: needs the photon-to-motion latency (not measured, BRIEF §2) and time alignment | Pointing error on the rig under hand-induced motion | Without measured latency it can add phase error | **RESEARCH ONLY** — only after photon-to-motion latency is measured |
| SAT (MIT) | Ego-motion (common-mode) compensation for target designation | I `src/tracking/priority.hpp` L55–95 (median apparent velocity of static sources), `priority.cpp` L45–60; scored as one weighted term | Static clutter shares one apparent velocity; subtracting it recovers each source's own motion | Physical-plausibility gate `REJECT_IMPLAUSIBLE`; no background-feature motion estimate (grep "registration\|ego") | Missing | #3 (image-only platform-rate estimate); REC-B2 designation | Medium | Only when the scene has static sources; the PS scene does not by default | No static features means it is not measurable; a moving decoy is not separated (its own README) | **RESEARCH ONLY** — useless on the default PS scene |
| HORIZON (MIT) | Association gate widened by estimated speed | I `simulator/perception/candidate_matcher.py` L129–130; `consistency_features.py` L45–46 | Gate radius × (1 + v/v_ref) | Joint NIS gate from the Kalman covariance, which already carries velocity uncertainty | Duplicate | — | — | — | — | **REJECT** — duplicate of the covariance gate |

### C4. Reacquisition after a curved occlusion (BRIEF §3 item 4)

| Source | Capability | Evidence | Actual technical mechanism | OptiTrack equivalent | Missing / duplicate | Relevant failure it addresses | Integration difficulty | Expected measurable benefit | Risk | Recommended status |
|---|---|---|---|---|---|---|---|---|---|---|
| SAT (MIT), SanskaarUndale21 (none); also AstraLock-X (MIT, CV/CA), HORIZON (MIT, IMM-EKF) | IMM with a coordinated-turn (CT) model | I SAT `src/tracking/imm.hpp` L1–48 (CV/CA/CT, turn rate ω from the combined state, opt-in); SanskaarUndale21 `perception/imm_tracker.py` L1–31 (CV/CT/random-walk, 5-state with ω) | During an outage the CT mode keeps rotating the velocity vector, so the prediction follows the curve instead of the tangent | CV Kalman + bounded Q (`src/sim/estimator.ts`); IMM kept EXPERIMENTAL "until a manoeuvre stratum fails" (REC-C2) | **Missing** | **#4**: figure-8 reacquisition 1.87 s, failing because the target leaves the warm search window after a curved occlusion | Medium–high: CT model (ω state) or a CV/CT IMM in the estimator; the warm-search ellipse then follows the CT prediction | Reacquisition time and ≤ 1 s share on the figure-8 occlusion stratum, paired | Mode-switch transients; ω is poorly observable before the occlusion; no competitor shows a reacquisition benefit (none found) | **STRONG CANDIDATE** — BRIEF §3.4 is the manoeuvre-stratum failure REC-C2 named as its promotion trigger; test first a cheaper variant that bends the warm ellipse along the estimated turn |
| AstraLock-X (MIT) | 19-point covariance-scaled local pattern in RECOVER | I `search.ts` L253–299; `config.ts` L388 (0.15 s per point); default | Centre, 6 at half radius, 12 at full radius; radius = k·σ clamped | Warm pass over the retained posterior ellipse, ordered by the posterior (`searchSupervisor.ts` L150–175) | Duplicate | #4 (same window problem) | — | None beyond the existing warm search | — | **REJECT** — duplicate |
| PseudoStar (MIT) | Five-phase loss search (local → covariance → velocity-projected → spiral → global) | I `tracking/search.py` L1–16, L79–88 | Fixed phase timeouts | Warm → cold supervisor with planner bounds | Duplicate | #4 | — | — | — | **REJECT** — duplicate |

### C5. Throughput, ground truth, designation, handoff, hardware (BRIEF §3 items 7–9)

| Source | Capability | Evidence | Actual technical mechanism | OptiTrack equivalent | Missing / duplicate | Relevant failure it addresses | Integration difficulty | Expected measurable benefit | Risk | Recommended status |
|---|---|---|---|---|---|---|---|---|---|---|
| SAT (MIT); compare VirtuPAT, ASTRAQ, FSOC Track Lab (none) | Decode decoupled from processing; per-stage profiling found the crop, not the decode, to be the cost | I/R SAT README L140–152, `docs/SAT-DESIGN.md` L287, L439 (decode thread + ring buffer; native C++, 10.8 ms p50 at 2000×2000, SOURCE-REPORTED). The browser competitors all use seek → drawImage → full-frame `getImageData` (VirtuPAT `src/sim/videoSource.js` L233–270; ASTRAQ `web/src/hud/VideoBench.tsx` L171–220; FSOC Track Lab `src/services/videoSource.ts` L164) | Pipelining and measuring each stage | Benchmark Lab per frame: seek with `requestVideoFrameCallback` wait (up to 250 ms), `drawImage` of the full frame, full RGBA `getImageData`, worker call (`src/components/benchmark/BenchmarkRunner.tsx` L185–205) | Missing (no stage profile, no pipelining); no browser competitor does better | **#7** hosted Benchmark Lab 14.2 FPS at 2000×2000 | Medium: profile seek / readback / transfer / detect first. Then sequential decode (WebCodecs `VideoDecoder`, or play-through with frame callbacks instead of a seek per frame); transfer the luminance plane only; ROI readback once locked (keep full frame while acquiring) | Benchmark Lab wall FPS at 2000×2000 on the hosted path (today 14.2 FPS, MEASURED) | Frame-exactness must not regress (the current seek gives frame-exact metadata checks); browser support varies | **STRONG CANDIDATE** — the measured path does a full-frame readback and a seek per frame; profile first. Engineering only; no competitor code involved |
| HORIZON (MIT) | Synthetic square-beacon MP4 with truth CSV + evaluator | I `scripts/generate_square_beacon_video.py`; `scripts/evaluate_isro_video.py` L228–230 (RMSE only on detected, non-occluded frames), **L273–274 (fallback 0.033 s / 0.067 s when no acquisition or reacquisition happened)**; no smear in the generator | Exact-truth rendering, then post-hoc scoring | GT-1 (`benchmarks/gt-ps-v1/`); reference scorer (`src/lib/fsoc-scout/reference-scoring.ts`) | Duplicate | #9 synthetic part | — | None | Its defaults hide failures | **REJECT** — duplicate; it is also a pattern to avoid (never default a missing event to a number) |
| RADIX, kiranaksh, ANVESHA, SAT, HORIZON (none / MIT) | Truth-CSV sidecar scoring for MP4 | I RADIX `fsoc_tracker/pipeline.py` L60–106, `audit_exporter.py` L169–173; kiranaksh `core/simulator.py` L371–442; ANVESHA `anvesha/video/runner.py` L17, L116–183 | `frame,x,y` sidecar; N/A without truth | Benchmark Lab reference loading (REC-M1) | Duplicate | #9 | — | None | — | **REJECT** — duplicate |
| COSTA (none) | "Realistic" synthetic field clips with truth (textured scenes, handheld shake, rolling auto-exposure, H.264, glints) | I `tools/make_demo_video.py` L1–14; presented in its README under "Real footage" | Synthetic clips that mimic phone video, with exact truth | GT-1 (PS geometry), `scripts/make-demo-videos.mjs` (no truth sidecar), `scripts/ml/make-synthetic.mjs` | Partly missing (phone-like artefacts with truth) | #9 (interim stress set; it is not real truth) | Medium | Lets the real-video path be scored on phone-like artefacts with known truth | Can be mistaken for real truth, as COSTA's README presents it | **RESEARCH ONLY** — useful as a labelled stress set; GT-0 human review of real recordings stays the fix for #9 |
| SAT (MIT) | Closed-loop video "screen" mode: a virtual camera crops a 2000×2000 MP4 at the true boresight | R/I `docs/SAT-DESIGN.md` L457 | Search and tracking exercised on recorded video, PTZ in the loop | Benchmark-2 is PTZ-bypassed, per the PS | Missing | #1, #5 on recorded media | Medium | Acquisition and search measurable on recorded screen videos | Not a PS Benchmark-2 mode; easy to confuse with it | **RESEARCH ONLY** — a rehearsal tool, not a PS metric |
| SAT (MIT), Lakshya (WEB), Manishkumar4652 (MIT, **T**) | Several beacons and a designated target | I SAT `src/tracking/priority.cpp` L30–66 (SNR, stability, centrality, age, ego-motion-compensated motion, speed bound); WEB-1002 1–5 beacons, priority Closest/Brightest/Manual; Manish designation by truth match (`backend/app/main.py` L541–590) | Weighted candidate priority; operator choice | `target.count: z.literal(1)` (REC-B2) | Missing | REC-B2 (Functional Objective "designated moving target"; optional PS row 8) | Medium (off by default; operator-designated, kept by the existing gates) | Designation retention with a second beacon present; false switches | SAT's own README reports decoy and clutter failures | **STRONG CANDIDATE** — unchanged from REC-B2 item 4; SAT adds a concrete score design and a measured failure to avoid |
| SAT (MIT); AstraLock-X (MIT); SanskaarUndale21 (none) | Coarse-to-fine handover criterion | I SAT `docs/RESULTS.md` L473–489 (RMS < capture/3 for 30 frames; 20/20 clean, **0/20 at ±20 px/frame**, SOURCE-REPORTED); AstraLock-X `evidence.ts` L373–403 (σ, rate, residual, quality held 1 s, hysteresis); SanskaarUndale21 `control/run_loop.py` L108–115 | Readiness flag against a modelled fine-sensor capture radius | None (REC-F3) | Missing | Handoff (no PS row) | Low as an envelope label: the 16.33 px jitter floor vs capture/3 decides feasibility in closed form | A CALCULATED "handoff infeasible under row 23" statement; no PS metric moves | Parity feature with no PS row | **RESEARCH ONLY** — at most a derived envelope line; SAT's 0/20 confirms the floor argument |
| COSTA, ASTRA-Track, LumiTrack (none) | Serial servo pan/tilt heads | I COSTA `firmware/fsoc_pantilt/fsoc_pantilt.ino`, `fsoc/io/servo.py`, `tools/hw_check.py` L137–160; ASTRA-Track `firmware/arduino_gimbal_controller.ino`, `astra_track/io/ptu_interface.py` L128–165 (the VISCA adapter at L86–94 sends a fixed zero-position template); LumiTrack `backend/app/services/serial_driver.py` (prints when no port) | Open-loop angle commands; no encoder or measured pose | ESP32 rig with measured calibration (tilt 0.78° RMS) and 9,466 closed-loop frames (REC-P1) | Duplicate; OptiTrack has more | #8 | — | None: no competitor reports closed-loop, latency or pointing measurements | — | **REJECT** — nothing measured to learn from |
| SAT (MIT) | Independent derivation of the cold-acquisition bound and the 16.33 px jitter floor | I/R `docs/RESULTS.md` L57–79 | Closed-form bounds | `src/sim/envelope.ts` (jitter floor, coverage bound) | Duplicate | — (bears on the novelty claim) | — | None for performance | It weakens any claim that OptiTrack's envelope is unique | **REJECT** (as integration) — record it as prior art for the envelope framing |
| SanskaarUndale21 (none) | User-algorithm plug-ins, compared on fixed seeds | I/R `algorithms/api.py`, `user_algorithms/` (3 examples), web upload (README) | Swap detector, tracker or controller classes at run time | CGT A/B arms are internal | Missing | None measured | Medium | None on a PS metric | Code upload is an attack surface on a hosted site | **REJECT** — no measured weakness |
| Lakshya (WEB-1002), HORIZON, mustafasidd05, Asteria | Unreferenced or default-filled scorecards: FPS "Pass" before any frame, "Lock retention ≥ 85 %" row, offset-from-centre "error", fallback acquisition times | WEB-1002 (Reports table); HORIZON `evaluate_isro_video.py` L273–274; mustafasidd05 `tracking/state_machine.py` L321–327 | — | Core vs wall FPS, NOT VERIFIED without truth, PS-19 N/A without a loss (REC-K6, K7) | n/a | — | — | — | — | **REJECT** — patterns to avoid, already guarded |
| AstraLock-X (MIT), COSTA (none), Orbi (none) | Coded / blink beacon identity | I AstraLock-X `config.ts` L410 ("Off by default"); COSTA README "Beacon identification" (on by default) | Temporal signature identity | None (REC-B1, F52) | Missing by decision | Designation against decoys only | — | — | The PS beacon is a static spot | **REJECT** — unchanged (F52) |

**Counts:** 35 ledger rows in five groups. **MUST INTEGRATE: 0** — no competitor capability found here is required for PS compliance and missing from OptiTrack. STRONG CANDIDATE: 8. RESEARCH ONLY: 10. REJECT: 17.

---

## 4. What changed since the 2026-10-01 audit (corrections recorded append-only)

### New repos (not in REC / ACC / GAP / RAW)

| Repo | First seen | Why it matters |
|---|---|---|
| codebyAtharva09/**Anvesha** | created 2026-09-30 | Adaptive FOV search and a detectability-aware belief planner; its ablation attributes ≤ 2 s acquisition to zoom |
| thirumani-vihaan/**beacon-sim** (MIT) | 2026-09-30 → 10-01 | Claims all PS maxima pass, but via a truth-rendered wide-field sensor and a truth-derived "IMU" |
| dhruv-agarwal-cse/**Parallax-PhotonLock** | 2026-09-30 | Truth-derived telemetry cue; says blind ≤ 2 s and PS-max stress are not solved |
| Kaushal2644/**Aurya** | 2026-09-29 → 30 | Scan-and-freeze on first candidate |
| ishwar-prog/**COSTA** | pushed 2026-09-30 | Truth-derived GPS/ephemeris cue by default; blink identity; Arduino head; synthetic "real footage" |
| ka1rav6/**SAT** (MIT) | 2026-09-21/24 (missed by earlier sweeps) | Same envelope bounds as OptiTrack, derived independently; two acquisition metrics; handover 0/20 under jitter |
| geethika-sandireddy/**kiranaksh** | 2026-09-29 | Truth-derived ephemeris prior despite a "zero leakage" claim |
| Ujjwal-Qubit/**SANKET**, SanskaarUndale21/SIH26169, DSingh256/**VirtuPAT**, prasansha06/**LAKSHYA**, Yash12b/**PseudoStar** (MIT), Jeevith-Devs/**ASTRA-Track**, kartikgupta372/LumiTrack | 2026-09-09 → 09-30 | See (b); PseudoStar's in-gate rescue is the useful mechanism |
| MakadiyaHarsh/SIH26169-ASTRAQ | 2026-09-30 | Same source as rangala ASTRAQ under a proprietary "All Rights Reserved" licence |

**Updated:** HORIZON (12 commits 09-26 → 10-02: synthetic-truth video benchmark, GT datasets, exe); Asteria (09-30: truth-slewed reacquisition).

**Gone:** Atulya returns 404.

### New capabilities seen

- Brake-on-first-candidate (Aurya).
- Dynamic FOV for search (ANVESHA).
- In-gate low-confidence rescue (PseudoStar).
- Photometry-conditioned streak acceptance (HORIZON).
- A coordinated-turn IMM (SAT, SanskaarUndale21).
- Two labelled acquisition metrics (SAT).
- Three ways of reaching ≤ 2 s / PS-max results by adding information the PS does not provide: truth-derived cues, a truth-rendered wide-field sensor, a truth-derived "IMU".

### Corrections to the earlier audit

| Earlier row | Earlier statement | Correction (evidence) |
|---|---|---|
| REC-P1; GAP "Physical hardware in the loop" (MK = R) | Manishkumar4652 claims physical HIL in its README | The README claims a **software** "HIL simulation surrogate" that replaces the gimbal with WebGL actuators (README L48–53). There is no physical claim. |
| REC-D4 (Manishkumar4652) | Truth-matched association (`main.py:541`) | Also truth-driven **pointing** whenever the filter is inactive (`GimbalCamera.jsx` L139–162). GAP's "search E" is wrong: the raster config is stored but no search motion exists. |
| REC-D4 (Asteria); ACC Asteria row | Truth cue at start and at TRACK handover | Since 2026-09-30 reacquisition also slews to the current true position (`engine.py` L1826–1838). |
| GAP "Pixel detection feeding the loop" FT = "?"; REC-H1 note on FSOC Track Lab's own 0 % lock at PS-max jitter | Not established | **T:** the default "Conventional" detector centres on the true projected beacon pixel and never reads the image (`beaconDetector.ts` L28–41, L95; `App.tsx` L78). The calibration notes come from a noise model around truth. |
| REC-G3, REC-B1; ACC AstraLock-X rows | Mahalanobis-ordered prior and coded identity listed as implemented (I V) | Both exist but are **off by default** (`config.ts` L379 `prior: null`; L410 "Off by default"). |
| RAW §1.2 / GAP (FreidaBR, "MEDIUM, not inspected deeply"); RAW claim 8 | Python + web prototype | Python uses the **true** error for ACQUIRE→TRACK (`simulation.py` L156–160, `state_machine.py` L59); FOV 60°; no search. The web prototype is a mock (truth + noise, random detections, random recovery times). |
| RAW §1.1 (xarjunpatil listed with prior-research repos) | An SIH26169 implementation | A generated template labelled "Landslide & Slope Stability GIS" with random-number telemetry; not a tracker. |
| REC §1.1, REC-M1, REC §6 last row (Lakshya "Centroid offset" UNRESOLVED) | Basis unknown | **For a user-loaded video it cannot be truth-scored:** Benchmark mode exposes only a video file input (DOM). It is still UNRESOLVED for the four built-in scenarios. New: Reports labels the log "Boresight offset"; FPS shows "Pass" before any frame; a non-PS "Lock retention ≥ 85 %" row. |
| GAP "MP4 scored against independent truth" HZ = "?" | Unknown | Now **I** with synthetic truth, but RMSE excludes missed frames and missing events default to 0.033 s / 0.067 s (`evaluate_isro_video.py` L228–230, L273–274). |
| GAP §4 "Nobody has a physical pan-tilt closed loop" | No hardware code | COSTA, ASTRA-Track and LumiTrack now ship serial servo code. Still nobody reports a measured closed loop, latency or pointing error. |
| REC-C3, C4, D1, D3, G3, K3, N1, S2 (Atulya sources) | Code read 2026-09-23/29 | The repo is no longer public; these citations cannot be re-verified. |
| REC-C2 (IMM "promote only if a manoeuvre stratum fails") | No such failure recorded | BRIEF §3.4 now records one (figure-8 reacquisition 1.87 s after a curved occlusion), so the trigger is met. See C4. |

---


## 5. Integration review (the integrating session's cross-check against the literature and verified internal findings)

Three of the strand's recommendations change once the verified internal findings are applied:
- `docs/phase4b/CORRECTIONS_AND_NEW_FINDINGS.md` C2, C4 and C6;
- the tracking strand's re-analysis, `docs/phase4b/raw/LIT_TRACKING_TBD_LATENCY.md` §0.

| Ledger row | Strand status | Status after review | Why |
|---|---|---|---|
| Coordinated-turn IMM for the curved-occlusion failure (SAT, SanskaarUndale21) | STRONG CANDIDATE | **RESEARCH ONLY**, after [E1] | The re-analysis gives a 180 px prediction error at reappearance with a CT model (26 px with an ideal CA state). The measured cause is the fixed 2.6 s coast timer with a gate that excludes the visible beacon (C6). |
| Freeze the scan on the first candidate (Aurya) | STRONG CANDIDATE | **Reframed** as "fast pull-in after the first confident detection" (STRONG CANDIDATE) | With the derived tolerance the beacon is already accepted in its first visible frame (C2). The 1.03–1.10 s handover is the centring requirement of the lock (`lockEnter` 0.11°) from ≈ 1.75° off-centre. Freezing the camera does not centre the beacon. |
| In-gate low-confidence rescue (PseudoStar) | STRONG CANDIDATE | **RESEARCH ONLY**, after [H1] and [G1] | PS-max misses are mostly gate-limited (the ROI is sized from state σ only, C5). A rescue inside a too-small gate cannot recover a beacon outside it. |
| Photometry-conditioned streak acceptance (HORIZON) | STRONG CANDIDATE | STRONG CANDIDATE (unchanged) | Consistent with the trailing-loss literature (SNR part vs algorithm part) |
| Adaptive FOV (ANVESHA) | STRONG CANDIDATE | STRONG CANDIDATE, opt-in, envelope first (unchanged) | The only route found past the DERIVED blind ceiling; the PS default FOV is 4° × 3° |
| Two labelled acquisition metrics (SAT) | STRONG CANDIDATE | STRONG CANDIDATE (reporting; cold stays primary) | Unchanged |
| Pipelined Benchmark Lab (SAT idea; internal profile) | STRONG CANDIDATE | STRONG CANDIDATE (unchanged) | Unchanged |
| Multiple beacons + designation (SAT, Lakshya, REC-B2) | STRONG CANDIDATE | STRONG CANDIDATE (optional PS row; off by default) | Unchanged |

**Added by the review** (not competitor capabilities): the innovation-covariance ROI, jitter-as-measurement-noise, coverage-triggered gate widening, the gated full-frame re-entry and the smear-cap fix. See `docs/PHASE4B_FEATURE_SHORTLIST.md`.

## 6. Cross-cutting finding

**Cross-cutting finding for the decision:** every competitor that reports ≤ 2 s acquisition from a random start, or passing results at PS-max jitter, does so by one of four routes:
- a truth-derived cue (COSTA, Parallax, kiranaksh, Asteria, Manishkumar4652, prasansha06);
- a truth-rendered extra sensor (beacon-sim wide field, beacon-sim/ANVESHA "IMU");
- a wider FOV (ANVESHA);
- a bounded spawn near the boresight (SanskaarUndale21).

The two teams that state the bounds plainly (SAT, Parallax) report that blind ≤ 2 s acquisition and PS-max are not met. This is consistent with OptiTrack's DERIVED ceiling and jitter floor.

**SAT also derives the same two bounds independently**, so they should be presented as shared engineering facts, not as OptiTrack-unique invariants (see BRIEF §4's lesson on derived invariants).


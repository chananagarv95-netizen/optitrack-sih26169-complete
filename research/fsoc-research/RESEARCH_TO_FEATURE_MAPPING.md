# Research → Feature Mapping

Date 2026-09-29. Research only. Sources are marked **VERIFIED** (we opened the primary source in this session), **PRIOR-VERIFIED** (verified in the 23-Sep OptiTrack studies, links there), or **CITED-ONLY** (named by Gemini/Perplexity; not opened by us).

## 1. The four sources

| Source | What it is | Files |
|---|---|---|
| A — SIH26169 | Official PS text: 25 parameter rows, 8 functions, 5 deliverables, 4 evaluation stages (20/30/30/20) | `~/Downloads/26169.pdf`; preserved copy `docs/audit/ps26169-.../official.txt` |
| B — Existing OptiTrack research | National strategic study, SAC mentor strategy, compliance matrix, gap analysis, Phase 0–2.5 evidence, HW qualification report | `~/Downloads/OptiTrack_*_2026-09-23.md`, `OptiTrack-RED-DEMO-phase2…/docs/**`, `SOFTWARE-FINAL-SOFTWAREONLY/*.md` |
| C — External sweeps | Gemini deep research (pasted in chat), Perplexity files (`~/Downloads/OPTITRACK_*` 03:05), and our own independent GitHub/YouTube sweep | `_raw/INDEPENDENT_GITHUB_YT_FINDINGS.md`, [COMPETITOR_VIDEO_INSIGHTS.md](COMPETITOR_VIDEO_INSIGHTS.md) |
| D — Papers / mentor concepts | Estimation, acquisition, qualification literature; mentor records | table §3 |

## 2. Unified evidence graph (PS §6 — ten questions per capability)

Q1 satisfies a PS row · Q2 robustness · Q3 measurable performance · Q4 demonstrability · Q5 judge understanding · Q6 engineering artefact · Q7 student-feasible · Q8 testable · Q9 evidence producible · Q10 fits existing architecture. **Y** yes · **P** partly · **N** no. The "Sources" column says which of A/B/C/D point at it.

| Capability | Sources | Q1 | Q2 | Q3 | Q4 | Q5 | Q6 | Q7 | Q8 | Q9 | Q10 | Edge to PS row / measured failure |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Two-gate association + adaptive R/Q (T1-A) | A, B (measured), C (both), D | Y | Y | Y | Y | Y | Y | Y | Y | Y | Y | PS-16/17/18/23; jitter-5/10/15/20, real_0010/0011 TRACKER_STATE |
| Estimate-based, time-based lock (T1-B) | A, B, D | Y | Y | Y | P | Y | Y | Y | Y | Y | Y | PS-17/18; video single-miss → DEGRADED |
| Posterior-retaining warm/cold search (T1-C) | A, B, C (both), D | Y | Y | Y | Y | Y | Y | Y | Y | Y | Y | PS-16/19; linear acq 2.33 s, dropout-1s 1.033 s |
| PS Feasibility Envelope (T1-D) | A, B (mentor §13), D | Y | P | P | Y | Y | Y | Y | Y | Y | Y | PS-16/17/19 feasibility |
| PS campaign + paired A/B (T1-E) | A (30 % Benchmark-1), B, C (Perplexity) | Y | P | Y | Y | Y | Y | Y | Y | Y | Y | PS-16…20, DEL-05 |
| ROI median for impulse noise | A, B (measured) | Y | Y | Y | P | P | P | Y | Y | Y | Y | PS-21; salt-raw 655 px |
| Standalone executable / manual / report | A | Y | N | N | Y | Y | Y | Y | Y | Y | Y | DEL-01 FAIL, DEL-03/04 |
| Coarse-to-fine handoff flag | B, C (Perplexity), D | P | P | P | Y | Y | Y | Y | Y | P | Y | PS background text (coarse → fine) |
| Image-feature R model (real video) | B (mentor C2), D | Y | Y | Y | P | P | Y | Y | Y | P | Y | Benchmark-2; real_0010 blur/saturation misses |
| HW bench + measured latency lead | B | N (software PS) | Y | Y | Y | Y | Y | P | Y | P | Y | none directly; technical-evaluation credibility |
| Disturbance observer | C (Gemini) | N | P | P | P | P | P | P | P | P | N | none — see rejection |
| IMM | C (Gemini), D | P | P | P | N | N | P | P | Y | P | P | only if manoeuvre strata still fail |
| CCSDS/SDA "compliance" | C (Gemini) | N | N | N | N | P | N | Y | Y | N | P | none |
| YOLO detector | C (competitors) | P | N | N | P | P | N | P | Y | P | N | detector not the bottleneck |

## 3. Paper / concept → integration table (PS §7)

| Concept | Reference (status) | Core idea | OptiTrack integration point | PS value | Expected measurable benefit | Complexity | Verification | Evidence needed |
|---|---|---|---|---|---|---|---|---|
| Uncertainty-aware PAT | Kaymak et al. 2018, *IEEE Commun. Surveys & Tutorials* ATP survey (CITED-ONLY via Perplexity); national study §6 | Coarse stage should hand a bearing **and** its uncertainty onward | estimator output contract; T2-1 handoff | Technical evaluation | fewer premature "LOCKED" handoffs (sim) | Low | handoff-failure count vs fixed-pixel rule | paired sim runs |
| Covariance consistency | Bar-Shalom, Li & Kirubarajan, *Estimation with Applications to Tracking and Navigation*, 2001 (textbook) | Filter must be neither over- nor under-confident; test with NIS/NEES | T1-A monitor; T1-E campaign | PS-17/18 robustness | % windows CONSISTENT; NEES across seeds within χ² interval | Low | seeds as independent trials | per-seed NIS/NEES table |
| NIS/NEES under gating | Barak Or, "Selection-Induced Contraction of Innovation Statistics in Gated Kalman Filters", arXiv 2512.18508 (v3 23 May 2026) (**VERIFIED**, preprint) | Post-gate NIS is contracted; nominal χ² no longer holds after gating/NN association | log NIS **before** gating (T1-A step 2) | Honest diagnostics | removes a biased statistic from reports | Trivial | compare pre- vs post-gate NIS histograms | histogram in report |
| Adaptive noise estimation | Mehra, IEEE TAC 15(2) 1970; Mohamed & Schwarz, J. Geodesy 73, 1999 (textbook-level, not re-opened) | Estimate R (or Q) from windowed innovation covariance | T1-A step 4 | PS-23 jitter, PS-18 loss | accepted-true-detection rate vs J | Low–Med | jitter sweep, 20 seeds | before/after table |
| Manoeuvre handling | Singer, IEEE TAES 1970; OptiTrack-HW `tracker/filter.py` + `state_machine.py` (**VERIFIED** in our code) | Large but plausible innovation → open covariance | T1-A step 3 (port) | PS-18, real-video lock | lock retention on manoeuvre strata | Low | step-acceleration test | paired sims + dev clips |
| Uncertainty-driven search | Hechenblaikner, *Applied Optics* 60(13) 2021 / arXiv 2202.00784 (**VERIFIED**) — search/jitter analysis; Bashir & Alouini, arXiv 2001.04010 (**VERIFIED**) — adaptive spiral/shotgun | Search effort should follow the uncertainty distribution; jitter tolerance can be derived analytically | T1-C warm search | PS-16/19 | P(reacq ≤ 1 s) | Med | paired policy comparison | intervals per stratum |
| Setting mismatch caveat | same two papers | Both analyse a **narrow beam footprint** search; a camera sees a whole FOV rectangle | pitch = FOV extent, not beam width | — | avoids a wrong model | — | — | stated in report |
| Warm vs cold start | SDA OCT Standard 4.0.0, OCT-016 (≤ 100 s; warm start = no manoeuvre since last track, low propagation error) (**VERIFIED** by search) | Different search when a recent posterior exists | T1-C naming | Clarity | — | Trivial | — | — |
| Acquisition envelope | Mentor study §13.2–13.4 (coverage bound, catch-up time) | Some starts are geometrically unreachable in 2 s | T1-D | PS-16/19 | contradictions = 0 | Low | unit + campaign | labelled grid |
| Failure boundary / falsification | Simulation falsification literature (PRIOR-VERIFIED, national study §6); mentor §13.7–13.8 | Search for failures, then confirm on unseen runs | T2-4 | PS benchmarking | reproducible boundaries | Med | confirmation set | boundary + CI |
| Self / boresight calibration | TBIRD PAT calibration NTRS 20210026049 (PRIOR-VERIFIED) | Identify few observable parameters, validate held-out, roll back if bad | OptiTrack-HW `calibrate.py` profiles | Tech eval | residual reduction | Med–High (hardware) | held-out motion | profile + residuals |
| Disturbance estimation (DOB) | Optica / MDPI DOB papers (CITED-ONLY via Gemini) | Estimate and cancel base disturbance from plant model mismatch | none on virtual plant | none | — | High | — | — (rejected) |
| Latency-aware prediction | OptiTrack-HW README "Why the latency lead is OFF" (MEASURED in sim) | Lead by latency only when the pose model is right | HW `lead_fraction` | none directly | stability vs lag | Low once measured | stationary-laser RMS | bench data |
| Actuator-aware control | existing `actuator.ts` limits, HW pose model | Commands respect rate/accel limits | already done | PS-13/14 | — | — | existing tests | exists |
| Coarse-to-fine handoff | Mentor §22.4 inequality | \|ê\| + kσ + bias + \|ė\|τ < capture half-width | T2-1 | Tech eval | handoff false-accepts | Low | sim | paired |
| Robust centroiding | Stanford GF thesis; MDPI sub-pixel (CITED-ONLY via Gemini) | Gaussian fit / IWCG | detector (experimental) | PS-17 marginally | only if centroid error dominates | Med | sim sweep vs truth | error budget |
| Confidence calibration | Mentor §11 (reliability/coverage) | A "confidence" must match observed frequency | T1-A ellipse coverage; ML shadow | Tech eval | ellipse coverage at 50/90/99 % | Low | seeds | reliability table |
| Scan-pattern optimisation | Bashir & Alouini; Hechenblaikner | Pattern parameters trade speed vs holes | T1-C pitch/overlap | PS-16/19 | coverage time | Low | geometric test | table |
| Qualification methodology | Mentor §13.7 (zero-failure bound 1 − 0.05^{1/n}); Phase 2 frozen protocol | Binomial/bootstrap intervals, frozen protocol, held-out | T1-E | Benchmarks 1 & 2 | CIs on every PS row | Low | recompute from logs | campaign report |
| Reproducible experimentation | existing hashes/replay; Atulya "common exogenous streams" (PRIOR-VERIFIED) | Same disturbance history for both policies | T1-E paired runs | A/B credibility | paired deltas | Low | determinism test | hashes |

## 4. Gemini vs Perplexity — cross-check (PS §2)

### 4.1 Where they disagree

| Topic | Gemini | Perplexity | Our finding / decision |
|---|---|---|---|
| Competitor code depth | Named repos with YOLO, physics engine, ThreeJS | "Most SIH26169 repos are thin stubs or private" | Independent sweep: **≥ 45 public SIH26169 repos, ≥ 10 substantial** (AstraLock-X, Atulya, HORIZON, Asteria, FSOC Track Lab, IRODOV, ASTRAQ, RADIX…). Perplexity is contradicted; Gemini named several handles wrongly (§4.3) |
| DOB | Tier 2 ADOPT | not proposed | **REJECT** on the virtual plant (circular; modes above Nyquist); experimental only on hardware with rate feedback |
| Standards telemetry (CCSDS TDM, SDA OCT) | Tier 1 | not proposed | **REJECT** as compliance claim; SDA OCT-016 verified as ≤ 100 s — 50× looser than PS-16. Borrow warm/cold vocabulary only |
| Beaconless / low-SNR | REJECT | Tier 2 experimental | **REJECT** beaconless; low SNR is already inside the PS atmosphere/noise envelope |
| Search method | Archimedean spiral inside the covariance ellipse | adaptive spiral / shotgun (Bashir–Alouini) | **ADAPT**: ellipse-bounded predicted-centre spiral (warm) + FOV-spaced spiral (cold); both papers model beam footprints, so pitch comes from the camera FOV |
| Web UI | "Reject web UIs — async latency invalidates control testing" | endorses browser mission cockpits | Neither applies directly: OptiTrack's loop runs in the engine/worker on a source clock; the browser only displays. The real issue is **DEL-01 (no standalone executable)** |
| IMM | ADAPT / Tier 3 | not proposed | **EXPERIMENT** only if bounded Q inflation fails on manoeuvre strata |
| Centroiding | "Missing; adopt Gaussian fit / IWCG" | "simple centroiding suffices" | OptiTrack already has sub-pixel intensity-weighted centroid (0.08–0.7 px mean sim error). Keep; GF/IWCG experimental |
| Coarse-to-fine hooks | not proposed | Tier 1 | **Tier 2** (small, but no PS row scores it) |
| Quadrant-detector emulation | not proposed | Tier 2 | **REJECT** |

### 4.2 Where they agree — and whether the evidence holds

| Shared claim | Verified? | Note |
|---|---|---|
| Reject YOLO/deep detector as a core | Yes | OptiTrack evidence: detection is 100 % in jitter-5 and combined-moderate, yet only 59.6 % / 56.3 % of frames are accepted and the loop fails — the loss is in gating/supervision, not detection (`experiments/jitter-5.json`, `combined-moderate.json`) |
| Reject RL, event cameras, orbital/TLE, point-ahead, link budget, phase screens | Yes | Same conclusion as B, with B's quantitative reasons |
| Adopt NIS-based supervision | Yes, **but** both mis-state OptiTrack's status: it already has a per-axis NIS gate (`KALMAN.nisReject = 25`). The gap is that the NIS gate is the *only* identity test and there is no consistency monitor |
| Adopt uncertainty-driven reacquisition | Yes | Prior study notes Atulya already has a covariance-shaped scan — this is *not* novel in the field |
| Disturbance-rich benchmarks with metrics | Yes | OptiTrack already has 38 diagnostic scenarios and a 12-trial validation lab; gap = multi-seed, CIs, paired |

### 4.3 Gemini claims that do not survive checking

- *"arXiv 2512.18508 gives a gate-aware correction factor γ(τ,m) that separates atmospheric fade from track loss."* The abstract establishes contraction and closed forms in 2-D; it does not present a fade-vs-loss classifier. Use it to justify **pre-gate** NIS logging, nothing more.
- *"OptiTrack: NIS NO, sub-pixel NO, spiral NO."* All three exist in the code (`estimator.ts`, `detector.ts` stage 6, `controller.ts` `SpiralSearch`).
- *"Mandating acquisition within 100 s satisfies strict constraints."* The PS requires ≤ 2 s.
- *"OptiTrack has: standard Kalman, pan/tilt, dashboard"* understates it: truth-isolated perception, MP4 benchmark path with sealed held-out, deterministic replay are absent from Gemini's picture.
- *"sreechakri-dev = Team Cadets / BeamLock"* — **contradicted**: a different CustomTkinter + YOLOv8n app; BeamLock's repo is not public. *"ASTERIA-v6i7"* does not exist (404); Asteria is `soham-salunkhe/Asteria`.
- *"No competitor uses NIS / covariance consistency or IMM"* — **contradicted**: AstraLock-X shows live NIS, 1σ and IMM probabilities (video 1:55); Atulya, HORIZON and ASTRAQ compute NIS; HORIZON adapts Q from NIS.
- *"Black-Cat-23 = basic OpenCV boxes"* — **contradicted**: HORIZON has IMM-EKF, NIS, an ADRC extended-state observer and a robustness envelope.
- *"No DOB / no CCSDS-SDA in any repo"* — confirmed literally (HORIZON's ESO is the nearest relative).
- *"Asteria's web stack smooths metrics / adds severe latency"* — unverifiable; the verifiable problem is its truth-cued acquisition, which Gemini missed.

### 4.4 Perplexity claims that do not survive checking

- `OPTITRACK_CITED_SOURCES.md` has **no URLs** and the report text uses `[cite:NN]` markers that resolve to nothing in the delivered files; its paper list (Ho 2007, Sun 2024, Yang & Li 2024, Moon 2023, Mikolajczyk 2025) is CITED-ONLY.
- The research sweep document ends with "Subsequent sections (omitted here for brevity)"; its gap matrix has three rows. Treat it as a direction memo, not an audit.
- Confirmed: the "FSOC ALIGNMENT web cockpit over a frozen C++ engine" is `ThatKJ/FSOC` (Team IRODOV); the "Rust TOML PAT simulator" is `ut-issl/free-space-optical-communication-pat-simulator` — **not an SIH entry and a fine-pointing (FSM/QD) cascade**, not camera coarse acquisition.
- Contradicted: "no competitor exposes covariance-based gating or search" and "student repos stop without statistical qualification" — AstraLock-X (pre-registered bench, fingerprints, recompute), Atulya (NIS/NEES, paired Monte Carlo), IRODOV (11×5-seed ablation), HORIZON (Monte Carlo).

## 5. Prior OptiTrack conclusions: upheld or overturned

| Prior conclusion (23-Sep studies) | Now | Why |
|---|---|---|
| Build C1 timestamp/reference contract first | **Largely done** (Phase 1B + 2A) | MP4 PTS, native coordinates, reference scoring verified |
| C2 observation quality predicts error | **Upheld, re-scoped**: first make R adapt to what the innovations show (T1-A); image-feature R model becomes Tier 2 | Measured failure is gate rejection, not unexplained centroid error |
| C3 deadline-aware recovery | **Upheld** as T1-C, with the prior's rule "stop at the simple policy if covariance adds nothing" | — |
| C4 envelope | **Promoted and split**: analytic envelope is Tier 1 (cheap, PS-specific); empirical boundary explorer Tier 2 | Analytic bounds show PS-16/17 infeasible regions exist at default settings |
| "Strongest counterargument: fixing timestamps, thresholds and dwell may deliver nearly all the benefit" | **Confirmed as the working hypothesis** | T1-A/B are exactly that fix class, backed by the NIS arithmetic |
| Reject DOB, YOLO, RL, orbital, point-ahead, link budget | **Upheld**; external research adds no evidence that overturns them | — |
| Sealed held-out must not steer tuning | **Upheld**; Phase 2.5 found dev labels invalid → new dev labels needed before any real-video tuning | — |

## 6. Novelty discipline (PS §19)

No patent search was performed. Nothing below is a patent-novelty claim.

| Element | Class |
|---|---|
| Kalman filter, NIS/NEES gating, χ² consistency tests | Established research |
| Innovation-based adaptive R/Q, Singer manoeuvre model, covariance inflation | Established research |
| Spiral / raster acquisition, covariance-shaped search | Established research; **also present in competitor code** (Atulya covariance-fed search; AstraLock-X Mahalanobis-ordered prior and local RECOVER search) |
| NIS gating, NIS-adaptive Q, IMM, handoff gate on mean NIS | Established research; **present in competitor code** (AstraLock-X, Atulya, HORIZON, ASTRAQ) |
| Pre-run feasibility / operating envelope | Established engineering idea; **present in competitor code** as a benchmark-calibrated heuristic (FSOC Track Lab) and as envelope engines/surrogates (HORIZON, Orbi) |
| Warm/cold start acquisition | Established engineering practice (SDA OCT vocabulary) |
| Binomial / bootstrap qualification, frozen protocols, held-out data | Established engineering practice |
| Separating physical identity gate from statistical adequacy test in one coarse camera loop, with pre-gate NIS logging | Uncommon integration (present in OptiTrack-HW already) |
| A per-scenario **analytic** feasibility label (derived from FOV, slew, dwell, jitter, q) attached to every PS benchmark run and checked for contradictions against measured outcomes | Uncommon integration. Differs from FSOC Track Lab's heuristic pre-check and HORIZON/Orbi envelopes in being analytic and self-checked; **not found in the ~50 inspected SIH26169 repos** — not a research-field novelty claim |
| Jitter-adaptive measurement noise with a separate physical identity gate, demonstrated to hold lock at PS-max jitter | Uncommon integration; not found in inspected repos (HORIZON adapts Q, not R; FSOC Track Lab reports 0 % lock at 20 px) — OptiTrack has not demonstrated it yet either |
| Whether any competitor does analytic PS feasibility labelling privately | Genuinely unknown |

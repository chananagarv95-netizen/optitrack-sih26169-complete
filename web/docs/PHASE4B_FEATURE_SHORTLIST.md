# Phase 4B — feature shortlist

**Date:** 2026-10-02. **Type:** decision input only. Nothing here is implemented, and no default changes in Phase 4B.

**Inputs:**
- competitor ledger: `docs/PHASE4B_COMPETITOR_CAPABILITY_LEDGER.md`;
- literature: `docs/PHASE4B_FSOC_RESEARCH_LEDGER.md`;
- verified internal findings C1–C6: `docs/phase4b/CORRECTIONS_AND_NEW_FINDINGS.md`.

**Rules:**
- No scores; no ranking by hype.
- Nothing is listed because a competitor has it. Every item names the measured weakness it addresses and the experiment that can reject it (`docs/PHASE4C_RESEARCH_EXPERIMENT_PLAN.md`, experiment letters in brackets).
- "Prior art" means the mechanism is published. Every item below is prior art or an application of it; none is claimed as novel.

---

## MUST INTEGRATE

These are evidence-integrity items. Each must precede any claim it affects; none is a new tracker feature.

| Item | Source | Why it is required | Experiment |
|---|---|---|---|
| **Render the physical motion smear (remove or raise the undocumented 24 px cap), and document the smear model** | Internal C1 (`src/sim/engine.ts` L314–318) | At 10 °/s the physical smear is ≈ 29–32 px but was rendered as 24 px. Without this, every 10 °/s acquisition claim and the "derived 38 px" rule are unsupported. It changes the physics fingerprint, so it is a new pre-registered campaign, not a re-analysis. | [P1], then [B1] |
| **Resolve which UI path reaches the promoted search** (default-tracker decision) | Internal C3 | The lawnmower promoted in Phase 4A runs only when CGT is selected; the GUI and API default is baseline. Whichever way the decision goes, the documents must state what the default path does. This is a recorded decision, not code. | — |

**No competitor capability is MUST INTEGRATE.** The competitor strand found none that is required for PS compliance and missing from OptiTrack (35 ledger rows checked).

---

## STRONG CANDIDATE

Each is a real mechanism aimed at a measured failure, with a cheap rejecting experiment. All are prior art.

| Item | Source(s) | Measured weakness | Technical reason | Prior art | Experiment |
|---|---|---|---|---|---|
| **Innovation-covariance detection ROI on the video path** (gate radius from √(P⁻ + R), R ≥ J²/3 under declared jitter) | Literature (validation region); internal C5 | PS-max loss 25–71 %; coasted false-lock frames | The ROI is sized from state σ only (`video-tracker.ts` L86). Under ±20 px/frame jitter the beacon leaves the window, so frames are coasted and scored as false locks (C4). | Bar-Shalom PDA validation region | [H1] offline replay, then fresh GT-1 |
| **Treat bounded jitter as measurement noise; use a manoeuvre mode only for real reversals** (fixed R floor + CV/manoeuvre IMM, instead of fading-memory inflation) | Literature (IMM; Li & Jilkov); internal C5 | Same; tracking error near the 16.3 px floor | CGT labels 6–45 % of PS-max TRACKING frames `ACCEPT_MANEUVER` and becomes high-gain. Monte Carlo (S-TRK): P(one-frame coast miss > 20 px) 0.82 high-gain vs 0.26 with R = J²/3 (floor 0.22) | Blom & Bar-Shalom 1988; Li & Jilkov 2003 | [H2] offline replay |
| **Fast pull-in after the first confident detection** (time-optimal / proximate-time-optimal move to centre, then linear tracking) | Internal C2; reframes Aurya's scan-freeze | ≤ 2 s acquisition: the handover is 1.03–1.10 s vs 0.37 s of dwells | Lock requires centring to 0.11°; first detection lands ≈ 1.75° off-centre. The actuator floor is ≈ 0.53–0.70 s; the excess is attributed to PID pull-in (hypothesis). **Freezing the scan alone (Aurya) would not help**, because lock still needs the beacon centred. | Dual-mode / PTOS servo design | [D2] |
| **Coverage-triggered gate widening instead of a fixed 2.6 s coast timer (video path)** | Internal C6; literature (existence-based termination, track-segment association) | Reacquisition ≤ 1 s after curved occlusion (figure-8: 1.867 s) | The beacon was visible for 1.6 s while the coast gate excluded it. The video path does not use the `SearchSupervisor` trigger the simulation has. | Musicki IPDA; Ristic Bernoulli; Yeom 2004 | [E1] |
| **Gated full-frame re-entry** (full-frame detection while coasting, kept, but with [H1]/[H2] so coasted predictions stop counting as > 20 px locks) | Phase 3/4A arm; internal C4 | Same, plus PS-max loss | Full-frame coast search reacquires in 0.067 s but failed its rule twice on *coasted-frame* errors, not wrong-object locks (C4). Rule 2 is re-run unchanged, on fresh seeds, after [H1]/[H2]. | — | [E2] |
| **Photometry-conditioned streak acceptance on video** (smear allowance granted only with sufficient SNR / integrated flux) | HORIZON (MIT; idea only, no code); literature (trailing loss: SNR vs algorithm part) | Motion blur on video: 3–15 % detection; the 24 px allowance hurt figure8_psmax | The unconditional 24 px allowance admits elongated noise clusters at σ 20 DN. Conditioning on the blob's own evidence is the trailing-loss split. | Jones et al. 2018; Wei 2014 | [B2] |
| **Two labelled acquisition metrics: cold (primary) and from first entry into the FOV (secondary)** | SAT (MIT; idea only); the envelope already marks an in-FOV start FEASIBLE | PS-16 interpretation; reporting only | It separates the DERIVED search ceiling from detect-to-lock latency without changing the tracker. **Cold stays the PS-16 number**; the second is always shown beside it, never instead. | — | [P2] (computed from existing logs) |
| **Pipelined browser video path** (stage profile → sequential decode → luminance-only / ROI readback) | Internal Phase 4A profile; SAT (decode on its own thread) | Hosted Benchmark Lab 14.2 FPS at 2000×2000 | The measured path runs seek, draw, readback and worker strictly in sequence. No browser competitor does better (all use seek + full `getImageData`). | Standard media-pipeline engineering | [FPS-1] |
| **Several beacons with one designated target** (optional PS row 8; off by default) | Lakshya (WEB), SAT, earlier REC-B2 | Functional objective "designated moving target"; optional row | `target.count = 1`. Designation retention and false switches are measurable with the existing gates. | MHT / PDA identity literature | [O1] |
| **Opt-in adaptive acquisition FOV ("user-defined FOV" mode)** | ANVESHA (no licence; idea only); literature (wide-FOV acquisition, narrow tracking) | ≤ 2 s acquisition ceiling (DERIVED 45 % at 5 °/s) | This is the only mechanism found that raises the blind-search ceiling and cuts pixel smear at once (smear ∝ 1/z). The cost is a 1/z smaller beacon (10 → 3.3 px at z = 3) at σ 20 DN and S&P. **The PS default FOV is 4° × 3°**, so it must be opt-in and labelled. | Kaymak 2018 (ATP survey); ANVESHA ablation (SOURCE-REPORTED, 3 seeds) | [N1] envelope first, then campaign |

---

## RESEARCH ONLY

Kept as hypotheses, never on a default path.

| Item | Source(s) | Reason for this status |
|---|---|---|
| **Slew-speed selection from the slew–observability model:** v_search = min(v_act, v_gate, v_SNR(σ̂)) | S-ACQ §d.7 (an application of Mallett & Brennan / Zhao / Tankasala) | The model predicts an interior optimum (≈ 5.5 °/s) only at σ 20 DN, which was never tested. Under clean or PS noise the derived rule already sits at the optimum. Test the prediction before building anything [A1], [A2]. |
| **In-gate low-confidence rescue** (BYTE-style second chance) | PseudoStar (MIT; idea only) | Useful only if PS-max misses *inside* a correct gate are SNR-limited. Run it after [H1], once the gate is right, and after the SNR-vs-gate split of misses [G1]. |
| **Matched filter / streak-matched filter before threshold** | ANVESHA, COSTA, Parallax, beacon-sim; Nir 2018; Shao 2014 | Same precondition as the rescue: the misses must be SNR-limited [G1]. On video the slew vector is unknown, so the image motion must come from the tracker. |
| **Constant-acceleration / coordinated-turn coast** | SAT, SanskaarUndale21, AstraLock-X, HORIZON (IMM-CT) | **The competitor strand rated this STRONG; downgraded here.** The tracking strand's re-analysis gives a 180 px prediction error at reappearance with a CT model and 26 px with an ideal CA state, and the measured cause is the coast timer (C6). Test only after [E1]. |
| **Link-level pointing budget** (Farid–Hranilovic γ / Safi φ, with bias, actuator and lag structure-function terms) | S-CHN | Not novel. It needs a declared terminal, beam and range, which the PS does not have. THEORETICAL row beside the envelope, never a PS row [I1]. |
| **Camera coarse-stage operating window** ω_max = min{lag-to-capture, smear-to-detectability, slew} | S-CHN C5 (NARROWED) | An envelope line assembled from known constraints. Worth adding as documentation once τ is measured [J1], [J2]. |
| **Coarse → fine handover readiness line** | SAT, AstraLock-X, SanskaarUndale21; Safi φ_rx | No PS row. Already infeasible under PS jitter (SAT 0/20; the 16.3 px floor). At most a DERIVED envelope statement. |
| **Step-and-stare search** | AstraLock-X (MIT) | Lowers the coverage rate when the 2 s ceiling is coverage-limited. Fast pull-in gets the useful part. |
| **Declared external cue σ sweep** (GPS / INS / ephemeris prior quality) | COSTA, Parallax, kiranaksh, SanskaarUndale21 (all truth-derived in their code) | Only as a labelled sensitivity curve ("acquisition vs prior σ"), never in PS results. The PS start is random with no cue. |
| **Phone-gyro feed-forward on the hardware rig** | beacon-sim / ANVESHA (simulated from truth); Rüddenklau 2026 (real IMU) | Only after photon-to-motion latency is measured [J2, K]. |
| **Background registration for jitter observation** | S-TRK §0.4; image-stabilisation prior art | On GT-1 the jitter is observable along one axis only (CRB 47–161 px across). A gain there would be renderer-specific and must be declared as such. |
| **Phone-artefact synthetic stress set with truth** | COSTA | An interim aid. It must never be presented as real-recording truth; GT-0 remains the fix. |
| **Learned candidate verifier** | Earlier REC-A3 | Blocked until GT-0 provides valid labels. |
| **Joint position × detectability belief planner** | ANVESHA | Generic belief search is already judged not novel. Its source attributes the gain to zoom, not to the belief. |

---

## REJECT

| Item | Source(s) | Technical reason |
|---|---|---|
| Truth-derived cues, truth-slewed reacquisition, truth-matched association, truth-centred detectors | Asteria, Manishkumar4652, prasansha06 LAKSHYA, FreidaBR, FSOC Track Lab, COSTA, Parallax, kiranaksh | Breaks the truth boundary (T, verified at file:line) |
| Simulated IMU / wide-field sensor rendered from truth | beacon-sim (verified: `sim.py` L167 jitter estimate = true jitter + noise; `config.py` L27, L77 on by default) | The gain is the assumption; neither sensor exists in the PS |
| CNN / YOLO detector swap, including blur-augmented CNNs | IRODOV (own model card: 0.44 recall on blurred positives), HORIZON, others | Duplicate stage; the source's own evidence shows it does not solve blur; the bottleneck is gating |
| Belief-map search validated with truth cues | HORIZON | Its comparison feeds the true position as the cue |
| Velocity-widened association gate | HORIZON | Duplicate of the covariance gate (replaced by the [H1] form) |
| Local recovery patterns and five-phase loss search | AstraLock-X, PseudoStar | Duplicate of warm / cold supervision |
| Slew-coupled renderer blur; soft "streak-tolerant" confidence | mustafasidd05 | Duplicate, and weaker than the existing derived gate |
| Synthetic-truth MP4 evaluators with fallback values or miss-excluding RMSE | HORIZON (`evaluate_isro_video.py` L228–230, L273–274) | Duplicate of GT-1, and a pattern to avoid |
| Serial servo heads without measurement | COSTA, ASTRA-Track, LumiTrack | OptiTrack's rig already has more; nothing measured to learn from |
| User-algorithm upload plug-ins | SanskaarUndale21 | No measured weakness; an attack surface on a hosted site |
| Unreferenced scorecards ("FPS Pass" before any frame, non-PS thresholds, offset-from-centre "error") | Lakshya (WEB), mustafasidd05, Asteria | Credibility hazards, already guarded against |
| Coded / blink beacon identity | AstraLock-X (off by default), COSTA, Orbi | The PS beacon is a static spot (unchanged decision F52) |
| Composite "link readiness" or confidence gauges without a derivation | earlier REC-K5 | No stated derivation |

# Phase 4C — research experiment plan (pre-registration draft)

**Date:** 2026-10-02 (written in Phase 4B). **Status:** PLAN ONLY. No experiment below has been run, and no code for it exists yet.

**Basis:**
- `docs/PHASE4B_RESEARCH_WHITESPACE_AND_CANDIDATES.md` (candidate designs);
- `docs/PHASE4B_FEATURE_SHORTLIST.md`;
- `docs/phase4b/CORRECTIONS_AND_NEW_FINDINGS.md` (C1–C6);
- the Phase 2 plan `docs/PHASE2_EXPERIMENT_PLAN.md`. Its experiments A–D are superseded where noted.

---

## 0. Rules that apply to every experiment

1. **Pre-register before the first confirmatory run.** Write the protocol, the `plan.json` and the analysis script, record their SHA-256 in the protocol, and only then run. Thresholds in this plan are fixed now; none may change after any confirm-set outcome is seen.
2. **Development and confirmation are separate seed sets.** Development data may be looked at freely. Confirmation data is run once. GT-1 eval-02 (already seen) is development data for the video experiments below.
3. **Fresh seeds.** Every confirm set is new:

   | Use | Range |
   |---|---|
   | Simulation dev | 96000–96099 |
   | Simulation confirm | 100000–100131 (acquisition), 101000–101099 (reacquisition / tracking), 102000–102031 (multi-beacon) |
   | GT-1 **eval-03** | Main videos seeds 3100–3103; blur / stress videos 3200–3205 |
   | GT-1 PS-max extension | 3300–3307 |

   Already used, so never reused: 1000+, 50000+, 70000+, 72000+, 80000+, 85000+, 90000–90039 (campaigns); 1101–1505, 2100–2202, 7101–7102 (GT-1).
4. **Pairing.** Arms differ only in `tracker_policy`, `cgt.*` or `detector_smear_tolerance_px` (`ARM_SETTINGS`, `src/backend/darkhorse.ts` L33). Any change to the physical setup (slew, fps, exposure, FOV, render smear) is a **cell factor** with its own physics fingerprint, never an arm. Video arms share the identical input digest.
5. **Statistics.**
   - Paired differences with 95 % bootstrap CIs, using `Math.imul` RNG (the Phase 4A fix).
   - Restricted mean (RMST) over 15 s for acquisition times.
   - Block bootstrap (1 s blocks) for per-frame video metrics.
   - Every arm is reported, including losing arms. No metric is reported without its CI.
6. **Promotion ladder.**
   - **RESEARCH → DARKHORSE:** the primary metric improves on the confirm set with the CI excluding 0, **and** every guard holds, **and** no new feasibility-envelope contradiction appears. Where a video tier exists, the same direction must hold on the fresh GT-1 set.
   - **DARKHORSE → CORE default:** a separate recorded decision.
   - Otherwise the item stays EXPERIMENTAL, or is KILLED by an append-only record.
7. **Evidence is append-only.** One directory per experiment under `docs/phase4c/<id>/` holds: protocol, `plan.json`, raw logs, summary, verify result and an `OUTCOME.md` (hypothesis, expected, actual, supports / falsifies). Nothing earlier is overwritten.
8. **Hardware.**
   - No firmware is flashed without the user's explicit permission.
   - Loss of signal → HOLD (never cut power); aim-ahead stays off until [J2].
   - Mock results are never reported as hardware results.
9. **Limits.**
   - Stream video frames; never hold a decoded video in RAM.
   - Check `df` before heavy runs.
   - FPS measurements run alone on an idle machine; accuracy runs may be parallel.

---

## 1. Preconditions (must finish before any dependent experiment)

### P1 — Smear-correct renderer (MUST; C1)

| Field | Specification |
|---|---|
| What | Remove the undocumented 24 px cap on rendered smear in `src/sim/engine.ts` L314–318, or raise it to a documented physical bound (≥ 0.6 × the maximum per-frame image motion at 10 °/s ≈ 35 px). Document the smear model in `disturbance-contract.ts`. |
| Check | A unit test: rendered streak length = 0.6 × per-frame image motion within 1 px, for 5, 10 and 15 °/s. A bit-identity check: every config whose smear was below 24 px renders identically before and after (the 5 °/s stratum, the disturbance campaign, the golden configs). |
| Abandon / escalate | If bit-identity fails below 24 px, stop. That would mean the change touched more than the cap. |
| Depends on it | B1, C1, D1, D2, A1, A2 |

### P2 — Two labelled acquisition metrics (reporting only; existing logs)

| Field | Specification |
|---|---|
| What | Report `acquisition_cold_s` (unchanged PS-16, primary) and `acquisition_from_first_visible_s` (secondary; starts the clock at the first frame where the beacon is truth-visible), side by side, recomputed from the existing 3,168 Phase 4A logs. **The cold metric remains the PS-16 number.** |
| Hypothesis | None; this is a re-analysis. Expected (C2): median first-visible → lock ≈ 1.0–1.1 s with the derived tolerance. |
| Abandon | — (reporting) |

---

## 2. The experiments (A–K, plus N, O, FPS)

Each block gives: hypothesis · independent variables (IV) · dependent variables (DV) · controls · seeds and sample count · primary metric · guards · rejection criterion · what would cause the idea to be abandoned.

### A. Search speed vs detection probability

**A1 — Slew–observability prediction at PS-max noise (research layer; candidate 13)**

| Field | Specification |
|---|---|
| Hypothesis (pre-registered, from S-ACQ §d.3) | With σ = 20 DN Gaussian noise, a 10 °/s actuator, the derived tolerance and lawnmower search, the best commanded search speed is **5.5 ± 1.5 °/s**, and 10 °/s is worse than 5.5 °/s |
| IV | Commanded search speed {4, 5.5, 7, 8.5, 10} °/s (cell factor) |
| DV | P(lock ≤ 2 s), RMST(15 s), P(acquired in 15 s), median acceptance → lock |
| Controls | CGT + derived tolerance + lawnmower; actuator limit 10 °/s; renderer P1; target motions linear / circular / figure-8 / random; random start |
| Seeds, n | 100000–100024 × 4 motions = 100 runs per speed cell (500 runs) |
| Primary metric | RMST(15 s) |
| Guards | False-lock frames; wrong-target locks = 0 |
| Rejection | The hypothesis is rejected if the RMST-optimal speed is 10 °/s, or ties 10 °/s (CI of 10 vs best overlapping 0), or lies outside [4, 7] °/s |
| Abandon | If rejected, the photometric cap v_SNR(σ) is dropped from the model, and the model keeps only the gate edge and the actuator cap |

**A2 — Model validation across held-out cells (candidate 13)**

| Field | Specification |
|---|---|
| Hypothesis | The DERIVED model P_acq(2 s; v, σ) with the measured handover h ranks held-out cells correctly |
| IV | Slew limit {5, 7.5, 10} °/s × noise {clean, σ 10, σ 20} (9 cells; P1 renderer) |
| DV | Measured vs predicted P(lock ≤ 2 s) |
| Controls | CGT + derived + lawnmower |
| Seeds, n | 100025–100049 × 4 motions = 100 runs per cell (900 runs). h is fitted on dev seeds 96000–96019 only. |
| Primary metric | Spearman ρ, predicted vs measured, across the 9 cells |
| Guards | — |
| Rejection | ρ < 0.8, **or** any cell measured above the model's upper bound by more than its 95 % CI (the model is a bound) |
| Abandon | If rejected, the model is reported as descriptive only, never as a design rule |

### B. Smear tolerance sweep

**B1 — Smear tolerance × slew on the smear-correct renderer (candidate 6; revalidates Phase 4A)**

| Field | Specification |
|---|---|
| Hypothesis | (i) The gate edge v_gate(L) = [(L + 2)·f/(η·k) − r_t]/β predicts acceptance: at 10 °/s, L = 24 px **fails**, while L = derived (38 px) succeeds. (ii) The derived rule remains the smallest tolerance with no acquisition penalty. |
| IV | Tolerance L ∈ {0, 22, 24, 30, 38, 46} px (arm) × slew {5, 7.5, 10} °/s (cell) |
| DV | Fraction of visible frames accepted; P(lock ≤ 2 s); RMST(15 s) |
| Controls | CGT + lawnmower; clean + σ 10 DN; renderer P1 |
| Seeds, n | 100050–100074 × 4 motions × 2 noise = 200 per cell; 6 arms × 3 cells = 3,600 runs |
| Primary metric | RMST(15 s), paired vs L = derived |
| Guards | False-lock frames; wrong-target locks; centroid error |
| Rejection | (i) is rejected if at 10 °/s L = 24 matches derived (RMST difference CI contains 0 **and** visible-frame acceptance within 5 pp). (ii) is rejected if any L > derived beats derived with the CI excluding 0. |
| Abandon | If (i) is rejected, the "gate edge" explanation is wrong and the derived rule loses its physical justification. It would then be kept only as an empirical setting, and the documents say so. |

**B2 — Photometry-conditioned streak acceptance on video (candidate 5; shortlist)**

| Field | Specification |
|---|---|
| Hypothesis | A smear allowance granted only when the blob's peak SNR and integrated flux exceed pre-registered thresholds keeps the blur-video gains of the 24 px allowance **without** the figure8_psmax regression |
| IV | Arm: {default (no allowance), unconditional 24 px, conditioned 24 px}. **Thresholds fixed now:** peak SNR ≥ 6 and integrated flux ≥ 0.6 × the nominal beacon flux estimated from the last 30 accepted detections. Development may only use eval-02. |
| DV | Visible-frame detection, loss, false-lock frames, centroid RMSE |
| Controls | CGT, PS benchmark path, identical input digests |
| Data, n | **Fresh eval-03:** 12 main videos (3100–3103 × clean / noise / PS-max) + 6 blur and stress videos (3200–3205: blur 120 / 240 / 360 px/s; blur + σ 20 DN at 240 / 360; blur + PS-max) |
| Primary metric | Detection on the blur videos, and the eval-02 rule-3 criteria on the main set |
| Guards | Rule-3 criteria: detection −1 pp, loss +1 pp, RMSE +0.05 px, false-lock frames up in ≤ 2 videos |
| Rejection | Any rule-3 guard is violated, **or** blur detection gains less than half of the unconditional 24 px gain |
| Abandon | If rejected, video blur stays opt-in, and the motion-aware detector (candidate 5) is dropped for Phase 4C |

### C. Exposure / slew / frame-rate sensitivity

**C1 — Does the derived rule generalise across exposure fraction and frame rate?**

| Field | Specification |
|---|---|
| Hypothesis | The derived tolerance, generalised to ceil(η·(slew + 1.1)·k/fps) + 2, keeps visible-frame acceptance ≥ 99 % at every (η, fps, slew) |
| IV | η ∈ {0.3, 0.6, 0.9} × fps {30, 60} × slew {5, 10} °/s (12 cells). **This needs η to be a renderer parameter** (today it is a fixed 0.6, "not configurable"), so it is a physics change under P1's bit-identity rule at η = 0.6. |
| DV | Visible-frame acceptance; P(lock ≤ 2 s); FPS (informational) |
| Controls | CGT + lawnmower; clean |
| Seeds, n | 100075–100099 × 4 motions = 100 per cell (1,200 runs) |
| Primary metric | Visible-frame acceptance |
| Guards | False-lock frames |
| Rejection | Any cell below 99 % acceptance |
| Abandon | If rejected, the derived rule is documented as valid only at η = 0.6 and fps = 30 (the PS default) |

### D. Adaptive search vs lawnmower vs spiral (and the handover)

**D1 — Pattern comparison re-run on the smear-correct renderer (guards the Phase 4A promotion)**

| Field | Specification |
|---|---|
| Hypothesis | Lawnmower still beats spiral at 10 °/s once smear is physical |
| IV | Pattern {spiral, spiral_cs, lawnmower} (arm via `cgt.cold_search`) × slew {5, 10} (cell) |
| DV | RMST(15 s); P(lock ≤ 2 s) |
| Controls | CGT + derived; clean + σ 10 DN; P1 |
| Seeds, n | 100100–100131: 32 seeds × 4 motions = 128 per cell (768 runs) |
| Primary metric | RMST, paired vs lawnmower |
| Guards | Phase 4A guards (false / wrong-target locks, PS-17, PS-18, contradictions) |
| Rejection | Lawnmower is not better than spiral at 10 °/s (CI) |
| Abandon | If rejected, the Phase 4A promotion is reported as valid at 5 °/s only, recorded as a correction |

**D2 — Fast pull-in after the first confident detection (candidate 6; shortlist; C2)**

| Field | Specification |
|---|---|
| Hypothesis | A proximate-time-optimal pull-in (accelerate at the actuator limits toward the detection, linear tracking inside 0.3°) cuts the acceptance → lock handover from ≈ 1.03–1.10 s to < 0.7 s, and raises P(lock ≤ 2 s) |
| IV | Arm: {PID pull-in (current), PTOS-type pull-in} via a new `cgt.*` key |
| DV | Median acceptance → lock; P(lock ≤ 2 s); RMST |
| Controls | CGT + derived + lawnmower; slew {5, 10} (cells); P1; the lock definition **unchanged** (lockEnter 0.11°, dwells unchanged) |
| Seeds, n | 101000–101032 × 4 motions = 132 per cell (528 runs) |
| Primary metric | P(lock ≤ 2 s), paired. Expected bound (C2): ≤ 15.9 % at 5 °/s, ≤ 31.8 % at 10 °/s. |
| Guards | Lock-exit chatter (TRACKING → ACQUIRING within 1 s of lock), overshoot, false-lock frames, PS-17 error during the first 2 s of lock |
| Rejection | Median acceptance → lock is not < 0.7 s, **or** P(lock ≤ 2 s) does not improve with the CI excluding 0, **or** any guard regresses |
| Abandon | If rejected, the handover is not controller-limited. The remaining hypothesis (lock-criterion convergence) is recorded, and nothing is promoted. |

**D3 / N1 — Adaptive acquisition FOV (candidate 7; shortlist, opt-in)**

| Field | Specification |
|---|---|
| Stage 1 (CALCULATED, no simulation) | The envelope ceiling(z) = (A_fov(z) + D(z)·v·T)/A_S; smear(z) = 0.6·v·(k/z)/f; beacon size 10/z px; SNR(z) under σ 10 / 20 DN with z × z binning |
| Abandon at stage 1 | No z ∈ {1.5, 2, 3} gives a ceiling > 60 % at 5 °/s with predicted per-frame P_d ≥ 0.9 at σ 10 DN |
| Stage 2 hypothesis | Wide search (z*) + narrow track (z = 1) raises P(lock ≤ 2 s) above the best fixed-FOV arm |
| IV | z* (from stage 1) vs z = 1 (cell factor: physics) |
| DV | P(lock ≤ 2 s); RMST; error and loss after lock |
| Controls | CGT + derived (recomputed for z) + lawnmower; P1 |
| Seeds, n | 101033–101065 × 4 motions = 132 per cell |
| Primary metric | P(lock ≤ 2 s) |
| Guards | False / wrong-target locks; PS-17 / 18 after lock; zoom-transition loss events |
| Rejection | No improvement with the CI excluding 0, or any guard regression |
| Abandon | If rejected, coarse-to-fine is dropped. It must be **labelled "user-defined FOV, non-default"** in any report if kept. |

### E. Uncertainty-driven reacquisition

**E1 — Coverage-triggered gate widening on the video path (candidate 1; C6)**

| Field | Specification |
|---|---|
| Hypothesis | Widening the detection ROI when the coast σ ellipse exceeds the ROI (instead of waiting for the 2.6 s timer) brings figure-8 reacquisition below 1 s with no false-lock increase |
| IV | Arm: {timer (current), coverage trigger} |
| DV | Reacquisition time per occlusion event; ≤ 1 s share; false-lock frames; loss |
| Controls | CGT, PS path, gate-mode coast |
| Data | Development: eval-02 figure-8 / circular (replay). **Confirm: fresh eval-03 (12 main videos), both occlusions per video.** |
| Primary metric | ≤ 1 s reacquisition share over all occlusion events |
| Guards | False-lock frames up in ≤ 2 of 12 videos (rule-2 form); loss not worse by > 1 pp on any video |
| Rejection | The ≤ 1 s share does not improve, or any guard fails |
| Abandon | If rejected, the reacquisition problem is attributed to prediction error, and candidate "CA / CT coast" is opened (it is RESEARCH ONLY now) |

**E2 — Gated full-frame re-entry, Phase 3 rule 2 re-run (after H)**

| Field | Specification |
|---|---|
| Hypothesis | With [H1] + [H2] in place, the full-frame coast search meets the **unchanged** rule 2 on fresh eval-03 |
| Rule 2 (unchanged) | Median loss below default; no video worse by > 1 pp; no ≤ 1 s reacquisition lost; false-lock frames increased in ≤ 2 of 12 |
| IV | Arm: {gate, full_frame}, both with H1 + H2 |
| Data | eval-03 main set (fresh) |
| Rejection | Rule 2 not met |
| Abandon | After a third failure (eval-01, eval-02, eval-03), full-frame coast search is KILLED for the PS path |

**E3 — Wrong-object re-entry count on real video (candidate 14; conditional on GT-0)**

| Field | Specification |
|---|---|
| Hypothesis | Full-frame coast search on real recordings produces wrong-object acceptances that M-of-N / SPRT confirmation would remove |
| Data | Development recordings 065047 and real_0002–0008 once GT-0 human labels exist. **Never** the sealed real_0009–0011 before the one-shot GT-0 scoring. |
| Rejection | Zero wrong-object acceptances, so temporal verification is not needed |
| Abandon | If zero, the M-of-N / SPRT candidate is closed |

### F. Predictive vs non-predictive control

**F1 — Lead to command time in simulation, with injected latency (candidate 3)**

| Field | Specification |
|---|---|
| Hypothesis | With a true loop latency τ, Kalman lead to t + τ̂ reduces moving-target pointing RMSE by the CALCULATED ω·τ share, and stays stable for τ̂ ∈ [0.5τ, 1.5τ] |
| IV | τ ∈ {0.05, 0.1, 0.15} s (cell); lead arm {0, τ̂ = 0.5τ, τ, 1.5τ} |
| DV | Pointing RMSE / P95 during motion; overshoot; oscillation count (> 2 error sign changes per s) |
| Controls | Baseline vs CGT both reported; PS motions at 5 °/s; no jitter (isolates lag) |
| Seeds, n | 101066–101090 × 4 motions = 100 per cell |
| Primary metric | Pointing RMSE, paired vs no lead |
| Guards | Oscillation, overshoot, loss |
| Rejection | No RMSE reduction (CI), or instability at 1.5τ |
| Abandon | If rejected, lead stays off on hardware regardless of [J2] |

### G. Temporal evidence / TBD

**G1 — Split PS-max misses into SNR-limited and gate-limited (analysis; existing data)**

| Field | Specification |
|---|---|
| What | On the eval-02 PS-max per-frame records and GT-1 truth, classify each visible-frame miss: (a) truth outside the detector ROI; (b) truth inside the ROI and no candidate above threshold; (c) candidate rejected by a gate |
| Hypothesis | (a) dominates (> 50 % of misses) |
| Rejection | (a) < 50 % |
| Abandon rule for TBD | If (b) < 20 % of misses, TBD (G2), in-gate rescue and matched filters are closed for the PS-max problem |

**G2 — TBD front-end (only if G1 shows (b) ≥ 20 %)**

| Field | Specification |
|---|---|
| Hypothesis | Recursive likelihood accumulation inside the predicted ROI (k = 3 frames), feeding the **same** CGT gates, raises Pd at the matched false-alarm rate |
| Data | Fresh eval-03 PS-max + extension videos (3300–3307) |
| Primary metric | Pd at the matched false-alarm rate |
| Guards | Centroid RMSE (+0.05 px max); FPS ≥ 20 at P5; false-lock frames |
| Rejection | No Pd gain (CI), or any guard failure |

### H. Disturbance-aware tracking (the largest PS gap)

**H1 — Innovation-covariance detection ROI on the video path (shortlist; C5)**

| Field | Specification |
|---|---|
| Hypothesis | Sizing the ROI from √(P⁻ + R) with R ≥ J²/3 (J = declared jitter bound 20 px), or the bounded form 2J + k·√P⁻, raises PS-max visible-frame detection by ≥ 10 pp toward the full-frame arm, with accepted-measurement max error ≤ 1.5 px |
| IV | Arm: {current ROI (state σ), innovation ROI} |
| DV | Detection; loss; false-lock frames; tracking RMSE |
| Controls | CGT, gate-mode coast |
| Data | Development: eval-02 PS-max (offline replay). Confirm: fresh eval-03 PS-max (3100–3103) + extension (3300–3307), 12 PS-max videos total. |
| Primary metric | Target loss (%), paired per video |
| Guards | Accepted-measurement max error ≤ 1.5 px; detection on clean / noise videos within −1 pp; FPS ≥ 20 on the local path |
| Rejection | Loss does not fall on the confirm set (block-bootstrap CI), or any guard fails |
| Abandon | If rejected, PS-max loss is attributed to filter gain (H2) or the physical floor |

**H2 — Jitter as measurement noise plus a manoeuvre mode only for reversals (shortlist; C5)**

| Field | Specification |
|---|---|
| Hypothesis | Fixing R ≥ J²/3 when a jitter bound is declared, and using a 2-mode IMM (low-q CV + manoeuvre) instead of fading-memory inflation, cuts the share of one-frame coast predictions missing by > 20 px from the measured 64–100 % to < 50 % (DERIVED floor 22 %) |
| IV | Arm: {CGT current, CGT + fixed-R floor, CGT + fixed-R + IMM} |
| DV | Coast-miss share; false-lock frames; loss; tracking RMSE |
| Controls | H1 in all arms (once H1 passes) |
| Data | As H1 |
| Primary metric | False-lock frames, paired per video |
| Guards | No regression on clean / noise videos (loss +1 pp, RMSE +0.05 px); maneuvering motions (figure-8, random) loss not worse by > 1 pp |
| Rejection | Coast-miss share not < 50 % on development, **or** false-lock frames not lower on confirm (CI) |
| Abandon | If both H1 and H2 are rejected, PS-max is declared at the physical floor, and that statement is backed by the DERIVED invariant f_FL ≥ (1 − P_D)·(1 − π r_L²/(4J²)) (S-TRK §e E1) |

### I. Beam-width / pointing-error sensitivity (THEORETICAL; documentation row)

**I1 — Corrected Farid–Hranilovic-type budget against declared hypothetical terminals**

| Field | Specification |
|---|---|
| Hypothesis (Phase 2 plan D, kept) | The corrected budget (bias + per-axis variance with actuator term and lag structure function) predicts held-out "within declared cone" availability better than the RMS error alone (D0) and the existing envelope (D1) |
| IV | Declared θ_e ∈ {0.5, 1, 2} mrad (per-axis, 1/e² half-angle; the names carry the convention) |
| DV | Spearman ρ and calibration of predicted vs observed availability |
| Data | GT-1 runs (simulated pointing through the virtual camera) + GT-3 rig runs when they exist |
| Rejection | Not better than both D0 and D1 (CI) |
| Abandon | If rejected, it is documented as the established metric applied to OptiTrack, with no envelope row. **It never feeds the PS-16..20 rows.** |

### J. Latency sensitivity

**J1 — Lag budget validation in simulation**

| Field | Specification |
|---|---|
| Hypothesis | The envelope's PS-17 lag term relRate·(lagS + 1/fps)/IFOV predicts the measured error inflation within 20 % for lagS ∈ {0, 0.05, 0.1, 0.15, 0.2} s |
| IV | lagS (cell) |
| DV | Measured pointing error vs predicted |
| Seeds, n | 101091–101099 × 4 motions × 5 lags |
| Rejection | Prediction error > 20 % in any cell; the lag row is then corrected (e.g. to the structure-function form) |

**J2 — Photon→host (T4) then photon→motion (T3) on the rig (hardware)**

| Field | Specification |
|---|---|
| Hypothesis | Measured τ_photon→motion has a median and spread that F1 says lead can exploit (stable at 1.5τ̂) |
| Method | `hardware-tests/t4_photon_host_latency.py` (60 s, static page), then T3 slow-linear, 3 repetitions |
| DV | τ median, p95, spread across sessions |
| Rejection | Spread > 50 % of the median. Lead is then not enabled (variable delay). |
| Requires | The rig session; servo identity confirmed (H0); **no flashing without permission** |

### K. Hardware-in-the-loop validation (existing scripts; `hardware-tests/README.md`)

| ID | Test | Hypothesis / acceptance (pre-registered in the scripts) | Requires |
|---|---|---|---|
| K1 | T1 serial fault | C1–C4 pass: SAFE_STOP on fault, HOLD on loss, no power cut | Rig; current firmware |
| K2 | T2 web gimbal on **real** servos | W0–W4 pass (a mock pass exists; hardware never) | Rig; web bridge |
| K3 | T5 pointing error + backlash + camera-to-gimbal fit (candidates 9 and 10) | Direction-dependent residual ≤ 0.25° after compensation; the Davis–Chen fit improves held-out RMS by > 0.1° or is not adopted | Rig; ArUco screen beacon |
| K4 | T3 closed loop | Pointing error and lock statistics on scripted screen trajectories | J2 first |
| K5 | T6 3D-printed gimbal validation | Repeat K1–K4 on the new gimbal; compare σ_act with the cardboard rig | The 3D gimbal built; centidegree firmware **only with flashing permission** |

### N. (See D3 / N1 above.)

### O. Multi-beacon designation (optional PS row 8; candidate 8)

**O1**

| Field | Specification |
|---|---|
| Hypothesis | With 2 beacons and an operator-designated target, the existing gates keep the designation |
| IV | Second-beacon separation {1°, 2°, 4°} × motion |
| Seeds, n | 102000–102031 (32 × 4 motions per cell) |
| Primary metric | Designation retention |
| Guards | Single-target campaigns bit-identical with the feature off |
| Rejection | Retention < 95 % (clean) or > 1 false switch per run |
| Abandon | If rejected, row 8 stays MISSING and is reported as such |

### FPS-1. Hosted Benchmark Lab throughput (engineering)

| Field | Specification |
|---|---|
| Hypothesis | Sequential decode (`requestVideoFrameCallback` play-through or WebCodecs) plus luminance-only / ROI readback raises 2000×2000 end-to-end FPS from 14.2 to ≥ 20, with frame-exact metadata checks unchanged |
| Method | Per-stage profile first (seek / wait / draw / readback / worker, as in `docs/phase4a/fps/benchmark-lab-profile-2000.json`), then one change at a time |
| Primary metric | End-to-end FPS, production build, idle machine, 600-frame clip |
| Guards | Same input digest for both arms; trace identity on the stored library (`scripts/phase3/library-reverify.mjs`); per-frame PTS exact |
| Rejection | FPS < 20 after all planned stages, or any guard failure |

---

## 3. Order and dependencies

```
P1 smear-correct renderer ─┬─► B1 ─► C1
                           ├─► D1
                           ├─► D2 (handover)     ─┐
                           ├─► A1, A2 (model)     ├─► R1 acquisition model write-up
                           └─► N1 stage 1 ─► N1 stage 2 ─┘
P2 two metrics (existing logs)

G1 miss split (existing data) ─► H1 ─► H2 ─► E2 (rule 2, fresh eval-03)
                                  └──► E1 (coverage trigger)
                              G2 only if G1 (b) ≥ 20 %
B2 (video blur, fresh eval-03)            O1 (optional row)            FPS-1 (alone, idle machine)
J1 (sim)        hardware track: K1 ─► K2 ─► J2 (T4 → T3) ─► F1 decision ─► K3 ─► K4 ─► K5 (3D gimbal)
I1 last (needs J2 / K4 terms)
```

**What decides between the candidates:**
- **H1 / H2:** whether PS-max is fixable, or at its physical floor.
- **D2 + B1:** whether ≤ 2 s acquisition can rise toward the 31.8 % bound.
- **A1:** whether the slew–observability model makes a correct quantitative prediction. This is the research layer's falsification test.
- **N1 stage 1:** whether coarse-to-fine is worth simulating at all.

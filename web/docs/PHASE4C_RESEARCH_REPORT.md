# Phase 4C research report — a falsifiable acquisition / observability model for the SIH26169 virtual camera

**Date:** 2026-10-02 (sections 1–6 written before the results were in; sections 7–13 from measured data only).

**Status vocabulary:**

| Label | Meaning |
|---|---|
| MEASURED | Synthetic-truth video or real data |
| SIMULATED | OptiTrack simulation engine |
| DERIVED / CALCULATED | From geometry or the model |
| THEORETICAL | Not tested |

**The word "novel" is not used for any OptiTrack contribution in this report.** Section 11 lists what is prior art.

---

## 1. Problem

**The PS.** SIH26169 asks a virtual pan-tilt camera to find a beacon on a 2000 × 2000-pixel screen from a random start. The camera has:
- a 4° × 3° field of view, 160 px/°, 30 fps;
- a slew limit of 5–10 °/s per axis.

The camera must lock within 2 s (PS-16) and then track within 10 px (PS-17), with < 5 % loss (PS-18) and ≤ 1 s reacquisition (PS-19).

**The coupling Phase 4A measured** (SIMULATED):
- the camera's own slew moves the beacon image by v·k/f px per frame;
- the exposure smears it over η of that motion;
- the detector's geometry gate rejects the streak;
- so the search covers ground it cannot see.

With the strict gate only 1 of 132 runs acquired at 5 °/s. A tolerance derived from the slew restored acquisition, but only 14 % / 12 % of runs locked within 2 s.

**Phase 4B then found two more things:**
- a hidden 24 px cap on the rendered smear;
- that the detection-to-lock handover, not the smear, binds once the tolerance is right.

**The question for Phase 4C:** can one physically grounded model explain this chain:

> slew → image motion → smear → observability → detector acceptance → acquisition probability → coverage

and can its predictions be checked, and possibly refuted, on fresh data?

## 2. Prior art (from `docs/PHASE4B_FSOC_RESEARCH_LEDGER.md`; every DOI below was re-verified)

| Element | Prior art |
|---|---|
| Faster scanning buys coverage but costs per-look detectability; an optimal scan rate exists | Mallett & Brennan, *Proc. IEEE* 51:596 (1963), doi:10.1109/PROC.1963.2207; Koopman's sweep rate W(v)·v |
| Camera motion blur as the mechanism; optimum speed by coverage × detection; experimental | Lanča et al., *Drones* 9:595 (2025), doi:10.3390/drones9090595 |
| Lasercom acquisition with speed-dependent detection radius and expected-time objective | Zhao et al., *Remote Sens.* 17:738 (2025), doi:10.3390/rs17050738; Hechenblaikner, Delchambre & Ziegler, *Opt. Laser Technol.* 161:109213 (2023) |
| Blur ≤ tolerance and v ≤ actuator as coverage constraints | Tankasala et al., ICUAS 2022, doi:10.1109/ICUAS54217.2022.9836132 |
| Trailing loss = detection-algorithm part + SNR part | Jones et al., *Icarus* 303:181 (2018), doi:10.1016/j.icarus.2017.11.033 |
| Streak peak ∝ 1/v at fixed exposure | Wei et al., *Sensors* 14:4914 (2014), doi:10.3390/s140304914; Yan et al., *Opt. Express* 24:5961 (2016) |
| Sub-second acquisition from a smaller prior region | Wang et al., *Opt. Laser Technol.* 193:114313 (2026), doi:10.1016/j.optlastec.2025.114313 |
| Time-optimal / proximate-time-optimal pull-in; IMM; innovation-covariance gating; track confirmation | Classical control and tracking (Bar-Shalom family; dual-mode servo design) |

## 3. Existing OptiTrack baseline (locked: `docs/phase4c/baseline/BASELINE_RECORD.md`)

**Defaults:**
- tracker policy baseline; CGT opt-in;
- GUI PS form: derived smear tolerance, and lawnmower when CGT is selected;
- renderer smear clamped at 24 px by default (Phase 4C made the physical renderer an explicit option: `smear_model: 'physical'`).

**Measured before Phase 4C:**
- P(lock ≤ 2 s) 14.4 % (5 °/s) / 12.1 % (10 °/s), SIMULATED;
- handover 1.10 / 1.03 s;
- PS-max video loss 25–71 %;
- blur detection 3–15 %.

## 4. Hypothesis (pre-registered: `docs/PHASE4C_RESEARCH_EXPERIMENT_PLAN.md`, `docs/phase4c/PREREGISTRATION_LOG.md`)

1. **Observability boundary.** A visible frame is accepted iff the smear-to-gate ratio Γ_g = s/(L + 2) ≤ 1 and the photometric ratio is high enough (B1, EXP-C1).
2. **Speed optimum.** At σ 20 DN with a 10 °/s actuator, the acquisition-optimal commanded search speed is 5.5 ± 1.5 °/s (A1). At σ ≤ 10 DN the optimum is the actuator limit, where the derived tolerance already sits.
3. **Predictive validity.** The model ranks held-out cells correctly: Spearman ρ ≥ 0.8 on P(lock ≤ 2 s), and no cell above its bound (A2).
4. **Design implication.** With the derived tolerance, the next lever is the handover, the centring pull-in (D2), not the pattern (D1, Phase 7).

## 5. Mathematical formulation (`research/acquisition-model/model.mjs`)

**Smear, per frame:**

> s = η·w/f

| Symbol | Meaning |
|---|---|
| w | beacon image speed, px/s; w = (camera slew + target rate)·k, plus jitter / platform displacement when present |
| η | exposure fraction |
| f | frame rate |
| k = 160 px/° | plate scale |

**Two normalised observability ratios:**
- **Gate ratio:** Γ_g = s/(L + 2). The detector's smear branch admits a streak whose extent along the motion, b + s, is ≤ b + 2 + L (`src/sim/detector.ts`).
- **Photometric ratio:** Γ_p = peak(s)/(k_σ·σ_tot), with:
  - peak(s) the renderer's streak peak (≤ 7 flux-split copies of the b = 10 px beacon at A₀ = 210 DN);
  - σ_tot = √(3.2² + σ_n²);
  - k_σ = 5, the detector threshold.

  This is the SNR half of Jones et al.'s trailing loss.

**Per-frame detection:**

> P_d = 1[Γ_g ≤ 1] · Φ((peak − k_σ·σ_tot)/σ_tot)

**Coverage:**
- t_vis(x), the first time a uniformly placed static target enters the detectable footprint;
- from an exact kinematic sweep of OptiTrack's own deterministic planner waypoints (no target information).

**Acquisition:**

> t_lock = t_vis + E[frames to the first detection]/f + h

- h is the handover (first true acceptance → lock), **fitted on dev seeds only** (96000–96019).
- Outputs: P(lock ≤ 2 s) and RMST(15 s).

**Search-speed rule (an application of Tankasala / Lanča / Zhao):**

> v* = min(v_act, v_gate(L), v_SNR(σ))

**What the model omits** (stated before testing):
- path-follower lag and acceleration ramps;
- start-corner transit dynamics beyond the waypoint kinematics;
- target motion during search;
- edge effects of the detectable footprint;
- the detector's connected-component and area tests beyond the peak pixel.

It is therefore expected to over-predict P(lock ≤ 2 s); A2 tests the ranking and treats the prediction as a bound.

## 6. Experimental protocol

All rules were fixed before the runs (`docs/phase4c/PREREGISTRATION_LOG.md` entries 1, 1a, 2).

**Seeds:** fresh: 100000–100131, 101000–101032, 103000–103019 and 104000–104024 (A3) (simulation); 3100–3103, 3200–3205 and 3300–3307 (GT-1 eval-03).

**Smear model:** physical (`smear_model: 'physical'`, P1).

**Statistics:** paired bootstrap, 10,000 resamples, `Math.imul` RNG. Video metrics use 1 s blocks.

**Isolation:** each campaign ran in a frozen snapshot tree, so later source edits could not reach it. The tree is named in each result.

**Cloud runs:** A2-dev, A1, D2, Phase 7 and A3 ran in a cloud session, the user's choice, on the frozen RUN2 code pushed to a private repo. They were verified here: raw logs, recomputed evaluations and 23 sampled replays identical.

| Test | Cells × arms × seeds | Decides |
|---|---|---|
| B1 smear tolerance × slew | 24 cells × 6 tolerances × 25 seeds (3,600) | Hypothesis 1; derived-rule optimality |
| EXP-C1 exposure × fps × slew | 12 cells × 1 arm × 25 seeds × 4 motions (1,200) | Hypothesis 1 across η, f |
| A2 model cells | 9 cells (slew × σ) × 2 arms × 100 (1,800); dev fit 720 | Hypothesis 3 |
| A1 speed sweep | 5 speeds × 100 (500) | Hypothesis 2 |
| D1 pattern | 4 cells × 3 patterns × 128 (1,536) | Lawnmower promotion at physical smear |
| D2 pull-in | 2 slews × 4 arms × 132 (1,056) | Hypothesis 4 |
| Phase 7 search | 8 strata × 3 strategies × 20 seeds × 4 motions (1,920) | Pattern / strategy promotion |
| DIST-4C | the Phase 4A grid + atmosphere (840) | Disturbance completeness on physical smear |
| GT-1 eval-03 | 12 main + 6 blur / stress + 8 PS-max extension videos; 3–8 arms each | H1, H2, E1, E2, B2 (Experiment A) |
| A3 (entry 3, written after A1 / A2) | 2 σ × 8 speeds × 4 motions × 25 (1,600) | Fresh test of the post-hoc confirmation-edge revision |

---

## 7. Results (measured data only)

**Sources:** every number is from the result files named in each heading (`docs/phase4c/results/`).

**Two CIs are quoted where they differ:**
- the pre-registered paired bootstrap over (cell, seed) units;
- the seed-clustered bootstrap of correction 4C-4.

The clustered CI is the honest width, because a seed fixes the start for every motion.

### 7.1 SIH core engineering

| Item | Result | Label |
|---|---|---|
| **P1** smear-correct renderer (opt-in `smear_model: 'physical'`) | Per-frame smear at 10 °/s ≈ 30 px in view; it was clamped at 24 px. Bit-identical below the clamp. DIST-4C: 594 / 680 Phase 4A runs identical, and all 86 differing runs are in cells whose smear exceeds 24 px. darkhorse-check 48 / 48 with the default unchanged. | SIMULATED |
| **MP4-PTS** exact decoder timestamps | blink-01 CFR clean: 2-frame drops 13 / 24 → 0 / 24, loss 5.86 → 1.56 %. VFR clean unchanged. VFR noise 9.16 → 8.38 %. | MEASURED (synthetic truth) |
| **FPS-1** Benchmark Lab pipeline | 23.7–23.8 FPS vs 12.1–12.7 FPS under load (≈ 1.9 ×), frame-exact guards pass. Quiet machine (no campaigns): **29.6–29.7 FPS** for both policies, against 14.17 FPS idle in Phase 4A (≈ 2.1 ×). It now runs at the 30 fps source rate. | MEASURED (this Mac) |
| **P2** two labelled acquisition metrics (`P2_TWO_METRICS.md`) | Cold P(lock ≤ 2 s) (PS-16, primary) 9–19 % for CGT + lawnmower + derived tolerance at σ 0. From first visibility it is 91–99 %, with a median of 1.03–1.10 s. **The PS-16 gap is search coverage plus a ≈ 1.1 s handover, not detection.** | SIMULATED |
| **DIST-4C** (`DIST_4C.md`) | Phase 4A grid on the physical renderer: one PS-row change in 680 paired runs (vibration v1.0, CGT, seed 85009 loses PS-18). Atmosphere family (fog / haze / rain / low light) 160 / 160 pass, but it did not stress the detector. PS-17 still fails under jitter, vibration, turbulence t1.0 and platform motion ≥ 10 °/s for both arms. | SIMULATED |
| **PKG** portable package | Rebuilt from the final tree and run in a clean environment (fresh copy, empty HOME, PATH=/usr/bin:/bin, env -i): **11 / 11 checks pass**. They cover the secret scan, startup (14 s), the 4 pages, simulation run + report, MP4 analysis with the bundled ffmpeg against truth, evidence campaigns, Benchmark Lab in the browser and clean shutdown (`docs/phase4c/checks/final/portable-test.json`). | MEASURED |

### 7.2 Observability boundary (hypothesis 1)

**B1** (3,600 runs; `B1_SMEAR_SWEEP.md`, `MODEL_B1_EDGE.md`):

| Test | Result |
|---|---|
| (i) at 10 °/s, the 24 px tolerance fails while the derived 38 px works | **NOT REJECTED.** Δ RMST (24 − 38) = +2.85 s [2.20, 3.50]; clustered [1.89, 3.80] |
| (ii) the derived tolerance is the smallest without penalty | Pre-registered rule **REJECTED**, narrowly, at 7.5 °/s: L 38 / 46 beat derived 30 px by −0.088 s [−0.210, −0.000]. The clustered CI [−0.265, 0.000] does not exclude 0, so this rejection is **not robust**. |
| Gate-edge model Γ_g ≤ 1 | Agrees in 370 / 378 smear bins (97.9 %). The 8 disagreements are σ 10 bins accepted beyond the edge, because thresholding truncates the faint streak ends. |

**EXP-C1** (1,200 runs; `C1_EXPOSURE.md`, `MODEL_C1_EDGE.md`): η ∈ {0.3, 0.6, 0.9} × f ∈ {30, 60} × v ∈ {5, 10}.
- The generalised derived tolerance gives ≥ 99.78 % visible-frame acceptance in all 12 cells → **NOT REJECTED**.
- The gate edge agrees in 105 / 105 bins. The one cell whose smear crosses its edge (η 0.9, 60 fps, 10 °/s; predicted 31 px) drops to 57 % in the 30–32 px bin and 22 % in the 32–34 px bin.
- P(lock ≤ 2 s) is 19–24 % in every cell: exposure and frame rate do not move it.

### 7.3 Acquisition model (hypotheses 2 and 3)

**Detail:** `docs/PHASE4C_ACQUISITION_MODEL_RESULTS.md`.

- **A2** (1,800 runs, 9 held-out cells): Spearman ρ = 0.55 on P(lock ≤ 2 s) (needs ≥ 0.8) → **FAIL**. RMST ρ = 0.40. No cell exceeded its bound, but every cell sat 1.4–24.5 pp below the prediction.
- **A1** (500 runs, σ 20, 10 °/s actuator):
  - The coarse rule's prediction holds: **NOT REJECTED**. The optimum is 4 °/s, inside [4, 7]; 10 °/s is worse by +2.46 s [1.21, 3.73] (clustered [0.26, 4.79]).
  - The optimum is at the lowest tested speed, and 5.5 °/s was the **worst** speed.
  - The full model predicts 8.5 °/s (ρ = −0.70) → **FAIL**.
- **Photometric edge, σ 20:** the continuous form predicts 20.7 px; the measured 50 % crossing is at 16–20 px. The discrete-copy implementation over-predicts detection above 22 px by ≈ 25 pp.
- **POST-HOC decomposition:**
  - The CGT acquisition needs 3 consecutive frames at ≥ 20 dB (peak ≥ 10 σ), twice the detector's 5 σ. This creates a regime R2 in which the beacon is accepted but never confirmed.
  - A1 at 5.5 °/s: 100 / 100 runs detect the target, 45 lock, 19.3 unconfirmed accepted frames per run, 79 % of them below 20 dB.
  - Beyond the detection edge (R3), first detections come increasingly from lane-end slow-downs: 30 % → 65 % from 7 → 10 °/s.
  - The A2 RMST residual grows by regime: R1 1.2 s, R2 4.1 s, R3 6.3 s.
  - **A3 (§7.7) tested it on fresh seeds and rejected it as a whole.** The onset of the pile-up and the σ 10 speed result held; the regime ordering did not.

### 7.4 Handover (hypothesis 4): D2 (1,056 runs; `D2_PULLIN.md`)

**Result:** the proximate-time-optimal pull-in (`ptos`) vs the PID pull-in.

| Measure | pid | ptos |
|---|---|---|
| Δ P(lock ≤ 2 s), pooled | — | +7.6 pp [4.5, 11.0] (clustered [2.7, 13.3]) |
| Median handover, pooled | 1.07 s | 0.73 s |
| P(lock ≤ 2 s), 5 °/s | 37.9 % | 43.9 % |
| P(lock ≤ 2 s), 10 °/s | 25.8 % | 34.8 % |

- **Verdict:** the pre-registered rule needs a handover < 0.7 s, so it **FAILS** pooled and at 5 °/s (0.77 s). It **PASSES** at 10 °/s:
  - handover 0.60 s;
  - +9.1 pp [4.5, 14.4], clustered [0.8, 18.9].
- **Guards:** no regressions (chatter 0, false locks 0, early-lock error 7.2 vs 7.3 px).
- The `ptos_smear` and `ptos_lead` variants are identical to `ptos` within noise.
- The handover, not the pattern, is the remaining lever inside the 2 s window. That is consistent with hypothesis 4.

### 7.5 Search pattern and strategy

**D1** (1,536 runs; `D1_PATTERN.md`):
- Lawnmower vs spiral at 10 °/s, pooled: −2.23 s [−3.19, −1.26] (clustered [−4.48, −0.01]) → lawnmower still better, **NOT REJECTED**.
- **Interaction:** at 10 °/s with σ 10 DN, lawnmower is worse than the constant-speed spiral by +2.57 s [1.17, 3.97] (clustered [0.04, 5.07]), and it acquired only 69.5 % of runs.

**Phase 7** (1,920 runs; `P7_SEARCH.md`): lawnmower stays.
- **Greedy (uncertainty-aware):**
  - RMST −0.81 s [−1.30, −0.33], which is not significant under clustering ([−2.31, 0.73]);
  - P(lock ≤ 2 s) +0.0 pp;
  - more ≤ 1 s reacquisitions (145 vs 129 of 320);
  - it fails the rule, which needs both metrics to improve.
- **Constant-speed spiral:** +1.53 s worse (clustered [−0.20, 3.34]).
- Full-frame coast search was not reintroduced as a default.

### 7.6 Experiment A — the PS-max video floor (GT-1 eval-03)

**G1** (eval-02 dev data, registered analysis):
- 86.0 % of PS-max visible-frame misses are gate-limited (truth > 101 px from the prediction);
- 2.7 % are SNR-limited (≤ 6.7 % even if the whole ambiguous band is counted as SNR-limited).
- Track-before-detect, in-gate rescue and matched filtering are therefore **closed** for PS-max.

**eval-03** (fresh, 26 videos; `EXP_A_EVAL03.md`; MEASURED on synthetic truth). Default PS-max loss 12.2–57.3 % (median 39.6 %).

| Arm | PS-max loss | Pre-registered result |
|---|---|---|
| **H1** innovation-covariance ROI | Δ −23.0 pp [−29.1, −17.0] | **FAIL** on guards only: max accepted error 1.742 px (limit 1.5); detection −1.65 / −1.47 pp on two noise videos (limit −1 pp), with loss unchanged |
| **H2** jitter as measurement noise (R ≥ J²/3) | 52–70 % (worse) | **FAIL**, harmful. Rejected. |
| **E1** coverage-triggered full frame | 1.5–6.6 % (9 / 12 < 5 %); ≤ 1 s reacquisition 24 / 24 vs 13 / 24 | **FAIL** on one guard: false-lock frames up in 3 of 12 main videos (limit 2) |
| **E2** gated full-frame re-entry | 1.7–6.7 % (11 / 12 < 5 %) | Rule 2 **NOT MET** (false-lock frames up in 3 main videos). Third failure, so full-frame coast search is **KILLED for the PS path**. |
| **B2** photometry-conditioned smear acceptance | — | **FAIL**: figure8_psmax detection and loss worse; blur gains kept |

- **G1 replicates on fresh data:** 91.5 % gate-limited, 1.5 % SNR-limited.
- **Floor classification** (judgement from the evidence; no quantitative rule was registered): **E = A + B**.
  - A: implementation, the ROI is sized from the state σ only. H1 removes 23 pp.
  - B: search / re-entry, the coast window misses the jittered beacon. Full-frame re-entry removes most of the rest.
  - Not C: observability. Not D: < 5 % loss is reached at PS-max.
  - Every arm that removes the floor adds false-lock frames beyond the guard. **The floor is a loss vs false-lock trade-off.**

### 7.7 Fresh test of the confirmation-edge decomposition (A3)

**Run:** 1,600 runs on fresh seeds 104000–104024, pre-registration entry 3 (`A3_CONFIRM.md`). Cloud, verified locally: raw logs identical; 6 / 6 replays identical; local decision byte-identical.

**Pre-registered verdict: REJECTED.** All four predictions had to pass, and P2 failed.

| Prediction | Result |
|---|---|
| P1 | **PASS.** The accepted-but-unconfirmed pile-up occurs exactly in the 4 predicted cells: 16 / 16, U = 12.9–17.9 per run vs ≤ 3.6 elsewhere. That includes the σ 10 boundary between 8 and 9 °/s. |
| P2 | **FAIL.** At σ 20 the worst speed is 7 °/s, just past the detection edge (RMST 12.92 s), not an R2 speed (11.31 / 12.50 s). |
| P3 | **PASS.** ρ = −1 over 7–10 °/s. |
| P4 | **PASS.** At σ 10, the 10 °/s actuator limit costs +6.26 s [5.26, 7.26] (clustered [4.35, 8.09]) against 8 °/s: 11.48 vs 5.22 s, 45 % vs 100 % acquired. Phase 4B hypothesis 2 is contradicted. |

- **Decomposition:** stays RESEARCH. Its parameters are not tuned further.

### 7.8 Multi-beacon designation (O1; `docs/phase4c/o1/O1_RESULTS.md`)

- **FAIL:** designation retention was 52–87 % in the clean cells, against the ≥ 95 % rule, with a stale operator cue.
- Not merged. PS row 8 stays MISSING. Single-target behaviour is untouched.

### 7.9 Adaptive acquisition FOV (N1 stage 1; `N1_STAGE1.md`, CALCULATED)

- **Ceiling:** an FOV factor z = 1.5 lifts the blind ≤ 2 s ceiling at 5 °/s from 44 % to 72 %, and z ≥ 2 reaches 100 %. z ≥ 2 also clears the 10 σ confirmation edge.
- **Stage 1 does not abandon N1.**
- **Stage 2 is not run:** it needs the user's DEC-2 reading of "user-defined FOV".

### 7.10 Statistical sensitivity (correction 4C-4; `CLUSTER_CHECK.md`)

- **Seed dependence:** the seed fixes the target start for every motion. As a result, for one nominal condition P(lock ≤ 2 s) varies from 9 % to 38 % across seed sets (pooled over 128 seeds: 20.5 %).
- **Clustered CIs** are 1.5–3 × wider.
- **What changes:**
  - B1 (ii) and both Phase 7 RMST differences lose significance;
  - D2 at 5 °/s reaches a lower bound of 0.000.
- **What survives:**
  - B1 (i);
  - D1 at 10 °/s;
  - A1;
  - D2 pooled;
  - the D2 10 °/s sub-pass.
- **No promotion decision changes.**

## 8. Failure cases

1. **The post-hoc confirmation-edge revision was rejected on fresh seeds (A3).** Its three-regime ordering is wrong: the region just past the detection edge is the worst. P1 and P4 held.
2. **The acquisition model, as pre-registered, failed.**
   - A2: ρ 0.55 < 0.8.
   - A1: the ranking was inverted (ρ −0.70).
   - Cause found post-hoc: a missing confirmation edge, plus a discrete-copy photometric term that is wrong above 22 px.
3. **The level of P(lock ≤ 2 s) is over-predicted by 15–25 pp even in the R1 cells.**
   - The path-follower lag and acceleration ramps were omitted, as stated in advance, and are not quantified.
   - A2 7.5/σ10 is unexplained.
4. **D2's pre-registered rule failed** pooled (handover 0.73 s against < 0.7 s), although the effect is positive with the CI excluding 0.
5. **B1 (ii)'s rejection is within resampling noise once seeds are clustered.**
6. **At 10 °/s and σ 10 DN, lawnmower loses to the constant-speed spiral** and acquires only 69.5 % of runs. This is consistent with R2 (32 px > 27.8 px).
7. **Greedy search improved RMST but not P(lock ≤ 2 s).** Neither difference survives clustering.
8. **O1 multi-beacon retention: 52–87 %.**
9. **Every PS-max video fix failed a guard (eval-03).** H1 failed on the accepted error (1.742 > 1.5 px) and on noise-video detection. E1 and E2 failed on false-lock frames (3 > 2 videos). H2 was harmful. B2 made figure8_psmax worse. Full-frame coast search is killed for the PS path after its third failure.
10. **One DIST-4C run regressed** under 1.0° vibration with the physical smear.
11. **PS-17 fails for both arms** under jitter, vibration, strong turbulence and fast platform motion. This is unchanged from Phase 4A, and nothing in Phase 4C addressed it.
12. **Infrastructure:**
    - ffprobe's 60 s probe timeout under heavy load killed eval runs; they were re-run unchanged.
    - The disk filled to 3 GB, and eval-03 stopped and was resumed with the same frozen tree, scenarios and arms.

## 9. Boundary conditions (where these results hold)

| Dimension | Range covered |
|---|---|
| Evidence | Simulator (SIMULATED) and deterministic synthetic video with GT-1 truth (MEASURED on synthetic truth). **No real camera, no rig, no real recording:** sealed real_0009–0011 were never opened. |
| Optics and beacon | 4° × 3° FOV, 640 × 480, k = 160 px/°; square beacon 10 px, A₀ ≈ 210 DN |
| Noise | Gaussian σ 0 / 10 / 20 DN (plus the Phase 4A noise / jitter / vibration / turbulence / platform / atmosphere families in DIST-4C) |
| Motion | Slew 5–10 °/s per axis (diagonal up to √2 ×); η 0.3–0.9; 30 / 60 fps; target motions linear / circular / figure-8 / random |
| Start | Camera centred on a 1,991 px screen; target uniform (`scene.ts`) |
| Tracker | CGT state machine as shipped (acquire: 3 frames at ≥ 20 dB; lock |e| + kσ < 0.11°); lawnmower unless stated |
| Not modelled | Detector / actuator latency (F1 / J1 not run: no latency hook), rolling shutter, non-Gaussian sensor noise, real optics PSF, path-follower lag in the analytic model |

## 10. Implications for FSOC PAT design

These are design rules supported by the measurements above, with the boundary conditions of §9.

1. **Size the detector's streak allowance from the slew.** Use L = ⌈η(v + v_t)k/f⌉ + 2 on the diagonal rate. The gate edge is validated on fresh data (97.9 % / 100 % of bins). A fixed allowance silently blinds the search at higher slew: +2.85 s at 10 °/s with 24 px.
2. **Set the acquisition-confirmation threshold for the smeared streak, not the static spot.**
   - A confirmation threshold above the detection threshold creates a speed band in which per-frame detection looks healthy but acquisition never starts.
   - Per-frame metrics alone will not reveal it.
   - Where the band starts was predicted correctly on fresh seeds (A3 P1, 16 / 16). The broader regime model was rejected (A3 P2).
3. **Do not sweep at the actuator limit by default.**
   - At σ 20 DN, 4 °/s was best (A1, A3).
   - At σ 10 DN, 8 °/s beat the 10 °/s limit by 6.3 s RMST on fresh seeds (A3 P4).
   - The speed must stay below the confirmation edge for the operating noise.
4. **Budget the handover.**
   - About 1.1 s of a 2 s acquisition budget goes from first detection to lock.
   - A time-optimal pull-in recovers 0.3–0.5 s, worth +9 pp P(lock ≤ 2 s) at 10 °/s.
5. **Fix coverage geometry before tuning.**
   - Lock within 2 s from a random start is coverage-limited: ≈ 8 % of starts are in the first FOV, and the blind ceiling is 44 % at 5 °/s.
   - Only a wider field of regard (N1) or a cue / prior (smaller search region) moves it.
6. **Report acquisition statistics clustered by start condition.** Pseudo-replication over motions narrows the CIs 1.5–3 ×.

## 11. What is established prior art

| Element | Prior art |
|---|---|
| Scan-rate optimum (coverage vs per-look detection) | Mallett & Brennan 1963; Koopman sweep width; Lanča et al. 2025 |
| Speed-dependent detection radius and expected-time acquisition objective in lasercom | Zhao et al. 2025; Hechenblaikner et al. 2023 |
| Blur ≤ tolerance and v ≤ actuator coverage constraints | Tankasala et al. 2022 |
| Trailing loss = algorithm part + SNR part; streak peak ∝ 1/v | Jones et al. 2018; Wei et al. 2014; Yan et al. 2016 |
| A confirmation stage (M-of-N, consecutive hits at a higher threshold) | Classical track confirmation (Bar-Shalom family; radar M-of-N) |
| Time-optimal / proximate-time-optimal pull-in; innovation-covariance gating; IMM | Classical servo and tracking literature |
| Smaller prior region → sub-second acquisition | Wang et al. 2026 |
| Gaussian-blob detection, Kalman, PID, spiral / lawnmower search | Textbook |

Pi_O, normalised beam-width ratios, pointing-loss equations and latency prediction carry **no novelty claim** (Phase 4B ledger).

## 12. What OptiTrack contributes

This is engineering and measurement for one concrete system class. It is not a new principle, and nothing here is claimed as novel.

- **A falsification record:** the pre-registered acquisition model failed, and it is reported as failed. The parts that survived fresh data are identified: the gate edge, and the continuous photometric edge.
- **Two defects in the earlier evidence base, found and corrected:**
  - the hidden 24 px smear clamp (P1, opt-in physical renderer, bit-identical below the clamp);
  - pseudo-replicated CIs (correction 4C-4).
- **A measured decomposition of where acquisition time goes** in a PS-class coarse-pointing camera:
  - coverage vs handover (P2: 9–19 % cold vs 91–99 % from first visibility);
  - gate vs SNR misses on PS-max video (G1: 86 % vs 2.7 %);
  - a confirmation-stage bottleneck whose onset was predicted on fresh seeds (A3 P1); the full regime model was rejected (A3 P2).
- **Reproducible infrastructure:**
  - frozen snapshot trees per campaign;
  - SHA-pinned pre-registration;
  - recompute-and-verify of every raw log;
  - cross-machine replay: 17 / 17 identical between Node 22 (cloud) and Node 24 (local).

## 13. What remains theoretical

- **An acquisition model that ranks conditions correctly.** Both the pre-registered model (A2 / A1) and the post-hoc confirmation-edge revision (A3 P2) were rejected. Only the gate edge, the photometric edge (continuous form), the confirmation-edge location and the A3 P4 speed result are supported by fresh data.
- **N1 adaptive FOV:** stage 1 is CALCULATED only; stage 2 needs DEC-2.
- **Latency effects** (F1 lead to command time, J1 lag budget): not simulated (no latency hook).
- **Link-level pointing budget** (I1) and any claim about real FSOC terminals.
- **Hardware behaviour:** photon-to-motion latency (J2) and the HIL tests (K1–K5, H0–H6 checklists ready). All are blocked on the rig, the gimbal build and flashing permission.
- **Real-video behaviour:** wrong-object re-entry (E3) needs GT-0 human labels. The sealed recordings were not used.

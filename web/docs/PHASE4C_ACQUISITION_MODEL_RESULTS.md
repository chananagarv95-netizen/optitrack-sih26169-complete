# Phase 4C — acquisition / observability model: predictions, measurements, residuals

**Date:** 2026-10-03.

**Model:** `research/acquisition-model/model.mjs`. Formulation: `docs/PHASE4C_RESEARCH_REPORT.md` §5.

**Validation:** `research/acquisition-model/validate.mjs`. Outputs:
- `docs/phase4c/results/MODEL_B1_EDGE.md`
- `docs/phase4c/results/MODEL_C1_EDGE.md`
- `docs/phase4c/results/MODEL_A2_A1.md`

**Labels:**

| Label | Meaning |
|---|---|
| SIMULATED | OptiTrack engine, physical smear (`smear_model: 'physical'`, P1) |
| DERIVED | From the model |
| POST-HOC | Found after the pre-registered results were known; §6 tested it on fresh data and rejected it as a whole |

**No novelty is claimed.** Every element is an application of prior art (§7).

---

## 1. What was pre-registered

The chain is:

> slew → image motion → smear s = η·w/f → gate ratio Γ_g = s/(L + 2) and photometric ratio Γ_p = peak(s)/(5 σ_tot) → per-frame P_d → coverage t_vis → t_lock = t_vis + E[frames to detection]/f + h

- The handover h was fitted on the dev seeds only (A2-dev).
- The pre-registered tests were:
  - the gate edge (B1, EXP-C1);
  - acquisition ranking and bound (A2: Spearman ρ ≥ 0.8 on P(lock ≤ 2 s), and no cell above its bound);
  - the search-speed optimum (A1: 5.5 ± 1.5 °/s at σ 20 DN).

The rules are in `docs/phase4c/PREREGISTRATION_LOG.md`, entries 1 / 1a / 2.

## 2. Results at a glance

| Component | Prediction | Measured | Residual | Verdict |
|---|---|---|---|---|
| Gate edge Γ_g ≤ 1, tolerance × slew (B1, 3,600 runs) | acceptance ≥ 50 % iff s ≤ L + 2 | 370 / 378 smear bins agree (97.9 %) | 8 bins, all at σ 10 DN, all *accepted although predicted rejected* (thresholding shortens the faint streak ends) | **holds** |
| Gate edge, exposure × fps × slew (EXP-C1, 1,200 runs) | the same, with L = ⌈η(v + 1.1)k/f⌉ + 2 | 105 / 105 bins (100 %). The only crossing cell, e9_f60_v10, has predicted edge 31 px; the measured 30–32 px bin is at 57 % and 32–34 px at 22 %. | < 2 px | **holds**. EXP-C1: every cell ≥ 99.78 % visible-frame acceptance → NOT REJECTED |
| Photometric detection edge s_d = b·A₀/(5 σ_tot), σ 20 DN | 20.7 px (continuous form) | the 50 % crossing is at 18–20 px (A1, all speeds pooled; ≥ 770 frames per bin from 16 to 22 px) and 16–18 px (A2 σ 20 cells); the roll-off begins at ≈ 12 px | −1 to −4 px | **approximately holds** (continuous form) |
| Same edge, discrete-copy implementation in `model.mjs` | P_d = 0.29 plateau over 22–27 px; 0.02 at 32 px | 0–4 % above 22 px | +25 pp over 22–27 px | **implementation wrong** at large smear |
| A2 acquisition ranking: P(lock ≤ 2 s) over 9 cells | ρ ≥ 0.8 | ρ = 0.550 (RMST ρ = 0.400) | −1.4 to −24.5 pp per cell (all below the prediction) | **FAIL** (pre-registered) |
| A2 bound: no cell above its upper bound | 0 / 9 above | 0 / 9 above | — | holds, but not informative: the bound is loose |
| A1 search-speed rule v* = min(v_act, v_gate, v_SNR), 4B coarse form | optimum in [4, 7] °/s; 10 °/s worse | optimum 4 °/s (the lowest tested); 10 − 4 = +2.46 [1.21, 3.73] s (seed-clustered [0.26, 4.79]) | — | **NOT REJECTED**, but not bracketed, and 5.5 °/s was the **worst** speed |
| A1 ranking by the full model | predicted optimum 8.5 °/s | measured optimum 4 °/s; ρ = −0.70 over 5 speeds | RMST +0.58 to +6.10 s | **FAIL** |
| POST-HOC confirmation-edge decomposition, fresh test A3 (1,600 runs; §6) | P1 pile-up location, P2 regime ordering, P3 lane-end trend, P4 σ 10 actuator limit not optimal | P1 16 / 16, P3 ρ = −1, P4 +6.26 s [5.26, 7.26]; **P2 wrong**: the worst speed is just past the detection edge | — | **REJECTED** (pre-registered: all four). P1 and P4 hold on fresh seeds. |

**In one line:** the geometric part of the chain (smear → gate) is validated on fresh data. The photometric edge is approximately right in its continuous form. The acquisition model as built does not rank the cells or speeds correctly. The post-hoc confirmation-edge revision was rejected as a whole on fresh seeds (A3: P2 failed). Two of its parts did hold: the location of the confirmation edge (16 / 16 cells), and the result that the actuator limit is not the optimum at σ 10 DN.

## 3. Predicted feasibility of PS-16 (lock within 2 s from a random start)

| Quantity | Value | Label |
|---|---|---|
| Handover h, first true acceptance → lock (dev seeds) | 1.03–1.17 s | SIMULATED |
| Search time left inside 2 s | ≤ 0.97 s | DERIVED |
| Starts with the target already inside the first 4° × 3° field of view (10,000 seeds, `scene.ts` placement) | 7.9 % | DERIVED |
| Model upper bound on P(lock ≤ 2 s), σ ≤ 10 DN, PS envelope 5–10 °/s | 23.8–31.1 % | DERIVED |
| Measured, A2 seed set (25 seeds), σ ≤ 10 | 4–13 % | SIMULATED |
| Measured, pooled over 128 seeds from five campaigns, 5 °/s σ 0, lawnmower, derived tolerance | 20.5 % | SIMULATED |
| Measured, fastest pull-in arm (D2 `ptos`, h = 0.60–0.77 s), D2 seed set | 34.8–43.9 % (this seed set is favourable: ≈ +2.5 SE, correction 4C-4) | SIMULATED |

- **Feasibility statement:** with a centred start, a 4° × 3° field of view and a ≈ 1 s handover, most uniformly random starts cannot be locked within 2 s.
  - This is a coverage limit, not a tuning gap.
  - Shortening the handover (D2) raises the fraction, but cannot reach a majority unless the prior search region shrinks. Prior art: Wang et al. 2026, sub-second acquisition from a small prior region.
- **Comparability:** absolute P(lock ≤ 2 s) levels depend strongly on the seed set (correction 4C-4). Only same-seed paired differences are interpreted.

## 4. Residuals of the pre-registered model

**Sign of the residuals:** every A2 residual is negative for P(lock ≤ 2 s) and positive for RMST. The model over-predicts acquisition everywhere, as §5 of the research report anticipated (path-follower lag and acceleration ramps are omitted).

**The residual is not uniform.** Grouped by the regimes of §5 (the grouping is POST-HOC):

| Group (§5) | A2 cells | RMST residual, s |
|---|---|---|
| R1: confirmed in the sweep | 5/σ0, 5/σ10, 7.5/σ0, 7.5/σ10, 10/σ0 | 0.93, 0.93, 1.42, 1.73, 1.06 (mean 1.21) |
| R2: accepted, not confirmable | 10/σ10, 5/σ20 | 5.28, 2.94 (mean 4.11) |
| R3: not detectable in the sweep | 7.5/σ20, 10/σ20 | 6.28, 6.36 (mean 6.32) |

The pre-registered model has a single photometric edge. That is enough for R1 but not for R2 or R3, and it is what breaks the ranking.

## 5. POST-HOC decomposition: a third edge — acquisition confirmation

**Source:** `research/acquisition-model/posthoc/acq-chain.mjs`, outputs `posthoc/a1.md` and `posthoc/a2.md`. These read the same A1 / A2 raw logs after the results were known.

### 5.1 The mechanism

1. **The CGT state machine** (`src/sim/stateMachine.ts`, `updateCgt`) leaves SCANNING only after `acquireDwellS` = 3 consecutive frames that are:
   - detected;
   - accepted;
   - at SNR ≥ `TRACK.minAcquireSnrDb` = 20 dB.
2. **SNR definition:** 20 log₁₀((peak − bg)/bgStd) (`src/sim/detector.ts`). So 20 dB means peak ≥ 10 σ, twice the detector's 5 σ detection threshold.
3. **Consequence:** streaks whose peak lies between 5 σ and 10 σ are accepted by the detector but can never start an acquisition.

### 5.2 Evidence, A1 (σ 20 DN, 10 °/s actuator, L = 38 px; 100 runs per speed)

| Commanded °/s | Sweep smear px | Runs with a true acceptance | Locked ≤ 15 s, given detected | Accepted-but-unconfirmed SCANNING frames per run | Of those, SNR < 20 dB | First detections with the camera below ½ commanded speed | Visible frames before detection below ½ speed |
|---|---|---|---|---|---|---|---|
| 4 | 12.8 | 99 | 98 / 99 | 3.9 | 33 % | 12 % | 3 % |
| 5.5 | 17.6 | **100** | **45 / 100** | **19.3** | **79 %** | 11 % | 3 % |
| 7 | 22.4 | 87 | 45 / 87 | 3.5 | 66 % | 30 % | 2 % |
| 8.5 | 27.2 | 66 | 53 / 66 | 1.5 | 19 % | 40 % | 2 % |
| 10 | 32.0 | 69 | 59 / 69 | 1.6 | 17 % | 65 % | 4 % |

- **No fallbacks.** Once in ACQUIRING, no run fell back to SCANNING before lock, at any speed. The loss is entirely in SCANNING → ACQUIRING.
- **5.5 °/s.** Every run sees the target, but 55 runs never confirm it: about 19 accepted frames per run, mostly below 20 dB. The sweep passes the target repeatedly.
- **≥ 7 °/s.** The sweep streak is past the detection edge. Detections come increasingly from the 2–4 % of frames where the camera has slowed at lane ends and turns: 30 % → 40 % → 65 % of first detections. Lane ends per second grow with v, which explains the measured recovery of RMST from 7 to 10 °/s (11.00 → 10.33 → 9.49 s).

### 5.3 The three regimes

| Regime | Condition on camera sweep smear s = η·v·k/f | Behaviour | Measured RMST, A1 |
|---|---|---|---|
| **R1** | s ≤ s_c | detected and confirmed during the sweep | 7.04 s (4 °/s) — best |
| **R2** | s_c < s ≤ s_d | accepted, never confirmed; repeated pass-overs | 11.49 s (5.5 °/s) — worst |
| **R3** | s > s_d | not detected in the sweep; acquisition only at lane ends; improves with v | 11.00 → 9.49 s (7 → 10 °/s) |

**Edge values:**
- detection edge s_d = b·A₀/(5 σ_tot);
- confirmation edge s_c = b·A₀/((10 − β) σ_tot).

β is a peak-pixel noise bias: the maximum of many noisy streak pixels sits ≈ β σ above the signal.

**Where s_c sits, measured.** The edge is known only as a bracket:

| σ | Bracket | Cells that set it |
|---|---|---|
| 20 DN | 12.8 < s_c < 16 px | the A1 4 °/s cell is marginal; A2 5 °/s at 16 px piles up |
| 10 DN | 24 < s_c < 32 px | A2 7.5 °/s has no pile-up; A2 10 °/s piles up, 12.2 frames per run |

- **β = 2.8** reproduces both bracket midpoints: σ 20 → 14.4 px; σ 10 → 27.8 px.
- **β is fitted on this data,** so the R1 / R2 assignment of the A2 σ 10 cells is circular here.

### 5.4 What the decomposition does not explain

**A2 7.5/σ10.** P(lock ≤ 2 s) falls from 13 % (σ 0) to 5 %, with no pile-up and 99 / 99 detected runs locking. The cause is slower, not missed, acquisition, and is unexplained.

**The level of P(lock ≤ 2 s) in R1 cells.** Still over-predicted by 15–20 pp. Candidates are the omitted path-follower lag and acceleration ramps (stated before testing).

### 5.5 Consequence for Phase 4B hypothesis 2

Phase 4B said that at σ ≤ 10 DN the optimum search speed is the actuator limit. The decomposition predicts otherwise. At σ 10 DN and a 10 °/s actuator, 10 °/s falls in R2 (32 px > 27.8 px), so a slightly slower sweep (≤ 8.7 °/s) should beat it. That prediction is untested by A1 / A2, and is P4 of §6. It **passed** on fresh seeds: +6.26 s [5.26, 7.26].

## 6. Fresh pre-registered test of the decomposition (A3) — REJECTED (P2), with P1, P3, P4 passing

**Registration:** entry 3 of `docs/phase4c/PREREGISTRATION_LOG.md`, written 2026-10-03 before any A3 run. It fixes:
- the grid: `configs/phase4c-a3-confirm.json`, SHA-256 `3a3edaf0…`;
- the decision script: `scripts/phase4c/decide-a3.mjs`, SHA-256 `39df5735…`.

**Design:** 1,600 runs. σ ∈ {10, 20} DN × commanded speed ∈ {3 … 10} °/s × 4 motions × 25 fresh seeds (104000–104024), with a 10 °/s actuator, lawnmower and L = 38 px.

**Predictions (all four must pass):**

| Id | Rule |
|---|---|
| P1 | The pile-up U ≥ 5 frames per run occurs exactly in the R2 cells; ≥ 14 / 16 cells correct. Predicted R2: σ 10 at 9–10 °/s; σ 20 at 5–6 °/s. |
| P2 | At σ 20, the RMST minimum is at an R1 speed (3–4 °/s) and the maximum at an R2 speed (5–6 °/s). |
| P3 | At σ 20, ρ(v, RMST) ≤ −0.8 over the R3 speeds 7–10 °/s. |
| P4 | At σ 10, RMST(10 °/s) − RMST(8 °/s) > 0 (paired 95 % CI). |

**Where it runs:** the user's second-account cloud session, on the frozen RUN2 code (the private repo, commit `3d280f0`), with the same verification as chain 2.

**Result** (`docs/phase4c/results/A3_CONFIRM.md`; SIMULATED).
- Verified locally: raw logs identical, 6 / 6 replays identical on Node 24, and the local decision is byte-identical to the cloud's.

| Prediction | Measured | Result |
|---|---|---|
| P1 pile-up marks R2 | U ≥ 5 in exactly the 4 predicted R2 cells (σ 10: 12.9 and 16.8 per run at 9 / 10 °/s; σ 20: 15.7 and 17.9 at 5 / 6 °/s). U ≤ 3.6 in all 12 others. 16 / 16. | **PASS** |
| P2 σ 20 optimum in R1, worst in R2 | Optimum 4 °/s (R1, RMST 9.06 s). **Worst 7 °/s (R3, 12.92 s)**, the first speed past the detection edge. R2 is 11.31 / 12.50 s. | **FAIL** |
| P3 σ 20 R3 improves with speed | ρ = −1.000 over 7–10 °/s (12.92 → 11.61 s) | **PASS** |
| P4 σ 10: actuator limit not optimal | RMST(10) − RMST(8) = +6.26 s [5.26, 7.26]; seed-clustered [4.35, 8.09]. 11.48 vs 5.22 s; acquired 45 % vs 100 %. | **PASS** |

**Pre-registered verdict:** the confirmation-edge decomposition is **REJECTED**, because all four had to pass.

**What the fresh data do and do not support:**
- **Supported on fresh seeds:**
  - The confirmation edge s_c (β = 2.8, frozen before the run) predicts where the accepted-but-unconfirmed pile-up starts, at both noise levels: 16 / 16 cells.
  - At σ 10 DN, sweeping at the 10 °/s actuator limit is much worse than 8 °/s. This contradicts Phase 4B hypothesis 2 on fresh seeds.
- **Wrong:** the three-regime ordering. Just past the detection edge (R3 at 7–9 °/s, σ 20) is worse than R2, not better. A sweep that neither detects nor slows often enough at lane ends is the worst case.
- **Status:** the decomposition is not a validated acquisition model. It stays **RESEARCH**. The pile-up / confirmation-edge component is a measured observation, not a model.
- **Not tuned:** consistent with the registration, β, the edges and the regime ordering are not adjusted in Phase 4C.

## 7. Prior art (no novelty claimed)

| Element | Prior art |
|---|---|
| Smear-limited per-look detection vs coverage; optimum scan rate | Mallett & Brennan 1963; Koopman's sweep width; Lanča et al. 2025 |
| Detection-algorithm part + SNR part of trailing loss | Jones et al. 2018 |
| A confirmation stage (M-of-N, or a consecutive-hit rule with a higher threshold) as a separate acquisition bottleneck | Classical track confirmation logic (Bar-Shalom family; radar M-of-N) |
| Blur ≤ tolerance and v ≤ actuator as coverage constraints | Tankasala et al. 2022 |

What Phase 4C adds is measurement and falsification for this specific system: which edge binds where, with what residual. It does not add a new principle.

## 8. Reproduce

```
node research/acquisition-model/validate.mjs <backendDir> --b1 <B1> --c1 <C1> --a2 <A2> --a2dev <A2dev> --a1 <A1>
node research/acquisition-model/posthoc/acq-chain.mjs <A1 campaign dir>
node research/acquisition-model/posthoc/acq-chain.mjs <A2 campaign dir> --by-cell
node scripts/phase4c/cluster-check.mjs <RUN campaigns> <RUN2 campaigns-cloud>
node scripts/phase4c/decide-a3.mjs <A3 campaign dir>
```

**Campaign locations:**
- B1, C1, A2: `optitrack-web-PHASE4C-RUN/docs/phase4c/campaigns/`
- A2-dev, A1: `optitrack-web-PHASE4C-RUN2/docs/phase4c/campaigns-cloud/`

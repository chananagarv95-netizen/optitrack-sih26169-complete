# Phase 4C — final status (SIH closure + evidence + research experiments)

**Date:** 2026-10-03.

**Working tree:** `optitrack-web-PHASE4C-20261002`, uncommitted (git HEAD 7a4e4b5 plus Phase 3–4C changes). Nothing was committed, by instruction.

**Labels:**

| Label | Meaning |
|---|---|
| MEASURED | Synthetic-truth video or this Mac |
| SIMULATED | OptiTrack engine |
| CALCULATED / DERIVED | Model or geometry |

**Detail:**
- `docs/PHASE4C_RESEARCH_REPORT.md` (sections 1–13)
- `docs/PHASE4C_ACQUISITION_MODEL_RESULTS.md`
- `docs/phase4c/results/`
- `docs/phase4c/PREREGISTRATION_LOG.md` (entries 1, 1a, 2, 3)
- `docs/phase4c/CORRECTIONS_4C.md` (4C-1 … 4C-4)

**Defaults:** the production tracker / search / detector defaults are **unchanged**. No sealed-set access, live-deployment change, CAD change or ESP32 flashing.

---

## A. SIH requirements now satisfied

| Row | What changed in Phase 4C | Evidence |
|---|---|---|
| **R20 / K13**: processing ≥ 20 FPS, including the hosted Benchmark Lab at 2000 × 2000 | 14.2 → **29.6–29.7 FPS** (quiet machine; the 30 fps source rate); 23.7–23.8 FPS under heavy load. FPS-1 pipeline, frame-exact guards unchanged. PARTIAL → **IMPLEMENTED**. | MEASURED (`docs/phase4c/fps1/FPS1_RESULTS.md`) |
| **R16, video, target in view** | Acquisition ≤ 2 s on **12 / 12** fresh eval-03 main videos (0.23–1.10 s) | MEASURED (`EXP_A_EVAL03.md`) |
| Decoder timing (supports R18 / R19 on CFR video) | Exact rational PTS: CFR 2-frame drops 13 / 24 → 0 / 24; loss 5.86 → 1.56 % (blink-01) | MEASURED (`CORRECTIONS_4C.md` 4C-2) |

**Still satisfied (re-checked by the final regression):**
- 30 Hz cadence;
- ≥ 20 FPS in simulation and on the local video path;
- centroid error ≤ 10 px on synthetic video (eval-03 RMSE 0.056–0.216 px);
- performance-log fields;
- MP4 input with the PTZ bypassed.

Row-by-row: `docs/SIH26169_FINAL_REQUIREMENTS_STATUS.md` (51 IMPLEMENTED / 20 PARTIAL / 2 SIMULATED / 1 EXPERIMENTAL / 1 UNVERIFIED / 2 MISSING).

## B. SIH requirements still failing

| Row | Measured | Why (Phase 4C finding) |
|---|---|---|
| **R16** acquisition ≤ 2 s from a random start | 9–22 % of runs at 5 °/s, depending on the seed set (20.5 % pooled over 128 seeds) | Coverage-limited. 91–99 % lock within 2 s once the target is visible (P2). ≈ 8 % of starts are in the first FOV. Blind ceiling 44 % at 5 °/s (DERIVED). Handover ≈ 1.1 s. |
| **R17** error ≤ 10 px | FAIL under jitter, vibration, platform ≥ 10 px/frame, turbulence 1.0 (DIST-4C, both trackers), and under PS-max jitter on video | The jitter floor is DERIVED (Phase 4A). For PS-17 at PS-max this is a PS-level tension. |
| **R18** loss < 5 % | eval-03 default: 4 / 12 main videos pass; PS-max 12.2–57.3 % | Gate / re-entry-limited, not SNR-limited (§F). The experimental fixes reach < 5 % but fail false-lock guards. |
| **R19** reacquisition ≤ 1 s | eval-03 default: 5 / 12 videos (13 / 24 events) | The coast window misses curved and jittered motion; E1 reaches 24 / 24 but fails its guard |
| Motion blur on video, default options | Detection 1.5–21 % (eval-03) | The 24 px allowance helps blur but hurts figure8_psmax (B2 failed too) |
| **PS row 8** multi-beacon designation | MISSING | O1 FAIL: retention 52–87 % against ≥ 95 % |
| PS-17 on real optics; hardware closed loop | UNVERIFIED | GT-0 human review pending; rig blocked (§G) |

## C. Measurements obtained (Phase 4C)

| Set | Size | Label |
|---|---|---|
| Simulation campaigns (frozen snapshot trees; every raw log recompute-verified, 0 differences) | B1 3,600 · EXP-C1 1,200 · A2 1,800 · A2-dev 720 · A1 500 · D1 1,536 · D2 1,056 · Phase 7 1,920 · DIST-4C 840 · A3 1,600 = **14,772 runs** | SIMULATED |
| ↳ cloud runs (A2-dev, A1, D2, Phase 7, A3) | Cross-checked here: 23 / 23 sampled replays identical on Node 24 vs Node 22 | SIMULATED |
| GT-1 eval-03 (fresh) | 26 videos (12 main + 6 blur / stress + 8 PS-max ext) × 3–8 arms | MEASURED (synthetic truth) |
| P2 two acquisition metrics | 3,168 Phase 4A logs + every Phase 4C acquisition campaign | SIMULATED |
| FPS | Benchmark Lab under load (FPS-1 A/B) and on a quiet machine | MEASURED |
| Statistics | Seed-clustered re-analysis of every headline CI (`CLUSTER_CHECK.md`) | — |
| N1 adaptive FOV, stage 1 | Envelope for z ∈ {1, 1.5, 2, 3} | CALCULATED |
| Final regression, main tree (`docs/phase4c/checks/final/`) | darkhorse-check 48 / 48 · phase1a 9 / 9 · phase1b 13 / 13 · benchmark-check 5 / 5 · PS check 18 / 18 · median / Poisson / miss-tolerance bit-identity · library re-verify 6 / 6 traces · P1 identity (physical mode, byte-identical to the stored result; default mode 15 / 15 identical to Phase 4B) · tsc app + backend clean · eslint on changed files 0 errors (1 warning predating Phase 4C) | MEASURED |
| Portable package | Rebuilt; clean-environment test 11 / 11 (`portable-test.json`); Phase 4A evidence file untouched (SHA checked) | MEASURED |
| HIL preparation | H0–H6 checklists; self-checks h0 8 / 8, h6 11 / 11, hil_verdict 22 / 22, t1 5 / 5, t3 / t4 / t5 pass | MOCK / self-check only |

## D. Experiments passed (pre-registered rule met)

| Experiment | Result |
|---|---|
| **B1 (i)** fixed 24 px tolerance fails at 10 °/s; derived 38 px works | Δ RMST +2.85 s [2.20, 3.50] (clustered [1.89, 3.80]) |
| **Gate-edge observability** (B1, EXP-C1) | 370 / 378 and 105 / 105 smear bins |
| **EXP-C1** generalised derived tolerance | ≥ 99.78 % visible-frame acceptance in all 12 η × fps × slew cells |
| **A1** coarse search-speed rule | Optimum 4 °/s in [4, 7], 10 °/s worse by +2.46 s. Not bracketed; 5.5 °/s was the worst. |
| **D1** lawnmower vs spiral at 10 °/s | −2.23 s (clustered [−4.48, −0.01]) |
| **D2 at 10 °/s** (sub-result) | `ptos` pull-in +9.1 pp P(lock ≤ 2 s), handover 0.60 s (clustered [+0.8, +18.9] pp) |
| **G1** PS-max misses are gate-limited | 86.0 % (eval-02) / 91.5 % (eval-03); SNR-limited 2.7 % / 1.5 % |
| **A3 P1, P3, P4** (the overall A3 verdict is REJECTED, §E) | Pile-up location 16 / 16; lane-end trend ρ = −1; σ 10 actuator limit not optimal, +6.26 s [5.26, 7.26] |
| Engineering checks | P1 bit-identity below the clamp; MP4-PTS pre / post; FPS-1 frame-exact guards; DIST-4C completeness (594 / 680 identical, atmosphere 160 / 160); N1 stage 1 not abandoned |

## E. Experiments rejected

| Experiment | Outcome |
|---|---|
| **A2** acquisition-model ranking | FAIL: ρ 0.55 < 0.8 |
| **A1, full model** | FAIL: predicted optimum 8.5 °/s, measured 4 °/s, ρ −0.70 |
| **A3** confirmation-edge revision (post-hoc, fresh test) | **REJECTED**: P2 failed. The worst σ 20 speed is just past the detection edge, not in R2. |
| **B1 (ii)** derived tolerance is minimal | REJECTED narrowly (−0.088 s). Not robust under seed clustering. |
| **D2** pooled / 5 °/s | FAIL: handover 0.73 / 0.77 s vs < 0.7 s, although ΔP > 0 |
| **Phase 7** spiral_cs, greedy | Lawnmower stays. Greedy improved RMST but not P(lock ≤ 2 s); not significant clustered. |
| **H1** innovation-covariance ROI (video) | FAIL on guards (accepted error 1.742 > 1.5 px; noise-video detection −1.65 pp), despite −23 pp PS-max loss |
| **H2** jitter as measurement noise | FAIL: harmful (PS-max loss 52–70 %) |
| **E1** coverage-triggered full frame | FAIL: false-lock frames up in 3 / 12 (limit 2), despite PS-max loss 1.5–6.6 % and 24 / 24 reacquisitions |
| **E2** gated full-frame re-entry | NOT MET, the third failure. **Full-frame coast search KILLED for the PS path.** |
| **B2** photometry-conditioned smear | FAIL: figure8_psmax worse |
| **O1** multi-beacon designation | FAIL: retention 52–87 % |
| H2-IMM, F1, J1 | Not run (recorded in advance): IMM not implemented; no latency hook |

## F. New research conclusions

**What is new here is measurement and falsification for this system; no principle is claimed as novel.**

1. **The smear → gate step is validated on fresh data.** The streak allowance must scale with slew (diagonal √2), exposure and frame rate. A fixed allowance blinds the search: +2.85 s at 10 °/s.
2. **PS-16 from a random start is a coverage problem, not a detection problem:** 91–99 % lock within 2 s of first visibility, against 9–22 % cold. Only a larger field of regard (N1) or a prior / cue moves it materially. The fast pull-in buys +9 pp at 10 °/s.
3. **The acquisition-confirmation stage creates an "accepted but never confirmed" speed band.**
   - Cause: 3 frames at ≥ 20 dB, i.e. 10 σ, against the detector's 5 σ.
   - Its onset was predicted correctly on fresh seeds: 16 / 16 cells.
   - A three-regime model built on it was rejected.
4. **Sweeping at the actuator limit is not optimal under noise.** At σ 10 DN: 8 °/s beats 10 °/s by 6.3 s RMST (100 % vs 45 % acquired). At σ 20: 4 °/s is best. This contradicts Phase 4B hypothesis 2.
5. **The PS-max video loss floor is E = A + B:** ROI sizing (implementation) plus coast re-entry (search). It is **not** detector observability, and not a PS inconsistency for loss, since < 5 % is reached. The blocker is a loss vs false-lock trade-off.
6. **Pseudo-replication:** campaign CIs must be clustered by seed (start condition). Clustered intervals are 1.5–3 × wider.
7. **The pre-registered acquisition model failed** and is reported as failed. Only the gate edge, the continuous photometric edge, the confirmation-edge location and the σ 10 speed result survive fresh data.

## G. Hardware blockers

- **Test rig:** not available; H0–H6 checklists and scripts are ready and self-checked.
- **3D-printed gimbal:** not built.
- **ESP32 flashing:** needs the user's explicit permission. Nothing was flashed.
- **Blocked on the above:**
  - photon-to-motion latency (J2);
  - closed-loop accuracy (T3);
  - pointing / backlash / calibration (T5);
  - web gimbal on real hardware (T2, mock-pass only);
  - serial fault on hardware (T1, self-check only).
- **GT-0 real-video accuracy:** needs a named human's blind review of the AI-produced labels before the sealed set (real_0009–0011) can be scored once.

## H. Features promoted

- **To DARKHORSE:** none. No Phase 4C experiment met its full pre-registered rule.
- **Engineering fixes in the default path** (corrections, not research promotions):
  - **MP4-PTS:** exact decoder timestamps.
  - **FPS-1:** pipelined Benchmark Lab runner, frame-exact, including the PAUSE / PLAY fix.

## I. Features kept experimental (opt-in; default = unchanged behaviour)

| Feature | Switch | Status |
|---|---|---|
| Physical smear renderer | `smear_model: 'physical'` | EXPERIMENTAL. It is the research renderer for all Phase 4C campaigns. The default stays the legacy 24 px clamp, because reproduction of stored Tier-1 evidence requires it (4C-1). |
| Exposure fraction | `exposure_fraction` | EXPERIMENTAL (physics parameter; default 0.6) |
| Fast pull-in | `cgt.pull_in: 'ptos' \| 'ptos_smear' \| 'ptos_lead'` | EXPERIMENTAL (passes only at 10 °/s) |
| Commanded search speed | `cgt.search_speed_deg_s` | EXPERIMENTAL (A1 / A3 evidence; no rule promoted) |
| Innovation-covariance ROI (video) | `roiMode: 'innovation'` (harness `-h1`) | EXPERIMENTAL (failed guards only) |
| Coverage-triggered full frame (video) | `coastSearch: 'coverage'` (harness `-e1`) | EXPERIMENTAL (failed one guard) |
| Jitter noise floor | `cgt.jitter_noise_floor` | **REJECTED**, kept off |
| Photometry-conditioned smear | `smearCondition` (harness `-b2`) | **REJECTED**, kept off |
| Full-frame coast search | `coastSearch: 'full_frame'` | **KILLED for the PS path** (third failure), kept off |
| Multi-beacon designation (O1) | not merged (`docs/phase4c/o1/O1.patch`) | **FAILED**, not merged |

**RESEARCH only** (not in any control path):
- the acquisition model (`research/acquisition-model/model.mjs`);
- the confirmation-edge decomposition;
- N1 adaptive FOV (stage 1 CALCULATED; stage 2 needs DEC-2).

## J. Exact next step

**One step:** pre-register (entry 4) and run, on fresh seeds, an **opt-in noise-aware search-speed cap**.

**The rule:** v = min(v_act, v_c(σ̂)), with:
- v_c = s_c · f / (η · k);
- s_c = b·A₀ / ((10 − β) σ̂_tot), β = 2.8, frozen in A3;
- σ̂ taken from the detector's own background estimate.

**Why this rule:** it uses only the parts that survived fresh data: the confirmation-edge location (A3 P1) and the actuator-limit result (A3 P4). It predicts the measured optima: v_c ≈ 4.5 °/s at σ 20 (4 °/s best), ≈ 8.7 °/s at σ 10 (8 °/s best), and the actuator limit at σ 0.

**The test:**

| Item | Specification |
|---|---|
| Comparison | Rule vs current default, paired |
| Conditions | σ ∈ {0, 10, 20} DN × slew {5, 10} °/s × 4 motions × ≥ 30 seeds |
| Primary | RMST(15 s) with seed-clustered CIs |
| Guards | P(lock ≤ 2 s), false locks, wrong-target, early-lock error |
| Promotion | To DARKHORSE only if it passes |

**Decisions waiting on the user, separately:**
- DEC-2: whether a run-time FOV change counts as "user-defined FOV". It unlocks N1 stage 2.
- Rig time and flashing permission for G.
- A named reviewer for GT-0.
- Whether to commit this tree.

# Phase 4D — acquisition as a coupled coverage × observability problem: model, engine, falsification

**Date:** 2026-10-03.

**Labels:**

| Label | Meaning |
|---|---|
| DERIVED | Geometry or the model |
| SIMULATED | OptiTrack engine, physical smear |
| CALIBRATED | Fitted on Phase 4C development data |

**Code:** `research/acquisition-feasibility/` (RESEARCH; it is in no control path).

**Pre-registration:** `docs/phase4d/PREREGISTRATION_4D.md`, entry 4D-1.

**No novelty is claimed.** §9 lists the equivalent formulations in the literature and what OptiTrack adapts.

---

## 1. The question

A random-start acquisition has two stages with different physics:

| Stage | Limited by | Measured share of the PS-16 problem (P2, Phase 4C) |
|---|---|---|
| **Cold start → first visibility** (T_vis) | Search coverage: FOV footprint × path × time | Most of it. Cold P(acq ≤ 2 s) is 9–22 %. |
| **First visibility → lock** (T_v2l) | Observability (smear vs detection and confirmation edges), then the handover (centring + lock criterion) | Small at low noise: 91–99 % lock within 2 s of first visibility |

The two stages are coupled. A faster sweep covers more of the screen per second (T_vis falls), but smears the beacon more. More smear lowers the per-frame probability that a visible beacon is detected *and* confirmed, so T_conf − T_vis grows. The variables of the Phase 4D brief enter as follows:

| Variable | Enters through | Value in this study (PS defaults unless stated) |
|---|---|---|
| v_slew (actuator limit), commanded search speed | Path (coverage) and smear | 5 / 10 °/s actuator; 2–10 °/s commanded |
| E (exposure fraction η) | Smear s = η · w / f | 0.6 (0.3–0.9 tested in Phase 4C EXP-C1) |
| fps f | Smear per frame; confirmation window (3 frames) | 30 (60 in EXP-C1) |
| FOV | Footprint, plate scale k = 160 px / ° | 4° × 3° (wider: CALCULATED only, N1) |
| Beacon size b, amplitude A₀ | Photometric edges | 10 px, ≈ 210 DN |
| Uncertainty radius / search region | Prior over the start; coverage normaliser | Uniform over the 1,991 px screen (PS default "Random") |
| Search pitch / pattern | Path | Lawnmower (pitch ≈ FOV height), constant-speed spiral, greedy |
| Dwell | Confirmation (3 frames at ≥ 20 dB); candidate hold (opt-in, entry 4D-2) | 3 frames; hold N = 9 frames (4D-2) |
| Target velocity | Relative image motion → smear; drift during search | PS motions (linear / circular / figure-8 / random) |
| Jitter, platform motion | Path (camera at exposure) and smear | 0; jitter 10 px/frame and platform 10 px/frame strata |
| Noise σ | Photometric edges | 0 / 10 / 20 DN Gaussian |
| Actuator limit and acceleration | Path (lane-end deceleration) | 5 / 10 °/s; 110 °/s² |

## 2. Smear and observability (standard relations, applied here)

Per-frame image smear:

> s = η · |w| / f

where w is the beacon's image velocity relative to the camera (px/s), from the camera slew, the target's own motion, jitter and platform motion.

**This relation is textbook.** The streak length of a point source moving during an exposure is ∝ exposure × relative image velocity (Wei et al. 2014; Yan et al. 2016). It is not claimed as new.

**Three acceptance edges** (measured and validated in Phase 4C):

| Edge | Condition | Status |
|---|---|---|
| Gate | s ≤ L + 2, with L the declared streak tolerance | Validated: B1 370 / 378 smear bins, EXP-C1 105 / 105 |
| Detection (photometric, 5 σ) | Continuous form s_d ≈ b·A₀ / (5 σ_tot). At σ 20 the 50 % crossing is 16–20 px against 20.7 px predicted. | — |
| Confirmation (CGT: 3 consecutive frames at ≥ 20 dB, i.e. peak ≥ 10 σ) | s_c ≈ b·A₀ / ((10 − β) σ_tot), β ≈ 2.8 | Location predicted on fresh seeds in Phase 4C A3, 16 / 16 cells |

Between s_c and s_d a visible beacon is **accepted but not confirmable**: the sweep passes it repeatedly ("pile-up"). This is the speed band that makes "faster" non-monotone.

## 3. Formulation

For a start position x drawn from the prior π(x) (uniform for the PS):

> **P(T_acq ≤ T) = ∫ π(x) · P[ T_conf(x) + h(x) ≤ T ] dx**
>
> **RMST(T_max) = E[ min(T_acq, T_max) ]**

**First visibility:** T_vis(x) = min{ t : the beacon image u(x, t) ∈ image }. It is deterministic given the search path and the target's motion.

**Confirmation:**

> T_conf(x) = min{ t_k : frames k−2, k−1, k are visible and "good" }

- P(good | s, σ, L) is the per-frame probability that the beacon is accepted at ≥ 20 dB.
- First-order Markov: P(good_k | good_{k−1}, s), because marginal frames are positively correlated (§5.2).

**Handover:** h(x) is the ACQUIRING → TRACKING time. It depends on the pull-in (PID or PTOS), the slew limit and the beacon's offset from the image centre at T_conf.

**Ideal-searcher bounds:**
- Any searcher: P(T_acq ≤ T) ≤ (A_fov + D·v_eff·(T − h_min)) / A_S. This is the Phase 4A blind ceiling, generalised in N1.
- For a given start, a known-direction slew bounds T_acq from below. This is the existing envelope, `src/sim/envelope.ts`.

## 4. The acquisition feasibility engine (`research/acquisition-feasibility/`)

### 4.1 Exact geometry (`geometry.mjs`)

**Measured in Phase 4D:** until the tracker leaves SCANNING, the camera path is **open-loop**. Its pointing at every frame was identical across:
- seeds, noise levels and target motions, for lawnmower, constant-speed spiral and greedy;
- 607 accepted-but-unconfirmed frames in 30 pile-up runs.

So one **occluded** run per search configuration gives the camera pointing at exposure for every frame. The target's bearing depends only on (seed, motion). The beacon's image position is the engine's own 3-D projection (`VirtualCamera.project`).

**Check:** the reconstructed image position matches the engine's to **2.5 × 10⁻¹² px** over 1,045 pre-confirmation frames. First-visibility times from the reconstruction match the measured ones in **1,600 / 1,600** A3 runs.

### 4.2 Calibrated observability and handover (`calibrate.mjs`, CALIBRATED on 13,932 Phase 4C DEV runs)

**Observability tables:** per (σ, L, 1-px smear bin), over SCANNING frames with the beacon centre inside the image:
- P(accepted);
- P(good);
- P(good | previous good) and P(good | previous not good).

When a bin has fewer than 40 frames, the table backs off to L = 38 inside the gate and to 0 outside it.

**Handover:** the empirical ACQUIRING → TRACKING times by pull-in × slew × 40 px offset bin.
- PID: 0.27 s at the image centre, rising to 1.1 s beyond 280 px.
- PTOS: 0.5–0.8 s.

### 4.3 Monte Carlo (`engine.mjs`)

For each run there are 200 draws of the frame outcomes, with the candidate hold modelled as an instantaneous camera stop when enabled. The outputs per run are:
- T_vis (exact);
- the distribution of T_conf and T_lock;
- P(≤ 2 s), RMST(15 s) and P(≤ 15 s);
- a feasibility label.

### 4.4 Feasibility labels (the "impossible ≠ algorithm failure" rule)

| Label | Condition | Meaning |
|---|---|---|
| ORACLE_INFEASIBLE | Even a known-direction slew cannot lock in T (envelope; `FEASIBILITY_FAIL` in every run evaluation) | Geometrically impossible for any tracker |
| COVERAGE_LIMITED | This policy's path brings the beacon into view only after T − h_min (h_min = 0.35 s) | Impossible **for this search policy**; not a detector or tracker failure |
| OBSERVABILITY_LIMITED | Visible in time, but P(confirm before T − h_min) < 5 % | The smear / noise operating point makes confirmation improbable |
| HANDOVER_LIMITED | Confirmable in time, but P(lock ≤ T) < 5 % | The centring + lock criterion is the limit |
| FEASIBLE_STOCHASTIC | P(lock ≤ T) ≥ 5 % | A miss is a genuine stochastic / algorithmic outcome |

**Configuration level:** the engine reports the share of runs in each class. For the PS configuration (4° × 3°, 5–10 °/s, uniform start, T = 2 s), 54–99 % of runs are COVERAGE_LIMITED under every tested policy. **A ≤ 2 s guarantee from a random start is geometrically infeasible here, whatever the algorithm.**

## 5. Development history (DEV data only; recorded before any Phase 4D evaluation)

### 5.1 v1 — independent frames

**In-sample on A3** (1,600 runs; A3 is part of the calibration set):
- RMST within 0.1–0.3 s in 12 / 16 cells;
- worst cells at σ 10, 8 and 9 °/s: −2.2 and −1.2 s.

### 5.2 v1.1 — first-order Markov confirmation

**Reason:** at the confirmation edge, frames are positively correlated. In the DEV logs:

| σ, smear | P(good) | P(good \| previous good) |
|---|---|---|
| σ 10, 28–32 px | 0.16 | 0.50 |
| σ 20, 16–20 px | 0.14 | 0.22 |

An independence model therefore under-predicts three-frame confirmation. This is the same effect as the "correlated windows" of Hechenblaikner (2023).

**In-sample on A3:**
- RMST Spearman ρ 0.974;
- 15 / 16 cells within 1 s, mean |residual| 0.29 s;
- P(≤ 2 s) mean |error| 1.0 pp;
- residual remaining at σ 10, 8 °/s: −1.52 s (the model is pessimistic at the confirmation edge).

**Frozen** as v1.1 in entry 4D-1, with SHA-256s, before the Phase 4 / 5 campaigns.

## 6. Pre-registered falsification (entry 4D-1)

The model is wrong if any of F1–F7 fails. F8 (strategy ranking) is reported but is not a falsifier of the observability model.

| Id | What fails | "Model wrong" means |
|---|---|---|
| F1 | First visibility ≠ measured in > 1 % of runs | The geometry / open-loop claim |
| F2 | Spearman ρ(pred, meas RMST) < 0.9 over all cells | Poor ranking |
| F3 | \|RMST residual\| > 1 s in > 20 % of cells | Poor accuracy |
| F4 | P(≤ 2 s) error > max(5 pp, 2 SE) in > 10 % of cells | Poor acquisition-probability prediction |
| F5 | Predicted optimum outside the measured optimum region in > 1 of 6 groups | Wrong optimum slew region |
| F6 | Residual slope vs smear ≠ 0 | Systematic bias under blur |
| F7 | Jitter / platform strata fail the F3 / F4 tolerances | Fails when jitter / platform motion dominates |

## 7. Results on fresh seeds (pre-registered entries 4D-1 … 4D-3)

**Validation outputs:**
- `docs/phase4d/results/MODEL_VALIDATION_4D1.md` (Phase 5 + Phase 4, 60 cells, 7,440 runs);
- `MODEL_VALIDATION_4D2.md` (30 cells, 4,800 runs);
- `MODEL_VALIDATION_4D3.md` (8 cells, 960 runs).

**Statistics:** seed-clustered throughout. Every prediction was frozen by SHA-256 before its campaign.

| Test (pre-registered) | 4D-1: Phase 5 + Phase 4 grids | 4D-2: hold / cap | 4D-3: PS-max jitter / platform |
|---|---|---|---|
| F1 first visibility exact (< 1 frame) | **6,477 / 6,480 (99.95 %) PASS** | 3,039 / 3,600 (84 %); not a registered falsifier for 4D-2, see below | — (per-seed paths) |
| F2 Spearman ρ(pred, meas RMST) ≥ 0.9 | **0.980 PASS** | 0.920 PASS | — |
| F3 \|RMST residual\| ≤ 1 s in ≥ 80 % of cells | **60 / 60 PASS** | 28 / 30 PASS | — |
| F4 P(≤ 2 s) within max(5 pp, 2 SE) in ≥ 90 % | **58 / 60 PASS** | 28 / 30 PASS | — |
| F5 predicted optimum inside the measured region | **6 / 6 PASS**, including the σ 20 two-region shape | — | — |
| F6 residual slope vs smear | −0.0114 s/px [−0.0233, −0.0038]. **PASS by the magnitude rule, but the CI excludes 0**: a small real over-prediction that grows with smear | — | — |
| **F7 jitter / platform** | **FAIL**: all 3 jitter-10 cells tested (P(≤ 2 s) predicted 17–26 %, measured 2.5–3.3 %). Platform-10 cells PASS. | **FAIL**: all 5 jitter-10 cells | **FAIL**: all 4 jitter-20 cells (RMST residual +2.9 to +3.9 s; P(≤ 2 s) predicted 10–41 %, measured 0–2.5 %). All 4 platform-20 cells PASS. |
| F9 hold model, \|RMST residual\| ≤ 1 s in ≥ 80 % | — | **22 / 24 PASS** | — |
| Label contradictions (COVERAGE_LIMITED, yet measured ≤ 2 s) | **0** | **0** | **0** |

### What the fresh data show

1. **Supported:** the decomposition **cold start → first visibility (exact geometry) → confirmation (calibrated observability, Markov) → handover**.
   - It ranks 90 cells correctly (ρ 0.92–0.98).
   - It predicts RMST within 1 s in 88 / 90 non-jitter cells.
   - It finds every optimum speed region, including the non-monotone σ 20 case.
   - It predicts the effect of mechanisms it was never calibrated on (the hold, F9 22 / 24).
2. **Falsified — the model fails when jitter dominates (F7).**
   - **Cause** (from the measured secondary metrics): visibility → lock grows from ≈ 1.1 s nominally to 1.8 s at jitter 10 and 3.2–3.8 s at jitter 20. Meeting the lock criterion |e| + kσ < 0.11° under jitter takes longer.
   - The engine's handover table was calibrated on jitter-free data.
   - So the failure is in the **handover term**, not in coverage or observability.
   - Platform motion, which moves the line of sight smoothly, is predicted correctly.
   - **Not fixed after the fact:** a jitter-conditioned handover is the obvious revision, but it needs its own pre-registered test.
3. **Small systematic bias under blur (F6):** about −0.35 s at 32 px of smear. The model is slightly pessimistic where the sweep cannot confirm, consistent with the v1.1 residual at the confirmation edge.
4. **The open-loop assumption breaks for the opt-in mechanisms (F1 in 4D-2):**
   - The hold can be triggered by a false detection before first visibility.
   - The speed cap depends on the noise the frames actually contain.
   - Either way the path is no longer target-independent. The RMST predictions stay within tolerance (F3, F9).
5. **The feasibility labels were never contradicted:** across 13,200 fresh runs, no run labelled COVERAGE_LIMITED acquired within 2 s.

## 8. Hardware connection (Phase 10): measurements that populate the model

**No firmware was flashed.** Every quantity below needs the rig. Each test exists in `hardware-tests/`, with a checklist in `docs/phase4c/hil/HIL_CHECKLISTS.md`.

| Hardware quantity | Model variable | How it enters | Measurement (test, checklist) | Status |
|---|---|---|---|---|
| Actual camera frame rate (and drops) | f; confirmation window (3 frames = 3 / f s) | Smear per frame, confirmation time | Phone capture logs (verified earlier: phone FPS and drops); T4 records per-frame host arrival | FULLY VERIFIED HARDWARE (FPS); re-record with T4 |
| Exposure time | η = t_exp · f | s = η·w / f, i.e. the streak length directly | Phone camera metadata, or the streak length of a known slew in a T3 / H6 recording (s = t_exp · w) | UNVERIFIED (not measured) |
| Capture latency (photon → host) | Loop latency τ_c | Lag between the image and the pointing → effective gate / centring error; handover h | T4 `t4_photon_host_latency.py` (H3-HIL) | UNVERIFIED; blocked on the rig session |
| Processing latency | τ_p | Same as above, plus throughput (≥ 20 FPS) | Host `processing_ms` per frame (already logged); FPS-1 measured 29.6 FPS in the Benchmark Lab | MEASURED (host); on-rig pending |
| Serial latency (host → ESP32) | τ_s | Command delay, so it adds to the handover h | T1 / T2 (`t1_serial_fault.py`, `t2_web_gimbal.py`) timestamps; H2-HIL | MOCK only |
| Servo response (first-order lag, bandwidth) | GIMBAL.tau; pull-in dynamics | Handover h (PID / PTOS), lane-end deceleration (path) | T3 `t3_closed_loop.py` step response: settle to < 1° held 0.5 s, overshoot (H4-HIL) | UNVERIFIED |
| Max slew (per axis) | v_act (pan / tilt) | Path speed → coverage and smear | T3 / H5 slew test (commanded vs encoder or marker rate) | Servo range / direction verified; max rate UNVERIFIED |
| Acceleration limit | a_max (110 °/s² in the simulator) | Lane-end deceleration (where R3 confirmations happen); PTOS pull-in | T3 step response (rise profile) | UNVERIFIED |
| Backlash | Pointing deadband δ | Effective pointing error at lane reversals; centring overshoot → h | T5 `t5_pointing_error.py` (approach from both sides) | UNVERIFIED |
| Pointing error (static) | Pointing bias / noise σ_point | Coverage gaps if > pitch overlap (Hechenblaikner 2021); lock criterion | T5 + markers (H4-HIL); tilt calibration 0.78° RMS measured earlier | PARTIAL HARDWARE |
| Settle time | t_settle | Handover h (lock requires \|e\| + kσ < lockEnter held) | T3 settle-time metric | UNVERIFIED |
| Real beacon brightness and noise (A₀, σ) | b·A₀, σ_tot | The photometric and confirmation edges s_d, s_c | H6 `h6_beacon_truth.py` with `screen_beacon.html` (real-beacon truth) | UNVERIFIED |

**Procedure once measured:**
1. Set f, η, a_max, v_act, τ (sum of τ_c, τ_p, τ_s and the servo lag) and the photometric constants from these values.
2. Recompute the confirmation edge s_c(σ) from the measured A₀ and σ.
3. Re-run the engine's DEV calibration on rig recordings (detection / confirmation tables, handover by offset).
4. Pre-register predictions, then test on rig runs.

Until then every model number is SIMULATED / CALIBRATED on simulation only.

## 9. Literature: equivalent formulations and what OptiTrack adapts

| Element of the model | Prior formulation (verified in `docs/PHASE4B_FSOC_RESEARCH_LEDGER.md`) | What OptiTrack adapts |
|---|---|---|
| Expected acquisition time with a speed-dependent detection radius and a miss probability, T(v) minimised over v | **Zhao et al., *Remote Sens.* 17:738 (2025), doi:10.3390/rs17050738**: T_ms(v, D_t) for inter-satellite acquisition | The same structure, with the detection "radius" replaced by measured per-frame confirmation tables (smear, σ, gate) and the path taken from the real planner |
| Detection radius from an accumulated-SNR threshold that falls with scan speed | **Hechenblaikner, Delchambre & Ziegler, *Opt. Laser Technol.* 161:109213 (2023)** | The 5 σ detection and 10 σ confirmation edges of this tracker |
| Correlated looks and probabilistic multi-scan models | **Hechenblaikner, *Appl. Opt.* 62:1582 (2023)** | First-order Markov confirmation (v1.1) |
| Scan-pitch overlap must include pointing error / jitter | **Hechenblaikner, *Appl. Opt.* 60:3936 (2021), doi:10.1364/AO.419594** | The jitter / platform strata (F7) |
| Pattern choice depends on the prior; an adaptive search wins at low per-dwell P_d | **Bashir & Alouini, *IEEE TCOM* 69:416 (2021), doi:10.1109/TCOMM.2020.3027886** | Interpretation of the greedy arm under the PS's uniform prior |
| Optimum scan rate (looks vs per-look SNR) | **Mallett & Brennan, *Proc. IEEE* 51:596 (1963), doi:10.1109/PROC.1963.2207**; Koopman's sweep width | The operating-point study (Phase 5) |
| Coverage rate × blur-limited detection, optimised experimentally | **Lanča et al., *Drones* 9:595 (2025), doi:10.3390/drones9090595** | Same product objective, for a pan / tilt camera |
| Blur ≤ tolerance, v ≤ actuator as coverage constraints | Tankasala et al., ICUAS 2022, doi:10.1109/ICUAS54217.2022.9836132 | The gate edge |
| Sub-second acquisition comes from shrinking the prior region | Wang et al., *Opt. Laser Technol.* 193:114313 (2026) | The coverage-limited finding (§4.4) |
| Wide-FOV acquisition, narrow tracking | Kaymak et al., *IEEE COMST* 20:1104 (2018) | N1 (CALCULATED only; the PS FOV wording does not permit autonomous zoom) |

**What is OptiTrack's:**
- an engine for this specific simulator and tracker whose geometry layer is exact;
- per-run feasibility labels that keep geometric impossibility apart from algorithm failure;
- a pre-registered falsification of the whole chain on fresh seeds.

None of this is a new principle.

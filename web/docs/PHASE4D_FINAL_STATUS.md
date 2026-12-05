# Phase 4D — final status (acquisition feasibility + search research)

**Date:** 2026-10-03.

**Tree:** `optitrack-web-PHASE4D-20261003` (copy of the Phase 4C tree; nothing committed).

**Frozen run trees:** `optitrack-web-PHASE4D-RUN` (4D-1) and `-RUN2` (4D-2 / 4D-3, cloud export).

**Labels:**

| Label | Meaning |
|---|---|
| SIMULATED | Physical smear, unless stated |
| MEASURED | This Mac |
| CALCULATED | Model |

**Pre-registration:** `docs/phase4d/PREREGISTRATION_4D.md` (entries 4D-1, 4D-1a, 4D-2, 4D-3).

**Documents:**
- `docs/PHASE4D_EVIDENCE_CLEANUP.md`
- `docs/PHASE4D_ACQUISITION_MODEL.md`
- `docs/PHASE4D_SEARCH_COMPARISON.md`
- `docs/PHASE4D_OPERATING_POINT_STUDY.md`
- `docs/PHASE4D_COMPETITOR_INTEGRATION.md`

**Rules respected:**
- defaults unchanged;
- no sealed-set access;
- no live-deployment, CAD or ESP32 changes;
- no novelty claims;
- no threshold changed to pass;
- no failed run hidden or deleted.

---

## A. Corrected evidence

**Cause:** the legacy renderer clamped exposure smear at 24 px.

**Screen:** every stored campaign was screened exactly from its own logs. The screen was validated: it flagged all 86 runs that DIST-4C had shown to change.

**Re-execution:** this tree's engine reproduces the stored runs (40 / 40 per evidence campaign) before any smear change. **3,877 affected runs** were then re-executed with the physical renderer, into new folders (`docs/phase4d/corrected/`); nothing was overwritten.

| Evidence | Stored (clamped) | **Corrected** |
|---|---|---|
| Phase 4A A/B, 10 °/s, CGT + lawnmower + derived tolerance: P(acq ≤ 2 s) | 12.1 % | **7.6 %** (RMST 4.32 → 4.44 s) |
| Same, fixed 24 px tolerance | looked identical to derived | **RMST 9.20 s**, 63 % acquired; derived − 24 px = −4.76 s [−6.92, −2.92] |
| Search-planner study, 10 °/s: lawnmower vs spiral | −4.29 s | **+0.69 s [−0.79, 2.19]** (no advantage without the derived tolerance) |
| Tier-1 confirmation | — | 5 of 1,599 paired intervals change, all near zero: no conclusion changes |
| 5 °/s evidence, Phase 4C, GT-1 video | — | unaffected (the 5 °/s A/B: 3 runs; video renderer has no clamp) |

**Decisions:** every pre-registered decision of those campaigns stands.

**Superseded statements:** listed in the cleanup document. The current-status files (R16, technical report §8.3) now carry the corrected values.

## B. Acquisition findings

1. **Random-start ≤ 2 s acquisition is coverage-limited.**
   - The feasibility engine labels 54–99 % of runs COVERAGE_LIMITED under every tested policy: this policy cannot even bring the beacon into view in time.
   - Across 13,200 fresh runs, no run so labelled acquired within 2 s.
   - **A ≤ 2 s guarantee from a random start is geometrically infeasible with a 4° × 3° FOV at 5–10 °/s, whatever the algorithm.**
2. **Once visible, the gap is the handover.** Visibility → lock ≈ 1.1 s nominally (PID pull-in).
3. **Best measured configuration:** PTOS + hold + cap, pooled over 6 strata, against the current lawnmower:

   | Δ P(acq ≤ 2 s) | Δ RMST | Δ P(acq ≤ 15 s) |
   |---|---|---|
   | **+10.7 pp [6.0, 15.7]** | **−1.81 s** | **+14.7 pp** |

   This raises P(≤ 2 s) to 25.8–40 % at σ ≤ 10 DN, below the coverage ceiling but most of the way to it.
4. **Under PS-max jitter (20 px/frame), ≤ 2 s acquisition is ≈ 0 %** for every strategy: visibility → lock is 3.2–3.8 s.

## C. Observability findings

| Finding | Evidence |
|---|---|
| The smear edges (gate, 5 σ detection, 10 σ confirmation) predict where confirmation fails | Calibrated on Phase 4C dev data, validated on fresh seeds (F2–F5) |
| Consecutive marginal frames are positively correlated | At σ 10, 28–32 px: P(good) 0.16, P(good \| good) 0.50. Confirmation is Markov, not independent. |
| The pile-up of accepted-but-unconfirmable frames is real and removable | 9–17 per run in the band; the candidate hold cuts it to ≈ 2 |
| A small blur-dependent bias remains | F6 slope −0.011 s/px, CI excludes 0 |

## D. Search findings

| Strategy | Result |
|---|---|
| Lawnmower | **Stays the best pattern** |
| Constant-speed spiral | Slower to first visibility (3.5–5.5 s vs 1.7–2.8 s); WORSE in 6 / 8 strata |
| Probability-weighted greedy (uniform PS prior) | Pooled WORSE on P(≤ 2 s) (−1.1 pp); wins in some strata only |
| Coarse-to-fine | **Not run**: the PS FOV wording ("User-defined, Default 4° × 3°") is a user setting |
| **Fast centring after first detection (PTOS)** | **BETTER**: +5.3 pp P(≤ 2 s), −0.25 s; visibility → lock 1.1 → 0.6–0.8 s |
| Operating point (Phase 5) | An optimum exists and depends on the noise: σ 0 at the actuator limit; **σ 10 interior at 7–8 °/s**; σ 20 two regions (3–4 and 10 °/s). The **5.5 ± 1.5 °/s hypothesis is NOT SUPPORTED.** |

## E. Competitor capabilities actually integrated (opt-in; no code copied)

| Capability | Status |
|---|---|
| **Candidate hold** ("freeze the scan on the first candidate", reimplemented; `cgt.candidate_hold_frames`) | **BETTER**: +6.3 pp P(≤ 2 s), −1.33 s RMST, +8.6 pp within 15 s |
| **Two labelled acquisition metrics** | `first_visible_s` and `acquisition_from_first_visible_s` in the simulation performance report; cold acquisition stays primary |
| **Pipelined video decode** | Phase 4C FPS-1; Benchmark Lab 29.6 FPS |
| **Multiple beacons + designated target** (cue-directed acquisition, runtime re-designation; single-target behaviour bit-identical) | EXPERIMENTAL, off by default. **Pre-registered verdict FAIL**, by one cell: 11 / 12 clean cells pass, and figure-8 at 1° separation retains 93.7 % (< 95 %). **8 / 8 switching cells pass**: new target locked within 2 s in 31–32 / 32 runs, then 98.5–100 % retention. Phase 4C O1 was 0 / 12. PS row 8 is not claimed. |

## F. Rejected ideas

| Idea | Why |
|---|---|
| The "optimum 5.5 ± 1.5 °/s" hypothesis | NOT SUPPORTED (pre-registered) |
| Spiral / greedy as a replacement for the lawnmower | No overall gain |
| Noise-aware speed cap alone | NO DIFFERENCE SHOWN: better RMST / P≤15, worse P≤2. It puts the sweep exactly on the confirmation edge. |
| Coarse-to-fine | Excluded by the PS FOV wording |
| Adaptive-FOV integration | RESEARCH only |
| Photometry-conditioned streak acceptance | Rejected in 4C, unchanged |
| Step-and-stare | The hold delivers its benefit only when there is a candidate |
| In-gate rescue, IMM-CT, truth-derived cues | Ledger reasons, unchanged |
| **The engine's validity under jitter** | **Falsified (F7)** |

## G. Theoretical model

T_acq = T_vis + (T_conf − T_vis) + h:
- **T_vis:** exact geometry of the planner's own open-loop path and the target's motion.
- **T_conf:** three consecutive confirmable frames, with a Markov per-frame probability from (smear, σ, gate).
- **h:** the handover from (pull-in, slew, offset).

The same structure as Zhao et al. (2025) and Hechenblaikner et al. (2023), adapted to this tracker (`docs/PHASE4D_ACQUISITION_MODEL.md` §3, §9).

## H. Experimentally supported parts (fresh seeds, pre-registered)

- The open-loop geometry: first visibility exact in 6,477 / 6,480 runs.
- Acquisition ranking (ρ 0.92–0.98) and RMST within 1 s in 88 / 90 non-jitter cells.
- P(≤ 2 s) within tolerance in 86 / 90.
- Every optimum speed region (6 / 6).
- The hold mechanism's effect (F9 22 / 24).
- The per-run feasibility labels (0 contradictions).
- The levers: PTOS and the candidate hold are BETTER.

## I. Theoretical / unverified parts

- **Behaviour under jitter:** the handover is mis-modelled (F7 FAIL). A jitter-conditioned handover is untested.
- The small blur bias (F6).
- Wider static FOVs: CALCULATED only (N1).
- Everything on real hardware (J).
- The model is calibrated on simulation only.

## J. Exact hardware measurements still needed

No firmware was flashed. The tests are in `hardware-tests/`, with checklists in `docs/phase4c/hil/HIL_CHECKLISTS.md`. The mapping to model variables is `docs/PHASE4D_ACQUISITION_MODEL.md` §8.

1. **Camera frame rate** under load, and drops (T4 recording). → f, the confirmation window.
2. **Exposure time** (phone metadata, or streak length at a known slew). → η.
3. **Capture latency** photon → host (T4 / H3). → τ_c.
4. **Processing latency on the rig** (logged `processing_ms`). → τ_p.
5. **Serial latency** host → ESP32 (T1 / T2 timestamps; currently mock only). → τ_s.
6. **Servo step response:** lag, rise, overshoot (T3 / H4). → GIMBAL.tau and the PTOS pull-in, i.e. the handover h.
7. **Max slew and acceleration** per axis (T3 / H5). → v_act, a_max (lane-end deceleration).
8. **Backlash**, approached from both sides (T5). → pointing deadband at lane reversals.
9. **Static pointing error** (T5 + markers; tilt calibration 0.78° RMS measured earlier). → scan-pitch margin.
10. **Settle time** (T3). → h.
11. **Real beacon brightness and background noise** (H6 with `screen_beacon.html`). → b·A₀ and σ, i.e. the detection and confirmation edges.

**Then:** recalibrate the engine on rig recordings and pre-register the rig predictions.

---

**Multi-beacon note (Phase 7):** row 8 says "Number of targets: 1, mandatory; multiple optional", and the expected solution includes "Generate one or more moving targets".
- **Built:** an experimental mode (O1 + cue-directed acquisition + runtime re-designation; single-target behaviour bit-identical) by the Phase 4D multi-beacon work, in `optitrack-web-PHASE4D-MB`.
- **Run:** its pre-registered confirmatory campaign (1,024 runs, fresh seeds 108000–108031).
- **Verdict:** pre-registered FAIL by a single cell (figure-8, 1°: 93.7 %); 11 / 12 clean and 8 / 8 switching cells pass. Details in `docs/phase4d/multibeacon/MB_RESULTS.md` §5–§7.

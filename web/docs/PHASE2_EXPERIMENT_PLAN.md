# Phase 2 experiment plan — 2026-10-01

**Status:** PLAN ONLY. No experiment below has been run. No production code was changed.

**Purpose:** decide with **measured evidence** whether four candidate capabilities actually improve OptiTrack:
- **A.** Uncertainty-driven reacquisition.
- **B.** Latency-aware predictive control.
- **C.** Temporal / track-before-detect (TBD) evidence.
- **D.** A physics-informed optical stability model (Π_O).

**Common rules (all experiments):**
1. **Pre-register** before the first run: hypothesis, arms, seeds or recordings, metrics, and the decision rule. Freeze the analysis script by hash. Reuse the campaign machinery: `scripts/fsoc-darkhorse-campaign.mjs` (paired cells × seeds × arms, physics-fingerprint check), `fsoc-darkhorse-verify.mjs` and `fsoc-darkhorse-replay.mjs`.
2. **Paired design:** same seed, same exogenous streams, same input. Only the arm under test differs. This is the existing A/B rule: "same seed · same physics · only tracker_policy differs".
3. **Truth isolation:** ground truth is used only for scoring, after the run (`docs/GROUND_TRUTH_BENCHMARK_DESIGN.md` §2).
4. **Held-out discipline:** the sealed set (`real_0009..0011`) is scored **once**, after all decisions are frozen (`docs/PHASE2_GROUND_TRUTH_PROTOCOL.md` §9).
5. **Statistics:**
   - paired differences with 95 % bootstrap CIs (block bootstrap over 1 s blocks for per-frame metrics; over seeds for per-run metrics);
   - effect sizes reported, not just p-values;
   - no metric is promoted without its CI.
6. **Promotion rule:** a capability becomes default only if:
   - its primary metric improves with a CI excluding zero on the confirm seed set **and** on at least one real-data tier;
   - no guard metric regresses (CI);
   - the PS feasibility envelope shows no new contradiction.

   Otherwise it stays EXPERIMENTAL, as the hybrid search planner did.
7. **Evidence:** each experiment writes a run directory with `run.json` (commit, config hash, seeds), raw logs, a summary and a verify result.

**Ground-truth prerequisites** (from `docs/GROUND_TRUTH_BENCHMARK_DESIGN.md`):

| Tier | What it is | Needs |
|---|---|---|
| GT-0 | Sealed real recordings | Human review + RecoveryUSB drive |
| GT-1 | Synthetic PS-exact replica | Independent renderer |
| GT-2 | Screen beacon with fiducials | — |
| GT-3 | Closed loop on the rig | — |

---

## A. Uncertainty-driven reacquisition

**Question:** does choosing where to look from the retained posterior (warm, uncertainty-weighted search) reacquire faster than the default Tier-1 spiral, without more false locks?

**Prior evidence, not sufficient:**
- The T1-C+ study found that the hybrid planner shortened restricted-mean *acquisition* by 3.33 s [−3.66, −2.99] on fresh seeds, with *reacquisition unchanged*. It had one feasibility contradiction and was **not promoted**.
- The Methodology records posterior-driven warm search as having **no measured benefit**.
- So the open question is *reacquisition*, on loss-heavy conditions.

**Arms:**
- A0: spiral (default).
- A1: posterior-weighted warm search. The search region is shaped by the retained covariance (99 % ellipse) and its centre is the predicted position at the time of search; then spiral.
- A2: hybrid (existing, EXPERIMENTAL).

**Data:**
- Simulation: the campaign strata with losses (occlusion 0.5 / 1 / 2 s; target leaving the FOV; jitter at the PS maximum). Dev and confirm seed sets.
- Hardware: GT-3 on the rig, beacon blinking on the monitor, ≥ 10 loss events per arm.
- Video is **not** used for A: with a fixed camera, search does not move anything.

**Metrics:**

| Role | Metric |
|---|---|
| Primary | Reacquisition time: median, P90, and **success within 1 s** (PS-19) |
| Guard | False-lock events; time-to-first-false-lock; lock retention; feasibility contradictions |

**Decision rule:** promote A1 only if all of the following hold:
1. On the confirm seeds, the paired Δ(median reacquisition time) is < 0 with the CI excluding 0, **and** success within 1 s improves, also with its CI.
2. False locks show no increase (CI).
3. No new feasibility contradiction.
4. On GT-3, the effect has the same direction (n ≥ 10 events per arm).

## B. Latency-aware predictive control

**Question:** does aiming at the predicted target position at the time the command takes effect reduce pointing error during motion, without destabilising the loop?

**Prerequisite:** a **measured** end-to-end latency τ (median and spread) from GT-2 and GT-3.

**What is known today:** capture→host median 101–118 ms; serial RTT median 21.2 ms; cardboard firmware blocking up to 190 ms on a 3° move. Photon→motion is **unmeasured**. `tracker.lead_fraction` is 0 by design until τ is measured.

**Expected size (THEORETICAL; research doc §5):** a lag of ~0.11 s at 1.1 °/s gives about 2 px on the rig camera, but about 18–21 px on the PS camera, which is above the 10 px threshold. So lag matters for PS-17 under the PS geometry.

**Arms:**
- B0: no lead (default).
- B1: lead = Kalman prediction to t + τ̂ (τ̂ = measured median).
- B2: lead with a latency-uncertainty penalty (shrink the lead when predicted-velocity variance is high).
- Lead mis-estimation sensitivity: τ̂ × {0.5, 1, 1.5}.

**Data:**
- Simulation with the measured τ and servo rate limits, across the PS motions at 5 and 10 °/s (PS-13/14 bounds) and PS jitter levels.
- GT-3: slow linear 5 °/s and steps, 3 repetitions per arm.

**Metrics:**

| Role | Metric |
|---|---|
| Primary | Pointing-error RMSE and P95 during motion (GT-3 truth / sim truth) |
| Guard | Overshoot on steps; oscillation count (sign changes of the error > 2 / s); lock retention; loss events |

**Decision rule:**
1. RMSE reduction with the CI excluding 0 in simulation, **and** the same direction on GT-3.
2. No guard regression.
3. Robust to τ̂ ± 50 %: no instability at 1.5 τ̂.

## C. Temporal / track-before-detect evidence

**Question:** for faint or intermittent beacons, does accumulating evidence over several frames before declaring a detection improve:
- the detection probability at a fixed false-alarm rate;
- and acquisition time,

while keeping ≥ 20 FPS?

**Motivation, measured:** detection is 67.5 % on recording 065047 (laser switched off and on) and 94.4 % on 063934 (blur, 24 fps). Neither has ground truth, so Pd and false alarms are **not measurable** on them.

**Arms:**
- C0: current detect-then-track. The detector feeds the CGT physical and NIS gates.
- C1: TBD front-end, for example recursive likelihood accumulation over the last k frames inside the predicted ROI, or dynamic-programming TBD. It feeds the **same** CGT gates, which are unchanged.

**Data:**
- GT-1 low-SNR variants (beacon contrast sweep at the PS noise levels).
- GT-2 (real optics, known truth).
- GT-0, once, at the end.

**Metrics:**

| Role | Metric |
|---|---|
| Primary | ROC: Pd vs false alarms per frame; Pd at the matched false-alarm rate of C0 |
| Secondary | Acquisition time; centroid error (TBD can bias the centroid); reacquisition |
| Guard | Core and end-to-end FPS ≥ 20 (PS-20); false locks |

**Decision rule:**
1. Pd gain at matched false alarms with the CI excluding 0 on GT-1 **and** GT-2.
2. No centroid-error regression (CI).
3. FPS ≥ 20 at P5.

## D. Physics-informed optical stability model (Π_O)

**Proposed quantity (a PROPOSED OptiTrack MODEL; nothing is measured):**

  Π_O = (σ_m² + τ²·σ_θ̇² + σ_turb²) / (w_eq / L)²

**Literature finding (`docs/PHYSICS_INFORMED_FSOC_RESEARCH.md` §9): not novel.** Π_O is the established normalised pointing-jitter metric, re-parameterised:
- **Farid & Hranilovic 2007:** Π_O = 1/(4γ²), with γ = w_zeq/(2σ_s). Their pointing-loss results follow from it: E[h_p]/A0 = 1/(1+4Π_O), and P(h_p < ηA0) = η^(1/(4Π_O)).
- It is equivalent, up to constant factors, to Toyoshima's (w0/σ)_opt, Kaushal & Kaddoum's θ_div/σ and Carrasco-Casado & Mata-Calvo's β_pointing.

**Defects in the proposed form:**
- **Latency term.** A sustained rate causes a *bias*, which belongs in the Yang et al. 2014 nonzero-boresight model, not in a variance. With prediction, the term becomes the rate-estimate error plus ¼τ⁴σ_α².
- **Missing term.** It omits actuator error, which dominates on the rig: 0.78° RMS measured, against 0.25° for quantisation alone.
- **No beam parameters.** OptiTrack has no transmit beam and no link distance, so w_eq/L does not exist and must be **declared** as a hypothetical link-design parameter.

**Name and claims:**
- Name it a *Farid–Hranilovic-type pointing budget* with corrected terms.
- Never call it "a new metric".
- Never present a theoretical loss number as a measured result.

**Question:** does a *corrected* budget **predict** an observable outcome better than what OptiTrack already reports, namely pixel/angle error and the analytic PS feasibility envelope (`src/sim/envelope.ts`, which already budgets lag as relRate·(lagS + 1/fps))?

The corrected budget has:
- bias μ = τ·θ̇_mean + calibration bias;
- residual variance σ_m² + σ_act² + (prediction error)² + σ_turb²;
- normalisation by a declared angular radius.

**Terms and where each is measured:**

| Term | Source | Status today |
|---|---|---|
| σ_m (centroid noise) | Static-beacon recording; GT-1 / GT-2 against truth | Static recording is possible now |
| τ | GT-2 / GT-3 | Components only |
| σ_act (actuator error) | GT-3 | 0.78° tilt measured; pan not measured |
| θ̇ statistics | Truth trajectories | — |
| σ_turb | 0 indoors; synthetic conditions otherwise | THEORETICAL |

**Observable to predict:** the fraction of frames whose true pointing error lies within the declared angular radius. Compute it from truth on GT-1 and GT-3.

**Arms:**
- D0: predictor = the angular error RMS alone.
- D1: predictor = the envelope's existing PS-17 budget.
- D2: predictor = the corrected Farid–Hranilovic budget (bias + variance). Estimate its terms from data held out from the evaluation conditions.

**Data:** ≥ 10 conditions spanning noise, speed, latency and (synthetic) turbulence:
- GT-1 variants (pointing simulated through the virtual camera);
- GT-3 runs.

**Metrics:** calibration and rank correlation (Spearman) of predicted vs observed availability on held-out conditions. Also, does it add information beyond D0 and D1 (partial correlation / likelihood-ratio)?

**Decision rule:**
- Adopt D2 as an **analysis and feasibility metric** only if it predicts held-out availability better than **both** D0 and D1, with a CI.
- Use it as a **control gate** only after a separate, pre-registered test.
- Otherwise document it as the established metric applied to OptiTrack, cite it, and keep the envelope as is.

**Novelty:** none. The literature review found an equivalent established formulation (see above).

---

## Order and dependencies

1. **GT-0 + GT-1** (ground truth): unblocks C, D and all PS-17 claims.
2. **GT-2** (latency, real optics): unblocks B and C.
3. **A** in simulation (can start now with the existing campaign tooling), then GT-3.
4. **B**, after the τ measurement; simulation, then GT-3.
5. **C** on GT-1 / GT-2.
6. **D**, last: it needs the terms measured by 1–2. σ_m can be measured early, from a static-beacon recording.

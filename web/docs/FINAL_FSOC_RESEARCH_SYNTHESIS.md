# Final FSOC research synthesis — coarse acquisition for a virtual camera tracker (SIH26169)

**Scope:** what OptiTrack's Phases 4A–6 established about blind coarse acquisition, observability and fast centring for the SIH26169 virtual-camera tracker, and how it relates to published PAT work.

**Labels:**

| Label | Meaning |
|---|---|
| SIMULATED | Simulation engine |
| MEASURED | This Mac / the rig software's logs |
| DERIVED | Closed form |

**Contribution statement.** Nothing below is a new principle; §1 lists the prior art. Where the evidence supports it, the contribution is an **application-specific validated framework**:
- an acquisition-feasibility model for this simulator and this tracker;
- falsified by pre-registered tests on fresh seeds;
- with an explicit domain of validity.

It is validated in simulation only. It is **not** validated on hardware (§9).

## 1. Existing FSOC / PAT prior art (verified references; `docs/PHASE4B_FSOC_RESEARCH_LEDGER.md`)

| Topic | Prior art | Used here as |
|---|---|---|
| PAT systems and the wide-acquisition / narrow-tracking split | Kaymak et al., *IEEE COMST* 20:1104 (2018), doi:10.1109/COMST.2018.2804323 | Context; the adaptive-FOV option (N1) |
| Acquisition time vs scan speed, with a speed-dependent detection radius and miss probability | Zhao et al., *Remote Sens.* 17:738 (2025), doi:10.3390/rs17050738 | The structure of T(v) |
| Detection radius from an accumulated-SNR threshold that falls with scan speed | Hechenblaikner, Delchambre & Ziegler, *Opt. Laser Technol.* 161:109213 (2023) | The 5 σ / 10 σ edges |
| Correlated looks; probabilistic multi-scan models | Hechenblaikner, *Appl. Opt.* 62:1582 (2023) | Markov confirmation |
| Scan overlap must include pointing error and jitter | Hechenblaikner, *Appl. Opt.* 60:3936 (2021), doi:10.1364/AO.419594 | Jitter / platform strata |
| Pattern choice depends on the prior; adaptive search at low per-dwell P_d | Bashir & Alouini, *IEEE TCOM* 69:416 (2021), doi:10.1109/TCOMM.2020.3027886 | The greedy arm under a uniform prior |
| Optimum scan rate (number of looks vs per-look SNR) | Mallett & Brennan, *Proc. IEEE* 51:596 (1963), doi:10.1109/PROC.1963.2207 | The operating-point study |
| Coverage × blur-limited detection, optimised experimentally | Lanča et al., *Drones* 9:595 (2025), doi:10.3390/drones9090595 | The same product objective |
| Blur and actuator limits as coverage constraints | Tankasala et al., ICUAS 2022, doi:10.1109/ICUAS54217.2022.9836132 | The gate edge |
| Sub-second acquisition comes from shrinking the prior region | Wang et al., *Opt. Laser Technol.* 193:114313 (2026), doi:10.1016/j.optlastec.2025.114313 | The coverage-limited finding |
| Latency dominates visual closed loops | Corke & Good, *IEEE TRA* 12:671 (1996), doi:10.1109/70.538973 | The rig handover term |
| A camera-servo laser-beam tracking loop (CNN + Kalman) | S. Li, *Sci. Rep.* 15:35417 (2025), doi:10.1038/s41598-025-17695-7 | The closest published system |
| M-of-N confirmation; IMM | Castella, *IEEE TAES* 12:815 (1976); Blom & Bar-Shalom, *IEEE TAC* 33:780 (1988) | The 3-frame confirmation; IMM rejected for now |

**Also established practice:**
- Kalman filtering, χ² / NIS gating, adaptive R;
- lawnmower / spiral search;
- PID + feed-forward;
- proximate-time-optimal (dual-mode) servo pull-in.

## 2. OptiTrack problem formulation

**The PS asks for:**
- a 640 × 480 virtual camera with a 4° × 3° FOV over a ≥ 2000 × 2000 px screen;
- a beacon of 5–20 px starting at a random location;
- pan / tilt at 5–10 °/s;
- acquisition ≤ 2 s, tracking error ≤ 10 px, target loss < 5 %, reacquisition ≤ 1 s and ≥ 20 FPS;
- under noise (σ ≤ 20), jitter and platform motion (± 20 px/frame) and atmosphere.

**Formulation.** Acquisition is decomposed as

> **T_acq = T_vis + (T_conf − T_vis) + h**

| Term | Meaning |
|---|---|
| T_vis | Search coverage: the planner's path against the target's path |
| T_conf − T_vis | Observability: three consecutive confirmable frames |
| h | The handover from confirmation to the lock criterion \|ê\| + kσ < 0.11° |

## 3. Acquisition coverage limitation

**Findings:**
- **Coverage, not detection, limits ≤ 2 s from a random start** (SIMULATED).
- Under every tested policy, 54–99 % of random starts are COVERAGE_LIMITED: the beacon cannot enter the 4° × 3° FOV within 2 s on the planner's path (4D-1).
- In Phase 5, 2,941 of 4,000 CGT runs were COVERAGE_LIMITED, and **none** locked within 2 s.
- **Once the beacon is visible**, 91–99 % of runs lock within 2 s of first visibility (Phase 4C P2).

| Bound | Value |
|---|---|
| DERIVED blind ceiling (PS geometry and slew) | ≈ 45 % / 82 % |
| CALCULATED: a 1.5 × wider FOV lifts it | 44 → 72 % (N1) |

**Implication:** the PS's ≤ 2 s from a random start is **geometrically** infeasible in most starts at this FOV and slew, whatever the algorithm. Other teams state the same bound independently (SAT), and it is consistent with Wang et al. (2026).

## 4. Motion smear / observability relationship

**Relationships:**
- Smear is s = η · w / f, where w is the image velocity of the beacon relative to the camera.
- The tracker has three edges (b·A₀ = 10 px × 210 DN; σ_tot = √(3.2² + σ²)):

  | Edge | Value |
  |---|---|
  | Gate | L + 2 |
  | 5 σ detection | s_d = b·A₀ / (5 σ_tot) |
  | 10 σ confirmation | s_c = b·A₀ / ((10 − 2.8) σ_tot) |

- They give three regimes: OBSERVABLE, MARGINAL (an accepted-but-unconfirmable pile-up) and UNOBSERVABLE.

**Validation** (SIMULATED):

| Test | Result |
|---|---|
| Gate edge, B1 | 370 / 378 bins |
| Gate edge, EXP-C1 (η 0.3–0.9, 30 / 60 fps) | 105 / 105 bins |
| Pile-up location (A3 P1) | 16 / 16 |
| Consecutive marginal frames | Positively correlated (P(good) 0.16, P(good \| good) 0.50 at σ 10, 28–32 px), so confirmation is Markov |

**Practical result:** the derived detector tolerance L = ⌈η(v + 1.1)k/f⌉ + 2 became the PS-form default (Phase 4A). The Phase 5 observability decision support exposes the regime for any configuration.

**Prior art:** the coupling of speed and detectability is known (§1); this is its quantification for this detector.

## 5. Acquisition feasibility model

**Engine v1.1** (`research/acquisition-feasibility/`; frozen since Phase 4D).

**Inputs:**
- the planner's exact open-loop path (one occluded run);
- the target's bearing path from (seed, motion);
- projection through the engine's own camera;
- calibrated Markov observability tables (13,932 Phase 4C dev runs);
- a handover table by pull-in × slew × offset.

**Outputs:**
- per-run P(lock ≤ T) and RMST;
- labels COVERAGE_LIMITED / OBSERVABILITY_LIMITED / HANDOVER_LIMITED / FEASIBLE_STOCHASTIC, which keep geometric impossibility apart from algorithm failure.

**Domain of validity** (`docs/PHASE5_PHYSICS_ACQUISITION_MODEL.md` §2–3, plus §8 here):

| | Range |
|---|---|
| **Supported** (final, after Phase 6) | Gaussian σ **exactly 0, 10 or 20 DN** (σ 15 falsified); calibrated gates (22 / 38 px; 7 °/s at σ 0 only); η 0.3–0.9 × 30 / 60 fps (gate edge); all four PS motions; lawnmower / spiral / greedy; PID, PTOS, hold N = 9; platform 10 px/frame; jitter ≤ 5 px/frame; the PS geometry |
| **Not supported** | Uncalibrated σ or gate; jitter ≥ 10 px/frame; open-loop first visibility with the speed cap; unmeasured hardware; arbitrary FSO distances or beam widths; non-Gaussian noise; non-uniform priors; the baseline tracker |

## 6. Fast-centring mechanism

**Mechanism** (`docs/PHASE6_FAST_CENTERING.md`):
1. On the first accepted detection, the lawnmower search freezes for up to 9 frames (the candidate hold).
2. The unchanged 3-frame ≥ 20 dB confirmation follows.
3. A proximate-time-optimal pull-in (PTOS) then drives towards the measured position until the lock test holds.

**Origin:** the hold reimplements a competitor idea ("freeze the scan on the first candidate", Aurya); PTOS is textbook.

| Evidence | Result |
|---|---|
| Phase 5 entry 5-1 (pre-registered, fresh seeds) | **+8.5 pp** P(acq ≤ 2 s) [4.0, 13.7] and **−0.73 s** visibility → lock pooled; 0 added false or wrong locks in any of 8 strata |
| Promotion | **PROMOTED** to the GUI PS-form CGT path |
| Phase 6 held-out (descriptive, fresh seeds) | +4.6 pp [2.2, 7.4] P(≤ 2 s) and −0.52 s visibility → lock pooled over 16 held-out strata; 0.000 change in false or wrong locks |

It cannot help coverage-limited starts. On hardware it is inert until the runtime calls the hold hook.

## 7. Uncertainty / CGT relationship

**CGT** (consistency-governed tracking) is a Kalman tracker with:
- NIS / plausibility gating;
- adaptive R by covariance matching;
- bounded Q scaling;
- a **lock test on the estimate**, \|ê\| + kσ < `lockEnter`.

These pieces are prior art. **How uncertainty enters acquisition:**
- The handover h ends only when the estimate *and* its σ are inside the lock radius. Disturbances that inflate σ (jitter) lengthen h. That is the mechanism of the model's jitter failure (F7): its handover table was calibrated without jitter.
- The warm search after a loss is centred on the retained posterior.
- On the rig, the same test is rescaled to 0.62°. It meets a whole-degree actuator with 2.08° tilt backlash (§9).

**Measured CGT effect** (SIMULATED): jitter lock 79–97 % vs 0–24 % for the baseline (DIST).

## 8. Simulation validation (all fresh seeds, predictions frozen by SHA-256 before each run)

| Set | Cells | ρ (RMST) | \|RMST residual\| ≤ 1 s | P(≤ 2 s) within tolerance | Jitter (F7) | Label contradictions |
|---|---|---|---|---|---|---|
| 4D-1 | 60 | 0.980 | 60 / 60 | 58 / 60 | FAIL | 0 |
| 4D-2 (hold / cap) | 30 | 0.920 | 28 / 30 | 28 / 30 | FAIL | 0 |
| Phase 5 entry 5-1 | 30 | 0.994 | 30 / 30 | 30 / 30 | FAIL (1 / 5 cells) | 0 |
| **Phase 6 entry 6-1 (held out)** | 32 + 8 | **0.839 (FAIL)** | **16 / 32 (FAIL)** | **15 / 32 (FAIL)** | **PASS at 5 px/frame (8 / 8)** | 0 |

**The held-out test falsified part of the stated domain** (`docs/PHASE6_MODEL_VALIDATION.md`):
- **σ 15 DN:** the calibration has no table, and the lookup does not interpolate. The model therefore predicted "never confirmable" while runs acquired in 6–10 s; RMST errors were 4.7–9.0 s.
- **7 °/s at σ 10:** P(≤ 2 s) was over-predicted by about 14 pp through the L-38 back-off. RMST held.
- **Passed:** 7 °/s at σ 0, all four PS motions (geometry exact 1,600 / 1,600), and jitter 5 px/frame.

**Consequences:**
- The domain is now stated as the calibrated noise levels {0, 10, 20}, not an interval.
- The model was not changed after the result.

## 9. Hardware validation

**Hardware validation of the model: none.**

**What the cardboard rig has MEASURED** (14 operator sessions; `docs/PHASE6_HIL.md`):

| Quantity | Value |
|---|---|
| Camera | 24.8–30.2 fps |
| Host processing | 14.6–27.9 fps (below 20 in 3 of 11 sessions) |
| Drops | 7–49 % |
| Capture → host | ≈ 110–126 ms median |
| Frame → command | ≈ 129–140 ms p50 |
| Serial round trip | 21–63 ms p50 |
| Tilt pointing | 0.78° RMS after calibration |
| Tilt backlash | 2.08° |
| Serial fault | One real timeout → SAFE_STOP |
| Lock (tracker-reported) | 0–2 % of frames |

**Why the model makes no prediction for the rig** (`docs/PHASE6_HARDWARE_MODEL_CALIBRATION.md`):
- The rig is outside the model's domain on five dimensions: FOV ≈ 61° × 37°, 30 °/s slew, whole-degree actuator, ≈ 140 ms latency, frame drops.
- Servo response, slew, beacon brightness / noise and exposure are unmeasured.

## 10. Model limitations

- **Noise levels:** the observability tables exist only at σ 0 / 10 / 20 with no interpolation; σ 15 was falsified (Phase 6).
- **Gates:** an uncalibrated gate (L 28) borrows the L 38 table, which over-predicts P(≤ 2 s) at σ 10.
- **Jitter:** optimistic at 10 px/frame (handover table jitter-free); passes at 5 px/frame.
- **High smear:** a small systematic bias (F6, ≈ 0.011 s per px).
- **The speed cap:** open-loop first visibility breaks with the noise-aware cap (84 % exact).
- **Calibration source:** calibrated on simulation only; the model is in image space (px, DN). No link budget, range, beam divergence or atmospheric path.
- **Prior:** uniform start prior only.
- **Multi-beacon:** association is not modelled. Its failure is a cue-information limit (`docs/phase6/multibeacon/MB_PHASE6.md`).

## 11. Practical engineering implications

1. **A ≤ 2 s guarantee from a random start needs a smaller search region,** not a better tracker. The options are a prior or cue, a wider FOV, or a spawn near the boresight. In this PS the FOV is a user setting, and no cue is given.
2. **Pick the search speed from the observability edges, not the actuator limit.** The optimum is noise-dependent: interior at 7–8 °/s for σ 10 (Phase 4D, Phase 5 operating point).
3. **Size the detector's smear tolerance from the slew** (derived L). A fixed 24 px gate cost 4.8 s RMST at 10 °/s.
4. **After the first detection, stop and confirm, then centre fast:** hold + PTOS.
5. **On hardware, the lock tolerance must exceed the actuator's resolution and backlash.** The latency budget (≈ 140 ms before any servo motion on the rig) belongs in the handover term. Measure before modelling.
6. **Report cold and first-visibility acquisition separately,** with cold primary.

## 12. Future research directions

1. **Rig calibration of the model:** measure H5, H6, H8 and H9; rebuild the observability and handover tables; pre-register rig predictions (`docs/PHASE6_HARDWARE_MODEL_CALIBRATION.md` §4).
2. **A jitter-conditioned handover term,** tested on fresh seeds before the domain is widened.
3. **Non-uniform priors** (cue regions), the route by which practical PAT systems reach sub-second acquisition.
4. **Multi-beacon:** a cue carrying a timestamp and velocity, or an explicit ambiguity state, each pre-registered.
5. **Adaptive FOV as a user-configured acquisition mode,** with its envelope first.
6. **Coast-window fix before IMM-CT** for curved occlusions.
7. **Real-optics truth (GT-0)** before any real-optics accuracy claim.

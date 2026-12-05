# Phase 4B — research whitespace (Phase 4) and candidate designs (Phase 5)

**Date:** 2026-10-02. **Type:** analysis only. Nothing is implemented.

**Evidence:**
- literature: `docs/PHASE4B_FSOC_RESEARCH_LEDGER.md` and the strand files in `docs/phase4b/raw/`;
- competitors: `docs/PHASE4B_COMPETITOR_CAPABILITY_LEDGER.md`;
- verified internal findings C1–C6: `docs/phase4b/CORRECTIONS_AND_NEW_FINDINGS.md`.

**Verdict vocabulary** (the user's standing set):

| Verdict | Meaning |
|---|---|
| KILLED | Anticipated by prior art |
| NARROWED | Survives only as an application or combination |
| SURVIVES RESEARCH | Not found after the stated search, which is **not** novelty |
| NEEDS CLAIM-LEVEL SEARCH | — |

Each verdict is given on three separate axes (scientific / engineering / patent). "Patentable" is never asserted.

---

## Part 1 (brief Phase 4). The research whitespace

### 1.1 Π_O = (σ_m² + τ²σ_θ̇² + σ_turb²)/(w_eq/L)²

**Equivalents found:**
- Π_O = 1/(4γ²) exactly: Farid & Hranilovic 2007; restated by Ansari et al. 2015.
- Π_O = 1/(4φ): Safi et al. 2026, the "dimensionless stability parameter".
- DLR's β (Giggenbach 2023), up to a factor of 2.
- The Toyoshima / Kiasaleh-lineage β.
- Carrasco-Casado's β_pointing, with β² = 0.429·Π_O. This corrects the 2026-10-01 mapping.

**The latency term** is the ESA stability metric at Δt_s = τ, radar track sharpness, and the lasercom point-ahead error.

| Axis | Verdict |
|---|---|
| Scientific | KILLED |
| Engineering | Useful only as a documented budget, after four corrections: per-axis / half-angle naming; rate × latency treated as bias; the lag structure function D_θ(τ) instead of τ²σ_θ̇²; an explicit actuator term |
| Patent | KILLED |

**Also killed as candidate extensions** (S-CHN §d.5):
- a coarse→fine handoff index (anticipated by Safi's φ_rx, Dabiri 2020 and Hechenblaikner's σ_n/R_d);
- a coarse-only closure condition (Farid; Toyoshima; operational coarse-only terminals: OPALS, SOTA, VSOTA, SOURCE-REPORTED);
- a handoff dwell criterion (level-crossing statistics);
- the PS threshold as a capture-cone index, which is already `jitterExceedProbability()` in OptiTrack's own `envelope.ts`.

### 1.2 The Acquisition Slew–Observability Tradeoff

**Mechanism observed in OptiTrack:**
- v ↑ → coverage per unit time ↑.
- v ↑ → smear 0.6·v·k/f ↑ → geometry-gate acceptance and peak SNR ↓.

**Literature (V-full; all DOIs verified):**

| Aspect | Source |
|---|---|
| The general tradeoff: optimal scan rate between number of looks and per-look detectability | Mallett & Brennan 1963; Koopman's sweep rate W(v)·v |
| Same mechanism (camera blur) and same objective (coverage rate × detection), with an experimental optimum speed | Lanča et al. 2025. It also optimises **height**, i.e. ground sampling = FOV scale, jointly with speed. |
| Lasercom: speed-dependent detection radius, expected-time objective with rescans, joint speed / track-width optimum | Zhao et al. 2025; Hechenblaikner, Delchambre & Ziegler 2023 |
| The constraints v ≤ v_act and blur ≤ ρ px in a minimum-time coverage plan | Tankasala et al. 2022 |
| Trailing loss split into an SNR part and a detection-algorithm part | Jones et al. 2018; star-tracker peak ∝ 1/v (Wei 2014; Yan 2016) |

**Verdict:**

| Axis | Verdict |
|---|---|
| Scientific | KILLED in general form; KNOWN in neighbouring fields |
| Engineering | NARROWED: a useful application |
| Patent | Not pursued. The combination (camera self-smear + geometry gate + M-of-N dwell + finite screen + actuator cap) is a composition of published elements. |

**The closest formulation and what adapting it adds for the PS** (S-ACQ §d.3–d.7, DERIVED / CALCULATED):
- **Gate edge:** v_gate(L) = [(L + 2)·f/(η·k) − r_t]/β. Its inverse is OptiTrack's Phase 4A derived tolerance.
- **Photometric edge:** v_SNR(σ) = [w·A₀/(5σ)·f/(η·k) − r_t]/β.
- **Search-speed rule:** v* = min(v_act, v_gate, v_SNR).
- **Predictions:**
  - clean or σ ≤ 10 DN: boundary optimum at the actuator limit, and the derived rule already sits there;
  - **σ 20 DN with a 10 °/s actuator: interior optimum ≈ 5.5 °/s.** Never tested.

**What the traces add, which no formulation predicted** (C2, reproduced independently):
- with the derived tolerance, the binding constraint on ≤ 2 s is the **detection-to-lock handover** (1.03–1.10 s against 0.37 s of dwells);
- it is caused by the lock's centring requirement, not by observability;
- the bound if the handover were nominal is ≤ 31.8 % at 10 °/s.

**The 24 px render cap (C1)** means the 10 °/s stratum never exercised the tradeoff at its physical smear.

### 1.3 Is anything genuine left?

**After four strands, about 140 references and 35 competitor capability rows: no inventive mechanism survives.** This is consistent with the user's durable lesson that estimator-shaped ideas are crowded everywhere.

The strongest remaining candidates are both *applications with falsifiable quantitative predictions*:

| Candidate | Prediction / content | Closest prior art | Verdict (sci / eng / patent) |
|---|---|---|---|
| **R1. Camera coarse-loop acquisition operating model.** P_acq(T; v, z, σ) on a finite screen, with smear-limited gate acceptance, a photometric cap, the actuator cap, the FOV scale z and a measured handover h. | Where the optimum (v*, z*) lies, and the ≤ 2 s ceiling it implies, for PS geometry | Lanča 2025 (speed × height); Zhao 2025; Tankasala 2022; ANVESHA (zoom without smear, SOURCE-REPORTED) | NARROWED / useful / not pursued |
| **R2. Camera coarse-stage operating window.** ω_max = min{lag-to-capture, smear-to-detectability, slew}, with the lag term as the structure function D_θ(τ_eff). | Which limit binds on the PS camera vs the rig camera (the rig scale is 8.4× smaller, so smear barely matters there) | `envelope.ts` PS-17; Wei 2014; ECSS metrics; radar revisit control | NARROWED / documentation-grade / not pursued |

Their research value is **scientific validation:**
- a pre-registered prediction such as "interior optimum at σ 20 DN" or "pull-in bound 31.8 %";
- tested on a smear-correct simulator, then on the rig.

Their value is not invention. Framed this way, they are defensible in Q&A: the prior art is cited, and the contribution is a validated model for this system class.

---

## Part 2 (brief Phase 5). Candidate designs

For each candidate:
- **Weakness:** the OptiTrack weakness it addresses.
- **SIH req.:** the SIH requirement it improves.
- **Metric:** the metric that should improve.
- **Sim?** whether it can be tested in simulation.
- **Gimbal?** whether it can later be tested on the 3D gimbal.
- **Literature:** the supporting literature.
- **Assumptions**.
- **Risk:** what could go wrong.
- **Smallest rejecting experiment:** with its plan letter in `docs/PHASE4C_RESEARCH_EXPERIMENT_PLAN.md`.

### 1. Adaptive / uncertainty-driven reacquisition

| Field | Answer |
|---|---|
| Weakness | Reacquisition after curved occlusion; the measured cause is the **fixed 2.6 s coast timer with a gate that excludes a visible beacon** (C6) |
| SIH req. | R19 (≤ 1 s), R18 |
| Metric | Reacquisition time and the ≤ 1 s share on occlusion events; false-lock frames (guard) |
| Sim? | Yes: GT-1 video (fixed camera) and the simulation engine |
| Gimbal? | Yes: GT-3 occlusion events on the rig |
| Literature | IPDA / Bernoulli existence termination; track-segment association (Yeom 2004); Bourgault 2003. **Prior art.** |
| Assumptions | A single beacon; the prediction is good enough that a covariance-grown gate contains it |
| Risk | A widened gate meets noise clusters at σ 20 DN; this is the same coasted-frame problem as C4 |
| Smallest rejecting experiment | [E1] Replay figure8_clean / noise with gate growth triggered by coverage (coast-σ ellipse > ROI) instead of the timer. **Reject** if reacquisition does not fall below 1 s. |

### 2. Improved physically-constrained search

| Field | Answer |
|---|---|
| Weakness | ≤ 2 s acquisition (14.4 % / 12.1 %) |
| SIH req. | R16 |
| Metric | P(lock ≤ 2 s); restricted-mean acquisition (15 s) |
| Sim? | Yes |
| Gimbal? | Yes (rig search, never run so far) |
| Literature | Boustrophedon coverage (standard); Tankasala 2022; Hechenblaikner 2021 (pitch must include actuator error) |
| Assumptions | A uniform random start (PS) |
| Risk | **Pattern gains are already exhausted:** lawnmower is the standard optimum for a uniform prior on a rectangle. The traces show the handover, not the pattern, binds. |
| Smallest rejecting experiment | None new. The pattern question is closed by Phase 4A (lawnmower) and the literature. Effort moves to candidate 6/13 (the handover) and 7 (FOV). |

### 3. Latency-aware predictive pointing

| Field | Answer |
|---|---|
| Weakness | Hardware lag (capture→host 101–118 ms; photon→motion unmeasured); the PS-camera lag budget (≈ 18–21 px at 1.1 °/s with 0.11 s lag, THEORETICAL) |
| SIH req. | R17 on hardware; the envelope PS-17 lag row |
| Metric | Pointing-error RMSE / P95 during motion; overshoot and oscillation (guards) |
| Sim? | Yes, with injected τ and the actuator model |
| Gimbal? | Yes. **It needs a measured τ first** (T4, then T3). |
| Literature | Corke & Good 1996; Smith predictor (Deng 2024); prediction to command time (Paillet 2014). **Prior art.** |
| Assumptions | A stable, known delay; it fails with variable delay (frame age varies 115–138 ms p50; firmware blocking 65–190 ms) |
| Risk | Lead with a wrong τ destabilises the loop |
| Smallest rejecting experiment | [F1] Simulation τ sweep with lead 0 vs 1 at τ̂ × {0.5, 1, 1.5}; then [J2] T3 on the rig. **Reject** if the moving-segment RMSE does not drop by the CALCULATED ω·τ share, or if it is unstable at 1.5 τ̂. |

### 4. Track-before-detect / temporal evidence accumulation

| Field | Answer |
|---|---|
| Weakness | PS-max detection 47–72 %, **only if the misses are SNR-limited** |
| SIH req. | R18, R17 |
| Metric | Pd at a matched false-alarm rate; loss |
| Sim? | Yes (GT-1) |
| Gimbal? | Partly (GT-2 screen beacon) |
| Literature | Barniv; Tonissen & Evans; Salmond & Birch; Davey; Shao 2014 (synthetic tracking). **All prior art.** |
| Assumptions | A low-SNR regime; the beacon present |
| Risk | The PS beacon is bright. Misses appear **gate-limited** (C5). Real-video misses on 065047 are physical absences, which TBD cannot fix. It adds latency. |
| Smallest rejecting experiment | [G1] Using existing GT-1 truth, split PS-max misses into "truth inside the ROI and below threshold" (SNR-limited) and "truth outside the ROI" (gate-limited). **Abandon** TBD if the SNR-limited misses are < 20 % of misses. |

### 5. Motion-aware beacon detector

| Field | Answer |
|---|---|
| Weakness | Blur on video (3–15 % detection at default); the 24 px allowance hurt figure8_psmax |
| SIH req. | R17 / R18 on video |
| Metric | Default-setting detection on blur videos; figure8_psmax detection and loss; false-lock frames |
| Sim? | Yes (GT-1 blur set and a fresh PS-max set) |
| Gimbal? | Yes, via a rig pan at known rate with the phone exposure read out (E6 in S-ACQ) |
| Literature | Trailing loss (Jones 2018); streak detection (Nir 2018); HORIZON's photometry-conditioned acceptance (idea only). **Prior art.** |
| Assumptions | Image-motion direction and length are available. On video they must come from the tracker's own velocity estimate, because the PTZ is bypassed. |
| Risk | Overfitting thresholds to GT-1 |
| Smallest rejecting experiment | [B2] On a fresh GT-1 blur + PS-max set, compare the 24 px allowance with a photometry-conditioned allowance whose thresholds are pre-registered. **Reject** if the figure8_psmax-type regression remains (> 1 pp detection drop on any main video). |

### 6. Smear-aware acquisition

| Field | Answer |
|---|---|
| Weakness | Already fixed in simulation by the derived tolerance (Phase 4A). Open items: **validation at the physical smear** (C1), and the **handover** (C2). |
| SIH req. | R16 |
| Metric | P(lock ≤ 2 s); median acceptance → lock time |
| Sim? | Yes |
| Gimbal? | Yes, on the rig, though smear is small there (DERIVED: 8.4× smaller plate scale) |
| Literature | Trailing loss; Tankasala 2022; PTOS / dual-mode servo (prior art) |
| Assumptions | The lock definition stays as implemented (centred within 0.11°) |
| Risk | A faster pull-in overshoots and causes a lock-exit chatter |
| Smallest rejecting experiment | [B1] Smear-correct renderer: re-run the derived vs 24 px pair at 10 °/s. **Reject** the gate model if s24 still matches derived. [D2] Fast pull-in: **reject** if the median acceptance → lock time is not < 0.7 s, or P(≤ 2 s) does not rise. |

### 7. Coarse-to-fine FOV acquisition (adaptive FOV)

| Field | Answer |
|---|---|
| Weakness | The DERIVED ≤ 2 s ceiling (45 % at 5 °/s), the only weakness no tracker change can lift |
| SIH req. | R16 |
| Metric | P(lock ≤ 2 s), with error, loss and false locks as guards |
| Sim? | Yes, with a variable-FOV camera model (binning z × z) |
| Gimbal? | Only with a zoom camera (the phone has digital zoom; optical zoom NOT available on the rig) |
| Literature | Kaymak 2018 (wide-FOV acquisition / narrow tracking); Lanča 2025 (speed × height); ANVESHA (SOURCE-REPORTED, 3 seeds, no smear) |
| Assumptions | The PS's "FOV user-defined" allows a run-time change, and evaluators accept it. **This must be declared.** |
| Risk | At z = 3 the 10 px beacon becomes 3.3 px, near `minAreaPx` 3, under S&P and σ 20 DN. Judges may read it as non-default. |
| Smallest rejecting experiment | [N1] CALCULATED envelope first: ceiling(z) with SNR(z) and smear(z). **Abandon** if no z gives a ceiling above 60 % at 5 °/s with P_d ≥ 0.9 at σ 10 DN. Otherwise a paired campaign. |

### 8. Multi-target / designated-target identification

| Field | Answer |
|---|---|
| Weakness | Optional PS row 8; functional objective "designated target"; `target.count = 1` |
| SIH req. | R8b (MISSING) |
| Metric | Designation retention; false switches; PS rows unchanged for the single-target case |
| Sim? | Yes |
| Gimbal? | Yes (two screen beacons) |
| Literature | PDA / JPDA / MHT identity maintenance (prior art); SAT's weighted priority (idea only) |
| Assumptions | The operator designates the target; the gates keep it |
| Risk | It must not change the single-target CGT evidence (off by default) |
| Smallest rejecting experiment | [O1] Two-beacon cells, paired. **Reject** if designation retention is < 95 % in clean conditions or false switches exceed 1 per run. |

### 9. Mechanical backlash compensation

| Field | Answer |
|---|---|
| Weakness | Hardware: 0.78° RMS tilt; whole-degree servos |
| SIH req. | None directly (the PS is software); HIL credibility |
| Metric | Residual direction-dependent offset; held-out pointing RMS |
| Sim? | No: the simulator has no backlash (a gap; add only if a hardware experiment needs it) |
| Gimbal? | Yes (T5 sweep from both approach directions) |
| Literature | Nordin & Gutman 2002; Tao & Kokotovic 1993; Gebler & Holtz 1998. **Prior art; already static** in `cardboard_calibrate.py`. |
| Assumptions | The backlash is stable under load |
| Risk | The 3D gimbal with centidegree servos removes more error than any compensation |
| Smallest rejecting experiment | [K3] T5 both-direction sweep. **Reject** the static model if the residual direction-dependent offset is > 0.25°, or if b differs by > 0.5° between loaded and unloaded. |

### 10. Camera-to-gimbal self-calibration

| Field | Answer |
|---|---|
| Weakness | Hardware pointing bias (0.34–0.42° implied, CALCULATED) |
| SIH req. | HIL only |
| Metric | Held-out pointing residual RMS |
| Sim? | No |
| Gimbal? | Yes (T5 data) |
| Literature | Tsai & Lenz 1989; Davis & Chen 2003 (arbitrary axes); Wallace 2002. **Prior art.** |
| Assumptions | A rigid camera mount |
| Risk | The improvement is below the servo quantisation (0.25°) |
| Smallest rejecting experiment | [K3] Fit the Davis–Chen model to T5. **Reject** if the held-out RMS does not improve by > 0.1°. |

### 11. Disturbance-aware adaptive control

| Field | Answer |
|---|---|
| Weakness | PS-max jitter / platform loss |
| SIH req. | R17, R18 |
| Metric | Loss; coasted false-lock frames |
| Sim? | Yes |
| Gimbal? | Yes (IMU-aided only on hardware) |
| Literature | DOB / ADRC (Han 2009); IMU feed-forward (Rüddenklau 2026). **Prior art; already on the user's not-novel list.** |
| Assumptions | The disturbance is observable. On GT-1 the jitter is observable on one axis only (CRB). In the PS it is not sensed. |
| Risk | On the virtual plant it cancels a disturbance OptiTrack itself injects. Competitors who "solve" PS-max do it with a truth-derived IMU (rejected). |
| Smallest rejecting experiment | Superseded by [H2] (jitter as measurement noise), which is the estimation-side remedy and uses no unspecified sensor. On hardware, only after τ ([J2]). |

### 12. Link-quality-aware pointing policy

| Field | Answer |
|---|---|
| Weakness | None measured. There is no link in the PS. |
| SIH req. | None |
| Metric | — |
| Sim? | Only with a declared terminal (THEORETICAL) |
| Gimbal? | No (no transmitter) |
| Literature | Farid 2007; Safi 2026; Giggenbach 2023. **Prior art.** |
| Assumptions | A declared beam, range and receiver |
| Risk | Adds a non-PS metric that could be mistaken for a result |
| Smallest rejecting experiment | Not an experiment: **REJECT for Phase 4C.** Keep only the THEORETICAL budget row [I1]. |

### 13. Physics-informed acquisition model (R1 above)

| Field | Answer |
|---|---|
| Weakness | R16. The model explains the ceiling, the handover and the noise-dependent speed cap. |
| SIH req. | R16 (understanding; TE-1, TE-3 and TE-5 in the evaluation) |
| Metric | Prediction accuracy: model P_acq(2 s) vs measured, across held-out cells |
| Sim? | Yes |
| Gimbal? | Yes (rig search runs at measured τ, smear and scale) |
| Literature | Mallett & Brennan; Lanča; Zhao; Tankasala (NARROWED) |
| Assumptions | A smear-correct renderer (C1); a measured handover |
| Risk | The model is an upper bound. It ignores start-corner transit and turns, and overestimated measured values (17.7 / 28.0 % vs 14.4 / 12.1 %). |
| Smallest rejecting experiment | [A1] Pre-registered prediction: at σ 20 DN with a 10 °/s actuator, the best commanded search speed is 5.5 ± 1.5 °/s. **Reject** if 10 °/s is best or tied. Also, model-vs-measured rank correlation on held-out cells must be ≥ 0.8. |

### 14. Hybrid detector + temporal verification

| Field | Answer |
|---|---|
| Weakness | Presumed false locks. **But the measured PS-max false locks are coasted predictions, not wrong objects** (C4). |
| SIH req. | R18 |
| Metric | Wrong-object acceptances (needs distractors or real video) |
| Sim? | Yes, with glint / decoys |
| Gimbal? | Yes (screen distractors) |
| Literature | M-of-N (Castella 1976); SPRT (Wald; van Keuk 1998). **Prior art.** |
| Assumptions | Wrong-object re-entries exist |
| Risk | It adds latency for no measured benefit |
| Smallest rejecting experiment | [E3] Count wrong-object acceptances under full-frame coast search on real recordings once GT-0 exists. **Abandon** if there are none. |

### 15. Optical beam divergence adaptation

| Field | Answer |
|---|---|
| Weakness | None measured (no beam in the PS) |
| SIH req. | None |
| Metric | — |
| Sim? | THEORETICAL only |
| Gimbal? | No |
| Literature | Toyoshima 2002; Carrasco-Casado 2022 (divergence control); Ghanbari 2024. **Prior art.** |
| Assumptions | A transmitter |
| Risk | Off-PS scope creep |
| Smallest rejecting experiment | Not an experiment: **REJECT for Phase 4C.** |

---

## Part 3. Summary of Part 2

| # | Candidate | Phase 4C fate |
|---|---|---|
| 1 | Uncertainty-driven reacquisition | **Test** [E1], after [H] |
| 2 | Physically-constrained search (pattern) | **Closed**: Phase 4A + literature |
| 3 | Latency-aware prediction | **Hardware-gated** [F1 in sim; J2 on the rig] |
| 4 | TBD | **Conditional** on [G1] |
| 5 | Motion-aware detector (video) | **Test** [B2] |
| 6 | Smear-aware acquisition | **Test** [B1] + [D2] (handover) |
| 7 | Coarse-to-fine FOV | **Envelope first** [N1] |
| 8 | Multi-target designation | **Test** [O1] (optional row) |
| 9 | Backlash compensation | **Hardware** [K3] |
| 10 | Camera-to-gimbal calibration | **Hardware** [K3] |
| 11 | Disturbance-aware control | **Superseded** by [H2]; hardware after τ |
| 12 | Link-aware pointing | **Reject** (THEORETICAL row only) |
| 13 | Physics-informed acquisition model | **Research layer** [A1, C1] |
| 14 | Detector + temporal verification | **Conditional** on GT-0 [E3] |
| 15 | Beam divergence adaptation | **Reject** |

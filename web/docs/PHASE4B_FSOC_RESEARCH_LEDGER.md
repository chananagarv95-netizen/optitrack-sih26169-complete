# Phase 4B — FSO / PAT research ledger

**Date:** 2026-10-02. **Type:** literature research, documentation only. No code, defaults, CAD or firmware changed.

**What this file is.** The consolidated ledger of the Phase 4B literature sweep. It lists the papers that carry a decision, with the fields the brief requires. The complete per-paper entries (about 140 references) are in the three strand files, which are part of this ledger:

| Strand | File | Topics |
|---|---|---|
| S-ACQ | `docs/phase4b/raw/LIT_ACQUISITION_SMEAR.md` | A acquisition search · B probability-based search · C uncertainty-driven acquisition · L camera motion smear · M actuator-limited search · N coarse-to-fine · O multi-target / designated target · the slew–observability tradeoff |
| S-TRK | `docs/phase4b/raw/LIT_TRACKING_TBD_LATENCY.md` | D beam tracking / predictive control · E latency-aware PAT · F track-before-detect · G weak-beacon detection · H temporal beacon inference · P camera / servo calibration · Q closed-loop vision PAT |
| S-CHN | `docs/phase4b/raw/LIT_CHANNEL_POINTING.md` | I beam wander · J angle of arrival · K pointing-error models · R link budget · S adaptive divergence · T outage · the Π_O prior-art search |

The shared research standard is `docs/phase4b/raw/BRIEF.md` §5.

**Verification marks:**

| Mark | Meaning |
|---|---|
| **[V-full]** | Full text or the relevant section read |
| **[V-abs]** | Abstract or publisher page read |
| **[V-bib]** | Bibliographic record confirmed, content not read |

Only [V-full] references carry arguments below. Where a [V-abs] source is listed, it is context.

**Independent spot-check by the integrating session:** 19 decision-carrying DOIs and arXiv IDs were re-resolved against Crossref / arXiv on 2026-10-02. All matched title, year and authors:
- Mallett & Brennan 1963; Lanča 2025; Zhao 2025; Hechenblaikner 2021, 2023; Jones 2018;
- Tankasala 2022; Wei 2014; Bashir & Alouini 2021; Wang 2026; Toyoshima 2002;
- Farid & Hranilovic 2007; Giggenbach 2023; Safi 2026 (arXiv:2609.17431);
- Yeom 2004; van Keuk & Blackman 1993; Castella 1976; Robinson & Milanfar 2004; S. Li 2025.

---

## 1. Depth achieved (stated, not implied)

| Strand | Queries | Screened | Read in full / section | Abstract | Bibliographic only |
|---|---|---|---|---|---|
| S-ACQ | 30 web searches + ~45 Crossref / arXiv lookups | ~140 | 15 | 10 | ~15 |
| S-TRK | 15 web searches + 63 Crossref queries + DOI check of every cited reference | ~50 abstracts | 8 | ~50 | — |
| S-CHN | 20 web searches + ~27 Crossref + 19 Semantic Scholar lookups | ~150 | 21 | 6 | 16 |

**Not searched by any strand** (so no "exhausted" claim is made):
- **Patent databases:** no patent search was run in Phase 4B.
- **Paywalled sources:** IEEE Xplore and Scopus full text behind login; SPIE full text.
- **Books:** Stone, Koopman, Andrews & Phillips, Bar-Shalom (cited at V-bib only).
- **Non-English sources:** Chinese-language literature (CNKI).
- **Mission sources:** NTRS mission pointing-budget papers (OPALS, LLCD, TBIRD).
- **Streak detection:** the space-debris / satellite-streak literature.
- **Citation-graph walks.**

---

## 2. Decision-carrying papers, by topic

**Columns:**
- **Problem:** the physical problem the paper solves.
- **Relevant to OptiTrack:** the equation or algorithm that applies, in OptiTrack notation.
- **Evidence:** analytic, simulation (sim) or experimental (exp).
- **Reusable:** what OptiTrack can reuse conceptually.
- **Not transferable:** what does not carry over.
- **Assumptions:** the key assumptions are listed per row in the strand files.

### A–C. Acquisition search, probability-based search, uncertainty-driven acquisition (S-ACQ)

| Paper (mark) | Problem | Relevant to OptiTrack | Evidence | Reusable | Not transferable |
|---|---|---|---|---|---|
| Hechenblaikner, *Appl. Opt.* 60:3936 (2021), doi:10.1364/AO.419594 [V-full] | Acquisition search patterns under beam jitter | Failure probability vs jitter normalised to the detection radius; design point σ_n = 0.25·R_d | analytic + sim | Scan-pitch overlap must include actuator error; a normalised-jitter design rule | Beam scanned over a staring receiver; no camera smear |
| Bashir & Alouini, *IEEE TCOM* 69:416 (2021), doi:10.1109/TCOMM.2020.3027886 [V-full] | Photon-limited FSO acquisition | Spiral optimal for a centred Gaussian prior and high P_d; adaptive spiral / shotgun search win at low per-dwell P_d | analytic + sim | Supports pattern choice by prior shape and P_d | The PS start is uniform on a rectangle, not a centred Gaussian |
| Koopman (Theory of Search), via USCG restatement (1996) [V-full §4–5] | Random / definite-range search | POD = 1 − exp(−W·v·t/A); sweep rate W(v)·v | analytic | The objective form for coverage × detectability | No camera model; continuous looks |
| Hechenblaikner, *Appl. Opt.* 62:1582 (2023), arXiv:2302.09080 [V-full] | Acquisition under band-limited jitter | Correlated-window failures; probabilistic multi-scan model | analytic + sim | Correlated looks cannot rescue a rejected streak (deterministic gate) | Beam-over-receiver geometry |

### D. Scan speed coupled to detection: the closest prior art to the slew–observability tradeoff (S-ACQ)

| Paper (mark) | Problem | Relevant to OptiTrack | Evidence | Reusable | Not transferable |
|---|---|---|---|---|---|
| **Zhao et al., *Remote Sens.* 17:738 (2025), doi:10.3390/rs17050738** [V-full] | Inter-satellite acquisition under weak light | T_ms(v, D_t) = 2πσ²/(D_t·v) + [P_lost/(1 − P_lost)]·π·r_max²/(D_t·v); (v*, D_t*) = argmin T_ms; detection radius shrinks with v | analytic + Monte Carlo; camera noise measured | Joint scan-speed / track-width optimisation with an expected-time objective | Photon threshold instead of a geometry gate; no actuator ceiling in the optimum |
| **Hechenblaikner, Delchambre & Ziegler, *Opt. Laser Technol.* 161:109213 (2023)** [V-full] | LISA link acquisition | R_d(γ) from an accumulated-SNR threshold; integration matched to motion; T_ms(γ) with rescans | analytic + MC | Speed lowers per-pass detectability; fixed per-acquisition overheads dominate once scanning is fast | Staring receiver; no shape gate |
| **Mallett & Brennan, *Proc. IEEE* 51:596 (1963), doi:10.1109/PROC.1963.2207** [V-full] | Cumulative P_d for a scanning radar | An optimum frame time trading the number of looks against per-look SNR (tabulated) | analytic / numerical | The general form of the tradeoff (primary source) | Per-look energy scales with dwell; in OptiTrack exposure is fixed and only spread |
| **Lanča et al., *Drones* 9:595 (2025), doi:10.3390/drones9090595** [V-full] | UAV visual search | J(v, GSD) = coverage rate × detection confidence, maximised; motion blur lowers detection | **experimental** (35k targets) + regression | Same mechanism (camera blur) and same product objective | No finite region or rescan; no M-of-N; no actuator ceiling |
| Tankasala et al., ICUAS 2022, doi:10.1109/ICUAS54217.2022.9836132 [V-full §I–III] | Minimum-time survey trajectories | Constraints v ≤ v_act **and** blur ≤ ρ px in a coverage-time minimisation | optimisation + flight test | The two OptiTrack constraints, already combined | No detection probability |

### L. Point-source detection under image motion (S-ACQ)

| Paper (mark) | Problem | Relevant to OptiTrack | Evidence | Reusable | Not transferable |
|---|---|---|---|---|---|
| Wei et al., *Sensors* 14:4914 (2014), doi:10.3390/s140304914 [V-full] | Star trackers at high angular rate | Peak ∝ 1/v at fixed exposure; exposure optimisation | analytic + sim + night-sky exp | The smear-vs-detectability physics | No search / coverage term |
| Yan, Jiang & Zhang, *Opt. Express* 24:5961 (2016), doi:10.1364/OE.24.005961 [V-full] | Dynamic star imaging model | Streak peak model; beyond T_e ≈ 4ρ/v exposure buys nothing | analytic + sim + exp | The photometric cap v_SNR(σ) | Star field, not a beacon |
| **Jones et al., *Icarus* 303:181 (2018), doi:10.1016/j.icarus.2017.11.033** [V-full, trailing-loss section] | Detecting trailed moving objects (LSST) | Trailing loss split into an **SNR part** and a **detection-algorithm part** | sim, empirical fit | Explains OptiTrack's strict-gate failure: the detection-algorithm part, i.e. the geometry gate rejects a bright smeared beacon | Whole-sky survey, not a bounded search |

### M–O. Actuator-limited coverage, coarse-to-fine, multi-target (S-ACQ)

| Paper (mark) | Problem | Relevant to OptiTrack | Evidence | Reusable | Not transferable |
|---|---|---|---|---|---|
| Kaymak et al., *IEEE COMST* 20:1104 (2018), doi:10.1109/COMST.2018.2804323 [V-full] | ATP survey for mobile FSO | Gimbal + FSM hybrids; wide-FOV acquisition, narrow tracking | survey | Taxonomy for coarse-to-fine | Hardware-specific |
| Wang et al., *Opt. Laser Technol.* 193:114313 (2026), doi:10.1016/j.optlastec.2025.114313 [V-abs] | Sub-second acquisition in a space terminal | Open-loop pointing error 2070 → 120 µrad gave 0.908 s mean acquisition | exp (ground verification) | Sub-second acquisition comes from **shrinking the prior region**, not from the pattern | Precision terminal |
| Multi-target / designated target | — | Event-camera beacon IDs (Wang et al. arXiv:2208.01710 [V-abs]); OCC / rolling-shutter identification (S-TRK X-1, X-2 [V-abs]) | — | Coded identity is prior art | The PS beacon is static, not coded |

### D–E. Predictive control and latency-aware PAT (S-TRK). All prior art.

| Paper (mark) | Problem | Relevant to OptiTrack | Evidence | Reusable | Not transferable |
|---|---|---|---|---|---|
| Corke & Good, *IEEE TRA* 12:671 (1996), doi:10.1109/70.538973 [V-abs] | Dynamics of visual closed loops | Latency is the dominant dynamic effect of a camera in the loop | analytic + exp | Measure τ before designing a lead | — |
| Deng et al., *Sensors* 24:5546 (2024), doi:10.3390/s24175546 [V-full] | Smith predictor for a CCD tracking loop | Smith predictor + pseudo feed-forward | sim + exp | A delay-compensation template | A precision CCD loop with a known, fixed delay |
| Rüddenklau et al., *J. Guid. Control Dyn.* 49:1810 (2026), doi:10.2514/1.G009261 [V-full, accepted manuscript] | Body-pointing uncertainty in lasercom terminals | IMU feed-forward of platform motion | exp | Jitter can be *observed* by IMU, not only filtered | Needs an IMU rigidly attached to the camera |
| Paillet et al., VISAPP 2014, doi:10.5220/0004674103140324 [V-full] | PTZ camera perception–prediction–control | IMM prediction to command time | exp | Prediction to the actuation instant | IP PTZ camera timing |
| S. Li, *Sci. Rep.* 15:35417 (2025), doi:10.1038/s41598-025-17695-7 [V-full] | Vision-based laser beam tracking | CNN / YOLO spot detection + Kalman in a camera-servo FSO loop; reports compute latency 40 ms only | exp (SOURCE-REPORTED) | The closest published system to SIH26169: it shows the architecture is prior art | No photon-to-motion latency; not a search problem |

### F–H. TBD, weak beacons, temporal inference, track confirmation (S-TRK). All prior art.

| Paper (mark) | Problem | Relevant to OptiTrack | Evidence | Reusable | Not transferable |
|---|---|---|---|---|---|
| Shao et al., *ApJ* 782:1 (2014), arXiv:1309.3248 [V-full] | Synthetic tracking of faint NEAs | Shift-and-add along hypothesised motion | sim + exp | Known ego-motion makes a one-hypothesis stack possible | Faint-target regime; the PS beacon is bright |
| Castella, *IEEE TAES* 12:815 (1976), doi:10.1109/TAES.1976.308363 [V-abs] | Sliding-window (M-of-N) detection | M-of-N confirmation probabilities | analytic | Track confirmation for **wrong-object** re-entry | Not a remedy for the measured PS-max false locks, which are coasted frames (C4) |
| van Keuk, *IEEE TAES* 34:1135 (1998), doi:10.1109/7.722699 [V-abs]; Wald 1945 [V-bib] | Sequential track extraction (SPRT) | Track-score confirmation / deletion | analytic | as above | as above |
| Musicki, Evans & Stankovic, *IEEE TAC* 39:1237 (1994) [V-abs]; Ristic et al., *IEEE TSP* 61:3406 (2013) [V-abs] | IPDA; Bernoulli filters | Existence probability with per-frame P_D | analytic + sim | A timestamp-free miss tolerance | Needs P_D per condition |
| Yeom, Kirubarajan & Bar-Shalom, *IEEE TAES* 40:293 (2004), doi:10.1109/TAES.2004.1292161 [V-abs] | Track segment association | Re-associating a new track with a lost one | analytic + sim | Curved-occlusion reacquisition | — |
| Blom & Bar-Shalom, *IEEE TAC* 33:780 (1988) [V-abs]; Li & Jilkov, *IEEE TAES* 39:1333 (2003) [V-abs] | IMM; manoeuvre models | Jitter as measurement noise, platform reversal as a mode | analytic | The PS-max remedy family (C5) | — |
| Robinson & Milanfar, *IEEE TIP* 13:1185 (2004), doi:10.1109/TIP.2004.832923 [V-abs; CRB used] | Registration limits | cov(d) ≥ 2σ²(Σ∇S∇Sᵀ)⁻¹ | analytic | Shows GT-1 jitter is observable on one axis only | Renderer-specific |

### P–Q. Calibration and closed-loop vision PAT (S-TRK). All prior art.

| Paper (mark) | Problem | Relevant to OptiTrack | Evidence | Reusable | Not transferable |
|---|---|---|---|---|---|
| Davis & Chen, ICCV 2003, doi:10.1109/ICCV.2003.1238329 [V-full] | Pan-tilt camera calibration with arbitrary axes | Axis-misalignment model | exp | Camera-to-gimbal geometry for T5 data | — |
| Nordin & Gutman, *Automatica* 38:1633 (2002) [V-bib]; Tao & Kokotovic 1993 [V-bib]; Gebler & Holtz 1998 [V-abs] | Backlash control and identification | Backlash inverse, adaptive inverse, reversal identification | analytic + exp | Already static in `cardboard_calibrate.py`; adaptive is the upgrade | — |

### I–K, R–T. Channel, pointing-error models, link budget, divergence, outage (S-CHN)

| Paper (mark) | Problem | Relevant to OptiTrack | Evidence | Reusable | Not transferable |
|---|---|---|---|---|---|
| **Farid & Hranilovic, *JLT* 25:1702 (2007), doi:10.1109/JLT.2007.899174** [V-full] | Outage with pointing jitter | γ = w_zeq/(2σ_s); E[h]/A₀ = γ²/(1+γ²); P(h < ηA₀) = η^(γ²) | analytic | **Π_O = 1/(4γ²) exactly** | Needs a declared beam and range |
| Ansari, Alouini & Cheng, *IEEE TWC* 14:4248 (2015), arXiv:1805.05571 [V-full] | Nonzero-boresight pointing | Bias + jitter (Rician / Beckmann) | analytic | Rate × latency is a **bias**, not a variance | — |
| **Safi et al., arXiv:2609.17431 (2026)** [V-full] | Stability-aware ISL design | φ = θ²/(4σ²), the "stability parameter"; φ_rx = receiver capture-cone form; outage slope set by min φ | analytic | Π_O = 1/(4φ) exactly; the capture-cone form anticipates a coarse→fine handoff index | ISL geometry |
| Giggenbach, Knopp & Fuchs, *IJSCN* (2023), doi:10.1002/sat.1478 [V-full] | LEO downlink budget | β = ½(θ_e/σ_BW)²; measured loss dominated by a rate-driven offset | analytic + exp | The same ratio (factor-2 ambiguity in the source) | — |
| Carrasco-Casado & Mata-Calvo, *Springer Handbook* (2020), arXiv:2012.13166 [V-full] | Space optical links | β_pointing normalises the **Rayleigh-magnitude variance**: β² = 0.429·Π_O; Tyler residual (f_T/f_3dB)²·(λ/D)² | review | Corrects the 2026-10-01 mapping (C-1 below) | — |
| Toyoshima et al., *JOSA A* 19:567 (2002), doi:10.1364/JOSAA.19.000567 [V-abs; DOI verified] | Optimum divergence under jitter | (w₀/σ)_opt = 4.12 / 6.53 / 8.96 | analytic | Adaptive divergence is prior art | **Conventions still unverified** (no open full text) |
| ESA Pointing Error Engineering Handbook (Ott et al., GNC 2011) [V-full] | Spacecraft pointing metrics | Stability metric σ²_STA(Δt_s) = E[(e(t) − e(t + Δt_s))²]; windowed metrics | standard | The latency term is the lag structure function D_θ(τ), not τ²σ_θ̇² | — |
| van Keuk & Blackman, *IEEE TAES* 29:186 (1993), doi:10.1109/7.249124 [V-full] | Phased-array radar tracking control | Track sharpness: predicted σ / beamwidth held by revisit-interval control | analytic + sim | A derived coast limit (coast σ / lock radius ≤ v₀) | Radar revisit, not a camera |
| Hechenblaikner 2021 (as A) [V-full] | — | σ_n/R_d design point | — | A published capture-angle stability parameter | — |

---

## 3. Prior art that must not be presented as novel (consolidated)

**Estimation, gating and tracking:**
- Kalman / EKF / UKF / particle filtering; constant-velocity models; χ² / NIS gating; the PDA family; IMM and manoeuvre models;
- adaptive R by covariance matching, Q scaling and fading memory;
- M-of-N / sliding-window confirmation, SPRT, track score, existence probability (IPDA / Bernoulli);
- track segment association and re-identification after occlusion.

**Detection:**
- track-before-detect in every form: DP / Viterbi, 3-D matched filter, particle, H-PMHT, synthetic tracking / shift-and-add;
- streak / trailed-PSF detectors;
- local-contrast and top-hat detection; σ-clip thresholds; intensity-weighted centroids;
- CNN / YOLO spot detection, including in a camera-servo FSO loop (S. Li 2025).

**Search:**
- spiral, raster, lawnmower and hexagonal scans;
- spiral optimality for a centred Gaussian prior;
- Koopman sweep width and the sweep rate W(v)·v; Stone optimal search; Bayesian lost-target search;
- **the existence of an optimal scan rate trading coverage against per-look detectability** (Mallett & Brennan 1963; Zhao 2025; Hechenblaikner 2023; Lanča 2025);
- blur-constrained, rate-limited coverage planning (Tankasala 2022).

**Control:**
- PID, feed-forward and anti-windup; rate / acceleration limits;
- lead to command time, Smith predictor, observers, MPC;
- IMU / gyro feed-forward; inertially stabilised platforms; DOB / ADRC;
- time-optimal and proximate-time-optimal (dual-mode) servo pull-in.

**Calibration and image stabilisation:**
- image stabilisation by registration (with its CRB);
- hand-eye calibration; pan-tilt calibration with arbitrary axes; telescope pointing models;
- backlash and dead-zone inverses; backlash identification.

**Channel and link:**
- Gaussian-beam pointing loss; zero / nonzero-boresight, Hoyt, Rician and Beckmann jitter models; outage and BER under pointing error;
- beam wander and AoA formulas; Rytov variance;
- optimum beam divergence vs jitter; beam-divergence control;
- capture-cone indicators;
- level-crossing / fade-duration statistics;
- ECSS pointing and stability metrics;
- point-ahead error;
- radar track sharpness.

**Already ruled not novel by the user's earlier programme** (`docs/phase4b/raw/BRIEF.md` §4): generic predictive / disturbance-aware tracking, generic information-gain search, belief maps, AI / deep learning, digital twins, exposure-domain active sensing, photometric R inference, three-way focal-plane decomposition.

---

## 4. The two research questions the brief singled out

### 4.1 Π_O = (σ_m² + τ²σ_θ̇² + σ_turb²)/(w_eq/L)²: verdict REPACKAGING (firmer than on 2026-10-01)

**Equivalences** (per-axis σ, 1/e² half-angle convention; S-CHN §d.1–d.3):

| Source | Relation |
|---|---|
| Farid & Hranilovic γ | Π_O = 1/(4γ²) |
| Ansari ξ | Π_O = 1/(4ξ²) |
| Safi 2026 φ | Π_O = 1/(4φ) |
| Toyoshima-lineage β = θ_div²/(8 ln2·σ²) | Π_O = 1/(4β) |
| DLR β | 1/(4β) or 1/(2β), depending on the source's jitter convention |

**The latency term** has three precedents:
- the ESA stability metric at Δt_s = τ;
- radar track sharpness;
- the lasercom point-ahead error, τ·σ_ω̃ with τ the round-trip light time.

τ²σ_θ̇² is only the small-lag limit of the lag structure function D_θ(τ). It is undefined for the PS's white per-frame jitter, where D_θ(τ) = 2σ_J² for τ ≥ one frame.

**Corrections to `docs/PHYSICS_INFORMED_FSOC_RESEARCH.md`** (append-only, from S-CHN §d.4; the earlier document is not edited):
1. **β mapping:** β² = 0.429·Π_O, not Π_O ≈ β². Checked here: 2 − π/2 = 0.4292. So Carrasco-Casado's "β < 0.2 negligible" means Π_O < 0.093 (γ > 1.64; −1.38 dB mean loss; 15.6 % of the time below −3 dB). That is a loose design rule, not a sub-dB guarantee.
2. **Kaushal & Kaddoum Fig. 7** does not define its ratio. It is downgraded to "same family".
3. **Toyoshima 2002** conventions are still unverified. A numerical reproduction supports the per-axis / half-angle reading in magnitude only.
4. **Latency term:** use D_θ(τ_eff), with τ_eff = photon-to-motion latency + ½ exposure.
5. **"Latency-inclusive grouping not found under any name"** is superseded: ECSS, track sharpness and point-ahead are precedents.

**Best surviving extension: C5, a camera coarse-stage operating window.**

> ω_max = min{(θ_c − kσ_floor)/τ_eff, s_tol·fps·IFOV/κ_exp, v_slew}

- **Verdict: NARROWED.** It is a design envelope assembled from known constraints.
- **Closest prior art:** OptiTrack's own `envelope.ts` PS-17 row; star-tracker exposure-vs-rate work (Wei 2014); ECSS metrics; radar revisit control.
- **Killed:** the coarse→fine handoff index (anticipated by Safi φ_rx, Dabiri 2020 and Hechenblaikner σ_n/R_d), the coarse-only closure condition and the handoff dwell criterion.

**Nothing reached SURVIVES RESEARCH, and nothing is called patentable.**

### 4.2 The acquisition slew–observability tradeoff: verdict KNOWN in neighbouring fields (not novel)

**Where it is published:**

| Aspect | Source |
|---|---|
| General form | Mallett & Brennan 1963; Koopman's W(v)·v |
| Same mechanism (camera blur) and objective (coverage × detection), experimental | Lanča 2025 |
| Lasercom, speed-dependent detection radius with expected-time objectives | Zhao 2025; Hechenblaikner et al. 2023 |
| The constraints v ≤ v_act and blur ≤ tolerance | Tankasala 2022 |
| The observability side: SNR-part vs algorithm-part trailing loss | Wei 2014; Yan 2016; Jones 2018 |

**Not found:** a single source combining OptiTrack's geometry gate, M-of-N frame dwell, finite screen and actuator cap. Each element is published, so the combination is an **application**.

**The useful adaptation (S-ACQ §d.7, DERIVED / CALCULATED):**
- **Gate edge:** v_gate(L) = [(L + 2)·f/(η·k) − r_t]/β. Its inverse is the Phase 4A derived tolerance.
- **Photometric cap:** v_SNR(σ) = [w·A₀/(5σ)·f/(η·k) − r_t]/β ≈ 6 °/s at σ = 20 DN.
- **Search speed:** v_search = min(v_act, v_gate, v_SNR).
- **Derived-rule optimality:** under clean or σ ≤ 10 DN noise the derived rule already sits at the optimum (boundary optimum at the actuator limit). At PS-max noise (σ 20 DN, **never tested**) the model predicts an interior optimum near 5.5 °/s.
- **The trace evidence changes the priority:** with the derived tolerance the binding term at 10 °/s is the detection-to-lock handover, not observability. This was reproduced independently: `docs/phase4b/CORRECTIONS_AND_NEW_FINDINGS.md` C2.

---

## 5. What the literature already solves for OptiTrack's measured failures

| Measured failure | Already solved by (prior art) | Status in OptiTrack | Where tested next |
|---|---|---|---|
| Strict gate rejects a smeared beacon | Trailing-loss (algorithm part) theory; blur-constrained planning | Fixed in Phase 4A (derived tolerance), in simulation | Re-validate at 10 °/s without the 24 px cap (C1) |
| ≤ 2 s acquisition from a random start | Shrink the prior region; sub-second acquisition comes from open-loop accuracy (Wang 2026) | Geometry-limited (DERIVED ceiling 45 % / 82 %) | Pull-in / handover (C2); prior-region experiment |
| PS-max video loss and false-lock frames | Innovation-covariance validation region; jitter as measurement noise; IMM for reversals; observe jitter by IMU / registration | ROI from state σ only; CGT reads jitter as manoeuvre (C5) | Offline replay, then fresh GT-1 |
| Curved-occlusion reacquisition | Gate growth; track-segment association; existence-based coast termination | Video path uses a fixed 2.6 s timer (C6) | Coverage-triggered gate widening |
| Miss-tolerance fragility | Count frames; existence probability with P_D | Slack option, opt-in | Already registered (blink protocol) |
| Latency on hardware | Measure first; lead to command time; Smith predictor | τ unmeasured; lead off | T4 → T3 |
| Backlash / whole-degree servo | Backlash inverse; arbitrary-axis pan-tilt model | Static inverse | T5; 3D gimbal (hardware ceiling) |
| Link-level pointing budget | Farid–Hranilovic / Safi φ / ECSS | Not in the PS (no beam) | THEORETICAL only, declared terminal |

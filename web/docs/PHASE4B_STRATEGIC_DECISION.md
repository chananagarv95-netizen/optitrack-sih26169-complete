# Phase 4B — strategic decision

**Date:** 2026-10-02. **Working copy:** `DARKHORSE-TIER1-IMPL/optitrack-web-PHASE4B-20261002`, an APFS clone of the Phase 4A copy.

**Type:** research and documentation only.
- No production code, default parameter, frontend visual, live deployment, CAD or firmware was changed; nothing was flashed; the sealed real recordings were not touched.
- Every number is labelled MEASURED / SIMULATED / DERIVED / CALCULATED / THEORETICAL / SOURCE-REPORTED.

**Documents this decision rests on:**

| Document | Content |
|---|---|
| `docs/PHASE4A_SIH_CLOSURE_REPORT.md` | Consolidated at the start of 4B from existing Phase 4A evidence; no new measurement |
| `docs/PHASE4B_BASELINE_CAPABILITY_MAP.md` | What exists, where, defaults, evidence, limits |
| `docs/PHASE4B_COMPETITOR_CAPABILITY_LEDGER.md` | 52 repos cloned, 35 capability rows; raw: `docs/phase4b/raw/COMPETITOR_RECON.md` |
| `docs/PHASE4B_FEATURE_SHORTLIST.md` | MUST / STRONG / RESEARCH / REJECT |
| `docs/PHASE4B_FSOC_RESEARCH_LEDGER.md` | About 140 references in three strands; 19 decision-carrying DOIs re-verified |
| `docs/PHASE4B_RESEARCH_WHITESPACE_AND_CANDIDATES.md` | Phase 4 whitespace; Phase 5 candidates |
| `docs/PHASE4C_RESEARCH_EXPERIMENT_PLAN.md` | Pre-registration draft |
| `docs/PHASE4B_TARGET_ARCHITECTURE.md` | SIH CORE / DARKHORSE / RESEARCH |
| `docs/phase4b/CORRECTIONS_AND_NEW_FINDINGS.md` | C1–C6, verified directly, append-only |

---

## 1. Which SIH26169 requirements are still weak?

| Requirement | Measured state | Nature of the gap |
|---|---|---|
| R16 acquisition ≤ 2 s from a random start | 14.4 % (5 °/s) / 12.1 % (10 °/s) of runs, SIMULATED. DERIVED ceiling 45 % / 82 %. | Geometry-limited, **and now handover-limited**: 1.03–1.10 s from first detection to lock (C2). The 10 °/s results were obtained with under-rendered smear (C1). |
| R17 error ≤ 10 px under PS-max | 9–19 px RMS (eval-01), 9.6–18.2 px (eval-02), MEASURED on synthetic truth | Jitter floor 16.33 px (DERIVED), plus filter gain under jitter (C5) |
| R18 loss < 5 % under PS-max | 25–71 % | The ROI is sized without measurement noise; jitter is read as manoeuvre; coasted frames are scored as false locks (C4, C5) |
| R19 reacquisition ≤ 1 s | 5/12 and 8/12 videos | The fixed 2.6 s coast timer with a gate that excludes the visible beacon (C6) |
| Motion blur on video, default settings | 3–15 % detection | The unconditional 24 px allowance regressed figure8_psmax |
| R20 / K13 hosted Benchmark Lab | 14.2 FPS at 2000×2000 | Strictly sequential seek → draw → readback → worker |
| PS-17 on real optics | UNVERIFIED | GT-0 needs a human blind review |
| D1 standalone | macOS clean-environment test only | Windows, and a second machine |
| R8b multi-target (optional), K19 deck, D4v video | MISSING | Deliverables |
| Hardware closed loop, latency, pointing | UNVERIFIED / MOCK | A rig session; flashing permission for the 3D gimbal firmware |

## 2. Which competitor capabilities genuinely matter?

Each is matched to a measured weakness, and none is needed for compliance. **0 of 35 rows are MUST INTEGRATE.**

| Capability | Source | Licence | Why it matters |
|---|---|---|---|
| Adaptive acquisition FOV | ANVESHA | none: idea only | The only mechanism found that lifts the DERIVED ≤ 2 s ceiling and cuts pixel smear. Its own ablation (3 seeds, no smear modelled) credits zoom with its ≤ 2 s result. Opt-in, labelled "user-defined FOV". |
| Photometry-conditioned streak acceptance | HORIZON | MIT: idea only | Targets the reason the 24 px video allowance failed |
| Decode decoupled from processing, with per-stage profiling | SAT | MIT | The hosted 14.2 FPS path |
| Two labelled acquisition metrics, cold and in-FOV | SAT | — | Honest reporting. Cold stays the PS-16 number. |
| Several beacons with a designated target | Lakshya (WEB), SAT | — | The optional row |
| Scan-freeze on first candidate, **reframed** as fast pull-in | Aurya | — | Freezing alone would not help, because lock requires centring (C2) |

**Cross-cutting fact:** every competitor reporting ≤ 2 s blind acquisition or a PS-max pass adds information the PS does not provide:
- a truth-derived cue: COSTA, Parallax, kiranaksh, Asteria, Manishkumar4652, prasansha06;
- a truth-rendered extra sensor or "IMU": beacon-sim;
- a wider FOV: ANVESHA;
- a near-boresight spawn: SanskaarUndale21.

SAT and Parallax state plainly that blind ≤ 2 s and PS-max are not met. SAT also independently derived OptiTrack's two bounds (the 16.33 px jitter floor and the cold-search bound), so those are shared engineering facts, not OptiTrack-unique invariants.

## 3. Which competitor capabilities are duplicates?

- CNN / YOLO detector swaps, including blur-augmented CNNs (IRODOV's own card: 0.44 recall on blurred positives);
- local recovery patterns and five-phase loss search;
- truth-CSV MP4 scoring;
- velocity-widened gates;
- slew-coupled renderer blur and soft streak confidence;
- belief-map search (HORIZON's version is validated with truth cues);
- serial servo heads without measurement;
- synthetic-truth evaluators that exclude misses or default missing events (HORIZON);
- step-and-stare search (RESEARCH ONLY: it lowers coverage rate);
- plus everything already listed as duplicate in `docs/PUBLIC_FEATURE_RECONCILIATION.md` §5.

## 4. Which useful capabilities are absent?

Each is prior art, and each is tied to a measured failure:

| Capability | Addresses | Experiment |
|---|---|---|
| Innovation-covariance detection ROI on the video path | R17 / R18 under PS-max (C5) | H1 |
| Bounded jitter as measurement noise, with a manoeuvre mode only for reversals | R17 / R18 under PS-max (C5) | H2 |
| Coverage-triggered gate widening instead of a fixed coast timer | R19 (C6) | E1 |
| Fast (proximate-time-optimal) pull-in after the first confident detection | R16 (C2) | D2 |
| **Physical smear rendering**, plus documentation of the smear model | Evidence integrity (C1) | P1 |
| Cold + in-FOV acquisition reporting | PS-16 interpretation | P2 |
| A pipelined browser video path | R20 hosted | FPS-1 |
| Multi-beacon designation | R8b | O1 |
| NEES and ellipse-coverage tables | Consistency evidence (from REC) | — |
| Opt-in adaptive FOV | R16 ceiling | N1 |
| Windows packaging | D1 | — |
| Every controlled hardware measurement | HIL | K, J2 |

## 5. What does current literature already solve?

The full table is `docs/PHASE4B_FSOC_RESEARCH_LEDGER.md` §5. In short:

| Problem | Already solved by |
|---|---|
| The smear / detectability tradeoff and the optimal scan rate | Mallett & Brennan 1963; Koopman; Lanča 2025; Zhao 2025; Hechenblaikner 2023 |
| Blur-constrained rate-limited coverage | Tankasala 2022 |
| The trailing-loss split | Jones 2018 |
| Sub-second acquisition by shrinking the prior | Wang 2026 |
| Validation regions, IMM, track confirmation, existence-based termination, track-segment association | Bar-Shalom family; Blom; Castella; Musicki; Ristic; Yeom |
| Delay compensation | Corke; Smith-predictor variants |
| Backlash and pan-tilt calibration | Nordin & Gutman; Tao & Kokotovic; Davis & Chen |
| Pointing loss and outage, including stability parameters | Farid & Hranilovic; Ansari; Safi 2026; Giggenbach; Carrasco-Casado |
| Latency-inclusive normalised metrics | ECSS stability metrics; van Keuk & Blackman track sharpness; point-ahead error |

## 6. What should NOT be claimed as novel?

- **Π_O**, in any form (= 1/(4γ²) = 1/(4φ); its latency term is the ESA stability metric), and its correction β² = 0.429·Π_O.
- **The acquisition slew–observability tradeoff** and the derived smear tolerance. They are applications of published scan-rate / trailing-loss results.
- **The envelope bounds** (jitter floor, cold-search ceiling): SAT derived them independently.
- **CGT's components:** Kalman, NIS gating, covariance-matching R̂, Q scaling, estimate-based lock, posterior retention. CGT is a defensible *engineering combination with paired evidence*, not an invention.
- **Lawnmower / spiral / belief search; TBD; M-of-N / SPRT; lead / Smith predictor; IMM; backlash inverse; hand-eye calibration.**
- **Coarse→fine handoff indices, coarse-only closure conditions, dwell criteria, adaptive FOV, beam-divergence adaptation, AI / YOLO detection** (including in a camera-servo FSO loop, S. Li 2025).
- **Search depth:** no patent database was searched in Phase 4B. "Not found" in the literature sweep is not evidence of novelty, and nothing here is called patentable.

## 7. What is the strongest research direction remaining?

**R1, a validated camera coarse-loop acquisition model:** P_acq(T; v, z, σ, h) on a finite screen, with:
- smear-limited gate acceptance;
- the photometric (trailing-loss) cap;
- the actuator cap;
- FOV scale;
- the measured detection-to-lock handover.

| Axis | Verdict |
|---|---|
| Scientific | NARROWED: an application of published results |
| Engineering | Useful: it explains the ceiling, the handover and a noise-dependent speed cap for this system class |
| Patent | Not pursued |

**Value:** falsifiable, pre-registered quantitative predictions, tested on a smear-correct simulator and then on the rig:
- an interior speed optimum ≈ 5.5 ± 1.5 °/s at σ 20 DN (A1);
- model rank-correctness across held-out cells (A2);
- the pull-in bound of ≤ 31.8 % at 10 °/s (D2);
- whether adaptive FOV can beat the ceiling (N1).

Its companion is the DERIVED PS-max false-lock floor f_FL ≥ (1 − P_D)·(1 − π r_L²/(4J²)), an honest envelope row (S-TRK §e).

**No inventive mechanism survived** four strands, about 140 references and 35 competitor rows.

## 8. What can be implemented immediately?

Software-only, in Phase 4C, each behind a named option and a pre-registered protocol (not in Phase 4B):

| Step | Items |
|---|---|
| Precondition | P1 smear-correct renderer (with the bit-identity check below 24 px) |
| Re-analyses of existing logs | P2 two-metric reporting; G1 miss split |
| Tracking (offline replay on eval-02, then fresh eval-03) | H1, H2 |
| Reacquisition | E1, then E2 |
| Acquisition (simulation campaigns) | D2, B1, D1, A1, A2, C1 |
| Coarse-to-fine | N1 stage 1 (CALCULATED) |
| Video blur | B2 |
| Throughput | FPS-1 |
| Optional row | O1 |
| Simulation latency | J1, F1 |

## 9. What requires physical hardware?

- Photon→host and photon→motion latency (T4 → T3; J2). This gates any lead on the rig.
- Serial fault (T1), and web gimbal on real servos (T2 has only a mock pass).
- Closed-loop pointing (T3), pointing error with backlash and camera-to-gimbal calibration (T5; K3).
- Rig smear verification by reading the phone exposure during a pan.
- Phone-gyro feed-forward.
- GT-2 screen beacon and GT-3 rig truth.
- The 3D-printed gimbal validation (T6; K5). Its centidegree firmware needs **explicit flashing permission**.
- Servo identity first (MG996R vs the recorded MG995 on tilt).

## 10. What remains purely theoretical?

- The link-level pointing budget (γ / φ with bias, actuator and lag structure-function terms). It needs a declared terminal: beam, range, aperture and jitter semantics.
- Beam-divergence adaptation, and outage under pointing error.
- The coarse→fine handoff index and the coarse-only closure condition.
- The camera coarse-stage operating window, until τ is measured.
- The PS 10 px threshold read as a 1.09 mrad capture half-angle. This is arithmetic, not a link claim.

None of these may feed a PS-16..20 row.

## 11. Which experiments decide between the candidates?

| Decision | Experiment | Outcome that decides |
|---|---|---|
| Is PS-max fixable, or at its physical floor? | **H1 → H2** (offline on eval-02, confirm on fresh eval-03) | Loss and false-lock frames fall (CI), or both are rejected and the floor statement stands |
| Can ≤ 2 s acquisition rise toward its bound? | **P1 + B1 + D2** | Median handover < 0.7 s and P(≤ 2 s) up (CI); B1 confirms or rejects the gate-edge explanation at physical smear |
| Is the research model predictive? | **A1, A2** | Interior optimum at σ 20 DN in [4, 7] °/s; Spearman ρ ≥ 0.8 on held-out cells |
| Is coarse-to-fine worth simulating? | **N1 stage 1** | A ceiling > 60 % at 5 °/s with P_d ≥ 0.9 at σ 10 DN, or abandon |
| Are TBD, in-gate rescue and matched filters worth anything here? | **G1** | SNR-limited misses ≥ 20 %, or close all three |
| Which reacquisition route? | **E1**, then **E2** under the unchanged rule 2 | A third rule-2 failure kills full-frame coast search |
| Is the hosted page fixable? | **FPS-1** | ≥ 20 FPS at 2000×2000 with frame-exact checks intact |

## 12. Exact implementation order for Phase 4C

| # | Step | Gate |
|---|---|---|
| 1 | **Decisions first** (user): (a) the default tracker policy (C3); (b) whether adaptive FOV counts as "user-defined FOV" | — |
| 2 | **P1 smear-correct renderer** + the smear-model documentation | Bit-identity below 24 px |
| 3 | **P2** two-metric acquisition reporting and **G1** miss split | Existing logs only |
| 4 | **H1** innovation-covariance ROI | Offline replay → pre-register → fresh eval-03 |
| 5 | **H2** jitter-as-R + manoeuvre mode | On top of H1, same protocol |
| 6 | **E1** coverage-triggered gate widening, then **E2** (rule 2 unchanged, fresh eval-03) | — |
| 7 | **D2** fast pull-in, with **B1** and **D1** on the P1 renderer | Confirm seeds 100050+ / 101000+ |
| 8 | **A1, A2** acquisition-model predictions; **C1** exposure / fps generalisation | — |
| 9 | **N1 stage 1** (CALCULATED), and stage 2 only if it passes | — |
| 10 | **B2** photometry-conditioned video smear | Fresh eval-03 blur / stress set |
| 11 | **FPS-1** Benchmark Lab pipeline | Alone, idle machine |
| 12 | **O1** multi-beacon designation (optional row) | Off by default |
| 13 | **J1, F1** latency in simulation | — |
| 14 | **Hardware track**, in parallel as soon as a rig session is available: K1 → K2 → J2 (T4 → T3) → K3 → K4 → K5 | Flashing only with permission |
| 15 | **I1** link-level budget, last and THEORETICAL | Needs J2 / K4 terms |

**Promotion rule throughout:** confirm-set CI excluding 0 on the primary metric, every guard intact, no envelope contradiction, and the same direction on fresh GT-1 where a video tier exists. Otherwise EXPERIMENTAL, or an append-only KILLED record.

---

## PHASE 4B DECISION BOARD

```
CURRENT BASELINE
  SIH core implemented; CGT Dark-Horse layer opt-in; GT-1 independent truth; 140/140 load runs ≥ 20 FPS;
  derived smear in the GUI; lawnmower only reachable with CGT (default policy = baseline)
        ↓
SIH GAPS
  R16 ≤ 2 s acquisition 14 % / 12 %  (ceiling 45 / 82 %; handover-limited at 1.03–1.10 s)
  R17 / R18 / R19 under PS-max video  (ROI ignores R; jitter read as manoeuvre; coast timer)
  Video blur 3–15 %; hosted 14.2 FPS; PS-17 on real optics UNVERIFIED; hardware UNVERIFIED
  Evidence fix: the 24 px smear cap invalidates 10 °/s claims until re-run
        ↓
COMPETITOR GAPS
  0 MUST INTEGRATE.  Worth testing (ideas only): adaptive FOV · photometry-conditioned streaks ·
  pipelined decode · two acquisition metrics · multi-beacon.  Every "≤ 2 s / PS-max pass" elsewhere
  uses truth cues, truth-rendered sensors, wider FOV or a near-boresight spawn.
        ↓
RESEARCH GAPS
  Π_O = repackaging (γ, φ, β; ECSS for the latency term).  Slew–observability = known (Mallett & Brennan;
  Lanča; Zhao).  No inventive mechanism survives.  Strongest direction: a validated acquisition model with
  pre-registered predictions (an application, honestly framed).
        ↓
TOP 3 EXPERIMENTS
  1. H1 + H2  — PS-max: innovation-covariance ROI + jitter as measurement noise (fixable or floor?)
  2. P1 + B1 + D2 — physical smear + fast pull-in (≤ 2 s toward the 31.8 % bound?)
  3. A1 / A2  — acquisition-model predictions (interior optimum at σ 20 DN; ρ ≥ 0.8)
        ↓
PHASE 4C IMPLEMENTATION ORDER
  decisions (default tracker, FOV reading) → P1 → P2 + G1 → H1 → H2 → E1 → E2 → D2 + B1 + D1
  → A1 / A2 / C1 → N1 → B2 → FPS-1 → O1 → J1 / F1 → [hardware K1 → K2 → J2 → K3 → K4 → K5] → I1
```

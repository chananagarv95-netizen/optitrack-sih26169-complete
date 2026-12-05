# Phase 4B — target architecture (three layers)

**Date:** 2026-10-02. **Type:** design proposal only. Nothing here is implemented by Phase 4B, and no default changes.

**Objective:** a complete SIH26169 system, plus a technically defensible differentiated layer, plus a meaningful research extension. The aim is not feature count: every block below traces to a PS requirement, a measured weakness or a registered research question.

**Inputs:**
- `docs/PHASE4B_BASELINE_CAPABILITY_MAP.md` (what exists);
- `docs/PHASE4B_FEATURE_SHORTLIST.md` (competitor ideas);
- `docs/PHASE4B_FSOC_RESEARCH_LEDGER.md` (literature);
- `docs/PHASE4C_RESEARCH_EXPERIMENT_PLAN.md` (how research items earn promotion).

---

## 1. The three layers and their contracts

| Layer | Contract | Default? | How something enters it |
|---|---|---|---|
| **SIH CORE** | Every PS function, deterministic, self-sufficient. Works with `tracker_policy: 'baseline'` and no Dark-Horse code. Reports every PS metric honestly, with NOT VERIFIED when truth is absent. | Yes | Already there, or promoted from DARKHORSE by a decision (for example, the default-tracker decision). |
| **DARKHORSE** | OptiTrack's differentiated, evidence-backed layer: CGT and the machinery that proves it (paired campaigns, GT-1, the envelope). It changes *decisions* (gate, lock, search), never the physics or the truth. | Opt-in (`tracker_policy: 'cgt'`) | A pre-registered paired campaign with a CI that excludes zero and no guard regression. |
| **RESEARCH** | Hypotheses under test. Lives behind named experimental options, is evaluated only by pre-registered experiments (Phase 4C), and never changes a CORE or DARKHORSE default. | Never | A Phase 4C protocol. Leaves either by promotion (rule met) or by an append-only KILLED record. |

**Boundary rules** (these already hold in the code; the proposal keeps them):
1. **Truth boundary.** Detection, estimation and control see only pixels and the encoder. Truth is used by the renderer and by the post-run scorer only (`src/sim/engine.ts`; `ReferenceBundleSchema`; GT-1 `score.mjs` imports nothing from `src/`).
2. **Arm boundary.** A paired campaign arm may change only `tracker_policy`, `cgt.*` and `detector_smear_tolerance_px` (`src/backend/darkhorse.ts` L33, `ARM_SETTINGS`). Everything else is *physics* and is fingerprinted. So:
   - a RESEARCH item that changes a decision becomes an arm (new `cgt.*` or arm-option key);
   - a RESEARCH item that changes the physical setup (slew rate, frame rate, exposure, FOV) becomes a cell factor, never an arm.
3. **Promotion is one-way and evidence-gated.** RESEARCH → DARKHORSE → CORE. Each step needs its own registered rule. Nothing is promoted because a competitor has it.
4. **No silent default drift.** The API defaults (`src/backend/schema.ts`) and the GUI PS form defaults (`src/lib/fsoc-scout/scenario-form.ts`) are changed only by a recorded decision. Their current split is the open "default tracker" decision: the API uses spiral and baseline; the GUI uses derived smear, with lawnmower when CGT is selected.

---

## 2. Placement of every subsystem

| Subsystem | SIH CORE | DARKHORSE | RESEARCH |
|---|---|---|---|
| **Detection** | Pixel-only detector, k·σ threshold, connected components, PSF/shape tests, intensity-weighted centroid (`detector.ts`); impulse median (`median.ts`); smear-aware geometry gate with the slew-derived tolerance in simulation (`derivedSmearPx`) | — | Image-motion-scaled smear allowance on video (replacing the fixed 24 px option); multi-frame / TBD-style evidence for faint or blurred beacons; learned verifier (SHADOW only, until GT-0 labels exist) |
| **Tracking** | Per-axis CV Kalman, per-axis NIS gate, state machine with dwells (`estimator.ts`, `stateMachine.ts`) | Estimate-based lock in seconds (`lockSigmaK`, dwells in s) | **Innovation-covariance detection ROI on video** [H1]; **bounded jitter as measurement noise with a manoeuvre mode only for reversals** [H2]. Both are textbook. They address the measured PS-max cause: an ROI from state σ only, and jitter read as manoeuvre (C4, C5). |
| **CGT** | — | Physical-plausibility identity gate; joint 2-DOF NIS; manoeuvre handling; consistency monitor (`estimator.ts`, `CGT` config) | — |
| **NIS / consistency** | Per-axis NIS gate | Joint NIS logged before the decision; windowed NIS band; whiteness. **Add** NEES and ellipse-coverage tables as evidence (uses existing truth, no new behaviour). | — |
| **Adaptive R / Q** | — | Whiteness-gated R̂, bounded upward Q scaling | — |
| **Prediction** | Kalman prediction for gating and coasting | Posterior retention through loss (DEGRADED coast ≤ 2.6 s) | Latency-aware lead (`lead_fraction`), only after photon→motion τ is measured [F1, J2]; CA / CT coast only if [E1] fails (a CT model was shown not to help the figure-8 case) |
| **Search** | Spiral; lawnmower on the GUI PS form (the default-tracker decision decides whether it needs CGT); feasibility statement | Analytic envelope: coverage bound, first-hit bound, jitter floor (`envelope.ts`); warm/cold supervisor (`searchSupervisor.ts`) | **Fast pull-in after the first confident detection** (the measured handover bottleneck, C2) [D2]; slew-rate selection from the slew–observability model [A1, A2]; coarse-to-fine / wide-acquisition mode, opt-in and labelled "user-defined FOV" [N1] |
| **Reacquisition** | Coast + cold search | Warm search around the retained posterior | **Coverage-triggered gate widening** instead of the fixed 2.6 s coast timer on the video path [E1]; **gated full-frame re-entry** re-tested under the unchanged rule 2 after H [E2]; M-of-N / SPRT only if real-video wrong-object re-entries exist [E3] |
| **Disturbances** | PS generators: noise stages, jitter, platform, vibration, turbulence (OU AoA + scintillation + PSF), atmosphere, occlusion, glint (`disturbances.ts`, `pixels.ts`). **Physical exposure smear without the undocumented 24 px cap** [P1] (a fidelity correction, C1). | Disturbance contract with units for every parameter (`disturbance-contract.ts`) | None needed for the coarse loop at demo ranges (`PHYSICS_INFORMED_FSOC_RESEARCH.md` §10.6). Add only if a Phase 4C experiment needs it (e.g. a smear sweep cell). |
| **Benchmark** | Benchmark-2 MP4 / PTZ-bypass path with explicit tracker selection and native raster (`ps-benchmark.ts`); Benchmark Lab; PS compliance card; PS-16 reported cold (primary) **and** from first visibility (secondary, labelled) [P2] | Pre-registered paired campaigns, recompute-and-verify, replay; pre-registered decision rules in `aggregate.mjs` | Pipelined browser video path (throughput research, not tracking research) |
| **Ground truth** | Reference scoring in the product (`reference-scoring.ts`), evaluation only | GT-1 independent renderer and scorer (`benchmarks/gt-ps-v1/`) | GT-0 one-shot scoring of the sealed set after a human review; GT-2 screen beacon; GT-3 rig truth |
| **HIL** | — (the PS is software) | Phone → tracker → ESP32 → servos; calibration; T1–T5 scripts (`hardware-tests/`) | Closed-loop latency, pointing-error and 3D-gimbal validation (T3–T6) feeding the measured τ, σ_act and lag into the envelope |
| **Physics model** | PS geometry (FOV, px/°, slew and acceleration limits) | Envelope rows PS-16..20 (jitter floor, lag budget, coverage) | **Slew–observability acquisition model** (smear-limited detection vs coverage rate); a smear term for the envelope |
| **Optical model** | — (the PS has no transmit beam) | — | Link-level pointing budget of Farid–Hranilovic type (γ, with bias, actuator and bandwidth terms), only against a *declared* terminal design. THEORETICAL, never a PS row. |
| **Performance reporting** | Run metrics, PS fields, JSON / CSV / NDJSON / Markdown, performance log (`metrics.ts`, `server.ts`) | Evidence workspace, verify results, campaign summaries | Research results are append-only records (`docs/phase4c/…`) and never feed the PS card |

---

## 3. Data flow (unchanged by the proposal)

```
scene + disturbances ──► pixels ──► DETECT ──► GATE (CORE NIS │ CGT plausibility + joint NIS)
                                                 │
                                    ESTIMATE (CV Kalman; CGT adaptive R/Q)
                                                 │
                     LOCK / COAST / LOSS state machine (CORE dwells │ CGT estimate-based lock)
                                                 │
            SEARCH / REACQUIRE (CORE spiral, lawnmower │ CGT warm posterior │ RESEARCH re-entry gate)
                                                 │
                         CONTROL (PID + FF, rate / accel limits) ──► actuator ──► camera pose
                                                 │
   post-run only:  SCORER (truth) ──► report / PS card / campaign verify / GT-1 aggregate rules
```

**RESEARCH hooks:**

| Item | Hook |
|---|---|
| Smear allowance | A detector-option input |
| TBD front-end | A detector stage before the same gates |
| Re-entry gate | The state machine's DEGRADED → TRACKING edge |
| Lead | The control set-point |
| Slew selection | A search-planner parameter, as a cell factor |
| Link budget | An envelope row |

None of them bypasses the CGT gates or reads truth.

---

## 4. What the architecture deliberately excludes

Each exclusion has its reason:
- **A second detector** (CNN / YOLO): the measured bottleneck is gating and smear, not detection on clean frames (reconciliation §5).
- **IMM, UKF or filter menus:** prior art; no failed manoeuvre stratum requires them. The curved-occlusion case is handled as a RESEARCH reacquisition item and tested against simpler remedies first.
- **ADRC / disturbance cancellation:** it would cancel disturbances OptiTrack itself injects, and two vibration modes lie above the 15 Hz Nyquist limit.
- **Further 3D scenes or digital twins:** they change no PS metric.
- **Composite "link readiness" scores** without a derivation.
- **Link-budget or beam-divergence control in the PS path:** there is no beam in the PS. Such items stay THEORETICAL in RESEARCH.

# Phase 4C — work-item map (every Phase 4B ID expanded)

**Date:** 2026-10-02.

**Sources:**
- `docs/PHASE4B_STRATEGIC_DECISION.md` §12 (the implementation order);
- `docs/PHASE4C_RESEARCH_EXPERIMENT_PLAN.md` (definitions);
- `docs/phase4b/CORRECTIONS_AND_NEW_FINDINGS.md` (findings).

Nothing below adds meaning: each entry restates the Phase 4B definition and the file it names.

**Naming collision resolved.** Phase 4B used "C1" twice:
- **COR-C1 … COR-C6** are the six *findings* in `docs/phase4b/CORRECTIONS_AND_NEW_FINDINGS.md`;
- **EXP-C1** is the exposure / frame-rate *experiment*.

All other experiment IDs are unique.

**Brief path note.** The Phase 4C brief cites `docs/PHASE4B_CORRECTIONS_AND_NEW_FINDINGS.md`. The file Phase 4B wrote is `docs/phase4b/CORRECTIONS_AND_NEW_FINDINGS.md`. A copy is placed at the cited path (with a header naming the canonical file), so both resolve.

**Phase mapping to the 4C brief:**

| 4C brief phase | Phase 4B IDs |
|---|---|
| Phase 2 (SIH core gaps) | P1, MP4-PTS, FPS-1, P2, B2, E1, DIST-4C, PKG, DOCS |
| Phase 3 (acquisition model) | R1 model; uses B1, A1, A2, EXP-C1 |
| Phase 4 / Experiment A | H1, H2 (with G1) |
| Phase 5 / Experiment B | D2 |
| Phase 6 / Experiment C | A1, A2 |
| Phase 7 (search) | D1 + uncertainty-aware search |
| Phase 8 (HIL prep) | K1–K5, J2, H0–H6 |
| Phase 9 (multi-beacon) | O1 |

---

## 1. Decisions (not code)

| ID | Exact name | Purpose | File / module | Dependency | Expected evidence |
|---|---|---|---|---|---|
| DEC-1 | Default tracker policy | Decide whether the GUI / API default stays `baseline` (today) or becomes `cgt`. COR-C3: the promoted lawnmower is reached only with CGT. | `src/lib/fsoc-scout/scenario-form.ts` L59, L143–145; `src/backend/worker.ts` L134 | The user | A recorded decision. **Not taken in Phase 4C:** no answer was given, so the defaults stay unchanged. |
| DEC-2 | Reading of "FOV user-defined" | Whether a run-time FOV change counts as PS-compliant | PS `official.txt` L38 | The user | A recorded decision. **Not taken:** N1 stage 2 is therefore not run. |

## 2. Preconditions and Phase 2 (SIH core) items

| ID | Exact name | Technical purpose | File / module | Dependency | Expected evidence |
|---|---|---|---|---|---|
| **P1** | Smear-correct renderer | Remove the undocumented 24 px cap on rendered exposure smear (COR-C1) and document the smear model | `src/sim/engine.ts` L311–318; `src/backend/disturbance-contract.ts` L47 | — | (a) Unit check: streak length = η × per-frame image motion within 1 px at 5 / 10 / 15 °/s. (b) Bit-identity of every config whose smear never exceeded 24 px. (c) List of configs that change. |
| **η param** (part of EXP-C1) | Exposure-fraction parameter | Make the 0.6 exposure fraction a declared physics parameter (default 0.6 = unchanged) | `src/sim/engine.ts`; `src/backend/schema.ts`; `derivedSmearPx` in `scenario-form.ts` | P1 | Bit-identity at η = 0.6 |
| **MP4-PTS** | Exact rational decoder timestamps | Replace ffprobe's 6-decimal `best_effort_timestamp_time` text with integer `best_effort_timestamp` × stream `time_base`, so CFR intervals are exact. Phase 4A blink finding: 33.333 / 33.334 ms alternation broke the 2-frame miss tolerance on CFR video. | `src/lib/fsoc-scout/video-decoder.ts` L56, L83–84 | — | Pre / post on blink-01 CFR (2-frame drops) and an eval-02 subset; regression suites |
| **FPS-1** | Hosted Benchmark Lab throughput | Stage profile, then overlap frame i+1's seek / draw with frame i's worker processing (and similar). Frame-exactness kept. | `src/components/benchmark/BenchmarkRunner.tsx` L185–205 | — | Production-build FPS at 2000×2000 on an idle machine (Phase 4A: 14.2); same input digest; library re-verify |
| **P2** | Two labelled acquisition metrics | Report `acquisition_cold_s` (PS-16, primary) and `acquisition_from_first_visible_s` (secondary) | Analysis script over campaign logs; GT-1 scorer secondary field | — | Both numbers for the Phase 4A A/B logs and every Phase 4C acquisition campaign |
| **B2** | Photometry-conditioned streak acceptance (video) | Grant the smear allowance only when peak SNR ≥ 6 and integrated flux ≥ 0.6 × the nominal flux from the last 30 accepted detections (thresholds pre-registered in Phase 4B) | `src/sim/detector.ts` (smear branch); `src/lib/fsoc-scout/video-tracker.ts`; `src/lib/benchmark/ps-benchmark.ts` arm option | P1 not needed (video) | Fresh eval-03 blur / stress + main set; rule-3 guards |
| **E1** | Coverage-triggered gate widening (video) | Widen the ROI to the full frame when the coast σ gate exceeds the clamped ROI, instead of waiting for the 2.6 s timer (COR-C6) | `video-tracker.ts` L79–91, L134 | — | Dev: eval-02 figure-8 / circular. Confirm: eval-03. Metric: ≤ 1 s reacquisition share; rule-2 guards. |
| **DIST-4C** | Disturbance-campaign completeness | Re-run the 680-run Phase 4A campaign on the P1 renderer (pre / post), and add the missing atmosphere family (clear / haze / fog / rain / low light) | `configs/phase4a-disturbance.json` → new 4C grid | P1 | Recompute-and-verify; pre / post table |
| **PKG** | Standalone package verification | Rebuild the portable package after all code changes and re-run the clean-environment test | `packaging/build-portable.mjs`; `scripts/phase4a/portable-test.sh` | All code changes | `portable-test.json` |
| **DOCS** | Documentation | Update the technical report, status, manual and performance log from measured results only | `docs/*` | All | — |

## 3. Experiments

| ID | Exact name | Technical purpose | File / module | Dependency | Expected evidence |
|---|---|---|---|---|---|
| **G1** | PS-max miss split | Classify each visible-frame PS-max miss: truth outside the ROI (gate-limited) / inside and below threshold (SNR-limited) / rejected by a gate | Analysis over GT-1 records + truth | — | Shares (a), (b), (c); decides whether G2 / rescue / matched filters are worth anything |
| **H1** | Innovation-covariance detection ROI | ROI from √(P⁻ + R) with R ≥ J²/3 (J = declared jitter bound) | `video-tracker.ts` L86; `ps-benchmark.ts` | G1 (informative) | Dev on eval-02 PS-max; confirm on eval-03 PS-max (3100–3103) + extension (3300–3307) |
| **H2** | Bounded jitter as measurement noise | Floor R at J²/3 inside the CGT update, so jitter stops being read as manoeuvre. The IMM arm of the plan is listed separately as **H2-IMM**. | `src/sim/estimator.ts` `updateCgt` L262–341 | H1 | As H1; coast-miss share; false-lock frames |
| **E2** | Gated full-frame re-entry | Full-frame coast search under the **unchanged** rule 2, with H1 + H2 | `coastSearch: 'full_frame'` + H options | H1, H2 | eval-03 rule-2 verdict |
| **E3** | Wrong-object re-entry on real video | Count wrong-object acceptances | — | **Blocked:** needs GT-0 human labels | — |
| **B1** | Smear tolerance × slew sweep | Tolerance {0, 22, 24, 30, 38, 46} px × slew {5, 7.5, 10} °/s on the P1 renderer | Campaign grid | P1 | Gate-edge prediction verdict; derived-rule optimality |
| **D1** | Pattern comparison on the P1 renderer | spiral / spiral_cs / lawnmower at 5 and 10 °/s | Campaign grid (`cgt.cold_search`) | P1 | Whether the Phase 4A lawnmower promotion survives physical smear |
| **D2** | Fast pull-in after first confident detection | A proximate-time-optimal centring move vs the current PID pull-in; the lock definition unchanged | `src/sim/controller.ts` / `searchSupervisor.ts` (new `cgt.*` option) | P1 | Median acceptance → lock; P(lock ≤ 2 s); guards |
| **A1** | Slew–observability prediction at PS-max noise | Commanded search speed {4, 5.5, 7, 8.5, 10} °/s at σ 20 DN with a 10 °/s actuator. Prediction: optimum 5.5 ± 1.5 °/s. | Campaign grid; a search-speed `cgt.*` option | P1 | RMST-optimal speed; verdict |
| **A2** | Model validation across held-out cells | 9 cells (slew {5, 7.5, 10} × σ {0, 10, 20}); predicted vs measured P(lock ≤ 2 s) | Campaign grid + R1 model | P1, R1 | Spearman ρ ≥ 0.8; upper-bound check |
| **EXP-C1** | Exposure / frame-rate generalisation | η {0.3, 0.6, 0.9} × fps {30, 60} × slew {5, 10}; derived rule generalised with η | Campaign grid; η param | P1, η param | Visible-frame acceptance ≥ 99 % in every cell |
| **N1** | Adaptive acquisition FOV | Stage 1: CALCULATED envelope. Stage 2: campaign (needs DEC-2). | R1 model | DEC-2 for stage 2 | Stage-1 verdict only |
| **R1** | Camera coarse-loop acquisition model | P_acq(T; v, z, σ, h): gate edge, photometric edge, actuator cap, finite screen, handover | New experimental module `research/acquisition-model/` (not in `src/`) | B1, A1, A2, EXP-C1 data | `docs/PHASE4C_ACQUISITION_MODEL_RESULTS.md` |
| **O1** | Multi-beacon designation | N beacons, operator-designated target, association, wrong-beacon guard; off by default | `src/sim/{target,engine,imageSynth,metrics}.ts`, `src/backend/schema.ts` | — | Designation retention ≥ 95 %, ≤ 1 false switch per run; single-target bit-identity |
| **F1** | Lead to command time (simulation) | τ sweep × lead {0, 0.5τ, τ, 1.5τ} | Simulation; actuator lag | — | RMSE reduction and stability |
| **J1** | Lag-budget validation (simulation) | lagS sweep vs the envelope PS-17 lag term | Campaign + `envelope.ts` | — | Prediction error ≤ 20 % |
| **J2** | Photon→host / photon→motion latency (rig) | T4, then T3 | `hardware-tests/t4_*`, `t3_*` | Rig session | **Blocked** (hardware) |
| **K1–K5** | HIL tests: T1 serial fault, T2 web gimbal, T5 pointing + backlash + calibration, T3 closed loop, T6 3D gimbal | — | `hardware-tests/` | Rig; flashing permission for K5 | **Prepared only** (Phase 8: H0–H6 checklists) |
| **I1** | Link-level pointing budget | THEORETICAL row vs declared terminals | Docs | J2, K4 | Deferred |

## 4. Phase 8 HIL IDs (brief) mapped to the existing scripts

| Brief ID | Name | Existing script / gap |
|---|---|---|
| H0 | Servo identity and power | `hardware-tests/README.md` H0 section (MG996R vs MG995 on tilt); a power / current checklist is to be added |
| H1-HIL | Serial-fault safety | `hardware-tests/t1_serial_fault.py` (C1–C4) |
| H2-HIL | Real web → ESP32 control | `hardware-tests/t2_web_gimbal.py` (W0–W4; mock pass only) |
| H3-HIL | Phone → host latency | `hardware-tests/t4_photon_host_latency.py` |
| H4-HIL | Closed-loop pointing | `hardware-tests/t3_closed_loop.py` + `t5_pointing_error.py` |
| H5-HIL | 3D gimbal calibration | Gap: a checklist / script is to be added (Codex protocol; no flashing) |
| H6-HIL | Real beacon ground truth | `hardware-tests/screen_beacon.html` + `hwlib.py` (ArUco homography, GT-2); checklist to be added |

The HIL IDs carry a "-HIL" suffix here so they cannot be confused with experiments H1 / H2.

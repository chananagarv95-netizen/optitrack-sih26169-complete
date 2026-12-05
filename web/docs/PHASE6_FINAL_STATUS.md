# Phase 6 — final status (final integration + hardware validation + research synthesis)

**Date:** 2026-10-04.

**Trees:**

| Tree | Role |
|---|---|
| `optitrack-web-PHASE6-20261004` | Working copy (APFS clone of Phase 5; nothing committed) |
| `optitrack-web-PHASE5-20261004` | **Frozen baseline:** `docs/PHASE6_BASELINE.md`, manifest 3,980 files, re-checked at the end: 0 changed |
| `optitrack-web-PHASE5-RUN` | Engine of the Phase 5 campaign |
| `optitrack-web-PHASE4D-MB` | Multi-beacon, unchanged |

**Labels:**

| Label | Meaning |
|---|---|
| MEASURED | This Mac / the rig software's logs |
| SIMULATED | The simulation engine |
| DERIVED | Closed form |

**Pre-registration:** `docs/phase6/PREREGISTRATION_6.md` entry 6-1. It was written before any run; the pipeline appended the predictions' SHA-256 before the first run.

**Phase 6 documents:**
- `docs/PHASE6_BASELINE.md`
- `docs/SIH26169_FINAL_REQUIREMENTS_STATUS.md` (re-audit)
- `docs/PHASE6_HIL.md`
- `docs/PHASE6_HARDWARE_MODEL_CALIBRATION.md`
- `docs/PHASE6_MODEL_VALIDATION.md`
- `docs/PHASE6_FAST_CENTERING.md`
- `docs/phase6/multibeacon/MB_PHASE6.md`
- `docs/FINAL_COMPETITOR_FEATURE_ACCOUNTING.md`
- `docs/FINAL_FSOC_RESEARCH_SYNTHESIS.md`
- `docs/FINAL_EVIDENCE_INDEX.md`

**Rules respected:**
- No live deployment was touched.
- No sealed data was accessed.
- No frontend visual, CAD or firmware change; nothing was flashed.
- **No production default changed in Phase 6.**
- No measurement invented.
- No failed experiment hidden: the model's held-out failure is reported in full (E).
- No source code changed in Phase 6; only scripts and documents were added.

---

## A. SIH compliance

**Re-audit** (77 rows, PS wording verbatim; `docs/SIH26169_FINAL_REQUIREMENTS_STATUS.md`).

| Status | Count | Change from Phase 5 |
|---|---|---|
| IMPLEMENTED | 51 | — |
| PARTIAL | 20 | — |
| SIMULATED | 2 | — |
| EXPERIMENTAL | 2 | — |
| UNVERIFIED | 1 | — |
| MISSING | 1 | — |

Rows touched by Phase 6 are marked **(6)**.

| Requirement | Phase 6 evidence | Result |
|---|---|---|
| Camera rate ≥ 30 Hz (R5), update ≥ 20 Hz (R15) | Re-measured on the baseline code, 60 s real time, two cases | **PASS** (simulation): 1,800 / 1,800 frames; p99 period 34.15–34.19 ms |
| Processing ≥ 20 FPS (R20) | Re-measured under 7-shard load | **PASS** (simulation): 0 / 80 runs below 20 FPS (22.4–52.1). Hosted video page PASS (FPS-1). The rig loop was below 20 in 3 / 11 sessions (hardware context; not the PS path). |
| Acquisition ≤ 2 s (R16) | Phase 5 + Phase 6 held-out | **FAIL from a random start**: DARKHORSE path 10–34 % of runs per condition; coverage-limited runs never lock within 2 s (0 / 1,260 held out). **PASS** with the target in view (video) and within 2 s of first visibility (91–99 %). |
| Tracking error ≤ 10 px (R17) | Carried + rig context | **PASS** on synthetic-truth video and in simulation while locked. **FAIL** under PS-max jitter / vibration / platform. Real optics UNVERIFIED. Rig: no truth-verified error. |
| Target loss < 5 % (R18) | Carried | **PASS** 4–6 / 12 clean / noise videos. **FAIL** under PS-max. |
| Reacquisition ≤ 1 s (R19) | Carried | **PASS** 5–8 / 12 videos. **FAIL** on curved occlusions. |
| Disturbances (R21–R25, G7) | Carried (PS check 18 / 18 on the baseline code) | Implemented. PARTIAL: R22, R24, R25, G7a. |
| Moving targets (R12a, G2, R8b) | Carried; MB re-run | Four motions IMPLEMENTED; one target IMPLEMENTED; multiple targets EXPERIMENTAL (FAIL by one cell) |
| Real-time statistics (G8) | Carried | IMPLEMENTED |
| Standalone application (D1) | Not rebuilt: ≈ 2.3 GB free disk | PARTIAL (macOS portable package; predates Phase 5) |
| Report (D3) / manual (D4) | Section and length check | IMPLEMENTED, but both need updates (I) |
| Video (D4v) | Demo sessions recorded on the rig; no edited deliverable | **MISSING** |

## B. DARKHORSE capabilities (in production paths)

| Capability | Where | Evidence |
|---|---|---|
| CGT tracker: NIS / plausibility gates, adaptive R, bounded Q, lock on estimate + σ | Selectable on the PS form | DIST: jitter lock 79–97 % vs 0–24 % |
| Derived smear tolerance L | PS-form default | Gate edge 370 / 378, 105 / 105 |
| Lawnmower cold search | PS-form default | Kept over spiral and greedy (Phase 5) |
| **Fast centring:** 9-frame confirmed detection (candidate hold) → PTOS pull-in → lock | **PS form + CGT** | Phase 5: +8.5 pp P(≤ 2 s) [4.0, 13.7], −0.73 s, 0 added false locks. **Phase 6 held-out: +4.6 pp [2.2, 7.4], −0.52 s, 0.000 added false or wrong locks.** Record: `docs/PHASE6_FAST_CENTERING.md` (why 9, detection condition, centring law, lock transition, protection, failure conditions). Not retuned. |
| Observability decision support (OBSERVABLE / MARGINAL / UNOBSERVABLE) | Every simulation report; GUI form | Self-check 12 / 12 |
| Cold and first-visibility acquisition metrics | Simulation reports; video reference scores | Self-checks 5 / 5 + 5 / 5 |
| Pipelined video decode | Benchmark Lab | MEASURED 29.6 FPS hosted |
| Pre-registration + raw-log verification | Every campaign | Phase 6 held-out: 2,000 / 2,000 re-verified, 0 differences |

## C. Experimental capabilities (off by default, or not promoted)

| Capability | Status |
|---|---|
| Multi-beacon | O1 + cue-directed acquisition + re-designation; pre-registered FAIL by one cell (figure-8, 1°: 93.7 %). **Phase 6 mechanism:** in all 32 runs the tracker acquired the beacon nearer the cue, and it failed exactly when the twin was nearer (2 / 2; 0 / 30 otherwise). This is a cue-information / separation limit: the cue has no velocity, and the twin moves identically. **No physically justified correction exists without more cue information, so nothing was changed.** Exact re-run 32 / 32 identical. |
| PTOS without the hold | Qualified in Phase 5; lost the pre-registered tie-break |
| Greedy probability-weighted and constant-speed spiral search | Search rule not met |
| Noise-aware speed cap | NO DIFFERENCE SHOWN |
| Adaptive FOV | RESEARCH only (the PS FOV is a user setting) |
| ML verifier | Shadow only |
| Gimbal launcher + Start / Stop page | Separate copy; preview deploy only; MOCK-tested |

## D. Hardware verification

**Pre-registered H0–H10 tests: none executed.**
- No hardware was connected at any point of this Phase 6 session: no ESP32 serial port, no adb device, no USB device; checked at the start and again at 02:26 IST.
- Under the pre-registered HIL rules, motion tests are run by the operator in person, never by an agent.

**Prepared:**
- the sequence H0–H10 mapped to the pre-registered scripts and pass rules (`docs/PHASE6_HIL.md` §2);
- script fingerprints verified 15 / 15;
- synthetic self-checks re-run 8 / 8 PASS.

**MEASURED from 14 recorded operator sessions** on the cardboard rig (7 of them the 2026-10-04 demo sessions; rig software logs; no ground truth):

| Quantity | Value |
|---|---|
| Camera FPS | 24.8–30.2 |
| Host processing | 14.6–27.9 fps (below 20 in 3 / 11) |
| Frame drops | 7–49 % |
| Capture → host | Median 109–126 ms |
| Host detection | p50 1.4–14.3 ms |
| Frame → command | p50 129–140 ms |
| Serial round trip | p50 21–63 ms, p95 ≤ 189 ms |
| Real serial timeout | One, → **SAFE_STOP** (held) |
| Time in TRACK (tracker-reported) | **0–2 %** of frames |

**Earlier MEASURED (2026-09-30):**
- tilt gain 0.8757;
- tilt backlash 2.08°;
- tilt pointing 0.78° RMS after calibration;
- pan 0.94° RMS uncompensated.

**Not measured:**
- photon → host latency;
- servo response latency;
- actual slew;
- settle time;
- pan backlash;
- truth-verified pointing error and lock retention;
- beacon brightness / noise;
- the 3D gimbal (not assembled; Codex flashing needs permission).

## E. Research model

The model (engine v1.1) was not changed (`docs/PHASE6_MODEL_VALIDATION.md`).

**Known cases:** pass (4D-1, 4D-2, Phase 5). The Phase 5 validation reproduces byte for byte from the Phase 6 tree.

**Held out** (entry 6-1, 2,000 runs, fresh seeds):

| Falsifier | Result | Verdict |
|---|---|---|
| F1 geometry | 1,600 / 1,600 | PASS |
| F2 ranking | ρ 0.839 | **FAIL** |
| F3 | 16 / 32 | **FAIL** |
| F4 | 15 / 32 | **FAIL** |
| F9 | 12 / 20 | **FAIL** |
| Jitter 5 px/frame | 8 / 8 | PASS |

**Mechanisms:**
- **No interpolation in σ.** The calibration has tables only at σ 0 / 10 / 20, so at σ 15 the model predicts "never confirmable" while runs acquired in 6–10 s.
- **An uncalibrated gate** (L 28 at 7 °/s) borrows the L 38 table and over-predicts P(≤ 2 s) by about 14 pp at σ 10.
- **Coverage labels still hold:** 0 contradictions.

**Final domain of validity** (explicit table in §5 of the validation document):
- Gaussian σ exactly 0 / 10 / 20 DN;
- calibrated gates;
- all four PS motions;
- jitter ≤ 5 px/frame;
- platform 10 px/frame;
- the PS geometry.

**Not in the domain:**
- other σ;
- uncalibrated gates with noise;
- jitter ≥ 10;
- hardware (the rig is outside on five dimensions: `docs/PHASE6_HARDWARE_MODEL_CALIBRATION.md`). **No rig prediction is made.**

## F. Competitor integrations

`docs/FINAL_COMPETITOR_FEATURE_ACCOUNTING.md`. No code copied; no superiority claimed.

**13 integrated ideas**, each with source, idea, independent implementation, reason and test evidence:
- pre-registration and raw-log verification (AstraLock-X);
- paired runs (Atulya);
- lawnmower (AstraLock-X);
- candidate hold (Aurya; now PRODUCTION with PTOS);
- two acquisition metrics and pipelined decode (SAT);
- multi-beacon (SAT, Lakshya; EXPERIMENTAL);
- and 6 more.

**30 rejected, each with its reason.** For example:
- truth-derived cues or sensors (truth leakage);
- adaptive FOV (PS wording);
- photometry-conditioned acceptance (tested, worse);
- in-gate rescue (gate-limited misses);
- CNN detectors (detection is not the bottleneck);
- IMM-CT (the coast window is the cause).

## G. Unresolved failures

1. **R16 — ≤ 2 s from a random start.** Coverage-limited at the PS FOV and slew (geometric).
2. **R17 / R18 / R19 under PS-max disturbances,** and reacquisition on curved occlusions.
3. **The model's held-out failure** at σ 15 and at the uncalibrated gate with noise (E).
4. **Multi-beacon figure-8 at 1° separation** (cue-information limit).
5. **Rig: the tracker rarely reaches TRACK (0–2 %).** The cause is not established.
   - DERIVED hypothesis: the rig's 0.62° lock tolerance is below the cardboard firmware's 1° command step and the 2.08° tilt backlash.
6. **Rig: the processing loop fell below 20 fps in 3 / 11 sessions,** with up to 49 % frame drops.
7. **Rig: one serial timeout** (handled by SAFE_STOP).
8. **The promoted hold / PTOS are inert on hardware:** `darkhorse-runtime.ts` does not call the hook.
9. **The portable package predates Phase 5,** and is not rebuilt (disk).
10. **D4v video missing;** presentation deck missing (K19).

## H. Remaining claims that are theoretical (DERIVED / CALCULATED, not measured)

- The DERIVED blind-acquisition ceiling (≈ 45 % / 82 %) and the jitter floor.
- A 1.5 × FOV lifts the ceiling 44 → 72 % (CALCULATED).
- N = 9 is consistent with "stop (≈ 5–6 frames) + 3-frame confirmation" (DERIVED after the fact; not why 9 was chosen).
- On the rig:
  - coverage is not the binding term (≈ 61° × 37° FOV);
  - the handover is longer than in simulation;
  - the lock-tolerance-vs-actuator-resolution explanation of the rare TRACK;
  - the rig's smear 8.5–25.6 px at 30 °/s for an unmeasured η.
- Any benefit of PTOS / hold on real servos.
- Every model statement outside the validated domain in E.

## I. Final documentation requirements

1. **`docs/TECHNICAL_REPORT.md`** (6,084 words; all PS sections present) needs:
   - the Phase 5 promotion;
   - the Phase 6 held-out results;
   - the final model domain and its σ 15 failure;
   - the rig MEASURED values.
2. **`docs/USER_MANUAL.md`** needs:
   - the DARKHORSE PS-form setting;
   - the observability field;
   - the Gimbal launcher (Start / Stop backend).
3. **D4v:** a 3–5 min demo video. The rig recordings of 2026-10-04 exist, but they show the tracker rarely locking (D), so the video must label what it shows.
4. **K19:** a presentation deck.
5. **D1:** rebuild the portable package from the Phase 6 tree and re-run the package test once disk space allows.
6. **Keep as the submission's evidence spine:** `docs/SIH26169_FINAL_REQUIREMENTS_STATUS.md` and `docs/FINAL_EVIDENCE_INDEX.md`.

## J. Next finalization step

**One operator HIL session on the cardboard rig, before any further software work.**
- Who runs it: the user, in person, at the E-STOP.
- What to bring: phone and ESP32 on USB, servo supply, meter, and `screen_beacon.html` on a monitor.

**In order** (pre-registered checklists; `docs/PHASE6_HIL.md` §2):
1. H0 / H1: servo identity, supply, common ground.
2. H5 / T4: photon → host latency.
3. H6: beacon truth.
4. H3 / T1: serial fault.
5. H7 / H8 / T3: static and step closed loop with screen truth. This answers *why the rig rarely reaches TRACK*.
6. H9 / T5: sweeps for pointing error and backlash.

**After the session:**
1. The agent analyses the recorded files only.
2. Values go into `docs/PHASE6_HARDWARE_MODEL_CALIBRATION.md` §1.
3. Then the rig model predictions are pre-registered (§4 there).

**Decisions that stay with the user:**
- merging the Phase 6 tree, or the Gimbal-launcher copy, into the main line;
- any production deploy;
- the Codex firmware flash needed for H10.

**STOP.**

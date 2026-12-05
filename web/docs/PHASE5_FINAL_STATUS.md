# Phase 5 — final status (promote only what survived)

**Date:** 2026-10-04.

**Trees:**
- `optitrack-web-PHASE5-20261004`: the working copy, nothing committed.
- `optitrack-web-PHASE5-RUN`: frozen; its engine `fsoc-d328dab480a74955` ran the Phase 5 campaign.
- The Phase 4D baseline lock is `docs/phase5/BASELINE_4D_LOCK.md`: git head, 329-file manifest, defaults and PS status counts.

**Labels:**

| Label | Meaning |
|---|---|
| SIMULATED | Simulation engine, physical smear model |
| MEASURED | This Mac |
| DERIVED | Model or closed-form |

Nothing in this document is a hardware measurement.

**Pre-registration:** `docs/phase5/PREREGISTRATION_5.md`, entry 5-1. It was written before any run. The predictions' SHA-256 was appended by the pipeline before the first run.

**Campaign:**
- `docs/phase5/campaigns/phase5-promotion`: 4,800 runs on fresh seeds 110000–110049.
- Verification: 4,800 raw logs re-executed with 0 differences.

**Documents:**
- `docs/PHASE5_PHYSICS_ACQUISITION_MODEL.md`
- `docs/SIH26169_FINAL_REQUIREMENTS_STATUS.md` (the gap matrix)
- `docs/phase5/COMPETITOR_FEATURES.md`
- `docs/phase5/HIL_PATH.md`
- `docs/phase5/results/{P5_PROMOTION,P5_SEARCH,MODEL_VALIDATION_5}.md`

**Rules respected:**
- No sealed data was read.
- No production deployment was changed, and no CAD or ESP32 firmware was touched.
- No threshold was changed.
- No run was hidden.
- Full-frame coast search was not re-promoted.
- Multi-beacon was not tuned.
- No competitor code was copied.

---

## A. Production changes

| Change | Why (evidence) | Where | Check |
|---|---|---|---|
| **Fast centring after the first reliable detection** on the GUI PS form when CGT is selected: `pull_in: 'ptos'`, `candidate_hold_frames: 9` | Pre-registered promotion rule (entry 5-1) met. Both candidates qualified; the tie-break picked the larger gain (details below). | `src/lib/fsoc-scout/scenario-form.ts` (PS profile, CGT + lawnmower only) | `scripts/phase5/promotion-form-check.mjs` 4 / 4: the form emits it, the schema keeps it, a real run enters CANDIDATE_HOLD, nothing else changes |
| **Observability decision support** (OBSERVABLE / MARGINAL / UNOBSERVABLE) | Brief §4. It encodes the smear edges whose pile-up locations Phase 4C A3 P1 predicted 16 / 16 on fresh seeds. | `src/sim/observability.ts`; in every simulation `performance_report` and the GUI form | `observability-selfcheck` 12 / 12 |
| **Video first-visibility reporting**: `first_visible_s`, `acquisition_from_first_visible_s` in the reference score | Brief §7 (cold vs first-visibility reporting); same definitions as the simulation | `reference-scoring.ts`, `reference-contract.ts`; GUI reference panel | `video-first-visibility-check` 5 / 5; end-to-end MP4 score 13 / 13 |

**The promoted arm against the previous CGT path** (all Δ are promoted minus `dh_lawn`; seed-clustered 95 % CI):

| Scope | Result |
|---|---|
| Pooled over the 6 core strata | Δ P(acq ≤ 2 s) **+8.5 pp [4.0, 13.7]**; visibility → lock **−0.73 s [−0.99, −0.53]** |
| Every one of the 8 strata | Δ (false + wrong) 0.000; Δ retention between +1.8 and +27.3 pp; Δ tracking error at most +0.12 px |
| Envelope contradictions | 0 new |

**Unchanged:**
- The GUI tracker default is still the baseline tracker.
- The API schema defaults are unchanged.
- Stored campaigns are unaffected.
- The hosted site still has no Synthetic mode, so the promoted setting reaches the local build and the portable package.

**Engine identity:** the video change touched two fingerprinted modules. The engine therefore moved from `fsoc-d328dab480a74955` to `fsoc-83445eb3a5406e2f`, which is why the campaign tree was frozen first.

**Regression after all changes** (`docs/phase5/results/regression/`):

| Check | Result |
|---|---|
| darkhorse-check | 48 / 48 |
| PS check (live backend) | 18 / 18 |
| Form / report adapter | 13 / 13 |
| hold-cap | 5 / 5 |
| Observability | 12 / 12 |
| Promotion-form | 4 / 4 |
| Video first-visibility | 5 / 5 |
| ESLint on the changed files | Clean |
| Type-check | 0 errors in `src`. The 47 errors are all inside the copied reference tree `docs/phase4d/multibeacon/base-at-clone/`. |

**Outside the Phase 5 scope (at the user's request, separate copies):**
- **What it is:** a gimbal backend launcher, `GIMBAL-LAUNCHER/gimbal_launcher.py`, plus Start / Stop backend buttons on the Gimbal page, in the copy `optitrack-web-PHASE5-GIMBAL-LAUNCH`.
- **Deployment:** Vercel **preview** deploys only; production is unchanged.
- **Testing:** in MOCK mode only.
- **Status:** not merged into the Phase 5 tree.

## B. Experimental changes (built or kept, not promoted)

| Item | Status and evidence |
|---|---|
| `dh_lawn_ptos` (PTOS without the hold) | Qualified: +1.8 pp [0.5, 3.7], −0.30 s. It lost the pre-registered tie-break and stays opt-in. |
| Greedy probability-weighted search | Search rule not met: pooled NO DIFFERENCE SHOWN, −1.0 pp [−2.3, 0.0]. Opt-in. |
| Constant-speed spiral | Pooled WORSE (Δ P(≤ 15 s) −9.2 pp [−16.8, −1.5]). Opt-in. **The lawnmower stays.** |
| Noise-aware speed cap | Unchanged from 4D (NO DIFFERENCE SHOWN). Opt-in. |
| Multi-beacon (separate tree `optitrack-web-PHASE4D-MB`) | Pre-registered FAIL by one cell (figure-8, 1°: 93.7 %). Phase 5 exact rerun 32 / 32 identical: deterministic, an association / spatial-separation limit. **Not tuned.** `MB.patch` was not merged into the PS tree (2 of 11 `engine.ts` hunks conflict). |
| Full-frame coast search | Still rejected; not tested or re-promoted. |
| Adaptive FOV | RESEARCH only: the PS makes the FOV a user setting. |

## C. Research model

`docs/PHASE5_PHYSICS_ACQUISITION_MODEL.md`. It remains **RESEARCH** (decision support).

**Chain:** T_acq = T_vis + (T_conf − T_vis) + h. The terms come from:
- search coverage and slew (exact planner path);
- exposure, frame rate and smear (s = η w / f);
- beacon observability (gate and 5 σ / 10 σ edges, Markov);
- the uniform start prior;
- the handover h, which is the only place latency enters.

**Phase 5 fresh validation** (SIMULATED):

| Falsifier | Result | Verdict |
|---|---|---|
| F1 geometry | 3,000 / 3,000 | PASS |
| F2 ranking | ρ 0.994 | PASS |
| F3 RMST | 30 / 30 | PASS |
| F4 P(≤ 2 s) | 30 / 30 | PASS |
| F9 hold model | 8 / 8 | PASS |
| Label contradictions | 0 | — |
| F7 jitter / platform | 9 / 10 | **FAIL**, as recorded in advance |

**Where the model fails:**
- **Jitter.** It is optimistic in every 10 px/frame cell: the handover table is jitter-free.
- **Small blur bias** (F6).
- **Not supported:**
  - unmeasured hardware;
  - arbitrary FSO distances and beam widths;
  - non-Gaussian noise;
  - non-uniform priors;
  - the baseline tracker.
- **Hardware:** there are no hardware measurements, so no hardware comparison is claimed.

## D. Competitor integrations

Independent implementations; reason, implementation, test and evidence per item in `docs/phase5/COMPETITOR_FEATURES.md`.

| Capability | Phase 5 status |
|---|---|
| Brightness / smear-aware acceptance | Derived tolerance: PRODUCTION. Observability support: PRODUCTION (decision support). Candidate hold: **PROMOTED** with PTOS. Photometry-conditioned acceptance: REJECTED (4C). |
| Adaptive search field | Greedy uncertainty planner: EXPERIMENTAL (search rule not met). Adaptive FOV: RESEARCH. |
| Pipelined video decode | PRODUCTION since 4C (29.6 FPS hosted) |
| Cold-start vs first-visibility reporting | PRODUCTION in simulation reports and, since Phase 5, video reference scores |
| Designated target / multiple beacons | EXPERIMENTAL (pre-registered FAIL by one cell) |

## E. Hardware status

- **Nothing was MEASURED on hardware in Phase 5.**
- No firmware was flashed and no CAD was touched.
- **The HIL path is prepared:** `docs/phase5/HIL_PATH.md` maps every quantity to a script, a checklist and a model variable, with a verdict script (self-check 22 / 22). Every Result cell is empty.
- **Gap to close before H4:** the candidate hold and the speed cap are **inert on hardware**, because `darkhorse-runtime.ts` does not call their hooks. The Phase 5 promotion therefore applies to the simulation GUI path only.
- **Hardware levels (unchanged):**

  | Level | Items |
  |---|---|
  | FULLY VERIFIED HARDWARE | Phone frame rate and drops; servo range and direction; tilt calibration |
  | PARTIAL HARDWARE | Detector, tracker and closed loop on the rig |
  | MOCK | Web control |
  | UNVERIFIED | Photon-to-motion latency; the 3D-printed gimbal (not assembled) |

- **Demo rig at the end of Phase 5:**
  - The ESP32 enumerates on USB (`/dev/cu.usbserial-5A770550981`).
  - The phone was not visible over USB at the last check.
  - The cardboard gimbal launcher was tested in MOCK mode only.

## F. Requirements still failing

From the gap matrix (77 rows: IMPLEMENTED 51, PARTIAL 20, SIMULATED 2, EXPERIMENTAL 2, UNVERIFIED 1, MISSING 1).

**Thresholds not met somewhere in the measured population:**

| Row | Requirement | Where it fails | Where it passes |
|---|---|---|---|
| **R16** | Acquisition ≤ 2 s | From a random start: 10–24 % of runs with the promoted setting, 12 % with the GUI default. Coverage-limited: 2,941 / 4,000 CGT runs cannot see the beacon in time, and 0 of them locked. | Target in view, and within 2 s of first visibility |
| **R17** | Tracking error ≤ 10 px | PS-max jitter, vibration, platform ≥ 10 px/frame, turbulence 1.0 | Centroid error on synthetic video; simulation while locked |
| **R18** | Target loss < 5 % | PS-max (12–71 %) | Clean / noise in 4–6 of 12 videos |
| **R19** | Reacquisition ≤ 1 s | Curved occlusions (1.87–2.17 s) | 5–8 of 12 videos |
| **R8b** | Multiple targets (optional) | Pre-registered FAIL by one cell | — |

**PARTIAL against the PS wording:**
- R9 (no free-form shape)
- R12b (optional motions)
- R22 (σ read as grey levels)
- R24 (contrast and brightness not independent in the GUI)
- R25 (default platform pattern `none`)
- G7a (no phase screen)
- D1 (not a single-file executable; macOS only)
- D2 (49 pre-existing lint errors)
- K1, K2, K9–K12, K17, K19

**Also outstanding:**
- **MISSING:** D4v (video).
- **EXPERIMENTAL:** H1 (AI).
- **UNVERIFIED:** K20 (live Q&A).

## G. Evidence still needed

1. **Real-optics truth (GT-0).** A named reviewer for the real-video labels, before any real-optics accuracy claim (R17, K9–K12).
2. **The HIL quantities in `HIL_PATH.md`:**
   - frame rate and drops;
   - exposure;
   - capture, processing and command latency;
   - servo step response;
   - backlash;
   - slew and acceleration;
   - settle time;
   - static pointing error;
   - beacon brightness and noise.
3. **A rig recalibration** of the model's observability and handover tables, with pre-registered rig predictions.
4. **A jitter-conditioned handover term:** a pre-registered test before the model may be used under jitter.
5. **For multi-beacon:** a new pre-registration of an association change, on fresh seeds and not tuned on the failed cell.
6. **The portable package** run on a second machine and on Windows (D1).
7. **The evaluators' predefined centroid-error values** (K9).
8. **A presentation deck and the 3–5 min video** (K19, D4v).

## H. Next physical experiment

**Aim:** measure the handover inputs on the current rig with its current firmware. **No flashing.** The handover h is the term that separates the 91–99 % first-visibility success from the cold result.

**Steps:**
1. **H0 servo identity and power** (`h0_servo_power.py`): the safety precondition.
2. **T4 photon → host latency:** `screen_beacon.html` counter filmed by the phone, then `t4_photon_host_latency.py record`, then `… analyze`. Report the median and P95. This gives τ_c.
3. **T1 / T2 command latency**, host → ESP32 → motion (timestamps). This gives τ_s.
4. **T3 step response** (`t3_closed_loop.py`): rise time, overshoot, and settling to < 1° held for 0.5 s. This gives GIMBAL.tau and the PTOS response.
5. **H6 beacon truth** (`h6_beacon_truth.py`): peak DN and background σ. This gives b·A₀ and σ, i.e. the detection and confirmation edges.

**Then:**
1. Pre-register the rig predictions of visibility → lock from those inputs.
2. Run the rig.
3. Compare.
4. Label every value MEASURED.

**Before H4:** wire the candidate-hold hook into `darkhorse-runtime.ts`, otherwise the promoted mechanism is not on the rig.

## I. Final SIH submission implications

**Can be claimed, with its medium named:**
- **Measured PASS rows:** R5, R15, R20 and K13.
- **Centroid accuracy on synthetic-truth video.**
- **Acquisition within 2 s once the beacon is in view.**
- **The pre-registered promotion of fast centring:** a measured simulation gain of +8.5 pp in P(acq ≤ 2 s) and −0.73 s from visibility to lock.
- **The acquisition model:** its validated domain and its documented failure under jitter.

**Must be stated plainly:**
- **≤ 2 s from a random start is not met** in simulation. For a 4° × 3° FOV at 5–10 °/s it is geometrically coverage-limited: no tested search policy brings the beacon into view in time for 54–99 % of starts. The model quantifies this; it is not a tuning gap.
- **Not met under PS-max disturbances:** tracking error, target loss and reacquisition.
- **Multi-target:** experimental, failed its pre-registered test by one cell, and not in the PS tree.
- **AI:** experimental.
- **Hosted site:** cannot configure the PS scenario. Use the local build or the portable package for Benchmark-1.

**Must not be claimed:**
- any hardware or real-optics performance;
- novelty without literature evidence;
- any PASS not listed in the gap matrix.

**Still to produce for the submission:** the 3–5 min video (D4v, optional) and a presentation deck (K19).

**STOP.**

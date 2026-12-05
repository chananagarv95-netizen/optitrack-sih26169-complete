# Phase 4C pre-registration log (append-only)

**The protocol is `docs/PHASE4C_RESEARCH_EXPERIMENT_PLAN.md`** (written in Phase 4B, before any Phase 4C run). Its hypotheses, arms, seeds, primary metrics, guards and rejection criteria are binding.

**Entries:**
- Each entry is written **before** the runs it covers.
- The SHA-256 of the plan and of each grid freezes them.
- A deviation from the plan is recorded here, with its reason, before the affected run starts.

## Entry 1 — 2026-10-02, before the first Phase 4C campaign

**Plan SHA-256:** `9a318c92bda605fa414d7ddf65000b89554d98b3e71d036059a4574d612f85bd` (`docs/PHASE4C_RESEARCH_EXPERIMENT_PLAN.md`)

**Grids** (SHA-256 at registration):

| Item | Grid | SHA-256 | Runs | Seeds |
|---|---|---|---|---|
| B1 | `configs/phase4c-b1-smear.json` | `dc33be28ef69934becbff95ee85fbf7afd9cf23846fb894966f21296eb3146ba` | 3,600 | 100050–100074 |
| D1 | `configs/phase4c-d1-pattern.json` | `295008b9b4f4f684408451e5d0133ba4507e849f99bbee150c6a01147b6b0d4f` | 1,536 | 100100–100131 |
| A2 | `configs/phase4c-a2-model.json` | `ebd932b93240f542d03eb607b6678817d33a9128acb3558eb9b9125619476966` | 1,800 | 100025–100049 |
| EXP-C1 | `configs/phase4c-c1-exposure.json` | `64c659bda7a9dd47deb039a4280ebbacb9d21c3b63572a8b628e8503c4927932` | 1,200 | 100075–100099 |
| DIST-4C | `configs/phase4c-disturbance.json` | `f48a777347f2e489c4ab766931cd7334249f0c53405776bc69ca501b1e62ac4e` | 840 | 85000–85009 (the Phase 4A seeds, on purpose: pre / post) |

**Engine:** the P1 renderer (`docs/phase4c/checks/P1_RESULT.md`), compiled into a frozen snapshot tree `optitrack-web-PHASE4C-RUN` so later source edits cannot reach these runs.

**Deviations from the plan, recorded before running:**
1. **D1 run count.** The plan lists "clean + σ 10 DN" as controls but counts 768 runs (one noise level). Both noise levels are run (1,536 runs). Each noise level is analysed separately and both are reported.
2. **A2 reference arm.** The campaign runner reports paired deltas against a reference arm, so A2 adds a `baseline_sD` arm. The A2 hypothesis uses only `cgt_sD_lawn`.
3. **Derived tolerance per slew.** "derived" means ceil(0.6·(slew + 1.1)·160/30) + 2:

   | Slew | 5 °/s | 7.5 °/s | 10 °/s |
   |---|---|---|---|
   | Derived tolerance | 22 px | 30 px | 38 px |

   EXP-C1 uses the generalised form ceil(η·(slew + 1.1)·160/fps) + 2, exactly as the plan states.
4. **B1 tolerance schema bound.** The schema bound on `detector_smear_tolerance_px` was raised from 40 to 64, so the registered 46 px arm is valid. The field stays optional, so no existing config changes.
5. **New fact from P1, recorded before running.** Pan and tilt are rate-limited separately, so a diagonal slew reaches √2 × the per-axis limit. The derived rule assumes the scalar slew. This is not a reason to change any registered threshold. It is a candidate explanation, should EXP-C1 or B1 fail.

**Analysis definitions** (fixed now):
- **P(lock ≤ 2 s):** share of runs with first TRACKING at t ≤ 2 s.
- **RMST:** mean of min(acquisition, 15 s), with never-acquired = 15 s.
- **Visible-frame acceptance:** accepted frames ∩ truth-visible frames / truth-visible frames, over the whole run.
- **Handover:** first true acceptance (centroid error < 20 px) → first TRACKING.
- **Statistics:** paired bootstrap 95 % CIs over seeds × motions, 10,000 resamples, `Math.imul` RNG.

## Entry 1a — 2026-10-02, while the Entry-1 chain was running

**The Entry-1 chain's smear model:** it runs in the snapshot tree `optitrack-web-PHASE4C-RUN`, whose build has P1 as its **default** renderer. That build renders smear exactly as `smear_model: 'physical'` does in the main tree (same code path, same guard).

**What changed in the main tree:** P1 is now opt-in there (`docs/phase4c/checks/P1_RESULT.md`, amendment), because the default change broke reproduction of stored Tier-1 evidence (darkhorse-check 47/48).

**Effect on the Entry-1 results:**
- their physics is the physical-smear model;
- their engine-version string is the RUN tree's;
- nothing about their hypotheses, arms, seeds or criteria changes.

All later grids set `smear_model: 'physical'` explicitly.

## Entry 2 — 2026-10-02, before chain 2 and before rendering eval-03

### Simulation grids (all `smear_model: 'physical'`)

| Item | Grid | SHA-256 | Runs | Seeds |
|---|---|---|---|---|
| A1 | `configs/phase4c-a1-speed.json` | `4846f9aaa5e2d4fc62284f00561048d83692c38c5b65f6915c02bdd7b24bc287` | 500 | 100000–100024 |
| D2 | `configs/phase4c-d2-pullin.json` | `aeeaa38c16ab4ef5fc87962799beb953a55c59a8b55a6cd2ce36574b202801fe` | 1,056 | 101000–101032 |
| Phase 7 | `configs/phase4c-p7-search.json` | `9473ea68b164d6d58c72685ab0c3a9fc36e17559225ecc7f9e74fad38f49c44f` | 1,920 | 103000–103019 (new range, outside every earlier set) |
| A2-dev | `configs/phase4c-a2-dev.json` | `a5e6521aa1c5367e316b6daf09ddd118a52e334818a12558d1ee7766260d5ef2` | 720 | 96000–96019 (dev only: fits the model's handover time h) |

**Arm definitions:**

| Item | Arms |
|---|---|
| A1 | CGT + derived 38 px + lawnmower; `cgt.search_speed_deg_s` ∈ {4, 5.5, 7, 8.5, 10} with a 10 °/s actuator, σ 20 DN Gaussian |
| D2 | `cgt.pull_in` ∈ {pid (current), ptos, ptos_smear, ptos_lead}; slew 5 and 10 °/s; clean; derived tolerance; lawnmower |
| Phase 7 | `cgt.cold_search` ∈ {lawnmower, spiral_cs, greedy}. **greedy is the existing uncertainty-aware planner** (Stone's condition: uncovered prior mass swept per leg time; uniform prior cold, posterior warm). Strata: acquisition (clean, σ 10) and reacquisition (occlusion 1.0 s and 3.5 s at t = 7 s), at 5 and 10 °/s. |

**Phase 7 decision rule** (new; the brief asks for promotion only by pre-registered rules):
- An arm replaces lawnmower only if both of these improve with the paired 95 % CI excluding 0:
  - (a) RMST(15 s) on the acquisition strata;
  - (b) P(lock ≤ 2 s);
- and all of these guards hold:
  - no increase in false-lock or wrong-target locks (CI);
  - no loss of ≤ 1 s reacquisitions on the occlusion strata;
  - no new feasibility contradiction.
- Otherwise lawnmower stays.

**D2 rule** (from the plan):
- primary: P(lock ≤ 2 s), paired;
- also required: median acceptance → lock < 0.7 s;
- guards: lock-exit chatter (TRACKING → ACQUIRING within 1 s of lock), overshoot, false-lock frames, PS-17 error during the first 2 s of lock.

**A1 rule** (from the plan): rejected if the RMST-optimal speed is 10 °/s, ties 10 °/s, or lies outside [4, 7] °/s.

### Video experiments on fresh GT-1 eval-03

**Data** (scenario files hashed before rendering):

| File | SHA-256 | Contents |
|---|---|---|
| `benchmarks/gt-ps-v1/scenarios-eval03.json` | `acae2b2da5e7ef6669c1a6ba0d58f2034b5ca349d4f3126990c9c1cd441e3948` | 12 main (seeds 3100–3103) + 6 blur / stress (3200–3205) |
| `benchmarks/gt-ps-v1/scenarios-eval03-ext.json` | `59db188113e6009dde546069387f0be266a9ed6b5c658bc216d88116d5c4ccde` | 8 PS-max extension videos (3300–3307) |

**Arms** (path suffixes; CGT scored for all, the baseline reference on the default path only):
- `ps-benchmark-local` (default);
- `-h1` (innovation ROI);
- `-h2` (jitter-noise floor R ≥ J²/3);
- `-h1-h2`;
- `-e1` (coverage-triggered full-frame);
- `-fullsearch-h1-h2` (E2);
- `-smear24` (unconditional reference);
- `-smear24-b2` (B2: peak SNR ≥ 6, flux ≥ 0.6 × the mean of the last 30 accepted).

**Decision rules:**

| Item | Data | Primary | Pass / rejection |
|---|---|---|---|
| **H1** | 12 PS-max videos (4 main + 8 ext) | Pooled visible-frame target loss, paired; CI by 1 s block bootstrap within videos | Passes if the CI of Δloss (h1 − default) lies entirely below 0. Guards: accepted-measurement max error ≤ 1.5 px; clean / noise detection within −1 pp |
| **H2** | Same videos | False-lock frames, paired | Compared with H1 in force if H1 passed (`-h1-h2` vs `-h1`), else `-h2` vs default. Passes if false-lock frames are lower with the CI excluding 0. Guards: clean / noise loss +1 pp max, RMSE +0.05 px max, figure-8 / random loss not worse by > 1 pp |
| **E1** | 12 main videos × 2 occlusions = 24 events | ≤ 1 s reacquisition share | Must improve. Guards: false-lock frames up in ≤ 2 of 12; loss not worse by > 1 pp on any video |
| **E2** | 12 main videos | Rule 2, unchanged | `-fullsearch-h1-h2` vs `-h1-h2`. A third failure (after eval-01 and eval-02) KILLS full-frame coast search for the PS path |
| **B2** | 12 main + 6 blur / stress | Rule-3 criteria on the main set (vs default) + blur detection | Main: detection −1 pp, loss +1 pp, RMSE +0.05 px, false-lock frames up in ≤ 2 videos. Blur: detection gain ≥ half of the unconditional 24 px gain on every blur video |

**Not run, recorded before running:**
- **H2-IMM:** the 2-mode IMM arm of the plan's H2 is not implemented in Phase 4C. Only the fixed-R-floor arm is tested.
- **F1 and J1** (latency in simulation): the engine has no latency-injection hook, and adding one is a new feature beyond the experiment.
- **G2** runs only if G1 finds SNR-limited misses ≥ 20 %.

**Development data:** eval-02 videos (already seen) are used only to check that the arms run and to compute the G1 / H2 development quantities. No threshold above is derived from them.

---

## Entry 3 — A3: fresh test of the confirmation-edge revision (written 2026-10-03, before any A3 run)

**Why.** The pre-registered acquisition model failed A2 (ρ = 0.55) and mis-ranked A1 (ρ = −0.70). A **post-hoc** reading of the A1 / A2 raw logs (`research/acquisition-model/posthoc/acq-chain.mjs`, outputs `posthoc/a1.md`, `posthoc/a2.md`) found a third edge the model did not contain: the CGT state machine leaves SCANNING only after `acquireDwellS` = 3 frames that are accepted **and** have SNR ≥ `TRACK.minAcquireSnrDb` = 20 dB (peak ≥ 10 σ). That is twice the detector's 5 σ threshold. Because the revision was built on A1 / A2, it counts only as a hypothesis until it passes this fresh test.

**Revised model (constants frozen in `scripts/phase4c/decide-a3.mjs`):**

| Quantity | Formula | σ 10 DN | σ 20 DN |
|---|---|---|---|
| Camera sweep smear | s = 0.6 · v · 160 / 30 px | — | — |
| Detection edge | s_d = b·A0 / (5 σ_tot) | 40.0 px | 20.7 px |
| Confirmation edge | s_c = b·A0 / ((10 − β) σ_tot), β = 2.8 | 27.8 px | 14.4 px |

- β = 2.8 is the peak-pixel noise bias, set as the midpoint of the A1 / A2 brackets: σ 20, 12.8 < s_c < 16 px; σ 10, 24 < s_c < 32 px. It is **fixed now**.
- **Regimes:**
  - **R1**, s ≤ s_c: confirmed during the sweep.
  - **R2**, s_c < s ≤ s_d: accepted but not confirmable. Sweeps pass the target repeatedly ("pile-up").
  - **R3**, s > s_d: not detected during the sweep. Acquisition happens only where the camera slows at lane ends, and lane ends per second grow with v.

| Grid | File | SHA-256 | Runs | Seeds |
|---|---|---|---|---|
| A3 | `configs/phase4c-a3-confirm.json` | `3a3edaf09e294e0e2606d8bcf17c40a1d94ed9da730a59ffaeab58a4fd430269` | 1,600: 2 σ × 8 speeds (3–10 °/s) × 4 motions × 25 | 104000–104024 (fresh) |
| Decision | `scripts/phase4c/decide-a3.mjs` | `39df573531544bf2457d1f96a7c001902cf71fc27923c4fd40f9b4bfa43d7a12` | — | — |

**Setting:** 10 °/s actuator, lawnmower, L = 38 px (as in A1), physical smear.

**Predicted regimes:**
- σ 10: R1 at 3–8 °/s, R2 at 9–10 °/s.
- σ 20: R1 at 3–4, R2 at 5–6, R3 at 7–10 °/s.

**Predictions (all four must pass, or the revision is REJECTED):**

| Id | Prediction | Rule |
|---|---|---|
| P1 | The pile-up marks R2 | U (true-accepted SCANNING frames before the first ACQUIRING, per run) ≥ 5 exactly in the R2 cells; ≥ 14 of 16 cells correct |
| P2 | σ 20 optimum and worst | The RMST(15 s) minimum is at an R1 speed and the maximum at an R2 speed |
| P3 | σ 20 lane-end regime | Spearman ρ(v, RMST) ≤ −0.8 over the R3 speeds |
| P4 | At σ 10 the actuator limit is **not** optimal (this contradicts Phase 4B hypothesis 2) | Paired RMST(10 °/s) − RMST(8 °/s): 95 % CI > 0 (bootstrap as before) |

**Where it runs:** in a cloud session (the user's second account), on the frozen RUN2 code in the private repo `chananagarv95-netizen/optitrack-phase4c-chain2`, the same code as A1. The local checks are the same as for chain 2: raw-log verification and replay of sampled runs.

**Reporting:** the result goes into `docs/PHASE4C_ACQUISITION_MODEL_RESULTS.md` whatever it is. If any prediction fails, the revision is reported as rejected and is not tuned further in Phase 4C.

**Entry 3 outcome (added 2026-10-03, after the run; the registration above is unchanged):** REJECTED. P2 failed; P1, P3 and P4 passed. `docs/phase4c/results/A3_CONFIRM.md`.

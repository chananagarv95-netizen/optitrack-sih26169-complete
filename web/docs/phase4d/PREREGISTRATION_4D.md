# Phase 4D pre-registration log

This is an append-only log. Each entry is written before the runs it governs, and every artefact is pinned by SHA-256. Results are reported whatever they are. Any change after a run is recorded as a new entry and never counted as pre-registered.

---

## Entry 4D-1 — engine predictions, Phase 4 (search strategies A–D) and Phase 5 (operating point)

**Written:** 2026-10-03, before the first run of either grid.

### Frozen artefacts

| Artefact | SHA-256 |
|---|---|
| `configs/phase4d-p5-speed.json` (3,600 runs; seeds 106000–106049) | `0ff3b250d351f87e6d750960905040d76e39789cc2719b3a52692ac90f6f2516` |
| `configs/phase4d-p4-search.json` (3,840 runs; seeds 105000–105059) | `15185a409347f1fcf0e4d51339fdd889d991bc0bf822b5df32e3ee0b7450530e` |
| `research/acquisition-feasibility/geometry.mjs` | `822173db1579e5ee5971e3f4dfb0ae8b8082df1d2dff578dcacb09a17bc8d447` |
| `research/acquisition-feasibility/engine.mjs` (model v1.1) | `fa5e5640fbac460949daec41cde4f92a6100ba5517d74495f3111320eb4a171e` |
| `research/acquisition-feasibility/predict.mjs` | `e4e855b7818e5a71f5e9ef59579615bcbf2ef5867ce5a38e8feb5943e262095c` |
| `research/acquisition-feasibility/paths.mjs` | `97ab6394afd73ca1928fd06d65cf3b85129405412045a5b6802720b31d81b933` |
| `research/acquisition-feasibility/calibrate.mjs` | `49110d078b4c5c16efe8fba93239e218d71d0089af982a81f34a7ac18879833e` |
| `docs/phase4d/model/calibration.json` (13,932 Phase 4C DEV runs) | `d1b35e2fa6ebcc35041c2ddd0a500aa631340b0beb6ffe9124ad894ac0c9e252` |
| `docs/phase4d/model/pred-p5-speed/predictions.json` (3,600 per-run predictions) | `6fd43420823484c09c498f1a8e9e6984a3ff594b06139f7a510d0722acbbe63a` |
| `docs/phase4d/model/pred-p4-search/predictions.json` (3,840 per-run predictions) | `40cfc2b91d0e8502c62f166155aebcc0ce1d9df30e2dd8612e1524e588f57d92` |
| `scripts/phase4c/extract.mjs` (measured acquisition / first visibility definitions) | `baf84cf241307866e4208159fb1cd9acf59fcc4c35680594ed3a82905c415f16` |

**Seeds:** fresh and never used before.

**Calibration data:** Phase 4C campaigns only (B1, C1, A2, D1, A2-dev, A1, D2, Phase 7, A3), used as DEV data.

**Model history before this entry** (development only, all on DEV data):
- v1 assumed independent frames.
- v1.1 adds first-order Markov confirmation, because marginal frames are correlated: at σ 10, 28–32 px, P(good) is 0.16 and P(good | good) is 0.50.
- The v1.1 in-sample check on A3 gave RMST ρ 0.974, 15 / 16 cells within 1 s, and first visibility exact in 1,600 / 1,600 runs.

### Campaign settings (both grids)

- **Base:** PS profile, `smear_model: 'physical'`, CGT, derived tolerance L (22 px at 5 °/s, 38 px at 10 °/s).
- **Motions:** linear and figure-8.
- **Where the campaigns run:** a frozen snapshot tree, `optitrack-web-PHASE4D-RUN`.

**Phase 4 arms:**

| Arm | Search | Pull-in |
|---|---|---|
| A `lawn` | lawnmower (current CGT search) | PID |
| B `spiralcs` | constant-speed spiral | PID |
| C `greedy` | uncertainty-aware greedy (probability-weighted with the uniform PS prior) | PID |
| D `lawn_ptos` | lawnmower | PTOS fast centring |

**Phase 4 strata:**
- slew {5, 10} °/s × σ {0, 10, 20} DN;
- plus jitter 10 px/frame at 5 °/s;
- plus platform motion linear 10 px/frame at 5 °/s.

**Not run, recorded in advance:**
- **Coarse-to-fine search.** PS row 4 makes the FOV "User-defined, Default 4° × 3°", a user setting. It does not provide for the system changing the FOV during a run. Wider *static* FOVs are covered by calculation only (N1 stage 1).
- **Candidate-hold and noise-aware speed-cap arms.** These get their own entry (4D-2) once implemented, on the same seeds, as a paired supplement.

**Phase 5 grid:** commanded lawnmower speed {3 … 10} °/s on a 10 °/s actuator and {2 … 5} °/s on a 5 °/s actuator, × σ {0, 10, 20}.

### Metrics

| Kind | Metrics |
|---|---|
| Primary | P(acq ≤ 2 s), RMST(15 s), P(acq ≤ 15 s). Cold acquisition (PS-16), unchanged. |
| Secondary | first-visibility time (beacon centre inside the image, from the logged truth_u / v); visibility → lock time; false-lock events; wrong-target events; target loss (PS-18); reacquisition; detector load (accepted SCANNING frames per run); smear at visible frames; tracking error (PS-17 and early-lock max error) |

**Statistics:** paired by (cell, seed). Every CI is **seed-clustered** (correction 4C-4): 10,000 resamples, `Math.imul` LCG, seed 26169.

### Decision rules: Phase 4 (arm vs A, per stratum and pooled over the 6 noise × slew strata)

- **BETTER** iff:
  - at least one primary metric improves with its clustered 95 % CI excluding 0;
  - no primary metric is worse with its CI excluding 0;
  - false-lock + wrong-target events are not higher (clustered CI upper ≤ 0.02 events per run);
  - median early-lock max error is not worse by more than 1 px.
- **WORSE** iff a primary metric is worse with its CI excluding 0 and none improves.
- **Otherwise:** NO DIFFERENCE SHOWN.
- No arm is promoted to a default in Phase 4D. A BETTER arm becomes a DARKHORSE candidate.

### Decision rules: Phase 5 (per actuator × σ group, 6 groups)

- **Optimum region:** the speeds whose paired RMST difference to the best speed has a clustered 95 % CI containing 0.
- **Interior optimum exists** iff the best speed is neither the lowest nor the highest tested speed, and both extremes are worse than it (CI excluding 0). The same is reported for P(acq ≤ 2 s).
- **The 4C / 4B hypothesis "optimum 5.5 ± 1.5 °/s" (σ 20, 10 °/s actuator)** is supported iff the measured optimum region at σ 20 / 10 °/s lies within [4, 7] °/s and contains at least one speed in that range.
- **Recorded per speed:** per-visible-frame detection probability (SCANNING), acquisition probabilities, acquisition time, smear, false locks and tracking error.

### Falsification rules for the engine (model v1.1)

**The model is WRONG if any of F1–F7 fails.** Each failure is reported with the condition it names.

| Id | Test | Rule |
|---|---|---|
| F1 | Geometry | Predicted first-visibility time equals the measured time (< 1 frame) in ≥ 99 % of the runs of both grids, excluding the jitter / platform strata, whose camera paths are per-seed |
| F2 | Acquisition ranking | Across all cells of both grids (36 + 32), Spearman ρ(predicted, measured RMST) ≥ 0.9 |
| F3 | RMST accuracy | \|measured − predicted RMST\| ≤ 1.0 s in ≥ 80 % of cells |
| F4 | P(≤ 2 s) accuracy | \|measured − predicted P(acq ≤ 2 s)\| ≤ max(5 pp, 2 × the seed-clustered SE of the measured cell) in ≥ 90 % of cells |
| F5 | Optimum slew region | For each Phase 5 group, the predicted RMST-optimal speed lies inside the measured optimum region, in ≥ 5 of 6 groups ("wrong optimum slew region" otherwise) |
| F6 | Blur bias | Across the Phase 5 cells, the least-squares slope of (measured − predicted RMST) on the predicted maximum visible smear has a seed-clustered 95 % CI containing 0, or \|slope\| ≤ 0.03 s/px ("systematic bias under blur" otherwise) |
| F7 | Jitter and platform | In the jitter and platform strata, every arm meets \|RMST residual\| ≤ 1.0 s and the P(≤ 2 s) rule of F4. Otherwise: "model fails when jitter / platform motion dominates". |
| F8 | Strategy ranking (reported; not a falsifier of the observability model) | Within each Phase 4 stratum, the predicted RMST order of arms A–D matches the measured order up to one adjacent swap, in ≥ 6 / 8 strata |

**Per-run feasibility labels** (COVERAGE / OBSERVABILITY / HANDOVER-limited, FEASIBLE_STOCHASTIC; envelope ORACLE_INFEASIBLE) are reported against the measured outcomes. A run labelled COVERAGE_LIMITED that measures acquisition ≤ 2 s is a **label contradiction**. Any contradiction is listed individually, never averaged away.

---

## Entry 4D-2 — candidate hold and noise-aware speed cap (paired supplement to Phase 4)

**Written:** 2026-10-03, before the first run of this grid.

### The mechanisms (opt-in; default off and bit-identical; merged from `docs/phase4d/hold/HOLD.patch`)

| Mechanism | Switch | What it does |
|---|---|---|
| Candidate hold | `cgt.candidate_hold_frames` | Stops the cold sweep on an accepted, not-yet-confirmed detection for up to N frames; releases after 2 frames without one; refractory 15 frames |
| Noise-aware speed cap | `cgt.search_speed_rule: 'noise_cap'` | Caps the cold-search speed at v_c = s_c·f/(η·k), with s_c = 2100 / (7.2·√(3.2² + σ̂²)) and σ̂ the tracker's own row-IQR noise estimate |
| Report fields | — | `first_visible_s`, `acquisition_from_first_visible_s` |

**Origin of the hold:** a reimplementation, without copied code, of the competitor-ledger row "freeze the scan on the first candidate" (Aurya). It is motivated by the Phase 4C A3 P1 pile-up result.

**DEV data:** only seeds 109000–109016, used by the implementing agent. N = 9 is the value fixed beforehand, with no adjustment.

### Frozen artefacts

| Artefact | SHA-256 |
|---|---|
| `configs/phase4d-p4b-hold.json` (4,800 runs; **the same seeds 105000–105059 and strata as 4D-1**) | `969d430d46fd46434671340e3b0f1b75dfa0b697a431512c50c563609b5832f6` |
| `docs/phase4d/model/pred-p4b-hold/predictions.json` (model v1.1, unchanged: engine / geometry / predict / calibration SHA-256s as in 4D-1) | `4f6d1159f407fe6c83e00ac8732cadf06bfef3f6b20fc3ab84139e366d891d74` |

**Arms** (all lawnmower, CGT, derived L):

| Arm | Hold | Speed cap | Pull-in |
|---|---|---|---|
| `lawn` (this grid's own control) | — | — | PID |
| `lawn_hold9` | N = 9 | — | PID |
| `lawn_ncap` | — | noise_cap | PID |
| `lawn_hold9_ncap` | N = 9 | noise_cap | PID |
| `lawn_ptos_hold9_ncap` | N = 9 | noise_cap | PTOS |

**Where it runs:** frozen snapshot `optitrack-web-PHASE4D-RUN2`. With the user's agreement, the campaign itself may run in the cloud session from the private repo; the code is the same, and it is verified locally as for chains 2 and 3.

### Rules

- **Decision:** the Phase 4 rules of 4D-1, with each arm compared against this grid's own `lawn` control. The metrics, seed-clustered statistics and guards are as in 4D-1.
- **Integrity check:** the 4D-2 `lawn` arm must be **bit-identical** (non-timing log hash) to the 4D-1 `lawn` arm, run for run. The options are off, so the code is behaviourally unchanged. Any difference is reported and invalidates the cross-grid comparison.
- **Model:**
  - F2–F4 are evaluated on these cells too, and reported separately from 4D-1.
  - **F9 (new; hold model):** with the hold modelled as an instantaneous stop that ignores noise-triggered holds, |RMST residual| ≤ 1.0 s must hold in ≥ 80 % of the hold-arm cells. Otherwise: "hold dynamics not captured".
- **Promotion:** none to a default in Phase 4D. A BETTER arm becomes a DARKHORSE candidate.

---

## Entry 4D-3 — model falsification under PS-max jitter and platform motion

**Written:** 2026-10-03, before the first run.

### Frozen artefacts

| Artefact | SHA-256 |
|---|---|
| `configs/phase4d-p4c-robust.json` (960 runs) | `ac1e86b482d295ff625875ccfd4495ed16d55c4f42de05be2339776dd39cc4e0` |
| `docs/phase4d/model/pred-p4c-robust/predictions.json` (model v1.1, unchanged) | `dd73834735136b0a82fcffee8b26ad6c48e8421f0da9ad808ec37a7c65dc864b` |

### Design

| Item | Value |
|---|---|
| Strata | slew {5, 10} °/s × {jitter 20 px/frame, platform motion linear 20 px/frame} (the PS maxima); motions linear and figure-8 |
| Seeds | 105000–105059, the same as 4D-1 / 4D-2 |
| Arms | `lawn` (control); `lawn_ptos_hold9_ncap` |
| Code | frozen `optitrack-web-PHASE4D-RUN2` (cloud chain 5) |

### Rules

- **F7 extended:** in every cell, |RMST residual| ≤ 1.0 s, and the P(≤ 2 s) error is within max(5 pp, 2 seed-clustered SE).
- Otherwise the model is reported as **failing when jitter / platform motion dominates**, naming each failing cell.
- **Risky predictions, stated in advance:**
  - Platform motion 20 px/frame at 10 °/s *raises* the lawnmower's P(≤ 2 s): 31.5 % predicted against 24.0 % clean in 4D-1.
  - Jitter 20 at 5 °/s lowers it: 9.7 % predicted against 24.2 % clean.
- **Arm comparison:** under the 4D-1 Phase 4 rules (reported).

---

## Entry 4D-1a — where the Phase 4 (4D-1) and 4D-2 grids run: amendment of location only

**Written:** 2026-10-03, 17:1x IST.

**Reason:** the laptop was overheating and the user's interactive usage was running out. Rules, grids, seeds and predictions are unchanged.

**4D-1 Phase 4 grid** (`phase4d-p4-search`):
- Started locally in `optitrack-web-PHASE4D-RUN` and **stopped by me after 528 / 3,840 runs**. These partial runs are kept, not deleted.
- The **full grid** is re-run in 2 cloud shards (by stratum) on the private repo's frozen code (`optitrack-web-PHASE4D-RUN2`): the Phase 4D hold / speed-cap patch with every option off.
- **Integrity checks** (pre-registered here):
  - every one of the 528 local runs must be bit-identical (non-timing hash) to the cloud run of the same spec;
  - 6 sampled cloud runs per shard must replay IDENTICAL with this machine's `optitrack-web-PHASE4D-RUN` engine.

**4D-2** (`phase4d-p4b-hold`): runs in 2 cloud shards instead of the local queue.

**4D-3** (`phase4d-p4c-robust`): runs locally in `optitrack-web-PHASE4D-RUN2`, as started at 16:56.

# Dark-Horse Evidence Plan

Date 2026-09-29. Plan only. Every feature in the stack must name the measurement that would prove it useful; a feature with no such measurement stays experimental or is rejected (PS §16).

## 1. Rules that apply to every experiment

1. **Truth stays outside the loop.** Scorer truth is read only by the evaluator (existing `TRUTH BOUNDARY` in `engine.ts`; Phase 2 evaluator refuses changed hashes).
2. **Paired design.** Baseline and candidate receive identical exogenous streams (target path, jitter, noise, occlusion schedule) from separate seeded generators, so a policy that moves differently does not consume random draws differently. Each policy renders its own frames (its camera differs).
3. **Independent trials are seeds or recordings, never consecutive frames.** Intervals: Clopper–Pearson for pass rates; recording-level block bootstrap for continuous metrics (existing Phase 2 protocol).
4. **Report failures and censoring.** Never-acquired and unresolved-loss runs are counted as failures at the deadline, not dropped.
5. **Two lock metrics always side by side:** state-based lock retention and truth-verified lock retention (Phase 2 already computes both). False-lock events are reported with every lock number.
6. **Feasibility label on every cell** (T1-D). Outcomes are reported in three bins: feasible-pass, feasible-fail (ours to fix), infeasible-under-assumptions.
7. **Sealed real clips are evaluated once, after freezing.** Tuning uses synthetic data and newly labelled development clips only.
8. **Timing is environment-dependent.** FPS numbers name the machine, load and whether decode/report/transport are included (core vs wall).

## 2. Baseline already on file (the "before")

| Evidence | Numbers | Source |
|---|---|---|
| Jitter ±5 px | detection 100 %, accepted 59.6 %, acquisition 7.87 s | `docs/audit/ps26169-20260924T192532Z-f310d486/experiments/jitter-5.json` |
| Jitter ±10/15/20 px | never acquired (detection 40.8 % at ±10, accepted 15 %) | `jitter-10/15/20.json` |
| Combined moderate | detection 100 %, accepted 56.3 %, never acquired | `combined-moderate.json` |
| Straight line (3 seeds) | acquisition 2.33–2.40 s | `linear-seed*.json` |
| Dropout 1 s | total reacquisition 1.033 s | `dropout-1s.json` |
| Salt & pepper 10 % raw | wrong target, 655 px | `salt-raw.json`; with median 0.40 s acquisition but 33.7 FPS core |
| Sealed real clips | detection 99.87 / 82.59 / 100 %; truth-verified lock 95.57 / 56.59 / 70.05 %; lock losses mostly TRACKER_STATE | `docs/implementation/phase2-20260926/README.md` §2E–2F |

These are single 8-second forensic observations (Phase 0) or one sealed evaluation (Phase 2). Step 1 re-runs the baseline as a proper multi-seed campaign before any change.

## 3. Experiments

| ID | Feature | Question | Population | Primary endpoint | Secondary | Proposed gate |
|---|---|---|---|---|---|---|
| E1 | T1-A | Does two-gate + adaptive R keep true detections under jitter without adding false locks? | J ∈ {0, 5, 10, 15, 20} px × 4 PS motions × 20 seeds, paired | accepted-true-detection rate | false-lock events; acquisition time; % NIS windows CONSISTENT; R̂ vs J²/3 | ≥ 95 % accepted for J ≤ 20; false locks not higher (paired interval) |
| E2 | T1-A | Does it still reject distractors? | glint, 3 decoy lasers, lamp, S&P 10 % × 20 seeds | wrong-target frames | REJECT_IMPLAUSIBLE counts | wrong-target frames not higher than baseline |
| E3 | T1-B | Does estimate-based lock raise truth-verified retention, not just the state badge? | jitter strata + new dev real clips | truth-verified lock retention | state retention; TRACKING-while-truth-error > lockExit events | zero such events > 0.2 s in sim; dev clips within 3 pp of correct-detection rate |
| E4 | T1-C | Does the retained posterior shorten reacquisition, and does covariance shape add value over predicted centre? | occlusion {0.25, 0.5, 1, 2, 3} s × 4 motions × 20 seeds; policies {current, predicted-centre, covariance-bounded} | P(reacquired ≤ 1 s after visibility returns) | total outage; false relocks; slew effort | ≥ 95 % inside feasible region; keep covariance shaping only if its paired gain over predicted-centre excludes zero |
| E5 | T1-C | Cold acquisition from random starts | 50 random initial positions × 4 motions | P(acquired ≤ 2 s) split by feasibility label | time-to-first-detection | ≥ 95 % of feasible starts; infeasible starts reported, never counted as pass |
| E6 | T1-D | Is the envelope honest? | every E1–E5 cell | contradictions (measured pass in an INFEASIBLE cell) | fraction of failures that are in-envelope | zero contradictions |
| E7 | T1-E | PS rows 16–20 as measured statements | full PS grid | per-row pass rate with interval, per population | FPS core/wall | each row reported with population and interval |
| E8 | Held-out | Does CGT generalise to unseen real footage? | sealed real_0009–0011, once, frozen evaluator | truth-verified lock retention vs Phase 2 baseline | detection, centroid, reacquisition, FPS | report as is — no gate, no re-tuning afterwards |
| E9 | Impulse hardening | Can S&P be handled at ≥ 20 FPS? | S&P 5/10/15 % × 20 seeds | wrong-target frames | core FPS | no wrong target at 10 %; core ≥ 20 FPS |
| E10 | T2-1 (optional) | Does a covariance handoff rule reject stale-but-centred tracks? | synthetic handoff scenarios with alignment/delay faults | false handoffs at equal availability | — | fewer false handoffs than fixed-pixel rule |
| E11 | T2-3 (hardware) | Is the physical loop stable with measured parameters? | stationary, slow, moderate laser on the rig | stationary RMS; end-to-end latency | lead_fraction sweep | stable at chosen lead; values replace ASSUMED ones |

## 4. Metric definitions (reuse existing where they exist)

| Metric | Definition | Where it exists |
|---|---|---|
| Acquisition time | run start → first entry to TRACKING that the scorer confirms within lockExit | Phase 2 protocol "truth-verified acquisition" |
| Reacquisition time | (a) loss → re-lock, and (b) visibility return → re-lock; both reported | synthetic MP4 fixture already reports both |
| Tracking error | per-frame distance of truth beacon image from boresight, while TRACKING; mean / RMSE / P95 / max | Phase 0 `truthPointingErrorPx`, `locked_truth_pointing_px` |
| Centroid error | detector centroid vs truth, visible frames only | `centroidErrorPx` |
| Target loss | missed visible frames / visible frames; separately post-acquisition state loss | Phase 2 |
| Lock retention | TRACKING frames / frames after first lock (state) and truth-verified variant | Phase 2 |
| Accepted-true-detection rate | detections within 20 px of truth that the estimator accepted / such detections | **new** (T1-A) |
| False-lock event | a run of ≥ 3 TRACKING frames with truth error > lockExit or on a non-target | HW report definition, extend to web |
| NIS consistency | share of 30-frame windows with mean pre-gate joint NIS inside [1.35, 2.78]; across seeds, per-epoch mean NIS vs χ² interval | **new** |
| NEES (sim) | eᵀP⁻¹e with truth state; per-epoch average across seeds vs χ² interval | **new** |
| FPS | core (detect+track+control) and wall (incl. decode/report) | Phase 0 `processingFps`, `wallThroughputFps` |

## 5. Evidence artefacts to produce

1. `campaign/<build-hash>/summary.json` + `summary.md`: per-cell outcomes, intervals, feasibility labels, paired deltas.
2. Failure index: each failed run → run ID, first failing frame, reason code, feasibility label; opens in dashboard history.
3. Envelope map image per default config (acquisition-feasible region over the 2000×2000 screen; jitter floor curve; warm-search horizon curve).
4. NIS/NEES reliability table across seeds.
5. Held-out table (E8) beside the Phase 2 baseline.
6. Updated compliance-matrix rows with links to the above, never PASS without a population.

## 6. What would falsify the dark-horse thesis

- E1 shows acceptance rises but false locks rise with it → the identity gate is too loose; the thesis "physics decides identity" fails at the chosen margin.
- E4 shows no difference between current, predicted-centre and covariance-bounded search → uncertainty-driven search is not worth it here; ship the simplest and say so.
- E6 finds contradictions → the analytic envelope is wrong and must be fixed or withdrawn.
- E8 shows no held-out gain → the real-video lock losses have another cause (e.g. core-shape rejection at high speed, seen on real_0010); report it.

Each of these is an acceptable, reportable outcome. None is to be hidden by re-tuning on the evaluation set.

# Phase 4D — competitor capability integration (Phase 6)

**Source:** `docs/PHASE4B_COMPETITOR_CAPABILITY_LEDGER.md`: 35 rows, 0 MUST INTEGRATE, 8 STRONG CANDIDATE after the integration review.

**Rules applied:**
- No competitor code was copied; every integration is an independent reimplementation.
- A capability is integrated only if it materially improves acquisition, designated-target handling, benchmark correctness, observability or reporting, and only after it is **measured**.
- Nothing is integrated because a competitor has it.
- Defaults are unchanged; every new capability is opt-in.

## 1. Decisions

| Ledger capability (source) | Phase 4D decision | What was built | Evidence |
|---|---|---|---|
| **Freeze the scan on the first candidate, confirm on a still camera** (Aurya, no licence; ledger C1) | **INTEGRATED, opt-in** (`cgt.candidate_hold_frames`; N = 9 pre-registered) | Supervisor hold on an accepted, not-yet-confirmed detection. Releases after 2 frames without one, refractory 15 frames. The state machine, thresholds and lock definition are unchanged (`docs/phase4d/hold/CHANGES.md`). | **Why now:** the Phase 4B review set it aside because the detection seemed fine at the time. Phase 4C A3 P1 then showed a pile-up of accepted-but-unconfirmable frames, predicted 16 / 16, which this hold targets directly. Measured: **BETTER**, +6.3 pp P(≤ 2 s), −1.33 s RMST, +8.6 pp within 15 s (entry 4D-2; `docs/PHASE4D_SEARCH_COMPARISON.md` §2). |
| **Two labelled acquisition metrics: cold start and from first visibility** (SAT, MIT; ledger C1) | **INTEGRATED** (reporting) | The simulation `performance_report` gains `first_visible_s` and `acquisition_from_first_visible_s`. Cold `acquisition_time_s` stays the primary PS-16 number. | Phase 4C P2 showed the gap: cold 9–22 % vs 91–99 % from first visibility. The fields are checked against the run's NDJSON (`hold-cap-selfcheck`, 5 / 5). |
| **Pipelined video decode / processing** (SAT idea; internal profile) | **Already integrated** (Phase 4C FPS-1) | Seek of frame i + 1 overlaps the worker on frame i, frame-exact | Benchmark Lab 14.2 → 29.6 FPS (MEASURED) |
| **Several beacons and a designated target** (SAT, MIT; Lakshya; REC-B2) | **EXPERIMENTAL, off by default** (Phase 7) | O1 plus cue-directed acquisition plus runtime re-designation | `docs/phase4d/multibeacon/MB_RESULTS.md`; see `docs/PHASE4D_FINAL_STATUS.md` E |
| **Adaptive acquisition FOV, search wide / track narrow** (ANVESHA, no licence) | **NOT INTEGRATED** (RESEARCH) | — | PS row 4: the FOV is "User-defined, Default 4° × 3°", a user setting. The PS does not provide for the system changing it during a run. N1 stage 1 (CALCULATED): 1.5 × FOV lifts the blind ≤ 2 s ceiling 44 → 72 %. |
| **Photometry-conditioned streak acceptance** (HORIZON, MIT; ledger C2) | **REJECTED** after a test | (Phase 4C B2) | eval-03: figure8_psmax detection and loss worse; failed rule 3 |
| **Joint position × detectability belief; Pd-rate look planner** (ANVESHA) / **belief map** (HORIZON) | **Existing equivalent tested** | OptiTrack's uncertainty-aware `greedy` planner, with the PS's uniform prior | Phase 4 arm C, `docs/PHASE4D_SEARCH_COMPARISON.md` |
| **Step-and-stare boustrophedon** (AstraLock-X, MIT) | **NOT INTEGRATED** | — | Its benefit (near-stationary frames for confirmation) is delivered more cheaply by the candidate hold, which stops only when there is a candidate. A step-and-stare pays the stop on every cell. |
| **IMM with a coordinated-turn model** (SAT, SanskaarUndale21) | **NOT INTEGRATED** (RESEARCH, unchanged) | — | The curved-occlusion failure is the coast window, not the motion model (Phase 4B C6; eval-03 E1 / E2) |
| **In-gate low-confidence rescue** (PseudoStar) | **REJECTED** | — | PS-max misses are 91.5 % gate-limited and 1.5 % SNR-limited (eval-03 G1). A rescue inside a too-small gate cannot help. |
| **Truth-derived cues, truth-rendered extra sensors, bounded spawns** (several) | **REJECTED** | — | Truth leakage. These are the routes by which competitors report ≤ 2 s from a random start (ledger §6). |

## 2. What was not integrated and why it matters

**The ledger's main cross-cutting finding still stands:** every competitor reporting ≤ 2 s blind acquisition uses one of four routes:
- a truth-derived cue;
- an extra truth-rendered sensor;
- a wider FOV;
- a spawn near the boresight.

Phase 4D's feasibility engine quantifies the same fact for OptiTrack. For 54–99 % of random starts, no tested policy can even bring the beacon into view in time (`docs/PHASE4D_ACQUISITION_MODEL.md` §4.4).

## 3. Files

- Hold, speed cap and report fields:
  - the patch: `docs/phase4d/hold/HOLD.patch`;
  - its checks: `docs/phase4d/hold/checks/`, and `docs/phase4d/hold/merge-*.txt` (after merging into this tree: build 0, self-check 5 / 5, darkhorse-check 48 / 48).
- Multi-beacon: `docs/phase4d/multibeacon/`.

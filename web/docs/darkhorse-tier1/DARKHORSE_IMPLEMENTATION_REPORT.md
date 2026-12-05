# Dark-Horse Tier 1 — Implementation Report

Date 2026-09-29. Implementation clone `~/SIH-Optical-Tracking-Phase1/DARKHORSE-TIER1-IMPL/optitrack-web`, branch `darkhorse/tier1`. The original repositories, CAD, firmware, the OptiTrack-HW release, the historical evidence folders and the sealed held-out data are untouched.

Labels: **MEASURED** (a property of this software on this machine), **SIMULATED** (closed-loop runs of the virtual system), **DERIVED** (analysis under stated assumptions), **ASSUMED** (a value not measured), **UNKNOWN**. No simulated number is called a measurement of a physical system.

## 1. Baseline

| Item | Value |
|---|---|
| Source | APFS clone of `~/Projects/OptiTrack-RED-DEMO-phase2-20260925T194354Z` (Phase 1A/1B/2/2.5 working tree) |
| Baseline commit | `4e1a35f` (parent `f310d486`) |
| Engine id at baseline | `fsoc-922bfafc9da9e05b` (same as the Phase 2 README) |
| PS default config hash | `96a0b885…` (`evidence/baseline/BASELINE_FINGERPRINT.json`) |
| Historical evidence | `docs/implementation` (868 files) and `docs/audit` (437 files) hashed at start; re-hashed at release (§12) |
| Regression at baseline | 15 PASS; 1 FAIL pre-existing (`fsoc-ml-shadow-check` 7/17: its trained fixture is not in the repository); 4 SKIPPED (fixtures from an earlier session, a pre-sprint snapshot, a comparison utility, and the external media volume) |
| Golden hashes | 5 configurations (PS linear; PS jitter + noise; PS occlusion + haze + platform; PS S&P + median; legacy figure-8 + jitter), per-frame non-timing projection, computed from a pristine worktree of `4e1a35f` |

## 2. Changes

| Area | Files | What changed |
|---|---|---|
| Shared loop | `src/backend/sim-run.ts` (new), `worker.ts` | The worker's simulation loop moved verbatim into a pure module, so backend, campaign and browser A/B run one loop |
| Fingerprint | `src/backend/fingerprint.ts` (new), `manager.ts` | Engine identity computed in one place; the campaign extends it with the Dark-Horse modules |
| T1-A estimator | `src/sim/estimator.ts`, `config.ts`, `reasons.ts` (new) | Physical identity gate; joint pre-decision NIS; windowed covariance-matching R̂ gated by innovation whiteness; fading-memory manoeuvre scaling; bounded Q; consistency monitor; joint axis decision |
| T1-B supervisor | `src/sim/stateMachine.ts` | Time-based dwell; estimate-based lock with an over-confidence guard; 2-frame miss tolerance; reason codes on every transition (baseline branch unchanged) |
| T1-C search | `src/sim/engine.ts`, `controller.ts` | Posterior retention; P(in FOV) warm-search trigger; coverage spiral over the 99 % ellipse with time-to-cover; cold fallback to the existing spiral |
| T1-D envelope | `src/sim/envelope.ts` (new) | Analytic feasibility per PS row with units, assumptions and hand-checked tests; conditional occlusion bounds |
| T1-E campaign | `src/backend/darkhorse.ts` (new), `scripts/fsoc-darkhorse-{campaign,verify,replay,report}.mjs`, `configs/darkhorse-*.json` | Paired runs with a physics-fingerprint guard; pre-registered plan; raw logs; verdicts from logs only; Clopper–Pearson; paired bootstrap; failure records; replay; recompute & verify |
| Step-1 perception | `src/sim/detector.ts`, `imageSynth.ts` | Smear-aware geometry test; rectangular targets; ROI median with impulse detection |
| Step-1 PS semantics | `src/backend/schema.ts`, `pixels.ts` | Optional `target.height_px`, `jitter_semantics`, `atmosphere_contrast/veil_dn`, `detector_smear_tolerance_px`, `preprocess: median3_roi`, `tracker_policy`, every `cgt.*` parameter — all optional, so existing configs and hashes are unchanged |
| Video path | `src/lib/fsoc-scout/video-tracker.ts`, `video-observation.ts`, `worker.ts` | CGT estimator and time-based association lock for MP4/camera input |
| API | `src/backend/darkhorse-routes.ts` (new), `server.ts` | Campaign listing, summary, failures, run replay data, recompute & verify, envelope |
| UI | `src/components/mission/DarkHorse{AB,Evidence}Workspace.tsx` (new), `app/dashboard/page.tsx` | Two dashboard modes: CGT A/B and Evidence |
| Delivery | `packaging/*`, `docs/USER_MANUAL.md`, `docs/TECHNICAL_REPORT.md` | Launcher, manual, technical report |
| Tests | `scripts/fsoc-darkhorse-check.mjs`, `fsoc-darkhorse-golden.mjs`, `fsoc-regression-all.mjs` | New suite; goldens; one command for all suites |

### Decisions made from dev-seed evidence (seeds 1000+, never the confirmation seeds)

| Finding (dev) | Evidence | Decision |
|---|---|---|
| Square target never detected while the camera slews | Beacon in view 113 frames, 0 detections; geometry-free detector finds it every frame | Smear-aware geometry test (Step-1), both arms; hardening stratum measures it |
| 45 envelope contradictions on PS-18 | All runs acquired after the scheduled occlusion | Occlusion bounds made conditional on first lock before the outage |
| Warm search started when the 99 % ellipse exceeded the FOV lengthened 1 s reacquisitions (1.03 → 1.60 s) | dev smoke | Hold the prediction; start warm search only when P(in FOV) < 0.5 |
| Shrinking Q when under-confident: 8 false locks under platform motion, nominal ≤ 10 px passes 53 → 47 % | `dev-tuning/sweep-1` | Rejected (default `q_scale_min` = 1) |
| Raising Q when over-confident pinned Q at 16 with an under-estimated R̂ | unit test on model-matched truth | Removed: over-confidence is R̂'s job |
| Hardware-style additive manoeuvre inflation: ~5 % false manoeuvre flags at 3 px noise | unit test | Replaced by bounded fading-memory scaling |
| 30-frame R̂ window: 39–86 % consistent windows | model-matched sweep | 60-frame window (69–93 %), with its derived band |
| Lag read as noise under platform motion: 122 NOISE_ADAPT frames, 4 false locks | dev-v2 | Whiteness gate (lag-1 ρ ≤ 0.4) — false locks 15 → 4, equal to baseline, in `dev-tuning/sweep-2` |
| One false-lock number mixed wrong-target and pointing errors | combined-max trace: detections on the beacon, LOS 40–120 px off | Metric split: wrong-target (stop-rule quantity) vs pointing |
| CGT relocked 0.16–0.17 s later than baseline after the beacon reappeared | dev-v2 and `dev-tuning/sweep-3`: the early warm trigger (P(in FOV) < 0.5) moved the camera off a still-good prediction | Default: hold the prediction to the coast limit (trigger 0); relock penalty → +0.02 s [−0.02, 0.06] |
| Covariance-bounded vs predicted-centre warm search | identical in dev-v1, dev-v2 and sweep-3 | Stop rule applied: the simpler predicted-centre spiral is the default; covariance kept as a campaign arm |
| First confirmation run (confirm-v1, engine `fsoc-18e8a3722dd46532`) | halted at 642/3140 runs when the dev-v2 analysis above found the relock defect | No confirmation outcome was inspected; partial folder kept with `HALTED.txt`; confirm-v2 re-run on the fixed engine with the same fresh seeds |

## 3–10. Results (confirmation campaign `confirm-v2`, SIMULATED)

**Population.** 99 cells, 3,380 runs: every cell × every seed × every arm, with confirmation seeds 50000+ never used for tuning.

- **Scenario:** PS profile, 15 s runs, random initial target position in the 2000×2000 scene. Detector smear tolerance 24 px in all arms except the pristine hardening arm.
- **Seeds:** 10 per cell; 20 for the jitter and occlusion strata.
- **Engine:** `fsoc-220b710ae742cd8f`; the release engine `fsoc-278e7d94de821852` reproduces 57/57 stratified runs bit-for-bit (`evidence/checks/engine-equivalence.json`).
- **Pre-registration:** `plan.json` (cells, seeds, arms, success rules) was written before the first run.
- **Recompute & verify:** VERIFIED, 3,380 raw logs, 0 differences.
- **Envelope contradictions:** 0.
- **Full tables:** `evidence/confirm-v2/tables.md`.

Success rules, as in the pre-registered plan:

- **PS-16:** first TRACKING ≤ 2 s.
- **PS-17:** maximum truth pointing error while TRACKING ≤ 10 px.
- **PS-18:** post-acquisition non-TRACKING time < 5 %.
- **PS-19:** every loss-to-relock ≤ 1 s (N/A without a loss).
- **PS-20:** core processing ≥ 20 FPS.

Never acquired = FAIL on PS-16/17/18.

### 3. T1-A — two-gate association, adaptive noise, consistency

Jitter stratum (4 motions × 20 seeds per level, paired):

| Jitter | Arm | Loss < 5 % pass | Accepted true detections | TV lock % (median) | Max error while TRACKING (median px) |
|---|---|---|---|---|---|
| 0 | baseline / CGT | 56 % / 56 % | 100 % / 100 % | 23.6 / 23.6 | 7.2 / 7.0 |
| ±5 | baseline / CGT | 0 % / 56 % | 61 % / 100 % | 0.0 / 23.3 | 19.8 / 12.7 |
| ±10 | baseline / CGT | 0 % / 56 % | 33 % / 100 % | 0.0 / 18.4 | — / 20.4 |
| ±15 | baseline / CGT | 0 % / 50 % | 29 % / 100 % | 0.0 / 3.6 | 42.1 / 27.4 |
| ±20 | baseline / CGT | 0 % / 41 % | 28 % / 100 % | 0.0 / 0.0 | — / 35.1 |
| ±20 bounded-step | baseline / CGT | 0 % / 50 % | 30 % / 100 % | 0.0 / 3.1 | 40.7 / 40.0 |

Paired across the stratum (440 pairs):

- **Loss < 5 %:** +42 points [37, 47].
- **Truth-verified lock:** +21.2 points [18.5, 24.0].
- **Wrong-target locks:** Δ 0.00.

PS-17 cannot pass above ±7 px for either arm. The DERIVED jitter floor (sup J·√2) exceeds 10 px there, and those cells are labelled INFEASIBLE_UNDER_ASSUMPTIONS in 520 runs.

Unit checks (`scripts/fsoc-darkhorse-check.mjs`):

- The pre-decision joint NIS equals νᵀS⁻¹ν.
- R̂ converges to the ±10 px jitter variance (5.6 px vs uniform σ 5.77 px) and is capped at 16 px.
- Whiteness: ρ −0.27 for white noise (R̂ grows); ρ 0.99 for a lagged sway (R̂ stays ≈ 0 and Q rises, bounded at 16×).
- The consistency monitor reports 81 % CONSISTENT windows on model-matched truth, and UNDERCONFIDENT for a zero-acceleration target under q = 2.4.
- Glint distractor: 0 false locks.
- Video path: a ±12 px jittered recording holds 0 % lock with the baseline vs 98 % with CGT.

### 4. T1-B — estimate-based, time-based lock

- Lock time is identical at 30 and 60 Hz (0.367 s vs 0.367 s). A large σ blocks lock; hysteresis holds between lock-enter and lock-exit.
- Every emitted reason and decision belongs to the shared vocabulary.
- **Wrong-target locks: 0 in every stratum and arm.** Pointing locks (right beacon, line of sight beyond lock-exit): 1, CGT platform stratum.
- Nominal, rectangle, noise and atmosphere strata: CGT = baseline (paired Δ 0 on every row). The CGT supervisor does not change behaviour where nothing is wrong.

### 5. T1-C — reacquisition from the retained posterior

| Occlusion | Arm | Reacq ≤ 1 s pass | Loss < 5 % pass | Median max loss-to-relock (s) | Median recovery after reappearance (s) |
|---|---|---|---|---|---|
| 0.25 s | baseline / CGT | 100 % / 100 % | 56 % / 56 % | 0.27 / 0.20 | 0.03 / 0.03 |
| 0.5 s | baseline / CGT | 100 % / 100 % | 34 % / 46 % | 0.53 / 0.47 | 0.03 / 0.03 |
| 1 s | baseline / CGT | **0 % / 100 %** | 14 % / 14 % | 1.03 / 0.97 | 0.03 / 0.03 |
| 2 s | baseline / CGT | 0 % / 0 % | 14 % / 14 % | 2.57 / 1.97 | **0.57 / 0.03** |
| 3 s | baseline / CGT | 0 % / 0 % | 14 % / 14 % | 3.80 / 3.73 | 0.80 / 0.80 |
| 5 s (past the coast limit) | baseline / CGT | 0 % / 0 % | 21 % / 21 % | 6.57 / 6.50 | 1.07 / 1.07 |

Paired across the stratum:

- **Reacq ≤ 1 s:** +17 points [12, 22] (n = 197 pairs with a loss).
- **Recovery after reappearance:** −0.01 s [−0.03, −0.00].
- **Wrong-target locks:** Δ 0.

Two honest caveats:

- **The 1 s "0 % → 100 %" is definitional.** The 2-frame miss tolerance starts the loss clock later: 0.97 s vs 1.03 s. Recovery after reappearance is identical.
- **The real gain is at 2 s outages.** CGT relocks 0.03 s after the beacon returns vs 0.57 s.
- **Warm search:** the covariance-bounded and predicted-centre variants are **identical** on all 480 runs, so the stop rule keeps the simpler predicted-centre default.

With q = 2.4 deg²/s³ the posterior outgrows the screen by the 2.6 s coast limit. The measured benefit of T1-C is the hold, not the search.

### 6. T1-D — PS feasibility envelope

| Row | FEASIBLE | UNKNOWN | INFEASIBLE_UNDER_ASSUMPTIONS | FEASIBLE and measured FAIL | Contradictions |
|---|---|---|---|---|---|
| PS-16 acquisition | 116 | 3,264 | 0 | 23 | 0 |
| PS-17 tracking error | 2,000 | 860 | 520 | 1,017 | 0 |
| PS-18 target loss | 0 | 2,963 | 417 | — | 0 |
| PS-19 reacquisition | 0 | 3,061 | 319 | — | 0 |
| PS-20 processing | 0 | 3,380 | 0 | — | 0 |

- **Hand-checked values:** focal length 9163.6 px; 10 px = 0.0625°; screen 12.46°; jitter floor 16.33 px RMS / 28.28 px peak at ±20; ideal 2 s coverage 45 % of the screen; coast σ(1 s) = 0.894°.
- **Envelope cost:** 7 µs per evaluation.
- **PS-17 "FEASIBLE and measured FAIL" (1,017):** mostly never-acquired runs, which fail PS-17 by rule, plus the platform strata. These are tracker/search failures, not analysis errors.
- **The dev campaign found and fixed one envelope defect.** Occlusion bounds are *conditional* on lock preceding the outage; 45 dev contradictions → 0.

### 7. T1-E — paired campaign, replay, recompute & verify

- The pairing guard refuses a comparison when physics, engine or seed differ (unit test).
- Arms see identical exogenous streams (per-frame truth, jitter and occlusion asserted equal).
- Clopper–Pearson matches known values: 0/10 → [0, 0.3085]; 5/10 → [0.1871, 0.8129]; 59/59 → lower 0.9394.
- **Replay:** three sampled confirmation failures replay IDENTICAL with their first failing frame and envelope reason (`evidence/checks/replay-*.txt`). The Evidence mode re-simulates a failure in the browser to its failing frame.
- **Recompute & verify:** 0 differences across 3,380 logs. A tampered verdict is detected (unit test).

### 8. Paired A/B evidence summary (CGT − baseline, mean over seeds, 95 % bootstrap)

| Stratum | Pairs | Loss < 5 % Δ | Reacq ≤ 1 s Δ | TV lock Δ | Wrong-target Δ |
|---|---|---|---|---|---|
| nominal | 120 | 0 [0, 0] | — | 0.0 | 0 |
| rectangle | 20 | 0 [0, 0] | — | 0.0 | 0 |
| noise | 160 | 0 [0, 0] | — | 0.0 | 0 |
| atmosphere | 100 | 0 [0, 0] | — | 0.0 | 0 |
| jitter | 440 | **+42 [37, 47]** | — | **+21.2 [18.5, 24.0]** | 0 |
| platform | 50 | +2 [0, 6] | — | +0.9 [0.0, 2.5] | 0 |
| occlusion | 480 | +2 [1, 3] | **+17 [12, 22]** | +0.1 [0.0, 0.2] | 0 |
| combined (moderate + max) | 40 | **+18 [8, 30]** | +50 [17, 83] (n = 6) | **+19.0 [10.3, 28.3]** | 0 |

**Step-1 hardening** (pristine strict detector vs hardened, both baseline tracker, 40 pairs):

- Loss < 5 %: +63 points [48, 78]; TV lock: +38.3 points [27.8, 48.7].
- The strict detector never detects the moving square: 0 % on every row.

**Salt-and-pepper 10 %** (both arms):

| Variant | Error and loss rows | Core FPS (median) | PS-20 pass |
|---|---|---|---|
| raw | 0 % | 65 | 100 % |
| full-frame median | 65 % | 17 | **0 %** |
| ROI median | 65 % | 34 | 60 % |

(Timing under 7 parallel campaign workers.)

### 9. Failure analysis

| Row | PASS | FEASIBILITY_FAIL | IN_ENVELOPE_FAILURE | ENVELOPE_CONTRADICTION | N/A |
|---|---|---|---|---|---|
| PS-16 acquisition | 95 | 0 | 3,285 | 0 | 0 |
| PS-17 tracking error | 1,251 | 520 | 1,609 | 0 | 0 |
| PS-18 target loss | 1,222 | 417 | 1,741 | 0 | 0 |
| PS-19 reacquisition | 293 | 319 | 38 | 0 | 2,730 |
| PS-20 processing | 3,272 | 0 | 108 | 0 | 0 |

**First-failure causes:**

- PS-16 never acquired within 15 s: 1,684.
- PS-16 acquired after 2 s: 1,601.
- PS-18 loss > 5 %: 51.
- PS-17 error > 10 px: 15.

**Acquisition from a random start is the dominant failure, and it is shared by both arms.** Both arms use the same cold spiral. 1,696 of 3,380 runs acquired within 15 s (median 5.33 s). The envelope's ideal-sweep bound, ≤ 45 % of the screen in 2 s, explains why no tracker change can move it much. The next lever is the search pattern, not the estimator.

**Overall PASS** (all five rows) is 0–1 % in every stratum for both arms, driven by PS-16. It is reported as it is.

### 10. PS feasibility — what the envelope says about the PS thresholds (DERIVED)

- **PS-16:** ≤ 2 s acquisition from an arbitrary start is not generally reachable at 5 °/s with a 4°×3° FOV. It is FEASIBLE when the target starts inside the FOV (116 runs; 93 passed, 23 failed).
- **PS-17:** "max ≤ 10 px" is unreachable for independent jitter above ≈ 7 px; the RMS form becomes unreachable above ≈ 12 px.
- **PS-18/19:** an occlusion after lock forces ≥ (D − tolerance)/(T − t_lock) loss and ≥ D − tolerance + dwell reacquisition. So a 1 s outage cannot satisfy "reacquisition ≤ 1 s" under the loss-start definition. Measured after the beacon returns, both trackers recover in 0.03 s.
- **PS-20:** measured only.

## 11. Runtime performance (MEASURED on this machine; Apple M2, Node 24.13.1; timing-dependent)

| Quantity | Value |
|---|---|
| Core processing FPS per campaign run (7 parallel workers) | min 12 · p5 39 · median 129 · p95 191. 108/3,380 runs below 20 FPS: all are full-frame-median S&P cells (~17 FPS) or combined-max (~16 FPS) |
| Nominal PS scenario (median core FPS) | ~190–205 |
| Jitter / occlusion / platform (median core FPS) | ~122–150, both arms alike (CGT per-frame overhead is not visible at this resolution) |
| Single run in the release regression (PERF test, ±10 px jitter) | baseline 254 FPS, CGT 300 FPS (CGT locks and segments the smaller ROI) |
| Envelope evaluation | 7 µs per call |
| Campaign runtime | 3,380 runs in 2,158 s (7 workers) |
| Recompute & verify | 3,380 raw logs rebuilt and compared in 6.0 s wall (CLI) |
| S&P 10 % handling | full-frame median ~17 FPS (fails PS-20); ROI median ~34 FPS; raw ~65 FPS but loses the beacon |

No network dependency was added to the live loop. No ML model was added.

## 12. Regression status

| Suite | Baseline (`4e1a35f`) | Release (`ae95a6d`+) |
|---|---|---|
| Phase 1A contract | 9/9 PASS | 9/9 PASS |
| Phase 1B contract | 13/13 PASS | 13/13 PASS |
| PS regression (HTTP) | 18/18 PASS | 18/18 PASS |
| frame-source, green-p0, green-live, flashlight, red-profile, cloud-tracker, stream-payload, live-camera, backend, backend-edge, real-laser, backend-restart | PASS | PASS |
| ml-shadow | FAIL 7/17 (fixture missing) | FAIL 7/17 (unchanged, same cause) |
| mp4-p0, sih-p0, performance-preview, phase2a-mp4 | SKIPPED (external fixtures / media volume) | SKIPPED (same) |
| Dark-Horse suite (new) | — | **31/31 PASS** |
| Baseline policy bit-identity (5 goldens, inside the suite) | reference | IDENTICAL |
| Typecheck (`tsc --noEmit`, whole project) | — | exit 0 |
| Production frontend build | — | PASS (implementation clone and clean copy) |
| Headless UI check (A/B, Evidence, verify, replay) | — | 7/7 PASS |
| Clean install (fresh `git archive` + `npm ci`) | — | PASS: backend build, Dark-Horse 31/31, Phase 1A 9/9, Phase 1B 13/13, verify of confirm-v2 0 differences, production build |
| Historical evidence (`docs/implementation`, `docs/audit`) | hashed | unchanged (`evidence/checks/historical-evidence-unchanged.json`) |

One regression appeared during the work and was fixed before release. The cloud tracker serialises estimator state and rejects non-finite numbers, and the new estimator fields had NaN defaults. The fix made them finite. The release engine then reproduced 57/57 sampled confirmation runs bit-for-bit.

## 13. Delivery status

| Deliverable | Status | Where |
|---|---|---|
| Standalone executable (DEL-01) | **PARTIAL**: one-command launcher + macOS double-click, TESTED on macOS; needs Node.js; no bundled binary; Linux/Windows NOT TESTED | `source/packaging/` |
| Source code, modular and documented (DEL-02) | Done for the Dark-Horse modules (headers state units, assumptions and labels) | `source/src/` |
| Technical report (DEL-03) | Written; §8 points to this report for the numbers | `docs/TECHNICAL_REPORT.md` |
| User manual (DEL-04) | Written: install, start, modes, every parameter, tools, reports | `docs/USER_MANUAL.md` |
| Performance log (DEL-05) | Existing automatic reports unchanged; campaign adds per-run raw logs and verdicts | backend `/api/runs/:id/report`; `evidence/confirm-v2/` |
| Reproducible setup / clean install | TESTED on macOS (§12) | `README.md` |
| Demo video (optional) | Not produced | — |

## 14. Known limitations

1. **Simulation only.** Every tracker result here is SIMULATED on the PS profile (2000×2000 scene, 640×480, 4°×3°, 30 fps, 5 °/s, square 10 px unless stated), in 15 s runs from a random start. The PS default run length is 60 s, so absolute rates do not transfer to other durations.
2. **Acquisition from a random start is physically capped** (DERIVED ≤ ~45 % of the screen searchable in 2 s). Both trackers use the same cold spiral, so PS-16 pass rates are search-limited, not tracker-limited.
3. **The PS-19 gain is partly definitional.** CGT's 2-frame miss tolerance starts the loss clock 2 frames later. The recovery-after-reappearance metric is therefore reported beside it (§5).
4. **Warm search has no measured benefit in the PS scenarios.** With q = 2.4 deg²/s³ the posterior outgrows the screen by the coast limit, so the hold, not the search, carries T1-C.
5. **Pointing false locks.** Under platform motion and maximum jitter, both arms can report TRACKING while the line of sight exceeds lock-exit for up to the 0.4 s unlock dwell. These are separated from wrong-target locks.
6. **R̂ adaptation adds 1–2 % false manoeuvre flags** on model-matched synthetic truth (vs ~0.1 % ideal). The fading-memory response to them is bounded.
7. **Video path not tested on real footage.** CGT for MP4/camera is verified only on synthetic jittered recordings. The sealed real clips (real_0009–0011) could not be re-run: the external media volume is not mounted. No evaluator Benchmark-2 data exists.
8. **Timing.** Processing FPS was measured on one Mac (Apple M2, Node 24.13.1) with parallel campaign workers and unrelated load. It is a lower-bound indication, not a qualification.
9. **Packaging.** DEL-01 is a launcher that needs Node.js; a bundled binary is not built. Linux/Windows are NOT TESTED.
10. **Pre-existing test gaps.** The ML-shadow suite still fails 10/17 for want of its trained fixture, and four legacy suites are skipped for missing external fixtures (see §12).

## 15. Hardware remaining work

Unchanged by this phase; no hardware was touched. The OptiTrack-HW path (`SOFTWARE-FINAL-SOFTWAREONLY`, release `1.0.0-softwareonly`) still needs:

1. Flashing the Codex ESP32 firmware and bench bring-up.
2. Servo calibration and camera-measured servo characterisation (`servo_setup.py characterize`).
3. Camera calibration on the assembled gimbal (`calibrate.py s t w`).
4. Measured serial and end-to-end latency, then enabling aim-ahead gradually.

GPIO assignments, the firmware and the Codex protocol are unchanged. The CGT logic has not been ported to the Python tracker; the existing HW tracker already had the identity gate and manoeuvre inflation that inspired T1-A.

## Final Dark-Horse checklist

```
CORE TRACKER PRESERVED:  YES   (baseline policy bit-identical to 4e1a35f on 5 golden configs; legacy suites as at baseline)

T1-A IMPLEMENTED:        YES
T1-B IMPLEMENTED:        YES
T1-C IMPLEMENTED:        YES   (hold + warm/cold; warm search shows no measured benefit in PS scenarios)
T1-D IMPLEMENTED:        YES
T1-E IMPLEMENTED:        YES

PAIRED A/B:              PASS  (physics-fingerprint guard; identical exogenous streams; 3,380-run confirmation)
NIS CONSISTENCY:         PASS  (pre-decision joint NIS; 60-frame monitor, derived band; 81 % consistent on model-matched truth)
ADAPTIVE R/Q BOUNDS:     PASS  (R-hat <= 16 px, whiteness-gated; Q in [1, 16]; unit-tested)
TIME-BASED LOCK:         PASS  (same lock time at 30 and 60 Hz; 0 wrong-target locks in 3,380 runs)
POSTERIOR RETENTION:     PASS  (posterior kept to the coast limit; relock after 2 s outages 0.03 s vs 0.57 s)
WARM SEARCH:             PASS  as implemented and tested; covariance vs predicted-centre tied -> predicted-centre default (stop rule)
COLD SEARCH:             PASS  (existing spiral, identical to baseline; WARM_EXPIRED fallback tested)
FEASIBILITY ENVELOPE:    PASS  (hand-checked; 0 contradictions in 3,380 runs after the conditional-bound fix)
FAILURE REPLAY:          PASS  (CLI replay IDENTICAL; dashboard re-simulation IDENTICAL)
RECOMPUTE & VERIFY:      PASS  (3,380 raw logs, 0 differences; tamper detected in test)

OLD REGRESSION SUITE:    PASS  (same results as baseline: 15 pass, ml-shadow 7/17 pre-existing, 4 skipped for external fixtures)
NEW DARK-HORSE SUITE:    PASS  (31/31)
CLEAN INSTALL:           PASS  (macOS; Linux/Windows NOT TESTED)

REAL HARDWARE TOUCHED:   NO
ESP32 FLASHED:           NO
SERVOS CONNECTED:        NO
```

PS compliance is not claimed. On the declared population, overall PASS of all five PS rows is 0–1 % for both arms. That is driven by acquisition ≤ 2 s from a random start, which the envelope shows is not generally reachable at 5 °/s.

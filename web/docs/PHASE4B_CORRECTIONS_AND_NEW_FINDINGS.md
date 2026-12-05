# Copy of docs/phase4b/CORRECTIONS_AND_NEW_FINDINGS.md

This copy exists because the Phase 4C brief cites this path. **Canonical file: `docs/phase4b/CORRECTIONS_AND_NEW_FINDINGS.md`** (verbatim copy below, taken 2026-10-02 at the start of Phase 4C; Phase 4C findings are recorded in `docs/phase4c/CORRECTIONS_4C.md`).

---

# Phase 4B — corrections to earlier evidence and new findings (append-only)

**Rule:**
- Earlier reports are not rewritten. Each entry names the earlier claim, the new evidence, and which downstream conclusions become unsupported.
- Each entry carries the date, the source, how it was verified, and what is affected.

---

## C1 (2026-10-02). The simulator caps the rendered motion smear at 24 px; this is undocumented

- **Source:** found by the Phase 4B acquisition literature strand (`docs/phase4b/raw/LIT_ACQUISITION_SMEAR.md` §d.5, E2).
- **Verified directly in code:** `src/sim/engine.ts` L311–318 computes `smear = 0.6 × (per-frame image motion)` and rescales any smear vector longer than 24 px to 24 px.
- **Not documented** in `src/backend/disturbance-contract.ts` L47, the A/B protocol or the A/B results.

**Consequence for the Phase 4A acquisition A/B** (`docs/phase4a/acquisition-ab/AB_RESULTS.md`):

| Stratum | Effect |
|---|---|
| **5 °/s** | Physical smear 0.6 × 26.7 ≈ 16 px (14–18 px with target motion), under the cap. **Results unaffected.** |
| **10 °/s** | Physical smear ≈ 29–32 px, rendered as 24 px. The 10 °/s results were obtained against **under-rendered smear**. |

**Conclusions this makes unsupported:**
1. "Derived vs 24 px: no difference (+0.02 s [0.00, 0.05])" is **unsupported at 10 °/s**. With smear capped at 24 px, a 24 px tolerance always suffices there, so the null difference may be an artefact of the cap.
2. "The derived tolerance (38 px at 10 °/s) is validated" is **unsupported**: it was never exercised against its own design smear.
3. The strict-vs-derived effect size at 10 °/s may be **underestimated** (the strict gate faced less smear than physical).

**Not affected:**
- the 5 °/s stratum;
- the GT-1 video results (separate renderer, `benchmarks/gt-ps-v1/render.py`);
- the lawnmower-vs-spiral comparison at 5 °/s.

**Required before any 10 °/s claim:** a pre-registered re-run with the cap raised or removed. That changes the physics fingerprint, so it is a new campaign, not a re-analysis. See `docs/PHASE4C_RESEARCH_EXPERIMENT_PLAN.md`, precondition P1 and experiment B1.

## C2 (2026-10-02). With the derived tolerance, ≤ 2 s acquisition is limited by the detection-to-lock handover, not by smear or coverage alone

- **Source:** Phase 4B acquisition strand §d.4.
- **Reproduced independently** (my own script, own definitions, read-only over the 3,168 raw logs in `docs/phase4a/acquisition-ab/runs/`).
- **Definitions:** true acceptance = accepted detection with centroid error < 20 px; lock = first TRACKING frame.

| Stratum, arm | P(true acceptance ≤ 2 s) | P(lock ≤ 2 s) | Median acceptance → lock (p90) |
|---|---|---|---|
| 5 °/s, CGT, strict gate, lawnmower | 9.1 % | 0.0 % | 0.68 s (0.87) |
| 5 °/s, CGT, derived, lawnmower | 18.2 % | 14.4 % | **1.10 s (1.17)** |
| 10 °/s, CGT, strict gate, lawnmower | 19.7 % | 0.0 % | 0.63 s (0.63) |
| 10 °/s, CGT, derived, lawnmower | 39.4 % | 12.1 % | **1.03 s (1.13)** |

These agree with the strand's numbers exactly.

**Where the time goes** (my split, derived arms):
- acceptance → ACQUIRING: 0.067 s;
- **ACQUIRING → TRACKING: 0.97–1.03 s**, against 0.367 s of nominal acquire + lock dwells;
- every frame in the handover is an accepted detection, so detection is not the limit.

**Mechanism (code):** the lock test is on the boresight error, `totalErr + k·σ < lockEnter` with `lockEnter = 0.11°` (`src/sim/config.ts` L134, `src/sim/stateMachine.ts` L206). With the derived tolerance, the beacon is first accepted a median **278–284 px (≈ 1.75°) from the FOV centre**, near the 320 px half-width edge. Lock therefore waits until the camera has pulled the beacon in to within 0.11°.

| Floor (DERIVED) | 5 °/s | 10 °/s |
|---|---|---|
| Actuator pull-in from 1.75° to 0.11° | ≥ 0.33 s | ≥ 0.16 s |
| Plus acquire + lock dwells (0.367 s) | **≈ 0.70 s** | **≈ 0.53 s** |
| Measured handover | 1.10 s | 1.03 s |

The ≈ 0.4–0.5 s excess is attributed, as a hypothesis, to the PID pull-in (it is not a time-optimal move).

**Contradiction recorded:**
- The strand inferred that ≈ 0.4 s of the handover is braking after a detection made at full slew.
- That is **not supported**: the 7 derived-arm runs at 10 °/s whose first acceptance happened with commanded speed ≤ 2 °/s still took a median **1.13 s**.
- The strict gate's shorter handover (0.63–0.68 s) is better explained by where it accepts: only when the camera is already slow and the beacon is nearer the centre (median 114–222 px).

**Counterfactual bound** (strand, CALCULATED from the same traces): with a nominal 0.367 s handover, P(lock ≤ 2 s) ≤ 15.9 % at 5 °/s and ≤ 31.8 % at 10 °/s. It is a bound, not a prediction.

**Implications:**
1. **The next acquisition lever is the pull-in, not the search pattern.** A time-optimal or proximate-time-optimal pull-in after the first confident detection is classical control prior art (dual-mode / PTOS-type servo design). It is **not novel**, but it is directly testable against the bound above (`docs/PHASE4C_RESEARCH_EXPERIMENT_PLAN.md`, experiment D2).
2. **Redefining "acquisition" to stop the clock at detection is not allowed.** The PS metric stays as implemented: time to lock.

## C3 (2026-10-02). The lawnmower promoted in Phase 4A is not reached by the default UI path

- **Code:**
  - the GUI default `trackerPolicy: "baseline"` (`src/lib/fsoc-scout/scenario-form.ts` L59);
  - the lawnmower is emitted only for CGT (L143–145);
  - the API default is baseline (`src/backend/worker.ts` L134) with spiral.
- **Consequence:** "promoted to the GUI PS form defaults" is true only after the operator selects CGT.
- **Not a measurement error.** It is recorded so that no document claims the lawnmower is "the default".
- **Resolution:** the default-tracker decision (a Phase 4A blocker), not a code change in Phase 4B.

## C4 (2026-10-02). PS-max "false-lock frames" on video are coasted predictions, not wrong-object locks

- **Source:** Phase 4B tracking strand (`docs/phase4b/raw/LIT_TRACKING_TBD_LATENCY.md`).
- **Checked independently** on the eval-02 per-frame records (`benchmarks/gt-ps-v1/results/eval-02/*_psmax/*.cgt.json`), for both the default and the full-frame paths, on all four PS-max videos.
- **Result:** no frame that is locked *and* has a detection lies more than 20 px from truth. The scorer counts 10–20 false-lock frames per video, so every one of them is a frame without an accepted measurement, i.e. a coasted prediction inside the 2-frame miss tolerance. This agrees with the scorer's definition: the reported position is the prediction when nothing was accepted.

**Consequence for the Phase 3/4A full-frame-search rule (rule 2):**
- It failed on the false-lock guard twice. The guard was **not** detecting wrong-object locks; it was counting coasted predictions that miss by more than 20 px under ±20 px/frame jitter.
- The rule itself stands as registered: it is not re-scored or relaxed post hoc.
- The *remedy space* changes, though. Confirmation logic (M-of-N / SPRT) on re-entry would not reduce these frames. What would is reducing coast error under jitter, or not reporting a locked position on coasted frames. Whether the latter is acceptable is a PS-semantics decision, not a tuning knob.

## C5 (2026-10-02). On PS-max video, CGT labels a large share of jitter as manoeuvres, and the video ROI ignores measurement noise

| Finding | Value (eval-02, my count) |
|---|---|
| `ACCEPT_MANEUVER` as a share of TRACKING frames | linear 15 %, circular 28 %, figure-8 45 %, random 13 % (default path); 6–26 % (full-frame path) |

**ROI sizing (code):** `src/lib/fsoc-scout/video-tracker.ts` L86 sets the detection-gate radius from the **state** σ only:
`clamp(max(σ_az, σ_el)/IFOV · scale · gateSigmaK + 10, gateMin, gateMax · scale)`.
It does not use the innovation covariance S = HPHᵀ + R that textbook gating uses.

**Interpretation:**
- The strand's hypothesis is that the ROI ignoring R̂ under jitter is a main cause of PS-max loss.
- It is a **HYPOTHESIS**, not yet measured. It is registered for Phase 4C (experiment H) with a rejection criterion.
- Treating bounded jitter as measurement noise (R ≈ J²/3), not as manoeuvre, is textbook estimation (not novel).

## C6 (2026-10-02). The figure-8 reacquisition failure (1.867 s) is the coast limit expiring, not a search failure

**Checked directly** on `benchmarks/gt-ps-v1/results/eval-02/figure8_clean/figure8_clean.ps-benchmark-local.cgt.json` (occlusion 5.0–6.0 s):

| Time (s) | State | What happens |
|---|---|---|
| 5.000 | TRACKING | Last lock before the occlusion |
| 5.067 | DEGRADED | Coast begins |
| 6.0 | DEGRADED | Beacon reappears; the coast gate does not contain it |
| 7.600 | SCANNING | Coast limit reached (5.0 + 2.6 s) |
| 7.633 | ACQUIRING | First scanning frame detects the beacon |
| 7.867 | TRACKING | Locked: reacquisition = 7.867 − 6.0 = **1.867 s** |

- **Interpretation:** the beacon was in the frame for 1.6 s while the tracker coasted with a gate that excluded it. The full-frame coast arm reacquires the same event in 0.067 s (eval-02).
- **Prior art:** the remedies are gate growth with the innovation covariance and an explicit lost-target / track-segment re-association (strand references). They are **not novel**.
- **What is open:** a re-entry rule that keeps the 0.067 s reacquisition without the C4 coasted-frame errors.

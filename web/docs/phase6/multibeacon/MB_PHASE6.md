# Phase 6 §7 — multi-beacon: the failure mechanism of figure-8 / 1° separation (EXPERIMENTAL, unchanged)

**Code:** `optitrack-web-PHASE4D-MB`, engine `fsoc-54142e2477bc0286`, frozen since the pre-registered confirm run. **Nothing was changed in Phase 6**, so single-beacon behaviour is untouched by construction.

**Data:** the pre-registered confirm campaign, cell `mb/figure8/sep1-clean`, arm `cue`, seeds 108000–108031 (32 runs). SIMULATED. The verdict is final; this is a post-hoc diagnosis, not development.

## 1. The cell's measured result

| Item | Value |
|---|---|
| Retention | 93.7 % (rule ≥ 95 %) |
| Runs that locked the designated beacon | 30 / 32 |
| The two failures | Seeds **108004** and **108020**: one wrong-target lock each, 0 % retention of the designated beacon |

## 2. The mechanism (`scripts/phase4d/mb-diag.mjs`, scorer truth, all 32 runs)

**Output:** `docs/phase6/multibeacon/diag-fig8-sep1-confirm.jsonl`. Each line is the state at the first SCANNING → ACQUIRING transition.

**What the scene gives the tracker:**
- **The cue:** the operator cue is a single position at t = 0, with 0.2° noise and **no velocity**. Its uncertainty disc grows at the target's maximum speed, radius 96 + 170·t px.
- **The twin:** a rigid 1° offset (≈ 160 px) of the designated beacon, with **identical motion**.
- So the cue's position is the only information that tells the two beacons apart.

| Group | Runs | Twin nearer the cue than the designated beacon | Both beacons inside the disc |
|---|---|---|---|
| First acquisition on the designated beacon | 30 | **0 / 30** (median d_twin / d_designated = 2.87) | 19 / 30 |
| First acquisition on the twin (the 2 failures) | 2 | **2 / 2** (80 vs 96 px; 78 vs 101 px; disc 289 / 260 px) | 2 / 2 |

**Conclusion:**
- In every run the tracker acquired the beacon nearer the cue, and it failed exactly when the twin was nearer.
- Both beacons being inside the disc is not sufficient for a failure: it happened in 19 runs that succeeded.

**Classification** (the brief's list):

| Candidate | Verdict |
|---|---|
| Detector | Not the cause: both beacons were detected |
| Association | Not a defect. "Nearest to the cue" is the maximum-likelihood choice for an isotropic, growing cue uncertainty, and it picked the more likely beacon given what it knew. |
| Estimator / switching logic | Not the cause: 8 / 8 switching cells pass |
| **Spatial-separation / cue-information limit** | **The cause** |

At 1° separation the cue's error plus the target's drift since t = 0 can place the twin nearer the cue. No association rule using only that cue can then pick the designated beacon.

## 3. Is there a physically justified correction?

**No correction was applied.** A change is justified only if it adds the missing information. What would add it:

| Option | Why it would work | Status |
|---|---|---|
| A cue with a timestamp and velocity (so it can be propagated) | It removes the drift term | Needs a richer cue source; not in the PS |
| A fresher cue | Runtime re-designation already exists and passes 8 / 8 switching cells | Not used by the confirm rule for this cell |
| Declaring the designation ambiguous when the likelihood ratio is near 1 | Turns a wrong lock into "no lock" | A different behaviour, not a correction: retention would still fail. It would need its own pre-registration. |

Changing the association, the disc or the gates to recover 95 % on this cell would be tuning on confirm data, which the brief forbids.

## 4. Exact rerun of the failed cell

`docs/phase6/multibeacon/RERUN_FIG8_SEP1_PHASE6.txt`: all 32 runs replayed with `scripts/fsoc-darkhorse-replay.mjs` against the stored raw logs. **32 / 32 IDENTICAL.** Phase 5's rerun was also 32 / 32. The failure is deterministic.

## 5. Status

**EXPERIMENTAL, off by default.**
- Pre-registered **FAIL** by this one cell.
- 11 / 12 clean cells and 8 / 8 switching cells pass.
- Not merged into the PS tree: `MB.patch` conflicts in 2 of 11 `engine.ts` hunks.
- PS row 8 ("multiple optional") is not claimed as met.

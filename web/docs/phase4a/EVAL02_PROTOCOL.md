# gt-ps-v1 eval-02 — fresh GT-1 evaluation (pre-registration)

**Written:** 2026-10-02, before rendering.

**Scenarios:** `benchmarks/gt-ps-v1/scenarios-eval02.json`.
- Fresh seeds 2100–2203 and new trajectory parameters. None of these appeared in eval-01 or `dev/`.
- New occlusion schedule: 1.0 s at 5 s, 0.7 s at 13 s.

The renderer, verifier, scorer and harness are unchanged from eval-01, except for the new opt-in arm suffixes.

## Matrix

| Set | Contents |
|---|---|
| Main (12) | linear / circular / figure-8 / random × {clean, PS noise, PS-max}. Definitions as eval-01: PS noise = salt & pepper 10 % + Gaussian σ 10 DN + Poisson; PS-max adds Gaussian σ 20 DN, jitter ±20 px/frame and linear platform motion 20 px/frame. |
| Blur (3, supplementary) | `blur_v120`, `blur_v240`, `blur_v360`: full-interval exposure smear, random motion σv 120 / 240 / 360 px/s, PS noise |

## Paths × arms (both trackers on the same decoded frames)

| Path | What it is |
|---|---|
| `ps-benchmark-local` | Corrected PS path, defaults (the Phase 3 corrected path) |
| `ps-benchmark-local-fullsearch` | EXPERIMENTAL full-frame coast search (Phase 3 rule 2) |
| `ps-benchmark-local-smear24` | EXPERIMENTAL declared maximum smear of 24 px in the beacon gate (change B1, video path) |

## Decision rules (fixed now)

**Rule 2, unchanged from `benchmarks/gt-ps-v1/PROTOCOL.md`, applied to eval-02:**
- **Main set and arm:** the 12 main videos, CGT arm.
- **Requirements:** median target loss below the default; no video worse by more than 1 percentage point; no reacquisition ≤ 1 s lost; false-lock frames increased in ≤ 2 of 12.

A pass is still exploratory until a real-video tier exists, so the arm is **not promoted in Phase 4A under any outcome**.

**Rule 3, new (declared smear on the PS video path), CGT arm:** adopt `smearTolerancePx 24` as the PS benchmark default only if all hold:
1. On the 12 main videos:
   - detection does not fall by more than 1 percentage point;
   - target loss does not rise by more than 1 percentage point;
   - centroid RMSE does not rise by more than 0.05 px;
   - false-lock frames increase in at most 2 videos.
2. On every blur video, detection rises.

Otherwise it stays opt-in.

**Reported regardless:** every PS row per video, with the PS thresholds unchanged. No PASS is claimed without a measured value meeting its threshold.

## Deviation (recorded during the run, 2026-10-02 16:03 IST)

After 5 of 15 videos (linear ×3, circular_clean, circular_noise) had been scored one at a time, the remaining 10 were split across 3 parallel workers (`eval-02.w1/w2/w3.log`) to shorten wall time. Rules and paths are unchanged; the scored metrics (detection, centroid RMSE, acquisition, loss, reacquisition, false lock) are computed per frame by the same code and do not depend on wall-clock time. **The `fps` column of every eval-02 row is therefore throughput under shared load, not FPS evidence**; FPS evidence is in `docs/phase4a/fps/` only.

## Outcome (2026-10-02; `benchmarks/gt-ps-v1/results/eval-02/RESULTS.md`)

15/15 videos scored, 90 rows.
- **Rule 2 (full-frame coast search): NOT MET.** Median CGT loss 2.59 % → 1.85 %, no video worse by more than 1 point, no ≤ 1 s reacquisition lost. But false-lock frames increased in 4 of 12 videos, all PS-max (limit 2). Not promoted.
- **Rule 3 (smear 24 px): NOT MET.** Blur detection rose on all three videos (15.3 → 100 %, 4.7 → 91.1 %, 3.3 → 80.3 %). Centroid RMSE and false locks did not regress. figure8_psmax detection fell 47.4 → 29.7 % and loss rose 70.7 → 81.6 %, both beyond 1 point. Stays opt-in.

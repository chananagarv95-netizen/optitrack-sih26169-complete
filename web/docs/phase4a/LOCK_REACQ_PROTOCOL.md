# Phase 4A — lock / reacquisition: VFR blink experiment and the miss-tolerance defect (pre-registration)

**Written:** 2026-10-02, before any blink video was rendered or run.

**Defect (Phase 3 §4, change B2):**
- The CGT miss tolerance is meant to be "2 frames at 30 Hz", but it is compared as exactly 66.667 ms.
- Phone frame intervals of 33.27–33.40 ms make two missed frames sum to 66.7–66.8 ms, so the lock drops.

**Candidate fix:** opt-in `cgt.miss_tolerance_slack_frames` (default 0), `missTime <= missToleranceS + slack · dt`.
- The value under test is **0.5**.
- At 30 Hz it keeps 2 missed frames and drops on 3, for any per-frame jitter below ±8 ms.
- At 60 Hz it keeps 4 and drops on 5.
- At 24 Hz it changes behaviour: 2 frames (83.4 ms) are now kept, where the seconds rule drops them. This is stated, not hidden.

## Pre-condition (already run before this protocol, recorded)

| Check | Result |
|---|---|
| `scripts/phase4a/misstol-sim-identity.mjs` | **32/32** simulation configs bit-identical with slack 0.5 vs 0 (CGT; 30 and 60 fps; 2- and 3-frame occlusions; PS-max) |
| `scripts/fsoc-darkhorse-check.mjs` | **48/48** (golden suite) with the option compiled in |

## Videos (`benchmarks/gt-ps-v1/scenarios-blink.json`)

All three videos share these settings:

| Setting | Value |
|---|---|
| Duration | 20 s |
| Screen | 2000×2000 |
| Beacon | 10 px square |
| Motion | Figure-8 |
| Blinks | **40 beacon-off events**, from frame 60, shuffled with 10–12 frame gaps: 24 × 2-frame, 8 × 1-frame, 8 × 3-frame |

| Video | Timing | Noise |
|---|---|---|
| `blink_vfr_clean` | VFR, intervals 1/30 s ± 0.07 ms (the 065047 range) | none |
| `blink_vfr_noise` | Same VFR | PS noise |
| `blink_cfr_clean` | Exact 1/30 s (control: the defect cannot occur) | none |

The renderer writes the container PTS exactly and the truth is read back from them. `verify.py` must PASS.

**Arms:** corrected PS path, local decode (`ps-benchmark-local`), both trackers. CGT default vs CGT `-slack` (0.5). The baseline is unaffected by the option and is reported as a reference.

## Metrics (`scripts/phase4a/blink-analyse.mjs`)

| Metric | Definition |
|---|---|
| **Eligible event** | The tracker is TRACKING on the frame before the blink |
| **Drop** | Any frame from the blink's first frame to the first frame after it is not TRACKING |
| **Intended behaviour** | 1- and 2-frame blinks never drop; 3-frame blinks always drop |
| Visible-frame target loss | gt-ps-v1 `score.mjs` |
| False-lock frames | gt-ps-v1 `score.mjs` |
| Lock held on occluded frames | Reported only. Holding through ≤ 2 missed frames is the tolerance's purpose; on 3-frame blinks at most 2 such frames are expected. |

## Decision rule for making slack 0.5 the CGT default

**All must hold:**
1. The pre-condition holds (it does: 32/32 and 48/48).
2. On `blink_vfr_clean` and `blink_vfr_noise`, with slack, the CGT arm drops on **0** eligible 1- and 2-frame blinks and on **100 %** of eligible 3-frame blinks.
3. On `blink_cfr_clean`, the slack arm's per-frame states are **identical** to the default.
4. On every blink video, visible-frame target loss with slack is ≤ the default, and false-lock frames do not increase.
5. On the 8 real recordings (065047 + real_0002–0008; `fsoc-lockloss-diagnose.mjs` run with the actual option), visible-frame loss is not worse on any recording.

**If all hold:**
- Set `CGT.missToleranceSlackFrames = 0.5`.
- Rerun the golden suite.
- Regenerate the Benchmark Lab real-video library results (`scripts/fsoc-benchmark-run.mjs`), because they change and must not be left stale. Keep the previous file as `real-video-results.pre-phase4a.json`.

**Otherwise:** the option stays opt-in.

## Full-frame coast search

This is re-evaluated **only** under Phase 3 rule 2, on the fresh eval-02 set (`docs/phase4a/EVAL02_PROTOCOL.md`).

## Outcome of the eval-02 re-test (2026-10-02)

Full-frame coast search, Phase 3 rule 2 on fresh eval-02: **NOT MET.** False-lock frames increased in 4 of 12 videos (eval-01: 3 of 12), although median loss improved 2.59 % → 1.85 %. `coastSearch: 'full_frame'` stays EXPERIMENTAL and off. See `docs/phase4a/EVAL02_PROTOCOL.md` § Outcome.

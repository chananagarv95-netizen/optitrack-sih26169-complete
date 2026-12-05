# Phase 4A controlled disturbance campaign — pre-registration (written before the first run)

**Grid:** `configs/phase4a-disturbance.json`. **Runner:** `fsoc-darkhorse-campaign.mjs --grid configs/phase4a-disturbance.json --seeds dist`. **Seeds:** 85000–85009 (fresh), paired across arms.

## Design

| Item | Value |
|---|---|
| Families | One family varied at a time. **Sensor noise:** Gaussian σ 10 and 20 DN, salt & pepper 10 % with `median3_roi`, Poisson 1 e⁻/DN. **Camera jitter:** 5, 10, 20 px/frame. **Platform motion:** linear, 5, 10, 20 px/frame. **Vibration:** level 0.25, 0.5, 1.0. **Turbulence:** level 0.25, 0.5, 1.0. Plus a nominal cell. |
| Motions | linear, figure-8 |
| Arms | baseline, cgt |
| Runs | 17 cases × 2 motions × 2 arms × 10 seeds = **680** |
| Start position | The target starts at the scene centre (in view), so the campaign measures **tracking under disturbance**. Acquisition from a random start is the separate A/B. |
| Detector smear tolerance | 24 px (the confirm-v2 setting), so the cells stay comparable with confirm-v2 |

## Parameter units

They are recorded in `plan.json` under `pre_registration.units`, and in every API run's `disturbance_semantics.units`:

| Family | Parameter | Unit and meaning |
|---|---|---|
| Sensor noise | Gaussian σ | DN (8-bit grey levels) |
| Sensor noise | Salt & pepper | Fraction of pixels set to 0 or 255 |
| Sensor noise | Poisson | Photo-electrons per DN. Intrinsic read noise of 3.2 DN is always added. |
| Jitter | `jitter_px_per_frame` | Uniform per-axis ±J image px each frame (PS row 23) |
| Platform motion | Amplitude | Peak per-frame image displacement, px, 0.5 Hz (PS row 25) |
| Vibration | Level 0–1 | Main-mode peak 0.075° × level, which is 12 px × level at the PS IFOV. Four modes: 7.3 / 13.9 / 22.7 / 41.1 Hz, plus OU noise. |
| Turbulence | Level 0–1 | Angle-of-arrival σ 0.05° × level (8 px × level), τ 0.28 s; scintillation σχ 0.42 × level; read noise × (1 + 0.5 × level) |

## Reported

These are the runner's own per-cell outputs. Every number is SIMULATED.

| Output | Content |
|---|---|
| PS rows | PS-16 to PS-20 pass rates with Clopper–Pearson CIs |
| Lock | Truth-verified lock retention |
| Errors | Mean and max tracking error |
| False locks | Wrong-target and pointing false locks |
| Envelope | Contradictions with the envelope |

There is **no promotion decision**: this campaign characterises. Any change it motivates needs its own pre-registered A/B.

## Results (2026-10-02; SIMULATED)

**Run record:**
- 680 runs.
- `node scripts/fsoc-darkhorse-verify.mjs docs/phase4a/disturbance`: **VERIFIED, 680 raw logs, 0 differences**.
- Envelope contradictions: 0. Wrong-target locks: 0.
- Full table: `docs/phase4a/disturbance/summary.md`.

**Per family** (10 runs × 2 motions per cell; the target starts in view):

| Family | Levels | Baseline | Dark-Horse CGT | Limiting PS row |
|---|---|---|---|---|
| Nominal | — | All PS rows pass (20/20) | 20/20 | — |
| Sensor noise | Gaussian σ 10 and 20 DN, salt & pepper 10 % + ROI median, Poisson 1 e⁻/DN | All rows pass in every cell (80/80 runs) | 80/80 | — |
| Camera jitter | 5, 10, 20 px/frame | Loses lock: truth-verified lock 0–24 %, loss < 5 % in 0 % | Holds lock: 79–97 %, loss < 5 % in 100 % | **Error ≤ 10 px: 0 % for both.** The jitter floor (DERIVED): independent ±J jitter alone exceeds 10 px |
| Platform motion (linear) | 5, 10, 20 px/frame | 5: all pass. 10: error row fails on linear target motion (figure-8 passes). 20: error row fails on both motions; on linear target motion, loss also fails, with **20 pointing false locks** | Same as baseline | Error ≤ 10 px from 10 px/frame; loss at 20 on linear motion |
| Vibration | Level 0.25, 0.5, 1.0 (main mode 3 / 6 / 12 px peak) | Loses lock at ≥ 0.5 (0 %); 10–24 % at 0.25 | Holds lock: 88–97 %; loss < 5 % in 90–100 % | Error ≤ 10 px: 0 % at every level, both arms |
| Turbulence | Level 0.25, 0.5, 1.0 | 0.25: all pass. 0.5: overall 30–50 %. 1.0: lock 25–35 % | 0.25: all pass. 0.5: overall 80–90 %. 1.0: lock 97 %, loss < 5 % 100 % | Error ≤ 10 px at level 1.0, both arms |

**Reading:**
- The Phase 3 note "vibration: last measured 0 % lock" is **reproduced for the baseline on the current engine**, and resolved for lock retention by CGT. Neither arm meets the ≤ 10 px row under any vibration level.
- Turbulence and vibration are now measured disturbances (simulated, simplified models), no longer unit-tested only.

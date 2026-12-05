# Phase 4A — SIH26169 closure and evidence lock

**Provenance:** this file was **consolidated on 2026-10-02 at the start of Phase 4B**, because the Phase 4B brief names it as the authoritative Phase 4A report and Phase 4A had left its closure spread over several files.
- **No new measurement was made.** Every number below is copied from the Phase 4A evidence files named in each section.
- **Detail lives in:**
  - `docs/TECHNICAL_REPORT.md` §7–10;
  - `docs/SIH26169_FINAL_REQUIREMENTS_STATUS.md` (77 rows; 49 IMPLEMENTED / 22 PARTIAL / 2 SIMULATED / 1 EXPERIMENTAL / 1 UNVERIFIED / 2 MISSING);
  - `docs/PERFORMANCE_LOG.md`;
  - `docs/phase4a/*`.
- **Labels:**

  | Label | Meaning |
  |---|---|
  | MEASURED | Real or synthetic-truth measurement |
  | SIMULATED | Simulation engine |
  | DERIVED | Calculated from geometry |

**Working copy:** `DARKHORSE-TIER1-IMPL/optitrack-web-PHASE4A-20261002` (uncommitted). The live deployment, CAD and firmware were not touched, and no firmware was flashed. The sealed recordings real_0009–0011 were only hashed.

## A. Requirements still failing

| Requirement | Measured result | Evidence |
|---|---|---|
| R16 acquisition ≤ 2 s, random start (SIMULATED) | 14.4 % of runs at 5 °/s, 12.1 % at 10 °/s with the best arm (CGT + derived smear + lawnmower). DERIVED ceiling for any blind search: 45 % / 82 %. | `docs/phase4a/acquisition-ab/AB_RESULTS.md` |
| R17 tracking error ≤ 10 px, PS-max video | 9–19 px (eval-01) and 9.6–18.2 px (eval-02) RMS, at the ±20 px/frame jitter floor (DERIVED). Simulation: jitter, vibration, platform ≥ 10 px/frame and turbulence 1.0 also fail. | `benchmarks/gt-ps-v1/results/eval-0{1,2}/RESULTS.md`, `docs/phase4a/DISTURBANCE_CAMPAIGN.md` |
| R18 target loss < 5 %, PS-max video | 25–59 % (eval-01) and 28.8–70.7 % (eval-02). eval-02 figure-8: 10.8 % clean, 11.8 % noise. | as above |
| R19 reacquisition ≤ 1 s, video | 5/12 videos (eval-01) and 8/12 (eval-02). Fails when the target leaves the search window after a curved occlusion (figure-8: 1.87 s). | as above |
| Motion blur on video, default settings | Detection 3–15 % | eval-01 / eval-02 blur videos |
| R20 / K13 hosted Benchmark Lab FPS at 2000×2000 | 14.2 FPS. Per frame: seek 9.4 + wait 9.2 + draw 18.8 + getImageData 3.9 + worker 26.0 ms. | `docs/phase4a/fps/benchmark-lab-profile-2000.json` |
| D1 standalone | macOS portable package, clean-environment test only; no Windows, no second machine | `docs/phase4a/checks/portable-test.json` |
| K19 / R8b / D4v | No presentation deck; no multiple targets; no video | status rows |

## B. Requirements now measured

- **R20 processing ≥ 20 FPS, simulation under 7-shard load: met in 140/140 runs** over two independent load runs.
  - Hardest cell (Gaussian σ 10 DN + salt & pepper 10 % + Poisson 1): 23.7–44.3 FPS per run, against 13.8–31.8 on the original engine.
  - Single frames still exceed 50 ms 2.9 % of the time in that cell (p99 55–56 ms).
  - Evidence: `docs/phase4a/fps/*-7shards*.json`.
- **R15 update rate:** 1,800 of 1,800 frames in 60 s, frame period p99 34.3–35.9 ms (`docs/phase4a/checks/cadence-60s.json`).
- **eval-02, fresh synthetic-truth video (MEASURED):** 15 videos, 90 rows. Default PS path with CGT:
  - centroid RMSE 0.064–0.45 px; largest detection error on the main set 1.43 px;
  - acquisition ≤ 2 s on 11/12;
  - loss < 5 % on 6/12;
  - reacquisition ≤ 1 s on 8/12.
- **Acquisition A/B** (3,168 SIMULATED runs; pre-registered; `docs/phase4a/ACQUISITION_AB_PROTOCOL.md`):

  | Comparison | Δ restricted-mean acquisition [95 % CI] |
  |---|---|
  | Derived smear tolerance vs strict | −5.27 s [−5.87, −4.68] |
  | Lawnmower vs spiral, 5 °/s | −3.91 s |
  | Lawnmower vs spiral, 10 °/s | −4.46 s |

  - With the strict gate, only 1 of 132 runs acquired at 5 °/s.
  - Both promoted to the GUI PS form defaults; API defaults unchanged.

## C. Benchmark evidence

All three experimental options failed their pre-registered rules and stay off or opt-in:

| Option | Gain | Why the rule failed | Evidence |
|---|---|---|---|
| Full-frame coast search (`coastSearch: 'full_frame'`) | Median loss 2.59 → 1.85 % (eval-02); PS-max loss down to 6.1–16.1 % | False-lock frames rose in 4/12 videos (limit 2); 3/12 in eval-01 | `docs/phase4a/EVAL02_PROTOCOL.md` § Outcome |
| Declared 24 px smear on the video path | Blur detection 15/5/3 % → 100/91/80 % | figure8_psmax detection 47 → 30 % | same |
| Miss-tolerance slack (`cgt.miss_tolerance_slack_frames`) | VFR blink test: 2-frame drops 15 → 2 of 24 | The strict rule required 0 drops. The CFR premise was wrong (ffprobe timestamps have 6 decimals). | `benchmarks/gt-ps-v1/results/blink-01/BLINK_RESULTS.md` |

- **Benchmark-2 path:** native raster, identical frames for both trackers, explicit tracker policy.
- **Disturbance campaign:** 680 SIMULATED runs, recompute-and-verify with 0 differences (`docs/phase4a/DISTURBANCE_CAMPAIGN.md`).
- **Portable package:** rebuilt after the last source change; 11/11 clean-environment checks, including Benchmark Lab 600/600 frames at RMSE 0.071 px.
- **Final regression:**
  - darkhorse-check 48/48, phase1a 9/9, phase1b 13/13, benchmark-check 5/5;
  - median, Poisson and miss-tolerance identity checks bit-identical;
  - all 6 stored real-video traces reproduce;
  - type-check and lint clean.
  - Files: `docs/phase4a/checks/final-*.txt`.
- **Protocol deviation:** eval-02's last 10 videos ran on 3 parallel workers, so its FPS column is not FPS evidence (recorded in `EVAL02_PROTOCOL.md`).

## D. Hardware evidence

| Level | What |
|---|---|
| FULLY VERIFIED HARDWARE | Phone frame rate and drops; servo range and direction; tilt calibration 0.78° RMS |
| PARTIAL HARDWARE | One 482 s rig session, 1 lock, not under a controlled protocol |
| MOCK | Web gimbal control (T2 `MOCK_PASS`); serial-fault SAFE_STOP |
| UNVERIFIED | Photon-to-host latency; closed-loop pointing error |
| Not built | 3D-printed gimbal |

Scripts T1–T5 exist in `hardware-tests/` and pass self-checks on synthetic data. They have never run on hardware.

## E. Unresolved blockers (at the end of Phase 4A)

1. A human GT-0 reviewer for the sealed real recordings.
2. RecoveryUSB re-mount, for the development-recording slack re-run.
3. The default tracker decision: **the GUI default policy is `baseline`; the promoted lawnmower search is active only when CGT is selected** (`src/lib/fsoc-scout/scenario-form.ts` L59, L143–145).
4. A Windows machine.
5. A rig session, and servo identity (MG996R vs the recorded MG995 on tilt).
6. Flashing permission.

## F. Next research opportunities listed at Phase 4A close

1. A gated full-frame re-entry.
2. Image-speed-scaled smear on video.
3. Detector-conditioned miss tolerance with exact rational PTS.
4. A pipelined Benchmark Lab.
5. Coarse-to-fine acquisition FOV.
6. GT-0 one-shot scoring.

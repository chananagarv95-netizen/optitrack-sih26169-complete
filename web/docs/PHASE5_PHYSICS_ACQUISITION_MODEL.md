# Phase 5 — physics acquisition model: validated pieces, boundaries, failures

**Status:** RESEARCH (a decision-support model; not a claim of physical truth outside its tested domain).

**Model:** Phase 4D feasibility engine v1.1, `research/acquisition-feasibility/`. It is frozen and unchanged in Phase 5.

**Decision-support function:** `src/sim/observability.ts`, which reports the classification in every simulation run report and in the GUI form.

**No new metric is introduced.** The relations are textbook or prior art; `docs/PHASE4D_ACQUISITION_MODEL.md` §9 gives the literature.

## 1. The chain

> **T_acq = T_vis + (T_conf − T_vis) + h**,  P(T_acq ≤ T) = ∫ π(x) · P[T_conf(x) + h(x) ≤ T] dx

| Piece | Physics | How it is computed | Validated by |
|---|---|---|---|
| **Search coverage** → T_vis | FOV footprint swept along the planner's path, against the target's motion | **Exact:** the planner's open-loop path (one occluded run) × the target's bearing path, through the engine's own projection | First visibility exact in 6,477 / 6,480 fresh runs (4D-1, F1) |
| **Slew** | Path speed and lane-end deceleration (actuator limit, 110 °/s²) | Contained in the path | Every optimum speed region (F5, 6 / 6) |
| **Exposure and frame rate** → **image smear** | s = η · w / f, w the beacon's image velocity relative to the camera | Per frame, from the reconstructed image track | Gate edge: B1 370 / 378 and EXP-C1 105 / 105 smear bins (η 0.3–0.9, 30 / 60 fps) |
| **Beacon observability** | Gate L + 2; 5 σ detection; 10 σ confirmation (3 frames at ≥ 20 dB). P(good \| smear, σ, L) is first-order Markov. | Calibration tables, 13,932 Phase 4C DEV runs | Pile-up location 16 / 16 (A3 P1); RMST ρ 0.92–0.98 on 90 fresh cells |
| **Uncertainty** | Prior over the start, π(x): uniform for the PS default "Random" start | Integration over sampled starts (per-run predictions) | Implicit in all of the above |
| **Latency and handover** → h | ACQUIRING → TRACKING, which includes loop latency, actuator lag and the lock criterion \|e\| + kσ < 0.11° | Empirical, by pull-in (PID / PTOS) × slew × offset at confirmation | F3 and F9: RMST within 1 s with PID, PTOS and the candidate hold |

**Latency in the simulator:** GIMBAL.tau plus one frame. There is **no separate latency input**, because the simulator has no latency-injection hook (Phase 4C F1 / J1 not run). Latency enters only through the measured h.

On hardware, h has to be re-measured. The steps are §5 and `docs/phase5/HIL_PATH.md`.

## 2. Supported domain (where the model has passed fresh, pre-registered tests)

| Dimension | Tested range |
|---|---|
| Noise | Gaussian σ 0, 10, 20 DN (renderer base 3.2 DN) |
| Slew / commanded search speed | 2–10 °/s per axis (actuator 5 and 10 °/s) |
| Exposure fraction × frame rate | η 0.3 / 0.6 / 0.9 × 30 / 60 fps (gate edge); acquisition predictions at η 0.6, 30 fps |
| Search patterns | lawnmower, constant-speed spiral, greedy (uniform prior) |
| Pull-in / acquisition mechanisms | PID, PTOS; candidate hold (N = 9); noise-aware speed cap (RMST within tolerance, though the open-loop first-visibility assumption breaks; §3) |
| Platform motion | linear, 10 and 20 px/frame (F7 platform cells pass) |
| Geometry | 4° × 3° FOV, 640 × 480, 2000 × 2000 screen, 10 px square beacon, camera starting centred, uniform target start, PS target motions |
| Horizon | 15 s runs, T = 2 s and 15 s |

## 3. NOT supported (do not use the model here)

| Region | Why | Evidence |
|---|---|---|
| **Strong jitter** (10 and 20 px/frame) | **The model failed (F7).** Visibility → lock grows from ≈ 1.1 s to 1.8 s (J10) and 3.2–3.8 s (J20); the handover table is jitter-free. Predicted P(≤ 2 s) 10–41 %, measured 0–3.3 %. | 4D-1 / 4D-2 / 4D-3 F7 |
| Open-loop first visibility with the candidate hold or the speed cap | The hold can trigger on a false detection, and the cap depends on frame noise, so the path is no longer target-independent | 4D-2 F1: 84 % exact. The RMST predictions still hold (F3, F9). |
| High smear, systematically | A small bias: RMST over-predicted by ≈ 0.011 s per px of smear | F6 CI excludes 0 |
| **Unmeasured hardware parameters** | Real exposure, latency, servo response, backlash, settle time, beacon brightness and sensor noise were all **not measured** | §5 |
| **Arbitrary FSO distances and beam widths** | The model is in image space (px, DN) for this camera. It has no link-budget, range, beam-divergence or atmospheric-path component. | Not modelled |
| Non-Gaussian sensor noise (impulse, Poisson), atmosphere presets, turbulence, vibration | Not calibrated or tested for acquisition prediction | — |
| Non-uniform priors (a cue or user-defined start region) | Not tested for single-target acquisition; the multi-beacon cue-directed acquisition is separate | — |
| Other trackers (the baseline state machine) | The calibration is for the CGT state machine | Phase 5 excludes `prod_baseline` from the predictions |

## 4. Comparison with experiments

**Synthetic experiments** (all fresh seeds, predictions frozen by SHA-256 before each run):

| Set | Cells | ρ (RMST) | \|RMST residual\| ≤ 1 s | P(≤ 2 s) within tolerance | Jitter (F7) | Label contradictions |
|---|---|---|---|---|---|---|
| 4D-1 (Phase 5 + Phase 4 grids) | 60 | 0.980 | 60 / 60 | 58 / 60 | FAIL (3 cells) | 0 |
| 4D-2 (hold / cap) | 30 | 0.920 | 28 / 30 | 28 / 30 | FAIL (5 cells) | 0 |
| 4D-3 (PS-max jitter / platform) | 8 | — | — | — | FAIL (4 jitter cells), platform pass | 0 |
| **Phase 5 entry 5-1** | see §6 | | | | | |

**Hardware measurements:** **none available.** The rig, the gimbal build and the flashing permission are outstanding. No comparison with hardware is claimed.

## 5. Populating the model from hardware

| Measurement (`docs/phase5/HIL_PATH.md`) | Model variable |
|---|---|
| Frame rate and drops | f; the 3-frame confirmation window |
| Exposure time | η = t_exp · f |
| Capture, processing and serial latency; servo lag, rise and settle | h, with PID / PTOS re-calibrated on rig recordings |
| Max slew and acceleration | v_act, a_max, i.e. the path and lane-end deceleration |
| Backlash, static pointing error | Pointing deadband; scan-pitch margin |
| Real beacon peak and background noise | b·A₀ and σ, i.e. the detection and confirmation edges |

**Once measured:**
1. Recalibrate the observability and handover tables on rig recordings.
2. Pre-register predictions.
3. Test on rig runs.

## 6. Phase 5 fresh validation (entry 5-1)

*Filled after the campaign; see `docs/phase5/results/MODEL_VALIDATION_5.md`.*

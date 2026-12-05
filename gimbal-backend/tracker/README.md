# Tracker — estimation, state machine, command

## Frames and quantities

The target is tracked in the **world frame**: pan/tilt degrees of the target *direction*. A detection at image offset `(Δpan, Δtilt)` (from `calibration.model.CameraModel.pixel_to_angle`) in a frame exposed at `t_exp`, while the camera pointed at pose `P(t_exp)`, measures `z = P(t_exp) + (Δpan, Δtilt)`.

**MG996R servos give no feedback**, so `P` is **estimated** by `pose.py`. It replays the commands sent, with an actuation delay `servo.actuation_latency_s`, a first-order lag `servo.model_lag_s` and a speed limit `servo.model_speed_deg_s`, all ASSUMED values. That makes the pose a model, not a measurement.

## Filter and predictor (`filter.py`, from the Phase 3 reference tracker)

This is a Singer-model Kalman filter per axis: state = angle, rate, acceleration. The acceleration is Gauss-Markov with time constant `tau_a_s` and magnitude `sigma_a_deg_s2`, so a coasting prediction relaxes from constant-acceleration toward constant-velocity.
- **Velocity estimation:** the filter's rate state.
- **Short-horizon prediction:** `predicted(lead)`.
- **Manoeuvre handling:** a statistically large but physically possible innovation opens the covariance before the update (Phase 3 logic).

## State machine (`state_machine.py`)

| State | Enters when | Command |
|---|---|---|
| SEARCH | start; LOST longer than `reacquire_timeout_s` | hold (or slow sweep if `search_mode = "sweep"`) |
| ACQUIRE | a confident detection while searching | hold |
| TRACK | `confirm_frames` consistent detections (within `confirm_radius_deg`, `confirm_window_s`); or any gated detection while locked | aim at the prediction |
| PREDICT | locked, a frame without a (valid) detection, ≤ `predict_timeout_s` since the last one and σ ≤ `max_predict_sigma_deg` | keep aiming at the prediction |
| LOST | the prediction has expired | **hold**; velocity and acceleration zeroed, so nothing is extrapolated |
| REACQUIRE | a detection within `reacquire_gate_deg` of the last estimate while LOST | hold until confirmed, then TRACK |
| SAFE_STOP | serial failure (3 consecutive), e-stop, start failure | a single stop (hold position), then nothing; latched until restart. Servos are not disabled, so the tilt payload is not dropped |

Rules that keep it from jumping wildly:
- No motion is commanded on uncertain information (ACQUIRE, LOST, REACQUIRE hold).
- Prediction is used only while fresh.
- A detection that would need more than `max_target_rate_deg_s` is rejected as an outlier (logged count).
- A single stray detection never starts a track.

## Command law (`controller.py`)

```
e      = aim − cmd            (per axis; 0 inside ±deadband_deg)
u      = kp·e + kv·v_target·dt
u      = clamp(u, ±max_step_deg, ±max_rate_deg_s·dt)
cmd   += u,   then clipped to the calibrated soft limits
pulse  = neutral_us + sign·us_per_deg·cmd      → P frame
```

`aim` = `predicted(lead_fraction × (t_command − t_exposure))` in TRACK/PREDICT; none otherwise.

## Why the latency lead is OFF by default (SIMULATED finding)

The obvious design leads the command by the loop latency. In closed-loop simulation it made the gimbal oscillate whenever the real servo differed from the pose model:
- stationary target, settled RMS up to 1.4–4.7°;
- the case with a model matched exactly was *worse*, because a longer latency means a longer lead.

Isolating one variable at a time showed the cause: a spurious velocity estimate (from pose-model error) is extrapolated over the latency. Across three physical-servo variants (140–320°/s, 30–100 ms lag, 10–50 ms dead time):

| Setting | Stationary worst RMS | Slow (≤13°/s) worst | Fast (≤78°/s) worst |
|---|---|---|---|
| σ_a 400, full lead (first design) | 12.6° | 12.2° | 13.9° |
| σ_a 50, full lead | 13.8° | 13.0° | 12.1° |
| σ_a 50, half lead | 2.7° | 1.1° | 7.8° |
| **σ_a 50, no lead (default)** | **0.47°** | **1.42°** | **9.8°** |

*Numbers from the causal event-ordered simulator (2026-09-29, `python -m simulation.robustness_sweep`, legacy servo path). An earlier version processed frames before the next capture's physics and understated latency by up to ~27 ms; it reported milder figures (lead 4.7–8°, no-lead 0.21/1.39/8.9°). The conclusion is unchanged and stronger.*

With no lead the loop is stable for every servo variant. The price is lag behind a fast target: about v × latency, ~9° at 78°/s, still inside the ±35° half-FOV, so lock is kept.

To get the lead back safely on hardware:
1. Measure the real servo (calibrate key `t`, and a step-response video).
2. Set `servo.model_*` to match.
3. Raise `tracker.lead_fraction` gradually (0.25 → 0.5) while watching for oscillation on a *stationary* laser.

`tests/test_simulation.py::test_stable_across_servo_dynamics` guards this.

## Parameters

All parameters are in `config/default.json` under `tracker`, `control` and `servo`. The loop rate follows the camera. `control.loop_rate_hz` is used only for the first frame's `dt`.

# Phase 6 §4 — hardware-to-model connection: measured rig quantities → acquisition / observability model variables

**Model:** `docs/PHASE5_PHYSICS_ACQUISITION_MODEL.md` (engine v1.1, frozen).

**Question:** does the research model predict the physical rig?

**Answer now: it cannot be tested yet, and it is not expected to transfer without recalibration.**
- Four model inputs are unmeasured: servo response, slew, beacon brightness / noise, and exposure.
- The rig sessions have no ground truth.
- The rig's geometry and actuator lie outside every condition the model was calibrated on.

**Labels:**

| Label | Source |
|---|---|
| MEASURED | The rig software's logs (`docs/PHASE6_HIL.md` §3) or `cardboard_calibrate.py` (2026-09-30) |
| CONFIGURED | A setting, not a measurement |
| DERIVED | Arithmetic on the above |

No simulation number is used as a hardware value.

## 1. Mapping

| Rig quantity | Rig value | Label | Model variable it feeds | Simulator value it replaces |
|---|---|---|---|---|
| **τ_camera** (capture → host) | Median 109–126 ms, p95 125–141 ms. Phone exposure / ISP time not included; photon → host is unmeasured (H5 / T4). | MEASURED (partial) | Loop delay in the handover h | Folded into one frame (33 ms) |
| **τ_processing** (host detection) | p50 1.4–14.3 ms, p95 ≤ 17.7 ms | MEASURED | h | Not modelled separately |
| Processing rate f_proc | 14.6–27.9 fps; 7–49 % of camera frames dropped | MEASURED | f in the 3-frame confirmation window and the per-frame Markov chain | 30 fps, no drops |
| **τ_command** (frame → command sent) | p50 129–140 ms, p95 153–174 ms | MEASURED | h | — |
| Serial round trip | p50 21–63 ms, p95 63–189 ms, max 294 ms | MEASURED | h, and the safety timeout | — |
| **τ_servo** (command → motion, rise, settle) | **Not measured** (H8 / T3). The runtime uses `servo_lag_s` 0.04 s. | CONFIGURED only | GIMBAL.tau; the PTOS / PID handover table h | τ 0.055 s |
| **slew_limit** | **Not measured.** Configured search 30 °/s; firmware slew ≤ 30 °/s (≤ 10 °/s default) per `REAL_HARDWARE_CALIBRATION.md` | CONFIGURED | v_act, the path and lane-end deceleration | 5 / 10 °/s, 110 °/s² |
| **backlash** | Tilt 2.08 servo °; pan not measured | MEASURED (tilt) | Pointing deadband at reversals | 0 |
| **pointing_error** (static) | Tilt 1.47 → 0.78° RMS after calibration; pan 0.94° RMS uncompensated | MEASURED | Lock criterion and scan-pitch margin | Ideal pointing |
| **σ_mechanical** | Not separately measured. The best available proxy is the pointing RMS above. Command quantum: 1 servo ° (cardboard firmware, whole degrees). | MEASURED (proxy) / CONFIGURED | Pointing noise in the lock test | 0 |
| **target_angular_velocity** | **Not measured** (no truth in the sessions). Runtime envelope assumes 300 °/s. | CONFIGURED | Target-motion prior, disc growth, smear | PS motions ≤ 1.1 °/s |
| Camera geometry | 1920 × 1080; 28.43 px/deg; FOV ≈ 61° × 37° (runtime envelope) | CONFIGURED / MEASURED (px/deg from calibration) | k (px/deg), FOV footprint → **coverage** | 640 × 480, 159.9 px/deg, 4° × 3° |
| Exposure fraction η | **Not measured** (phone auto-exposure) | — | Smear s = η·w/f | 0.6 |
| Beacon b·A₀ and background σ | **Not measured** (H6) | — | Detection and confirmation edges s_d, s_c | 10 px × 210 DN; σ_tot = √(3.2² + σ²) |
| Lock criterion | \|ê\| + σ < 0.62° held 8 frames (runtime `lockEnterDeg`, the simulator rule rescaled to the rig camera) | CONFIGURED | Handover end point | 0.11° |

## 2. What the mapping already implies (DERIVED; each is a prediction to test, not a result)

1. **Coverage is not the binding term on the rig.**
   - A ≈ 61° × 37° FOV inside ±20° / ±17.5° limits covers most of the reachable sky at any pose.
   - The model's main PS finding (random-start acquisition is coverage-limited for 4° × 3°) therefore does not describe the rig. The rig is a different operating point.
2. **The handover h is far longer on the rig.**
   - Command latency (≈ 137 ms) plus the serial round trip (≈ 40–60 ms) plus the unmeasured servo response, against the simulator's ≈ 88 ms (τ + one frame).
   - The model's h table was calibrated on simulator pull-ins, so it does not transfer.
3. **The lock tolerance is below the actuator's resolution.**
   - The rig must hold \|ê\| + σ < 0.62° for 8 frames.
   - The cardboard firmware moves in 1° steps, and the tilt shows 2.08° of backlash and 0.78° RMS pointing error.
   - This is consistent with the measured 0–2 % of frames in TRACK. **The cause is not established;** H7 / H8 must test it.
4. **Observability under motion.**
   - At the configured 30 °/s search, the image velocity is w = 30 × 28.43 ≈ 853 px/s, i.e. 28 px per frame at 30 fps.
   - With an unmeasured η of 0.3–0.9, the smear is s ≈ 8.5–25.6 px against the rig's 6 px spot.
   - The `assessObservability` edges cannot be evaluated until b·A₀, σ and η are measured. Until then the rig's state is UNKNOWN, not OBSERVABLE.
5. **The promoted DARKHORSE mechanism is absent on the rig.** The hardware runtime does not call the hold hook, and PTOS has not run on the servo, so the Phase 5 / 6 simulation benefit cannot be expected on hardware yet.

## 3. Domain check: is the rig inside the model's validated domain?

| Dimension | Model domain (tested) | Rig | Inside? |
|---|---|---|---|
| FOV / resolution | 4° × 3°, 640 × 480 | ≈ 61° × 37°, 1920 × 1080 | **No** |
| Slew | 2–10 °/s | Configured 30 °/s | **No** |
| Actuator | First-order lag, continuous commands | Whole-degree servo commands, backlash, unknown lag | **No** |
| Noise | Gaussian σ 0–20 DN, renderer base 3.2 | Unknown | Unknown |
| Latency | One frame + τ | ≈ 140 ms + serial + servo | **No** |
| Frame delivery | Every frame | 7–49 % dropped | **No** |

**Verdict:**
- **The rig is outside the model's validated domain on at least five dimensions.**
- The model makes **no prediction** for the rig.
- Using it there would violate the domain rule in `docs/PHASE5_PHYSICS_ACQUISITION_MODEL.md` §3.

## 4. What it takes to test the model on the rig

1. **Measure** H5 (photon → host), H6 (b·A₀, σ), H8 (servo response, slew, settle), H9 (backlash on both axes, static pointing), plus exposure η from the phone or from the streak length at a known slew.
2. **Rebuild** the model's per-frame observability table for the rig's edges.
3. **Re-measure** the handover table h on rig pull-ins, with truth from `screen_beacon.html`.
4. **Pre-register** rig predictions of first visibility → lock time and P(lock ≤ T) for a static and a moving screen beacon (H7).
5. **Run** the rig tests and compare against the frozen predictions, labelling every value MEASURED.

**Until then the hardware column of every model comparison stays empty.**

# Phase 5 §8 — the production hardware-in-the-loop path (prepared; nothing measured in Phase 5)

**Rules:**
- No firmware was flashed and no CAD was touched.
- Every value listed under "Result" stays empty until it is measured on the rig. A filled value is labelled **MEASURED**.
- Detailed checklists, with pre-registered pass rules and self-checks, are in `docs/phase4c/hil/HIL_CHECKLISTS.md` (H0–H6). The scripts are in `hardware-tests/`.

## Path

```
REAL PHONE (camera, 30 fps)
  → OptiTrack host: live camera ingest → detector → CGT estimator / state machine → controller
  → serial bridge (USB, ",MOVE," protocol)
  → ESP32 (existing firmware; NOT flashed in Phase 5)
  → servos (pan / tilt)
  → 3D-printed gimbal (FINAL-DESIGN-2; not yet built / assembled)
```

**Known software gaps on this path** (to close before H4):
- **Hold and speed cap are inert on hardware.** The Phase 4D candidate hold and noise-aware speed cap have no effect there: `darkhorse-runtime.ts` does not call their hooks (`docs/phase4d/hold/CHANGES.md`).
- **PTOS on hardware is untested.** The PTOS pull-in has been exercised in simulation only. Its hardware use needs the measured servo response (below) first.
- **Latency is not modelled in the simulator.** It has no latency-injection hook, so hardware latency must be measured and then fed into the handover term h (`docs/PHASE5_PHYSICS_ACQUISITION_MODEL.md` §5).

## Measurements

| Quantity | How (script; checklist) | Model variable | Pass rule / output | Result |
|---|---|---|---|---|
| Frame rate (and drops) | Phone capture log + T4 recording (`t4_photon_host_latency.py record`); H3 | f; confirmation window | Report median / p5 FPS, drops per minute | — (earlier phone FPS / drops: FULLY VERIFIED HARDWARE, Phase 2) |
| Capture latency, photon → host | T4: `screen_beacon.html` counter filmed by the phone; `t4 … analyze`; H3 | τ_c → h | median, P95, max | — |
| Processing latency | Host `processing_ms` per frame (already logged in every run) during the rig session | τ_p | median, p99; FPS ≥ 20 | — |
| Command latency, host → ESP32 → servo motion | T1 / T2 timestamps (`t1_serial_fault.py`, `t2_web_gimbal.py`); H1 / H2 | τ_s → h | median, P95 | — (MOCK only so far) |
| Servo response | T3 step response (`t3_closed_loop.py`); H4 | GIMBAL.tau; PTOS / PID → h | rise time, overshoot, settle to < 1° held 0.5 s | — |
| Backlash | T5 approach from both sides (`t5_pointing_error.py` + markers); H4 / H5 | Pointing deadband | Hysteresis (°) per axis | — |
| Slew (max rate per axis) and acceleration | T3 constant-command segments; encoder or marker rate; H5 | v_act, a_max | °/s, °/s² | — |
| Settle time | T3 | h | s | — |
| Pointing error (static) | T5 + markers; H4. Tilt calibration 0.78° RMS was measured earlier. | Scan-pitch margin, lock criterion | RMS / max ° | — (tilt calibration only: PARTIAL HARDWARE) |
| Servo identity and power | H0 (`h0_servo_power.py`) | — (safety precondition) | H0 pre-registered rules | — |
| Real beacon brightness and noise | H6 (`h6_beacon_truth.py`, `screen_beacon.html`) | b·A₀, σ → edges s_d, s_c | DN peak, background σ | — |

**Verdict script:** `hardware-tests/hil_verdict.py` (self-check 22 / 22) combines the session records into the pre-registered verdicts.

## Blockers (unchanged)

1. The rig session itself.
2. Assembly of the 3D-printed gimbal. The fastener order was checked on 2026-10-03; the remaining items are listed in the conversation.
3. **Explicit user permission** for any ESP32 flashing (H5 needs the Codex firmware).
4. A named reviewer for the GT-0 real-video labels, needed before any real-optics accuracy claim.

# Final 3D gimbal — tracking tuning (2026-10-04)

## Measured: first live run (`runs/phone-20261004-181351`, hand-held red laser)
| | value |
|---|---|
| camera | 29.9 fps, capture→Mac 120 ms p50 (clock-synced) |
| backend | 23.2 fps, **978 of 4298 frames dropped** |
| serial MOVE round trip | 27.1 ms p50 (blocking the camera loop) |
| still dot (first 15 s) | pan error 0.15–0.18° median |
| hand target speed | 6.5°/s p50, 54°/s p90, 137°/s p99 |
| firmware slew ceiling | 30°/s (`validConfig`: `rate_cd_s ≤ 3000`) |
| commands at a travel limit | 67 % of frames (the hand moved the dot outside pan ±20 / tilt ±12) |

Fast swings fall behind because the firmware slews at most 30°/s. Raising that needs a firmware change and a flash, which only the operator can authorise.

## Simulated: control variants (`simulate.py`, this rig's latency 0.13 s, backlash 1.8°, 30°/s)
Mean / max image error in pixels (640×360 sim frame, about 9 px/°). Files are in `evidence/final-gimbal/S15/`.

| variant | stationary | slow horizontal | diagonal | moderate | noisy |
|---|---|---|---|---|---|
| base (15 Hz, kp 0.6, kv 0.3, lead 0) | 5.5 / 28.2 | 4.6 / 11.9 | 5.2 / 12.6 | 17.8 / 39.7 | 7.6 / 25.9 |
| **20 Hz** | **3.6 / 18.2** | 4.6 / 12.0 | 5.2 / 13.6 | 17.4 / 38.9 | 6.5 / 20.6 |
| 30 Hz | 2.7 / 16.6 | 4.6 / 11.4 | 5.1 / 13.9 | 17.3 / 40.0 | 6.6 / 22.1 |
| kp 0.8, 20 Hz | 4.7 / 23.4 | 4.2 / 11.0 | 4.7 / 13.5 | 16.6 / 36.9 | 6.8 / 22.1 |
| kp 1.0, 20 Hz | 4.8 / 20.8 | 4.2 / 13.4 | 4.5 / 11.5 | 16.1 / 35.5 | 7.2 / 23.2 |
| lead 0.6, 20 Hz | – | 18.7 / 42.7 | 28.2 / 51.6 | 27.7 / 53.9 | 29.9 / 57.3 |

**Decisions (profile `codex3d` only; `default.json` unchanged):**
- Command rate 15 → 20 Hz. This is the top of the firmware's recommended 10–20 Hz.
- `serial.async_move` on. `AsyncMover` sends MOVE from a thread, so the loop no longer waits 27 ms per command.
- kp stays at 0.6. The moving-target gain from higher kp is small, and continuity at rest gets worse.
- Lead (aim-ahead) is **rejected**: it is 4× worse in simulation.

Real-hardware effect: NOT YET MEASURED. The next live run must report backend fps, dropped frames and error at rest and while moving.

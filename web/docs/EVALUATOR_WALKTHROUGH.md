# Evaluator walkthrough

The same 14 steps appear on `/guide#walkthrough`, each with a link to where it can be seen.

| # | Step | What is happening | What is measured | Where |
|---|---|---|---|---|
| 1 | Problem | Coarse alignment brings the remote beacon into the FOV and centres it for fine pointing | PS26169 rows: acquisition, tracking error, target loss, reacquisition | `/research` |
| 2 | Physical architecture | Phone camera on a pan/tilt gimbal → USB → Mac backend → ESP32 → 2 servos | Servo window ±20°, whole degrees, 20–30 °/s (MEASURED) | `/guide#hardware` |
| 3 | Camera / video source | Phone over USB, a recorded MP4, or the simulated camera, each labelled with its source | Phone: 30 fps, 0 dropped, ~115 ms frame age (MEASURED) | Gimbal tab |
| 4 | Detection | Beacon-coloured blob centroid and confidence per frame, used as a candidate | Candidates, confidence, detect time | MP4 tab |
| 5 | Darkhorse estimator | Kalman estimate with adaptive R̂ and bounded Q | Estimate, σ, R̂ σ, Q scale (`darkhorse.jsonl`) | CGT A/B |
| 6 | NIS and physical plausibility | Physical rate gate, then a joint NIS gate (χ²₂ at 0.999) | NIS, window NIS against its 95 % band, ACCEPT/REJECT with a reason code | CGT A/B |
| 7 | Uncertainty | Covariance drawn as the 99 % ellipse | `ellipse99_deg`, P(target in FOV) | Gimbal tab |
| 8 | Lock | Time-based lock on the estimate | Lock %, truth-verified lock % (SIMULATED) | CGT A/B |
| 9 | Disturbance / target loss | Jitter, occlusion, beacon leaving the view | Loss events, time in DEGRADED/LOST | CGT A/B |
| 10 | Prediction / retention | Posterior retained; coast on the prediction | `coast_s`, DEGRADED duration | CGT A/B |
| 11 | Search / reacquisition | Warm search, then cold search; spiral is the default | Coverage %, time-to-cover, reacquisition time | CGT A/B |
| 12 | Feasibility envelope | Each PS row checked analytically against the declared physics | FEASIBLE / INFEASIBLE UNDER ASSUMPTIONS / UNKNOWN (CALCULATED) | CGT A/B |
| 13 | Hardware / gimbal | PREVIEW → TRACK, HOLD on loss, SAFE_STOP on faults, E-STOP latches | Serial round trip, firmware angles, command latency | Gimbal tab |
| 14 | Evidence / replay | `run.json` + per-frame logs; replay re-runs the tracker | `replay_tracker.py`: IDENTICAL or first diverging frame; Recompute & verify: 0 differences expected | Evidence tab |

## Feeding the SIH benchmark video (Benchmark Performance-2)

The provided ~30 FPS MP4 replaces the PTZ camera: the video is the input to coarse pointing.

1. Open `/benchmark`, or Mission Control → **MP4**.
2. Choose the MP4. It is decoded with its timestamps, and every frame goes through the same detector and tracker as a live camera.
3. The PTZ is bypassed. No gimbal is driven, because a recording cannot be steered.
4. Add the ground-truth CSV/JSON if one is provided. Without it the run is **UNSCORED**: it reports FPS, detections and processing time, but no accuracy.
5. Review the original and tracked panels and the run report (`runs/<id>.json`, CSV / NDJSON).

Optionally, run the same video through the Python backend (advisory commands to a SIMULATED ESP32):

```sh
cd ~/SIH-Optical-Tracking-Phase1/OPTITRACK-REAL-CAMERA-IMPL/software
.venv/bin/python demo_video.py --video recording.mp4
```

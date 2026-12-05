# Configuration

**One file, validated:** `default.json` holds every parameter (sections camera, detector, calibration, servo, tracker, control, serial, simulation, logging). Every load is checked by `config.validate()`: types, ranges, limit ordering, required keys. `python -m config` validates and prints the active configuration.

**Profiles:**
- `calibration.json` is the ACTIVE calibration profile.
- `profiles/NAME.json` are named profiles.
- `calibrate.py --list / --show / --load NAME / --reset` manages them (reset moves the active one to `profiles/_backup-<time>.json`, never deletes it).
- Tools accept `--profile NAME`.


- `default.json`: every tunable parameter, with units. Keys starting with `_` are notes.
- `calibration.json`: written by `calibrate.py`. Overrides the `calibration`, `servo` (and `camera.arrival_to_exposure_s`) sections, and records provenance (MEASURED / DEFAULT / ESTIMATED) per value.
- `demo.py --config my.json`: a further override for experiments. Every demo run saves the merged result as `runs/demo-*/config_used.json`.

| Section | Key parameters |
|---|---|
| `camera` | source, requested size/fps, `latest_frame_only`, `arrival_to_exposure_s` |
| `detector` | colour, clip levels, area limits, halo/contrast/shape thresholds, faint fallback, `min_confidence`, ROI |
| `calibration` | image size, centre, `px_per_deg_pan/tilt` |
| `servo` | per axis: neutral_us, us_per_deg, sign, min/max_deg (soft limits); pose model: speed, lag, actuation latency |
| `tracker` | confidence threshold, confirmation, predict timeout, reacquire gate/timeout, physical gate, filter σ_a/τ_a, **prediction horizon / lead fraction**, search mode |
| `control` | loop rate, kp, kv (velocity term), deadband, max step, max angular velocity |
| `serial` | port, baud, reply timeout, failures before SAFE_STOP, firmware slew rate |
| `simulation` | synthetic camera, latency, noise, physical servo model (speed, lag, dead time, backlash, deadband), firmware CAL profile, seed |
| `logging` | run directory, annotated video on/off |

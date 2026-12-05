# Tests

`python -m pytest -q tests` runs 126 tests in about 1.5 min. No hardware, camera or dataset labels are needed. A C++ compiler is required (the integration tests compile the Codex firmware core).

| File | Covers |
|---|---|
| `test_detector.py` | centroid = saturated-core centroid (incl. image edge), streak mid-point, red laser, faint unsaturated spot, noise-only, lamp and green-object rejection, glints, speckle satellites, ROI |
| `test_tracker.py` | pixel↔angle round trip and signs, resolution rescale, servo µs mapping and clipping, step-gain sign detection, constant-velocity prediction, full 7-state sequence, prediction expiry (no indefinite coasting), outlier jump rejection, low-confidence misses, single false detection, SAFE_STOP latch, max step / max rate / deadband / soft limits / hold, pose estimator |
| `test_protocol.py` | CRC-8 check value, encode/parse round trip, malformed and semantically invalid frames, firmware emulator: disabled at boot, clamping, slew, watchdog hold, e-stop latch, calibration only when disabled, bad frames never change state, link timeout, out-of-window pulses never sent |
| `test_firmware_parser.py` | compiles `firmware/esp32_pan_tilt/protocol.h` on the host; ~3,000 valid and fuzzed frames must parse identically in C++ and Python |
| `test_integration.py` | Claude tracker × **Codex firmware core** (unmodified, host-compiled, simulated or wall clock): Python→protocol centidegrees/slew, malformed frames never move, never exceeds firmware limits, timeout hold, STOP hold + re-arm without jump, e-stop, cable pull → SAFE_STOP with firmware hold, startup disabled → home → hold, direction owned by firmware, firmware source hash, closed-loop scenarios, live mock end-to-end, bench tools |
| `test_softwareonly.py` | detector→tracker, tracker→controller, controller→serial (incl. zero trims), serial→mock ESP32, lease stall re-arm, loss → STOP/hold, host limits, calibration profiles (provenance, save/load/activate/reset, unique backups), aim-point offset, configuration validation, recorded-video replay determinism + replay CLI, skip/resolution, invalid frames, missing camera, detector instability, tracker reset/e-stop, dashboard, simulation determinism, scenario list, calibrate/demo CLIs |
| `test_simulation.py` | closed loop: stationary, slow, fast, occlusion, random false candidates, complete loss, recovery; stability across three servo-dynamics variants; serial failure → SAFE_STOP with no further commands; step-test calibration recovers px/deg within 3 % |

The simulation thresholds are acceptance criteria for the software in simulation, not hardware claims. `test_simulation.py` uses the legacy protocol path; `test_integration.py` uses the Codex firmware. None of the tests use the OptiTrack development labels. The Phase 2.5 audit found those labels mark the green halo, not the laser centre.

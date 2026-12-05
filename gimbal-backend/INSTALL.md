# Install and reproduce (macOS / Linux)

## Requirements

| Item | Version |
|---|---|
| Python | 3.10 or newer (verified with 3.13.3) |
| C++ compiler | `clang++` (macOS: `xcode-select --install`) or `g++` (Linux: `sudo apt install g++`). It compiles the Codex ESP32 firmware core for the simulated ESP32 |
| Python packages | `requirements.txt`: numpy, opencv-python, pyserial, matplotlib, pytest |
| ffmpeg | optional (only for extracting frames from outputs) |
| Hardware | **none** for everything below. `--mode real` needs an ESP32 (later phase) |

## Set up

```sh
cd SOFTWARE-FINAL-SOFTWAREONLY          # or wherever the zip was extracted
python3 -m venv .venv
source .venv/bin/activate               # Linux/macOS
pip install -r requirements.txt
```

## Verify

```sh
python -m pytest -q tests               # 126 tests, about 1.5 min. Expect: "126 passed"
python -m config                        # validates the configuration
```

## One-command demos

| | Command | Output |
|---|---|---|
| A. Simulation (12 scenarios) | `python simulate.py` | `runs/sim-<time>/summary.json` + CSV per scenario |
|  | `python simulate.py --repeat 2` | also proves determinism (identical logs) |
| B. Recorded-video demo | `python demo_video.py --video <file>` | `runs/video-<name>-<time>/`: `annotated.mp4`, `telemetry.csv`, `trajectory.csv/.png`, `summary.json`, `run_config.json` |
|  | `python demo_video.py --video <file> --show --width 1280 --height 720 --skip 1` | same, with the live dashboard, resized, every 2nd frame |
|  | `python demo_video.py --webcam 0 --show` | webcam (not deterministic) |
| C. Mock end-to-end | `python demo.py --mode mock` | live laptop camera → tracker → Codex protocol → simulated ESP32; dashboard + `runs/demo-*/` |
| D. Real hardware (**later phase**) | `python demo.py --mode real --port <PORT>` | needs a flashed ESP32; without one it exits with "Nothing was moved" |
| Replay | `python replay.py --run runs/video-<...>` | re-runs a recorded-video run and prints `REPLAY IDENTICAL` (exit 0) or the differences |
|  | `python replay.py --video <file> --config <cfg.json>` | runs with a given config |
| Calibration | `python calibrate.py --list` / `--show` / `--load NAME` / `--reset` | profile management |
|  | `python calibrate.py --write-only --fov-h 66 --fov-v 50 --profile spec` | entered values, no camera |
|  | `python calibrate.py --camera 0 --no-servo` | camera-only interactive (aim point) |
|  | `python calibrate.py --camera 0 --port mock` | full interactive rehearsal with the simulated ESP32 |

## Configuration

One file: `config/default.json` (every parameter, with notes). Calibration profiles override it: the active one is `config/calibration.json`; named ones are `config/profiles/NAME.json`. `python -m config` validates everything. See `config/README.md`.

## Reproducibility

- Simulation and recorded-video runs are **deterministic**. The same input, configuration and software give byte-identical telemetry, checked by `log_sha256` in each `summary.json`.
- Each run records:
  - `software.source_sha256` (hash of the source that ran);
  - the Python/OpenCV/NumPy versions and platform;
  - the Codex firmware-core hash;
  - the configuration and calibration;
  - the input file's SHA-256.
- Wall-clock timing (processing speed) is measured and reported separately. It varies with the machine and is excluded from the digest.

## Troubleshooting installation

| Symptom | Fix |
|---|---|
| `clang++`/`g++` not found (integration and simulation tests fail) | Install a C++17 compiler (see Requirements) |
| `ImportError: cv2` on Linux | `pip install opencv-python` inside the venv; on headless servers use `opencv-python-headless` (no `--show`) |
| `Cannot open camera` | Try `--camera 1`; macOS: allow camera access for the terminal |
| Tests slow | The closed-loop simulations take about 1 minute in total; that is expected |

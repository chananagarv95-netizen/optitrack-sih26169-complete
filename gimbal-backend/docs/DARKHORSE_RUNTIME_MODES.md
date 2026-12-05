# Darkhorse runtime modes

There are three independent switches:

- **tracker mode:** which tracker decides;
- **search mode:** what the gimbal does when there is no target;
- **run mode:** where frames come from and where commands go.

All are explicit, visible in the console, and recorded in every `run.json`.

## Tracker mode — `tracker.mode`

| Mode | What runs | Default |
|---|---|---|
| `baseline` | `tracker/state_machine.py` — the existing Singer-model Kalman filter, physical gate, 7-state machine, hold-on-loss. **Unchanged:** all 12 closed-loop simulation logs are bit-identical to the original release (`tests/test_darkhorse_integration.py::test_baseline_mode_is_bit_identical_to_the_original_release`). | **yes** |
| `darkhorse` | `tracker/darkhorse.py` → Node sidecar → the vendored Darkhorse runtime (`vendor/darkhorse_runtime`, compiled from optitrack-web; commit and per-file SHA-256 in its `MANIFEST.json`). | |

**What runs in `darkhorse` mode.** This is the Tier-1 code itself, not a re-implementation:

- **Association:** a physical plausibility gate, then a joint NIS gate against χ²₂(0.999).
- **Noise adaptation:** adaptive R̂, gated by whiteness, and bounded Q adaptation.
- **Consistency:** a NIS monitor, window mean against its 95 % band.
- **Lock:** a time-based lock on the estimate.
- **Reasons:** reason codes, from `src/sim/reasons.ts` in optitrack-web.
- **Loss handling:** the posterior is retained during a loss (HOLD / DEGRADED coast), then warm or cold reacquisition.
- **Search:** the shared `SearchSupervisor`, i.e. the same code the SIH simulation engine runs.
- **Feasibility:** the PS feasibility envelope.

**States** (Python names):

| State | Meaning |
|---|---|
| SEARCH | no target yet |
| ACQUIRE | first candidate, closing on it |
| TRACK | locked |
| DEGRADED | detection lost; coasting on the prediction; servos follow it |
| LOST | coast limit (2.6 s) passed; searching or holding |
| REACQUIRE | candidate after a loss |
| SAFE_STOP | fault latch |

The baseline adds PREDICT (its short coast). Motion is allowed in ACQUIRE, REACQUIRE, TRACK and DEGRADED, because the Darkhorse lock needs the loop closed. In SEARCH and LOST the gimbal moves only along the search setpoint.

**Units.** The Tier-1 thresholds were derived in pixels of the SIH26169 camera (1 px = 0.006253°). The runtime works in pixel-equivalent angles, k = px_per_deg × 0.006253 per axis, so each threshold keeps its pixel size on the phone camera. At 18.3 px/deg (1280 × 720, about 63° × 38° FOV):

| Tier-1 quantity | Pixel size | On the phone camera |
|---|---|---|
| lock enter | 17.6 px | 0.96° |
| lock exit | 48 px | 2.6° |
| lane pitch | 0.8 FOV | 0.8 FOV |
| CV process noise | — | 185 deg²/s³ |

Physical limits that are not pixel quantities are passed in and converted: the target-rate bound (`tracker.max_target_rate_deg_s`) and the search slew (`darkhorse.search_rate_deg_s`). `DarkhorseTracker.describe` prints the resolved values for the live calibration.

**Failure behaviour.** If the runtime does not answer within `darkhorse.reply_timeout_s` (250 ms), or answers with an error, or the process dies, the pipeline latches **SAFE_STOP**. The servos HOLD with PWM on, and nothing is ever commanded on a missing answer. This is tested: the sidecar is killed mid-run and the firmware core still reports PWM on.

## Search mode — `darkhorse.search_mode` (darkhorse mode only)

| Mode | Behaviour | Evidence |
|---|---|---|
| **`spiral`** (**default**) | The existing Tier-1 expanding spiral, from the boresight at search start (not FOV-aware). | Tier-1 default |
| `hybrid` | FOV-aware lawnmower at cold start. After a loss, the existing spiral runs around the loss point for 6.95 s (one spiral cycle), then the lawnmower. | T1-C+ study, simulation: cut restricted-mean acquisition by 3.33 s [−3.66, −2.99] on fresh seeds, reacquisition unchanged. **Not promoted:** one feasibility contradiction under the registered rule. Not the proven PS winner. |
| `lawnmower` | Planner only (dev-v1 design: a warm pass over the posterior, then the lawnmower). | dev-v1: faster acquisition, slower reacquisition (+1.6–1.8 s) |
| `auto` | Deterministic, documented rule, evaluated once from the live geometry: **hybrid if the boresight range exceeds one lane pitch on some axis** (the region can't be seen from the two range edges alone), else spiral. The resolved mode and the numbers are printed and recorded. | — |
| `hold` | No search motion: the gimbal holds when there is no target. This is the baseline tracker's behaviour. | — |

The planner's path is flown by its own follower. The Python pipeline sends the runtime's slew-limited setpoint as the command, still clipped to the host soft limits and the firmware limits. The console draws the planned path as the planner returned it; no pattern is ever drawn by the UI itself.

## Run mode (derived; shown in the console and written first in `run.json`)

| Run mode | Camera | Actuator | Moves motors |
|---|---|---|---|
| `SIMULATION` | synthetic | simulated ESP32 (Codex firmware core, simulated clock) | no |
| `RECORDED` | video file (fixed camera) | none / advisory | no |
| `PHONE_USB` | **real phone** (UVC or scrcpy) | MOCK ESP32 (Codex firmware core, wall clock) | no |
| `MAC_WEBCAM` | Mac built-in camera, **only when explicitly requested** | MOCK ESP32 | no |
| `REAL_HARDWARE` | real camera | **real ESP32** on a serial port that answered HELLO | **yes** |

`REAL_HARDWARE` cannot be selected without a real serial port. A mock actuator is never labelled real, and a Mac webcam is never labelled phone. `PHONE_USB` refuses to start without actual phone input: it never falls back to the Mac webcam or a file.

## Commands

```sh
python demo_phone.py --mode mock                       # PHONE_USB: phone camera + Darkhorse + mock ESP32
python demo_phone.py --mode mock --search hybrid       # the T1-C+ candidate planner
python demo_phone.py --mode mock --tracker baseline    # the existing tracker, same phone
python demo_phone.py --mode real --port /dev/cu.usbserial-XXXX   # REAL_HARDWARE (servos move)
python simulate.py --config my_override.json           # {"tracker": {"mode": "darkhorse"}} -> 12 scenarios through the firmware core
python replay_tracker.py runs/phone-YYYYMMDD-HHMMSS    # re-run and verify the tracker decisions of a recorded run
```

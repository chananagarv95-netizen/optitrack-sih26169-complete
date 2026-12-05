# Hardware bring-up — ESP32 + 2× MG996R

**Status: NOT YET PERFORMED.** No ESP32 or servo was connected during software integration. Every step below is a procedure to run, not a result.

Board: classic **ESP32-WROOM-32** (NodeMCU-style DevKit). **GPIO18 = PAN**, **GPIO19 = TILT**.
Firmware: `SOFTWARE-CODEX/ESP32-Control/firmware/` (Codex). Tools: Codex bench (`sih_control.bench`) and `SOFTWARE/direction_test.py` / `servo_setup.py`.

## Electrical arrangement

```
                 +5..6 V regulated servo supply (>= 3 A, 5 A recommended)
                 ──┬──────────────────────────────┬─────────
   [physical power │ switch in the + lead]         │
                   │                               │
             red ──┤ PAN MG996R              red ──┤ TILT MG996R
          orange ──┼──────── GPIO18       orange ──┼──────── GPIO19
           brown ──┘                       brown ──┘
                   │                               │
   supply − ───────┴───────────────┬───────────────┘   (star ground near the supply)
                                   │
                              ESP32 GND ──── ESP32 DevKit ──── USB ──── laptop
                                             (logic power from USB only)
```

- **Never** power the MG996Rs from the ESP32 3V3/5V pins, USB or thin breadboard rails.
- ESP32 GND **must** join the servo-supply ground. Without a common ground the signal has no reference: expect jitter or no motion.
- Identify lead functions from your servos' labels; colours vary.
- ESP32 outputs are 3.3 V logic. Confirm your MG996Rs respond; if not, add a unidirectional level buffer.
- Optional: 10 kΩ pull-downs on GPIO18/19; a 470–1000 µF capacitor across the servo supply near the servos.
- Keep the physical power switch within reach during every step.

## Step 0 — software on the laptop (once)

```sh
cd ~/SIH-Optical-Tracking-Phase1/SOFTWARE && source .venv/bin/activate
python -m pytest -q tests                                   # expect all passing
ls /dev/cu.*                                                # note the ports BEFORE plugging the ESP32
```

Plug in the ESP32. The new `/dev/cu.usbserial-*` or `/dev/cu.SLAB_USBtoUART` / `/dev/cu.wchusbserial*` is your PORT. Windows: `COMx` in Device Manager; Linux: `/dev/ttyUSB0`.

Flash (servo supply OFF). From `SOFTWARE-CODEX/ESP32-Control`:

```sh
.tools/arduino-cli upload --config-file .tools/arduino-cli.yaml --fqbn esp32:esp32:esp32 \
  --port PORT firmware/OpticalTracker --input-dir firmware/releases
```

## Step 1 — ESP32 connected, servos disconnected: protocol

```sh
cd ~/SIH-Optical-Tracking-Phase1/SOFTWARE
python servo_setup.py --port PORT show
```

Expect `state DISABLED`, `pwm False`, both axes `neutral 1500 us  10.00 us/deg  limits -10..+10  slew 10 deg/s  direction +1`. Then, from `SOFTWARE-CODEX/ESP32-Control`:

```sh
PYTHONPATH=python ../../SOFTWARE/.venv/bin/python -m sih_control.bench --port PORT test-stop
PYTHONPATH=python ../../SOFTWARE/.venv/bin/python -m sih_control.bench --port PORT test-timeout
```

Both must print `PASS`. Press the ESP32 reset and power-cycle it, then re-run `show`: it must come back DISABLED every time (no auto-enable). If you have a scope or logic analyser: no pulses on GPIO18/19 before ENABLE; 50 Hz, ~1500 µs after.

## Step 2 — one servo (PAN) connected, horn off or mechanism free

Servo supply ON.

```sh
python servo_setup.py --port PORT jog
```

| Check | Do | Expect |
|---|---|---|
| neutral | (on start it enables and goes to 0) | shaft moves to the neutral pulse, then holds |
| small + | `+` (1°) twice | slow, smooth motion; `pan_us` 1510, 1520 |
| small − | `-` four times | reverses, passes neutral |
| stop | (every jog ends in STOP) | holds position under light finger pressure |
| software limit | `goto 12` | refused: "outside the current firmware limits" |
| quit | `quit` | servo **holds** (STOP), no drop |

Then `python direction_test.py --port PORT` and answer honestly. A reversed axis prints the exact `CAL` fix.

## Step 3 — second servo (TILT) alone

Repeat step 2 with `axis tilt`. **Tilt carries the phone: support it by hand whenever PWM goes off** (DISABLE, e-stop, CAL writes).

## Step 4 — both servos

Connect both, then run `show`, a `jog` on both axes, and `direction_test.py`. Confirm the two signals are not swapped (commanding PAN must move the pan servo). Watch the supply voltage while both move: sag or resets mean the supply or wiring is inadequate.

## Step 5 — slow combined motion (still no tracking loop)

```sh
PYTHONPATH=python ../../SOFTWARE/.venv/bin/python -m sih_control.bench --port PORT test-pan --degrees 5 --rate 2
PYTHONPATH=python ../../SOFTWARE/.venv/bin/python -m sih_control.bench --port PORT test-tilt --degrees 5 --rate 2
```

Run from `SOFTWARE-CODEX/ESP32-Control`. Then continue with [REAL_HARDWARE_CALIBRATION.md](REAL_HARDWARE_CALIBRATION.md) (neutral, limits, speed, backlash, camera). **Do not start `demo.py` before that.**

## Record (fill in during bring-up)

| Item | Value |
|---|---|
| ESP32 board / USB bridge / port | |
| Servo supply V (idle / both moving) | |
| PAN: signal OK, direction OK, holds on STOP | |
| TILT: signal OK, direction OK, holds on STOP | |
| Reset / power-cycle → DISABLED | |
| `test-stop` / `test-timeout` | |

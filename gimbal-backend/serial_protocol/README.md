# Serial protocol v1 — laptop ↔ ESP32

Transport: USB serial, **115200 8N1**. ASCII lines, so it can be typed and read in any serial monitor.
Implemented in `protocol.py` (Python) and `firmware/esp32_pan_tilt/protocol.h` (firmware). A host-compiled
test (`tests/test_firmware_parser.py`) proves both parsers give identical results on ~3,000 valid and fuzzed frames.

## Frame

```
$<seq>,<CMD>[,<arg>...]*<CRC>\n
```

| Field | Rule |
|---|---|
| `$` | start byte |
| `seq` | 0–65535, decimal, no leading zeros. Echoed in the reply |
| `CMD` | one uppercase letter |
| `arg` | signed decimal integer, 1–5 digits (replies may also carry an uppercase word); at most 9 args |
| `CRC` | CRC-8 (poly 0x07, init 0x00, no reflection, check value `0xF4` for `123456789`) over the characters between `$` and `*`; 2 uppercase hex digits |
| length | ≤ 64 characters before `\n` (a trailing `\r` is tolerated) |

Anything that breaks a rule is answered with a NAK and **changes nothing**: no motion, no state change. A frame
whose CRC fails is NAKed with seq 0, because its seq cannot be trusted. Lines over 64 bytes are dropped whole.

Example: `$12,P,1600,1450*14` → reply `$12,A,P,1600,1450*46`.

## Commands (laptop → ESP32)

| CMD | Args | Meaning | Refused when |
|---|---|---|---|
| `P` | pan_us, tilt_us | position target, each 500–2500 µs; clamped to the stored limits; output slews at ≤ `rate` µs/s | disabled (`STATE`), e-stop (`ESTOP`), out of 500–2500 (`RANGE`) |
| `S` | — | stop: hold the current position | — |
| `H` | — | home: slew to the stored neutral | disabled, e-stop |
| `E` | — | enable: attach servos at neutral | e-stop latched |
| `D` | — | disable: pulses off (servos go limp) | — |
| `X` | — | **emergency stop**: pulses off, latched | — |
| `R` | — | reset the e-stop latch (stays disabled) | — |
| `Q` | — | status | — |
| `C` | axis, min_us, max_us, neutral_us, rate_us_s | calibration: axis 0 = pan, 1 = tilt; needs 500 ≤ min < neutral < max ≤ 2500 and 100 ≤ rate ≤ 5000 | enabled (`STATE`), invalid (`RANGE`) |
| `W` | — | save the `C` values to flash | enabled |
| `V` | — | version | — |

## Replies (ESP32 → laptop)

| Reply | Meaning |
|---|---|
| `seq,A,<CMD>` | acknowledged; for `P`: `seq,A,P,<pan_target>,<tilt_target>` after clamping |
| `seq,N,<CODE>` | refused. CODE ∈ `CRC FORMAT LEN CMD ARGS RANGE STATE ESTOP` |
| `seq,T,state,pan_us,tilt_us,pan_tgt,tilt_tgt,watchdog,rx_ok,rx_bad` | status; state 0 = disabled, 1 = enabled, 2 = e-stop |
| `seq,V,fw,proto` | version (also sent once at boot with seq 0) |

## Safety rules enforced by the firmware (independent of the laptop)

- Boots **disabled**: no pulses until `E`.
- Every target is clamped to the stored per-axis limits (defaults: pan 1000–2000 µs, tilt 1167–1833 µs ≈ ±45° / ±30°).
- Output slews toward the target at ≤ `rate` µs/s. This is the firmware-side command-rate limit.
- **Watchdog:** no `P/S/H/E` for 300 ms while enabled → hold the current position (status `watchdog = 1`).
- `X` latches until `R`; `E` is refused while latched.
- Malformed input never moves anything.

The laptop adds its own layer:
- software soft limits and step/rate limits (`tracker/controller.py`);
- the absolute 500–2500 µs window is checked before sending;
- a reply timeout of 80 ms;
- after 3 consecutive failures → **SAFE_STOP**: sends stop (hold) if the link still answers, and nothing more is sent.

The laptop never disables the servos on its own: a limp MG996R lets the tilt payload drop. Power removal is the operator's `X` (e-stop) or the supply switch.

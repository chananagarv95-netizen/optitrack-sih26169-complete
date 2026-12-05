# SIH ESP32 serial protocol v1

Integration contract for Claude's tracker: classic ESP32-WROOM-32, 115200 baud, 8N1. Pins 18=pan, 19=tilt. No servo position feedback exists. This firmware lives in `SOFTWARE-CODEX/ESP32-Control/`; it does not replace the CV tracker or simulated actuator.

## Framing

Request: `@1,<sid>,<seq>,<COMMAND>[,<arg>...]*<CRC>\n`

Response: `@<JSON>*<CRC>\n`

CRC is **CRC-16/CCITT-FALSE** (poly 0x1021, init 0xFFFF, no reflection, xorout 0), exactly four uppercase hexadecimal digits. Calculate over ASCII payload between `@` and `*`, excluding both. `123456789` gives `29B1`. Python `sih_control.protocol.frame()` produces complete packets; do not type a placeholder checksum into a serial monitor.

Requests have at most 160 payload bytes. Responses have at most 767 payload bytes. LF or CRLF terminates requests. Integers only: no floats, plus sign, whitespace or non-ASCII. Partial requests expire after 100 ms; a new `@` restarts framing. Garbage before `@` is ignored. Malformed frames, bad CRCs, invalid commands and rejected limits do not refresh the watchdog. CRC detects corruption; it is not authentication.

## Session and sequence

1. Send `HELLO` with sid=0 and any nonzero uint32 sequence. Read the new nonzero `sid` and actual calibration/limits from its response. HELLO stops an existing trajectory; use one controlling client only.
2. Start subsequent sequence numbers at 1, increasing monotonically (uint32, never wrap within a session). Send one transaction at a time; match responses by both `seq` and `cmd`. No automatic movement retry or re-enable after errors.
3. `ENABLE` explicitly enables PWM. At cold start, the first pulse is the configured neutral. This can move a shaft whose physical angle differs; slew limiting cannot know the initial shaft angle.
4. Send `MOVE` at 10–20 Hz while the tracker has valid targets. Each accepted fresh movement command or PING renews the 500 ms default lease. Do not keep sending PING after loss of control/tracking unless deliberately requesting an operator-supervised hold.
5. On tracking loss send STOP. STOP, DISABLE, ESTOP, timeout and transport overflow invalidate the session. To resume, explicitly HELLO and ENABLE. Queued requests from the old session cannot restart motion.

STOP / DISABLE / ESTOP / STATUS accept any sid and nonzero seq, but still require valid framing and argument count. STATUS does not consume a session sequence or renew a lease. Duplicate of the most recently processed authenticated request returns the cached reply without re-execution or lease renewal; its telemetry may be stale. A changed request with that sequence or an older sequence is rejected. HELLO is never retried automatically: it creates a new session each time.

## Commands

Angles are **centidegrees relative to calibrated neutral**: 100 = 1 degree. They are commanded angles derived from a nominal pulse mapping, not measured shaft angles. Axis order in arrays is always `[pan, tilt]`.

| Command and arguments | Effect / constraints |
|---|---|
| HELLO | sid must be 0; new session, detailed status, no automatic enable |
| ENABLE | Explicit PWM enable; refuses ESTOP/FAULT; repeated fresh ENABLE keeps current target |
| PAN,p_cd | Absolute pan target; tilt target unchanged |
| TILT,t_cd | Absolute tilt target; pan target unchanged |
| MOVE,p_cd,t_cd | Atomic two-axis absolute target; reject entire command if either invalid |
| HOME | Slew both targets to logical zero; ENABLE required |
| STOP | Cancel test/trajectory, hold last issued PWM setpoint; new session required |
| DISABLE | Turn PWM off; gravity may move payload; new session required |
| ESTOP | Turn PWM off and latch; independent physical power cutoff remains necessary |
| CLEAR | Clear serial/physical ESTOP only when physical input is inactive; remain DISABLED; HELLO again |
| STATUS | Detailed state/configuration; does not keep motion alive |
| PING | Renew lease only while ENABLED; fresh valid session/seq required |
| TEST,PAN\|TILT,amplitude_cd,rate_cd_s | Finite slow sweep 0 → +amplitude → −amplitude → 0; 1–1000 cd, 1–500 cd/s; also constrained by calibrated limits/rate; other axis holds |
| CAL,PAN\|TILT,neutral_us,slope_x100,min_cd,max_cd,rate_cd_s,direction | Atomic axis calibration; DISABLED only; resets logical commanded positions to zero; no PWM |
| WATCHDOG,ms | 250–2000 ms, DISABLED only |
| SAVE | Persist current calibration/watchdog to NVS; DISABLED only |
| LOAD | Validate/load saved calibration; DISABLED only |
| DEFAULTS | Restore conservative RAM defaults; does not erase NVS until SAVE; DISABLED only |

CAL slope is microseconds per degree × 100: `1000` = 10 μs/degree. Example arguments: `PAN,1500,1000,-1000,1000,1000,1`. This is the default nominal mapping, not a measurement. Direction is +1 or −1. Neutral 1200–1800 μs, slope 100–2000, rate 1–3000 cd/s. Limits must contain zero, have min < max, remain within pan ±7000 / tilt ±5000 cd, and map inside the hard electrical envelope 1000–2000 μs. These ceilings are not validated usable travel. Defaults are ±1000 cd, 1000 cd/s, 1500 μs neutral, nominal 10 μs/degree, +1. Default output span is 1400–1600 μs. Expand only after unloaded hardware calibration and mechanical clearance checks.

CAL/LOAD/DEFAULTS/WATCHDOG cannot run in STOPPED/TIMED_OUT (holding PWM); DISABLE, HELLO, then configure. SAVE is explicit; no EEPROM/NVS writes in the motion loop. Persisted records include version and CRC; boot with invalid/missing storage uses defaults, always DISABLED.

## Responses and states

Every reply has `v`, `sid` (current session, possibly zero), `seq`, `ok`, `cmd`, `error`, `state`, `reason`, `commanded_cd`, `target_cd`, `pulse_us`, `pwm`, `feedback:false`, `test_axis` (-1=none, 0=pan, 1=tilt), `lease_ms`. Detailed HELLO/STATUS also includes `watchdog_ms`, `cal_pan`, `cal_tilt` (the six CAL numbers in order), `config_source`, `config_revision`, `physical_estop`. `pulse_us` is zero when PWM is off; otherwise it is the requested pulse, not an oscilloscope measurement. No `encoder_*` or actual angle is reported.

States: DISABLED, ENABLED, STOPPED, TIMED_OUT, ESTOP, FAULT. STOPPED and TIMED_OUT hold PWM if it was on; they never continue the previous trajectory. The open-loop servo may still physically approach the last issued setpoint. DISABLED/ESTOP/FAULT stop PWM. Servo power is not switched by firmware. LOOP_OVERRUN (>100 ms enabled scheduler gap, unless watchdog has already expired) or PWM failure latches FAULT; reboot required. Calibration and enable are not restored automatically after reboot.

Errors: FRAME replies (`seq=0`) can report FRAME_TIMEOUT, FRAMING, CHECKSUM_FORMAT, CRC, NON_ASCII, TOO_LONG, FIELDS, HEADER, COMMAND_FORMAT. Command errors include ARGS, NUMBER, RANGE, LIMIT, CAL_RANGE, SESSION, SEQUENCE, UNKNOWN_COMMAND, NOT_ENABLED, TEST_BUSY, DISABLE_REQUIRED, LATCHED, STATE, STORAGE, PWM. Error replies are not movement acknowledgments. No periodic unsolicited status is emitted: poll STATUS sparingly (e.g. 2 Hz). A lost/disconnected laptop is detected by the lease even if USB power remains connected.

## Tracker handoff

Claude’s concurrent `SOFTWARE/` tracker uses a different CRC-8 pulse protocol. Use [the Python compatibility adapter](integration/CLAUDE_TRACKER_HANDOFF.md); its legacy wire encoder cannot talk directly to this firmware.

Use `from sih_control import TrackerLink` and `TrackerLink.open(port)`; then `hello()`, inspect limits, `enable()`, `move_degrees(pan, tilt)`. On tracking loss `stop()`; on serial error do not auto-enable. On controlled shutdown choose STOP to hold a supported load or DISABLE after physically supporting it. Host connection close sends STOP best-effort; transport failure still relies on the firmware watchdog. Angle commands cannot substitute for encoder feedback. The existing TypeScript virtual actuator's encoder fields must not be populated with these commanded angles.

`--port mock` runs the identical C++ controller without hardware. A TCP mock can also be used through `socket://127.0.0.1:8765`; its PWM is simulated and SAVE lasts only for that mock process. See ESP32_IMPLEMENTATION.md for launch commands.

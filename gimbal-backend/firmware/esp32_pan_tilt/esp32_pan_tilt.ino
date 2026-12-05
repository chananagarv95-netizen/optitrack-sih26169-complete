// ESP32 pan/tilt servo controller for 2 x MG996R, protocol v1 (SOFTWARE/serial_protocol/README.md).
//
// Safety behaviour (independent of the laptop):
//  * Boots DISABLED: no servo pulses until an explicit E (enable). On enable both servos go to the stored
//    neutral (a hobby servo has no position feedback, so the first pulse may cause a step from wherever it
//    rests; centre it by hand before enabling).
//  * Every accepted target is clamped to the stored per-axis limits; out-of-window values are rejected.
//  * Output slews toward the target at <= max_us_per_s per axis (command-rate limiting in firmware).
//  * Watchdog: no motion command (P/S/H/E) for WATCHDOG_MS while enabled -> hold the current position.
//  * X = emergency stop: pulses off, latched until R; E is refused while latched.
//  * Malformed/CRC-failed frames are NAKed and never change state. Lines longer than 64 bytes are dropped.
//
// Build: Arduino IDE / arduino-cli, board "ESP32 Dev Module", library "ESP32Servo" (Kevin Harrington).
// NOT VERIFIED on hardware: not compiled for ESP32 in this environment (no toolchain installed). The parser
// (protocol.h) is compiled and tested on the host.

#include <ESP32Servo.h>
#include <Preferences.h>
#include "protocol.h"

// ---- wiring (ASSUMED defaults; change to match your board) --------------------------------------------
const int PAN_PIN = 18;
const int TILT_PIN = 19;
// ---- behaviour -----------------------------------------------------------------------------------------
const unsigned long WATCHDOG_MS = 300;
const unsigned long TICK_MS = 20;          // 50 Hz servo update
const int FW_VERSION = 1, PROTO_VERSION = 1;

struct AxisCfg { int lo, hi, neutral, rate; };
// Defaults = commissioning limits (pan +/-45 deg, tilt +/-30 deg at a nominal 11.1 us/deg).
AxisCfg cfg[2] = {{1000, 2000, 1500, 2200}, {1167, 1833, 1500, 2200}};

Servo servo[2];
const int PINS[2] = {PAN_PIN, TILT_PIN};
float cur[2] = {1500, 1500};
int tgt[2] = {1500, 1500};
bool enabled = false, estop = false, wd = false;
unsigned long lastMotionCmd = 0, lastTick = 0;
uint32_t rxOk = 0, rxBad = 0;
Preferences prefs;

char buf[proto::MAX_LINE + 4];
int blen = 0;
bool discarding = false;

void reply(const char *payload) {
  char out[proto::MAX_LINE + 8];
  proto::frame(payload, out);
  Serial.print(out);
}

void nak(uint16_t seq, const char *code) {
  char p[40];
  snprintf(p, sizeof p, "%u,N,%s", seq, code);
  reply(p);
}

void ack(uint16_t seq, char cmd) {
  char p[40];
  snprintf(p, sizeof p, "%u,A,%c", seq, cmd);
  reply(p);
}

int clampAxis(int a, int v) { return v < cfg[a].lo ? cfg[a].lo : (v > cfg[a].hi ? cfg[a].hi : v); }

void loadCfg() {
  prefs.begin("pantilt", true);
  for (int a = 0; a < 2; a++) {
    char k[8];
    snprintf(k, sizeof k, "ax%d", a);
    AxisCfg c;
    if (prefs.getBytes(k, &c, sizeof c) == sizeof c && c.lo >= proto::PULSE_MIN && c.lo < c.neutral &&
        c.neutral < c.hi && c.hi <= proto::PULSE_MAX && c.rate >= 100 && c.rate <= 5000)
      cfg[a] = c;
  }
  prefs.end();
}

void saveCfg() {
  prefs.begin("pantilt", false);
  for (int a = 0; a < 2; a++) {
    char k[8];
    snprintf(k, sizeof k, "ax%d", a);
    prefs.putBytes(k, &cfg[a], sizeof cfg[a]);
  }
  prefs.end();
}

void disableServos() {
  for (int a = 0; a < 2; a++) servo[a].detach();
  enabled = false;
}

void handle(const proto::Frame &f) {
  char p[64];
  switch (f.cmd) {
    case 'P':
      if (estop) return nak(f.seq, "ESTOP");
      if (!enabled) return nak(f.seq, "STATE");
      tgt[0] = clampAxis(0, f.args[0]);
      tgt[1] = clampAxis(1, f.args[1]);
      lastMotionCmd = millis();
      wd = false;
      snprintf(p, sizeof p, "%u,A,P,%d,%d", f.seq, tgt[0], tgt[1]);
      return reply(p);
    case 'S':
      tgt[0] = (int)cur[0]; tgt[1] = (int)cur[1];
      lastMotionCmd = millis();
      return ack(f.seq, 'S');
    case 'H':
      if (estop) return nak(f.seq, "ESTOP");
      if (!enabled) return nak(f.seq, "STATE");
      tgt[0] = cfg[0].neutral; tgt[1] = cfg[1].neutral;
      lastMotionCmd = millis();
      wd = false;
      return ack(f.seq, 'H');
    case 'E':
      if (estop) return nak(f.seq, "ESTOP");
      if (!enabled) {
        for (int a = 0; a < 2; a++) {
          cur[a] = tgt[a] = cfg[a].neutral;
          servo[a].setPeriodHertz(50);
          servo[a].attach(PINS[a], proto::PULSE_MIN, proto::PULSE_MAX);
          servo[a].writeMicroseconds(cfg[a].neutral);
        }
        enabled = true;
      }
      lastMotionCmd = millis();
      wd = false;
      return ack(f.seq, 'E');
    case 'D':
      disableServos();
      return ack(f.seq, 'D');
    case 'X':
      disableServos();
      estop = true;
      return ack(f.seq, 'X');
    case 'R':
      estop = false;
      return ack(f.seq, 'R');
    case 'Q':
      snprintf(p, sizeof p, "%u,T,%d,%d,%d,%d,%d,%d,%lu,%lu", f.seq, estop ? 2 : (enabled ? 1 : 0), (int)cur[0], (int)cur[1],
               tgt[0], tgt[1], wd ? 1 : 0, (unsigned long)(rxOk % 100000), (unsigned long)(rxBad % 100000));
      return reply(p);
    case 'C':
      if (enabled) return nak(f.seq, "STATE");
      cfg[f.args[0]] = {(int)f.args[1], (int)f.args[2], (int)f.args[3], (int)f.args[4]};
      return ack(f.seq, 'C');
    case 'W':
      if (enabled) return nak(f.seq, "STATE");
      saveCfg();
      return ack(f.seq, 'W');
    case 'V':
      snprintf(p, sizeof p, "%u,V,%d,%d", f.seq, FW_VERSION, PROTO_VERSION);
      return reply(p);
  }
}

void processLine() {
  proto::Frame f;
  proto::Err e = proto::parse(buf, blen, f);
  if (e != proto::OK) {
    rxBad++;
    return nak(0, proto::ERR_NAME[e]);   // seq is untrusted on a bad frame
  }
  rxOk++;
  handle(f);
}

void setup() {
  Serial.begin(115200);
  loadCfg();
  ESP32PWM::allocateTimer(0);
  lastTick = millis();
  reply("0,V,1,1");
}

void loop() {
  while (Serial.available()) {
    char c = (char)Serial.read();
    if (c == '\n') {
      if (!discarding && blen > 0) processLine();
      else if (discarding) { rxBad++; nak(0, "LEN"); }
      blen = 0;
      discarding = false;
    } else if (!discarding) {
      if (blen >= proto::MAX_LINE + 1) { discarding = true; blen = 0; }   // +1 allows a trailing '\r'
      else buf[blen++] = c;
    }
  }
  unsigned long now = millis();
  if (now - lastTick >= TICK_MS) {
    float dt = (now - lastTick) / 1000.0f;
    lastTick = now;
    if (enabled) {
      if (now - lastMotionCmd > WATCHDOG_MS && !wd) {   // host silent: hold where we are
        tgt[0] = (int)cur[0]; tgt[1] = (int)cur[1];
        wd = true;
      }
      for (int a = 0; a < 2; a++) {
        float step = cfg[a].rate * dt, d = tgt[a] - cur[a];
        cur[a] += d > step ? step : (d < -step ? -step : d);
        servo[a].writeMicroseconds((int)(cur[a] + 0.5f));
      }
    }
  }
}

// Laptop <-> ESP32 serial protocol v1: frame parser. Mirrors SOFTWARE/serial_protocol/protocol.py (direction
// 'to_device') exactly, including the order in which errors are reported; tests/test_firmware_parser.py
// compiles this header on the host and checks both parsers agree. Plain C++, no heap, no Arduino dependency.
//
// Frame:   $<seq>,<CMD>[,<int>...]*<CRC>\n     CRC-8 poly 0x07 init 0 over the payload, 2 uppercase hex digits
#pragma once
#include <stdint.h>
#include <string.h>

namespace proto {

const int MAX_LINE = 64, MAX_ARGS = 9, PULSE_MIN = 500, PULSE_MAX = 2500;
enum Err { OK = 0, E_CRC, E_FORMAT, E_LEN, E_CMD, E_ARGS, E_RANGE };
static const char *const ERR_NAME[] = {"OK", "CRC", "FORMAT", "LEN", "CMD", "ARGS", "RANGE"};

struct Frame {
  uint16_t seq;
  char cmd;
  int32_t args[MAX_ARGS];
  uint8_t nargs;
};

inline uint8_t crc8(const char *d, int n) {
  uint8_t crc = 0;
  for (int i = 0; i < n; i++) {
    crc ^= (uint8_t)d[i];
    for (int b = 0; b < 8; b++) crc = (crc & 0x80) ? (uint8_t)((crc << 1) ^ 0x07) : (uint8_t)(crc << 1);
  }
  return crc;
}

inline int expected_args(char c) {
  switch (c) {
    case 'P': return 2;
    case 'C': return 5;
    case 'S': case 'H': case 'E': case 'D': case 'X': case 'R': case 'Q': case 'W': case 'V': return 0;
    default: return -1;
  }
}

inline int hexval(char c) {
  if (c >= '0' && c <= '9') return c - '0';
  if (c >= 'A' && c <= 'F') return c - 'A' + 10;
  return -1;
}

// Parse one line (len excludes nothing; trailing \r/\n are stripped here). Never touches state on error.
inline Err parse(const char *line, int len, Frame &f) {
  for (int i = 0; i < len; i++) if ((uint8_t)line[i] > 127) return E_FORMAT;  // non-ASCII, as the Python decoder
  while (len > 0 && (line[len - 1] == '\n' || line[len - 1] == '\r')) len--;
  if (len > MAX_LINE) return E_LEN;
  if (len < 6 || line[0] != '$' || line[len - 3] != '*') return E_FORMAT;
  int h1 = hexval(line[len - 2]), h0 = hexval(line[len - 1]);
  if (h1 < 0 || h0 < 0) return E_FORMAT;
  const char *p = line + 1;
  int n = len - 4;  // payload length
  if (crc8(p, n) != (uint8_t)(h1 * 16 + h0)) return E_CRC;

  // seq: "0" or [1-9][0-9]{0,4}
  int i = 0;
  long seq = 0;
  if (i >= n || p[i] < '0' || p[i] > '9') return E_FORMAT;
  if (p[i] == '0') { i++; }
  else { int d = 0; while (i < n && p[i] >= '0' && p[i] <= '9') { if (++d > 5) return E_FORMAT; seq = seq * 10 + (p[i] - '0'); i++; } }
  if (i >= n || p[i] != ',') return E_FORMAT;
  i++;
  if (i >= n || p[i] < 'A' || p[i] > 'Z') return E_FORMAT;
  char cmd = p[i++];

  int nargs = 0;
  bool alpha = false;
  long vals[16];
  while (i < n) {
    if (p[i] != ',') return E_FORMAT;
    i++;
    int s = i;
    while (i < n && p[i] != ',') i++;
    int tl = i - s;
    const char *t = p + s;
    bool num = false, up = false;
    if (tl >= 1) {
      int k = (t[0] == '-') ? 1 : 0, digits = tl - k;
      num = digits >= 1 && digits <= 5;
      for (int j = k; num && j < tl; j++) num = t[j] >= '0' && t[j] <= '9';
      up = tl <= 6;
      for (int j = 0; up && j < tl; j++) up = t[j] >= 'A' && t[j] <= 'Z';
    }
    if (!num && !up) return E_FORMAT;
    if (num) {
      long v = 0;
      for (int j = (t[0] == '-') ? 1 : 0; j < tl; j++) v = v * 10 + (t[j] - '0');
      if (t[0] == '-') v = -v;
      if (nargs < 16) vals[nargs] = v;
    } else {
      alpha = true;
    }
    nargs++;
  }
  if (seq > 65535) return E_FORMAT;
  if (nargs > MAX_ARGS) return E_ARGS;
  int want = expected_args(cmd);
  if (want < 0) return E_CMD;
  if (nargs != want || alpha) return E_ARGS;
  if (cmd == 'P') {
    for (int j = 0; j < 2; j++) if (vals[j] < PULSE_MIN || vals[j] > PULSE_MAX) return E_RANGE;
  }
  if (cmd == 'C') {
    long axis = vals[0], lo = vals[1], hi = vals[2], mid = vals[3], rate = vals[4];
    if ((axis != 0 && axis != 1) || !(PULSE_MIN <= lo && lo < mid && mid < hi && hi <= PULSE_MAX) || rate < 100 || rate > 5000)
      return E_RANGE;
  }
  f.seq = (uint16_t)seq;
  f.cmd = cmd;
  f.nargs = (uint8_t)nargs;
  for (int j = 0; j < nargs; j++) f.args[j] = (int32_t)vals[j];
  return OK;
}

// Build "$<payload>*HH\n" into out (size >= MAX_LINE + 2). Returns length.
inline int frame(const char *payload, char *out) {
  int n = (int)strlen(payload);
  uint8_t c = crc8(payload, n);
  static const char HEX[] = "0123456789ABCDEF";
  out[0] = '$';
  memcpy(out + 1, payload, n);
  out[n + 1] = '*';
  out[n + 2] = HEX[c >> 4];
  out[n + 3] = HEX[c & 15];
  out[n + 4] = '\n';
  out[n + 5] = 0;
  return n + 5;
}

}  // namespace proto

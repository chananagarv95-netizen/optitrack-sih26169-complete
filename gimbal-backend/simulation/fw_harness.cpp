// Host harness around the Codex ESP32 firmware core (SOFTWARE-CODEX/ESP32-Control/firmware/OpticalTracker/
// ControlCore.cpp, compiled UNMODIFIED). Lets the Claude tracker run against the real firmware logic on a
// simulated clock (closed-loop simulation) or on the wall clock (live mock).
//
// stdin lines:  @...*CRC        protocol frame, fed byte by byte at the current time
//               #T <ms>         (sim mode) advance firmware time to <ms>, ticking every <= 5 ms
//               #Q              print "#S <state> <pwm> <cmd_pan_cd> <cmd_tilt_cd> <pulse_pan> <pulse_tilt>"
// stdout:       firmware replies "@{json}*CRC" and "#S ..." lines.
// Usage: fw_harness [--realtime]
#include "ControlCore.h"
#include <chrono>
#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <poll.h>
#include <unistd.h>

struct Output : sih::Output {
  bool enable(int, int) override { return true; }
  bool write(int, int) override { return true; }
  void disable() override {}
};
struct Storage : sih::Storage {
  sih::Config saved{};
  bool exists = false;
  bool load(sih::Config &c) override { if (exists) c = saved; return exists; }
  bool save(const sih::Config &c) override { saved = c; exists = true; return true; }
};
struct Sink : sih::Sink {
  void payload(const char *p) override { std::printf("@%s*%04X\n", p, unsigned(sih::crc16(p, strlen(p)))); std::fflush(stdout); }
};

int main(int argc, char **argv) {
  bool realtime = argc > 1 && !strcmp(argv[1], "--realtime");
  Output out; Storage st; Sink sink;
  sih::Controller c(out, st, sink, 0x2468ACE0u);
  const auto t0 = std::chrono::steady_clock::now();
  uint32_t now = 0;
  auto wall = [&]() { return uint32_t(std::chrono::duration_cast<std::chrono::milliseconds>(std::chrono::steady_clock::now() - t0).count()); };
  c.begin(now);
  std::fprintf(stderr, "FW_HARNESS_READY\n"); std::fflush(stderr);
  char line[1024]; size_t n = 0;
  while (true) {
    if (realtime) { now = wall(); c.tick(now); }
    pollfd fd{STDIN_FILENO, POLLIN, 0};
    int r = poll(&fd, 1, realtime ? 5 : -1);
    if (r < 0) break;
    if (r == 0) continue;
    char ch;
    ssize_t k = read(STDIN_FILENO, &ch, 1);
    if (k <= 0) break;
    if (ch != '\n') { if (n < sizeof(line) - 1) line[n++] = ch; continue; }
    line[n] = 0;
    if (line[0] == '#' && line[1] == 'T' && !realtime) {
      uint32_t target = uint32_t(strtoul(line + 2, nullptr, 10));
      while (now < target) { now = (target - now > 5) ? now + 5 : target; c.tick(now); }
    } else if (line[0] == '#' && line[1] == 'Q') {
      if (realtime) { now = wall(); c.tick(now); }
      std::printf("#S %d %d %d %d %d %d\n", int(c.state()), c.pwmEnabled() ? 1 : 0, int(c.commanded(0)), int(c.commanded(1)), c.pulse(0), c.pulse(1));
      std::fflush(stdout);
    } else {
      if (realtime) now = wall();
      for (size_t i = 0; i < n; i++) c.feed(line[i], now);
      c.feed('\n', now);
      c.tick(now);
    }
    n = 0;
  }
  return 0;
}

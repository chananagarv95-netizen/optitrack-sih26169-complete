// Host harness for firmware/esp32_pan_tilt/protocol.h: one line in -> "OK seq cmd a,b,..." or the error name.
#include <cstdio>
#include <cstring>
#include "../firmware/esp32_pan_tilt/protocol.h"
int main() {
  static char line[4096];
  while (fgets(line, sizeof line, stdin)) {
    int n = (int)strlen(line);
    proto::Frame f;
    proto::Err e = proto::parse(line, n, f);
    if (e != proto::OK) { printf("%s\n", proto::ERR_NAME[e]); continue; }
    printf("OK %u %c", f.seq, f.cmd);
    for (int i = 0; i < f.nargs; i++) printf("%s%d", i ? "," : " ", (int)f.args[i]);
    printf("\n");
  }
  return 0;
}

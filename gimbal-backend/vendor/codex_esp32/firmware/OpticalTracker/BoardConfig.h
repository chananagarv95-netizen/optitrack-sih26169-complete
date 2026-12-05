#pragma once
// Classic ESP32-WROOM-32 / NodeMCU DevKit only. Override via build flags if rewired.
#ifndef SIH_PAN_PIN
#define SIH_PAN_PIN 18
#endif
#ifndef SIH_TILT_PIN
#define SIH_TILT_PIN 19
#endif
// Optional normally-closed E-stop sense loop: pin to GND when healthy, open = trip.
// -1 disables this optional input. A physical servo-supply cut-off is still required.
#ifndef SIH_ESTOP_PIN
#define SIH_ESTOP_PIN -1
#endif
constexpr bool safeSignalPin(int p) {
  return p==13 || p==14 || p==16 || p==17 || p==18 || p==19 || p==21 || p==22 ||
         p==23 || p==25 || p==26 || p==27 || p==32 || p==33;
}
static_assert(safeSignalPin(SIH_PAN_PIN) && safeSignalPin(SIH_TILT_PIN),
              "Use output-capable non-strapping pins; GPIO0,2,12,15 and flash/input-only pins are prohibited");
static_assert(SIH_PAN_PIN != SIH_TILT_PIN, "PAN and TILT require separate signals");
static_assert(SIH_ESTOP_PIN == -1 || (safeSignalPin(SIH_ESTOP_PIN) &&
              SIH_ESTOP_PIN != SIH_PAN_PIN && SIH_ESTOP_PIN != SIH_TILT_PIN), "Invalid E-stop pin");
constexpr unsigned SIH_BAUD = 115200;
constexpr unsigned SIH_PWM_HZ = 50;
constexpr unsigned SIH_PWM_BITS = 16; // Supported on the classic ESP32; not an S3 build.

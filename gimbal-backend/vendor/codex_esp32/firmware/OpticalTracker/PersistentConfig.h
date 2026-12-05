#pragma once
#include "ControlCore.h"
#include <string.h>
#include <stddef.h>
namespace sih {
// Fixed versioned record; zero padding before writing. Invalid records never reach PWM.
struct ConfigRecord { uint32_t magic,version; Config config; uint16_t checksum,reserved; };
static_assert(sizeof(Config)==52,"Update storage format if Config changes");
static_assert(sizeof(ConfigRecord)==64,"Unexpected storage layout");
inline ConfigRecord packConfig(const Config& c) {
  ConfigRecord r{};r.magic=0x53494831;r.version=1;r.config=c;
  r.checksum=crc16(reinterpret_cast<const char*>(&r),offsetof(ConfigRecord,checksum));return r;
}
inline bool unpackConfig(const ConfigRecord& r,Config& c) {
  if(r.magic!=0x53494831 || r.version!=1 || r.reserved!=0 ||
     r.checksum!=crc16(reinterpret_cast<const char*>(&r),offsetof(ConfigRecord,checksum)) || !validConfig(r.config)) return false;
  c=r.config;return true;
}
}

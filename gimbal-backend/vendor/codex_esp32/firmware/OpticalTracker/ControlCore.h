#pragma once
#include <stdint.h>
#include <stddef.h>
namespace sih {
constexpr size_t MAX_REQUEST=160, MAX_RESPONSE=768;
uint16_t crc16(const char* data, size_t length);
struct AxisConfig { int32_t neutral_us, us_per_degree_x100, min_cd, max_cd, rate_cd_s, direction; };
struct Config { AxisConfig axis[2]; uint32_t watchdog_ms; };
Config defaults();
bool validConfig(const Config& c);
struct Output {
  virtual ~Output() {}
  virtual bool enable(int pan_us,int tilt_us)=0;
  virtual bool write(int pan_us,int tilt_us)=0;
  virtual void disable()=0;
};
struct Storage {
  virtual ~Storage() {}
  virtual bool load(Config& c)=0;
  virtual bool save(const Config& c)=0;
};
struct Sink { virtual ~Sink() {} virtual void payload(const char* p)=0; };
enum class State { Disabled, Enabled, Stopped, TimedOut, Estop, Fault };
class Controller {
 public:
  Controller(Output& out,Storage& storage,Sink& sink,uint32_t session_seed=1);
  void begin(uint32_t now);
  void feed(char byte,uint32_t now);
  void tick(uint32_t now);
  void emergency(bool active,uint32_t now);
  void transportFault(uint32_t now);
  State state() const { return state_; }
  bool pwmEnabled() const { return pwm_; }
  int32_t commanded(unsigned axis) const { return int32_t(position_[axis]/1000); }
  int32_t target(unsigned axis) const { return target_[axis]; }
  int pulse(unsigned axis) const;
  const Config& config() const { return cfg_; }
  uint32_t session() const { return session_; }
  uint32_t revision() const { return revision_; }
 private:
  Output& out_; Storage& storage_; Sink& sink_;
  Config cfg_{}; State state_=State::Disabled; bool pwm_=false,physical_estop_=false;
  const char* reason_="BOOT"; const char* config_source_="DEFAULT";
  int64_t position_[2]={0,0}; int32_t target_[2]={0,0};
  uint32_t now_=0,last_step_=0,last_live_=0,session_=0,session_counter_=1,last_seq_=0,revision_=0;
  int test_axis_=-1,test_step_=0; int32_t test_amp_=0,test_rate_=0;
  char rx_[MAX_REQUEST+6]{}; size_t rx_len_=0; bool receiving_=false; uint32_t frame_start_=0;
  char last_request_[MAX_REQUEST+1]{},last_response_[MAX_RESPONSE]{},response_[MAX_RESPONSE]{};
  bool capture_=false;
  void dispatch(char* body);
  void reply(uint32_t seq,bool ok,const char* cmd,const char* error="",bool details=false);
  void parserError(const char* error);
  void hold(State state,const char* reason);
  void off(State state,const char* reason);
  void invalidate();
  void resetPositions();
  bool write();
  const char* stateName() const;
  void remember(const char* body,uint32_t seq);
};
}

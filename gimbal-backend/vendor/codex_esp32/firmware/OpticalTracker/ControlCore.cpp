#include "ControlCore.h"
#include <stdio.h>
#include <string.h>
#include <stdlib.h>
#include <limits.h>
#include <errno.h>
#include <inttypes.h>
#include <initializer_list>
namespace sih {
uint16_t crc16(const char* p,size_t n) {
  uint16_t c=0xffff;
  while(n--) { c^=uint16_t(uint8_t(*p++))<<8; for(int k=0;k<8;k++) c=(c&0x8000)?uint16_t((c<<1)^0x1021):uint16_t(c<<1); }
  return c;
}
Config defaults() { Config c{}; for(auto& a:c.axis) a={1500,1000,-1000,1000,1000,1}; c.watchdog_ms=500; return c; }
static int mapped(const AxisConfig& a,int32_t cd) {
  int64_t n=int64_t(cd)*a.us_per_degree_x100*a.direction;
  return int(a.neutral_us+(n>=0?(n+5000)/10000:-((-n+5000)/10000)));
}
bool validConfig(const Config& c) {
  if(c.watchdog_ms<250 || c.watchdog_ms>2000) return false;
  for(unsigned i=0;i<2;i++) {
    const auto& a=c.axis[i]; int limit=i?5000:7000;
    if(a.neutral_us<1200 || a.neutral_us>1800 || a.us_per_degree_x100<100 || a.us_per_degree_x100>2000 ||
       a.min_cd < -limit || a.max_cd>limit || a.min_cd>0 || a.max_cd<0 || a.min_cd>=a.max_cd ||
       a.rate_cd_s<1 || a.rate_cd_s>3000 || (a.direction!=1 && a.direction!=-1)) return false;
    for(int32_t p:{a.min_cd,a.max_cd}) if(mapped(a,p)<1000 || mapped(a,p)>2000) return false;
  }
  return true;
}
Controller::Controller(Output& o,Storage& st,Sink& s,uint32_t seed):out_(o),storage_(st),sink_(s),session_counter_(seed?seed:1) {}
void Controller::begin(uint32_t now) {
  now_=last_step_=last_live_=now; cfg_=defaults(); Config saved{};
  if(storage_.load(saved) && validConfig(saved)) { cfg_=saved; config_source_="SAVED"; }
  off(State::Disabled,"BOOT"); resetPositions();
}
void Controller::invalidate() { session_=0;last_seq_=0;last_request_[0]=last_response_[0]=0;capture_=false; }
void Controller::resetPositions() { position_[0]=position_[1]=0;target_[0]=target_[1]=0;test_axis_=-1;last_step_=now_; }
void Controller::hold(State s,const char* r) {
  if(state_==State::Estop || state_==State::Fault) { invalidate();return; }
  // Freeze at the last issued setpoint, not the previous requested destination.
  for(int i=0;i<2;i++) { target_[i]=commanded(i);position_[i]=int64_t(target_[i])*1000; }
  test_axis_=-1;state_=s;reason_=r;invalidate();
}
void Controller::off(State s,const char* r) {
  out_.disable();pwm_=false;test_axis_=-1;
  for(int i=0;i<2;i++) {target_[i]=commanded(i);position_[i]=int64_t(target_[i])*1000;}
  state_=s;reason_=r;invalidate();
}
int Controller::pulse(unsigned i) const { return pwm_?mapped(cfg_.axis[i],commanded(i)):0; }
bool Controller::write() {
  if(!out_.write(mapped(cfg_.axis[0],commanded(0)),mapped(cfg_.axis[1],commanded(1)))) {off(State::Fault,"PWM_FAILURE");return false;}
  return true;
}
const char* Controller::stateName() const {
  switch(state_) {case State::Disabled:return "DISABLED";case State::Enabled:return "ENABLED";case State::Stopped:return "STOPPED";case State::TimedOut:return "TIMED_OUT";case State::Estop:return "ESTOP";case State::Fault:return "FAULT";}return "FAULT";
}
void Controller::reply(uint32_t seq,bool ok,const char* cmd,const char* error,bool details) {
  uint32_t age=uint32_t(now_-last_live_);uint32_t left=(state_==State::Enabled && age<cfg_.watchdog_ms)?cfg_.watchdog_ms-age:0;
  int n=snprintf(response_,sizeof(response_),"{\"v\":1,\"sid\":%" PRIu32 ",\"seq\":%" PRIu32 ",\"ok\":%s,\"cmd\":\"%s\",\"error\":\"%s\",\"state\":\"%s\",\"reason\":\"%s\",\"commanded_cd\":[%" PRId32 ",%" PRId32 "],\"target_cd\":[%" PRId32 ",%" PRId32 "],\"pulse_us\":[%d,%d],\"pwm\":%s,\"feedback\":false,\"test_axis\":%d,\"lease_ms\":%" PRIu32,
      session_,seq,ok?"true":"false",cmd,error,stateName(),reason_,commanded(0),commanded(1),target_[0],target_[1],pulse(0),pulse(1),pwm_?"true":"false",test_axis_,left);
  if(details && n>0 && size_t(n)<sizeof(response_)) {
    const auto& a=cfg_.axis[0]; const auto& b=cfg_.axis[1];
    n+=snprintf(response_+n,sizeof(response_)-size_t(n),",\"watchdog_ms\":%" PRIu32 ",\"config_source\":\"%s\",\"config_revision\":%" PRIu32 ",\"cal_pan\":[%d,%d,%d,%d,%d,%d],\"cal_tilt\":[%d,%d,%d,%d,%d,%d],\"physical_estop\":%s",
        cfg_.watchdog_ms,config_source_,revision_,int(a.neutral_us),int(a.us_per_degree_x100),int(a.min_cd),int(a.max_cd),int(a.rate_cd_s),int(a.direction),int(b.neutral_us),int(b.us_per_degree_x100),int(b.min_cd),int(b.max_cd),int(b.rate_cd_s),int(b.direction),physical_estop_?"true":"false");
  }
  if(n<0 || size_t(n)+2>=sizeof(response_)) {off(State::Fault,"RESPONSE_OVERFLOW");return;}
  response_[n]='}';response_[n+1]=0;
  if(capture_) {strncpy(last_response_,response_,sizeof(last_response_));last_response_[sizeof(last_response_)-1]=0;}
  sink_.payload(response_);
}
void Controller::parserError(const char* e) { bool was=capture_;capture_=false;reply(0,false,"FRAME",e);capture_=was; }
void Controller::tick(uint32_t now) {
  now_=now;
  if(receiving_ && uint32_t(now_-frame_start_)>=100) {receiving_=false;rx_len_=0;parserError("FRAME_TIMEOUT");}
  if(state_!=State::Enabled) {last_step_=now_;return;}
  if(uint32_t(now_-last_live_)>=cfg_.watchdog_ms) {hold(State::TimedOut,"WATCHDOG");return;}
  uint32_t dt=uint32_t(now_-last_step_);if(dt<10)return;
  if(dt>100) {off(State::Fault,"LOOP_OVERRUN");return;}
  last_step_=now_;if(dt>20)dt=20; // Never jump forward to catch up a delayed loop.
  for(unsigned i=0;i<2;i++) {
    int32_t rate=(int(i)==test_axis_)?test_rate_:cfg_.axis[i].rate_cd_s;
    int64_t dest=int64_t(target_[i])*1000,step=int64_t(rate)*dt,diff=dest-position_[i];
    if(diff>step)position_[i]+=step;else if(diff < -step)position_[i]-=step;else position_[i]=dest;
  }
  if(!write())return;
  if(test_axis_>=0 && position_[test_axis_]==int64_t(target_[test_axis_])*1000) {
    ++test_step_;
    if(test_step_==1)target_[test_axis_]=test_amp_;
    else if(test_step_==2)target_[test_axis_]=-test_amp_;
    else if(test_step_==3)target_[test_axis_]=0;
    else {test_axis_=-1;reason_="TEST_DONE";}
  }
}
void Controller::emergency(bool active,uint32_t now) {tick(now);physical_estop_=active;if(active) {if(state_==State::Fault)off(state_,reason_);else off(State::Estop,"PHYSICAL_ESTOP");}}
void Controller::transportFault(uint32_t now) {tick(now);hold(State::Stopped,"TRANSPORT_OVERFLOW");}
static int hex(char c) { if(c>='0'&&c<='9')return c-'0';if(c>='A'&&c<='F')return c-'A'+10;return -1; }
void Controller::feed(char b,uint32_t now) {
  tick(now);
  if(b=='@') {receiving_=true;rx_len_=0;frame_start_=now;return;}
  if(!receiving_)return;
  if(b=='\n') {
    receiving_=false;
    if(rx_len_ && rx_[rx_len_-1]=='\r')--rx_len_;
    if(rx_len_<6 || rx_[rx_len_-5]!='*') {parserError("FRAMING");return;}
    size_t len=rx_len_-5;uint16_t expected=0;
    for(size_t i=len+1;i<rx_len_;i++) {int v=hex(rx_[i]);if(v<0){parserError("CHECKSUM_FORMAT");return;}expected=uint16_t((expected<<4)|v);}
    if(!len || len>MAX_REQUEST || memchr(rx_,'*',len)!=nullptr) {parserError("FRAMING");return;}
    if(crc16(rx_,len)!=expected) {parserError("CRC");return;}
    rx_[len]=0;dispatch(rx_);return;
  }
  if((b<' ' || b>'~') && b!='\r') {receiving_=false;parserError("NON_ASCII");return;}
  if(rx_len_>=MAX_REQUEST+6) {receiving_=false;parserError("TOO_LONG");return;}
  rx_[rx_len_++]=b;
}
static bool number(const char* s,int64_t lo,int64_t hi,int64_t& n) {
  if(!s || !*s)return false;const char* q=s;if(*q=='-')++q;if(!*q)return false;
  for(;*q;q++)if(*q<'0'||*q>'9')return false;
  errno=0;char* end=nullptr;long long v=strtoll(s,&end,10);
  if(errno==ERANGE || !end || *end || v<lo || v>hi)return false;n=v;return true;
}
void Controller::remember(const char* b,uint32_t seq) {last_seq_=seq;strncpy(last_request_,b,sizeof(last_request_));last_request_[MAX_REQUEST]=0;capture_=true;}
void Controller::dispatch(char* body) {
  char original[MAX_REQUEST+1];strncpy(original,body,sizeof(original));original[MAX_REQUEST]=0;
  const size_t MAX_FIELDS=12;char* f[MAX_FIELDS];size_t count=0;f[count++]=body;
  for(char* p=body;*p;p++)if(*p==',') {if(count==MAX_FIELDS){parserError("FIELDS");return;}*p=0;f[count++]=p+1;}
  for(size_t i=0;i<count;i++)if(!*f[i]){parserError("FIELDS");return;}
  int64_t sid0=0,seq0=0;
  if(count<4 || strcmp(f[0],"1") || !number(f[1],0,UINT32_MAX,sid0) || !number(f[2],1,UINT32_MAX,seq0)) {parserError("HEADER");return;}
  uint32_t sid=uint32_t(sid0),seq=uint32_t(seq0);const char* cmd=f[3];
  if(strlen(cmd)>16){parserError("COMMAND_FORMAT");return;}
  for(const char* c=cmd;*c;c++)if(*c<'A'||*c>'Z'){parserError("COMMAND_FORMAT");return;}
  capture_=false;
  // Safety operations never need a live session. Each invalidates queued motion and ENABLE packets.
  if(!strcmp(cmd,"STOP") || !strcmp(cmd,"DISABLE") || !strcmp(cmd,"ESTOP")) {
    if(count!=4){reply(seq,false,cmd,"ARGS");return;}
    if(!strcmp(cmd,"ESTOP")) {if(state_==State::Fault)off(state_,reason_);else off(State::Estop,"SERIAL_ESTOP");}
    else if(!strcmp(cmd,"DISABLE")) {if(state_==State::Estop || state_==State::Fault)off(state_,reason_);else off(State::Disabled,"DISABLE");}
    else hold(State::Stopped,"STOP");
    reply(seq,true,cmd);return;
  }
  if(!strcmp(cmd,"STATUS")) {if(count!=4){reply(seq,false,cmd,"ARGS");return;}reply(seq,true,cmd,"",true);return;}
  if(!strcmp(cmd,"HELLO")) {
    if(count!=4 || sid!=0){reply(seq,false,cmd,"ARGS");return;}
    if(state_==State::Enabled)hold(State::Stopped,"NEW_SESSION");else invalidate();
    if(++session_counter_==0)++session_counter_;session_=session_counter_;reply(seq,true,cmd,"",true);return;
  }
  if(!session_ || sid!=session_) {reply(seq,false,cmd,"SESSION");return;}
  if(seq==last_seq_ && !strcmp(original,last_request_) && last_response_[0]) {sink_.payload(last_response_);return;} // no watchdog refresh
  if(seq<=last_seq_) {reply(seq,false,cmd,"SEQUENCE");return;}
  remember(original,seq);
  auto error=[&](const char* e){reply(seq,false,cmd,e);capture_=false;};
  auto ok=[&](){reply(seq,true,cmd);capture_=false;};
  if(!strcmp(cmd,"ENABLE")) {
    if(count!=4){error("ARGS");return;}
    if(physical_estop_ || state_==State::Estop || state_==State::Fault){error("LATCHED");return;}
    // Repeated ENABLE is idempotent: it cannot cancel an active target/sweep.
    if(state_!=State::Enabled) {
      for(int i=0;i<2;i++)target_[i]=commanded(i);test_axis_=-1;
      if(!out_.enable(mapped(cfg_.axis[0],commanded(0)),mapped(cfg_.axis[1],commanded(1)))){off(State::Fault,"PWM_FAILURE");error("PWM");return;}
      pwm_=true;state_=State::Enabled;reason_="ENABLE";last_step_=now_;
    }
    last_live_=now_;ok();return;
  }
  if(!strcmp(cmd,"CLEAR")) {
    if(count!=4){error("ARGS");return;}
    if(state_!=State::Estop || physical_estop_){error("STATE");return;}
    off(State::Disabled,"CLEARED");reply(seq,true,cmd);return; // new HELLO required
  }
  if(!strcmp(cmd,"CAL") || !strcmp(cmd,"WATCHDOG") || !strcmp(cmd,"SAVE") || !strcmp(cmd,"LOAD") || !strcmp(cmd,"DEFAULTS")) {
    if(state_!=State::Disabled || pwm_){error("DISABLE_REQUIRED");return;}
    Config next=cfg_;
    if(!strcmp(cmd,"CAL")) {
      if(count!=11 || (strcmp(f[4],"PAN") && strcmp(f[4],"TILT"))){error("ARGS");return;}
      int axis=!strcmp(f[4],"PAN")?0:1;int64_t v[6];
      for(int i=0;i<6;i++)if(!number(f[i+5],INT32_MIN,INT32_MAX,v[i])){error("NUMBER");return;}
      next.axis[axis]={int32_t(v[0]),int32_t(v[1]),int32_t(v[2]),int32_t(v[3]),int32_t(v[4]),int32_t(v[5])};
    } else if(!strcmp(cmd,"WATCHDOG")) {
      int64_t v;if(count!=5 || !number(f[4],250,2000,v)){error("RANGE");return;}next.watchdog_ms=uint32_t(v);
    } else {
      if(count!=4){error("ARGS");return;}
      if(!strcmp(cmd,"SAVE")) {if(!storage_.save(cfg_)){error("STORAGE");return;}ok();return;}
      if(!strcmp(cmd,"LOAD") && !storage_.load(next)){error("STORAGE");return;}
      if(!strcmp(cmd,"DEFAULTS"))next=defaults();
    }
    if(!validConfig(next)){error("CAL_RANGE");return;}
    cfg_=next;config_source_=!strcmp(cmd,"LOAD")?"SAVED":"VOLATILE";++revision_;resetPositions();ok();return;
  }
  if(!strcmp(cmd,"PING")) {
    if(count!=4){error("ARGS");return;}
    if(state_!=State::Enabled){error("NOT_ENABLED");return;}last_live_=now_;ok();return;
  }
  if(strcmp(cmd,"PAN") && strcmp(cmd,"TILT") && strcmp(cmd,"MOVE") && strcmp(cmd,"HOME") && strcmp(cmd,"TEST")){error("UNKNOWN_COMMAND");return;}
  if(state_!=State::Enabled){error("NOT_ENABLED");return;}
  if(test_axis_>=0){error("TEST_BUSY");return;}
  int32_t requested[2]={target_[0],target_[1]};int64_t v=0,w=0;
  if(!strcmp(cmd,"PAN") || !strcmp(cmd,"TILT")) {
    if(count!=5){error("ARGS");return;}if(!number(f[4],INT32_MIN,INT32_MAX,v)){error("NUMBER");return;}
    requested[!strcmp(cmd,"PAN")?0:1]=int32_t(v);
  } else if(!strcmp(cmd,"MOVE")) {
    if(count!=6){error("ARGS");return;}if(!number(f[4],INT32_MIN,INT32_MAX,v)||!number(f[5],INT32_MIN,INT32_MAX,w)){error("NUMBER");return;}requested[0]=int32_t(v);requested[1]=int32_t(w);
  } else if(!strcmp(cmd,"HOME")) {
    if(count!=4){error("ARGS");return;}requested[0]=requested[1]=0;
  } else { // finite, nonblocking home -> +amplitude -> -amplitude -> home on one axis
    if(count!=7 || (strcmp(f[4],"PAN")&&strcmp(f[4],"TILT"))){error("ARGS");return;}
    if(!number(f[5],1,1000,v)||!number(f[6],1,500,w)){error("RANGE");return;}
    int axis=!strcmp(f[4],"PAN")?0:1;
    if(-v<cfg_.axis[axis].min_cd || v>cfg_.axis[axis].max_cd){error("LIMIT");return;}
    test_axis_=axis;test_amp_=int32_t(v);test_rate_=int32_t(w)<cfg_.axis[axis].rate_cd_s?int32_t(w):cfg_.axis[axis].rate_cd_s;test_step_=0;
    for(int i=0;i<2;i++)target_[i]=commanded(i);target_[axis]=0;reason_="TEST";last_live_=now_;ok();return;
  }
  for(int i=0;i<2;i++)if(requested[i]<cfg_.axis[i].min_cd || requested[i]>cfg_.axis[i].max_cd){error("LIMIT");return;}
  target_[0]=requested[0];target_[1]=requested[1];last_live_=now_;reason_=cmd[0]=='H'?"HOME":"COMMAND";ok();
}
}

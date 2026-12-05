#include "ControlCore.h"
#include "PersistentConfig.h"
#include "BoardConfig.h"
#include <cstdio>
#include <string>
#include <vector>
#include <stdexcept>
#include <cstring>
#include <functional>
#define CHECK(x) do {if(!(x))throw std::runtime_error(std::string(__FILE__)+":"+std::to_string(__LINE__)+" " #x);}while(0)
struct Output : sih::Output {bool on=false,fail=false;int p=0,t=0,writes=0;
 bool enable(int a,int b) override {on=!fail;p=a;t=b;return !fail;}
 bool write(int a,int b) override {p=a;t=b;++writes;return !fail;}
 void disable() override {on=false;}
};
struct Storage : sih::Storage {sih::Config c=sih::defaults();bool present=false,fail=false;
 bool load(sih::Config& v) override {v=c;return present&&!fail;}
 bool save(const sih::Config& v) override {if(fail)return false;c=v;present=true;return true;}
};
struct Sink : sih::Sink {std::vector<std::string> replies;void payload(const char* p) override{replies.emplace_back(p);}};
std::string frame(const std::string& body){char crc[16];snprintf(crc,sizeof(crc),"*%04X\n",sih::crc16(body.data(),body.size()));return "@"+body+crc;}
struct Fixture {Output o;Storage s;Sink sink;sih::Controller c;uint32_t now=0,seq=0;
 Fixture(uint32_t t=0):c(o,s,sink),now(t){c.begin(now);}
 void raw(const std::string& b){for(char x:b)c.feed(x,now);}
 std::string send(const std::string& cmd){raw(frame("1,"+std::to_string(c.session())+","+std::to_string(++seq)+","+cmd));CHECK(!sink.replies.empty());return sink.replies.back();}
 std::string hello(){raw(frame("1,0,1,HELLO"));seq=0;return sink.replies.back();}
 void enable(){hello();CHECK(send("ENABLE").find("\"ok\":true")!=std::string::npos);}
 void advance(uint32_t ms,bool ping=false){for(uint32_t i=0;i<ms;i+=10){now+=10;c.tick(now);if(ping && i%100==0)send("PING");}}
 bool error(const std::string& cmd,const char* e){return send(cmd).find(std::string("\"error\":\"")+e+"\"")!=std::string::npos;}
};
int main(){int passed=0;auto test=[&](const char* name,const std::function<void()>& f){try{f();++passed;printf("PASS %s\n",name);}catch(const std::exception& e){fprintf(stderr,"FAIL %s: %s\n",name,e.what());exit(1);}};
 test("CRC standard vector",[]{CHECK(sih::crc16("123456789",9)==0x29B1);});
 test("disabled startup and default pulse limits",[]{Fixture f;CHECK(f.c.state()==sih::State::Disabled);CHECK(!f.o.on);CHECK(f.c.pulse(0)==0);CHECK(f.c.config().axis[0].min_cd==-1000);CHECK(f.error("PAN,100","SESSION"));f.hello();CHECK(f.error("HOME","NOT_ENABLED"));});
 test("pin whitelist and defaults",[]{CHECK(SIH_PAN_PIN==18);CHECK(SIH_TILT_PIN==19);for(int p:{0,2,12,15,34,35,36,39,6,7,8,9,10,11})CHECK(!safeSignalPin(p));});
 test("slew both axes and atomic limit rejection",[]{Fixture f;f.enable();f.send("MOVE,1000,-1000");f.advance(100);CHECK(f.c.commanded(0)==100);CHECK(f.c.commanded(1)==-100);CHECK(f.error("MOVE,0,-1001","LIMIT"));CHECK(f.c.target(0)==1000);CHECK(f.c.target(1)==-1000);f.advance(1100,true);CHECK(f.c.commanded(0)==1000);CHECK(f.o.p==1600);CHECK(f.o.t==1400);});
 test("home slews without bypassing rate",[]{Fixture f;f.enable();f.send("PAN,500");f.advance(500,true);f.send("HOME");f.advance(100);CHECK(f.c.commanded(0)==400);});
 test("STOP holds last setpoint and rejects queued session",[]{Fixture f;f.enable();auto old=f.c.session();f.send("PAN,1000");f.advance(100);int p=f.o.p;f.send("STOP");CHECK(f.c.state()==sih::State::Stopped);CHECK(f.o.on);CHECK(f.c.target(0)==100);f.raw(frame("1,"+std::to_string(old)+",99,ENABLE"));CHECK(f.sink.replies.back().find("SESSION")!=std::string::npos);f.advance(1000);CHECK(f.o.p==p);f.enable();CHECK(f.c.target(0)==100);});
 test("watchdog clears target and session; STATUS cannot feed",[]{Fixture f;f.enable();f.send("PAN,1000");for(int i=0;i<5;i++){f.advance(100);f.send("STATUS");}CHECK(f.c.state()==sih::State::TimedOut);CHECK(f.o.on);CHECK(f.c.session()==0);CHECK(f.c.commanded(0)<1000);CHECK(f.c.target(0)==f.c.commanded(0));});
 test("fresh PING renews lease",[]{Fixture f;f.enable();f.advance(3000,true);CHECK(f.c.state()==sih::State::Enabled);});
 test("exact replay cached but cannot keep alive",[]{Fixture f;f.enable();auto msg=frame("1,"+std::to_string(f.c.session())+",2,PAN,1000");f.raw(msg);auto reply=f.sink.replies.back();f.advance(100);f.raw(msg);CHECK(reply==f.sink.replies.back());f.advance(400);CHECK(f.c.state()==sih::State::TimedOut);});
 test("sequence substitution rejected",[]{Fixture f;f.enable();f.send("PAN,100");f.raw(frame("1,"+std::to_string(f.c.session())+",2,PAN,200"));CHECK(f.sink.replies.back().find("SEQUENCE")!=std::string::npos);CHECK(f.c.target(0)==100);});
 test("DISABLE removes PWM; ESTOP latch needs CLEAR",[]{Fixture f;f.enable();f.send("DISABLE");CHECK(!f.o.on);f.enable();f.send("ESTOP");CHECK(!f.o.on);f.hello();CHECK(f.error("ENABLE","LATCHED"));CHECK(f.send("CLEAR").find("\"ok\":true")!=std::string::npos);CHECK(f.c.state()==sih::State::Disabled);CHECK(f.c.session()==0);});
 test("NC physical stop prevents CLEAR while open",[]{Fixture f;f.enable();f.c.emergency(true,0);f.hello();CHECK(f.error("CLEAR","STATE"));f.c.emergency(false,0);f.send("CLEAR");CHECK(f.c.state()==sih::State::Disabled);});
 test("calibration atomic and disabled only",[]{Fixture f;f.enable();CHECK(f.error("CAL,PAN,1500,1000,-500,500,200,-1","DISABLE_REQUIRED"));f.send("DISABLE");f.hello();CHECK(f.error("CAL,PAN,1900,1000,-500,500,200,-1","CAL_RANGE"));CHECK(f.c.config().axis[0].neutral_us==1500);f.send("CAL,PAN,1450,1000,-500,500,200,-1");f.send("ENABLE");f.send("PAN,500");f.advance(1000,true);CHECK(f.c.commanded(0)==200);CHECK(f.o.p==1430);});
 test("hard pulse envelope and configuration bounds",[]{Fixture f;f.hello();CHECK(f.error("CAL,PAN,1800,2000,-1000,7000,1000,1","CAL_RANGE"));CHECK(f.error("WATCHDOG,249","RANGE"));CHECK(f.error("WATCHDOG,2001","RANGE"));CHECK(f.error("CAL,TILT,1500,100,-5001,5000,1000,1","CAL_RANGE"));});
 test("save load defaults and corrupt storage safe",[]{Fixture f;f.hello();f.send("WATCHDOG,750");f.send("SAVE");f.send("DEFAULTS");CHECK(f.c.config().watchdog_ms==500);f.send("LOAD");CHECK(f.c.config().watchdog_ms==750);f.s.c.axis[0].direction=0;CHECK(f.error("LOAD","CAL_RANGE"));f.c.begin(0);CHECK(f.c.config().axis[0].direction==1);CHECK(!f.o.on);});
 test("persistent record version CRC and ranges",[]{auto c=sih::defaults();auto r=sih::packConfig(c);sih::Config out{};CHECK(sih::unpackConfig(r,out));r.config.axis[0].neutral_us++;CHECK(!sih::unpackConfig(r,out));r=sih::packConfig(c);r.version++;CHECK(!sih::unpackConfig(r,out));c.axis[0].direction=0;r=sih::packConfig(c);CHECK(!sih::unpackConfig(r,out));});
 test("malformed frames reject then resynchronize",[]{Fixture f;f.enable();f.raw("@1,0,1,PAN,900*0000\n");CHECK(f.sink.replies.back().find("CRC")!=std::string::npos);f.raw("@"+std::string(200,'x')+"\n");CHECK(f.sink.replies.back().find("TOO_LONG")!=std::string::npos);f.raw(std::string("@xx")+char(0xff));CHECK(f.sink.replies.back().find("NON_ASCII")!=std::string::npos);f.raw("@partial");f.advance(100);CHECK(f.sink.replies.back().find("FRAME_TIMEOUT")!=std::string::npos);CHECK(f.send("PAN,100").find("\"ok\":true")!=std::string::npos);});
 test("numeric and argument validation",[]{Fixture f;f.enable();for(auto s:{"PAN,nan","PAN,1.5","PAN,+1","PAN, 1","PAN,99999999999999999999"})CHECK(f.error(s,"NUMBER"));CHECK(f.error("HOME,0","ARGS"));CHECK(f.error("WHO","UNKNOWN_COMMAND"));f.raw(frame("1,0,0,STOP"));CHECK(f.sink.replies.back().find("HEADER")!=std::string::npos);CHECK(f.c.state()==sih::State::Enabled);});
 test("invalid traffic does not renew lease",[]{Fixture f;f.enable();for(int i=0;i<5;i++){f.advance(100);f.send("PAN,1001");}CHECK(f.c.state()==sih::State::TimedOut);});
 test("partial/new start and CRLF support",[]{Fixture f;f.raw("junk@garbage");auto s=frame("1,0,1,HELLO");s.insert(s.size()-1,"\r");f.raw(s);CHECK(f.c.session()!=0);});
 test("finite sweep ends and other axis holds",[]{Fixture f;f.enable();f.send("TILT,100");f.advance(100);f.send("TEST,PAN,100,200");CHECK(f.error("HOME","TEST_BUSY"));f.advance(2300,true);CHECK(f.c.commanded(0)==0);CHECK(f.c.commanded(1)==100);CHECK(f.send("STATUS").find("\"test_axis\":-1")!=std::string::npos);});
 test("test interrupted by stop and by timeout",[]{Fixture f;f.enable();f.send("TEST,TILT,500,100");f.advance(200);f.send("STOP");int p=f.c.commanded(1);f.advance(1000);CHECK(f.c.commanded(1)==p);f.enable();f.send("TEST,TILT,500,100");f.advance(500);CHECK(f.c.state()==sih::State::TimedOut);});
 test("millis rollover maintains lease and slew",[]{Fixture f(UINT32_MAX-100);f.enable();f.send("PAN,500");f.advance(200);CHECK(f.c.commanded(0)==200);f.advance(300);CHECK(f.c.state()==sih::State::TimedOut);});
 test("scheduler and PWM failures latch safely",[]{Fixture f;f.enable();f.c.tick(150);CHECK(f.c.state()==sih::State::Fault);CHECK(!f.o.on);f.hello();CHECK(f.error("ENABLE","LATCHED"));Fixture g;g.o.fail=true;g.hello();CHECK(g.error("ENABLE","PWM"));CHECK(g.c.state()==sih::State::Fault);CHECK(!g.o.on);});
 test("FAULT cannot be cleared through ESTOP",[]{Fixture f;f.enable();f.c.tick(150);f.send("ESTOP");f.hello();CHECK(f.error("CLEAR","STATE"));f.c.emergency(true,150);CHECK(f.c.state()==sih::State::Fault);});
 test("transport overflow invalidates existing motion",[]{Fixture f;f.enable();f.c.transportFault(0);CHECK(f.c.state()==sih::State::Stopped);CHECK(f.c.session()==0);});
 test("bounded random frame fuzz retains disabled startup",[]{Fixture f;uint32_t rng=129;for(int i=0;i<100000;i++){rng=rng*1664525+1013904223;f.c.feed(char(rng>>24),uint32_t(i/100));}CHECK(!f.o.on);CHECK(f.c.state()==sih::State::Disabled);f.hello();CHECK(f.c.session()!=0);});
 printf("%d core tests passed\n",passed);return 0;
}

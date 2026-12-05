#include <Arduino.h>
#include <Preferences.h>
#include <esp_system.h>
#include "BoardConfig.h"
#include "ControlCore.h"
#include "PersistentConfig.h"
#if !defined(CONFIG_IDF_TARGET_ESP32)
#error "Build for the classic ESP32-WROOM-32 (esp32:esp32:esp32), not ESP32-S3."
#endif

class ServoOutput : public sih::Output {
  bool attached_[2]={false,false};
  const int pins_[2]={SIH_PAN_PIN,SIH_TILT_PIN};
  static uint32_t duty(int us) { return (uint32_t(us)*65536UL+10000UL)/20000UL; }
 public:
  bool enable(int p,int t) override {
    if(!attached_[0] || !attached_[1]) {
      disable();
      for(int i=0;i<2;i++) {
        attached_[i]=ledcAttach(pins_[i],SIH_PWM_HZ,SIH_PWM_BITS);
        if(!attached_[i]) {disable();return false;}
      }
    }
    return write(p,t);
  }
  bool write(int p,int t) override {
    if(!attached_[0] || !attached_[1] || p<1000 || p>2000 || t<1000 || t>2000)return false;
    if(!ledcWrite(pins_[0],duty(p)) || !ledcWrite(pins_[1],duty(t))) {disable();return false;}
    return true;
  }
  void disable() override {
    for(int i=0;i<2;i++) {
      if(attached_[i]) {ledcWrite(pins_[i],0);ledcDetach(pins_[i]);}
      attached_[i]=false;pinMode(pins_[i],OUTPUT);digitalWrite(pins_[i],LOW);
    }
  }
};
class NvsStorage : public sih::Storage {
 public:
  bool load(sih::Config& c) override {
    Preferences p;if(!p.begin("sih-control",true))return false;
    sih::ConfigRecord r{};
    bool ok=p.getBytesLength("calibration")==sizeof(r) && p.getBytes("calibration",&r,sizeof(r))==sizeof(r);
    p.end();return ok && sih::unpackConfig(r,c);
  }
  bool save(const sih::Config& c) override {
    if(!sih::validConfig(c))return false;
    Preferences p;if(!p.begin("sih-control",false))return false;
    auto r=sih::packConfig(c);bool ok=p.putBytes("calibration",&r,sizeof(r))==sizeof(r);p.end();return ok;
  }
};
// Bounded transmit queue. Never block the control loop waiting for the laptop to read.
class SerialSink : public sih::Sink {
  static constexpr unsigned N=8,S=sih::MAX_RESPONSE+8;
  char queue_[N][S]{};size_t sizes_[N]{};unsigned head_=0,tail_=0,count_=0;size_t offset_=0;
 public:
  bool overflow=false;
  void payload(const char* p) override {
    if(count_==N){overflow=true;return;}
    int n=snprintf(queue_[tail_],S,"@%s*%04X\n",p,unsigned(sih::crc16(p,strlen(p))));
    if(n<0 || unsigned(n)>=S){overflow=true;return;}
    sizes_[tail_]=size_t(n);tail_=(tail_+1)%N;++count_;
  }
  void drain() {
    if(!count_)return;
    int space=Serial.availableForWrite();if(space<=0)return;
    size_t n=sizes_[head_]-offset_;if(n>size_t(space))n=size_t(space);
    offset_+=Serial.write(reinterpret_cast<const uint8_t*>(queue_[head_]+offset_),n);
    if(offset_==sizes_[head_]){head_=(head_+1)%N;--count_;offset_=0;}
  }
};
ServoOutput servo;
NvsStorage storage;
SerialSink sink;
sih::Controller* control=nullptr;
void setup() {
  servo.disable();
  if(SIH_ESTOP_PIN>=0)pinMode(SIH_ESTOP_PIN,INPUT_PULLUP);
  Serial.setRxBufferSize(1024);
  Serial.begin(SIH_BAUD);
  static sih::Controller instance(servo,storage,sink,esp_random());control=&instance;
  control->begin(millis());
  if(SIH_ESTOP_PIN>=0)control->emergency(digitalRead(SIH_ESTOP_PIN)!=LOW,millis());
}
void loop() {
  uint32_t now=millis();
  if(SIH_ESTOP_PIN>=0)control->emergency(digitalRead(SIH_ESTOP_PIN)!=LOW,now);
  control->tick(now);
  if(sink.overflow || Serial.available()>768) {
    sink.overflow=false;control->transportFault(now);
    for(unsigned i=0;i<1024 && Serial.available();i++)Serial.read();
  }
  for(unsigned i=0;i<128 && Serial.available();i++)control->feed(char(Serial.read()),millis());
  sink.drain();
  delay(1);
}

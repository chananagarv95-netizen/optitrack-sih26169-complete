// The mock runs the production parser/controller, with simulated PWM and RAM storage.
#include "ControlCore.h"
#include <chrono>
#include <cstdio>
#include <cstring>
#include <poll.h>
#include <unistd.h>
struct Output : sih::Output {
  bool enable(int,int) override {return true;}
  bool write(int,int) override {return true;}
  void disable() override {}
};
struct Storage : sih::Storage {
  sih::Config saved{};bool exists=false;
  bool load(sih::Config& c) override {if(exists)c=saved;return exists;}
  bool save(const sih::Config& c) override {saved=c;exists=true;return true;}
};
struct Sink : sih::Sink {
  void payload(const char* p) override {std::printf("@%s*%04X\n",p,unsigned(sih::crc16(p,strlen(p))));std::fflush(stdout);}
};
int main() {
  Output output;Storage storage;Sink sink;sih::Controller control(output,storage,sink,0x13570000);
  const auto start=std::chrono::steady_clock::now();
  auto now=[&](){return uint32_t(std::chrono::duration_cast<std::chrono::milliseconds>(std::chrono::steady_clock::now()-start).count());};
  control.begin(now());
  std::fprintf(stderr,"SIH_MOCK_READY\n");std::fflush(stderr);
  while(true) {
    control.tick(now());pollfd fd{STDIN_FILENO,POLLIN,0};int r=poll(&fd,1,5);
    if(r<0)break;
    if(r && (fd.revents&(POLLIN|POLLHUP))) {
      char b[128];ssize_t n=read(STDIN_FILENO,b,sizeof(b));if(n<=0)break;
      for(ssize_t i=0;i<n;i++)control.feed(b[i],now());
    }
  }
  output.disable();return 0;
}

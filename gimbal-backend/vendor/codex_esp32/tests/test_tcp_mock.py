import os
from pathlib import Path
import select
import subprocess
import sys
import time
import unittest
from sih_control import TrackerLink

class TcpMockTests(unittest.TestCase):
    def test_disconnect_triggers_controller_watchdog(self):
        env = dict(os.environ)
        server = subprocess.Popen([sys.executable,'-m','sih_control.mock_server','--port','0'], stdout=subprocess.PIPE, stderr=subprocess.PIPE, env=env)
        try:
            ready, _, _ = select.select([server.stdout], [], [], 8)
            self.assertTrue(ready, 'Mock server startup timed out')
            line = server.stdout.readline().decode().strip()
            self.assertTrue(line.startswith('MOCK PWM ONLY: socket://'), line)
            url = line.split('ONLY: ',1)[1]
            first = TrackerLink.open(url)
            first.hello(); first.enable(); first.move_degrees(10,0)
            first.close(stop=False)  # Abrupt laptop disconnect, no STOP packet.
            time.sleep(.65)
            with TrackerLink.open(url) as second:
                state = second.status()
                self.assertEqual(state['state'],'TIMED_OUT')
                self.assertTrue(state['pwm'])
                self.assertEqual(state['target_cd'],state['commanded_cd'])
                second.disable(); second.hello(); second.enable()
                second.move_degrees(0,0); second.stop()
        finally:
            server.terminate(); server.wait(timeout=3)
            server.stdout.close(); server.stderr.close()

if __name__=='__main__': unittest.main()

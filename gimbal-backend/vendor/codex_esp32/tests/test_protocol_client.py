import math
import time
import unittest
from sih_control import TrackerLink, CommandError, ProtocolError, centidegrees
from sih_control.protocol import crc16, frame, request, decode_response

class ProtocolTests(unittest.TestCase):
    def test_crc_vector(self):
        self.assertEqual(crc16(b'123456789'), 0x29B1)
    def test_request_framing(self):
        self.assertEqual(request(0, 1, 'HELLO'), frame('1,0,1,HELLO'))
    def test_unsafe_request_tokens(self):
        for command, args in [('PAN', ['1.0']), ('PAN', ['1,STOP']), ('PAN', ['nan']), ('pan', [1]), ('MOVE', [True, 0])]:
            with self.assertRaises(ProtocolError): request(1, 1, command, *args)
        for sid, seq in [(-1,1), (1,0), (2**32,1), (True,1)]:
            with self.assertRaises(ProtocolError): request(sid,seq,'STOP')
    def test_invalid_responses(self):
        for line in [b'boot text\n', b'@{}*0000\n', b'@{}*FFFF', b'@'*1000+b'\n']:
            with self.assertRaises(ProtocolError): decode_response(line)
    def test_finite_angle_conversion(self):
        self.assertEqual(centidegrees(-1.25), -125)
        for angle in [math.nan, math.inf, '1', True, 1e20]:
            with self.assertRaises(ValueError): centidegrees(angle)

class ClientTests(unittest.TestCase):
    def setUp(self): self.link = TrackerLink.open('mock')
    def tearDown(self): self.link.close()
    def test_status_is_passive_and_boot_disabled(self):
        status = self.link.status()
        self.assertEqual(status['state'], 'DISABLED'); self.assertFalse(status['pwm'])
        self.assertEqual(self.link.sid, 0); self.assertFalse(status['feedback'])
    def test_explicit_enable_session_and_limits(self):
        self.link.hello()
        with self.assertRaises(CommandError): self.link.move_degrees(1, 0)
        self.link.enable()
        with self.assertRaises(CommandError): self.link.move_degrees(10.01, 0)
        self.link.move_degrees(1, -1); time.sleep(.12)
        status = self.link.status()
        self.assertEqual(status['commanded_cd'], [100,-100])
    def test_stop_prevents_resume_without_hello(self):
        self.link.hello(); self.link.enable(); self.link.move_degrees(10,0)
        time.sleep(.05); stopped = self.link.stop(); time.sleep(.1)
        self.assertEqual(self.link.status()['commanded_cd'], stopped['commanded_cd'])
        with self.assertRaises(CommandError): self.link.enable()
        self.link.hello(); self.link.enable()
        self.assertEqual(self.link.status()['target_cd'], stopped['commanded_cd'])
    def test_timeout_without_heartbeat(self):
        self.link.hello(); self.link.enable(); self.link.move_degrees(10,0)
        time.sleep(.65); status = self.link.status()
        self.assertEqual(status['state'], 'TIMED_OUT'); self.assertTrue(status['pwm'])
        self.assertEqual(status['target_cd'], status['commanded_cd']); self.assertEqual(self.link.sid,0)
    def test_calibration_save_load(self):
        self.link.hello(); self.link.command('WATCHDOG',750); self.link.command('SAVE')
        self.link.command('DEFAULTS'); self.assertEqual(self.link.status()['watchdog_ms'],500)
        self.link.command('LOAD'); self.assertEqual(self.link.status()['watchdog_ms'],750)
    def test_estop_clear_remains_off(self):
        self.link.hello(); self.link.enable(); self.link.estop(); self.link.hello()
        with self.assertRaises(CommandError): self.link.enable()
        self.link.command('CLEAR')
        self.assertFalse(self.link.status()['pwm']); self.assertEqual(self.link.sid,0)
    def test_corrupt_request_no_motion_and_recovery(self):
        self.link.hello(); self.link.enable()
        self.link.transport.write(b'@1,1,88,PAN,900*0000\n')
        status = self.link.status()
        self.assertEqual(status['target_cd'], [0,0])
    def test_sweep_is_finite_and_can_ping(self):
        self.link.hello(); self.link.enable(); self.link.command('TEST','PAN',50,500)
        end=time.monotonic()+2
        while time.monotonic()<end:
            time.sleep(.05); status=self.link.ping()
            if status['test_axis']==-1: break
        self.assertEqual(status['test_axis'],-1); self.assertEqual(status['commanded_cd'],[0,0])
    def test_reconnect_hello_cancels_target(self):
        self.link.hello(); self.link.enable(); self.link.move_degrees(10,0)
        old=self.link.sid; status=self.link.hello()
        self.assertNotEqual(old,self.link.sid); self.assertEqual(status['state'],'STOPPED')
        self.assertEqual(status['target_cd'],status['commanded_cd'])

if __name__=='__main__': unittest.main()

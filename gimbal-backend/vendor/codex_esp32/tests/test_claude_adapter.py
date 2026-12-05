import json
from pathlib import Path
import sys
import unittest
sys.dont_write_bytecode=True
ROOT=Path(__file__).resolve().parents[1]
SOFTWARE=ROOT.parents[1]/'SOFTWARE'
sys.path.insert(0,str(SOFTWARE))
from serial_protocol.link import LinkError
from calibration.model import ServoMap
from sih_control.claude_adapter import ClaudeTrackerLink

class ClaudeAdapterTests(unittest.TestCase):
    def setUp(self):
        self.cfg=json.loads((ROOT/'integration/claude_commissioning.json').read_text())
        self.link=ClaudeTrackerLink('mock',self.cfg['servo'])
    def tearDown(self): self.link.close()
    def start_like_pipeline(self):
        self.link.disable();mapping=ServoMap(self.cfg['servo'])
        for i,axis in enumerate([mapping.pan,mapping.tilt]):
            lo,hi=axis.us_limits()
            self.link.configure_axis(i,lo,hi,axis.neutral_us,self.cfg['serial']['firmware_max_rate_us_s'])
        self.link.enable();return mapping
    def test_existing_pipeline_start_and_pulse_mapping(self):
        mapping=self.start_like_pipeline();reply=self.link.position(*mapping.to_us((2,-2)))
        self.assertEqual(reply['target_cd'],[200,-200]);self.assertFalse(reply['feedback'])
        self.assertGreaterEqual(self.link.last_rtt,0)
    def test_no_widening_or_map_override(self):
        self.link.disable()
        with self.assertRaises(LinkError):self.link.configure_axis(0,1000,2000,1500,2200)
        self.link.servo[0]['us_per_deg']=11.1
        with self.assertRaises(LinkError):self.link.enable()
    def test_stop_requires_explicit_enable(self):
        self.start_like_pipeline();self.link.stop()
        with self.assertRaises(LinkError):self.link.position(1500,1500)
        self.assertEqual(self.link.status()['control_state'],'STOPPED')
        self.link.enable();self.link.position(1500,1500)
    def test_out_of_limit_pulses_are_rejected(self):
        self.start_like_pipeline()
        with self.assertRaises(LinkError):self.link.position(1601,1500)

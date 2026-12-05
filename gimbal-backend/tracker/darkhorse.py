"""DARKHORSE tracker mode: the Darkhorse Tier-1 + T1-C+ runtime (compiled TypeScript, vendored in
vendor/darkhorse_runtime) driven per frame through a JSON-lines sidecar process.

Same interface as tracker.state_machine.TargetTracker, so pipeline.py selects it with
tracker.mode = "darkhorse" (default "baseline" = the existing tracker, unchanged):

  update(t, z, confidence) -> state      set_pose(pose_now) must be called first (lock is judged
  has_track(), estimate(), velocity(),   on the estimate relative to where the servos point)
  predicted(lead), sigma(), reset(t), safe_stop(reason, t), state, fault
  search_setpoint()                      boresight setpoint while searching (None = hold)
  telemetry()                            uncertainty / reason / search data for the UI and logs

What runs in the sidecar (unchanged Tier-1 code): two-gate association (physical plausibility,
joint NIS vs chi-square), adaptive R-hat (whiteness-gated), bounded Q, NIS consistency monitor,
time-based estimate lock, reason codes, posterior retention, warm/cold reacquisition, the search
supervisor (spiral / hybrid / lawnmower / auto) and the PS feasibility envelope.

States (Python vocabulary): SEARCH ACQUIRE TRACK DEGRADED LOST REACQUIRE SAFE_STOP. Unlike the
baseline, motion is allowed in ACQUIRE/REACQUIRE (the Darkhorse lock needs the loop closed) and in
DEGRADED (coast on the prediction); LOST/SEARCH move only along the planner/spiral setpoint, or hold
with search_mode = hold. Any sidecar error or timeout raises DarkhorseError: the pipeline latches
SAFE_STOP (servos HOLD), it never commands on a missing answer.
"""
import json
import math
import os
import select
import shutil
import subprocess
import time
from pathlib import Path

HERE = Path(__file__).resolve().parent
RUNTIME = HERE.parent / 'vendor' / 'darkhorse_runtime'
ENTRY = RUNTIME / 'backend' / 'darkhorse-sidecar.js'
NAN = float('nan')


class DarkhorseError(RuntimeError):
    pass


def runtime_manifest():
    p = RUNTIME / 'MANIFEST.json'
    return json.loads(p.read_text()) if p.exists() else None


def find_node(cfg_node=None):
    for c in (cfg_node, os.environ.get('OPTITRACK_NODE'), shutil.which('node'), '/opt/homebrew/bin/node', '/usr/local/bin/node'):
        if c and Path(c).exists():
            return str(c)
    raise DarkhorseError('Node.js (>= 18) not found: install it or set darkhorse.node / OPTITRACK_NODE')


class DarkhorseTracker:
    def __init__(self, cfg, camera_model, servo_map, fps, runtime_cfg=None, fixed_camera=False):
        """cfg: full config. camera_model: calibration.model.CameraModel at the PROCESSED frame size.
        runtime_cfg: replay only - the exact runtime configuration a recorded run used (run.json)."""
        d = cfg['darkhorse']
        self.c = cfg['tracker']
        self.dcfg = d
        self.timeout = d['reply_timeout_s']
        self.meas_sigma = self.c['meas_sigma_deg']
        self.fault = ''
        self.state = 'SEARCH'
        self.out = None
        self.pose = (0.0, 0.0)
        self.n = 0
        self.rtt_ms = NAN
        if not ENTRY.exists():
            raise DarkhorseError(f'Darkhorse runtime not vendored at {RUNTIME} (run optitrack-web scripts/fsoc-vendor-darkhorse-runtime.mjs)')
        self.proc = subprocess.Popen([find_node(d.get('node')), str(ENTRY)], stdin=subprocess.PIPE, stdout=subprocess.PIPE,
                                     stderr=subprocess.PIPE, bufsize=0)
        self._buf = bytearray()
        px_pan = camera_model.fx * math.pi / 180.0          # px per degree at the optical axis
        px_tilt = camera_model.fy * math.pi / 180.0
        self.runtime_cfg = runtime_cfg or {
            'image': {'width': camera_model.w, 'height': camera_model.h},
            'px_per_deg': {'pan': px_pan, 'tilt': px_tilt},
            'limits_deg': {'pan': [servo_map.pan.min_deg, servo_map.pan.max_deg], 'tilt': [servo_map.tilt.min_deg, servo_map.tilt.max_deg]},
            'search_rate_deg_s': d['search_rate_deg_s'], 'target_rate_deg_s': self.c['max_target_rate_deg_s'],
            'fps': fps, 'search_mode': d['search_mode'], 'spot_px': d['spot_px'],
            'servo_lag_s': cfg['servo']['model_lag_s'],
            'cgt': {'searchMaxPasses': d['search_max_passes']},
            # mock ESP32 / recording: the camera does not move with the commands -> association lock
            'fixed_camera': bool(fixed_camera),
        }
        self._init()
        self.manifest = runtime_manifest()

    def _init(self):
        r = self._call({'op': 'init', 'config': self.runtime_cfg}, timeout=self.dcfg['start_timeout_s'])
        self.describe, self.envelope = r['describe'], r['envelope']
        self.out, self.state = None, 'SEARCH'

    def set_limits(self, servo_map):
        """The pipeline adopts the firmware's limits at start: plan the search inside them (fresh runtime)."""
        self.runtime_cfg['limits_deg'] = {'pan': [servo_map.pan.min_deg, servo_map.pan.max_deg], 'tilt': [servo_map.tilt.min_deg, servo_map.tilt.max_deg]}
        self._init()

    # ------------------------------------------------------------------ transport
    def _call(self, req, timeout=None):
        if self.proc.poll() is not None:
            raise DarkhorseError(f'Darkhorse runtime exited ({self.proc.returncode}): {self._stderr()}')
        t0 = time.monotonic()
        try:
            self.proc.stdin.write((json.dumps(req, allow_nan=False) + '\n').encode())
        except (BrokenPipeError, ValueError, OSError) as e:
            raise DarkhorseError(f'Darkhorse runtime write failed: {e}') from e
        end = t0 + (timeout or self.timeout)
        while True:
            i = self._buf.find(b'\n')
            if i >= 0:
                line = bytes(self._buf[:i]); del self._buf[:i + 1]
                break
            left = end - time.monotonic()
            if left <= 0:
                raise DarkhorseError(f'Darkhorse runtime did not answer within {(timeout or self.timeout) * 1000:.0f} ms')
            ready, _, _ = select.select([self.proc.stdout], [], [], left)
            if ready:
                chunk = os.read(self.proc.stdout.fileno(), 65536)
                if not chunk:
                    raise DarkhorseError(f'Darkhorse runtime closed its output: {self._stderr()}')
                self._buf.extend(chunk)
        self.rtt_ms = (time.monotonic() - t0) * 1000
        r = json.loads(line)
        if not r.get('ok'):
            raise DarkhorseError(f'Darkhorse runtime error: {r.get("error")}')
        return r

    def _stderr(self):
        """Whatever the runtime printed on stderr, without ever blocking."""
        try:
            ready, _, _ = select.select([self.proc.stderr], [], [], 0)
            return os.read(self.proc.stderr.fileno(), 4096).decode(errors='replace')[-400:] if ready else ''
        except Exception:
            return ''

    def close(self):
        try:
            self.proc.stdin.close()
            self.proc.wait(timeout=1)
        except Exception:
            self.proc.kill()

    # ------------------------------------------------------------------ tracker interface
    def set_pose(self, pose):
        self.pose = (float(pose[0]), float(pose[1]))

    def update(self, t, z, confidence):
        if self.state == 'SAFE_STOP':
            return self.state
        if z is not None and confidence < self.c['confidence_threshold']:
            z = None
        meas = None if z is None or not all(math.isfinite(v) for v in z) else [float(z[0]), float(z[1])]
        r = self._call({'op': 'step', 'id': self.n, 't': float(t), 'pose': list(self.pose), 'meas': meas, 'sigma_deg': self.meas_sigma})
        self.n += 1
        self.out = r['out']
        self.state = self.out['state']
        return self.state

    def has_track(self):
        return self.state != 'SAFE_STOP' and bool(self.out and self.out['has_track'])

    def estimate(self):
        e = self.out and self.out['estimate_deg']
        return tuple(e) if e else self.pose

    def velocity(self):
        v = self.out and self.out['rate_deg_s']
        return tuple(v) if v else (0.0, 0.0)

    def predicted(self, lead):
        (p, t), (vp, vt) = self.estimate(), self.velocity()
        return p + vp * lead, t + vt * lead

    def sigma(self):
        s = self.out and self.out['sigma_deg']
        return tuple(s) if s else (NAN, NAN)

    def search_setpoint(self):
        s = self.out and self.out.get('search')
        return tuple(s['setpoint_deg']) if (self.state not in ('SAFE_STOP',) and s and s.get('setpoint_deg')) else None

    def safe_stop(self, reason, t=0.0):
        self.fault = reason
        self.state = 'SAFE_STOP'

    def reset(self, t=0.0):
        self._call({'op': 'reset', 't': float(t)})
        self.out, self.state, self.fault = None, 'SEARCH', ''

    # ------------------------------------------------------------------ telemetry
    def telemetry(self):
        o = self.out or {}
        return {'tracker_mode': 'DARKHORSE', 'state': self.state, 'fault': self.fault, 'runtime_rtt_ms': self.rtt_ms,
                **{k: o.get(k) for k in ('cgt_state', 'reason', 'decision', 'detected', 'accepted', 'locked', 'nis', 'nis_window',
                                         'consistency', 'consistent_percent', 'r_hat_sigma_deg', 'q_scale', 'whiteness', 'phys_gate_deg',
                                         'estimate_deg', 'rate_deg_s', 'sigma_deg', 'covariance_deg2', 'ellipse99_deg', 'p_in_fov',
                                         'coast_s', 'planner_mode', 'search', 'since_start_s', 'first_lock_s')}}

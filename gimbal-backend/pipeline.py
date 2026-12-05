"""The closed loop, one call per camera frame:

frame -> detect (ROI around the prediction, full-frame fallback) -> laser centre (px) -> image error
-> pixel->angle (calibration) -> + estimated pose at exposure -> world target direction -> Kalman / state machine
-> prediction at command time (latency lead) -> command law + limits -> ANGLE command -> actuator (serial_protocol/
actuators.py: Codex ESP32 protocol, authoritative) -> ESP32 -> MG996R

Servo policy (Codex firmware contract): MOVE only while the tracker has a target (TRACK/PREDICT or an explicit
search sweep), rate-limited to control.command_rate_hz. When the target is lost the pipeline sends STOP: the
firmware freezes at its current commanded angle and KEEPS PWM ON (the payload does not drop). Motion resumes only
after a confirmed (re)acquisition, with an explicit HELLO+ENABLE ("arm") that continues from the held angle.

Timing (all on one clock, seconds): t_frame = frame arrival; t_exp = t_frame - arrival_to_exposure_s (modelled);
t_detect = detection finished; t_command = command sent; t_ack = firmware reply received.
"""
import csv
import math
import time
from dataclasses import dataclass, asdict, fields
from pathlib import Path

from calibration.model import CameraModel, ServoMap
from serial_protocol.actuators import AsyncMover
from serial_protocol.link import LinkError
from tracker.controller import CommandController
from tracker.darkhorse import DarkhorseError, DarkhorseTracker
from tracker.pose import PoseEstimator
from tracker.state_machine import TargetTracker
from vision.detector import LaserDetector


@dataclass
class Row:
    frame: int
    t_frame: float
    t_detect: float
    t_command: float
    t_ack: float
    frame_age_ms: float
    detect_ms: float
    command_latency_ms: float
    serial_rtt_ms: float
    detected: int
    x: float
    y: float
    confidence: float
    n_candidates: int
    pred_x: float
    pred_y: float
    err_x_px: float
    err_y_px: float
    err_pan_deg: float
    err_tilt_deg: float
    pan_cmd_deg: float
    tilt_cmd_deg: float
    pan_us: int
    tilt_us: int
    fw_pan_deg: float
    fw_tilt_deg: float
    state: str
    link_ok: int
    event: str
    note: str
    fps: float
    latency_ms: float


NAN = float('nan')


class TrackingPipeline:
    def __init__(self, cfg, actuator, frame_size, clock=time.monotonic, send_commands=True, fixed_camera=False,
                 sleep=time.sleep):
        self.cfg = cfg
        self.clock = clock
        self.sleep = sleep
        self.act = actuator
        self.send = send_commands
        self.fixed_camera = fixed_camera          # recorded video: the camera never moves, commands are advisory
        cam = CameraModel(cfg['calibration'])
        self.cam = cam.rescaled(*frame_size) if (cam.w, cam.h) != tuple(frame_size) else cam
        self.map = ServoMap(cfg['servo'])
        self.det = LaserDetector(cfg['detector'])
        # tracker.mode: baseline (existing tracker, unchanged) or darkhorse (Tier-1 runtime sidecar)
        self.dh = cfg['tracker'].get('mode', 'baseline') == 'darkhorse'
        self.trk = (DarkhorseTracker(cfg, self.cam, self.map, cfg['camera']['fps'], fixed_camera=fixed_camera) if self.dh
                    else TargetTracker(cfg['tracker']))
        self.control = dict(cfg['control'])
        self.servo_model = dict(cfg['servo'])
        self.pose = PoseEstimator(self.servo_model, clock())
        self.ctl = CommandController(self.control, self.map)
        self.t_prev = None
        self.t_last_send = -1e9
        self.link_ok = True
        self.hold_motion = False                  # demo pause: keep tracking, command nothing new
        self.note = ''
        self.event = ''
        self.fw = (NAN, NAN)
        self.sweep_dir = 1.0
        self.fw_info = None
        self.estopped = False
        self.invalid_frames = 0
        cal = cfg['calibration']
        # calibration offsets: aim point (image point the target is servoed to; default = image centre) and
        # host-side zero trims added to every command sent (firmware neutral stays the primary zero)
        ax, ay = cal.get('aim_x'), cal.get('aim_y')
        sx, sy = frame_size[0] / cal['image_width'], frame_size[1] / cal['image_height']
        self.aim_px = ((ax + 0.5) * sx - 0.5 if ax is not None else self.cam.cx, (ay + 0.5) * sy - 0.5 if ay is not None else self.cam.cy)
        self.aim_ang = self.cam.pixel_to_angle(*self.aim_px)
        self.zero = (cal.get('pan_zero_deg', 0.0), cal.get('tilt_zero_deg', 0.0))
        self.frame_size = tuple(frame_size)
        # serial.async_move: MOVE frames from a background thread (real ESP32 only; the simulated clock stays synchronous)
        self.mover = (AsyncMover(actuator) if send_commands and cfg['serial'].get('async_move') and hasattr(actuator, 'lock')
                      and getattr(actuator, 'port', None) not in ('sim',) else None)

    # --------------------------------------------------------------- link management
    def _adopt_firmware(self, info):
        """The firmware owns limits and slew: host soft limits become the intersection, host rates are capped."""
        (plo, phi), (tlo, thi) = info['limits_deg']
        plo, phi, tlo, thi = plo - self.zero[0], phi - self.zero[0], tlo - self.zero[1], thi - self.zero[1]
        m = 0.02                                  # stay inside the firmware window after centidegree rounding
        self.map.pan.min_deg, self.map.pan.max_deg = max(self.map.pan.min_deg, plo + m), min(self.map.pan.max_deg, phi - m)
        self.map.tilt.min_deg, self.map.tilt.max_deg = max(self.map.tilt.min_deg, tlo + m), min(self.map.tilt.max_deg, thi - m)
        rate = min(info['rate_deg_s'])
        self.control['max_rate_deg_s'] = min(self.control['max_rate_deg_s'], rate)
        self.servo_model['model_speed_deg_s'] = min(self.servo_model['model_speed_deg_s'], rate)
        self.fw_info = info
        if self.dh:
            try:
                self.trk.set_limits(self.map)     # search planned inside the firmware window
            except DarkhorseError as e:
                self._fault(f'darkhorse runtime: {e}')

    def start(self, home=True):
        """Explicit startup: open a session, adopt the firmware limits, optionally home to neutral, then HOLD."""
        if not self.send:
            return
        try:
            info = self.act.arm()
            self._adopt_firmware(info)
            held = self.act.home_blocking(sleep=self.sleep) if home else self.act.hold()
            held = self._logical(held) if held is not None else (0.0, 0.0)
            self.ctl.set(held)
            self.fw = held
            self.pose = PoseEstimator(self.servo_model, self.clock(), pose0=tuple(held))
            self.event = 'START' + ('+HOME' if home else '')
        except LinkError as e:
            self._fault(f'start failed: {e}')

    def _fault(self, reason):
        if self.mover:
            self.mover.cancel()
        self.link_ok = False
        self.trk.safe_stop(reason, self.clock())
        self.note = reason
        self.event = 'SAFE_STOP'
        try:
            self.act.hold()                       # HOLD (PWM on), not disable: a limp MG996R lets the tilt payload drop
        except Exception:
            pass                                  # link already dead: firmware watchdog freezes and holds

    def _send_error(self, e):
        r = self.act.last_reply or {}
        if isinstance(r, dict) and r.get('state') == 'TIMED_OUT':
            self.act.armed = False                # the loop stalled past the lease: firmware already holds
            self.act.failures = 0
            self.event = 'LEASE_EXPIRED'
        elif self.act.failures >= self.act.max_failures:
            self._fault(f'serial: {e}')
        else:
            self.note = f'serial retry: {e}'

    def _logical(self, fw):
        return (fw[0] - self.zero[0], fw[1] - self.zero[1])

    def emergency_stop(self):
        self.estopped = True
        if self.mover:
            self.mover.cancel()
        try:
            self.act.estop()
        except Exception:
            pass
        self._fault('emergency stop')

    def reset_tracker(self):
        """Operator reset: forget the target and return to SEARCH. Not allowed to clear an e-stop or a serial fault
        (those need a restart / explicit bench action)."""
        if self.estopped or not self.link_ok:
            return False
        try:
            self.trk.reset(self.clock())
        except DarkhorseError as e:
            self._fault(f'darkhorse runtime: {e}')
            return False
        self.event = 'RESET'
        return True

    def _valid(self, bgr):
        return (bgr is not None and hasattr(bgr, 'shape') and bgr.ndim == 3 and bgr.shape[2] == 3 and bgr.dtype == 'uint8'
                and (bgr.shape[1], bgr.shape[0]) == self.frame_size)

    def shutdown(self, disable=False):
        """Stop and HOLD position (default). disable=True removes servo power - support the payload first."""
        if self.mover:
            self.mover.close()
        if self.send and self.link_ok:
            try:
                self.act.hold()
                if disable:
                    self.act.disable()
            except Exception:
                pass
        self.act.close(hold=False)
        if self.dh:
            self.trk.close()

    # --------------------------------------------------------------- per-frame step
    def process(self, index, bgr, t_frame):
        c = self.cfg
        t_start = self.clock()
        if not self._valid(bgr):                   # invalid/corrupt frame: treated as a frame with no detection
            self.invalid_frames += 1
            bgr = None
        t_exp = t_frame - c['camera']['arrival_to_exposure_s']
        pose_exp = self.pose.at(t_exp)
        pose_now = self.pose.at(t_start)

        # predicted pixel of the target now (ROI prior), from the world estimate and the current pose
        prior = None
        if self.trk.has_track():
            e = self.trk.estimate()
            prior = self.cam.angle_to_pixel(e[0] - pose_now[0] + self.aim_ang[0], e[1] - pose_now[1] + self.aim_ang[1])
        det = None
        if bgr is not None:
            det, _ = self.det.detect(bgr, prior, c['detector']['roi_radius_px'] if prior else None)
            if det is None and prior is not None:
                det, _ = self.det.detect(bgr, None, None)     # full-frame fallback on a ROI miss
        t_detect = self.clock()

        z, conf = None, 0.0
        if det is not None:
            a = self.cam.pixel_to_angle(det.x, det.y)
            a = (a[0] - self.aim_ang[0], a[1] - self.aim_ang[1])     # relative to the calibrated aim point
            z, conf = (pose_exp[0] + a[0], pose_exp[1] + a[1]), det.confidence
        self.last_tracker_input = (t_exp, z, conf, pose_now)     # evidence: tracker decisions are replayable from these
        if self.dh:
            self.trk.set_pose(pose_now)
            try:
                state = self.trk.update(t_exp, z, conf)
            except DarkhorseError as e:
                self._fault(f'darkhorse runtime: {e}')    # no answer -> no command: SAFE_STOP, servos hold
                state = self.trk.state
        else:
            state = self.trk.update(t_exp, z, conf)

        # command
        t_cmd_eff = self.clock() + c['servo']['actuation_latency_s']
        horizon = c['tracker']['prediction_horizon_s']
        lead = (t_cmd_eff - t_exp) if horizon is None else horizon
        dt = 1.0 / c['control']['loop_rate_hz'] if self.t_prev is None else max(1e-3, t_frame - self.t_prev)
        self.t_prev = t_frame
        aim, vel, searching = None, (0.0, 0.0), False
        if self.dh and state == 'DEGRADED' and not c['darkhorse'].get('coast_motion', False):
            pass                                  # dropout: servos HOLD; the estimate still coasts inside the tracker. A hand-
            # held laser drove the estimated rate to -46 deg/s and the coasting prediction to the end stops (real rig)
        elif self.trk.has_track():                # baseline: TRACK/PREDICT; darkhorse: ACQUIRE..DEGRADED (closed loop)
            vel = self.trk.velocity()
            # latency lead only on a velocity large enough to be real; a small spurious velocity (pose-model error)
            # extrapolated over the latency is what destabilises the loop (see TRACKER/README.md)
            if math.hypot(*vel) < c['tracker']['lead_min_speed_deg_s']:
                lead, vel = 0.0, (0.0, 0.0)
            aim = self.trk.predicted(lead * c['tracker']['lead_fraction'])
        elif state == 'SEARCH' and c['tracker']['search_mode'] == 'sweep' and self.send and self.link_ok:
            p = self.ctl.cmd
            if not self.map.pan.min_deg < p[0] + self.sweep_dir * 1.0 < self.map.pan.max_deg:
                self.sweep_dir = -self.sweep_dir
            aim = (p[0] + self.sweep_dir * c['tracker']['search_sweep_rate_deg_s'] * dt, 0.0)
        elif self.dh and self.send and self.link_ok and self.trk.search_setpoint() is not None:
            aim, searching = self.trk.search_setpoint(), True   # planner/spiral setpoint (already slew-limited)
        self.event = ''
        want_motion = aim is not None and state != 'SAFE_STOP' and not self.hold_motion and self.send and self.link_ok

        t_command = t_ack = NAN
        rtt = NAN
        if self.mover:                            # result of the last background MOVE (or its failure)
            r = self.mover.take()
            if isinstance(r, LinkError):
                self._send_error(r)
            elif r is not None:
                self.fw, rtt = self._logical(r[1]), r[3]
        if not want_motion and self.send and self.link_ok and self.act.armed:
            if self.mover:
                self.mover.cancel()
            try:                                  # target lost / paused: freeze and hold at the current angle
                held = self.act.hold()
                if held is not None:
                    held = self._logical(held)
                    self.ctl.set(held)
                    self.fw = held
                    if not self.fixed_camera:
                        self.pose.command(self.clock(), held)
                self.event = 'HOLD'
            except LinkError as e:
                self._fault(f'serial: {e}')
        if want_motion and searching:
            self.ctl.set(aim)                     # the search path follower owns the rate; soft limits still clip
            cmd = self.ctl.cmd
        else:
            cmd = self.ctl.step(aim, dt, vel) if want_motion else self.ctl.cmd
        pan_us, tilt_us = self.map.to_us(cmd)
        # rate cap with 10 % tolerance, so camera-frame jitter does not push every other send to the next frame
        if want_motion and self.clock() - self.t_last_send >= 0.9 / self.control['command_rate_hz']:
            try:
                if not self.act.armed:            # explicit re-arm after a confirmed (re)acquisition
                    self.act.arm()
                    self.event = 'ARM'
                t_command = self.clock()
                if self.mover:
                    self.mover.submit(cmd[0] + self.zero[0], cmd[1] + self.zero[1])
                else:
                    self.fw = self._logical(self.act.move(cmd[0] + self.zero[0], cmd[1] + self.zero[1]))
                    t_ack = self.clock()
                    rtt = (self.act.last_rtt or 0.0) * 1000
                self.t_last_send = t_command
            except LinkError as e:
                self._send_error(e)
        if not self.fixed_camera and want_motion:
            self.pose.command(self.clock(), cmd)
        state = self.trk.state

        # telemetry (errors relative to the aim point; default = image centre)
        cx, cy = self.aim_px
        pred = (NAN, NAN)
        if self.trk.has_track():
            e = self.trk.predicted(0.0)
            pred = self.cam.angle_to_pixel(e[0] - pose_now[0] + self.aim_ang[0], e[1] - pose_now[1] + self.aim_ang[1])
        err = self.cam.pixel_to_angle(det.x, det.y) if det else (NAN, NAN)
        if det:
            err = (err[0] - self.aim_ang[0], err[1] - self.aim_ang[1])
        fps = 1.0 / (t_frame - self._t_prev_frame) if getattr(self, '_t_prev_frame', None) is not None and t_frame > self._t_prev_frame else NAN
        self._t_prev_frame = t_frame
        if bgr is None and not self.note.startswith('serial'):
            self.note = 'invalid frame'
        return Row(index, t_frame, t_detect, t_command, t_ack,
                   (t_detect - t_frame) * 1000, (t_detect - t_start) * 1000,
                   (t_command - t_frame) * 1000 if not math.isnan(t_command) else NAN, rtt,
                   int(det is not None), det.x if det else NAN, det.y if det else NAN, conf,
                   det.n_candidates if det else 0, pred[0], pred[1],
                   det.x - cx if det else NAN, det.y - cy if det else NAN, err[0], err[1],
                   cmd[0], cmd[1], pan_us, tilt_us, self.fw[0], self.fw[1], state, int(self.link_ok), self.event, self.note,
                   fps, (self.clock() - t_frame) * 1000)


# Required telemetry column names (operator-facing) -> Row field; all remaining Row fields follow.
CSV_REQUIRED = [('timestamp', 't_frame'), ('frame', 'frame'), ('laser_x', 'x'), ('laser_y', 'y'), ('confidence', 'confidence'),
                ('state', 'state'), ('error_x', 'err_x_px'), ('error_y', 'err_y_px'), ('predicted_x', 'pred_x'),
                ('predicted_y', 'pred_y'), ('pan_command', 'pan_cmd_deg'), ('tilt_command', 'tilt_cmd_deg'),
                ('fps', 'fps'), ('latency_ms', 'latency_ms')]


class CsvLog:
    def __init__(self, path):
        Path(path).parent.mkdir(parents=True, exist_ok=True)
        self.f = open(path, 'w', newline='')
        used = {f for _, f in CSV_REQUIRED}
        self.cols = CSV_REQUIRED + [(f.name, f.name) for f in fields(Row) if f.name not in used]
        self.w = csv.writer(self.f)
        self.w.writerow([c for c, _ in self.cols])

    @staticmethod
    def _fmt(v):
        if isinstance(v, float):
            return '' if math.isnan(v) else f'{v:.6f}'
        return v

    def write(self, row):
        d = asdict(row)
        self.w.writerow([self._fmt(d[f]) for _, f in self.cols])

    def close(self):
        self.f.close()

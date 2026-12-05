"""Closed-loop simulator: synthetic camera + physical servo model + the REAL software stack.

Everything downstream of the rendered frame is the production code (detector, tracker, controller, pipeline,
protocol encoder/parser, firmware emulator). The simulator only provides:
  * a target direction over time (scenario), occlusions and false candidates;
  * a pinhole camera that renders the laser (saturated core + colour halo + motion streak over the exposure);
  * a PHYSICAL servo model that is deliberately different from the tracker's own pose model (slower, more lag,
    extra dead time), so the tracker is not tested against its own assumptions;
  * camera transport latency with jitter.
Results are SIMULATED. They are not hardware measurements.
"""
import collections
import math
from dataclasses import dataclass, field

import cv2
import numpy as np

import config
from calibration.model import ServoMap
from pipeline import TrackingPipeline
from serial_protocol.actuators import open_actuator

# All simulation parameters come from config/default.json 'simulation' (ASSUMED model values, not measurements).
SIMCFG = config.load(use_calibration=False)['simulation']
# Codex CAL loaded into the firmware core (plausible post-bench profile, pan +/-45, tilt +/-30, 30 deg/s ceiling).
SIM_FIRMWARE_PROFILE = {k: tuple(v) for k, v in SIMCFG['firmware_profile'].items()}
W, H = SIMCFG['width'], SIMCFG['height']
HFOV = SIMCFG['hfov_deg']
F = (W / 2) / math.tan(math.radians(HFOV / 2))
IDEAL_SERVO = dict(speed=200.0, lag=0.06, dead=0.03, backlash=0.0, deadband=0.0)   # the plant the first 71 tests assume


class SimClock:
    def __init__(self):
        self.t = 0.0

    def __call__(self):
        return self.t


@dataclass
class Scenario:
    name: str
    duration: float
    target: callable                       # t -> (pan, tilt) world deg
    visible: callable = lambda t: True     # occlusion schedule
    lamp: tuple = None                     # world direction of a white lamp (no colour halo)
    green_object: tuple = None             # world direction of a green, non-clipped object
    glints: float = 0.0                    # probability per frame of random white specks
    decoys: list = field(default_factory=list)   # (t0, t1, (pan, tilt)) second laser-like spot
    noise: float = None                    # sensor noise sigma (DN); None = config simulation.noise_sigma
    cut_link_at: float = None              # USB cable pulled at this time (serial timeout scenario)
    note: str = ''


def scenarios():
    return [
        Scenario('stationary', 8.0, lambda t: (8.0, 4.0)),
        Scenario('slow', 20.0, lambda t: (20 * math.sin(2 * math.pi * 0.1 * t), 8 * math.sin(2 * math.pi * 0.07 * t))),
        Scenario('fast', 15.0, lambda t: (25 * math.sin(2 * math.pi * 0.5 * t), 6 * math.sin(2 * math.pi * 0.3 * t))),
        Scenario('occlusion', 15.0, lambda t: (20 * math.sin(2 * math.pi * 0.08 * t), 3.0),
                 visible=lambda t: not (5.0 <= t < 5.3 or 10.0 <= t < 10.6)),
        Scenario('false_candidates', 15.0, lambda t: (15 * math.sin(2 * math.pi * 0.1 * t), 2.0),
                 lamp=(-12.0, 6.0), green_object=(10.0, -8.0), glints=0.3,
                 decoys=[(6.0, 6.5, (30.0, -10.0)), (11.0, 11.2, (-25.0, 10.0))]),
        Scenario('loss_recovery', 16.0, lambda t: (5.0, 2.0) if t < 10 else (-9.0, -4.0),
                 visible=lambda t: not (5.0 <= t < 10.0)),
    ]


def qualification_scenarios():
    """The 12 software-only qualification scenarios (deterministic: fixed seeds, fixed trajectories)."""
    sweep = lambda amp, f: (lambda t: amp * math.sin(2 * math.pi * f * t))
    return [
        Scenario('stationary', 10.0, lambda t: (6.0, 3.0), note='fixed dot 6.7 deg off-axis at start'),
        Scenario('slow_horizontal', 20.0, lambda t: (sweep(15, 0.05)(t), 0.0), note='pan only, <= 4.7 deg/s'),
        Scenario('slow_vertical', 20.0, lambda t: (0.0, sweep(10, 0.05)(t)), note='tilt only, <= 3.1 deg/s'),
        Scenario('diagonal', 20.0, lambda t: (sweep(12, 0.05)(t), sweep(8, 0.05)(t)), note='both axes, <= 4.5 deg/s'),
        Scenario('moderate', 20.0, lambda t: (sweep(15, 0.2)(t), sweep(6, 0.15)(t)), note='<= 19 deg/s, inside the 30 deg/s firmware slew'),
        Scenario('temporary_disappearance', 15.0, lambda t: (sweep(12, 0.08)(t), 2.0),
                 visible=lambda t: not (4.0 <= t < 4.25 or 8.0 <= t < 8.8), note='0.25 s and 0.8 s gaps'),
        Scenario('false_candidates', 15.0, lambda t: (sweep(12, 0.08)(t), 2.0), lamp=(-12.0, 6.0), green_object=(10.0, -8.0),
                 glints=0.4, decoys=[(5.0, 5.5, (30.0, -10.0)), (9.0, 9.3, (-25.0, 10.0)), (12.0, 12.4, (8.0, 12.0))],
                 note='white lamp, green object, random glints, 3 brief decoy lasers'),
        Scenario('complete_loss', 14.0, lambda t: (5.0, 2.0), visible=lambda t: t < 5.0, note='laser switched off for good at 5 s'),
        Scenario('reacquisition', 16.0, lambda t: (5.0, 2.0) if t < 8 else (-10.0, -5.0),
                 visible=lambda t: not (5.0 <= t < 8.0), note='off 3 s, reappears 16 deg away'),
        Scenario('command_saturation', 14.0, lambda t: (min(60.0, 8.0 * t), 0.0), note='target walks to pan 60 deg, beyond the 45 deg limit'),
        Scenario('serial_timeout', 10.0, lambda t: (sweep(8, 0.1)(t), 0.0), cut_link_at=5.0, note='USB cable pulled at 5 s'),
        Scenario('noisy_frames', 15.0, lambda t: (sweep(12, 0.08)(t), 3.0), noise=14.0, glints=0.6, note='sensor noise sigma 14 DN + glints'),
    ]


class PhysicalServo:
    """MG996R stand-in: dead time, deadband, first-order lag, speed limit, gear backlash. Deliberately NOT the tracker's
    PoseEstimator values. pos = OUTPUT shaft (camera) angle; motor = gear-train input side."""
    def __init__(self, speed=200.0, lag=0.06, dead=0.03, backlash=0.0, deadband=0.0):
        self.v, self.tau, self.dead, self.backlash, self.deadband = speed, lag, dead, backlash, deadband
        self.pos = [0.0, 0.0]
        self.motor = [0.0, 0.0]
        self.hist = []                           # (t, goal)

    def step(self, t, goal, dt):
        self.hist.append((t, goal))
        g = goal
        for tt, gg in self.hist:
            if tt <= t - self.dead:
                g = gg
        self.hist = [h for h in self.hist if h[0] > t - self.dead - 0.1] or self.hist[-1:]
        if g is None:
            return tuple(self.pos)               # unpowered servo: stays where it is
        for k in (0, 1):
            err = g[k] - self.motor[k]
            if abs(err) > self.deadband / 2:     # the servo's own controller ignores errors inside its deadband
                step = err * min(1.0, dt / self.tau)
                lim = self.v * dt
                self.motor[k] += max(-lim, min(lim, step))
            play = self.backlash / 2             # output follows the motor only after taking up the gear play
            if self.motor[k] - self.pos[k] > play:
                self.pos[k] = self.motor[k] - play
            elif self.motor[k] - self.pos[k] < -play:
                self.pos[k] = self.motor[k] + play
        return tuple(self.pos)


def project(world, pose):
    """World direction -> pixel for a camera at pose (small-angle composition of pan then tilt)."""
    dp, dt_ = world[0] - pose[0], world[1] - pose[1]
    if abs(dp) >= 80 or abs(dt_) >= 80:
        return None
    x = W / 2 - 0.5 + F * math.tan(math.radians(dp))
    y = H / 2 - 0.5 - F * math.tan(math.radians(dt_))
    return (x, y) if -40 < x < W + 40 and -40 < y < H + 40 else None


class Renderer:
    def __init__(self, seed):
        rng = np.random.default_rng(seed)
        base = cv2.resize(rng.integers(70, 140, (9, 16, 3), dtype=np.uint8), (W, H), interpolation=cv2.INTER_CUBIC)
        self.bg = cv2.GaussianBlur(base, (0, 0), 6).astype(np.int16)
        self.rng = rng

    def render(self, laser_pts, lamp=None, green=None, glints=0.0, decoy=None, noise=3.0):
        img = self.bg.copy()
        halo = np.zeros((H, W), np.float32)
        core = np.zeros((H, W), np.uint8)
        for pts, r in ((laser_pts, 4), (decoy, 4)):
            if not pts:
                continue
            ip = [(int(round(p[0])), int(round(p[1]))) for p in pts]
            for a, b in zip(ip, ip[1:] or ip):
                cv2.line(core, a, b, 255, 2 * r + 1)
                cv2.line(halo, a, b, 1.0, 6 * r)
        halo = cv2.GaussianBlur(halo, (0, 0), 7)
        img[..., 1] += (halo * 170).astype(np.int16)                  # green halo
        img[..., 0] -= (halo * 30).astype(np.int16)
        img[..., 2] -= (halo * 30).astype(np.int16)
        if lamp:
            cv2.circle(img, (int(lamp[0]), int(lamp[1])), 7, (255, 255, 255), -1)
            glow = np.zeros((H, W), np.float32)
            cv2.circle(glow, (int(lamp[0]), int(lamp[1])), 14, 1.0, -1)
            img += (cv2.GaussianBlur(glow, (0, 0), 5)[..., None] * 60).astype(np.int16)
        if green:
            cv2.circle(img, (int(green[0]), int(green[1])), 12, (40, 170, 40), -1)
        if glints and self.rng.random() < glints:
            for _ in range(self.rng.integers(1, 4)):
                cv2.circle(img, (int(self.rng.integers(0, W)), int(self.rng.integers(0, H))), int(self.rng.integers(1, 3)), (255, 255, 255), -1)
        img = np.clip(img + self.rng.normal(0, noise, img.shape), 0, 255).astype(np.uint8)
        m = core > 0
        img[m] = (245, 255, 238)                                       # clipped white core (BGR)
        return img


def sim_config(base=None):
    cfg = config.load(use_calibration=False) if base is None else base
    return config.with_overrides(cfg, {
        'calibration': {'image_width': W, 'image_height': H, 'cx': W / 2 - 0.5, 'cy': H / 2 - 0.5,
                        'px_per_deg_pan': F * math.pi / 180, 'px_per_deg_tilt': F * math.pi / 180},
        'detector': {'roi_radius_px': 100, 'prior_sigma_px': 40},
    })


def run(sc, cfg=None, fps=None, latency=None, jitter=None, exposure=None, seed=None, record=None, servo=None,
        protocol='legacy', fw_profile=SIM_FIRMWARE_PROFILE):
    """One deterministic closed-loop run. Unspecified parameters come from config 'simulation'."""
    import time as _time
    cfg = cfg or sim_config()
    S = cfg.get('simulation', SIMCFG)
    fps = fps or S['fps']
    latency = S['latency_s'] if latency is None else latency
    jitter = S['latency_jitter_s'] if jitter is None else jitter
    exposure = S['exposure_s'] if exposure is None else exposure
    seed = S['seed'] if seed is None else seed
    servo = servo or dict(speed=S['servo']['speed_deg_s'], lag=S['servo']['lag_s'], dead=S['servo']['dead_time_s'],
                          backlash=S['servo']['backlash_deg'], deadband=S['servo']['deadband_deg'])
    noise = S['noise_sigma'] if sc.noise is None else sc.noise
    clock = SimClock()
    act = open_actuator(protocol, 'sim', cfg, clock=clock)
    if protocol == 'codex' and fw_profile:
        act.hello()
        for axis, vals in fw_profile.items():
            act.calibrate_axis(axis, *vals)

    def sleep(s):                                  # simulated waiting (startup homing)
        clock.t += s
    pipe = TrackingPipeline(cfg, act, (W, H), clock=clock, sleep=sleep)
    pipe.start()
    smap = ServoMap(cfg['servo'])
    servo = PhysicalServo(**servo)
    goal = (0.0, 0.0)
    wall = 0.0
    cut = False
    rend = Renderer(seed)
    rng = np.random.default_rng(seed + 100)
    rows, truth = [], []
    n = int(sc.duration * fps)
    t0 = t = clock.t                                  # after startup homing
    pending = collections.deque()                     # frames captured but not yet delivered to the laptop
    k = 0
    while k < n or pending:
        next_cap = t0 + k / fps if k < n else math.inf
        next_proc = pending[0][0] if pending else math.inf
        t_next = min(next_cap, next_proc)
        while t < t_next - 1e-12:                     # physics in time order, 5 ms steps
            t = min(t_next, t + 0.005)
            clock.t = t
            if sc.cut_link_at is not None and not cut and t - t0 >= sc.cut_link_at:
                cut = True                            # USB cable pulled: the firmware keeps running on its own
                if protocol == 'codex':
                    act.transport.cut()
                else:
                    act.link.fail_after = 0
            if protocol == 'codex':
                st = act.query()                      # firmware state, pwm, commanded centidegrees
                goal = (st[2] / 100.0, st[3] / 100.0) if st[1] else None
            else:
                out = act.link.fw.output_us()
                goal = None if out is None else (smap.pan.to_deg(out[0]), smap.tilt.to_deg(out[1]))
            servo.step(t, goal, 0.005)
        t = clock.t = t_next
        if next_cap <= next_proc:                     # capture (exposure) event
            ts = t - t0                               # scenario time
            pose = tuple(servo.pos)
            tgt_px, laser_pts = None, None
            if sc.visible(ts):
                laser_pts = [p for p in (project(sc.target(ts - exposure * (1 - f)), pose) for f in (0.0, 0.5, 1.0)) if p]
                tgt_px = project(sc.target(ts - exposure / 2), pose)
                if tgt_px and not (0 <= tgt_px[0] < W and 0 <= tgt_px[1] < H):
                    tgt_px, laser_pts = None, None
            decoy = None
            for d0, d1, d in sc.decoys:
                if d0 <= ts < d1:
                    p = project(d, pose)
                    decoy = [p] if p else None
            frame = rend.render(laser_pts, project(sc.lamp, pose) if sc.lamp else None,
                                project(sc.green_object, pose) if sc.green_object else None, sc.glints, decoy, noise)
            tw = sc.target(ts)
            pending.append((t + latency + float(rng.uniform(-jitter, jitter)), k, frame, tgt_px, ts, tw, pose, goal))
            k += 1
        else:                                         # frame arrives at the laptop and is processed
            t_arr, idx, frame, tgt_px, ts, tw, pose, fw_goal = pending.popleft()
            w0 = _time.perf_counter()
            row = pipe.process(idx, frame, t_arr)
            wall += _time.perf_counter() - w0
            rows.append(row)
            truth.append({'t': ts, 'visible': tgt_px is not None, 'px': tgt_px,
                          'point_err_deg': math.hypot(tw[0] - pose[0], tw[1] - pose[1]), 'target': tw, 'pose': pose,
                          'fw_cmd': fw_goal, 'est': pipe.trk.estimate() if pipe.trk.has_track() else None})
            if record is not None:
                record.append((frame, row, tgt_px))
    final_fw = None
    if protocol == 'codex':
        st = act.query()
        final_fw = {'state': ('DISABLED', 'ENABLED', 'STOPPED', 'TIMED_OUT', 'ESTOP', 'FAULT')[st[0]], 'pwm': bool(st[1]),
                    'commanded_deg': (st[2] / 100.0, st[3] / 100.0)}
    pipe.shutdown()
    run.last = {'limits_deg': ((pipe.map.pan.min_deg, pipe.map.pan.max_deg), (pipe.map.tilt.min_deg, pipe.map.tilt.max_deg)),
                'wall_process_s': wall, 'final_firmware': final_fw, 'fps': fps, 'seed': seed, 'servo': servo,
                'latency_s': latency, 'jitter_s': jitter, 'noise': noise, 'protocol': protocol}
    return rows, truth


def metrics(rows, truth, fps=30.0):
    vis = [i for i, g in enumerate(truth) if g['visible']]
    good = [i for i in vis if rows[i].detected and math.hypot(rows[i].x - truth[i]['px'][0], rows[i].y - truth[i]['px'][1]) <= 10]
    false_det = [i for i, r in enumerate(rows) if r.detected and (not truth[i]['visible'] or
                 math.hypot(r.x - truth[i]['px'][0], r.y - truth[i]['px'][1]) > 10)]
    locked = [i for i in vis if rows[i].state in ('TRACK', 'PREDICT')]
    # wrong-target lock: locked while the accepted detection is NOT the laser (another object) - the real failure
    wrong_lock = [i for i, r in enumerate(rows) if r.state in ('TRACK', 'PREDICT') and r.detected and
                  (truth[i]['px'] is None or math.hypot(r.x - truth[i]['px'][0], r.y - truth[i]['px'][1]) > 10)]
    # world-estimate error while locked: pose-model mismatch and filter lag, reported separately (not a false lock)
    est_err = [math.hypot(truth[i]['est'][0] - truth[i]['target'][0], truth[i]['est'][1] - truth[i]['target'][1])
               for i, r in enumerate(rows) if r.state in ('TRACK', 'PREDICT') and truth[i]['est'] is not None]
    steady = [truth[i]['point_err_deg'] for i in locked]
    settled, since = [], None                   # exclude the first 1 s after each (re)acquisition slew
    for i, r in enumerate(rows):
        since = (since if since is not None else i) if r.state in ('TRACK', 'PREDICT') else None
        if since is not None and i - since >= int(fps) and truth[i]['visible']:
            settled.append(truth[i]['point_err_deg'])
    cen = [truth[i]['px'] for i in good]
    cen_err = [math.hypot(rows[i].x - truth[i]['px'][0], rows[i].y - truth[i]['px'][1]) for i in good]
    # reacquisition: from each (re)appearance after >= 0.2 s unseen (or start) to the first TRACK frame
    reacq, gap = [], 99
    for i, g in enumerate(truth):
        if g['visible']:
            if gap >= int(0.2 * fps):
                j = next((j for j in range(i, len(rows)) if rows[j].state == 'TRACK'), None)
                reacq.append(None if j is None else (j - i) / fps)
            gap = 0
        else:
            gap += 1
    q = lambda v, p: float(np.percentile(v, p)) if v else None
    states = []
    for r in rows:
        if not states or states[-1][1] != r.state:
            states.append((round(r.t_frame, 3), r.state))
    return {
        'frames': len(rows), 'visible_frames': len(vis),
        'detection_rate_pct': 100 * len(good) / len(vis) if vis else None,
        'false_detection_frames': len(false_det),
        'tracking_continuity_pct': 100 * len(locked) / len(vis) if vis else None,
        'wrong_target_lock_frames': len(wrong_lock),
        'estimate_error_deg_when_locked': {'rms': float(np.sqrt(np.mean(np.square(est_err)))) if est_err else None,
                                           'p95': q(est_err, 95), 'max': max(est_err) if est_err else None},
        'pointing_error_deg_when_locked': {'rms': float(np.sqrt(np.mean(np.square(steady)))) if steady else None,
                                           'p95': q(steady, 95), 'max': max(steady) if steady else None},
        'pointing_error_deg_settled': {'rms': float(np.sqrt(np.mean(np.square(settled)))) if settled else None,
                                       'p95': q(settled, 95), 'max': max(settled) if settled else None, 'frames': len(settled)},
        'centroid_error_px': {'mean': float(np.mean(cen_err)) if cen_err else None, 'p95': q(cen_err, 95)},
        'acquisition_and_reacquisition_s': reacq,
        'state_transitions': states,
        'safe_stop': any(r.state == 'SAFE_STOP' for r in rows),
    }


def qualification_metrics(rows, truth, last, fps=30.0):
    """metrics() plus the software-only qualification quantities. SIMULATED."""
    m = metrics(rows, truth, fps)
    q = lambda v, p: float(np.percentile(v, p)) if v else None
    stats = lambda v: {'mean': float(np.mean(v)) if v else None, 'p95': q(v, 95), 'max': max(v) if v else None, 'n': len(v)}
    cx, cy = W / 2 - 0.5, H / 2 - 0.5
    vis = [i for i, g in enumerate(truth) if g['visible']]
    # true image error: where the laser actually is relative to the image centre (independent of the detector)
    img_err = [math.hypot(truth[i]['px'][0] - cx, truth[i]['px'][1] - cy) for i in vis]
    locked_err = [math.hypot(truth[i]['px'][0] - cx, truth[i]['px'][1] - cy) for i in vis if rows[i].state in ('TRACK', 'PREDICT')]
    lag = [math.hypot(g['fw_cmd'][0] - g['pose'][0], g['fw_cmd'][1] - g['pose'][1]) for g in truth if g.get('fw_cmd')]
    # false-lock EVENTS: maximal runs of frames locked onto something that is not the laser
    wrong = [r.state in ('TRACK', 'PREDICT') and r.detected and (truth[i]['px'] is None or
             math.hypot(r.x - truth[i]['px'][0], r.y - truth[i]['px'][1]) > 10) for i, r in enumerate(rows)]
    events = sum(1 for i, w in enumerate(wrong) if w and (i == 0 or not wrong[i - 1]))
    missed = [i for i in vis if not rows[i].detected]
    miss_states = dict(collections.Counter(rows[i].state for i in missed))
    duration = len(rows) / fps
    sent = sum(1 for r in rows if not math.isnan(r.t_command))
    (plo, phi), (tlo, thi) = last['limits_deg']
    sat = sum(1 for r in rows if r.pan_cmd_deg >= phi - 0.05 or r.pan_cmd_deg <= plo + 0.05 or
              r.tilt_cmd_deg >= thi - 0.05 or r.tilt_cmd_deg <= tlo + 0.05)
    m.update({
        'image_error_px_all_visible': stats(img_err),
        'image_error_px_while_locked': stats(locked_err),
        'false_lock_events': events,
        'missed_detection_frames': len(missed), 'tracker_state_during_misses': miss_states,
        'simulated_servo_lag_deg': stats(lag),
        'command_rate_hz': sent / duration if duration else None,
        'processing_rate_fps': len(rows) / last['wall_process_s'] if last['wall_process_s'] else None,
        'saturated_command_frames': sat,
        'safe_stop_note': next((r.note for r in rows if r.state == 'SAFE_STOP'), ''),
        'final_firmware': last['final_firmware'],
        'run_parameters': {k: last[k] for k in ('fps', 'seed', 'servo', 'latency_s', 'jitter_s', 'noise', 'protocol')},
    })
    return m

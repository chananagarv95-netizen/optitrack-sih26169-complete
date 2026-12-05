"""Estimated gimbal pose without servo feedback.

MG996R hobby servos report nothing back, so the pose at a frame's exposure time is ESTIMATED from the commands
sent: each axis follows its command after `actuation_latency_s`, rate-limited at `model_speed_deg_s`, with a
first-order lag `model_lag_s`. History is kept so the pose can be looked up at any past exposure time.
This is a model, not a measurement; its error is a tracking-error source (see TRACKER/README.md).
"""
import bisect


class PoseEstimator:
    def __init__(self, servo_cfg, t0=0.0, pose0=(0.0, 0.0), history_s=2.0):
        self.v = servo_cfg['model_speed_deg_s']
        self.tau = servo_cfg['model_lag_s']
        self.delay = servo_cfg['actuation_latency_s']
        self.keep = history_s
        self.cmds = [(t0, pose0)]          # (time command takes effect, target)
        self.ts, self.poses = [t0], [pose0]

    def command(self, t_sent, cmd):
        self.cmds.append((t_sent + self.delay, tuple(cmd)))

    def advance(self, t):
        """Integrate the model up to time t (monotonic)."""
        while self.ts[-1] < t:
            tn = min(t, self.ts[-1] + 0.005)
            dt = tn - self.ts[-1]
            goal = self.cmds[0][1]
            for tc, g in self.cmds:               # goal in force at the START of the substep
                if tc <= self.ts[-1]:
                    goal = g
            p = self.poses[-1]
            new = []
            for k in (0, 1):
                step = (goal[k] - p[k]) * min(1.0, dt / max(self.tau, 1e-6))
                lim = self.v * dt
                new.append(p[k] + max(-lim, min(lim, step)))
            self.ts.append(tn)
            self.poses.append(tuple(new))
        while len(self.cmds) > 1 and self.cmds[1][0] <= t - self.keep:
            self.cmds.pop(0)
        cut = bisect.bisect_left(self.ts, t - self.keep)
        if cut > 1:
            del self.ts[:cut - 1], self.poses[:cut - 1]

    def at(self, t):
        """Estimated pose at time t (interpolated; t may be in the past)."""
        self.advance(t)
        i = bisect.bisect_left(self.ts, t)
        if i <= 0:
            return self.poses[0]
        if i >= len(self.ts):
            return self.poses[-1]
        t0, t1 = self.ts[i - 1], self.ts[i]
        w = (t - t0) / (t1 - t0) if t1 > t0 else 1.0
        a, b = self.poses[i - 1], self.poses[i]
        return (a[0] + w * (b[0] - a[0]), a[1] + w * (b[1] - a[1]))

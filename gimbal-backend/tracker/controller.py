"""Command law and command limiting (the last software stage before the serial link).

cmd_new = clip_limits( cmd + clamp( kp*(aim - cmd) + kv*v_target*dt ,  +/-max_step , +/-max_rate*dt ) )
with a per-axis deadband on (aim - cmd). kp = 1, kv = 0 points straight at the aim point; kp < 1 smooths;
kv feeds the target's estimated velocity forward so a moving target is not chased from behind.
aim = None (SEARCH/ACQUIRE/LOST/REACQUIRE/SAFE_STOP) holds the current command: no motion on uncertainty.
"""


class CommandController:
    def __init__(self, control_cfg, servo_map, cmd0=(0.0, 0.0)):
        self.c = control_cfg
        self.map = servo_map
        self.cmd = servo_map.clip(cmd0)

    def step(self, aim, dt, velocity=(0.0, 0.0)):
        c = self.c
        if aim is None:
            return self.cmd
        out = []
        for k in (0, 1):
            err = aim[k] - self.cmd[k]
            if abs(err) < c['deadband_deg']:
                err = 0.0
            u = c['kp'] * err + (c['kv'] * velocity[k] * dt if err else 0.0)
            lim = min(c['max_step_deg'], c['max_rate_deg_s'] * dt)
            out.append(self.cmd[k] + max(-lim, min(lim, u)))
        self.cmd = self.map.clip(tuple(out))
        return self.cmd

    def set(self, cmd):
        self.cmd = self.map.clip(cmd)

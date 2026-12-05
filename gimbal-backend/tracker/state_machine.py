"""Target tracker: world-frame Kalman estimate + explicit state machine.

World frame = gimbal pan/tilt degrees of the TARGET direction. A detection at image offset (dpan, dtilt)
seen while the camera was at pose P (estimated, see pose.py) gives the measurement z = P + (dpan, dtilt).

States
  SEARCH     no track. Hold (or slow sweep if configured). Any confident detection -> ACQUIRE.
  ACQUIRE    confirming a new target: confirm_frames consistent detections -> TRACK. No motion yet.
  TRACK      detections arriving and passing the physical gate; aim = prediction at the command time.
  PREDICT    transient miss/occlusion: keep aiming at the prediction while it is fresh
             (<= predict_timeout_s since the last detection and position sigma <= max_predict_sigma_deg).
  LOST       prediction no longer trusted: HOLD (no chasing). Accept a detection near the last estimate
             (<= reacquire_gate_deg) -> REACQUIRE. After reacquire_timeout_s -> SEARCH.
  REACQUIRE  confirming the target after a loss: confirm_frames consistent detections -> TRACK.
  SAFE_STOP  external fault (serial failure, e-stop). Latched until reset().

Adapted from the Phase 3 reference tracker (calculations/tracker.py): same filter, physical gate, covariance
inflation on manoeuvres, 2-frame re-lock confirmation and constant-velocity coast once lost. Its search/raster
modes were not carried over: a hobby-servo demo holds still when lost instead of sweeping blind.
"""
import math

import numpy as np

from .filter import Axis

STATES = ('SEARCH', 'ACQUIRE', 'TRACK', 'PREDICT', 'LOST', 'REACQUIRE', 'SAFE_STOP')


class TargetTracker:
    def __init__(self, cfg):
        self.c = cfg
        r = cfg['meas_sigma_deg'] ** 2
        self.ax = [Axis(cfg['tau_a_s'], cfg['sigma_a_deg_s2'], r), Axis(cfg['tau_a_s'], cfg['sigma_a_deg_s2'], r)]
        self.state = 'SEARCH'
        self.t = None
        self.t_state = 0.0
        self.t_last_det = -1e9
        self.t_lost = None
        self.confirm = []
        self.lost_anchor = None
        self.outliers = 0
        self.fault = ''

    # ----------------------------------------------------------------- helpers
    def _set(self, s, t):
        if s != self.state:
            self.state, self.t_state = s, t

    def sigma(self):
        return math.sqrt(self.ax[0].P[0, 0]), math.sqrt(self.ax[1].P[0, 0])

    def estimate(self):
        return self.ax[0].x[0], self.ax[1].x[0]

    def velocity(self):
        return self.ax[0].x[1], self.ax[1].x[1]

    def predicted(self, lead):
        return self.ax[0].peek(lead), self.ax[1].peek(lead)

    def has_track(self):
        return self.state in ('TRACK', 'PREDICT')

    def safe_stop(self, reason, t=0.0):
        self.fault = reason
        self._set('SAFE_STOP', t)

    def reset(self, t=0.0):
        self.__init__(self.c)
        self.t_state = t

    def _confirm(self, t, z):
        c = self.c
        if self.confirm and (t - self.confirm[-1][0] > c['confirm_window_s'] or
                             math.dist(self.confirm[-1][1], z) > c['confirm_radius_deg']):
            self.confirm = []
        self.confirm.append((t, z))
        if len(self.confirm) >= c['confirm_frames']:
            (t0, z0), (t1, z1) = self.confirm[-2], self.confirm[-1]
            for k, a in enumerate(self.ax):
                a.init(z1[k], (z1[k] - z0[k]) / max(t1 - t0, 1e-3))
            self.confirm, self.t_last_det, self.outliers = [], t, 0
            self._set('TRACK', t)
            return True
        return False

    # ----------------------------------------------------------------- main step
    def update(self, t, z, confidence):
        """t: exposure time [s]. z: measured target direction (pan, tilt) deg, or None. Returns state."""
        c = self.c
        if self.state == 'SAFE_STOP':
            return self.state
        dt = 1e-3 if self.t is None else max(t - self.t, 1e-4)
        self.t = t
        if self.has_track() or self.state == 'LOST':
            for a in self.ax:
                a.predict(dt)
        if z is not None and confidence < c['confidence_threshold']:
            z = None

        if self.has_track():
            if z is not None:
                ys = [a.innovation(zz)[0] for a, zz in zip(self.ax, z)]
                phys = c['max_target_rate_deg_s'] * (t - self.t_last_det) + c['gate_margin_deg']
                if all(abs(y) < phys for y in ys):
                    d2 = sum(a.innovation(zz)[0] ** 2 / a.innovation(zz)[1] for a, zz in zip(self.ax, z))
                    if d2 > c['mahalanobis_gate']:          # manoeuvre: open the covariance, then update
                        for a, y in zip(self.ax, ys):
                            a.P = a.P + np.diag([y * y, (y / dt) ** 2, 0.0])
                    for a, zz in zip(self.ax, z):
                        a.update(zz)
                    self.t_last_det = t
                    self._set('TRACK', t)
                    return self.state
                self.outliers += 1                          # physically impossible jump: false candidate
            fresh = t - self.t_last_det <= c['predict_timeout_s'] and max(self.sigma()) <= c['max_predict_sigma_deg']
            if fresh:
                self._set('PREDICT', t)
            else:
                self._set('LOST', t)
                self.t_lost, self.lost_anchor = t, self.estimate()
                for a in self.ax:                           # never extrapolate an acceleration while lost
                    a.x[1] = a.x[2] = 0.0
            return self.state

        if self.state in ('SEARCH', 'ACQUIRE'):
            if z is not None:
                self._set('ACQUIRE', t)
                self._confirm(t, z)
            elif self.state == 'ACQUIRE' and t - self.confirm[-1][0] > c['confirm_window_s']:
                self.confirm = []
                self._set('SEARCH', t)
            return self.state

        # LOST / REACQUIRE
        if z is not None and math.dist(z, self.lost_anchor) <= c['reacquire_gate_deg']:
            self._set('REACQUIRE', t)
            if self._confirm(t, z):
                return self.state
        elif self.state == 'REACQUIRE' and (not self.confirm or t - self.confirm[-1][0] > c['confirm_window_s']):
            self.confirm = []
            self._set('LOST', t)
        if self.state in ('LOST', 'REACQUIRE') and t - self.t_lost > c['reacquire_timeout_s']:
            self.confirm = []
            self._set('SEARCH', t)
        return self.state

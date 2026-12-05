"""Singer-model Kalman filter axis.

COPIED UNCHANGED (class Axis) from
  SIH-Optical-Tracking-Phase1-Claude-Independent-Review/Phase3-PreCAD-Feasibility-Claude/calculations/tracker.py
(the original file is left untouched). Acceleration is first-order Gauss-Markov with time constant tau_a, so a
coasting prediction bends from constant-acceleration toward constant-velocity instead of extrapolating forever.
Units: degrees, seconds.
"""
import math
import numpy as np


class Axis:
    """Singer model: acceleration is first-order Gauss-Markov with time constant TAU_A, so a coasting
    prediction bends from constant-acceleration toward constant-velocity instead of extrapolating forever."""

    def __init__(self, tau_a, sigma_a, r_meas):
        self.tau, self.sa, self.r = tau_a, sigma_a, r_meas
        self.x = np.zeros(3)
        self.P = np.diag([1e4, 1e4, 1e4])

    def F(self, T):
        a = self.tau
        e = math.exp(-T / a)
        return np.array([[1, T, a * a * (e - 1 + T / a)], [0, 1, a * (1 - e)], [0, 0, e]])

    def Q(self, T):
        # white-jerk discretisation scaled so the stationary acceleration variance is sigma_a^2
        q = 2 * self.sa ** 2 / self.tau
        return q * np.array([[T ** 5 / 20, T ** 4 / 8, T ** 3 / 6], [T ** 4 / 8, T ** 3 / 3, T ** 2 / 2], [T ** 3 / 6, T ** 2 / 2, T]])

    def predict(self, T):
        F = self.F(T)
        self.x = F @ self.x
        self.P = F @ self.P @ F.T + self.Q(T)

    def peek(self, T):
        return (self.F(T) @ self.x)[0]

    def innovation(self, z):
        return z - self.x[0], self.P[0, 0] + self.r

    def update(self, z):
        y, s = self.innovation(z)
        K = self.P[:, 0] / s
        self.x = self.x + K * y
        self.P = self.P - np.outer(K, self.P[0, :])

    def init(self, z, v=0.0, sv=200.0):
        self.x = np.array([z, v, 0.0])
        self.P = np.diag([self.r, sv ** 2, self.sa ** 2])



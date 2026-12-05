#!/usr/bin/env python3
"""Reproduces the tracker/README.md table: worst-case settled pointing error over three physical-servo variants
for the latency-lead design options.  Run from SOFTWARE/:  python -m simulation.robustness_sweep   (~3 min)
SIMULATED."""
import json

import config
from simulation import sim

SERVOS = {'nominal': dict(speed=200, lag=0.06, dead=0.03), 'slow': dict(speed=140, lag=0.10, dead=0.05),
          'fast': dict(speed=320, lag=0.03, dead=0.01)}
OPTIONS = {
    'sigma_a 400, full lead (first design)': {'tracker': {'sigma_a_deg_s2': 400, 'lead_fraction': 1.0}},
    'sigma_a 50, full lead': {'tracker': {'sigma_a_deg_s2': 50, 'lead_fraction': 1.0}},
    'sigma_a 50, half lead': {'tracker': {'sigma_a_deg_s2': 50, 'lead_fraction': 0.5}},
    'sigma_a 50, no lead (default)': {'tracker': {'sigma_a_deg_s2': 50, 'lead_fraction': 0.0}},
}


def main():
    sc = {s.name: s for s in sim.scenarios()}
    out = {}
    for name, ov in OPTIONS.items():
        worst = {}
        for sp in SERVOS.values():
            for scn in ('stationary', 'slow', 'fast'):
                m = sim.metrics(*sim.run(sc[scn], config.with_overrides(sim.sim_config(), ov), servo=sp))
                worst[scn] = max(worst.get(scn, 0.0), m['pointing_error_deg_settled']['rms'])
        out[name] = worst
        print(f'{name:40s}', '  '.join(f'{k} {v:5.2f}' for k, v in worst.items()), flush=True)
    return out


if __name__ == '__main__':
    print(json.dumps(main(), indent=1))

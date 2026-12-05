#!/usr/bin/env python3
"""Phase 6 §3: MEASURED values from the rig software's own recorded REAL_HARDWARE runs (read-only; no device is opened).
These are operator sessions (demo / bring-up), not the pre-registered HIL tests: every value is what demo_phone.py logged.
  python3 scripts/phase6/rig-measured.py <rig software dir> <out.json>   -> prints a markdown table
"""
import glob, json, os, sys

def q(m, k, f):
    v = (m.get(k) or {})
    return v.get(f) if isinstance(v, dict) else None

def main(sw, out):
    rows = []
    for f in sorted(glob.glob(os.path.join(sw, 'runs', 'phone-*', 'run.json'))):
        try:
            d = json.load(open(f))
        except (OSError, ValueError):
            continue
        if d.get('kind') != 'REAL_HARDWARE':
            continue
        m, st = d.get('metrics') or {}, (d.get('metrics') or {}).get('states') or {}
        n = sum(st.values()) or None
        rows.append({
            'run': os.path.basename(os.path.dirname(f)), 'started_utc': d.get('started_utc'), 'duration_s': d.get('duration_s'),
            'camera': (d.get('camera') or {}).get('source'), 'protocol': (d.get('actuator') or {}).get('protocol'),
            'frames': m.get('frames'), 'camera_fps': m.get('camera_fps'), 'backend_fps': m.get('backend_fps'),
            'dropped': m.get('dropped_frames'), 'camera_frames_total': m.get('camera_frames_total'),
            'capture_to_host_ms_median': q(m, 'capture_to_host_ms', 'median'), 'capture_to_host_ms_p95': q(m, 'capture_to_host_ms', 'p95'),
            'frame_age_ms_p50': q(m, 'frame_age_ms', 'p50'), 'frame_age_ms_p95': q(m, 'frame_age_ms', 'p95'),
            'detect_ms_p50': q(m, 'detect_ms', 'p50'), 'detect_ms_p95': q(m, 'detect_ms', 'p95'),
            'command_latency_ms_p50': q(m, 'command_latency_ms', 'p50'), 'command_latency_ms_p95': q(m, 'command_latency_ms', 'p95'),
            'serial_rtt_ms_p50': q(m, 'serial_rtt_ms', 'p50'), 'serial_rtt_ms_p95': q(m, 'serial_rtt_ms', 'p95'),
            'detection_rate_pct': m.get('detection_rate_pct'), 'states': st,
            'track_frac': (st.get('TRACK', 0) / n) if n else None, 'events': m.get('events'),
            'safe_stop': m.get('safe_stop'), 'failure_reason': d.get('failure_reason'),
        })
    json.dump({'source': os.path.abspath(sw), 'label': 'MEASURED (rig software logs; tracker-reported states, no ground truth)', 'runs': rows}, open(out, 'w'), indent=1)
    f = lambda v, d=1: '—' if v is None else (f'{v:.{d}f}' if isinstance(v, float) else str(v))
    print('| run | camera fps | backend fps | dropped / total | capture → host ms (median / p95) | detect ms (p50 / p95) | command latency ms (p50 / p95) | serial RTT ms (p50 / p95) | TRACK share | end |')
    print('|---|---|---|---|---|---|---|---|---|---|')
    for r in rows:
        end = 'SAFE_STOP: ' + (r['failure_reason'] or '') if r['safe_stop'] else (r['failure_reason'] or 'normal')
        print(f"| {r['run']} | {f(r['camera_fps'], 2)} | {f(r['backend_fps'])} | {f(r['dropped'])} / {f(r['camera_frames_total'])} | "
              f"{f(r['capture_to_host_ms_median'])} / {f(r['capture_to_host_ms_p95'])} | {f(r['detect_ms_p50'])} / {f(r['detect_ms_p95'])} | "
              f"{f(r['command_latency_ms_p50'])} / {f(r['command_latency_ms_p95'])} | {f(r['serial_rtt_ms_p50'])} / {f(r['serial_rtt_ms_p95'])} | "
              f"{f(None if r['track_frac'] is None else 100 * r['track_frac'], 0)}{'' if r['track_frac'] is None else ' %'} | {end[:90]} |")

if __name__ == '__main__':
    main(sys.argv[1], sys.argv[2])

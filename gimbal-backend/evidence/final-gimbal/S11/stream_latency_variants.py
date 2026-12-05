"""MEASURED: phone capture -> Mac decoded-frame latency (scrcpy camera, clock-synced) for stream settings variants."""
import json, sys, time
sys.path.insert(0, '.')
from camera.scrcpy import ScrcpyCameraSource
V = [('baseline 1280x720@30 8M', dict()), ('codec latency=1,priority=0', dict(codec_options='latency=1,priority=0')),
     ('4M bitrate', dict(bit_rate=4_000_000)), ('60 fps', dict(fps=60)), ('960x540@30', dict(width=960, height=540))]
out = []
for name, kw in V:
    args = dict(width=1280, height=720, fps=30); args.update(kw)
    try:
        src = ScrcpyCameraSource(**args)
        t_end = time.monotonic() + 12
        while time.monotonic() < t_end:
            src.read(timeout=1.0)
        i = src.info(); src.close()
        out.append({'variant': name, 'fps': i.get('measured_fps'), 'capture_to_host_ms': i.get('capture_to_host_ms'), 'dropped': i.get('dropped')})
    except Exception as e:
        out.append({'variant': name, 'error': f'{type(e).__name__}: {e}'[:300]})
    print(json.dumps(out[-1]), flush=True); time.sleep(2)
json.dump({'utc': time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime()), 'label': 'MEASURED (realme RMX5070 -> Mac, scrcpy camera)', 'variants': out},
          open('evidence/final-gimbal/S11/stream_latency_variants.json', 'w'), indent=1)

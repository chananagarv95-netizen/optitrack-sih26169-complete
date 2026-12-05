"""Run evidence: every live/recorded/simulated run writes one self-describing folder.

  run.json            run_id, kind (REAL_HARDWARE / PHONE_USB / MAC_WEBCAM / RECORDED / SIMULATION) with a plain-words
                      label, software identity (version, source hash, git commit, Darkhorse runtime hash, Codex core
                      hash), config hash + the config used, camera source, calibration profile + provenance, tracker
                      mode, search mode, seed (simulation only), actuator, metrics, failure reason, artifact list
  frames.csv          per FramePacket: frame_id, timestamps (capture / host receive / processed), frame age, drops
  tracker_inputs.jsonl  per frame: exactly what the tracker was given (t_exp, z, confidence, pose) and a digest of
                      what it decided -> replay_tracker.py re-runs the decisions and verifies them
  darkhorse.jsonl     per frame Darkhorse telemetry (NIS, covariance, ellipse, reason, search) in darkhorse mode
  serial_wire.log     every protocol frame to/from the (mock) ESP32 (serial_protocol/tap.py)
A REAL_HARDWARE run and a simulated run can never be confused: kind + label are written first and the tools refuse to
label a mock actuator as real.
"""
import csv
import hashlib
import json
import math
import time
from pathlib import Path

from software_version import version_info

KINDS = {
    'REAL_HARDWARE': 'REAL camera + REAL ESP32 servos (hardware run)',
    'PHONE_USB': 'REAL phone camera + MOCK ESP32 (Codex firmware core on this Mac; no motors)',
    'MAC_WEBCAM': 'Mac built-in webcam + MOCK ESP32 (no phone, no motors)',
    'RECORDED': 'Recorded video (fixed camera; commands advisory; no motors)',
    'SIMULATION': 'SIMULATED camera and servos (software only)',
}


def canonical(o):
    return json.dumps(o, sort_keys=True, separators=(',', ':'), default=str, allow_nan=True)


def config_hash(cfg):
    return hashlib.sha256(canonical(cfg).encode()).hexdigest()


def run_kind(source, actuator_real):
    """source: FramePacket.source. Only a real serial port + a real camera is REAL_HARDWARE."""
    if actuator_real:
        if source in ('PHONE_UVC', 'PHONE_SCRCPY', 'MAC_WEBCAM'):
            return 'REAL_HARDWARE'
        raise ValueError(f'REAL_HARDWARE needs a live camera, not {source}')
    return {'PHONE_UVC': 'PHONE_USB', 'PHONE_SCRCPY': 'PHONE_USB', 'MAC_WEBCAM': 'MAC_WEBCAM', 'FILE': 'RECORDED'}.get(source, 'SIMULATION')


def clean(o):
    """JSON-safe copy: non-finite floats -> None (JSON has no NaN)."""
    if isinstance(o, float):
        return o if math.isfinite(o) else None
    if isinstance(o, dict):
        return {k: clean(v) for k, v in o.items()}
    if isinstance(o, (list, tuple)):
        return [clean(v) for v in o]
    return o


def decision_digest_fields(trk):
    """What the tracker decided this frame (the replay compares exactly these)."""
    est = trk.estimate() if trk.has_track() else None
    t = trk.telemetry() if hasattr(trk, 'telemetry') else {}
    sp = trk.search_setpoint() if hasattr(trk, 'search_setpoint') else None
    r6 = lambda p: None if p is None else [round(float(p[0]), 6), round(float(p[1]), 6)]
    return {'state': trk.state, 'reason': t.get('reason'), 'decision': t.get('decision'), 'estimate': r6(est), 'setpoint': r6(sp)}


class RunRecorder:
    def __init__(self, out_dir, kind, cfg, *, camera, actuator, tracker_mode, search_mode, calibration_profile, seed=None, extra=None):
        if kind not in KINDS:
            raise ValueError(kind)
        self.dir = Path(out_dir)
        self.dir.mkdir(parents=True, exist_ok=True)
        self.t0 = time.time()
        chash = config_hash(cfg)
        self.run_id = hashlib.sha256(f'{time.time_ns()}|{kind}|{chash}|{camera.get("camera_id")}'.encode()).hexdigest()[:16]
        self.record = {'run_id': self.run_id, 'kind': kind, 'label': KINDS[kind],
                       'started_utc': time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime(self.t0)),
                       'software': version_info(), 'config_sha256': chash, 'camera': camera, 'actuator': actuator,
                       'tracker_mode': tracker_mode, 'search_mode': search_mode, 'calibration_profile': calibration_profile,
                       'seed': seed, **(extra or {})}
        (self.dir / 'config_used.json').write_text(json.dumps(cfg, indent=1, default=str))
        self._write_run_json()
        self.frames = open(self.dir / 'frames.csv', 'w', newline='')
        self.fw = csv.writer(self.frames)
        self.fw.writerow(['frame_id', 'source', 'timestamp', 'capture_timestamp', 'host_receive_timestamp', 'processed_at',
                          'frame_age_ms', 'dropped_total', 'width', 'height'])
        self.inputs = open(self.dir / 'tracker_inputs.jsonl', 'w')
        self.dh = open(self.dir / 'darkhorse.jsonl', 'w') if tracker_mode == 'darkhorse' else None
        self.h = hashlib.sha256()
        self.n = 0

    def _write_run_json(self):
        (self.dir / 'run.json').write_text(json.dumps(clean(self.record), indent=1, default=str))

    def set(self, **kw):
        self.record.update(kw)
        self._write_run_json()

    def frame(self, pkt, processed_at, dropped, pipe):
        cap = pkt.capture_timestamp
        self.fw.writerow([pkt.frame_id, pkt.source, f'{pkt.timestamp:.6f}', '' if cap is None else f'{cap:.6f}',
                          f'{pkt.host_receive_timestamp:.6f}', f'{processed_at:.6f}',
                          f'{(processed_at - (cap if cap is not None else pkt.host_receive_timestamp)) * 1000:.3f}', dropped, pkt.width, pkt.height])
        t_exp, z, conf, pose = pipe.last_tracker_input
        d = decision_digest_fields(pipe.trk)
        line = {'frame_id': pkt.frame_id, 't_exp': t_exp, 'z': None if z is None else [float(z[0]), float(z[1])], 'conf': float(conf),
                'pose': [float(pose[0]), float(pose[1])], 'out': d}
        self.inputs.write(json.dumps(line) + '\n')
        self.h.update(canonical(d).encode())
        if self.dh is not None:
            self.dh.write(json.dumps(clean({'frame_id': pkt.frame_id, **pipe.trk.telemetry()}), default=str) + '\n')
        self.n += 1

    def event(self, name, t):
        """Operator actions that change the tracker (RESET) are replayed at the same point."""
        self.inputs.write(json.dumps({'event': name, 't': float(t)}) + '\n')

    def finish(self, metrics, failure_reason, artifacts):
        for f in (self.frames, self.inputs, self.dh):
            if f:
                f.close()
        self.set(finished_utc=time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime()), duration_s=time.time() - self.t0,
                 frames=self.n, decisions_sha256=self.h.hexdigest(), metrics=metrics, failure_reason=failure_reason or None,
                 artifacts=sorted(set(artifacts) | {'run.json', 'config_used.json', 'frames.csv', 'tracker_inputs.jsonl'} |
                                  ({'darkhorse.jsonl'} if self.dh else set())),
                 replay=f'python replay_tracker.py {self.dir}')

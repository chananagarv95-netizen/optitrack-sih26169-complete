# Claude tracker → Codex firmware handoff

A concurrent `SOFTWARE/` package was found during implementation. Its `serial_protocol/protocol.py` uses `$seq,P,pan_us,tilt_us*CRC8`, while this firmware uses `@1,sid,seq,MOVE,pan_cd,tilt_cd*CRC16`. **Do not connect the unmodified legacy SerialLink to this firmware.** Both source trees are preserved; no Claude files were modified.

Use `sih_control.claude_adapter.ClaudeTrackerLink` to bridge the existing Python **method interface**, not the wire formats. It implements `position`, `configure_axis`, `enable`, `disable`, `stop`, `home`, `estop`, `reset_estop`, `status`, `save`, `version`, `close`, plus `last_rtt`, `failures`, `max_failures`. It raises Claude's existing `serial_protocol.link.LinkError`, so the existing pipeline catches errors. It converts requested pulse values to calibrated logical centidegrees and sends only the Codex protocol.

The adapter requires the host's neutral/slope/sign to match the firmware. It rejects silent expansion of device limits/rate. The current Claude defaults (11.1 μs/degree, larger limits, 2200 μs/s, 30 Hz) differ from this firmware's commissioning defaults (10 μs/degree, ±10°, 100 μs/s nominal, 500 ms lease). `claude_commissioning.json` is a separate full configuration snapshot with matching conservative **software** assumptions; no physical calibration is claimed. After real calibration, update both the host profile and explicitly calibrated firmware consistently.

From the project root, Python paths are:

```sh
export PYTHONPATH="$PWD/SOFTWARE:$PWD/SOFTWARE-CODEX/ESP32-Control/python"
```

Construct the existing pipeline with this link:

```python
import json
from pathlib import Path
from sih_control.claude_adapter import ClaudeTrackerLink
from pipeline import TrackingPipeline

cfg = json.loads(Path('SOFTWARE-CODEX/ESP32-Control/integration/claude_commissioning.json').read_text())
link = ClaudeTrackerLink('mock', cfg['servo'])  # Actual USB port only after hardware bench checks.
pipeline = TrackingPipeline(cfg, link, (1280, 720))
pipeline.start()  # Explicit start disables/configures conservatively, then enables.
# Feed frames using the existing pipeline API. On actual target loss: link.stop().
# A later position() cannot auto-rearm; explicit pipeline.start() is required.
# Before shutdown that disables PWM, support the physical payload.
```

This adapter does not change Claude's vision/loss-state policy. In the inspected pipeline, `_fault`/`shutdown` can call DISABLE, which removes PWM; support the load and confirm that policy before a physical run. The pipeline also sends held targets during some tracking-loss states; Claude must intentionally issue STOP when loss policy requires canceling pending movement. No background PING is added here. End-to-end real-camera tracking remains unverified.

`status()` adds `control_state` and `feedback:false`; pulse values remain commanded output. No fabricated encoder values or firmware packet counters are supplied. `version()` returns the detailed Codex JSON status rather than a fake legacy protocol frame. Callers that inspect legacy reply internals must adapt explicitly. The core pipeline methods inspected do not require legacy reply frames.

Validation: adapter tests execute the existing `ServoMap` and the pipeline's disable/configure/enable/position sequence against the shared C++ mock, check out-of-limit rejection, error typing, and no automatic rearm after STOP. This validates the interface, not the entire CV pipeline or physical tracking.

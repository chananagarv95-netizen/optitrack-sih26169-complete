# Simulation / mock mode

**Release note:** `python simulate.py` now runs the **12 qualification scenarios** (`simulation.qualification_scenarios()`) through the **Codex firmware core** (simulated ESP32) with a servo model including **backlash and deadband**. All parameters are in `config/default.json` → `simulation`; runs are deterministic (`--repeat 2` checks it). Results: [../SOFTWARE_ONLY_QUALIFICATION_REPORT.md](../SOFTWARE_ONLY_QUALIFICATION_REPORT.md). The original 6 scenarios below remain as `--suite legacy`.


`python simulate.py [--scenario NAME] [--video NAME]` runs the **production** detector, tracker, controller, pipeline, protocol encoder/parser and firmware emulator in closed loop against:

- **a synthetic camera:**
  - pinhole, 640×360, 70° horizontal FOV;
  - background texture and sensor noise;
  - the laser drawn as a clipped white core plus green halo, integrated over a 4 ms exposure (motion streak);
  - 60 ± 10 ms transport latency;
- **a physical servo model:**
  - 200°/s, 60 ms lag, 30 ms dead time;
  - deliberately different from the tracker's pose model (250°/s, 40 ms, 20 ms);
  - `run(..., servo=dict(speed=, lag=, dead=))` changes it;
- **scenarios:**

| Scenario | Target | Stress |
|---|---|---|
| `stationary` | fixed, 8.9° off-axis at start | acquisition, settling |
| `slow` | ±20° / ±8° sinusoids, ≤ 13°/s | smooth tracking |
| `fast` | ±25° at 0.5 Hz, ≤ 78°/s | latency lag, lock retention |
| `occlusion` | 0.3 s and 0.6 s gaps | PREDICT → LOST → REACQUIRE |
| `false_candidates` | white lamp, green object, random glints, two brief decoy lasers far away | false-candidate rejection, gating |
| `loss_recovery` | gone for 5 s, reappears elsewhere | LOST → SEARCH → ACQUIRE → TRACK |

Metrics (SIMULATED; the simulator knows the truth):
- detection rate (within 10 px of the true pixel);
- false detections;
- tracking continuity (locked / visible frames);
- false-lock frames (estimate > 3° from truth while locked);
- pointing error = angle between the true camera axis and the target, all locked frames and **settled** (excluding 1 s after each acquisition);
- centroid error;
- (re)acquisition times;
- state transitions.

Limits: the synthetic spot is cleaner than real footage, and the latency and servo values are ASSUMED. Latency fields in the CSV read 0 ms here, because simulated time does not advance during processing; real latencies come only from `demo.py` runs.

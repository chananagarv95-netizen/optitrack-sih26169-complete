/**
 * Evaluator glossary: one source for every "?" help tip and the /guide glossary.
 * Each entry: `short` = one or two sentences shown in the tip; `more` = optional extra line.
 * Keep definitions factual and tied to what OptiTrack implements.
 */
export type GlossaryEntry = { term: string; short: string; more?: string };

export const GLOSSARY: Record<string, GlossaryEntry> = {
  NIS: {
    term: 'NIS (Normalized Innovation Squared)',
    short: 'A statistical consistency check between a new measurement and the filter’s prediction. A candidate whose NIS exceeds the chi-square gate is not accepted as the target.',
  },
  UNCERTAINTY: {
    term: 'Uncertainty ellipse',
    short: 'The estimated position uncertainty (99 % region from the filter covariance). A larger ellipse means the tracker is less sure where the target is.',
  },
  FEASIBILITY: {
    term: 'PS feasibility',
    short: 'Whether a problem-statement requirement is reachable under the currently declared assumptions (camera, servo speed, latency). INFEASIBLE UNDER ASSUMPTIONS is an analytical result, not a failed test.',
  },
  SEARCH: {
    term: 'Search',
    short: 'The system is deliberately scanning to find or re-find the target. Spiral is the default; other planners are experimental and not promoted.',
  },
  LOCK: {
    term: 'Lock (TRACK)',
    short: 'The estimate has stayed within the lock threshold of the pointing for the required dwell time. Lock is decided on the filtered estimate, not on a single bright pixel.',
  },
  CGT: {
    term: 'Adaptive Tracker',
    short: 'The adaptive tracking mode: physical plausibility gate, NIS gate, adaptive measurement noise and bounded process noise, with a time-based estimate lock and posterior retention during short losses.',
  },
  KALMAN: {
    term: 'Kalman filter',
    short: 'A recursive estimator that predicts the target’s position and velocity and corrects the prediction with each accepted measurement, weighting both by their uncertainty.',
  },
  COVARIANCE: {
    term: 'Covariance',
    short: 'The filter’s own estimate of how uncertain its state is. It grows while the target is not seen and shrinks when measurements are accepted.',
  },
  REACQUISITION: {
    term: 'Reacquisition',
    short: 'Finding the target again after a loss, starting from where the retained estimate says it most likely is (warm) or from a wider search (cold).',
  },
  POSTERIOR: {
    term: 'Posterior retention',
    short: 'During a short loss the tracker keeps its last estimate and uncertainty instead of forgetting the target, so a return can be accepted quickly and plausibly.',
  },
  WARM_SEARCH: { term: 'Warm search', short: 'A local search around the retained estimate right after a loss.' },
  COLD_SEARCH: { term: 'Cold search', short: 'A search of the whole allowed region when there is no usable prior (start-up, or a long loss).' },
  ENVELOPE: {
    term: 'Feasibility envelope',
    short: 'Analytical checks of each PS requirement against the declared physical assumptions, reported as FEASIBLE, INFEASIBLE UNDER ASSUMPTIONS or UNKNOWN.',
  },
  TRACKER_STATE: {
    term: 'Tracker state',
    short: 'SEARCH (no target) → ACQUIRE (candidate) → TRACK (locked) → DEGRADED (short loss, estimate retained) → LOST / REACQUIRE; SAFE_STOP latches on a fault.',
  },
  LATENCY: {
    term: 'Camera latency',
    short: 'Time from the camera capturing a frame to the tracker processing it. Measured per frame; the phone over USB is about 115 ms.',
  },
  COARSE_POINTING: {
    term: 'Coarse pointing / coarse alignment',
    short: 'Steering the optical terminal so the remote beacon is inside the field of view and centred well enough for the fine-pointing stage to take over.',
  },
  PREVIEW: { term: 'PREVIEW', short: 'Camera and tracker run, but no motion is commanded. Every hardware session starts here.' },
  ARMED: { term: 'ARMED', short: 'The ESP32 has accepted motion commands. It happens only when you press TRACK and the link is healthy.' },
  HOLD: { term: 'HOLD', short: 'Servos keep their position with power on. A lost target or a dropout holds; it never cuts servo power.' },
  SAFE_STOP: { term: 'SAFE_STOP', short: 'A latched safe state after a fault (serial failure, runtime failure, E-STOP). Servos hold; a restart is required after inspection.' },
  FPS: { term: 'FPS', short: 'Frames processed per second by the tracker (not the video’s nominal rate).' },
  ERROR: { term: 'Tracking error', short: 'Distance between the detected target and the aim point (image centre), in pixels or degrees.' },
  INNOVATION: {
    term: 'Innovation',
    short: 'The distance this frame between the measured beacon and where the filter predicted it (|z \u2212 \u1e91|). The Benchmark ring shows it; it is a per-frame measurement residual, not the covariance ellipse.',
  },
  COVERAGE: { term: 'Search coverage', short: 'The fraction of the search region the planned path has covered so far.' },
  DESIGNATION: { term: 'Designated target', short: 'With several identical beacons on the screen, the operator marks the one to track with a cue (a screen point and an uncertainty radius). The first lock must be the beacon nearest the cue; Switch target cues another beacon, and the tracker releases its lock and acquires the new one.' },
  ACQUIRE: { term: 'ACQUIRE', short: 'A first plausible candidate has been accepted and the tracker is closing on it; lock follows after the dwell time.' },
  DEGRADED: {
    term: 'DEGRADED',
    short: 'The detection was lost a moment ago. The tracker coasts on its prediction with the retained estimate and a growing uncertainty.',
    more: 'On the real rig the coast limit is 2.6 s; after that the state becomes LOST.',
  },
  LOST: { term: 'LOST', short: 'The coast limit passed without a plausible detection. The gimbal searches (spiral/hybrid) or holds (search mode hold).' },
  REACQUIRE: { term: 'REACQUIRE', short: 'A plausible candidate appeared after a loss and is being confirmed before the tracker returns to TRACK.' },
  DETECTION: {
    term: 'Detection',
    short: 'The detector finds bright, beacon-coloured blobs in each frame and reports their centroid and a confidence. A detection is only a candidate until the tracker accepts it.',
  },
  PHYSICAL_GATE: {
    term: 'Physical plausibility gate',
    short: 'Rejects a candidate that would need the target to move faster than the declared maximum target rate since the last frame, before the NIS test runs.',
  },
  E_STOP: { term: 'E-STOP', short: 'Emergency stop: latches immediately, refuses to arm, and needs an explicit clear after inspection (on the cardboard board: re-open the port or send CLEAR).' },
  CALIBRATION: {
    term: 'Calibration profile',
    short: 'Measured gain, backlash and camera scale (px per real degree) for one rig. Without one, px/deg is a DEFAULT assumption.',
    more: 'Cardboard rig, measured: tilt gain 0.876, backlash 2.1 servo °, 18.95 px/° at 1280×720.',
  },
  BENCHMARK: {
    term: 'Benchmark Performance-2 (video input)',
    short: 'The provided ~30 FPS MP4 is the camera: frames go straight to detection and coarse-pointing estimation, and the PTZ/gimbal is bypassed.',
  },
  EVIDENCE: {
    term: 'Evidence',
    short: 'The files a run leaves behind so a result can be checked later: run.json (config hash, commit, labels), per-frame logs, tracker inputs and the annotated video.',
  },
  REPLAY: {
    term: 'Replay',
    short: 'Re-running the tracker on the recorded per-frame inputs and comparing every decision. IDENTICAL means the logged decisions are reproducible.',
  },
  RUN_MODE: {
    term: 'Run mode',
    short: 'Where frames come from and where commands go: SIMULATION, RECORDED, PHONE_USB (real phone, mock ESP32), MAC_WEBCAM or REAL_HARDWARE (servos move).',
  },
  MOCK_ESP32: { term: 'Mock ESP32', short: 'The firmware core running on the Mac instead of a board. It answers like the ESP32 but nothing moves.' },
};

export function glossary(key: string): GlossaryEntry | undefined {
  return GLOSSARY[key.toUpperCase()];
}

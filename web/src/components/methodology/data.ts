/**
 * Methodology page content (route /research). One source for the page and for
 * docs/METHODOLOGY.md (its claim-audit table is generated from `claims` below).
 *
 * Every quantitative statement lives in a Claim with a label and the preserved source it
 * comes from. Source roots:
 *   web:      optitrack-web
 *   hw:       OPTITRACK-REAL-CAMERA-IMPL/software
 *   research: research notes 2026-09-29
 * SOURCE-REPORTED = the value is read from the named source (PS text, code constant or a
 * report) and is not re-derived here. Plain data, no JSX: node can strip the types.
 */

export type Label = 'MEASURED' | 'CALCULATED' | 'SIMULATED' | 'SOURCE-REPORTED' | 'UNKNOWN';
export type Claim = { t: string; l: Label; src: string };
export type Method = {
  id: string;
  title: string;
  tips?: string[];
  status?: string[];
  body: string[];
  impl: string[];
  claims: Claim[];
};

const PS = 'web:docs/audit/ps26169-20260924T192532Z-f310d486/official.txt';
const T1 = 'Implementation report';
const SP = 'Search planner report';
const CFG = 'web:src/sim/config.ts';
const WS = 'hw:docs/WORK_SUMMARY_2026-09-30.md';
const MODES = 'Runtime modes note';
const CAL = 'hw:docs/real-camera-test/calibration/profile_cardboard.json + verify_profile.txt';
const RIG = 'hw:docs/CARDBOARD_RIG_TEST.md';

/* ------------------------------------------------------------------ problem */

export const PS_REQUIREMENTS: Claim[] = [
  { t: 'Scene (screen) at least 2000 x 2000 px; camera 640 x 480 px; FOV default 4 deg x 3 deg; camera update >= 30 Hz; camera starts at the screen centre', l: 'SOURCE-REPORTED', src: PS },
  { t: 'Max pan and tilt speed 5-10 deg/s (default 5 deg/s); control update >= 20 Hz', l: 'SOURCE-REPORTED', src: PS },
  { t: 'Acquisition <= 2 s; tracking error <= 10 px; target loss < 5 %; re-acquisition <= 1 s; processing >= 20 FPS', l: 'SOURCE-REPORTED', src: PS },
  { t: 'Disturbances: salt & pepper (~10 % of image), Gaussian, Poisson noise; noise sd up to 20 px; camera jitter up to +-20 px/frame; haze/fog/rain/low light; platform motion up to +-20 px/frame', l: 'SOURCE-REPORTED', src: PS },
  { t: 'Evaluation: Functional verification 20 %, Benchmark Performance-1 (given scenarios, centroiding-error log, automatic performance logs) 30 %, Benchmark Performance-2 (.mp4 files at 30 fps; the software must bypass its PTZ camera and take the video as input) 30 %, Technical evaluation 20 %', l: 'SOURCE-REPORTED', src: PS },
];

/* ----------------------------------------------------------- why darkhorse */

export const BASELINE_CHAIN = ['Detect', 'Kalman filter (per-axis NIS gate)', 'Frame-count lock', 'Control'];
export const DARKHORSE_CHAIN: { step: string; where: string }[] = [
  { step: 'Detect', where: 'src/sim/detector.ts' },
  { step: 'Physical plausibility', where: 'estimator.ts: REJECT_IMPLAUSIBLE' },
  { step: 'Statistical consistency', where: 'joint pre-decision NIS' },
  { step: 'Adaptive uncertainty', where: 'R-hat (whiteness-gated), bounded Q' },
  { step: 'Estimate-based lock', where: 'stateMachine.ts: |e|+k*sigma, seconds' },
  { step: 'Posterior retention', where: 'DEGRADED hold to the coast limit' },
  { step: 'Reacquisition', where: 'searchSupervisor.ts: warm / cold' },
  { step: 'Feasibility envelope', where: 'src/sim/envelope.ts' },
  { step: 'Evidence / replay', where: 'backend campaign module, replay scripts' },
];
export const WHY_CLAIMS: Claim[] = [
  { t: 'Baseline policy preserved: web engine bit-identical on 5 golden configurations; Python backend baseline bit-identical on 12/12 closed-loop scenarios', l: 'MEASURED', src: `${T1} §12; ${WS}` },
];

/* ------------------------------------------------------------- method A-V */

export const METHODS: Method[] = [
  {
    id: 'A', title: 'Problem formulation', tips: ['COARSE_POINTING'],
    body: [
      'The tracker estimates the beacon bearing (az, el) from pixels only. The measurement is the encoder pose plus the detected pixel offset converted to an angle; the error the controller removes is estimate minus boresight.',
      'Truth stays outside the loop: the detector receives the rendered frame and the gate, never the target position (TRUTH BOUNDARY in engine.ts and detector.ts). Scorer truth is read only by the evaluator.',
      'The PS thresholds are the pre-registered success rules of every campaign, scored by the evaluator from raw logs; a run that never acquires fails PS-16, PS-17 and PS-18.',
    ],
    impl: ['src/sim/engine.ts', 'src/sim/detector.ts', 'backend campaign module (success rules)'],
    claims: [
      { t: 'Success rules: PS-16 first TRACKING <= 2 s; PS-17 max truth error while TRACKING <= 10 px; PS-18 non-TRACKING time after acquisition < 5 %; PS-19 every loss-to-relock <= 1 s (N/A without a loss); PS-20 core processing >= 20 FPS', l: 'SOURCE-REPORTED', src: `${T1} §3-10` },
      { t: 'PS profile focal length 320 / tan(2 deg) = 9163.6 px; 1 px = 0.006253 deg; 10 px = 0.0625 deg', l: 'CALCULATED', src: `${T1} §6; runtime bridge` },
    ],
  },
  {
    id: 'B', title: 'Optical detection',
    body: [
      'Classical and deterministic: sigma-clipped background statistics, threshold at background mean + k * sd, 8-connected components with an explicit stack, candidate rejection by area, aspect ratio and a PSF-consistency radius, then a background-subtracted intensity-weighted sub-pixel centroid.',
      'Once a track exists only a window around the prediction is segmented. Step-1 hardening added a smear-aware geometry test (a square target smeared by the slewing camera was otherwise never detected) and an ROI median filter for impulse noise.',
      'On the hardware backend the detector is a colour (red/green) laser-spot detector over the phone frames (demo_phone.py --colour).',
    ],
    impl: ['src/sim/detector.ts', 'src/sim/imageSynth.ts (preprocess median3_roi)', 'hw: vision/detector.py'],
    claims: [
      { t: 'Threshold k = 5 sd; one 3 sd clipping pass; blob area 3-900 px; PSF RMS radius 0.5-4.6 px', l: 'SOURCE-REPORTED', src: CFG },
      { t: 'Strict (pre-hardening) detector never detected the moving square (0 % on every row); hardening: loss < 5 % +63 points [48, 78] over 40 pairs', l: 'SIMULATED', src: `${T1} §8` },
      { t: 'Salt & pepper 10 %: raw frames 0 % pass on the error and loss rows; ROI median 65 % at ~34 FPS core vs full-frame median 65 % at ~17 FPS (7 parallel campaign workers)', l: 'SIMULATED', src: `${T1} §8` },
    ],
  },
  {
    id: 'C', title: 'Physical plausibility gate', tips: ['CGT'],
    body: [
      'Gate 1 asks whether the candidate could physically be the beacon: its innovation must not exceed the declared maximum target rate times the time since the last accepted update, plus the declared jitter bound and a margin. A candidate beyond it is REJECT_IMPLAUSIBLE (not the beacon), independent of the statistics.',
      'The jitter bound is an operator-declared operating limit, never the injected truth.',
    ],
    impl: ['src/sim/estimator.ts', 'src/sim/config.ts (tracker.maxTargetRateDegS, jitterBoundPx, gateMarginPx)'],
    claims: [
      { t: 'Bound = 12 deg/s x dt + (20 px + 6 px) x IFOV per axis (12 deg/s is above the fastest PS scene motion, ~1.1 deg/s)', l: 'SOURCE-REPORTED', src: CFG },
      { t: 'Glint distractor unit check: 0 false locks', l: 'SIMULATED', src: `${T1} §3` },
    ],
  },
  {
    id: 'D', title: 'NIS gate (statistical adequacy)', tips: ['NIS'],
    body: [
      'Gate 2 computes the joint 2-DOF normalised innovation squared nu^T S^-1 nu before any accept/reject decision, so the logged statistic is not contracted by the gate itself. Both axes are accepted or rejected together.',
      'A physically plausible candidate above the chi-square threshold is treated as a manoeuvre (ACCEPT_MANEUVER: covariance opened, Q raised within bounds), not rejected. The baseline policy keeps its per-axis gate.',
    ],
    impl: ['src/sim/estimator.ts', 'src/sim/reasons.ts (MEASUREMENT_DECISIONS)'],
    claims: [
      { t: 'Accept threshold chi2(2 dof, 0.999) = 13.8155', l: 'CALCULATED', src: CFG },
      { t: 'Baseline per-axis NIS gate 25', l: 'SOURCE-REPORTED', src: CFG },
      { t: 'Unit check: logged pre-decision NIS equals nu^T S^-1 nu', l: 'MEASURED', src: `${T1} §3 (tracker check script)` },
    ],
  },
  {
    id: 'E', title: 'Adaptive measurement noise (R-hat)', tips: ['CGT'],
    body: [
      'R from detection SNR alone ignores camera jitter, so true detections were rejected by the gate. The Adaptive Tracker estimates R by windowed covariance matching over the physically plausible innovations, and lets it grow only while the innovations stay white (lag-1 autocorrelation below a bound): white scatter is noise, correlated lag is a manoeuvre and is handled by Q instead.',
    ],
    impl: ['src/sim/estimator.ts', 'src/sim/config.ts (tracker.window, whitenessMax, rMaxSigmaPx)'],
    claims: [
      { t: 'Window 60 frames (2 s at 30 Hz); whiteness bound rho <= 0.4; R-hat capped at 16 px', l: 'SOURCE-REPORTED', src: CFG },
      { t: 'R-hat converges on +-10 px jitter: 5.6 px vs the uniform sd 5.77 px', l: 'SIMULATED', src: `${T1} §3` },
      { t: 'Jitter stratum: accepted true detections 100 % (adaptive) vs 28-61 % (baseline) at +-5..+-20 px', l: 'SIMULATED', src: `${T1} §3` },
    ],
  },
  {
    id: 'F', title: 'Bounded process noise (Q)',
    body: [
      'Process-noise scaling rises by a fixed step per flagged manoeuvre or over-confident frame and decays back otherwise, inside fixed bounds. Shrinking Q below its nominal value was tested and rejected on dev seeds.',
    ],
    impl: ['src/sim/estimator.ts', 'src/sim/config.ts (tracker.qScaleMin/Max/Step/Decay)'],
    claims: [
      { t: 'Q scale bounded to [1, 16]; step x2 per manoeuvre; decay factor 0.92 back towards 1', l: 'SOURCE-REPORTED', src: CFG },
      { t: 'Lagged sway (rho 0.99): R-hat stays ~0 and Q rises, bounded at 16x', l: 'SIMULATED', src: `${T1} §3` },
      { t: 'Q floors 1/64..1/4 (rejected): 8 false locks under platform motion and nominal <= 10 px passes 53 % -> 47 %', l: 'SIMULATED', src: CFG },
    ],
  },
  {
    id: 'G', title: 'Kalman estimation', tips: ['KALMAN'],
    body: [
      'A constant-velocity Kalman filter per axis estimates the absolute bearing and rate [theta, theta-dot], not the tracking error, because the target motion is close to constant-velocity while the error is not (the gimbal slews underneath it). With no accepted measurement the filter predicts only.',
      'The Python hardware baseline uses its own Singer-model Kalman filter; in adaptive mode the TypeScript Adaptive Tracker estimator runs unchanged through a sidecar.',
    ],
    impl: ['src/sim/estimator.ts', 'hw: tracker/state_machine.py (baseline), tracker sidecar (Python) (sidecar)'],
    claims: [
      { t: 'Process noise q = 2.4 deg^2/s^3', l: 'SOURCE-REPORTED', src: CFG },
    ],
  },
  {
    id: 'H', title: 'Covariance, uncertainty ellipse and consistency monitor', tips: ['COVARIANCE', 'UNCERTAINTY'],
    body: [
      'The 99 % ellipse of the position covariance is drawn on the dashboard (Adaptive A/B, Evidence) and on the gimbal console. A consistency monitor compares the window mean of the joint NIS with its 95 % band and reports CONSISTENT, OVERCONFIDENT or UNDERCONFIDENT. Consecutive frames are correlated, so the band is a health indicator, not a hypothesis test.',
    ],
    impl: ['src/sim/estimator.ts', 'A/B workspace', 'src/components/mission/GimbalBridgeWorkspace.tsx'],
    claims: [
      { t: 'Ellipse chi2(2 dof, 0.99) = 9.2103; monitor band [1.5262, 2.5369] = chi2(120) 2.5 % / 97.5 % over 60', l: 'CALCULATED', src: CFG },
      { t: 'Monitor: 81 % CONSISTENT windows on model-matched synthetic truth', l: 'SIMULATED', src: `${T1} §3` },
      { t: 'Ellipse coverage calibration (observed frequency inside the 50/90/99 % ellipses)', l: 'UNKNOWN', src: 'Evidence plan (planned)' },
    ],
  },
  {
    id: 'I', title: 'Estimate-based lock', tips: ['LOCK'],
    body: [
      'Lock is declared on the filtered estimate, not on one bright pixel: |e-hat| + k * sigma must be below the lock-enter threshold, with hysteresis to a wider lock-exit threshold and an over-confidence guard. Wrong-target locks (detections on something else) are counted separately from pointing locks (right beacon, line of sight beyond lock-exit).',
    ],
    impl: ['src/sim/stateMachine.ts', 'src/sim/config.ts (TRACK.lockEnter/lockExit, tracker.lockSigmaK)'],
    claims: [
      { t: 'Lock enter 0.11 deg (17.6 px on the PS camera), lock exit 0.30 deg, k = 1', l: 'SOURCE-REPORTED', src: `${CFG}; runtime bridge` },
      { t: 'Wrong-target locks: 0 in 3,380 confirmation runs, every stratum and arm', l: 'SIMULATED', src: `${T1} §4` },
    ],
  },
  {
    id: 'J', title: 'Time-based dwell and retention', tips: ['TRACKER_STATE'],
    body: [
      'Dwell and miss tolerance are in seconds, so lock behaviour does not change with frame rate. Every transition carries a reason code from one shared vocabulary (state machine, telemetry, reports, UI, replay).',
    ],
    impl: ['src/sim/stateMachine.ts', 'src/sim/reasons.ts (TRANSITION_REASONS)'],
    claims: [
      { t: 'Dwell: acquire 0.100 s, lock 0.267 s, unlock 0.400 s, reacquire 0.067 s; miss tolerance 2 frames at 30 Hz (0.067 s)', l: 'SOURCE-REPORTED', src: CFG },
      { t: 'Lock time identical at 30 Hz and 60 Hz: 0.367 s vs 0.367 s', l: 'SIMULATED', src: `${T1} §4` },
    ],
  },
  {
    id: 'K', title: 'Posterior retention during short losses', tips: ['POSTERIOR'],
    body: [
      'On a dropout the estimator is not reset: DEGRADED coasts on the prediction to the coast limit and keeps the covariance, so a returning beacon is accepted against the retained posterior. An early warm search was tested and rejected because it moved the camera off a still-good prediction.',
    ],
    impl: ['src/sim/stateMachine.ts', 'src/sim/searchSupervisor.ts', 'src/sim/config.ts (TRACK.maxCoast, tracker.warmTriggerPInFov)'],
    claims: [
      { t: 'Coast limit 2.6 s; warm trigger P(in FOV) = 0 (hold to the coast limit)', l: 'SOURCE-REPORTED', src: CFG },
      { t: '2 s outage: median relock 0.03 s after the beacon returns (adaptive) vs 0.57 s (baseline)', l: 'SIMULATED', src: `${T1} §5` },
      { t: 'Reacq <= 1 s pass +17 points [12, 22] (197 pairs); partly definitional: the 2-frame miss tolerance starts the loss clock later', l: 'SIMULATED', src: `${T1} §5` },
    ],
  },
  {
    id: 'L', title: 'Warm and cold reacquisition', tips: ['REACQUISITION', 'WARM_SEARCH', 'COLD_SEARCH'],
    body: [
      'After the coast limit the supervisor searches warm around the retained posterior if its 99 % ellipse fits the screen, otherwise cold. Warm search ends after a bounded number of passes, a timeout or an invalid posterior, then falls back to cold (WARM_EXPIRED).',
      'On the PS profile the process noise alone makes the posterior outgrow the screen by the coast limit, so long losses go cold: the measured benefit of this stage is the hold, not the search.',
    ],
    impl: ['src/sim/searchSupervisor.ts', 'src/sim/controller.ts (CoverageSearch, SpiralSearch)'],
    claims: [
      { t: 'After a 2.6 s coast sigma = sqrt(q t^3 / 3) = 3.75 deg; 99 % semi-axis 11.4 deg > screen half-diagonal 8.77 deg', l: 'CALCULATED', src: `${SP} §1` },
      { t: 'Covariance-bounded vs predicted-centre warm search identical on all 480 occlusion runs; simpler predicted-centre is the default (stop rule)', l: 'SIMULATED', src: `${T1} §5` },
    ],
  },
  {
    id: 'M', title: 'Search planner', tips: ['SEARCH', 'COVERAGE'], status: ['SPIRAL = DEFAULT', 'HYBRID / LAWNMOWER / AUTO = EXPERIMENTAL, NOT PROMOTED'],
    body: [
      'The default cold search is the existing expanding spiral. The search study added an FOV-aware planner (boustrophedon lawnmower lanes, concentric rings, mass-rate greedy) and a hybrid: lawnmower at cold start, the existing spiral around the loss point for one spiral cycle after a loss.',
      'The hybrid improved cold acquisition on fresh seeds but is NOT PROMOTED: the pre-registered promotion rule requires zero feasibility contradictions and the confirmation produced one (a late lock scored over 2 TRACKING frames where the envelope assumed the whole run; an envelope assumption gap, left open). Pointing locks were also higher, most of them in pairs where the spiral never acquired.',
      'The hardware runtime exposes spiral (default), hybrid, lawnmower, auto (hybrid when the boresight range exceeds one lane pitch on some axis, else spiral; the resolved mode is recorded) and hold (no search motion).',
    ],
    impl: ['src/sim/searchPlanner.ts', 'src/sim/searchSupervisor.ts', 'runtime bridge (SEARCH_MODES)', 'hw: demo_phone.py --search'],
    claims: [
      { t: 'Planner lanes at 0.8 x FOV pitch (20 % overlap), flown at 0.9 x slew limit; hybrid local phase 6.95 s (one spiral cycle)', l: 'SOURCE-REPORTED', src: `${SP} §2; runtime bridge` },
      { t: 'Existing spiral covers at most 48 % of the screen in 15 s; 58 % of its search frames request more than the 5 deg/s slew', l: 'SIMULATED', src: `${SP} §1` },
      { t: 'Hybrid vs spiral (confirmation, 3,960 runs, fresh seeds): restricted-mean acquisition -3.33 s [-3.66, -2.99]; acquired within the run 99.2 % vs 66.4 %; PS-16 16.4 % vs 2.5 %; recovery after return -0.006 s [-0.029, +0.016] (unchanged)', l: 'SIMULATED', src: SP },
      { t: 'Lawnmower alone (dev-v1): recovery after the target reappears 1.6-1.8 s slower', l: 'SIMULATED', src: CFG },
      { t: 'Feasibility contradictions: 1 (confirmation run 824db370cc7d7af27ba7: lock at 14.967 s, 2 TRACKING frames, both within 10 px)', l: 'SIMULATED', src: SP },
      { t: 'Pointing-lock events (right beacon, LOS beyond lock-exit): 16 hybrid vs 4 spiral over 1,320 runs per arm; 12 of the 16 in pairs where the spiral never acquired; wrong-target locks 0 vs 0', l: 'SIMULATED', src: SP },
    ],
  },
  {
    id: 'N', title: 'PS feasibility envelope', tips: ['ENVELOPE', 'FEASIBILITY'],
    body: [
      'Pure analytic functions label each PS row FEASIBLE, INFEASIBLE_UNDER_ASSUMPTIONS or UNKNOWN from the FOV, slew, dwell, jitter, q and the occlusion schedule, with units and assumptions stated. A measured PASS in an INFEASIBLE cell is an ENVELOPE_CONTRADICTION and blocks publication until reviewed. Occlusion bounds are conditional on lock before the outage.',
    ],
    impl: ['src/sim/envelope.ts', 'src/backend/search-feasibility.ts', 'dashboard Evidence mode'],
    claims: [
      { t: 'Ideal sweep from a cold start covers <= 45 % of the screen in 2 s at 5 deg/s with a 4 x 3 deg FOV', l: 'CALCULATED', src: `${T1} §6, §10` },
      { t: 'Jitter floor at +-20 px: 16.33 px RMS / 28.28 px peak; "max <= 10 px" unreachable above ~7 px independent jitter (RMS form above ~12 px)', l: 'CALCULATED', src: `${T1} §6, §10` },
      { t: 'Envelope contradictions: 0 in 3,380 confirmation runs (after the conditional-bound fix; dev found 45)', l: 'SIMULATED', src: `${T1} §6` },
      { t: 'Envelope evaluation cost ~7 us per call (Apple M2, Node 24)', l: 'MEASURED', src: `${T1} §11` },
    ],
  },
  {
    id: 'O', title: 'Controller',
    body: [
      'PID on the estimated error plus feed-forward of the estimated target rate; the derivative term uses (estimated target rate - gimbal rate) instead of differentiating a noisy error; conditional-integration anti-windup; per-axis rate and acceleration limits in the actuator model.',
      'On the cardboard rig the controller ignores errors below half a servo step, because the firmware moves in whole degrees and chasing a smaller error only hunts between neighbouring steps.',
    ],
    impl: ['src/sim/controller.ts', 'src/sim/actuator.ts', 'hw: config (control.deadband_deg)'],
    claims: [
      { t: 'kp / ki / kd = 4.6 / 0.55 / 0.42; feed-forward 0.96', l: 'SOURCE-REPORTED', src: CFG },
      { t: 'Rig deadband 0.5 deg (half a whole-degree step)', l: 'SOURCE-REPORTED', src: CAL },
    ],
  },
  {
    id: 'P', title: 'USB phone-camera pipeline', tips: ['LATENCY'],
    body: [
      'PHONE -> USB -> MAC -> FRAME PIPELINE -> DETECTOR -> ADAPTIVE TRACKER -> CONTROLLER -> ESP32 -> PAN/TILT. One authoritative FramePacket stream feeds tracker, display and recorder; nothing opens the camera twice. PHONE_UVC (phone as USB webcam) is preferred, PHONE_SCRCPY (camera over adb) is the fallback, and the phone source never falls back to the Mac webcam.',
      'The Adaptive Tracker runs in the Python loop through a Node sidecar that executes the vendored, SHA-pinned tracker runtime. It works in pixel-equivalent angles so every tracker threshold keeps its pixel size on the phone camera. No answer within the reply timeout latches SAFE_STOP.',
    ],
    impl: ['hw: camera/select.py, camera/scrcpy.py, camera/packet.py', 'hw: tracker sidecar (Python) + vendored runtime', 'runtime bridge'],
    claims: [
      { t: 'realme P3 5G over scrcpy: 30 fps at 640x480, 1280x720 and 1920x1080; ~115 ms capture-to-host; 0 frames dropped', l: 'MEASURED', src: WS },
      { t: 'scrcpy capture timestamps mapped to the Mac clock within a +-7-14 ms bound; PHONE_UVC latency not measured', l: 'SOURCE-REPORTED', src: 'hw:docs/PHONE_USB_CAMERA.md' },
      { t: 'Sidecar reply timeout 250 ms -> SAFE_STOP (tested by killing the sidecar mid-run)', l: 'SOURCE-REPORTED', src: MODES },
    ],
  },
  {
    id: 'Q', title: 'ESP32 and servo control', tips: ['HOLD'],
    body: [
      'The cardboard backup gimbal runs its ESP32 test firmware (BOTH p t / STOP / STATUS) through --protocol cardboard; the OpticalTracker ESP32 protocol drives the final 3D-printed gimbal (3D-gimbal profile), which runs closed-loop tracking live. The host steps large moves at its own rate because a single large firmware jump once dropped the USB link.',
      'The browser Gimbal (ESP32) tab reaches the rig through a local bridge: 127.0.0.1 only, a per-run key, an origin check, and servos HOLD if the page stops polling.',
    ],
    impl: ['hw: serial_protocol/cardboard.py, cardboard_test.py, pan_range_test.py', 'hw: web_bridge.py', 'src/components/mission/GimbalBridgeWorkspace.tsx'],
    claims: [
      { t: 'Firmware window +-20 deg (servo 70-110), whole-degree steps, 20-30 deg/s sweep; host rate 20 deg/s', l: 'MEASURED', src: WS },
      { t: 'First rig test: pan direction reversed (fixed with pan_sign = -1); median command round trip 117 ms because the firmware replies after the servo arrives', l: 'MEASURED', src: RIG },
      { t: 'A 20 deg one-step firmware move on USB power once dropped the USB link; goto() and home() now step at the host rate', l: 'MEASURED', src: WS },
      { t: 'Bridge holds the servos if the page stops polling for 3 s (with --no-display)', l: 'SOURCE-REPORTED', src: 'hw:docs/WEB_GIMBAL_CONSOLE.md' },
    ],
  },
  {
    id: 'R', title: 'Evidence and recording',
    body: [
      'Simulation campaigns write a pre-registered plan (cells, seeds, arms, success rules) before the first run, keep every raw log, and compute verdicts from the logs only, with Clopper-Pearson intervals for pass rates and paired bootstrap intervals for A/B deltas. A pairing guard refuses a comparison when physics, engine or seed differ. Recompute & verify rebuilds every summary field from the raw logs.',
      'Every hardware run writes run.json, telemetry.csv, frames.csv, tracker log (jsonl), serial_wire.log and annotated.mp4.',
    ],
    impl: ['backend campaign module', 'campaign script, -verify.mjs, -report.mjs', 'API routes', 'hw: evidence.py, runs/phone-*'],
    claims: [
      { t: 'Confirmation campaign: 99 cells, 3,380 runs, confirmation seeds never used for tuning; recompute & verify 0 differences; a tampered verdict is detected (unit test)', l: 'MEASURED', src: `${T1} §3-10` },
      { t: 'Clopper-Pearson check values: 0/10 -> [0, 0.3085]; 5/10 -> [0.1871, 0.8129]', l: 'CALCULATED', src: `${T1} §7` },
    ],
  },
  {
    id: 'S', title: 'Deterministic replay',
    body: [
      'The engine is deterministic for a given configuration and seed, and arms share identical exogenous streams (truth path, jitter, occlusion). A campaign failure can be replayed to its first failing frame from the CLI, or re-simulated in the dashboard Evidence mode. On hardware, replay_tracker.py re-runs the tracker over a recorded run and checks every decision.',
    ],
    impl: ['replay script', 'Evidence workspace', 'hw: replay_tracker.py'],
    claims: [
      { t: 'Three sampled confirmation failures replay IDENTICAL to their first failing frame and envelope reason', l: 'MEASURED', src: `${T1} §7 (replay check logs)` },
      { t: 'Release engine reproduces 57/57 stratified confirmation runs bit-for-bit', l: 'MEASURED', src: `${T1} §3 (checks/engine-equivalence.json)` },
    ],
  },
  {
    id: 'T', title: 'Calibration (camera, pan, tilt, backlash, actuator limits)',
    body: [
      'cardboard_calibrate.py measures the real tilt against the phone accelerometer and the camera scale from image shift, then verifies the compensated profile on a fixed target set. Pan compensation is NOT APPLIED: the pan measurement was inconsistent (one image-match failure), and uncompensated pan is already below 1 deg RMS.',
    ],
    impl: ['hw: cardboard_calibrate.py, phone_level.py, pan_range_test.py', 'hw: docs/real-camera-test/calibration/profile_cardboard.json'],
    claims: [
      { t: 'Camera 18.95 px per real deg at 1280x720 (the prior guess was 18.3)', l: 'MEASURED', src: `${CAL}; ${WS}` },
      { t: 'Tilt gain 0.876 real deg per servo deg; tilt backlash 2.08 servo deg; level at servo 89.5', l: 'MEASURED', src: CAL },
      { t: 'Compensated tilt pointing RMS 1.45 -> 0.78 deg (worst 2.48 -> 1.40 deg), reproduced twice', l: 'MEASURED', src: `${CAL}; ${WS}` },
      { t: 'Uncompensated pan RMS 0.83-0.94 deg (two passes)', l: 'MEASURED', src: CAL },
      { t: 'Pan reach -19.8 deg / +19.5 deg real against the +-20 deg firmware limit', l: 'MEASURED', src: WS },
    ],
  },
  {
    id: 'U', title: 'Failure classification', tips: ['TRACKER_STATE'],
    body: [
      'Every frame records a measurement decision (e.g. REJECT_IMPLAUSIBLE, ACCEPT_NOISE_ADAPT) and every transition a reason (e.g. DROPOUT, REACQUIRED_WARM). The evaluator classifies each PS row as PASS, N/A, FEASIBILITY_FAIL (envelope says unreachable), IN_ENVELOPE_FAILURE (a tracker defect to investigate) or ENVELOPE_CONTRADICTION. A search failure is classified in a fixed order: FALSE_LOCK, INFEASIBLE_PHYSICS, COMMAND_LIMIT, SEARCH_TIMEOUT, DETECTOR_FAILURE, FILTER_FAILURE, UNKNOWN.',
    ],
    impl: ['src/sim/reasons.ts', 'backend campaign module (classification)'],
    claims: [
      { t: 'Spiral confirmation: 255 of 760 cold runs never acquired within 15 s; 198 of them classified COMMAND_LIMIT', l: 'SIMULATED', src: `${SP} §Final status` },
      { t: 'Confirmation-campaign first-failure causes: 1,684 never acquired within 15 s; 1,601 acquired after 2 s; 51 loss > 5 %; 15 error > 10 px', l: 'SIMULATED', src: `${T1} §9` },
    ],
  },
  {
    id: 'V', title: 'Safety state machine (hardware)', tips: ['PREVIEW', 'ARMED', 'HOLD', 'SAFE_STOP'],
    body: [
      'PREVIEW: camera and tracker run, no motion. ARM -> TRACK: only on the operator\'s TRACK command with a healthy link. HOLD on loss or dropout: the servos keep their pose with PWM on (following the coasting prediction had driven the gimbal into its end stops). SAFE_STOP: latched on a serial fault or a runtime failure/timeout. E-STOP: latched, immediate (key x).',
      'REAL_HARDWARE cannot be selected without a serial port that answered HELLO; a mock actuator is never labelled real and a Mac webcam is never labelled phone.',
    ],
    impl: ['hw: pipeline.py, demo_phone.py', 'hw: Runtime modes note (run modes)', 'hw: tests/test_web_bridge.py'],
    claims: [
      { t: 'Python test suite: 212 passed, 2 skipped (the opt-in live-camera tests)', l: 'MEASURED', src: WS },
    ],
  },
];

/* ------------------------------------------------------------- benchmarking */

export const BENCHMARK: { title: string; body: string; href?: string; status: string; claims: Claim[] }[] = [
  {
    title: 'Benchmark Performance-2: MP4 input', status: 'IMPLEMENTED',
    body: 'The MP4 path bypasses the virtual PTZ camera: decoded frames keep their source PTS and native coordinates and enter the same detector and tracker. Centroid error is scored only against an imported reference; without one the residual is reported as a residual, never as error against truth. The Adaptive Tracker runs on the video path with the time-based association lock.',
    claims: [
      { t: 'Compliance matrix: B2-01 MP4 input and B2-02 PTZ bypass PASS; B2-03..05 (scoring against evaluator references, full evidence) PARTIAL: they are scored when the evaluator Benchmark-2 files are provided', l: 'SOURCE-REPORTED', src: `web:docs/PS26169_COMPLIANCE_MATRIX.md; ${T1} §14` },
      { t: 'Synthetic +-12 px jittered recording: 0 % lock (baseline) vs 98 % (adaptive)', l: 'SIMULATED', src: `${T1} §3, §14` },
    ],
  },
  {
    title: 'Real-video library', status: 'SEE /benchmark', href: '/benchmark',
    body: 'Real recordings are presented on the Benchmark page with their provenance and per-run metrics.',
    claims: [],
  },
  {
    title: 'Simulation campaigns (Benchmark Performance-1 style)', status: 'IMPLEMENTED',
    body: 'PS profile defaults (section 1), 15 s runs from a random start, paired baseline vs adaptive arms on identical exogenous streams, pre-registered success rules, intervals on every row.',
    claims: [
      { t: 'Jitter stratum (440 pairs): loss < 5 % +42 points [37, 47]; truth-verified lock +21.2 points [18.5, 24.0]; wrong-target locks unchanged (0)', l: 'SIMULATED', src: `${T1} §3` },
      { t: 'Nominal, rectangle, noise and atmosphere strata: adaptive = baseline (paired delta 0 on every row)', l: 'SIMULATED', src: `${T1} §4, §8` },
      { t: 'Overall PASS of all five PS rows: 0-1 % in every stratum for both arms, driven by acquisition <= 2 s from a random start', l: 'SIMULATED', src: `${T1} §9-10` },
      { t: 'Core processing: median 129 FPS per campaign run under 7 parallel workers; 108 of 3,380 runs below 20 FPS (full-frame-median S&P and combined-max cells)', l: 'MEASURED', src: `${T1} §11` },
    ],
  },
  {
    title: 'Disturbances and fault injection', status: 'IMPLEMENTED',
    body: 'Salt & pepper, Gaussian and Poisson noise, camera jitter (excursion or bounded-step semantics), haze/fog contrast loss, platform motion and scheduled occlusions, all seeded; the dashboard failure-injection console injects faults live.',
    claims: [],
  },
  {
    title: 'Multiple beacons', status: 'IMPLEMENTED',
    body: 'One designated target by default (PS mandatory; multiple targets are optional in the PS). Distractors in simulation are the world-fixed star field and an extended glint, which the PSF-consistency test rejects. Multi-beacon tracking is available in the engine and in Mission Control → Adaptive A/B: two or three identical beacons, an operator-designated target (the first lock is the beacon nearest the operator\'s cue, with the search centred on it), and re-designation at run time with Switch target.',
    claims: [
      { t: 'PS row 8 (multiple targets, optional): PARTIAL', l: 'SOURCE-REPORTED', src: 'web:docs/SIH26169_TRACEABILITY.md' },
    ],
  },
];

/* ------------------------------------------------------------- limitations */

export const LIMITATIONS: Claim[] = [
  { t: 'Cardboard rig reach is +-20 deg per axis, set by firmware whose source is not on the Mac; in the first web-console session 76 % of the time was spent at an end stop because the laser moved beyond reach', l: 'MEASURED', src: WS },
  { t: 'Whole-degree firmware steps limit this rig to ~0.8 deg best pointing (0.88 deg real tilt per step), so full Adaptive Tracker lock is rare on it; the ESP32 firmware for the 3D-printed rig uses centidegrees', l: 'CALCULATED', src: `${WS}; ${CAL}` },
  { t: 'Servo sweep 20-30 deg/s: a laser moving faster is lagged (first session: laser median 28 deg/s)', l: 'MEASURED', src: WS },
  { t: 'Tilt backlash 2.08 servo deg; a 1 deg command does not reliably move the camera on this rig', l: 'MEASURED', src: `${CAL}; ${RIG}` },
  { t: 'Phone camera latency ~115 ms capture-to-host; latency lead (aim-ahead) is not enabled (lead_fraction 0.0)', l: 'MEASURED', src: `${WS}; hw:config/default.json` },
  { t: 'First web-console closed-loop session: moving-target error median 4.8 deg, one Adaptive Tracker lock (21 frames); not a controlled benchmark', l: 'MEASURED', src: WS },
  { t: 'Final 3D-printed gimbal (ESP32 firmware), first live run: 30 fps phone camera, ~120 ms capture-to-Mac, 27 ms serial round trip; a still dot is held within ~0.2 deg on pan; hand swings above 30 deg/s fall behind (firmware slew cap)', l: 'MEASURED', src: 'web:src/components/mission/GimbalBridgeWorkspace.tsx (FINAL 3D GIMBAL notes, 2026-10-04)' },
  { t: 'Tracker performance numbers other than the rig rows come from 15 s closed-loop virtual runs on the PS profile; the PS default run is 60 s, so absolute rates are specific to the run length', l: 'SOURCE-REPORTED', src: `${T1} §14` },
  { t: 'The Adaptive Tracker on the video path is verified on synthetic jittered recordings only; the sealed real clips were not re-run', l: 'SOURCE-REPORTED', src: `${T1} §14` },
  { t: 'Standalone executable (DEL-01): a one-command launcher that needs Node.js, tested on macOS; Linux/Windows not tested', l: 'SOURCE-REPORTED', src: `${T1} §13` },
];

/* ------------------------------------------------------ why features exist */

export type Trace = { feature: string; observation: Claim; problem: string; implementation: string; benefit: Claim; verification: string };

export const TRACEABILITY: Trace[] = [
  {
    feature: 'Adaptive Tracker (two gates + adaptive R/Q)',
    observation: { t: 'OptiTrack diagnostics: at +-5 px jitter the detector found the beacon in 100 % of frames but the NIS gate accepted 59.6 %, and the loop never held lock at +-10 px and above (experiments/jitter-*.json). A public implementation reports 0 % lock at 20 px jitter in its own notes.', l: 'SIMULATED', src: 'Evidence plan §2; research:COMPETITOR_FEATURE_GAP_MATRIX.md' },
    problem: 'Fixed SNR-based R ignores jitter, so true detections were rejected; the NIS gate was the only identity test.',
    implementation: 'src/sim/estimator.ts: physical gate, joint NIS, whiteness-gated R-hat, bounded Q (adaptive-tracker params in config.ts); the same code runs on hardware via the sidecar.',
    benefit: { t: 'Jitter stratum loss < 5 % +42 points [37, 47]; truth-verified lock +21.2 points; accepted true detections 100 %', l: 'SIMULATED', src: `${T1} §3` },
    verification: 'Pre-registered confirmation on fresh seeds, recompute & verify 0 differences. PS-17 remains infeasible above ~7 px jitter for either arm. Real-footage measurement is an open item.',
  },
  {
    feature: 'NIS (pre-decision, joint) + consistency monitor',
    observation: { t: 'Post-gate NIS is contracted by the gate itself (Barak Or, arXiv 2512.18508, VERIFIED preprint); covariance consistency is textbook practice (Bar-Shalom et al. 2001). NIS gates are also present in several public SIH26169 implementations, so this is not a novelty claim.', l: 'SOURCE-REPORTED', src: 'research:RESEARCH_TO_FEATURE_MAPPING.md §3; research:COMPETITOR_FEATURE_GAP_MATRIX.md' },
    problem: 'A contracted, per-axis post-gate statistic hides over-confidence and can reject a real manoeuvre.',
    implementation: 'src/sim/estimator.ts: joint nu^T S^-1 nu logged before the decision; ACCEPT_MANEUVER above chi2(0.999) when physically plausible; window monitor with a derived band.',
    benefit: { t: 'Monitor 81 % CONSISTENT windows on model-matched truth; UNDERCONFIDENT detected for a zero-acceleration target', l: 'SIMULATED', src: `${T1} §3` },
    verification: 'Unit-tested (tracker check script). The band is a health indicator, not a hypothesis test.',
  },
  {
    feature: 'Uncertainty (99 % ellipse, sigma in the lock test)',
    observation: { t: 'Public demos show uncertainty numerically (1-sigma + NIS) or as an image ellipse in code; no covariance-bounded region was seen in the sampled frames of 12 demo videos. Research: the coarse stage should hand over a bearing and its uncertainty (Kaymak et al. 2018, CITED-ONLY).', l: 'SOURCE-REPORTED', src: 'research:COMPETITOR_VIDEO_INSIGHTS.md §2; research:RESEARCH_TO_FEATURE_MAPPING.md §3' },
    problem: 'An operator cannot see how sure the tracker is, and a lock on a single bright pixel can be premature.',
    implementation: 'Ellipse from the filter covariance on the dashboard and gimbal console; lock requires |e-hat| + sigma < lock-enter (stateMachine.ts).',
    benefit: { t: 'Wrong-target locks 0 in 3,380 confirmation runs', l: 'SIMULATED', src: `${T1} §4` },
    verification: 'Ellipse coverage calibration (50/90/99 %): planned.',
  },
  {
    feature: 'Posterior-driven search',
    observation: { t: 'Search effort should follow the uncertainty distribution (Hechenblaikner, Applied Optics 2021; Bashir & Alouini, arXiv 2001.04010; both VERIFIED) - but both model a narrow beam footprint, so the pitch here comes from the camera FOV. Covariance-shaped search is present in public implementations.', l: 'SOURCE-REPORTED', src: 'research:RESEARCH_TO_FEATURE_MAPPING.md §3, §6' },
    problem: 'Resetting the estimator at a loss discarded the best information about where the target went.',
    implementation: 'src/sim/searchSupervisor.ts: warm search around the retained posterior (CoverageSearch), cold fallback; planner warm pass ordered by the posterior.',
    benefit: { t: 'No measured benefit on the PS profile: covariance vs predicted-centre identical on 480 runs; the posterior outgrows the screen by the coast limit', l: 'SIMULATED', src: `${T1} §5` },
    verification: 'Implemented and tested; the stop rule kept the simpler predicted-centre default. Reported as no gain.',
  },
  {
    feature: 'Reacquisition (hold + warm/cold)',
    observation: { t: 'Baseline: a 1 s dropout took 1.033 s to reacquire (dropout-1s.json), just outside PS-19. Warm/cold start vocabulary from the SDA OCT standard (VERIFIED by search; its <= 100 s bound is far looser than the PS).', l: 'SIMULATED', src: 'Evidence plan §2; research:RESEARCH_TO_FEATURE_MAPPING.md §3' },
    problem: 'PS-19 asks for <= 1 s re-acquisition; resetting and restarting the spiral wastes the retained estimate.',
    implementation: 'stateMachine.ts + searchSupervisor.ts: DEGRADED hold to the coast limit, 2-frame miss tolerance, REACQUIRED_WARM / RELOCKED / REACQUIRED_COLD reasons.',
    benefit: { t: '2 s outages: relock 0.03 s after the beacon returns vs 0.57 s (medians)', l: 'SIMULATED', src: `${T1} §5` },
    verification: 'Confirmation campaign; the 1 s "0 % -> 100 %" gain is partly definitional and is reported beside recovery-after-reappearance. On hardware HOLD-on-loss is implemented, not benchmarked.',
  },
  {
    feature: 'PS feasibility envelope',
    observation: { t: 'A public implementation shows a pre-run "likely untrackable" heuristic; others describe robustness envelopes. OptiTrack\'s own mentor study derived a coverage bound for acquisition in 2 s.', l: 'SOURCE-REPORTED', src: 'research:COMPETITOR_VIDEO_INSIGHTS.md §1; research:RESEARCH_TO_FEATURE_MAPPING.md §3' },
    problem: 'Separate thresholds that are physically unreachable under the declared assumptions from tracker defects.',
    implementation: 'src/sim/envelope.ts: analytic label per PS row on every campaign run, checked against the measured outcome.',
    benefit: { t: 'Explains the dominant failure: an ideal cold sweep covers <= 45 % of the screen in 2 s; 520 runs labelled PS-17 INFEASIBLE by the jitter floor', l: 'CALCULATED', src: `${T1} §6` },
    verification: 'Hand-checked values; 0 contradictions in 3,380 confirmation runs; 1 in the search-study confirmation (assumption gap, open).',
  },
  {
    feature: 'Deterministic replay',
    observation: { t: 'Failure replay was not seen in any of the 12 public demo videos (one marks it FUTURE, one claims it in a README).', l: 'SOURCE-REPORTED', src: 'research:COMPETITOR_VIDEO_INSIGHTS.md §2' },
    problem: 'Evaluators ask to see a failure; it must be reproducible frame by frame, not re-described.',
    implementation: 'replay script, dashboard Evidence mode, hw replay_tracker.py.',
    benefit: { t: '3 sampled failures replay IDENTICAL to the first failing frame; 57/57 runs bit-for-bit on the release engine', l: 'MEASURED', src: `${T1} §3, §7` },
    verification: 'Automated check logs in the check logs.',
  },
  {
    feature: 'Evidence (pre-registration + recompute & verify)',
    observation: { t: 'One public implementation declares cases, seeds and the success rule on screen before a benchmark and recomputes every summary field from raw logs (video 3:20-4:30). The behaviour was adopted; no code was used.', l: 'SOURCE-REPORTED', src: 'research:COMPETITOR_VIDEO_INSIGHTS.md §1, §5; research:_raw/INDEPENDENT_GITHUB_YT_FINDINGS.md §5' },
    problem: 'A summary number must be traceable to raw logs and to a rule fixed before the result was known.',
    implementation: 'backend campaign module (plan.json, verdicts from logs, pairing guard), verify script, API routes.',
    benefit: { t: '3,380 raw logs rebuilt, 0 differences; tampered verdict detected', l: 'MEASURED', src: `${T1} §7` },
    verification: 'Clean-install re-verification of confirm-v2: 0 differences.',
  },
];

/* ------------------------------------------------------- design-space review */

export const DESIGN_SPACE: { feature: string; observed: string; approach: string }[] = [
  { feature: 'Uncertainty display', observed: 'Numeric 1-sigma and live NIS on screen; an image-plane ellipse in code; a covariance-ellipse screen described in a README.', approach: '99 % ellipse from the filter covariance plus a NIS consistency band; sigma also enters the lock test.' },
  { feature: 'Explicit recovery state', observed: 'RECOVER / REACQUIRING states, a 7-state FSM, a "beacon lost - prediction active" banner.', approach: 'DEGRADED / LOST / REACQUIRE with a reason code on every transition, shared by UI, logs and replay.' },
  { feature: 'FOV-aware / raster search', observed: 'FOV-derived boustrophedon grid; FOV-tiled raster drawn on a map; spiral trails.', approach: 'Spiral default; FOV-aware lawnmower and hybrid evaluated in a pre-registered study and NOT PROMOTED (one feasibility contradiction).' },
  { feature: 'Benchmark matrices', observed: 'Pre-registered case/seed benches; same-seed multi-algorithm comparisons; multi-seed ablations; a motion x noise-tier matrix runner.', approach: 'Pre-registered paired campaigns with a physics-fingerprint guard, Clopper-Pearson / bootstrap intervals and failures kept.' },
  { feature: 'Multi-beacon scenarios', observed: 'Multi-target add/select, a designated beacon in a swarm, decoys with coded identity, 1-5 beacons with a priority rule.', approach: 'One designated target by default (PS mandatory); star field and glint as distractors; two or three identical beacons with an operator-designated target, cue-directed acquisition and re-designation (Switch target).' },
  { feature: 'Disturbance controls', observed: 'Seeded fault schedules, forced-blind hotkeys, PS preset buttons.', approach: 'Full PS disturbance set, seeded and identical across arms, plus a live failure-injection console.' },
  { feature: 'Automated reports', observed: 'CSV / JSON / PDF exports are common.', approach: 'Per-run JSON / CSV / NDJSON reports, campaign raw logs with recompute & verify, per-run hardware evidence folders.' },
  { feature: 'Failure replay', observed: 'Not seen in the sampled demo videos; marked FUTURE or claimed in a README.', approach: 'Deterministic replay to the first failing frame (CLI, dashboard, hardware runs).' },
  { feature: 'Explicit feasibility', observed: 'A pre-run trackability heuristic; envelope engines or surrogates.', approach: 'Analytic per-row label with stated assumptions, checked against measured outcomes for contradictions.' },
  { feature: 'HIL / live camera', observed: 'No hardware or live camera in 12 sampled demo videos; a webcam mode on one public site (observed 2026-09-30).', approach: 'Phone USB camera and ESP32 cardboard gimbal with measured calibration; web gimbal console; 3D-printed gimbal software-only.' },
];

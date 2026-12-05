/**
 * Evaluator guide content (/guide). Plain data so the page stays a layout.
 * Commands are copied from the hardware backend (OPTITRACK-FINAL-GIMBAL/software) and the web USER_MANUAL; numbers are
 * the values the rig's evidence files report (evidence/final-gimbal/S*, docs/FINAL_GIMBAL_TRACKING_TUNING.md).
 */

export const BACKEND_DIR = 'cd ~/SIH-Optical-Tracking-Phase1/OPTITRACK-FINAL-GIMBAL/software';
export const CMD = {
  real: '.venv/bin/python demo_phone.py --mode real --port /dev/cu.usbserial-5A770550981 --protocol codex --profile codex3d --colour red --size 1280x720 --search hold --start-pose 0 0 --web',
  mock: '.venv/bin/python demo_phone.py --mode mock --profile codex3d --colour red --size 1280x720 --web',
  launcher: 'python3 ~/SIH-Optical-Tracking-Phase1/GIMBAL-LAUNCHER/gimbal_launcher.py',
  saveCentre: '.venv/bin/python save_centre.py --pan-us 1800 --tilt-us 1568 --out evidence/final-gimbal/S4/save_centre.json',
  webLaunch: 'node packaging/optitrack-launch.mjs',
  webBackend: 'npm run backend',
  webDev: 'npx next dev -p 3017',
  adb: 'adb devices -l',
  phoneCheck: '.venv/bin/python camera_diagnostic.py --phone',
  camList: '.venv/bin/python camera_diagnostic.py --list',
  camTest: '.venv/bin/python camera_diagnostic.py --test --source phone --size 1280x720 --fps 30 --seconds 20',
  brew: 'brew install ffmpeg scrcpy android-platform-tools',
  versions: 'ffmpeg -version | head -1; scrcpy --version | head -1; adb version | head -1',
  adbRestart: 'adb kill-server && adb devices -l',
  ports: 'ls /dev/cu.usbserial-*',
  linkOnly: '.venv/bin/python firmware_identify.py --port /dev/cu.usbserial-5A770550981 --out evidence/final-gimbal/S2/link_check.json',
  rigTest: '.venv/bin/python save_centre.py --pan-us 1800 --tilt-us 1568 --out evidence/final-gimbal/S4/save_centre.json',
  calibrate: '.venv/bin/python save_centre.py --pan-us 1800 --tilt-us 1568 --out evidence/final-gimbal/S4/save_centre.json',
  verifyCal: '.venv/bin/python save_centre.py --pan-us 1800 --tilt-us 1568 --out evidence/final-gimbal/S4/save_centre.json',
  replay: '.venv/bin/python replay_tracker.py runs/phone-YYYYMMDD-HHMMSS',
  report: '.venv/bin/python tracking_report.py runs/phone-YYYYMMDD-HHMMSS',
  videoCli: '.venv/bin/python demo_video.py --video recording.mp4',
  verifyCampaign: 'node scripts/fsoc-darkhorse-verify.mjs DIR',
  permissions: '.venv/bin/python camera_diagnostic.py --permissions',
} as const;

export type Link = { href: string; label: string };
export const LINKS = {
  dashboard: { href: '/dashboard', label: 'Mission Control' },
  demo: { href: '/dashboard?mode=demo', label: '60-second demo' },
  benchmark: { href: '/benchmark', label: 'Benchmark (MP4)' },
  mp4: { href: '/dashboard?mode=video', label: 'Mission Control → MP4' },
  ab: { href: '/dashboard?mode=adaptive_ab', label: 'Mission Control → Adaptive A/B' },
  evidence: { href: '/dashboard?mode=evidence', label: 'Mission Control → Evidence' },
  gimbal: { href: '/dashboard#gimbal', label: 'Mission Control → Gimbal (ESP32)' },
  camera: { href: '/dashboard?mode=live_camera', label: 'Mission Control → Real Camera' },
  research: { href: '/research', label: 'Methodology' },
  mission: { href: '/', label: 'Mission (3D view)' },
  troubleshooting: { href: '/guide#troubleshooting', label: 'Troubleshooting' },
} satisfies Record<string, Link>;

export const FLOW: [name: string, what: string][] = [
  ['Beacon', 'A laser / bright spot at the remote terminal'],
  ['Camera', 'Phone back camera over USB, a recorded MP4, or the virtual camera'],
  ['Detection', 'Coloured blob centroid + confidence per frame'],
  ['Adaptive estimation', 'Physical gate → NIS gate → Kalman estimate with adaptive noise'],
  ['Uncertainty', '99 % ellipse from the covariance; grows while unseen'],
  ['Search / reacquisition', 'Posterior retention, warm then cold search'],
  ['Pan / Tilt', 'Controller → serial → ESP32 → servos (only after TRACK)'],
];

export const HARDWARE: [part: string, detail: string][] = [
  ['Phone', 'realme P3 5G (RMX5070, Android 16), back camera, mounted in portrait (frames rotated 90°). 30 fps at 1280×720, capture-to-Mac about 120 ms median.'],
  ['USB', 'A data cable (charge-only cables carry no data). The camera streams over adb with scrcpy; no phone app is needed.'],
  ['Mac', 'Runs the backend demo_phone.py: camera, detector, Adaptive Tracker, controller, serial, safety, evidence. gimbal_launcher.py lets the Gimbal tab start it with one button.'],
  ['ESP32', 'OpticalTracker ESP32 firmware: CRC-16 framed commands, 500 ms watchdog, E-STOP, limits and slew enforced on the board. The centre is saved in its flash: pan 1800 µs, tilt 1568 µs.'],
  ['Gimbal', 'Final 3D-printed pan / tilt. Travel checked with the camera before saving: pan ±20°, tilt ±12°, slew 30 °/s. Gear play about 1.8° on reversal.'],
  ['Servos', 'Tilt TowerPro MG995 (label), pan servo on GPIO18, tilt on GPIO19, 5 V from a separate charger with a shared ground.'],
];

export const LAYERS: { tag: string; tone: 'green' | 'red' | 'blue'; title: string; items: string[] }[] = [
  {
    tag: 'LIVE SOFTWARE', tone: 'green', title: 'Runs in the browser or the local web backend',
    items: ['Real Camera tab: browser camera, analysis only, no steering', 'MP4 / Benchmark: recorded video through the real detector, PTZ bypassed', 'Adaptive A/B and Evidence: Adaptive Tracker vs baseline, campaign results, replay'],
  },
  {
    tag: 'REAL HARDWARE', tone: 'red', title: 'Phone + Mac backend + ESP32 + servos',
    items: ['Gimbal (ESP32) tab: Start backend, live camera, live graphs and a 3D gimbal that follows the real pan / tilt', 'Servos move only after TRACK; a lost laser holds position', 'Closed-loop laser tracking on the final 3D gimbal: a still dot held within about 0.2° on pan'],
  },
  {
    tag: 'VIRTUAL', tone: 'blue', title: 'Virtual camera and physics',
    items: ['Mission 3D view, Synthetic and Browser engine tabs', 'demo_phone.py --mode mock: mock ESP32, nothing moves', 'Every run report states which source produced it'],
  },
];

export const MODES: { id: string; title: string; label: string; needs: string; how: string; link?: Link; cmd?: string }[] = [
  { id: 'sim', title: 'VIRTUAL ENGINE', label: 'VIRTUAL', needs: 'Only a browser.', how: 'Open the 60-second demo or Mission Control → Synthetic / Browser simulation / Adaptive A/B. Inject jitter and occlusion, watch the tracker recover.', link: LINKS.demo },
  { id: 'video', title: 'RECORDED VIDEO', label: 'MEASURED FROM REAL VIDEO (scored only with ground truth)', needs: 'An MP4 (the SIH benchmark video, ~30 FPS).', how: 'The video is the camera input to coarse pointing (Benchmark Performance-2). Nothing is steered.', link: LINKS.benchmark, cmd: CMD.videoCli },
  { id: 'phone', title: 'PHONE USB', label: 'PHONE_USB (real camera, mock ESP32)', needs: 'Phone with USB debugging, data cable, Mac with the backend.', how: 'The real phone camera feeds the real detector and the Adaptive Tracker; commands go to the mock ESP32 (no motion). Open the printed link for the Gimbal tab.', link: LINKS.gimbal, cmd: CMD.mock },
  { id: 'hw', title: 'REAL HARDWARE', label: 'REAL_HARDWARE (servos move)', needs: 'Phone + ESP32 on USB, servo power on, red laser.', how: 'Run the launcher once, press Start backend on the Gimbal tab, then TRACK. HOLD and a lost target hold with PWM on; E-STOP latches.', link: LINKS.gimbal, cmd: CMD.launcher },
];

/** First-session wizard: the same seven steps for each source, with source-specific actions. */
export const WIZARD_STEPS = ['Select source', 'Connect camera', 'Verify', 'Calibrate', 'Preview', 'Run tracking', 'Review telemetry'] as const;
export const WIZARD: Record<string, { name: string; steps: { text: string; cmd?: string; link?: Link }[] }> = {
  sim: {
    name: 'Virtual engine',
    steps: [
      { text: 'Nothing to install. The virtual camera and physics run in your browser tab.', link: LINKS.demo },
      { text: 'No camera to connect: the synthetic camera renders the beacon with noise, jitter and atmosphere.' },
      { text: 'Check the source label under the mode bar and that the frame counter advances.' },
      { text: 'No calibration: the virtual camera geometry is exact by construction.' },
      { text: 'Watch the state move SEARCH → ACQUIRE → TRACK before you touch anything.' },
      { text: 'In Adaptive A/B, drag the jitter slider or press Occlude 3 s; the tracker enters DEGRADED, retains the estimate, and reacquires.', link: LINKS.ab },
      { text: 'Read acquisition time, lock %, error and NIS in the tiles; open Evidence for the campaign statistics.', link: LINKS.evidence },
    ],
  },
  video: {
    name: 'Recorded video (MP4)',
    steps: [
      { text: 'Open the benchmark page (or Mission Control → MP4).', link: LINKS.benchmark },
      { text: 'Choose the provided MP4. The video replaces the PTZ camera; no gimbal is driven.' },
      { text: 'Check the original and tracked panels show the same frame and the source reads the file name.' },
      { text: 'Calibration is the video’s own geometry. Add the ground-truth CSV/JSON to score accuracy against those reference labels.' },
      { text: 'Play the first seconds and confirm the detector marks the beacon.' },
      { text: 'Run the whole video; the tracker processes every frame with its timestamp.' },
      { text: 'Review the run report (runs/<id>.json, CSV / NDJSON): duration, FPS, acquisition, error and lock retention (error only with ground truth), processing time.' },
    ],
  },
  phone: {
    name: 'Phone USB',
    steps: [
      { text: 'On the Mac, go to the backend folder.', cmd: BACKEND_DIR },
      { text: 'Plug the phone in with a data cable, unlock it, accept “Allow USB debugging”. Close the phone camera app.', cmd: CMD.adb },
      { text: 'Check every layer: USB, ADB, BACK CAMERA.', cmd: CMD.phoneCheck },
      { text: 'Optional: a 20 s live test of the phone camera.', cmd: CMD.camTest },
      { text: 'Start the backend with the mock ESP32 and the web link. It starts in PREVIEW.', cmd: CMD.mock },
      { text: 'Open the printed link (Chrome/Edge), allow local-network access, press TRACK [g]. The mock ESP32 never moves anything.', link: LINKS.gimbal },
      { text: 'Watch the Startup assistant and SYSTEM HEALTH strip; the run folder is runs/phone-*.', cmd: CMD.replay },
    ],
  },
  hw: {
    name: 'Final 3D gimbal',
    steps: [
      { text: 'Plug the phone and the ESP32 into the Mac, servo power on. Unlock the phone and close its camera app.', cmd: CMD.ports },
      { text: 'Start the launcher once in Terminal and leave it open. It runs the final 3D gimbal by default.', cmd: CMD.launcher },
      { text: 'Check the phone camera path (optional).', cmd: CMD.phoneCheck },
      { text: 'The centre and travel are already saved in the ESP32. To set a new centre, hold the gimbal at it and save again.', cmd: CMD.saveCentre },
      { text: 'Open the Gimbal tab and press Start backend (hand under the phone: the board resets, then holds the centre).', link: LINKS.gimbal },
      { text: 'Press TRACK [g] and move the red laser. Watch the live graphs and the 3D gimbal follow it. E-STOP is [x].', link: LINKS.gimbal },
      { text: 'After the run, review its accuracy report; every run is saved in runs/phone-* with an annotated MP4 that includes the live graph.', cmd: CMD.report },
    ],
  },
};

export const STATES: [state: string, tone: 'green' | 'amber' | 'red' | 'blue', meaning: string][] = [
  ['SEARCH', 'blue', 'No target in view. Spiral search by default; with --search hold the gimbal waits.'],
  ['ACQUIRE', 'amber', 'First plausible candidate, closing on it.'],
  ['TRACK (LOCKED)', 'green', 'Estimate within the lock threshold for the dwell time.'],
  ['DEGRADED', 'amber', 'Detection lost; coasting on the retained estimate (up to 2.6 s on the rig).'],
  ['REACQUIRE', 'amber', 'Candidate after a loss, being confirmed.'],
  ['LOST', 'red', 'Coast limit passed; searching or holding.'],
  ['SAFE_STOP', 'red', 'Latched on a fault (serial, runtime, E-STOP). Servos hold; restart after inspection.'],
];

export const METRICS: [key: string, where: string][] = [
  ['NIS', 'ADAPTIVE TRACKER panel (Gimbal) · Adaptive A/B readouts'],
  ['UNCERTAINTY', 'amber 99 % ellipse on the tracked frame · σ in ADAPTIVE TRACKER'],
  ['ERROR', 'TARGET panel (px and °) · error charts'],
  ['FPS', 'TIMING panel · run report'],
  ['LATENCY', 'TIMING panel: frame age, detect, command latency'],
  ['FEASIBILITY', 'FEASIBILITY panel · Adaptive A/B PS FEASIBILITY table'],
  ['COVERAGE', 'SEARCH panel · Adaptive A/B search progress'],
];

export const WALKTHROUGH: { title: string; what: string; why: string; measured: string; see: Link }[] = [
  { title: 'The problem', what: 'A mobile FSOC terminal must point its narrow optical link at a remote beacon. Coarse alignment brings the beacon into the field of view and centres it so fine pointing can take over.', why: 'Without coarse pointing the fine stage never sees the beacon; a moving platform loses it repeatedly.', measured: 'PS26169 rows: acquisition time, tracking error, target loss, reacquisition.', see: LINKS.research },
  { title: 'Physical architecture', what: 'Phone camera on a pan/tilt gimbal, USB to a Mac running the backend, ESP32 driving two servos.', why: 'Shows the software closes a real loop with real latency and real servo limits, not only a simulation.', measured: 'Pan ±20°, tilt ±12°, 30 °/s slew, centre saved in the ESP32 (final 3D gimbal).', see: { href: '/guide#hardware', label: 'Hardware section' } },
  { title: 'Live camera or video source', what: 'Frames come from the phone over USB, a recorded MP4, or the simulated camera, each labelled with its source.', why: 'A result is only meaningful if you know which camera produced it; a mock is never labelled real.', measured: 'Phone: 30 fps, ~120 ms capture-to-Mac.', see: LINKS.gimbal },
  { title: 'Detection', what: 'Each frame is searched for beacon-coloured blobs; the centroid and confidence become a candidate.', why: 'Detections include reflections and glints; they are not trusted blindly.', measured: 'Candidate count, confidence and detect time per frame.', see: LINKS.mp4 },
  { title: 'Adaptive estimator', what: 'A Kalman filter with adaptive measurement noise (R̂) and bounded process noise (Q) estimates the beacon direction and rate.', why: 'The estimate, not a single pixel, drives pointing; it survives noisy and missing frames.', measured: 'Estimate, σ (pan, tilt), R̂ σ and Q scale per frame (darkhorse.jsonl).', see: LINKS.ab },
  { title: 'NIS and physical plausibility', what: 'A candidate must pass a physical rate gate and a joint NIS gate (χ²₂ at 0.999) to be accepted.', why: 'Rejects glints and jumps that no real beacon could make, so the tracker does not lock onto the wrong target.', measured: 'NIS, window-mean NIS vs its 95 % band, decision ACCEPT/REJECT with a reason code.', see: LINKS.ab },
  { title: 'Uncertainty', what: 'The covariance becomes a 99 % ellipse drawn on the frame.', why: 'Tells the operator and the search planner where the target can be, and how sure the tracker is.', measured: 'ellipse99_deg, covariance_deg2, P(target in FOV).', see: LINKS.gimbal },
  { title: 'Lock', what: 'TRACK is declared when the estimate stays inside the lock threshold for the dwell time.', why: 'A time-based lock on the estimate avoids flicker between states on single noisy frames.', measured: 'Lock % and truth-verified lock % (virtual engine); lock basis in run.json (rig).', see: LINKS.ab },
  { title: 'Disturbance and target loss', what: 'Jitter, occlusion or the beacon leaving the view removes or corrupts detections.', why: 'A mobile terminal will lose the beacon; the question is how it behaves when it does.', measured: 'Loss events, time in DEGRADED/LOST, error while tracking.', see: LINKS.ab },
  { title: 'Prediction and retention', what: 'During a short loss the posterior is retained and the tracker coasts on the prediction.', why: 'A beacon that returns where predicted is accepted quickly and plausibly instead of starting over.', measured: 'coast_s per frame; DEGRADED duration.', see: LINKS.ab },
  { title: 'Search and reacquisition', what: 'Warm search around the retained estimate, then a cold search of the whole region. Spiral is the default planner.', why: 'Recovering the link is the PS reacquisition requirement.', measured: 'Search coverage %, time-to-cover, reacquisition time.', see: LINKS.ab },
  { title: 'Feasibility envelope', what: 'Each PS requirement is checked analytically against the declared camera, servo speed and latency.', why: 'Separates “the tracker failed” from “no tracker could meet this under these physics”.', measured: 'FEASIBLE / INFEASIBLE UNDER ASSUMPTIONS / UNKNOWN with the reason (CALCULATED).', see: LINKS.ab },
  { title: 'Hardware and gimbal', what: 'The same tracker drives the ESP32 through PREVIEW → TRACK, with HOLD on loss and SAFE_STOP on faults.', why: 'Safety states are what make a real rig safe to demonstrate.', measured: 'Serial round trip, firmware angles, pulse widths, command latency.', see: LINKS.gimbal },
  { title: 'Evidence and replay', what: 'Every run writes run.json, per-frame logs and tracker inputs; replay re-runs the tracker and compares every decision.', why: 'A judge can verify a result instead of trusting a screenshot.', measured: 'replay_tracker.py: IDENTICAL or the first diverging frame; Recompute & verify: number of differences (0 expected).', see: LINKS.evidence },
];

export const TROUBLE: { id: string; title: string; what: string; why: string; fix: string; cmds?: string[] }[] = [
  { id: 'phone', title: 'Phone not detected', what: 'camera_diagnostic.py --phone reports USB = NO, ADB = NO, UNAUTHORIZED or OFFLINE.', why: 'Charge-only cable, USB debugging off, the authorisation prompt not accepted, or a stale adb server.', fix: 'Use a data cable and another port, unlock the phone, pick “File transfer”, accept “Allow USB debugging” (tick Always allow). UNAUTHORIZED with no prompt: Developer options → Revoke USB debugging authorisations, replug. OFFLINE: restart adb.', cmds: [CMD.adb, CMD.phoneCheck, CMD.adbRestart] },
  { id: 'busy', title: 'Camera unavailable or busy (incl. a phone call)', what: 'CAMERA_IN_USE … Higher-priority client using camera, or BACK CAMERA = NO (scrcpy lists NO cameras).', why: 'Only one app can use the camera: the phone camera app, the website’s Real Camera tab on the phone, USB Webcam mode, or an incoming video call (a WhatsApp call once took the camera and stopped a run).', fix: 'Close the camera app and the site’s Real Camera tab on the phone, turn off USB Webcam mode, turn on Do Not Disturb, then restart the run.', cmds: [CMD.camList] },
  { id: 'scrcpy', title: 'scrcpy unavailable', what: 'The phone source cannot start the scrcpy path.', why: 'scrcpy, ffmpeg or adb not installed, or the scrcpy server version differs from the client version.', fix: 'Install the tools and check the versions; the server jar must match scrcpy --version.', cmds: [CMD.brew, CMD.versions] },
  { id: 'fps', title: 'Low FPS', what: 'TIMING shows loop FPS well under the camera FPS.', why: 'Heavy display or recording at 1920×1080 costs time on the Mac.', fix: 'Use --size 1280x720 (the launcher default) and --no-display (web page only). MOVE commands already go out from a background thread. Check camera FPS separately with the 20 s test.', cmds: [CMD.camTest] },
  { id: 'latency', title: 'High latency', what: 'Frame age well above ~115 ms.', why: 'The scrcpy path measures ~101–118 ms capture-to-Mac; more means the host is overloaded or the session is old (clock offset measured once per session, ~1 ms/min drift).', fix: 'Close other heavy apps, re-open the source for long sessions (restart the run), prefer 1280×720.' },
  { id: 'laser', title: 'Laser not detected', what: 'TARGET says “not detected” with the laser in view; candidates 0.', why: 'Wrong --colour, the spot saturates to white under automatic exposure (scrcpy offers no exposure control), or the spot is outside the view.', fix: 'Match --colour red|green to the laser, dim the room, move the spot into the clear part of the image.' },
  { id: 'reject', title: 'Filter rejection', what: 'ADAPTIVE TRACKER shows decision REJECT / candidate REJECTED with a reason code.', why: 'The candidate failed the physical rate gate or the NIS gate: a reflection, a glint, or a jump faster than a real beacon can move.', fix: 'Read the reason code, remove reflective surfaces, move the laser more slowly (the gimbal slews at up to 30 °/s). RESET [r] returns the tracker to SEARCH.' },
  { id: 'lost', title: 'Target lost', what: 'State DEGRADED, then LOST after the 2.6 s coast limit.', why: 'The beacon left the view or the travel window (pan ±20°, tilt ±12°).', fix: 'Bring the laser back inside the window. With --search hold the gimbal holds (PWM on) and waits; with spiral it searches.' },
  { id: 'timeout', title: 'Search timeout', what: 'SEARCH reaches its last pass without a target.', why: 'The target is outside the searchable region or too dim to detect.', fix: 'Check the SEARCH panel (mode, coverage, pass); place the beacon inside the window; RESET [r] to start a fresh search.' },
  { id: 'esp32', title: 'ESP32 unavailable / stuck USB port', what: 'Opening the serial port fails (EINVAL, “Device error”) or no /dev/cu.usbserial-* device.', why: 'A stuck macOS USB session, or a power dip (a 20° jump on USB power once re-enumerated the port).', fix: 'Unplug the ESP32 and plug it into a different Mac port (this fixed it on 2026-09-30), then check the link without motion.', cmds: [CMD.ports, CMD.linkOnly] },
  { id: 'serial', title: 'Serial timeout', what: 'LINK serial FAIL; state SAFE_STOP.', why: 'The link-failure counter latched SAFE_STOP; nothing is commanded on a missing answer.', fix: 'Servos hold. Inspect the cable and power, restart the run (re-opening the port resets the ESP32).', cmds: [CMD.linkOnly] },
  { id: 'direction', title: 'Servo direction incorrect', what: 'The gimbal moves away from the laser.', why: 'An axis sign does not match the tracker’s convention (+tilt moves the scene DOWN, +pan moves it LEFT). On the final gimbal pan runs with firmware direction −1.', fix: 'Run the camera-checked centre and range tool: it refuses to save if the dot moves the wrong way.', cmds: [CMD.rigTest] },
  { id: 'calibration', title: 'Calibration invalid', what: 'CALIBRATE quality FAIL; profile NOT saved.', why: 'On the mock ESP32 the phone does not move, so FAIL is expected. On the rig: the camera was busy, or the phone was locked.', fix: 'Close the camera app, keep the phone unlocked, run the centre and range tool.', cmds: [CMD.calibrate, CMD.verifyCal] },
  { id: 'replay', title: 'Replay mismatch', what: 'replay_tracker.py exits 1 (DIFFERENT) and prints the first diverging frame; exit 2 means bad input.', why: 'A different tracker mode, configuration or code version from the one recorded (run.json holds the git commit and config_sha256), or a missing tracker_inputs.jsonl.', fix: 'Replay with the recorded commit and configuration; check the run folder is complete.', cmds: [CMD.replay] },
  { id: 'evidence', title: 'Evidence incomplete or Recompute unavailable', what: 'The Evidence tab shows an error, a campaign marked “not bundled on the hosted site”, a failure run that cannot be replayed, or STORED VERIFICATION instead of a fresh recompute.', why: 'The hosted site serves a static evidence export: campaign summaries, failure tables and 2 replayable failure runs per arm × failure class, plus the stored verification. Recompute & verify and replay of any other run need every per-run log, which only the local web backend (127.0.0.1:4010) reads from docs/darkhorse-tier1/campaign/ (override FSOC_DARKHORSE_DIR).', fix: 'On the hosted site, tick “show replayable only” to see the bundled runs. For a full recompute or any run, run the dashboard locally with its backend (one command), or start the backend and the dashboard separately.', cmds: [CMD.webLaunch, CMD.webBackend, CMD.webDev, CMD.verifyCampaign] },
  { id: 'lna', title: 'Chrome local-network permission (Gimbal tab)', what: '“Link not reachable” or “Permission was denied for this request to a local address”.', why: 'The public https site must ask Chrome for permission to reach the backend on 127.0.0.1. Safari blocks http://127.0.0.1 from an https page.', fix: 'Use Chrome or Edge and click Allow when asked. If you blocked it, re-allow it in the site settings (icon left of the address bar) and reload. Or open the second, local link printed by demo_phone.py (dashboard on localhost:3017).', cmds: [CMD.mock] },
];

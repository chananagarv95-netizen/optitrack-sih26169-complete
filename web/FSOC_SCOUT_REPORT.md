> Historical scout pass. Current running Fastify backend, completed features, endpoints and validation are in [FSOC_BACKEND_HANDOFF.md](FSOC_BACKEND_HANDOFF.md). The status and deferred-work sections below describe the earlier pass.

# FSOC acceleration handoff — 19 September 2026

**Result:** working local backend and MP4 path added to the existing application. No pre-existing source/config files changed. Run the demo at **http://127.0.0.1:3017/fsoc-lab**. The existing dashboard still uses its original browser engine; this separate demo exercises the server engine.

Official source inspected: `~/Downloads/26169.pdf`, all three pages. MP4 benchmarking accounts for 30% of evaluation and requires bypassing PTZ; performance logs are mandatory. This pass enables those paths but does not establish a 70% compliance score.

**Source and reuse findings**

Actual source was cloned and inspected, at these pinned revisions:

| Reference | Revision | License/reuse finding |
|---|---|---|
| [Track Lab](https://github.com/sandhiyarv2-345/fsoc-track-lab/tree/3f5f13e7b6d543ecf3a8191f4a3bcae31aeabddf) (T) | `3f5f13e` | No explicit license file found; README explicitly says license unspecified. Architecture reference only. |
| [Yashraj tracker](https://github.com/Yashrajz06/fsoc-tracker/tree/0c06a51eb539cc3d476c302d43712c7836335703) (Y) | `0c06a51` | No explicit license file/grant found in inspected tree. No copying. Python architecture/algorithm reference only. |
| [LumiTrack](https://github.com/luvmangla05/LumiTrack/tree/78c562ee9d2b95d6a22cb1e65e671f54c8feaa76) (L) | `78c562e` | No explicit license file/grant found in inspected tree. No copying. Python service-layer reference only. |

**No public repository code was transplanted.** Safely reused code is the application's existing detector, estimator, PID, camera and engine. New adapters are original implementations. FFmpeg/ffprobe are already installed system executables; no Python service, package dependency, model, or AI claim was added.

**Feature references and smallest integration**

Times are engineering estimates for each block from scratch; shared blocks should not be counted twice. Completed blocks already exist below.

| Feature | Best reference; exact files | Smallest approach / status | Estimate |
|---|---|---|---|
| A. MP4 ingestion | T: `src/services/videoSource.ts`; Y: `src/video_source.py` | Original bounded upload and installed FFmpeg; complete | 15–20 min |
| B. Frame extraction | Same files | Native grayscale frames, exact probed timestamps, no playback dropping; complete | 15–25 min |
| C. Pixel detection | T: `src/services/videoBeaconDetector.ts` | Reuse **local** `src/sim/detector.ts`; no replacement; complete | 5–10 min |
| D. Video tracking | T: `src/services/videoTracker.ts`; Y: `src/framesource.py`, `src/video_source.py` | Original adapter around local Kalman/PID/camera; fixed recording independent of gimbal; complete | 25–35 min |
| E. Backend/telemetry | L: `backend/app/services/engine.py`, `backend/app/api/routes.py`, `backend/app/main.py` | Next route, per-run lifecycle and polling; complete | 25–35 min |
| F. Performance logging | Y: `src/telemetry/metrics.py`, `src/telemetry/logger.py`, `src/telemetry/benchmark.py` | Independent collector separates truth error, boresight offset and clocks; complete | 20–30 min |
| G. CSV/JSON reports | T: `src/services/benchmarkRunner.ts`, `src/services/csvSanitize.ts`; Y: `src/telemetry/logger.py` | Original escaped exports plus automatic disk reports; complete | 10–15 min |
| H. Circular motion | T: `src/services/simulationEngine.ts::updateTargetPositions`; Y: `src/sim/trajectories.py` | Add analytic angular circle to local `Target`, including analytic rates; deferred | 10–15 min |
| I. Figure-8 | Same files | Add angular Lissajous path and rates to local `Target`; deferred | 10–15 min |
| J. Salt & pepper | Y: `src/noise/sensor.py::add_salt_pepper`, `src/noise/pipeline.py` | Seeded per-pixel 0/255 replacement before detection; deferred | 10–15 min |
| K. Poisson | Y: `src/noise/sensor.py::add_poisson_noise` | Photon-count sampling per pixel with explicit gain; deferred | 15–25 min |
| L. Atmosphere | Y: `src/noise/atmospheric.py`; T: `src/services/sensorModel.ts::getAtmosphericEffect` | Named brightness/contrast/blur presets in image path; deferred | 15–20 min |
| M. Scenario runner | T: `src/services/benchmarkRunner.ts`, `src/services/benchmarkScenarios.ts` | Fresh local engine per scenario, fixed steps, real measured timing; 5 scenarios complete | 10–20 min |

Track Lab is the closest TypeScript reference, but its simulation sensor passes scalar beacon coordinates/intensity, not an image buffer. Its salt/pepper effect modifies beacon intensity and its Poisson effect is a Gaussian approximation. Its video tracker uses EMA/proportional commands rather than its simulation Kalman/PID. Its summary code excludes zero offsets, averages timing over the last 60 entries, and the simulation summary includes fallback example numbers. None of those behaviors were adopted. Inspect the [video tracker](https://github.com/sandhiyarv2-345/fsoc-track-lab/blob/3f5f13e7b6d543ecf3a8191f4a3bcae31aeabddf/src/services/videoTracker.ts), [sensor model](https://github.com/sandhiyarv2-345/fsoc-track-lab/blob/3f5f13e7b6d543ecf3a8191f4a3bcae31aeabddf/src/services/sensorModel.ts), and [simulation summary](https://github.com/sandhiyarv2-345/fsoc-track-lab/blob/3f5f13e7b6d543ecf3a8191f4a3bcae31aeabddf/src/services/simulationEngine.ts).

**Exact existing interfaces**

```ts
const engine = new TrackingEngine();
engine.reset(trajectory, seed);       // existing TrajectoryId, unsigned seed
engine.setDisturbance(patch);         // Partial<DisturbanceSettings>
engine.start();
const frame: FSOCFrame = engine.step(1 / 60);
const gray = engine.synth.gray;       // Uint8ClampedArray, 384*288

new BeaconDetector(width, height).detect(gray, gate); // Detection|null
estimator.predict(dt);
estimator.init(azDeg, elDeg);
estimator.update(azDeg, elDeg, snrDb, dt); // boolean accepted
estimator.noUpdate(dt);
controller.compute(dt, eAz, eEl, targetAzRate, targetElRate,
                   gimbalAzRate, gimbalElRate, integrate);
camera.integrate(dt, azCmdDegS, elCmdDegS);
```

Internal angular units are degrees and deg/s; existing `FSOCFrame` angular fields are millidegrees. Detector input is grayscale 0–255, one value per pixel, **not RGBA**. Video detector dimensions remain native. For the existing angular filter only, source coordinates map to camera coordinates as `(u + .5) * 384 / width - .5` and `(v + .5) * 288 / height - .5`. The original 6° × 4.5° FOV is explicitly an assumption for MP4 advisory commands, not calibration. Video lock means persistent accepted measurements, not proximity to the image centre.

**Added files**

- `src/lib/fsoc-scout/runner.ts`: lifecycle, existing-engine wrapper, five scenarios, automatic report save, post-hoc reference scoring.
- `src/lib/fsoc-scout/video-decoder.ts`: FFprobe timestamps and full-resolution FFmpeg grayscale stream.
- `src/lib/fsoc-scout/video-tracker.ts`: adapter reusing detector/Kalman/PID/camera; PTZ never alters recording pixels.
- `src/lib/fsoc-scout/metrics.ts`: defined metrics, null handling, CSV/JSON support. These corrected metrics are under API `summary`; legacy `frame.metrics` remains unchanged.
- `src/app/api/fsoc/scout/route.ts`: HTTP control, upload, telemetry, exports.
- `src/app/fsoc-lab/page.tsx`: plain controls, actual sensor preview, telemetry, downloads.
- `scripts/fsoc-scout-check.mjs`: executable numerical, decoding, replay and HTTP checks; generates test MP4s.

**Run and integrate**

```sh
cd ~/.gemini/antigravity/scratch/optitrack-research/OptiTrack-CLAUDE-FINAL
node node_modules/next/dist/bin/next dev --webpack --hostname 127.0.0.1 --port 3017
```

Open `/fsoc-lab`; choose **Start live simulation**, **Process MP4**, or **Run 5 scenarios**. Test files are in `scout-output/`. Direct CLI invocation avoids a pre-existing broken copied `node_modules/.bin/tsc` launcher. No dependency reinstall was needed.

All requests use `/api/fsoc/scout`:

| Request | Contract |
|---|---|
| GET | API capabilities, metric definitions and scenarios |
| POST JSON | `{"action":"simulation","durationSec":20,"realtime":true,"trajectory":"linear-pass","seed":20260902}` → run ID |
| POST `?action=video&name=beacon.mp4` | Raw MP4 bytes, `Content-Type: video/mp4` → run ID |
| GET `?id=ID&preview=1` | Live summary, latest sample, original simulation frame or video estimate/gimbal telemetry, grayscale preview |
| POST JSON | `{"action":"stop","id":"ID"}` |
| POST JSON | `{"action":"benchmark","durationSec":20}` → five scenario results |
| POST JSON | `{"action":"references","id":"FINISHED_VIDEO_ID","references":[{"frameIndex":0,"u":100,"v":120}]}` → rescored report; zero-based frame indices, exact matches only |
| GET `?id=ID&format=json` / `csv` / `summary.csv` | Full report / frame log / summary download |

Reports are automatically saved as `report.json`, `frames.csv`, `summary.csv` under the returned `reportDirectory` in the OS temp directory. Source uploads are removed after processing. Video limits: 256 MiB, 4 megapixels, 1–120 FPS, 600 seconds, 36,000 frames. Decoder uses encoded orientation (`-noautorotate`). Set `FSOC_FFMPEG`/`FSOC_FFPROBE` if binaries are outside PATH. Local single-process demo only: two concurrent runs, eight cached runs; process restart clears API sessions. This runner is not designed for serverless deployment.

**Verification**

- Full TypeScript check, scoped ESLint and Next production webpack build passed. Production build required network access for existing Google Fonts.
- `node scripts/fsoc-scout-check.mjs --http` passed: real HTTP start/stop, invalid inputs, upload, reports, five scenarios, reference scoring, deterministic replay, empty/missing measurements, zero-error inclusion, off-centre lock and dropout recovery.
- 15-second baseline: 900 frames; acquisition **1.967 s**; detected-centroid truth RMSE **0.0537 px** over 847 valid samples. Boresight RMSE is separately **23.50 px** over 848 detected frames, so it must not be substituted for centroid accuracy.
- Browser live run: 1,200 frames over 20 seconds, approximately **60 measured wall FPS**. Lock retention including acquisition **90.25%**; post-acquisition loss **0%** in this baseline.
- MP4 fixture: **90/90 frames**, 640×480 @30 FPS, acquisition **0.233 s**, reacquisition **0.333 s** after an injected nine-frame dropout. Reference-scored centroid RMSE below **0.3 px**; without sidecar truth it is **null**. Native 2000×2000 decoding/detection also passed (three-frame coordinate test, not a throughput claim).
- SHA-256 comparison: **zero changes to 79 pre-existing source/config files**. No orbital backend, G2, original dashboard/hook, detector, Kalman, PID, camera, or package manifest edits.

**Claude's next work, in order**

1. Wire the existing dashboard to API `frame`/`latest`/`summary` and report URLs, disabling its independent local loop while server mode is selected (20–30 min). Do not display legacy `frame.metrics.fps` as backend throughput.
2. Add circular and figure-8 entries in `src/sim/types.ts` and `src/sim/target.ts`, with matching analytic position/rates (20–30 min combined).
3. Add one optional image-disturbance seam between `ImageSynth.render` and `BeaconDetector.detect`; implement seeded salt/pepper, true Poisson and atmosphere presets there (40–60 min). Do not replace the detector to make a test look successful.
4. Test representative evaluator MP4s and supplied truth. Current detector retains a 64-component cap and 4.6px maximum blob sigma: dense impulse noise and 20px square beacons need characterization. The simulation remains 384×288, 6°×4.5°, 22°/s; required/default camera dimensions and 5–10°/s limits were not changed. AI remains absent.

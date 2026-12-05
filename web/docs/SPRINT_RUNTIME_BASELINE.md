# Runtime and visual baseline — 2026-09-20

Sprint start: 06:30:34 UTC (12:00:34 IST). All baseline observations preceded application-source changes or service restarts.

## Process identity

At 06:30:51 UTC `GET http://127.0.0.1:4010/health` returned PID **89164**, status **ok**, API revision **real-laser-p0-v1**, engine **fsoc-784fab90aeaec101**, zero active workers, and FFmpeg/ffprobe available. Independently hashing the source list used by `RunManager.initialize()` produced the same engine version. Compiled backend timestamps were 2026-09-20 around 05:30 UTC; the process loaded `.backend/backend/server.js` from the current final-base directory.

`lsof` confirmed frontend PID **75635** listening on **3017**, backend PID **89164** on **4010**, and separate backend PID **71039** on **4030**. All three CWDs pointed to `OptiTrack-WORK-20260920-0657`. No service was restarted during baseline inspection. The separate 4030 server and Claude processes were left untouched.

The browser dashboard at `http://localhost:3017/dashboard` displayed ONLINE and engine `fsoc-784fab90aeaec101`; report links for the selected run pointed to **127.0.0.1:4010**. Source API default is 4010. The separate 4030 listener is not the endpoint shown by this dashboard. `/api/openapi.json` returned the expected run/media/observations/video/SSE/benchmark paths.

These checks establish source identity and observed endpoint routing, not byte-for-byte proof of every loaded JavaScript module. The final supervisor rebuild and startup-token check supply the stronger current-build guarantee.

## Earth and Moon

The visually inspected canonical Earth is on the **Mission route `/`**. It is not the separate Video Mode virtual-gimbal scene. The Mission route imports `CodexSceneMount` without `telemetryMode`, which dynamically imports `src/components/three/codex/optitrackScene.js`. Video Mode passes `telemetryMode` and imports `telemetryScene.js`; its direction is driven by the selected backend observation.

Before changes, `diff -q` of `optitrackScene.js`, `diff -qr` of `world/`, and `diff -qr` of `public/` against `OptiTrack-3D-FINAL-RECOVERED` returned no differences.

Chrome screenshot inspection showed Earth day/night transition, illuminated cities, clouds, Sun glow, cyan optical link, orbit rings and labels **Survey Relay**, **OPTITRACK LLCD**, **DSN Beacon**, **Artemis II**, and **Asteroid**. The source includes active `EffectComposer`, `UnrealBloomPass`, and the final composer render path.

Assets in the canonical render:

- `public/textures/earth_day_4k.jpg`
- `public/textures/earth_night_4k.jpg`
- `public/textures/earth_clouds_2k.jpg`
- `public/textures/earth_normal_2048.jpg`
- `public/textures/earth_specular_2048.jpg`
- `public/models/llcd.glb`
- `public/models/dsn_70m.glb`
- `public/models/hubble.glb` (Survey Relay)
- `public/models/asteroid_bennu.glb`

Artemis is constructed by `createArtemisCraft`; it is not evidence that a separate Artemis GLB was loaded.

`OptiTrack-3D-FINAL-MOON/src/components/three/codex/world/moon.js` remains in the separate experiment. Its integration boundary is a Three.js world-object factory with update/dispose lifecycle and shared Sun direction. It is not imported by the current canonical Earth scene. No Moon files were copied into the final base during baseline inspection.

## Baseline video UI observation

The initially selected existing run `79ff5f99-710c-4289-95e3-7b7ad56450cf` showed 3840×2160 source → 1920×1080 analysis, source frame668 at22.235s, detection70.7%, lock40.0%, loss59.24%, mean reacquisition0.154s, compute30.2FPS, wall12.5FPS, mean compute latency33.12ms. This is **not** the fixed TRAIN benchmark used for sprint before/after comparison. It was already displayed; no sealed recording was opened or selected.

The workspace correctly distinguishes source/analysis dimensions, original/tracked views, uncalibrated geometry and PTZ bypass. One existing lifecycle row labels `source.width/height` as “Source” although these fields contain analysis dimensions; this display discrepancy does not alter pixels or tracking.

## Checkpoint

Initial branch: `main`; commit `7bc6ef5b3b29668951757b73e232a700fe784c19`; tag `OPTITRACK-PRE-SPRINT`. Git storage after the checkpoint: approximately18MiB. No untracked files remained immediately after checkpoint creation. Dependencies, generated builds/runs, candidate NDJSON, and sealed media/annotations were ignored deliberately. The sealed files were not read or added to Git.

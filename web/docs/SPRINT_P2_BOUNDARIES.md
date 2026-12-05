# P2 integration boundaries — no capability claim

This document records inspected integration points. It does not claim live capture, white-light tracking or integrated Moon support.

## Live camera

The installed FFmpeg advertises the AVFoundation input device, camera indices, resolution, frame rate and `drop_late_frames` (default true). Device enumeration/capture and real tracking were not established by this inspection.

Current flow is `runVideo()` → `probeVideo()` / `decodeColorVideo()` or `decodeVideo()` → `VideoTracker.process()`. `VideoTracker` already owns the deterministic detector, centroid, estimator, state and bounded advisory control. A live source must reuse it. There is no reason to duplicate these algorithms.

The MP4 decoder currently probes the complete finite file for source timestamps and then awaits each processing callback. That is not an appropriate live-source startup path. A future `FrameSource` contract must yield pixels, pixel format, sequence, capture/source PTS, elapsed time and interval, with resolution/orientation metadata. An MP4 adapter can preserve the current probed PTS exactly. A native AVFoundation adapter must consume the capture timestamps, maintain a bounded queue, record dropped frames and limit frame age; timestamps cannot be replaced with `seq / requested_fps`. Backpressure on an unbounded live source without a drop policy accumulates stale video and breaks observation/display correspondence.

Minimum implementation boundary:

- New source adapters beside `src/lib/fsoc-scout/video-decoder.ts`.
- Shared per-frame processing factored from `src/backend/worker.ts:runVideo`, using the existing `VideoTracker` unchanged.
- Explicit live lifecycle/configuration in `schema.ts`, `types.ts`, `manager.ts`, `server.ts`.
- Device discovery and start/stop APIs; no multipart upload of a never-ending MP4.
- A bounded live preview/observation transport and frame-ID matching in a live workspace. The existing recorded-video player cannot be treated as a live playback clock.

Native AVFoundation is the closest match to the current server-side decoder for this local macOS demonstration. Browser `getUserMedia` is appropriate for browser-owned camera permissions and selection but would require a new encoded media transport to the backend. Uploading uncompressed1080p frames from the browser is not a suitable default.

## White light

`VideoSchema.target_profile` and `VideoTracker` construction are the existing target-profile boundary. `green_laser` is explicitly color-dependent; `legacy` is a reference grayscale beacon detector and is not validated as a general flashlight detector. A white profile needs independent luminance/local-background contrast, compact-core geometry and temporal-association evidence, with distractor and saturation tests. The green profile must not be retuned to stand in for it.

Any future `white_beacon` profile must fail ML requests with `ML_MODE_UNSUPPORTED` until an artifact explicitly supports its feature distribution. A Mac camera torch is not assumed; the target is an external visible light source. No white-light performance is claimed here.

## Moon

The isolated experiment provides `world/moon.js:createMoon({radius, loadTexture, sharedUniforms, earthCentre})`, returning a group, surface, radius, occluder radius and update method. It loads `moon_color_4k.jpg` and `moon_normal_4k.jpg`; their provenance is recorded in the experiment's `MOON_ASSET_PROVENANCE.md`.

An additive integration must place a separate Moon group alongside Earth, reuse shared Sun/camera uniforms, register its update/disposal and optional label/picking, and preserve all existing Earth/world modules and assets. It must be compared visually and by renderer timing. Merely substituting the Moon experiment's scene for `optitrackScene.js` violates the preservation requirement.

Until those tests pass, the current Earth scene stays byte-identical to the recovered source and Moon stays isolated.

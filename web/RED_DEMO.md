# Red-light experimental profile

A separate working copy of the Mobile Camera Demo that adds a **red** optical
target profile to the existing live tracker. The original repository and both
existing Vercel deployments are untouched.

Live: <https://optitrack-red-demo.vercel.app/dashboard>

## What the red profile actually is

The live detector's every colour test reads channel 1 as "the target colour".
Feeding it an **analysis-only** `[G, R, B]` copy of each frame therefore points
the whole existing green pipeline at the camera's red channel, with every pixel
in exactly the same place.

```
camera → frame → [analysis copy: G,R,B] → existing detector → centroid
       → existing Kalman → existing state machine → existing virtual gimbal
       ↘ displayed unchanged
```

`RED_LIVE` is `GREEN_LIVE` plus one field (`analysis_channels: 'grb'`), and a
test asserts that nothing else differs. The reorder lands in a private buffer
inside `GreenLaserProfile`, so the caller's frame — the one the UI paints — is
never written. Nothing was trained, retuned or rewritten.

**This is not** ML-powered red detection, a retrained model, or a
hardware-validated optical measurement. Honest name: *red-light experimental
profile*.

## Small-laser fix

A real laser pointer is a much smaller dot than the synthetic blobs the profile
was first validated on, and it was unstable. Two measured causes, both fixed
without loosening a single threshold:

1. **Signal dilution in the downsample (dominant).** Red analysed at 320x240,
   box-averaged down from the 640x480 camera. A dot one or two camera pixels
   across has its excess over the background divided by up to four, and peak,
   dominance and contrast are exactly what the evidence score is built from. The
   dot survived as a candidate the detector then rejected on `evidence`.
   **Red now analyses at the camera's native 640x480** (`analysisSize`), 1:1 with
   the capture, so nothing is averaged away. Every other profile keeps 320x240.
2. **A redundant area gate on the bright core.** `core_min_area` was gating both
   the component *and* the saturated core inside it. A genuine small laser is a
   ~4 px component with a **1 px** peak, so the core test rejected it after the
   component had already passed. `core_min_px:1` (red only) splits the two: the
   component still has to clear 3 px, which is the gate that actually rejects
   sensor noise.

Measured on 84 small-spot scenes, identical pixels through both paths:

| | detection | mean centroid error |
|---|---|---|
| before — 320x240 downsampled, one area gate | 21.4% | 0.23 camera px |
| after — 640x480 native, split area gate | **92.9%** | 0.24 camera px |

On a real H.264 clip of a small moving dot: **4.4% detection and never locked →
82.8% and locks at frame 7**. Detector cost rose from ~0.9 ms to ~3.5 ms median
per frame, against a 33 ms frame budget.

No threshold changed: hue, saturation, dominance, contrast, SNR, compactness,
aspect and `evidence_min` are still GREEN_LIVE's values, and a test asserts it.
Lowering `core_min_area` to 2 instead *was* measured and rejected — it started
locking onto single-pixel red specks.

## Files changed

| File | Change |
|---|---|
| `src/sim/green-laser.ts` | `analysis_channels` + `core_min_px` options, `RED_LIVE`, private reorder buffer |
| `src/lib/fsoc-scout/analysis-size.ts` | **new** — per-profile analysis frame size, one source of truth |
| `src/lib/fsoc-scout/browser-frame-tracker.ts` | `red_live` in the profile map, size from the profile |
| `src/lib/fsoc-scout/cloud-tracker.ts` | `red_live` in the profile map and request schema, size from the profile |
| `src/app/api/cloud/track/route.ts` | `red_live` in the advertised profile list |
| `src/components/mission/HostedTrackingWorkspace.tsx` | red option, always-visible profile badge, profile-change reset |
| `scripts/fsoc-red-profile-check.mjs` | new check (see below) |

## Running it

```bash
npm run backend:build                      # compile the detector for the checks
node scripts/fsoc-red-profile-check.mjs    # red profile: synthetic, isolation, tracking, lifecycle
node scripts/fsoc-green-p0-check.mjs       # green regression
node scripts/fsoc-green-live-check.mjs
node scripts/fsoc-flashlight-check.mjs
node scripts/fsoc-cloud-tracker-check.mjs .backend

NEXT_PUBLIC_FSOC_HOSTED=1 npm run dev      # http://localhost:3000/dashboard
```

`NEXT_PUBLIC_FSOC_HOSTED=1` is what makes `/dashboard` open on the browser
camera path — the same path the deployment uses. Without it the dashboard opens
the local Fastify backend modes instead.

## Judge demo sequence

1. Open <https://optitrack-red-demo.vercel.app/dashboard> (mode opens on **Live camera**).
2. **Target → Red light — experimental.** The header badge turns red: `RED — EXPERIMENTAL`.
3. **Start my camera**, allow access.
4. Point the camera at the red target. The reticle locks; the badge reads `TRACKING`.
5. Centroid X/Y update under CENTROID; the green trail shows where it has been.
6. The blue circle under the reticle is the Kalman prediction.
7. Move the target slowly — telemetry, boresight sparklines and the virtual
   environment panel all follow.
8. Cover the target. State goes `DEGRADED`, then `LOST` past the coast limit.
9. Uncover it. State returns through `REACQUIRING` to `TRACKING`.
10. **Target → Green light.** Capture stops and every previous reading clears.
11. Start again with the red target still in view: the green profile finds
    nothing — `SCANNING`, 0% detection. Same pipeline, different physical input,
    genuinely different output.
12. Switch back to red and show it reacquire.

Keep **Candidate boxes (debug)** off for the demo and on if a judge asks to see
what the detector rejected.


## Expo settings

Measured, not guessed:

- **Point the laser at a matte, mid-tone or dark surface.** Detection is 100%
  for a surface the camera renders up to ~185/255 and collapses to 0% above
  ~195: a white wall under a spotlight is already near saturation in the red
  channel, so the laser adds no dominance and the detector correctly refuses it.
  If the only surface is white, dim the lights or angle away from the brightest
  patch.
- **Processing: On-device · fast.** The Vercel server option analyses about one
  frame per second and will not hold lock.
- **Candidate boxes (debug): off** for the demo, on if a judge asks what the
  detector rejected.
- Red analyses at 640x480, so the worker turnaround is ~16 ms rather than ~14 ms.
  Still comfortably inside a 30 fps budget.

## Measuring a physical laser run

The UI already records everything needed — no extra tooling:

1. Select **Red light — experimental**, start the camera, run the sequence.
2. Read live: tracking state, centroid X/Y, SNR, boresight history, analysed
   frames, Detection %, Lock retention %, Worker turnaround.
3. **Download JSON** for the per-frame rows (`state`, `detected`, `accepted`,
   `u`, `v`, `snrDb`, `processingMs`) plus the summary and the analysis size.

There is **no centroid ground truth** for a handheld laser, so the app reports
"Centroid truth error — Unavailable" rather than inventing an RMSE. Report
detection rate, lock retention, state transitions and latency; do not report
positional accuracy.

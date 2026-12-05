# OptiTrack — User Manual (SIH26169)

**Version:** Phase 4A, 2026-10-02.

**What OptiTrack is:** a virtual camera tracking system for the coarse alignment of mobile FSOC terminals.
- It renders a configurable PS26169 scene, or reads a benchmark MP4.
- It detects the beacon from pixels only, tracks it, and steers a virtual pan-tilt camera.
- Every run writes a performance log automatically.

**Scope:** everything in this manual is software. The optional phone + ESP32 gimbal rig is described separately (`hardware-tests/README.md`).

## 1. Installation

| Option | What you need | Status |
|---|---|---|
| **A. Portable package (macOS)** | Nothing: Node and FFmpeg are inside the folder | Built and tested 2026-10-02 in a clean environment on macOS 26 / Apple M2: fresh copy, empty home folder, `PATH=/usr/bin:/bin`, no network. Not tested on a second Mac or on Windows. |
| B. From source | Node ≥ 20 (tested 24.13.1), npm (network once), FFmpeg + ffprobe for MP4 | Tested on macOS |

**A. Portable package.**
1. Copy `OptiTrack-macos/` anywhere and double-click **`OptiTrack.command`**.
2. On another Mac, macOS may block an unsigned downloaded folder. Right-click → Open, or run `xattr -dr com.apple.quarantine OptiTrack-macos`.
3. On first launch, macOS verifies the bundled video libraries once. That took 10–18 s on the test Mac, and the launcher waits for it.

**B. From source:**
```sh
npm ci
node packaging/optitrack-launch.mjs        # builds and starts both, opens http://127.0.0.1:3017/dashboard
```

To build the portable package yourself: `node packaging/build-portable.mjs` writes `dist/OptiTrack-macos/`.

## 2. Starting and stopping

| Item | Value |
|---|---|
| Dashboard | http://127.0.0.1:3017/dashboard |
| Backend | 127.0.0.1:4010 |
| Network | Local only |
| Stop | Ctrl-C, or close the Terminal window: both stop |

- **Data and logs (portable):** `~/OptiTrack-data/` (set `OPTITRACK_DATA` to change it).
- **Port conflict:** if port 4010 or 3017 is taken, the launcher says so and exits.
- **Hosted demo:** https://optitrack-red-demo.vercel.app is a subset; see §8.

## 3. Dashboard modes (Mission Control)

| Mode | What it does |
|---|---|
| **Synthetic** (local only) | The full PS26169 scenario on the backend: virtual scene, moving target, virtual pan-tilt camera, disturbances, live statistics, automatic report |
| **MP4** | The Benchmark-2 input path in the dashboard. For the PS benchmark, use the **Benchmark Lab** (§4) or the local MP4 analysis with "PS square beacon" (§5). |
| **Real Camera** | Laptop or phone camera through the laser detector. It never steers hardware. |
| **Browser simulation** | The original in-tab engine (non-PS defaults: 384×288, 6×4.5°) |
| **CGT A/B** | Baseline and Dark-Horse side by side on identical seeds and physics |
| **Evidence** | Campaign results, failure replay, recompute & verify |
| **Gimbal (ESP32)** | Console for the optional rig (local link to `demo_phone.py --web`) |

## 4. Benchmark Lab (`/benchmark`) — PS Benchmark-2

The PTZ camera is bypassed, so the MP4 is the camera input. Every frame is analysed in the browser and nothing is uploaded.

1. **Select video:** pick a library recording, or choose your MP4 ("Benchmark MP4 (from the evaluator)").
2. **Target profile:** *Grayscale beacon (PS benchmark spot)* for evaluator footage, which is the default for an uploaded file. It uses the **PS benchmark path**:
   - analysis at the **native video resolution** (integer box factor only above 4.19 megapixels);
   - impulse-noise filtering in the detector's search region.
   Set **Beacon shape** (square or circle) and **Beacon size (video px)**, 5–20, the PS target parameters. Library recordings use the green-laser profile they were recorded with.
3. **Tracker:** Dark-Horse CGT (default here) or Baseline. "Run A/B" runs both on the same video. Both runs show an **analysed-input digest**; equal digests mean identical frames.
4. **Validate:** container, resolution, frame rate vs 30 FPS, frame count, timing, rotation and file identity are read from the file.
5. **Metrics and PS compliance:**
   - Acquisition, loss, reacquisition, lock retention, FPS and innovation/NIS.
   - Every value is tagged MEASURED / CALCULATED / NOT VERIFIED.
   - PASS appears only when a measured value meets the PS threshold.
6. **Ground truth (evaluation only):** after the run, "Load ground-truth reference" takes rows of `frame_index` (zero-based), `x`, `y` in video pixels, plus optional `visible`, as CSV or JSON. The tracker never sees it.
7. **Report:** Markdown + JSON + per-frame CSV.

**Measured on this build:**

| Condition | Result |
|---|---|
| 2000×2000 clean ground-truth video, in the browser | 300/300 frames, centroid RMSE 0.065 px (development video, Phase 3) |
| Same, packaged build | 600/600 frames, RMSE 0.071 px |
| Speed, 2000×2000, Apple M2, production build (Phase 4C FPS-1 pipeline) | **29.6–29.7 FPS end-to-end** on a quiet machine (the 30 fps source rate); 23.7 FPS under heavy concurrent load. Before FPS-1: 14.2 FPS idle. |

## 5. Local MP4 analysis (Synthetic tab → video panel, or the API)

- Choose **PS square beacon**, set the beacon size **in video pixels**, and choose the tracker. The tracker is always sent explicitly.
- The backend decodes with FFmpeg at the native raster and writes the normal performance log.
- Ground truth in the strict format (`ReferenceBundleSchema`: input SHA-256, native raster, exact timestamps) can be attached afterwards: `POST /api/runs/<id>/references`.
- **Measured (GT-1 eval-01, Apple M2):** 2000×2000 PS videos at 45–99 FPS end-to-end with Dark-Horse. Under PS-max, the baseline never locks and filters the full frame every time: 17–22 FPS. In the portable package, the sample `samples/gt-ps-v1/linear_clean.mp4` scores 100 % detection and 0.071 px RMSE against its truth file.

## 6. Parameter configuration (Synthetic tab, or JSON via the API)

Every run is one JSON configuration, validated by `src/backend/schema.ts`:
- `GET /api/config` returns the defaults and the schema.
- `POST /api/config/validate` checks a configuration.
- The PS profile is `"profile": "PS26169_COMPLIANCE"`.

**Scene, target and camera:**

| Group | Keys (defaults) and units |
|---|---|
| Scene / camera | `scene.width_px`/`height_px` (2000 px); `resolution` (640×480 px); `fov_deg` (4×3°); `fps` (30); monochrome FPA |
| Target | `target.shape` (square or circle); `target.size_px` (10; 5–20 px); `target.height_px` (optional rectangle); `target.initial_location` (random or position, scene px) |
| Motion | `motion`: linear, circular, figure8, random |
| Gimbal | `pan_rate_deg_s` / `tilt_rate_deg_s` (5–10 °/s, default 5); accelerations (°/s²) |

**Disturbances:**

| Group | Keys (defaults) and units |
|---|---|
| Sensor noise | `noise`: Gaussian `sigma` (**DN**, 8-bit grey levels, 0–20; the PS "20 pixels" is read as 20 DN); salt & pepper `probability` (fraction of pixels, 0–0.3); Poisson `photons_per_dn`. A list applies them in order. Read noise of 3.2 DN is always present. |
| Preprocess | `preprocess`: none, median3 (full frame), median3_roi (search region only, when impulse noise is seen) |
| Camera jitter | `jitter_px_per_frame` (0–20 px); `jitter_semantics`: excursion (independent ±J each frame) or bounded_step |
| Platform motion | `platform_motion.pattern` (none, linear, circular, random, figure8, spiral) and `amplitude_px_per_frame` (peak px per frame, 0–20; 0.5 Hz) |
| Vibration | `vibration`, level 0–1: main mode 0.075° × level (12 px × level at the PS IFOV); 4 modes 7.3–41.1 Hz plus noise |
| Turbulence | `turbulence`, level 0–1: angle-of-arrival σ 0.05° × level (8 px × level); scintillation; also raises read noise by (1 + 0.5 × level) |
| Gust | `gust`, level 0–1: kicks up to 0.55° × level, 0.75 s decay |
| Atmosphere | `atmosphere` (clear, haze, fog, rain, low_light), or `atmosphere_contrast` (gain 0.05–1) + `atmosphere_veil_dn` (0–80 DN) |
| Occlusion / glint | `occlusion.start_s`, `.duration_s` (s); `glint` (on/off) |

**Detector and tracker:**

| Group | Keys (defaults) and units |
|---|---|
| Detector smear tolerance | `detector_smear_tolerance_px` (0–40 px). **GUI default: "Derived from slew"** = ceil(0.6 · (slew + 1.1 °/s) · px-per-degree / fps) + 2, which is 22 px at 5 °/s and 38 px at 10 °/s. The API default stays strict (absent). |
| Tracker | `tracker_policy`: baseline (absent = baseline) or cgt. `cgt.*` overrides (snake_case). **GUI default search with CGT: lawnmower** (`cgt.cold_search`). |

**Why the smear and search defaults changed** (Phase 4A, a pre-registered A/B over 3,168 SIMULATED runs; `docs/phase4a/acquisition-ab/AB_RESULTS.md`):
- With the strict gate, a scanning camera smears the 10 px beacon by about 16 px and rejects it. **1 of 132 runs acquired at 5 °/s.**
- **Derived smear:** cuts the restricted-mean acquisition time by **5.3 s** [4.7, 5.9].
- **Lawnmower (CGT):** cuts it by a further **3.9 s** (5 °/s) and **4.5 s** (10 °/s). It acquired 100 % of runs within 15 s.
- No false locks in any arm.
- **Acquisition within 2 s from a random start is still rare: 14 % of runs at 5 °/s.** The derived ceiling for any blind search is 45 % at 5 °/s (§10).

## 7. Reports and logs

See **`docs/PERFORMANCE_LOG.md`** for every field, definition and unit, with a real example. Summary:

| Run type | Output |
|---|---|
| Every simulation, MP4 or camera run | `runs/<id>.json` + per-frame CSV/NDJSON |
| Campaign folders | `plan.json` (pre-registration), raw per-frame logs, `results.json`, `summary.md`, `failures.json`, `verify.json` |

## 8. Hosted demo vs local

| | Hosted (Vercel) | Local / portable |
|---|---|---|
| Configurable PS simulation (Synthetic) | no | yes |
| Benchmark Lab | yes (the deployed build predates the Phase 3/4A corrections) | yes |
| Automatic run reports | Benchmark Lab only | every run |
| Evidence recompute and replay | static export | full |

## 9. Command-line tools

| Tool | Purpose |
|---|---|
| `node scripts/fsoc-darkhorse-campaign.mjs --grid FILE --seeds SET --out DIR [--jobs N]` | Paired campaign. Writes `plan.json` (pre-registration) first and refuses unpaired arms. |
| `node scripts/fsoc-darkhorse-verify.mjs DIR` / `fsoc-darkhorse-replay.mjs DIR RUN_ID` | Recompute & verify / deterministic replay |
| `python3 benchmarks/gt-ps-v1/render.py` + `verify.py`, `node scripts/fsoc-gt-benchmark.mjs` | Independent ground-truth benchmark (README) |
| `node scripts/fsoc-darkhorse-check.mjs`, `fsoc-phase1a/1b-check.mjs`, `fsoc-benchmark-check.mjs` | Test suites |

## 10. Known limits (measured; see `docs/SIH26169_FINAL_REQUIREMENTS_STATUS.md`)

**Acquisition ≤ 2 s from a random start:**
- Met in 9–22 % of simulated runs at 5 °/s, depending on the seed set (20.5 % pooled over 128 seeds; Phase 4C).
- Once the target is first visible, CGT locks within 2 s in 91–99 % of runs. The limit is search coverage plus a ≈ 1.1 s detection-to-lock handover.
- No blind search can exceed about 45 % of the screen in 2 s at 5 °/s (DERIVED). At 10 °/s the ceiling is 82 %.
- **Search speed:** the cold search sweeps at the actuator limit by default. In simulation, a slower commanded sweep acquired sooner under noise:
  - 8 °/s instead of 10 °/s at σ 10 DN: RMST 5.2 vs 11.5 s;
  - 4 °/s at σ 20 DN.

  The API's `cgt.search_speed_deg_s` sets it. It is EXPERIMENTAL and not a default (`docs/PHASE4C_ACQUISITION_MODEL_RESULTS.md`).

**Other limits:**
- **PS-max disturbance on video:** target loss is 12–71 % on the GT-1 PS-max videos (eval-01, eval-02, eval-03), above the 5 % limit. Experimental full-frame re-entry options reached < 5 % on most PS-max videos, but added false-lock frames, so they are not promoted (`docs/phase4c/results/EXP_A_EVAL03.md`).
- **Strong motion blur on video:** with default options, detection is 1.5–21 % on the GT-1 blur videos (eval-01 to eval-03). A declared 24 px smear raises it to 80–100 % (44 % on the blur + PS-max video). That setting is available only in the benchmark harness (path `ps-benchmark-local-smear24`), not in the GUI, because it made another PS-max video worse and so failed its promotion rule (eval-02). Its photometry-conditioned variant (B2) failed the same way on eval-03.

## 11. Safety

- Never point a laser at people, eyes, vehicles, aircraft or a camera lens.
- Recorded MP4 input never steers anything. The Real Camera mode does not move hardware.
- Rig tests follow `hardware-tests/README.md`: operator at the E-STOP, no firmware flashing by any script.

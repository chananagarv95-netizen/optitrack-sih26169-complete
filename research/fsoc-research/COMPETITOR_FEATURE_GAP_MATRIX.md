# Competitor Feature Gap Matrix (SIH26169)

Date 2026-09-29. **Not a ranking.** Sensor geometry, truth access, metric definitions and time bases differ between teams, so their numbers are not comparable as a league table.

Sources: 23-Sep source audit of 8 repos (national study §4–5), the 29-Sep independent sweep of ~50 repos and 12 videos ([_raw/INDEPENDENT_GITHUB_YT_FINDINGS.md](_raw/INDEPENDENT_GITHUB_YT_FINDINGS.md)), and OptiTrack's own code/evidence.

**Key:** **I** implemented in code (read) · **V** seen working in the team's video · **R** README/docs claim only · **E** experimental, partial or with a stated limitation · **T** truth leakage found in code for this capability · **N** not found · **?** not inspectable (no repo / no video). "Not found" means not in the inspected snapshot. A single keyword hit is recorded as **?**, not as an implementation. Truth isolation is marked **I** only where it was confirmed; unconfirmed is **?**.

Columns: **OT** OptiTrack-web · **AX** AstraLock-X (Pranavsingh431) · **AT** Atulya (AtulyaSRawat18) · **HZ** HORIZON (Black-Cat-23) · **AS** Asteria (soham-salunkhe) · **FT** FSOC Track Lab (sandhiyarv2-345) · **KJ** IRODOV (ThatKJ/FSOC) · **OB** Orbi (sakilahmed-git) · **SK** Astrionics (sakshamshaurya40-code) · **BL** BeamLock (video only) · **AQ** ASTRAQ (rangala-nithin15) · **RX** RADIX (Rish-011) · **MK** Manishkumar4652.

## 1. Matrix

| Capability | OT | AX | AT | HZ | AS | FT | KJ | OB | SK | BL | AQ | RX | MK |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Pixel detection feeding the loop, truth isolated | I | I V (enforced 5 ways) | ? | ? | **T** (truth-cued slew) | ? (truth az/el shown in pipeline panel) | ? | **T** (truth fallback) | I (pixels → KF) | ? | I (separate truth scoring) | ? | **T** (truth-matched association) |
| Kalman filter with covariance | I | I | I | I | I | I | I | N | I | V | I | I (EKF) | I |
| Multiple estimators / IMM | N | I V (IMM CV/CA) | I (KF/EKF/UKF) | I (IMM-EKF) | N | N | N | N | N | ? | N | N | N |
| NIS gating | I (per axis, 25) | I V (χ², live NIS) | I (25) + NIS/NEES metrics | I | ? | N | ? | N | N | ? | I | ? | ? |
| NIS used for adaptation / consistency | N | I (`maxMeanNis` handoff gate) | I (metrics) | I (NIS-adaptive Q) | N | N | N | N | N | ? | N | N | N |
| Separate physical-plausibility identity gate | N (in OptiTrack-HW only) | E (angular radius gate) | ? | ? | N | N | ? | N | N | ? | ? | ? | N |
| Adaptive measurement noise for jitter | N | N | E (adaptive KF) | N | N | N | N | N | N | ? | N | N | N |
| Uncertainty shown to operator | E (circular gate) | V (1σ numeric, NIS) | I (image ellipse) | R (covariance-ellipse screen) | N | N | N | N | N | N | N | N | N |
| Search pattern | I (expanding spiral) | I (FOV boustrophedon) | I | I (spiral) | I (sweep→raster) | I (spiral) | N | N | I V (spiral) | V (FOV-tiled raster) | I (spiral, coverage-tested) | I (spiral) | E |
| Search driven by posterior / covariance | N | I V (Mahalanobis prior, RECOVER local search) | I (covariance-fed) | ? | N | N | N | N | N | N | N | N | N |
| Search drawn on screen | N | E (ring in repo screenshot) | ? | ? | N | N | N | N | V (trail) | V (tiles) | ? | ? | N |
| Explicit recovery state | I | I V (RECOVER) | I | I | I V (REACQUIRING) | I | I | N | E | V | I | I (7-state) | I |
| PS noise types S&P / Gaussian / Poisson | I (all) | E (no S&P; Poisson approximated) | ? | I (S&P) | I (all) | I (all) | E (S&P, Gauss) | ? | I V (all) | V (stress) | I (all) | I (all) | ? |
| Lock held at PS-max jitter ±20 px | **N (measured: no lock ≥ ±10)** | ? | ? | ? | ? | **N (own notes: 0 %)** | ? | ? | ? | ? | ? | ? | ? |
| MP4 input bypassing PTZ | I (PTS, native coords) | N | N | I | I V | I V | E (export only) | ? | E (button) | R (slide) | I | I | N |
| MP4 scored against independent truth | I (reference import, null without truth) | N | N | ? | N (error vs centre) | ? | ? | ? | N | R (slide) | I (acceptance card vs truth) | I (video GT) | N |
| Sealed held-out real footage | I (3 clips, frozen protocol) | N | N | N | N | N | N | N (real e-STURT parsed, not scored) | N | N | N | N | N |
| Live PS-threshold card | I (scoped compliance status, U-02) | N | N | ? | V | V (pre-check) | ? | N | V | N | R | ? | N |
| Pre-run feasibility / trackability | N | N | N | R (robustness envelope) | N | V (heuristic) | N | I (envelope surrogate) | N | N | N | N | N |
| Analytic PS feasibility label per run | N (T1-D) | N | N | N | N | N | N | N | N | N | N | N | N |
| Pre-registered / paired benchmark | E (single-seed diagnostics, frozen Phase 2 protocol) | I V (AstraBench, fingerprints) | I (paired Monte Carlo) | I (Monte Carlo) | N | V (same-seed 3-algorithm) | I (11×5-seed ablation) | I (held-out seeds) | N | V (matched-seed slide) | ? | R (VALIDATION.md) | E |
| Recompute summary from raw logs | E (hashes, evaluator refuses changed inputs) | V ("Recompute & verify") | ? | ? | N | N | ? | N | N | N | ? | ? | N |
| Deterministic replay | I | R (Replay "FUTURE") | I (replay test) | R ("failure replay") | N | N | ? | N | N | N | ? | ? | N |
| Failure replay shown | N (replay exists; no one-click failure jump) | N | N | R | N | N | N | N | N | N | N | N | N |
| Automatic performance report | I (JSON/CSV/NDJSON) | I V (events/telemetry/evaluation) | I | I (PDF) | I V (CSV/JSON/PDF) | I V (CSV/PDF) | I (42-col CSV) | I | I V | V (CSV/JSON + Streamlit) | I | I (PDF) | E |
| Standalone executable | **N (DEL-01 FAIL)** | I (Tauri) | ? | I (installer) | I V (Windows installer) | N (web) | ? | N | N | N | N (web) | I (PyInstaller) | N |
| Tests / CI | I | I (CI, 3 OS) | I | I (pytest) | I | E | I (ctest + Playwright) | I | E | ? | I (vitest) | I (29 pytest) | E |
| Physical hardware in the loop | N (OptiTrack-HW software-only so far) | N | N | N | N | N | N | N | N | N | N | N | R |
| Live webcam path | I | N | N | ? | N | N | N | N | N | N | N | N | E |
| Coarse→fine handoff flag | N | I V (HANDOFF READY) | ? | ? | N | V ("hand-off ready" log) | ? | N | N | V (mock fine handoff) | ? | ? | N |
| Coded / modulated beacon identity | N | I V | N | N | N | N | N | I (FFT blink) | N | N | N | N | N |
| Learned detector / verifier | E (verifier SHADOW) | N | E | E (YOLOv8n) | E (YOLO adapter, no weights) | E (ONNX CNN) | I (TinyBeaconNet) | I (GBM) | N | V (YOLO + classical fusion) | ? | E (ONNX) | E (YOLO) |
| Disturbance estimation (DOB / ESO) | N | N | N | I (ADRC-ESO) | N | N | N | I (spectral estimator) | N | N | N | N | N |
| 3D scene | I (cosmetic) | V (twin) | I | R (Unity mirror) | V | V | N | I | N | N | I | N | I |

## 2. Where OptiTrack is behind (honest)

| Gap | Who has it | Matters for | Stack response |
|---|---|---|---|
| Standalone executable | AX, HZ, AS, RX | DEL-01 (only FAIL row) | Step 1 packaging |
| Posterior-driven search | AX, AT | PS-19, technical evaluation | T1-C |
| Adaptation from NIS | HZ (adaptive Q), AX (handoff gate) | PS-18/23 | T1-A — and ours adapts R for jitter, which is the measured failure |
| On-screen uncertainty | AX (numeric), AT (ellipse) | technical evaluation | T1-A ellipse + NIS band |
| Pre-registered benchmark, recompute-and-verify | AX | credibility | fold into T1-E |
| Handoff readiness | AX, BL, FT | background of the PS | T2-1 (parity only) |
| Multiple estimators / IMM | AX, AT, HZ | optional | stays experimental; no measured need yet |

## 3. Where OptiTrack is already ahead (keep and show)

| Strength | Why it counts | Competitors with it |
|---|---|---|
| Truth-isolated perception, stated and tested | Three competitors leak truth (AS, OB, MK) | AX, AT, AQ also isolate |
| MP4 path with PTS, native coordinates and null-without-truth scoring | Benchmark-2 is 30 % | AQ, RX partly; TelePAT (video) states the same residual/truth distinction |
| Sealed held-out **real** footage with a frozen evaluator | No other team scores real recordings against frozen labels | none found |
| Live-camera path + real laser recordings | 0 / 12 videos show a live camera | none in videos |
| Deterministic replay | Needed for failure replay | AT (test), others "future" |
| Scoped, non-fabricated compliance status in the GUI | Competitor cards show PASS at 7 FPS or LOCKED at 55 px | AS, SK, AQ have cards |

## 4. Nobody has (inspected snapshots and sampled video frames)

- A measured lock at the PS's maximum jitter. FSOC Track Lab's own notes say 0 % at 20 px; OptiTrack's diagnostics show no lock at ±10 px and above.
- An **analytic** per-run statement of whether a PS threshold is reachable (FSOC Track Lab's pre-check is a benchmark-calibrated heuristic; HORIZON/Orbi have envelopes, not per-run labels).
- One-click replay of a benchmark failure.
- A run-time explanation of *why* lock was lost.
- A physical pan-tilt closed loop.

These five are what the dark-horse stack targets (T1-A/B/D, T2-6, T2-3), after the delivery blockers.

# Dark-Horse Implementation Roadmap

Date 2026-09-29. **Plan only — nothing here has been started.** Effort figures are rough allocations for one focused developer, not promises. Feature definitions: [OPTITRACK_DARKHORSE_STACK.md](OPTITRACK_DARKHORSE_STACK.md) §7–9. Metrics and statistics: [DARKHORSE_EVIDENCE_PLAN.md](DARKHORSE_EVIDENCE_PLAN.md).

## Change to the requested ordering, and why

The requested order was 0 preserve → 1 hardening → 2 uncertainty → 3 supervisor/reacq → 4 qualification/envelope → 5 actuator → 6 ML → 7 evidence/demo. Two changes follow from the dependency chain the evidence shows:

1. **The paired-A/B harness and the analytic envelope move forward into Step 1.** Steps 2–3 change behaviour; without a harness that runs baseline and candidate on identical disturbance streams, and without a label saying which failures are physically unavoidable, there is no way to show that Steps 2–3 helped rather than moved failures around. The empirical *boundary explorer* stays in Step 4.
2. **Delivery artefacts (DEL-01 executable, manual, report) start in Step 1, not Step 7.** DEL-01 is the only FAIL row in the matrix; packaging a Next.js + Fastify + FFmpeg app is the item most likely to surprise late.
3. **Step 5 (OptiTrack-HW) runs as a parallel track** — it shares no code with the web engine and does not block the PS submission.

```
Step 0 ─► Step 1 (harness + envelope + hardening + packaging start)
              │
              ├─► Step 2 (T1-A uncertainty spine) ─► Step 3 (T1-B lock, T1-C search) ─► Step 4 (campaign, explorer, held-out once) ─► Step 7
              │                                                                                                              ▲
              └─► Step 6 (ML stays shadow; re-evaluate on new dev labels) ───────────────────────────────────────────────────┤
Step 5 (HW bench, parallel) ──────────────────────────────────────────────────────────────────────────────────────────────────┘
```

---

## STEP 0 — Preserve the current working system (≈ 0.5 day)

- New APFS clone of `~/Projects/OptiTrack-RED-DEMO-phase2-20260925T194354Z` for dark-horse work; the phase-2 clone and the original stay untouched (same practice as Phase 2).
- Commit or tag the current uncommitted Phase 1A/1B/2/2.5 state so "baseline" has a hash (today HEAD `f310d486` plus a large uncommitted diff).
- Record the engine fingerprint, config hash, and the Phase 1A (9/9) and 1B (13/13) regression results as the baseline gate.
- OptiTrack-HW: keep `SOFTWARE-FINAL-SOFTWAREONLY` and its zip frozen; new work in a sibling folder, as the release notes already do.

**Exit:** baseline reproduces its saved non-timing hashes. **Stop rule:** none may proceed until this passes.

## STEP 1 — PS / benchmark hardening + measurement harness (≈ 4–6 days)

| Work | Files | Exit evidence |
|---|---|---|
| T1-E skeleton: paired runner over the PS grid with separate exogenous random streams per disturbance; Clopper–Pearson intervals; failure list with run IDs | `scripts/fsoc-ps-check.mjs`, `src/lib/telemetry/validationHarness.ts` | Baseline campaign report (this is the "before") — failures included |
| T1-D analytic envelope module + panel + report field | new `src/sim/envelope.ts`; `LiveBackendConsole.tsx`; report schema | Unit checks reproduce the hand numbers (9163.6 px, 0.0625°/10 px, 16.3 px floor at J = 20) |
| Impulse-noise robustness at ≥ 20 FPS: ROI-only median + impulse-fraction switch | `src/sim/detector.ts` preprocess path | salt-raw no longer selects a distractor; core FPS ≥ 20 on the reference Mac |
| Close PS-10/22–25 semantics gaps the matrix lists (rectangular 5×20 targets, jitter excursion vs displacement, brightness/contrast controls) | `schema.ts`, `imageSynth.ts`, `disturbances.ts` | matrix rows re-evaluated |
| DEL-01 packaging spike (one-command launcher bundling Node + FFmpeg, or Electron/Tauri wrapper) | new `packaging/` | clean-machine start documented |
| Manual + report skeletons | `docs/` | outlines exist, filled in Step 7 |
| New development labels for real video (saturated-core definition, human spot check of the Phase 2.5 40-frame review set) | `datasets/` (not sealed) | label audit passes; **sealed clips untouched** |

**Stop rule:** if the baseline campaign shows a failure class not covered by T1-A…C, add it to the plan before writing Step 2 code.

## STEP 2 — Uncertainty spine: T1-A (≈ 3–5 days)

- Port the physical-plausibility gate and manoeuvre covariance inflation from `SOFTWARE-FINAL-SOFTWAREONLY/tracker/state_machine.py` into `src/sim/estimator.ts`.
- Joint pre-gate 2-DOF NIS; joint axis acceptance; bounded windowed R̂; consistency monitor; ellipse output.
- Same policy in `src/lib/fsoc-scout/video-tracker.ts`.
- UI: NIS band chart, R̂, decision chip, ellipse gate.

**Exit:** jitter sweep (0–20 px × 20 seeds) paired against Step 1 baseline; false-lock count not worse; nominal regressions within tolerance. **Stop rule:** if adaptive R̂ improves acceptance but raises false locks, cap `r_max` lower and re-run; do not loosen the identity gate.

## STEP 3 — Supervisor + reacquisition: T1-B, T1-C (≈ 3–5 days)

- Time-based dwell; estimate-based lock; PREDICT-style miss tolerance in the MP4 path; reason codes shared by SM, report and UI (T2-5 folds the derived display supervisor into these).
- Keep the posterior at coast expiry; WARM ellipse-bounded spiral vs COLD FOV-spaced spiral; predicted time-to-cover.

**Exit:** paired occlusion and cold-start strata (evidence plan E3/E4). **Stop rule (from the prior mentor study):** if covariance-bounded search does not beat predicted-centre spiral with an interval excluding zero, ship predicted-centre spiral and report the negative result.

## STEP 4 — Qualification / failure envelope (≈ 3–4 days)

- Full T1-E campaign on the frozen Step 3 build; feasibility label on every cell; contradiction check.
- T2-4 boundary explorer along two axes (jitter × target rate; outage × q) with confirmation runs on unseen seeds.
- **One** confirmatory evaluation on sealed real_0009–0011 with the frozen evaluator (paired against the Phase 2 baseline numbers).
- Update the compliance matrix rows PS-16…20, B2-03/04 from PARTIAL to MEASURED-with-population (only where supported).

**Exit:** campaign report + envelope map + held-out table. **Stop rule:** no "PASS" without a declared population and interval.

## STEP 5 — Actuator-aware real-world layer, OptiTrack-HW (parallel; hardware-gated)

Order is already written in `SOFTWARE-FINAL-SOFTWAREONLY/FINAL_SOFTWARE_STATUS.md` "Remaining work": flash Codex firmware → bench bring-up 1–5 → servo calibration → `servo_setup.py characterize` → `calibrate.py s t w` → stationary → slow → moderate laser. Only then:

- replace ASSUMED servo/latency values with measured ones;
- raise `lead_fraction` 0.25 → 0.5 while watching a stationary laser for oscillation (guarded by `test_stable_across_servo_dynamics`);
- calibration self-check: validate a profile on a different motion; refuse a profile whose residual fails.

**Exit:** measured end-to-end latency, stationary-laser RMS, one recorded physical closed-loop run with the same report schema. **Stop rule:** if bring-up is not complete a week before the demo, the demo uses software only; the rig is shown powered off with its measured characterisation, never as a claimed closed loop.

## STEP 6 — Justified ML / verification (≈ 1–2 days, evaluation only)

- Keep the verifier in SHADOW. Re-evaluate it on the **new** dev labels (the old ones were proven invalid in Phase 2.5 and it was trained on them).
- Promote to ACTIVE only if recording-level held-out evidence shows fewer false locks with no recall loss; otherwise document the negative result. No new models.

## STEP 7 — Evidence + demo integration (≈ 3–4 days)

- Split-view A/B page (same seed, baseline vs CGT) — the only new screen.
- Envelope panel, NIS band, ellipse, reason codes wired into the existing dashboard.
- Technical report (10–15 pp) with the campaign, envelope and held-out tables; user manual; packaged executable tested on a clean machine.
- Rehearse [DARKHORSE_DEMO_FLOW.md](DARKHORSE_DEMO_FLOW.md) with the fallback paths.

**Exit:** every demo screen maps to an implemented capability and a report row.

---

## Files expected to change (web engine)

`src/sim/estimator.ts`, `src/sim/stateMachine.ts`, `src/sim/perception.ts`, `src/sim/engine.ts`, `src/sim/controller.ts` (SpiralSearch), `src/sim/config.ts`, `src/sim/detector.ts` (ROI median), new `src/sim/envelope.ts`, `src/lib/fsoc-scout/video-tracker.ts`, `src/lib/telemetry/validationHarness.ts`, `src/lib/telemetry/supervisor.ts` (fold into reason codes), `scripts/fsoc-ps-check.mjs`, `src/components/mission/{LiveBackendConsole,CameraView,TelemetrySpark,ValidationLabPanel}.tsx`, backend report schema.

## Do not touch

Truth boundary in `engine.ts`; sealed held-out data and freezes; Phase 1A/1B/2 evidence folders; CAD and `FINAL-DESIGN-2*`; OptiTrack-HW release folder; the Codex firmware core (`ControlCore.cpp` hash-checked).

## Total

Steps 0–4 + 7 ≈ 17–25 focused days for the web submission; Step 5 in parallel, hardware-gated; Step 6 ≈ 1–2 days. If only ~2 weeks remain: Step 0, Step 1 (harness, envelope, packaging), Step 2, Step 3 simple form (predicted-centre spiral), a reduced Step 4 campaign, Step 7.

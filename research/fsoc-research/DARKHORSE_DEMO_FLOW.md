# Dark-Horse Five-Minute Judge Flow

Date 2026-09-29. Proposed script. Each screen is marked:
**EXISTS** — in OptiTrack-web today (path given) · **AFTER T1-x** — shown only once that Tier 1 item is built and passes its evidence gate · **FALLBACK** — what to show if the live step misbehaves.

Rule: no screen may show a number that is not in a saved report of the build being demonstrated. If a T1 item is not finished, its segment is replaced by the EXISTS alternative listed — never by a mock.

The PS allows 10–15 minutes for functional verification; this 5-minute spine is the part that carries the story. Remaining time goes to the mandatory-function checklist (motions, sizes, noise types, atmosphere presets, MP4 input) run from the same dashboard.

---

## 0:00–0:30 — Problem and architecture

- **Show:** one slide: PS chain *observe → acquire → estimate → keep in FOV*, mapped onto OptiTrack's loop: pixels → detector → **two-gate** association → KF with consistency monitor → supervisor → PID+FF → rate-limited gimbal; MP4 bypass beside it. Mark the truth boundary: scorer truth never enters the loop.
- **Say (≈ 20 s):** "Most trackers fail not because they cannot see the beacon but because they stop believing it. We measured that in our own system and fixed it — and we tell you before each run whether the PS threshold is physically reachable."
- **Backed by:** `engine.ts` truth boundary (EXISTS); gap-analysis numbers (EXISTS).

## 0:30–1:30 — Live acquisition and tracking

- **Show:** dashboard Simulation, PS profile (640×480, 4°×3°, 5°/s, 10×10 square, figure-8). **Envelope panel first** (AFTER T1-D): PS-16 acquisition row green for this start, jitter floor 0 px, max trackable rate. Press Run: SCANNING → ACQUIRING → TRACKING with timestamps; gate ellipse, prediction ring, trail; live acquisition time, error, FPS.
- **Judge interaction:** judge picks the initial target location; envelope recomputes feasibility before Run.
- **EXISTS alternative:** same run without the envelope panel (`/dashboard`, `LiveBackendConsole.tsx`).
- **FALLBACK:** open the saved run of the same seed in dashboard history.

## 1:30–2:30 — Disturbance, occlusion, recovery (the A/B moment)

- **Show:** split view, same seed and same exogenous streams (AFTER T1-A/B, T1-E harness). Judge sets jitter to ±10 px/frame.
  - Left, frozen baseline: detections drawn but rejected (red decision chip), never locks — matching `jitter-10.json`.
  - Right, CGT: decision chip `ACCEPT_NOISE_ADAPT`, R̂ rises toward ≈ J²/3, NIS trace returns into the χ² band, lock declared on the estimate; error sits at the jitter floor the envelope printed before the run.
- Then occlusion 1 s on the right pane: DEGRADED `DROPOUT`, prediction coasts, ellipse grows, reacquisition after visibility returns shown in seconds.
- **EXISTS alternative:** single-pane failure-injection console (`FailureInjectionPanel.tsx`) with occlusion and recovery; show the historical jitter failure honestly as a known limitation.

## 2:30–3:30 — Uncertainty, prediction, search

- **Show (AFTER T1-C):** long occlusion (3 s) with target manoeuvre. SCANNING shows sub-reason `SEARCH_WARM`: the search path sweeps the propagated ellipse, not a fixed spiral; time-to-cover displayed; on expiry → `SEARCH_COLD` FOV-spaced spiral. Reacquired → reason `REACQUIRED_WARM` with time.
- **Say:** "The search area is the filter's own uncertainty — and we checked that uncertainty is honest: here is the fraction of NIS windows inside the band, and the ellipse coverage across 20 seeds."
- **EXISTS alternative:** current coast → spiral behaviour with its measured 1.033 s on the 1 s dropout.

## 3:30–4:30 — Failure boundary and qualification

- **Show (AFTER T1-D/E):** envelope map for the default config: region of the 2000×2000 screen from which ≤ 2 s acquisition is geometrically possible (DERIVED ≤ 45 % for a cold random start at 5°/s), jitter-floor curve crossing 10 px near J ≈ 12 px, warm-search horizon. Overlaid: campaign outcomes as feasible-pass / feasible-fail / infeasible, with intervals.
- **Judge interaction:** judge clicks any red cell → the run opens at its first failing frame with its reason code (T2-6 "jump to failure"; without it, open from run history).
- **EXISTS alternative:** Validation Lab 12-trial suite (`ValidationLabPanel.tsx`) and the Phase 0 scenario table with PASS/FAIL/NOT VERIFIED.

## 4:30–5:00 — Evidence, report, Benchmark-2

- **Show:** auto-generated performance report (duration, FPS core/wall, acquisition, mean/max error, lock retention, processing time — the PS DEL list) with config/source hashes and the feasibility label; then MP4 mode on a recorded clip: Original vs Tracked, candidate boxes on demand, and the held-out table (truth-verified lock retention before/after, evaluated once).
- **Show (AFTER T1-E):** one "recompute & verify" click that regenerates the summary from the raw per-frame log and reports zero differences.
- **Say:** "Every number you saw is in this file, reproducible from this hash; the held-out clips were never used for tuning."
- **EXISTS:** reports JSON/CSV/NDJSON (`LiveBackendConsole.tsx` REPORT), MP4 workspace (`VideoTrackingWorkspace.tsx`), Phase 2 held-out table.

---

## Questions to be ready for (from the three mentor lenses)

| Likely question | Answer comes from |
|---|---|
| "Isn't adaptive R just hiding errors?" | E1 false-lock counts + truth-verified retention beside state retention |
| "How do you know the covariance is right?" | seed-level NIS/NEES table; ellipse coverage at 50/90/99 % |
| "Why can't you meet ≤ 10 px at ±20 px jitter?" | envelope: per-frame floor 16.3 px RMS if error is measured in the jittered frame; state the definition we used |
| "Is the recorded video steering anything?" | No — MP4 path bypasses PTZ; commands are advisory (FINAL_DEMO.md) |
| "What is AI here?" | Classical CV + estimation by design; ML verifier in SHADOW with its measured status; say why |
| "Did you tune on the test clips?" | freeze timeline and hashes (Phase 2 README) |
| "Physical hardware?" | OptiTrack-HW status only as measured; if not brought up, say "not verified on hardware" |

## Lessons from the 12 competitor videos (see COMPETITOR_VIDEO_INSIGHTS.md)

- What judges will already have seen elsewhere: PASS/FAIL cards, confidence gauges, 3D twins, spiral/raster trails, recovery after a forced loss, same-seed algorithm comparisons. Showing these is parity, not distinction.
- What none of the 12 showed: a lock held at PS-max jitter, a failure replay, a live camera, hardware, calibration, a covariance-bounded search region, a run-time reason for a lost lock. Spend the minutes on these (segments 1:30–4:30).
- Traps seen: LOCKED displayed at 49–73 px against a 10 px spec; 7 FPS labelled PASS; acquisition started from a truth cue; PS geometry silently changed to 12°×9° or 35° FOV. Before the demo, check that OptiTrack's screens can do none of these.

## Do not show

3D Earth/Moon scene as evidence of anything; any "AI confidence" number; point-ahead, link budget or BER; ML ACTIVE mode; a hardware rig moving unless Step 5 exit evidence exists.

# Dark-Horse T1-C+ — Search planner: report

Cold-start acquisition, SIH26169 virtual camera. **All results are SIMULATED** (virtual camera, virtual gimbal); no hardware was connected, flashed or calibrated. Source commit `b68207c2ee482061d0834fa2af3bc6b390a1b81a`, branch `darkhorse/search-planner`.

## Final status

```
BASELINE SEARCH: ACQUISITION MEDIAN 7.3667 s / P95 >15 s / REACQUISITION 0.9 s (median recovery after return; P95 1.1333 s) / FALSE LOCKS 0 wrong-target, 4 all
NEW SEARCH (HB_lawnmower): ACQUISITION MEDIAN 4.9 s / P95 12.4667 s / REACQUISITION 0.9333 s (median recovery after return; P95 1.1666 s) / FALSE LOCKS 0 wrong-target, 16 all
FEASIBILITY CONTRADICTIONS: 1
REGRESSION TESTS: PASS
PROMOTED: NO
```

Status values come from the deciding campaign: the confirmation, fresh seeds 90000+, 40 per cell, 3,960 runs, verified with 0 differences. Acquisition is pooled over the cold_* strata: 760 runs per arm, never-acquired counted as > 15 s. Reacquisition is recovery after the target reappears, in occ3/occ5 runs that locked before the outage. False locks are counted over all 1,320 runs per arm. Feasibility contradictions are summed over every campaign of the study: dev-v1 0, dev-v2 0, confirmation 1.

### What the evidence says

1. **The existing spiral cannot cover the screen.** Its geometry predates the PS FOV, and its pattern point outruns the 5 °/s actuator beyond r = 2.08°. Measured: it covers at most 48 % of the screen in 15 s (49 % in 30 s), and 58 % of its search frames request more than the slew limit. On the confirmation seeds, a third of cold runs (255 of 760, 33.6 %) never acquire within 15 s; 198 of those 255 are classified COMMAND_LIMIT.
2. **An FOV-aware bounded planner fixes cold-start acquisition, and the result replicates on fresh seeds.** HB = lawnmower at cold start, existing spiral around the loss point for 6.95 s after a loss. Versus A on the confirmation:

   | Metric | A spiral | HB | Paired HB − A |
   |---|---|---|---|
   | Restricted-mean acquisition | — | — | **−3.33 s [−3.66, −2.99]** |
   | Acquired within the run | 66.4 % | 99.2 % | — |
   | PS-16 (lock ≤ 2 s) | 2.5 % | 16.4 % | — |
   | Median acquisition | 7.37 s | 4.90 s | — |
   | P95 acquisition | > 15 s | 12.47 s | — |
   | Screen covered | ≤ 48 % | 100 % by 12 s | — |
   | Search commands | — | — | 44 % fewer |
   | Commanded slew | — | — | 39 % less |
   | Reacquisition (recovery after return) | — | — | −0.006 s [−0.029, +0.016], unchanged |
   | Wrong-target locks | 0 | 0 | — |

3. **It is not promoted.** The pre-registered promotion rule requires zero feasibility contradictions, and the confirmation produced one. Run `824db370cc7d7af27ba7` (HB, cold_jitter/linear/J10, seed 90027) acquired at 14.967 s and tracked for 2 frames, both within 10 px, so it passed PS-17. The envelope had labelled PS-17 INFEASIBLE.

   The diagnosis is an **envelope assumption gap**, not a planner defect. The PS-17 label is computed as if the target were tracked for the whole run (450 frames: P = 6.2e-48), but PS-17 is scored over TRACKING frames only. For 2 frames, P(both ≤ 10 px) ≈ 0.62. Every arm has such late-lock runs (A 1, HB 1, HD 2 in the confirmation; 13 in Tier-1 confirm-v2, all failing PS-17). A better search makes late locks more frequent, and one of them passed. Fixing the envelope relabels those 13 sealed Tier-1 runs, so it is left for the owner to decide (section 11).

   Under the **original dev-v1 false-lock guard** the planner would also fail. All confirmation pointing locks sit in `cold_platform/figure8/linear10`. HB has 16 events in 7 runs; 12 are in pairs where A never acquired. Over pairs where both arms tracked it is 4 versus 4, and wrong-target locks are 0 versus 0.

4. **The existing spiral stays the default.** The planner ships as an opt-in: `cgt.cold_search` / `cgt.local_search_s`, the "Search (CGT)" selector in the scenario form (default: existing spiral), and the A/B view's search comparison. Tier-1 mode is unchanged and reproducible.

## 1. The existing search, measured

All numbers in this section come from the code (`src/sim/config.ts`, `controller.ts`, `engine.ts`, `stateMachine.ts`) and from runs of the unmodified loop. None are estimates.

**Cold search.** `SpiralSearch` is centred on the boresight at run start, and again whenever a stale estimate is reset. The PS profile's camera starts at the scene centre.

| Parameter | Value | Consequence |
|---|---|---|
| Angular rate θ̇ | 2.4 rad/s | — |
| Radius growth | 2.6° per revolution, so ṙ = 2.6 × 2.4 / 2π = 0.993 °/s | — |
| Start radius | 0.6° | — |
| Wrap | back to 0.6° when r > 7.5° | the pattern repeats every 6.95 s |
| Elevation factor | 0.62 | — |
| Pattern-point speed | ≈ r θ̇ | exceeds the PS slew (5 °/s) once r > 2.08°; reaches 18 °/s at 7.5° |
| Command | 3.2 × (point − camera), clamped to ±15 °/s (`SCAN.rateDegPerS`) | the actuator then limits it to ±5 °/s per axis |
| FOV awareness | none | 2.6°/rev and 7.5° are the wide-field browser scenario's constants (6° × 4.5° default FOV), not derived from the PS 4° × 3° FOV |
| Stopping | none | no pass count, no timeout; it ends only on a candidate or at run end |

**Measured coverage.** Target hidden for the whole run, true boresight footprint, seed 1000:

- Screen coverage at 1 / 2 / 5 / 10 / 15 s: **11 / 17 / 41 / 47 / 48 %**.
- Coverage never exceeds 49 % (30 s run).
- **58–59 %** of search frames request a rate above the slew limit.
- The camera flies a shrunken, lagged loop that never reaches the outer half of the screen.

This is the mechanism behind the Tier-1 result: 1,684 of 3,380 confirm-v2 runs never acquired within 15 s.

**Warm search / reacquisition (CGT)** runs in this order:

1. On a dropout, DEGRADED holds the prediction until coast > 2.6 s.
2. It then searches warm only if the 99 % posterior ellipse is smaller than the screen half-diagonal (8.77°).
   - After a 2.6 s coast, the process noise alone gives σ = √(q t³ / 3) = √(2.4 × 2.6³ / 3) = 3.75°. The 99 % semi-axis is then √9.21 × 3.75 = 11.4° > 8.77°.
   - So **on the PS profile a loss longer than the coast limit always goes cold.** The estimator is reset and the spiral restarts from wherever the camera is.
3. If warm, it runs CoverageSearch around the moving prediction (radius 7.5°, pitch 0.8 × min FOV, speed 0.9 × slew). It ends after 2 passes, 3 s, or an invalid posterior, then goes cold.

**Acquisition and reacquisition criteria** (unchanged by this work):

| Transition | Condition |
|---|---|
| SCANNING → ACQUIRING | accepted detection with SNR ≥ 20 dB for 0.1 s (3 frames), estimator initialised |
| ACQUIRING → TRACKING | \|ê\| + σ < 0.11° for 0.267 s |
| DEGRADED → TRACKING / ACQUIRING | 0.067 s of good frames |

## 2. Candidates and equations

Code: `src/sim/searchPlanner.ts`. Selected by `cgt.cold_search` (default `spiral`, i.e. A). A is exactly the Tier-1 loop.

### Geometry

All quantities are FOV-aware and in degrees, small-angle az/el (off-axis error < 0.2 % inside 6°).

| Symbol | Definition |
|---|---|
| Region R | the screen (cold), or screen ∩ bounding box of the 99 % posterior ellipse (warm) |
| Footprint F | FOV minus the declared target extent + 1 px per side; a target is detectable only when fully inside the image |
| Boresight box B | R shrunk by F/2 per axis, so every waypoint keeps the footprint on the screen |
| Scan speed | v_i = 0.9 × slew limit per axis, so the actuator can follow |
| Lane pitch | p_i = 0.8 F_i (20 % overlap, the existing `pitchFovFraction`) |
| Leg time | T(a→b) = max_i \|b_i − a_i\| / v_i; both axes move together, so diagonal legs cost no extra time |

**Swept-area rate** at velocity (v_az, v_el) is \|v_az\| F_el + \|v_el\| F_az. At 5 °/s this is 35 deg²/s on the diagonal, versus 20 on the el axis and 15 on the az axis. It never exceeds the envelope bound \|F\| · \|v\| (Cauchy–Schwarz).

### Patterns

| Arm | Pattern | Rule |
|---|---|---|
| A | existing spiral | unchanged |
| B | FOV-spaced lawnmower | boustrophedon lanes at spacing ≤ p over B. Orientation (lanes along el or az) and start corner are chosen by minimum pass time from the current boresight. |
| C | uncertainty-centred rings | concentric rectangular rings around the prior mean (screen centre when cold, posterior mean when warm). K = ⌈max(reach_az / p_az, reach_el / p_el)⌉ rings, evenly spaced to the edge of B: highest prior density first. |
| D | mass-rate greedy | Stone's optimal-search condition (maximise detection probability per unit effort), discretised on the lane grid. The next waypoint is argmax over w of *uncovered prior mass swept on the straight leg to w* ÷ (T(leg) + 1 frame). With a uniform prior this maximises the instantaneous coverage rate, so D prefers diagonal legs; with the posterior as prior (after a loss) it starts where the target most likely is. |

**Predictions made before each pass** from the same ideal kinematics (no corner settling):

- predicted time-to-cover: T_pass = Σ leg times;
- expected first-hit time for a static target drawn from the prior: E[T_hit] = ∫₀^T_pass (1 − M(t)) dt, where M is the covered prior mass.

**Follower.** A carrot moves along the current leg at the planned per-axis speed. The command is carrot velocity (feed-forward) + 8 s⁻¹ × (carrot − encoder pose), clamped to the slew limit. The carrot waits while the camera lags by more than 0.5°, and at each waypoint until the camera arrives (≤ 0.05°), so lane ends and corners are actually flown.

**Termination** (never searches forever):

| Event | Planner reason | Mode |
|---|---|---|
| Warm pass covered | `WARM_EXPIRED` | expand to cold |
| Cold pass covered | `SEARCH_PASS_COMPLETE` | next pass |
| `search_max_passes` = 3 cold passes since the last lock | `SEARCH_EXHAUSTED` | gimbal holds (zero rate) until a detection or lock |
| Camera does not follow the plan for 1 s | `SEARCH_STALLED` | unrecoverable: search stops |

**Loss sequence and reason codes** (`reasons.ts` PLANNER_MODES and PLANNER_REASONS):

TRACK → `HOLD` (DEGRADED, coast on the prediction) → confidence check: posterior retained? → `WARM_SEARCH` (prior = posterior mean and covariance) or `COLD_SEARCH` → `REASSESS` (ACQUIRING) → `REACQUIRED`, all bounded by `SEARCH_EXHAUSTED`.

A stale estimate from a stray detection is dropped at the coast limit without restarting the pattern, so no ground is duplicated.

**Planned passes** from the scene centre (PS geometry, 10 px target):

| Pattern | Slew | Legs | Predicted time-to-cover | E[first hit] | Re-sweep ratio (Σ swept ÷ union) |
|---|---|---|---|---|---|
| B | 5 °/s | 8 | 11.4 s | 4.8 s | 1.9 |
| C | 5 °/s | 15 | 17.1 s | 7.0 s | 2.9 |
| D | 5 °/s | 11 | 14.6 s | 4.2 s | 3.0 |
| B | 10 °/s | 8 | 5.7 s | 2.4 s | — |
| C | 10 °/s | 15 | 8.6 s | 3.5 s | — |
| D | 10 °/s | 10 | 7.3 s | 2.1 s | — |

**Excluded by rule:** no ML, no RL, no new Kalman variant. The tracker (CGT: gates, R̂, Q bound, NIS monitor, estimate lock, posterior retention) is untouched; only the SCANNING command and the SCANNING-entry supervision differ.

## 3. Feasibility integration

Every run is labelled **before** it runs. `preRunFeasibility(config)` builds the run without stepping it and reads the seed's initial target offset. It records the envelope's PS-16..20 labels and the new **search row** in `plan.json` (`pre_run_feasibility`).

**Search row** (`src/backend/search-feasibility.ts`):

- The earliest time any search can bring the target into view is

  t_hit ≥ max_i max(0, \|e_i\| − FOV_i/2 − d) / (v_i + r_t)

  where r_t is the declared target-rate bound and d is the jitter + platform-sway pointing bound.
- **INFEASIBLE_UNDER_ASSUMPTIONS** if that is later than 2 s − acquire dwell − lock dwell, the last first-hit time that can still lock by 2 s.
- **FEASIBLE** if the target starts inside the image and is not occluded.
- **UNKNOWN** otherwise, including whenever vibration, turbulence or gust is on, since those are not bounded.

**After** each run, `evaluateSearch` flags three contradictions:

- `FIRST_HIT_BEFORE_LOWER_BOUND`: the measured first hit is earlier than the bound;
- `FEASIBLE_START_NOT_IN_VIEW`;
- `PS16_PASS_WHERE_SEARCH_INFEASIBLE`.

The existing PS-row contradiction (a PASS in an INFEASIBLE cell) is unchanged. A cell-level necessary bound is also checked for random starts:

P(lock ≤ 2 s) ≤ (A_fov + \|FOV\| · (\|v\| + r_t) · T) / A_screen, with T = 2 s − dwells.

A cell is flagged if the Clopper–Pearson lower limit of its PS-16 pass fraction exceeds that bound. Pre-run and post-run labels are compared run by run. PS-16 and the search row may never change. PS-18/19 may, because their occlusion bounds are conditional on the first lock, which is only known after the run (Tier-1 rule).

**Envelope correction.** The PS-16 known-direction necessary bound used a closing speed of v − r_t, which is not a lower bound when the target moves toward the boresight. It now uses v + r_t. On the PS geometry this never changed a label, because every screen offset is reachable at 5 °/s either way. Tier-1 confirm-v2 still recomputes with 0 differences. The Tier-1 unit test that encoded the old number now tests a truly unreachable offset, and asserts that the old example is UNKNOWN.

## 4. Failure classes

`evaluateSearch` classifies every search failure in a window [from, deadline], applying the rules in this order:

| Order | Class | Rule |
|---|---|---|
| 1 | FALSE_LOCK | a wrong-target lock starts inside the window |
| 2 | INFEASIBLE_PHYSICS | the envelope says INFEASIBLE for this window |
| 3 | COMMAND_LIMIT or SEARCH_TIMEOUT | the target is not in view in time, i.e. never before the deadline, or so late that even an ideal lock could not finish: t_hit + dwells + (\|e\| − 0.11°)/(v + r_t) > deadline. It is COMMAND_LIMIT if more than half the search frames requested a rate above the actuator limit, otherwise SEARCH_TIMEOUT. |
| 4 | DETECTOR_FAILURE | in view in time, but no candidate was confirmed in time |
| 5 | FILTER_FAILURE | confirmed in time, but no lock in time |
| 6 | UNKNOWN | none of the above |

There are three windows per run:

- **acquisition:** [0, 2 s], when PS-16 fails;
- **within run:** [0, end], when the run never acquires;
- **reacquisition:** [loss, loss + 1 s], when PS-19 fails.

Every class carries a reason code (e.g. `SEARCH_RATE_ABOVE_SLEW_LIMIT_58PCT_NOT_IN_VIEW`, `SEARCH_EXHAUSTED`, `IN_VIEW_NOT_CONFIRMED_IN_TIME`) and the run ID. Every run can be re-executed with `node scripts/fsoc-darkhorse-replay.mjs <campaign> <run_id>`.

## 5. Experimental setup

**Pairing.** Every (cell, seed) runs every arm through the product loop (`createSimulationRun`). Arms differ only in `cgt.*` search keys, and `assertPaired` refuses anything else (physics fingerprint, engine, seed). Exogenous streams are policy-independent: target motion, noise, jitter, platform, occlusion.

**Base configuration.** PS26169 profile: 2000 × 2000 screen, 640 × 480 at 4° × 3°, 30 fps, camera starting at the screen centre, random target start. 15 s runs (20 s in the reacquisition stratum). Detector smear tolerance 24 px (Tier-1 hardening, both arms). Tracker: CGT, the current Tier-1 tracker, identical in every arm.

**Search conditions** (33 cells):

| Stratum | Motions | Cases |
|---|---|---|
| cold_nominal | linear, circular, figure8, random | size 10 |
| cold_size | figure8, random | size 5, size 20 |
| cold_slew10 | 4 motions | pan/tilt 10 °/s |
| cold_jitter | linear, figure8 | 10 px |
| cold_noise | linear, figure8 | Gaussian σ 10 |
| cold_atmosphere | linear, figure8 | haze |
| cold_platform | figure8 | linear 10 px/frame |
| reacq | 4 motions | outage at 10 s of 1, 3 or 5 s, 20 s runs |
| coverage | — | target hidden all run, 5 and 10 °/s |

**Seed policy.** Seed blocks never overlap and none was used for anything before its campaign:

| Campaign | Seeds | Per cell | Purpose |
|---|---|---|---|
| dev-v1 | 70000+ | 20 | pattern study A/B/C/D |
| dev-v2 | 72000+ | 20 | fresh; hybrid iteration |
| confirmation | 90000+ | 40 | fresh; decision |

No run is discarded. Every campaign keeps its plan, raw per-frame logs, evaluations and verification.

**Metrics** (from the raw logs; truth used for scoring only):

- acquisition: first TRACKING time; median and P95 with never-acquired counted as > duration; acquired-within-run %; PS-16 %;
- restricted mean acquisition: first lock capped at the run duration;
- first-hit time, i.e. the target centre inside the image;
- miss count: in-view passes of at least the acquire dwell during SCANNING that ended unconfirmed;
- commands issued: SCANNING frames with a non-zero rate command; commanded slew in degrees; percentage of search frames requesting more than the slew limit;
- screen coverage by the true FOV footprint at 1 / 2 / 5 / 10 s, and before the first candidate;
- time to 95 % and 99 % coverage, against the planner's predicted time-to-cover;
- reacquisition: recovery after the target reappears, and loss → relock, over pairs where both arms locked before the outage;
- false locks: wrong-target and pointing (Tier-1 definitions).

**Pre-registration** (`configs/darkhorse-search-planner*.json` → `plan.json`, written before the first run):

- **Primary endpoint:** paired restricted mean acquisition, arm − A, over all cold_* pairs, with a 95 % percentile bootstrap over pairs.
- **Guards:**
  - false locks (see the revision below);
  - nominal: no resolved degradation of paired truth-verified lock retention, or of mean tracking error and post-acquisition loss over pairs where both arms acquired, in any cold_* group;
  - Tier-1: Dark-Horse suite, legacy suites and Tier-1 recompute & verify all pass;
  - 0 contradictions.
- **Selection:** on dev, the guard-passing candidate with the lowest primary mean.
- **Confirmation:** only if that candidate's primary interval lies entirely below 0 on dev.
- **Promotion:** on confirmation, a measurable improvement (primary or reacquisition interval entirely below 0, the other not resolved worse) and every guard.

**Disclosed revision (after dev-v1, before dev-v2 and the confirmation).** dev-v1's false-lock guard was pooled: all false locks per minute of TRACKING ≤ A's. It failed for every planner. The cause:

- All 17 events were **pointing** locks (right target, error above lock-exit). There were **0** wrong-target locks.
- All occurred in `cold_platform/figure8/linear10` pairs where **A never acquired**.
- The targets were within about 45 px of the screen edge. Countering ±95 px of platform sway would need the boresight outside the scene, where it is clamped.
- A had no tracking time on those targets, so the pooled rate compares different populations.

From dev-v2 on, the decisive guard is:

1. wrong-target locks ≤ A's (the Tier-1 stop-rule quantity); **and**
2. false locks of both kinds ≤ A's over pairs where **both** arms tracked.

The pooled guard is still computed and reported for every campaign. The choice to accept this revision is the reader's; the confirmation tables let it be checked either way.

## 6. Results

### 6.1 dev-v1: pattern study A / B / C / D (seeds 70000+, 20 per cell, 2,640 runs; verify: 0 differences)

| Arm | Runs | Acq median | Acq P95 | Acquired in run | PS-16 ≤2 s | Restricted mean | First hit median | Misses/run | Commands | Slew ° | Saturated % | Covered before hit % | Wrong-target / pointing locks | Locks per TRACKING min |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| A_spiral | 380 | 12.1 | >15 | 64.2105% | 4.4737% [3–7] | 9.7332 | 10.4333 | 0.0158 | 269.8368 | 44.0531 | 33.1631 | 40.9807 | 0 / 0 | 0 |
| B_lawnmower | 380 | 3.9833 | 11.9 | 100% | 17.1053% [13–21] | 5.6452 | 2.7 | 0.0105 | 136.2342 | 24.2337 | 0 | 51.3829 | 0 / 8 | 0.1346 |
| C_centred | 380 | 7.3666 | >15 | 84.2105% | 10.5263% [8–14] | 8.1639 | 6.1667 | 0.0158 | 215.9395 | 37.3102 | 0 | 54.6935 | 0 / 3 | 0.069 |
| D_greedy | 380 | 4.1333 | 14.3667 | 96.0526% | 15.2632% [12–19] | 5.2806 | 2.5834 | 0.0447 | 126.1 | 26.2323 | 0 | 52.2106 | 0 / 6 | 0.0972 |

**Paired vs A (arm − A):**

| Arm | Restricted mean acq s (primary) | Acquired in run | PS-16 pass | First lock s (both acquired) | Recovery after return s (occ3/occ5, both locked) |
|---|---|---|---|---|---|
| B_lawnmower | -4.088 [-4.721, -3.416] (n=380) | +0.358 [0.310, 0.405] (n=380) | +0.126 [0.082, 0.171] (n=380) | -0.744 [-1.393, -0.044] (n=244) | +1.809 [1.248, 2.389] (n=54) |
| C_centred | -1.569 [-1.933, -1.226] (n=380) | +0.200 [0.153, 0.250] (n=380) | +0.060 [0.026, 0.097] (n=380) | -0.875 [-1.259, -0.497] (n=234) | +0.315 [0.142, 0.531] (n=68) |
| D_greedy | -4.453 [-5.033, -3.894] (n=380) | +0.318 [0.266, 0.371] (n=380) | +0.108 [0.066, 0.153] (n=380) | -2.228 [-2.841, -1.602] (n=236) | +1.612 [1.104, 2.151] (n=66) |

**Reacquisition:**

| Arm | Case | Locked before outage | Unresolved | Recovery after return median / P95 | Loss→relock median / P95 | PS-19 pass |
|---|---|---|---|---|---|---|
| A_spiral | occ1 | 35/80 | 0 | 0.0333 / 0.6333 | 0.9667 / 1.5667 | 94.2857% |
| A_spiral | occ3_occ5 | 70/160 | 0 | 0.9499 / 1.1333 | 4.7667 / 7.5 | 0% |
| B_lawnmower | occ1 | 62/80 | 0 | 0.0333 / 0.0333 | 0.9667 / 0.9667 | 100% |
| B_lawnmower | occ3_occ5 | 124/160 | 53 | 1.2 / >end | 8.9167 / >end | 0% |
| C_centred | occ1 | 47/80 | 0 | 0.0333 / 0.6 | 0.9667 / 1.5334 | 93.617% |
| C_centred | occ3_occ5 | 94/160 | 3 | 1.0666 / 1.2 | 5.9334 / 8.9 | 0% |
| D_greedy | occ1 | 71/80 | 0 | 0.0333 / 0.0333 | 0.9667 / 0.9667 | 95.7746% |
| D_greedy | occ3_occ5 | 142/160 | 47 | 1.1666 / >end | 7.6334 / >end | 0% |

**Coverage** (target hidden all run):

| Arm | Cell | 1 s | 2 s | 5 s | 10 s | 15 s | t95 median | t99 median | Predicted TTC | Saturated % | Slew ° |
|---|---|---|---|---|---|---|---|---|---|---|---|
| A_spiral | hidden_slew5 | 10.9125 | 17.0275 | 41.0875 | 46.8425 | 48.0425 | >15 | >15 | — | 58 | 74.0441 |
| A_spiral | hidden_slew10 | 10.9125 | 17.0275 | 46.5275 | 66.16 | 71.5125 | >15 | >15 | — | 15.1111 | 97.0217 |
| B_lawnmower | hidden_slew5 | 25.925 | 32.405 | 55.0225 | 83.7125 | 100 | 11.4 | 11.9 | 11.4244 | 0 | 66.876 |
| B_lawnmower | hidden_slew10 | 27.5775 | 45.6275 | 75.7975 | 100 | 100 | 6.4666 | 6.7 | 5.7122 | 0 | 120.1411 |
| C_centred | hidden_slew5 | 17.85 | 25.4075 | 41.915 | 65.9525 | 89.6025 | >15 | >15 | 17.1116 | 0 | 68.5102 |
| C_centred | hidden_slew10 | 19.8725 | 31.475 | 59.955 | 95.0525 | 100 | 9.7666 | 10.6 | 8.5558 | 0 | 120.3907 |
| D_greedy | hidden_slew5 | 25.925 | 27.8625 | 60.6925 | 92.6175 | 99.9075 | 10.3333 | 13.2666 | 14.6039 | 0 | 76.6857 |
| D_greedy | hidden_slew10 | 27.3975 | 47.6075 | 87.8275 | 100 | 100 | 6.1333 | 7.7 | 7.302 | 0 | 137.1914 |

**Decision (pre-registered): no candidate selected. No confirmation; keep the spiral.** Recorded as-is. The diagnosis drove one iteration:

- **B and D cut acquisition sharply but reacquired 1.6–1.8 s slower after an outage.** B left 53 losses unresolved; A left none. Their post-loss pass left the prediction immediately. The spiral starts at 0.6° and grows at about 1 °/s, which keeps the prediction in view for about 1.8 s, and a target returning from an occlusion reappears near the prediction. Looking at new ground has no value while the target is invisible.
- **The pooled false-lock guard failed for every planner.** All 17 events were pointing locks, in cold_platform pairs where A never acquired, with the target within about 45 px of the screen edge. There were 0 wrong-target locks, and 0 versus 0 false locks over the 395 pairs where both arms tracked.
- **C was dominated.** Concentric rings are inefficient on a screen only about 3 × 4 FOVs across. It also showed a small but resolved cold_platform tracking-error difference: +0.34 px [0.05, 0.70] over 9 pairs.

### 6.2 dev-v2: hybrid HB / HD (fresh seeds 72000+, 20 per cell, 1,980 runs; verify: 0 differences)

| Arm | Runs | Acq median | Acq P95 | Acquired in run | PS-16 ≤2 s | Restricted mean | First hit median | Misses/run | Commands | Slew ° | Saturated % | Covered before hit % | Wrong-target / pointing locks | Locks per TRACKING min |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| A_spiral | 380 | 7.7167 | >15 | 65% | 5% [3–8] | 9.4962 | 6.1 | 0.0132 | 262.3632 | 42.8882 | 35.0669 | 42.2129 | 0 / 6 | 0.1715 |
| HB_lawnmower | 380 | 3.2833 | 11.2667 | 100% | 19.4737% [16–24] | 4.9813 | 2.0333 | 0.0158 | 116.1658 | 21.0577 | 0 | 46.4757 | 0 / 8 | 0.1257 |
| HD_greedy | 380 | 5.7166 | >15 | 94.2105% | 16.8421% [13–21] | 6.3084 | 3.3667 | 0.0474 | 157.3737 | 32.0998 | 0 | 60.6551 | 0 / 8 | 0.1449 |

**Paired vs A:**

| Arm | Restricted mean acq s (primary) | Acquired in run | PS-16 pass | First lock s (both acquired) | Recovery after return s (occ3/occ5, both locked) |
|---|---|---|---|---|---|
| HB_lawnmower | -4.515 [-4.980, -4.056] (n=380) | +0.350 [0.303, 0.397] (n=380) | +0.145 [0.108, 0.182] (n=380) | -1.984 [-2.348, -1.615] (n=247) | +0.005 [-0.028, 0.039] (n=70) |
| HD_greedy | -3.188 [-3.784, -2.588] (n=380) | +0.292 [0.239, 0.345] (n=380) | +0.118 [0.084, 0.153] (n=380) | -0.759 [-1.354, -0.227] (n=234) | +0.015 [-0.009, 0.041] (n=58) |

**Reacquisition:**

| Arm | Case | Locked before outage | Unresolved | Recovery after return median / P95 | Loss→relock median / P95 | PS-19 pass |
|---|---|---|---|---|---|---|
| A_spiral | occ1 | 38/80 | 0 | 0.0333 / 0.6666 | 0.9667 / 1.6 | 92.1053% |
| A_spiral | occ3_occ5 | 76/160 | 2 | 0.9499 / 1.2 | 5.7833 / 7.5667 | 0% |
| HB_lawnmower | occ1 | 67/80 | 0 | 0.0333 / 0.0333 | 0.9667 / 0.9667 | 95.5224% |
| HB_lawnmower | occ3_occ5 | 134/160 | 0 | 0.9333 / 1.1667 | 5.6667 / 7.4667 | 0% |
| HD_greedy | occ1 | 61/80 | 0 | 0.0333 / 0.0333 | 0.9667 / 0.9667 | 96.7213% |
| HD_greedy | occ3_occ5 | 122/160 | 2 | 0.9666 / 1.1333 | 5.6667 / 7.5334 | 0% |

**Guards:**

| Arm | False locks | Nominal | Contradictions | Tier-1 |
|---|---|---|---|---|
| HB_lawnmower | PASS — exposure-matched: wrong-target 0 vs 0; false locks in 386 both-tracked pairs 6 vs 6 -> PASS; pooled (dev-v1 guard): wrong-target 0 vs 0; all per TRACKING minute 0.074 vs 0.1022 -> PASS | PASS — no resolved degradation in any cold_* group | PASS — 0 contradictions (candidate + A) | decided by the regression run (suite, legacy suites, Tier-1 verify), recorded in the report |
| HD_greedy | FAIL — exposure-matched: wrong-target 0 vs 0; false locks in 371 both-tracked pairs 7 vs 6 -> FAIL; pooled (dev-v1 guard): wrong-target 0 vs 0; all per TRACKING minute 0.0855 vs 0.1022 -> PASS | PASS — no resolved degradation in any cold_* group | PASS — 0 contradictions (candidate + A) | decided by the regression run (suite, legacy suites, Tier-1 verify), recorded in the report |

**Decision (pre-registered):** HB is selected. Its primary interval lies entirely below 0 and every guard holds, so it is clearly beneficial and the confirmation was run. HD fails the exposure-matched false-lock guard (7 versus 6) and is not taken forward.

### 6.3 Confirmation (fresh seeds 90000+, 40 per cell, 3,960 runs, all arms; verify: 0 differences)

| Arm | Runs | Acq median | Acq P95 | Acquired in run | PS-16 ≤2 s | Restricted mean | First hit median | Misses/run | Commands | Slew ° | Saturated % | Covered before hit % | Wrong-target / pointing locks | Locks per TRACKING min |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| A_spiral | 760 | 7.3667 | >15 | 66.4474% | 2.5% [2–4] | 9.0708 | 5.8167 | 0.0145 | 249.1618 | 40.2743 | 31.6355 | 39.8012 | 0 / 4 | 0.0531 |
| HB_lawnmower | 760 | 4.9 | 12.4667 | 99.2105% | 16.4474% [14–19] | 5.7367 | 3.6333 | 0.0158 | 139.3605 | 24.6284 | 0 | 52.3814 | 0 / 16 | 0.136 |
| HD_greedy | 760 | 5.4667 | >15 | 94.6053% | 15.9211% [13–19] | 6.3136 | 4.1667 | 0.0566 | 158.2224 | 32.2449 | 0 | 60.0225 | 0 / 18 | 0.1632 |

**Paired vs A:**

| Arm | Restricted mean acq s (primary) | Acquired in run | PS-16 pass | First lock s (both acquired) | Recovery after return s (occ3/occ5, both locked) |
|---|---|---|---|---|---|
| HB_lawnmower | -3.334 [-3.663, -2.986] (n=760) | +0.328 [0.293, 0.362] (n=760) | +0.140 [0.116, 0.165] (n=760) | -1.054 [-1.341, -0.768] (n=502) | -0.006 [-0.029, 0.016] (n=154) |
| HD_greedy | -2.757 [-3.147, -2.401] (n=760) | +0.282 [0.246, 0.318] (n=760) | +0.134 [0.109, 0.159] (n=760) | -0.806 [-1.163, -0.457] (n=488) | -0.001 [-0.024, 0.019] (n=144) |

**Per cold stratum:**

| Stratum | HB_lawnmower | HD_greedy |
|---|---|---|
| cold_nominal | -3.410 [-4.164, -2.643] (n=160) | -2.752 [-3.518, -1.954] (n=160) |
| cold_size | -3.677 [-4.463, -2.895] (n=160) | -2.411 [-3.259, -1.508] (n=160) |
| cold_slew10 | -4.291 [-4.995, -3.571] (n=160) | -3.526 [-4.255, -2.798] (n=160) |
| cold_jitter | -2.278 [-3.267, -1.307] (n=80) | -2.441 [-3.707, -1.319] (n=80) |
| cold_noise | -2.530 [-3.585, -1.535] (n=80) | -2.366 [-3.588, -1.093] (n=80) |
| cold_atmosphere | -2.459 [-3.496, -1.449] (n=80) | -2.520 [-3.729, -1.229] (n=80) |
| cold_platform | -3.302 [-4.775, -1.905] (n=40) | -2.978 [-4.558, -1.327] (n=40) |

**Reacquisition:**

| Arm | Case | Locked before outage | Unresolved | Recovery after return median / P95 | Loss→relock median / P95 | PS-19 pass |
|---|---|---|---|---|---|---|
| A_spiral | occ1 | 82/160 | 0 | 0.0333 / 0.0333 | 0.9667 / 0.9667 | 96.3415% |
| A_spiral | occ3_occ5 | 164/320 | 0 | 0.9 / 1.1333 | 4.7833 / 7.4667 | 0% |
| HB_lawnmower | occ1 | 127/160 | 0 | 0.0333 / 0.0333 | 0.9667 / 0.9667 | 96.063% |
| HB_lawnmower | occ3_occ5 | 254/320 | 1 | 0.9333 / 1.1666 | 5.3667 / 7.4 | 0% |
| HD_greedy | occ1 | 134/160 | 0 | 0.0333 / 0.5666 | 0.9667 / 1.5 | 94.0299% |
| HD_greedy | occ3_occ5 | 268/320 | 1 | 0.9333 / 1.1334 | 5.4 / 7.5 | 0% |

**Coverage** (identical across seeds, target hidden):

| Arm | Cell | 1 s | 2 s | 5 s | 10 s | 15 s | t95 median | t99 median | Predicted TTC | Saturated % | Slew ° |
|---|---|---|---|---|---|---|---|---|---|---|---|
| A_spiral | hidden_slew5 | 10.9125 | 17.0275 | 41.0875 | 46.8425 | 48.0425 | >15 | >15 | — | 58 | 74.0441 |
| A_spiral | hidden_slew10 | 10.9125 | 17.0275 | 46.5275 | 66.16 | 71.5125 | >15 | >15 | — | 15.1111 | 97.0217 |
| HB_lawnmower | hidden_slew5 | 25.925 | 32.405 | 55.0225 | 83.7125 | 100 | 11.4 | 11.9 | 11.4244 | 0 | 66.876 |
| HB_lawnmower | hidden_slew10 | 27.5775 | 45.6275 | 75.7975 | 100 | 100 | 6.4666 | 6.7 | 5.7122 | 0 | 120.1411 |
| HD_greedy | hidden_slew5 | 25.925 | 27.8625 | 60.6925 | 92.6175 | 99.9075 | 10.3333 | 13.2666 | 14.6039 | 0 | 76.6857 |
| HD_greedy | hidden_slew10 | 27.3975 | 47.6075 | 87.8275 | 100 | 100 | 6.1333 | 7.7 | 7.302 | 0 | 137.1914 |

**Reading the tables:**

- HB's executed time-to-cover (t99 11.9 s at 5 °/s, 6.7 s at 10 °/s) is within 0.5–1 s of its prediction (11.4 s, 5.7 s); corner settling is the difference.
- The spiral never covers the screen: 48 % in 15 s at 5 °/s, 72 % at 10 °/s.
- Misses per run are negligible for every arm (≈ 0.015), except the greedy (0.057). Its diagonal legs move the image faster.
- The PS-16 ≤ 2 s rate stays low for every arm (≤ 16 % pooled; HB's best cell reaches 25 %). The cell-level necessary bound on the reachable fraction of the screen in the 1.63 s search window is 46 % at 5 °/s, up to 88 % at 10 °/s. No pattern can beat it, and none comes close.

### 6.4 Guards and decision (confirmation)

| Arm | False locks | Nominal | Contradictions | Tier-1 |
|---|---|---|---|---|
| HB_lawnmower | PASS — exposure-matched: wrong-target 0 vs 0; false locks in 809 both-tracked pairs 4 vs 4 -> PASS; pooled (dev-v1 guard): wrong-target 0 vs 0; all per TRACKING minute 0.0796 vs 0.0313 -> FAIL | PASS — no resolved degradation in any cold_* group | FAIL — 1 contradictions (candidate + A) | decided by the regression run (suite, legacy suites, Tier-1 verify), recorded in the report |
| HD_greedy | PASS — exposure-matched: wrong-target 0 vs 0; false locks in 787 both-tracked pairs 4 vs 4 -> PASS; pooled (dev-v1 guard): wrong-target 0 vs 0; all per TRACKING minute 0.0958 vs 0.0313 -> FAIL | FAIL — resolved degradation in cold_platform | PASS — 0 contradictions (candidate + A) | decided by the regression run (suite, legacy suites, Tier-1 verify), recorded in the report |

```
{
 "stage": "confirmation",
 "selected": "HB_lawnmower",
 "measurable_improvement": true,
 "guards_pass_excluding_tier1": false,
 "rule": "Promote (make cold_search default) only if, on confirmation seeds, the dev-selected candidate shows a measurable improvement (primary interval, or reacquisition interval, entirely below 0, and the other not resolved worse) and every guard holds. Otherwise KEEP THE EXISTING SPIRAL and document the negative result.",
 "promote_if_tier1_passes": false
}
```

## 7. Failure breakdown (confirmation)

| Arm | Window | Classes | Coverage stratum |
|---|---|---|---|
| A_spiral | acquisition | SEARCH_TIMEOUT 1140, FILTER_FAILURE 61, DETECTOR_FAILURE 8 | SEARCH_TIMEOUT 80 |
| A_spiral | within_run | DETECTOR_FAILURE 23, COMMAND_LIMIT 359, SEARCH_TIMEOUT 29, FILTER_FAILURE 16 | SEARCH_TIMEOUT 40, COMMAND_LIMIT 40 |
| A_spiral | reacquisition | INFEASIBLE_PHYSICS 164, SEARCH_TIMEOUT 3 | — |
| HB_lawnmower | acquisition | SEARCH_TIMEOUT 960, DETECTOR_FAILURE 18, FILTER_FAILURE 53 | SEARCH_TIMEOUT 80 |
| HB_lawnmower | within_run | DETECTOR_FAILURE 5, SEARCH_TIMEOUT 18 | SEARCH_TIMEOUT 80 |
| HB_lawnmower | reacquisition | INFEASIBLE_PHYSICS 254, SEARCH_TIMEOUT 7 | — |
| HD_greedy | acquisition | SEARCH_TIMEOUT 977, FILTER_FAILURE 37, DETECTOR_FAILURE 21 | SEARCH_TIMEOUT 80 |
| HD_greedy | within_run | SEARCH_TIMEOUT 39, DETECTOR_FAILURE 29, FILTER_FAILURE 2 | SEARCH_TIMEOUT 80 |
| HD_greedy | reacquisition | INFEASIBLE_PHYSICS 268, SEARCH_TIMEOUT 14 | — |

**Reading it:**

- The spiral's dominant never-acquired class is **COMMAND_LIMIT** (359 runs): the target was never in view while more than half the search frames requested more than the slew limit.
- HB has **no COMMAND_LIMIT**. It leaves 23 never-acquired runs outside the coverage stratum: 18 SEARCH_TIMEOUT and 5 DETECTOR_FAILURE.
- PS-16 failures are dominated by SEARCH_TIMEOUT in every arm. The target is not in view early enough: the 1.63 s window allows at most about half the screen.
- Reacquisition failures are INFEASIBLE_PHYSICS for every 3 s and 5 s outage (PS-19 ≤ 1 s cannot be met).

Every run ID with its class and reason code is listed in `DARKHORSE_SEARCH_PLANNER_RESULTS.json` → `confirm.analysis.arms.<arm>.failures`. Replay examples, each IDENTICAL on re-execution, are in `checks/replay-*.txt`:

| Run | Arm | Cell | Classes |
|---|---|---|---|
| `824db370cc7d7af27ba7` | HB | cold_jitter/linear/J10 | the contradiction: first hit 11.77 s, candidate 11.83 s, lock 14.97 s |
| `015ffa7109802fe0f15e` | A | reacq/circular/occ5 | COMMAND_LIMIT, `SEARCH_RATE_ABOVE_SLEW_LIMIT_59PCT_NOT_IN_VIEW` |
| `03c5f76ebde17d57f9e3` | HB | cold_nominal/random/size10 | DETECTOR_FAILURE, `IN_VIEW_NOT_CONFIRMED_IN_TIME` |

## 8. Feasibility contradictions

| Campaign | PS rows | Search row | Cell-level bound | PS-16 / search pre→post mismatches |
|---|---|---|---|---|
| dev-v1 | 0 | 0 | 0 | 0 |
| dev-v2 | 0 | 0 | 0 | 0 |
| confirmation | **1** (HB, PS-17, `824db370cc7d7af27ba7`) | 0 | 0 | 0 |

- PS-18/19 labels change between pre-run and post-run in every campaign. That is expected: those bounds are conditional on first lock before the outage.
- The contradiction was flagged automatically by `classify`, as designed. Its analysis is in the final status section, point 3.
- **Scope of the PS-17 gap.** Runs labelled PS-17 INFEASIBLE (jitter rule) that tracked for fewer than 29 frames (the count below which (1 − 0.215)^n ≥ 10⁻³ at J = 10 px):

  | Campaign | Such runs | Of which PS-17 PASS |
  |---|---|---|
  | Tier-1 confirm-v2 | 13 | 0 |
  | dev-v1 | 4 | 0 |
  | dev-v2 | 1 | 0 |
  | confirmation | 4 | 1 |

## 9. Tier-1 preservation and regression

| Check | Result |
|---|---|
| Baseline policy golden bit-identity (5 configs, pre-Dark-Horse engine) | PASS |
| Stored Tier-1 runs re-executed with the final engine, all original columns frame by frame | 85/85 identical (all arms: baseline, cgt, cgt_covariance_search, baseline_pristine_detector); 12 of them are a suite fixture |
| Tier-1 confirm-v2 recompute & verify with the final evaluator (read-only) | 3380 raw logs, 0 differences |
| Dark-Horse suite | 43/43 PASS (includes golden bit-identity of the baseline policy on 5 configs and the Tier-1 re-execution fixture) |
| Existing suites (20) vs the Tier-1 release record | identical: 16 PASS; fsoc-ml-shadow-check 7/10 pre-existing failure, identical to the pre-Dark-Horse baseline; 4 media-dependent skips identical |
| Typecheck | exit 0 |
| Production build | compiled |
| UI check (headless, incl. search A/B) | 9/9 |
| Search campaigns recompute & verify | dev-v1 2,640 / dev-v2 1,980 / confirmation 3,960 raw logs, 0 differences each |
| Tier-1 release | zip sha256 a4072db2… unchanged; 5,113/5,113 present files match its manifest |

**Tier-1 code changes:**

- New log columns are read by name. Stored Tier-1 logs evaluate exactly as before, and replay compares on each log's own columns. Tier-1 replay reports IDENTICAL again.
- The PS-16 necessary bound was corrected (section 3); no label changed.
- `reasons.ts` gains the planner and failure-class vocabularies.
- The CGT `coldSearch` default is `'spiral'` and `localSearchS` is 0. Without an explicit `cgt.cold_search`, the engine runs the Tier-1 loop bit for bit.

## 10. Promotion decision

| Criterion (pre-registered) | Confirmation | Met |
|---|---|---|
| Measurable acquisition or reacquisition improvement | acquisition −3.33 s [−3.66, −2.99]; reacquisition not worse | yes |
| No increase in false locks (registered v2 guard: wrong-target, exposure-matched) | 0 vs 0; 4 vs 4 | yes |
| — original dev-v1 pooled guard, reported | 0.080 vs 0.031 per TRACKING minute | no |
| No nominal degradation | none resolved in any cold_* group | yes |
| No Tier-1 regressions | section 9 | yes |
| No feasibility contradictions | 1 | **no** |

**PROMOTED: NO.** The existing spiral remains the default, as the rule requires. The negative result is documented, not reversed.

## 11. Open decision for the owner (not taken)

The contradiction is the only registered criterion that fails, and it traces to the envelope, not to the planner. Two paths:

1. **Keep as is.** The spiral is the default, and the planner is opt-in: `cgt: { cold_search: 'lawnmower', local_search_s: 6.95 }`, or "Search (CGT)" in the scenario form.
2. **Correct the envelope, then confirm again.**
   - Make PS-17's INFEASIBLE label conditional on the measured TRACKING frame count, as PS-18/19 already are conditional on first lock. The label is known only after the run.
   - This relabels 13 Tier-1 confirm-v2 runs. None of their verdicts change, and there are 0 Tier-1 contradictions either way. But their stored evaluations would no longer re-verify byte for byte, so Tier-1 would need re-verification under a recorded evaluator version.
   - Then run a fresh confirmation, on a new seed block with the fixed rule pre-registered, and decide promotion there.
   - Under the original pooled false-lock guard, promotion would still fail on exposure (section 10). Which false-lock definition governs is also the owner's call.

## 12. Artifacts and reproduction

| Item | Location |
|---|---|
| Planner | `src/sim/searchPlanner.ts` |
| Engine integration | `src/sim/engine.ts` (`supervisePlanner`, `inLocalSearch`, `searchGeometry`) |
| Vocabularies | `src/sim/reasons.ts` (PLANNER_MODES, PLANNER_REASONS, SEARCH_FAILURE_CLASSES) |
| Search feasibility | `src/backend/search-feasibility.ts` |
| Search metrics and failure chain | `evaluateSearch` in `src/backend/darkhorse.ts` |
| UI | `src/components/mission/DarkHorseABWorkspace.tsx` (compare = search), `LiveBackendConsole.tsx` / `scenario-form.ts` (Search selector) |
| Study grids | `configs/darkhorse-search-planner.json` (dev-v1), `configs/darkhorse-search-planner-v2.json` (dev-v2, confirmation) |
| Campaigns | `docs/darkhorse-search/campaign/{dev-v1, dev-v2, confirm-v2}/`: `plan.json` (pre-registration + pre-run labels), `runs/*.json.gz` (raw per-frame logs), `results.json`, `verify.json`, `search-report.json`, `search-tables.md` |

**Reproduce:**

```sh
npm run backend:build
node scripts/fsoc-darkhorse-check.mjs                                             # 43 tests
node scripts/fsoc-darkhorse-verify.mjs docs/darkhorse-search/campaign/confirm-v2  # recompute every verdict from raw logs
node scripts/fsoc-darkhorse-search-report.mjs docs/darkhorse-search/campaign/confirm-v2 --candidate HB_lawnmower
node scripts/fsoc-darkhorse-replay.mjs docs/darkhorse-search/campaign/confirm-v2 824db370cc7d7af27ba7
node scripts/fsoc-darkhorse-campaign.mjs --grid configs/darkhorse-search-planner-v2.json --seeds confirm --out <new-dir>   # re-runs; non-timing values identical
```

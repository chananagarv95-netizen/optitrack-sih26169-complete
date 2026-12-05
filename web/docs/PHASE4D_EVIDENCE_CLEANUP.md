# Phase 4D — evidence cleanup: the hidden 24 px smear clamp

**Date:** 2026-10-03.

**Labels:** SIMULATED throughout.

**Detail:** `docs/phase4d/audit/` and `docs/phase4d/corrected/`.

**Ground rules:**
- Nothing historical was overwritten or deleted. The corrected campaigns are new folders built beside the originals.
- The earlier reports keep their numbers. This file records which of those numbers are superseded.

## 1. The defect

Until Phase 4C, the simulator's renderer clamped the exposure smear at 24 px (`src/sim/engine.ts`). The physical smear is 0.6 × the beacon's per-frame image motion:

| Slew | Smear per axis | Smear on the diagonal (both axes at the limit) |
|---|---|---|
| 5 °/s | ≈ 16 px | up to ≈ 23 px |
| 10 °/s | ≈ 32 px | ≈ 45 px |

Phase 4C made the physical renderer an opt-in (`smear_model: 'physical'`, P1) and ran all of its own campaigns with it. **Everything simulated before Phase 4C used the clamp.**

## 2. Inventory of stored simulation evidence

`docs/phase4d/audit/smear-audit.json` holds the per-run detail.

| Campaign (folder under `docs/`) | Role | Runs | Slew | Start | Seeds | Renderer |
|---|---|---|---|---|---|---|
| `phase4a/acquisition-ab` | Phase 4A acquisition A/B (PS-16 evidence) | 3,168 | 5 and 10 °/s | random | 80000–80024 | clamp |
| `phase4a/acquisition-ab-v1-superseded` | superseded (defective RNG) | 360 | 5 | random | 80000–80024 | clamp |
| `phase4a/disturbance` | Phase 4A disturbance | 680 | 5 | in view | 85000–85009 | clamp |
| `darkhorse-search/campaign/{dev-v1, dev-v2, confirm-v2}` | search-planner study (cold acquisition, incl. a `cold_slew10` stratum) | 2,640 / 1,980 / 3,960 | 5 and 10 | random | 70000+ / 72000+ / 90000–90039 | clamp |
| `darkhorse-tier1/campaign/{dev-v1, dev-v2, confirm-v1, confirm-v2}` | Tier-1 CGT evidence | 1,256 / 1,256 / 642 / 3,380 | 5 | random | 1000+ / 50000+ | clamp |
| `darkhorse-tier1/dev-tuning/sweep-{1,2,3}` | development tuning | 640 / 520 / 800 | 5 | random | 1000+ | clamp |
| `phase4c/o1/campaign-confirm` | O1 multi-beacon | 802 | 5 | position | 102000+ | physical (RUN-tree default) |
| Phase 4C campaigns (B1, C1, A2, D1, DIST-4C, A2-dev, A1, D2, P7, A3) | Phase 4C | 14,772 | 5–10 | mixed | 85000+, 96000+, 100000+ … 104000+ | **physical**: the RUN tree defaults to it, and RUN2 / cloud grids set it explicitly |
| GT-1 videos (eval-01 … eval-03) | video truth | 58 videos | — | — | — | Python renderer: exposure by sub-sampling, **no clamp** (`benchmarks/gt-ps-v1/render.py`) |

**Producing scripts:**
- campaigns: `scripts/fsoc-darkhorse-campaign.mjs`, verified with `scripts/fsoc-darkhorse-verify.mjs`;
- analyses: `scripts/phase4a/acq-ab-analyse.mjs` (A/B), `scripts/fsoc-darkhorse-search-report.mjs` (search), `summariseCell` in `src/backend/darkhorse.ts` (Tier-1).

## 3. Method

1. **Screen** (`scripts/phase4d/smear-audit.mjs`, read-only).
   - Every raw log stores the beacon's image position on every frame, including outside the field of view, and the renderer's smear is 0.6 × that frame-to-frame displacement.
   - So the clamp's activity can be recomputed exactly. A run is **flagged** if any frame whose streak can reach the image had smear > 24 px.
   - **Validation:** DIST-4C (Phase 4C) had already re-run the Phase 4A disturbance grid on the physical renderer. **All 86 runs it changed are flagged** (99 flagged in total).
2. **Engine equivalence** (`scripts/phase4d/reexec-physical.mjs`, default mode). This tree's engine re-executed 20 flagged and 20 unflagged stored runs per campaign with the stored config. Every evidence campaign reproduces **40 / 40** byte-for-byte (non-timing hash), so any later difference is due to the smear alone.
3. **Correction.** Every flagged run was re-executed with `smear_model: 'physical'`: 3,877 runs over 8 campaigns (`scripts/phase4d/run-reexec.sh`).
   - **Negative check:** 20 unflagged runs per campaign were also re-executed physical, and every evidence campaign gave 20 / 20 identical.
4. **Corrected campaigns** (`scripts/phase4d/build-corrected.mjs`). Each one is the stored campaign with each flagged run replaced by its physical re-execution. Unflagged runs are APFS clones of the stored files. The summaries are recomputed with the engine's own `summariseCell`.
5. **Re-analysis.** The campaigns' **own** pre-registered analysis scripts were re-run on the corrected campaigns.

## 4. What changed (re-execution summary, `docs/phase4d/audit/REEXEC_SUMMARY.md`)

| Campaign | Runs | Flagged | Engine reproduces stored | Flagged and actually different | Acquisition time changed | Unflagged physical identical |
|---|---|---|---|---|---|---|
| Phase 4A acquisition A/B | 3,168 | 1,360 | 40 / 40 | 832 | 356 (acq10_clean 248, acq10_psnoise 105, acq5_psnoise 3) | 20 / 20 |
| Search confirm-v2 | 3,960 | 758 | 40 / 40 | 529 | 404 (cold_slew10 357, cold_jitter 47) | 20 / 20 |
| Search dev-v2 | 1,980 | 383 | 40 / 40 | 275 | 207 | 20 / 20 |
| Search dev-v1 | 2,640 | 509 | 40 / 40 | 370 | 277 | 20 / 20 |
| Tier-1 confirm-v2 | 3,380 | 519 | 40 / 40 | 341 | 92 (jitter 87, platform 5) | 20 / 20 |
| Tier-1 confirm-v1 | 642 | 35 | 40 / 40 | 0 | 0 | 20 / 20 |
| Tier-1 dev-v1 | 1,256 | 156 | **24 / 40** | — | — | 13 / 20 |
| Tier-1 dev-v2 | 1,256 | 157 | **35 / 40** | — | — | 16 / 20 |

**Notes on the table:**
- PS-20 (processing FPS) changes in the re-executions are wall-clock timing, not smear. They are excluded throughout.
- **Tier-1 dev-v1 / dev-v2 are not reproducible** with today's engine, even without the smear change: the engine changed after those development campaigns were written. They are development data, not evidence, and are **not corrected**. They are marked non-reproducible.
- **Not re-executed:**
  - the superseded A/B v1 (28 / 360 flagged);
  - the dev-tuning sweeps (56 / 640, 138 / 520, 110 / 800 flagged). They are development only and are now marked clamp-affected.
  - the Phase 4A disturbance campaign: DIST-4C already re-ran it on the physical renderer (594 / 680 identical; one PS-row change).
  - O1: it was rendered by the RUN tree, whose default was already the physical renderer. Its 2 flags are screen false positives, because the screen assumes the clamp.

## 5. Corrected headline evidence

### 5.1 Phase 4A acquisition A/B (the PS-16 evidence)

**Source:** `docs/phase4d/corrected/results/AB_RESULTS_PHYSICAL.md`. It is the 4A analysis script, unchanged, run on the corrected campaign.

| 10 °/s, CGT | Stored (clamp) | **Corrected (physical)** |
|---|---|---|
| Derived tolerance + lawnmower: P(acq ≤ 2 s) | 12.1 % (16 / 132) | **7.6 % (10 / 132)** |
| Derived tolerance + lawnmower: RMST(15 s) | 4.32 s | **4.44 s** |
| Derived tolerance + lawnmower: acquired within 15 s | 100 % | 100 % |
| **24 px tolerance** + lawnmower: RMST | 4.32 s (looked identical to derived) | **9.20 s**; acquired 63 %; P(≤ 2 s) 3.0 % |
| Lawnmower − spiral, RMST | −4.46 s | −4.55 s; seed-clustered [−6.08, −2.91] |
| Derived − 24 px (lawnmower), RMST | 0.00 (the clamp made them identical) | **−4.76 s**, seed-clustered [−6.92, −2.92] |
| S2 rule "derived beats 24 px" (spiral, pooled) | FAIL (+0.02 s) | **PASS** (−0.70 s [−0.96, −0.45]) |

**5 °/s:** unchanged. 14.4 % P(acq ≤ 2 s), RMST 6.58 s; only 3 runs changed acquisition time.

**Decisions:**
- Both pre-registered decisions stand: promote the derived tolerance, promote the lawnmower.
- **Superseded statement:** "≤ 2 s acquisition 12.1 % at 10 °/s" (Phase 4A–4C reports; R16). The corrected value is **7.6 %**.
- **New statement:** at 10 °/s the fixed 24 px tolerance is not adequate (+4.76 s RMST). The clamp had hidden this, as Phase 4C B1 found independently.

### 5.2 Search-planner confirmation (`darkhorse-search/campaign/confirm-v2`, lawnmower vs spiral)

**Source:** `scripts/fsoc-darkhorse-search-report.mjs --candidate HB_lawnmower` on the corrected campaign.

| Stratum | Stored Δ RMST (lawnmower − spiral) | **Corrected** |
|---|---|---|
| cold_slew10 (10 °/s) | −4.29 s [−4.99, −3.57] | **+0.69 s [−0.79, 2.19]**: no advantage |
| cold_nominal, size, noise, atmosphere, platform | −2.5 … −3.7 s | unchanged |
| cold_jitter | −2.28 s | −2.29 s |
| Pooled primary | −3.33 s [−3.66, −2.99] | −2.29 s [−2.74, −1.84] |

- **Decision:** unchanged. It was NOT PROMOTED then (the feasibility-contradiction guard), and the same guard fails now.
- **Superseded statement:** "lawnmower is 4.3 s faster than the spiral at 10 °/s" (search study). With physical smear and that study's fixed tolerance, the 10 °/s advantage disappears. It exists only with the derived tolerance (§5.1, −4.55 s).

### 5.3 Tier-1 confirmation (`darkhorse-tier1/campaign/confirm-v2`)

- Of all cell-level PS-row pass counts (excluding PS-20), 10 change. All are in CGT jitter cells, and each moves by 1–3 of 20 runs, in both directions.
- Of 1,599 paired CGT − baseline intervals, 5 change significance:
  - 4 are acquisition-time comparisons with 0–2 runs where both arms acquired;
  - 1 is a lock-retention interval in platform/figure8-20 whose lower bound moves from 0.02 to 0.00.
- **No Tier-1 conclusion changes.**
- The disturbance claims (CGT vs baseline under jitter / vibration) rest on the target-in-view disturbance campaign, re-confirmed on the physical renderer by DIST-4C.

## 6. Where the corrected numbers are used

The current-status documents in this tree quote the corrected values and mark the old ones superseded: R16 in `docs/SIH26169_FINAL_REQUIREMENTS_STATUS.md`, and `docs/TECHNICAL_REPORT.md` §8.3.

The historical reports keep their original text, which this file supersedes:
- `docs/PHASE4A_SIH_CLOSURE_REPORT.md`
- `docs/PHASE4B_*`
- `docs/PHASE4C_RESEARCH_REPORT.md`

**Phase 4D results** (`docs/PHASE4D_*`) use only the physical renderer.

## 7. Reproduce

```
node scripts/phase4d/smear-audit.mjs docs/<campaign> ... > docs/phase4d/audit/smear-audit.json
scripts/phase4d/run-reexec.sh                       # default-mode reproduction + physical re-execution
node scripts/phase4d/reexec-summary.mjs docs/phase4d/reexec docs/phase4d/audit/smear-audit.json
node scripts/phase4d/build-corrected.mjs docs/<campaign> docs/phase4d/reexec/<campaign_> docs/phase4d/corrected/<campaign_>
node scripts/phase4a/acq-ab-analyse.mjs docs/phase4d/corrected/phase4a_acquisition-ab
node scripts/fsoc-darkhorse-search-report.mjs docs/phase4d/corrected/darkhorse-search_campaign_confirm-v2 --candidate HB_lawnmower
```

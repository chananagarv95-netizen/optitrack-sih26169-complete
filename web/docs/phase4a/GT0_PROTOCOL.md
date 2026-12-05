# GT-0 — human-reviewed real recordings: procedure (prepared in Phase 4A, not run)

**Source rules:** `docs/PHASE2_GROUND_TRUTH_PROTOCOL.md` §7–§9. They are unchanged here.

**Why GT-0 is still open:**
- The sealed labels (real_0009–0011, `annotation_v1`, frozen by SHA-256) were made by an AI annotator (`annotator_id: claude-opus-5-5…`).
- So they may **not** be used to score the tracker until a named human has completed the blind review and §8 acceptance has passed.

## State on 2026-10-02 (MEASURED)

| Item | State |
|---|---|
| RecoveryUSB | Mounted |
| Video identity | All three sealed videos match their frozen labels' `media_sha256` (`docs/phase3/checks/gt0-sealed-sha.txt`). Hash only: no frame was decoded or analysed. |
| Review kit | `datasets/sealed-heldout/human-review/review.html` + 40 images + key. The key was not opened, except to read its field names (`key, recording_id, frame, stratum`). |
| Human review | **Not done** |

## Steps (in order; nothing may be skipped or repeated)

1. **Human review (the user or a named person, not a model).**
   - Open `datasets/sealed-heldout/human-review/review.html` in a browser.
   - For each of the 40 images, mark the beacon centre (click the zoom), or mark *absent* or *ambiguous*.
   - Enter your name and save `human-review.json`.
   - Do **not** open `KEY-do-not-open-before-review.json` first.
2. **Agreement:** `node scripts/phase4a/gt0-agreement.mjs human-review.json`.
   - This writes `ACCEPTANCE.json` (§8: bias CI within ±1.5 px, centre P95 ≤ 5 px, visibility ≥ 95 %, ≥ 40 items).
   - A model name as reviewer is refused.
   - **FAIL means re-annotate, never adjust.**
3. **Freeze the build:** `node scripts/phase4a/gt0-score-once.mjs --freeze`. This records the commit and a `src/` fingerprint.
   - Do this only after every Phase 4A decision is final.
   - Any change to `src/` afterwards blocks scoring.
4. **Score once:** `node scripts/phase4a/gt0-score-once.mjs --score`.
   - **Guards:** it refuses without a PASS acceptance, without the freeze, with a changed `src/`, with a SHA mismatch, or if it has already run (`SCORED.lock`).
   - **What it runs:** the Benchmark Lab real-video path (green laser, 320×240), Baseline and Dark-Horse.
   - **What it writes:** reference scoring (centroid mean / RMSE / P95 / max, detection on visible frames) and the gt-ps-v1 metrics, to `datasets/sealed-heldout/results-<date>/`.
5. **Report:** report the numbers as **MEASURED on real phone footage with human-accepted labels**.
   - Any later algorithm change invalidates the held-out evaluation (§9).
   - The held-out set is never re-scored to improve a number.

**Checked in Phase 4A:** `gt0-score-once.mjs --score` refuses today: "human §8 acceptance missing or not PASS". Nothing was written.

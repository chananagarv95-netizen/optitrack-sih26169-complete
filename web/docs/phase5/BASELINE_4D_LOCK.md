# Phase 5 §1 — immutable Phase 4D baseline

**Locked:** 2026-10-04, at the start of Phase 5.

**Locked trees:** the Phase 4D trees are frozen and are not edited by Phase 5:
- `optitrack-web-PHASE4D-20261003`
- `optitrack-web-PHASE4D-RUN`
- `optitrack-web-PHASE4D-RUN2`
- `optitrack-web-PHASE4D-MB`

Phase 5 works in a new copy, `optitrack-web-PHASE5-20261004`.

## Tree state

| Item | Value |
|---|---|
| git HEAD | `7a4e4b52a1ec912da6ed6aaba81edd352c6846b3`, plus uncommitted Phase 3–4D changes (`git-status.txt`, 97 entries). Nothing has been committed since Phase 3, by instruction. |
| Code manifest | `tree-manifest.sha256`: SHA-256 of 329 code / config / script files under src, scripts, configs, research, packaging, hardware-tests and the GT-1 harness. Digest **`d31d707c5e578470d15d9259bf8d2425821021f5c98586f522799bbf2eb3ac85`**. |

## Defaults (unchanged through Phase 4D)

| Layer | Default |
|---|---|
| API / engine | tracker policy `baseline`; CGT opt-in (`tracker_policy: 'cgt'`) |
| CGT defaults | `cold_search: 'spiral'`, `pull_in: 'pid'`, `candidate_hold_frames: 0`, `search_speed_rule: 'none'` |
| Renderer | `smear_model: 'clamp24'` (legacy); `'physical'` opt-in, used by every Phase 4C / 4D campaign |
| GUI PS form | baseline tracker; derived smear tolerance (22 px at 5 °/s, 38 px at 10 °/s); lawnmower when CGT is selected |
| Experimental, off | PTOS pull-in, candidate hold, noise-aware speed cap, innovation ROI (video), coverage-triggered full frame (video), multi-beacon (separate tree) |
| Killed / rejected | full-frame coast search for the PS path; jitter noise floor; photometry-conditioned smear |

## Benchmark and evidence identifiers

**Pre-registration:**
- Phase 4C: entries 1, 1a, 2, 3.
- Phase 4D: entries 4D-1, 4D-1a, 4D-2, 4D-3.

All grid SHA-256s are in those logs.

| Item | Result |
|---|---|
| Final regression (Phase 4C, `docs/phase4c/checks/final/`) | darkhorse-check 48 / 48 · PS check 18 / 18 · phase1a 9 / 9 · phase1b 13 / 13 · benchmark 5 / 5 · library re-verify 6 / 6 |
| Hold merge (Phase 4D) | build 0 · self-check 5 / 5 · darkhorse-check 48 / 48 |
| Key measured results (Phase 4D) | see `docs/PHASE4D_FINAL_STATUS.md` A–J |

## PS requirement status at lock

`docs/SIH26169_FINAL_REQUIREMENTS_STATUS.md` as of Phase 4C, plus the Phase 4D R16 correction:

| Status | Count |
|---|---|
| IMPLEMENTED | 51 |
| PARTIAL | 20 |
| SIMULATED | 2 |
| EXPERIMENTAL | 1 |
| UNVERIFIED | 1 |
| MISSING | 2 |

Phase 5 rewrites that file as a full gap matrix. This lock records the counts it starts from.

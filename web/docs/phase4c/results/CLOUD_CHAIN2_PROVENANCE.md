# Chain 2 (A2-dev, A1, D2, Phase 7) — cloud run provenance and local verification

**Where it ran:**
- a cloud session on a second account: 4 cores, Node v22.22.0, 2026-10-02 19:39–20:36 UTC;
- on the frozen code of `optitrack-web-PHASE4C-RUN2`, pushed as the private repo `chananagarv95-netizen/optitrack-phase4c-chain2` (commit `9010557`; results branch `chain2-results` at `4af6f4d`);
- exports contain no secrets, recordings, videos or build output. The grid SHA-256s match pre-registration entry 2.

**Cloud log:** all four campaigns `exit 0`, `VERIFIED … 0 differences` (`chain2.log`).

**Local checks** (this Mac, Node v24.13.1; `optitrack-web-PHASE4C-RUN2/docs/phase4c/campaigns-cloud/LOCAL_VERIFY.txt`):

| Check | Result |
|---|---|
| Raw-log non-timing hashes, all 4,196 runs | identical |
| Per-run evaluations recomputed from raw logs, all 4,196 | identical |
| Re-simulation of 17 sampled runs (`fsoc-darkhorse-replay.mjs`) across all four campaigns | 17/17 **IDENTICAL** frame by frame. So the simulation is reproducible across Node 22 and Node 24. |
| Cell-summary hash, A1 and A2-dev | identical |
| Cell-summary hash, D2 and Phase 7 | **differs**, explained in the next table |

**Why the D2 and Phase 7 summary hashes differ:**

| Campaign | Numbers | Differing | Max abs diff | Max rel diff |
|---|---|---|---|---|
| D2 | 4,780 | 2 | 1.0e-15 | 7.5e-15 |
| Phase 7 | 14,304 | 15 | 4.4e-16 | 2.6e-15 |

- Every differing number is a Clopper–Pearson `ci95` bound. Those are computed with transcendental functions, whose last bit differs between V8 versions.
- No run-level quantity differs. The pre-registered decisions are computed from the per-run records (`scripts/phase4c/extract.mjs`, `decide.mjs`), not from these interval fields.

**Verdict:** the cloud results are used as SIMULATED evidence with full run-level verification. FPS or timing quantities from the cloud machine are not used for anything.

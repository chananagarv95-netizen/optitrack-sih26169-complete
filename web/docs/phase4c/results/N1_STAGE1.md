# N1 stage 1 — adaptive acquisition FOV envelope (CALCULATED; no simulation)

**Script:** `node research/acquisition-model/n1-envelope.mjs`.

**Formula and rule:** fixed in `docs/PHASE4C_RESEARCH_EXPERIMENT_PLAN.md` §D3 / N1.

**The bound:**
- It is the Phase 4A blind-coverage bound, generalised by an FOV factor z. z = 1 reproduces the Phase 4A DERIVED ceiling (45 % at 5 °/s), and the script asserts this.
- A wider FOV is modelled as z × z binning on the same optics.

| z | FOV ° | ceiling P(≤ 2 s), 5 °/s | ceiling with T = 2 − h (h = 1.1 s) | beacon px | smear px | peak SNR (σ) at σ 10 | P_d at σ 10 | confirmation margin (≥ 10 σ) | peak SNR at σ 20 |
|---|---|---|---|---|---|---|---|---|---|
| 1 | 4 × 3 | 44 % | 24 % | 10.0 | 22.6 | 6.1 | 0.87 | no | 3.2 |
| 1.5 | 6 × 4.5 | 72 % | 42 % | 6.7 | 15.1 | 9.2 | 1.00 | no | 4.8 |
| 2 | 8 × 6 | 100 % | 64 % | 5.0 | 11.3 | 12.3 | 1.00 | yes | 6.4 |
| 3 | 12 × 9 | 100 % | 100 % | 3.3 | 7.5 | 18.4 | 1.00 | yes | 9.5 |

**Stage-1 rule** (abandon if no z ∈ {1.5, 2, 3} gives a ceiling > 60 % at 5 °/s with P_d ≥ 0.9 at σ 10 DN): **NOT abandoned**.

**Caveats:**
- These are upper bounds, with no path-follower lag or edge effects.
- The SNR uses the continuous streak form at diagonal slew, the worst case. Measured acceptance at z = 1, σ 10 DN, 5 °/s is ≈ 100 % (A2), so P_d here is pessimistic.
- The "T = 2 − h" column subtracts the measured ≈ 1.1 s handover (D2 `ptos` reaches 0.6–0.8 s). It is a stricter, POST-HOC variant of the plan's T = 2 s.
- At z = 3 the beacon is 3.3 binned px, so a narrow-FOV switch is needed after detection to meet PS-17 (10 px). That switch adds its own handover.

**Verdict:**
- Stage 1 does **not** abandon N1: z = 1.5 gives 72 %, and z ≥ 2 reaches 100 % with P_d ≈ 1.
- It is the only lever found in Phase 4B / 4C that lifts the ≤ 2 s coverage ceiling. z ≥ 2 also clears the 10 σ confirmation edge of `docs/PHASE4C_ACQUISITION_MODEL_RESULTS.md` §5.
- **Stage 2 is not run.** It needs DEC-2: whether a run-time FOV change counts as the PS's "user-defined FOV" (`docs/PHASE4C_WORKITEM_MAP.md`). That decision belongs to the user.
- N1 stays **RESEARCH**.

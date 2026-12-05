# G1 — PS-max miss split (registered analysis on the eval-02 PS-max records): RESULT

**Data:**
- the 4 eval-02 PS-max videos (linear, circular, figure-8, random), re-rendered deterministically from `benchmarks/gt-ps-v1/scenarios-eval02.json`;
- scored on the default PS path with CGT (`benchmarks/gt-ps-v1/results/dev-4c/`), against the GT-1 truth files;
- MEASURED on synthetic truth.

**Classification** of every truth-visible frame without an accepted measurement and without a valid lock (916 frames):

| Class | Frames | Share |
|---|---|---|
| (a) truth outside the maximum detection ROI: > 101 px from the prediction = gate max 70 + ROI margin 26 + 5 px. **Gate-limited.** | 788 | **86.0 %** |
| (b) truth inside the minimum ROI (≤ 40 px) and no candidate above threshold. **SNR-limited.** | 25 | **2.7 %** |
| (c) a candidate existed but was rejected by a gate | 67 | 7.3 % |
| ambiguous ROI band (40–101 px) | 36 | 3.9 % |
| estimator not initialised | 0 | — |

**Decision** (pre-registered, `docs/PHASE4C_RESEARCH_EXPERIMENT_PLAN.md` G1):
- **Hypothesis (a) > 50 %: SUPPORTED** (86.0 %).
- **(b) < 20 %, even with the whole ambiguous band counted as SNR-limited (≤ 6.7 %).** Track-before-detect (G2), in-gate low-confidence rescue and matched-filter front ends are therefore **CLOSED for the PS-max problem**, and G2 is not run.
- PS-max loss is a gate / prediction problem, consistent with COR-C5. That is the case H1 addresses.

**Method note:** records hold the prediction (`tx, ty` when no measurement was accepted) but not the instantaneous ROI radius. The classes therefore use the ROI's fixed bounds: gateMin 14 / gateMax 70 px plus the 26 px ROI margin. The band between them is reported separately, not assigned.

**Script:** `scripts/phase4c/video-decide.mjs` (section G1). Output: `docs/phase4c/checks/dev4c-video-dev.md`.

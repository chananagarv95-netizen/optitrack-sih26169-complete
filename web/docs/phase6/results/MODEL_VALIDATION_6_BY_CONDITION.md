# Phase 6 entry 6-1 — model results by held-out condition (post-hoc breakdown of MODEL_VALIDATION_6.md; the pre-registered verdict is unchanged)

| condition | cells | F3 (\|RMST resid\| ≤ 1 s) | F4 (P ≤ 2 s within tol.) | RMST residual range s | P(≤ 2 s) pred → meas (mean over cells) | calibration used |
|---|---|---|---|---|---|---|
| v7_s0 | 8 | 8/8 | 8/8 | -0.36 to +0.08 | 31.4 % → 33.2 % | σ 0 table, L 28 not calibrated → L 38 back-off |
| v7_s10 | 8 | 8/8 | 3/8 | -0.05 to +0.72 | 26.1 % → 15.5 % | σ 10 table, L 28 not calibrated → L 38 back-off |
| v5_s15 | 8 | 0/8 | 4/8 | -8.97 to -7.07 | 0.0 % → 7.0 % | **no σ 15 table → zero observability** |
| v10_s15 | 8 | 0/8 | 0/8 | -7.05 to -4.74 | 0.0 % → 12.0 % | **no σ 15 table → zero observability** |
| v5_j5 | 8 | 8/8 | 8/8 | -0.09 to +0.14 | 31.3 % → 30.0 % | σ 0, L 22 (calibrated); jitter not modelled |

# Phase 4C video experiments on GT-1 (pre-registered; MEASURED on synthetic truth)

Videos: 4 (circular_psmax, figure8_psmax, linear_psmax, random_psmax). LOCK_RADIUS_PX = 20.

| video | arm | detection % | centroid RMSE / max px | acq s | loss % | false-lock frames | reacq max s (failed) |
|---|---|---|---|---|---|---|---|
| circular_psmax | def | 64.3 | 0.180 / 0.948 | 1.133 | 36.31 | 12 | 0.400 (0) |
| circular_psmax | h1 | 66.5 | 0.175 / 0.979 | 0.433 | 34.33 | 13 | 0.600 (0) |
| circular_psmax | h2 | 20.2 | 0.168 / 0.360 | 0.433 | 86.57 | 12 | 1.467 (0) |
| circular_psmax | h12 | 70.3 | 0.169 / 0.457 | 0.433 | 29.85 | 13 | 0.033 (0) |
| circular_psmax | e1 | 94.4 | 0.173 / 1.000 | 0.700 | 4.73 | 19 | 0.033 (0) |
| circular_psmax | e2 | 94.2 | 0.168 / 0.457 | 0.433 | 5.04 | 14 | 0.033 (0) |
| circular_psmax | s24 | 66.1 | 0.173 / 0.769 | 0.233 | 36.16 | 6 | 0.433 (0) |
| circular_psmax | b2 | 66.1 | 0.173 / 0.769 | 0.233 | 36.16 | 6 | 0.433 (0) |
| figure8_psmax | def | 47.4 | 0.173 / 0.402 | 1.433 | 69.17 | 15 | 1.733 (0) |
| figure8_psmax | h1 | 79.6 | 0.168 / 0.404 | 0.233 | 20.48 | 8 | 1.300 (0) |
| figure8_psmax | h2 | 29.3 | 0.205 / 1.198 | 0.233 | 78.04 | 19 | 1.467 (0) |
| figure8_psmax | h12 | 86.2 | 0.173 / 0.890 | 0.233 | 13.84 | 7 | 1.467 (0) |
| figure8_psmax | e1 | 92.3 | 0.175 / 1.109 | 0.567 | 7.71 | 23 | 0.100 (0) |
| figure8_psmax | e2 | 97.6 | 0.172 / 0.890 | 0.233 | 2.21 | 8 | 0.100 (0) |
| figure8_psmax | s24 | 29.7 | 0.171 / 0.402 | 1.100 | 81.01 | 10 | 4.200 (0) |
| figure8_psmax | b2 | 29.7 | 0.171 / 0.402 | 1.100 | 81.01 | 10 | 4.200 (0) |
| linear_psmax | def | 60.3 | 0.172 / 0.757 | 2.167 | 38.43 | 11 | 0.900 (0) |
| linear_psmax | h1 | 71.9 | 0.166 / 0.396 | 0.233 | 29.89 | 13 | 1.867 (0) |
| linear_psmax | h2 | 28.8 | 0.178 / 0.718 | 0.233 | 75.28 | 18 | 0.467 (0) |
| linear_psmax | h12 | 59.9 | 0.166 / 0.381 | 0.233 | 40.96 | 12 | 1.467 (0) |
| linear_psmax | e1 | 92.7 | 0.169 / 0.446 | 0.733 | 6.26 | 24 | 0.067 (0) |
| linear_psmax | e2 | 94.2 | 0.169 / 0.417 | 0.233 | 5.90 | 21 | 0.067 (0) |
| linear_psmax | s24 | 62.8 | 0.174 / 0.757 | 2.167 | 35.95 | 4 | 0.800 (0) |
| linear_psmax | b2 | 62.8 | 0.174 / 0.757 | 2.167 | 35.95 | 4 | 0.800 (0) |
| random_psmax | def | 71.8 | 0.188 / 1.146 | 1.033 | 28.38 | 13 | 1.133 (0) |
| random_psmax | h1 | 73.2 | 0.171 / 0.390 | 0.233 | 28.97 | 11 | 1.633 (0) |
| random_psmax | h2 | 52.1 | 0.190 / 1.146 | 0.233 | 51.11 | 14 | 1.133 (0) |
| random_psmax | h12 | 77.6 | 0.170 / 0.429 | 0.233 | 24.72 | 10 | 2.167 (0) |
| random_psmax | e1 | 94.2 | 0.185 / 1.146 | 0.800 | 5.71 | 20 | 0.033 (0) |
| random_psmax | e2 | 97.8 | 0.171 / 0.429 | 0.233 | 2.58 | 10 | 0.033 (0) |

## H1 — innovation-covariance ROI

PS-max videos: 4. Pooled visible-frame loss Δ (h1 − default) = -0.1461 [-0.2437, -0.0481] (fraction; 80 one-second blocks).
Guards: max accepted-measurement error on PS-max = 0.979 px (≤ 1.5); clean/noise detection drops > 1 pp: none.
**H1: PASS** (rule: CI entirely below 0, and guards).

## H2 — bounded jitter as measurement noise

Comparison: h12 vs h1 (H1 passed: H1 in force). False-lock frames per 1 s block Δ = -0.0375 [-0.2000, 0.1250] (mean per block; 80 blocks).
Guards: clean/noise loss up > 1 pp: none; RMSE up > 0.05 px: none; figure-8/random loss up > 1 pp: none.
**H2: FAIL**.

## E1 — coverage-triggered gate widening

≤ 1 s reacquisitions: e1 8/8 vs default 5/8.
Guards: false-lock frames up in 4 of 4 (circular_psmax, figure8_psmax, linear_psmax, random_psmax; limit 2); loss worse > 1 pp: none.
**E1: FAIL**.

## E2 — gated full-frame re-entry, Phase 3 rule 2 unchanged (full-frame + H1 + H2 vs gate + H1 + H2)

Median loss 24.72 % → 2.58 %. Worse by > 1 pp: none. ≤ 1 s reacquisition lost: none. False-lock frames up: circular_psmax, figure8_psmax, linear_psmax (3, limit 2).
**E2 (rule 2): NOT MET**.

## B2 — photometry-conditioned smear acceptance (rule-3 criteria vs default)

Main: detection down > 1 pp: figure8_psmax, random_psmax; loss up > 1 pp: figure8_psmax, random_psmax; RMSE up > 0.05 px: none; false-lock frames up: 0 (—; limit 2).
Blur / stress (detection %, default → unconditional 24 px → B2; B2 must keep ≥ half the gain):
**B2: FAIL**.

## G1 — PS-max miss split (default CGT path)

Visible frames without an accepted measurement: 916. (a) truth outside the maximum ROI (> 101 px from the prediction, gate-limited): 788 (86.0 %); (b) truth inside the minimum ROI (≤ 40 px) and no candidate (SNR-limited): 25 (2.7 %); (c) a candidate existed but was rejected by a gate: 67 (7.3 %); ambiguous ROI band: 36 (3.9 %); estimator not initialised: 0.
Pre-registered: hypothesis (a) > 50 %; TBD / rescue / matched filter closed if (b) < 20 %. Upper bound on (b) including the ambiguous band: 6.7 %.


# Phase 4D candidate hold / noise_cap — DEVELOPMENT sanity (DEV; not evidence; SIMULATED)

Campaign `docs/phase4d/hold/dev-campaign`; 224 runs; dev seeds 109010–109016. RMST over 15 s; paired Δ = arm − default over (motion, seed), 95 % percentile bootstrap.

| stratum | arm | runs | RMST(15 s) | Δ RMST vs default [95 %] | P(lock ≤ 2 s) | acquired ≤ 15 s | false locks (wrong-target) | U per run | holds per run | median acq from first visible s |
|---|---|---|---|---|---|---|---|---|---|---|
| dev_s10 | default | 28 | 8.69 | — | 0.0 % | 75.0 % | 0 (0) | 13.6 | 0.00 | 1.37 |
| dev_s10 | hold9 | 28 | 3.72 | -4.97 [-7.05, -2.89] | 28.6 % | 100.0 % | 0 (0) | 2.7 | 1.00 | 1.10 |
| dev_s10 | hold9_noise_cap | 28 | 3.84 | -4.85 [-7.00, -2.78] | 28.6 % | 100.0 % | 0 (0) | 2.5 | 1.00 | 1.10 |
| dev_s10 | noise_cap | 28 | 5.76 | -2.93 [-4.88, -1.04] | 0.0 % | 100.0 % | 0 (0) | 7.4 | 0.00 | 1.27 |
| dev_s20 | default | 28 | 10.97 | — | 0.0 % | 50.0 % | 0 (0) | 1.9 | 0.00 | 9.40 |
| dev_s20 | hold9 | 28 | 6.82 | -4.15 [-6.43, -2.07] | 28.6 % | 75.0 % | 0 (0) | 2.3 | 0.79 | 1.37 |
| dev_s20 | hold9_noise_cap | 28 | 5.70 | -5.28 [-7.85, -2.69] | 28.6 % | 96.4 % | 0 (0) | 2.5 | 0.96 | 1.10 |
| dev_s20 | noise_cap | 28 | 8.13 | -2.85 [-5.05, -0.75] | 0.0 % | 89.3 % | 0 (0) | 9.9 | 0.00 | 1.70 |

Per motion (RMST(15 s) / acquired ≤ 15 s):

| stratum | motion | default | hold9 | hold9_noise_cap | noise_cap |
|---|---|---|---|---|---|
| dev_s10 | circular | 9.89 / 5/7 | 3.68 / 7/7 | 3.77 / 7/7 | 4.97 / 7/7 |
| dev_s10 | figure8 | 8.31 / 5/7 | 3.80 / 7/7 | 3.90 / 7/7 | 7.31 / 7/7 |
| dev_s10 | linear | 7.08 / 6/7 | 3.78 / 7/7 | 3.91 / 7/7 | 5.26 / 7/7 |
| dev_s10 | random | 9.50 / 5/7 | 3.64 / 7/7 | 3.79 / 7/7 | 5.49 / 7/7 |
| dev_s20 | circular | 10.99 / 3/7 | 7.03 / 5/7 | 4.92 / 7/7 | 6.42 / 7/7 |
| dev_s20 | figure8 | 11.86 / 3/7 | 7.90 / 5/7 | 5.75 / 7/7 | 8.27 / 6/7 |
| dev_s20 | linear | 10.43 / 4/7 | 5.71 / 6/7 | 6.73 / 6/7 | 9.61 / 6/7 |
| dev_s20 | random | 10.62 / 4/7 | 6.65 / 5/7 | 5.38 / 7/7 | 8.20 / 6/7 |

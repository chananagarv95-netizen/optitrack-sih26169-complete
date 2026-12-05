# Phase 4C P2 — two labelled acquisition metrics (SIMULATED; reporting only)

`acquisition_cold_s` is the PS-16 number and stays primary. `acquisition_from_first_visible_s` starts the clock at the first frame where the target is truth-visible. It separates search coverage from detection plus handover.

| campaign | stratum | arm | runs | P(cold ≤ 2 s) | median cold s | P(from-first-visible ≤ 2 s) | median from-first-visible s | median first-visible s |
|---|---|---|---|---|---|---|---|---|
| 4A-acq-AB | acq10_clean | baseline_s0 | 100 | 0.0 % | > 15 | 0.0 % | > 15 | 5.40 |
| 4A-acq-AB | acq10_clean | baseline_s24 | 100 | 12.0 % | 6.77 | 80.0 % | 1.10 | 5.40 |
| 4A-acq-AB | acq10_clean | baseline_sD | 100 | 12.0 % | 6.77 | 80.0 % | 1.10 | 5.40 |
| 4A-acq-AB | acq10_clean | cgt_s0_lawn | 100 | 0.0 % | > 15 | 1.0 % | > 15 | 2.53 |
| 4A-acq-AB | acq10_clean | cgt_s0_spiral | 100 | 0.0 % | > 15 | 0.0 % | > 15 | 5.40 |
| 4A-acq-AB | acq10_clean | cgt_s0_spiralcs | 100 | 8.0 % | > 15 | 8.0 % | > 15 | 3.77 |
| 4A-acq-AB | acq10_clean | cgt_s24_lawn | 100 | 16.0 % | 3.63 | 96.0 % | 1.03 | 2.53 |
| 4A-acq-AB | acq10_clean | cgt_s24_spiral | 100 | 12.0 % | 6.77 | 80.0 % | 1.10 | 5.40 |
| 4A-acq-AB | acq10_clean | cgt_s24_spiralcs | 100 | 16.0 % | 5.03 | 92.0 % | 1.10 | 3.77 |
| 4A-acq-AB | acq10_clean | cgt_sD_lawn | 100 | 16.0 % | 3.63 | 96.0 % | 1.03 | 2.53 |
| 4A-acq-AB | acq10_clean | cgt_sD_spiral | 100 | 12.0 % | 6.77 | 80.0 % | 1.10 | 5.40 |
| 4A-acq-AB | acq10_clean | cgt_sD_spiralcs | 100 | 16.0 % | 5.03 | 92.0 % | 1.10 | 3.77 |
| 4A-acq-AB | acq10_psnoise | baseline_s0 | 32 | 0.0 % | > 15 | 0.0 % | > 15 | 6.37 |
| 4A-acq-AB | acq10_psnoise | baseline_s24 | 32 | 0.0 % | 11.07 | 65.6 % | 1.10 | 6.37 |
| 4A-acq-AB | acq10_psnoise | baseline_sD | 32 | 0.0 % | 11.07 | 65.6 % | 1.10 | 6.37 |
| 4A-acq-AB | acq10_psnoise | cgt_s0_lawn | 32 | 0.0 % | > 15 | 0.0 % | > 15 | 3.87 |
| 4A-acq-AB | acq10_psnoise | cgt_s0_spiral | 32 | 0.0 % | > 15 | 0.0 % | > 15 | 6.37 |
| 4A-acq-AB | acq10_psnoise | cgt_s0_spiralcs | 32 | 0.0 % | > 15 | 0.0 % | > 15 | 4.23 |
| 4A-acq-AB | acq10_psnoise | cgt_s24_lawn | 32 | 0.0 % | 4.90 | 100.0 % | 1.03 | 3.87 |
| 4A-acq-AB | acq10_psnoise | cgt_s24_spiral | 32 | 0.0 % | 11.10 | 65.6 % | 1.10 | 6.37 |
| 4A-acq-AB | acq10_psnoise | cgt_s24_spiralcs | 32 | 0.0 % | 5.57 | 90.6 % | 1.07 | 4.23 |
| 4A-acq-AB | acq10_psnoise | cgt_sD_lawn | 32 | 0.0 % | 4.90 | 100.0 % | 1.03 | 3.87 |
| 4A-acq-AB | acq10_psnoise | cgt_sD_spiral | 32 | 0.0 % | 11.10 | 65.6 % | 1.10 | 6.37 |
| 4A-acq-AB | acq10_psnoise | cgt_sD_spiralcs | 32 | 0.0 % | 5.57 | 90.6 % | 1.07 | 4.23 |
| 4A-acq-AB | acq5_clean | baseline_s0 | 100 | 0.0 % | > 15 | 0.0 % | > 15 | 4.13 |
| 4A-acq-AB | acq5_clean | baseline_s24 | 100 | 12.0 % | 11.83 | 58.0 % | 1.17 | 4.13 |
| 4A-acq-AB | acq5_clean | baseline_sD | 100 | 12.0 % | 11.93 | 56.0 % | 1.17 | 4.13 |
| 4A-acq-AB | acq5_clean | cgt_s0_lawn | 100 | 0.0 % | > 15 | 16.0 % | > 15 | 4.13 |
| 4A-acq-AB | acq5_clean | cgt_s0_spiral | 100 | 0.0 % | > 15 | 0.0 % | > 15 | 4.13 |
| 4A-acq-AB | acq5_clean | cgt_s0_spiralcs | 100 | 12.0 % | > 15 | 12.0 % | > 15 | 5.47 |
| 4A-acq-AB | acq5_clean | cgt_s24_lawn | 100 | 19.0 % | 5.20 | 99.0 % | 1.10 | 4.13 |
| 4A-acq-AB | acq5_clean | cgt_s24_spiral | 100 | 12.0 % | 11.83 | 58.0 % | 1.17 | 4.13 |
| 4A-acq-AB | acq5_clean | cgt_s24_spiralcs | 100 | 12.0 % | 7.03 | 93.0 % | 1.10 | 5.47 |
| 4A-acq-AB | acq5_clean | cgt_sD_lawn | 100 | 19.0 % | 5.20 | 99.0 % | 1.10 | 4.13 |
| 4A-acq-AB | acq5_clean | cgt_sD_spiral | 100 | 12.0 % | 11.93 | 56.0 % | 1.17 | 4.13 |
| 4A-acq-AB | acq5_clean | cgt_sD_spiralcs | 100 | 12.0 % | 7.03 | 93.0 % | 1.10 | 5.47 |
| 4A-acq-AB | acq5_psnoise | baseline_s0 | 32 | 0.0 % | > 15 | 0.0 % | > 15 | 9.40 |
| 4A-acq-AB | acq5_psnoise | baseline_s24 | 32 | 0.0 % | > 15 | 37.5 % | > 15 | 9.40 |
| 4A-acq-AB | acq5_psnoise | baseline_sD | 32 | 0.0 % | > 15 | 37.5 % | > 15 | 9.40 |
| 4A-acq-AB | acq5_psnoise | cgt_s0_lawn | 32 | 0.0 % | > 15 | 9.4 % | > 15 | 5.87 |
| 4A-acq-AB | acq5_psnoise | cgt_s0_spiral | 32 | 0.0 % | > 15 | 0.0 % | > 15 | 9.40 |
| 4A-acq-AB | acq5_psnoise | cgt_s0_spiralcs | 32 | 0.0 % | > 15 | 0.0 % | > 15 | 7.77 |
| 4A-acq-AB | acq5_psnoise | cgt_s24_lawn | 32 | 0.0 % | 6.87 | 100.0 % | 1.03 | 5.87 |
| 4A-acq-AB | acq5_psnoise | cgt_s24_spiral | 32 | 0.0 % | > 15 | 37.5 % | > 15 | 9.40 |
| 4A-acq-AB | acq5_psnoise | cgt_s24_spiralcs | 32 | 0.0 % | 8.90 | 87.5 % | 1.10 | 7.77 |
| 4A-acq-AB | acq5_psnoise | cgt_sD_lawn | 32 | 0.0 % | 6.87 | 100.0 % | 1.03 | 5.87 |
| 4A-acq-AB | acq5_psnoise | cgt_sD_spiral | 32 | 0.0 % | > 15 | 37.5 % | > 15 | 9.40 |
| 4A-acq-AB | acq5_psnoise | cgt_sD_spiralcs | 32 | 0.0 % | 8.90 | 87.5 % | 1.10 | 7.77 |
| B1 | b1_10_clean | cgt_s0_lawn | 100 | 0.0 % | > 15 | 4.0 % | > 15 | 2.60 |
| B1 | b1_10_clean | cgt_s22_lawn | 100 | 4.0 % | 12.53 | 39.0 % | 10.63 | 2.60 |
| B1 | b1_10_clean | cgt_s24_lawn | 100 | 4.0 % | 11.07 | 42.0 % | 10.60 | 2.60 |
| B1 | b1_10_clean | cgt_s30_lawn | 100 | 12.0 % | 5.03 | 85.0 % | 1.07 | 2.60 |
| B1 | b1_10_clean | cgt_s38_lawn | 100 | 17.0 % | 4.50 | 96.0 % | 1.03 | 2.60 |
| B1 | b1_10_clean | cgt_s46_lawn | 100 | 17.0 % | 4.50 | 97.0 % | 1.03 | 2.60 |
| B1 | b1_10_sigma10 | cgt_s0_lawn | 100 | 0.0 % | > 15 | 4.0 % | > 15 | 2.60 |
| B1 | b1_10_sigma10 | cgt_s22_lawn | 100 | 4.0 % | 7.67 | 47.0 % | 3.93 | 2.60 |
| B1 | b1_10_sigma10 | cgt_s24_lawn | 100 | 4.0 % | 7.67 | 47.0 % | 3.40 | 2.60 |
| B1 | b1_10_sigma10 | cgt_s30_lawn | 100 | 4.0 % | 7.67 | 47.0 % | 3.40 | 2.60 |
| B1 | b1_10_sigma10 | cgt_s38_lawn | 100 | 4.0 % | 7.67 | 47.0 % | 3.40 | 2.60 |
| B1 | b1_10_sigma10 | cgt_s46_lawn | 100 | 4.0 % | 7.67 | 47.0 % | 3.40 | 2.60 |
| B1 | b1_5_clean | cgt_s0_lawn | 100 | 0.0 % | > 15 | 12.0 % | > 15 | 4.33 |
| B1 | b1_5_clean | cgt_s22_lawn | 100 | 16.0 % | 6.70 | 97.0 % | 1.10 | 4.33 |
| B1 | b1_5_clean | cgt_s24_lawn | 100 | 16.0 % | 6.70 | 97.0 % | 1.10 | 4.33 |
| B1 | b1_5_clean | cgt_s30_lawn | 100 | 16.0 % | 6.70 | 97.0 % | 1.10 | 4.33 |
| B1 | b1_5_clean | cgt_s38_lawn | 100 | 16.0 % | 6.70 | 97.0 % | 1.10 | 4.33 |
| B1 | b1_5_clean | cgt_s46_lawn | 100 | 16.0 % | 6.70 | 97.0 % | 1.10 | 4.33 |
| B1 | b1_5_sigma10 | cgt_s0_lawn | 100 | 0.0 % | > 15 | 12.0 % | > 15 | 4.33 |
| B1 | b1_5_sigma10 | cgt_s22_lawn | 100 | 15.0 % | 7.03 | 96.0 % | 1.10 | 4.33 |
| B1 | b1_5_sigma10 | cgt_s24_lawn | 100 | 15.0 % | 7.03 | 96.0 % | 1.10 | 4.33 |
| B1 | b1_5_sigma10 | cgt_s30_lawn | 100 | 15.0 % | 7.03 | 96.0 % | 1.10 | 4.33 |
| B1 | b1_5_sigma10 | cgt_s38_lawn | 100 | 15.0 % | 7.03 | 96.0 % | 1.10 | 4.33 |
| B1 | b1_5_sigma10 | cgt_s46_lawn | 100 | 15.0 % | 7.03 | 96.0 % | 1.10 | 4.33 |
| B1 | b1_7_5_clean | cgt_s0_lawn | 100 | 0.0 % | > 15 | 17.0 % | > 15 | 3.47 |
| B1 | b1_7_5_clean | cgt_s22_lawn | 100 | 6.0 % | 6.50 | 85.0 % | 1.10 | 3.47 |
| B1 | b1_7_5_clean | cgt_s24_lawn | 100 | 6.0 % | 6.07 | 90.0 % | 1.07 | 3.47 |
| B1 | b1_7_5_clean | cgt_s30_lawn | 100 | 12.0 % | 5.63 | 94.0 % | 1.07 | 3.47 |
| B1 | b1_7_5_clean | cgt_s38_lawn | 100 | 15.0 % | 4.60 | 97.0 % | 1.07 | 3.47 |
| B1 | b1_7_5_clean | cgt_s46_lawn | 100 | 15.0 % | 4.60 | 97.0 % | 1.07 | 3.47 |
| B1 | b1_7_5_sigma10 | cgt_s0_lawn | 100 | 0.0 % | > 15 | 17.0 % | > 15 | 3.47 |
| B1 | b1_7_5_sigma10 | cgt_s22_lawn | 100 | 6.0 % | 6.07 | 90.0 % | 1.07 | 3.47 |
| B1 | b1_7_5_sigma10 | cgt_s24_lawn | 100 | 6.0 % | 6.07 | 90.0 % | 1.07 | 3.47 |
| B1 | b1_7_5_sigma10 | cgt_s30_lawn | 100 | 6.0 % | 6.07 | 90.0 % | 1.07 | 3.47 |
| B1 | b1_7_5_sigma10 | cgt_s38_lawn | 100 | 6.0 % | 6.07 | 90.0 % | 1.07 | 3.47 |
| B1 | b1_7_5_sigma10 | cgt_s46_lawn | 100 | 6.0 % | 6.07 | 90.0 % | 1.07 | 3.47 |
| C1 | c1_e3_f30_v10 | cgt_sDg_lawn | 100 | 21.0 % | 4.90 | 99.0 % | 1.03 | 3.93 |
| C1 | c1_e3_f30_v5 | cgt_sDg_lawn | 100 | 22.0 % | 7.43 | 96.0 % | 1.10 | 6.20 |
| C1 | c1_e3_f60_v10 | cgt_sDg_lawn | 100 | 24.0 % | 5.03 | 98.0 % | 1.02 | 4.08 |
| C1 | c1_e3_f60_v5 | cgt_sDg_lawn | 100 | 22.0 % | 7.05 | 96.0 % | 1.08 | 5.97 |
| C1 | c1_e6_f30_v10 | cgt_sDg_lawn | 100 | 20.0 % | 4.90 | 99.0 % | 1.03 | 3.93 |
| C1 | c1_e6_f30_v5 | cgt_sDg_lawn | 100 | 22.0 % | 7.40 | 96.0 % | 1.10 | 6.20 |
| C1 | c1_e6_f60_v10 | cgt_sDg_lawn | 100 | 19.0 % | 5.03 | 96.0 % | 1.02 | 4.08 |
| C1 | c1_e6_f60_v5 | cgt_sDg_lawn | 100 | 22.0 % | 7.05 | 96.0 % | 1.08 | 5.97 |
| C1 | c1_e9_f30_v10 | cgt_sDg_lawn | 100 | 20.0 % | 4.90 | 99.0 % | 1.03 | 3.93 |
| C1 | c1_e9_f30_v5 | cgt_sDg_lawn | 100 | 22.0 % | 7.40 | 96.0 % | 1.10 | 6.20 |
| C1 | c1_e9_f60_v10 | cgt_sDg_lawn | 100 | 19.0 % | 5.03 | 96.0 % | 1.03 | 4.08 |
| C1 | c1_e9_f60_v5 | cgt_sDg_lawn | 100 | 22.0 % | 7.05 | 96.0 % | 1.08 | 5.97 |
| A2 | a2_10_s0 | baseline_sD | 100 | 10.0 % | 6.33 | 78.0 % | 1.13 | 4.43 |
| A2 | a2_10_s0 | cgt_sD_lawn | 100 | 11.0 % | 4.80 | 90.0 % | 1.03 | 2.67 |
| A2 | a2_10_s10 | baseline_sD | 100 | 10.0 % | 9.70 | 50.0 % | 2.00 | 4.43 |
| A2 | a2_10_s10 | cgt_sD_lawn | 100 | 4.0 % | 6.93 | 47.0 % | 3.07 | 2.67 |
| A2 | a2_10_s20 | baseline_sD | 100 | 10.0 % | > 15 | 25.0 % | > 15 | 4.43 |
| A2 | a2_10_s20 | cgt_sD_lawn | 100 | 4.0 % | > 15 | 22.0 % | > 15 | 2.67 |
| A2 | a2_5_s0 | baseline_sD | 100 | 10.0 % | 7.70 | 67.0 % | 1.17 | 4.00 |
| A2 | a2_5_s0 | cgt_sD_lawn | 100 | 9.0 % | 6.67 | 91.0 % | 1.10 | 4.33 |
| A2 | a2_5_s10 | baseline_sD | 100 | 10.0 % | 7.37 | 67.0 % | 1.17 | 4.00 |
| A2 | a2_5_s10 | cgt_sD_lawn | 100 | 9.0 % | 6.70 | 91.0 % | 1.10 | 4.33 |
| A2 | a2_5_s20 | baseline_sD | 100 | 10.0 % | > 15 | 32.0 % | > 15 | 4.00 |
| A2 | a2_5_s20 | cgt_sD_lawn | 100 | 0.0 % | 9.30 | 61.0 % | 1.33 | 4.33 |
| A2 | a2_7_5_s0 | baseline_sD | 100 | 10.0 % | 6.50 | 75.0 % | 1.13 | 4.43 |
| A2 | a2_7_5_s0 | cgt_sD_lawn | 100 | 13.0 % | 6.13 | 92.0 % | 1.07 | 3.60 |
| A2 | a2_7_5_s10 | baseline_sD | 100 | 10.0 % | 6.50 | 64.0 % | 1.17 | 4.43 |
| A2 | a2_7_5_s10 | cgt_sD_lawn | 100 | 5.0 % | 6.13 | 87.0 % | 1.10 | 3.60 |
| A2 | a2_7_5_s20 | baseline_sD | 100 | 10.0 % | > 15 | 25.0 % | > 15 | 4.43 |
| A2 | a2_7_5_s20 | cgt_sD_lawn | 100 | 4.0 % | 15.00 | 41.0 % | 13.80 | 3.60 |
| A2-dev | a2dev_10_s0 | cgt_sD_lawn | 80 | 6.3 % | 5.07 | 93.8 % | 1.03 | 3.97 |
| A2-dev | a2dev_10_s10 | cgt_sD_lawn | 80 | 0.0 % | 5.93 | 68.8 % | 1.20 | 3.97 |
| A2-dev | a2dev_10_s20 | cgt_sD_lawn | 80 | 0.0 % | 10.87 | 32.5 % | 6.97 | 3.97 |
| A2-dev | a2dev_5_s0 | cgt_sD_lawn | 80 | 10.0 % | 7.80 | 98.8 % | 1.10 | 6.70 |
| A2-dev | a2dev_5_s10 | cgt_sD_lawn | 80 | 8.8 % | 7.87 | 97.5 % | 1.10 | 6.70 |
| A2-dev | a2dev_5_s20 | cgt_sD_lawn | 80 | 0.0 % | 9.40 | 77.5 % | 1.23 | 6.70 |
| A2-dev | a2dev_7_5_s0 | cgt_sD_lawn | 80 | 8.8 % | 6.30 | 96.3 % | 1.07 | 5.23 |
| A2-dev | a2dev_7_5_s10 | cgt_sD_lawn | 80 | 0.0 % | 6.77 | 87.5 % | 1.07 | 5.23 |
| A2-dev | a2dev_7_5_s20 | cgt_sD_lawn | 80 | 0.0 % | 8.53 | 58.8 % | 1.40 | 5.23 |
| A1 | a1_s20_v10 | cgt_v10 | 100 | 11.0 % | 10.30 | 45.0 % | 10.03 | 1.60 |
| A1 | a1_s20_v10 | cgt_v4 | 100 | 1.0 % | 5.70 | 82.0 % | 1.13 | 3.37 |
| A1 | a1_s20_v10 | cgt_v5_5 | 100 | 1.0 % | > 15 | 34.0 % | > 15 | 2.33 |
| A1 | a1_s20_v10 | cgt_v7 | 100 | 11.0 % | > 15 | 35.0 % | > 15 | 2.07 |
| A1 | a1_s20_v10 | cgt_v8_5 | 100 | 8.0 % | 13.23 | 41.0 % | 12.10 | 1.53 |
| D1 | d1_10_clean | cgt_sD_lawn | 128 | 14.1 % | 4.60 | 93.8 % | 1.03 | 3.43 |
| D1 | d1_10_clean | cgt_sD_spiral | 128 | 12.5 % | 6.47 | 72.7 % | 1.13 | 4.03 |
| D1 | d1_10_clean | cgt_sD_spiralcs | 128 | 14.8 % | 4.57 | 96.1 % | 1.10 | 3.10 |
| D1 | d1_10_sigma10 | cgt_sD_lawn | 128 | 6.3 % | 6.70 | 56.3 % | 1.30 | 3.43 |
| D1 | d1_10_sigma10 | cgt_sD_spiral | 128 | 12.5 % | 9.90 | 45.3 % | 3.77 | 4.03 |
| D1 | d1_10_sigma10 | cgt_sD_spiralcs | 128 | 15.6 % | 4.50 | 82.8 % | 1.10 | 3.20 |
| D1 | d1_5_clean | cgt_sD_lawn | 128 | 18.8 % | 6.53 | 95.3 % | 1.10 | 5.13 |
| D1 | d1_5_clean | cgt_sD_spiral | 128 | 12.5 % | 7.23 | 63.3 % | 1.17 | 3.53 |
| D1 | d1_5_clean | cgt_sD_spiralcs | 128 | 9.4 % | 6.60 | 94.5 % | 1.13 | 5.47 |
| D1 | d1_5_sigma10 | cgt_sD_lawn | 128 | 18.8 % | 6.53 | 95.3 % | 1.10 | 5.13 |
| D1 | d1_5_sigma10 | cgt_sD_spiral | 128 | 12.5 % | 7.27 | 60.9 % | 1.17 | 3.53 |
| D1 | d1_5_sigma10 | cgt_sD_spiralcs | 128 | 9.4 % | 6.60 | 94.5 % | 1.13 | 5.47 |
| D2 | d2_10 | cgt_pid | 132 | 25.8 % | 4.20 | 79.5 % | 1.10 | 1.17 |
| D2 | d2_10 | cgt_ptos | 132 | 34.8 % | 3.83 | 81.8 % | 0.63 | 1.17 |
| D2 | d2_10 | cgt_ptos_lead | 132 | 34.8 % | 3.80 | 81.8 % | 0.63 | 1.17 |
| D2 | d2_10 | cgt_ptos_smear | 132 | 34.8 % | 3.80 | 81.8 % | 0.70 | 1.17 |
| D2 | d2_5 | cgt_pid | 132 | 37.9 % | 2.90 | 99.2 % | 1.10 | 1.77 |
| D2 | d2_5 | cgt_ptos | 132 | 43.9 % | 2.53 | 99.2 % | 0.77 | 1.77 |
| D2 | d2_5 | cgt_ptos_lead | 132 | 43.9 % | 2.53 | 99.2 % | 0.80 | 1.77 |
| D2 | d2_5 | cgt_ptos_smear | 132 | 43.9 % | 2.53 | 99.2 % | 0.77 | 1.77 |
| P7 | p7_10_acq | cgt_sD_greedy | 160 | 11.9 % | 4.13 | 72.5 % | 1.13 | 2.80 |
| P7 | p7_10_acq | cgt_sD_lawn | 160 | 11.9 % | 5.97 | 80.6 % | 1.10 | 3.93 |
| P7 | p7_10_acq | cgt_sD_spiralcs | 160 | 10.0 % | 6.73 | 74.4 % | 1.10 | 4.90 |
| P7 | p7_10_occl | cgt_sD_greedy | 160 | 13.8 % | 3.97 | 81.9 % | 1.07 | 2.80 |
| P7 | p7_10_occl | cgt_sD_lawn | 160 | 13.8 % | 4.97 | 84.4 % | 1.07 | 3.93 |
| P7 | p7_10_occl | cgt_sD_spiralcs | 160 | 10.0 % | 6.27 | 68.8 % | 1.13 | 4.33 |
| P7 | p7_5_acq | cgt_sD_greedy | 160 | 13.1 % | 6.07 | 97.5 % | 1.10 | 4.87 |
| P7 | p7_5_acq | cgt_sD_lawn | 160 | 13.1 % | 7.83 | 94.4 % | 1.07 | 6.67 |
| P7 | p7_5_acq | cgt_sD_spiralcs | 160 | 8.1 % | 8.90 | 88.1 % | 1.13 | 6.50 |
| P7 | p7_5_occl | cgt_sD_greedy | 160 | 15.0 % | 6.07 | 89.4 % | 1.10 | 4.77 |
| P7 | p7_5_occl | cgt_sD_lawn | 160 | 15.0 % | 8.10 | 77.5 % | 1.10 | 5.97 |
| P7 | p7_5_occl | cgt_sD_spiralcs | 160 | 8.8 % | 9.80 | 70.6 % | 1.13 | 6.27 |

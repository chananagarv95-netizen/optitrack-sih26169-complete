# Phase 4C video experiments on GT-1 (pre-registered; MEASURED on synthetic truth)

Videos: 26 (blur_v120, blur_v240, blur_v240_psmax, blur_v240_s20, blur_v360, blur_v360_s20, circular_clean, circular_noise, circular_psmax, ext_circular_a_psmax, ext_circular_b_psmax, ext_figure8_a_psmax, ext_figure8_b_psmax, ext_linear_a_psmax, ext_linear_b_psmax, ext_random_a_psmax, ext_random_b_psmax, figure8_clean, figure8_noise, figure8_psmax, linear_clean, linear_noise, linear_psmax, random_clean, random_noise, random_psmax). LOCK_RADIUS_PX = 20.

| video | arm | detection % | centroid RMSE / max px | acq s | loss % | false-lock frames | reacq max s (failed) |
|---|---|---|---|---|---|---|---|
| blur_v120 | def | 21.2 | 0.143 / 0.562 | 2.300 | 88.89 | 0 | — (1) |
| blur_v120 | s24 | 100.0 | 0.142 / 0.384 | 0.233 | 0.37 | 0 | 0.033 (0) |
| blur_v120 | b2 | 100.0 | 0.142 / 0.384 | 0.233 | 0.37 | 0 | 0.033 (0) |
| blur_v240 | def | 3.3 | 0.138 / 0.243 | — | — | 0 | — (0) |
| blur_v240 | s24 | 89.9 | 0.165 / 0.529 | 0.233 | 11.69 | 0 | 2.067 (0) |
| blur_v240 | b2 | 89.9 | 0.165 / 0.529 | 0.233 | 11.69 | 0 | 2.067 (0) |
| blur_v240_psmax | def | 1.5 | 0.157 / 0.276 | — | — | 0 | — (0) |
| blur_v240_psmax | s24 | 44.0 | 1.273 / 9.483 | 0.600 | 66.86 | 9 | 3.567 (0) |
| blur_v240_psmax | b2 | 37.2 | 0.619 / 5.456 | 0.600 | 68.56 | 10 | 2.233 (0) |
| blur_v240_s20 | def | 6.2 | 0.177 / 0.389 | — | — | 0 | — (0) |
| blur_v240_s20 | s24 | 98.5 | 0.272 / 1.842 | 0.233 | 1.11 | 0 | 0.167 (0) |
| blur_v240_s20 | b2 | 98.5 | 0.272 / 1.842 | 0.233 | 1.11 | 0 | 0.167 (0) |
| blur_v360 | def | 2.7 | 0.170 / 0.405 | — | — | 0 | — (0) |
| blur_v360 | s24 | 90.8 | 0.208 / 0.624 | 0.233 | 10.76 | 0 | 1.867 (0) |
| blur_v360 | b2 | 90.8 | 0.208 / 0.624 | 0.233 | 10.76 | 0 | 1.867 (0) |
| blur_v360_s20 | def | 4.0 | 0.156 / 0.296 | — | — | 0 | — (0) |
| blur_v360_s20 | s24 | 93.2 | 0.461 / 3.766 | 0.233 | 3.90 | 1 | 0.033 (0) |
| blur_v360_s20 | b2 | 92.3 | 0.406 / 3.688 | 0.233 | 5.57 | 2 | 0.033 (0) |
| circular_clean | def | 100.0 | 0.063 / 0.144 | 0.233 | 0.37 | 0 | 0.033 (0) |
| circular_clean | h1 | 100.0 | 0.063 / 0.144 | 0.233 | 0.37 | 0 | 0.033 (0) |
| circular_clean | h2 | 100.0 | 0.063 / 0.144 | 0.233 | 0.37 | 0 | 0.033 (0) |
| circular_clean | h12 | 100.0 | 0.063 / 0.144 | 0.233 | 0.37 | 0 | 0.033 (0) |
| circular_clean | e1 | 100.0 | 0.063 / 0.144 | 0.233 | 0.37 | 0 | 0.033 (0) |
| circular_clean | e2 | 100.0 | 0.063 / 0.144 | 0.233 | 0.37 | 0 | 0.033 (0) |
| circular_clean | s24 | 100.0 | 0.063 / 0.144 | 0.233 | 0.37 | 0 | 0.033 (0) |
| circular_clean | b2 | 100.0 | 0.063 / 0.144 | 0.233 | 0.37 | 0 | 0.033 (0) |
| circular_noise | def | 92.7 | 0.144 / 0.425 | 0.667 | 0.38 | 0 | 0.033 (0) |
| circular_noise | h1 | 91.0 | 0.143 / 0.425 | 0.667 | 0.38 | 0 | 0.033 (0) |
| circular_noise | h2 | 91.0 | 0.143 / 0.425 | 0.667 | 0.38 | 0 | 0.033 (0) |
| circular_noise | h12 | 90.7 | 0.143 / 0.425 | 0.667 | 0.38 | 0 | 0.033 (0) |
| circular_noise | e1 | 92.7 | 0.144 / 0.425 | 0.667 | 0.38 | 0 | 0.033 (0) |
| circular_noise | e2 | 90.7 | 0.143 / 0.425 | 0.667 | 0.38 | 0 | 0.033 (0) |
| circular_noise | s24 | 100.0 | 0.144 / 0.425 | 0.233 | 0.37 | 0 | 0.033 (0) |
| circular_noise | b2 | 100.0 | 0.144 / 0.425 | 0.233 | 0.37 | 0 | 0.033 (0) |
| circular_psmax | def | 72.5 | 0.180 / 0.956 | 0.567 | 30.25 | 13 | 0.500 (0) |
| circular_psmax | h1 | 87.9 | 0.171 / 0.525 | 0.367 | 11.78 | 16 | 1.533 (0) |
| circular_psmax | h2 | 43.2 | 0.171 / 0.525 | 0.367 | 65.23 | 9 | 3.667 (0) |
| circular_psmax | h12 | 83.0 | 0.171 / 0.525 | 0.367 | 17.94 | 14 | 1.900 (0) |
| circular_psmax | e1 | 93.8 | 0.170 / 0.525 | 0.567 | 6.24 | 25 | 0.033 (0) |
| circular_psmax | e2 | 95.4 | 0.170 / 0.525 | 0.367 | 3.74 | 16 | 0.033 (0) |
| circular_psmax | s24 | 73.1 | 0.203 / 1.759 | 0.233 | 30.61 | 8 | 0.500 (0) |
| circular_psmax | b2 | 73.1 | 0.203 / 1.759 | 0.233 | 30.61 | 8 | 0.500 (0) |
| ext_circular_a_psmax | def | 57.5 | 0.203 / 1.346 | 0.667 | 45.63 | 15 | 2.067 (0) |
| ext_circular_a_psmax | h1 | 79.9 | 0.170 / 0.461 | 0.233 | 21.34 | 6 | 2.067 (0) |
| ext_circular_a_psmax | h2 | 47.4 | 0.175 / 0.461 | 0.233 | 56.22 | 16 | 0.233 (0) |
| ext_circular_a_psmax | h12 | 80.0 | 0.175 / 0.804 | 0.233 | 20.41 | 1 | 2.067 (0) |
| ext_circular_a_psmax | e1 | 97.4 | 0.176 / 1.192 | 0.667 | 1.52 | 6 | 0.033 (0) |
| ext_circular_a_psmax | e2 | 97.6 | 0.169 / 0.461 | 0.233 | 1.67 | 5 | 0.033 (0) |
| ext_circular_b_psmax | def | 65.4 | 0.172 / 0.501 | 2.700 | 25.59 | 9 | 1.300 (0) |
| ext_circular_b_psmax | h1 | 91.0 | 0.174 / 0.570 | 0.233 | 8.35 | 4 | 0.867 (0) |
| ext_circular_b_psmax | h2 | 33.5 | 0.173 / 0.487 | 0.233 | 69.57 | 14 | 1.300 (0) |
| ext_circular_b_psmax | h12 | 88.1 | 0.174 / 0.679 | 0.233 | 11.13 | 4 | 1.233 (0) |
| ext_circular_b_psmax | e1 | 93.8 | 0.175 / 0.638 | 0.800 | 3.83 | 14 | 0.033 (0) |
| ext_circular_b_psmax | e2 | 97.8 | 0.173 / 0.501 | 0.233 | 1.67 | 5 | 0.033 (0) |
| ext_figure8_a_psmax | def | 82.8 | 0.176 / 1.418 | 1.467 | 12.15 | 15 | 0.033 (0) |
| ext_figure8_a_psmax | h1 | 96.7 | 0.165 / 0.485 | 0.533 | 3.02 | 14 | 0.033 (0) |
| ext_figure8_a_psmax | h2 | 40.1 | 0.185 / 1.223 | 0.533 | 63.40 | 20 | 0.067 (0) |
| ext_figure8_a_psmax | h12 | 94.1 | 0.164 / 0.485 | 0.533 | 5.47 | 14 | 0.033 (0) |
| ext_figure8_a_psmax | e1 | 93.0 | 0.171 / 1.076 | 0.600 | 6.63 | 21 | 0.033 (0) |
| ext_figure8_a_psmax | e2 | 96.2 | 0.165 / 0.485 | 0.533 | 3.58 | 15 | 0.033 (0) |
| ext_figure8_b_psmax | def | 73.4 | 0.176 / 0.746 | 0.433 | 28.71 | 16 | 0.433 (0) |
| ext_figure8_b_psmax | h1 | 95.8 | 0.170 / 0.479 | 0.367 | 4.11 | 8 | 0.433 (0) |
| ext_figure8_b_psmax | h2 | 37.9 | 0.181 / 0.839 | 0.367 | 68.60 | 15 | 0.667 (0) |
| ext_figure8_b_psmax | h12 | 82.6 | 0.169 / 0.463 | 0.367 | 19.07 | 11 | 1.167 (0) |
| ext_figure8_b_psmax | e1 | 97.1 | 0.170 / 0.493 | 0.433 | 2.81 | 13 | 0.033 (0) |
| ext_figure8_b_psmax | e2 | 96.9 | 0.170 / 0.479 | 0.367 | 3.55 | 11 | 0.167 (0) |
| ext_linear_a_psmax | def | 54.0 | 0.166 / 0.438 | 1.100 | 47.56 | 12 | 0.567 (0) |
| ext_linear_a_psmax | h1 | 87.9 | 0.170 / 0.438 | 0.233 | 11.87 | 7 | 0.567 (0) |
| ext_linear_a_psmax | h2 | 45.6 | 0.188 / 1.247 | 0.233 | 58.63 | 12 | 2.200 (0) |
| ext_linear_a_psmax | h12 | 73.6 | 0.184 / 1.261 | 0.233 | 30.80 | 8 | 2.200 (0) |
| ext_linear_a_psmax | e1 | 95.8 | 0.175 / 0.587 | 0.500 | 3.95 | 15 | 0.033 (0) |
| ext_linear_a_psmax | e2 | 97.3 | 0.173 / 0.487 | 0.233 | 2.60 | 10 | 0.033 (0) |
| ext_linear_b_psmax | def | 61.2 | 0.157 / 0.373 | 6.100 | 22.39 | 13 | 0.033 (0) |
| ext_linear_b_psmax | h1 | 71.2 | 0.165 / 0.460 | 0.233 | 32.65 | 13 | 1.133 (0) |
| ext_linear_b_psmax | h2 | 50.4 | 0.175 / 1.195 | 0.233 | 52.13 | 18 | 0.233 (0) |
| ext_linear_b_psmax | h12 | 75.3 | 0.165 / 0.460 | 0.233 | 24.68 | 9 | 1.100 (0) |
| ext_linear_b_psmax | e1 | 94.1 | 0.159 / 0.445 | 0.767 | 3.44 | 16 | 0.033 (0) |
| ext_linear_b_psmax | e2 | 96.7 | 0.163 / 0.460 | 0.233 | 2.97 | 10 | 0.033 (0) |
| ext_random_a_psmax | def | 47.8 | 0.195 / 1.237 | 0.233 | 57.33 | 9 | 0.367 (0) |
| ext_random_a_psmax | h1 | 97.4 | 0.184 / 1.742 | 0.233 | 1.86 | 4 | 0.167 (0) |
| ext_random_a_psmax | h2 | 49.8 | 0.194 / 1.376 | 0.233 | 53.99 | 17 | 1.233 (0) |
| ext_random_a_psmax | h12 | 75.3 | 0.166 / 0.692 | 0.233 | 26.16 | 7 | 0.033 (0) |
| ext_random_a_psmax | e1 | 96.5 | 0.184 / 1.237 | 0.233 | 3.34 | 10 | 0.033 (0) |
| ext_random_a_psmax | e2 | 97.3 | 0.170 / 0.692 | 0.233 | 2.60 | 8 | 0.033 (0) |
| ext_random_b_psmax | def | 48.0 | 0.168 / 0.420 | 3.833 | 47.33 | 10 | 1.000 (0) |
| ext_random_b_psmax | h1 | 61.0 | 0.169 / 0.432 | 0.233 | 41.19 | 11 | 1.433 (0) |
| ext_random_b_psmax | h2 | 36.3 | 0.216 / 1.810 | 0.233 | 69.02 | 18 | 1.000 (0) |
| ext_random_b_psmax | h12 | 61.2 | 0.173 / 0.432 | 0.233 | 41.37 | 10 | 2.000 (0) |
| ext_random_b_psmax | e1 | 94.5 | 0.169 / 0.432 | 0.500 | 5.08 | 18 | 0.067 (0) |
| ext_random_b_psmax | e2 | 94.1 | 0.168 / 0.432 | 0.233 | 6.68 | 17 | 0.067 (0) |
| figure8_clean | def | 78.9 | 0.070 / 0.167 | 0.433 | 22.14 | 0 | 2.067 (0) |
| figure8_clean | h1 | 78.9 | 0.070 / 0.167 | 0.433 | 22.14 | 0 | 2.067 (0) |
| figure8_clean | h2 | 78.9 | 0.070 / 0.167 | 0.433 | 22.14 | 0 | 2.067 (0) |
| figure8_clean | h12 | 78.9 | 0.070 / 0.167 | 0.433 | 22.14 | 0 | 2.067 (0) |
| figure8_clean | e1 | 97.6 | 0.069 / 0.167 | 0.433 | 0.38 | 0 | 0.033 (0) |
| figure8_clean | e2 | 97.6 | 0.069 / 0.167 | 0.433 | 0.38 | 0 | 0.033 (0) |
| figure8_clean | s24 | 81.0 | 0.069 / 0.167 | 0.233 | 21.89 | 0 | 2.067 (0) |
| figure8_clean | b2 | 81.0 | 0.069 / 0.167 | 0.233 | 21.89 | 0 | 2.067 (0) |
| figure8_noise | def | 76.2 | 0.144 / 0.410 | 0.233 | 22.63 | 0 | 2.167 (0) |
| figure8_noise | h1 | 75.8 | 0.144 / 0.410 | 0.233 | 22.63 | 0 | 2.167 (0) |
| figure8_noise | h2 | 76.0 | 0.144 / 0.410 | 0.233 | 22.63 | 0 | 2.167 (0) |
| figure8_noise | h12 | 75.6 | 0.144 / 0.410 | 0.233 | 22.63 | 0 | 2.167 (0) |
| figure8_noise | e1 | 95.1 | 0.144 / 0.410 | 0.233 | 0.37 | 0 | 0.033 (0) |
| figure8_noise | e2 | 94.3 | 0.144 / 0.410 | 0.233 | 0.37 | 0 | 0.033 (0) |
| figure8_noise | s24 | 81.0 | 0.146 / 0.410 | 0.233 | 21.89 | 0 | 2.067 (0) |
| figure8_noise | b2 | 81.0 | 0.146 / 0.410 | 0.233 | 21.89 | 0 | 2.067 (0) |
| figure8_psmax | def | 70.0 | 0.188 / 1.047 | 0.233 | 33.95 | 11 | 1.300 (0) |
| figure8_psmax | h1 | 93.6 | 0.175 / 0.453 | 0.233 | 6.31 | 6 | 0.100 (0) |
| figure8_psmax | h2 | 37.2 | 0.202 / 1.520 | 0.233 | 66.23 | 20 | 0.533 (0) |
| figure8_psmax | h12 | 93.8 | 0.175 / 0.454 | 0.233 | 6.49 | 7 | 0.200 (0) |
| figure8_psmax | e1 | 96.7 | 0.191 / 1.520 | 0.233 | 3.53 | 13 | 0.033 (0) |
| figure8_psmax | e2 | 98.0 | 0.175 / 0.454 | 0.233 | 2.41 | 7 | 0.033 (0) |
| figure8_psmax | s24 | 37.9 | 0.196 / 1.047 | 0.233 | 68.65 | 10 | 2.433 (0) |
| figure8_psmax | b2 | 37.9 | 0.196 / 1.047 | 0.233 | 68.65 | 10 | 2.433 (0) |
| linear_clean | def | 100.0 | 0.056 / 0.136 | 0.233 | 0.37 | 0 | 0.033 (0) |
| linear_clean | h1 | 100.0 | 0.056 / 0.136 | 0.233 | 0.37 | 0 | 0.033 (0) |
| linear_clean | h2 | 100.0 | 0.056 / 0.136 | 0.233 | 0.37 | 0 | 0.033 (0) |
| linear_clean | h12 | 100.0 | 0.056 / 0.136 | 0.233 | 0.37 | 0 | 0.033 (0) |
| linear_clean | e1 | 100.0 | 0.056 / 0.136 | 0.233 | 0.37 | 0 | 0.033 (0) |
| linear_clean | e2 | 100.0 | 0.056 / 0.136 | 0.233 | 0.37 | 0 | 0.033 (0) |
| linear_clean | s24 | 100.0 | 0.056 / 0.136 | 0.233 | 0.37 | 0 | 0.033 (0) |
| linear_clean | b2 | 100.0 | 0.056 / 0.136 | 0.233 | 0.37 | 0 | 0.033 (0) |
| linear_noise | def | 95.1 | 0.136 / 0.376 | 0.333 | 0.37 | 0 | 0.033 (0) |
| linear_noise | h1 | 93.6 | 0.135 / 0.376 | 0.333 | 0.37 | 0 | 0.033 (0) |
| linear_noise | h2 | 93.2 | 0.136 / 0.376 | 0.333 | 0.37 | 0 | 0.033 (0) |
| linear_noise | h12 | 93.6 | 0.136 / 0.376 | 0.333 | 0.37 | 0 | 0.033 (0) |
| linear_noise | e1 | 95.1 | 0.136 / 0.376 | 0.333 | 0.37 | 0 | 0.033 (0) |
| linear_noise | e2 | 93.6 | 0.136 / 0.376 | 0.333 | 0.37 | 0 | 0.033 (0) |
| linear_noise | s24 | 100.0 | 0.136 / 0.376 | 0.233 | 0.37 | 0 | 0.033 (0) |
| linear_noise | b2 | 100.0 | 0.136 / 0.376 | 0.233 | 0.37 | 0 | 0.033 (0) |
| linear_psmax | def | 55.7 | 0.216 / 1.294 | 0.233 | 55.66 | 16 | 1.067 (0) |
| linear_psmax | h1 | 79.7 | 0.181 / 1.216 | 0.233 | 22.08 | 10 | 1.600 (0) |
| linear_psmax | h2 | 40.8 | 0.173 / 0.444 | 0.233 | 63.64 | 14 | 1.000 (0) |
| linear_psmax | h12 | 68.5 | 0.173 / 0.694 | 0.233 | 32.65 | 7 | 1.267 (0) |
| linear_psmax | e1 | 96.7 | 0.188 / 1.287 | 0.233 | 3.15 | 13 | 0.033 (0) |
| linear_psmax | e2 | 96.9 | 0.168 / 0.444 | 0.233 | 3.34 | 10 | 0.033 (0) |
| linear_psmax | s24 | 56.8 | 0.209 / 1.294 | 0.233 | 54.92 | 12 | 1.067 (0) |
| linear_psmax | b2 | 56.8 | 0.209 / 1.294 | 0.233 | 54.92 | 12 | 1.067 (0) |
| random_clean | def | 80.8 | 0.059 / 0.163 | 0.233 | 21.89 | 0 | 2.067 (0) |
| random_clean | h1 | 80.8 | 0.059 / 0.163 | 0.233 | 21.89 | 0 | 2.067 (0) |
| random_clean | h2 | 80.8 | 0.059 / 0.163 | 0.233 | 21.89 | 0 | 2.067 (0) |
| random_clean | h12 | 80.8 | 0.059 / 0.163 | 0.233 | 21.89 | 0 | 2.067 (0) |
| random_clean | e1 | 99.8 | 0.059 / 0.163 | 0.233 | 0.37 | 0 | 0.033 (0) |
| random_clean | e2 | 99.8 | 0.059 / 0.163 | 0.233 | 0.37 | 0 | 0.033 (0) |
| random_clean | s24 | 81.0 | 0.059 / 0.163 | 0.233 | 21.89 | 0 | 2.067 (0) |
| random_clean | b2 | 81.0 | 0.059 / 0.163 | 0.233 | 21.89 | 0 | 2.067 (0) |
| random_noise | def | 75.1 | 0.142 / 0.388 | 0.233 | 22.26 | 0 | 2.133 (0) |
| random_noise | h1 | 74.9 | 0.141 / 0.379 | 0.233 | 22.26 | 0 | 2.133 (0) |
| random_noise | h2 | 74.7 | 0.142 / 0.388 | 0.233 | 22.26 | 0 | 2.133 (0) |
| random_noise | h12 | 74.7 | 0.141 / 0.388 | 0.233 | 22.26 | 0 | 2.133 (0) |
| random_noise | e1 | 92.9 | 0.140 / 0.380 | 0.233 | 0.37 | 0 | 0.033 (0) |
| random_noise | e2 | 92.1 | 0.140 / 0.388 | 0.233 | 0.74 | 0 | 0.033 (0) |
| random_noise | s24 | 81.0 | 0.143 / 0.388 | 0.233 | 21.89 | 0 | 2.067 (0) |
| random_noise | b2 | 81.0 | 0.143 / 0.388 | 0.233 | 21.89 | 0 | 2.067 (0) |
| random_psmax | def | 58.6 | 0.169 / 0.604 | 1.100 | 45.22 | 6 | 1.567 (0) |
| random_psmax | h1 | 84.4 | 0.169 / 0.800 | 0.233 | 15.96 | 4 | 1.367 (0) |
| random_psmax | h2 | 50.5 | 0.190 / 1.220 | 0.233 | 52.32 | 16 | 1.233 (0) |
| random_psmax | h12 | 76.0 | 0.169 / 1.084 | 0.233 | 25.79 | 6 | 1.367 (0) |
| random_psmax | e1 | 96.3 | 0.166 / 0.444 | 0.567 | 2.65 | 10 | 0.033 (0) |
| random_psmax | e2 | 97.4 | 0.171 / 1.084 | 0.233 | 2.97 | 10 | 0.033 (0) |
| random_psmax | s24 | 79.7 | 0.179 / 1.187 | 0.967 | 18.38 | 2 | 0.300 (0) |
| random_psmax | b2 | 79.7 | 0.179 / 1.187 | 0.967 | 18.38 | 2 | 0.300 (0) |

## H1 — innovation-covariance ROI

PS-max videos: 12. Pooled visible-frame loss Δ (h1 − default) = -0.2301 [-0.2907, -0.1699] (fraction; 240 one-second blocks).
Guards: max accepted-measurement error on PS-max = 1.742 px (≤ 1.5); clean/noise detection drops > 1 pp: circular_noise -1.65 pp, linear_noise -1.47 pp.
**H1: FAIL** (rule: CI entirely below 0, and guards).

## H2 — bounded jitter as measurement noise

Comparison: h2 vs def (H1 did not pass: vs default). False-lock frames per 1 s block Δ = 0.1833 [0.0208, 0.3500] (mean per block; 240 blocks).
Guards: clean/noise loss up > 1 pp: none; RMSE up > 0.05 px: none; figure-8/random loss up > 1 pp: figure8_psmax 32.28, random_psmax 7.09.
**H2: FAIL**.

## E1 — coverage-triggered gate widening

≤ 1 s reacquisitions: e1 24/24 vs default 13/24.
Guards: false-lock frames up in 3 of 12 (circular_psmax, figure8_psmax, random_psmax; limit 2); loss worse > 1 pp: none.
**E1: FAIL**.

## E2 — gated full-frame re-entry, Phase 3 rule 2 unchanged (full-frame + H1 + H2 vs gate + H1 + H2)

Median loss 17.94 % → 0.38 %. Worse by > 1 pp: none. ≤ 1 s reacquisition lost: none. False-lock frames up: circular_psmax, linear_psmax, random_psmax (3, limit 2).
**E2 (rule 2): NOT MET** — third failure (eval-01, eval-02, eval-03): full-frame coast search KILLED for the PS path (pre-registered).

## B2 — photometry-conditioned smear acceptance (rule-3 criteria vs default)

Main: detection down > 1 pp: figure8_psmax; loss up > 1 pp: figure8_psmax; RMSE up > 0.05 px: none; false-lock frames up: 0 (—; limit 2).
Blur / stress (detection %, default → unconditional 24 px → B2; B2 must keep ≥ half the gain):
- blur_v120: 21.2 → 100.0 → 100.0 (ok)
- blur_v240: 3.3 → 89.9 → 89.9 (ok)
- blur_v240_psmax: 1.5 → 44.0 → 37.2 (ok)
- blur_v240_s20: 6.2 → 98.5 → 98.5 (ok)
- blur_v360: 2.7 → 90.8 → 90.8 (ok)
- blur_v360_s20: 4.0 → 93.2 → 92.3 (ok)
**B2: FAIL**.

## G1 — PS-max miss split (default CGT path)

Visible frames without an accepted measurement: 2495. (a) truth outside the maximum ROI (> 101 px from the prediction, gate-limited): 2282 (91.5 %); (b) truth inside the minimum ROI (≤ 40 px) and no candidate (SNR-limited): 38 (1.5 %); (c) a candidate existed but was rejected by a gate: 53 (2.1 %); ambiguous ROI band: 122 (4.9 %); estimator not initialised: 0.
Pre-registered: hypothesis (a) > 50 %; TBD / rescue / matched filter closed if (b) < 20 %. Upper bound on (b) including the ambiguous band: 6.4 %.


---

## Provenance (added)

| Item | Value |
|---|---|
| Video set | eval-03, fresh: 12 main (seeds 3100–3103) + 6 blur / stress (3200–3205) + 8 PS-max extension (3300–3307). Scenario SHA-256s are in pre-registration entry 2. |
| Where it ran | Scored in the frozen tree `optitrack-web-PHASE4C-RUN3` |
| Integrity | Every MP4 passed `verify.py` before scoring (SHA, 600 / 600 frames, PTS error ≤ 3.3e-7 s). Large MP4s were deleted after scoring, as the harness does; they can be re-rendered and checked against the SHA in `<video>.truth.json`. |
| Interruptions | The run was interrupted twice: an ffprobe probe timeout under load, and the 4 GB disk guard. It was resumed with the same scenarios, arms and tree (`scripts/phase4c/eval03-resume.sh`, `eval03-retry.sh`). |
| Completeness | All 26 videos have every registered arm |
| Decision | `CONFIRM_SET=eval-03 node scripts/phase4c/video-decide.mjs …` |

## Summary of the PS-max videos (12: 4 main + 8 extension)

| Arm | Loss range % | Videos < 5 % loss | False-lock frames, sum | Pre-registered result |
|---|---|---|---|---|
| default (CGT, state-σ ROI) | 12.2–57.3 (median 39.6) | 0 / 12 | 145 | — |
| H1 innovation ROI | 1.9–41.2 | 3 / 12 | 103 | **FAIL** on guards only. Primary Δloss −23.0 pp [−29.1, −17.0]. Guard misses: max accepted error 1.742 px (limit 1.5); detection on circular_noise −1.65 pp and linear_noise −1.47 pp (limit −1 pp); loss on those videos unchanged at 0.38 %. |
| H2 jitter floor R ≥ J²/3 | 52.1–69.6 | 0 / 12 | — | **FAIL**: harmful. False-lock frames +0.18 / block [0.02, 0.35]; figure8_psmax loss +32 pp. |
| H1 + H2 | 5.5–41.4 | 0 / 12 | 98 | (worse than H1 alone on loss) |
| E1 coverage-triggered full frame | 1.5–6.6 | 9 / 12 | 174 | **FAIL** on one guard: false-lock frames up in 3 of 12 main videos (limit 2). ≤ 1 s reacquisition 24 / 24 vs 13 / 24. |
| E2 gated full-frame re-entry (+ H1 + H2) | 1.7–6.7 | 11 / 12 | 124 | **NOT MET** (rule 2): false-lock frames up in 3 main videos (limit 2). Third failure, so full-frame coast search is **KILLED for the PS path**. |
| B2 photometry-conditioned smear | — | — | — | **FAIL**: figure8_psmax detection and loss worse (as with the unconditional 24 px allowance). The blur gains are kept. |

## Classification of the PS-max loss floor (A–E)

**Status:** a judgement from the measured evidence above. The brief names the categories, but no quantitative classification rule was pre-registered.

| Category | Verdict | Evidence |
|---|---|---|
| **C detector observability** | **No** | G1 on eval-03: 91.5 % of the missed visible frames are gate-limited (truth > 101 px from the prediction); 1.5 % are SNR-limited (≤ 6.4 % even with the whole ambiguous band). This replicates eval-02 (86.0 % / 2.7 %). |
| **D PS inconsistency** (for PS-18 loss) | **No** | On the same PS-max videos, E2 reaches < 5 % loss in 11 / 12 and E1 in 9 / 12. The < 5 % loss target is reachable at PS-max. **Separately:** PS-17 (10 px) at PS-max is limited by the ±20 px/frame jitter floor (DERIVED, Phase 4A). That one *is* a PS-level tension, but it is not the loss floor. |
| **A implementation** | **Yes, in part** | The default ROI is sized from the state σ alone. Sizing it from the innovation covariance (H1) removes 23 pp of loss [17, 29]. |
| **B search / re-entry** | **Yes, in part** | After a jitter-induced miss, the coast search window does not contain the beacon. Re-entering on the full frame (E1 / E2) removes most of the remaining loss. |
| **→ E combination** | **E = A + B** | **Promotion is blocked by a false-lock trade-off, not by observability:** every arm that removes the floor adds false-lock frames on 3 of the 12 main videos, against a limit of 2. |

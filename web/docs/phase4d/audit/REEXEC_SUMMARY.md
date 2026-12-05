# Phase 4D evidence cleanup — re-execution summary (SIMULATED)

| Campaign | Runs | Flagged by the screen | Default-mode reproduction (engine equivalence) | Flagged re-executed physical | … of which identical to stored | … with a PS-row change | … with a changed acquisition time | Unflagged sample, physical: identical |
|---|---|---|---|---|---|---|---|---|
| darkhorse-search_campaign_confirm-v2 | 3960 | 758 | 40/40 | 758 | 229 | 230 | 404 | 20/20 |
| darkhorse-search_campaign_dev-v1 | 2640 | 509 | 40/40 | 509 | 139 | 84 | 277 | 20/20 |
| darkhorse-search_campaign_dev-v2 | 1980 | 383 | 40/40 | 383 | 108 | 82 | 207 | 20/20 |
| darkhorse-tier1_campaign_confirm-v1 | 642 | 35 | 40/40 | 35 | 35 | 6 | 0 | 20/20 |
| darkhorse-tier1_campaign_confirm-v2 | 3380 | 519 | 40/40 | 519 | 178 | 61 | 92 | 20/20 |
| darkhorse-tier1_campaign_dev-v1 | 1256 | 156 | 24/40 | 156 | 25 | 23 | 55 | 13/20 |
| darkhorse-tier1_campaign_dev-v2 | 1256 | 157 | 35/40 | 157 | 33 | 17 | 35 | 16/20 |
| phase4a_acquisition-ab | 3168 | 1360 | 40/40 | 1360 | 528 | 206 | 356 | 20/20 |

## Where the changes are

- **darkhorse-search_campaign_confirm-v2**: PS rows changed: PS-16 acquisition 58, PS-17 tracking error 148, PS-18 target loss 150, PS-20 processing 64; acquisition-time changes by stratum: cold_slew10 357, cold_jitter 47.
- **darkhorse-search_campaign_dev-v1**: PS rows changed: PS-16 acquisition 28, PS-17 tracking error 64, PS-18 target loss 66; acquisition-time changes by stratum: cold_slew10 243, cold_jitter 34.
- **darkhorse-search_campaign_dev-v2**: PS rows changed: PS-17 tracking error 67, PS-19 reacquisition 1, PS-18 target loss 66, PS-16 acquisition 34; acquisition-time changes by stratum: cold_slew10 178, cold_jitter 25, cold_nominal 1, reacq 3.
- **darkhorse-tier1_campaign_confirm-v1**: PS rows changed: PS-20 processing 6; acquisition-time changes by stratum: none.
- **darkhorse-tier1_campaign_confirm-v2**: PS rows changed: PS-18 target loss 18, PS-19 reacquisition 13, PS-20 processing 29, PS-16 acquisition 1; acquisition-time changes by stratum: jitter 87, platform 5.
- **darkhorse-tier1_campaign_dev-v1**: PS rows changed: PS-19 reacquisition 2, PS-20 processing 10, PS-16 acquisition 5, PS-18 target loss 8, PS-17 tracking error 1; acquisition-time changes by stratum: platform 2, jitter 50, combined 2, noise 1.
- **darkhorse-tier1_campaign_dev-v2**: PS rows changed: PS-18 target loss 7, PS-20 processing 9, PS-19 reacquisition 1; acquisition-time changes by stratum: jitter 32, platform 3.
- **phase4a_acquisition-ab**: PS rows changed: PS-17 tracking error 131, PS-18 target loss 133, PS-19 reacquisition 2, PS-20 processing 70, PS-16 acquisition 18; acquisition-time changes by stratum: acq10_clean 248, acq10_psnoise 105, acq5_psnoise 3.

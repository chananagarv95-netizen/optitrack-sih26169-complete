# Paused local processes (2026-10-03, ~17:15 IST, user request: laptop overheating)

## Frozen with SIGSTOP

| Process group | PIDs | Progress when frozen |
|---|---|---|
| 4D-3 robustness campaign, `optitrack-web-PHASE4D-RUN2` (`scripts/phase4d/run-local-chains.sh`) | 83461 83474 83624 83625 83626 | 250 / 960 runs |
| Multi-beacon agent's confirm campaign, `optitrack-web-PHASE4D-MB` | 81709 81713 81714 81715 81716 | 289 runs done |

## Resume without a reboot

```
kill -CONT 83461 83474 83624 83625 83626 81709 81713 81714 81715 81716
```

## Resume after a reboot

The PIDs are gone after a reboot. Completed runs are kept, so re-run the same command and the campaign runner skips them.

**4D-3:**
```
cd optitrack-web-PHASE4D-RUN2 && node scripts/fsoc-darkhorse-campaign.mjs --grid configs/phase4d-p4c-robust.json --seeds confirm --out docs/phase4d/campaigns/phase4d-p4c-robust --jobs 3
```
Then run the verify and extract steps from `scripts/phase4d/run-local-chains.sh`. The chain-4 step at its end is **not** needed: 4D-2 runs in the cloud.

**Multi-beacon:**
```
cd optitrack-web-PHASE4D-MB && node scripts/fsoc-darkhorse-campaign.mjs --grid configs/phase4d-mb.json --seeds confirm --out docs/phase4d/multibeacon/campaign-confirm --jobs 4
```

## Stopped (not paused)

The local 4D-1 Phase 4 campaign was stopped at 528 / 3,840 runs. It now runs in cloud shards A and B (entry 4D-1a).

## Running in the cloud

Shards A–D push to branches `shard-a-results` … `shard-d-results`.


## Resolved (2026-10-03, 22:2x–23:xx IST)

| Job | Outcome |
|---|---|
| 4D-3 | Resumed and completed: 960 runs, verified |
| 4D-1 | Completed locally: 3,840 runs, verified |
| 4D-2 | 10 °/s strata from cloud shard D; 5 °/s strata run locally. 4,800 runs, verified. |
| Multi-beacon confirm | Restarted with the same plan and engine; 1,024 runs, verified |

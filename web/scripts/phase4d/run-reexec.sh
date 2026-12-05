#!/bin/bash
# Phase 4D evidence cleanup driver (detached). Per campaign: (1) default-mode reproduction of 20 flagged + 20 unflagged
# stored runs (engine equivalence); (2) physical re-execution of every flagged run (7 shards); (3) physical re-execution
# of 20 unflagged runs (the screen's negative check). Source campaigns are read only; outputs go to docs/phase4d/reexec/.
cd /Users/garvchanana/SIH-Optical-Tracking-Phase1/DARKHORSE-TIER1-IMPL/optitrack-web-PHASE4D-20261003 || exit 1
A=docs/phase4d/audit/smear-audit.json; L=docs/phase4d/reexec/run-reexec.log; mkdir -p docs/phase4d/reexec
for c in phase4a/acquisition-ab darkhorse-search/campaign/confirm-v2 darkhorse-search/campaign/dev-v2 darkhorse-search/campaign/dev-v1 darkhorse-tier1/campaign/confirm-v2 darkhorse-tier1/campaign/confirm-v1 darkhorse-tier1/campaign/dev-v2 darkhorse-tier1/campaign/dev-v1; do
  O=docs/phase4d/reexec/$(echo $c | tr / _); D=docs/$c
  echo "=== $c $(date +%T)" >> $L
  node scripts/phase4d/reexec-physical.mjs $D $A $O default flagged:20 >> $L 2>&1
  node scripts/phase4d/reexec-physical.mjs $D $A $O default unflagged:20 >> $L 2>&1
  for k in 0 1 2 3 4 5 6; do node scripts/phase4d/reexec-physical.mjs $D $A $O physical flagged $k/7 >> $L 2>&1 & done; wait
  node scripts/phase4d/reexec-physical.mjs $D $A $O/unflagged-check physical unflagged:20 >> $L 2>&1
  echo "done $c $(date +%T)" >> $L
done
echo REEXEC_DONE >> $L

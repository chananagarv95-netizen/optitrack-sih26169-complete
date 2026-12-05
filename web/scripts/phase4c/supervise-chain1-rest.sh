#!/bin/bash
# Phase 4C: finish chain 1 only (A2 in flight, then EXP-C1 and DIST-4C). Chain 2 runs in the cloud session
# (private repo optitrack-phase4c-chain2, branch chain2-results), so the local duplicate is not started.
BASE=/Users/garvchanana/SIH-Optical-Tracking-Phase1/DARKHORSE-TIER1-IMPL/optitrack-web-PHASE4C-RUN; cd $BASE || exit 1; O=docs/phase4c/campaigns
while kill -0 34310 2>/dev/null; do sleep 20; done
{ echo "exit (A2 finished) $(date +%T)"; node scripts/fsoc-darkhorse-verify.mjs $O/phase4c-a2-model; echo "verify exit $?"; } >> $O/chain.log 2>&1
for g in phase4c-c1-exposure:confirm phase4c-disturbance:dist; do n=${g%%:*}; s=${g##*:}
  echo "=== $n $(date +%T)" >> $O/chain.log
  node scripts/fsoc-darkhorse-campaign.mjs --grid configs/$n.json --seeds $s --out $O/$n --jobs 6 >> $O/chain.log 2>&1; echo "exit $? $(date +%T)" >> $O/chain.log
  node scripts/fsoc-darkhorse-verify.mjs $O/$n >> $O/chain.log 2>&1; echo "verify exit $?" >> $O/chain.log
done
echo CHAIN_DONE >> $O/chain.log

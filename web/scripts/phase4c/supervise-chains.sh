#!/bin/bash
# Phase 4C detached campaign supervisor (not bound to any tool time limit). Runs, in order:
#  chain 1 (frozen tree optitrack-web-PHASE4C-RUN): finish B1 (already running), verify it, then D1, A2, EXP-C1, DIST-4C
#  chain 2 (frozen tree optitrack-web-PHASE4C-RUN2): A2-dev, A1, D2, Phase 7
# Each campaign is verified (scripts/fsoc-darkhorse-verify.mjs) right after it finishes.
set -u
BASE=/Users/garvchanana/SIH-Optical-Tracking-Phase1/DARKHORSE-TIER1-IMPL
run() { # tree grid seeds log jobs
  cd "$BASE/$1" || return; local O=docs/phase4c/campaigns; mkdir -p $O
  echo "=== $2 $(date +%T)" >> $O/$4
  node scripts/fsoc-darkhorse-campaign.mjs --grid configs/$2.json --seeds $3 --out $O/$2 --jobs $5 >> $O/$4 2>&1; echo "exit $? $(date +%T)" >> $O/$4
  node scripts/fsoc-darkhorse-verify.mjs $O/$2 >> $O/$4 2>&1; echo "verify exit $?" >> $O/$4
}
while kill -0 18211 2>/dev/null; do sleep 20; done
cd "$BASE/optitrack-web-PHASE4C-RUN" && { echo "exit (B1 finished) $(date +%T)"; node scripts/fsoc-darkhorse-verify.mjs docs/phase4c/campaigns/phase4c-b1-smear; echo "verify exit $?"; } >> docs/phase4c/campaigns/chain.log 2>&1
run optitrack-web-PHASE4C-RUN phase4c-d1-pattern confirm chain.log 5
run optitrack-web-PHASE4C-RUN phase4c-a2-model confirm chain.log 5
run optitrack-web-PHASE4C-RUN phase4c-c1-exposure confirm chain.log 5
run optitrack-web-PHASE4C-RUN phase4c-disturbance dist chain.log 5
echo CHAIN_DONE >> "$BASE/optitrack-web-PHASE4C-RUN/docs/phase4c/campaigns/chain.log"
run optitrack-web-PHASE4C-RUN2 phase4c-a2-dev dev chain2.log 6
run optitrack-web-PHASE4C-RUN2 phase4c-a1-speed confirm chain2.log 6
run optitrack-web-PHASE4C-RUN2 phase4c-d2-pullin confirm chain2.log 6
run optitrack-web-PHASE4C-RUN2 phase4c-p7-search confirm chain2.log 6
echo CHAIN2_DONE >> "$BASE/optitrack-web-PHASE4C-RUN2/docs/phase4c/campaigns/chain2.log"

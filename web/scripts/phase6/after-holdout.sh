#!/bin/bash
# Phase 6: after entry 6-1 finishes -> model validation + arm comparison, then the solo re-measurements (nothing else running).
cd /Users/garvchanana/SIH-Optical-Tracking-Phase1/DARKHORSE-TIER1-IMPL/optitrack-web-PHASE6-20261004 || exit 1
L=docs/phase6/run-holdout.log; O=docs/phase6/campaigns/phase6-holdout; R=docs/phase6/results; A=docs/phase6/after-holdout.log
until grep -q HOLDOUT_DONE $L; do sleep 15; done
mkdir -p $R docs/phase6/remeasure
node scripts/phase4d/analyse-4d.mjs validate docs/phase6/model/pred-holdout/predictions.json $O > $R/MODEL_VALIDATION_6.md 2>> $A & 
node scripts/phase6/compare-arms.mjs $O dh_ptos_hold9 dh_lawn > $R/P6_FASTCENTER_HOLDOUT.md 2>> $A &
wait; echo "analyses exit done $(date +%T)" >> $A
node scripts/phase6/cadence-60s.mjs 4091 >> $A 2>&1; echo "cadence exit $? $(date +%T)" >> $A
node scripts/phase6/fps-under-load.mjs .backend phase6-7shards 7 >> $A 2>&1; echo "fps exit $? $(date +%T)" >> $A
echo AFTER_DONE >> $A
